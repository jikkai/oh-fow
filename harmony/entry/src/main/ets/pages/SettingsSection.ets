@Component
export struct SettingsSection {
  @Require @Prop title: string = '';
  @BuilderParam content: () => void;

  build() {
    Column({ space: 7 }) {
      Text(this.title).fontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.muted'))
        .width('100%').padding({ left: 14, right: 14 })
      Column() {
        this.content()
      }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
    }.width('100%')
  }
}
