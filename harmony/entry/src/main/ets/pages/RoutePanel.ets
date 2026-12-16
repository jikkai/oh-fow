import type { IPoint } from '../core/Fog';
import type { IRoute, RouteDraft, RouteMode } from '../core/Route';
import type { MapScene } from '../services/MapScene';
import type { RouteLayer } from '../services/RouteLayer';
import { showNotice } from './Feedback';

@Component
export struct RoutePanel {
  @Require scene?: MapScene;
  @Require draft?: RouteDraft;
  @Require close: () => void = () => {};
  @Require output: (merge: boolean, data: () => Promise<Uint8Array>) => void = () => {};
  @Prop busy: boolean = false;
  @StorageLink('statusBarHeight') top: number = 0;
  @StorageLink('safeLeft') left: number = 0;
  @StorageLink('safeRight') right: number = 0;
  @StorageLink('navigationHeight') bottom: number = 0;
  @State mode: RouteMode = '步行';
  @State count: number = 0;
  @State summary: string = '';
  @State working: boolean = false;
  @State failed: boolean = false;
  private layer?: RouteLayer;
  private route?: IRoute;
  private request = 0;
  private panelHeight = 0;

  aboutToAppear(): void {
    this.layer = this.scene!.startRoute((point: IPoint) => {
      if (this.busy) return;
      try {
        this.draft!.add(point);
        this.update();
      } catch (error) {
        this.notice((error as Error).message);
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
    this.summary = '';
    this.failed = false;
    this.working = this.count > 1;
    this.redraw(current).catch((error: Error) => {
      if (current !== this.request) return;
      this.working = false;
      this.failed = true;
      this.notice(/[\u4e00-\u9fa5]/.test(error.message) ? error.message : '无法显示路线，请重试。');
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
    const length = route.meters < 1000 ? Math.round(route.meters) + ' m' : (route.meters / 1000).toFixed(2) + ' km';
    const minutes = Math.ceil(route.seconds / 60);
    const time = minutes >= 60 ? Math.floor(minutes / 60) + ' 小时' + (minutes % 60 ? ' ' + minutes % 60 + ' 分' : '') :
      minutes + ' 分钟';
    this.summary = length + (minutes ? ' · ' + time : '') + ' · ' + this.count + ' 点';
    this.working = false;
  }

  private clear(): void {
    this.getUIContext().showAlertDialog({
      message: '清空当前路线和所有选点？',
      primaryButton: { value: '取消', action: () => {} },
      secondaryButton: { value: '清空', action: () => { this.draft!.clear(); this.update(); } }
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
        Text(label).fontSize(14).fontWeight(FontWeight.Medium)
          .fontColor(this.mode === label ? $r('app.color.blue') : $r('app.color.muted'))
      }
    }.height(38).layoutWeight(1).borderRadius(11)
    .backgroundColor(this.mode === label ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText(label).accessibilitySelected(this.mode === label)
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

  build() {
    Column({ space: 8 }) {
      Row() {
        if (this.failed) {
          Button('重新规划').height(36).fontSize(14).fontColor($r('app.color.blue')).backgroundColor($r('app.color.soft'))
            .onClick(() => this.update())
          Blank()
        } else {
          Text(this.working ? '正在规划…' : this.summary || (this.count ? '点地图选择终点' : '点地图选择起点'))
            .fontWeight(FontWeight.Bold).minFontSize(12).maxFontSize(16).maxLines(1)
            .fontColor($r('app.color.ink')).layoutWeight(1)
        }
        this.tool($r('sys.symbol.arrow_up_left_and_arrow_down_right'), '全览路线', () => !!this.summary, () => {
          if (!this.route) return;
          try {
            const margin = this.getUIContext().vp2px(28);
            this.layer!.overview(this.route, this.draft!.points, {
              left: margin + this.left, right: margin + this.right, top: margin + this.top, bottom: margin + this.panelHeight
            });
          } catch {
            this.notice('无法显示路线全览，请手动缩放。');
          }
        })
        this.tool($r('sys.symbol.undo'), '撤销上一个点', () => this.count > 0, () => {
          this.draft!.undo();
          this.update();
        })
        this.tool($r('sys.symbol.trash'), '清空路线', () => this.count > 0, () => this.clear())
        this.tool($r('sys.symbol.xmark'), '退出规划', () => true, () => this.close())
      }.width('100%').height(40)
      Row({ space: 2 }) {
        this.travel('步行', $r('sys.symbol.figure_walk'))
        this.travel('骑行', $r('sys.symbol.bicycle'))
        this.travel('驾车', $r('sys.symbol.car_fill'))
        this.travel('直线', $r('sys.symbol.line_diagonal'))
      }.width('100%').padding(3).borderRadius(14).backgroundColor($r('app.color.canvas'))
      Row({ space: 10 }) {
        Button('导出 GPX').layoutWeight(1).height(44).fontSize(15).fontColor($r('app.color.blue'))
          .backgroundColor($r('app.color.soft')).onClick(() => this.save(false))
        Button('导入探索').layoutWeight(1).height(44).fontSize(15).fontColor(Color.White)
          .backgroundColor('#0061D9').onClick(() => this.save(true))
      }.width('100%').enabled(!!this.summary)
    }.width('100%').enabled(!this.busy).backgroundColor($r('app.color.surface'))
    .borderRadius({ topLeft: 18, topRight: 18 })
    .padding({ left: this.getUIContext().px2vp(this.left) + 16, right: this.getUIContext().px2vp(this.right) + 16,
      top: 6, bottom: this.getUIContext().px2vp(this.bottom) + 10 })
    .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
    .onAreaChange((_old: Area, area: Area) => {
      this.panelHeight = this.getUIContext().vp2px(Number(area.height));
    })
  }
}
