import { changeText, level, levelSpan } from './Fog';

export type RingMode = '仅等级' | '本级放大' | '本次点阵';

export function readRingMode(value: string): RingMode {
  return value === '仅等级' || value === '本次点阵' ? value : '本级放大';
}

export interface IRingProgress {
  mode: RingMode;
  rank: number;
  percent: number;
  turns: number;
}

export const DOTS = 10;
const DOT_AREA = 500;

// Preserve whole turns for forward animation when a fix crosses the origin.
export function ringProgress(area: number, gained: number, mode: RingMode): IRingProgress {
  const current = level(area);
  const turns = mode === '本次点阵' ? gained / (DOT_AREA * DOTS) :
    mode === '仅等级' ? current.percent / 100 : current.percent;
  return { mode, rank: current.rank, percent: current.percent, turns };
}

export function turnFill(turns: number, mode: RingMode): number {
  const fraction = turns % 1;
  // A completed set stays lit until there is progress towards the next set.
  return mode === '本次点阵' && turns > 0 && fraction === 0 ? 1 : fraction;
}

export function ringHint(area: number, gained: number, mode: RingMode, active: boolean, started: boolean): string {
  if (mode === '仅等级') return '';
  if (mode === '本次点阵') {
    if (!started) return '每新增 ' + DOT_AREA + ' m² 点亮一颗';
    const dots = Math.floor(gained / DOT_AREA);
    const remaining = Math.ceil(DOT_AREA - gained % DOT_AREA);
    if (!active) return '上次点亮 ' + dots + ' 颗';
    return '本次 ' + dots + ' 颗 · 距下一颗 ' + remaining + ' m²';
  }
  const current = level(area);
  const target = Math.floor(current.percent) + 1;
  const step = levelSpan(current.rank) / 100;
  const left = current.remaining - (100 - target) * step;
  if (target === 100) return '本级最后一圈 · ' + changeText(step);
  return '距 ' + target + '% 还差 ' + changeText(Math.ceil(left));
}
