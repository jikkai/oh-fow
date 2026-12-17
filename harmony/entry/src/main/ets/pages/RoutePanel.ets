import type { IPoint } from '../core/Fog';
import type { IRoute, ITransitStep, RouteDraft, RouteMode } from '../core/Route';
import type { IGuidance } from '../core/RouteGuidance';
import type { MapScene } from '../services/MapScene';
import type { RouteLayer } from '../services/RouteLayer';
import { Localizer } from '../core/Localizer';
import { routeLength, routeTime } from '../core/RouteGuidance';
import { showNotice } from './Feedback';
import { SheetHeading } from './SheetHeading';

@Component
export struct RoutePanel {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require scene?: MapScene;
  @Require draft?: RouteDraft;
  @Require close: () => void = () => {};
  @Require output: (merge: boolean, data: () => Promise<Uint8Array>) => void = () => {};
  @Require guide: (route: IRoute) => void = () => {};
  @Require record: () => void = () => {};
  @Require follow: () => void = () => {};
  @Prop guidance?: IGuidance = undefined;
  @Prop following: boolean = false;
  @Prop running: boolean = false;
  @Prop paused: boolean = false;
  @Prop busy: boolean = false;
  @Prop mapHeight: number = 640;
  @StorageLink('statusBarHeight') top: number = 0;
  @StorageLink('safeLeft') left: number = 0;
  @StorageLink('safeRight') right: number = 0;
  @StorageLink('navigationHeight') bottom: number = 0;
  @State mode: RouteMode = '步行';
  @State count: number = 0;
  @State route?: IRoute = undefined;
  @State steps: ITransitStep[] = [];
  @State itinerary: boolean = false;
  @State working: boolean = false;
  @State failed: boolean = false;
  private layer?: RouteLayer;
  private request = 0;
  private panelHeight = 0;

