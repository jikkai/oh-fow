import type { common } from '@kit.AbilityKit';
import type { ICardSnapshot } from '../core/ExplorationCard';
import type { Localizer } from '../core/Localizer';
import type { HealthStatus } from '../core/RecordingHealth';
import type { Storage } from './Storage';
import { util } from '@kit.ArkTS';
import { fileIo as fs } from '@kit.CoreFileKit';
import { formBindingData, formInfo, formProvider } from '@kit.FormKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { dayKey } from '../core/Dav';
import { cardView, liveRecording } from '../core/ExplorationCard';

const FILE = '/exploration-card.json';

// If the OS terminates the recorder without a final callback, ask the
// launcher to recheck the timestamp instead of showing a healthy session
// until midnight. Idle widgets need only the scheduled daily refresh.
function watchRecording(id: string, data: ICardSnapshot): void {
  if (!id || !liveRecording(data, Date.now())) return;
  try {
    formProvider.setFormNextRefreshTime(id, 5).catch(() => {
      hilog.warn(0, 'Fow', 'Cannot schedule a widget refresh');
    });
  } catch { /* The manager can show a preview before allocating an ID. */ }
}

export function readCard(context: common.Context, dimension: number, id: string): formBindingData.FormBindingData {
  try {
    const snapshot = JSON.parse(fs.readTextSync(context.filesDir + FILE)) as ICardSnapshot;
    watchRecording(id, snapshot);
    return formBindingData.createFormBindingData(cardView(snapshot,
      dimension === formInfo.FormDimension.Dimension_2_4, Date.now()));
  } catch {
    // The launcher may request the widget before the app has run.
    return formBindingData.createFormBindingData({});
  }
}

export function openCards(context: common.UIAbilityContext): void {
  formProvider.openFormManager({
    bundleName: context.abilityInfo.bundleName, abilityName: 'ExplorationFormAbility',
    parameters: {
      'ohos.extra.param.key.form_dimension': formInfo.FormDimension.Dimension_2_2,
      'ohos.extra.param.key.form_name': 'Exploration',
      'ohos.extra.param.key.module_name': 'entry'
    }
  });
}

export class CardUpdates {
  private last?: ICardSnapshot;
  private library = '';
  private updating = false;
  private queued = false;
  private watching = false;

  // Refresh transitions immediately, coalesce new cells and avoid any
  // filesystem or launcher work on ordinary location and clock ticks.
  refresh(context: common.Context, store: Storage, status: HealthStatus, l10n: Localizer): void {
    const now = Date.now();
    const last = this.last;
    if (last && this.library === store.id && last.status === status &&
      last.locale === l10n.locale && last.units === l10n.units.system && now >= last.updated &&
      dayKey(last.updated) === dayKey(now) &&
      (status === '未记录' ? store.area === last.area && store.today === last.today : now - last.updated < 60000)) return;
    const snapshot: ICardSnapshot = {
      area: store.area, today: store.today, status, updated: now, locale: l10n.locale, units: l10n.units.system
    };
    const path = context.filesDir + FILE;
    try {
      const file = fs.openSync(path + '.tmp', fs.OpenMode.WRITE_ONLY | fs.OpenMode.CREATE | fs.OpenMode.TRUNC);
      try {
        const bytes = new util.TextEncoder().encodeInto(JSON.stringify(snapshot));
        if (fs.writeSync(file.fd, bytes.buffer) !== bytes.length) throw new Error('Incomplete widget snapshot');
      } finally {
        fs.closeSync(file);
      }
      fs.renameSync(path + '.tmp', path);
    } catch {
      hilog.warn(0, 'Fow', 'Cannot refresh widget data');
      return;
    }
    this.last = snapshot;
    this.library = store.id;
    this.queued = true;
    if (!this.updating) this.publish().catch(() => hilog.warn(0, 'Fow', 'Cannot update widgets'));
  }

  private async publish(): Promise<void> {
    this.updating = true;
    try {
      while (this.queued && this.last) {
        this.queued = false;
        const snapshot = this.last;
        const forms = await formProvider.getPublishedRunningFormInfos();
        for (const form of forms) {
          if (this.queued) break;
          if (form.formName !== 'Exploration') continue;
          if (!this.watching) watchRecording(form.formId, snapshot);
          const data = cardView(snapshot, form.dimension === formInfo.FormDimension.Dimension_2_4, Date.now());
          try {
            await formProvider.updateForm(form.formId, formBindingData.createFormBindingData(data));
          } catch { /* Removed while updating. */ }
        }
        if (!this.queued) this.watching = liveRecording(snapshot, Date.now());
      }
    } finally {
      this.updating = false;
    }
  }
}
