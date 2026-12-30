import type { IPoint } from '../core/Fog';
import type { IRoute, ITransitStep, RouteDraft, RouteMode } from '../core/Route';
import type { IGuidance } from '../core/RouteGuidance';
import type { MapScene } from '../services/MapScene';
import type { RouteLayer } from '../services/RouteLayer';
import { Localizer } from '../core/Localizer';
import { percentText } from '../core/Numbers';
import { routeTime } from '../core/RouteGuidance';
import { showNotice } from './Feedback';
import { SheetHeading } from './SheetHeading';

@Component
export struct RoutePanel {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require scene?: MapScene;
  @Require draft?: RouteDraft;
  @Link @Watch('insertionChanged') insertBefore: number;
  @Require close: () => void = () => {};
  @Require output: (merge: boolean, data: () => Promise<Uint8Array>) => void = () => {};
  @Require guide: (route: IRoute) => void = () => {};
  @Require blocks: Map<number, Uint8Array> = new Map();
  @Require showGain: boolean = false;
  @Require compareRoutes: boolean = false;
  @Prop @Watch('guidanceChanged') guidance?: IGuidance = undefined;
  @State gainText: string = '';
  @State comparing: boolean = false;
  @State exploring: boolean = false;
  private original?: IRoute;
  private alternative?: IRoute;
  private fitNext = false;
  @Prop busy: boolean = false;
  @Prop mapHeight: number = 640;
  @Prop panelHeight: number = 0;
  @Prop panelLeft: number = 0;
  @Prop floating: boolean = false;
  @StorageLink('statusBarHeight') top: number = 0;
  @StorageLink('safeLeft') left: number = 0;
  @StorageLink('safeRight') right: number = 0;
  @StorageLink('navigationHeight') bottom: number = 0;
  @State mode: RouteMode = '步行';
  @State count: number = 0;
  @State route?: IRoute = undefined;
  @State steps: ITransitStep[] = [];
  @State itinerary: boolean = false;
  @State choosingLeg: boolean = false;
  @State instructionWidth: number = 0;
  @State working: boolean = false;
  @State failed: boolean = false;
  private layer?: RouteLayer;
  private request = 0;
  private lastInsertion = 0;

  aboutToAppear(): void {
    this.fitNext = this.draft!.points.length >= 2;
    this.layer = this.scene!.startRoute((point: IPoint) => {
      if (this.busy || this.comparing || this.guidance || this.layer?.guiding || this.choosingLeg) return;
      try {
        this.draft!.add(point, this.insertBefore || undefined);
        this.lastInsertion = this.insertBefore;
        this.update();
      } catch (error) {
        this.notice(this.l10n.error((error as Error).message, '无法显示路线，请重试。'));
      }
    });
    this.update();
  }

  aboutToDisappear(): void {
    this.request++;
    this.scene?.endRoute();
  }

  private notice(message: string): void {
    showNotice(this.getUIContext(), message, this.getUIContext().px2vp(this.panelHeight) + 12);
  }

  private insertionChanged(): void {
    this.layer?.highlightLeg(this.insertBefore);
  }

  private update(): void {
    const current = ++this.request;
    this.insertBefore = 0;
    this.count = this.draft!.points.length;
    this.mode = this.draft!.mode;
    this.route = undefined;
    this.gainText = '';
    this.exploring = false;
    this.comparing = false;
    this.original = undefined;
    this.alternative = undefined;
    this.steps = [];
    this.itinerary = false;
    this.choosingLeg = false;
    this.failed = false;
    this.working = this.count > 1;
    this.redraw(current).catch((error: Error) => {
      if (current !== this.request) return;
      this.working = false;
      this.failed = true;
      this.notice(this.l10n.error(error.message, '无法显示路线，请重试。'));
    });
  }

  private async redraw(current: number): Promise<void> {
    const layer = this.layer!;
    await layer.stops(this.draft!.points.slice());
    if (current !== this.request || this.count < 2) return;
    const route = await this.draft!.plan(layer.directions);
    if (current !== this.request || !route) return;
    await layer.draw(route, this.getUIContext().vp2px(1));
    if (current !== this.request) return;
    this.route = route;
    this.original = route;
    this.estimate(route, current);
    if (this.fitNext) {
      this.fitNext = false;
      setTimeout(() => { if (this.request === current && !this.guidance) this.fit(); }, 60);
    }
    this.steps = route.transit ?? [];
    this.working = false;
  }

