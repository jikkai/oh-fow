import type { Drawing } from '../core/Drawing';
import type { ICell } from '../core/Fog';
import type { MapScene } from '../services/MapScene';
import { Localizer } from '../core/Localizer';
import { overEditTools } from '../core/MapLayout';
import { showNotice } from './Feedback';

type Tool = '移动' | '绘制' | '连线';

@Component
export struct DrawingPanel {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require edit?: Drawing;
  @Require scene?: MapScene;
  @Require cancel: () => void = () => {};
  @Require save: () => void = () => {};
  @Require exportTrack: () => void = () => {};
  @Prop busy: boolean = false;
  @Prop floating: boolean = false;
  @StorageLink('statusBarHeight') top: number = 0;
  @StorageLink('safeLeft') left: number = 0;
  @StorageLink('safeRight') right: number = 0;
  @StorageLink('navigationHeight') bottom: number = 0;
  @State tool: Tool = '绘制';
  @State added: number = 0;
  @State undo: boolean = false;
  @State redo: boolean = false;
  @State connected: boolean = false;
  @State working: boolean = false;
  private canvas = new CanvasRenderingContext2D(new RenderingContextSettings(true));
  private samples: ICell[] = [];
  private anchor?: ICell;
  private alive = false;

  aboutToAppear(): void {
    this.alive = true;
    this.scene!.setDrawing(true);
  }

  aboutToDisappear(): void {
    this.alive = false;
    this.scene?.setDrawing(false);
  }

  private refresh(): void {
    const edit = this.edit!;
    this.undo = edit.canUndo;
    this.redo = edit.canRedo;
    this.added = edit.added;
    this.scene!.previewEdit(edit);
    this.syncAnchor();
  }

  private finishLine(): void {
    this.edit!.endLine();
    this.syncAnchor();
  }

  private syncAnchor(): void {
    this.connected = !!this.edit!.anchor;
    this.scene!.lineAnchor(this.edit!).catch(() => {
      if (this.alive) showNotice(this.getUIContext(), this.l10n.t('无法更新连线端点'), 140);
    });
  }

  private reset(): void {
    this.samples = [];
    this.anchor = undefined;
    this.canvas.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private preview(p: TouchObject, from?: ICell): void {
    const c = this.canvas;
    const ui = this.getUIContext();
    if (this.tool === '连线') c.clearRect(0, 0, c.width, c.height);
    if (from) {
      c.beginPath();
      c.moveTo(ui.px2vp(from.x), ui.px2vp(from.y));
      c.lineTo(p.x, p.y);
      c.lineCap = 'round';
      c.lineWidth = 5;
      c.strokeStyle = '#FFFFFF';
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = '#0068F1';
      c.stroke();
    }
    if (!from || this.tool === '连线') {
      c.beginPath();
      c.arc(p.x, p.y, this.tool === '连线' ? 6 : 2, 0, Math.PI * 2);
      c.fillStyle = '#0068F1';
      c.fill();
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 1.5;
      c.stroke();
    }
  }

  private touch(event: TouchEvent): void {
    if (this.working || this.busy) return;
    const ui = this.getUIContext();
    const p = event.changedTouches[0];
    if (event.type === TouchType.Cancel || event.touches.length > 1 || !p ||
      p.x < ui.px2vp(this.left) || p.x >= this.canvas.width - ui.px2vp(this.right) ||
      p.y < ui.px2vp(this.top) || p.y >= this.canvas.height - ui.px2vp(this.bottom) ||
      overEditTools(p.x, p.y, this.canvas.width, this.canvas.height - ui.px2vp(this.bottom), this.floating)) {
      this.reset();
      return;
    }
    const line = this.tool === '连线';
    const point: ICell = { x: ui.vp2px(p.x), y: ui.vp2px(p.y) };
    if (event.type === TouchType.Down) {
      this.reset();
      if (line) this.anchor = this.scene!.anchorPixel();
    } else if (!this.samples.length) return;
    const last = this.samples[this.samples.length - 1];
    if (line) {
      this.samples = [point];
      this.preview(p, this.anchor);
    } else if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= ui.vp2px(this.samples.length === 1 ? 2 : 0.5)) {
      this.samples.push(point);
      this.preview(p, last);
    }
    if (event.type !== TouchType.Up) return;
    this.working = true;
    this.scene!.drawStroke(this.edit!, this.samples, line).then(() => {
      if (this.alive) this.refresh();
    }).catch((error: Error) => {
      if (!this.alive) return;
      showNotice(ui, this.l10n.error(error.message, '坐标转换失败，请重新绘制。'), 140);
    }).finally(() => {
      if (!this.alive) return;
      this.reset();
      this.working = false;
    });
  }

