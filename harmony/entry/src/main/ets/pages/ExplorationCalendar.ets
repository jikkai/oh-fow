import type { common } from '@kit.AbilityKit';
import type { IFile } from '../core/Archive';
import type { ChangeFilter, IComparison, MapPhase } from '../core/Comparison';
import type { ICalendarDay, IHistorySelection, IInterval } from '../core/Timeline';
import type { Storage } from '../services/Storage';
import { MapComponent } from '@kit.MapKit';
import { Localizer } from '../core/Localizer';
import { calendarDate, monthOf, monthTitle, shotDate, shotTime, snapshotInfo, Timeline } from '../core/Timeline';
import { Backup } from '../services/Backup';
import { MapScene } from '../services/MapScene';
import { ProgressNotice, showNotice } from './Feedback';
import { SheetHeading } from './SheetHeading';

type Endpoint = '基准' | '对照';

@Component
export struct ExplorationCalendar {
  @StorageProp('fowLanguage') @Watch('languageChanged') l10n: Localizer = new Localizer();
  @Require store?: Storage;
  @Require paths: NavPathStack = new NavPathStack();
  quick?: IHistorySelection;
  leaveQuick: () => void = () => {};
  @Link @Watch('viewChanged') viewing: boolean;
  @Prop @Watch('colors') dark: boolean = false;
  @StorageLink('statusBarHeight') top: number = 0;
  @StorageLink('navigationHeight') bottom: number = 0;
  @StorageLink('safeLeft') left: number = 0;
  @StorageLink('safeRight') right: number = 0;
  @State month: number = 0;
  @State days: ICalendarDay[] = [];
  @State interval: IInterval = { start: 0, end: 0 };
  @State editing: Endpoint | '' = '';
  @State picking: boolean = false;
  @State choices: number[] = [];
  @State pageHeight: number = 640;
  @Prop wide: boolean = false;
  @State busy: string = '';
  @State error: string = '';
  @State phase: MapPhase = '差异';
  @State filter: ChangeFilter = '全部';
  @State added: number = 0;
  @State removed: number = 0;
  @State database: string = '';
  private ctx = this.getUIContext().getHostContext() as common.UIAbilityContext;
  private timeline = new Timeline([]);
  private backup?: Backup;
  private target = '';
  private directory = '';
  private scene?: MapScene;
  private data?: IComparison;
  private request = 0;
  private direct = false;
  private undated?: IFile;
  private closed = false;

  aboutToAppear(): void {
    this.database = this.store!.databaseName;
    this.backup = new Backup(this.store!);
    if (this.quick) {
      this.direct = true;
      this.target = this.quick.target;
      this.directory = this.quick.directory;
      this.timeline = new Timeline(this.quick.files);
      const i = this.timeline.files.findIndex(file => file.name === this.quick!.name);
      if (i < 0) {
        this.undated = this.quick.files.find(file => file.name === this.quick!.name);
        if (this.undated) this.compare({ start: -1, end: this.timeline.current });
        else this.error = this.l10n.t('未找到这份快照。');
      } else {
        this.select(this.timeline.select(i, this.quick.current));
        this.compare(this.interval);
      }
    } else this.load();
  }

  aboutToDisappear(): void {
    this.closed = true;
    this.request++;
    this.scene?.destroy();
    this.scene = undefined;
    this.data = undefined;
    this.backup = undefined;
  }

  private viewChanged(): void {
    if (!this.viewing) {
      this.request++;
      // A dismissed download may still finish after a new interval is opened.
      if (this.busy && !this.closed) this.backup = new Backup(this.store!);
      this.busy = '';
      this.scene?.destroy();
      this.scene = undefined;
      this.data = undefined;
    }
  }

  private languageChanged(): void {
    this.scene?.setLanguage(this.l10n.locale);
  }

  private colors(): void {
    this.scene?.setDark(this.dark);
  }

  private back(): void {
    if (this.viewing && !this.direct) this.viewing = false;
    else this.paths.pop();
  }

  private message(e: Error): string {
    return this.l10n.error(e.message, '读取快照失败，请检查文件或网络。');
  }

