import type { common } from '@kit.AbilityKit';
import type { IFile, SnapshotFormat } from '../core/Archive';
import type { IAccount } from '../core/Dav';
import type { IHistorySelection } from '../core/Timeline';
import type { ICheckpoint, IRestore, Storage } from '../services/Storage';
import { snapshotDirectory } from '../core/Dav';
import { areaText, changeText, level } from '../core/Fog';
import { Localizer } from '../core/Localizer';
import { numberText } from '../core/Numbers';
import { shotDate, shotTime, Timeline } from '../core/Timeline';
import { Backup, clientFor } from '../services/Backup';
import { CredentialError } from '../services/WebDavCredentials';
import { showNotice } from './Feedback';
import { SheetHeading } from './SheetHeading';

export const VAULT_PAGES: string[] = ['存档与备份', '本机快照', 'WebDAV', '连接 WebDAV', '备份历史', '恢复预览', '导入轨迹', '导出 VRSS'];

@Observed
export class VaultState {
  connected = false;
  credentials: 'checking' | 'ready' | 'missing' | 'unavailable' = 'checking';
  daily = false;
  wifi = true;
  last = '';
  error = '';
  dirty = false;
  busy = '';
  updated = '';
  files: ICheckpoint[] = [];
  plan?: IRestore;

  refresh(store: Storage): void {
    if (this.plan && this.plan.database !== store.id) this.plan = undefined;
    this.connected = store.value('connected') === '1';
    this.daily = store.value('daily') === '1';
    this.wifi = store.value('wifi') !== '0';
    this.error = store.value('backupError');
    this.last = store.value('lastTime');
    this.dirty = store.blocks.size > 0 && store.value('backedUp') !== String(store.revision);
    this.updated = store.value('updated');
    this.files = store.files();
  }
}

@Component
export struct Vault {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  pageName: string = '';
  paths: NavPathStack = new NavPathStack();
  @Require currentStore?: () => Storage;
  @ObjectLink state: VaultState;
  @Prop database: string;
  @Prop area: number;
  restored: (plan: IRestore) => void = () => {};
  compare: (selection: IHistorySelection) => void = () => {};
  @State endpoint: string = '';
  @State username: string = '';
  @State password: string = '';
  @State directory: string = '';
  @State snapshotDirectory: string = '';
  @State replace: boolean = false;
  @State history: IFile[] | undefined = undefined;
  @State actionsOpen: boolean = false;
  @State chosen?: IFile = undefined;
  @State hasPrevious: boolean = false;
  @StorageLink('navigationHeight') bottom: number = 0;
  private historyBackup?: Backup;
  private historyTarget: string = '';
  private historyDirectory: string = '';
  private ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;

  // The overview stays mounted while the user chooses another database.
  private store(): Storage {
    return this.currentStore!();
  }

  private timestamp(time: number): string {
    return time ? new Date(time).toLocaleDateString(this.l10n.locale) + '  ' + shotTime(time) : this.l10n.t('暂无');
  }

  private backup(): Backup {
    return new Backup(this.store());
  }

  aboutToAppear(): void {
    this.state.refresh(this.store());
    if (this.pageName === '备份历史') this.list();
    if (this.state.connected && (this.pageName === '存档与备份' || this.pageName === 'WebDAV')) {
      this.checkCredentials();
    }
    if (this.pageName === '连接 WebDAV' && this.state.connected && this.state.credentials === 'ready') {
      this.task(this.l10n.t('正在读取连接'), async () => {
        const account = await this.backup().account();
        this.endpoint = account.endpoint;
        this.username = account.username;
        this.directory = account.directory;
      });
    }
  }

  private checkCredentials(): void {
    const state = this.state;
    state.credentials = 'checking';
    this.backup().account().then((account: IAccount) => {
      if (this.pageName === 'WebDAV') {
        this.snapshotDirectory = clientFor(account, this.store().remoteName).directory;
        if (state.error) this.toast(this.l10n.error(state.error, '备份失败，请稍后重试。'));
      }
      state.credentials = 'ready';
    }).catch((error: Error) => {
      state.credentials = error instanceof CredentialError && error.reconnect ? 'missing' : 'unavailable';
      if (this.pageName === 'WebDAV') this.toast(this.l10n.error(error.message, '无法读取凭据'));
    });
  }

  aboutToDisappear(): void {
    this.historyBackup = undefined;
    if (this.pageName === '恢复预览' || this.pageName === '导入轨迹') this.state.plan = undefined;
    this.password = '';
  }

  private open(name: string): void {
    this.paths.pushPath({ name });
  }