  private guidanceChanged(): void {
    if (!this.guidance && this.route) {
      this.alternative = undefined;
      this.estimate(this.route, ++this.request);
    }
  }

  private estimate(route: IRoute, current: number): void {
    if (!this.showGain) return;
    this.gainText = this.l10n.t('正在计算新增探索');
    this.layer!.gains(route, this.blocks).then(gain => {
      if (current !== this.request) return;
      this.gainText = this.l10n.t('未探索 {0} · {1} · 预计新增 {2}', this.l10n.units.distance(gain.meters),
        percentText(gain.fraction * 100, this.l10n.locale, 1), this.l10n.units.change(gain.area));
    }).catch(() => {
      if (current === this.request) this.gainText = this.l10n.t('暂时无法估算探索收益');
    });
  }

  private async compare(): Promise<void> {
    if (!this.route || !this.original || this.comparing || this.guidance) return;
    const current = ++this.request;
    const layer = this.layer!;
    this.comparing = true;
    let drawing = false;
    try {
      const next = this.exploring ? this.original :
        this.alternative ?? await layer.explore(this.draft!, this.original, this.blocks);
      if (current !== this.request) return;
      if (!next) {
        this.notice(this.l10n.t('未找到绕行少且新增面积更大的路线。'));
        this.estimate(this.route, current);
        return;
      }
      if (!this.exploring) this.alternative = next;
      drawing = true;
      await layer.stops(this.draft!.points.slice());
      if (current !== this.request) return;
      await layer.draw(next, this.getUIContext().vp2px(1));
      if (current !== this.request) return;
      this.draft!.unsaved = true;
      this.exploring = !this.exploring;
      this.route = next;
      this.gainText = '';
      this.estimate(next, current);
      this.fit();
    } catch (error) {
      if (current !== this.request) return;
      if (drawing) this.update();
      else this.estimate(this.route!, current);
      this.notice(this.l10n.error((error as Error).message, '无法显示路线，请重试。'));
    } finally {
      if (current === this.request) this.comparing = false;
    }
  }

  private summary(): string {
    if (!this.route) return '';
    const time = routeTime(this.route.seconds, this.l10n);
    return this.l10n.units.distance(this.route.meters) + (time ? ' · ' + time : '');
  }

  private clear(): void {
    this.getUIContext().showAlertDialog({
      message: this.l10n.t('清空当前路线和所有选点？'),
      primaryButton: { value: this.l10n.t('取消'), action: () => {} },
      secondaryButton: { value: this.l10n.t('清空'), action: () => { this.draft!.clear(); this.update(); } }
    });
  }

  private save(merge: boolean): void {
    const route = this.route;
    if (route && !this.busy) this.output(merge, () => this.layer!.gpx(route));
  }

  @Builder
  private travel(label: RouteMode, icon: Resource) {
    Button({ type: ButtonType.Normal }) {
      Stack({ alignContent: Alignment.Bottom }) {
        Row({ space: 5 }) {
          SymbolGlyph(icon).fontSize(17).fontColor([this.mode === label ? $r('app.color.blue') : $r('app.color.muted')])
          Text(this.l10n.t(label)).maxLines(1).minFontSize(11).maxFontSize(14).flexShrink(1)
            .fontWeight(this.mode === label ? FontWeight.Bold : FontWeight.Medium)
            .fontColor(this.mode === label ? $r('app.color.blue') : $r('app.color.muted'))
        }.height(40)
        if (this.mode === label) {
          Row().width(32).height(3).borderRadius(2).backgroundColor($r('app.color.blue'))
        }
      }
    }.height(40).layoutWeight(1).borderRadius(8).backgroundColor(Color.Transparent)
    .accessibilityText(this.l10n.t(label)).accessibilitySelected(this.mode === label)
    .onClick(() => {
      if (this.mode === label && !this.failed) return;
      this.draft!.select(label);
      this.update();
    })
  }

  @Builder
  private tool(icon: Resource, title: string, enabled: () => boolean, click: () => void) {
    Button({ type: ButtonType.Circle }) {
      SymbolGlyph(icon).fontSize(this.guidance ? 19 : 17)
        .fontColor([this.guidance ? $r('app.color.ink') : $r('app.color.muted')])
    }.width(40).height(40).backgroundColor(Color.Transparent).accessibilityText(this.l10n.t(title))
    .enabled(enabled()).onClick(click)
  }