  private load(): void {
    if (this.busy) return;
    if (!this.store!.value('connected')) {
      this.error = this.l10n.t('连接 WebDAV 后可查看此库的历史快照。');
      return;
    }
    const request = ++this.request;
    this.busy = this.l10n.t('正在读取备份历史');
    this.backup!.history().then((files: IFile[]) => {
      if (this.request !== request) return;
      this.timeline = new Timeline(files);
      this.target = this.store!.value('davTarget');
      this.directory = this.store!.remoteName;
      this.days = [];
      this.editing = '';
      this.undated = undefined;
      this.direct = false;
      this.error = '';
      if (this.timeline.current) this.select(this.timeline.select(this.timeline.current - 1));
      else this.error = files.length ? this.l10n.t('快照缺少日期，请从备份历史选择文件。') : this.l10n.t('此库暂无 WebDAV 快照。');
    }).catch((e: Error) => {
      if (request !== this.request) return;
      if (this.days.length) showNotice(this.getUIContext(), this.message(e));
      else this.error = this.message(e);
    }).finally(() => { if (request === this.request) this.busy = ''; });
  }

  private time(index: number): number {
    return this.timeline.files[index]?.time ?? 0;
  }

  private showMonth(month: number): void {
    this.month = month;
    this.days = this.timeline.month(month);
  }

  private select(pair: IInterval): void {
    this.editing = '';
    this.interval = pair;
    const time = this.time(pair.end) || this.time(pair.start);
    if (time) this.showMonth(monthOf(time));
  }

  private choose(index: number): void {
    try {
      if (this.editing) this.select(this.timeline.edit(this.interval, this.editing, index));
      else this.select(this.timeline.select(index));
    } catch (e) { showNotice(this.getUIContext(), this.message(e as Error)); }
  }

  private pickDay(day: ICalendarDay): void {
    const indices = day.indices;
    if (!indices.length) return;
    if (indices.length === 1) {
      this.choose(indices[0]);
      return;
    }
    this.choices = indices;
    this.picking = true;
  }

  private pickMonth(): void {
    this.choices = [];
    this.picking = true;
  }

  private unavailable(index: number): boolean {
    return this.editing === '基准' ? this.interval.end === index : this.editing === '对照' && this.interval.start === index;
  }

  private sameTime(index: number): boolean {
    const time = shotTime(this.time(index), true);
    return (index > this.choices[0] && shotTime(this.time(index - 1), true) === time) ||
      (index < this.choices[this.choices.length - 1] && shotTime(this.time(index + 1), true) === time);
  }

  @Builder
  private snapshotRow(index: number) {
    Row({ space: 14 }) {
      Stack() {
        Column() {
          Row().width(1).layoutWeight(1).backgroundColor(index === this.choices[0] ? Color.Transparent : $r('app.color.separator'))
          Row().width(1).layoutWeight(1)
            .backgroundColor(index === this.choices[this.choices.length - 1] ? Color.Transparent : $r('app.color.separator'))
        }.height('100%')
        Circle().height(10).width(10).strokeWidth(1.6)
          .stroke(index === this.interval.start || index === this.interval.end ? $r('app.color.blue') : $r('app.color.muted'))
          .fill(index === this.interval.end ? $r('app.color.blue') : $r('app.color.surface'))
      }.width(12).height('100%')
      Column({ space: 3 }) {
        Row({ space: 10 }) {
          Text(shotTime(this.time(index), true)).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
            .maxLines(1).minFontSize(14).maxFontSize(18).fontFeature('tnum 1')
          Text(snapshotInfo(this.timeline.files[index], this.l10n.locale)).maxLines(1).minFontSize(10).maxFontSize(13)
            .fontColor($r('app.color.muted')).flexShrink(1)
        }.width('100%')
        if (this.sameTime(index)) {
          Text(this.timeline.files[index].name).fontSize(12).fontColor($r('app.color.muted')).maxLines(2)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }
      }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      if (index === this.interval.start || index === this.interval.end) {
        Text(index === this.interval.start ? this.l10n.t('基准') : this.l10n.t('对照')).fontSize(13).fontColor($r('app.color.blue'))
      }
      if (!this.unavailable(index)) {
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.muted')])
      }
    }.width('100%').height(this.sameTime(index) ? 80 : 54).padding({ left: 22, right: 22 })
    .accessibilityGroup(true).opacity(this.unavailable(index) ? 0.52 : 1).enabled(!this.unavailable(index))
    .onClick(() => {
      this.picking = false;
      this.choose(index);
    })
  }

