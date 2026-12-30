import type { common } from '@kit.AbilityKit';
import type { BusinessError } from '@kit.BasicServicesKit';
import type { IFix, IPoint } from '../core/Fog';
import type { IRoute, ITransitStep, RouteDraft, RouteMode } from '../core/Route';
import type { INearbyRoad, IRouteGain } from '../core/RouteExploration';
import type { IGuidance } from '../core/RouteGuidance';
import { util } from '@kit.ArkTS';
import { map, mapCommon, navi } from '@kit.MapKit';
import { distance } from '../core/Fog';
import { encodeGpx } from '../core/Gpx';
import { routeCoverage, routeSegments, toWgs84 } from '../core/Route';
import { detourPoints, distinctRoads, nearbyRoad, offsetPoint, routeGain, withinDetour } from '../core/RouteExploration';
import { RouteGuidance } from '../core/RouteGuidance';

const ROUTE_COLOR = 0xFF0068F1;
const WALK_COLOR = 0xFF00847E;
const TRAVELED_COLOR = 0xFF8394A8;
const OUTLINE_COLOR = 0xE6FFFFFF;
const UNEXPLORED_COLOR = 0xFFFFB338;

function segmentColor(route: IRoute, index: number): number {
  return route.transit?.[index].kind === '步行' ? WALK_COLOR : ROUTE_COLOR;
}

// Reject an entire alternative if any leg is an unknown mode or a subway.
// Never connect stations by straight lines when the service omits geometry.
function busRoute(route: navi.TransitRoute): IRoute | undefined {
  let meters = 0;
  let seconds = 0;
  let timed = true;
  const transit: ITransitStep[] = [];
  const segments: IPoint[][] = [];
  for (const section of route.sections) {
    const bus = section.transitSection;
    const walk = section.pedestrianSection;
    if (section.type === 'transit') {
      if (walk || bus?.transport?.mode !== navi.TransitMode.BUS) return undefined;
    } else if (section.type !== 'pedestrian' || !walk || bus) return undefined;
    const part = bus ?? walk!;
    const summary = part.travelSummary;
    if (!part.polyline || part.polyline.length < 2) {
      if (walk && summary?.length === 0 && distance(walk.departure.place.location, walk.arrival.place.location) < 1) continue;
      return undefined;
    }
    let line: IPoint[];
    try {
      line = routeSegments([part.polyline])[0];
    } catch {
      return undefined;
    }
    let length = summary?.length ?? 0;
    if (!Number.isFinite(length) || length <= 0) {
      length = 0;
      for (let i = 1; i < line.length; i++) length += distance(line[i - 1], line[i]);
    }
    if (summary && summary.duration >= 0) seconds += summary.duration + (summary.waitTime ?? 0);
    else timed = false;
    meters += length;
    segments.push(line);
    if (bus) {
      transit.push({ kind: '公交', meters: length, line: bus.transport?.name, direction: bus.transport?.headsign,
        from: bus.departure.place.name, to: bus.arrival.place.name,
        stops: bus.intermediateStops ? bus.intermediateStops.length + 1 : undefined });
    } else {
      transit.push({ kind: '步行', meters: length });
    }
  }
  if (!transit.some(step => step.kind === '公交')) return undefined;
  const total = route.busSortInfo?.totalCost ?? 0;
  return { segments, transit, meters, seconds: total > 0 ? total : timed ? seconds : 0 };
}

function routeError(code: number): string {
  if (code === 1002600002) return '无法连接地图服务，请检查网络。';
  if ([1002600003, 1002600004, 1002600008, 1002600009].includes(code)) return '华为路线服务未授权，暂时无法规划路线。';
  if (code === 1002600006 || code === 1002600007) return '路线服务已达调用限额，请稍后重试。';
  if (code === 1002602004) return '两点距离过远，请缩短路线。';
  if (code === 1002602006) return '两个选点落在同一路口，请重新选择。';
  return '未找到路线，请调整选点或切换方式。';
}

