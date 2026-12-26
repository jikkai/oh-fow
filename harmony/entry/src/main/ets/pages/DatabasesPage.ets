import type { IDatabase } from '../core/Databases';
import type { IRestore, Storage } from '../services/Storage';
import { PRIMARY } from '../core/Databases';
import { areaText, changeText, level } from '../core/Fog';
import { Localizer } from '../core/Localizer';
import { numberText } from '../core/Numbers';
import { showNotice } from './Feedback';

@Component
export struct DatabasesPage {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require store?: Storage;
  @Require changed: (store: Storage) => void = () => {};
  @Require progress: (message: string) => void = () => {};
  @Prop locked: boolean = false;
  @Prop busy: boolean = false;
  @State entries: IDatabase[] = [];
  @State expanded: string = '';
  @State editing: string = '';
  @State name: string = '';

  aboutToAppear(): void {
    this.entries = this.store!.databases();
  }

  private notice(message: string): void {
    showNotice(this.getUIContext(), message);
  }

  private perform(action: () => void): void {
    if (this.locked || this.busy) return;
    try {
      action();
    } catch (error) {
      const message = (error as Error).message;
      this.notice(this.l10n.error(message, '数据库操作失败，请检查本机存储。'));
    }
  }

  private refresh(): void {
    this.entries = this.store!.databases();
    this.expanded = '';
    this.editing = '';
    this.changed(this.store!);
  }

  private submit(): void {
    this.perform(() => {
      if (this.editing === 'new') {
        this.changed(this.store!.createDatabase(this.name));
      } else {
        this.store!.renameDatabase(this.editing, this.name);
        this.refresh();
      }
    });
  }

  private remove(entry: IDatabase): void {
    this.getUIContext().showAlertDialog({
      title: this.l10n.t('删除「{0}」？', entry.name),
      message: this.l10n.t('将永久删除该库的 {0} 探索数据和本机快照。WebDAV 上的备份会保留。', areaText(entry.area, this.l10n.locale)),
      primaryButton: { value: this.l10n.t('取消'), action: () => {} },
      secondaryButton: { value: this.l10n.t('删除'), fontColor: $r('app.color.red'), action: () => this.perform(() => {
        this.store!.deleteDatabase(entry.id);
        this.refresh();
      }) }
    });
  }

  private merge(entry: IDatabase): void {
    const target = this.store!;
    this.progress(this.l10n.t('正在对比探索区域'));
    target.inspectDatabase(entry.id).then((plan: IRestore) => {
      if (!plan.diff.added) {
        this.notice(this.l10n.t('这份数据库没有可合并的新增区域。'));
        return;
      }
      this.getUIContext().showAlertDialog({
        title: this.l10n.t('合并到「{0}」？', target.databaseName),
        message: this.l10n.t('从「{0}」新增 {1}，合并后为 {2}。来源库保持不变。', entry.name,
          changeText(plan.diff.added, this.l10n.locale), areaText(target.area + plan.diff.added, this.l10n.locale)) +
          (target.area ? '\n' + this.l10n.t('合并前会创建本机快照。') : ''),
        primaryButton: { value: this.l10n.t('取消'), action: () => {} },
        secondaryButton: { value: this.l10n.t('确认合并'), action: () => this.perform(() => {
          target.restore(plan, false);
          this.refresh();
          this.notice(this.l10n.t('已合并 {0}', changeText(plan.diff.added, this.l10n.locale)));
        }) }
      });
    }).catch(() => this.notice(this.l10n.t('无法读取数据库，请重试。'))).finally(() => this.progress(''));
  }

  @Builder
  private editor() {
    Column({ space: 10 }) {
      TextInput({ text: this.name, placeholder: this.l10n.t('数据库名称') }).enableAutoFill(false)
        .maxLength(32).height(46).fontSize(16).backgroundColor($r('app.color.canvas'))
        .onChange((value: string) => { this.name = value; })
        .onSubmit(() => this.submit())
      if (this.editing !== 'new' && this.editing !== PRIMARY && this.store!.value('connected')) {
        Text(this.l10n.t('改名后，新备份会写入新目录。原目录和快照会保留。'))
          .fontSize(13).lineHeight(19).fontColor($r('app.color.muted')).width('100%')
      }
      Row({ space: 10 }) {
        Button(this.l10n.t('取消')).layoutWeight(1).height(42).padding(4).fontSize(15).fontColor($r('app.color.muted'))
          .backgroundColor($r('app.color.canvas')).onClick(() => { this.editing = ''; })
        Button(this.editing === 'new' ? this.l10n.t('创建并切换') : this.l10n.t('保存名称')).layoutWeight(1).height(42).padding(4).fontSize(15)
          .fontColor(Color.White).backgroundColor('#0061D9').enabled(!!this.name.trim()).onClick(() => this.submit())
      }
    }.padding(14).width('100%').backgroundColor($r('app.color.surface')).borderRadius(16)
  }