  @Builder
  private monthChoice(month: number) {
    Text(monthTitle(month, this.l10n, false)).fontSize(16).fontWeight(this.month === month ? FontWeight.Bold : FontWeight.Medium)
      .fontColor(this.month === month ? $r('app.color.blue') : $r('app.color.ink')).textAlign(TextAlign.Center)
      .backgroundColor(this.month === month ? $r('app.color.soft') : Color.Transparent).borderRadius(12)
      .height(44).layoutWeight(1).opacity(this.timeline.months.includes(month) ? 1 : 0.28)
      .enabled(this.timeline.months.includes(month)).accessibilitySelected(this.month === month)
      .accessibilityText(monthTitle(month, this.l10n))
      .onClick(() => {
        this.picking = false;
        this.showMonth(month);
      })
  }

  @Builder
  private picker() {
    Column() {
      SheetHeading({
        title: this.choices.length ? shotDate(this.time(this.choices[0]), this.l10n, true) : this.l10n.t('选择月份'),
        detail: !this.choices.length ? '' : this.editing ? this.l10n.t(this.editing === '基准' ? '选择基准' : '选择对照') : this.l10n.t('{0} 份快照', this.choices.length),
        close: () => { this.picking = false; }
      })
      Scroll() {
        Column() {
          if (this.choices.length) {
            ForEach(this.choices, (index: number) => {
              this.snapshotRow(index)
            }, (index: number) => this.timeline.files[index].name)
          } else {
            ForEach(this.timeline.years, (year: number) => {
              Column() {
                Text(this.l10n.t('{0} 年', String(year))).fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
                  .height(36).padding({ left: 6 })
                ForEach([0, 4, 8], (start: number) => {
                  Row({ space: 4 }) {
                    ForEach([0, 1, 2, 3], (offset: number) => {
                      this.monthChoice(year * 12 + start + offset)
                    })
                  }.width('100%')
                })
              }.width('100%').padding({ left: 16, right: 16, bottom: 12 }).alignItems(HorizontalAlign.Start)
            })
          }
        }.width('100%')
      }.width('100%').constraintSize({ maxHeight: Math.max(88, this.pageHeight * 0.75 - 160) })
      .edgeEffect(EdgeEffect.None).align(Alignment.Top)
      if (this.choices.length && !this.editing) {
        Button({ type: ButtonType.Normal }) {
          Row({ space: 8 }) {
            SymbolGlyph($r('sys.symbol.arrow_left_arrow_right')).fontSize(16).fontColor([$r('app.color.blue')])
            Text(this.l10n.t('对比当天首末两份')).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
          }
        }.width('90%').height(46).borderRadius(16).margin({ top: 12 }).backgroundColor($r('app.color.soft'))
        .onClick(() => {
          this.picking = false;
          this.select({ start: this.choices[0], end: this.choices[this.choices.length - 1] });
        })
      }
    }.width('100%').padding({ bottom: this.getUIContext().px2vp(this.bottom) + 12 })
  }

  private edit(side: Endpoint): void {
    this.editing = this.editing === side ? '' : side;
    const index = this.index(side);
    if (this.editing && this.time(index)) this.showMonth(monthOf(this.time(index)));
  }