  private toast(text: string): void {
    showNotice(this.getUIContext(), text);
  }

  private confirm(title: string, message: string, yes: string, action: () => void): void {
    this.getUIContext().showAlertDialog({
      title, message, primaryButton: { value: this.l10n.t('取消'), action: () => {} },
      secondaryButton: { value: yes, action }
    });
  }

  private task(label: string, run: () => Promise<void>): void {
    if (this.state.busy) return;
    this.state.busy = label;
    run().catch((e: Error) => {
      if (e instanceof CredentialError) this.state.credentials = e.reconnect ? 'missing' : 'unavailable';
      this.toast(this.l10n.error(e.message, '操作未完成，请检查文件、存储空间或网络后重试。'));
    }).finally(() => {
      this.state.busy = '';
      this.state.refresh(this.store());
    }).catch(() => this.toast(this.l10n.t('无法刷新本机存档状态。')));
  }

  private inspect(file?: ICheckpoint, remote?: IFile): void {
    this.task(remote ? this.l10n.t('正在下载快照') : this.l10n.t('正在校验存档'), async () => {
      const store = this.store();
      if (store.session.active) throw new Error('请先结束记录，再恢复存档。');
      let plan: IRestore | undefined;
      if (remote) {
        const backup = this.historyBackup;
        if (!backup) return;
        plan = await backup.inspect(remote.name, () => { this.state.busy = this.l10n.t('正在校验并比对地图'); });
        if (backup !== this.historyBackup || plan.database !== store.id) return;
      } else {
        plan = await store.select(this.ctx, file);
      }
      if (!plan || store !== this.store()) return;
      this.state.plan = plan;
      this.open('恢复预览');
      if (!plan.diff.added && !plan.diff.removed) this.toast(this.l10n.t('存档与本机的探索区域完全一致。'));
      else if (!plan.diff.added) this.toast(this.l10n.t('当前存档没有可合并的新增区域。'));
    });
  }

  private importTrack(): void {
    this.task(this.l10n.t('正在读取轨迹'), async () => {
      if (this.store().session.active) throw new Error('请先结束记录，再导入轨迹。');
      const plan = await this.store().selectTrack(this.ctx);
      if (!plan) return;
      this.state.plan = plan;
      this.open('导入轨迹');
      if (!plan.diff.added) this.toast(this.l10n.t('这条轨迹已全部探索。'));
    });
  }

  private restore(): void {
    const plan = this.state.plan!;
    const apply = (): void => this.task(this.l10n.t('正在保存探索数据'), async () => {
      const previous = level(this.store().area).rank;
      this.store().restore(plan, this.replace);
      const rank = level(this.store().area).rank;
      this.restored(plan);
      this.paths.clear();
      const status = this.replace ? this.l10n.t('已替换本机数据') : this.l10n.t('已合并新增区域');
      this.toast(rank > previous ? this.l10n.t('{0}，已升至 {1} 级', status, rank) : status);
    });
    if (this.replace) {
      const impact = plan.diff.removed > 0 ? this.l10n.t('本机独有的 {0} 将从地图消失。', changeText(plan.diff.removed, this.l10n.locale)) + '\n' : '';
      this.confirm(this.l10n.t('替换「{0}」的探索数据？', this.database), impact + this.l10n.t('替换前会为已有数据创建本机快照。'), this.l10n.t('确认替换'), apply);
    } else apply();
  }

  private exportData(format: SnapshotFormat, file?: ICheckpoint, chooseTemplate: boolean = false): void {
    this.task(this.l10n.t('正在导出 {0}', format), async () => {
      if (await this.store().exportFile(this.ctx, format, file, chooseTemplate)) this.toast(this.l10n.t('已导出 {0}', format));
    });
  }

  private account(): IAccount {
    return { endpoint: this.endpoint.trim(), username: this.username.trim(),
      password: this.password, directory: this.directory.trim() };
  }