  @Builder
  private transfer(icon: Resource, title: string, merge: boolean) {
    Button({ type: ButtonType.Normal }) {
      Column({ space: 3 }) {
        SymbolGlyph(icon).fontSize(18).fontColor([$r('app.color.ink')])
        Text(this.l10n.t(title)).fontWeight(FontWeight.Medium).maxLines(1).minFontSize(10).maxFontSize(12)
          .fontColor($r('app.color.muted'))
      }
    }.layoutWeight(1).height(44).borderRadius(8).backgroundColor(Color.Transparent)
    .enabled(!!this.route).accessibilityText(this.l10n.t(title)).onClick(() => this.save(merge))
  }

  private fit(): void {
    if (!this.route) return;
    try {
      this.scene!.track(false);
      const margin = this.getUIContext().vp2px(28);
      this.layer!.overview(this.route, this.draft!.points, {
        left: margin + Math.max(this.left, this.panelLeft), right: margin + this.right,
        top: margin + this.top, bottom: margin + this.panelHeight
      });
    } catch {
      this.notice(this.l10n.t('无法显示路线全览，请手动缩放。'));
    }
  }

  @Builder
  private overview() {
    this.tool($r('sys.symbol.arrow_up_left_and_arrow_down_right'), '全览路线', () => !!this.route, () => this.fit())
  }

  private progressText(info: IGuidance): string {
    if (info.state === '已到达') return this.l10n.t('全程 {0}', this.l10n.units.distance(this.route!.meters));
    const time = routeTime(info.seconds, this.l10n);
    return this.l10n.t('剩余 {0}', this.l10n.units.distance(info.meters)) + (time ? ' · ' + this.l10n.t('约 {0}', time) : '');
  }

  private instruction(info: IGuidance): string {
    const cue = info.cue(this.l10n);
    if (info.state === '前往路线' || info.state === '沿线行进') return cue;
    return this.l10n.t(info.state) + (cue ? ' · ' + cue : '');
  }

  private instructionLines(info: IGuidance): number {
    if (!this.instructionWidth) return 1;
    const ui = this.getUIContext();
    const width = ui.getMeasureUtils().measureText({
      textContent: this.instruction(info), fontSize: 14, fontWeight: FontWeight.Bold
    });
    return width <= ui.vp2px(this.instructionWidth) ? 1 : 2;
  }

  private lines(): string {
    return this.steps.filter(step => step.kind === '公交').map(step => step.line || this.l10n.t('公交')).join(' → ');
  }

  @Builder
  private journey() {
    Column() {
      SheetHeading({ title: this.l10n.t('公交 · 不坐地铁'), detail: this.summary(), close: () => { this.itinerary = false; } })
      Scroll() {
        Column({ space: 8 }) {
          ForEach(this.steps, (step: ITransitStep) => {
            Row({ space: 12 }) {
              if (step.kind === '步行') {
                SymbolGlyph($r('sys.symbol.figure_walk')).fontSize(17).fontColor([$r('app.color.muted')]).width(24)
                Text(this.l10n.t('步行 {0}', this.l10n.units.distance(step.meters))).fontSize(14).fontColor($r('app.color.muted'))
              } else {
                SymbolGlyph($r('sys.symbol.bus_fill')).fontSize(20).fontColor([$r('app.color.blue')]).width(24)
                Column({ space: 5 }) {
                  Row({ space: 8 }) {
                    Text(step.line || this.l10n.t('公交')).fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.blue'))
                      .layoutWeight(1)
                    Text(step.stops ? this.l10n.t('{0} 站', step.stops) : this.l10n.units.distance(step.meters))
                      .fontSize(14).fontColor($r('app.color.muted'))
                  }.width('100%')
                  if (step.direction && !step.line?.includes(step.direction)) {
                    Text(this.l10n.t('开往{0}', step.direction)).fontSize(13).fontColor($r('app.color.muted'))
                  }
                  if (step.from && step.to) {
                    Text(step.from + ' → ' + step.to).fontSize(15).fontColor($r('app.color.ink'))
                  } else if (step.from || step.to) {
                    Text(step.from ? this.l10n.t('{0}上车', step.from) : this.l10n.t('{0}下车', step.to!)).fontSize(15).fontColor($r('app.color.ink'))
                  }
                }.layoutWeight(1).alignItems(HorizontalAlign.Start)
              }
            }.width('100%').padding({ left: 12, right: 14, top: step.kind === '公交' ? 12 : 5,
              bottom: step.kind === '公交' ? 12 : 5 }).borderRadius(14)
              .backgroundColor(step.kind === '公交' ? $r('app.color.canvas') : Color.Transparent)
          })
        }.width('100%').padding({ left: 14, right: 14 })
      }.width('100%').constraintSize({ maxHeight: Math.max(96, this.mapHeight * 0.78 - 100) })
        .edgeEffect(EdgeEffect.None).align(Alignment.Top)
    }.width('100%').padding({ bottom: this.getUIContext().px2vp(this.bottom) + 10 })
  }

