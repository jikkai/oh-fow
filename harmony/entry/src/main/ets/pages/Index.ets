import type { common } from '@kit.AbilityKit';
import type { Appearance } from '../core/Appearance';
import type { IExploration } from '../core/Exploration';
import type { IFix, IPoint } from '../core/Fog';
import type { RingMode } from '../core/LevelProgress';
import type { Language } from '../core/Localizer';
import type { IMapLayout } from '../core/MapLayout';
import type { UnitSystem } from '../core/Measurements';
import type { IStyle } from '../core/Mist';
import type { HealthStatus, IReminders, RecordingEvent, Reminder } from '../core/RecordingHealth';
import type { IRoute } from '../core/Route';
import type { IGuidance } from '../core/RouteGuidance';
import type { ISky } from '../core/Satellites';
import type { IHistorySelection } from '../core/Timeline';
import type { IMotionReading, IProviderFix } from '../core/Tracking';
import type { Movement, TrackMode } from '../core/Trail';
import type { IWifiRule } from '../core/WifiRule';
import type { IGap, IRecordingResult } from '../services/Recorder';
import type { IRestore, ISession } from '../services/Storage';
import { ConfigurationConstant } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { window } from '@kit.ArkUI';
import { MapComponent } from '@kit.MapKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { lightStatusIcons, readAppearance, usesDarkColors } from '../core/Appearance';
import { Drawing } from '../core/Drawing';
import { Eraser } from '../core/Eraser';
import { coordinateText } from '../core/Exploration';
import { coverageText, duration, formatLevelPercent, level } from '../core/Fog';
import { milestoneCount, readRingMode, ringHint, ringProgress } from '../core/LevelProgress';
import { Localizer, readLanguage } from '../core/Localizer';
import { mapLayout } from '../core/MapLayout';
import { readUnits } from '../core/Measurements';
import { numberText, percentText } from '../core/Numbers';
import { reminders } from '../core/RecordingHealth';
import { RecordingScreen } from '../core/RecordingScreen';
import { RouteDraft } from '../core/Route';
import { satelliteCount, signalStrength } from '../core/Satellites';
import { shotDate } from '../core/Timeline';
import { displayable, dockAccuracy, locationSignal, motionReadings } from '../core/Tracking';
import { Backup } from '../services/Backup';
import { CardUpdates, openCards } from '../services/CardUpdates';
import { RecordingHaptics } from '../services/Haptics';
import { MapScene } from '../services/MapScene';
import { Recorder } from '../services/Recorder';
import { allowAlerts, RecordingAlerts } from '../services/RecordingAlerts';
import { SkyMonitor } from '../services/SkyMonitor';
import { emptySession, Storage } from '../services/Storage';
import { DatabasesPage } from './DatabasesPage';
import { DrawingPanel } from './DrawingPanel';
import { EraserPanel } from './EraserPanel';
import { ExperimentResults, ExperimentsPage } from './ExperimentsPage';
import { ExplorationCalendar } from './ExplorationCalendar';
import { ExplorationMap } from './ExplorationMap';
import { ProgressNotice, showNotice } from './Feedback';
import { FogSample } from './FogSample';
import { HapticsPage } from './HapticsPage';
import { LevelRing } from './LevelRing';
import { MapEnhancements } from './MapEnhancements';
import { OpenSourceLicenses } from './OpenSourceLicenses';
import { RecordButton } from './RecordButton';
import { RoutePanel } from './RoutePanel';
import { SatelliteChart } from './SatelliteChart';
import { SessionSummary } from './SessionSummary';
import { SettingsPage } from './SettingsPage';
import { Vault, VaultState, VAULT_PAGES } from './Vault';
import { WifiSettings } from './WifiSettings';

type MapPanel = '地图与迷雾' | '操作';
type MapLayer = 'traffic' | 'transit' | 'roadNames';
type Insight = '探索' | '定位';

@Entry
@Component
struct Index {
  @StorageProp('systemLanguage') @Watch('systemLanguageChanged') systemLanguage: string = '';
  @StorageLink('fowLanguage') @Watch('languageChanged') l10n: Localizer = new Localizer();
  @StorageLink('fowCardAction') @Watch('handleCardAction') cardAction: string = '';
  @StorageLink('foreground') @Watch('foregroundChanged') foreground: boolean = true;
  @StorageLink('statusBarHeight') @Watch('resize') top: number = 0;
  @StorageLink('safeLeft') @Watch('resize') safeLeft: number = 0;
  @StorageLink('safeRight') @Watch('resize') safeRight: number = 0;
  @StorageLink('navigationHeight') @Watch('resize') bottom: number = 0;
  private windowWidth: number = 0;
  private windowHeight: number = 0;
  @State layout: IMapLayout = mapLayout(0, 0, 0, 0, 0, 0);
  @State @Watch('pageChanged') page: string = '';
  @StorageLink('darkMode') @Watch('updateColors') darkMode: boolean = false;
  @State appearance: Appearance = '跟随系统';
  @State compact: boolean = false;
  @State showSummary: boolean = false;
  @State @Watch('signalPopupChanged') showSignal: boolean = false;
  @State showCoverage: boolean = false;
  @State ringMode: RingMode = '本级放大';
  @State following: boolean = false;
  @State editing: boolean = false;
  @State reviewTitle: string = '';
  private edit?: Eraser | Drawing;
  @State planning: boolean = false;
  @State showRouteGain: boolean = false;
  @State preferExploration: boolean = false;
  @State insertBefore: number = 0;
  @State mapHeight: number = 640;
  @State routeHeight: number = 0;
  @State guidance?: IGuidance = undefined;
  private wasHidden = false;
  private draft?: RouteDraft;
  private hiddenMarker = false;
  @State vault: VaultState = new VaultState();
  @State latestSnapshot: number = 0;
  @State statistics: IExploration = { count: 0 };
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
  @State recordHaptics: boolean = true;
  @State milestoneEnabled: boolean = false;
  private pulses = new RecordingHaptics();
  private result?: IRecordingResult;
  @State showingResult: boolean = false;
  private cards = new CardUpdates();
  private alerts = new RecordingAlerts();
  private noticeTimer = -1;
  @State reminderOptions: IReminders = reminders('');
  @State askingAlerts: boolean = false;
  @State health: HealthStatus = '未记录';
  @State healthNotice: string = '';
  @State stillPrompt: boolean = false;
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
  @State @Watch('insetsChanged') showPanel: boolean = false;
  @State panelTitle: MapPanel = '地图与迷雾';
  @State layersExpanded: boolean = false;
  @State fogTransparency: number = 2;
  private layersScroll: Scroller = new Scroller();
  private returningToTop = false;
  private panelClosing = false;
  private nextPanel?: MapPanel;
  @State precise: boolean = false;
  @State locationOn: boolean = false;
  @State allowed: boolean = false;
  private ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
  private screen = new RecordingScreen((on: boolean) => this.ctx.windowStage.getMainWindowSync().setWindowKeepScreenOn(on),
    (error: Error) => {
      hilog.warn(0, 'Fow', 'Cannot update screen timeout %{public}s', error.message);
      if (this.foreground && this.ready) this.toast(this.l10n.t('无法调整屏幕常亮状态。'));
    });
  private paths: NavPathStack = new NavPathStack();
  private experimentScroll: Scroller = new Scroller();
  private experimentPaths: string[] = [];
  @State experimentResults: ExperimentResults = new ExperimentResults();
  private scene?: MapScene;
  private store?: Storage;
  private recorder?: Recorder;
  private timer: number = -1;
  private recovered = false;
  @State mapVisible: boolean = true;
  @State mapReady: boolean = false;
  @State mapGeneration: number = 0;
  private preview = 0;

  aboutToAppear(): void {
    this.paths.setInterception({
      willShow: (_from: NavDestinationContext | NavBar, to: NavDestinationContext | NavBar) => {
        this.page = typeof to === 'string' ? '' : to.pathInfo.name;
      }
    });
    this.systemLanguageChanged();
    this.load().catch((error: Error) => {
      hilog.error(0, 'Fow', 'Open failed %{public}s', error.message);
      this.failure = this.l10n.t('无法打开本机探索数据，请检查可用空间后重新打开。');
    });
  }

  private systemLanguageChanged(): void {
    if (this.l10n.language === 'system') this.l10n = new Localizer('system', this.systemLanguage, this.l10n.units.system);
  }

  private languageChanged(): void {
    this.refreshCard();
    this.scene?.setLanguage(this.l10n.locale);
    this.refreshSignal();
  }

  private selectLanguage(language: Language): void {
    if (language === this.l10n.language) return;
    try {
      this.store!.save('language', language);
      this.l10n = new Localizer(language, this.systemLanguage, this.l10n.units.system);
    } catch {
      this.toast(this.l10n.t('无法保存语言设置。'));
    }
  }

  private selectUnits(system: UnitSystem): void {
    const store = this.store;
    if (!store || this.l10n.units.system === system) return;
    try {
      store.save('units', system);
    } catch {
      this.toast(this.l10n.t('无法保存计量单位设置。'));
      return;
    }
    // Map Kit reads the scale unit only at creation. Keep the recorder and
    // navigation stack alive while replacing the map behind Settings.
    this.mapReady = false;
    this.scene?.destroy();
    this.cameraWarning = false;
    this.l10n = new Localizer(this.l10n.language, this.systemLanguage, system);
    this.createScene(store);
    // A hidden map may skip intermediate frames, including a switch back to the original units.
    this.mapGeneration++;
  }

