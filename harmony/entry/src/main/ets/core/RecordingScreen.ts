export interface IRecordingState {
  readonly running: boolean;
  readonly suspended: boolean;
}

export class RecordingScreen {
  private requested = false;
  private applying = false;
  private setKeepScreenOn: (on: boolean) => Promise<void>;
  private failed: (error: Error) => void;

  constructor(setKeepScreenOn: (on: boolean) => Promise<void>, failed: (error: Error) => void) {
    this.setKeepScreenOn = setKeepScreenOn;
    this.failed = failed;
  }

  update(enabled: boolean, foreground: boolean, recorder?: IRecordingState): void {
    const on = enabled && foreground && !!recorder && recorder.running && !recorder.suspended;
    if (on === this.requested) return;
    this.requested = on;
    if (!this.applying) this.apply().catch(this.failed);
  }

  private async apply(): Promise<void> {
    // A stop or pause can arrive while the window is still enabling keep-screen-on.
    this.applying = true;
    try {
      let retried = false;
      while (true) {
        const target = this.requested;
        try {
          await this.setKeepScreenOn(target);
        } catch (error) {
          if (target !== this.requested) continue;
          // Retry a failed release once, without waiting for another location fix.
          if (target || retried) throw error;
          retried = true;
          continue;
        }
        if (target === this.requested) return;
      }
    } finally {
      this.applying = false;
    }
  }
}
