import type { Eraser, IGrid } from '../core/Eraser';
import type { ICell } from '../core/Fog';
import type { MapScene } from '../services/MapScene';
import { gridCell } from '../core/Eraser';
import { Localizer } from '../core/Localizer';
import { overEditTools } from '../core/MapLayout';
import { showNotice } from './Feedback';

@Component
export struct EraserPanel {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require edit?: Eraser;
  @Require scene?: MapScene;
  cancel: () => void = () => {};
  save: () => void = () => {};
  @Prop floating: boolean = false;
  @StorageLink('statusBarHeight') top: number = 0;
  @StorageLink('safeLeft') safeLeft: number = 0;
  @StorageLink('safeRight') safeRight: number = 0;
  @StorageLink('navigationHeight') bottom: number = 0;
  @State tool: string = '移动';
  private grid?: IGrid;
  private gridSerial = 0;
  private activeTap = false;
  private cells: CanvasRenderingContext2D = new CanvasRenderingContext2D(new RenderingContextSettings(true));
  @State brushIndex: number = 1;
  @State removed: number = 0;
  @State undo: boolean = false;
  @State redo: boolean = false;
  @State busy: boolean = false;
  private radius: number[] = [9, 18, 30];
  private points: ICell[] = [];
  private canvas: CanvasRenderingContext2D = new CanvasRenderingContext2D(new RenderingContextSettings(true));

  aboutToDisappear(): void {
    this.gridSerial++;
    this.scene?.setDrawing(false);
  }

  private toast(text: string): void {
    showNotice(this.getUIContext(), text, 135);
  }

  private refresh(): void {
    this.undo = this.edit!.canUndo;
    this.redo = this.edit!.canRedo;
    this.removed = this.edit!.removed;
    this.scene!.previewEdit(this.edit);
    if (this.tool === '单格') this.paintGrid();
  }

  private loadGrid(): void {
    const serial = ++this.gridSerial;
    const ui = this.getUIContext();
    this.busy = true;
    this.grid = undefined;
    this.scene!.cellGrid(ui.vp2px(this.cells.width), ui.vp2px(1)).then((grid: IGrid) => {
      if (this.gridSerial !== serial) return;
      this.grid = grid;
      this.paintGrid();
    }).catch(() => {
      if (this.gridSerial !== serial) return;
      this.toast(this.l10n.t('地图尚未稳定，请重新选择单格。'));
      this.tool = '移动';
      this.scene!.setDrawing(false);
    }).finally(() => { if (this.gridSerial === serial) this.busy = false; });
  }

