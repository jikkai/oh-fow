import { WorkSchedulerExtensionAbility } from '@kit.BackgroundTasksKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { Backup } from '../services/Backup';
import { Storage } from '../services/Storage';

export default class BackupAbility extends WorkSchedulerExtensionAbility {
  onWorkStart(): void {
    this.run().catch(() => hilog.warn(0, 'Fow', 'Automatic backup deferred'));
  }

  private async run(): Promise<void> {
    const store = await Storage.open(this.context);
    try {
      for (const id of store.scheduledIds()) {
        try {
          const source = id === store.id ? store : store.forBackup(id);
          await new Backup(source).upload(false);
        } catch {
          hilog.warn(0, 'Fow', 'Database backup deferred');
        }
      }
    } finally {
      await store.close();
    }
  }
}
