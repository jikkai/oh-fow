import type { common } from '@kit.AbilityKit';
import type { Appearance } from '../core/Appearance';
import type { IFix } from '../core/Fog';
import type { RingMode } from '../core/LevelProgress';
import type { IStyle } from '../core/Mist';
import type { IRoute } from '../core/Route';
import type { IGuidance } from '../core/RouteGuidance';
import type { ISky } from '../core/Satellites';
import type { IHistorySelection } from '../core/Timeline';
import type { IMotionReading, IProviderFix } from '../core/Tracking';
import type { Movement, TrackMode } from '../core/Trail';
import type { IWifiRule } from '../core/WifiRule';
import type { IGap } from '../services/Recorder';
import type { IRestore, ISession } from '../services/Storage';
import { ConfigurationConstant } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { window } from '@kit.ArkUI';
import { MapComponent } from '@kit.MapKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { lightStatusIcons, readAppearance, usesDarkColors } from '../core/Appearance';
import { Drawing } from '../core/Drawing';
import { Eraser } from '../core/Eraser';
import { readRingMode, ringHint, ringProgress } from '../core/LevelProgress';
import { RecordingScreen } from '../core/RecordingScreen';
import { RouteDraft } from '../core/Route';
import { satelliteCount, signalStrength } from '../core/Satellites';
import { shotDate } from '../core/Timeline';
import { displayable, dockAccuracy, locationSignal, motionReadings } from '../core/Tracking';
import { areaText, changeText, coverageText, duration, formatLevelPercent, level } from '../core/Fog';
import { Backup } from '../services/Backup';
import { MapScene } from '../services/MapScene';
import { Recorder } from '../services/Recorder';
import { SkyMonitor } from '../services/SkyMonitor';
import { emptySession, Storage } from '../services/Storage';
import { DatabasesPage } from './DatabasesPage';
import { DrawingPanel } from './DrawingPanel';
import { EraserPanel } from './EraserPanel';
import { ExplorationCalendar } from './ExplorationCalendar';
import { ExplorationMap } from './ExplorationMap';
import { ProgressNotice, showNotice } from './Feedback';
import { FogSample } from './FogSample';
import { LevelRing } from './LevelRing';
import { OpenSourceLicenses } from './OpenSourceLicenses';
import { RecordButton } from './RecordButton';
import { RoutePanel } from './RoutePanel';
import { SatelliteChart } from './SatelliteChart';
import { SettingsPage } from './SettingsPage';
import { WifiSettings } from './WifiSettings';
import { Vault, VaultState, VAULT_PAGES } from './Vault';

type MapPanel = '地图与迷雾' | '操作';
type MapLayer = 'traffic' | 'transit' | 'roadNames';
type Insight = '探索' | '定位';

@Entry
@Component
struct Index {
  @StorageLink('foreground') @Watch('foregroundChanged') foreground: boolean = true;
  @StorageLink('statusBarHeight') top: number = 0;
  @StorageLink('safeLeft') safeLeft: number = 0;
  @StorageLink('safeRight') safeRight: number = 0;
  @StorageLink('navigationHeight') @Watch('insetsChanged') bottom: number = 0;
  @StorageLink('darkMode') @Watch('updateColors') darkMode: boolean = false;
  @State appearance: Appearance = '跟随系统';
  @State compact: boolean = false;
  @State showSummary: boolean = false;
  @State @Watch('signalPopupChanged') showSignal: boolean = false;
  @State showCoverage: boolean = false;
  @State ringMode: RingMode = '本级放大';
  @State following: boolean = false;
  @State editing: boolean = false;
  private edit?: Eraser | Drawing;
  @State planning: boolean = false;
  @State mapHeight: number = 640;
  @State guidance?: IGuidance = undefined;
  private wasHidden = false;
  private draft?: RouteDraft;
  private hiddenMarker = false;
  @State vault: VaultState = new VaultState();
  @State latestSnapshot: string = '';
  @State insight: Insight = '探索';
  @State comparing: boolean = false;
  private historySelection?: IHistorySelection;
  @State ready: boolean = false;
  @State database: string = '';
  @State failure: string = '';
  @State status: string = '';
  @State cameraWarning: boolean = false;
  @State dockPrecision: string = '';
  @State signalQuality: string = '未定位';
  @State signalLevel: number = 0;
  @State trackMode: TrackMode = '自动';
  @State movement: Movement = '识别中';
  private skyMonitor = new SkyMonitor();
  private insightsVisible = false;
  @State sky?: ISky = undefined;
  @State skyStatus: string = '';
  @State satelliteFix?: IProviderFix = undefined;
  @State networkFix?: IProviderFix = undefined;
  @State otherFix?: IProviderFix = undefined;
  @State lastFix: number = 0;
  @State fixInterval: string = '';
  @State systemPaused: boolean = false;
  @State filtered: string = '';
  @State breaks: number = 0;
  @State samples: number = 0;
  @State accepted: number = 0;
  @State gapTime: number = 0;
  @State gaps: IGap[] = [];
  @State satelliteOnly: boolean = false;
  @State wifi: IWifiRule = { enabled: false, networks: [] };
  @State wifiPaused: boolean = false;
  @State keepScreenOn: boolean = false;
  @State backgroundActive: boolean = false;
  @State warning: string = '';
  @State running: boolean = false;
  @State pending: boolean = false;
  @State area: number = 0;
  @State elapsed: number = 0;
  @State session: ISession = emptySession();
  @State style: IStyle = { white: false, heavy: false, width: 1 };
  @State satellite: boolean = false;
  @State traffic: boolean = false;
  @State transit: boolean = false;
  @State roadNames: boolean = false;
  @State showPanel: boolean = false;
  @State panelTitle: MapPanel = '地图与迷雾';
  private panelClosing = false;
  private nextPanel?: MapPanel;
  @State precise: boolean = false;
  @State locationOn: boolean = false;
  @State allowed: boolean = false;
  private ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
  private screen = new RecordingScreen((on: boolean) => this.ctx.windowStage.getMainWindowSync().setWindowKeepScreenOn(on),
    (error: Error) => {
      hilog.warn(0, 'Fow', 'Cannot update screen timeout %{public}s', error.message);
      if (this.foreground && this.ready) this.toast('无法调整屏幕常亮状态。');
    });
  private paths: NavPathStack = new NavPathStack();
  private scene?: MapScene;
  private store?: Storage;
  private recorder?: Recorder;
  private timer: number = -1;
  private recovered = false;
  @State mapVisible: boolean = true;
  @State mapReady: boolean = false;
  private preview = 0;

  aboutToAppear(): void {
    this.load().catch((error: Error) => {
      hilog.error(0, 'Fow', 'Open failed %{public}s', error.message);
      this.failure = '无法打开本机探索数据，请检查可用空间后重新打开。';
    });
  }

  private async load(): Promise<void> {
    const store = await Storage.open(this.ctx);
    this.store = store;
    this.database = store.databaseName;
    this.style = store.style;
    const appearance = readAppearance(store.value('appearance'));
    if (appearance !== this.appearance && !this.applyAppearance(appearance)) this.toast('无法应用外观设置。');
    this.showCoverage = store.value('dockMetric') === 'coverage';
    this.ringMode = readRingMode(store.value('levelRing'));
    this.keepScreenOn = store.value('keepScreenOn') === '1';
    this.satelliteOnly = store.value('satelliteOnly') === '1';
    this.transit = store.value('transit') === '1';
    this.roadNames = store.value('roadNames') === '1';
    this.scene = new MapScene(this.ctx, store, this.mapPadding(), this.dark(),
      (message: string) => { this.status = message; }, () => { if (!this.editing && !this.planning) this.fold(!this.compact); },
      (active: boolean) => { this.following = active; }, () => {
        this.traffic = this.scene!.traffic;
        this.mapReady = true;
        this.mapVisibility();
      });
    this.scene.onCameraWarning = (visible: boolean) => { this.cameraWarning = visible; };
    this.satellite = this.scene.satellite;
    this.recorder = this.newRecorder(store);
    this.ready = true;
    this.systemBars(true);
    this.foregroundChanged();
    this.timer = setInterval(() => {
      if (this.foreground && this.recorder?.running) this.elapsed = this.recorder.elapsed();
      // A stalled provider emits no callback to expire the last accuracy.
      if (this.foreground && (this.insightsVisible || (this.mapVisible && !this.editing))) {
        const recorder = this.recorder;
        if (recorder && (recorder.enabled() !== this.locationOn ||
          recorder.precise() !== this.precise || recorder.allowed() !== this.allowed)) {
          this.sync();
          this.mapVisibility();
        } else this.refreshSignal();
      }
    }, 1000);
  }

  private newRecorder(store: Storage): Recorder {
    const recorder = new Recorder(this.ctx, store, (point?: IFix) => {
      if (this.store === store) this.sync(point);
    });
    this.wifi = recorder.rule;
    return recorder;
  }

  private databaseChanged(store: Storage): void {
    this.database = store.databaseName;
    const switched = store !== this.store;
    if (switched) {
      this.preview++;
      this.recorder?.release().catch(() => hilog.warn(0, 'Fow', 'Cannot release location preview'));
      this.store = store;
      this.recorder = this.newRecorder(store);
      this.recovered = false;
      this.scene!.setDatabase(store);
    }
    this.sync();
    const pages = this.paths.getAllPathName();
    if (pages[pages.length - 2] === '存档与备份') {
      this.vault.refresh(store);
    } else if (switched) {
      this.vault = new VaultState();
    }
    if (switched) {
      this.paths.pop();
      this.toast('已切换至「' + this.database + '」');
    }
  }

  aboutToDisappear(): void {
    this.ready = false;
    this.screen.update(this.keepScreenOn, false);
    this.mapReady = false;
    this.preview++;
    clearInterval(this.timer);
    this.skyMonitor.watch(false);
    this.scene?.destroy();
    this.shutdown().catch(() => hilog.warn(0, 'Fow', 'Cannot close storage'));
  }