  private verify(create: boolean = false): void {
    const account = this.account();
    this.task(this.l10n.t('正在测试读写权限'), async () => {
      const client = clientFor(account, this.store().remoteName);
      if (await client.test(create)) {
        const change = await this.backup().connectionChange(account);
        const destination = this.l10n.t('快照将保存到 {0}，同名文件会被覆盖。', client.directory);
        if (change === 'unknown') {
          this.getUIContext().showAlertDialog({
            title: this.l10n.t('仍在使用原备份位置？'),
            message: this.l10n.t('无法核对旧凭据。') + '\n' + destination + '\n' + this.l10n.t('仅当服务器、账号和目录都与原来相同时，才保留各库的进度和自动备份。更换位置会重置进度并关闭自动备份。'),
            buttons: [
              { value: this.l10n.t('原位置，保留设置'), action: () => this.connect(account, true) },
              { value: this.l10n.t('新位置，重置设置'), action: () => this.connect(account, false) },
              { value: this.l10n.t('取消'), action: () => {} }
            ]
          });
          return;
        }
        const impact = change === 'changed' ? this.l10n.t('更换位置会重置各库的备份进度并关闭自动备份，远端快照保留。') :
          change === 'same' ? this.l10n.t('各库的备份进度和自动备份设置将保留。') : '';
        this.confirm(change === 'changed' ? this.l10n.t('更换 WebDAV 位置？') : this.l10n.t('保存 WebDAV 连接？'), destination + (impact ? '\n' + impact : ''),
          this.l10n.t('保存连接'), () => this.connect(account, change === 'same'));
      } else {
        this.confirm(this.l10n.t('创建快照目录？'), this.l10n.t('{0} 尚不存在，是否创建并测试读写权限？', client.directory), this.l10n.t('创建并测试'), () => this.verify(true));
      }
    });
  }

  private connect(account: IAccount, keep: boolean): void {
    this.task(this.l10n.t('正在保存连接'), async () => {
      const scheduled = await this.backup().configure(account, keep);
      this.password = '';
      this.state.credentials = 'ready';
      this.paths.popToName('存档与备份');
      this.toast(scheduled ? this.l10n.t('已连接 WebDAV') : this.l10n.t('已连接 WebDAV，定时任务未能恢复，请重新开启自动备份。'));
    });
  }

  private disconnect(): void {
    this.confirm(this.l10n.t('断开 WebDAV？'), this.l10n.t('将移除共用凭据并关闭所有数据库的自动备份。服务器上的快照会保留。'), this.l10n.t('断开连接'), () => {
      this.task(this.l10n.t('正在断开'), async () => {
        await this.backup().configure();
        this.paths.pop();
      });
    });
  }

  private list(): void {
    this.task(this.l10n.t('正在读取备份历史'), async () => {
      this.historyBackup = this.backup();
      this.history = await this.historyBackup.history();
      this.historyTarget = this.store().value('davTarget');
      this.historyDirectory = this.store().remoteName;
    });
  }

  private historyActions(file: IFile): void {
    if (this.state.busy || !this.history) return;
    this.chosen = file;
    this.hasPrevious = new Timeline(this.history).files.findIndex(item => item.name === file.name) > 0;
    this.actionsOpen = true;
  }

  private openComparison(current: boolean): void {
    if (this.history && this.chosen) {
      this.compare({ files: this.history, name: this.chosen.name, current,
        target: this.historyTarget, directory: this.historyDirectory });
    }
  }

  @Builder
  private historyAction(icon: Resource, label: string, action: () => void) {
    Button({ type: ButtonType.Normal }) {
      Row({ space: 14 }) {
        SymbolGlyph(icon).fontSize(18).fontColor([$r('app.color.blue')])
        Text(label).fontSize(16).fontColor($r('app.color.ink')).layoutWeight(1)
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.muted')])
      }.width('100%')
    }.width('100%').height(52).padding({ left: 22, right: 22 }).backgroundColor(Color.Transparent)
    .accessibilityText(label).onClick(() => {
      this.actionsOpen = false;
      action();
    })
  }

  @Builder
  private snapshotActions() {
    Column() {
      if (this.chosen) {
        SheetHeading({
          title: this.chosen.time ? shotDate(this.chosen.time, this.l10n, true) : this.l10n.t('备份快照'),
          detail: shotTime(this.chosen.time, true),
          close: () => { this.actionsOpen = false; }
        })
        Text(this.chosen.name).width('100%').maxLines(2).fontSize(13).fontColor($r('app.color.muted'))
          .padding({ left: 22, right: 22, bottom: 10 }).textOverflow({ overflow: TextOverflow.Ellipsis })
        if (this.hasPrevious) {
          this.historyAction($r('sys.symbol.arrow_left_arrow_right'), this.l10n.t('与上一份快照对比'), () => this.openComparison(false))
        }
        this.historyAction($r('sys.symbol.map'), this.l10n.t('与当前地图对比'), () => this.openComparison(true))
        Divider().color($r('app.color.separator')).width('90%')
        this.historyAction($r('sys.symbol.clock_arrow_2_circlepath'), this.l10n.t('查看恢复预览'), () => this.inspect(undefined, this.chosen))
      }
    }.width('100%').padding({ bottom: this.getUIContext().px2vp(this.bottom) + 8 })
  }