  private compare(pair: IInterval): void {
    if (this.busy) return;
    const first = this.undated ?? this.timeline.files[pair.start];
    const end = this.timeline.files[pair.end];
    if (!first) return;
    const request = ++this.request;
    this.busy = this.l10n.t('正在读取快照');
    this.backup!.compare(first.name, end?.name, this.target, this.directory, (label: string) => {
      if (this.request === request) this.busy = this.l10n.t(label);
    }).then((data: IComparison) => {
      if (this.request !== request) return;
      this.select(pair);
      this.phase = '差异';
      this.filter = '全部';
      this.added = data.added;
      this.removed = data.removed;
      this.data = data;
      if (!this.scene) {
        this.scene = new MapScene(this.ctx, this.store!, 0, this.dark, this.l10n.locale,
          (message: string) => {
            if (message && this.viewing && !this.closed) showNotice(this.getUIContext(), this.l10n.t(message), 176);
          }, () => {}, () => {}, () => {}, data);
      } else this.scene.showChanges(data, this.phase, this.filter);
      this.viewing = true;
      if (!data.added && !data.removed) showNotice(this.getUIContext(), this.l10n.t('两个时间点的探索区域相同。'), 176);
    }).catch((e: Error) => {
      if (request !== this.request) return;
      showNotice(this.getUIContext(), this.message(e), this.viewing ? 176 : 76);
      if (!this.viewing && this.direct) this.paths.pop();
    }).finally(() => { if (request === this.request) this.busy = ''; });
  }

  private step(direction: number): void {
    const pair = this.timeline.shift(this.interval, direction);
    if (pair && !this.undated) this.compare(pair);
  }

  private showLayer(phase: MapPhase, filter: ChangeFilter = '全部'): void {
    this.phase = phase;
    this.filter = filter;
    if (this.data) this.scene?.showChanges(this.data, phase, filter);
  }

  private dayOf(index: number): number {
    return index === this.timeline.current ? calendarDate(Date.now()) : calendarDate(this.time(index));
  }

  private dayBand(day: ICalendarDay): ResourceColor {
    return day.number && this.dayOf(this.interval.start) <= day.date && day.date <= this.dayOf(this.interval.end) ?
      $r('app.color.soft') : Color.Transparent;
  }

  private isStart(day: ICalendarDay): boolean {
    return this.dayOf(this.interval.start) === day.date;
  }

  private isEnd(day: ICalendarDay): boolean {
    return this.dayOf(this.interval.end) === day.date;
  }

  @Builder
  private day(day: ICalendarDay) {
    Stack() {
      if (day.number) {
        Row() {
          Row().layoutWeight(1).height(36).backgroundColor(this.isStart(day) ? Color.Transparent : this.dayBand(day))
          Row().layoutWeight(1).height(36).backgroundColor(this.isEnd(day) ? Color.Transparent : this.dayBand(day))
        }.width('100%')
        Column({ space: 2 }) {
          Text(String(day.number)).fontSize(16).fontWeight(FontWeight.Medium).height(21)
            .fontColor(this.isEnd(day) ? Color.White : this.isStart(day) ? $r('app.color.blue') :
              day.indices.length ? $r('app.color.ink') : $r('app.color.muted'))
            .opacity(day.indices.length || this.isEnd(day) ? 1 : 0.54)
          Row({ space: 2 }) {
            if (day.indices.length) {
              Circle().width(4).height(4).fill(this.isEnd(day) ? '#FFDC81' : $r('app.color.blue'))
              if (day.indices.length > 1) {
                Circle().width(4).height(4).fill(this.isEnd(day) ? '#FFDC81' : $r('app.color.blue'))
              }
            }
          }.height(4)
        }.width(38).height(38).borderRadius(19).justifyContent(FlexAlign.Center)
        .border({ width: this.isStart(day) ? 1.5 : 0, color: $r('app.color.blue') })
        .backgroundColor(this.isEnd(day) ? '#0864D8' : this.isStart(day) ? $r('app.color.surface') : Color.Transparent)
      }
    }.layoutWeight(1).height(44).accessibilityGroup(true)
    .accessibilityLevel(day.indices.length ? 'yes' : 'no')
    .accessibilityText(this.l10n.t('{0}日，{1}', day.number, this.l10n.t('{0} 份快照', day.indices.length)))
    .accessibilitySelected(this.isStart(day) || this.isEnd(day))
    .onClick(() => this.pickDay(day))
  }

