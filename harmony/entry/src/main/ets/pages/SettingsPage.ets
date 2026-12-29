import type { Appearance } from '../core/Appearance';
import type { RingMode } from '../core/LevelProgress';
import type { Language } from '../core/Localizer';
import type { UnitSystem } from '../core/Measurements';
import type { IReminders, Reminder } from '../core/RecordingHealth';
import type { TrackMode } from '../core/Trail';
import type { IWifiRule } from '../core/WifiRule';
import { LengthMetrics } from '@kit.ArkUI';
import { ringScale } from '../core/LevelProgress';
import { Localizer } from '../core/Localizer';
import { LevelRing } from './LevelRing';
import { SettingsSection } from './SettingsSection';

// Use the same street layout for each swatch. The system option shows both
// palettes without requesting a second map or displaying the user's location.
@Component
struct AppearanceSample {
  @Require mode: Appearance = '跟随系统';
  private canvas = new CanvasRenderingContext2D(new RenderingContextSettings(true));

  private streets(night: boolean): void {
    const c = this.canvas;
    c.save();
    if (this.mode === '跟随系统') {
      c.beginPath();
      c.rect(night ? 50 : 0, 0, 50, 54);
      c.clip();
    }
    c.fillStyle = night ? '#223247' : '#DDE8F2';
    c.fillRect(0, 0, 100, 54);
    c.save();
    c.translate(50, 26);
    c.rotate(-0.33);
    c.fillStyle = night ? '#235654' : '#A4DCC5';
    c.fillRect(7, -23, 32, 21);
    c.fillRect(-39, 6, 29, 25);
    c.strokeStyle = night ? '#3E556F' : '#F8FCFF';
    c.lineWidth = 2.3;
    c.beginPath();
    for (let i = -3; i <= 3; i++) {
      c.moveTo(16 * i + 6, -50);
      c.lineTo(16 * i + 6, 50);
      c.moveTo(-70, 14 * i + 5);
      c.lineTo(70, 14 * i + 5);
    }
    c.stroke();
    c.restore();
    c.strokeStyle = night ? '#135789' : '#82BFF2';
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(-5, -4);
    c.bezierCurveTo(54, 8, 26, 48, 106, 48);
    c.stroke();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-3, 43);
    c.lineTo(27, 33);
    c.lineTo(34, 39);
    c.bezierCurveTo(52, 34, 53, 21, 73, 16);
    c.lineWidth = 6;
    c.strokeStyle = night ? '#152437' : '#FFFFFF';
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = night ? '#6EB4FF' : '#006AEE';
    c.stroke();
    c.beginPath();
    c.arc(73, 16, 4.4, 0, Math.PI * 2);
    c.fillStyle = '#FFBF33';
    c.fill();
    c.lineWidth = 1.8;
    c.strokeStyle = night ? '#172B45' : '#FFFFFF';
    c.stroke();
    c.restore();
  }

  private paint(): void {
    const ctx = this.canvas;
    ctx.save();
    ctx.scale(ctx.width / 100, ctx.height / 54);
    if (this.mode !== '深色') this.streets(false);
    if (this.mode !== '浅色') this.streets(true);
    ctx.restore();
  }

  build() {
    Canvas(this.canvas).width('100%').height(52).borderRadius(10).clip(true)
      .onReady(() => this.paint()).hitTestBehavior(HitTestMode.None)
  }
}

@Component
export struct SettingsPage {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  private readonly languages: Language[] = ['system', 'zh-CN', 'zh-TW', 'en', 'de', 'ja', 'ko'];
  private readonly modes: TrackMode[] = ['自动', '常规', '高速'];
  @Require @Prop database: string = '';
  @Require @Prop showCoverage: boolean = false;
  @Require @Prop trackMode: TrackMode = '自动';
  @Require @Prop appearance: Appearance = '跟随系统';
  @Require @Prop ringMode: RingMode = '本级放大';
  @Require @Prop rank: number = 0;
  @Prop activeStartRank?: number = undefined;
  @Require @Prop wifi: IWifiRule = { enabled: false, networks: [] };
  @Require @Prop active: boolean = false;
  @Require @Prop satelliteOnly: boolean = false;
  @Require @Prop keepScreenOn: boolean = false;
  @Require @Prop reminders: IReminders = { anomaly: true, fixHaptics: true, stationary: true, notify: false };
  @Require @Prop askingAlerts: boolean = false;
  @Require changeReminder: (key: Reminder, enabled: boolean) => void = () => {};
  @Require @Prop recordHaptics: boolean = true;
  @Require @Prop milestoneEnabled: boolean = false;
  @Require changeMilestone: (enabled: boolean) => void = () => {};
  @Require navigate: (page: string) => void = () => {};
  @Require chooseMetric: (coverage: boolean) => void = () => {};
  @Require chooseTrackMode: (mode: TrackMode) => void = () => {};
  @Require chooseLanguage: (language: Language) => void = () => {};
  @Require chooseUnits: (system: UnitSystem) => void = () => {};
  @Require chooseAppearance: (mode: Appearance) => void = () => {};
  @Require chooseRing: (mode: RingMode) => void = () => {};
  @Require changeSource: (enabled: boolean) => void = () => {};
  @Require changeHaptics: (enabled: boolean) => void = () => {};
  @Require changeScreen: (enabled: boolean) => void = () => {};