  private upload(): void {
    this.task(this.l10n.t('正在上传并回读校验'), async () => {
      if (await this.backup().upload(true)) this.toast(this.l10n.t('已备份并校验 FWSS'));
    });
  }

  @Builder
  private item(label: string, value: string | (() => string) = '', action?: () => void) {
    Row({ space: 8 }) {
      Text(label).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
      if (value) {
        Text(typeof value === 'string' ? value : value()).fontSize(14).fontColor($r('app.color.muted'))
          .constraintSize({ maxWidth: '60%' })
      }
      if (action) {
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.muted')])
      }
    }.width('100%').constraintSize({ minHeight: 48 }).padding({ left: 16, right: 14, top: 10, bottom: 10 })
    .backgroundColor($r('app.color.surface')).accessibilityGroup(true).onClick(() => { if (action) action(); })
  }

  @Builder
  private action(label: string | (() => string), click: () => void, enabled: () => boolean = () => true) {
    Button(typeof label === 'string' ? label : label()).height(44).width('100%').fontSize(16).fontWeight(FontWeight.Medium)
      .backgroundColor('#0061D9').fontColor(Color.White).enabled(enabled()).onClick(click)
  }

  @Builder
  private hint(text: string) {
    Text(text).fontSize(13).lineHeight(19).width('100%')
      .padding({ left: 6, right: 6 }).fontColor($r('app.color.muted'))
  }

  private backupLabel(): string {
    if (this.state.credentials === 'checking') return this.l10n.t('检查凭据中');
    if (this.state.credentials === 'missing') return this.l10n.t('重新连接');
    if (this.state.credentials === 'unavailable') return this.l10n.t('重试读取');
    return this.state.error ? this.l10n.t('重试备份') : this.state.dirty ? this.l10n.t('备份新进度') : this.l10n.t('立即备份');
  }

  private canBackup(): boolean {
    return this.state.credentials === 'ready' ? this.area > 0 : this.state.credentials !== 'checking';
  }

  private backupAction(): void {
    if (this.state.credentials === 'missing') this.open('连接 WebDAV');
    else if (this.state.credentials === 'unavailable') this.checkCredentials();
    else if (this.state.credentials === 'ready') this.upload();
  }

  private backupStatus(): string {
    if (this.state.credentials === 'missing') return this.l10n.t('凭据缺失');
    if (this.state.credentials === 'unavailable') return this.l10n.t('无法读取凭据');
    if (this.state.credentials === 'checking') return '';
    return this.state.daily ? this.l10n.t('每日自动') : this.l10n.t('手动');
  }

  @Builder
  private databaseSelector() {
    Row({ space: 12 }) {
      SymbolGlyph($r('sys.symbol.externaldrive')).fontSize(28).fontColor([$r('app.color.blue')])
        .accessibilityLevel('no')
      Column({ space: 3 }) {
        Text(this.database).fontSize(20).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
          .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
        Text(areaText(this.area, this.l10n.locale)).fontSize(14).fontColor($r('app.color.muted'))
      }.alignItems(HorizontalAlign.Start).layoutWeight(1)
      Row({ space: 5 }) {
        SymbolGlyph($r('sys.symbol.arrow_left_arrow_right')).fontSize(15).fontColor([$r('app.color.blue')])
        Text(this.l10n.t('切换数据库')).fontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
      }.padding({ left: 13, right: 13 }).height(36).backgroundColor($r('app.color.soft')).borderRadius(18)
    }.width('100%').padding({ top: 2, bottom: 4, left: 6, right: 2 })
    .accessibilityGroup(true).accessibilityText(this.l10n.t('当前数据库，{0}，{1}', this.database, areaText(this.area, this.l10n.locale)))
    .accessibilityDescription(this.l10n.t('切换或管理数据库')).onClick(() => this.open('数据库'))
  }

  @Builder
  private destination(symbol: Resource, label: string, detail: () => string, value: () => string, click: () => void) {
    Row({ space: 12 }) {
      SymbolGlyph(symbol).fontSize(23).fontColor([$r('app.color.blue')]).width(27).accessibilityLevel('no')
      Column({ space: 4 }) {
        Text(label).fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        Text(detail()).fontSize(12).fontColor($r('app.color.muted'))
      }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      Text(value()).constraintSize({ maxWidth: '38%' }).fontSize(14).textAlign(TextAlign.End).fontColor($r('app.color.muted'))
      SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(13).fontColor([$r('app.color.muted')])
    }.width('100%').padding({ top: 14, bottom: 14 }).accessibilityGroup(true).onClick(click)
  }