  private async shutdown(): Promise<void> {
    await this.recorder?.release();
    await this.store?.close();
  }

  private mapPadding(): number {
    return this.getUIContext().vp2px(this.guidance ? 133 : this.planning ? 169 :
      this.compact && !this.editing ? 69 : 113) + this.bottom;
  }

  private fold(compact: boolean): void {
    if (compact === this.compact) return;
    this.getUIContext().animateTo({ duration: 210, curve: Curve.EaseOut }, () => { this.compact = compact; });
    this.insetsChanged();
  }

  private insetsChanged(): void {
    this.scene?.insets(this.mapPadding());
  }

  private signalPopupChanged(): void {
    if (this.showSignal) {
      this.showSummary = false;
      this.sync();
    }
  }

  private watchSky(): void {
    const active = this.foreground && (this.insightsVisible || (this.mapVisible && this.mapReady && !this.editing)) &&
      this.locationOn && this.precise && (!this.recorder?.suspended || this.recorder.wifiPaused);
    this.skyMonitor.watch(active);
    if (!active) this.sky = undefined;
  }

  private saveWifi(rule: IWifiRule): boolean {
    try {
      this.recorder!.configureWifi(rule);
      this.wifi = rule;
      return true;
    } catch {
      this.toast('无法保存 Wi-Fi 设置。');
      return false;
    }
  }

  private setKeepScreenOn(enabled: boolean): void {
    if (enabled === this.keepScreenOn) return;
    try {
      this.store!.save('keepScreenOn', enabled ? '1' : '');
      this.keepScreenOn = enabled;
      this.screen.update(enabled, this.foreground, this.recorder);
    } catch {
      this.toast('无法保存屏幕常亮设置。');
    }
  }

  private mapVisibility(): void {
    const recorder = this.recorder;
    const onMap = this.foreground && this.mapReady && this.mapVisible && !this.editing;
    const available = !!recorder && recorder.precise() && recorder.enabled();
    const active = onMap && available;
    // The dock needs live fixes and satellite reports even with the marker hidden.
    try {
      recorder?.watchMap(active || (this.foreground && this.insightsVisible && available));
    } catch {
      this.toast('无法持续更新当前位置，请检查定位权限。');
      this.scene?.track(false);
    }
    this.watchSky();
    this.scene?.active(active && !this.hiddenMarker);
    if ((onMap && !available) || this.editing || this.hiddenMarker) this.scene?.clearPoint();
    const request = ++this.preview;
    if (!active || !recorder || this.hiddenMarker) return;
    if (recorder.running && !recorder.wifiPaused) {
      const point = this.guidance ? recorder.lastPoint : recorder.acceptedPoint ?? recorder.lastPoint;
      if (point && displayable(point, Date.now())) this.sync(point);
      return;
    }
    recorder.locate().then((point: IFix) => {
      if (this.preview === request && (!recorder.running || recorder.wifiPaused)) this.sync(point);
    }).catch(() => { /* A live update can still provide the first position. */ });
  }

  private foregroundChanged(): void {
    if (!this.foreground) {
      this.scene?.flushCamera();
      this.screen.update(this.keepScreenOn, false);
    }
    this.mapVisibility();
    if (!this.recorder || !this.store) return;
    if (this.foreground) {
      this.recorder.checkBackgroundTask().catch(() => hilog.warn(0, 'Fow', 'Cannot query location task state'));
      this.sync();
      this.autoBackup();
    } else if (!this.recorder.background) {
      this.recorder.interrupt('仅前台记录，离开应用后已中断。');
    }
  }

  private autoBackup(): void {
    if (!this.store) return;
    const store = this.store;
    new Backup(store).upload(false).catch(() => hilog.warn(0, 'Fow', 'Backup deferred'))
      .finally(() => { if (this.store === store && this.paths.size()) this.vault.refresh(store); })
      .catch(() => hilog.warn(0, 'Fow', 'Archive status unavailable'));
  }

  private refreshSignal(): void {
    const recorder = this.recorder;
    if (!recorder) return;
    const now = Date.now();
    const weak = recorder.waitingTooLong(now);
    const unavailable = !this.locationOn ? '定位已关闭' : !this.precise ? '精确位置未授权' :
      recorder.suspended && !recorder.wifiPaused ? '定位已暂停' : '';
    const sky = this.skyMonitor.current(now);
    const signal = locationSignal(unavailable ? undefined : recorder.lastPoint, now,
      !this.running || recorder.wifiPaused ? 'preview' : 'recording', this.satelliteOnly, sky);
    this.signalLevel = signal.level;
    this.signalQuality = unavailable || signal.quality;
    this.dockPrecision = dockAccuracy(signal, this.satelliteOnly);
    this.trackMode = recorder.mode;
    this.movement = weak || !this.dockPrecision || (recorder.lastPoint?.accuracy ?? 0) > 35 ? '识别中' : recorder.movement;
    const viewingLocation = this.insightsVisible && this.insight === '定位';
    if (viewingLocation || this.showSignal) {
      this.sky = sky;
      this.skyStatus = unavailable || this.skyMonitor.status;
    }
    if (viewingLocation) {
      this.satelliteFix = signal.satellite;
      this.networkFix = signal.network;
      this.otherFix = signal.other;
      this.systemPaused = recorder.suspended && !recorder.wifiPaused;
      this.lastFix = this.running ? recorder.lastFix : this.session.lastFix ?? 0;
      this.breaks = this.running ? recorder.breaks : this.session.breaks ?? 0;
      this.samples = this.running ? recorder.samples : this.session.samples ?? 0;
      this.accepted = this.running ? recorder.accepted : this.session.accepted ?? 0;
      this.gapTime = this.running ? recorder.gapTime : this.session.gapTime ?? 0;
      this.gaps = recorder.gaps;
      this.filtered = this.running ? recorder.filtered : this.session.filtered ?? '';
      const age = recorder.sinceFix(now);
      this.fixInterval = !this.running || recorder.suspended ? '' :
        age < 60000 ? Math.floor(age / 1000) + ' 秒' : duration(age);
    }
  }

  private sync(point?: IFix): void {
    if (!this.ready || !this.store || !this.recorder || !this.foreground) return;
    const recorder = this.recorder;
    this.screen.update(this.keepScreenOn, this.foreground, recorder);
    const added = this.area < this.store.area;
    const oldRank = level(this.area).rank;
    this.area = this.store.area;
    if (this.running && added && level(this.area).rank > oldRank) this.toast('已升至 ' + level(this.area).rank + ' 级');
    this.session = this.store.session;
    this.elapsed = recorder.elapsed();
    this.running = recorder.running;
    this.precise = recorder.precise();
    this.allowed = recorder.allowed();
    this.locationOn = recorder.enabled();
    const weak = recorder.waitingTooLong(Date.now());
    const changedWifi = this.wifiPaused !== recorder.wifiPaused;
    this.wifiPaused = recorder.wifiPaused;
    this.backgroundActive = recorder.background && !recorder.suspended;
    if (changedWifi && this.wifiPaused) this.mapVisibility();
    this.watchSky();
    if (changedWifi && this.running && !this.pending) {
      if (this.wifiPaused) this.toast('已连接指定 Wi-Fi，记录已暂停');
      else if (!recorder.suspended) this.toast('已恢复记录');
    }
    this.refreshSignal();
    this.warning = this.wifiPaused ? '' : recorder.suspended ? '系统已暂停后台定位，恢复后从新位置继续。' :
      weak ? '正在等待精准定位，恢复后从新位置继续。' :
      (this.running && !recorder.background ? '仅在前台记录，离开应用后会中断。' : '');
    this.scene?.refresh();
    // Guidance can use a live preview even when recording filters reject it for fog clearing.
    const location = point ?? (this.guidance && recorder.running ? recorder.lastPoint : undefined);
    if (location && this.mapVisible && !this.editing && !this.hiddenMarker && displayable(location, Date.now())) {
      this.scene?.showPoint(location, added).catch(() => { this.status = '当前无法显示定位标记'; });
    }
    if (!this.running && this.session.active && !this.recovered && !this.pending) this.recovery();
  }

  private recoverText(): string {
    return (this.recorder?.error || '') + '已保存至 ' + new Date(this.session.saved).toLocaleString('zh-CN') +
      '。继续后将另起一段。';
  }

  private recovery(): void {
    this.recovered = true;
    this.getUIContext().showAlertDialog({
      title: '上次记录已中断', message: this.recoverText(), autoCancel: false,
      primaryButton: { value: '结束本次记录', action: () => this.perform('stop') },
      secondaryButton: { value: '继续记录', action: () => this.perform('start') }
    });
  }

  private toast(message: string): void {
    showNotice(this.getUIContext(), message, this.paths.size() ? 80 : this.planning ? 180 : this.compact ? 83 : 127);
  }

  private confirm(title: string, message: string, yes: string, action: () => void): void {
    this.getUIContext().showAlertDialog({
      title, message, primaryButton: { value: '取消', action: () => {} },
      secondaryButton: { value: yes, action }
    });
  }

  private perform(action: string): void {
    if (this.pending) return;
    this.preview++;
    this.pending = true;
    this.run(action).catch((error: Error) => {
      hilog.warn(0, 'Fow', 'Location action failed %{public}s', error.message);
      this.toast(/[\u4e00-\u9fa5]/.test(error.message) ? error.message : '定位暂不可用，请检查系统定位服务与权限。');
    }).finally(() => {
      this.pending = false;
      this.sync();
    });
  }

