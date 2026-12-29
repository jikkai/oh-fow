import type { common, Permissions } from '@kit.AbilityKit';
import type { IFix } from '../core/Fog';
import type { RecordingEvent } from '../core/RecordingHealth';
import type { IRecordingState } from '../core/RecordingScreen';
import type { Movement, TrackMode } from '../core/Trail';
import type { IWifiRule } from '../core/WifiRule';
import type { ISession, Storage } from './Storage';
import { abilityAccessCtrl, wantAgent } from '@kit.AbilityKit';
import { backgroundTaskManager } from '@kit.BackgroundTasksKit';
import { geoLocationManager } from '@kit.LocationKit';
import { level } from '../core/Fog';
import { RecordingHealth } from '../core/RecordingHealth';
import { Trail } from '../core/Trail';
import { displayable } from '../core/Tracking';
import { wifiRule } from '../core/WifiRule';
import { emptySession } from './Storage';
import { WifiMonitor } from './WifiMonitor';

const APPROX: Permissions = 'ohos.permission.APPROXIMATELY_LOCATION';
const PRECISE: Permissions = 'ohos.permission.LOCATION';
const BACKGROUND: Permissions = 'ohos.permission.LOCATION_IN_BACKGROUND';

export interface IRecordingResult {
  session: ISession;
  area: number;
  footprint: Map<number, Uint8Array>;
}

export interface IGap {
  from: IFix;
  to: IFix;
}

function toFix(point: geoLocationManager.Location): IFix {
  let source: string | undefined;
  switch (point.sourceType) {
    case geoLocationManager.LocationSourceType.GNSS: source = '卫星'; break;
    case geoLocationManager.LocationSourceType.NETWORK: source = '网络'; break;
    case geoLocationManager.LocationSourceType.INDOOR: source = '室内'; break;
    case geoLocationManager.LocationSourceType.RTK: source = 'RTK'; break;
  }
  return { latitude: point.latitude, longitude: point.longitude, accuracy: point.accuracy, time: point.timeStamp,
    speed: point.speed, altitude: point.altitude, source,
    course: point.speed > 1 && point.direction >= 0 && point.direction < 360 ? point.direction : undefined };
}

export class Recorder implements IRecordingState {
  private context: common.UIAbilityContext;
  private store: Storage;
  private changed: (point?: IFix) => void;
  private trail: Trail;
  private anchor = 0;
  private taskId?: number;
  private resumeTime = 0;
  private taskEvent = 0;
  lastPoint?: IFix;
  private manager = abilityAccessCtrl.createAtManager();
  private timer = -1;
  private watching = false;
  running = false;
  background = false;
  private systemPaused = false;
  wifiPaused = false;
  private wifi = new WifiMonitor((paused: boolean) => this.setSuspended(paused, true));
  rule: IWifiRule;
  lastFix = 0;
  breaks = 0;
  filtered = '';
  readonly health = new RecordingHealth();
  onHealth: (event: RecordingEvent) => void = () => {};
  samples = 0;
  accepted = 0;
  gapTime = 0;
  gaps: IGap[] = [];
  acceptedPoint?: IFix;
  satelliteOnly: boolean;
  onExplored: (area: number, session: ISession, delta: number) => void = () => {};
  error = '';

  constructor(context: common.UIAbilityContext, store: Storage, changed: (point?: IFix) => void) {
    this.context = context;
    this.store = store;
    if (store.session.active) this.health.end(true);
    this.changed = changed;
    this.rule = wifiRule(store.value('wifiStop'));
    this.satelliteOnly = store.value('satelliteOnly') === '1';
    const value = store.value('trackMode');
    this.trail = new Trail(value === '常规' || value === '高速' ? value : '自动');
  }

  get suspended(): boolean { return this.systemPaused || this.wifiPaused; }

  setSatelliteOnly(enabled: boolean): void {
    if (this.running) throw new Error('请在记录结束后更改定位来源。');
    this.store.save('satelliteOnly', enabled ? '1' : '');
    this.satelliteOnly = enabled;
  }

  configureWifi(rule: IWifiRule): void {
    this.store.save('wifiStop', JSON.stringify(rule));
    this.rule = rule;
    if (this.running) this.wifi.watch(rule);
  }

  get mode(): TrackMode { return this.trail.mode; }
  get movement(): Movement { return this.trail.movement; }

  selectMode(mode: TrackMode): void {
    if (mode === this.mode) return;
    this.store.save('trackMode', mode);
    this.trail.select(mode);
  }

  private granted(permission: Permissions): boolean {
    return this.manager.checkAccessTokenSync(this.context.applicationInfo.accessTokenId, permission) === 0;
  }

