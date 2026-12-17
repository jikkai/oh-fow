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

interface IRingSession {
  gained: number;
  startRank?: number;
  active: boolean;
  started: number;
}

export const DOTS = 10;

// Let goals grow more slowly than the area needed to level up. Round to
// 50 m² per dot so the target is legible and changes only occasionally.
function dotArea(rank: number): number {
  return Math.min(800, 100 + 50 * Math.round(Math.sqrt(rank) / 2.5));
}

function laps(rank: number): number {
  // Divide the entire level evenly so there is no short final lap.
  return Math.ceil(levelSpan(rank) / (DOTS * dotArea(rank)));
}

export function ringScale(mode: RingMode, rank: number, activeStartRank?: number): string {
  if (mode === '仅等级') return '100% 一圈';
  if (mode === '本次点阵') return dotArea(activeStartRank ?? rank) + ' m²/颗';
  const step = levelSpan(rank) / laps(rank);
  const rounded = Math.round(step / 100) * 100;
  return (rounded === step ? '' : '约') + rounded + ' m²/圈';
}

function sessionDotArea(area: number, session: IRingSession): number {
  return dotArea(session.startRank ?? level(Math.max(0, area - session.gained)).rank);
}

// Preserve whole turns for forward animation when a fix crosses the origin.
export function ringProgress(area: number, session: IRingSession, mode: RingMode): IRingProgress {
  const current = level(area);
  let turns = current.percent / 100;
  if (mode === '本次点阵') {
    turns = session.gained / (sessionDotArea(area, session) * DOTS);
  } else if (mode === '本级放大') {
    const span = levelSpan(current.rank);
    turns = (span - current.remaining) * laps(current.rank) / span;
  }
  return { mode, rank: current.rank, percent: current.percent, turns };
}

export function turnFill(turns: number, mode: RingMode): number {
  const fraction = turns % 1;
  // A completed set stays lit until there is progress towards the next set.
  return mode === '本次点阵' && turns > 0 && fraction === 0 ? 1 : fraction;
}

export function ringHint(area: number, session: IRingSession, mode: RingMode): string {
  if (mode === '仅等级') return '';
  if (mode === '本次点阵') {
    const step = sessionDotArea(area, session);
    if (!session.started) return '每新增 ' + step + ' m² 点亮一颗';
    const dots = Math.floor(session.gained / step);
    if (!session.active) return '上次点亮 ' + dots + ' 颗';
    const remaining = Math.ceil(step - session.gained % step);
    return '本次 ' + dots + ' 颗 · 距下一颗 ' + remaining + ' m²';
  }
  const current = level(area);
  const span = levelSpan(current.rank);
  const count = laps(current.rank);
  const advanced = (span - current.remaining) * count;
  const next = Math.floor(advanced / span) + 1;
  if (next === count) return '本级最后一圈';
  const remaining = Math.ceil((next * span - advanced) / count);
  return '距下一圈还差 ' + changeText(remaining);
}
