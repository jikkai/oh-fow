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

export interface ILocationSignal {
  source: string;
  level: number;
  quality: string;
  precision: string;
}

export function locationSignal(point: IFix | undefined, now: number,
  mode: 'preview' | 'recording', satelliteOnly: boolean, sky?: ISky): ILocationSignal {
  // Preview fixes can arrive 20 s apart on stationary devices.
  if (!point || !recent(point, now, mode === 'preview' ? 30000 : 10000)) {
    return { source: '', level: 0, quality: '等待定位', precision: '' };
  }
  const source = point.source || '未知';
  const precision = Math.ceil(point.accuracy) + ' m';
  if (!satelliteOnly) {
    const level = point.accuracy <= 10 ? 4 : point.accuracy <= 20 ? 3 : point.accuracy <= 35 ? 2 : 1;
    const quality = level === 4 ? '精度高' : level === 3 ? '精度良好' : level === 2 ? '精度一般' : '精度低';
    return { source, level, quality, precision };
  }
  if (source !== '卫星' && source !== 'RTK') {
    return { source, level: 0, quality: '等待卫星定位', precision };
  }
  const strength = sky?.strongestMean;
  if (!sky?.used || strength === undefined || !Number.isFinite(strength) || strength <= 0) {
    return { source, level: 0, quality: '卫星信号未知', precision };
  }
  const level = strength >= 30 ? 4 : strength >= 20 ? 3 : strength >= 15 ? 2 : 1;
  const quality = level === 4 ? '信号强' : level === 3 ? '信号良好' : level === 2 ? '信号一般' : '信号弱';
  return { source, level, quality, precision };
}