export async function mapToWgs84(context: common.UIAbilityContext, segments: IPoint[][],
  active?: () => boolean): Promise<IPoint[][]> {
  return toWgs84(segments, async (points: IPoint[]): Promise<IPoint[]> => {
    if (active && !active()) throw new Error('路线已更改，请重试。');
    const inputs: mapCommon.CoordinateLatLng[] = points.map((point: IPoint): mapCommon.CoordinateLatLng => {
      return { location: point, coordinateType: mapCommon.CoordinateType.WGS84 };
    });
    const batch = await map.rectifyCoordinate(context, inputs);
    return batch.map(item => item.location);
  });
}

function serviceUnavailable(error: Error): boolean {
  return error.message === '路线服务已达调用限额，请稍后重试。' ||
    error.message === '华为路线服务未授权，暂时无法规划路线。' ||
    error.message === '无法连接地图服务，请检查网络。';
}

interface IRoadPlan {
  route: IRoute;
  lines: IPoint[][];
  names: string[];
}

function parsePlan(route: navi.Route): IRoadPlan {
  let lines: IPoint[][] = [];
  let names: string[] = [];
  let meters = 0;
  let seconds = 0;
  for (const step of route.steps) {
    for (const road of step.roads) {
      lines.push(road.polyline);
      names.push(road.roadName?.trim() ?? '');
      meters += road.distance;
      seconds += road.duration;
    }
  }
  if (!lines.length || lines.some(line => line.length < 2)) {
    if (!route.overviewPolyline?.length) throw new Error('地图未返回完整路线，请调整选点。');
    lines = [route.overviewPolyline];
    names = [''];
  }
  if (!Number.isFinite(meters) || meters <= 0) throw new Error('未找到可用路线，请调整选点。');
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  return { lines, names, route: { segments: routeSegments(lines), meters, seconds } };
}

async function roadPlans(context: common.UIAbilityContext, mode: RouteMode, start: IPoint, end: IPoint,
  alternatives: boolean = false): Promise<IRoadPlan[]> {
  const params: navi.DrivingRouteParams = { origins: [start], destination: end };
  let result: navi.RouteResult;
  try {
    if (mode === '步行') result = await navi.getWalkingRoutes(context, params);
    else if (mode === '骑行') result = await navi.getCyclingRoutes(context, params);
    else {
      params.alternatives = alternatives;
      result = await navi.getDrivingRoutes(context, params);
    }
  } catch (error) {
    throw new Error(routeError(Number((error as BusinessError).code)));
  }
  if (!result.routes?.length) throw new Error('未找到可用路线，请调整选点。');
  if (!alternatives) return [parsePlan(result.routes[0])];
  const plans: IRoadPlan[] = [];
  for (const option of result.routes) {
    try { plans.push(parsePlan(option)); } catch { /* Skip incomplete alternatives. */ }
  }
  return plans;
}

export async function nearbyRoads(context: common.UIAbilityContext, center: IPoint, blocks: Map<number, Uint8Array>,
  active: () => boolean): Promise<INearbyRoad[]> {
  const roads: INearbyRoad[] = [];
  let checked = 0;
  let failure: Error | undefined;
  for (let i = 0; i < 8; i++) {
    if (!active()) return [];
    const angle = i * Math.PI / 4;
    const end = offsetPoint(center, 800 * Math.sin(angle), 800 * Math.cos(angle));
    try {
      const plan = (await roadPlans(context, '步行', center, end))[0];
      if (!active()) return [];
      if (plan.route.meters > 1800) { checked++; continue; }
      const all: IPoint[] = [];
      for (const line of plan.lines) for (const p of line) all.push(p);
      const fixed = (await mapToWgs84(context, [all], active))[0];
      if (!active()) return [];
      let offset = 0;
      const wgs = plan.lines.map((line: IPoint[]): IPoint[] => {
        const part = fixed.slice(offset, offset + line.length);
        offset += line.length;
        return part;
      });
      const road = nearbyRoad(center, plan.route, plan.names, plan.lines, wgs, blocks);
      if (road) roads.push(road);
      checked++;
    } catch (error) {
      failure = error as Error;
      if (serviceUnavailable(failure)) break;
    }
  }
  if (failure && (!checked || (!roads.length && serviceUnavailable(failure)))) throw failure;
  return distinctRoads(roads);
}

