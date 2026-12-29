import type { IFix } from './Fog';
import { distance } from './Fog';
import { GAP_MS, NETWORK_CONFIRMATION_MS } from './Trail';

export type HealthStatus = '未记录' | '等待定位' | '记录正常' | '定位不稳定' | '系统暂停' | 'Wi-Fi 暂停' | '已中断';
export type RecordingEvent = 'first' | 'recovered' | 'lost' | 'suspended' | 'interrupted' | 'stationary' | 'clear';
export type Reminder = 'anomaly' | 'fixHaptics' | 'stationary' | 'notify';
export interface IReminders {
  anomaly: boolean;
  fixHaptics: boolean;
  stationary: boolean;
  notify: boolean;
}

export function reminders(raw: string): IReminders {
  let value: IReminders | undefined;
  try { if (raw) value = JSON.parse(raw) as IReminders; } catch { /* Use the defaults. */ }
  return { anomaly: value?.anomaly !== false, fixHaptics: value?.fixHaptics !== false,
    stationary: value?.stationary !== false, notify: value?.notify === true };
}

const STILL_MS = 30 * 60 * 1000;

// Only fixes accepted by Trail advance this clock. Displayable positions can
// still be rejected, while a repeat visit can be valid without opening a cell.
export class RecordingHealth {
  status: HealthStatus = '未记录';
  stationary = false;
  private hadFix = false;
  private recovery = false;
  private reference = 0;
  private tolerance = GAP_MS;
  private rest?: IFix;
  private reminded = false;
  private since = 0;

  start(now: number, hadFix: boolean): void {
    this.hadFix = hadFix;
    this.recovery = hadFix;
    this.resume(now);
  }

  private resetRest(): void {
    this.rest = undefined;
    this.reminded = false;
    this.stationary = false;
  }

  pause(wifi: boolean): RecordingEvent {
    this.resetRest();
    this.recovery = !wifi && this.hadFix;
    this.status = wifi ? 'Wi-Fi 暂停' : '系统暂停';
    return wifi ? 'clear' : 'suspended';
  }

  resume(now: number): void {
    this.status = '等待定位';
    this.tolerance = GAP_MS;
    this.reference = now;
    this.resetRest();
  }

  end(interrupted: boolean): void {
    this.resetRest();
    this.status = interrupted ? '已中断' : '未记录';
  }

  // Network fixes on some devices arrive every 20 seconds. Allow the same
  // confirmation window as Trail without advancing the last accepted fix.
  confirmingNetwork(): void {
    if (this.status === '等待定位') this.tolerance = NETWORK_CONFIRMATION_MS;
  }

  overdue(now: number): boolean {
    return (this.status === '记录正常' || this.status === '等待定位' || this.status === '定位不稳定') &&
      now - this.reference > this.tolerance;
  }

  check(now: number): RecordingEvent | undefined {
    if (!this.overdue(now) || this.status === '定位不稳定') return undefined;
    this.status = '定位不稳定';
    this.recovery = this.hadFix;
    this.resetRest();
    return 'lost';
  }

  accept(point: IFix, now: number): RecordingEvent | undefined {
    const gap = this.overdue(now);
    const event = !this.hadFix ? 'first' : this.recovery || gap ? 'recovered' : undefined;
    this.status = '记录正常';
    this.tolerance = point.source === '网络' || point.source === '室内' ? NETWORK_CONFIRMATION_MS : GAP_MS;
    this.hadFix = true;
    this.reference = now;
    this.recovery = false;
    const anchor = this.rest;
    if (!anchor || gap || now < this.since ||
      distance(anchor, point) > Math.max(35, anchor.accuracy + point.accuracy)) {
      const clear = this.stationary;
      this.resetRest();
      this.rest = point;
      this.since = now;
      return event ?? (clear ? 'clear' : undefined);
    }
    if (!this.reminded && now - this.since >= STILL_MS) {
      this.reminded = true;
      this.stationary = true;
      return 'stationary';
    }
    return event;
  }
}