  @Builder
  private monthStep(step: number) {
    Button({ type: ButtonType.Circle }) {
      SymbolGlyph(step < 0 ? $r('sys.symbol.chevron_left') : $r('sys.symbol.chevron_right'))
        .fontSize(16).fontColor([$r('app.color.blue')])
    }.width(42).height(42).backgroundColor(Color.Transparent)
    .enabled(this.month + step >= this.timeline.months[0] &&
      this.month + step <= Math.max(this.timeline.months[this.timeline.months.length - 1], monthOf(Date.now())))
    .accessibilityText(step < 0 ? this.l10n.t('上个月') : this.l10n.t('下个月')).onClick(() => this.showMonth(this.month + step))
  }

  @Builder
  private monthGrid() {
    Row() {
      Row({ space: 8 }) {
        Text(monthTitle(this.month, this.l10n)).maxLines(1).minFontSize(15).maxFontSize(20).flexShrink(1).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        SymbolGlyph($r('sys.symbol.chevron_down')).fontSize(12).fontColor([$r('app.color.muted')])
      }.height(44).flexShrink(1).accessibilityGroup(true).onClick(() => this.pickMonth())
      Blank()
      if (this.month !== monthOf(Date.now())) {
        Button(this.l10n.t('本月')).height(42).padding({ left: 8, right: 8 }).fontSize(14).fontColor($r('app.color.blue')).backgroundColor(Color.Transparent)
          .onClick(() => this.showMonth(monthOf(Date.now())))
      }
      this.monthStep(-1)
      this.monthStep(1)
    }.width('100%').padding({ left: 10 })
    Row() {
      ForEach([this.l10n.t('一'), this.l10n.t('二'), this.l10n.t('三'), this.l10n.t('四'), this.l10n.t('五'), this.l10n.t('六'), this.l10n.t('日')], (name: string) => {
        Text(name).layoutWeight(1).textAlign(TextAlign.Center).height(32).fontSize(13).fontColor($r('app.color.muted'))
      })
    }.width('100%')
    ForEach([0, 1, 2, 3, 4, 5], (week: number) => {
      if (this.days.length > week * 7) {
        Row() {
          ForEach(this.days.slice(week * 7, week * 7 + 7), (day: ICalendarDay) => {
            this.day(day)
          }, (day: ICalendarDay) => String(day.date) + '/' + day.number + '/' + day.indices.join(','))
        }.width('100%')
      }
    })
    Row({ space: 5 }) {
      Circle().width(4).height(4).fill($r('app.color.blue'))
      Text(this.l10n.t('单份')).fontSize(12).fontColor($r('app.color.muted')).margin({ right: 8 })
      Row({ space: 2 }) {
        Circle().width(4).height(4).fill($r('app.color.blue'))
        Circle().width(4).height(4).fill($r('app.color.blue'))
      }
      Text(this.l10n.t('多份')).fontSize(12).fontColor($r('app.color.muted'))
      Blank()
      Text('WebDAV · ' + this.l10n.t('{0} 份快照', this.days.reduce((total: number, day: ICalendarDay) => total + day.indices.length, 0)))
        .fontSize(12).fontColor($r('app.color.muted'))
    }.width('100%').height(38).padding({ left: 10, right: 10 })
  }

  private index(side: Endpoint): number {
    return side === '基准' ? this.interval.start : this.interval.end;
  }

  private dateLabel(side: Endpoint): string {
    const index = this.index(side);
    const time = this.time(index);
    return time ? shotDate(time, this.l10n, new Date(time).getFullYear() !== new Date().getFullYear()) :
      index === -1 ? this.l10n.t('日期未知') : this.l10n.t('当前地图');
  }