  @Builder
  private theme(mode: Appearance) {
    Column({ space: 4 }) {
      Stack() {
        AppearanceSample({ mode })
      }.width('100%').padding(2)
      .border({ width: 2, radius: 14, color: this.appearance === mode ? $r('app.color.blue') : Color.Transparent })
      Text(this.l10n.t(mode)).maxLines(1).maxFontSize(13).minFontSize(11)
        .fontColor(this.appearance === mode ? $r('app.color.blue') : $r('app.color.muted'))
        .fontWeight(this.appearance === mode ? FontWeight.Bold : FontWeight.Medium)
    }.layoutWeight(1).accessibilityGroup(true).accessibilityText(this.l10n.t('外观，{0}', this.l10n.t(mode)))
    .focusable(true).accessibilityRole(AccessibilityRoleType.BUTTON)
    .accessibilitySelected(this.appearance === mode).onClick(() => this.chooseAppearance(mode))
  }

  @Builder
  private ringChoice(mode: RingMode) {
    Column({ space: 2 }) {
      // Show the same 65.5% level progress and five session dots even in an empty library.
      LevelRing({ progress: { mode, rank: this.rank, percent: 65.5, turns: 0.5 }, preview: true })
      Text(this.l10n.t(mode)).maxLines(2).minFontSize(11).maxFontSize(14).textAlign(TextAlign.Center)
        .heightAdaptivePolicy(TextHeightAdaptivePolicy.MIN_FONT_SIZE_FIRST).margin({ top: 2 })
        .fontWeight(this.ringMode === mode ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.ringMode === mode ? $r('app.color.blue') : $r('app.color.ink'))
      Text(ringScale(mode, this.rank, this.l10n, this.activeStartRank))
        .maxLines(2).minFontSize(10).maxFontSize(12).textAlign(TextAlign.Center)
        .heightAdaptivePolicy(TextHeightAdaptivePolicy.MIN_FONT_SIZE_FIRST).fontColor($r('app.color.muted'))
    }.layoutWeight(1).padding({ top: 8, bottom: 8, left: 4, right: 4 })
    .border({ radius: 14, width: 1.5, color: this.ringMode === mode ? $r('app.color.blue') : Color.Transparent })
    .backgroundColor(this.ringMode === mode ? $r('app.color.soft') : $r('app.color.canvas'))
    .accessibilityGroup(true).accessibilityText(this.l10n.t('{0}，{1}', this.l10n.t(mode), ringScale(mode, this.rank, this.l10n, this.activeStartRank)))
    .focusable(true).accessibilityRole(AccessibilityRoleType.BUTTON)
    .accessibilitySelected(this.ringMode === mode).onClick(() => this.chooseRing(mode))
  }

  private languageLabel(language: Language): string {
    switch (language) {
      case 'zh-CN': return '简体中文';
      case 'zh-TW': return '繁體中文（台灣）';
      case 'en': return 'English';
      case 'de': return 'Deutsch';
      case 'ja': return '日本語';
      case 'ko': return '한국어';
      default: return this.l10n.t('跟随系统');
    }
  }

  @Builder
  private icon(symbol: Resource) {
    SymbolGlyph(symbol).fontSize(20).fontColor([$r('app.color.blue')]).width(24)
      .accessibilityLevel('no')
  }

  @Builder
  private label(symbol: Resource, title: string) {
    this.icon(symbol)
    Text(this.l10n.t(title)).fontColor($r('app.color.ink')).layoutWeight(1)
      .minFontSize(13).maxFontSize(15).heightAdaptivePolicy(TextHeightAdaptivePolicy.MIN_FONT_SIZE_FIRST)
  }

  @Builder
  private separator() {
    Divider().color($r('app.color.separator')).margin({ left: 34 })
  }

