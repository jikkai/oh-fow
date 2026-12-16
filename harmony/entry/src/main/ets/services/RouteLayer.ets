import type { common } from '@kit.AbilityKit';
import type { BusinessError } from '@kit.BasicServicesKit';
import type { IPoint } from '../core/Fog';
import type { IRoute, RouteMode } from '../core/Route';
import { util } from '@kit.ArkTS';
import { map, mapCommon, navi } from '@kit.MapKit';
import { encodeGpx } from '../core/Gpx';
import { routeSegments, toWgs84 } from '../core/Route';

function routeError(code: number): string {
  if (code === 1002600002) return '无法连接地图服务，请检查网络。';
  if ([1002600003, 1002600004, 1002600008, 1002600009].includes(code)) return '华为路线服务未授权，可选择直线。';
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
    for (const marker of this.markers) marker.remove();
    for (const line of this.lines) line.remove();
    this.markers = [];
    this.lines = [];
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
    for (const points of route.segments) {
      for (let i = 0; i < 2; i++) {
        const line = await this.controller.addPolyline({
          points, color: i === 0 ? 0xE6FFFFFF : 0xFF0068F1, width: (i === 0 ? 7 : 4) * density,
          zIndex: 6 + i, clickable: false
        });
        if (id !== this.generation) { line.remove(); return; }
        this.lines.push(line);
      }
    }
  }
}
