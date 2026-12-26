import type { IFix } from './Fog';
import type { ISky } from './Satellites';
import type { Locale, Localizer } from './Localizer';
import { LIMIT } from './Fog';
import { numberText } from './Numbers';

export function followZoom(zoom: number): number {
  return zoom < 10 ? 17 : zoom;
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

export function motionReadings(fix: IFix, locale: Locale): IMotionReading[] {
  const readings: IMotionReading[] = [];
  if (fix.speed !== undefined && Number.isFinite(fix.speed) && fix.speed >= 0) {
    readings.push({ label: '速度', value: numberText(fix.speed * 3.6, locale, 1) + ' km/h' });
  }
  if (fix.altitude !== undefined && Number.isFinite(fix.altitude)) {
    readings.push({ label: '海拔', value: numberText(Math.round(fix.altitude), locale) + ' m' });
  }
  if (fix.course !== undefined && fix.course >= 0 && fix.course < 360) {
    readings.push({ label: '航向', value: Math.round(fix.course) % 360 + '°' });
  }
  return readings;
}

export interface IProviderFix {
  source: string;
  precision: number;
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
  return l10n.t(fix.source === '未知' ? '来源未知' : fix.source) + ' ±' + numberText(fix.precision, l10n.locale) + ' m';
}

export function locationSignal(point: IFix | undefined, now: number,
  mode: 'preview' | 'recording', satelliteOnly: boolean, sky?: ISky): ILocationSignal {
  const signal: ILocationSignal = { level: 0, quality: satelliteOnly ? '等待卫星定位' : '等待定位' };
  // Preview fixes can arrive 20 s apart on stationary devices.
  if (!point || !recent(point, now, mode === 'preview' ? 30000 : 10000)) return signal;
  const fix: IProviderFix = { source: point.source || '未知', precision: Math.ceil(point.accuracy), point };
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
