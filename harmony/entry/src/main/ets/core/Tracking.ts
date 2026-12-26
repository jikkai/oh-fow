import type { IFix } from './Fog';
import type { ISky } from './Satellites';
import type { Localizer } from './Localizer';
import type { Measurements } from './Measurements';
import { bearing } from './Bearing';
import { LIMIT } from './Fog';

export function followZoom(zoom: number): number {
  return zoom < 10 ? 17 : zoom;
}

// A turn changes the camera only while following. The device compass still
// controls the blue pointer, independently of the direction of travel.
export class FollowCamera {
  private heading?: number;
  private scale?: number;
  private pending?: number;
  private since = 0;
  private last = 0;

  direction(point: IFix): number {
    const course = point.course;
    if (course !== undefined && point.accuracy <= 30 && (point.speed ?? 0) > 1 &&
      Number.isFinite(course) && course >= 0 && course < 360) {
      const previous = this.heading;
      const turn = previous === undefined ? 180 : Math.abs((course - previous + 540) % 360 - 180);
      if (turn >= 4) this.heading = turn > 60 ? course : bearing(previous, course, 0);
    }
    return this.heading ?? 0;
  }

  zoom(point: IFix, fallback: number): number {
    const speed = point.speed;
    if (speed === undefined || !Number.isFinite(speed) || speed < 0 || point.accuracy > 30) {
      this.pending = undefined;
      return this.scale ?? fallback;
    }
    // Speeds are in m/s. Require sustained changes so that a traffic light
    // or a noisy reading at the edge of a band does not pump the zoom.
    const target = speed >= 9 ? 15 : speed >= 3 ? 16 : 17;
    if (this.scale === undefined || point.time - this.last > 30000) {
      this.scale = target;
      this.pending = undefined;
    } else if (target === this.scale || point.time < this.last) {
      this.pending = undefined;
    } else if (target !== this.pending) {
      this.pending = target;
      this.since = point.time;
    } else if (point.time - this.since >= 4000) {
      this.scale = target;
      this.pending = undefined;
    }
    this.last = point.time;
    return this.scale;
  }
}

function recent(fix: IFix, now: number, maxAge: number): boolean {
  return Math.abs(fix.latitude) <= LIMIT && Math.abs(fix.longitude) <= 180 &&
    Number.isFinite(fix.accuracy) && fix.accuracy > 0 && fix.time >= now - maxAge && fix.time <= now + 2000;
}

// A display fix never grants permission to clear fog.
export function displayable(fix: IFix, now: number): boolean {
  return recent(fix, now, 10000);
}

export interface IMotionReading {
  label: string;
  value: string;
}

export function motionReadings(fix: IFix, units: Measurements): IMotionReading[] {
  const readings: IMotionReading[] = [];
  if (fix.speed !== undefined && Number.isFinite(fix.speed) && fix.speed >= 0) {
    readings.push({ label: '速度', value: units.speed(fix.speed) });
  }
  if (fix.altitude !== undefined && Number.isFinite(fix.altitude)) {
    readings.push({ label: '海拔', value: units.altitude(fix.altitude) });
  }
  if (fix.course !== undefined && fix.course >= 0 && fix.course < 360) {
    readings.push({ label: '航向', value: Math.round(fix.course) % 360 + '°' });
  }
  return readings;
}

export interface IProviderFix {
  source: string;
  point: IFix;
}

export interface ILocationSignal {
  level: number;
  quality: string;
  satellite?: IProviderFix;
  network?: IProviderFix;
  other?: IProviderFix;
}

// A position and all its readings belong to the same provider.
export function dockAccuracy(signal: ILocationSignal, satelliteOnly: boolean, l10n: Localizer): string {
  const fix = signal.satellite ?? (satelliteOnly ? undefined : signal.network ?? signal.other);
  if (!fix) return '';
  return l10n.t(fix.source === '未知' ? '来源未知' : fix.source) + ' ±' + l10n.units.accuracy(fix.point.accuracy);
}

export function locationSignal(point: IFix | undefined, now: number,
  mode: 'preview' | 'recording', satelliteOnly: boolean, sky?: ISky): ILocationSignal {
  const signal: ILocationSignal = { level: 0, quality: satelliteOnly ? '等待卫星定位' : '等待定位' };
  // Preview fixes can arrive 20 s apart on stationary devices.
  if (!point || !recent(point, now, mode === 'preview' ? 30000 : 10000)) return signal;
  const fix: IProviderFix = { source: point.source || '未知', point };
  if (fix.source === '卫星' || fix.source === 'RTK') signal.satellite = fix;
  else if (fix.source === '网络') signal.network = fix;
  else signal.other = fix;
  if (!satelliteOnly) {
    const level = point.accuracy <= 10 ? 4 : point.accuracy <= 20 ? 3 : point.accuracy <= 35 ? 2 : 1;
    signal.level = level;
    signal.quality = level === 4 ? '精度高' : level === 3 ? '精度良好' : level === 2 ? '精度一般' : '精度低';
  } else if (signal.satellite) {
    const strength = sky?.strongestMean;
    if (!sky?.used || strength === undefined || !Number.isFinite(strength) || strength <= 0) {
      signal.quality = '卫星信号未知';
    } else {
      const level = strength >= 30 ? 4 : strength >= 20 ? 3 : strength >= 15 ? 2 : 1;
      signal.level = level;
      signal.quality = level === 4 ? '信号强' : level === 3 ? '信号良好' : level === 2 ? '信号一般' : '信号弱';
    }
  }
  return signal;
}