  @Builder
  private webDAV() {
    Column() {
      if (this.state.connected) {
        this.destination($r('sys.symbol.cloud'), 'WebDAV',
          () => this.state.last ? this.l10n.t('上次备份  {0}', this.timestamp(Number(this.state.last))) : this.l10n.t('此库尚未备份'),
          () => this.backupStatus(), () => this.open('WebDAV'))
        Divider().color($r('app.color.separator'))
        Row({ space: 12 }) {
          Button({ type: ButtonType.Normal }) {
            Row({ space: 7 }) {
              SymbolGlyph($r('sys.symbol.clock_arrow_2_circlepath')).fontSize(17).fontColor([$r('app.color.blue')])
              Text(this.l10n.t('备份历史')).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
            }
          }.layoutWeight(1).height(42).backgroundColor($r('app.color.soft')).borderRadius(14)
          .enabled(this.state.credentials === 'ready').onClick(() => this.open('备份历史'))
          Button({ type: ButtonType.Normal }) {
            Text(this.backupLabel()).maxLines(1).minFontSize(12).maxFontSize(15).fontWeight(FontWeight.Medium).fontColor(Color.White)
          }.layoutWeight(1).height(42).padding({ left: 6, right: 6 }).borderRadius(14).backgroundColor('#0061D9')
          .enabled(this.canBackup()).onClick(() => this.backupAction())
        }.width('100%').padding({ top: 12, bottom: 14 })
      } else {
        this.destination($r('sys.symbol.cloud'), 'WebDAV', () => this.l10n.t('按数据库分别备份'), () => this.l10n.t('连接'),
          () => this.open('连接 WebDAV'))
      }
    }.width('100%').padding({ left: 16, right: 14 }).backgroundColor($r('app.color.surface')).borderRadius(18)
  }

  @Builder
  private fileAction(label: string, description: string, click: () => void, enabled: () => boolean = () => true) {
    Button({ type: ButtonType.Normal }) {
      Text(label).maxLines(1).minFontSize(11).maxFontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
    }.layoutWeight(1).height(40).padding({ left: 4, right: 4 }).borderRadius(12).backgroundColor($r('app.color.dock'))
      .accessibilityText(description).enabled(enabled()).onClick(click)
  }

  @Builder
  private transferLabel(symbol: Resource, label: string) {
    Row({ space: 8 }) {
      SymbolGlyph(symbol).fontSize(18).fontColor([$r('app.color.blue')]).accessibilityLevel('no')
      Text(label).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
    }.width(72)
  }

  @Builder
  private overview() {
    this.databaseSelector()
    Column() {
      this.destination($r('sys.symbol.archivebox'), this.l10n.t('本机快照'),
        () => this.state.files.length ? this.l10n.t('最近快照  {0}', this.timestamp(this.state.files[0].time)) : this.l10n.t('暂无快照'),
        () => this.state.files.length ? this.l10n.t('{0} 份', this.state.files.length) : '', () => this.open('本机快照'))
      if (this.state.updated) {
        Divider().color($r('app.color.separator')).margin({ left: 39 })
        Row() {
          Text(this.l10n.t('本机保存')).fontSize(14).fontColor($r('app.color.muted'))
          Text(this.timestamp(Number(this.state.updated))).layoutWeight(1).maxLines(1).minFontSize(11).maxFontSize(14).textAlign(TextAlign.End).fontColor($r('app.color.muted'))
        }.width('100%').padding({ left: 39, top: 10, bottom: 12 }).accessibilityGroup(true)
      }
    }.width('100%').padding({ left: 16, right: 14 }).backgroundColor($r('app.color.surface')).borderRadius(18)
    this.webDAV()
    Column({ space: 10 }) {
      Row({ space: 8 }) {
        this.transferLabel($r('sys.symbol.arrow_down_to_line'), this.l10n.t('导入'))
        this.fileAction('FWSS / VRSS', this.l10n.t('导入 FWSS 或 VRSS 存档'), () => this.inspect())
        this.fileAction(this.l10n.t('GPX 轨迹'), this.l10n.t('导入 GPX 轨迹'), () => this.importTrack())
      }.width('100%')
      Row({ space: 8 }) {
        this.transferLabel($r('sys.symbol.arrow_up_to_line'), this.l10n.t('导出'))
        this.fileAction('FWSS', this.l10n.t('导出 FWSS'), () => this.exportData('FWSS'), () => this.area > 0)
        this.fileAction('VRSS', this.l10n.t('导出 VRSS'), () => this.open('导出 VRSS'), () => this.area > 0)
      }.width('100%')
    }.padding({ top: 14, bottom: 14, left: 16, right: 14 }).width('100%')
    .backgroundColor($r('app.color.surface')).borderRadius(18)
  }

