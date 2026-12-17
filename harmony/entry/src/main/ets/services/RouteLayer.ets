import type { common } from '@kit.AbilityKit';
import type { BusinessError } from '@kit.BasicServicesKit';
import type { IFix, IPoint } from '../core/Fog';
import type { IRoute, RouteMode } from '../core/Route';
import type { IGuidance } from '../core/RouteGuidance';
import { util } from '@kit.ArkTS';
import { map, mapCommon, navi } from '@kit.MapKit';
import { encodeGpx } from '../core/Gpx';
import { routeSegments, toWgs84 } from '../core/Route';
import { RouteGuidance } from '../core/RouteGuidance';

const ROUTE_COLOR = 0xFF0068F1;
const TRAVELED_COLOR = 0xFF8394A8;

function routeError(code: number): string {
  if (code === 1002600002) return '无法连接地图服务，请检查网络。';
  if ([1002600003, 1002600004, 1002600008, 1002600009].includes(code)) return '华为路线服务未授权，暂时无法规划路线。';
  if (code === 1002600006 || code === 1002600007) return '路线服务已达调用限额，请稍后重试。';
  if (code === 1002602004) return '两点距离过远，请缩短路线。';
  if (code === 1002602006) return '两个选点落在同一路口，请重新选择。';
  return '未找到路线，请调整选点或切换方式。';
}

export async function mapToWgs84(context: common.UIAbilityContext, segments: IPoint[][]): Promise<IPoint[][]> {
  return toWgs84(segments, async (points: IPoint[]): Promise<IPoint[]> => {
    const inputs: mapCommon.CoordinateLatLng[] = points.map((point: IPoint): mapCommon.CoordinateLatLng => {
      return { location: point, coordinateType: mapCommon.CoordinateType.WGS84 };
    });
    const batch = await map.rectifyCoordinate(context, inputs);
    return batch.map(item => item.location);
  });
}

export class RouteLayer {
  private context: common.UIAbilityContext;
  private controller: map.MapComponentController;
  private markers: map.Marker[] = [];
  private lines: map.MapPolyline[] = [];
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

  constructor(context: common.UIAbilityContext, controller: map.MapComponentController, tap: (point: IPoint) => void) {
    this.context = context;
    this.controller = controller;
    this.tap = tap;
  }

  directions = async (mode: RouteMode, start: IPoint, end: IPoint): Promise<IRoute> => {
    const params: navi.RouteParams = { origins: [start], destination: end };
    let result: navi.RouteResult;
    try {
      if (mode === '步行') result = await navi.getWalkingRoutes(this.context, params);
      else if (mode === '骑行') result = await navi.getCyclingRoutes(this.context, params);
      else result = await navi.getDrivingRoutes(this.context, params);
    } catch (error) {
      const code = Number((error as BusinessError).code);
      throw new Error(routeError(code));
    }
    const route = result.routes[0];
    if (!route) throw new Error('未找到可用路线，请调整选点。');
    const lines: IPoint[][] = [];
    let meters = 0;
    let seconds = 0;
    for (const step of route.steps) {
      for (const road of step.roads) {
        lines.push(road.polyline);
        meters += road.distance;
        seconds += road.duration;
      }
    }
    if (!lines.length || lines.some(line => line.length < 2)) {
      if (!route.overviewPolyline?.length) throw new Error('地图未返回完整路线，请调整选点。');
      return { segments: routeSegments([route.overviewPolyline]), meters, seconds };
    }
    return { segments: routeSegments(lines), meters, seconds };
  };

  async gpx(route: IRoute): Promise<Uint8Array> {
    const segments = await mapToWgs84(this.context, route.segments);
    return new util.TextEncoder().encodeInto(encodeGpx(segments));
  }

  clear(): void {
    this.generation++;
    this.endGuidance();
    for (const marker of this.markers) marker.remove();
    for (const line of this.lines) line.remove();
    this.markers = [];
    this.lines = [];
    this.strokes = [];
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

  endGuidance(): void {
    if (!this.guide) return;
    clearTimeout(this.expires);
    this.changed = undefined;
    this.guide = undefined;
    this.progress?.remove();
    this.progress = undefined;
    for (let i = 0; i < this.completed; i++) this.strokes[i].setColor(ROUTE_COLOR);
    this.completed = 0;
    if (this.view) {
      try { this.controller.moveCamera(map.newLatLng(this.view.target, this.view.zoom)); }
      catch { /* The map can already be detached during page teardown. */ }
    }
    this.view = undefined;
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

  async draw(route: IRoute, density: number): Promise<void> {
    const id = this.generation;
    this.width = 4 * density;
    for (const points of route.segments) {
      for (let i = 0; i < 2; i++) {
        const line = await this.controller.addPolyline({
          points, color: i === 0 ? 0xE6FFFFFF : ROUTE_COLOR, width: i === 0 ? 7 * density : this.width,
          zIndex: 6 + i, clickable: false
        });
        if (id !== this.generation) { line.remove(); return; }
        this.lines.push(line);
        if (i === 1) this.strokes.push(line);
      }
    }
  }
}