  @Builder
  private endpoint(side: Endpoint) {
    Row({ space: 10 }) {
      Circle().width(11).height(11).stroke($r('app.color.blue')).strokeWidth(1.8)
        .fill(side === '基准' ? Color.Transparent : $r('app.color.blue'))
      Text(this.l10n.t(side)).fontSize(13).fontColor(this.editing === side ? $r('app.color.blue') : $r('app.color.muted'))
      Text(this.dateLabel(side) + '  ' + shotTime(this.time(this.index(side)), true))
        .maxLines(1).minFontSize(11).maxFontSize(16).layoutWeight(1).fontWeight(FontWeight.Medium)
        .fontColor(this.editing === side ? $r('app.color.blue') : $r('app.color.ink'))
      Text(this.timeline.files[this.index(side)]?.name.slice(-4).toUpperCase() ?? this.l10n.t('本机'))
        .fontSize(12).fontColor($r('app.color.muted'))
      if (this.timeline.current > 1) {
        SymbolGlyph($r('sys.symbol.chevron_down')).fontSize(12).fontColor([$r('app.color.muted')])
      }
    }.height(48).width('100%').accessibilityGroup(true).accessibilitySelected(this.editing === side)
    .onClick(() => { if (this.timeline.current > 1) this.edit(side); })
  }

  @Builder
  private period() {
    Column() {
      if (!this.wide) {
        Divider().color($r('app.color.separator'))
      }
      Row() {
        Text(this.editing ? this.l10n.t(this.editing === '基准' ? '选择基准快照' : '选择对照快照') : this.l10n.t('对比区间')).fontWeight(FontWeight.Medium)
          .fontSize(16).fontColor($r('app.color.ink'))
        Blank()
        if (this.editing || this.timeline.current > 1) {
          Text(this.editing ? this.l10n.t('取消选择') : this.interval.end === this.timeline.current ? this.l10n.t('改用快照') : this.l10n.t('与当前地图对比'))
            .maxLines(1).minFontSize(12).maxFontSize(14).flexShrink(1).fontColor($r('app.color.blue')).height(44)
            .onClick(() => {
              if (this.editing) this.editing = '';
              else if (this.interval.end === this.timeline.current) this.edit('对照');
              else this.select(this.timeline.select(this.interval.end, true));
            })
        }
      }.width('100%').height(44)
      this.endpoint('基准')
      this.endpoint('对照')
    }.width('100%').padding({ left: 10, right: 10, top: 8 })
    Button(this.l10n.t('查看地图差异')).width('96%').height(46).margin({ top: 18, bottom: 12 })
      .fontSize(16).fontWeight(FontWeight.Medium).fontColor(Color.White).backgroundColor('#0061D9')
      .enabled(!this.editing).onClick(() => this.compare(this.interval))
  }

