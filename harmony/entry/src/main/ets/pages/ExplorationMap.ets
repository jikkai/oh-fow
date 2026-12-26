import type { AnimatorResult } from '@kit.ArkUI';
import type { IAtlas, IDotMap, IDotPositions } from '../core/Atlas';
import type { IExploration } from '../core/Exploration';
import type { Storage } from '../services/Storage';
import { accessibility } from '@kit.AccessibilityKit';
import { atlas, COLUMNS, detailedAtlas, dotPositions, MIN_LAND_SPAN, ROWS } from '../core/Atlas';
import { areaText, coverageText } from '../core/Fog';
import { Localizer } from '../core/Localizer';
import { showNotice } from './Feedback';

@Component
export struct ExplorationMap {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require currentStore: () => Storage;
  @Require @Prop area: number = 0;
  @Require @Prop @Watch('onProgress') statistics: IExploration = { count: 0 };
  @State focused: boolean = false;
  @State canFocus: boolean = false;
  private canvas = new CanvasRenderingContext2D(new RenderingContextSettings(true));
  private land = new Uint8Array(0);
  private library?: Storage;
  private blockCount = -1;
  private detailed = false;
  private maps?: IAtlas;
  private motion?: AnimatorResult;
  private progress = 0;

  aboutToAppear(): void {
    try {
      this.land = this.getUIContext().getHostContext()!.resourceManager.getRawFileContentSync('land.bin');
    } catch {
      showNotice(this.getUIContext(), this.l10n.t('点阵底图加载失败，仅显示探索足迹。'));
    }
  }

  aboutToDisappear(): void {
    this.stopMotion();
  }

  private stopMotion(): void {
    // cancel() can emit a final frame. Ignore it so a reversal starts where we stopped.
    const motion = this.motion;
    this.motion = undefined;
    motion?.cancel();
  }

  private onProgress(): void {
    const store = this.currentStore();
    if (this.library !== store) {
      this.stopMotion();
      this.focused = false;
      this.progress = 0;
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
    this.stopMotion();
    if (this.progress === end || accessibility.isAnimationReduceEnabledSync()) {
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
      const cells = this.statistics.count;
      this.maps = atlas(blocks, cells, this.land);
      this.blockCount = blocks.size;
      this.detailed = detailedAtlas(this.blockCount, cells);
      this.canFocus = !!this.maps.local;
      if (!this.canFocus) {
        this.stopMotion();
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

    // Leave the ocean clear. Only street views need a grid in place of the coast.
    const street = map.frame.width < MIN_LAND_SPAN;
    const radius = unit * (street ? 0.18 : 0.325) * (positions?.spacing ?? 1);
    ctx.fillStyle = street ? '#325480' : '#6792CD';
    ctx.beginPath();
    for (let i = 0; i < map.land.length; i++) {
      if (!street && !map.land[i]) continue;
      const col = i % COLUMNS;
      const row = Math.floor(i / COLUMNS);
      const x = (positions ? positions.x[col] : col + 0.5) * dx;
      const y = (positions ? positions.y[row] : row + 0.5) * dy;
      if (x < 0 || y < 0 || x > width || y > height) continue;
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
    ctx.fill();

    // Draw the halos together so dense groups don't accumulate opacity.
    for (const halo of [true, false]) {
      ctx.beginPath();
      ctx.fillStyle = halo ? '#40FFCD65' : '#FFDC81';
      for (let i = 0; i < map.visits.length; i++) {
        const count = map.visits[i];
        if (!count) continue;
        const col = i % COLUMNS;
        const row = Math.floor(i / COLUMNS);
        const x = (positions ? positions.x[col] : col + 0.5) * dx;
        const y = (positions ? positions.y[row] : row + 0.5) * dy;
        if (x < 0 || y < 0 || x > width || y > height) continue;
        const size = unit * (map.frame.width < 0.005 ? (halo ? 1.8 : 1.35) :
          (halo ? Math.min(1.7, 1.1 + Math.log10(count) * 0.18) : 0.43));
        ctx.moveTo(x + size, y);
        ctx.arc(x, y, size, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  build() {
    Column() {
      Row({ space: 8 }) {
        Column({ space: 3 }) {
          Text(this.l10n.t('探索面积')).fontSize(14).fontColor('#C8DEFA')
          Text(areaText(this.area, this.l10n.locale)).maxLines(1).minFontSize(16).maxFontSize(32)
            .fontWeight(FontWeight.Bold).fontColor(Color.White)
        }.alignItems(HorizontalAlign.Start).layoutWeight(1).accessibilityGroup(true)
        if (this.canFocus) {
          Button({ type: ButtonType.Capsule }) {
            Row({ space: 5 }) {
              SymbolGlyph(this.focused ? $r('sys.symbol.arrow_down_right_and_arrow_up_left') : $r('sys.symbol.arrow_up_left_and_arrow_down_right'))
                .fontSize(14).fontColor([Color.White])
              Text(this.focused ? this.l10n.t('查看全球') : this.l10n.t('放大足迹')).fontSize(13).fontColor(Color.White)
            }.padding({ left: 12, right: 12 })
          }.backgroundColor('#24FFFFFF').height(36).constraintSize({ minWidth: 96 })
          .accessibilityText(this.l10n.t(this.focused ? '查看全球' : '放大足迹')).onClick(() => this.toggle())
        }
      }.width('100%').padding({ left: 4, right: 4 })
      Canvas(this.canvas).width('100%').aspectRatio(COLUMNS / ROWS).margin({ top: 16, bottom: 14 })
        .onReady(() => this.draw()).onClick(() => this.toggle()).enabled(this.canFocus).focusable(false)
        .accessibilityText(this.l10n.t(this.focused ? '探索范围点阵图' : '全球探索点阵图'))
        .accessibilityDescription(this.canFocus ? this.l10n.t(this.focused ? '查看全球' : '放大足迹') : '')
      Row({ space: 6 }) {
        Circle({ width: 8, height: 8 }).fill('#FFDC81')
        Text(this.l10n.t('探索足迹')).fontSize(13).fontColor('#D8EAFF')
        Row({ space: 6 }) {
          Text(this.l10n.t('全球覆盖率')).fontSize(13).fontColor('#C8DEFA')
          Text(coverageText(this.area, this.l10n.locale)).fontWeight(FontWeight.Medium).fontColor(Color.White)
            .maxLines(1).minFontSize(10).maxFontSize(14).flexShrink(1)
        }.layoutWeight(1).justifyContent(FlexAlign.End).accessibilityGroup(true)
      }.width('100%').padding({ left: 4, right: 4 })
    }.width('100%').padding({ top: 18, left: 16, right: 16, bottom: 18 }).borderRadius(22)
    .linearGradient({ angle: 150, colors: [['#124994', 0], ['#092A5A', 0.55], ['#091E3E', 1]] })
  }
}
