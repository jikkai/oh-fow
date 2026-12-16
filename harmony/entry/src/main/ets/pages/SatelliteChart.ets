import type { IConstellation, ISatellite, ISky } from '../core/Satellites';
import { constellations, visibleInSky } from '../core/Satellites';

const HIGHLIGHT = '#FFDC81';
const SKY_BLUE = '#092A5A';
const CHART_HEIGHT = 150;

@Component
export struct SatelliteChart {
  @Require @Prop @Watch('refresh') sky: ISky = { time: 0, total: 0, satellites: [] };
  @StorageLink('navigationHeight') bottom: number = 0;
  @State groups: IConstellation[] = [];
  @State expanded: boolean = false;
  private plot = new CanvasRenderingContext2D(new RenderingContextSettings(true));

  aboutToAppear(): void {
    this.groups = constellations(this.sky);
  }

  private refresh(): void {
    this.groups = constellations(this.sky);
    this.drawPlot();
  }

  private dotColor(used?: boolean, onSky: boolean = false): string {
    if (used === undefined) return '#FFFFFF';
    return used ? HIGHLIGHT : onSky ? '#87B6F2' : '#6792CD';
  }

  private drawPlot(): void {
    const ctx = this.plot;
    const center = Math.min(ctx.width, ctx.height) / 2;
    const radius = center - 5;
    if (radius <= 0) return;
    ctx.clearRect(0, 0, ctx.width, ctx.height);
    ctx.save();
    ctx.translate(ctx.width / 2, ctx.height / 2);
    const sky = ctx.createLinearGradient(0, -radius, 0, radius);
    sky.addColorStop(0, '#124994');
    sky.addColorStop(1, '#091E3E');
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6792CD';
    ctx.beginPath();
    for (let ring = 1; ring <= 3; ring++) {
      const r = ring * radius / 3;
      for (let i = 0; i < ring * 32; i++) {
        const angle = i * Math.PI / (ring * 16);
        const x = r * Math.cos(angle);
        const y = r * Math.sin(angle);
        ctx.moveTo(x + 0.78, y);
        ctx.arc(x, y, 0.78, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    ctx.strokeStyle = '#526F9C';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(0, radius);
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.stroke();
    // Mark north even when no satellites are in use.
    ctx.fillStyle = HIGHLIGHT;
    ctx.beginPath();
    ctx.moveTo(-4, -radius - 2);
    ctx.lineTo(4, -radius - 2);
    ctx.lineTo(0, -radius + 4);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = SKY_BLUE;
    // Draw satellites used in the fix last so nearby observations never hide them.
    for (const used of [false, true]) {
      for (const sat of this.sky.satellites) {
        if (!visibleInSky(sat) || !!sat.used !== used) continue;
        const r = radius * (1 - sat.elevation / 90);
        const angle = sat.azimuth * Math.PI / 180;
        const x = Math.sin(angle) * r;
        const y = -Math.cos(angle) * r;
        if (used) {
          ctx.fillStyle = '#40FFCD65';
          ctx.beginPath();
          ctx.arc(x, y, 6.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = this.dotColor(sat.used, true);
        ctx.beginPath();
        ctx.arc(x, y, used ? 3.8 : 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  @Builder
  private compassLabel(name: string, position: Alignment) {
    Stack({ alignContent: position }) {
      if (name === 'N') {
        Text(name).fontSize(10).fontWeight(FontWeight.Bold).fontColor(SKY_BLUE)
          .width(16).height(16).borderRadius(8).textAlign(TextAlign.Center).backgroundColor(HIGHLIGHT)
      } else {
        Text(name).fontSize(11).fontWeight(FontWeight.Medium).fontColor($r('app.color.muted'))
      }
    }.width('100%').height('100%')
  }

  @Builder
  private legend(name: string, used?: boolean) {
    Row({ space: 5 }) {
      Circle({ width: 9, height: 9 }).fill(this.dotColor(used)).stroke(SKY_BLUE).strokeWidth(0.8)
      Text(name).fontColor($r('app.color.muted')).fontSize(12)
    }
  }

  @Builder
  private keyRow() {
    Row({ space: 12 }) {
      if (this.sky.satellites.some((sat: ISatellite) => sat.used !== undefined)) {
        this.legend('参与定位', true)
        this.legend('未参与', false)
      }
      if (this.sky.satellites.some((sat: ISatellite) => sat.used === undefined)) {
        this.legend('状态未知')
      }
    }
  }

  @Builder
  private details() {
    Column({ space: 10 }) {
      Row({ space: 8 }) {
        this.keyRow()
        Blank()
        Text(this.sky.satellites.some((sat: ISatellite) => sat.cn0 !== undefined) ? '载噪比 (dB-Hz)' : '暂无载噪比')
          .fontColor($r('app.color.muted')).maxLines(1).minFontSize(10).maxFontSize(12)
      }.width('100%').padding({ left: 20, right: 16 })
      Scroll() {
        Column({ space: 16 }) {
          ForEach(this.groups, (group: IConstellation) => {
            Column({ space: 6 }) {
              Row({ space: 8 }) {
                Text(group.name).fontColor($r('app.color.ink')).fontSize(16).fontWeight(FontWeight.Bold)
                Text(group.satellites.length + ' 颗' + (group.used === undefined ? '' : ' · ' + group.used + ' 颗参与'))
                  .fontColor($r('app.color.muted')).fontSize(12)
              }.width('100%')
              Flex({ wrap: FlexWrap.Wrap }) {
                ForEach(group.satellites, (sat: ISatellite) => {
                  Row({ space: 5 }) {
                    Circle({ width: 8, height: 8 }).fill(this.dotColor(sat.used)).stroke(SKY_BLUE).strokeWidth(0.7)
                    Text(String(sat.id)).fontColor($r('app.color.ink')).fontSize(14)
                    if (sat.cn0 !== undefined) {
                      Text(sat.cn0.toFixed(1)).fontSize(13).fontWeight(FontWeight.Medium)
                        .fontColor($r('app.color.blue'))
                    }
                  }.constraintSize({ minWidth: 52 }).height(29).padding({ right: 12 }).accessibilityGroup(true)
                  .accessibilityText('卫星 ' + sat.id + (sat.used === undefined ? '，参与状态未知' :
                    sat.used ? '，参与定位' : '，未参与') + (sat.cn0 ? '，' + sat.cn0.toFixed(1) + ' dB-Hz' : '，无载噪比'))
                }, (sat: ISatellite, index: number) => index + ':' + sat.id)
              }
            }.width('100%')
          }, (group: IConstellation) => group.name + group.satellites.map((sat: ISatellite) =>
            sat.id + ':' + sat.used + ':' + sat.cn0?.toFixed(1)).join(','))
        }.width('100%').padding({ top: 6, bottom: 12, left: 20, right: 16 })
      }.width('100%').layoutWeight(1).align(Alignment.Top)
    }.width('100%').height('100%').padding({ bottom: this.getUIContext().px2vp(this.bottom) + 4 })
  }

  @Builder
  private constellation(group: IConstellation) {
    Column({ space: 5 }) {
      Row({ space: 5 }) {
        Text(group.name).fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
          .maxLines(1).minFontSize(9).maxFontSize(12).flexShrink(1)
        Text(String(group.satellites.length)).fontColor($r('app.color.muted')).fontSize(12)
      }
      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(group.satellites, (sat: ISatellite) => {
          Circle({ width: 4.6, height: 4.6 }).fill(this.dotColor(sat.used))
            .stroke(sat.used ? '#A5670C' : '#6792CD').strokeWidth(sat.used === false ? 0 : 0.6)
            .margin({ right: 2.4, bottom: 2.4 })
        }, (sat: ISatellite, index: number) => index + ':' + sat.id)
      }.constraintSize({ maxWidth: 84 })
    }.width('50%').height(this.groups.length > 6 ? 38 : 50).alignItems(HorizontalAlign.Start)
    .accessibilityGroup(true).accessibilityText(group.name + ' ' + group.satellites.length + ' 颗' +
      (group.used === undefined ? '' : '，参与定位 ' + group.used + ' 颗'))
  }

  build() {
    Column({ space: 2 }) {
      Row({ space: 18 }) {
        Stack() {
          Canvas(this.plot).width('82%').height('82%').onReady(() => this.drawPlot())
          this.compassLabel('N', Alignment.Top)
          this.compassLabel('S', Alignment.Bottom)
          this.compassLabel('W', Alignment.Start)
          this.compassLabel('E', Alignment.End)
        }.width('41%').aspectRatio(1).constraintSize({ maxWidth: CHART_HEIGHT })
        .accessibilityGroup(true).accessibilityText('卫星天空图')
        Flex({ wrap: FlexWrap.Wrap, alignContent: FlexAlign.Center }) {
          ForEach(this.groups, (group: IConstellation) => {
            this.constellation(group)
          }, (group: IConstellation) => group.name + (this.groups.length > 6 ? 's' : 'm') + group.satellites.map((sat: ISatellite) =>
            sat.used === undefined ? '?' : sat.used ? '1' : '0').join(''))
        }.layoutWeight(1).height(CHART_HEIGHT)
      }.width('100%')
      Row() {
        this.keyRow()
        Blank()
        Row({ space: 4 }) {
          Text('卫星明细').fontSize(13).fontColor($r('app.color.blue'))
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(10).fontColor([$r('app.color.blue')])
        }
      }.width('100%').height(32)
    }.width('100%').onClick(() => { this.expanded = true; })
    .bindSheet($$this.expanded, this.details(), {
      title: { title: '卫星明细' }, height: '65%', preferType: SheetType.BOTTOM,
      showClose: true, backgroundColor: $r('app.color.surface')
    })
  }
}
