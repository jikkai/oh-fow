import type { AnimatorResult } from '@kit.ArkUI';
import type { IRingProgress } from '../core/LevelProgress';
import { accessibility } from '@kit.AccessibilityKit';
import { formatLevelPercent } from '../core/Fog';
import { DOTS, turnFill } from '../core/LevelProgress';
import { Localizer } from '../core/Localizer';
import { numberText } from '../core/Numbers';

@Component
export struct LevelRing {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require @Prop @Watch('updateProgress') progress: IRingProgress = { mode: '本级放大', rank: 0, percent: 0, turns: 0 };
  detail: boolean = false;
  preview: boolean = false;
  private canvas = new CanvasRenderingContext2D(new RenderingContextSettings(true));
  private motion?: AnimatorResult;
  private displayed?: IRingProgress;

  aboutToDisappear(): void {
    this.stopMotion();
  }

  private stopMotion(): void {
    const motion = this.motion;
    this.motion = undefined;
    motion?.cancel();
  }

  private updateProgress(): void {
    if (!this.canvas.width) return;
    const current = this.progress;
    const from = this.displayed;
    this.stopMotion();
    // Animate unwrapped progress so a new turn always moves forward. Never
    // replay past turns when loading a library, restoring or changing styles.
    if (!from || current.mode !== from.mode || current.rank !== from.rank ||
      current.turns - from.turns < 0.003 || current.turns - from.turns >= 1 ||
      accessibility.isAnimationReduceEnabledSync()) {
      this.paint(current);
      return;
    }
    const motion = this.getUIContext().createAnimator({
      duration: 240, easing: 'ease-out', delay: 0, fill: 'forwards', direction: 'normal',
      iterations: 1, begin: 0, end: 1
    });
    this.motion = motion;
    motion.onFrame = (value: number) => {
      if (this.motion !== motion) return;
      this.paint({ mode: current.mode, rank: current.rank,
        percent: from.percent + (current.percent - from.percent) * value,
        turns: from.turns + (current.turns - from.turns) * value });
    };
    motion.onFinish = () => {
      if (this.motion !== motion) return;
      this.motion = undefined;
      this.paint(current);
    };
    motion.play();
  }

  private arc(radius: number, width: number, fraction: number, track: string, color: string): void {
    const ctx = this.canvas;
    const center = ctx.width / 2;
    const start = -Math.PI / 2;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.strokeStyle = track;
    ctx.globalAlpha = 0.2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (fraction <= 0) return;
    const end = start + Math.PI * 2 * fraction;
    ctx.beginPath();
    ctx.arc(center, center, radius, start, end);
    ctx.strokeStyle = color;
    ctx.stroke();
    if (fraction >= 1) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(center + radius * Math.cos(end), center + radius * Math.sin(end), width * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }

  private paint(progress: IRingProgress): void {
    this.displayed = progress;
    const ctx = this.canvas;
    const center = ctx.width / 2;
    const outer = center - (this.detail ? 3.7 : 2);
    const inner = center - (this.detail ? 12.5 : 6.4);
    const dots = progress.mode === '本次点阵';
    ctx.clearRect(0, 0, ctx.width, ctx.height);
    ctx.lineCap = 'round';
    this.arc(dots ? inner : outer, this.detail ? (dots ? 4.8 : 5.8) : (dots ? 2.3 : 2.8),
      progress.percent / 100, '#7D9DC5', '#176FED');
    if (progress.mode === '仅等级') return;
    const fill = turnFill(progress.turns, progress.mode);
    if (!dots) {
      this.arc(inner, this.detail ? 4.9 : 2.35, fill, '#D5A54A', '#FFB515');
      return;
    }

    // Grow the active dot by area, so even one new cell is visible.
    const radius = this.detail ? 3.4 : 1.85;
    for (let i = 0; i < DOTS; i++) {
      const angle = i * Math.PI * 2 / DOTS - Math.PI / 2;
      const x = center + outer * Math.cos(angle);
      const y = center + outer * Math.sin(angle);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#7D9DC5';
      ctx.globalAlpha = 0.32;
      ctx.fill();
      ctx.globalAlpha = 1;
      const amount = Math.min(1, fill * DOTS - i);
      if (amount <= 0) continue;
      ctx.beginPath();
      ctx.arc(x, y, radius * Math.sqrt(amount), 0, Math.PI * 2);
      ctx.fillStyle = '#FFB515';
      ctx.fill();
    }
  }

  private title(): string {
    if (this.preview) return 'Lv.';
    return this.detail ? formatLevelPercent(this.progress.percent, this.l10n.locale) : numberText(this.progress.rank, this.l10n.locale);
  }

  build() {
    Stack() {
      Canvas(this.canvas).width('100%').height('100%').hitTestBehavior(HitTestMode.None)
        .onReady(() => this.updateProgress())
      Text(this.title()).maxLines(1).minFontSize(this.detail ? 10 : 7).maxFontSize(this.detail ? 14 : 11.5)
        .width(this.detail ? 51 : 23).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        .textAlign(TextAlign.Center)
    }.width(this.detail ? 86 : 40).height(this.detail ? 86 : 40)
      .accessibilityGroup(true).accessibilityText(this.l10n.t(this.detail ? '本级进度 {0}' : '等级 {0}', this.title()))
  }
}
