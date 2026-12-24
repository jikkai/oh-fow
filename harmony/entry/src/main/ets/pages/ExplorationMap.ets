import type { AnimatorResult } from '@kit.ArkUI';
import type { IAtlas, IDotMap, IDotPositions } from '../core/Atlas';
import type { IExploration } from '../core/Exploration';
import type { IPoint } from '../core/Fog';
import type { Storage } from '../services/Storage';
import { accessibility } from '@kit.AccessibilityKit';
import { atlas, COLUMNS, detailedAtlas, dotPositions, ROWS } from '../core/Atlas';
import { coordinateText } from '../core/Exploration';
import { Localizer } from '../core/Localizer';
import { showNotice } from './Feedback';

@Component
export struct ExplorationMap {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require currentStore: () => Storage;
  @Require locate: (point?: IPoint) => void = () => {};
  @Prop @Watch('onProgress') statistics: IExploration = { count: 0 };
  @State focused: boolean = true;
  @State canFocus: boolean = false;
  private canvas = new CanvasRenderingContext2D(new RenderingContextSettings(true));
  private land = new Uint8Array(0);
  private library?: Storage;
  private blockCount = -1;
  private detailed = false;
  private maps?: IAtlas;
  private motion?: AnimatorResult;
  private progress = 1;

  aboutToAppear(): void {
    try {
      this.land = this.getUIContext().getHostContext()!.resourceManager.getRawFileContentSync('land.bin');
    } catch {
      showNotice(this.getUIContext(), this.l10n.t('点阵底图加载失败，仅显示探索足迹。'));
    }
  }

  aboutToDisappear(): void {
    this.motion?.cancel();
    this.motion = undefined;
  }

  private onProgress(): void {
    const store = this.currentStore();
    if (this.library !== store) {
      this.motion?.cancel();
      this.motion = undefined;
      this.focused = true;
      this.progress = 1;
    } else if (!this.detailed && this.blockCount === store.blocks.size) {
      // Inside an existing block the overview dot stays in the same place.
      return;
    }
    this.maps = undefined;
    this.draw();
  }

  private toggle(): void {
    if (!this.canFocus) return;
    this.focused = !this.focused;
    const end = this.focused ? 1 : 0;
    this.motion?.cancel();
    if (accessibility.isAnimationReduceEnabledSync()) {
      this.motion = undefined;
      this.progress = end;
      this.draw();
      return;
    }
    const motion = this.getUIContext().createAnimator({
      duration: Math.max(150, Math.round(560 * Math.abs(end - this.progress))),
      easing: 'ease-in-out', delay: 0, fill: 'forwards', direction: 'normal',
      iterations: 1, begin: this.progress, end
    });
    this.motion = motion;
    motion.onFrame = (value: number) => {
      if (this.motion !== motion) return;
      this.progress = value;
      this.draw();
    };
    motion.onFinish = () => {
      if (this.motion !== motion) return;
      this.motion = undefined;
      this.progress = end;
      this.draw();
    };
    motion.play();
  }

  private draw(): void {
    const ctx = this.canvas;
    if (!ctx.width || !ctx.height) return;
    if (!this.maps) {
      this.library = this.currentStore();
      const blocks = this.library.blocks;
      const cells = this.library.statistics.count;
      this.maps = atlas(blocks, cells, this.land);
      this.blockCount = blocks.size;
      this.detailed = detailedAtlas(this.blockCount, cells);
      this.canFocus = !!this.maps.local;
      if (!this.canFocus) {
        this.motion?.cancel();
        this.motion = undefined;
        this.focused = false;
        this.progress = 0;
      }
    }
    ctx.clearRect(0, 0, ctx.width, ctx.height);
    const local = this.maps.local;
    const t = this.progress;
    if (!local || t <= 0 || t >= 1) {
      this.paint(local && t >= 1 ? local : this.maps.global);
      return;
    }
    ctx.globalAlpha = 1 - t;
    this.paint(this.maps.global, dotPositions(local, t, false));
    ctx.globalAlpha = t;
    this.paint(local, dotPositions(local, t, true));
    ctx.globalAlpha = 1;
  }

