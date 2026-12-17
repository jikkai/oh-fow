import type { IFix, IPoint } from './Fog';
import type { IRoute } from './Route';
import { distance, reliable } from './Fog';
import { displayable } from './Tracking';

type GuideState = '等待定位' | '等待精准定位' | '前往路线' | '偏离路线' | '沿线行进' | '已到达';

export interface IGuidance {
  state: GuideState;
  cue: string;
  meters: number;
  seconds: number;
  fraction: number;
}

interface IEdge {
  segment: number;
  index: number;
  start: IPoint;
  dx: number;
  dy: number;
  scale: number;
  length: number;
  offset: number;
  angle: number;
}

interface IMatch {
  segment: number;
  index: number;
  foot: IPoint;
  along: number;
}

interface ICue {
  offset: number;
  action: string;
}

export function routeLength(meters: number): string {
  return meters < 1000 ? Math.round(meters) + ' m' : (meters / 1000).toFixed(2) + ' km';
}

export function routeTime(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  if (!minutes) return '';
  if (minutes < 60) return minutes + ' 分钟';
  return Math.floor(minutes / 60) + ' 小时' + (minutes % 60 ? ' ' + minutes % 60 + ' 分' : '');
}

function wrap(degrees: number): number {
  return (degrees + 540) % 360 - 180;
}

function direction(dx: number, dy: number): number {
  return Math.atan2(dx, dy) * 180 / Math.PI;
}

function towards(position: IPoint, target: IPoint): string {
  const scale = Math.cos((position.latitude + target.latitude) * Math.PI / 360);
  const angle = direction(wrap(target.longitude - position.longitude) * scale, target.latitude - position.latitude);
  const compass = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(angle / 45 + 8) % 8];
  return '向' + compass + ' ' + routeLength(distance(position, target));
}

// Both the route and the position must be in Map Kit's display coordinates.
// Only actual edges contribute distance. Snapped gaps have no traversable edge.
export class RouteGuidance {
  private edges: IEdge[] = [];
  private cues: ICue[] = [];
  private segmentEnds: number[] = [];
  private length = 0;
  readonly route: IRoute;
  private lastTime = 0;
  private away = false;
  private arrived = false;
  match?: IMatch;

  constructor(route: IRoute) {
    this.route = route;
    for (let segment = 0; segment < route.segments.length; segment++) {
      const points = route.segments[segment];
      for (let index = 0; index < points.length - 1; index++) {
        const start = points[index];
        const end = points[index + 1];
        const length = distance(start, end);
        if (!(length > 0) || !Number.isFinite(length)) continue;
        const dx = wrap(end.longitude - start.longitude);
        const dy = end.latitude - start.latitude;
        const scale = Math.cos((start.latitude + end.latitude) * Math.PI / 360);
        const angle = direction(dx * scale, dy);
        const previous = this.edges[this.edges.length - 1];
        if (previous && !route.transit) {
          const turn = wrap(angle - previous.angle);
          if (previous.segment !== segment) {
            this.cues.push({ offset: this.length, action: '前往下一段' });
          } else if (Math.abs(turn) >= 40) {
            const action = Math.abs(turn) > 150 ? '掉头' : turn > 0 ? '右转' : '左转';
            this.cues.push({ offset: this.length, action });
          }
        }
        this.edges.push({ segment, index, start, dx, dy, scale, length, offset: this.length, angle });
        this.length += length;
      }
      this.segmentEnds.push(this.length);
    }
    if (!this.length) throw new Error('路线缺少有效路段，请重新规划。');
  }

  private result(state: GuideState, cue: string = ''): IGuidance {
    const fraction = this.arrived ? 1 : (this.match?.along ?? 0) / this.length;
    return { state, cue, fraction, meters: this.route.meters * (1 - fraction), seconds: this.route.seconds * (1 - fraction) };
  }

  waiting(): IGuidance {
    return this.arrived ? this.result('已到达') : this.result('等待定位');
  }

  update(position: IPoint, fix: IFix, now: number): IGuidance | undefined {
    if (this.arrived || fix.time <= this.lastTime || !displayable(fix, now)) return undefined;
    this.lastTime = fix.time;
    if (!reliable(fix, now)) return this.result('等待精准定位');

    let best = Infinity;
    let nearest = 0;
    let ratio = 0;
    let edge = this.edges[0];
    const previous = this.match?.along ?? 0;
    // At crossings and on out-and-back routes, prefer the current stretch.
    // A clear proximity advantage still allows joining the route midway.
    for (const candidate of this.edges) {
      const x = wrap(position.longitude - candidate.start.longitude) * candidate.scale;
      const y = position.latitude - candidate.start.latitude;
      const dx = candidate.dx * candidate.scale;
      const dy = candidate.dy;
      const t = Math.min(1, Math.max(0, (x * dx + y * dy) / (dx * dx + dy * dy)));
      const gap = Math.sqrt((x - t * dx) ** 2 + (y - t * dy) ** 2) * 111195;
      const advance = candidate.offset + t * candidate.length - previous;
      const score = gap + Math.min(12, Math.abs(advance) * 0.04) + (advance < -5 ? 1.5 : 0);
      if (score < best) {
        best = score;
        nearest = gap;
        ratio = t;
        edge = candidate;
      }
    }

    const foot: IPoint = { latitude: edge.start.latitude + ratio * edge.dy,
      longitude: wrap(edge.start.longitude + ratio * edge.dx) };
    const limit = Math.max(25, fix.accuracy * 1.5);
    this.away = nearest > limit * (this.away ? 0.75 : 1);
    if (this.away) return this.result(this.match ? '偏离路线' : '前往路线', towards(position, foot));

    const along = edge.offset + ratio * edge.length;
    const last = this.route.segments[this.route.segments.length - 1];
    const threshold = Math.min(15, this.length / 4);
    if (this.length - along <= threshold && fix.accuracy > 20) return this.result('等待精准定位');
    if (this.length - along <= threshold && distance(position, last[last.length - 1]) <= threshold) {
      this.arrived = true;
      this.match = { segment: this.route.segments.length - 1, index: last.length - 2,
        foot: last[last.length - 1], along: this.length };
      return this.result('已到达');
    }
    if (along >= this.length) return this.result(this.match ? '偏离路线' : '前往路线', towards(position, foot));
    if (this.match && along < previous - limit) return this.result('偏离路线', towards(position, this.match.foot));
    if (!this.match || along > previous) {
      this.match = { segment: edge.segment, index: edge.index, foot, along };
    }
    const remaining = this.length - this.match.along;
    if (this.route.transit) {
      const current = this.route.transit[this.match.segment];
      const next = this.route.transit[this.match.segment + 1];
      const left = routeLength(Math.max(0, this.segmentEnds[this.match.segment] - this.match.along));
      const cue = current.kind === '公交' ?
        (current.line || '公交') + ' · ' + (current.to ? current.to + '下车' : left + ' 后下车') :
        '步行 ' + left + (next?.kind === '公交' ? ' · 乘' + (next.line || '公交') : next ? ' 至途经点' : ' 至终点');
      return this.result('沿线行进', cue);
    }
    const next = this.cues.find(item => item.offset > this.match!.along + 2);
    const cue = next ? routeLength(next.offset - this.match.along) + ' 后' + next.action :
      remaining > threshold ? '沿线前往终点' : '接近终点';
    return this.result('沿线行进', cue);
  }
}
