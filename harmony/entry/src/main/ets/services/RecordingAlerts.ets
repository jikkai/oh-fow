import type { common } from '@kit.AbilityKit';
import { wantAgent } from '@kit.AbilityKit';
import { notificationManager } from '@kit.NotificationKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const REMINDER_ID = 3701;

export async function allowAlerts(context: common.UIAbilityContext): Promise<boolean> {
  try {
    if (!await notificationManager.isNotificationEnabled()) {
      await notificationManager.requestEnableNotification(context);
    }
    return await notificationManager.isNotificationEnabled();
  } catch {
    return false;
  }
}

// A single, expiring notification, independent of the system location task.
// Serialize publish and cancel so a late post cannot survive a recovery.
export class RecordingAlerts {
  private generation = 0;
  private pending: Promise<void> = Promise.resolve();

  update(context: common.UIAbilityContext, title: string = '', text: string = ''): void {
    const generation = ++this.generation;
    this.pending = this.pending.then(async () => {
      if (generation !== this.generation) return;
      if (!title) {
        try { await notificationManager.cancel(REMINDER_ID); } catch { /* Already dismissed. */ }
        return;
      }
      if (!await notificationManager.isNotificationEnabled() || generation !== this.generation) return;
      const agent: wantAgent.WantAgentInfo = {
        wants: [{ bundleName: context.abilityInfo.bundleName, abilityName: 'EntryAbility' }],
        requestCode: REMINDER_ID
      };
      await notificationManager.publish({
        id: REMINDER_ID, tapDismissed: true, wantAgent: agent, autoDeletedTime: Date.now() + 60000,
        notificationSlotType: notificationManager.SlotType.SERVICE_INFORMATION,
        content: { notificationContentType: notificationManager.ContentType.NOTIFICATION_CONTENT_BASIC_TEXT,
          normal: { title, text } }
      });
    }).catch(() => hilog.warn(0, 'Fow', 'Recording notification unavailable'));
  }
}
