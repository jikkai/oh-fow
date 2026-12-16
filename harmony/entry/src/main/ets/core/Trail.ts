import type { IDelta, IFix } from './Fog';
import { distance, project, reliable, reveal } from './Fog';

export type TrackMode = '自动' | '常规' | '高速';
export type Movement = '识别中' | '常规' | '高速';

const NORMAL = 200 / 3.6;
export const MAX_SPEED = 1300 / 3.6;
export const GAP_MS = 15000;

class Leg {
  readonly from: IFix;
  readonly to: IFix;
  readonly seconds: number;
  readonly meters: number;
  readonly speed: number;
  readonly heading: number;

  constructor(from: IFix, to: IFix) {
    this.from = from;
    this.to = to;
    this.seconds = (to.time - from.time) / 1000;
    this.meters = distance(from, to);
    this.speed = this.meters / this.seconds;
    const longitude = (to.longitude - from.longitude + 540) % 360 - 180;
    this.heading = Math.atan2(longitude * Math.cos((to.latitude + from.latitude) * Math.PI / 360),
      to.latitude - from.latitude) * 180 / Math.PI;
  }

  fits(limit: number): boolean {
    // Ignore sub-millimetre roundoff at the exact speed boundary.
    return this.meters <= limit * this.seconds + 0.001;
  }

  aligned(heading: number): boolean {
    const turn = Math.abs((this.heading - heading + 540) % 360 - 180);
    return turn <= 30;
  }

  matches(speed: number, heading: number): boolean {
    return this.aligned(heading) && Math.abs(this.speed - speed) <= Math.max(5, speed * 0.3);
  }

  follows(previous: Leg): boolean {
    return this.matches(previous.speed, previous.heading);
  }
}

// Preview and recording use separate lifetimes. Only append() stages bitmap changes.
export class Trail {
  private last?: IFix;
  private previous?: Leg;
  private pending?: Leg;
  private tentative?: IFix;
  private applied?: IFix;
  private nearbyStep?: Leg;
  private steadySteps = 0;
  private latest = 0;
  private weak = false;
  private selection: TrackMode;
  satelliteOnly = false;
  rejection = '';
  newSegment = false;
  confirmedPair = false;
  movement: Movement = '识别中';

  constructor(mode: TrackMode = '自动') {
    this.selection = mode;
  }

  get mode(): TrackMode { return this.selection; }

  select(mode: TrackMode): void {
    if (this.mode === mode) return;
    this.selection = mode;
    // Keep a confirmed track continuous, but don't backfill a rejected
    // stretch when the user raises the speed ceiling.
    if (this.pending || this.tentative) this.interrupt();
  }

  interrupt(): void {
    this.last = undefined;
    this.applied = undefined;
    this.previous = undefined;
    this.pending = undefined;
    this.tentative = undefined;
    this.nearbyStep = undefined;
    this.weak = false;
    this.movement = '识别中';
  }

  private begin(point: IFix): IFix[] {
    this.interrupt();
    this.last = point;
    return [point];
  }

  private accept(leg: Leg, first?: Leg): IFix[] {
    this.confirmedPair = !!first;
    this.previous = leg;
    this.last = leg.to;
    // Keep the current classification around the boundary to avoid flicker.
    if (!leg.fits(NORMAL)) this.movement = '高速';
    else if (this.movement !== '高速' || leg.speed < 160 / 3.6) this.movement = '常规';
    return first ? [first.from, leg.from, leg.to] : [leg.from, leg.to];
  }

  // A single reported speed is not evidence of travel inside overlapping
  // error circles. Compare consecutive raw steps, not repeated distances
  // from the fixed map anchor, so reversals never accumulate as movement.
  private movingWithin(last: IFix, point: IFix): boolean {
    const prior = this.nearbyStep;
    const step = new Leg(prior?.to ?? last, point);
    this.nearbyStep = step;
    // A confirmed incoming track can also corroborate a slowing vehicle.
    const incoming = this.previous;
    if (!prior && incoming && !this.weak && !this.pending && step.aligned(incoming.heading) &&
      step.meters >= Math.max(3, last.accuracy, point.accuracy) &&
      step.speed + 0.001 >= incoming.speed / 2 && step.speed <= incoming.speed * 2) {
      this.nearbyStep = undefined;
      return true;
    }
    const consistent = prior && step.follows(prior) &&
      step.speed >= prior.speed / 2 && step.speed <= prior.speed * 2;
    this.steadySteps = step.meters < 0.2 ? 0 : consistent ? this.steadySteps + 1 : 1;
    return this.steadySteps >= 5;
  }

