import type { ILevel } from './Fog';
import type { Localizer } from './Localizer';
import { level, levelSpan } from './Fog';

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
  if (mode === '本次点阵') return l10n.t('{0}/颗', l10n.units.smallArea(dotArea(activeStartRank ?? rank)));
  const step = levelSpan(rank) / laps(rank);
  const rounded = l10n.units.system === 'imperial' ? step : Math.round(step / 100) * 100;
  return l10n.t(rounded === step ? '{0}/圈' : '约{0}/圈', l10n.units.smallArea(rounded));
}

function sessionDotArea(area: number, session: IRingSession): number {
  return dotArea(session.startRank ?? level(Math.max(0, area - session.gained)).rank);
}

function magnifiedTurns(current: ILevel): number {
  const span = levelSpan(current.rank);
  return (span - current.remaining) * laps(current.rank) / span;
}

// Count completed units of the selected ring, never animation frames. The last
// gold lap already ends at the level boundary, so it earns just one pulse.
export function milestoneCount(mode: RingMode, area: number, session: IRingSession, delta: number): number {
  if (!(delta > 0) || !Number.isFinite(delta)) return 0;
  if (mode === '本次点阵') {
    const step = sessionDotArea(area, session);
    return Math.floor((session.gained + delta) / step) - Math.floor(session.gained / step);
  }
  const before = level(area);
  const after = level(area + delta);
  if (mode === '仅等级') return after.rank - before.rank;
  let count = Math.floor(magnifiedTurns(after)) - Math.floor(magnifiedTurns(before));
  for (let rank = before.rank; rank < after.rank; rank++) count += laps(rank);
  return count;
}

// Preserve whole turns for forward animation when a fix crosses the origin.
export function ringProgress(area: number, session: IRingSession, mode: RingMode): IRingProgress {
  const current = level(area);
  let turns = current.percent / 100;
  if (mode === '本次点阵') {
    turns = session.gained / (sessionDotArea(area, session) * DOTS);
  } else if (mode === '本级放大') {
    turns = magnifiedTurns(current);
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
    if (!session.started) return l10n.t('每新增 {0} 点亮一颗', l10n.units.smallArea(step));
    const dots = Math.floor(session.gained / step);
    if (!session.active) return l10n.t('上次点亮 {0} 颗', dots);
    const remaining = step - session.gained % step;
    return l10n.t('本次 {0} 颗 · 距下一颗 {1}', dots, l10n.units.remaining(remaining));
  }
  const current = level(area);
  const span = levelSpan(current.rank);
  const count = laps(current.rank);
  const turns = magnifiedTurns(current);
  const next = Math.floor(turns) + 1;
  if (next === count) return l10n.t('本级最后一圈');
  const remaining = (next * span - (span - current.remaining) * count) / count;
  return l10n.t('距下一圈还差 {0}', l10n.units.remaining(remaining));
}