export class RouteLayer {
  private context: common.UIAbilityContext;
  private controller: map.MapComponentController;
  private markers: map.Marker[] = [];
  private insertBefore = 0;
  private lines: map.MapPolyline[] = [];
  private outlines: map.MapPolyline[] = [];
  private blocks?: Map<number, Uint8Array>;
  private correctedSegments?: IPoint[][];
  private correction?: Promise<IPoint[][]>;
  private strokes: map.MapPolyline[] = [];
  private width = 0;
  private guide?: RouteGuidance;
  private progress?: map.MapPolyline;
  private completed = 0;
  private view?: mapCommon.CameraPosition;
  private expires = -1;
  private changed?: (info: IGuidance) => void;
  private generation = 0;
  tap: (point: IPoint) => void;

  constructor(context: common.UIAbilityContext, controller: map.MapComponentController, tap: (point: IPoint) => void,
    blocks?: Map<number, Uint8Array>) {
    this.context = context;
    this.controller = controller;
    this.blocks = blocks;
    this.tap = tap;
  }

  directions = async (mode: RouteMode, start: IPoint, end: IPoint, departureTime?: number): Promise<IRoute> => {
    if (mode === '公交') {
      const query: navi.TransitRouteParams = { origin: start, destination: end, preference: 5 };
      if (departureTime !== undefined) query.departureTime = departureTime;
      let result: navi.TransitRouteResult;
      try {
        result = await navi.getTransitRoutes(this.context, query);
      } catch (error) {
        const code = Number((error as BusinessError).code);
        if (code === 1002602004) throw new Error('跨城公交的起终点直线距离不能超过 100 公里。');
        if (code === 1002602002) throw new Error('公交规划仅支持中国大陆。');
        throw new Error(routeError(code));
      }
      for (const candidate of result.routes ?? []) {
        const route = busRoute(candidate);
        if (route) return route;
      }
      throw new Error('未找到不含地铁的完整公交路线，请调整选点。');
    }
    return (await roadPlans(this.context, mode, start, end))[0].route;
  };

  async gains(route: IRoute, blocks: Map<number, Uint8Array>): Promise<IRouteGain> {
    const wgs = await this.coordinates(route);
    return routeGain(wgs, route.meters, blocks);
  }

  async explore(draft: RouteDraft, original: IRoute, blocks: Map<number, Uint8Array>): Promise<IRoute | undefined> {
    const id = this.generation;
    const active = (): boolean => id === this.generation;
    const base = await this.gains(original, blocks);
    if (!active()) return undefined;
    const options = await draft.alternatives(async (mode: RouteMode, a: IPoint, b: IPoint): Promise<IRoute[]> => {
      if (mode === '驾车') {
        const plans = await roadPlans(this.context, mode, a, b, true);
        return plans.map(plan => plan.route);
      }
      const routes: IRoute[] = [];
      let failure: Error | undefined;
      for (const via of detourPoints(a, b)) {
        if (!active()) return [];
        try {
          const left = await this.directions(mode, a, via);
          if (!active()) return [];
          const right = await this.directions(mode, via, b);
          const tail = left.segments[left.segments.length - 1];
          if (distance(tail[tail.length - 1], right.segments[0][0]) > 20) continue;
          const seconds = left.seconds > 0 && right.seconds > 0 ? left.seconds + right.seconds : 0;
          routes.push({ meters: left.meters + right.meters, seconds,
            segments: routeSegments(left.segments.concat(right.segments)) });
        } catch (error) {
          failure = error as Error;
          if (serviceUnavailable(failure)) break;
        }
      }
      if (!routes.length && failure) throw failure;
      return routes;
    });
    let best: IRoute | undefined;
    let area = base.area;
    for (const option of options) {
      if (!active()) return undefined;
      if (!withinDetour(original, option)) continue;
      const wgs = await mapToWgs84(this.context, option.segments, active);
      if (!active()) return undefined;
      const gain = routeGain(wgs, option.meters, blocks);
      if (gain.area > area + 0.01) {
        best = option;
        area = gain.area;
      }
    }
    return best;
  }