  private async load(): Promise<void> {
    const store = await Storage.open(this.ctx);
    this.store = store;
    this.database = store.databaseName;
    this.style = store.style;
    this.l10n = new Localizer(readLanguage(store.value('language')), this.systemLanguage, readUnits(store.value('units')));
    const appearance = readAppearance(store.value('appearance'));
    if (appearance !== this.appearance && !this.applyAppearance(appearance)) this.toast(this.l10n.t('无法应用外观设置。'));
    this.showCoverage = store.value('dockMetric') === 'coverage';
    this.ringMode = readRingMode(store.value('levelRing'));
    this.reminderOptions = reminders(store.value('reminders'));
    this.milestoneEnabled = store.value('milestoneHaptics') === '1';
    this.keepScreenOn = store.value('keepScreenOn') === '1';
    this.recordHaptics = store.value('recordHaptics') !== '0';
    this.showRouteGain = store.value('routeGain') === '1';
    this.preferExploration = store.value('preferExploration') === '1';
    this.satelliteOnly = store.value('satelliteOnly') === '1';
    this.transit = store.value('transit') === '1';
    this.roadNames = store.value('roadNames') === '1';
    this.createScene(store);
    this.recorder = this.newRecorder(store);
    this.ready = true;
    this.systemBars(true);
    this.foregroundChanged();
    let ticks = 0;
    this.timer = setInterval(() => {
      if (++ticks % 60 === 0) this.refreshCard();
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

  private createScene(store: Storage): void {
    this.scene = new MapScene(this.ctx, store, this.mapPadding(), this.dark(), this.l10n.locale,
      (message: string) => { this.status = message; }, () => {
        if (this.showPanel) this.showPanel = false;
        else if (!this.editing && !this.planning && !this.split()) this.fold(!this.compact);
      },
      (active: boolean) => { this.following = active; }, () => {
        this.traffic = this.scene!.traffic;
        this.mapReady = true;
        this.mapVisibility();
      });
    this.scene.onCameraWarning = (visible: boolean) => { this.cameraWarning = visible; };
    this.insetsChanged();
    this.satellite = this.scene.satellite;
    this.scene.track(this.following);
  }

  private newRecorder(store: Storage): Recorder {
    const recorder = new Recorder(this.ctx, store, (point?: IFix) => {
      if (this.store === store) this.sync(point);
    });
    this.pulses.clear();
    recorder.onHealth = (event: RecordingEvent) => {
      if (this.ready && this.recorder === recorder) this.recordingFeedback(event);
    };
    recorder.onExplored = (area: number, session: ISession, delta: number) => {
      if (!this.ready || this.recorder !== recorder || !this.milestoneEnabled) return;
      const count = milestoneCount(this.ringMode, area, session, delta);
      if (count > 0) this.pulses.enqueue(count);
    };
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
      this.toast(this.l10n.t('已切换至「{0}」', this.database));
    }
  }

  aboutToDisappear(): void {
    this.ready = false;
    clearTimeout(this.noticeTimer);
    this.alerts.update(this.ctx);
    this.pulses.clear();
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

  private resize(): void {
    const ui = this.getUIContext();
    const next = mapLayout(this.windowWidth, this.windowHeight, ui.px2vp(this.safeLeft), ui.px2vp(this.safeRight),
      ui.px2vp(this.top), ui.px2vp(this.bottom), ui.px2vp(1));
    if (next.floating !== this.layout.floating) {
      this.nextPanel = undefined;
      this.showPanel = false;
    }
    this.layout = next;
    this.insetsChanged();
  }

  private split(): boolean {
    return this.layout.wide && this.page !== '' && this.page !== '探索日历' && !this.planning && !this.editing;
  }

  private pageChanged(): void {
    this.insetsChanged();
    // Leaving a split view does not change the visibility of the map.
    if (this.layout.wide) this.systemBars(this.page === '');
  }

  private sideInset(): number {
    if (!this.layout.wide || (!this.planning && !this.showPanel)) return 0;
    return this.getUIContext().vp2px(this.layout.dockLeft + this.layout.dockWidth + 16);
  }

  private mapPadding(): number {
    const ui = this.getUIContext();
    if (this.split() || this.sideInset()) return this.bottom + ui.vp2px(12);
    if (this.planning) {
      const offset = ui.vp2px(this.layout.dockBottom);
      return this.routeHeight ? this.routeHeight + offset : ui.vp2px(this.guidance ? 131 : 160) + this.bottom;
    }
    if (this.layout.floating) return this.bottom + ui.vp2px(this.compact && !this.editing ? 88 : 132);
    return this.getUIContext().vp2px(this.compact && !this.editing ? 69 : 113) + this.bottom;
  }

  private fold(compact: boolean): void {
    this.showPanel = false;
    if (compact === this.compact) return;
    this.getUIContext().animateTo({ duration: 210, curve: Curve.EaseOut }, () => { this.compact = compact; });
    this.insetsChanged();
  }

  private insetsChanged(): void {
    this.scene?.insets(this.mapPadding(), this.sideInset());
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
      this.toast(this.l10n.t('无法保存 Wi-Fi 设置。'));
      return false;
    }
  }

  private setReminder(key: Reminder, enabled: boolean): void {
    if (!this.store || this.reminderOptions[key] === enabled) return;
    if (key === 'notify' && enabled) {
      if (this.askingAlerts) return;
      this.askingAlerts = true;
      allowAlerts(this.ctx).then((allowed: boolean) => {
        if (!this.ready) return;
        if (allowed) this.saveReminder('notify', true);
        else {
          this.reminderOptions = reminders(JSON.stringify(this.reminderOptions));
          this.toast(this.l10n.t('请在系统设置中允许通知。'));
        }
      }).finally(() => { this.askingAlerts = false; })
        .catch(() => hilog.warn(0, 'Fow', 'Cannot enable reminders'));
    } else this.saveReminder(key, enabled);
  }

  private saveReminder(key: Reminder, enabled: boolean): void {
    const next = reminders(JSON.stringify(this.reminderOptions));
    next[key] = enabled;
    try {
      this.store!.save('reminders', JSON.stringify(next));
      this.reminderOptions = next;
    } catch {
      this.reminderOptions = reminders(JSON.stringify(this.reminderOptions));
      this.toast(this.l10n.t('无法保存提醒设置。'));
      return;
    }
    if (key === 'fixHaptics') this.pulses.preview('fix', enabled);
    if (!enabled) {
      if (key === 'fixHaptics') this.pulses.cancelFix();
      if (key === 'stationary') this.dismissStill();
      if (key === 'anomaly') this.healthNotice = '';
      if (key !== 'fixHaptics') this.alerts.update(this.ctx);
    }
  }

  private dismissStill(): void {
    this.stillPrompt = false;
    if (this.recorder) this.recorder.health.stationary = false;
  }

  private recordingFeedback(event: RecordingEvent): void {
    clearTimeout(this.noticeTimer);
    this.healthNotice = '';
    const options = this.reminderOptions;
    const fix = event === 'first' || event === 'recovered';
    const anomaly = event === 'lost' || event === 'suspended' || event === 'interrupted';
    this.stillPrompt = event === 'stationary' && options.stationary;
    if (fix && options.fixHaptics) this.pulses.fix(event === 'recovered');
    if (event === 'interrupted' || !this.recorder?.running) {
      // A stop tap may still be waiting for the previous pulse to finish.
      this.pulses.cancelFix();
      this.pulses.cancelMilestones();
    }
    const message = event === 'first' ? '已获得有效定位' : event === 'recovered' ? '定位已恢复' :
      event === 'lost' ? '暂时没有有效定位，正在等待恢复。' : event === 'suspended' ?
      '系统已暂停后台定位，恢复后从新位置继续。' : event === 'interrupted' ? '上次记录已中断' : '';
    if (!this.foreground && options.notify && (this.stillPrompt || (anomaly && options.anomaly))) {
      this.alerts.update(this.ctx, this.l10n.t(this.stillPrompt ? '长时间静止' : '记录异常'),
        this.l10n.t(this.stillPrompt ? '已静止 30 分钟，是否继续记录？' : message));
    } else {
      this.alerts.update(this.ctx);
    }
    if (this.foreground && message && (fix || (anomaly && options.anomaly && event !== 'interrupted'))) {
      if (this.mapVisible && !this.showPanel) {
        this.healthNotice = message;
        this.noticeTimer = setTimeout(() => { this.healthNotice = ''; }, fix ? 2500 : 6000);
      } else this.toast(this.l10n.t(message));
    }
  }

  private setKeepScreenOn(enabled: boolean): void {
    if (enabled === this.keepScreenOn) return;
    try {
      this.store!.save('keepScreenOn', enabled ? '1' : '');
      this.keepScreenOn = enabled;
      this.screen.update(enabled, this.foreground, this.recorder);
    } catch {
      this.toast(this.l10n.t('无法保存屏幕常亮设置。'));
    }
  }

  private setMilestoneHaptics(enabled: boolean): void {
    if (!this.store || enabled === this.milestoneEnabled) return;
    try {
      this.store.save('milestoneHaptics', enabled ? '1' : '0');
      this.milestoneEnabled = enabled;
      this.pulses.preview('milestone', enabled);
      if (!enabled) this.pulses.cancelMilestones();
    } catch {
      this.toast(this.l10n.t('无法保存里程碑设置。'));
    }
  }

  private setRecordHaptics(enabled: boolean): void {
    if (enabled === this.recordHaptics) return;
    this.recordHaptics = enabled;
    this.pulses.preview('start', enabled);
    try {
      this.store!.save('recordHaptics', enabled ? '1' : '0');
    } catch {
      this.toast(this.l10n.t('记录键触感设置仅本次生效。'));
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
      this.toast(this.l10n.t('无法持续更新当前位置，请检查定位权限。'));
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
      this.alerts.update(this.ctx);
      this.recorder.checkBackgroundTask().catch(() => hilog.warn(0, 'Fow', 'Cannot query location task state'));
      this.sync();
      this.handleCardAction();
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
    this.dockPrecision = dockAccuracy(signal, this.satelliteOnly, this.l10n);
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
        age < 60000 ? this.l10n.t('{0} 秒', Math.floor(age / 1000)) : duration(age);
    }
  }

  private sync(point?: IFix): void {
    if (!this.ready || !this.store || !this.recorder) return;
    this.refreshCard();
    if (!this.foreground) return;
    const recorder = this.recorder;
    this.screen.update(this.keepScreenOn, this.foreground, recorder);
    const added = this.area < this.store.area;
    const oldRank = level(this.area).rank;
    if (this.insightsVisible && this.insight === '探索' && this.area !== this.store.area) {
      this.statistics = this.store.statistics;
    }
    this.area = this.store.area;
    if (this.running && added && level(this.area).rank > oldRank) this.toast(this.l10n.t('已升至 {0} 级', level(this.area).rank));
    this.session = this.store.session;
    this.elapsed = recorder.elapsed();
    this.running = recorder.running;
    this.health = recorder.health.status;
    this.stillPrompt = this.reminderOptions.stationary && recorder.health.stationary;
    this.precise = recorder.precise();
    this.allowed = recorder.allowed();
    this.locationOn = recorder.enabled();
    const changedWifi = this.wifiPaused !== recorder.wifiPaused;
    this.wifiPaused = recorder.wifiPaused;
    this.backgroundActive = recorder.background && !recorder.suspended;
    if (changedWifi && this.wifiPaused) this.mapVisibility();
    this.watchSky();
    if (changedWifi && this.running && !this.pending) {
      if (this.wifiPaused) this.toast(this.l10n.t('已连接指定 Wi-Fi，记录已暂停'));
      else if (!recorder.suspended) this.toast(this.l10n.t('已恢复记录'));
    }
    this.refreshSignal();
    this.warning = this.running && !recorder.suspended && !recorder.background ? '仅在前台记录，离开应用后会中断。' : '';
    this.scene?.refresh();
    // Guidance can use a live preview even when recording filters reject it for fog clearing.
    const location = point ?? (this.guidance && recorder.running ? recorder.lastPoint : undefined);
    if (location && this.mapVisible && !this.editing && !this.hiddenMarker && displayable(location, Date.now())) {
      this.scene?.showPoint(location, added).catch(() => { this.status = '当前无法显示定位标记'; });
    }
    if (!this.running && this.session.active && !this.recovered && !this.pending) this.recovery();
  }

  private recoverText(): string {
    const reason = this.recorder?.error;
    return (reason ? this.l10n.t(reason) + '\n' : '') +
      this.l10n.t('已保存至 {0}。继续后将另起一段。', new Date(this.session.saved).toLocaleString(this.l10n.locale));
  }

  private recovery(): void {
    this.recovered = true;
    this.getUIContext().showAlertDialog({
      title: this.l10n.t('上次记录已中断'), message: this.recoverText(), autoCancel: false,
      primaryButton: { value: this.l10n.t('结束本次记录'), action: () => this.perform('stop') },
      secondaryButton: { value: this.l10n.t('继续记录'), action: () => this.perform('start') }
    });
  }

  private toast(message: string): void {
    showNotice(this.getUIContext(), message, this.paths.size() ? 80 : this.planning ? 180 : this.compact ? 83 : 127);
  }

  private confirm(title: string, message: string, yes: string, action: () => void): void {
    this.getUIContext().showAlertDialog({
      title, message, primaryButton: { value: this.l10n.t('取消'), action: () => {} },
      secondaryButton: { value: yes, action }
    });
  }

  private perform(action: string): void {
    if (this.pending) return;
    this.preview++;
    this.pending = true;
    this.run(action).catch((error: Error) => {
      hilog.warn(0, 'Fow', 'Location action failed %{public}s', error.message);
      this.toast(this.l10n.error(error.message, '定位暂不可用，请检查系统定位服务与权限。'));
    }).finally(() => {
      this.pending = false;
      this.sync();
    });
  }

  private async run(action: string): Promise<void> {
    const recorder = this.recorder!;
    if (action === 'stop' || action === 'endGuidance') {
      const result = await recorder.stop();
      if (!this.ready || this.recorder !== recorder) return;
      if (action === 'endGuidance') this.returnToPlan();
      this.mapVisibility();
      this.result = result;
      this.showingResult = true;
      this.autoBackup();
    } else if (action === 'settings') {
      await recorder.settings();
      this.mapVisibility();
    } else if (action === 'locate') {
      if (this.following && !this.guidance) {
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
          this.confirm(this.l10n.t('仅在前台记录？'), this.l10n.t('尚未允许后台定位。锁屏或离开应用后，记录会中断。'), this.l10n.t('仅前台记录'),
            () => this.perform('foreground'));
          return;
        }
      }
      await recorder.start();
      this.alerts.update(this.ctx);
      this.hiddenMarker = false;
      if (!recorder.wifiPaused) this.scene!.track(true);
      else this.toast(this.l10n.t('已连接指定 Wi-Fi，离开后自动记录'));
      this.mapVisibility();
      this.recovered = false;
      this.paths.clear();
    }
  }

  private toggleRecord(accessible: boolean): void {
    this.dismissDockPopups();
    if (this.pending) return;
    if (!accessible && this.recordHaptics) this.pulses.record(this.running ? 'stop' : 'start');
    if (this.running) {
      if (accessible) this.confirm(this.l10n.t('结束记录？'), this.l10n.t('已探索的区域会保存在本机。'), this.l10n.t('结束记录'), () => this.perform('stop'));
      else this.perform('stop');
    } else if (this.session.active) {
      this.recovery();
    } else if (!this.precise || !this.allowed || accessible) {
      this.confirm(this.l10n.t('开始记录'), this.l10n.t('精确位置用于消除走过区域的迷雾。允许后台定位后，锁屏或切换应用时也能继续记录。探索数据保存在本机，只有配置备份后才会上传到指定服务器。'),
        this.precise && this.allowed ? this.l10n.t('开始') : this.l10n.t('继续授权'), () => this.perform('start'));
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
      this.toast(this.l10n.t('无法更改外观，请重试。'));
      return;
    }
    try {
      this.store!.save('appearance', mode);
    } catch {
      this.toast(this.applyAppearance(previous) ? this.l10n.t('无法保存外观，已恢复原设置。') : this.l10n.t('外观仅在本次使用时生效。'));
    }
  }

  private systemBars(onMap: boolean): void {
    const dark = this.dark();
    const lightText = lightStatusIcons(onMap && !this.split(), this.style.white, dark);
    window.getLastWindow(this.ctx).then((win: window.Window) => win.setWindowSystemBarProperties({
      statusBarColor: '#00000000', statusBarContentColor: lightText ? '#FFFFFF' : '#111820',
      navigationBarColor: '#00000000', navigationBarContentColor: dark ? '#FFFFFF' : '#111820'
    })).catch(() => hilog.warn(0, 'Fow', 'Cannot set system bar contrast'));
  }

  private refreshCard(): void {
    if (this.ready && this.store && this.recorder) {
      this.cards.refresh(this.ctx, this.store, this.recorder.health.status, this.l10n);
    }
  }

  private handleCardAction(): void {
    if (!this.ready || !this.foreground || !this.cardAction) return;
    const action = this.cardAction;
    this.cardAction = '';
    // Allow Navigation to mount on cold launch. A stale or external Want must
    // never start, stop or discard a session without user confirmation.
    setTimeout(() => {
      if (!this.ready || !this.foreground || this.pending || this.showingResult || this.vault.busy || this.editing ||
        this.planning || this.draft || (this.session.active && !this.running)) return;
      if (action === 'record' && !this.session.active) {
        this.toggleRecord(true);
      } else {
        const tab: Insight = action === 'explore' ? '探索' : '定位';
        if (this.page === '探索与定位') this.showInsight(tab);
        else this.openInsights(tab);
      }
    }, 0);
  }

  private open(page: string): void {
    if (page === '桌面卡片') {
      try { openCards(this.ctx); } catch { this.toast(this.l10n.t('请长按桌面应用图标添加卡片。')); }
      return;
    }
    this.showPanel = false;
    if (page === '实验功能') this.experimentResults = new ExperimentResults();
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
      this.statistics = this.store!.statistics;
      this.latestSnapshot = Number(this.store!.value('latestSnapshot') || this.store!.value('lastTime'));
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
    if (this.layout.floating && this.showPanel && this.panelTitle === title) {
      this.showPanel = false;
      return;
    }
    // The dock accepts taps before the outgoing native sheet finishes
    // closing. Keep its content stable and present the last request on exit.
    if (this.panelClosing) {
      this.nextPanel = title;
      return;
    }
    if (title === '地图与迷雾') {
      this.layersExpanded = false;
      this.returningToTop = false;
      this.fogTransparency = this.scene!.preferences.transparency;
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

  // Planning and editing share the home map. Keep its caller until that tool
  // actually closes, including while navigation or the import preview is open.
  private leaveExperiments(): void {
    this.experimentPaths = this.paths.getAllPathName();
    this.experimentResults.offset = Math.max(0, this.experimentScroll.currentOffset().yOffset);
    this.scene!.beginResultPreview();
    this.paths.clear();
  }

  private returnToExperiments(): void {
    if (!this.experimentPaths.length) return;
    this.scene!.endResultPreview();
    this.experimentScroll = new Scroller();
    for (const name of this.experimentPaths) this.paths.pushPath({ name }, false);
    this.experimentPaths = [];
  }

  private reviewFinding(point: IPoint, title: string): void {
    if (!this.mapReady) {
      this.toast(this.l10n.t('地图尚未就绪。'));
      return;
    }
    if (this.pending || this.session.active || this.editing || this.planning) return;
    this.leaveExperiments();
    this.reviewTitle = title;
    this.editing = true;
    this.mapVisibility();
    this.insetsChanged();
    this.scene!.focusExploration({ left: 0, right: 0, top: 0, bottom: 0 }, point)
      .catch(() => { if (this.reviewTitle) this.toast(this.l10n.t('无法显示探索位置。')); });
  }

  private beginRoute(route?: IRoute): void {
    if (!this.mapReady || this.pending || this.session.active || this.planning || this.editing) return;
    try {
      this.draft = route ? RouteDraft.walk(route) : new RouteDraft();
    } catch {
      this.toast(this.l10n.t('未找到可用路线，请调整选点。'));
      return;
    }
    if (route) this.leaveExperiments();
    this.showPanel = false;
    this.planning = true;
    this.insetsChanged();
  }

  private finishRoute(): void {
    this.draft?.clear();
    this.draft = undefined;
    this.insertBefore = 0;
    this.planning = false;
    this.routeHeight = 0;
    this.insetsChanged();
    this.returnToExperiments();
  }

  private guideRoute(route: IRoute): void {
    if (this.pending || !this.planning || this.guidance || this.session.active) return;
    this.pending = true;
    this.startGuidance(route).catch((error: Error) => {
      this.toast(this.l10n.error(error.message, '无法开始沿线导航，请重试。'));
    }).finally(() => {
      this.pending = false;
      this.sync();
    });
  }

  private async startGuidance(route: IRoute): Promise<void> {
    await this.recorder!.permissions(false);
    this.guidance = await this.scene!.startGuidance(route, (info: IGuidance) => { this.guidance = info; });
    this.routeHeight = 0;
    this.wasHidden = this.hiddenMarker;
    this.hiddenMarker = false;
    this.insetsChanged();
    this.mapVisibility();
  }

  private returnToPlan(): void {
    this.hiddenMarker = this.wasHidden;
    this.guidance = undefined;
    this.routeHeight = 0;
    this.insetsChanged();
    this.scene!.endGuidance();
  }

  private exitRoute(): void {
    this.dismissDockPopups();
    if (this.vault.busy || this.pending) return;
    if (this.guidance) {
      if (this.running || this.session.active) {
        this.confirm(this.l10n.t('结束导航和记录？'), this.l10n.t('保存本次探索并返回路线规划。'), this.l10n.t('结束并保存'), () => this.perform('endGuidance'));
      } else {
        this.returnToPlan();
        this.mapVisibility();
      }
      return;
    }
    if (this.draft?.unsaved) {
      this.confirm(this.l10n.t('放弃路线？'), this.l10n.t('尚未导出或导入的路线将丢失。'), this.l10n.t('放弃'), () => this.finishRoute());
    } else this.finishRoute();
  }

  private routeOutput(merge: boolean, data: () => Promise<Uint8Array>): void {
    if (this.vault.busy || !this.draft) return;
    this.vault.busy = merge ? this.l10n.t('正在计算新增探索') : this.l10n.t('正在导出 GPX');
    this.processRoute(this.draft, merge, data).catch((error: Error) => {
      this.toast(this.l10n.error(error.message, '无法处理路线，请稍后重试。'));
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
      if (!plan.diff.added) this.toast(this.l10n.t('这条路线已全部探索。'));
    } else if (await this.store!.exportTrack(this.ctx, gpx)) {
      draft.unsaved = false;
      this.toast(this.l10n.t('已导出 GPX'));
    }
  }

  private exportDrawing(): void {
    const drawing = this.edit;
    if (!(drawing instanceof Drawing) || !drawing.canUndo || this.vault.busy) return;
    this.vault.busy = this.l10n.t('正在导出 GPX');
    this.writeDrawing(drawing).catch((error: Error) => {
      this.toast(this.l10n.error(error.message, '无法导出 GPX，请重试。'));
    }).finally(() => { this.vault.busy = ''; });
  }

  private async writeDrawing(drawing: Drawing): Promise<void> {
    const data = new util.TextEncoder().encodeInto(drawing.gpx());
    if (await this.store!.exportTrack(this.ctx, data)) this.toast(this.l10n.t('已导出 GPX'));
  }

  private beginEdit(draw: boolean): void {
    if (!this.mapReady || this.pending) return;
    if (this.session.active) {
      this.toast(this.l10n.t('请先结束记录，再编辑轨迹。'));
      return;
    }
    if (!draw && !this.store!.blocks.size) {
      this.toast(this.l10n.t('还没有可以擦除的轨迹。'));
      return;
    }
    this.showPanel = false;
    const store = this.store!;
    this.edit = draw ? new Drawing(store.blocks, store.revision) : new Eraser(store.blocks, store.revision);
    this.reviewTitle = '';
    this.editing = true;
    this.mapVisibility();
    this.insetsChanged();
    this.scene!.previewEdit(this.edit);
  }

  private finishEdit(): void {
    this.scene!.setDrawing(false);
    this.scene!.previewEdit();
    this.edit = undefined;
    this.reviewTitle = '';
    this.editing = false;
    this.insetsChanged();
    this.mapVisibility();
    this.sync();
    this.returnToExperiments();
  }

  private cancelEdit(): void {
    if (this.vault.busy) return;
    if (this.edit?.canUndo) {
      this.confirm(this.edit instanceof Drawing ? this.l10n.t('放弃绘制？') : this.l10n.t('放弃擦除？'), this.l10n.t('本次编辑不会保存。'), this.l10n.t('放弃'), () => this.finishEdit());
    } else this.finishEdit();
  }

  onBackPress(): boolean {
    if (this.layout.floating && this.showPanel) {
      this.showPanel = false;
      return true;
    }
    if ((this.showSignal || this.showSummary) && !this.paths.size()) {
      this.dismissDockPopups();
      return true;
    }
    if (this.planning && !this.paths.size()) {
      if (this.insertBefore) this.insertBefore = 0;
      else this.exitRoute();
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
    const effect = edit.blocks.size ? this.l10n.t('将擦除 {0}，保存后为 {1} 级。', this.l10n.units.change(edit.removed), rank) :
      this.l10n.t('将擦除全部已探索区域，等级归零。');
    this.confirm(this.l10n.t('保存擦除结果？'), effect + '\n' + this.l10n.t('保存前会创建本机快照，可在「设置 → 存档与备份」中恢复。'), this.l10n.t('确认擦除'),
      () => this.commitEdit(edit));
  }

  private commitEdit(edit: Drawing | Eraser): void {
    if (this.edit !== edit) return;
    try {
      this.store!.saveEdit(edit);
    } catch (error) {
      const message = (error as Error).message;
      this.toast(this.l10n.error(message, '保存失败，请检查存储空间。'));
      return;
    }
    this.finishEdit();
    this.toast(edit instanceof Drawing ? this.l10n.t('已保存，新增 {0}', this.l10n.units.change(edit.added)) :
      this.l10n.t('已擦除 {0}，可从本机快照恢复', this.l10n.units.change(edit.removed)));
  }

  @Builder
  private sample(label: string, white: boolean, heavy: boolean) {
    Column({ space: 5 }) {
      Stack() {
        FogSample({ white, heavy, pathWidth: this.style.width, dark: this.dark(),
          transparency: this.fogTransparency })
          .width('100%').height(68).borderRadius(12).clip(true).border({ width: 1, color: '#1A456183' })
      }.padding(2).width('100%')
      .border({ width: 2, radius: 16, color: this.matches(white, heavy) ? $r('app.color.blue') : Color.Transparent })
      Text(label).width('100%').height(24).textAlign(TextAlign.Center).maxLines(1).minFontSize(10).maxFontSize(14)
        .fontWeight(this.matches(white, heavy) ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.matches(white, heavy) ? $r('app.color.blue') : $r('app.color.muted'))
    }.layoutWeight(1).accessibilityGroup(true).accessibilityText(label).accessibilitySelected(this.matches(white, heavy))
    .onClick(() => this.applyStyle(white, heavy, this.style.width))
  }

  @Builder
  private pathOption(label: string, index: number) {
    Button({ type: ButtonType.Normal }) {
      Column({ space: 2 }) {
        Row().width(24).height([2, 4, 7][index]).borderRadius(4)
          .backgroundColor(this.style.width === index ? $r('app.color.blue') : $r('app.color.muted'))
        Text(label).maxLines(1).minFontSize(11).maxFontSize(14).fontWeight(FontWeight.Medium)
          .fontColor(this.style.width === index ? $r('app.color.blue') : $r('app.color.muted'))
      }
    }.layoutWeight(1).height(36).borderRadius(10)
    .backgroundColor(this.style.width === index ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText(this.l10n.t('路径粗细，{0}', label)).accessibilitySelected(this.style.width === index)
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
        this.toast(this.l10n.t('无法切换底图，请稍后重试。'));
      }
    })
  }

  private changeLayer(key: MapLayer, enabled: boolean): void {
    if (!this.scene || !this.mapReady) return;
    if (key === 'traffic') {
      try {
        this.scene.setTraffic(enabled);
        this.traffic = this.scene.traffic;
      } catch {
        this.toast(this.l10n.t('无法切换实时路况，请稍后重试。'));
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
      this.toast(this.l10n.t('无法更新地图图层，请稍后重试。'));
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
      Toggle({ type: ToggleType.Switch, isOn: selected() }).selectedColor('#0061D9')
        .accessibilityText(label)
        .onChange((enabled: boolean) => {
          if (enabled !== selected()) this.changeLayer(key, enabled);
        })
    }.height(44).width('100%').enabled(this.mapReady)
  }

  private expandLayers(expanded: boolean): void {
    if (this.layersExpanded === expanded || this.layout.layersHeight === this.layout.expandedLayersHeight) return;
    if (!expanded && this.layersScroll.currentOffset().yOffset > 0) {
      this.layersScroll.scrollTo({ xOffset: 0, yOffset: 0 });
    }
    if (this.layout.floating) {
      this.getUIContext().animateTo({ duration: 210, curve: Curve.EaseOut }, () => { this.layersExpanded = expanded; });
    } else {
      this.layersExpanded = expanded;
    }
  }

  private collapseAtTop(): void {
    if (this.showPanel && this.panelTitle === '地图与迷雾' && this.layersExpanded &&
      this.layersScroll.currentOffset().yOffset <= 1) this.expandLayers(false);
  }

  private sheetOptions(): SheetOptions {
    const options: SheetOptions = {
      preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false, backgroundColor: $r('app.color.surface'),
      onWillDisappear: () => { this.panelClosing = true; this.showPanel = false; },
      onDisappear: () => this.panelClosed()
    };
    if (this.panelTitle === '地图与迷雾') {
      const low = this.layout.layersHeight;
      const high = this.layout.expandedLayersHeight;
      options.height = low;
      options.dragBar = false;
      options.detents = high > low ? [low, high] : [low];
      options.detentSelection = this.layersExpanded ? high : low;
      options.scrollSizeMode = ScrollSizeMode.CONTINUOUS;
      options.onDetentsDidChange = (height: number) => {
        if (this.showPanel && !this.layout.floating && this.panelTitle === '地图与迷雾') {
          this.expandLayers(this.getUIContext().px2vp(height) > (low + high) / 2);
        }
      };
    }
    return options;
  }

  @Builder
  private panel() {
    if (this.panelTitle === '操作') {
      Column({ space: 10 }) {
        Row() {
          Text(this.l10n.t('操作')).fontSize(21).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          Blank()
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph($r('sys.symbol.xmark')).fontSize(14).fontWeight(FontWeight.Bold)
              .fontColor([$r('app.color.muted')])
          }.width(32).height(32).backgroundColor($r('app.color.canvas'))
          .accessibilityText(this.l10n.t('关闭操作面板')).onClick(() => { this.showPanel = false; })
        }.width('100%')
        this.actions()
      }.padding({ top: 10, bottom: this.layout.floating ? 16 : this.getUIContext().px2vp(this.bottom) + 12,
        left: this.layout.floating ? 18 : this.getUIContext().px2vp(this.safeLeft) + 18,
        right: this.layout.floating ? 18 : this.getUIContext().px2vp(this.safeRight) + 18 })
      .width('100%')
    } else {
      this.layersPanel()
    }
  }

  @Builder
  private layersPanel() {
    Column() {
      Row() {
        Row({ space: 8 }) {
          Text(this.l10n.t('地图与迷雾')).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
            .maxLines(1).minFontSize(15).maxFontSize(21).flexShrink(1)
          if (this.layout.expandedLayersHeight > this.layout.layersHeight) {
            SymbolGlyph(this.layersExpanded ? $r('sys.symbol.chevron_down') : $r('sys.symbol.chevron_up'))
              .fontSize(14).fontWeight(FontWeight.Medium).fontColor([$r('app.color.muted')])
          }
        }.height(42).layoutWeight(1).accessibilityGroup(true)
        .accessibilityText(this.l10n.t(this.layout.expandedLayersHeight === this.layout.layersHeight ? '地图与迷雾' :
          this.layersExpanded ? '收起地图选项' : '展开地图选项'))
        .accessibilityRole(this.layout.expandedLayersHeight > this.layout.layersHeight ?
          AccessibilityRoleType.BUTTON : AccessibilityRoleType.TEXT)
        .focusable(this.layout.expandedLayersHeight > this.layout.layersHeight)
        .onClick(() => this.expandLayers(!this.layersExpanded))
        Button(this.l10n.t('完成')).height(42).padding({ left: 12, right: 4 }).fontSize(16).fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .onClick(() => { this.showPanel = false; })
      }.width('100%').padding({ top: 10, bottom: 10, left: 18, right: 18 })
      Scroll(this.layersScroll) {
        Column() {
          this.layers()
          MapEnhancements({ scene: this.scene!, style: this.style, dark: this.dark(), satellite: this.satellite,
            transparency: $fogTransparency })
        }.width('100%')
      }.width('100%').layoutWeight(1).align(Alignment.Top)
      // Let the sheet expand first. On the way back keep the fling in the list
      // so one swipe cannot both return to the first section and dismiss it.
      .nestedScroll({ scrollForward: NestedScrollMode.PARENT_FIRST,
        scrollBackward: this.layersExpanded ? NestedScrollMode.SELF_ONLY : NestedScrollMode.SELF_FIRST })
      .onScrollStart(() => { this.returningToTop = false; })
      .onDidScroll((_: number, offset: number) => {
        if (this.layout.floating && offset > 0) this.expandLayers(true);
        if (offset < 0) this.returningToTop = true;
      })
      .onScrollStop(() => { if (this.returningToTop) this.collapseAtTop(); })
      // Pulling down while already at the top produces no scroll delta.
      .parallelGesture(PanGesture({ direction: PanDirection.Down, distance: 12 })
        .onActionEnd((event: GestureEvent) => { if (event.offsetY > 12) this.collapseAtTop(); }))
      if (!this.layout.floating) {
        Row().width('100%').height(this.getUIContext().px2vp(this.bottom))
          .backgroundColor(this.layersExpanded ? $r('app.color.canvas') : $r('app.color.surface'))
      }
    }.width('100%').height(this.layout.floating ?
      (this.layersExpanded ? this.layout.expandedLayersHeight : this.layout.layersHeight) : '100%')
    .padding({ left: this.layout.floating ? 0 : this.getUIContext().px2vp(this.safeLeft),
      right: this.layout.floating ? 0 : this.getUIContext().px2vp(this.safeRight) })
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
    .accessibilityText(title).accessibilityDescription(this.session.active ? this.l10n.t('请先结束记录') : description)
    .onClick(() => {
      if (this.session.active) this.toast(this.l10n.t('请先结束记录，再编辑路线。'));
      else action();
    })
  }

  @Builder
  private actions() {
    Row({ space: 10 }) {
      this.mapAction(this.l10n.t('路线规划'), $r('app.media.action_plan'), this.l10n.t('点选起终点和途经点'), true, () => this.beginRoute())
      this.mapAction(this.l10n.t('绘制路线'), $r('app.media.action_draw'), this.l10n.t('徒手绘制或逐点连线'), true, () => this.beginEdit(true))
      this.mapAction(this.l10n.t('橡皮擦'), $r('app.media.action_erase'), this.area ? this.l10n.t('点选单格或连续涂抹') : this.l10n.t('还没有可擦除的轨迹'),
        this.area > 0, () => this.beginEdit(false))
    }.width('100%')
  }

  @Builder
  private layers() {
    Column() {
      Row({ space: 6 }) {
        this.sample(this.l10n.t('黑雾'), false, false)
        this.sample(this.l10n.t('浓黑雾'), false, true)
        this.sample(this.l10n.t('白雾'), true, false)
        this.sample(this.l10n.t('浓白雾'), true, true)
      }.width('100%')
      Row({ space: 16 }) {
        Text(this.l10n.t('路径粗细')).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        Row({ space: 2 }) {
          this.pathOption(this.l10n.t('细'), 0)
          this.pathOption(this.l10n.t('中'), 1)
          this.pathOption(this.l10n.t('粗'), 2)
        }.layoutWeight(1).padding(3).borderRadius(13).backgroundColor($r('app.color.canvas'))
      }.width('100%').margin({ top: 12, bottom: 16 })
      Divider().color('#26456183')
      Row({ space: 16 }) {
        Column({ space: 8 }) {
          this.basemap(this.l10n.t('标准地图'), $r('app.media.map_standard'), false)
          this.basemap(this.l10n.t('卫星地图'), $r('app.media.map_satellite'), true)
        }.layoutWeight(2)
        Column() {
          this.layerSwitch(this.l10n.t('实时路况'), $r('app.media.layer_traffic'), 'traffic', () => this.traffic)
          this.layerSwitch(this.l10n.t('地铁与铁路'), $r('app.media.layer_rail'), 'transit', () => this.transit)
          this.layerSwitch(this.l10n.t('道路名称'), $r('app.media.layer_names'), 'roadNames', () => this.roadNames)
        }.layoutWeight(3)
      }.width('100%').margin({ top: 12 })
    }.width('100%').padding({ top: 4, left: 18, right: 18, bottom: this.layout.floating ? 16 : 12 })
  }

  @Builder
  private tab(icon: Resource, title: string, action: () => void, current: () => boolean = () => false) {
    Button({ type: ButtonType.Normal }) {
      SymbolGlyph(icon).fontSize(22).fontWeight(current() ? FontWeight.Bold : FontWeight.Medium)
        .fontColor([current() ? $r('app.color.blue') : $r('app.color.muted')])
    }.layoutWeight(1).height(44).backgroundColor(Color.Transparent).borderRadius(16)
    .accessibilityText(title).accessibilitySelected(current()).onClick(action)
  }

  private selectMetric(coverage: boolean): void {
    try {
      this.store!.save('dockMetric', coverage ? 'coverage' : 'area');
      this.showCoverage = coverage;
      this.showSummary = false;
    } catch {
      this.toast(this.l10n.t('无法保存底栏显示偏好。'));
    }
  }

  private metric(coverage: boolean): string {
    return coverage ? coverageText(this.area, this.l10n.locale) : this.l10n.units.area(this.area);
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
    .accessibilityText(this.l10n.t('底栏显示{0}，{1}', title, this.metric(coverage))).accessibilitySelected(this.showCoverage === coverage)
    .onClick(() => this.selectMetric(coverage))
  }

  @Builder
  private summary() {
    Column({ space: 3 }) {
      Row({ space: 6 }) {
        Text('Lv. ' + numberText(level(this.area).rank, this.l10n.locale)).fontSize(18).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        Blank()
        Text(this.l10n.t('探索详情')).fontSize(14).fontColor($r('app.color.blue'))
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.blue')])
      }.height(40).width('100%').padding({ left: 10, right: 10 }).accessibilityGroup(true)
      .onClick(() => {
        this.showSummary = false;
        this.openInsights();
      })
      this.metricChoice(this.l10n.t('探索面积'), false)
      this.metricChoice(this.l10n.t('覆盖率'), true)
      Button({ type: ButtonType.Normal }) {
        Row({ space: 8 }) {
          Text(this.l10n.t('数据库')).fontSize(14).fontColor($r('app.color.ink'))
          Text(this.database).fontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
            .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis }).layoutWeight(1).textAlign(TextAlign.End)
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.blue')])
        }.width('100%').padding({ left: 10, right: 10 })
      }.height(44).width('100%').borderRadius(12).backgroundColor(Color.Transparent)
      .accessibilityText(this.l10n.t('当前数据库，{0}', this.database)).accessibilityDescription(this.l10n.t('切换或管理数据库'))
      .onClick(() => {
        this.showSummary = false;
        this.open('数据库');
      })
    }.width('100%').padding({ left: 8, right: 8, top: 4, bottom: 8 })
  }

  @Builder
  private signalIcon() {
    Row({ space: 2 }) {
      ForEach([1, 2, 3, 4], (bar: number) => {
        Column({ space: 1.5 }) {
          if (this.satelliteOnly) {
            Row().width(3.5).height(bar * 4 + 1).borderRadius(2)
              .backgroundColor(this.signalLevel === 1 ? $r('app.color.warning') : $r('app.color.blue'))
          } else {
            ForEach([1, 2, 3, 4].slice(0, bar), (dot: number) => {
              Row().width(3.5).height(3.5).borderRadius(1.2)
                .backgroundColor(this.signalLevel === 1 ? $r('app.color.warning') : $r('app.color.blue'))
            }, (dot: number) => String(dot))
          }
        }.opacity(this.signalLevel >= bar ? 1 : 0.2)
      }, (bar: number) => String(bar))
    }.height(19).alignItems(VerticalAlign.Bottom)
  }

  private backgroundEnabled(): boolean {
    return this.running ? this.backgroundActive : this.allowed;
  }

  private signalDescription(): string {
    const background = this.wifiPaused ? this.l10n.t('Wi-Fi 已暂停记录') : this.running ? (this.backgroundActive ? this.l10n.t('后台记录已开启') : this.l10n.t('后台记录未开启')) :
      this.allowed ? this.l10n.t('后台定位已授权') : this.l10n.t('后台定位未授权');
    const parts = [this.l10n.t(this.satelliteOnly ? '仅卫星定位' : '综合定位')];
    if (this.session.active) parts.unshift(this.l10n.t(this.health));
    if (this.dockPrecision) parts.push(this.dockPrecision);
    parts.push(this.l10n.t(this.signalQuality), background, this.l10n.t('{0}记录模式', this.l10n.t(this.trackMode)));
    if (this.trackMode === '自动' && this.dockPrecision) parts.push(this.l10n.t(this.movement));
    return parts.join(this.l10n.t('，'));
  }

  private selectMode(mode: TrackMode): void {
    try {
      this.recorder!.selectMode(mode);
      this.refreshSignal();
    } catch {
      this.toast(this.l10n.t('无法保存记录模式。'));
    }
  }

  @Builder
  private modeChoice(mode: TrackMode) {
    Button({ type: ButtonType.Normal }) {
      Text(this.l10n.t(mode)).fontSize(14).fontWeight(this.trackMode === mode ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.trackMode === mode ? $r('app.color.blue') : $r('app.color.muted'))
    }.layoutWeight(1).height(36).borderRadius(10)
    .backgroundColor(this.trackMode === mode ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText(this.l10n.t('{0}记录模式', this.l10n.t(mode))).accessibilitySelected(this.trackMode === mode)
    .onClick(() => this.selectMode(mode))
  }

  @Builder
  private signalSummary() {
    Column() {
      Column() {
        if (this.session.active) {
          Text(this.l10n.t(this.health)).width('100%').fontSize(14).fontWeight(FontWeight.Medium)
            .fontColor(this.health === '记录正常' ? $r('app.color.blue') : $r('app.color.warning'))
        }
        Row({ space: 8 }) {
          Column({ space: 1 }) {
            Text(this.dockPrecision || (this.locationOn && !this.precise ? this.l10n.t('未授权') : this.l10n.t(this.signalQuality)))
              .maxLines(1).minFontSize(11).maxFontSize(this.dockPrecision ? 15 : 13)
              .fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
            if (this.trackMode === '自动' && this.dockPrecision) {
              Text(this.l10n.t(this.movement)).fontSize(12).fontWeight(FontWeight.Medium)
                .fontColor(this.movement === '高速' ? $r('app.color.blue') : $r('app.color.muted'))
            }
          }.layoutWeight(1).alignItems(HorizontalAlign.Start)
          Divider().vertical(true).height(16).color('#38456183')
          Row({ space: 3 }) {
            SymbolGlyph(this.backgroundEnabled() ? $r('sys.symbol.checkmark_circle_fill') : $r('sys.symbol.minus_circle'))
              .fontSize(14).fontColor([this.backgroundEnabled() ? $r('app.color.blue') : $r('app.color.warning')])
            Text(this.wifiPaused ? this.l10n.t('暂停') : this.l10n.t('后台')).fontSize(13).fontColor($r('app.color.muted'))
          }
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(11).fontColor([$r('app.color.muted')])
        }.width('100%').constraintSize({ minHeight: 44 }).padding({ left: 7, right: 4 })
        Row({ space: 6 }) {
          Text(this.l10n.t('卫星')).fontSize(13).fontColor($r('app.color.muted'))
          if (this.sky) {
            Text(satelliteCount(this.sky, this.l10n)).fontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            Blank()
            if (this.sky.mean !== undefined) {
              Text(signalStrength(this.sky)).fontSize(13).fontColor($r('app.color.muted'))
            }
          } else {
            Text(this.l10n.t(this.skyStatus)).layoutWeight(1).textAlign(TextAlign.End).maxLines(2).minFontSize(10).maxFontSize(12).fontColor($r('app.color.muted'))
          }
        }.width('100%').height(30).padding({ left: 7, right: 7 })
      }.width('100%').padding({ top: 2, bottom: 6 })
      .accessibilityGroup(true).accessibilityText(this.signalDescription() + (this.sky ?
        this.l10n.t('，卫星 {0}', satelliteCount(this.sky, this.l10n)) + (this.sky.mean !== undefined ? this.l10n.t('，平均载噪比 {0}', signalStrength(this.sky)) : '') :
        this.l10n.t('，') + this.l10n.t(this.skyStatus)))
      .accessibilityDescription(this.l10n.t('查看定位与后台记录详情'))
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
  private recordingRow() {
    Row() {
      Row({ space: 5 }) {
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
      }.height(48).layoutWeight(1).padding({ left: 10 }).accessibilityGroup(true)
      .accessibilityText(this.l10n.t('{0}，等级 {1}，本级进度 {2}，{3} {4}', this.database, level(this.area).rank,
        formatLevelPercent(level(this.area).percent, this.l10n.locale), this.l10n.t(this.showCoverage ? '覆盖率' : '探索面积'),
        this.metric(this.showCoverage)) + (this.ringMode === '仅等级' ? '' : this.l10n.t('，') + this.ringDescription()))
      .accessibilityDescription(this.l10n.t('查看探索摘要、切换数据库或底栏指标'))
      .onClick(() => { this.showPanel = false; this.showSignal = false; this.showSummary = !this.showSummary; })
      .bindPopup(this.showSummary, {
        builder: this.summary(), placement: Placement.TopLeft, enableArrow: true, autoCancel: true, mask: false,
        targetSpace: 18, width: 276, radius: 18, popupColor: $r('app.color.surface'),
        onStateChange: (event: PopupStateChangeParam) => { if (!event.isVisible) this.showSummary = false; }
      })
      RecordButton({ running: this.running, paused: this.wifiPaused, pending: this.pending,
        toggle: () => this.toggleRecord(false), confirmToggle: () => this.toggleRecord(true),
        hint: (text: string) => this.toast(text) })
      Row() {
        Row({ space: 4 }) {
          if (this.session.active) {
            Column({ space: 2 }) {
              Text(this.health === '记录正常' ? '+' + this.l10n.units.smallArea(this.session.gained, 1) : this.l10n.t(this.health))
                .fontColor(this.health === '记录正常' ? $r('app.color.blue') : $r('app.color.warning'))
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
            targetSpace: 18, offset: { x: 14, y: 0 }, width: 280, radius: 18, popupColor: $r('app.color.surface'),
            onStateChange: (event: PopupStateChangeParam) => { if (!event.isVisible) this.showSignal = false; }
          })
        }.layoutWeight(1).height(46).justifyContent(FlexAlign.End).padding({ right: 2 })
        .accessibilityGroup(true).accessibilityText(this.signalDescription() + (this.running ?
          this.l10n.t('，本次新增 {0}，记录时长 {1}', this.l10n.gained(this.session.gained), duration(this.elapsed)) : ''))
        .accessibilityDescription(this.l10n.t('查看定位精度、卫星信号和后台权限，切换记录模式'))
        .onClick(() => { this.showPanel = false; this.showSignal = !this.showSignal; })
        Button({ type: ButtonType.Circle }) {
          SymbolGlyph(this.following ? $r('sys.symbol.location_north_up_right_fill') : $r('sys.symbol.location_north_up_right'))
            .fontSize(22).fontColor([$r('app.color.blue')])
        }.width(44).height(46).backgroundColor(Color.Transparent)
        .accessibilityText(this.guidance ? this.l10n.t('回到当前位置') :
          this.following ? this.l10n.t('停止跟随并隐藏位置') : this.l10n.t('跟随当前位置'))
        .onClick(() => { this.dismissDockPopups(); this.perform('locate'); })
      }.layoutWeight(1).height(48).justifyContent(FlexAlign.End).padding({ right: 4 })
    }.width('100%').constraintSize({ maxWidth: 600 })
  }

  @Builder
  private dock() {
    Column() {
      Row() {
        Row().width(34).height(4).borderRadius(2).backgroundColor($r('app.color.muted')).opacity(0.3)
      }.height(12).width('100%').justifyContent(FlexAlign.Center)
      .accessibilityText(this.compact ? this.l10n.t('展开工具栏') : this.l10n.t('收起工具栏')).onClick(() => this.fold(!this.compact))
      this.recordingRow()
      Row() {
        this.tab($r('sys.symbol.map'), this.l10n.t('地图，收起工具栏'), () => this.fold(true), () => !this.showPanel)
        this.tab($r('sys.symbol.histogram'), this.l10n.t('探索与定位'), () => this.openInsights())
        this.tab($r('sys.symbol.square_stack_3d'), this.l10n.t('地图与迷雾'), () => this.openPanel('地图与迷雾'),
          () => this.showPanel && this.panelTitle === '地图与迷雾')
        this.tab($r('sys.symbol.square_and_pencil'), this.l10n.t('操作'), () => this.openPanel('操作'),
          () => this.showPanel && this.panelTitle === '操作')
        this.tab($r('sys.symbol.gearshape'), this.l10n.t('设置'), () => this.open('设置'))
      }.width('100%').constraintSize({ maxWidth: 600 }).height(this.compact ? 0 : 44).clip(true)
        .opacity(this.compact ? 0 : 1)
    }.width('100%').backgroundColor($r('app.color.surface'))
    .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: this.layout.floating ? 16 : 0, bottomRight: this.layout.floating ? 16 : 0 })
    .padding({ left: this.layout.floating ? 4 : this.getUIContext().px2vp(this.safeLeft),
      right: this.layout.floating ? 4 : this.getUIContext().px2vp(this.safeRight),
      bottom: this.layout.floating ? 6 : this.getUIContext().px2vp(this.bottom) + 3 })
    .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
    .parallelGesture(PanGesture({ direction: PanDirection.Vertical, distance: 12 })
      .onActionEnd((event: GestureEvent) => { this.fold(event.offsetY > 0); }))
  }

  @Builder
  private routeDock() {
    Column({ space: 8 }) {
      RoutePanel({ scene: this.scene!, draft: this.draft!, insertBefore: $insertBefore, busy: !!this.vault.busy || this.pending,
        blocks: this.store!.blocks, showGain: this.showRouteGain, compareRoutes: this.preferExploration,
        mapHeight: this.mapHeight, panelHeight: this.mapPadding(), panelLeft: this.sideInset(), guidance: this.guidance,
        floating: this.layout.floating,
        guide: (route: IRoute) => this.guideRoute(route), close: () => this.exitRoute(),
        output: (merge: boolean, data: () => Promise<Uint8Array>) => this.routeOutput(merge, data) })
      if (this.guidance) {
        this.recordingRow()
      }
    }.width('100%').backgroundColor($r('app.color.surface'))
    .borderRadius({ topLeft: 18, topRight: 18, bottomLeft: this.layout.floating ? 18 : 0, bottomRight: this.layout.floating ? 18 : 0 })
    .padding({ left: this.layout.floating ? 0 : this.getUIContext().px2vp(this.safeLeft),
      right: this.layout.floating ? 0 : this.getUIContext().px2vp(this.safeRight),
      top: 6, bottom: (this.layout.floating ? 0 : this.getUIContext().px2vp(this.bottom)) + (this.guidance ? 5 : 10) })
    .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
    .onAreaChange((_: Area, area: Area) => {
      const height = this.getUIContext().vp2px(Number(area.height));
      if (this.planning && height > 0 && height !== this.routeHeight) {
        this.routeHeight = height;
        this.insetsChanged();
      }
    })
  }

  @Builder
  private findingDock() {
    Column({ space: 6 }) {
      Row({ space: 10 }) {
        Button({ type: ButtonType.Normal }) {
          Row({ space: 4 }) {
            SymbolGlyph($r('sys.symbol.chevron_left')).fontSize(14).fontColor([$r('app.color.blue')])
            Text(this.l10n.t('返回列表')).fontSize(14).fontColor($r('app.color.blue'))
          }
        }.height(40).padding({ left: 2, right: 6 }).backgroundColor(Color.Transparent)
          .accessibilityText(this.l10n.t('返回列表')).onClick(() => this.cancelEdit())
        Text(this.reviewTitle).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink')).textAlign(TextAlign.End)
          .minFontSize(12).maxFontSize(15).maxLines(2).layoutWeight(1)
      }.width('100%')
      Row({ space: 10 }) {
        Button(this.l10n.t('补绘')).height(42).layoutWeight(1).borderRadius(12).fontSize(15)
          .backgroundColor($r('app.color.soft')).fontColor($r('app.color.blue')).onClick(() => this.beginEdit(true))
        Button(this.l10n.t('擦除')).height(42).layoutWeight(1).borderRadius(12).fontSize(15)
          .backgroundColor($r('app.color.canvas')).fontColor($r('app.color.red')).onClick(() => this.beginEdit(false))
      }.width('100%').enabled(this.mapReady && !this.pending)
    }.width(this.layout.floating ? this.layout.dockWidth : '100%').backgroundColor($r('app.color.surface'))
      .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: this.layout.floating ? 16 : 0, bottomRight: this.layout.floating ? 16 : 0 })
      .padding({ left: 16 + (this.layout.floating ? 0 : this.getUIContext().px2vp(this.safeLeft)),
        right: 16 + (this.layout.floating ? 0 : this.getUIContext().px2vp(this.safeRight)),
        top: 4, bottom: 12 + (this.layout.floating ? 0 : this.getUIContext().px2vp(this.bottom)) })
      .margin({ left: this.layout.dockLeft, bottom: this.layout.dockBottom })
      .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
  }