  precise(): boolean { return this.granted(PRECISE); }
  allowed(): boolean { return this.granted(BACKGROUND); }
  enabled(): boolean {
    try { return geoLocationManager.isLocationEnabled(); } catch { return false; }
  }

  async permissions(inBackground: boolean): Promise<void> {
    if (!this.enabled()) throw new Error('请先在系统设置中开启定位服务。');
    if (!this.precise()) await this.manager.requestPermissionsFromUser(this.context, [APPROX, PRECISE]);
    if (!this.precise()) throw new Error('请在系统设置中允许精确位置。');
    if (inBackground && !this.allowed()) {
      try {
        await this.manager.requestPermissionsFromUser(this.context, [BACKGROUND]);
      } catch { /* Some systems require granting this in Settings. */ }
    }
  }

  async settings(): Promise<void> {
    if (!this.precise()) {
      await this.manager.requestPermissionOnSetting(this.context, [APPROX, PRECISE]);
    } else if (!this.allowed()) {
      await this.manager.requestPermissionOnSetting(this.context, [BACKGROUND]);
    }
  }

  // A recording already supplies fixes to the signal indicator. Only its
  // subscription may run in the background and write exploration cells.
  watchMap(active: boolean): void {
    const preview = active && (!this.running || this.wifiPaused);
    if (preview === this.watching) return;
    if (preview) {
      geoLocationManager.on('locationChange', {
        interval: 1, locationScenario: geoLocationManager.UserActivityScenario.SPORT
      }, this.preview);
      this.watching = true;
    } else {
      this.watching = false;
      try { geoLocationManager.off('locationChange', this.preview); } catch { /* Permission revoked. */ }
    }
  }

  private preview = (position: geoLocationManager.Location): void => {
    if (!this.watching || (this.running && !this.wifiPaused)) return;
    const fix = toFix(position);
    const now = Date.now();
    if (!displayable(fix, now) || (this.lastPoint && fix.time <= this.lastPoint.time)) return;
    this.trail.observe(fix, now);
    this.lastPoint = fix;
    this.changed(fix);
  };

  async locate(): Promise<IFix> {
    const cached = this.lastPoint;
    if (cached && displayable(cached, Date.now())) return cached;
    const fix = toFix(await geoLocationManager.getCurrentLocation());
    if (this.running && !this.wifiPaused) throw new Error('正在记录，等待实时位置。');
    if (this.lastPoint && this.lastPoint.time >= fix.time && displayable(this.lastPoint, Date.now())) return this.lastPoint;
    if (!displayable(fix, Date.now())) throw new Error('正在等待有效位置。');
    this.lastPoint = fix;
    return fix;
  }

  elapsed(now: number = Date.now()): number {
    return this.store.session.elapsed + (this.running && !this.suspended ? Math.max(0, now - this.anchor) : 0);
  }

  sinceFix(now: number): number {
    // Resuming resets the continuity check but preserves the last accepted fix.
    return Math.max(0, now - (this.lastFix || this.anchor));
  }

  waitingTooLong(now: number): boolean {
    return this.running && !this.suspended && this.health.overdue(now);
  }

  private sessionAt(now: number, active: boolean): ISession {
    const old = this.store.session;
    return { active, started: old.started, saved: now, elapsed: this.elapsed(now), gained: old.gained, startRank: old.startRank,
      samples: this.samples, accepted: this.accepted, gapTime: this.gapTime,
      lastFix: this.lastFix, breaks: this.breaks, filtered: this.filtered };
  }