  @Builder
  private link(symbol: Resource, page: string) {
    Row({ space: 10 }) {
      this.label(symbol, page)
      if (page === 'Wi-Fi 自动暂停') {
        Text(this.wifi.enabled ? this.l10n.t('{0} 个网络', this.wifi.networks.length) : this.l10n.t('已停用'))
          .fontSize(13).fontColor($r('app.color.muted'))
      } else if (page === '数据库') {
        Text(this.database).fontSize(14).fontColor($r('app.color.muted')).constraintSize({ maxWidth: '42%' })
          .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
      }
      SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(13).fontColor([$r('app.color.muted')])
        .accessibilityLevel('no')
    }.width('100%').constraintSize({ minHeight: 50 }).padding({ top: 7, bottom: 7 })
    .accessibilityGroup(true).accessibilityRole(AccessibilityRoleType.BUTTON).focusable(true)
    .onClick(() => this.navigate(page))
  }

  @Builder
  private general() {
    SettingsSection({ title: this.l10n.t('通用') }) {
      Row({ space: 10 }) {
        this.label($r('sys.symbol.translate'), '语言')
        Select(this.languages.map((language: Language): SelectOption => ({ value: this.languageLabel(language) })))
          .value(this.languageLabel(this.l10n.language))
          .selected(this.languages.indexOf(this.l10n.language))
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('语言'))
          .onSelect((index: number) => this.chooseLanguage(this.languages[index]))
      }.width('100%').constraintSize({ minHeight: 50 })
      this.separator()
      Row({ space: 10 }) {
        this.label($r('sys.symbol.ruler'), '计量单位')
        Select([{ value: this.l10n.t('公制') }, { value: this.l10n.t('英制') }])
          .value(this.l10n.t(this.l10n.units.system === 'imperial' ? '英制' : '公制'))
          .selected(this.l10n.units.system === 'imperial' ? 1 : 0)
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('计量单位'))
          .onSelect((index: number) => this.chooseUnits(index === 1 ? 'imperial' : 'metric'))
      }.width('100%').constraintSize({ minHeight: 50 })
      this.separator()
      Row({ space: 10 }) {
        this.label($r('sys.symbol.circle_lefthalf_inset_filled'), '外观')
      }.width('100%').padding({ top: 14, bottom: 8 })
      Row({ space: 8 }) {
        this.theme('跟随系统')
        this.theme('浅色')
        this.theme('深色')
      }.width('100%').margin({ bottom: 14 })
    }
  }

  @Builder
  private exploration() {
    SettingsSection({ title: this.l10n.t('地图与探索') }) {
      this.link($r('sys.symbol.map'), '地图增强')
      this.separator()
      this.link($r('sys.symbol.square_stack_3d'), '桌面卡片')
      this.separator()
      Row({ space: 10 }) {
        this.label($r('sys.symbol.histogram'), '底栏指标')
        Select([{ value: this.l10n.t('探索面积') }, { value: this.l10n.t('覆盖率') }])
          .value(this.l10n.t(this.showCoverage ? '覆盖率' : '探索面积')).selected(this.showCoverage ? 1 : 0)
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('底栏指标'))
          .onSelect((index: number) => this.chooseMetric(index === 1))
      }.width('100%').constraintSize({ minHeight: 50 })
      this.separator()
      Row({ space: 10 }) {
        this.label($r('sys.symbol.record_circle'), '等级进度环')
      }.width('100%').padding({ top: 14, bottom: 10 })
      Flex({ alignItems: ItemAlign.Stretch, space: { main: LengthMetrics.vp(8) } }) {
        this.ringChoice('仅等级')
        this.ringChoice('本级放大')
        this.ringChoice('本次点阵')
      }.width('100%')
      Row({ space: 10 }) {
        this.icon($r('sys.symbol.flag'))
        Column({ space: 3 }) {
          Text(this.l10n.t('里程碑触感')).fontColor($r('app.color.ink')).fontSize(15)
          Text(this.l10n.t(this.ringMode === '仅等级' ? '每升一级轻振一次' :
            this.ringMode === '本级放大' ? '黄环每满一圈轻振一次' : '每点亮一颗黄点轻振一次'))
            .fontSize(12).fontColor($r('app.color.muted')).lineBreakStrategy(LineBreakStrategy.BALANCED)
        }.layoutWeight(1).alignItems(HorizontalAlign.Start)
        Toggle({ type: ToggleType.Switch, isOn: this.milestoneEnabled }).selectedColor('#0061D9')
          .accessibilityText(this.l10n.t('里程碑触感')).onChange((enabled: boolean) => this.changeMilestone(enabled))
      }.width('100%').padding({ top: 14, bottom: 14 })
    }
  }

  @Builder
  private reminder(key: Reminder, title: string, detail: string) {
    Row({ space: 12 }) {
      Column({ space: 3 }) {
        Text(this.l10n.t(title)).fontSize(15).fontColor($r('app.color.ink'))
        Text(this.l10n.t(detail)).fontSize(12).fontColor($r('app.color.muted'))
      }.alignItems(HorizontalAlign.Start).layoutWeight(1).accessibilityLevel('no-hide-descendants')
      Toggle({ type: ToggleType.Switch, isOn: this.reminders[key] }).selectedColor('#0061D9')
        .enabled(key !== 'notify' || !this.askingAlerts)
        .accessibilityText(this.l10n.t(title)).accessibilityDescription(this.l10n.t(detail))
        .onChange((enabled: boolean) => this.changeReminder(key, enabled))
    }.width('100%').padding({ top: 11, bottom: 11 })
  }

  @Builder
  private recording() {
    SettingsSection({ title: this.l10n.t('定位与记录') }) {
      Row({ space: 10 }) {
        this.label($r('sys.symbol.gauge_with_dots_needle_33percent'), '记录模式')
        Select(this.modes.map((mode: TrackMode): SelectOption => ({ value: this.l10n.t(mode) })))
          .value(this.l10n.t(this.trackMode)).selected(this.modes.indexOf(this.trackMode))
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('记录模式'))
          .onSelect((index: number) => this.chooseTrackMode(this.modes[index]))
      }.width('100%').constraintSize({ minHeight: 50 })
      this.separator()
      Row({ space: 10 }) {
        this.icon($r('sys.symbol.beidou_satellite'))
        Column({ space: 2 }) {
          Text(this.l10n.t('仅用卫星定位消雾')).fontColor($r('app.color.ink'))
            .minFontSize(13).maxFontSize(15).heightAdaptivePolicy(TextHeightAdaptivePolicy.MIN_FONT_SIZE_FIRST)
          Text(this.active ? this.l10n.t('结束记录后可更改') : this.l10n.t('仅接受卫星或 RTK 定位'))
            .fontSize(12).fontColor($r('app.color.muted')).lineBreakStrategy(LineBreakStrategy.BALANCED)
        }.layoutWeight(1).alignItems(HorizontalAlign.Start)
        Toggle({ type: ToggleType.Switch, isOn: this.satelliteOnly }).selectedColor('#0061D9')
          .enabled(!this.active).accessibilityText(this.l10n.t('仅用卫星定位消雾'))
          .onChange((enabled: boolean) => this.changeSource(enabled))
      }.width('100%').padding({ top: 9, bottom: 9 })
      this.separator()
      this.link($r('sys.symbol.wifi'), 'Wi-Fi 自动暂停')
      this.separator()
      Row({ space: 10 }) {
        this.label($r('sys.symbol.sun_max'), '记录时保持屏幕常亮')
        Toggle({ type: ToggleType.Switch, isOn: this.keepScreenOn }).selectedColor('#0061D9')
          .accessibilityText(this.l10n.t('记录时保持屏幕常亮')).onChange((enabled: boolean) => this.changeScreen(enabled))
      }.width('100%').constraintSize({ minHeight: 50 }).padding({ top: 6, bottom: 6 })
      this.separator()
      Row({ space: 10 }) {
        this.label($r('sys.symbol.waveform'), '记录键触感反馈')
        Toggle({ type: ToggleType.Switch, isOn: this.recordHaptics }).selectedColor('#0061D9')
          .accessibilityText(this.l10n.t('记录键触感反馈')).onChange((enabled: boolean) => this.changeHaptics(enabled))
      }.width('100%').constraintSize({ minHeight: 50 }).padding({ top: 6, bottom: 6 })
    }
  }

  build() {
    Column({ space: 18 }) {
      this.general()
      this.exploration()
      this.recording()
      SettingsSection({ title: this.l10n.t('记录提醒') }) {
        this.reminder('anomaly', '记录异常提醒', '长时间未获有效定位或系统暂停记录时提示')
        this.separator()
        this.reminder('fixHaptics', '定位触感反馈', '首次有效定位轻振一次，恢复定位轻振两次')
        this.separator()
        this.reminder('stationary', '长时间静止提醒', '连续静止 30 分钟后询问是否继续记录')
        this.separator()
        this.reminder('notify', '后台提醒', '应用在后台时，通过系统通知发送异常和静止提醒')
      }
      SettingsSection({ title: this.l10n.t('数据管理') }) {
        this.link($r('sys.symbol.externaldrive'), '数据库')
        this.separator()
        this.link($r('sys.symbol.archivebox'), '存档与备份')
      }
      SettingsSection({ title: this.l10n.t('应用信息') }) {
        this.link($r('sys.symbol.lock_shield'), '数据与隐私')
        this.separator()
        this.link($r('sys.symbol.info_circle'), '关于')
      }
    }.width('100%')
  }
}