  @Builder
  private mapPage() {
    Stack({ alignContent: Alignment.BottomStart }) {
      ForEach([this.mapGeneration], (_generation: number) => {
        MapComponent({ mapOptions: this.scene!.options, mapCallback: this.scene!.ready })
          .width('100%').height('100%')
      }, (generation: number) => generation.toString())
      Row().width('100%').height(this.getUIContext().px2vp(this.top) + 18)
        .linearGradient({ direction: GradientDirection.Bottom, colors: [
          [(this.split() ? !this.dark() : this.style.white) ? '#E6FFFFFF' : '#CB0B1F33', 0],
          [(this.split() ? !this.dark() : this.style.white) ? '#00FFFFFF' : '#000B1F33', 1]
        ] }).position({ top: 0, left: 0 }).hitTestBehavior(HitTestMode.None)
      // Dismiss a popup on a map tap without also folding the dock or selecting a route point.
      if (this.showSummary || this.showSignal) {
        Row().width('100%').height('100%').hitTestBehavior(HitTestMode.Block)
          .onClick(() => this.dismissDockPopups())
      }
      if (this.editing) {
        if (this.reviewTitle) {
          this.findingDock()
        } else if (this.edit instanceof Drawing) {
          DrawingPanel({ edit: this.edit as Drawing, scene: this.scene!, busy: !!this.vault.busy, floating: this.layout.floating,
            save: () => this.saveEdit(), cancel: () => this.cancelEdit(), exportTrack: () => this.exportDrawing() })
        } else {
          EraserPanel({ edit: this.edit as Eraser, scene: this.scene!, floating: this.layout.floating,
            save: () => this.saveEdit(), cancel: () => this.cancelEdit() })
        }
      } else if (!this.split()) {
        Column({ space: 10 }) {
          if (this.planning) {
            this.routeDock()
          } else {
            if (this.layout.floating && this.showPanel) {
              Column() {
                this.panel()
              }.width('100%').constraintSize({ maxHeight: this.layout.panelHeight })
              .backgroundColor($r('app.color.surface')).borderRadius(16).clip(true)
              .shadow({ radius: 15, color: '#24112338', offsetY: 2 })
            }
            this.dock()
          }
        }.width(this.layout.floating ? this.layout.dockWidth : '100%')
        .margin({ left: this.layout.dockLeft, bottom: this.layout.dockBottom })
      }
    }.height('100%').width('100%')
    .onAreaChange((_: Area, area: Area) => {
      this.mapHeight = Number(area.height);
      this.scene?.displayChanged();
    })
    .bindSheet(this.showPanel && !this.layout.floating, this.panel(), this.sheetOptions())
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
    return ringHint(this.area, this.session, this.ringMode, this.l10n);
  }