  private async run(action: string): Promise<void> {
    const recorder = this.recorder!;
    if (action === 'stop' || action === 'endGuidance') {
      await recorder.stop();
      if (action === 'endGuidance') this.returnToPlan();
      this.mapVisibility();
      this.toast('已保存，本次新增 ' + changeText(this.store!.session.gained));
      this.autoBackup();
    } else if (action === 'settings') {
      await recorder.settings();
      this.mapVisibility();
    } else if (action === 'locate') {
      if (this.following) {
        this.hiddenMarker = true;
        this.mapVisibility();
      } else {
        await recorder.permissions(false);
        this.hiddenMarker = false;
        this.scene?.track(true);
        this.mapVisibility();
      }
    } else {
      if (action === 'start') {
        await recorder.permissions(true);
        if (!recorder.allowed()) {
          this.confirm('仅在前台记录？', '尚未允许后台定位。锁屏或离开应用后，记录会中断。', '仅前台记录',
            () => this.perform('foreground'));
          return;
        }
      }
      await recorder.start();
      this.hiddenMarker = false;
      if (!recorder.wifiPaused) this.scene!.track(true);
      else this.toast('已连接指定 Wi-Fi，离开后自动记录');
      this.mapVisibility();
      this.recovered = false;
      this.paths.clear();
    }
  }

  private toggleRecord(accessible: boolean): void {
    if (this.pending) return;
    if (this.running) {
      if (accessible) this.confirm('结束记录？', '已探索的区域会保存在本机。', '结束记录', () => this.perform('stop'));
      else this.perform('stop');
    } else if (this.session.active) {
      this.recovery();
    } else if (!this.precise || !this.allowed || accessible) {
      this.confirm('开始记录', '精确位置用于消除走过区域的迷雾。允许后台定位后，锁屏或切换应用时也能继续记录。探索数据保存在本机，只有配置备份后才会上传到指定服务器。',
        this.precise && this.allowed ? '开始' : '继续授权', () => this.perform('start'));
    } else {
      this.perform('start');
    }
  }

  private dark(): boolean {
    return usesDarkColors(this.appearance, this.darkMode);
  }

  private updateColors(): void {
    if (!this.ready) return;
    this.systemBars(this.mapVisible);
    this.scene?.setDark(this.dark());
  }

  private applyAppearance(mode: Appearance): boolean {
    try {
      this.ctx.getApplicationContext().setColorMode(mode === '深色' ? ConfigurationConstant.ColorMode.COLOR_MODE_DARK :
        mode === '浅色' ? ConfigurationConstant.ColorMode.COLOR_MODE_LIGHT : ConfigurationConstant.ColorMode.COLOR_MODE_NOT_SET);
    } catch {
      return false;
    }
    this.appearance = mode;
    this.updateColors();
    return true;
  }

  private selectAppearance(mode: Appearance): void {
    if (mode === this.appearance) return;
    const previous = this.appearance;
    if (!this.applyAppearance(mode)) {
      this.toast('无法更改外观，请重试。');
      return;
    }
    try {
      this.store!.save('appearance', mode);
    } catch {
      this.toast(this.applyAppearance(previous) ? '无法保存外观，已恢复原设置。' : '外观仅在本次使用时生效。');
    }
  }

  private systemBars(onMap: boolean): void {
    const dark = this.dark();
    const lightText = lightStatusIcons(onMap, this.style.white, dark);
    window.getLastWindow(this.ctx).then((win: window.Window) => win.setWindowSystemBarProperties({
      statusBarColor: '#00000000', statusBarContentColor: lightText ? '#FFFFFF' : '#111820',
      navigationBarColor: '#00000000', navigationBarContentColor: dark ? '#FFFFFF' : '#111820'
    })).catch(() => hilog.warn(0, 'Fow', 'Cannot set system bar contrast'));
  }

  private open(page: string): void {
    this.paths.pushPath({ name: page });
  }

  private openInsights(tab: Insight = '探索'): void {
    // Prepare the first frame before navigation and keep the same foreground
    // subscriptions while switching between the map and either insight.
    this.insightsVisible = true;
    this.showInsight(tab);
    this.open('探索与定位');
  }

  private showInsight(tab: Insight): void {
    this.insight = tab;
    if (tab === '定位') this.refreshSignal();
    if (tab === '探索') {
      const time = Number(this.store!.value('latestSnapshot') || this.store!.value('lastTime'));
      this.latestSnapshot = time ? shotDate(time, new Date(time).getFullYear() !== new Date().getFullYear()) : '';
    }
  }

  private calendar(selection?: IHistorySelection): void {
    this.historySelection = selection;
    this.comparing = false;
    this.open('探索日历');
  }

  private dismissDockPopups(): void {
    this.showSummary = false;
    this.showSignal = false;
  }

  private openPanel(title: MapPanel): void {
    this.dismissDockPopups();
    // The dock accepts taps before the outgoing native sheet finishes
    // closing. Keep its content stable and present the last request on exit.
    if (this.panelClosing) {
      this.nextPanel = title;
      return;
    }
    this.panelTitle = title;
    this.showPanel = true;
  }

  private panelClosed(): void {
    this.panelClosing = false;
    const next = this.nextPanel;
    this.nextPanel = undefined;
    if (next) this.openPanel(next);
  }

  private applyStyle(white: boolean, heavy: boolean, width: number): void {
    if (white === this.style.white && heavy === this.style.heavy && width === this.style.width) return;
    const style: IStyle = { white, heavy, width };
    this.store!.save('style', JSON.stringify(style));
    this.style = style;
    this.store!.style = style;
    if (!this.paths.size()) this.systemBars(true);
    this.scene?.refresh(true);
  }

  private matches(white: boolean, heavy: boolean): boolean {
    return white === this.style.white && heavy === this.style.heavy;
  }

  private beginRoute(): void {
    if (!this.mapReady || this.pending || this.session.active) return;
    this.draft = new RouteDraft();
    this.showPanel = false;
    this.planning = true;
    this.insetsChanged();
  }

  private finishRoute(): void {
    this.draft?.clear();
    this.draft = undefined;
    this.planning = false;
    this.insetsChanged();
  }

  private guideRoute(route: IRoute): void {
    if (this.pending || !this.planning || this.guidance || this.session.active) return;
    this.pending = true;
    this.startGuidance(route).catch((error: Error) => {
      this.toast(/[\u4e00-\u9fa5]/.test(error.message) ? error.message : '无法开始沿线导航，请重试。');
    }).finally(() => {
      this.pending = false;
      this.sync();
    });
  }

  private async startGuidance(route: IRoute): Promise<void> {
    await this.recorder!.permissions(false);
    this.guidance = await this.scene!.startGuidance(route, (info: IGuidance) => { this.guidance = info; });
    this.wasHidden = this.hiddenMarker;
    this.hiddenMarker = false;
    this.insetsChanged();
    this.mapVisibility();
  }

  private returnToPlan(): void {
    this.hiddenMarker = this.wasHidden;
    this.guidance = undefined;
    this.insetsChanged();
    this.scene!.endGuidance();
  }

  private exitRoute(): void {
    if (this.vault.busy || this.pending) return;
    if (this.guidance) {
      if (this.running || this.session.active) {
        this.confirm('结束导航和记录？', '保存本次探索并返回路线规划。', '结束并保存', () => this.perform('endGuidance'));
      } else {
        this.returnToPlan();
        this.mapVisibility();
      }
      return;
    }
    if (this.draft?.points.length && !this.draft.exported) {
      this.confirm('放弃路线？', '尚未导出或导入的路线将丢失。', '放弃', () => this.finishRoute());
    } else this.finishRoute();
  }

  private routeOutput(merge: boolean, data: () => Promise<Uint8Array>): void {
    if (this.vault.busy || !this.draft) return;
    this.vault.busy = merge ? '正在计算新增探索' : '正在导出 GPX';
    this.processRoute(this.draft, merge, data).catch((error: Error) => {
      this.toast(/[\u4e00-\u9fa5]/.test(error.message) ? error.message : '无法处理路线，请稍后重试。');
    }).finally(() => { this.vault.busy = ''; });
  }

  private async processRoute(draft: RouteDraft, merge: boolean, data: () => Promise<Uint8Array>): Promise<void> {
    const gpx = await data();
    if (this.draft !== draft) return;
    if (merge) {
      const plan = await this.store!.inspect(gpx, true);
      if (this.draft !== draft) return;
      this.vault.plan = plan;
      this.open('导入轨迹');
      if (!plan.diff.added) this.toast('这条路线已全部探索。');
    } else if (await this.store!.exportTrack(this.ctx, gpx)) {
      draft.exported = true;
      this.toast('已导出 GPX');
    }
  }

  private exportDrawing(): void {
    const drawing = this.edit;
    if (!(drawing instanceof Drawing) || !drawing.canUndo || this.vault.busy) return;
    this.vault.busy = '正在导出 GPX';
    this.writeDrawing(drawing).catch((error: Error) => {
      this.toast(/[\u4e00-\u9fa5]/.test(error.message) ? error.message : '无法导出 GPX，请重试。');
    }).finally(() => { this.vault.busy = ''; });
  }

  private async writeDrawing(drawing: Drawing): Promise<void> {
    const data = new util.TextEncoder().encodeInto(drawing.gpx());
    if (await this.store!.exportTrack(this.ctx, data)) this.toast('已导出 GPX');
  }

  private beginEdit(draw: boolean): void {
    if (!this.mapReady || this.pending) return;
    if (this.session.active) {
      this.toast('请先结束记录，再编辑轨迹。');
      return;
    }
    if (!draw && !this.store!.blocks.size) {
      this.toast('还没有可以擦除的轨迹。');
      return;
    }
    this.showPanel = false;
    const store = this.store!;
    this.edit = draw ? new Drawing(store.blocks, store.revision) : new Eraser(store.blocks, store.revision);
    this.editing = true;
    this.mapVisibility();
    this.insetsChanged();
    this.scene!.previewEdit(this.edit);
  }

  private finishEdit(): void {
    this.scene!.setDrawing(false);
    this.scene!.previewEdit();
    this.edit = undefined;
    this.editing = false;
    this.insetsChanged();
    this.mapVisibility();
    this.sync();
  }