  @Builder
  private entry(title: string, detail: string, open: () => void, file?: ICheckpoint) {
    Row({ space: 6 }) {
      Column({ space: 3 }) {
        Text(title).fontSize(15).fontColor($r('app.color.ink'))
        Text(detail).fontSize(12).fontColor($r('app.color.muted')).maxLines(2)
      }.alignItems(HorizontalAlign.Start).layoutWeight(1).padding({ top: 10, bottom: 10 })
      .accessibilityGroup(true).onClick(open)
      if (!file) {
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.muted')])
          .onClick(open)
      } else {
        if (file.area !== 0) {
          Button(this.l10n.t('导出 FWSS')).fontSize(14)
            .fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
            .onClick(() => this.exportData('FWSS', file))
        }
        Button({ type: ButtonType.Circle }) {
          SymbolGlyph($r('sys.symbol.trash')).fontSize(17).fontColor([$r('app.color.red')])
        }.width(38).height(38).backgroundColor(Color.Transparent).accessibilityText(this.l10n.t('删除本机快照'))
        .onClick(() => this.confirm(this.l10n.t('删除本机快照？'),
          this.l10n.t('{0} 将被删除，当前探索数据不受影响。', this.l10n.t('{0} 的快照', title)), this.l10n.t('删除'),
          () => this.task(this.l10n.t('正在删除'), async () => { this.store().remove(file); })))
      }
    }.width('100%').padding({ left: 14, right: 10 }).backgroundColor($r('app.color.surface'))
  }

  @Builder
  private localFiles() {
    Row() {
      Text(this.state.files.length ? this.l10n.t('{0} 份快照', this.state.files.length) : this.l10n.t('暂无快照'))
        .fontSize(14).fontColor($r('app.color.muted')).layoutWeight(1)
      Button(this.l10n.t('创建快照')).height(40).fontSize(15).fontColor($r('app.color.blue'))
        .backgroundColor($r('app.color.soft')).enabled(this.area > 0)
        .onClick(() => this.task(this.l10n.t('正在生成快照'), async () => {
          this.store().snapshot();
          this.toast(this.l10n.t('本机快照已保存'));
        }))
    }.width('100%').padding({ left: 6 })
    if (this.state.files.length) {
      Column() {
        ForEach(this.state.files, (file: ICheckpoint) => {
          this.entry(this.timestamp(file.time), this.l10n.t(file.name) + ' · ' + areaText(file.area, this.l10n.locale),
            () => this.inspect(file), file)
        }, (file: ICheckpoint) => file.database + '/' + file.checkpoint)
      }.borderRadius(16).clip(true)
    }
    this.hint(this.l10n.t('点选快照查看恢复预览。卸载应用会移除本机快照，需要长期保留时请导出。'))
  }

  @Builder
  private field(label: string, value: () => string, example: string, change: (text: string) => void, secure: boolean = false) {
    Row() {
      Text(label).fontSize(14).fontColor($r('app.color.ink')).width(80)
      TextInput({ text: value(), placeholder: example }).type(secure ? InputType.Password : InputType.Normal)
        .enableAutoFill(false).backgroundColor(Color.Transparent).fontSize(14).layoutWeight(1)
        .padding({ left: 4, right: 10 }).onChange(change)
    }.height(50).padding({ left: 14 }).backgroundColor($r('app.color.surface'))
  }

  @Builder
  private connectionForm() {
    Column() {
      this.field(this.l10n.t('服务器地址'), () => this.endpoint, 'https://example.org/dav/', (v: string) => { this.endpoint = v; })
      this.field(this.l10n.t('账号'), () => this.username, this.l10n.t('用户名'), (v: string) => { this.username = v; })
      this.field(this.l10n.t('密码'), () => this.password, this.l10n.t('密码或应用密码'), (v: string) => { this.password = v; }, true)
      this.field(this.l10n.t('根目录'), () => this.directory, this.l10n.t('留空使用服务器根目录'), (v: string) => { this.directory = v; })
    }.borderRadius(16).clip(true)
    this.hint(this.l10n.t('各数据库共用此连接。当前库的快照保存在根目录下的 {0}。测试时会写入并删除一个临时文件。',
      snapshotDirectory(this.store().remoteName)))
    this.hint(this.l10n.t('支持 HTTPS 和 Basic 认证。凭据保存在系统安全存储中。'))
    this.action(this.l10n.t('测试连接'), () => this.verify())
  }

