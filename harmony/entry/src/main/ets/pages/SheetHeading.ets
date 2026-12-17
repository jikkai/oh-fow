import { Localizer } from '../core/Localizer';

@Component
export struct SheetHeading {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require @Prop title: string = '';
  @Prop detail: string = '';
  close: () => void = () => {};

  build() {
    Row({ space: 10 }) {
      Column({ space: 2 }) {
        Text(this.title).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          .maxLines(1).minFontSize(15).maxFontSize(20)
        if (this.detail) {
          Text(this.detail).maxLines(1).minFontSize(11).maxFontSize(13).fontColor($r('app.color.muted'))
        }
      }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      Button({ type: ButtonType.Circle }) {
        SymbolGlyph($r('sys.symbol.xmark')).fontSize(14).fontWeight(FontWeight.Medium)
          .fontColor([$r('app.color.muted')])
      }.width(36).height(36).backgroundColor($r('app.color.canvas')).accessibilityText(this.l10n.t('关闭'))
      .responseRegion({ x: -4, y: -4, width: 44, height: 44 }).onClick(this.close)
    }.width('100%').padding({ left: 22, right: 16 }).height(60)
  }
}
