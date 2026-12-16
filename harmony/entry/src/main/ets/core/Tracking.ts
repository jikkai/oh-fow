import type { IFix } from './Fog';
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

// These bars describe location accuracy, not radio reception. A weak or
// rejected fix must never look as reliable as a recording-quality one.
export function signalBars(accuracy: number, weak: boolean): number {
  if (!Number.isFinite(accuracy) || accuracy <= 0) return 0;
  if (weak || accuracy > 35) return 1;
  if (accuracy > 20) return 2;
  return accuracy > 10 ? 3 : 4;
}

export interface ILocationSignal {
  bars: number;
  quality: string;
  precision: string;
}

export function locationSignal(point: IFix | undefined, now: number,
  mode: 'preview' | 'recording' | 'weak'): ILocationSignal {
  // Stationary devices can report at 20 s intervals. Allow for that in
  // the foreground indicator without relaxing marker or recording checks.
  const weak = mode === 'weak';
  if (!point || !recent(point, now, mode === 'preview' ? 30000 : 10000)) {
    return { bars: 0, quality: weak ? '信号弱' : '等待定位', precision: '' };
  }
  const bars = signalBars(point.accuracy, weak);
  const quality = bars === 4 ? '信号强' : bars === 3 ? '信号良好' : bars === 2 ? '信号一般' : '信号弱';
  return { bars, quality, precision: Math.ceil(point.accuracy) + ' m' };
}