  private selectRing(mode: RingMode): void {
    if (mode === this.ringMode) return;
    try {
      this.store!.save('levelRing', mode);
      this.pulses.cancelMilestones();
      this.ringMode = mode;
    } catch { this.toast(this.l10n.t('无法保存进度环样式。')); }
  }

  private setSatelliteOnly(enabled: boolean): void {
    if (enabled === this.satelliteOnly) return;
    try {
      this.recorder!.setSatelliteOnly(enabled);
      this.satelliteOnly = enabled;
      this.refreshSignal();
    } catch { this.toast(this.l10n.t('无法更改定位来源。')); }
  }

  private viewExploration(point?: IPoint): void {
    const margin = this.getUIContext().vp2px(28);
    if (!this.split()) this.paths.pop();
    this.scene!.focusExploration({
      left: margin + (this.split() ? 0 : this.safeLeft), right: margin + this.safeRight,
      top: margin + this.top, bottom: margin + this.mapPadding()
    }, point).catch(() => this.toast(this.l10n.t('无法显示探索位置。')));
  }

  @Builder
  private extreme(label: string, icon: Resource, point: () => IPoint, latitude: boolean) {
    Button({ type: ButtonType.Normal }) {
      Row({ space: 9 }) {
        SymbolGlyph(icon).fontSize(16).fontColor([$r('app.color.muted')])
        Text(this.l10n.t(label)).fontSize(14).fontColor($r('app.color.muted'))
        Text(coordinateText(point(), latitude, this.l10n.locale)).layoutWeight(1).fontFeature('tnum 1')
          .maxLines(1).minFontSize(11).maxFontSize(16).textAlign(TextAlign.End)
          .fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(11).fontColor([$r('app.color.muted')])
      }.width('100%')
    }.height(44).width('100%').padding({ left: 4, right: 4 }).borderRadius(10).backgroundColor(Color.Transparent)
    .accessibilityText(this.l10n.t('在地图上查看{0}点', this.l10n.t(label)) + this.l10n.t('，') + coordinateText(point(), latitude, this.l10n.locale))
    .onClick(() => this.viewExploration(point()))
  }