  private paint(map: IDotMap, positions?: IDotPositions): void {
    const ctx = this.canvas;
    const width = ctx.width;
    const height = ctx.height;
    const dx = width / COLUMNS;
    const dy = height / ROWS;
    const unit = Math.min(dx, dy);

    // Keep a faint grid at street level even where the land mask lacks detail.
    for (const land of [0, 1]) {
      ctx.fillStyle = land ? '#80A7DA' : '#24486D';
      ctx.beginPath();
      const radius = unit * (land ? 0.325 : 0.18) * (positions?.spacing ?? 1);
      for (let i = 0; i < map.land.length; i++) {
        if (map.land[i] !== land) continue;
        const col = i % COLUMNS;
        const row = Math.floor(i / COLUMNS);
        const x = (positions ? positions.x[col] : col + 0.5) * dx;
        const y = (positions ? positions.y[row] : row + 0.5) * dy;
        if (x < 0 || y < 0 || x > width || y > height) continue;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    // Draw the halos together so dense groups don't accumulate opacity.
    const core = map.frame.width < 0.005 ? 1.35 : map.frame.width < 2 ? 0.62 : 0.95;
    for (const halo of [true, false]) {
      const size = unit * (halo ? core + 0.45 : core);
      ctx.beginPath();
      ctx.fillStyle = halo ? '#40FFCD65' : '#FFCF5F';
      for (let i = 0; i < map.visits.length; i++) {
        if (!map.visits[i]) continue;
        const col = i % COLUMNS;
        const row = Math.floor(i / COLUMNS);
        const x = (positions ? positions.x[col] : col + 0.5) * dx;
        const y = (positions ? positions.y[row] : row + 0.5) * dy;
        if (x < 0 || y < 0 || x > width || y > height) continue;
        ctx.moveTo(x + size, y);
        ctx.arc(x, y, size, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  @Builder
  private extreme(label: string, icon: Resource, point: () => IPoint, latitude: boolean) {
    Button({ type: ButtonType.Normal }) {
      Row({ space: 9 }) {
        SymbolGlyph(icon).fontSize(16).fontColor([$r('app.color.muted')])
        Text(this.l10n.t(label)).fontSize(14).fontColor($r('app.color.muted'))
        Text(coordinateText(point(), latitude)).layoutWeight(1).fontFeature('tnum 1')
          .maxLines(1).minFontSize(11).maxFontSize(16).textAlign(TextAlign.End)
          .fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(11).fontColor([$r('app.color.muted')])
      }.width('100%')
    }.height(44).width('100%').padding({ left: 4, right: 4 }).borderRadius(10).backgroundColor(Color.Transparent)
    .accessibilityText(this.l10n.t('在地图上查看{0}点', this.l10n.t(label)) + '，' + coordinateText(point(), latitude))
    .onClick(() => this.locate(point()))
  }

  build() {
    Column() {
      Row() {
        Text(this.l10n.t('探索范围')).fontSize(17).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink'))
        Blank()
        Button({ type: ButtonType.Normal }) {
          Row({ space: 6 }) {
            SymbolGlyph($r('sys.symbol.arrow_up_left_and_arrow_down_right')).fontSize(16).fontColor([$r('app.color.blue')])
            Text(this.l10n.t('全览')).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
          }
        }.height(44).padding({ left: 10, right: 4 }).backgroundColor(Color.Transparent)
        .accessibilityText(this.l10n.t('在地图上查看全部足迹')).onClick(() => this.locate())
      }.width('100%').padding({ left: 4 })
      Button({ type: ButtonType.Normal }) {
        Column() {
          Canvas(this.canvas).width('100%').aspectRatio(COLUMNS / ROWS)
            .onReady(() => this.draw()).hitTestBehavior(HitTestMode.None)
          Row({ space: 6 }) {
            Circle({ width: 8, height: 8 }).fill('#FFCF5F')
            Text(this.l10n.t('探索足迹')).fontSize(13).fontColor('#D8EAFF')
            Blank()
            if (this.canFocus) {
              SymbolGlyph(this.focused ? $r('sys.symbol.worldclock') : $r('sys.symbol.plus_magnifyingglass'))
                .fontSize(16).fontColor([Color.White])
              Text(this.l10n.t(this.focused ? '查看全球' : '放大足迹')).fontSize(13).fontColor(Color.White)
            }
          }.width('100%').margin({ top: 9 })
        }.width('100%').padding(12)
      }.width('100%').height('auto').padding(0).borderRadius(15).backgroundColor('#102947')
      .margin({ top: 4, bottom: 6 }).onClick(() => this.toggle()).focusable(this.canFocus)
      .accessibilityText(this.l10n.t(this.focused ? '探索范围点阵图' : '全球探索点阵图'))
      .accessibilityDescription(this.canFocus ? this.l10n.t(this.focused ? '查看全球' : '放大足迹') : '')
      if (this.statistics.bounds) {
        this.extreme('最北', $r('sys.symbol.arrow_up'), () => this.statistics.bounds!.north, true)
        this.extreme('最南', $r('sys.symbol.arrow_down'), () => this.statistics.bounds!.south, true)
        this.extreme('最西', $r('sys.symbol.arrow_left'), () => this.statistics.bounds!.west, false)
        this.extreme('最东', $r('sys.symbol.arrow_right'), () => this.statistics.bounds!.east, false)
      }
    }.width('100%').padding({ top: 6, left: 14, right: 14, bottom: 6 })
    .backgroundColor($r('app.color.surface')).borderRadius(22)
  }
}