  @Builder
  private calendar() {
    Column() {
      Row({ space: 10 }) {
        Button({ type: ButtonType.Circle }) {
          SymbolGlyph($r('sys.symbol.chevron_left')).fontSize(18).fontColor([$r('app.color.ink')])
        }.width(40).height(40).backgroundColor($r('app.color.canvas')).accessibilityText(this.l10n.t('返回')).onClick(() => this.back())
        Text(this.l10n.t('探索日历')).maxLines(1).minFontSize(16).maxFontSize(21).flexShrink(1).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        Blank()
        Text(this.database).fontSize(14).fontColor($r('app.color.muted')).constraintSize({ maxWidth: '32%' })
          .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
        if (this.days.length) {
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph($r('sys.symbol.arrow_clockwise')).fontSize(17).fontColor([$r('app.color.blue')])
          }.width(40).height(40).backgroundColor(Color.Transparent).enabled(!this.busy)
          .accessibilityText(this.l10n.t('刷新快照')).onClick(() => this.load())
        }
      }.width('100%').height(58).padding({ left: 14, right: 12 })
      Scroll() {
        Column() {
          if (this.days.length) {
            if (this.wide) {
              Row({ space: 24 }) {
                Column() {
                  this.monthGrid()
                }.layoutWeight(1)
                Column() {
                  this.period()
                }.width('42%')
              }.width('100%').alignItems(VerticalAlign.Top)
            } else {
              this.monthGrid()
              this.period()
            }
          } else if (this.error) {
            Text(this.error).fontSize(15).fontColor($r('app.color.muted')).textAlign(TextAlign.Center)
              .padding({ top: 60, bottom: 20, left: 12, right: 12 })
            Row({ space: 12 }) {
              Button(this.l10n.t('存档与备份')).height(44).fontSize(15).backgroundColor($r('app.color.soft')).fontColor($r('app.color.blue'))
                .onClick(() => { this.paths.replacePath({ name: '存档与备份' }); })
              if (this.store!.value('connected')) {
                Button(this.l10n.t('刷新')).fontSize(15).height(44).backgroundColor('#0061D9').fontColor(Color.White)
                  .onClick(() => this.load())
              }
            }
          }
        }.width('100%').constraintSize({ maxWidth: this.wide && this.days.length ? 960 : 540 })
        .padding({ top: 4, left: 12, right: 12 }).enabled(!this.busy)
      }.width('100%').layoutWeight(1).align(Alignment.Top).scrollBar(BarState.Off)
    }.width('100%').height('100%').padding({ top: this.getUIContext().px2vp(this.top),
      bottom: this.getUIContext().px2vp(this.bottom), left: this.getUIContext().px2vp(this.left),
      right: this.getUIContext().px2vp(this.right) }).backgroundColor($r('app.color.surface'))
    .onAreaChange((_: Area, area: Area) => { this.pageHeight = Number(area.height); })
    .bindSheet($$this.picking, this.picker(), {
      width: this.wide ? 480 : '100%',
      preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false, backgroundColor: $r('app.color.surface')
    })
  }

  private editDates(): void {
    if (this.busy || this.undated) return;
    this.direct = false;
    this.leaveQuick();
    this.viewing = false;
  }

  private layerTitle(phase: MapPhase): string {
    if (this.interval.end !== this.timeline.current || phase === '差异') return this.l10n.t(phase);
    return phase === '之前' ? this.l10n.t('快照') : this.l10n.t('当前');
  }

  @Builder
  private layerButton(phase: MapPhase) {
    Button({ type: ButtonType.Normal }) {
      Text(this.layerTitle(phase)).maxLines(1).minFontSize(11).maxFontSize(15)
        .fontWeight(this.phase === phase ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.phase === phase ? $r('app.color.blue') : $r('app.color.muted'))
    }.layoutWeight(1).height(34).padding(0).borderRadius(10)
    .backgroundColor(this.phase === phase ? $r('app.color.surface') : Color.Transparent)
    .responseRegion({ x: 0, y: -5, width: '100%', height: 44 })
    .accessibilityText(this.layerTitle(phase)).accessibilitySelected(this.phase === phase).onClick(() => this.showLayer(phase))
  }

  @Builder
  private stamp(side: Endpoint) {
    Column({ space: 2 }) {
      Text(this.dateLabel(side)).maxLines(1).fontWeight(FontWeight.Medium).minFontSize(10).maxFontSize(15)
        .fontColor($r('app.color.ink'))
      Text(this.time(this.index(side)) ? shotTime(this.time(this.index(side)), true) :
        this.index(side) === -1 ? this.undated?.name : this.l10n.t('本机'))
        .fontSize(12).fontColor($r('app.color.muted')).maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
    }.layoutWeight(1).accessibilityGroup(true)
  }

  @Builder
  private stepButton(direction: number) {
    Button({ type: ButtonType.Circle }) {
      SymbolGlyph(direction < 0 ? $r('sys.symbol.chevron_left') : $r('sys.symbol.chevron_right'))
        .fontSize(16).fontColor([$r('app.color.ink')])
    }.width(44).height(44).backgroundColor(Color.Transparent)
    .enabled(!this.busy && !this.undated && !!this.timeline.shift(this.interval, direction))
    .accessibilityText(direction < 0 ? this.l10n.t('上一个区间') : this.l10n.t('下一个区间')).onClick(() => this.step(direction))
  }

  private metricValue(kind: ChangeFilter): string {
    const n = kind === '新增' ? this.added : kind === '减少' ? -this.removed : this.added - this.removed;
    return this.l10n.units.difference(n);
  }

  private color(kind: ChangeFilter): ResourceColor {
    if (kind === '新增') return this.dark ? '#50E1D7' : '#007A78';
    if (kind === '减少') return this.dark ? '#FF998D' : '#BD4138';
    return $r('app.color.ink');
  }

  @Builder
  private metric(kind: ChangeFilter) {
    Column({ space: 4 }) {
      Row({ space: 5 }) {
        if (kind === '新增') {
          Row().height(4).width(17).borderRadius(2).backgroundColor(this.color(kind))
        } else if (kind === '减少') {
          Row({ space: 2 }) {
            ForEach([1, 2, 3], () => {
              Row().height(4).width(5).borderRadius(1).backgroundColor(this.color(kind))
            })
          }
        }
        Text(kind === '全部' ? this.l10n.t('净变化') : this.l10n.t(kind)).fontSize(13).fontColor($r('app.color.muted'))
      }
      Text(this.metricValue(kind)).maxLines(1).minFontSize(10).maxFontSize(19)
        .height(24).fontWeight(FontWeight.Bold).fontColor(this.color(kind)).width('100%')
    }.layoutWeight(1).height(56).alignItems(HorizontalAlign.Start).justifyContent(FlexAlign.Center)
    .accessibilityGroup(true).accessibilitySelected(this.phase === '差异' && kind === this.filter)
    .opacity(kind === '全部' || this.filter === '全部' || kind === this.filter ? 1 : 0.48)
    .onClick(() => {
      if ((kind === '新增' && !this.added) || (kind === '减少' && !this.removed)) {
        showNotice(this.getUIContext(), this.l10n.t(kind === '新增' ? '此区间没有新增区域。' : '此区间没有减少区域。'), 176);
      } else this.showLayer('差异', this.filter === kind ? '全部' : kind);
    })
  }

  @Builder
  private comparisonMap() {
    Column() {
      Row({ space: 10 }) {
        Button({ type: ButtonType.Circle }) {
          SymbolGlyph($r('sys.symbol.chevron_left')).fontSize(18).fontColor([$r('app.color.ink')])
        }.width(40).height(40).backgroundColor($r('app.color.canvas')).accessibilityText(this.l10n.t('返回')).onClick(() => this.back())
        Text(this.l10n.t('地图差异')).maxLines(1).minFontSize(14).maxFontSize(20).fontWeight(FontWeight.Bold)
          .fontColor($r('app.color.ink')).layoutWeight(1)
        Row() {
          this.layerButton('之前')
          this.layerButton('差异')
          this.layerButton('之后')
        }.width('52%').constraintSize({ maxWidth: 216 }).padding(3).borderRadius(13).backgroundColor($r('app.color.canvas'))
      }.width('100%').height(60).padding({ left: 14, right: 16 })
      MapComponent({ mapOptions: this.scene!.options, mapCallback: this.scene!.ready })
        .width('100%').layoutWeight(1).onAreaChange(() => this.scene?.displayChanged())
      Column() {
        Row() {
          this.stepButton(-1)
          Row() {
            this.stamp('基准')
            SymbolGlyph($r('sys.symbol.arrow_right')).fontSize(14).fontColor([$r('app.color.muted')])
            this.stamp('对照')
          }.layoutWeight(1).height(52).accessibilityGroup(true)
          .accessibilityDescription(this.undated ? '' : this.l10n.t('更换对比日期')).onClick(() => this.editDates())
          this.stepButton(1)
        }.width('100%').height(60).padding({ left: 6, right: 6 })
        Divider().color($r('app.color.separator')).width('90%')
        Row({ space: 8 }) {
          this.metric('新增')
          this.metric('减少')
          this.metric('全部')
        }.width('100%').padding({ left: 20, right: 20, top: 6, bottom: 8 })
      }.width('100%').constraintSize({ maxWidth: 600 })
    }.width('100%').height('100%').backgroundColor($r('app.color.surface'))
    .padding({ top: this.getUIContext().px2vp(this.top), bottom: this.getUIContext().px2vp(this.bottom),
      left: this.getUIContext().px2vp(this.left), right: this.getUIContext().px2vp(this.right) })
  }

  build() {
    Stack() {
      if (this.viewing && this.scene) {
        this.comparisonMap()
      } else {
        this.calendar()
      }
      if (this.busy) {
        ProgressNotice({ label: this.busy })
      }
    }.width('100%').height('100%')
  }
}
