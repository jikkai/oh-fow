import type { AccuracyRing, IMapLineStyle, IMapPreferences, MapLine, MapSwitch, MapTextSize } from '../core/Appearance';
import type { IStyle } from '../core/Mist';
import type { MapScene } from '../services/MapScene';
import { mapLineStyles, mapPreferences, POOR_ACCURACY } from '../core/Appearance';
import { Localizer } from '../core/Localizer';
import { fogAlpha } from '../core/Mist';
import { percentText } from '../core/Numbers';
import { showNotice } from './Feedback';
import { FogSample } from './FogSample';

@Component
export struct MapEnhancements {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require scene?: MapScene;
  @Require @Prop style: IStyle = { white: false, heavy: false, width: 1 };
  @Require @Prop dark: boolean = false;
  @State nativeLines: string[] = [];
  @State prefs: IMapPreferences = mapPreferences();
  @State transparency: number = 2;
  private rings: AccuracyRing[] = ['always', 'poor', 'never'];
  private sizes: MapTextSize[] = ['small', 'standard', 'large'];

  aboutToAppear(): void {
    this.nativeLines = this.scene!.nativeLines;
    this.prefs = this.scene!.preferences;
    this.transparency = this.prefs.transparency;
  }

  private save(edit: (next: IMapPreferences) => void): void {
    const next = this.scene!.preferences;
    edit(next);
    try {
      this.scene!.setPreferences(next);
    } catch {
      showNotice(this.getUIContext(), this.l10n.t('无法更新地图图层，请稍后重试。'));
    }
    this.prefs = this.scene!.preferences;
    this.transparency = this.prefs.transparency;
  }

  private toggle(key: MapSwitch, enabled: boolean): void {
    if (enabled === this.prefs.enabled.includes(key)) return;
    this.save((next: IMapPreferences) => {
      if (enabled) next.enabled.push(key);
      else next.enabled = next.enabled.filter(item => item !== key);
    });
  }

  private change(feature: MapLine, enabled: boolean): void {
    try {
      this.nativeLines = this.scene!.setLineEnhanced(feature, enabled);
    } catch {
      this.nativeLines = this.nativeLines.slice();
      showNotice(this.getUIContext(), this.l10n.t('无法更新地图图层，请稍后重试。'));
    }
  }

  @Builder
  private heading(title: string) {
    Text(this.l10n.t(title)).fontSize(15).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
      .width('100%').padding({ left: 6, top: 4 }).accessibilityGroup(true)
  }

  @Builder
  private option(key: MapSwitch, label: string) {
    Row({ space: 12 }) {
      Text(this.l10n.t(label)).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
        .constraintSize({ minHeight: 48 }).accessibilityLevel('no')
        .onClick(() => this.toggle(key, !this.prefs.enabled.includes(key)))
      Toggle({ type: ToggleType.Switch, isOn: this.prefs.enabled.includes(key) }).selectedColor('#0061D9')
        .accessibilityText(this.l10n.t(label)).onChange((enabled: boolean) => this.toggle(key, enabled))
    }.width('100%').padding({ top: 2, bottom: 2 })
  }

  @Builder
  private fogControl() {
    Row({ space: 12 }) {
      FogSample({ white: this.style.white, heavy: this.style.heavy, pathWidth: this.style.width,
        transparency: this.transparency, dark: this.dark })
        .width(76).height(60).borderRadius(10).clip(true).accessibilityLevel('no-hide-descendants')
      Column() {
        Row({ space: 6 }) {
          Text(this.l10n.t('迷雾透明度')).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
          Text(percentText(100 - fogAlpha(this.style.heavy, this.transparency) * 100 / 255, this.l10n.locale, 0))
            .fontSize(14).fontColor($r('app.color.muted'))
        }.width('100%')
        Slider({ value: this.transparency, min: 0, max: 4, step: 1 }).width('100%').height(38)
          .showSteps(true).selectedColor($r('app.color.blue')).accessibilityText(this.l10n.t('迷雾透明度'))
          .onChange((value: number, mode: SliderChangeMode) => {
            this.transparency = Math.round(value);
            if (mode !== SliderChangeMode.Moving && mode !== SliderChangeMode.Begin &&
              this.transparency !== this.prefs.transparency) {
              this.save((next: IMapPreferences) => { next.transparency = this.transparency; });
            }
          })
      }.layoutWeight(1)
    }.width('100%').padding({ top: 14, bottom: 12 })
  }

  private ringLabel(ring: AccuracyRing): string {
    if (ring === 'poor') return this.l10n.t('仅误差超过 {0} 时', this.l10n.units.distance(POOR_ACCURACY));
    return this.l10n.t(ring === 'always' ? '显示' : '隐藏');
  }

  private sizeLabel(size: MapTextSize): string {
    return this.l10n.t(size === 'small' ? '小' : size === 'large' ? '大' : '标准');
  }