  observe(point: IFix, now: number): IFix[] | undefined {
    this.rejection = '';
    this.confirmedPair = false;
    const network = point.source === '网络' || point.source === '室内';
    if (!reliable(point, now)) {
      this.nearbyStep = undefined;
      this.rejection = point.accuracy > 35 ? '定位误差超过 35 m' :
        point.time < now - GAP_MS || point.time > now + 2000 ? '时间异常' : '位置无效';
      this.weak = true;
      this.pending = undefined;
      this.tentative = undefined;
      return undefined;
    }
    if (point.time <= this.latest) {
      this.rejection = '重复或乱序定位';
      return undefined;
    }
    this.latest = point.time;
    const last = this.last;
    const probe = this.tentative;
    this.tentative = undefined;
    if (this.satelliteOnly && point.source !== '卫星' && point.source !== 'RTK') {
      this.nearbyStep = undefined;
      this.pending = undefined;
      this.weak = true;
      this.rejection = '仅记录卫星定位';
      return undefined;
    }
    if (network && point.accuracy > 20) {
      this.nearbyStep = undefined;
      this.pending = undefined;
      this.weak = true;
      this.rejection = '网络或室内定位误差超过 20 m';
      return undefined;
    }
    const separation = last ? distance(last, point) : 0;
    const still = point.speed !== undefined && point.speed >= 0 && point.speed < 0.2;
    const radius = last ? last.accuracy + point.accuracy : 0;
    const hold = still || network || (last && point.time - last.time > GAP_MS);
    // Accuracy is an estimate. Give an isolated fix just beyond the two
    // radii a small margin before treating it as a departure from rest.
    const margin = network || this.weak || this.pending ? 0 : Math.min(3, radius * 0.3);
    const overlap = separation <= radius + margin + 0.001;
    if (hold || (overlap && this.pending)) this.nearbyStep = undefined;
    const walking = last && overlap && !hold && this.movingWithin(last, point);
    if (last && overlap && !walking) {
      // Refresh time only. Do not let small shifts walk the anchor across cells.
      this.last = { latitude: last.latitude, longitude: last.longitude, accuracy: last.accuracy, time: point.time };
      this.previous = undefined;
      this.pending = undefined;
      this.weak = false;
      this.movement = '常规';
      return [];
    }
    if (network) {
      // A single wireless fix is useful for display, but not proof of travel.
      const corroborated = probe && point.time - probe.time <= 30000 &&
        distance(probe, point) <= Math.max(probe.accuracy, point.accuracy);
      if (!corroborated) {
        this.tentative = point;
        this.rejection = '等待网络或室内定位确认';
        this.pending = undefined;
        return undefined;
      }
      // Do not bridge large provider changes or two clusters of network fixes.
      if (last && (separation > 100 || separation > NORMAL * (point.time - last.time) / 1000)) {
        return this.begin(point);
      }
    }
    if (!last) return this.begin(point);
    if (point.time - last.time > GAP_MS) return this.begin(point);

    const leg = new Leg(last, point);
    const limit = this.mode === '常规' ? NORMAL : MAX_SPEED;
    const prior = this.previous;
    const candidate = this.pending;
    const weak = this.weak;
    this.weak = false;
    this.pending = undefined;

    if (candidate) {
      const departure = this.nearbyStep;
      this.nearbyStep = undefined;
      const next = new Leg(candidate.to, point);
      // Two matching legs confirm the first fast fix. Commit both together
      // only now, so an isolated spike never leaves a permanent detour.
      if (candidate.fits(limit) && next.fits(limit) && next.follows(candidate)) {
        return this.accept(next, candidate);
      }
      if (candidate.fits(limit)) this.rejection = '速度或方向不连续';
      if (!leg.fits(limit) && next.fits(limit)) return this.begin(point);
      // A spike may have interrupted the first few steps out of a stop.
      // Reconnect only when the fix beyond the error circles confirms the
      // direction and speed of the held step, never through the spike.
      if (departure && departure.meters >= 3 && leg.fits(NORMAL) &&
        new Leg(departure.to, point).follows(departure)) return this.accept(leg);
    }
    if (!leg.fits(limit)) {
      this.rejection = '超出速度上限';
      this.pending = leg;
      return undefined;
    }

    if (!walking && leg.meters < Math.max(3, radius * 0.35)) {
      this.previous = undefined;
      this.movement = '常规';
      return [];
    }
    const follows = prior !== undefined && leg.follows(prior);
    const gap = leg.seconds > 2.5 && leg.meters > 100;
    // After a dropout, don't draw through a change of direction. At the
    // start of a trip there is no prior heading, so wait for the next fix.
    if (!follows && (weak || (gap && prior) || (candidate && leg.fits(NORMAL)))) return this.begin(point);

    const fast = !leg.fits(NORMAL);
    const established = this.movement === '高速';
    // In manual fast mode, receiver speed and course can verify the first
    // leg. Neither can override a conflicting track or the speed ceiling.
    const corroborated = this.mode === '高速' && !prior && !gap && point.speed !== undefined &&
      point.speed > NORMAL && point.speed <= MAX_SPEED && point.course !== undefined && leg.matches(point.speed, point.course);
    if ((fast && !(established && follows) && !corroborated) ||
      (!follows && (gap || established) && !candidate)) {
      this.pending = leg;
      return undefined;
    }
    if (!walking) this.nearbyStep = undefined;
    return this.accept(leg);
  }

  fogStatus(point: IFix): string {
    if (this.applied === point) return '参与消雾';
    if (this.tentative === point || (this.pending?.to === point &&
      this.pending.fits(this.mode === '常规' ? NORMAL : MAX_SPEED))) return '消雾待确认';
    return '未参与消雾';
  }

  append(blocks: Map<number, Uint8Array>, point: IFix, now: number): IDelta | undefined {
    const from = this.last;
    const path = this.observe(point, now);
    // Re-anchoring after stationary fixes age out does not imply lost travel.
    this.newSegment = path?.length === 1 && (!from || distance(from, point) > from.accuracy + point.accuracy);
    if (!path) return undefined;
    const changed = new Map<number, Uint8Array>();
    let area = 0;
    // The first vertex of a connected path is already in the database.
    for (let i = path.length > 1 ? 1 : 0; i < path.length; i++) {
      area += reveal(blocks, changed, project(path[i]), i ? project(path[i - 1]) : undefined).area;
    }
    // A path across known cells still participates. An empty path only
    // refreshes the stationary anchor and never calls reveal().
    if (path.length) this.applied = point;
    return { changed, area };
  }
}