  @Builder
  private toggle(label: string, checked: () => boolean, change: (value: boolean) => void) {
    Row() {
      Text(label).fontSize(15).layoutWeight(1).fontColor($r('app.color.ink'))
      Toggle({ type: ToggleType.Switch, isOn: checked() }).selectedColor('#0061D9').accessibilityText(label)
        .onChange((value: boolean) => { if (value !== checked()) change(value); })
    }.height(50).padding({ left: 16, right: 14 }).backgroundColor($r('app.color.surface'))
  }

  @Builder
  private remote() {
    Column() {
      Row({ space: 8 }) {
        Text(this.snapshotDirectory ? this.l10n.t('快照目录') : this.l10n.t('目录规则')).fontSize(15).fontColor($r('app.color.ink'))
        Text(this.snapshotDirectory || snapshotDirectory(this.store().remoteName)).fontSize(14).fontColor($r('app.color.muted')).textAlign(TextAlign.End)
          .layoutWeight(1).maxLines(2).textOverflow({ overflow: TextOverflow.Ellipsis })
      }.height(56).width('100%').padding({ left: 16, right: 16 }).backgroundColor($r('app.color.surface'))
      .accessibilityGroup(true).onClick(() => {
        this.getUIContext().showAlertDialog({
          title: this.snapshotDirectory ? this.l10n.t('快照目录') : this.l10n.t('目录规则'),
          message: this.snapshotDirectory || snapshotDirectory(this.store().remoteName), confirm: { value: this.l10n.t('关闭'), action: () => {} }
        });
      })
      this.item(this.l10n.t('上次成功备份'), () => this.timestamp(Number(this.state.last)))
      if (this.state.credentials === 'ready') {
        this.item(this.l10n.t('备份历史'), '', () => this.open('备份历史'))
        this.item(this.l10n.t('更新连接'), '', () => this.open('连接 WebDAV'))
      }
    }.borderRadius(16).clip(true)
    this.action(() => this.backupLabel(), () => this.backupAction(), () => this.canBackup())
    Column() {
      this.toggle(this.l10n.t('每日自动备份'), () => this.state.daily, (v: boolean) => {
        this.task(this.l10n.t('正在更新'), async () => {
          await this.backup().schedule(v);
          this.state.daily = v;
          if (v) await this.backup().upload(false);
        });
      })
      if (this.state.daily) {
        this.toggle(this.l10n.t('仅在无线局域网下备份'), () => this.state.wifi, (v: boolean) => {
          this.task(this.l10n.t('正在更新'), async () => {
            this.store().save('wifi', v ? '1' : '0');
          });
        })
      }
    }.borderRadius(16).clip(true).enabled(this.state.credentials === 'ready')
    this.hint(this.l10n.t('探索数据有变化时每天自动备份一次。系统未调度时，下次打开应用会尝试补传。'))
    Button(this.l10n.t('断开连接')).height(44).width('100%').backgroundColor($r('app.color.surface'))
      .fontColor($r('app.color.red')).onClick(() => this.disconnect())
  }

  @Builder
  private choice(replace: boolean, label: string, area: number) {
    Row({ space: 6 }) {
      Radio({ value: label, group: 'restore' }).checked(this.replace === replace)
        .onChange((checked: boolean) => { if (checked) this.replace = replace; })
      Text(label).fontSize(15).fontColor($r('app.color.ink')).layoutWeight(1)
      Text(areaText(area, this.l10n.locale)).fontSize(14).fontColor($r('app.color.muted'))
    }.width('100%').constraintSize({ minHeight: 48 }).padding({ left: 8, right: 16 })
    .onClick(() => { this.replace = replace; })
  }

  @Builder
  private vrssExport() {
    Column() {
      this.item(this.l10n.t('仅导出探索区域'), () => areaText(this.area, this.l10n.locale), () => this.exportData('VRSS'))
    }.borderRadius(16).clip(true)
    this.hint(this.l10n.t('若要保留徽章、标记和逐日记录，请在下方选择一份已合并的原始 VRSS。附加数据会原样保留，新增探索只写入地图。'))
    Column() {
      this.item(this.l10n.t('选择 VRSS 文件'), '', () => this.exportData('VRSS', undefined, true))
    }.borderRadius(16).clip(true)
  }