  @Builder
  private mode(label: Tool) {
    Button({ type: ButtonType.Normal }) {
      Text(this.l10n.t(label)).fontWeight(FontWeight.Medium).maxLines(1).minFontSize(11).maxFontSize(15)
        .fontColor(this.tool === label ? $r('app.color.blue') : $r('app.color.muted'))
    }.layoutWeight(1).height(36).borderRadius(11)
    .backgroundColor(this.tool === label ? $r('app.color.surface') : Color.Transparent)
    .accessibilityText(this.l10n.t(label)).accessibilitySelected(this.tool === label)
    .onClick(() => {
      if (label === this.tool) return;
      this.reset();
      if (label === '绘制' && this.connected) this.finishLine();
      this.scene!.setDrawing(label !== '移动');
      this.tool = label;
    })
  }

  @Builder
  private history(icon: Resource, label: string, enabled: () => boolean, action: () => void) {
    Button({ type: ButtonType.Circle }) {
      SymbolGlyph(icon).fontSize(19).fontColor([$r('app.color.blue')])
    }.height(40).width(40).backgroundColor(Color.Transparent).enabled(enabled())
    .accessibilityText(label).onClick(() => {
      action();
      this.refresh();
    })
  }

  build() {
    Stack({ alignContent: Alignment.Bottom }) {
      if (this.tool !== '移动') {
        Canvas(this.canvas).width('100%').height('100%')
          .onReady(() => { this.reset(); })
          .hitTestBehavior(HitTestMode.Block).onTouch((event: TouchEvent) => this.touch(event))
      }
      if (this.connected) {
        Button(this.l10n.t('结束本段')).fontSize(14).fontWeight(FontWeight.Medium).height(38)
          .backgroundColor($r('app.color.surface')).fontColor($r('app.color.blue'))
          .shadow({ radius: 10, color: '#30112338', offsetY: 2 })
          .position({ right: this.getUIContext().px2vp(this.right) + 14, bottom: this.getUIContext().px2vp(this.bottom) + (this.floating ? 140 : 124) })
          .enabled(!this.working && !this.busy).onClick(() => this.finishLine())
      }
      Column({ space: 4 }) {
        Row() {
          Button(this.l10n.t('取消')).width(66).height(40).fontSize(15).padding(0)
            .fontColor($r('app.color.blue')).backgroundColor(Color.Transparent).onClick(this.cancel)
          Text(this.undo ? this.l10n.t('新增 {0}', this.l10n.units.change(this.added)) : this.l10n.t('绘制路线'))
            .fontWeight(FontWeight.Bold).maxLines(1).minFontSize(12).maxFontSize(16)
            .fontColor($r('app.color.ink')).layoutWeight(1).textAlign(TextAlign.Center)
          Button(this.l10n.t('保存')).width(66).height(36).fontSize(15).padding(0)
            .fontColor(Color.White).backgroundColor('#0061D9').enabled(this.added > 0).onClick(this.save)
        }.width('100%').height(48)
        Row({ space: 2 }) {
          Row({ space: 2 }) {
            this.mode('移动')
            this.mode('绘制')
            this.mode('连线')
          }.layoutWeight(1).padding(3).borderRadius(14).backgroundColor($r('app.color.canvas'))
          this.history($r('sys.symbol.undo'), this.l10n.t('撤销'), () => this.undo, () => this.edit!.undo())
          this.history($r('sys.symbol.redo'), this.l10n.t('重做'), () => this.redo, () => this.edit!.redo())
          Button(this.l10n.t('导出 GPX')).fontSize(13).height(38).padding({ left: 8, right: 8 })
            .backgroundColor($r('app.color.soft')).fontColor($r('app.color.blue'))
            .enabled(this.undo).onClick(this.exportTrack)
        }.width('100%').height(46)
      }.width('100%').constraintSize({ maxWidth: 600 }).backgroundColor($r('app.color.surface'))
        .enabled(!this.working && !this.busy)
        .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: this.floating ? 16 : 0, bottomRight: this.floating ? 16 : 0 })
        .margin({ bottom: this.floating ? this.getUIContext().px2vp(this.bottom) + 16 : 0 })
        .padding({ top: 6, bottom: this.floating ? 8 : this.getUIContext().px2vp(this.bottom) + 8,
          left: this.getUIContext().px2vp(this.left) + 12, right: this.getUIContext().px2vp(this.right) + 12 })
        .shadow({ radius: 15, color: '#24112338', offsetY: -1 })
    }.width('100%').height('100%').hitTestBehavior(HitTestMode.Transparent)
  }
}