  @Builder
  private navigation() {
    Row({ space: 4 }) {
      Column({ space: 3 }) {
        Text(this.instruction(this.guidance!))
          .minFontSize(14).maxFontSize(20).maxLines(this.instructionLines(this.guidance!)).fontWeight(FontWeight.Bold)
          .wordBreak(WordBreak.NORMAL).lineBreakStrategy(LineBreakStrategy.BALANCED)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
          .fontColor(this.guidance!.state === '偏离路线' ? $r('app.color.warning') : $r('app.color.ink'))
        Text(this.progressText(this.guidance!)).minFontSize(11).maxFontSize(14).maxLines(1)
          .fontColor($r('app.color.muted'))
      }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      .onSizeChange((_: SizeOptions, size: SizeOptions) => { this.instructionWidth = Number(size.width); })
      if (this.steps.length) {
        this.tool($r('sys.symbol.bus_fill'), '查看乘车详情', () => true, () => { this.itinerary = true; })
      }
      this.overview()
      Button({ type: ButtonType.Capsule }) {
        Text(this.l10n.t('结束导航')).fontWeight(FontWeight.Medium).maxLines(1).minFontSize(12).maxFontSize(14)
          .fontColor($r('app.color.red'))
      }.height(40).padding({ left: 12, right: 12 }).constraintSize({ maxWidth: '32%' })
      .backgroundColor($r('app.color.canvas')).accessibilityText(this.l10n.t('结束导航')).onClick(() => this.close())
    }.constraintSize({ minHeight: 52 }).width('100%')
    Progress({ value: this.guidance!.fraction * 100, total: 100, type: ProgressType.Linear })
      .width('100%').height(4).style({ strokeWidth: 4 }).color($r('app.color.blue')).backgroundColor($r('app.color.separator'))
  }

  private stopName(index: number): string {
    if (index === 0) return this.l10n.t('起点');
    if (index === this.count - 1) return this.l10n.t('终点');
    return this.l10n.t('途经点 {0}', index);
  }

  @Builder
  private endpoint(start: boolean) {
    Row({ space: 6 }) {
      Circle().width(10).height(10).fill(Color.Transparent).strokeWidth(3)
        .stroke(start ? '#00A76C' : '#F03549').margin({ left: 2, right: 1 })
      Text(this.l10n.t(start ? '起点' : '终点')).fontSize(14).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
    }
  }

  @Builder
  private legPicker() {
    Column() {
      SheetHeading({ title: this.l10n.t('选择插入位置'), close: () => { this.choosingLeg = false; } })
      List({ initialIndex: Math.max(0, Math.min(this.insertBefore || this.lastInsertion, this.count - 1) - 2) }) {
        ForEach(this.draft!.points.slice(1, this.count), (_point: IPoint, i: number) => {
          ListItem() {
            Button({ type: ButtonType.Normal }) {
              Row({ space: 12 }) {
                Text(this.stopName(i)).layoutWeight(1).minFontSize(12).maxFontSize(15)
                  .maxLines(1).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
                SymbolGlyph($r('sys.symbol.arrow_right')).fontSize(15).fontColor([$r('app.color.muted')])
                Text(this.stopName(i + 1)).layoutWeight(1).minFontSize(12).maxFontSize(15)
                  .maxLines(1).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
                SymbolGlyph($r('sys.symbol.plus')).fontSize(16).fontColor([$r('app.color.blue')])
              }.width('100%')
            }.width('100%').height(52).padding({ left: 10, right: 12 }).borderRadius(12)
            .backgroundColor(this.insertBefore === i + 1 ? $r('app.color.soft') : Color.Transparent)
            .accessibilityText(this.l10n.t('在{0}和{1}之间插入途经点', this.stopName(i), this.stopName(i + 1)))
            .accessibilitySelected(this.insertBefore === i + 1)
            .onClick(() => {
              this.insertBefore = i + 1;
              this.choosingLeg = false;
            })
          }
        }, (_point: IPoint, i: number) => i.toString())
      }.width('100%').height(Math.min((this.count - 1) * 52, Math.max(104, this.mapHeight * 0.62 - 70)))
      .padding({ left: 12, right: 12 }).edgeEffect(EdgeEffect.None)
    }.width('100%').padding({ bottom: this.getUIContext().px2vp(this.bottom) + 10 })
  }