  private cancelEdit(): void {
    if (this.vault.busy) return;
    if (this.edit?.canUndo) {
      this.confirm(this.edit instanceof Drawing ? '放弃绘制？' : '放弃擦除？', '本次编辑不会保存。', '放弃', () => this.finishEdit());
    } else this.finishEdit();
  }

  onBackPress(): boolean {
    if (this.planning && !this.paths.size()) {
      this.exitRoute();
      return true;
    }
    if (!this.editing) return false;
    this.cancelEdit();
    return true;
  }

  private saveEdit(): void {
    const edit = this.edit;
    if (!edit?.canUndo || this.vault.busy) return;
    if (edit instanceof Drawing) {
      if (edit.added > 0) this.commitEdit(edit);
      return;
    }
    const rank = level(Math.max(0, this.area - edit.removed)).rank;
    const effect = edit.blocks.size ? '将擦除 ' + changeText(edit.removed) + '，保存后为 ' + rank + ' 级。' :
      '将擦除全部已探索区域，等级归零。';
    this.confirm('保存擦除结果？', effect + '保存前会创建本机快照，可在「设置 → 存档与备份」中恢复。', '确认擦除',
      () => this.commitEdit(edit));
  }

  private commitEdit(edit: Drawing | Eraser): void {
    if (this.edit !== edit) return;
    try {
      this.store!.saveEdit(edit);
    } catch (error) {
      const message = (error as Error).message;
      this.toast(/[\u4e00-\u9fa5]/.test(message) ? message : '保存失败，请检查存储空间。');
      return;
    }
    this.finishEdit();
    this.toast(edit instanceof Drawing ? '已保存，新增 ' + changeText(edit.added) :
      '已擦除 ' + changeText(edit.removed) + '，可从本机快照恢复');
  }

  @Builder
  private sample(label: string, white: boolean, heavy: boolean) {
    Column({ space: 5 }) {
      Stack() {
        Stack() {
          FogSample({ white, heavy, pathWidth: this.style.width, dark: this.dark() })
        }.width('100%').height(68).borderRadius(12).clip(true).border({ width: 1, color: '#1A456183' })
      }.padding(2).width('100%')
      .border({ width: 2, radius: 16, color: this.matches(white, heavy) ? $r('app.color.blue') : Color.Transparent })
      Row({ space: 3 }) {
        if (this.matches(white, heavy)) {
          SymbolGlyph($r('sys.symbol.checkmark')).fontSize(12).fontWeight(FontWeight.Bold).fontColor([$r('app.color.blue')])
        }
        Text(label).fontSize(14).maxLines(1).minFontSize(11).maxFontSize(14)
          .fontWeight(this.matches(white, heavy) ? FontWeight.Bold : FontWeight.Medium)
          .fontColor(this.matches(white, heavy) ? $r('app.color.blue') : $r('app.color.muted'))
      }.height(24)
    }.layoutWeight(1).accessibilityGroup(true).accessibilityText(label).accessibilitySelected(this.matches(white, heavy))
    .onClick(() => this.applyStyle(white, heavy, this.style.width))
  }

  @Builder
  private pathOption(label: string, index: number) {
    Button({ type: ButtonType.Normal }) {
      Row({ space: 6 }) {
        Row().width(24).height([2, 4, 7][index]).borderRadius(4)
          .backgroundColor(this.style.width === index ? $r('app.color.blue') : $r('app.color.muted'))
        Text(label).fontSize(14).fontWeight(FontWeight.Medium)
          .fontColor(this.style.width === index ? $r('app.color.blue') : $r('app.color.muted'))
      }
    }.layoutWeight(1).height(36).borderRadius(10)
    .backgroundColor(this.style.width === index ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText('路径粗细，' + label).accessibilitySelected(this.style.width === index)
    .onClick(() => this.applyStyle(this.style.white, this.style.heavy, index))
  }

  @Builder
  private basemap(label: string, image: Resource, satellite: boolean) {
    Button({ type: ButtonType.Normal }) {
      Stack({ alignContent: Alignment.Start }) {
        Image(image).width('100%').height('100%').objectFit(ImageFit.Cover)
        Row().width('100%').height('100%').linearGradient({ direction: GradientDirection.Right,
          colors: [['#D1092037', 0], ['#99092037', 0.46], ['#00092037', 1]] })
        Text(label).fontSize(15).fontWeight(FontWeight.Bold).fontColor(Color.White).maxLines(1)
          .minFontSize(12).maxFontSize(15).padding({ left: 12, right: 12 })
      }.width('100%').height('100%').clip(true).borderRadius(12)
    }.width('100%').height(62).padding(2).backgroundColor(Color.Transparent)
    .border({ width: 2, radius: 16, color: this.satellite === satellite ? $r('app.color.blue') : Color.Transparent })
    .accessibilityText(label).accessibilitySelected(this.satellite === satellite).enabled(this.mapReady)
    .onClick(() => {
      if (this.satellite === satellite) return;
      try {
        this.scene!.setSatellite(satellite);
        this.satellite = this.scene!.satellite;
        this.traffic = this.scene!.traffic;
      } catch {
        this.toast('无法切换底图，请稍后重试。');
      }
    })
  }

  private changeLayer(key: MapLayer, enabled: boolean): void {
    if (!this.scene || !this.mapReady || this.satellite) return;
    if (key === 'traffic') {
      try {
        this.scene.setTraffic(enabled);
        this.traffic = this.scene.traffic;
      } catch {
        this.toast('无法切换实时路况，请稍后重试。');
      }
      return;
    }
    if ((key === 'transit' ? this.transit : this.roadNames) === enabled) return;
    try {
      this.store!.save(key, enabled ? '1' : '0');
      if (key === 'transit') this.transit = enabled;
      else this.roadNames = enabled;
      this.scene.setDetails();
    } catch {
      this.toast('无法更新地图图层，请稍后重试。');
    }
  }

  @Builder
  private layerSwitch(label: string, icon: Resource, key: MapLayer, selected: () => boolean) {
    Row({ space: 4 }) {
      Row({ space: 8 }) {
        Image(icon).width(26).height(26).objectFit(ImageFit.Contain)
        Text(label).maxLines(1).minFontSize(12).maxFontSize(15).fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.ink')).layoutWeight(1)
      }.layoutWeight(1).height('100%').accessibilityLevel('no-hide-descendants')
      .onClick(() => this.changeLayer(key, !selected()))
      Toggle({ type: ToggleType.Switch, isOn: !this.satellite && selected() }).selectedColor('#0061D9')
        .accessibilityText(label).accessibilityDescription(this.satellite ? '仅标准地图可用' : '')
        .onChange((enabled: boolean) => {
          if (enabled !== selected()) this.changeLayer(key, enabled);
        })
    }.height(44).width('100%').enabled(this.mapReady && !this.satellite).opacity(this.satellite ? 0.42 : 1)
  }

  @Builder
  private panel() {
    Column() {
      Row() {
        Text(this.panelTitle).fontSize(21).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        Blank()
        if (this.panelTitle === '操作') {
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph($r('sys.symbol.xmark')).fontSize(14).fontWeight(FontWeight.Bold)
              .fontColor([$r('app.color.muted')])
          }.width(32).height(32).backgroundColor($r('app.color.canvas'))
          .accessibilityText('关闭操作面板').onClick(() => { this.showPanel = false; })
        } else {
          Button('完成').height(42).padding({ left: 12, right: 4 }).fontSize(16).fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
            .onClick(() => { this.showPanel = false; })
        }
      }.width('100%').margin({ bottom: 10 })
      if (this.panelTitle === '操作') {
        this.actions()
      } else {
        this.layers()
      }
    }.padding({ top: 10, bottom: this.getUIContext().px2vp(this.bottom) + 12,
      left: this.getUIContext().px2vp(this.safeLeft) + 18, right: this.getUIContext().px2vp(this.safeRight) + 18 })
    .width('100%')
  }

  @Builder
  private mapAction(title: string, icon: Resource, description: string, available: boolean, action: () => void) {
    Button({ type: ButtonType.Normal }) {
      Column({ space: 5 }) {
        Image(icon).width('90%').height(52).objectFit(ImageFit.Contain)
        Text(title).fontWeight(FontWeight.Medium).maxLines(1).minFontSize(12).maxFontSize(15)
          .fontColor($r('app.color.ink'))
      }.width('100%').justifyContent(FlexAlign.Center)
    }.height(100).layoutWeight(1).borderRadius(16).backgroundColor($r('app.color.dock'))
    .enabled(this.mapReady && !this.pending && available).opacity(this.session.active ? 0.5 : 1)
    .accessibilityText(title).accessibilityDescription(this.session.active ? '请先结束记录' : description)
    .onClick(() => {
      if (this.session.active) this.toast('请先结束记录，再编辑路线。');
      else action();
    })
  }

  @Builder
  private actions() {
    Row({ space: 10 }) {
      this.mapAction('路线规划', $r('app.media.action_plan'), '点选起终点和途经点', true, () => this.beginRoute())
      this.mapAction('绘制路线', $r('app.media.action_draw'), '徒手绘制或逐点连线', true, () => this.beginEdit(true))
      this.mapAction('橡皮擦', $r('app.media.action_erase'), this.area ? '点选单格或连续涂抹' : '还没有可擦除的轨迹',
        this.area > 0, () => this.beginEdit(false))
    }.width('100%')
  }

