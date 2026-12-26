import { hilog } from '@kit.PerformanceAnalysisKit';
import { vibrator } from '@kit.SensorServiceKit';

export async function vibrate(event: 'start' | 'stop' | 'milestone', active: () => boolean = () => true): Promise<void> {
  const effectId = event === 'milestone' ? vibrator.HapticFeedback.EFFECT_SOFT :
    event === 'stop' ? vibrator.HapticFeedback.EFFECT_SHARP : vibrator.HapticFeedback.EFFECT_HARD;
  const supported = await vibrator.isSupportEffect(effectId);
  if (!active()) return;
  if (supported) {
    await vibrator.startVibration({ type: 'preset', effectId }, { usage: 'touch' });
  } else {
    await vibrator.startVibration({ type: 'time', duration: event === 'milestone' ? 18 : 40 }, { usage: 'touch' });
  }
}

// Starting two effects together makes the second one replace the first.
export class MilestoneHaptics {
  private pending = 0;
  private timer = -1;
  private playing = false;
  private generation = 0;

  enqueue(count: number): void {
    this.pending += count;
    if (!this.playing && this.timer === -1) this.next();
  }

  clear(): void {
    this.generation++;
    this.pending = 0;
    this.playing = false;
    clearTimeout(this.timer);
    this.timer = -1;
  }

  private next(): void {
    if (this.pending <= 0) return;
    this.pending--;
    this.playing = true;
    const generation = this.generation;
    vibrate('milestone', () => this.generation === generation).catch(() => {
      hilog.warn(0, 'Fow', 'Milestone haptics unavailable');
    }).finally(() => {
      if (this.generation !== generation) return;
      this.playing = false;
      this.timer = setTimeout(() => {
        this.timer = -1;
        this.next();
      }, 240);
    });
  }
}
