import type { common } from '@kit.AbilityKit';
import type { RingMode } from '../core/LevelProgress';
import type { IRecordingResult } from '../services/Recorder';
import type { Storage } from '../services/Storage';
import { MapComponent } from '@kit.MapKit';
import { SessionFrame } from '../core/Comparison';
import { duration, formatLevelPercent, level } from '../core/Fog';
import { ringProgress } from '../core/LevelProgress';
import { Localizer } from '../core/Localizer';
import { numberText, percentText } from '../core/Numbers';
import { MapScene } from '../services/MapScene';
import { LevelRing } from './LevelRing';
import { SheetHeading } from './SheetHeading';

@Component
export struct SessionSummary {
  @StorageProp('fowLanguage') @Watch('languageChanged') l10n: Localizer = new Localizer();
  @Require result?: IRecordingResult;
  @Require store?: Storage;
  @Require @Prop @Watch('colors') dark: boolean = false;
  @Require ringMode: RingMode = '仅等级';
  @Require close: () => void = () => {};
  @State mapStatus: string = '';
  private scene?: MapScene;

  aboutToAppear(): void {
    const footprint = this.result!.footprint;
    if (!footprint.size) return;
    const frame = new SessionFrame(footprint);
    if (!frame.view()) return;
    const context = this.getUIContext().getHostContext() as common.UIAbilityContext;
    this.scene = new MapScene(context, this.store!, 0, this.dark, this.l10n.locale,
      (status: string) => { this.mapStatus = status; }, () => {}, () => {}, () => {}, frame);
  }

  aboutToDisappear(): void {
    this.scene?.destroy();
    this.scene = undefined;
  }

  private languageChanged(): void {
    this.scene?.setLanguage(this.l10n.locale);
  }

  private colors(): void {
    this.scene?.setDark(this.dark);
  }

  private quality(): string {
    const session = this.result!.session;
    const details: string[] = [];
    if (session.samples && session.accepted !== undefined) {
      details.push(this.l10n.t('有效率') + ' ' + percentText(session.accepted * 100 / session.samples, this.l10n.locale, 1));
    }
    if (session.breaks) details.push(this.l10n.t('断轨次数') + ' ' + numberText(session.breaks, this.l10n.locale));
    return details.join('  ·  ');
  }

  private gain(): string {
    const area = this.result!.session.gained;
    if (area <= 0) return this.l10n.units.smallArea(0);
    return area < 1000 ? '+' + this.l10n.units.smallArea(area, area < 1 ? 2 : 1) : this.l10n.units.difference(area);
  }

  private progress(): string {
    const current = level(this.result!.area);
    const session = this.result!.session;
    const previous = session.startRank ?? level(Math.max(0, this.result!.area - session.gained)).rank;
    return previous < current.rank ? 'Lv. ' + numberText(previous, this.l10n.locale) + ' → ' +
      numberText(current.rank, this.l10n.locale) : this.l10n.t('本级进度 {0}', formatLevelPercent(current.percent, this.l10n.locale));
  }

  @Builder
  private map() {
    Stack({ alignContent: Alignment.TopEnd }) {
      MapComponent({ mapOptions: this.scene!.options, mapCallback: this.scene!.ready })
        .width('100%').height('100%')
        .onSizeChange((_: SizeOptions, size: SizeOptions) =>
          this.scene?.fitSession(Number(size.width), Number(size.height)))
      Button({ type: ButtonType.Circle }) {
        SymbolGlyph($r('sys.symbol.scope')).fontSize(19).fontColor([$r('app.color.blue')])
      }.width(38).height(38).backgroundColor($r('app.color.surface')).margin(10)
      .shadow({ radius: 6, color: '#22111F32', offsetY: 1 })
      .accessibilityText(this.l10n.t('全览本次新增区域')).onClick(() => this.scene?.fitSession())
    }.height(216).width('100%').clip(true).borderRadius(18).backgroundColor($r('app.color.canvas'))
    if (this.mapStatus) {
      Text(this.l10n.t(this.mapStatus)).fontSize(13).fontColor($r('app.color.warning')).width('100%')
    }
  }

  @Builder
  private metrics() {
    Row({ space: 16 }) {
      Column({ space: 4 }) {
        Row({ space: 6 }) {
          if (this.scene) {
            Circle({ width: 9, height: 9 }).fill('#FFB515')
          }
          Text(this.l10n.t('新增面积')).fontSize(14).fontColor($r('app.color.muted'))
        }
        Text(this.gain()).minFontSize(14).maxFontSize(28).maxLines(1)
          .fontColor($r('app.color.ink')).fontWeight(FontWeight.Bold)
      }.layoutWeight(1.3).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
      Column({ space: 4 }) {
        Text(this.l10n.t('记录时长')).fontSize(14).fontColor($r('app.color.muted'))
        Text(duration(this.result!.session.elapsed)).minFontSize(14).maxFontSize(25).maxLines(1)
          .fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
      }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
    }.width('100%').alignItems(VerticalAlign.Top)
  }

  build() {
    Scroll() {
      Column() {
        SheetHeading({ title: this.l10n.t('本次探索'), detail: this.quality(), close: this.close })
        Column({ space: 16 }) {
          if (this.scene) {
            this.map()
          } else if (!this.result!.session.gained) {
            Text(this.l10n.t(this.result!.session.lastFix ? '本次经过的区域已探索。' : '本次未获得有效定位。'))
              .fontSize(15).fontColor($r('app.color.muted')).width('100%')
          }
          this.metrics()
          Divider().color($r('app.color.separator'))
          Row({ space: 12 }) {
            LevelRing({ progress: ringProgress(this.result!.area, this.result!.session, this.ringMode) })
            Column({ space: 3 }) {
              Text(this.progress()).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
                .maxLines(1).minFontSize(13).maxFontSize(16)
              Text(this.l10n.t('再探索 {0} 升至 {1} 级', this.l10n.units.remaining(level(this.result!.area).remaining),
                level(this.result!.area).rank + 1)).fontSize(13).fontColor($r('app.color.muted'))
            }.alignItems(HorizontalAlign.Start).layoutWeight(1)
          }.width('100%').accessibilityGroup(true)
        }.width('100%').padding({ left: 20, right: 20, top: 6, bottom: 20 })
      }.width('100%').constraintSize({ maxWidth: 540 })
    }.width('100%')
  }
}