  @Builder
  private layers() {
    Column() {
      Row({ space: 6 }) {
        this.sample('黑雾', false, false)
        this.sample('浓黑雾', false, true)
        this.sample('白雾', true, false)
        this.sample('浓白雾', true, true)
      }.width('100%')
      Row({ space: 16 }) {
        Text('路径粗细').fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        Row({ space: 2 }) {
          this.pathOption('细', 0)
          this.pathOption('中', 1)
          this.pathOption('粗', 2)
        }.layoutWeight(1).padding(3).borderRadius(13).backgroundColor($r('app.color.canvas'))
      }.width('100%').margin({ top: 12, bottom: 16 })
      Divider().color('#26456183')
      Row({ space: 16 }) {
        Column({ space: 8 }) {
          this.basemap('标准地图', $r('app.media.map_standard'), false)
          this.basemap('卫星地图', $r('app.media.map_satellite'), true)
        }.layoutWeight(2)
        Column() {
          this.layerSwitch('实时路况', $r('app.media.layer_traffic'), 'traffic', () => this.traffic)
          this.layerSwitch('地铁与铁路', $r('app.media.layer_rail'), 'transit', () => this.transit)
          this.layerSwitch('道路名称', $r('app.media.layer_names'), 'roadNames', () => this.roadNames)
        }.layoutWeight(3)
      }.width('100%').margin({ top: 12 })
    }.width('100%').padding({ top: 4 })
  }

  @Builder
  private tab(icon: Resource, title: string, action: () => void, current: boolean = false) {
    Button({ type: ButtonType.Normal }) {
      SymbolGlyph(icon).fontSize(22).fontWeight(current ? FontWeight.Bold : FontWeight.Medium)
        .fontColor([current ? $r('app.color.blue') : $r('app.color.muted')])
    }.layoutWeight(1).height(44).backgroundColor(Color.Transparent).borderRadius(16)
    .accessibilityText(title).onClick(action)
  }

  private selectMetric(coverage: boolean): void {
    try {
      this.store!.save('dockMetric', coverage ? 'coverage' : 'area');
      this.showCoverage = coverage;
      this.showSummary = false;
    } catch {
      this.toast('无法保存底栏显示偏好。');
    }
  }

  private metric(coverage: boolean): string {
    return coverage ? coverageText(this.area) : areaText(this.area);
  }

  @Builder
  private metricChoice(title: string, coverage: boolean) {
    Button({ type: ButtonType.Normal }) {
      Row({ space: 8 }) {
        Text(title).fontSize(14).fontColor($r('app.color.ink'))
        Text(this.metric(coverage)).fontWeight(FontWeight.Medium).maxLines(1).maxFontSize(14).minFontSize(10)
          .fontColor(this.showCoverage === coverage ? $r('app.color.blue') : $r('app.color.muted'))
          .layoutWeight(1).textAlign(TextAlign.End)
        SymbolGlyph($r('sys.symbol.checkmark')).fontSize(14).fontWeight(FontWeight.Bold)
          .fontColor([$r('app.color.blue')]).opacity(this.showCoverage === coverage ? 1 : 0)
      }.width('100%').padding({ left: 10, right: 10 })
    }.height(44).width('100%').borderRadius(12)
    .backgroundColor(this.showCoverage === coverage ? $r('app.color.soft') : Color.Transparent)
    .accessibilityText('底栏显示' + title + '，' + this.metric(coverage)).accessibilitySelected(this.showCoverage === coverage)
    .onClick(() => this.selectMetric(coverage))
  }

