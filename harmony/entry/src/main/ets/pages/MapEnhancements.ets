import type { IMapLineStyle, MapLine } from '../core/Appearance';
import type { MapScene } from '../services/MapScene';
import { mapLineStyles } from '../core/Appearance';
import { Localizer } from '../core/Localizer';
import { showNotice } from './Feedback';

@Component
export struct MapEnhancements {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require scene?: MapScene;
  @Require @Prop dark: boolean = false;
  @State nativeLines: string[] = [];

  aboutToAppear(): void {
    this.nativeLines = this.scene!.nativeLines;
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
    }.width('100%').padding({ top: 4, bottom: 4 })
  }

  build() {
    Column({ space: 12 }) {
      Column() {
        ForEach(mapLineStyles(this.dark), (line: IMapLineStyle, index: number) => {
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
