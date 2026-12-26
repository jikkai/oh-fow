import type { IFile } from './Archive';
import type { Locale, Localizer } from './Localizer';
import { numberText } from './Numbers';

export interface IInterval {
  start: number;
  end: number;
}

export interface ICalendarDay {
  number: number;
  date: number;
  indices: number[];
}

export interface IHistorySelection {
  files: IFile[];
  name: string;
  current: boolean;
  target: string;
  directory: string;
}

export function monthOf(time: number): number {
  const date = new Date(time);
  return date.getFullYear() * 12 + date.getMonth();
}

export function monthTitle(month: number, l10n: Localizer, year: boolean = true): string {
  const date = new Date(Math.floor(month / 12), month % 12, 1);
  if (!year) return date.toLocaleDateString(l10n.locale, { month: 'short' });
  return date.toLocaleDateString(l10n.locale, { month: 'short', year: 'numeric' });
}

export function calendarDate(time: number): number {
  return monthOf(time) * 32 + new Date(time).getDate();
}

export function shotDate(time: number, l10n: Localizer, year: boolean = false): string {
  if (!time) return l10n.t('日期未知');
  const d = new Date(time);
  if (year) return d.toLocaleDateString(l10n.locale, { year: 'numeric', month: 'short', day: 'numeric' });
  return d.toLocaleDateString(l10n.locale, { month: 'short', day: 'numeric' });
}

export function shotTime(time: number, seconds: boolean = false): string {
  if (!time) return '';
  const d = new Date(time);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].slice(0, seconds ? 3 : 2)
    .map((v: number) => String(v).padStart(2, '0')).join(':');
}

export function snapshotInfo(file: IFile, locale: Locale): string {
  const format = file.name.slice(-4).toUpperCase();
  if (!(file.size > 0)) return format;
  const size = file.size < 1048576 ? numberText(file.size / 1024, locale, 1) + ' KB' :
    numberText(file.size / 1048576, locale, 1) + ' MB';
  return format + ' · ' + size;
}

// Indices are chronological. Only the final endpoint can be the live map.
// Days without a reliable timestamp are never inferred from adjacent files.
export class Timeline {
  readonly files: IFile[];
  readonly months: number[] = [];
  readonly years: number[] = [];
  private byDate = new Map<number, number[]>();

  constructor(files: IFile[]) {
    this.files = files.filter(file => file.time > 0 && Number.isFinite(calendarDate(file.time)))
      .sort((a, b) => a.time - b.time || a.name.localeCompare(b.name));
    this.files.forEach((file: IFile, index: number) => {
      const month = monthOf(file.time);
      if (this.months[this.months.length - 1] !== month) this.months.push(month);
      const date = calendarDate(file.time);
      const indices = this.byDate.get(date) ?? [];
      indices.push(index);
      this.byDate.set(date, indices);
    });
    this.years = Array.from(new Set(this.months.map((month: number) => Math.floor(month / 12)))).reverse();
  }

  get current(): number {
    return this.files.length;
  }

  month(month: number): ICalendarDay[] {
    const year = Math.floor(month / 12);
    const m = month % 12;
    const leading = (new Date(year, m, 1).getDay() + 6) % 7;
    const total = new Date(year, m + 1, 0).getDate();
    const cells: ICalendarDay[] = [];
    for (let n = 1 - leading; n <= Math.ceil((leading + total) / 7) * 7 - leading; n++) {
      const date = month * 32 + n;
      if (n < 1 || n > total) cells.push({ number: 0, date, indices: [] });
      else cells.push({ number: n, date, indices: this.byDate.get(date) ?? [] });
    }
    return cells;
  }

  select(index: number, current: boolean = false): IInterval {
    if (index < 0 || index >= this.current) throw new Error('没有可对比的快照。');
    if (current || index === 0) return { start: index, end: this.current };
    return { start: index - 1, end: index };
  }

  edit(interval: IInterval, side: '基准' | '对照', index: number): IInterval {
    const other = side === '基准' ? interval.end : interval.start;
    if (index === other) throw new Error('请选择另一份快照。');
    return { start: Math.min(other, index), end: Math.max(other, index) };
  }

  shift(interval: IInterval, step: number): IInterval | undefined {
    const start = interval.start + step;
    const end = interval.end + step;
    if (start < 0 || end > this.current) return undefined;
    return { start, end };
  }
}