  private paintGrid(): void {
    const grid = this.grid;
    if (!grid) return;
    const ctx = this.cells;
    const step = grid.step;
    ctx.clearRect(0, 0, ctx.width, ctx.height);
    ctx.save();
    ctx.beginPath();
    const topInset = this.getUIContext().px2vp(this.top);
    ctx.rect(0, topInset, ctx.width, ctx.height - topInset);
    ctx.clip();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = '#75FFFFFF';
    ctx.beginPath();
    for (let x = Math.round(grid.left); x <= grid.left + ctx.width / step + 0.5; x++) {
      const left = (x - grid.left - 0.5) * step;
      ctx.moveTo(left, 0);
      ctx.lineTo(left, ctx.height);
      for (let y = Math.round(grid.top); y <= grid.top + ctx.height / step + 0.5; y++) {
        const top = (y - grid.top - 0.5) * step;
        if (x === Math.round(grid.left)) {
          ctx.moveTo(0, top);
          ctx.lineTo(ctx.width, top);
        }
        if (!this.edit!.occupied(x, y, true)) continue;
        ctx.fillStyle = this.edit!.occupied(x, y) ? '#9F0073E8' : '#D6D44542';
        ctx.fillRect(left + 1, top + 1, step - 2, step - 2);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  private insideMap(p: TouchObject): boolean {
    const ui = this.getUIContext();
    return p.x >= ui.px2vp(this.safeLeft) && p.x < this.canvas.width - ui.px2vp(this.safeRight) &&
      p.y >= ui.px2vp(this.top) && p.y < this.canvas.height - ui.px2vp(this.bottom) &&
      !overEditTools(p.x, p.y, this.canvas.width, this.canvas.height - ui.px2vp(this.bottom), this.floating);
  }

  private singleTouch(event: TouchEvent): void {
    const grid = this.grid;
    if (!grid || this.busy) return;
    if (event.type === TouchType.Cancel || event.touches.length > 1) {
      this.activeTap = false;
      this.resetStroke();
      return;
    }
    if (event.type === TouchType.Down) this.activeTap = true;
    if (!this.activeTap) return;
    this.resetStroke();
    const p = event.changedTouches[0];
    if (!p || !this.insideMap(p)) {
      this.activeTap = false;
      return;
    }
    if (event.type === TouchType.Up) {
      this.activeTap = false;
      if (this.edit!.eraseCell(gridCell(grid, p.x, p.y))) this.refresh();
      else this.toast(this.l10n.t('此格没有探索记录'));
      return;
    }
    const x = (Math.round(grid.left + p.x / grid.step) - grid.left - 0.5) * grid.step;
    const y = (Math.round(grid.top + p.y / grid.step) - grid.top - 0.5) * grid.step;
    this.canvas.fillStyle = '#F6A331';
    this.canvas.fillRect(x, y, grid.step, grid.step);
  }

  private resetStroke(): void {
    this.points = [];
    this.canvas.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private touch(event: TouchEvent): void {
    if (this.busy) return;
    if (event.type === TouchType.Cancel || event.touches.length > 1) {
      this.resetStroke();
      return;
    }
    const p = event.changedTouches[0];
    if (!p || !this.insideMap(p)) {
      this.resetStroke();
      return;
    }
    const radius = this.radius[this.brushIndex];
    if (event.type === TouchType.Down) {
      this.resetStroke();
      this.canvas.fillStyle = '#E65550';
      this.canvas.strokeStyle = '#E65550';
      this.canvas.lineWidth = radius * 2;
      this.canvas.lineCap = 'round';
      this.canvas.beginPath();
      this.canvas.arc(p.x, p.y, radius, 0, Math.PI * 2);
      this.canvas.fill();
    } else if (!this.points.length) return;
    const ui = this.getUIContext();
    const last = this.points[this.points.length - 1];
    if (last) {
      this.canvas.beginPath();
      this.canvas.moveTo(ui.px2vp(last.x), ui.px2vp(last.y));
      this.canvas.lineTo(p.x, p.y);
      this.canvas.stroke();
    }
    this.points.push({ x: ui.vp2px(p.x), y: ui.vp2px(p.y) });
    if (event.type !== TouchType.Up) return;
    this.busy = true;
    this.scene!.eraseStroke(this.edit!, this.points, this.getUIContext().vp2px(radius))
      .then((changed: boolean) => {
        if (changed) this.refresh();
        else this.toast(this.l10n.t('没有擦到已探索区域'));
      }).catch((e: Error) => this.toast(this.l10n.error(e.message, '坐标转换失败，请重新擦除。')))
      .finally(() => {
        this.resetStroke();
        this.busy = false;
      });
  }

  @Builder
  private mode(label: string) {
    Button({ type: ButtonType.Capsule }) {
      Text(this.l10n.t(label)).maxLines(1).minFontSize(11).maxFontSize(15)
        .fontColor(this.tool === label ? $r('app.color.blue') : $r('app.color.muted'))
    }.height(36).padding({ left: 2, right: 2 }).layoutWeight(1)
      .accessibilityText(this.l10n.t(label)).accessibilitySelected(this.tool === label)
      .backgroundColor(this.tool === label ? $r('app.color.surface') : Color.Transparent)
      .onClick(() => {
        if (this.tool === label) return;
        if (label === '涂抹' && !this.scene!.canDraw()) {
          this.toast(this.l10n.t('请放大到街道级别再涂抹'));
          return;
        }
        this.gridSerial++;
        this.activeTap = false;
        this.grid = undefined;
        this.tool = label;
        this.scene!.setDrawing(label !== '移动');
      })
  }

  build() {
    Stack({ alignContent: Alignment.Bottom }) {
      if (this.tool === '单格') {
        Canvas(this.cells).width('100%').height('100%').hitTestBehavior(HitTestMode.None)
          .onReady(() => this.loadGrid())
      }
      if (this.tool !== '移动') {
        Canvas(this.canvas).width('100%').height('100%')
          .onReady(() => { this.activeTap = false; this.resetStroke(); }).opacity(0.7)
          .hitTestBehavior(HitTestMode.Block).onTouch((event: TouchEvent) => {
            if (this.tool === '单格') this.singleTouch(event);
            else this.touch(event);
          })
      }
      Column({ space: 4 }) {
        Row() {
          Button(this.l10n.t('取消')).height(40).fontSize(15).backgroundColor(Color.Transparent).fontColor($r('app.color.blue'))
            .onClick(this.cancel)
          Column({ space: 2 }) {
            Text(this.undo ? this.l10n.t('待擦除 {0}', this.l10n.units.change(this.removed)) : this.l10n.t('橡皮擦'))
              .minFontSize(12).maxFontSize(16).fontWeight(FontWeight.Bold).maxLines(1).fontColor($r('app.color.ink'))
            Text(this.tool === '单格' ? this.l10n.t('点蓝格擦除，红格待保存') : this.tool === '涂抹' ? this.l10n.t('在轨迹上涂抹，松手预览') : this.l10n.t('移动或缩放，选择要擦除的区域'))
              .minFontSize(11).maxFontSize(12).maxLines(2).textAlign(TextAlign.Center).fontColor($r('app.color.muted'))
          }.layoutWeight(1)
          Button(this.l10n.t('保存')).height(36).fontSize(15).backgroundColor('#0061D9').fontColor(Color.White)
            .enabled(this.undo).opacity(this.undo ? 1 : 0.4).onClick(this.save)
        }.width('100%').constraintSize({ minHeight: 48 })
        Row() {
          Row() {
            Row() {
              this.mode('移动')
              this.mode('单格')
              this.mode('涂抹')
            }.padding(3).backgroundColor($r('app.color.canvas')).borderRadius(24)
              .width('100%').constraintSize({ maxWidth: 192 })
          }.layoutWeight(1).margin({ right: 4 })
          if (this.tool === '涂抹') {
            ForEach(this.radius, (radius: number, i: number) => {
              Button({ type: ButtonType.Circle }) {
                Circle({ width: 7 + i * 5, height: 7 + i * 5 })
                  .fill(i === this.brushIndex ? $r('app.color.blue') : $r('app.color.muted'))
              }.width(34).height(38).backgroundColor(i === this.brushIndex ? $r('app.color.soft') : Color.Transparent)
                .accessibilityText([this.l10n.t('小号橡皮擦'), this.l10n.t('中号橡皮擦'), this.l10n.t('大号橡皮擦')][i]).onClick(() => { this.brushIndex = i; })
            }, (r: number) => String(r))
          }
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph($r('sys.symbol.undo')).fontSize(19).fontColor([$r('app.color.blue')])
          }.width(38).height(40).backgroundColor(Color.Transparent).enabled(this.undo).opacity(this.undo ? 1 : 0.3)
            .accessibilityText(this.l10n.t('撤销')).onClick(() => { this.edit!.undo(); this.refresh(); })
          Button({ type: ButtonType.Circle }) {
            SymbolGlyph($r('sys.symbol.redo')).fontSize(19).fontColor([$r('app.color.blue')])
          }.width(38).height(40).backgroundColor(Color.Transparent).enabled(this.redo).opacity(this.redo ? 1 : 0.3)
            .accessibilityText(this.l10n.t('重做')).onClick(() => { this.edit!.redo(); this.refresh(); })
        }.width('100%').height(46)
      }.width('100%').constraintSize({ maxWidth: 600 }).backgroundColor($r('app.color.surface'))
        .enabled(!this.busy)
        .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: this.floating ? 16 : 0, bottomRight: this.floating ? 16 : 0 })
        .margin({ bottom: this.floating ? this.getUIContext().px2vp(this.bottom) + 16 : 0 })
        .padding({ top: 6, bottom: this.floating ? 8 : this.getUIContext().px2vp(this.bottom) + 8,
          left: this.getUIContext().px2vp(this.safeLeft) + 10, right: this.getUIContext().px2vp(this.safeRight) + 10 })
        .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
    }.width('100%').height('100%').hitTestBehavior(HitTestMode.Transparent)
  }
}
