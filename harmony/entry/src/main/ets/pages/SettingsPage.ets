import type { Appearance } from '../core/Appearance';
import type { RingMode } from '../core/LevelProgress';
import type { Language } from '../core/Localizer';
import type { UnitSystem } from '../core/Measurements';
import type { IWifiRule } from '../core/WifiRule';
import { ringScale } from '../core/LevelProgress';
import { Localizer } from '../core/Localizer';
import { LevelRing } from './LevelRing';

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
  @Require @Prop appearance: Appearance = '跟随系统';
  @Require @Prop ringMode: RingMode = '本级放大';
  @Require @Prop rank: number = 0;
  @Prop activeStartRank?: number = undefined;
  @Require @Prop wifi: IWifiRule = { enabled: false, networks: [] };
  @Require @Prop active: boolean = false;
  @Require @Prop satelliteOnly: boolean = false;
  @Require @Prop keepScreenOn: boolean = false;
  @Require @Prop recordHaptics: boolean = true;
  @Require @Prop milestoneEnabled: boolean = false;
  @Require changeMilestone: (enabled: boolean) => void = () => {};
  @Require navigate: (page: string) => void = () => {};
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
    .accessibilitySelected(this.appearance === mode).onClick(() => this.chooseAppearance(mode))
  }

  @Builder
  private ringChoice(mode: RingMode) {
    Column({ space: 2 }) {
      // Show the same 65.5% level progress and five session dots even in an empty library.
      LevelRing({ progress: { mode, rank: this.rank, percent: 65.5, turns: 0.5 }, preview: true })
      Text(this.l10n.t(mode)).maxLines(1).minFontSize(11).maxFontSize(14).margin({ top: 2 })
        .fontWeight(this.ringMode === mode ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.ringMode === mode ? $r('app.color.blue') : $r('app.color.ink'))
      Text(ringScale(mode, this.rank, this.l10n, this.activeStartRank))
        .maxLines(1).minFontSize(10).maxFontSize(12).fontColor($r('app.color.muted'))
    }.layoutWeight(1).padding({ top: 8, bottom: 8, left: 4, right: 4 })
    .border({ radius: 14, width: 1.5, color: this.ringMode === mode ? $r('app.color.blue') : Color.Transparent })
    .backgroundColor(this.ringMode === mode ? $r('app.color.soft') : $r('app.color.canvas'))
    .accessibilityGroup(true).accessibilityText(this.l10n.t('{0}，{1}', this.l10n.t(mode), ringScale(mode, this.rank, this.l10n, this.activeStartRank)))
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
  private languagePicker() {
    Row({ space: 8 }) {
      Text(this.l10n.t('语言')).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
      Select(this.languages.map((language: Language): SelectOption => ({ value: this.languageLabel(language) })))
        .value(this.languageLabel(this.l10n.language))
        .selected(this.languages.indexOf(this.l10n.language))
        .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
        .accessibilityDescription(this.l10n.t('语言'))
        .onSelect((index: number) => this.chooseLanguage(this.languages[index]))
    }.width('100%').constraintSize({ minHeight: 46 })
  }

  @Builder
  private unitPicker() {
    Row({ space: 8 }) {
      Text(this.l10n.t('计量单位')).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
      Select([{ value: this.l10n.t('公制') }, { value: this.l10n.t('英制') }])
        .value(this.l10n.t(this.l10n.units.system === 'imperial' ? '英制' : '公制'))
        .selected(this.l10n.units.system === 'imperial' ? 1 : 0)
        .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
        .accessibilityDescription(this.l10n.t('计量单位'))
        .onSelect((index: number) => this.chooseUnits(index === 1 ? 'imperial' : 'metric'))
    }.width('100%').constraintSize({ minHeight: 46 })
  }

  @Builder
  private appearanceControls() {
    Column() {
      this.languagePicker()
      Divider().color($r('app.color.separator'))
      this.unitPicker()
      Divider().color($r('app.color.separator')).margin({ bottom: 12 })
      Text(this.l10n.t('外观')).fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        .width('100%').padding({ left: 3, right: 3 })
      Row({ space: 8 }) {
        this.theme('跟随系统')
        this.theme('浅色')
        this.theme('深色')
      }.width('100%').margin({ top: 9, bottom: 14 })
      Divider().color($r('app.color.separator'))
      Text(this.l10n.t('等级进度环')).fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        .width('100%').padding({ left: 3 }).margin({ top: 12, bottom: 10 })
      Row({ space: 8 }) {
        this.ringChoice('仅等级')
        this.ringChoice('本级放大')
        this.ringChoice('本次点阵')
      }.width('100%')
      Divider().color($r('app.color.separator')).margin({ top: 12 })
      Row({ space: 10 }) {
        Column({ space: 3 }) {
          Text(this.l10n.t('里程碑触感')).fontColor($r('app.color.ink')).fontSize(15)
          Text(this.l10n.t(this.ringMode === '仅等级' ? '每升一级轻振一次' :
            this.ringMode === '本级放大' ? '黄环每满一圈轻振一次' : '每点亮一颗黄点轻振一次'))
            .fontSize(12).fontColor($r('app.color.muted'))
        }.layoutWeight(1).alignItems(HorizontalAlign.Start)
        Toggle({ type: ToggleType.Switch, isOn: this.milestoneEnabled }).selectedColor('#0061D9')
          .accessibilityText(this.l10n.t('里程碑触感')).onChange((enabled: boolean) => this.changeMilestone(enabled))
      }.width('100%').padding({ left: 3, top: 10, bottom: 10 })
      Divider().color($r('app.color.separator'))
      this.link($r('sys.symbol.map'), '地图增强')
    }.width('100%').padding({ left: 13, right: 13, top: 3 })
    .backgroundColor($r('app.color.surface')).borderRadius(20)
  }

  @Builder
  private icon(symbol: Resource) {
    SymbolGlyph(symbol).fontSize(20).fontColor([$r('app.color.blue')]).width(25)
      .accessibilityLevel('no')
  }

  @Builder
  private separator() {
    Divider().color($r('app.color.separator')).margin({ left: 35 })
  }

  @Builder
  private link(symbol: Resource, page: string) {
    Row({ space: 10 }) {
      this.icon(symbol)
      Text(this.l10n.t(page)).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
      if (page === 'Wi-Fi 自动暂停') {
        Text(this.wifi.enabled ? this.l10n.t('{0} 个网络', this.wifi.networks.length) : this.l10n.t('已停用'))
          .fontSize(13).fontColor($r('app.color.muted'))
      }
      SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(13).fontColor([$r('app.color.muted')])
    }.width('100%').constraintSize({ minHeight: 48 }).padding({ top: 7, bottom: 7 })
    .accessibilityGroup(true).onClick(() => this.navigate(page))
  }

  @Builder
  private recording() {
    Column() {
      this.link($r('sys.symbol.wifi'), 'Wi-Fi 自动暂停')
      this.separator()
      Row({ space: 10 }) {
        this.icon($r('sys.symbol.beidou_satellite'))
        Column({ space: 2 }) {
          Text(this.l10n.t('仅用卫星定位消雾')).fontSize(15).fontColor($r('app.color.ink'))
          Text(this.active ? this.l10n.t('结束记录后可更改') : this.l10n.t('仅接受卫星或 RTK 定位'))
            .fontSize(12).fontColor($r('app.color.muted'))
        }.layoutWeight(1).alignItems(HorizontalAlign.Start)
        Toggle({ type: ToggleType.Switch, isOn: this.satelliteOnly }).selectedColor('#0061D9')
          .enabled(!this.active).accessibilityText(this.l10n.t('仅用卫星定位消雾'))
          .onChange((enabled: boolean) => this.changeSource(enabled))
      }.width('100%').padding({ top: 9, bottom: 9 })
      this.separator()
      Row({ space: 10 }) {
        this.icon($r('sys.symbol.sun_max'))
        Text(this.l10n.t('记录时保持屏幕常亮')).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
        Toggle({ type: ToggleType.Switch, isOn: this.keepScreenOn }).selectedColor('#0061D9')
          .accessibilityText(this.l10n.t('记录时保持屏幕常亮')).onChange((enabled: boolean) => this.changeScreen(enabled))
      }.width('100%').constraintSize({ minHeight: 48 }).padding({ top: 6, bottom: 6 })
      this.separator()
      Row({ space: 10 }) {
        this.icon($r('sys.symbol.waveform'))
        Text(this.l10n.t('记录键触感反馈')).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
        Toggle({ type: ToggleType.Switch, isOn: this.recordHaptics }).selectedColor('#0061D9')
          .accessibilityText(this.l10n.t('记录键触感反馈')).onChange((enabled: boolean) => this.changeHaptics(enabled))
      }.width('100%').constraintSize({ minHeight: 48 }).padding({ top: 6, bottom: 6 })
    }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
  }

  build() {
    Column({ space: 12 }) {
      this.appearanceControls()
      this.recording()
      Column() {
        this.link($r('sys.symbol.archivebox'), '存档与备份')
        this.separator()
        this.link($r('sys.symbol.lock_shield'), '数据与隐私')
        this.separator()
        this.link($r('sys.symbol.info_circle'), '关于')
      }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
    }.width('100%')
  }
}
