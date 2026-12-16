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
  bars: number;
  quality: string;
  precision: string;
}

export function locationSignal(point: IFix | undefined, now: number,
  mode: 'preview' | 'recording', sky?: ISky): ILocationSignal {
  // Preview fixes can arrive 20 s apart on stationary devices.
  if (!point || !recent(point, now, mode === 'preview' ? 30000 : 10000)) {
    return { source: '', bars: 0, quality: '等待定位', precision: '' };
  }
  const source = point.source || '未知';
  const precision = Math.ceil(point.accuracy) + ' m';
  // Only GNSS and RTK have a measured signal for the positioning source.
  // The active Wi-Fi or cellular connection may be unrelated to the fix.
  const mean = sky?.mean;
  if ((source !== '卫星' && source !== 'RTK') || !sky?.used || mean === undefined ||
    !Number.isFinite(mean) || mean <= 0) {
    return { source, bars: 0, quality: '强度未知', precision };
  }
  // Use the same rounded C/N₀ as the popover, in dB-Hz.
  const strength = Math.round(mean);
  const bars = strength >= 35 ? 4 : strength >= 30 ? 3 : strength >= 25 ? 2 : 1;
  const quality = bars === 4 ? '信号强' : bars === 3 ? '信号良好' : bars === 2 ? '信号一般' : '信号弱';
  return { source, bars, quality, precision };
}
