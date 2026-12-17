import type { Localizer } from './Localizer';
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

export function ringScale(mode: RingMode, rank: number, l10n: Localizer, activeStartRank?: number): string {
  if (mode === '仅等级') return l10n.t('100% 一圈');
  if (mode === '本次点阵') return l10n.t('{0} m²/颗', dotArea(activeStartRank ?? rank));
  const step = levelSpan(rank) / laps(rank);
  const rounded = Math.round(step / 100) * 100;
  return l10n.t(rounded === step ? '{0} m²/圈' : '约{0} m²/圈', rounded);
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

export function ringHint(area: number, session: IRingSession, mode: RingMode, l10n: Localizer): string {
  if (mode === '仅等级') return '';
  if (mode === '本次点阵') {
    const step = sessionDotArea(area, session);
    if (!session.started) return l10n.t('每新增 {0} m² 点亮一颗', step);
    const dots = Math.floor(session.gained / step);
    if (!session.active) return l10n.t('上次点亮 {0} 颗', dots);
    const remaining = Math.ceil(step - session.gained % step);
    return l10n.t('本次 {0} 颗 · 距下一颗 {1} m²', dots, remaining);
  }
  const current = level(area);
  const span = levelSpan(current.rank);
  const count = laps(current.rank);
  const advanced = (span - current.remaining) * count;
  const next = Math.floor(advanced / span) + 1;
  if (next === count) return l10n.t('本级最后一圈');
  const remaining = Math.ceil((next * span - advanced) / count);
  return l10n.t('距下一圈还差 {0}', changeText(remaining, l10n.locale));
}