  @Builder
  private summary() {
    Column({ space: 3 }) {
      Row({ space: 6 }) {
        Text('Lv. ' + level(this.area).rank).fontSize(18).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        Blank()
        Text('探索详情').fontSize(14).fontColor($r('app.color.blue'))
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.blue')])
      }.height(40).width('100%').padding({ left: 10, right: 10 }).accessibilityGroup(true)
      .onClick(() => {
        this.showSummary = false;
        this.openInsights();
      })
      this.metricChoice('探索面积', false)
      this.metricChoice('覆盖率', true)
      Button({ type: ButtonType.Normal }) {
        Row({ space: 8 }) {
          Text('数据库').fontSize(14).fontColor($r('app.color.ink'))
          Text(this.database).fontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
            .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis }).layoutWeight(1).textAlign(TextAlign.End)
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.blue')])
        }.width('100%').padding({ left: 10, right: 10 })
      }.height(44).width('100%').borderRadius(12).backgroundColor(Color.Transparent)
      .accessibilityText('当前数据库，' + this.database).accessibilityDescription('切换或管理数据库')
      .onClick(() => {
        this.showSummary = false;
        this.open('数据库');
      })
    }.width('100%').padding({ left: 8, right: 8, top: 4, bottom: 8 })
  }

  @Builder
  private signalIcon() {
    if (this.satelliteOnly) {
      Row({ space: 2 }) {
        ForEach([1, 2, 3, 4], (bar: number) => {
          Row().width(3.5).height(bar * 4 + 1).borderRadius(2)
            .backgroundColor(this.signalLevel === 1 ? $r('app.color.warning') : $r('app.color.blue'))
            .opacity(this.signalLevel >= bar ? 1 : 0.2)
        }, (bar: number) => String(bar))
      }.height(18).alignItems(VerticalAlign.Bottom)
    } else {
      Stack() {
        Circle({ width: 4, height: 4 })
          .fill(this.signalLevel === 1 ? $r('app.color.warning') : $r('app.color.blue'))
          .opacity(this.signalLevel > 0 ? 1 : 0.2)
        ForEach([2, 3, 4], (ring: number) => {
          Circle({ width: ring * 5 - 1, height: ring * 5 - 1 })
            .fill(Color.Transparent).stroke($r('app.color.blue')).strokeWidth(1.6)
            .opacity(this.signalLevel >= ring ? 1 : 0.2)
        }, (ring: number) => String(ring))
      }.width(20).height(20)
    }
  }

  private backgroundEnabled(): boolean {
    return this.running ? this.backgroundActive : this.allowed;
  }

  private signalDescription(): string {
    const background = this.wifiPaused ? 'Wi-Fi 已暂停记录' : this.running ? (this.backgroundActive ? '后台记录已开启' : '后台记录未开启') :
      this.allowed ? '后台定位已授权' : '后台定位未授权';
    const state = this.trackMode === '自动' && this.dockPrecision ? '，' + this.movement : '';
    return (this.satelliteOnly ? '仅卫星定位，' : '综合定位，') +
      (this.dockPrecision ? this.dockPrecision + '，' : '') + this.signalQuality + '，' + background +
      '，' + this.trackMode + '记录模式' + state;
  }

  private selectMode(mode: TrackMode): void {
    try {
      this.recorder!.selectMode(mode);
      this.refreshSignal();
    } catch {
      this.toast('无法保存记录模式。');
    }
  }

  @Builder
  private modeChoice(mode: TrackMode) {
    Button({ type: ButtonType.Normal }) {
      Text(mode).fontSize(14).fontWeight(this.trackMode === mode ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.trackMode === mode ? $r('app.color.blue') : $r('app.color.muted'))
    }.layoutWeight(1).height(36).borderRadius(10)
    .backgroundColor(this.trackMode === mode ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText(mode + '记录模式').accessibilitySelected(this.trackMode === mode)
    .onClick(() => this.selectMode(mode))
  }

  @Builder
  private signalSummary() {
    Column() {
      Column() {
        Row({ space: 8 }) {
          Text(this.dockPrecision || (this.locationOn && !this.precise ? '未授权' : this.signalQuality))
            .layoutWeight(1).maxLines(1).minFontSize(10).maxFontSize(this.dockPrecision ? 15 : 13)
            .fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          if (this.trackMode === '自动' && this.dockPrecision) {
            Text(this.movement).fontSize(13).fontWeight(FontWeight.Medium)
              .fontColor(this.movement === '高速' ? $r('app.color.blue') : $r('app.color.muted'))
          }
          Divider().vertical(true).height(16).color('#38456183')
          Row({ space: 3 }) {
            SymbolGlyph(this.backgroundEnabled() ? $r('sys.symbol.checkmark_circle_fill') : $r('sys.symbol.minus_circle'))
              .fontSize(14).fontColor([this.backgroundEnabled() ? $r('app.color.blue') : $r('app.color.warning')])
            Text(this.wifiPaused ? '暂停' : '后台').fontSize(13).fontColor($r('app.color.muted'))
          }
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(11).fontColor([$r('app.color.muted')])
        }.width('100%').height(38).padding({ left: 7, right: 4 })
        Row({ space: 6 }) {
          Text('卫星').fontSize(13).fontColor($r('app.color.muted'))
          if (this.sky) {
            Text(satelliteCount(this.sky)).fontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            Blank()
            if (this.sky.mean !== undefined) {
              Text(signalStrength(this.sky)).fontSize(13).fontColor($r('app.color.muted'))
            }
          } else {
            Blank()
            Text(this.skyStatus).fontSize(12).fontColor($r('app.color.muted'))
          }
        }.width('100%').height(30).padding({ left: 7, right: 7 })
      }.width('100%').padding({ top: 2, bottom: 6 })
      .accessibilityGroup(true).accessibilityText(this.signalDescription() + (this.sky ?
        '，卫星 ' + satelliteCount(this.sky) + (this.sky.mean !== undefined ? '，平均载噪比 ' + signalStrength(this.sky) : '') :
        '，' + this.skyStatus))
      .accessibilityDescription('查看定位与后台记录详情')
      .onClick(() => {
        this.showSignal = false;
        this.openInsights('定位');
      })
      Row() {
        this.modeChoice('自动')
        this.modeChoice('常规')
        this.modeChoice('高速')
      }.width('100%').padding(3).borderRadius(13).backgroundColor($r('app.color.canvas'))
    }.width('100%').padding({ left: 8, right: 8, bottom: 8 })
  }

  @Builder
  private dock() {
    Column() {
      Row() {
        Row().width(34).height(4).borderRadius(2).backgroundColor($r('app.color.muted')).opacity(0.3)
      }.height(12).width('100%').justifyContent(FlexAlign.Center)
      .accessibilityText(this.compact ? '展开工具栏' : '收起工具栏').onClick(() => this.fold(!this.compact))
      Row() {
        Row({ space: 7 }) {
          LevelRing({ progress: ringProgress(this.area, this.session, this.ringMode) })
          Column({ space: 2 }) {
            Row({ space: 4 }) {
              Text(this.database).fontSize(12).fontWeight(FontWeight.Medium).fontColor($r('app.color.muted'))
                .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis }).flexShrink(1)
              SymbolGlyph($r('sys.symbol.chevron_up')).fontSize(9).fontColor([$r('app.color.muted')])
            }
            Text(this.metric(this.showCoverage)).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
              .maxLines(1).minFontSize(9).maxFontSize(14)
          }.alignItems(HorizontalAlign.Start).layoutWeight(1)
        }.height(48).layoutWeight(1).padding({ left: 14 }).accessibilityGroup(true)
        .accessibilityText(this.database + '，等级 ' + level(this.area).rank + '，本级进度 ' +
          formatLevelPercent(level(this.area).percent) +
          (this.showCoverage ? '，覆盖率 ' : '，探索面积 ') +
          this.metric(this.showCoverage) + (this.ringMode === '仅等级' ? '' : '，' + this.ringDescription()))
        .accessibilityDescription('查看探索摘要、切换数据库或底栏指标')
        .onClick(() => { this.showSignal = false; this.showSummary = !this.showSummary; })
        .bindPopup(this.showSummary, {
          builder: this.summary(), placement: Placement.TopLeft, enableArrow: true, autoCancel: true, mask: false,
          targetSpace: 18, width: 276, radius: 18, popupColor: $r('app.color.surface'),
          onStateChange: (event: PopupStateChangeParam) => { if (!event.isVisible) this.showSummary = false; }
        })
        RecordButton({ running: this.running, paused: this.wifiPaused, pending: this.pending,
          toggle: () => this.toggleRecord(false), confirmToggle: () => this.toggleRecord(true),
          hint: (text: string) => this.toast(text) })
        Row() {
          Row({ space: 6 }) {
            if (this.running) {
              Column({ space: 2 }) {
                Text('+' + this.session.gained.toFixed(1) + ' m²').fontColor($r('app.color.blue'))
                  .maxLines(1).minFontSize(9).maxFontSize(12)
                Text(duration(this.elapsed)).fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
                  .maxLines(1).minFontSize(10).maxFontSize(15)
              }.alignItems(HorizontalAlign.End).layoutWeight(1)
            }
            Row() {
              this.signalIcon()
            }.height(46)
            .bindPopup(this.showSignal, {
              builder: this.signalSummary(), placement: Placement.TopRight, enableArrow: true, autoCancel: true, mask: false,
              targetSpace: 18, offset: { x: 14, y: 0 }, width: 240, radius: 18, popupColor: $r('app.color.surface'),
              onStateChange: (event: PopupStateChangeParam) => { if (!event.isVisible) this.showSignal = false; }
            })
          }.layoutWeight(1).height(46).justifyContent(FlexAlign.End).padding({ right: 6 })
          .accessibilityGroup(true).accessibilityText(this.signalDescription() + (this.running ?
            '，本次新增 ' + this.session.gained.toFixed(1) + ' 平方米，记录时长 ' + duration(this.elapsed) : ''))
          .accessibilityDescription('查看定位精度、卫星信号和后台权限，切换记录模式')
          .onClick(() => { this.showSignal = !this.showSignal; })
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph(this.following ? $r('sys.symbol.location_north_up_right_fill') : $r('sys.symbol.location_north_up_right'))
              .fontSize(22).fontColor([$r('app.color.blue')])
          }.width(44).height(46).backgroundColor(Color.Transparent)
          .accessibilityText(this.following ? '停止跟随并隐藏位置' : '跟随当前位置').onClick(() => this.perform('locate'))
        }.layoutWeight(1).height(48).justifyContent(FlexAlign.End).padding({ right: 8 })
      }.width('100%').constraintSize({ maxWidth: 600 })
      Row() {
        this.tab($r('sys.symbol.map'), '地图，收起工具栏', () => this.fold(true), true)
        this.tab($r('sys.symbol.histogram'), '探索与定位', () => this.openInsights())
        this.tab($r('sys.symbol.square_stack_3d'), '地图与迷雾', () => this.openPanel('地图与迷雾'))
        this.tab($r('sys.symbol.square_and_pencil'), '操作', () => this.openPanel('操作'))
        this.tab($r('sys.symbol.gearshape'), '设置', () => this.open('设置'))
      }.width('100%').constraintSize({ maxWidth: 600 }).height(this.compact ? 0 : 44).clip(true)
        .opacity(this.compact ? 0 : 1)
    }.width('100%').backgroundColor($r('app.color.surface')).borderRadius({ topLeft: 16, topRight: 16 })
    .padding({ left: this.getUIContext().px2vp(this.safeLeft), right: this.getUIContext().px2vp(this.safeRight),
      bottom: this.getUIContext().px2vp(this.bottom) + 3 })
    .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
    .parallelGesture(PanGesture({ direction: PanDirection.Vertical, distance: 12 })
      .onActionEnd((event: GestureEvent) => { this.fold(event.offsetY > 0); }))
  }

  @Builder
  private mapPage() {
    Stack({ alignContent: Alignment.Bottom }) {
      MapComponent({ mapOptions: this.scene!.options, mapCallback: this.scene!.ready })
        .width('100%').height('100%')
      Row().width('100%').height(this.getUIContext().px2vp(this.top) + 18)
        .linearGradient({ direction: GradientDirection.Bottom, colors: [
          [this.style.white ? '#E6FFFFFF' : '#CB0B1F33', 0], [this.style.white ? '#00FFFFFF' : '#000B1F33', 1]
        ] }).position({ top: 0, left: 0 }).hitTestBehavior(HitTestMode.None)
      if (this.planning) {
        RoutePanel({ scene: this.scene!, draft: this.draft!, busy: !!this.vault.busy || this.pending, mapHeight: this.mapHeight,
          guidance: this.guidance, following: this.following, running: this.running, paused: this.wifiPaused,
          guide: (route: IRoute) => this.guideRoute(route), record: () => this.toggleRecord(true),
          follow: () => { this.scene!.track(true); this.mapVisibility(); },
          close: () => this.exitRoute(),
          output: (merge: boolean, data: () => Promise<Uint8Array>) => this.routeOutput(merge, data) })
      } else if (this.editing) {
        if (this.edit instanceof Drawing) {
          DrawingPanel({ edit: this.edit as Drawing, scene: this.scene!, busy: !!this.vault.busy,
            save: () => this.saveEdit(), cancel: () => this.cancelEdit(), exportTrack: () => this.exportDrawing() })
        } else {
          EraserPanel({ edit: this.edit as Eraser, scene: this.scene!,
            save: () => this.saveEdit(), cancel: () => this.cancelEdit() })
        }
      } else {
        // Keep taps outside the popups available to the dock, but avoid
        // folding the toolbar when a tap on the map dismisses a popup.
        if (this.showSummary || this.showSignal) {
          Row().width('100%').height('100%').hitTestBehavior(HitTestMode.Block)
            .onClick(() => this.dismissDockPopups())
        }
        this.dock()
      }
    }.height('100%').width('100%')
    .onAreaChange((_: Area, area: Area) => {
      this.mapHeight = Number(area.height);
      this.scene?.displayChanged();
    })
    .bindSheet(this.showPanel, this.panel(), {
      preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false, backgroundColor: $r('app.color.surface'),
      onWillDisappear: () => { this.panelClosing = true; this.showPanel = false; },
      onDisappear: () => this.panelClosed()
    })
  }

  @Builder
  private row(label: string, value: string = '', action?: () => void) {
    Row({ space: 8 }) {
      Text(label).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
      if (value) {
        Text(value).fontSize(14).fontColor($r('app.color.muted')).constraintSize({ maxWidth: '62%' }).textAlign(TextAlign.End)
      }
      if (action) {
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.muted')])
      }
    }.width('100%').constraintSize({ minHeight: 48 }).padding({ left: 16, right: 14, top: 10, bottom: 10 })
    .backgroundColor($r('app.color.surface')).borderRadius(16).clip(true)
    .accessibilityGroup(true).onClick(action)
  }

  @Builder
  private note(content: string) {
    Text(content).width('100%').fontSize(14).lineHeight(22).fontColor($r('app.color.muted')).padding({ left: 8, right: 8 })
  }

  private ringDescription(): string {
    return ringHint(this.area, this.session, this.ringMode);
  }

  private selectRing(mode: RingMode): void {
    if (mode === this.ringMode) return;
    try {
      this.store!.save('levelRing', mode);
      this.ringMode = mode;
    } catch { this.toast('无法保存进度环样式。'); }
  }

  private setSatelliteOnly(enabled: boolean): void {
    if (enabled === this.satelliteOnly) return;
    try {
      this.recorder!.setSatelliteOnly(enabled);
      this.satelliteOnly = enabled;
      this.refreshSignal();
    } catch { this.toast('无法更改定位来源。'); }
  }

  @Builder
  private stats() {
    ExplorationMap({ store: this.store!, area: this.area })
    Column({ space: 12 }) {
      Row({ space: 10 }) {
        SymbolGlyph($r('sys.symbol.calendar')).fontSize(21).fontColor([$r('app.color.blue')])
        Text('探索日历').fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink')).layoutWeight(1)
        Text(this.latestSnapshot).fontSize(13).fontColor($r('app.color.muted'))
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.muted')])
      }.width('100%').height(44).accessibilityGroup(true).onClick(() => this.calendar())
      Divider().color($r('app.color.separator'))
      Row({ space: 18 }) {
        LevelRing({ progress: ringProgress(this.area, this.session, this.ringMode), detail: true })
        Column({ space: 4 }) {
          Text('Lv. ' + level(this.area).rank).fontSize(26).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          Text('再探索 ' + changeText(Math.ceil(level(this.area).remaining)) + ' 升至 ' + (level(this.area).rank + 1) + ' 级')
            .maxLines(1).minFontSize(10).maxFontSize(14).fontColor($r('app.color.muted'))
          if (this.ringMode !== '仅等级') {
            Text(this.ringDescription()).maxLines(1).minFontSize(10).maxFontSize(13)
              .fontWeight(FontWeight.Medium).fontColor($r('app.color.warning'))
          }
        }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      }.width('100%').accessibilityGroup(true)
      if (this.session.started) {
        Divider().color('#26456183')
        Row({ space: 8 }) {
          Text(this.session.active ? '本次记录' : '上次记录').fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
          Text(new Date(this.session.started).toLocaleString('zh-CN')).maxLines(1).minFontSize(10).maxFontSize(13)
            .fontColor($r('app.color.muted')).layoutWeight(1).textAlign(TextAlign.End)
        }.width('100%')
        Row({ space: 16 }) {
          Column({ space: 5 }) {
            Text('新增面积').fontSize(13).fontColor($r('app.color.muted'))
            Text('+' + changeText(this.session.gained)).maxLines(1).minFontSize(12).maxFontSize(22)
              .fontWeight(FontWeight.Bold).fontColor($r('app.color.blue'))
          }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
          Column({ space: 5 }) {
            Text('记录时长').fontSize(13).fontColor($r('app.color.muted'))
            Text(duration(this.elapsed)).maxLines(1).minFontSize(12).maxFontSize(22)
              .fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
          }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
        }.width('100%')
      }
    }.padding({ left: 18, right: 18, top: 6, bottom: 16 }).width('100%')
    .backgroundColor($r('app.color.surface')).borderRadius(22)
    if (!this.area) {
      this.note('长按地图底部的记录键开始探索，或在「设置 → 存档与备份」中导入 FWSS 或 VRSS。')
    }
  }

  // Read live values inside the Text nodes. Plain @Builder parameters capture
  // the values from navigation time, often before the first satellite report.
  @Builder
  private reading(label: () => string, value: () => string) {
    Column({ space: 4 }) {
      Text(label()).fontColor($r('app.color.muted')).maxLines(1).minFontSize(10).maxFontSize(12)
      Text(value()).fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
        .height(21).maxLines(1).minFontSize(11).maxFontSize(17)
    }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
  }

  @Builder
  private permission(label: string, granted: () => boolean, yes: string, no: string) {
    Column({ space: 4 }) {
      Text(label).fontSize(12).fontColor($r('app.color.muted'))
      Row({ space: 4 }) {
        SymbolGlyph(granted() ? $r('sys.symbol.checkmark_circle_fill') : $r('sys.symbol.minus_circle'))
          .fontSize(14).fontColor([granted() ? $r('app.color.blue') : $r('app.color.warning')])
        Text(granted() ? yes : no).fontSize(14).fontColor($r('app.color.ink'))
      }
    }.layoutWeight(1).accessibilityGroup(true)
  }

  private recordingStatus(): string {
    if (!this.running) return '已中断';
    if (this.wifiPaused) return 'Wi-Fi 暂停';
    if (this.systemPaused) return '系统暂停';
    return this.backgroundActive ? '后台运行中' : '仅限前台';
  }

  private fixTime(stamp: number = this.lastFix): string {
    const time = new Date(stamp);
    return [time.getHours(), time.getMinutes(), time.getSeconds()].map((n: number) =>
      String(n).padStart(2, '0')).join(':');
  }

  private viewGap(point: IFix): void {
    this.paths.pop();
    this.scene?.focusGap(point).catch(() => this.toast('暂时无法显示断点位置。'));
  }

  @Builder
  private sourceSection(source: '卫星' | '网络' | '其他', icon: Resource, fix: () => IProviderFix | undefined) {
    Column({ space: 10 }) {
      Row({ space: 7 }) {
        SymbolGlyph(icon).fontSize(19).fontColor([$r('app.color.blue')])
        Text(source === '卫星' ? '卫星定位' : source === '网络' ? '网络定位' :
          fix()?.source === '室内' ? '室内定位' : '来源未知')
          .fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        if (fix()?.source === 'RTK') {
          Text('RTK').fontSize(13).fontColor($r('app.color.muted'))
        }
        Blank()
        Text(fix() ? '±' + fix()!.precision : '未定位').fontFeature('tnum 1')
          .fontColor(fix() ? $r('app.color.blue') : $r('app.color.muted'))
          .fontWeight(fix() ? FontWeight.Bold : FontWeight.Regular).maxLines(1)
          .minFontSize(12).maxFontSize(fix() ? 20 : 14).flexShrink(1)
      }.width('100%').height(25).accessibilityGroup(true)
      if (fix()) {
        if (motionReadings(fix()!.point).length) {
          Row({ space: 8 }) {
            ForEach(motionReadings(fix()!.point), (item: IMotionReading) => {
              this.reading(() => item.label, () => item.value)
            }, (item: IMotionReading) => item.label + item.value)
          }.width('100%')
        }
        Row({ space: 8 }) {
          Text('经度 / 纬度').fontSize(13).fontColor($r('app.color.muted'))
          Text(fix()!.point.longitude.toFixed(6) + ' / ' + fix()!.point.latitude.toFixed(6))
            .fontColor($r('app.color.ink')).layoutWeight(1).textAlign(TextAlign.End).fontFeature('tnum 1')
            .maxLines(1).minFontSize(11).maxFontSize(14)
        }.width('100%').accessibilityGroup(true)
      }
      if (source === '卫星') {
        Divider().color($r('app.color.separator'))
        if (this.sky) {
          Row({ space: 6 }) {
            Text(this.sky.used === undefined ? '可见卫星' : '参与 / 可见')
              .fontSize(13).fontColor($r('app.color.muted'))
            Text(satelliteCount(this.sky)).fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
            if (this.sky.mean !== undefined) {
              Blank()
              Text('平均载噪比').fontSize(13).fontColor($r('app.color.muted'))
              Text(signalStrength(this.sky)).maxLines(1).minFontSize(11).maxFontSize(15).flexShrink(1)
                .fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            }
          }.width('100%').height(21).accessibilityGroup(true)
        }
        if (this.sky?.satellites.length) {
          SatelliteChart({ sky: this.sky! })
        } else {
          Text(this.sky ? (this.sky.total ? '缺少卫星明细' : '未搜到卫星') : this.skyStatus || '等待卫星数据')
            .width('100%').fontColor($r('app.color.muted')).fontSize(13)
        }
      }
    }.width('100%').padding({ left: 16, right: 16, top: 12, bottom: source === '卫星' ? 8 : 12 })
    .borderRadius(18).backgroundColor($r('app.color.surface'))
  }

  @Builder
  private locationInfo() {
    if (this.precise && this.locationOn && !this.systemPaused) {
      this.sourceSection('卫星', $r('sys.symbol.beidou_satellite'), () => this.satelliteFix)
      this.sourceSection('网络', $r('sys.symbol.dot_radiowaves_left_and_right'), () => this.networkFix)
      if (this.otherFix) {
        this.sourceSection('其他', $r('sys.symbol.scope'), () => this.otherFix)
      }
    } else {
      Text(this.skyStatus).width('100%').fontSize(14).fontColor($r('app.color.muted')).padding({ left: 8, right: 8 })
    }

    if (this.running || this.session.active || this.lastFix || this.filtered || this.samples > 0 || this.elapsed >= 1000) {
      Column({ space: 9 }) {
        Row({ space: 8 }) {
          Text(this.running || this.session.active ? '本次记录' : '上次记录')
            .fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          Blank()
          if (this.running || this.session.active) {
            Text(this.recordingStatus()).fontSize(13).fontWeight(FontWeight.Medium)
              .fontColor(this.backgroundActive ? $r('app.color.blue') : $r('app.color.warning'))
          }
          Text(duration(this.elapsed)).fontWeight(FontWeight.Medium).fontSize(14).fontColor($r('app.color.muted'))
        }.width('100%')
        if (this.lastFix) {
          Row({ space: 8 }) {
            this.reading(() => '最近有效点', () => this.fixTime())
            if (this.fixInterval) {
              this.reading(() => '距上次打点', () => this.fixInterval)
            }
            this.reading(() => '断轨次数', () => String(this.breaks))
          }.width('100%')
        } else if (this.fixInterval) {
          Text('等待有效定位 · ' + this.fixInterval).width('100%').fontSize(14).fontColor($r('app.color.muted'))
        } else if (!this.session.active && this.session.samples === 0) {
          Text('未收到定位点').width('100%').fontSize(14).fontColor($r('app.color.muted'))
        }
        if (this.samples > 0) {
          Row({ space: 8 }) {
            this.reading(() => '有效率', () => (100 * this.accepted / this.samples).toFixed(1) + '%')
            this.reading(() => '过滤 / 总点数', () => (this.samples - this.accepted) + ' / ' + this.samples)
            if (this.breaks) {
              this.reading(() => '断轨总时长', () => duration(this.gapTime))
            }
          }.width('100%')
        }
        if (this.filtered) {
          Row({ space: 8 }) {
            Text('最近过滤').fontColor($r('app.color.muted')).fontSize(13)
            Text(this.filtered).fontColor($r('app.color.ink')).fontSize(13).layoutWeight(1).textAlign(TextAlign.End)
          }.width('100%').accessibilityGroup(true)
        }
        if (this.running && this.gaps.length) {
          Divider().color('#25456183')
          ForEach(this.gaps, (gap: IGap) => {
            Row({ space: 8 }) {
              Text(this.fixTime(gap.from.time) + ' – ' + this.fixTime(gap.to.time))
                .fontSize(13).fontColor($r('app.color.muted')).layoutWeight(1)
              Button('断开处').fontSize(13).height(36).backgroundColor($r('app.color.soft'))
                .fontColor($r('app.color.blue')).onClick(() => this.viewGap(gap.from))
              Button('恢复处').fontSize(13).height(36).backgroundColor($r('app.color.soft'))
                .fontColor($r('app.color.blue')).onClick(() => this.viewGap(gap.to))
            }.width('100%')
          }, (gap: IGap) => String(gap.to.time))
        }
      }.padding({ left: 16, right: 16, top: 12, bottom: 12 })
      .width('100%').borderRadius(16).backgroundColor($r('app.color.surface'))
    }

    Row({ space: 4 }) {
      this.permission('系统定位', () => this.locationOn, '已开启', '已关闭')
      this.permission('精确位置', () => this.precise, '已授权', '未授权')
      this.permission('后台定位', () => this.allowed, '已授权', '未授权')
    }.width('100%').padding({ top: 10, bottom: 10, left: 8, right: 8 }).borderRadius(16)
    .backgroundColor($r('app.color.surface'))
    if (!this.precise || !this.allowed || this.running || this.session.active) {
      Row({ space: 10 }) {
        if (!this.precise || !this.allowed) {
          Button('管理定位权限').layoutWeight(1).height(46).fontSize(15)
            .backgroundColor($r('app.color.soft')).fontColor($r('app.color.blue')).enabled(!this.pending)
            .onClick(() => this.perform('settings'))
        }
        if (this.running || this.session.active) {
          Button(this.running ? '结束记录' : '处理中断的记录')
            .layoutWeight(1).height(46).fontSize(16).fontWeight(FontWeight.Medium)
            .backgroundColor(this.running ? '#C6322C' : '#0061D9').fontColor(Color.White)
            .enabled(!this.pending).onClick(() => this.toggleRecord(true))
        }
      }.width('100%')
    }
  }

  @Builder
  private insightOption(tab: Insight) {
    Button({ type: ButtonType.Normal }) {
      Text(tab).fontSize(16).fontWeight(this.insight === tab ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.insight === tab ? $r('app.color.blue') : $r('app.color.muted'))
    }.layoutWeight(1).height(36).borderRadius(18)
    .backgroundColor(this.insight === tab ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText(tab).accessibilitySelected(this.insight === tab)
    .onClick(() => { if (this.insight !== tab) this.showInsight(tab); })
  }

  @Builder
  private insights() {
    Column() {
      Stack() {
        Row() {
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph($r('sys.symbol.chevron_left')).fontSize(18).fontColor([$r('app.color.ink')])
          }.width(40).height(40).backgroundColor($r('app.color.separator')).accessibilityText('返回')
          .onClick(() => { this.paths.pop(); })
        }.width('100%').padding({ left: 16 })
        Row() {
          this.insightOption('探索')
          this.insightOption('定位')
        }.width(196).constraintSize({ maxWidth: 'calc(100% - 128vp)' }).padding(3).borderRadius(21)
        .backgroundColor($r('app.color.separator'))
      }.height(54).width('100%')
      Column() {
        if (this.insight === '探索') {
          this.pageContents('探索')
        } else {
          this.pageContents('定位')
        }
      }.layoutWeight(1).width('100%')
    }.width('100%').height('100%')
  }

  @Builder
  private destination(name: string) {
    NavDestination() {
      if (name === '探索日历') {
        ExplorationCalendar({ store: this.store!, paths: this.paths, quick: this.historySelection,
          leaveQuick: () => { this.historySelection = undefined; },
          viewing: $comparing, dark: this.dark() })
      } else if (name === '探索与定位') {
        this.insights()
      } else {
        this.pageContents(name)
      }
    }.title(name).hideTitleBar(name === '探索日历' || name === '探索与定位')
    .padding(name === '探索日历' ? 0 : {
      top: this.getUIContext().px2vp(this.top), bottom: this.getUIContext().px2vp(this.bottom),
      left: this.getUIContext().px2vp(this.safeLeft), right: this.getUIContext().px2vp(this.safeRight) })
    .backgroundColor($r('app.color.canvas'))
    .onShown(() => {
      if (name === '探索与定位') {
        this.insightsVisible = true;
        this.mapVisibility();
        this.sync();
        if (this.insight === '探索') this.showInsight('探索');
      }
    })
    .onHidden(() => {
      if (name === '探索与定位') {
        this.insightsVisible = false;
        this.mapVisibility();
        this.gaps = [];
      }
    })
    .onBackPressed(() => {
      if (name === '探索日历' && this.comparing && !this.historySelection) {
        this.comparing = false;
        return true;
      }
      return !!this.vault.busy;
    })
  }

  @Builder
  private pageContents(name: string) {
      Scroll() {
        Column({ space: name === '定位' ? 10 : 14 }) {
          if (VAULT_PAGES.includes(name)) {
            Vault({
              pageName: name, currentStore: () => this.store!, state: this.vault, paths: this.paths,
              database: this.database, area: this.area,
              compare: (selection: IHistorySelection) => this.calendar(selection),
              restored: (plan: IRestore) => {
                if (this.planning) {
                  this.finishRoute();
                  this.sync();
                  return;
                }
                this.sync();
                this.scene?.focusImport(plan.incoming).catch(() => this.toast('已恢复，可手动移动地图查看'));
              }
            })
          } else if (name === '数据库') {
            DatabasesPage({ store: this.store!, locked: this.pending || this.running || this.session.active,
              busy: !!this.vault.busy, progress: (message: string) => { this.vault.busy = message; },
              changed: (store: Storage) => this.databaseChanged(store) })
          } else if (name === 'Wi-Fi 自动暂停') {
            WifiSettings({ rule: this.wifi, save: (rule: IWifiRule): boolean => this.saveWifi(rule) })
          } else if (name === '设置') {
            SettingsPage({
              appearance: this.appearance, ringMode: this.ringMode,
              rank: level(this.area).rank, activeStartRank: this.session.active ? this.session.startRank : undefined,
              wifi: this.wifi, satelliteOnly: this.satelliteOnly, keepScreenOn: this.keepScreenOn, active: this.running,
              navigate: (page: string) => this.open(page),
              chooseAppearance: (mode: Appearance) => this.selectAppearance(mode),
              chooseRing: (mode: RingMode) => this.selectRing(mode),
              changeSource: (enabled: boolean) => this.setSatelliteOnly(enabled),
              changeScreen: (enabled: boolean) => this.setKeepScreenOn(enabled)
            })
          } else if (name === '探索') {
            this.stats()
          } else if (name === '定位') {
            this.locationInfo()
          } else if (name === '数据与隐私') {
            this.note('本机保存探索格、上次地图视野和恢复记录需要的状态。结束记录后不保留逐点轨迹。')
            this.note('Wi-Fi 自动暂停仅在本机匹配已连接网络的名称。卫星信息和定位详情不会写入存档。')
            this.note('记录期间可查看最近 20 个断轨区间。断点坐标只保留在内存中，结束记录后清除。')
            this.note('华为地图服务会加载当前视野内的底图。网络异常时仍可记录有效位置。')
            this.note('路线规划会将所选地点发给华为地图计算路线。')
            this.note('沿线导航在本机比对当前位置与路线。只有主动开启记录，实际走过的区域才会消雾。')
            this.note('WebDAV 只向你指定的目录上传 FWSS。文件可还原探索区域，请限制目录访问权限。')
            this.row('管理备份', '', () => this.open('存档与备份'))
          } else if (name === '关于') {
            Image($r('app.media.app_icon')).width(84).height(84).borderRadius(21)
            Text($r('app.string.app_name')).fontSize(22).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
            this.row('版本', '1.0.0')
            this.row('开源许可', '', () => this.open('开源许可'))
            this.note('采用 Apache-2.0 许可证。使用华为地图服务和 Natural Earth 陆地数据。')
          } else if (name === '开源许可') {
            OpenSourceLicenses()
          }
        }.width('100%').constraintSize({ maxWidth: 600 }).padding({
          top: name === '定位' || name === '设置' || VAULT_PAGES.includes(name) ? 8 : 14, left: 16, right: 16,
          bottom: name === '定位' ? 12 : name === '探索' || name === '设置' || VAULT_PAGES.includes(name) ? 14 : 48 })
      }.width('100%').height('100%').align(Alignment.Top)
      .scrollBar(name === '探索' ? BarState.Off : BarState.Auto)
  }

  @Builder
  private feedback() {
    if (this.failure) {
      Text(this.failure).fontSize(15).lineHeight(22).fontColor($r('app.color.warning'))
        .padding(16).constraintSize({ maxWidth: '86%' }).backgroundColor($r('app.color.amber')).borderRadius(16)
    } else if (!this.ready) {
      LoadingProgress().width(40).height(40).color($r('app.color.blue'))
    } else if (this.vault.busy) {
      ProgressNotice({ label: this.vault.busy })
    } else if (this.mapVisible && !this.editing && !this.showPanel && (this.warning || this.status || this.cameraWarning)) {
      Text(this.warning || this.status || '暂时无法保存地图视野').fontSize(14).lineHeight(21).fontColor($r('app.color.warning'))
        .padding(12).backgroundColor($r('app.color.amber')).borderRadius(16)
        .position({ top: this.getUIContext().px2vp(this.top) + 8, left: this.getUIContext().px2vp(this.safeLeft) + 14,
          right: this.getUIContext().px2vp(this.safeRight) + 14 })
        .hitTestBehavior(this.warning ? HitTestMode.Default : HitTestMode.None)
        .onClick(() => { if (this.warning) this.openInsights('定位'); })
    }
  }

  build() {
    Stack() {
      if (this.ready) {
        Navigation(this.paths) {
          this.mapPage()
        }.hideTitleBar(true).hideToolBar(true).mode(NavigationMode.Stack).navDestination(this.destination)
        .onNavBarStateChange((visible: boolean) => {
          this.mapVisible = visible;
          this.systemBars(visible);
          this.mapVisibility();
        })
      }
      this.feedback()
    }.height('100%').width('100%').backgroundColor($r('app.color.canvas'))
  }
}
