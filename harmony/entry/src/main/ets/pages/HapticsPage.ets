import type { RingMode } from '../core/LevelProgress';
import { Localizer } from '../core/Localizer';

@Component
export struct HapticsPage {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require @Prop ringMode: RingMode = '本级放大';
  @Require @Prop record: boolean = true;
  @Require @Prop fix: boolean = true;
  @Require @Prop milestone: boolean = false;
  @Require changeRecord: (enabled: boolean) => void = () => {};
  @Require changeFix: (enabled: boolean) => void = () => {};
  @Require changeMilestone: (enabled: boolean) => void = () => {};

  @Builder
  private option(icon: Resource, title: string, detail: string, enabled: boolean, change: (value: boolean) => void) {
    Row({ space: 12 }) {
      SymbolGlyph(icon).fontSize(21).fontColor([$r('app.color.blue')]).width(24).accessibilityLevel('no')
      Column({ space: 4 }) {
        Text(this.l10n.t(title)).fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        Text(this.l10n.t(detail)).fontSize(13).fontColor($r('app.color.muted'))
      }.alignItems(HorizontalAlign.Start).layoutWeight(1).accessibilityLevel('no-hide-descendants')
      Toggle({ type: ToggleType.Switch, isOn: enabled }).selectedColor('#0061D9')
        .accessibilityText(this.l10n.t(title)).accessibilityDescription(this.l10n.t(detail))
        .onChange(change)
    }.width('100%').padding({ top: 15, bottom: 15 })
  }

  build() {
    Column() {
      this.option($r('sys.symbol.record_circle'), '记录键', '长按开始或停止记录时振动一次', this.record, this.changeRecord)
      Divider().color($r('app.color.separator')).margin({ left: 36 })
      this.option($r('sys.symbol.location_north_up_right'), '定位', '首次有效定位轻振一次，恢复定位轻振两次',
        this.fix, this.changeFix)
      Divider().color($r('app.color.separator')).margin({ left: 36 })
      this.option($r('sys.symbol.flag'), '探索里程碑', this.ringMode === '仅等级' ? '每升一级轻振一次' :
        this.ringMode === '本级放大' ? '黄环每满一圈轻振一次' : '每点亮一颗黄点轻振一次',
        this.milestone, this.changeMilestone)
    }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
  }
}
