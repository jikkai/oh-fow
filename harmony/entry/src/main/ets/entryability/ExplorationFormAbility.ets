import type { Want } from '@kit.AbilityKit';
import { FormExtensionAbility, formBindingData, formInfo, formProvider } from '@kit.FormKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { readCard } from '../services/CardUpdates';

export default class ExplorationFormAbility extends FormExtensionAbility {
  onAddForm(want: Want): formBindingData.FormBindingData {
    const id = want.parameters?.[formInfo.FormParam.IDENTITY_KEY]?.toString() ?? '';
    return readCard(this.context, Number(want.parameters?.[formInfo.FormParam.DIMENSION_KEY]), id);
  }

  onUpdateForm(formId: string): void {
    formProvider.getPublishedRunningFormInfoById(formId).then((form: formInfo.RunningFormInfo) =>
      formProvider.updateForm(formId, readCard(this.context, form.dimension, formId)))
      .catch(() => hilog.warn(0, 'Fow', 'Widget no longer available'));
  }

  onAcquireFormState(): formInfo.FormState {
    return formInfo.FormState.READY;
  }
}