  @Builder
  private trackPreview() {
    if (this.state.plan) {
      Column() {
        this.item(this.l10n.t('轨迹段'), numberText(this.state.plan.segments, this.l10n.locale))
        this.item(this.l10n.t('轨迹点'), numberText(this.state.plan.points, this.l10n.locale))
        if (this.state.plan.splits) {
          this.item(this.l10n.t('异常间隔分段'), this.l10n.t('{0} 处', this.state.plan.splits))
        }
        if (this.state.plan.skipped) {
          this.item(this.l10n.t('已跳过异常点'), this.l10n.t('{0} 个', this.state.plan.skipped))
        }
        this.item(this.l10n.t('新增探索'), changeText(this.state.plan.diff.added, this.l10n.locale))
        this.item(this.l10n.t('合并后面积'), areaText(this.area + this.state.plan.diff.added, this.l10n.locale))
        this.item(this.l10n.t('合并后等级'), 'Lv. ' + numberText(level(this.area + this.state.plan.diff.added).rank, this.l10n.locale))
      }.borderRadius(16).clip(true)
      if (this.state.plan.diff.added > 0) {
        this.hint(this.l10n.t('仅合并未探索区域。各段独立绘制，不连接断点，不保存原始轨迹。'))
        this.action(this.l10n.t('确认合并'), () => this.restore())
      }
    }
  }

  @Builder
  private preview() {
    if (this.state.plan) {
      Column() {
        this.item(this.l10n.t('本机已探索'), areaText(this.area, this.l10n.locale))
        this.item(this.l10n.t('仅存档中存在'), changeText(this.state.plan.diff.added, this.l10n.locale))
        this.item(this.l10n.t('仅本机存在'), changeText(this.state.plan.diff.removed, this.l10n.locale))
      }.borderRadius(16).clip(true)
      if (this.state.plan.format === 'VRSS') {
        this.hint(this.l10n.t('VRSS 仅导入探索区域，不导入徽章、标记和逐日记录。后续备份为 FWSS。'))
      }
      if (this.state.plan.diff.removed > 0 || this.state.plan.diff.added > 0) {
        if (this.state.plan.diff.removed > 0) {
          Column() {
            this.choice(false, this.l10n.t('只合并新增区域'), this.area + this.state.plan.diff.added)
            this.choice(true, this.l10n.t('替换本机数据'), this.state.plan.diff.incomingArea)
          }.width('100%').backgroundColor($r('app.color.surface')).borderRadius(16).clip(true)
        }
        if (this.area) {
          this.hint(this.l10n.t('恢复前会先为当前数据保存本机快照。'))
        }
        this.action(() => this.replace ? this.l10n.t('替换本机数据') : this.l10n.t('确认合并'), () => this.restore(),
          () => this.replace || (this.state.plan?.diff.added ?? 0) > 0)
      }
    }
  }

  build() {
    Column({ space: 12 }) {
      if (this.pageName !== '存档与备份') {
        Row({ space: 8 }) {
          SymbolGlyph($r('sys.symbol.externaldrive')).fontSize(17).fontColor([$r('app.color.blue')])
          Text(this.database).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            .layoutWeight(1).maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
          Text(areaText(this.area, this.l10n.locale)).fontSize(13).fontColor($r('app.color.muted'))
        }.width('100%').padding({ left: 6, right: 6, bottom: 2 }).accessibilityGroup(true)
        .accessibilityText(this.l10n.t('当前数据库，{0}，{1}', this.database, areaText(this.area, this.l10n.locale)))
      }
      if (this.pageName === '存档与备份') {
        this.overview()
      } else if (this.pageName === '本机快照') {
        this.localFiles()
      } else if (this.pageName === '连接 WebDAV') {
        this.connectionForm()
      } else if (this.pageName === 'WebDAV') {
        this.remote()
      } else if (this.pageName === '备份历史') {
        Row() {
          Text(this.history === undefined ? '' : (this.history.length ? this.l10n.t('{0} 份快照', this.history.length) : this.l10n.t('暂无快照')))
            .fontSize(14).fontColor($r('app.color.muted')).layoutWeight(1)
          Button(this.l10n.t('刷新')).height(40).fontSize(15).fontColor($r('app.color.blue'))
            .backgroundColor($r('app.color.soft')).onClick(() => this.list())
        }.width('100%').padding({ left: 6 })
        .bindSheet($$this.actionsOpen, this.snapshotActions(), {
          preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false, backgroundColor: $r('app.color.surface')
        })
        if (this.history && this.history.length) {
          Column() {
            ForEach(this.history, (file: IFile) => {
              this.entry(file.time ? this.timestamp(file.time) : this.l10n.t('日期未知'), file.name, () => this.historyActions(file))
            }, (file: IFile) => file.name)
          }.borderRadius(16).clip(true)
        }
      } else if (this.pageName === '导出 VRSS') {
        this.vrssExport()
      } else if (this.pageName === '导入轨迹') {
        this.trackPreview()
      } else if (this.pageName === '恢复预览') {
        this.preview()
      }
    }.width('100%').enabled(!this.state.busy)
  }
}