  private exploredCells(): string {
    const count = this.statistics.count;
    return this.l10n.t('已探索 {0} 格', count);
  }

  @Builder
  private explorationLinks() {
    Row({ space: 12 }) {
      Button({ type: ButtonType.Normal }) {
        Row({ space: 7 }) {
          SymbolGlyph($r('sys.symbol.externaldrive')).fontSize(19).fontColor([$r('app.color.blue')])
          Column({ space: 1 }) {
            Row({ space: 7 }) {
              Text(this.database).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
                .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis }).flexShrink(1)
              SymbolGlyph($r('sys.symbol.chevron_down')).fontSize(11).fontColor([$r('app.color.muted')])
            }
            Text(this.exploredCells()).maxLines(1).minFontSize(10).maxFontSize(11).fontColor($r('app.color.muted'))
          }.alignItems(HorizontalAlign.Start).layoutWeight(1)
        }.width('100%')
      }.layoutWeight(1).height(44).padding(0).backgroundColor(Color.Transparent)
      .accessibilityText(this.l10n.t('当前数据库，{0}', this.database) + this.l10n.t('，') + this.exploredCells())
      .accessibilityDescription(this.l10n.t('切换或管理数据库'))
      .onClick(() => this.open('数据库'))
      Button({ type: ButtonType.Normal }) {
        Row({ space: 7 }) {
          SymbolGlyph($r('sys.symbol.calendar')).fontSize(19).fontColor([$r('app.color.blue')])
          Column({ space: 1 }) {
            Text(this.l10n.t('探索日历')).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            if (this.latestSnapshot) {
              Text(shotDate(this.latestSnapshot, this.l10n, new Date(this.latestSnapshot).getFullYear() !== new Date().getFullYear()))
                .fontSize(11).fontColor($r('app.color.muted'))
            }
          }.alignItems(HorizontalAlign.Start)
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(11).fontColor([$r('app.color.muted')])
        }
      }.height(44).padding(0).backgroundColor(Color.Transparent).onClick(() => this.calendar())
    }.width('100%')
  }

  @Builder
  private stats() {
    ExplorationMap({ currentStore: () => this.store!, area: this.area, statistics: this.statistics })
    Column({ space: 12 }) {
      this.explorationLinks()
      Divider().color($r('app.color.separator'))
      Row({ space: 18 }) {
        LevelRing({ progress: ringProgress(this.area, this.session, this.ringMode), detail: true })
        Column({ space: 4 }) {
          Text('Lv. ' + numberText(level(this.area).rank, this.l10n.locale)).fontSize(26).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          Text(this.l10n.t('再探索 {0} 升至 {1} 级', this.l10n.units.remaining(level(this.area).remaining), level(this.area).rank + 1))
            .maxLines(1).minFontSize(10).maxFontSize(14).fontColor($r('app.color.muted'))
          if (this.ringMode !== '仅等级') {
            Text(this.ringDescription()).maxLines(2).minFontSize(10).maxFontSize(13)
              .fontWeight(FontWeight.Medium).fontColor($r('app.color.warning'))
          }
        }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      }.width('100%').accessibilityGroup(true)
      if (this.session.started) {
        Divider().color($r('app.color.separator'))
        Row({ space: 8 }) {
          Text(this.session.active ? this.l10n.t('本次记录') : this.l10n.t('上次记录')).fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
          Text(new Date(this.session.started).toLocaleString(this.l10n.locale)).maxLines(1).minFontSize(10).maxFontSize(13)
            .fontColor($r('app.color.muted')).layoutWeight(1).textAlign(TextAlign.End)
        }.width('100%')
        Row({ space: 16 }) {
          Column({ space: 5 }) {
            Text(this.l10n.t('新增面积')).fontSize(13).fontColor($r('app.color.muted'))
            Text('+' + this.l10n.units.change(this.session.gained)).maxLines(1).minFontSize(12).maxFontSize(22)
              .fontWeight(FontWeight.Bold).fontColor($r('app.color.blue'))
          }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
          Column({ space: 5 }) {
            Text(this.l10n.t('记录时长')).fontSize(13).fontColor($r('app.color.muted'))
            Text(duration(this.elapsed)).maxLines(1).minFontSize(12).maxFontSize(22)
              .fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
          }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
        }.width('100%')
      }
    }.padding({ left: 18, right: 18, top: 6, bottom: 16 }).width('100%')
    .backgroundColor($r('app.color.surface')).borderRadius(22)
    if (this.statistics.bounds) {
      Column() {
        Row() {
          Text(this.l10n.t('探索范围')).fontSize(17).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          Blank()
          Button({ type: ButtonType.Normal }) {
            Row({ space: 6 }) {
              SymbolGlyph($r('sys.symbol.arrow_up_left_and_arrow_down_right')).fontSize(16).fontColor([$r('app.color.blue')])
              Text(this.l10n.t('全览')).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
            }
          }.height(44).padding({ left: 10, right: 4 }).backgroundColor(Color.Transparent)
          .accessibilityText(this.l10n.t('在地图上查看全部足迹')).onClick(() => this.viewExploration())
        }.width('100%').padding({ left: 4 })
        Divider().color($r('app.color.separator'))
        this.extreme('最北', $r('sys.symbol.arrow_up'), () => this.statistics.bounds!.north, true)
        this.extreme('最南', $r('sys.symbol.arrow_down'), () => this.statistics.bounds!.south, true)
        this.extreme('最西', $r('sys.symbol.arrow_left'), () => this.statistics.bounds!.west, false)
        this.extreme('最东', $r('sys.symbol.arrow_right'), () => this.statistics.bounds!.east, false)
      }.width('100%').padding({ top: 6, left: 14, right: 14, bottom: 6 })
      .backgroundColor($r('app.color.surface')).borderRadius(22)
    } else {
      this.note(this.l10n.t('长按地图底部的记录键开始探索，或在「设置 → 存档与备份」中导入 FWSS 或 VRSS。'))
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
    if (this.health !== '记录正常') return this.l10n.t(this.health);
    return this.l10n.t(this.health) + ' · ' + this.l10n.t(this.backgroundActive ? '后台运行中' : '仅限前台');
  }

  private fixTime(stamp: number = this.lastFix): string {
    const time = new Date(stamp);
    return [time.getHours(), time.getMinutes(), time.getSeconds()].map((n: number) =>
      String(n).padStart(2, '0')).join(':');
  }

  private viewGap(point: IFix): void {
    if (!this.split()) this.paths.pop();
    this.scene?.focusGap(point).catch(() => this.toast(this.l10n.t('暂时无法显示断点位置。')));
  }

  @Builder
  private sourceSection(source: '卫星' | '网络' | '其他', icon: Resource, fix: () => IProviderFix | undefined) {
    Column({ space: 10 }) {
      Row({ space: 7 }) {
        SymbolGlyph(icon).fontSize(19).fontColor([$r('app.color.blue')])
        Text(source === '卫星' ? this.l10n.t('卫星定位') : source === '网络' ? this.l10n.t('网络定位') :
          fix()?.source === '室内' ? this.l10n.t('室内定位') : this.l10n.t('来源未知'))
          .fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        if (fix()?.source === 'RTK') {
          Text('RTK').fontSize(13).fontColor($r('app.color.muted'))
        }
        Blank()
        Text(fix() ? '±' + this.l10n.units.accuracy(fix()!.point.accuracy) : this.l10n.t('未定位')).fontFeature('tnum 1')
          .fontColor(fix() ? $r('app.color.blue') : $r('app.color.muted'))
          .fontWeight(fix() ? FontWeight.Bold : FontWeight.Regular).maxLines(1)
          .minFontSize(12).maxFontSize(fix() ? 20 : 14).flexShrink(1)
      }.width('100%').height(25).accessibilityGroup(true)
      if (fix()) {
        if (motionReadings(fix()!.point, this.l10n.units).length) {
          Row({ space: 8 }) {
            ForEach(motionReadings(fix()!.point, this.l10n.units), (item: IMotionReading) => {
              this.reading(() => this.l10n.t(item.label), () => item.value)
            }, (item: IMotionReading) => item.label + item.value)
          }.width('100%')
        }
        Row({ space: 8 }) {
          Text(this.l10n.t('经度 / 纬度')).fontSize(13).fontColor($r('app.color.muted'))
          Text(numberText(fix()!.point.longitude, this.l10n.locale, 6) + ' / ' +
            numberText(fix()!.point.latitude, this.l10n.locale, 6))
            .fontColor($r('app.color.ink')).layoutWeight(1).textAlign(TextAlign.End).fontFeature('tnum 1')
            .maxLines(1).minFontSize(11).maxFontSize(14)
        }.width('100%').accessibilityGroup(true)
      }
      if (source === '卫星') {
        Divider().color($r('app.color.separator'))
        if (this.sky) {
          Row({ space: 4 }) {
            Text(this.sky.used === undefined ? this.l10n.t('可见卫星') : this.l10n.t('参与 / 可见'))
              .fontSize(13).fontColor($r('app.color.muted'))
            Text(satelliteCount(this.sky, this.l10n)).fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
            if (this.sky.mean !== undefined) {
              Blank()
              Text(this.l10n.t('平均载噪比')).maxLines(1).minFontSize(10).maxFontSize(13).flexShrink(1).fontColor($r('app.color.muted'))
              Text(signalStrength(this.sky)).maxLines(1).minFontSize(11).maxFontSize(15).flexShrink(1)
                .fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            }
          }.width('100%').height(21).accessibilityGroup(true)
        }
        if (this.sky?.satellites.length) {
          SatelliteChart({ sky: this.sky! })
        } else {
          Text(this.sky ? (this.sky.total ? this.l10n.t('缺少卫星明细') : this.l10n.t('未搜到卫星')) : this.l10n.t(this.skyStatus || '等待卫星数据'))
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
      Text(this.l10n.t(this.skyStatus)).width('100%').fontSize(14).fontColor($r('app.color.muted')).padding({ left: 8, right: 8 })
    }

    if (this.running || this.session.active || this.lastFix || this.filtered || this.samples > 0 || this.elapsed >= 1000) {
      Column({ space: 9 }) {
        Row({ space: 8 }) {
          Text(this.running || this.session.active ? this.l10n.t('本次记录') : this.l10n.t('上次记录'))
            .maxLines(1).minFontSize(12).maxFontSize(16).flexShrink(1).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          Blank()
          if (this.running || this.session.active) {
            Text(this.recordingStatus()).fontSize(13).fontWeight(FontWeight.Medium).flexShrink(1)
              .fontColor(this.health === '记录正常' && this.backgroundActive ? $r('app.color.blue') : $r('app.color.warning'))
          }
          Text(duration(this.elapsed)).fontWeight(FontWeight.Medium).fontSize(14).fontColor($r('app.color.muted'))
        }.width('100%')
        if (this.lastFix) {
          Row({ space: 8 }) {
            this.reading(() => this.l10n.t('最近有效点'), () => this.fixTime())
            if (this.fixInterval) {
              this.reading(() => this.l10n.t('距上次打点'), () => this.fixInterval)
            }
            this.reading(() => this.l10n.t('断轨次数'), () => numberText(this.breaks, this.l10n.locale))
          }.width('100%')
        } else if (this.fixInterval) {
          Text(this.l10n.t('等待有效定位 · {0}', this.fixInterval)).width('100%').fontSize(14).fontColor($r('app.color.muted'))
        } else if (!this.session.active && this.session.samples === 0) {
          Text(this.l10n.t('未收到定位点')).width('100%').fontSize(14).fontColor($r('app.color.muted'))
        }
        if (this.samples > 0) {
          Row({ space: 8 }) {
            this.reading(() => this.l10n.t('有效率'), () => percentText(100 * this.accepted / this.samples, this.l10n.locale, 1))
            this.reading(() => this.l10n.t('过滤 / 总点数'), () => numberText(this.samples - this.accepted, this.l10n.locale) +
              ' / ' + numberText(this.samples, this.l10n.locale))
            if (this.breaks) {
              this.reading(() => this.l10n.t('断轨总时长'), () => duration(this.gapTime))
            }
          }.width('100%')
        }
        if (this.filtered) {
          Row({ space: 8 }) {
            Text(this.l10n.t('最近过滤')).fontColor($r('app.color.muted')).fontSize(13)
            Text(this.l10n.rejection(this.filtered)).fontColor($r('app.color.ink')).fontSize(13).layoutWeight(1).textAlign(TextAlign.End)
          }.width('100%').accessibilityGroup(true)
        }
        if (this.running && this.gaps.length) {
          Divider().color('#25456183')
          ForEach(this.gaps, (gap: IGap) => {
            Row({ space: 8 }) {
              Text(this.fixTime(gap.from.time) + ' – ' + this.fixTime(gap.to.time))
                .fontSize(13).fontColor($r('app.color.muted')).layoutWeight(1)
              Button(this.l10n.t('断开处')).fontSize(13).height(36).backgroundColor($r('app.color.soft'))
                .fontColor($r('app.color.blue')).onClick(() => this.viewGap(gap.from))
              Button(this.l10n.t('恢复处')).fontSize(13).height(36).backgroundColor($r('app.color.soft'))
                .fontColor($r('app.color.blue')).onClick(() => this.viewGap(gap.to))
            }.width('100%')
          }, (gap: IGap) => String(gap.to.time))
        }
      }.padding({ left: 16, right: 16, top: 12, bottom: 12 })
      .width('100%').borderRadius(16).backgroundColor($r('app.color.surface'))
    }

    Row({ space: 4 }) {
      this.permission(this.l10n.t('系统定位'), () => this.locationOn, this.l10n.t('已开启'), this.l10n.t('已关闭'))
      this.permission(this.l10n.t('精确位置'), () => this.precise, this.l10n.t('已授权'), this.l10n.t('未授权'))
      this.permission(this.l10n.t('后台定位'), () => this.allowed, this.l10n.t('已授权'), this.l10n.t('未授权'))
    }.width('100%').padding({ top: 10, bottom: 10, left: 8, right: 8 }).borderRadius(16)
    .backgroundColor($r('app.color.surface'))
    if (!this.precise || !this.allowed || this.running || this.session.active) {
      Row({ space: 10 }) {
        if (!this.precise || !this.allowed) {
          Button(this.l10n.t('管理定位权限')).layoutWeight(1).height(46).fontSize(15)
            .backgroundColor($r('app.color.soft')).fontColor($r('app.color.blue')).enabled(!this.pending)
            .onClick(() => this.perform('settings'))
        }
        if (this.running || this.session.active) {
          Button(this.running ? this.l10n.t('结束记录') : this.l10n.t('处理中断的记录'))
            .layoutWeight(1).height(46).padding({ left: 6, right: 6 }).fontSize(15).fontWeight(FontWeight.Medium)
            .backgroundColor(this.running ? '#C6322C' : '#0061D9').fontColor(Color.White)
            .enabled(!this.pending).onClick(() => this.toggleRecord(true))
        }
      }.width('100%')
    }
  }

  @Builder
  private insightOption(tab: Insight) {
    Button({ type: ButtonType.Normal }) {
      Text(this.l10n.t(tab)).fontSize(16).fontWeight(this.insight === tab ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.insight === tab ? $r('app.color.blue') : $r('app.color.muted'))
    }.layoutWeight(1).height(36).borderRadius(18)
    .backgroundColor(this.insight === tab ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText(this.l10n.t(tab)).accessibilitySelected(this.insight === tab)
    .onClick(() => { if (this.insight !== tab) this.showInsight(tab); })
  }

  @Builder
  private insights() {
    Column() {
      Stack() {
        Row() {
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph($r('sys.symbol.chevron_left')).fontSize(18).fontColor([$r('app.color.ink')])
          }.width(40).height(40).backgroundColor($r('app.color.separator')).accessibilityText(this.l10n.t('返回'))
          .onClick(() => { this.paths.pop(); })
        }.width('100%').padding({ left: 16 })
        Row() {
          this.insightOption('探索')
          this.insightOption('定位')
        }.width(196).constraintSize({ maxWidth: 'calc(100% - 128vp)' }).padding(3).borderRadius(21)
        .backgroundColor($r('app.color.separator'))
      }.height(54).width('100%').constraintSize({ maxWidth: 600 })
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
        ExplorationCalendar({ store: this.store!, paths: this.paths, quick: this.historySelection, wide: this.layout.wide,
          leaveQuick: () => { this.historySelection = undefined; },
          viewing: $comparing, dark: this.dark() })
      } else if (name === '探索与定位') {
        this.insights()
      } else {
        Column() {
          if (this.layout.floating) {
            Row({ space: 12 }) {
              Button({ type: ButtonType.Circle }) {
                SymbolGlyph($r('sys.symbol.chevron_left')).fontSize(18).fontColor([$r('app.color.ink')])
              }.width(40).height(40).backgroundColor($r('app.color.separator')).accessibilityText(this.l10n.t('返回'))
              .enabled(!this.vault.busy).onClick(() => { this.paths.pop(); })
              Text(this.l10n.t(name)).fontSize(21).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
                .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis }).layoutWeight(1)
            }.height(54).width('100%').constraintSize({ maxWidth: 600 }).padding({ left: 16, right: 16 })
          }
          Column() {
            this.pageContents(name)
          }.layoutWeight(1).width('100%')
        }.width('100%').height('100%')
      }
    }.title(this.l10n.t(name)).hideTitleBar(this.layout.floating || name === '探索日历' || name === '探索与定位')
    .padding(name === '探索日历' ? 0 : {
      top: this.getUIContext().px2vp(this.top), bottom: this.getUIContext().px2vp(this.bottom),
      left: this.getUIContext().px2vp(this.safeLeft), right: this.split() ? 0 : this.getUIContext().px2vp(this.safeRight) })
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
      Scroll(name === '实验功能' ? this.experimentScroll : undefined) {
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
                this.scene?.focusImport(plan.incoming).catch(() => this.toast(this.l10n.t('已恢复，可手动移动地图查看')));
              }
            })
          } else if (name === '数据库') {
            DatabasesPage({ store: this.store!, locked: this.pending || this.running || this.session.active,
              busy: !!this.vault.busy, progress: (message: string) => { this.vault.busy = message; },
              changed: (store: Storage) => this.databaseChanged(store) })
          } else if (name === 'Wi-Fi 自动暂停') {
            WifiSettings({ rule: this.wifi, save: (rule: IWifiRule): boolean => this.saveWifi(rule) })
          } else if (name === '实验功能') {
            ExperimentsPage({ results: this.experimentResults, store: this.store!, scene: this.scene!, locked: this.pending || this.session.active,
              mapReady: this.mapReady, showGain: $showRouteGain, prefer: $preferExploration,
              plan: (route: IRoute) => this.beginRoute(route),
              review: (point: IPoint, title: string) => this.reviewFinding(point, title)
            })
          } else if (name === '触感反馈') {
            HapticsPage({
              ringMode: this.ringMode, record: this.recordHaptics, fix: this.reminderOptions.fixHaptics,
              milestone: this.milestoneEnabled,
              changeRecord: (enabled: boolean) => this.setRecordHaptics(enabled),
              changeFix: (enabled: boolean) => this.setReminder('fixHaptics', enabled),
              changeMilestone: (enabled: boolean) => this.setMilestoneHaptics(enabled)
            })
          } else if (name === '设置') {
            SettingsPage({
              appearance: this.appearance, ringMode: this.ringMode, database: this.database,
              showCoverage: this.showCoverage, chooseMetric: (coverage: boolean) => this.selectMetric(coverage),
              trackMode: this.trackMode, chooseTrackMode: (mode: TrackMode) => this.selectMode(mode),
              rank: level(this.area).rank, activeStartRank: this.session.active ? this.session.startRank : undefined,
              wifi: this.wifi, satelliteOnly: this.satelliteOnly, keepScreenOn: this.keepScreenOn, active: this.running,
              reminders: this.reminderOptions, askingAlerts: this.askingAlerts,
              changeReminder: (key: Reminder, enabled: boolean) => this.setReminder(key, enabled),
              navigate: (page: string) => this.open(page),
              chooseUnits: (system: UnitSystem) => this.selectUnits(system),
              chooseLanguage: (language: Language) => this.selectLanguage(language),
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
            this.note(this.l10n.t('本机保存探索格、上次地图视野和恢复记录需要的状态。结束记录后不保留逐点轨迹。'))
            this.note(this.l10n.t('Wi-Fi 自动暂停仅在本机匹配已连接网络的名称。卫星信息和定位详情不会写入存档。'))
            this.note(this.l10n.t('记录期间可查看最近 20 个断轨区间。断点坐标只保留在内存中，结束记录后清除。'))
            this.note(this.l10n.t('华为地图服务会加载当前视野内的底图。网络异常时仍可记录有效位置。'))
            this.note(this.l10n.t('路线规划会将所选地点发给华为地图。查找附近道路还会发送地图中心和周边采样点，探索优先可能发送临时途经点。'))
            this.note(this.l10n.t('沿线导航在本机比对当前位置与路线。只有主动开启记录，实际走过的区域才会消雾。'))
            this.note(this.l10n.t('WebDAV 只向你指定的目录上传 FWSS。文件可还原探索区域，请限制目录访问权限。'))
            this.row(this.l10n.t('管理备份'), '', () => this.open('存档与备份'))
          } else if (name === '关于') {
            Image($r('app.media.app_icon')).width(84).height(84).borderRadius(21)
            Text($r('app.string.app_name')).fontSize(22).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
            this.row(this.l10n.t('版本'), '1.0.0')
            this.row(this.l10n.t('开源许可'), '', () => this.open('开源许可'))
            this.note(this.l10n.t('采用 Apache-2.0 许可证。使用华为地图服务和 Natural Earth 陆地数据。'))
          } else if (name === '开源许可') {
            OpenSourceLicenses()
          }
        }.width('100%').constraintSize({ maxWidth: 600 }).padding({
          top: name === '定位' || name === '设置' || VAULT_PAGES.includes(name) ? 8 : 14, left: 16, right: 16,
          bottom: name === '定位' ? 12 : name === '探索' || name === '设置' || VAULT_PAGES.includes(name) ? 14 : 48 })
      }.width('100%').height('100%').align(Alignment.Top)
      .initialOffset({ yOffset: name === '实验功能' ? this.experimentResults.offset : 0 })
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
    } else if (this.mapVisible && !this.editing && !this.showPanel && this.stillPrompt) {
      Column({ space: 10 }) {
        Text(this.l10n.t('已静止 30 分钟，是否继续记录？')).fontSize(15).fontColor($r('app.color.ink'))
        Row({ space: 12 }) {
          Button(this.l10n.t('结束记录')).layoutWeight(1).backgroundColor($r('app.color.canvas'))
            .fontColor($r('app.color.red')).onClick(() => this.toggleRecord(true))
          Button(this.l10n.t('继续记录')).layoutWeight(1).backgroundColor($r('app.color.blue'))
            .onClick(() => this.dismissStill())
        }.width('100%')
      }.padding(14).backgroundColor($r('app.color.surface')).borderRadius(18)
      .constraintSize({ maxWidth: 440 }).shadow({ radius: 14, color: '#20112338', offsetY: 3 })
      .position({ top: this.getUIContext().px2vp(this.top) + 8,
        left: this.getUIContext().px2vp(this.safeLeft) + (this.split() ? this.layout.dockWidth : 0) + 14,
        right: this.getUIContext().px2vp(this.safeRight) + 14 })
    } else if (this.mapVisible && !this.editing && !this.showPanel && (this.healthNotice || this.warning || this.status || this.cameraWarning)) {
      Text(this.l10n.t(this.healthNotice || this.warning || this.status || '暂时无法保存地图视野')).fontSize(14).lineHeight(21)
        .fontColor(this.healthNotice && this.health === '记录正常' ? $r('app.color.blue') : $r('app.color.warning'))
        .padding(12).backgroundColor(this.healthNotice && this.health === '记录正常' ? $r('app.color.soft') : $r('app.color.amber'))
        .borderRadius(16)
        .position({ top: this.getUIContext().px2vp(this.top) + 8,
          left: this.getUIContext().px2vp(this.safeLeft) + (this.split() ? this.layout.dockWidth : 0) + 14,
          right: this.getUIContext().px2vp(this.safeRight) + 14 })
        .hitTestBehavior(this.healthNotice || this.warning ? HitTestMode.Default : HitTestMode.None)
        .onClick(() => { if (this.healthNotice || this.warning) this.openInsights('定位'); })
    }
  }

  @Builder
  private sessionSummary() {
    if (this.result) {
      SessionSummary({ result: this.result, store: this.store!, dark: this.dark(), ringMode: this.ringMode,
        close: () => { this.showingResult = false; } })
    }
  }

  build() {
    Stack() {
      if (this.ready) {
        Navigation(this.paths) {
          this.mapPage()
        }.hideTitleBar(true).hideToolBar(true).navDestination(this.destination)
        .mode(this.split() ? NavigationMode.Split : NavigationMode.Stack)
        .navBarPosition(NavBarPosition.End).navBarWidth(this.layout.mapWidth)
        .navBarWidthRange([this.layout.mapWidth, this.layout.mapWidth]).minContentWidth(360)
        .onNavBarStateChange((visible: boolean) => {
          this.mapVisible = visible;
          this.systemBars(visible);
          this.mapVisibility();
        })
      }
      this.feedback()
    }.height('100%').width('100%').backgroundColor($r('app.color.canvas'))
    .bindSheet(this.showingResult, this.sessionSummary(), {
      preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false,
      backgroundColor: $r('app.color.surface'),
      onWillDisappear: () => { this.showingResult = false; },
      onDisappear: () => { this.result = undefined; }
    })
    .onSizeChange((_: SizeOptions, size: SizeOptions) => {
      this.windowWidth = Number(size.width);
      this.windowHeight = Number(size.height);
      this.resize();
    })
  }
}
