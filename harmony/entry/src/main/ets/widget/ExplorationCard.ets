@Entry
@Component
struct ExplorationCard {
  @LocalStorageProp('wide') wide: boolean = false;
  @LocalStorageProp('rank') rank: string = '';
  @LocalStorageProp('progress') progress: number = 0;
  @LocalStorageProp('dailyLabel') dailyLabel: string = '';
  @LocalStorageProp('daily') daily: string = '';
  @LocalStorageProp('unit') unit: string = '';
  @LocalStorageProp('totalLabel') totalLabel: string = '';
  @LocalStorageProp('total') total: string = '';
  @LocalStorageProp('actionText') actionText: string = '';
  @LocalStorageProp('action') action: string = 'map';
  @LocalStorageProp('alert') alert: boolean = false;
  @LocalStorageProp('recording') recording: boolean = false;

  @Builder
  private figures() {
    Column() {
      Row({ space: 7 }) {
        Progress({ value: this.progress, total: 100, type: ProgressType.Ring })
          .width(22).height(22).style({ strokeWidth: 3.5 })
          .color($r('app.color.blue')).backgroundColor($r('app.color.widget_track'))
        Text(this.rank).fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
          .maxLines(1).minFontSize(10).maxFontSize(14).flexShrink(1)
      }.width('100%')
      Column({ space: 2 }) {
        Text(this.dailyLabel).fontColor($r('app.color.widget_label')).fontWeight(FontWeight.Medium)
          .minFontSize(10).maxFontSize(13).maxLines(1)
        Flex({ alignItems: ItemAlign.Baseline }) {
          Text(this.daily).fontColor($r('app.color.ink')).fontWeight(FontWeight.Bold)
            .minFontSize(12).maxFontSize(this.wide ? 33 : 28).maxLines(1).flexShrink(1)
          Text(this.unit).fontColor($r('app.color.widget_label')).fontWeight(FontWeight.Medium)
            .fontSize(this.wide ? 17 : 14).margin({ left: 4 }).maxLines(1).flexShrink(0)
        }.width('100%')
      }.alignItems(HorizontalAlign.Start).justifyContent(FlexAlign.Center).layoutWeight(1).width('100%')
      if (this.wide) {
        Column({ space: 1 }) {
          Text(this.totalLabel).fontColor($r('app.color.widget_label')).maxLines(1).fontSize(11)
          Text(this.total).fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
            .maxLines(1).minFontSize(10).maxFontSize(15)
        }.alignItems(HorizontalAlign.Start).justifyContent(FlexAlign.Center).width('95%').height(36)
      }
    }.height('100%').width(this.wide ? '61%' : '100%').alignItems(HorizontalAlign.Start)
  }

  @Builder
  private control() {
    Row({ space: 5 }) {
      if (this.action === 'record') {
        Stack() {
          Circle({ width: 16, height: 16 }).fill(Color.Transparent).stroke(Color.White).strokeWidth(1.5)
          Circle({ width: 8, height: 8 }).fill(Color.White)
        }.width(16).height(16)
      } else {
        Circle({ width: 8, height: 8 }).fill(this.alert ? $r('app.color.warning') :
          this.recording ? $r('app.color.widget_live') : $r('app.color.blue'))
      }
      Text(this.actionText).maxLines(2).maxFontSize(this.actionText.length > 12 ? 10 : 14).minFontSize(9).flexShrink(1)
        .textAlign(TextAlign.Center)
        .fontWeight(FontWeight.Medium).fontColor(this.action === 'record' ? Color.White :
          this.alert ? $r('app.color.warning') : this.recording ? $r('app.color.widget_live') : $r('app.color.blue'))
    }.height(36).width(this.wide ? '40%' : '100%').padding({ left: 6, right: 6 })
    .justifyContent(FlexAlign.Center).borderRadius(18)
    .backgroundColor(this.action === 'record' ? '#1264D4' : this.alert ? $r('app.color.amber') :
      this.recording ? $r('app.color.widget_live_surface') : $r('app.color.soft'))
    .accessibilityGroup(true).accessibilityText(this.actionText)
    .onClick(() => {
      postCardAction(this, { action: 'router', abilityName: 'EntryAbility', params: { fowAction: this.action } });
    })
  }

  build() {
    Stack({ alignContent: Alignment.TopEnd }) {
      Image($r('app.media.widget_globe')).height('100%').aspectRatio(1)
        .offset({ x: this.wide ? '6%' : '56%', y: '-24%' }).opacity(this.wide ? 0.63 : 0.28)
        .accessibilityLevel('no')
      if (this.rank) {
        Stack({ alignContent: Alignment.BottomEnd }) {
          Row() {
            this.figures()
          }.width('100%').height('100%').padding({ bottom: this.wide ? 0 : 36 })
          .onClick(() => {
            postCardAction(this, { action: 'router', abilityName: 'EntryAbility', params: { fowAction: 'explore' } });
          })
          this.control()
        }.width('100%').height('100%')
        .padding({ left: this.wide ? 20 : 14, right: 14, top: 12, bottom: 12 })
      } else {
        Text($r('app.string.open_exploration')).fontSize(15).fontColor($r('app.color.blue'))
          .width('100%').height('100%').textAlign(TextAlign.Center)
          .onClick(() => {
            postCardAction(this, { action: 'router', abilityName: 'EntryAbility' });
          })
      }
    }.width('100%').height('100%').clip(true)
    .linearGradient({ angle: 65, colors: [[$r('app.color.widget_start'), 0], [$r('app.color.widget_end'), 1]] })
  }
}