  @Builder
  private waypoints() {
    Row({ space: 8 }) {
      this.endpoint(true)
      Divider().strokeWidth(1).color($r('app.color.separator')).layoutWeight(1)
      Button({ type: ButtonType.Capsule }) {
        Row({ space: 5 }) {
          SymbolGlyph($r('sys.symbol.plus')).fontSize(13).fontWeight(FontWeight.Bold).fontColor([$r('app.color.blue')])
          Text(this.count === 2 ? this.l10n.t('插入途经点') : this.l10n.t('{0} 个途经点', this.count - 2))
            .fontWeight(FontWeight.Medium).fontColor($r('app.color.blue')).maxLines(1).minFontSize(11).maxFontSize(14)
            .flexShrink(1)
          if (this.count > 2) {
            SymbolGlyph($r('sys.symbol.chevron_down')).fontSize(10).fontColor([$r('app.color.blue')])
          }
        }
      }.height(36).padding({ left: 12, right: 12 }).constraintSize({ maxWidth: '48%' })
      .backgroundColor($r('app.color.soft')).accessibilitySelected(this.insertBefore > 0).enabled(!this.comparing)
      .accessibilityText(this.count === 2 ? this.l10n.t('插入途经点') :
        this.l10n.t('{0} 个途经点', this.count - 2) + ' · ' + this.l10n.t('选择插入位置'))
      .onClick(() => {
        if (this.count === 2) this.insertBefore = this.insertBefore ? 0 : 1;
        else this.choosingLeg = true;
      })
      .bindSheet($$this.choosingLeg, this.legPicker(), {
        width: this.floating ? 480 : '100%',
        preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false, backgroundColor: $r('app.color.surface')
      })
      Divider().strokeWidth(1).color($r('app.color.separator')).layoutWeight(1)
      this.endpoint(false)
    }.height(40).width('100%')
  }

  @Builder
  private routeStats() {
    Text(this.l10n.units.distance(this.route!.meters)).fontWeight(FontWeight.Bold)
      .minFontSize(13).maxFontSize(this.steps.length ? 15 : 20).maxLines(1).fontColor($r('app.color.ink'))
    if (this.route!.seconds > 0) {
      Text(routeTime(this.route!.seconds, this.l10n))
        .minFontSize(11).maxFontSize(14).maxLines(1).fontColor($r('app.color.muted'))
    }
  }