  async start(): Promise<void> {
    if (this.running) return;
    if (!this.precise() || !this.enabled()) throw new Error('请允许精确位置并开启定位服务。');
    this.error = '';
    this.background = this.allowed();
    try {
      if (this.background) {
        const agent = await wantAgent.getWantAgent({
          wants: [{ bundleName: this.context.applicationInfo.name, abilityName: 'EntryAbility' }],
          requestCode: 1, operationType: wantAgent.OperationType.START_ABILITY,
          wantAgentFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
        });
        // The system owns the location notification and removes it with the task.
        const task = await backgroundTaskManager.startBackgroundRunning(this.context, ['location'], agent);
        this.taskId = task.continuousTaskId;
        backgroundTaskManager.on('continuousTaskCancel', this.cancel);
        backgroundTaskManager.on('continuousTaskSuspend', this.pause);
        backgroundTaskManager.on('continuousTaskActive', this.resume);
      }
      this.watchMap(false);
      this.trail = new Trail(this.mode);
      this.trail.satelliteOnly = this.satelliteOnly;
      // The first callback may be a cached fix, including after process recovery.
      const now = Date.now();
      this.resumeTime = now;
      this.systemPaused = false;
      this.wifiPaused = false;
      this.lastPoint = undefined;
      geoLocationManager.on('locationChange', {
        interval: 1, locationScenario: geoLocationManager.UserActivityScenario.SPORT
      }, this.receive);
      const last = this.store.session.active ? this.store.session : emptySession();
      this.lastFix = last.lastFix ?? 0;
      this.breaks = last.breaks ?? 0;
      this.filtered = last.filtered ?? '';
      this.samples = last.samples ?? 0;
      this.accepted = last.accepted ?? 0;
      this.gapTime = last.gapTime ?? 0;
      this.gaps = [];
      this.acceptedPoint = undefined;
      this.store.persist({ active: true, started: last.started || now, saved: now, elapsed: last.elapsed,
        startRank: last.startRank ?? level(Math.max(0, this.store.area - last.gained)).rank,
        samples: this.samples, accepted: this.accepted, gapTime: this.gapTime,
        gained: last.gained, lastFix: this.lastFix, breaks: this.breaks, filtered: this.filtered
      }, new Map<number, Uint8Array>(), this.store.area);
      this.anchor = now;
      this.running = true;
      this.health.start(now, this.lastFix > 0);
      this.timer = setInterval(() => {
        this.wifi.check(true);
        if (!this.precise() || !this.enabled() || (this.background && !this.allowed())) {
          this.interrupt('定位服务或授权已关闭。');
        } else {
          const event = this.health.check(Date.now());
          if (event) {
            this.onHealth(event);
            this.changed();
          }
        }
      }, 5000);
      this.wifi.watch(this.rule);
      this.changed();
    } catch (e) {
      await this.release();
      throw new Error('无法开始持续定位，请检查定位与后台运行权限后重试。');
    }
  }

  private receive = (position: geoLocationManager.Location): void => {
    if (!this.running || this.suspended || position.timeStamp < this.resumeTime) return;
    const point = toFix(position);
    const now = Date.now();
    const delta = this.trail.append(this.store.blocks, point, now);
    this.samples++;
    if (this.trail.rejection) this.filtered = this.trail.rejection;
    if (!delta) {
      if (this.trail.confirmingNetwork) this.health.confirmingNetwork();
      if (displayable(point, now) && (!this.lastPoint || point.time > this.lastPoint.time)) {
        this.lastPoint = point;
        if (!this.acceptedPoint && (this.satelliteOnly || point.source === '网络' || point.source === '室内')) {
          this.changed(point);
          return;
        }
      }
      this.changed();
      return;
    }
    if (this.trail.newSegment && this.acceptedPoint) {
      this.breaks++;
      this.gapTime += Math.max(0, point.time - this.acceptedPoint.time);
      this.gaps = [{ from: this.acceptedPoint, to: point }, ...this.gaps.slice(0, 19)];
    }
    this.acceptedPoint = point;
    this.accepted += this.trail.confirmedPair ? 2 : 1;
    this.lastFix = point.time;
    this.lastPoint = point;
    if (delta.changed.size || now - this.anchor >= 15000) {
      const previousArea = this.store.area;
      const previousSession = this.store.session;
      try {
        const session = this.sessionAt(now, true);
        session.gained += delta.area;
        this.store.persist(session, delta.changed, previousArea + delta.area);
        this.anchor = now;
      } catch {
        this.interrupt('无法保存本机进度，请检查存储空间。', false);
        return;
      }
      this.acceptedHealth(point, now);
      if (delta.area > 0) this.onExplored(previousArea, previousSession, delta.area);
    } else {
      this.acceptedHealth(point, now);
    }
    this.changed(point);
  };

  private acceptedHealth(point: IFix, now: number): void {
    const event = this.health.accept(point, now);
    if (event) this.onHealth(event);
  }

  private ownsTask(id: number): boolean {
    return this.running && this.background && (this.taskId === undefined || this.taskId === id);
  }

  private cancel = (event: backgroundTaskManager.ContinuousTaskCancelInfo): void => {
    if (!this.ownsTask(event.id)) return;
    this.interrupt(event.reason === backgroundTaskManager.ContinuousTaskCancelReason.USER_CANCEL ?
      '后台定位任务已被手动结束。' : '系统已结束后台任务。');
  };

  private pause = (event: backgroundTaskManager.ContinuousTaskSuspendInfo): void => {
    if (this.ownsTask(event.continuousTaskId)) this.setSuspended(event.suspendState);
  };

  private resume = (event: backgroundTaskManager.ContinuousTaskActiveInfo): void => {
    if (this.ownsTask(event.id)) this.setSuspended(false);
  };

