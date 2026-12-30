import type { IPoint } from './Fog';
import { distance, keyAt, LIMIT, project, WORLD } from './Fog';

export type RouteMode = '步行' | '骑行' | '驾车' | '公交';

export interface ITransitStep {
  kind: '步行' | '公交';
  meters: number;
  line?: string;
  direction?: string;
  from?: string;
  to?: string;
  stops?: number;
}

export interface IRoute {
  segments: IPoint[][];
  meters: number;
  seconds: number;
  // One step per segment, so that an interchange cannot become a road turn.
  transit?: ITransitStep[];
}

export type RouteProvider = (mode: RouteMode, start: IPoint, end: IPoint, departureTime?: number) => Promise<IRoute>;
export type Rectify = (points: IPoint[]) => Promise<IPoint[]>;

export interface IRouteCoverage {
  points: IPoint[];
  unexplored: boolean[];
}

// Match the sampling and bit order of reveal(), but never write a cell.
// Interpolate only at color changes, preserving every original map vertex.
export function routeCoverage(line: IPoint[], wgs: IPoint[], blocks: Map<number, Uint8Array>): IRouteCoverage {
  const points = [line[0]];
  const unexplored: boolean[] = [];
  let start = project(wgs[0]);
  for (let i = 1; i < line.length; i++) {
    const end = project(wgs[i]);
    let dx = end.x - start.x;
    if (dx > WORLD / 2) dx -= WORLD;
    if (dx < -WORLD / 2) dx += WORLD;
    const dy = end.y - start.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
    let previous = false;
    for (let j = 0; j <= steps; j++) {
      const x = (Math.round(start.x + dx * j / steps) + WORLD) % WORLD;
      const y = Math.min(WORLD - 1, Math.max(0, Math.round(start.y + dy * j / steps)));
      const block = blocks.get(keyAt(x, y));
      const fresh = !block || !(block[(y & 63) * 8 + ((x & 63) >> 3)] & (128 >> (x & 7)));
      if (j && fresh !== previous) {
        const t = (j - 0.5) / steps;
        const a = line[i - 1];
        const b = line[i];
        const longitude = a.longitude + ((b.longitude - a.longitude + 540) % 360 - 180) * t;
        points.push({ latitude: a.latitude + (b.latitude - a.latitude) * t, longitude: (longitude + 540) % 360 - 180 });
        unexplored.push(previous);
      }
      previous = fresh;
    }
    points.push(line[i]);
    unexplored.push(previous);
    start = end;
  }
  return { points, unexplored };
}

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

interface IRouteEdit {
  index: number;
  replaced?: IRoute;
}

export class RouteDraft {
  points: IPoint[] = [];
  mode: RouteMode = '步行';
  unsaved = false;
  // Slot i connects points i and i + 1. Only a split leg loses its cached route.
  private legs: (IRoute | undefined)[] = [];
  private edits: IRouteEdit[] = [];
  private revision = 0;

  // Open exactly the sampled walking route without a second network lookup.
  static walk(route: IRoute): RouteDraft {
    const draft = new RouteDraft();
    const last = route.segments[route.segments.length - 1];
    draft.add(route.segments[0][0]);
    draft.add(last[last.length - 1]);
    draft.legs[0] = route;
    draft.unsaved = false;
    return draft;
  }

  // Only replace one leg per candidate. Preserve the user's stops, undo
  // history and original leg cache when comparing alternatives.
  async alternatives(find: (mode: RouteMode, a: IPoint, b: IPoint) => Promise<IRoute[]>): Promise<IRoute[]> {
    if (this.mode === '公交' || !this.legs.length || this.legs.some(leg => !leg)) return [];
    const revision = this.revision;
    const legs = this.legs.map(leg => leg!);
    let index = 0;
    for (let i = 1; i < legs.length; i++) {
      if (legs[i].meters > legs[index].meters) index = i;
    }
    const options = await find(this.mode, this.points[index], this.points[index + 1]);
    if (this.revision !== revision) return [];
    return options.map((option: IRoute): IRoute => {
      const lines: IPoint[][] = [];
      let meters = 0;
      let seconds = 0;
      let timed = true;
      for (let i = 0; i < legs.length; i++) {
        const leg = i === index ? option : legs[i];
        meters += leg.meters;
        seconds += leg.seconds;
        if (leg.seconds <= 0) timed = false;
        for (const line of leg.segments) lines.push(line);
      }
      return { segments: routeSegments(lines), meters, seconds: timed ? seconds : 0 };
    });
  }

  add(point: IPoint, before?: number): void {
    if (!valid(point)) throw new Error('请选择地图范围内的地点。');
    if (before !== undefined && (!Number.isInteger(before) || before < 1 || before >= this.points.length)) {
      throw new Error('路线已更改，请重试。');
    }
    const index = before ?? this.points.length;
    const previous = this.points[index - 1];
    const next = this.points[index];
    if ((previous && distance(previous, point) < 1) || (next && distance(point, next) < 1)) {
      throw new Error('两点太近，请重新选点。');
    }
    this.edits.push({ index, replaced: this.legs[index - 1] });
    if (next) this.legs.splice(index - 1, 1, undefined, undefined);
    else if (previous) this.legs.push(undefined);
    this.points.splice(index, 0, point);
    this.changed();
  }

  undo(): void {
    const edit = this.edits.pop();
    if (!edit) return;
    this.points.splice(edit.index, 1);
    if (edit.index < this.points.length) this.legs.splice(edit.index - 1, 2, edit.replaced);
    else this.legs.pop();
    this.changed();
  }

  clear(): void {
    this.points = [];
    this.legs = [];
    this.edits = [];
    this.changed();
  }

  select(mode: RouteMode): void {
    if (this.mode !== mode) {
      this.mode = mode;
      this.legs.fill(undefined);
      for (const edit of this.edits) edit.replaced = undefined;
      this.changed();
    }
  }

  private changed(): void {
    this.unsaved = this.points.length > 0;
    this.revision++;
  }

  // Road legs are reusable. Bus connections depend on the departure time
  // and the arrival at each preceding waypoint.
  async plan(provider: RouteProvider): Promise<IRoute | undefined> {
    if (this.points.length < 2) return undefined;
    const revision = ++this.revision;
    const transit = this.mode === '公交';
    let departureTime: number | undefined = undefined;
    let meters = 0;
    let seconds = 0;
    let timed = true;
    const lines: IPoint[][] = [];
    const steps: ITransitStep[] = [];
    for (let i = 0; i < this.legs.length; i++) {
      let leg = this.legs[i];
      if (!leg) {
        leg = await provider(this.mode, this.points[i], this.points[i + 1], departureTime);
        if (revision !== this.revision) return undefined;
        if (!leg.segments.length || !(leg.meters > 0)) throw new Error('未找到路线，请调整选点。');
        if (!transit) this.legs[i] = leg;
      }
      if (transit) {
        if (leg.transit?.length !== leg.segments.length || !leg.transit.some(step => step.kind === '公交')) {
          throw new Error('未找到不含地铁的公交路线，请调整选点。');
        }
        departureTime = Math.max(departureTime ?? 0, Math.ceil(Date.now() / 1000)) + Math.ceil(leg.seconds);
      }
      meters += leg.meters;
      seconds += leg.seconds;
      if (leg.seconds <= 0) timed = false;
      for (const line of leg.segments) lines.push(line);
      if (leg.transit) steps.push(...leg.transit);
    }
    if (transit) return { segments: lines, meters, seconds: timed ? seconds : 0, transit: steps };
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
