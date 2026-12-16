import type { UIContext } from '@kit.ArkUI';

export function showNotice(ui: UIContext, message: string, bottom: number = 76): void {
  ui.getPromptAction().showToast({ message, bottom, duration: message.length > 18 ? 4000 : 2200 });
}

@Component
export struct ProgressNotice {
  @Require @Prop label: string = '';
  @State visible: boolean = false;
  private timer: number = -1;

  aboutToAppear(): void {
    // The action is locked immediately, but fast operations don't flash a spinner.
    this.timer = setTimeout(() => { this.visible = true; }, 220);
  }

  aboutToDisappear(): void {
    clearTimeout(this.timer);
  }

  build() {
    Stack() {
      if (this.visible) {
        Row({ space: 10 }) {
          LoadingProgress().width(21).height(21).color($r('app.color.blue'))
          Text(this.label).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            .flexShrink(1)
        }.padding({ left: 18, right: 18, top: 13, bottom: 13 })
        .constraintSize({ maxWidth: '86%' }).backgroundColor($r('app.color.surface')).borderRadius(24)
        .shadow({ radius: 24, color: '#30102340', offsetY: 4 }).accessibilityGroup(true)
      }
    }.width('100%').height('100%').hitTestBehavior(HitTestMode.None)
  }
}