  async gpx(route: IRoute): Promise<Uint8Array> {
    const segments = await mapToWgs84(this.context, route.segments);
    return new util.TextEncoder().encodeInto(encodeGpx(segments));
  }

  clear(): void {
    this.generation++;
    this.insertBefore = 0;
    this.endGuidance(false);
    for (const marker of this.markers) marker.remove();
    for (const line of this.lines) line.remove();
    this.markers = [];
    this.lines = [];
    this.strokes = [];
    this.outlines = [];
    this.correctedSegments = undefined;
    this.correction = undefined;
  }

  get guiding(): boolean { return !!this.guide; }

  async startGuidance(route: IRoute, view: mapCommon.CameraPosition, changed: (info: IGuidance) => void): Promise<IGuidance> {
    const id = this.generation;
    const guide = new RouteGuidance(route);
    let line: map.MapPolyline;
    try {
      line = await this.controller.addPolyline({
        points: route.segments[0].slice(0, 2), color: TRAVELED_COLOR, width: this.width,
        visible: false, clickable: false, zIndex: 8
      });
    } catch {
      throw new Error('无法绘制导航进度，请重新开始导航。');
    }
    if (id !== this.generation) {
      line.remove();
      throw new Error('路线已更改，请重试。');
    }
    this.guide = guide;
    this.view = view;
    this.progress = line;
    this.changed = changed;
    return guide.waiting();
  }

  position(position: IPoint, fix: IFix): void {
    const guide = this.guide;
    if (!guide) return;
    const previous = guide.match;
    const now = Date.now();
    const info = guide.update(position, fix, now);
    if (!info) return;
    clearTimeout(this.expires);
    if (info.state !== '已到达') {
      this.expires = setTimeout(() => this.changed?.(guide.waiting()), fix.time + 10001 - now);
    }
    this.changed?.(info);
    const match = guide.match;
    if (!match || previous === match || !this.progress) return;
    while (this.completed < match.segment) {
      this.strokes[this.completed].setColor(TRAVELED_COLOR);
      this.completed++;
    }
    const points = guide.route.segments[match.segment].slice(0, match.index + 1);
    const last = points[points.length - 1];
    if (last.latitude !== match.foot.latitude || last.longitude !== match.foot.longitude) points.push(match.foot);
    if (points.length > 1) this.progress.setPoints(points);
    this.progress.setVisible(points.length > 1);
  }

  endGuidance(refresh: boolean = true): void {
    if (!this.guide) return;
    const route = this.guide.route;
    clearTimeout(this.expires);
    this.changed = undefined;
    this.guide = undefined;
    this.progress?.remove();
    this.progress = undefined;
    for (let i = 0; i < this.completed; i++) this.strokes[i].setColor(segmentColor(route, i));
    this.completed = 0;
    if (refresh) this.refreshCoverage(route);
    if (this.view) {
      try { this.controller.moveCamera(map.newLatLng(this.view.target, this.view.zoom)); }
      catch { /* The map can already be detached during page teardown. */ }
    }
    this.view = undefined;
  }