  private setSuspended(paused: boolean, wifi: boolean = false): void {
    if (!this.running) return;
    if (!wifi) {
      this.taskEvent++;
      // A connection event could have been missed while the OS froze our process.
      if (!paused && this.systemPaused) this.wifi.check();
      if (!this.running) return;
    }
    if ((wifi ? this.wifiPaused : this.systemPaused) === paused) return;
    const wasPaused = this.suspended;
    const now = Date.now();
    if (!wasPaused) {
      try {
        this.store.persist(this.sessionAt(now, true), new Map<number, Uint8Array>(), this.store.area);
      } catch {
        this.interrupt('无法保存本机进度，请检查存储空间。');
        return;
      }
    }
    if (wifi) {
      if (!paused) this.watchMap(false);
      this.wifiPaused = paused;
      try {
        if (paused) geoLocationManager.off('locationChange', this.receive);
        else geoLocationManager.on('locationChange', {
          interval: 1, locationScenario: geoLocationManager.UserActivityScenario.SPORT
        }, this.receive);
      } catch {
        this.interrupt('Wi-Fi 切换后无法更新定位订阅，请重新开始记录。');
        return;
      }
    } else {
      this.systemPaused = paused;
    }
    if (!this.suspended) {
      // Never join across a Wi-Fi stop or an OS suspension, including queued fixes.
      this.resumeTime = now;
      this.anchor = now;
      this.trail = new Trail(this.mode);
      this.trail.satelliteOnly = this.satelliteOnly;
    }
    this.lastPoint = undefined;
    this.acceptedPoint = undefined;
    if (this.suspended) {
      const status = this.health.status;
      const event = this.health.pause(this.wifiPaused);
      if (this.health.status !== status) this.onHealth(event);
    } else {
      this.health.resume(now);
      this.onHealth('clear');
    }
    this.changed();
  }

  async checkBackgroundTask(): Promise<void> {
    this.wifi.check();
    const id = this.taskId;
    if (id === undefined || !this.ownsTask(id)) return;
    const event = this.taskEvent;
    const tasks = await backgroundTaskManager.getAllContinuousTasks(this.context, true);
    // A callback or explicit stop can supersede an in-flight foreground query.
    if (event !== this.taskEvent || !this.ownsTask(id)) return;
    const task = tasks.find(item => item.continuousTaskId === id);
    if (task) this.setSuspended(task.suspendState);
    else this.interrupt('系统已结束后台任务。');
  }

  interrupt(reason: string, save: boolean = true): void {
    if (!this.running) return;
    this.error = reason;
    if (save) {
      try {
        this.store.persist(this.sessionAt(Date.now(), true), new Map<number, Uint8Array>(), this.store.area);
      } catch { /* Leave the last successfully committed session intact. */ }
    }
    this.release().then(() => this.changed()).catch(() => this.changed());
    this.onHealth('interrupted');
  }

  async stop(): Promise<IRecordingResult> {
    const old = this.store.session;
    const last: ISession = this.running ? this.sessionAt(Date.now(), false) : {
      active: false, started: old.started, saved: old.saved, elapsed: old.elapsed, gained: old.gained,
      startRank: old.startRank,
      samples: old.samples, accepted: old.accepted, gapTime: old.gapTime,
      lastFix: old.lastFix, breaks: old.breaks, filtered: old.filtered
    };
    await this.release();
    // Persisting the end of a session detaches its bitmap. Keep it alive only
    // for the sheet, and never present a result on a failed commit.
    const footprint = this.store.highlights;
    this.store.persist(last, new Map<number, Uint8Array>(), this.store.area);
    this.error = '';
    this.health.end(false);
    this.onHealth('clear');
    this.changed();
    return { session: last, area: this.store.area, footprint };
  }

  async release(): Promise<void> {
    this.watchMap(false);
    this.running = false;
    this.health.end(this.store.session.active);
    this.wifi.stop();
    this.gaps = [];
    this.acceptedPoint = undefined;
    this.systemPaused = false;
    this.wifiPaused = false;
    this.taskEvent++;
    this.taskId = undefined;
    this.trail = new Trail(this.mode);
    this.lastPoint = undefined;
    clearInterval(this.timer);
    try { geoLocationManager.off('locationChange', this.receive); } catch { /* Already unsubscribed. */ }
    if (this.background) {
      this.background = false;
      try { backgroundTaskManager.off('continuousTaskCancel', this.cancel); } catch { /* Already cancelled. */ }
      try { backgroundTaskManager.off('continuousTaskSuspend', this.pause); } catch { /* Already removed. */ }
      try { backgroundTaskManager.off('continuousTaskActive', this.resume); } catch { /* Already removed. */ }
      try { await backgroundTaskManager.stopBackgroundRunning(this.context); } catch { /* Already stopped. */ }
    }
  }
}
