import type { IPoint } from './Fog';
import { distance, LIMIT } from './Fog';

export type RouteMode = '步行' | '骑行' | '驾车' | '直线';

export interface IRoute {
  segments: IPoint[][];
  meters: number;
  seconds: number;
}

export type RouteProvider = (mode: RouteMode, start: IPoint, end: IPoint) => Promise<IRoute>;
export type Rectify = (points: IPoint[]) => Promise<IPoint[]>;

function valid(point: IPoint): boolean {
  return Math.abs(point.latitude) <= LIMIT && point.longitude >= -180 && point.longitude < 180;
}

// Road boundaries often repeat the previous endpoint. A real break in snapped
// geometry must stay a separate segment in both the preview and the GPX.
export function routeSegments(lines: IPoint[][]): IPoint[][] {
  const result: IPoint[][] = [];
  for (const line of lines) {
    let tail = result[result.length - 1];
    if (!line.length) continue;
    if (!tail || distance(tail[tail.length - 1], line[0]) > 1) {
      tail = [];
      result.push(tail);
    }
    for (const p of line) {
      if (!valid(p)) throw new Error('路线超出地图范围。');
      const previous = tail[tail.length - 1];
      if (!previous || previous.latitude !== p.latitude || previous.longitude !== p.longitude) tail.push(p);
    }
  }
  const segments = result.filter(line => line.length > 1);
  if (!segments.length) throw new Error('未找到可用路线，请调整选点。');
  return segments;
}

export class RouteDraft {
  points: IPoint[] = [];
  mode: RouteMode = '步行';
  exported = false;
  private legs: IRoute[] = [];
  private revision = 0;

  add(point: IPoint): void {
    if (!valid(point)) throw new Error('请选择地图范围内的地点。');
    const previous = this.points[this.points.length - 1];
    if (previous && distance(previous, point) < 1) throw new Error('两点太近，请重新选点。');
    this.points.push(point);
    this.changed();
  }

  undo(): void {
    this.points.pop();
    this.legs.length = Math.min(this.legs.length, Math.max(0, this.points.length - 1));
    this.changed();
  }

  clear(): void {
    this.points = [];
    this.legs = [];
    this.changed();
  }

  select(mode: RouteMode): void {
    if (this.mode !== mode) {
      this.mode = mode;
      this.legs = [];
      this.changed();
    }
  }

  private changed(): void {
    this.exported = false;
    this.revision++;
  }

  // Only resolve new legs. Mode changes and undo invalidate in-flight responses.
  async plan(provider: RouteProvider): Promise<IRoute | undefined> {
    if (this.points.length < 2) return undefined;
    const revision = ++this.revision;
    for (let i = this.legs.length; i < this.points.length - 1; i++) {
      const start = this.points[i];
      const end = this.points[i + 1];
      const leg: IRoute = this.mode === '直线' ?
        { segments: [[start, end]], meters: distance(start, end), seconds: 0 } :
        await provider(this.mode, start, end);
      if (revision !== this.revision) return undefined;
      if (!leg.segments.length || !(leg.meters > 0)) throw new Error('未找到路线，请调整选点。');
      this.legs.push(leg);
    }
    let meters = 0;
    let seconds = 0;
    const lines: IPoint[][] = [];
    for (const leg of this.legs) {
      meters += leg.meters;
      seconds += leg.seconds;
      for (const line of leg.segments) lines.push(line);
    }
    return { segments: routeSegments(lines), meters, seconds };
  }
}

// Map Kit projects WGS84 onto the local map, but GPX requires WGS84.
// Solve the inverse in batches and verify by projecting forward. Outside
// corrected regions the first projection already matches.
export async function toWgs84(segments: IPoint[][], rectify: Rectify): Promise<IPoint[][]> {
  const result: IPoint[][] = [];
  for (const segment of segments) {
    const converted: IPoint[] = [];
    for (let offset = 0; offset < segment.length; offset += 100) {
      const targets = segment.slice(offset, offset + 100);
      let guesses = targets;
      let matched = false;
      for (let pass = 0; pass < 6; pass++) {
        const projected = await rectify(guesses);
        if (projected.length !== guesses.length) throw new Error('路线坐标转换不完整。');
        matched = true;
        const next: IPoint[] = [];
        for (let i = 0; i < guesses.length; i++) {
          const dy = targets[i].latitude - projected[i].latitude;
          const dx = targets[i].longitude - projected[i].longitude;
          if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.0000001) matched = false;
          const p: IPoint = { latitude: guesses[i].latitude + dy, longitude: guesses[i].longitude + dx };
          if (!valid(p)) throw new Error('路线坐标转换失败。');
          next.push(p);
        }
        if (matched) break;
        guesses = next;
      }
      if (!matched) throw new Error('路线坐标校验失败，请调整选点。');
      for (const p of guesses) converted.push(p);
    }
    result.push(converted);
  }
  return result;
}
