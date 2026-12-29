import type { Configuration, Want } from '@kit.AbilityKit';
import { ConfigurationConstant, UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { deviceInfo } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

export default class EntryAbility extends UIAbility {
  onCreate(want: Want): void {
    this.handleWidget(want);
  }

  onNewWant(want: Want): void {
    this.handleWidget(want);
  }

  private handleWidget(want: Want): void {
    const action = want.parameters?.['fowAction'];
    if (action === 'record' || action === 'status' || action === 'explore') {
      AppStorage.setOrCreate('fowCardAction', action.toString());
    }
  }

  onConfigurationUpdate(config: Configuration): void {
    const language = config.locale?.toString() ?? config.language;
    if (language) AppStorage.setOrCreate('systemLanguage', language);
    if (config.colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_DARK ||
      config.colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_LIGHT) {
      AppStorage.setOrCreate('darkMode', config.colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_DARK);
    }
  }

  onForeground(): void {
    AppStorage.setOrCreate('foreground', true);
  }

  onBackground(): void {
    AppStorage.setOrCreate('foreground', false);
  }

  onWindowStageCreate(stage: window.WindowStage): void {
    this.onConfigurationUpdate(this.context.config);
    this.show(stage).catch((e: Error) => hilog.error(0, 'Fow', 'Window error %{public}s', e.message));
  }

  private async show(stage: window.WindowStage): Promise<void> {
    const win = await stage.getMainWindow();
    if (deviceInfo.deviceType === 'tablet') {
      try {
        await win.setPreferredOrientation(window.Orientation.AUTO_ROTATION_RESTRICTED);
      } catch {
        hilog.warn(0, 'Fow', 'Using system window orientation');
      }
    }
    await win.setWindowLayoutFullScreen(true);
    const update = (): void => {
      const system = win.getWindowAvoidArea(window.AvoidAreaType.TYPE_SYSTEM);
      const cutout = win.getWindowAvoidArea(window.AvoidAreaType.TYPE_CUTOUT);
      const indicator = win.getWindowAvoidArea(window.AvoidAreaType.TYPE_NAVIGATION_INDICATOR);
      AppStorage.setOrCreate('statusBarHeight', Math.max(system.topRect.height, cutout.topRect.height));
      AppStorage.setOrCreate('navigationHeight', Math.max(system.bottomRect.height, cutout.bottomRect.height, indicator.bottomRect.height));
      AppStorage.setOrCreate('safeLeft', Math.max(system.leftRect.width, cutout.leftRect.width, indicator.leftRect.width));
      AppStorage.setOrCreate('safeRight', Math.max(system.rightRect.width, cutout.rightRect.width, indicator.rightRect.width));
    };
    update();
    win.on('avoidAreaChange', update);
    await stage.loadContent('pages/Index');
  }
}