  aboutToAppear(): void {
    this.layer = this.scene!.startRoute((point: IPoint) => {
      if (this.busy || this.guidance || this.layer?.guiding) return;
      try {
        this.draft!.add(point);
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
    showNotice(this.getUIContext(), message, 180);
  }

  private update(): void {
    const current = ++this.request;
    this.count = this.draft!.points.length;
    this.mode = this.draft!.mode;
    this.route = undefined;
    this.steps = [];
    this.itinerary = false;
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
    this.steps = route.transit ?? [];
    this.working = false;
  }

  private summary(): string {
    if (!this.route) return '';
    const time = routeTime(this.route.seconds, this.l10n);
    return routeLength(this.route.meters) + (time ? ' · ' + time : '') +
      (this.steps.length ? '' : ' · ' + this.l10n.t('{0} 点', this.count));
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
      Row({ space: 4 }) {
        SymbolGlyph(icon).fontSize(17).fontColor([this.mode === label ? $r('app.color.blue') : $r('app.color.muted')])
        Text(this.l10n.t(label)).maxLines(1).minFontSize(11).maxFontSize(14).flexShrink(1).fontWeight(FontWeight.Medium)
          .fontColor(this.mode === label ? $r('app.color.blue') : $r('app.color.muted'))
      }
    }.height(38).layoutWeight(1).borderRadius(11)
    .backgroundColor(this.mode === label ? $r('app.color.surface') : Color.Transparent)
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
      SymbolGlyph(icon).fontSize(19).fontColor([$r('app.color.ink')])
    }.width(40).height(40).backgroundColor(Color.Transparent).accessibilityText(title)
    .enabled(enabled()).onClick(click)
  }

  @Builder
  private action(title: string, primary: boolean, click: () => void) {
    Button({ type: ButtonType.Capsule }) {
      Text(title).fontWeight(FontWeight.Medium).maxLines(1).minFontSize(12).maxFontSize(15)
        .fontColor(primary ? Color.White : $r('app.color.blue'))
    }.layoutWeight(1).height(44).backgroundColor(primary ? '#0061D9' : $r('app.color.soft'))
    .accessibilityText(title).onClick(click)
  }

  @Builder
  private overview() {
    this.tool($r('sys.symbol.arrow_up_left_and_arrow_down_right'), this.l10n.t('全览路线'), () => !!this.route, () => {
      if (!this.route) return;
      try {
        this.scene!.track(false);
        const margin = this.getUIContext().vp2px(28);
        this.layer!.overview(this.route, this.draft!.points, {
          left: margin + this.left, right: margin + this.right, top: margin + this.top, bottom: margin + this.panelHeight
        });
      } catch {
        this.notice(this.l10n.t('无法显示路线全览，请手动缩放。'));
      }
    })
  }

  private progressText(info: IGuidance): string {
    if (info.state === '已到达') return this.l10n.t('全程 {0}', routeLength(this.route!.meters));
    const time = routeTime(info.seconds, this.l10n);
    return this.l10n.t('剩余 {0}', routeLength(info.meters)) + (time ? ' · ' + this.l10n.t('约 {0}', time) : '');
  }

  private instruction(info: IGuidance): string {
    const cue = info.cue(this.l10n);
    if (info.state === '沿线行进') return cue;
    return this.l10n.t(info.state) + (cue ? ' · ' + cue : '');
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
                Text(this.l10n.t('步行 {0}', routeLength(step.meters))).fontSize(14).fontColor($r('app.color.muted'))
              } else {
                SymbolGlyph($r('sys.symbol.bus_fill')).fontSize(20).fontColor([$r('app.color.blue')]).width(24)
                Column({ space: 5 }) {
                  Row({ space: 8 }) {
                    Text(step.line || this.l10n.t('公交')).fontSize(16).fontWeight(FontWeight.Bold).fontColor($r('app.color.blue'))
                      .layoutWeight(1)
                    Text(step.stops ? this.l10n.t('{0} 站', step.stops) : routeLength(step.meters))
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
          .minFontSize(14).maxFontSize(20).maxLines(2).fontWeight(FontWeight.Bold)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
          .fontColor(this.guidance!.state === '偏离路线' ? $r('app.color.warning') : $r('app.color.ink'))
        Text(this.progressText(this.guidance!)).minFontSize(11).maxFontSize(14).maxLines(1)
          .fontColor($r('app.color.muted'))
      }.layoutWeight(1).alignItems(HorizontalAlign.Start)
      if (this.steps.length) {
        this.tool($r('sys.symbol.bus_fill'), this.l10n.t('查看乘车详情'), () => true, () => { this.itinerary = true; })
      }
      this.overview()
      Button({ type: ButtonType.Circle }) {
        SymbolGlyph(this.following ? $r('sys.symbol.location_north_up_right_fill') : $r('sys.symbol.location_north_up_right'))
          .fontSize(20).fontColor([$r('app.color.blue')])
      }.width(40).height(40).backgroundColor($r('app.color.soft')).accessibilityText(this.l10n.t('回到当前位置'))
        .onClick(() => this.follow())
    }.constraintSize({ minHeight: 52 }).width('100%')
    Progress({ value: this.guidance!.fraction * 100, total: 100, type: ProgressType.Linear })
      .width('100%').height(4).style({ strokeWidth: 4 }).color($r('app.color.blue')).backgroundColor($r('app.color.separator'))
    Row({ space: 10 }) {
      Button(this.running ? (this.paused ? this.l10n.t('记录已暂停') : this.l10n.t('停止记录')) : this.l10n.t('记录探索'))
        .height(44).layoutWeight(1).fontSize(15).fontColor(this.running ? $r('app.color.red') : $r('app.color.blue'))
        .backgroundColor($r('app.color.canvas')).onClick(() => this.record())
      this.action(this.l10n.t('结束导航'), true, () => this.close())
    }.width('100%')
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
            Text(this.summary()).fontColor($r('app.color.muted')).minFontSize(11).maxFontSize(13).maxLines(2)
          }.layoutWeight(1).alignItems(HorizontalAlign.Start)
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.blue')])
        }.layoutWeight(1).constraintSize({ minHeight: 40 }).padding({ right: 8 }).accessibilityText(this.l10n.t('{0}，查看乘车详情', this.lines()))
          .onClick(() => { this.itinerary = true; })
      } else {
        Text(this.working ? (this.mode === '公交' ? this.l10n.t('正在规划 · 不坐地铁') : this.l10n.t('正在规划…')) :
          this.summary() || (this.count ? this.l10n.t('点地图选择终点') : this.l10n.t('点地图选择起点')) + (this.mode === '公交' ? this.l10n.t(' · 不坐地铁') : ''))
          .fontWeight(FontWeight.Bold).minFontSize(12).maxFontSize(16).maxLines(2)
          .fontColor($r('app.color.ink')).layoutWeight(1)
      }
      this.overview()
      this.tool($r('sys.symbol.undo'), this.l10n.t('撤销上一个点'), () => this.count > 0, () => {
        this.draft!.undo();
        this.update();
      })
      this.tool($r('sys.symbol.trash'), this.l10n.t('清空路线'), () => this.count > 0, () => this.clear())
      this.tool($r('sys.symbol.xmark'), this.l10n.t('退出规划'), () => true, () => this.close())
    }.width('100%').constraintSize({ minHeight: 40 })
    Row({ space: 2 }) {
      this.travel('步行', $r('sys.symbol.figure_walk'))
      this.travel('骑行', $r('sys.symbol.bicycle'))
      this.travel('驾车', $r('sys.symbol.car_fill'))
      this.travel('公交', $r('sys.symbol.bus_fill'))
    }.width('100%').padding(3).borderRadius(14).backgroundColor($r('app.color.canvas'))
    Row({ space: 8 }) {
      this.action(this.l10n.t('导出 GPX'), false, () => this.save(false))
      this.action(this.l10n.t('导入探索'), false, () => this.save(true))
      this.action(this.l10n.t('沿线导航'), true, () => { if (this.route) this.guide(this.route); })
    }.width('100%').enabled(!!this.route)
  }

  build() {
    Column({ space: 8 }) {
      if (this.guidance) {
        this.navigation()
      } else {
        this.planner()
      }
    }.width('100%').enabled(!this.busy).backgroundColor($r('app.color.surface'))
    .borderRadius({ topLeft: 18, topRight: 18 })
    .padding({ left: this.getUIContext().px2vp(this.left) + 16, right: this.getUIContext().px2vp(this.right) + 16,
      top: 6, bottom: this.getUIContext().px2vp(this.bottom) + 10 })
    .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
    .bindSheet($$this.itinerary, this.journey(), {
      preferType: SheetType.BOTTOM, height: SheetSize.FIT_CONTENT, showClose: false, backgroundColor: $r('app.color.surface')
    })
    .onAreaChange((_old: Area, area: Area) => {
      this.panelHeight = this.getUIContext().vp2px(Number(area.height));
    })
  }
}
