import type { IFix } from './Fog';
import type { ISky } from './Satellites';
import { LIMIT } from './Fog';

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

export function motionReadings(fix: IFix): IMotionReading[] {
  const readings: IMotionReading[] = [];
  if (fix.speed !== undefined && Number.isFinite(fix.speed) && fix.speed >= 0) {
    readings.push({ label: '速度', value: (fix.speed * 3.6).toFixed(1) + ' km/h' });
  }
  if (fix.altitude !== undefined && Number.isFinite(fix.altitude)) {
    readings.push({ label: '海拔', value: Math.round(fix.altitude) + ' m' });
  }
  if (fix.course !== undefined && fix.course >= 0 && fix.course < 360) {
    readings.push({ label: '航向', value: Math.round(fix.course) % 360 + '°' });
  }
  return readings;
}

export interface ILocationSignal {
  source: string;
  level: number;
  quality: string;
  satellitePrecision: string;
  otherPrecision: string;
}

// Always present the error with its provider. Never borrow a network fix
// for the satellite-only indicator, even if the sky still has a signal.
export function dockAccuracy(signal: ILocationSignal, satelliteOnly: boolean): string {
  const precision = signal.satellitePrecision || (satelliteOnly ? '' : signal.otherPrecision);
  if (!precision) return '';
  return (signal.source === '未知' ? '来源未知' : signal.source) + ' ±' + precision;
}

export function locationSignal(point: IFix | undefined, now: number,
  mode: 'preview' | 'recording', satelliteOnly: boolean, sky?: ISky): ILocationSignal {
  // Preview fixes can arrive 20 s apart on stationary devices.
  if (!point || !recent(point, now, mode === 'preview' ? 30000 : 10000)) {
    return { source: '', level: 0, quality: satelliteOnly ? '等待卫星定位' : '等待定位',
      satellitePrecision: '', otherPrecision: '' };
  }
  const source = point.source || '未知';
  const precision = Math.ceil(point.accuracy) + ' m';
  const satellite = source === '卫星' || source === 'RTK';
  const satellitePrecision = satellite ? precision : '';
  const otherPrecision = satellite ? '' : precision;
  if (!satelliteOnly) {
    const level = point.accuracy <= 10 ? 4 : point.accuracy <= 20 ? 3 : point.accuracy <= 35 ? 2 : 1;
    const quality = level === 4 ? '精度高' : level === 3 ? '精度良好' : level === 2 ? '精度一般' : '精度低';
    return { source, level, quality, satellitePrecision, otherPrecision };
  }
  if (!satellite) {
    return { source, level: 0, quality: '等待卫星定位', satellitePrecision, otherPrecision };
  }
  const strength = sky?.strongestMean;
  if (!sky?.used || strength === undefined || !Number.isFinite(strength) || strength <= 0) {
    return { source, level: 0, quality: '卫星信号未知', satellitePrecision, otherPrecision };
  }
  const level = strength >= 30 ? 4 : strength >= 20 ? 3 : strength >= 15 ? 2 : 1;
  const quality = level === 4 ? '信号强' : level === 3 ? '信号良好' : level === 2 ? '信号一般' : '信号弱';
  return { source, level, quality, satellitePrecision, otherPrecision };
}
