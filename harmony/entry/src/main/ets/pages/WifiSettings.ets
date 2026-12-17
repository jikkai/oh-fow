import type { IWifiRule } from '../core/WifiRule';
import { util } from '@kit.ArkTS';
import { Localizer } from '../core/Localizer';
import { usableSsid } from '../core/WifiRule';
import { currentWifi } from '../services/WifiMonitor';
import { showNotice } from './Feedback';

@Component
export struct WifiSettings {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require @Prop rule: IWifiRule = { enabled: false, networks: [] };
  @Require save: (rule: IWifiRule) => boolean = () => false;
  @State name: string = '';

  private add(name: string | undefined): void {
    if (!name) {
      showNotice(this.getUIContext(), name === undefined ? this.l10n.t('无法读取当前 Wi-Fi 名称，请手动输入。') : this.l10n.t('当前未连接 Wi-Fi。'));
      return;
    }
    if (!usableSsid(name) || new util.TextEncoder().encodeInto(name).length > 32) {
      showNotice(this.getUIContext(), this.l10n.t('请输入有效的 Wi-Fi 名称，最多 32 字节。'));
      return;
    }
    if (this.rule.networks.includes(name)) {
      showNotice(this.getUIContext(), this.l10n.t('这个 Wi-Fi 已在列表中。'));
      return;
    }
    if (this.save({ enabled: this.rule.enabled || !this.rule.networks.length, networks: this.rule.networks.concat([name]) })) {
      this.name = '';
    }
  }

  private remove(name: string): void {
    const remaining = this.rule.networks.filter((item: string) => item !== name);
    this.save({ enabled: this.rule.enabled && remaining.length > 0, networks: remaining });
  }

  build() {
    Column({ space: 14 }) {
      Row({ space: 12 }) {
        Text(this.l10n.t('连接时暂停记录')).layoutWeight(1).fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        Toggle({ type: ToggleType.Switch, isOn: this.rule.enabled }).selectedColor('#0061D9')
          .accessibilityText(this.l10n.t('连接指定 Wi-Fi 时暂停记录')).enabled(this.rule.networks.length > 0)
          .onChange((enabled: boolean) => {
            if (enabled !== this.rule.enabled) this.save({ enabled, networks: this.rule.networks });
          })
      }.width('100%').height(56).padding({ left: 16, right: 12 }).borderRadius(16).backgroundColor($r('app.color.surface'))
      Text(this.l10n.t('连接列表中的 Wi-Fi 时保存进度并暂停计时，离开 5 秒后继续。手动结束后不会自动开始。'))
        .fontSize(14).lineHeight(21).fontColor($r('app.color.muted')).padding({ left: 6, right: 6 }).width('100%')
      if (this.rule.networks.length) {
        Column() {
          ForEach(this.rule.networks, (name: string) => {
            Row({ space: 10 }) {
              Text(name).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1).maxLines(2)
              Button({ type: ButtonType.Circle }) {
                SymbolGlyph($r('sys.symbol.minus_circle')).fontSize(20).fontColor([$r('app.color.red')])
              }.height(44).width(44).backgroundColor(Color.Transparent).accessibilityText(this.l10n.t('移除 {0}', name))
              .onClick(() => this.remove(name))
            }.width('100%').constraintSize({ minHeight: 48 }).padding({ left: 16, right: 6 })
          }, (name: string) => name)
        }.width('100%').borderRadius(16).backgroundColor($r('app.color.surface'))
      }
      Column({ space: 8 }) {
        Button(this.l10n.t('添加当前 Wi-Fi')).fontSize(15).height(42).width('100%')
          .backgroundColor($r('app.color.soft')).fontColor($r('app.color.blue'))
          .onClick(() => this.add(currentWifi()))
        Row({ space: 8 }) {
          TextInput({ text: this.name, placeholder: this.l10n.t('手动输入 Wi-Fi 名称') }).layoutWeight(1).height(42)
            .fontSize(15).enableAutoFill(false).backgroundColor($r('app.color.canvas'))
            .onChange((name: string) => { this.name = name; }).onSubmit(() => this.add(this.name))
          Button(this.l10n.t('添加')).fontSize(15).height(42).enabled(!!this.name.trim())
            .backgroundColor('#0061D9').fontColor(Color.White).onClick(() => this.add(this.name))
        }.width('100%')
      }.padding(10).width('100%').backgroundColor($r('app.color.surface')).borderRadius(20)
      Text(this.l10n.t('按名称精确匹配，区分大小写。同名网络都会生效。'))
        .fontSize(14).lineHeight(21).fontColor($r('app.color.muted')).padding({ left: 6, right: 6 }).width('100%')
    }.width('100%')
  }
}