  highlightLeg(before: number): void {
    this.insertBefore = before;
    for (let i = 0; i < this.markers.length; i++) {
      this.markers[i].setAlpha(this.stopAlpha(i));
    }
  }

  private stopAlpha(index: number): number {
    return !this.insertBefore || index === this.insertBefore || index === this.insertBefore - 1 ? 1 : 0.35;
  }

  async stops(points: IPoint[]): Promise<void> {
    this.clear();
    const id = this.generation;
    for (let i = 0; i < points.length; i++) {
      const icon = i === 0 ? $r('app.media.route_start') :
        i === points.length - 1 ? $r('app.media.route_end') : $r('app.media.pin');
      const marker = await this.controller.addMarker({
        position: points[i], icon, anchorU: 0.5, anchorV: 0.5, clickable: false, zIndex: 9
      });
      if (id !== this.generation) { marker.remove(); return; }
      this.markers.push(marker);
      if (this.insertBefore) marker.setAlpha(this.stopAlpha(i));
    }
  }

  overview(route: IRoute, stops: IPoint[], padding: mapCommon.Padding): void {
    let north = -90;
    let south = 90;
    let west = 180;
    let east = -180;
    for (const segment of route.segments.concat([stops])) {
      for (const point of segment) {
        north = Math.max(north, point.latitude);
        south = Math.min(south, point.latitude);
        east = Math.max(east, point.longitude);
        west = Math.min(west, point.longitude);
      }
    }
    const bounds: mapCommon.LatLngBounds = {
      northeast: { latitude: north, longitude: east },
      southwest: { latitude: south, longitude: west }
    };
    this.controller.animateCamera(map.newLatLngBounds(bounds, padding), 320);
  }

  // Keep the blue/teal mode strokes and navigation progress independent of
  // coverage. Slow correction must never delay navigation or recolor a new plan.
  private coordinates(route: IRoute): Promise<IPoint[][]> {
    if (!this.correction || this.correctedSegments !== route.segments) {
      const id = this.generation;
      this.correctedSegments = route.segments;
      this.correction = mapToWgs84(this.context, route.segments, () => id === this.generation).catch((error: Error) => {
        if (id === this.generation && this.correctedSegments === route.segments) this.correction = undefined;
        throw error;
      });
    }
    return this.correction;
  }

  private async highlight(route: IRoute, id: number): Promise<void> {
    if (!this.blocks?.size) return;
    const corrected = await this.coordinates(route);
    if (id !== this.generation) return;
    for (let i = 0; i < route.segments.length; i++) {
      const part = routeCoverage(route.segments[i], corrected[i], this.blocks);
      this.outlines[i].setPoints(part.points);
      const colors = part.unexplored.map(fresh => fresh ? UNEXPLORED_COLOR : OUTLINE_COLOR);
      // Map Kit requires at least two entries and ignores surplus colors.
      if (colors.length === 1) colors.push(colors[0]);
      this.outlines[i].setColors(colors);
    }
  }

  private refreshCoverage(route: IRoute): void {
    // The original stroke remains usable even if coordinate correction fails.
    this.highlight(route, this.generation).catch(() => {});
  }

  async draw(route: IRoute, density: number): Promise<void> {
    const id = this.generation;
    this.width = 4 * density;
    const outline = this.blocks && !this.blocks.size ? UNEXPLORED_COLOR : OUTLINE_COLOR;
    for (let segment = 0; segment < route.segments.length; segment++) {
      const points = route.segments[segment];
      for (let i = 0; i < 2; i++) {
        const line = await this.controller.addPolyline({
          points, color: i === 0 ? outline : segmentColor(route, segment), width: i === 0 ? 7 * density : this.width,
          zIndex: 6 + i, clickable: false
        });
        if (id !== this.generation) { line.remove(); return; }
        this.lines.push(line);
        if (i === 1) this.strokes.push(line);
        else this.outlines.push(line);
      }
    }
    this.refreshCoverage(route);
  }
}