  @Builder
  private item(entry: IDatabase) {
    Column() {
      Row() {
        Row({ space: 12 }) {
          Stack() {
            SymbolGlyph(entry.id === this.store!.id ? $r('sys.symbol.checkmark_circle_fill') : $r('sys.symbol.externaldrive'))
              .fontSize(23).fontColor([entry.id === this.store!.id ? $r('app.color.blue') : $r('app.color.muted')])
          }.width(40).height(40).borderRadius(12)
          .backgroundColor(entry.id === this.store!.id ? $r('app.color.soft') : $r('app.color.canvas'))
          Column({ space: 4 }) {
            Text(entry.name).fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
              .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
            Text('Lv. ' + numberText(level(entry.area).rank, this.l10n.locale) + '  ·  ' + areaText(entry.area, this.l10n.locale)).fontColor($r('app.color.muted'))
              .minFontSize(11).maxFontSize(13).maxLines(1)
          }.alignItems(HorizontalAlign.Start).layoutWeight(1)
        }.layoutWeight(1).height(68).accessibilityGroup(true).accessibilitySelected(entry.id === this.store!.id)
        .accessibilityDescription(entry.id === this.store!.id ? this.l10n.t('当前数据库') : this.l10n.t('切换数据库'))
        .onClick(() => {
          if (entry.id !== this.store!.id) this.perform(() => this.changed(this.store!.useDatabase(entry.id)));
        })
        Button({ type: ButtonType.Circle }) {
          SymbolGlyph($r('sys.symbol.ellipsis_circle')).fontSize(22).fontColor([$r('app.color.muted')])
        }.width(44).height(44).backgroundColor(Color.Transparent).accessibilityText(this.l10n.t('管理{0}', entry.name))
        .onClick(() => { this.expanded = this.expanded === entry.id ? '' : entry.id; })
      }.padding({ left: 14, right: 6 }).width('100%')
      if (this.expanded === entry.id) {
        Divider().color('#20456183')
        Row() {
          Button(this.l10n.t('重命名')).layoutWeight(1).height(44).padding(3).fontSize(14).backgroundColor(Color.Transparent)
            .fontColor($r('app.color.blue')).onClick(() => { this.name = entry.name; this.editing = entry.id; })
          if (entry.id !== this.store!.id) {
            Button(this.l10n.t('合并到当前库')).layoutWeight(1.5).height(44).padding(3).fontSize(14).backgroundColor(Color.Transparent)
              .fontColor($r('app.color.blue')).enabled(entry.area > 0).onClick(() => this.merge(entry))
            if (entry.id !== PRIMARY) {
              Button(this.l10n.t('删除')).layoutWeight(1).height(44).padding(3).fontSize(14).backgroundColor(Color.Transparent)
                .fontColor($r('app.color.red')).onClick(() => this.remove(entry))
            }
          }
        }.width('100%')
      }
    }.backgroundColor($r('app.color.surface')).borderRadius(16).width('100%')
  }

  build() {
    Column({ space: 10 }) {
      if (this.locked) {
        Text(this.l10n.t('结束记录后可切换和管理数据库。')).width('100%').fontSize(14).fontColor($r('app.color.muted'))
      } else if (this.editing) {
        this.editor()
      } else {
        Button({ type: ButtonType.Normal }) {
          Row({ space: 6 }) {
            SymbolGlyph($r('sys.symbol.plus')).fontSize(16).fontColor([$r('app.color.blue')])
            Text(this.l10n.t('新建数据库')).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
          }
        }.width('100%').height(46).backgroundColor($r('app.color.soft')).borderRadius(14)
        .onClick(() => { this.expanded = ''; this.name = ''; this.editing = 'new'; })
      }
      Column({ space: 10 }) {
        ForEach(this.entries, (entry: IDatabase) => {
          this.item(entry)
        }, (entry: IDatabase) => entry.id + '/' + entry.name + '/' + entry.area)
      }.width('100%').enabled(!this.locked && !this.editing)
    }.width('100%').enabled(!this.busy)
  }
}
