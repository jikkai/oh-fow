import type { IConstellation, ISatellite, ISky } from '../core/Satellites';
import { Localizer } from '../core/Localizer';
import { numberText } from '../core/Numbers';
import { constellations, skyProfile, visibleInSky } from '../core/Satellites';
import { SheetHeading } from './SheetHeading';

const HIGHLIGHT = '#FFDC81';
const SKY_BLUE = '#092A5A';
const CHART_HEIGHT = 150;

@Component
export struct SatelliteChart {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require @Prop @Watch('refresh') sky: ISky = { time: 0, total: 0, satellites: [] };
  @StorageLink('navigationHeight') bottom: number = 0;
  @State groups: IConstellation[] = [];
  @State expanded: boolean = false;
  @State hasSignalReadings: boolean = false;
  @State system: string = '';
  @State selected: string = '';
  private profile = new CanvasRenderingContext2D(new RenderingContextSettings(true));
  private rows = new Scroller();
  private plot = new CanvasRenderingContext2D(new RenderingContextSettings(true));

  aboutToAppear(): void {
    this.updateGroups();
  }

  private updateGroups(): void {
    this.groups = constellations(this.sky);
    this.hasSignalReadings = this.sky.satellites.some(sat => sat.cn0 !== undefined);
  }

  private refresh(): void {
    this.updateGroups();
    this.drawPlot();
    if (this.expanded) {
      if (this.system && !this.groups.some(group => group.name === this.system)) this.system = '';
      if (this.selected && !this.sky.satellites.some(sat => visibleInSky(sat) && this.satelliteKey(sat) === this.selected)) this.selected = '';
      this.drawProfile();
    }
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
    // Dotted graticule beneath the observation rings.
    ctx.fillStyle = '#506FA6DC';
    ctx.beginPath();
    for (let y = -radius; y <= radius; y += 4) {
      for (let x = -radius; x <= radius; x += 4) {
        if (x * x + y * y > radius * radius) continue;
        ctx.moveTo(x + 0.62, y);
        ctx.arc(x, y, 0.62, 0, Math.PI * 2);
      }
    }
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
        this.legend(this.l10n.t('参与定位'), true)
        this.legend(this.l10n.t('未参与'), false)
      }
      if (this.sky.satellites.some((sat: ISatellite) => sat.used === undefined)) {
        this.legend(this.l10n.t('状态未知'))
      }
    }
  }

  private satelliteKey(sat: ISatellite): string {
    return sat.constellation + ':' + sat.id;
  }

  private drawProfile(): void {
    const ctx = this.profile;
    const w = ctx.width - 53;
    const h = ctx.height - 38;
    if (w <= 0 || h <= 0) return;
    ctx.clearRect(0, 0, ctx.width, ctx.height);
    ctx.save();
    ctx.translate(36, 13);
    ctx.fillStyle = '#BAD4FA';
    ctx.font = '10vp sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const directions = ['N', 'E', 'S', 'W', 'N'];
    for (let i = 0; i < directions.length; i++) {
      ctx.fillText(directions[i], w * i / 4, h + 14);
    }
    ctx.textAlign = 'right';
    for (let i = 0; i < 3; i++) ctx.fillText((90 - i * 45) + '°', -11, i * h / 2);

    const columns = Math.max(4, Math.floor(w / 18) * 4);
    const rows = 16;
    for (let grid = 0; grid <= 1; grid++) {
      ctx.fillStyle = grid ? '#648BC2' : '#385D91';
      ctx.beginPath();
      for (let col = 0; col <= columns; col++) {
        for (let row = 0; row <= rows; row++) {
          if ((col % (columns / 4) === 0 || row % (rows / 2) === 0) !== !!grid) continue;
          const x = col * w / columns;
          const y = row * h / rows;
          ctx.moveTo(x + 0.76, y);
          ctx.arc(x, y, 0.76, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    }
    for (const layer of [0, 1, 2]) {
      for (const sat of this.sky.satellites) {
        if (this.system && sat.constellation !== this.system) continue;
        const chosen = this.satelliteKey(sat) === this.selected;
        if ((chosen ? 2 : sat.used ? 1 : 0) !== layer) continue;
        const point = skyProfile(sat, w, h);
        if (!point) continue;
        if (chosen || sat.used) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, chosen ? 7 : 5.6, 0, Math.PI * 2);
          ctx.fillStyle = '#48FFDC81';
          ctx.fill();
          if (chosen) {
            ctx.strokeStyle = HIGHLIGHT;
            ctx.stroke();
          }
        }
        ctx.beginPath();
        ctx.arc(point.x, point.y, sat.used ? 3.4 : 2.9, 0, Math.PI * 2);
        ctx.fillStyle = this.dotColor(sat.used, true);
        ctx.fill();
        ctx.strokeStyle = SKY_BLUE;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  @Builder
  private filter(name: string) {
    Column({ space: 6 }) {
      Text(this.l10n.t(name || '全部')).fontSize(14).fontWeight(this.system === name ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.system === name ? $r('app.color.ink') : $r('app.color.muted'))
      Row().width(18).height(3).borderRadius(2).backgroundColor(this.system === name ? '#FFC84A' : Color.Transparent)
    }.padding({ top: 12, bottom: 5, left: 10, right: 10 }).accessibilityGroup(true)
    .accessibilitySelected(this.system === name)
    .onClick(() => {
      if (this.system === name) return;
      this.system = name;
      this.selected = '';
      this.rows.scrollEdge(Edge.Top);
      this.drawProfile();
    })
  }

  @Builder
  private columnValue(text: string, heading: boolean) {
    Text(text).maxLines(1).minFontSize(9).maxFontSize(heading ? 12 : 14).fontColor(heading ? $r('app.color.muted') : $r('app.color.ink'))
      .fontFeature('tnum 1').textAlign(TextAlign.End).layoutWeight(1)
  }

  @Builder
  private satelliteRow(sat: ISatellite) {
    Row({ space: 6 }) {
      Row({ space: 6 }) {
        Circle({ width: 8, height: 8 }).fill(this.dotColor(sat.used)).stroke(SKY_BLUE).strokeWidth(0.6)
        Text(this.l10n.t(sat.constellation)).fontColor($r('app.color.muted')).maxLines(1).minFontSize(10).maxFontSize(13).flexShrink(1)
        Text(String(sat.id)).fontWeight(FontWeight.Bold).fontColor($r('app.color.ink')).fontSize(15)
          .fontFeature('tnum 1')
      }.width('34%')
      this.columnValue(sat.azimuth >= 0 && sat.azimuth <= 360 ? Math.round(sat.azimuth) + '°' : '', false)
      this.columnValue(sat.elevation >= 0 && sat.elevation <= 90 ? Math.round(sat.elevation) + '°' : '', false)
      if (this.hasSignalReadings) {
        this.columnValue(sat.cn0 === undefined ? '' : numberText(sat.cn0, this.l10n.locale, 1), false)
      }
    }.width('100%').height(38).padding({ left: 22, right: 22 })
    .backgroundColor(this.selected === this.satelliteKey(sat) ? $r('app.color.soft') : Color.Transparent)
    .accessibilityGroup(true).accessibilitySelected(this.selected === this.satelliteKey(sat))
    .accessibilityText(this.l10n.t('{0} 卫星 {1}', this.l10n.t(sat.constellation), String(sat.id)) +
      (sat.used === undefined ? this.l10n.t('，参与状态未知') : sat.used ? this.l10n.t('，参与定位') : this.l10n.t('，未参与')) +
      (visibleInSky(sat) ? this.l10n.t('，方位角 {0}°，仰角 {1}°', Math.round(sat.azimuth), Math.round(sat.elevation)) : '') +
      (sat.cn0 === undefined ? '' : this.l10n.t('，载噪比 {0} dB-Hz', numberText(sat.cn0, this.l10n.locale, 1))))
    .onClick(() => {
      if (!visibleInSky(sat)) return;
      this.selected = this.selected === this.satelliteKey(sat) ? '' : this.satelliteKey(sat);
      this.drawProfile();
    })
  }

  @Builder
  private details() {
    Column() {
      SheetHeading({
        title: this.l10n.t('卫星明细'),
        detail: this.sky.used === undefined ? this.l10n.t('{0} 颗可见', this.sky.total) :
          this.l10n.t('{0} 颗参与 · {1} 颗可见', this.sky.used, this.sky.total),
        close: () => { this.expanded = false; }
      })
      if (this.sky.satellites.some((sat: ISatellite) => visibleInSky(sat))) {
        Canvas(this.profile).width('calc(100% - 36vp)').height('22%').constraintSize({ minHeight: 78, maxHeight: 118 })
          .linearGradient({ angle: 150, colors: [['#124994', 0], ['#092A5A', 0.55], ['#091E3E', 1]] })
          .borderRadius(16).clip(true).onReady(() => this.drawProfile())
          .accessibilityText(this.l10n.t('卫星分布，横向为方位角，纵向为仰角'))
      }
      Row() {
        this.keyRow()
      }.width('100%').padding({ left: 22, top: 9 })
      Scroll() {
        Row() {
          this.filter('')
          ForEach(this.groups, (group: IConstellation) => {
            this.filter(group.name)
          }, (group: IConstellation) => group.name)
        }.padding({ left: 12, right: 12 })
      }.width('100%').scrollable(ScrollDirection.Horizontal).scrollBar(BarState.Off).align(Alignment.Start)
      Row({ space: 6 }) {
        Text(this.l10n.t('卫星编号')).fontColor($r('app.color.muted')).fontSize(12).width('34%')
        this.columnValue(this.l10n.t('方位角'), true)
        this.columnValue(this.l10n.t('仰角'), true)
        if (this.hasSignalReadings) {
          this.columnValue(this.l10n.t('载噪比 dB-Hz'), true)
        }
      }.width('100%').height(32).padding({ left: 22, right: 22 }).backgroundColor($r('app.color.canvas'))
      Scroll(this.rows) {
        Column() {
          ForEach(this.groups.filter((group: IConstellation) => !this.system || group.name === this.system),
            (group: IConstellation) => {
              ForEach(group.satellites, (sat: ISatellite) => {
                this.satelliteRow(sat)
              }, (sat: ISatellite, index: number) => index + ':' + sat.id)
            }, (group: IConstellation) => group.name + group.satellites.map((sat: ISatellite) =>
              [sat.id, sat.used, sat.cn0?.toFixed(1), sat.azimuth, sat.elevation].join(':')).join(','))
        }.width('100%')
      }.width('100%').layoutWeight(1).align(Alignment.Top).edgeEffect(EdgeEffect.None)
    }.width('100%').height('100%').padding({ bottom: this.getUIContext().px2vp(this.bottom) + 4 })
  }

  @Builder
  private constellation(group: IConstellation) {
    Column({ space: 5 }) {
      Row({ space: 5 }) {
        Text(this.l10n.t(group.name)).fontColor($r('app.color.ink')).fontWeight(FontWeight.Medium)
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
    .accessibilityGroup(true).accessibilityText(this.l10n.t(group.name) + ' ' + this.l10n.t('{0} 颗', group.satellites.length) +
      (group.used === undefined ? '' : this.l10n.t('，参与定位 {0} 颗', group.used)))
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
        .accessibilityGroup(true).accessibilityText(this.l10n.t('卫星天空图'))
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
          Text(this.l10n.t('卫星明细')).fontSize(13).fontColor($r('app.color.blue'))
          SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(10).fontColor([$r('app.color.blue')])
        }
      }.width('100%').height(32)
    }.width('100%').onClick(() => {
      this.system = '';
      this.selected = '';
      this.expanded = true;
    })
    .bindSheet($$this.expanded, this.details(), {
      height: '83%', preferType: SheetType.BOTTOM,
      showClose: false, backgroundColor: $r('app.color.surface')
    })
  }
}
