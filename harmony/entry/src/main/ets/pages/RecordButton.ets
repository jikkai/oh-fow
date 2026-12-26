import type { AnimatorResult } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { vibrator } from '@kit.SensorServiceKit';
import { Localizer } from '../core/Localizer';

const HOLD_MS = 650;

@Component
export struct RecordButton {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require @Prop @Watch('resetHold') running: boolean = false;
  @Require @Prop @Watch('resetHold') pending: boolean = false;
  @Require @Prop haptics: boolean = true;
  @Prop paused: boolean = false;
  @Require toggle: () => void = () => {};
  @Require confirmToggle: () => void = () => {};
  @Require hint: (text: string) => void = () => {};
  @State holding: boolean = false;
  @State progress: number = 0;
  private motion?: AnimatorResult;

  aboutToDisappear(): void {
    this.resetHold();
  }

  private resetHold(): void {
    this.holding = false;
    this.motion?.cancel();
    this.motion = undefined;
    this.progress = 0;
  }

  private beginHold(): void {
    if (this.pending || this.holding) return;
    this.holding = true;
    // The gesture alone commits the change. The ring only shows elapsed hold time.
    const motion = this.getUIContext().createAnimator({
      duration: HOLD_MS, easing: 'linear', delay: 0, fill: 'forwards', direction: 'normal',
      iterations: 1, begin: 0, end: 100
    });
    this.motion = motion;
    motion.onFrame = (value: number) => {
      if (this.motion === motion) this.progress = value;
    };
    motion.play();
  }

  private async vibrate(): Promise<void> {
    const effectId = this.running ? vibrator.HapticFeedback.EFFECT_SHARP : vibrator.HapticFeedback.EFFECT_HARD;
    if (await vibrator.isSupportEffect(effectId)) {
      await vibrator.startVibration({ type: 'preset', effectId }, { usage: 'touch' });
    } else {
      await vibrator.startVibration({ type: 'time', duration: 40 }, { usage: 'touch' });
    }
  }

  private discScale(): number {
    return (this.running ? 1 : 0.8) * (this.holding ? 0.84 : 1);
  }

  private label(): string {
    if (this.paused) return this.l10n.t('Wi-Fi 已暂停，长按结束本次记录');
    return this.running ? this.l10n.t('长按停止记录') : this.l10n.t('长按开始记录');
  }

  build() {
    Stack() {
      Progress({ value: this.progress, total: 100, type: ProgressType.Ring })
        .width(40).height(40).color('#FF3946')
        .backgroundColor(this.running && !this.holding ? '#3DF83645' : '#506F84A1')
        .style({ strokeWidth: this.holding ? 3 : 2, enableSmoothEffect: false })
        .scale({ x: this.holding ? 1.15 : 1, y: this.holding ? 1.15 : 1 })
        .animation({ duration: 150, curve: Curve.EaseOut })
      Stack() {
        if (this.paused) {
          Row({ space: 4 }) {
            Row().width(4).height(14).borderRadius(2).backgroundColor(Color.White)
            Row().width(4).height(14).borderRadius(2).backgroundColor(Color.White)
          }
        } else {
          Row().width(14).height(14).borderRadius(3.5).backgroundColor(Color.White)
            .scale({ x: this.running ? 1 : 0, y: this.running ? 1 : 0 })
            .opacity(this.running ? 1 : 0)
            .animation({ duration: 170, curve: Curve.EaseOut })
        }
      }.width(36).height(36).borderRadius(18)
      .linearGradient({ direction: GradientDirection.Bottom, colors: [['#FF5A51', 0], ['#ED223E', 1]] })
      .scale({ x: this.discScale(), y: this.discScale() })
      .animation({ duration: 160, curve: Curve.EaseOut })
    }.width(60).height(48).opacity(this.pending ? 0.55 : 1).accessibilityGroup(true)
    .accessibilityText(this.label())
    .accessibilityCustomActions([{ name: this.running ? this.l10n.t('结束记录') : this.l10n.t('开始记录'), onAction: this.confirmToggle }])
    .onTouch((event: TouchEvent) => {
      if (event.type === TouchType.Down && event.touches.length === 1) this.beginHold();
      else if (event.type !== TouchType.Move) this.resetHold();
    })
    .gesture(GestureGroup(GestureMode.Exclusive,
      LongPressGesture({ duration: HOLD_MS, repeat: false })
        .onActionCancel(() => this.resetHold())
        .onAction(() => {
          if (!this.holding || this.pending) return;
          this.resetHold();
          if (this.haptics) {
            this.vibrate().catch(() => hilog.warn(0, 'Fow', 'Record button haptics unavailable'));
          }
          this.toggle();
        }),
      TapGesture().onAction(() => { if (!this.pending) this.hint(this.label()); })))
  }
}