  @Builder
  private mapDisplay() {
    Column() {
      Row({ space: 6 }) {
        Text(this.l10n.t('地图朝向')).minFontSize(12).maxFontSize(15).maxLines(1)
          .fontColor($r('app.color.ink')).layoutWeight(1)
        Select([{ value: this.l10n.t('正北朝上') }, { value: this.l10n.t('行进方向朝上') }])
          .value(this.l10n.t(this.prefs.enabled.includes('courseUp') ? '行进方向朝上' : '正北朝上'))
          .selected(this.prefs.enabled.includes('courseUp') ? 1 : 0)
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('地图朝向'))
          .onSelect((index: number) => this.toggle('courseUp', index === 1))
      }.width('100%').constraintSize({ minHeight: 52 })
      Divider().color($r('app.color.separator'))
      Row({ space: 6 }) {
        Text(this.l10n.t('跟随缩放')).minFontSize(12).maxFontSize(15).maxLines(1)
          .fontColor($r('app.color.ink')).layoutWeight(1)
        Select([{ value: this.l10n.t('保持当前') }, { value: this.l10n.t('按速度调整') }])
          .value(this.l10n.t(this.prefs.enabled.includes('speedZoom') ? '按速度调整' : '保持当前'))
          .selected(this.prefs.enabled.includes('speedZoom') ? 1 : 0)
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('跟随缩放'))
          .onSelect((index: number) => this.toggle('speedZoom', index === 1))
      }.width('100%').constraintSize({ minHeight: 52 })
      Divider().color($r('app.color.separator'))
      Row({ space: 6 }) {
        Text(this.l10n.t('定位精度圆圈')).minFontSize(12).maxFontSize(15).maxLines(1)
          .fontColor($r('app.color.ink')).layoutWeight(1)
        Select(this.rings.map((item: AccuracyRing): SelectOption => ({ value: this.ringLabel(item) })))
          .value(this.ringLabel(this.prefs.accuracy)).selected(this.rings.indexOf(this.prefs.accuracy))
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('定位精度圆圈'))
          .onSelect((index: number) => this.save((next: IMapPreferences) => { next.accuracy = this.rings[index]; }))
      }.width('100%').constraintSize({ minHeight: 52 })
      Divider().color($r('app.color.separator'))
      Row({ space: 6 }) {
        Text(this.l10n.t('地图文字大小')).minFontSize(12).maxFontSize(15).maxLines(1)
          .fontColor($r('app.color.ink')).layoutWeight(1)
        Select(this.sizes.map((item: MapTextSize): SelectOption => ({ value: this.sizeLabel(item) })))
          .value(this.sizeLabel(this.prefs.textSize)).selected(this.sizes.indexOf(this.prefs.textSize))
          .font({ size: 14 }).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .accessibilityDescription(this.l10n.t('地图文字大小'))
          .onSelect((index: number) => this.save((next: IMapPreferences) => { next.textSize = this.sizes[index]; }))
      }.width('100%').constraintSize({ minHeight: 52 })
      Divider().color($r('app.color.separator'))
      this.option('scale', '地图比例尺')
    }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
  }

  @Builder
  private sample(line: IMapLineStyle) {
    Column({ space: 3 }) {
      if (line.feature === 'transit') {
        Row().height(2).width('100%').borderRadius(1).backgroundColor(line.color)
        Row().height(2).width('100%').borderRadius(1).backgroundColor(line.color)
      } else {
        Row().height(line.edge ? 7 : 5).width('100%').backgroundColor(line.color)
          .border({ color: line.edge, width: line.edge ? 1 : 0, radius: 4 })
      }
    }.width(34).justifyContent(FlexAlign.Center)
  }

  @Builder
  private choice(line: IMapLineStyle) {
    Row({ space: 10 }) {
      Row({ space: 12 }) {
        this.sample(line)
        Text(this.l10n.t(line.label)).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
      }.layoutWeight(1).constraintSize({ minHeight: 48 }).accessibilityLevel('no-hide-descendants')
      .onClick(() => this.change(line.feature, this.nativeLines.includes(line.feature)))
      Toggle({ type: ToggleType.Switch, isOn: !this.nativeLines.includes(line.feature) }).selectedColor('#0061D9')
        .accessibilityText(this.l10n.t(line.label))
        .onChange((enabled: boolean) => this.change(line.feature, enabled))
    }.width('100%').padding({ top: 2, bottom: 2 })
  }

  build() {
    Column({ space: 10 }) {
      this.heading('迷雾与探索')
      Column() {
        this.fogControl()
        Divider().color($r('app.color.separator'))
        this.option('fadeFog', '规划路线时淡化迷雾')
        Divider().color($r('app.color.separator'))
        this.option('unexplored', '未探索路段高亮')
        Divider().color($r('app.color.separator'))
        this.option('recent', '本次新增探索高亮')
      }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
      this.heading('地图显示')
      this.mapDisplay()
      this.heading('底图细节')
      Column() {
        this.option('buildings', '建筑物')
        Divider().color($r('app.color.separator'))
        this.option('water', '水域增强')
        Divider().color($r('app.color.separator'))
        this.option('parks', '公园与绿地增强')
        Divider().color($r('app.color.separator'))
        this.option('boundaries', '行政区边界')
        Divider().color($r('app.color.separator'))
        this.option('satelliteRoads', '卫星地图路网')
      }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
      this.heading('道路与铁路')
      Column() {
        ForEach(mapLineStyles(this.dark || this.scene!.satellite), (line: IMapLineStyle, index: number) => {
          if (index > 0) {
            Divider().color($r('app.color.separator')).margin({ left: 46 })
          }
          this.choice(line)
        }, (line: IMapLineStyle) => line.feature + line.color)
      }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
      Text(this.l10n.t('关闭增强后，该类线路恢复底图原有样式。地铁与铁路的显示由「地图与迷雾」控制。'))
        .fontSize(14).lineHeight(21).fontColor($r('app.color.muted')).padding({ left: 6, right: 6 }).width('100%')
    }.width('100%')
  }
}