  @Builder
  private planner() {
    Row() {
      if (this.failed) {
        Button(this.l10n.t('重新规划')).height(36).fontSize(14).fontColor($r('app.color.blue')).backgroundColor($r('app.color.soft'))
          .onClick(() => this.update())
        Blank()
      } else if (this.steps.length) {
        Row({ space: 5 }) {
          Column({ space: 1 }) {
            Text(this.lines()).fontColor($r('app.color.blue')).fontWeight(FontWeight.Bold).fontSize(15)
              .maxLines(1).textOverflow({ overflow: TextOverflow.Ellipsis })
            this.routeStats()
          }.layoutWeight(1).alignItems(HorizontalAlign.Start)
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.blue')])
        }.layoutWeight(1).constraintSize({ minHeight: 40 }).padding({ right: 8 }).accessibilityText(this.l10n.t('{0}，查看乘车详情', this.lines()))
          .onClick(() => { this.itinerary = true; })
      } else if (this.route) {
        Column({ space: 1 }) {
          this.routeStats()
        }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
        .accessibilityText(this.summary() + ' · ' + this.l10n.t('{0} 点', this.count))
      } else {
        Column({ space: 1 }) {
          Text(this.working ? this.l10n.t('正在规划…') : this.count ? this.l10n.t('点地图选择终点') : this.l10n.t('点地图选择起点'))
            .fontWeight(FontWeight.Bold).minFontSize(12).maxFontSize(16).maxLines(1).fontColor($r('app.color.ink'))
          if (this.mode === '公交') {
            Text(this.l10n.t('不坐地铁')).fontSize(13).fontColor($r('app.color.muted'))
          }
        }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
      }
      this.overview()
      this.tool($r('sys.symbol.undo'), '撤销上一个点', () => this.count > 0, () => {
        this.draft!.undo();
        this.update();
      })
      this.tool($r('sys.symbol.trash'), '清空路线', () => this.count > 0, () => this.clear())
      this.tool($r('sys.symbol.xmark'), '退出规划', () => true, () => this.close())
    }.width('100%').constraintSize({ minHeight: 40 })
    if (this.route && !this.insertBefore && (this.showGain || (this.compareRoutes && this.mode !== '公交'))) {
      Row({ space: 8 }) {
        Text(this.comparing ? this.l10n.t('正在比较…') : this.gainText || this.l10n.t('绕行上限 25%')).fontColor($r('app.color.muted'))
          .fontSize(13).layoutWeight(1).fontFeature('tnum 1')
        if (this.compareRoutes && this.mode !== '公交') {
          Button(this.l10n.t(this.comparing ? '取消' : this.exploring ? '恢复原路线' : '探索优先'))
            .fontSize(13).height(36).padding({ left: 11, right: 11 }).backgroundColor($r('app.color.soft'))
            .fontColor($r('app.color.blue')).onClick(() => {
              if (this.comparing) {
                this.update();
                return;
              }
              this.compare().catch(() => this.notice(this.l10n.t('无法显示路线，请重试。')));
            })
        }
      }.width('100%').constraintSize({ minHeight: 38 })
    }
    if (this.count >= 2) {
      this.waypoints()
    }
    Row() {
      this.travel('步行', $r('sys.symbol.figure_walk'))
      this.travel('骑行', $r('sys.symbol.bicycle'))
      this.travel('驾车', $r('sys.symbol.car_fill'))
      this.travel('公交', $r('sys.symbol.bus_fill'))
    }.width('100%').border({ width: { bottom: 0.5 }, color: $r('app.color.separator') })
    if (this.insertBefore) {
      Row({ space: 8 }) {
        Column({ space: 2 }) {
          Text(this.l10n.t('点地图选择途经点')).fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
            .maxLines(1).minFontSize(12).maxFontSize(15)
          if (this.count > 2) {
            Text(this.stopName(this.insertBefore - 1) + ' → ' + this.stopName(this.insertBefore))
              .maxLines(1).minFontSize(11).maxFontSize(13).fontColor($r('app.color.muted'))
          }
        }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityGroup(true)
        Button(this.l10n.t('取消')).height(40).fontSize(14).fontColor($r('app.color.blue'))
          .backgroundColor($r('app.color.soft')).onClick(() => { this.insertBefore = 0; })
      }.width('100%').height(44).margin({ top: 6 })
    } else {
      Row({ space: 8 }) {
        this.transfer($r('sys.symbol.upload'), '导出 GPX', false)
        this.transfer($r('sys.symbol.download'), '导入探索', true)
        Button({ type: ButtonType.Normal }) {
          Row({ space: 7 }) {
            SymbolGlyph($r('sys.symbol.location_north_up_right_fill')).fontSize(17).fontColor([Color.White])
            Text(this.l10n.t('沿线导航')).fontColor(Color.White).fontWeight(FontWeight.Medium)
              .maxLines(1).minFontSize(12).maxFontSize(16).flexShrink(1)
          }
        }.layoutWeight(2).height(44).borderRadius(13).backgroundColor('#0061D9')
        .enabled(!!this.route).accessibilityText(this.l10n.t('沿线导航')).onClick(() => { if (this.route) this.guide(this.route); })
      }.width('100%').margin({ top: 6 }).enabled(!this.comparing)
    }
  }

  build() {
    Column({ space: this.guidance ? 8 : 4 }) {
      if (this.guidance) {
        this.navigation()
      } else {
        this.planner()
      }
    }.width('100%').enabled(!this.busy).padding({ left: 16, right: 16 })
    .bindSheet($$this.itinerary, this.journey(), {
      width: this.floating ? 480 : '100%',
      preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false, backgroundColor: $r('app.color.surface')
    })
  }
}
