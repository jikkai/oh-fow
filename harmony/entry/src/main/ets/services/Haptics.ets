import type { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { vibrator } from '@kit.SensorServiceKit';

type RecordAction = 'start' | 'stop';
type Preview = 'start' | 'fix' | 'milestone';
type Pulse = RecordAction | Preview;

// A new request can replace the previous vibration. Leave a quiet interval
// even when a button press, a fix and a milestone occur in the same update.
export class RecordingHaptics {
  private action?: RecordAction;
  private previews: Preview[] = [];
  private milestones = 0;
  private fixes = 0;
  private timer = -1;
  private playing = false;
  private generation = 0;

  record(action: RecordAction): void {
    this.action = action;
    this.next();
  }

  // A preview must not replace a pending recovery tap or count as a milestone.
  preview(pulse: Preview, enabled: boolean): void {
    this.previews = this.previews.filter(item => item !== pulse);
    if (enabled) {
      this.previews.push(pulse);
      this.next();
    }
  }

  enqueue(count: number): void {
    this.milestones += count;
    this.next();
  }

  fix(recovered: boolean): void {
    this.fixes = recovered ? 2 : 1;
    this.next();
  }

  cancelFix(): void {
    this.fixes = 0;
  }

  cancelMilestones(): void {
    this.milestones = 0;
  }

  clear(): void {
    this.action = undefined;
    this.previews = [];
    this.fixes = 0;
    this.milestones = 0;
    this.generation++;
    this.playing = false;
    clearTimeout(this.timer);
    this.timer = -1;
  }

  private next(): void {
    if (this.playing || this.timer !== -1) return;
    let pulse: Pulse;
    if (this.action) {
      pulse = this.action;
      this.action = undefined;
    } else if (this.fixes > 0) {
      this.fixes--;
      pulse = 'fix';
    } else if (this.previews.length) {
      pulse = this.previews.shift()!;
    } else if (this.milestones > 0) {
      this.milestones--;
      pulse = 'milestone';
    } else return;
    this.play(pulse).catch((error: BusinessError) => {
      hilog.warn(0, 'Fow', 'Haptic %{public}s failed (%{public}d)', pulse, error.code);
    });
  }

  private async play(pulse: Pulse): Promise<void> {
    // Supported presets can last only 12–14 ms. Use a single sustained
    // pulse for each event so the feedback remains distinct while moving.
    const duration = pulse === 'start' ? 70 : pulse === 'stop' ? 100 : pulse === 'fix' ? 55 : 60;
    const generation = this.generation;
    this.playing = true;
    try {
      await vibrator.startVibration({ type: 'time', duration }, { usage: 'touch' });
    } finally {
      if (this.generation === generation) {
        this.playing = false;
        this.timer = setTimeout(() => {
          this.timer = -1;
          this.next();
        }, 240);
      }
    }
  }
}
