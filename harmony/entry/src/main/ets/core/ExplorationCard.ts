import type { Locale } from './Localizer';
import type { UnitSystem } from './Measurements';
import type { HealthStatus } from './RecordingHealth';
import { dayKey } from './Dav';
import { level } from './Fog';
import { Localizer } from './Localizer';
import { numberText } from './Numbers';

export interface IDailyGain {
  day: string;
  area: number;
}

export function dailyGain(previous: IDailyGain, now: number, added: number): IDailyGain {
  const day = dayKey(now);
  return { day, area: (day === previous.day ? previous.area : 0) + added };
}

// Only aggregate data crosses the widget boundary. Never send a database
// name, coordinates, or the recording bitmap to the launcher.
export interface ICardSnapshot {
  area: number;
  today: IDailyGain;
  status: HealthStatus;
  updated: number;
  locale: Locale;
  units: UnitSystem;
}

export interface ICardView {
  wide: boolean;
  rank: string;
  progress: number;
  dailyLabel: string;
  daily: string;
  unit: string;
  totalLabel: string;
  total: string;
  actionText: string;
  action: string;
  alert: boolean;
  recording: boolean;
}

export function liveRecording(data: ICardSnapshot, now: number): boolean {
  return data.status !== '未记录' && data.status !== '已中断' && now >= data.updated && now - data.updated <= 120000;
}

export function cardView(data: ICardSnapshot, wide: boolean, now: number): ICardView {
  const l10n = new Localizer(data.locale, '', data.units);
  const current = level(data.area);
  const idle = data.status === '未记录';
  const stale = !idle && data.status !== '已中断' && !liveRecording(data, now);
  const gain = dailyGain(data.today, now, 0).area;
  const daily = gain > 0 && gain < 1 ? l10n.units.smallArea(gain, 2) : l10n.units.change(gain);
  const boundary = daily.lastIndexOf(' ');
  return {
    wide, rank: 'Lv. ' + numberText(current.rank, l10n.locale), progress: current.percent,
    dailyLabel: l10n.t('今日新增'), daily: daily.slice(0, boundary), unit: daily.slice(boundary + 1),
    totalLabel: l10n.t('探索面积'), total: l10n.units.area(data.area),
    actionText: l10n.t(idle ? '开始记录' : stale ? '查看记录' : data.status),
    action: idle ? 'record' : 'status', alert: !idle && !stale && data.status !== '记录正常',
    recording: data.status === '记录正常' && !stale
  };
}
