import type { common } from '@kit.AbilityKit';
import type { IPoint } from '../core/Fog';
import type { IRoute } from '../core/Route';
import type { INearbyRoad } from '../core/RouteExploration';
import type { IFinding } from '../core/TrackInspection';
import type { MapScene } from '../services/MapScene';
import type { Storage } from '../services/Storage';
import { coordinateText } from '../core/Exploration';
import { Localizer } from '../core/Localizer';
import { inspectTracks } from '../core/TrackInspection';
import { nearbyRoads } from '../services/RouteLayer';
import { showNotice } from './Feedback';
import { SettingsSection } from './SettingsSection';

// Owned by one visit to the experiments page, including trips to the map.
@Observed
export class ExperimentResults {
  roads: INearbyRoad[] = [];
  findings: IFinding[] = [];
  roadStatus = '';
  inspectionStatus = '';
  offset = 0;
}

@Component
export struct ExperimentsPage {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @Require store?: Storage;
  @Require scene?: MapScene;
  @Require @Prop locked: boolean = false;
  @Require @Prop mapReady: boolean = false;
  @Require plan: (route: IRoute) => void = () => {};
  @Require review: (point: IPoint, title: string) => void = () => {};
  @Link showGain: boolean;
  @Link prefer: boolean;
  @ObjectLink results: ExperimentResults;
  @State searching: boolean = false;
  @State inspecting: boolean = false;
  private searchId = 0;
  private scanId = 0;

  aboutToDisappear(): void {
    this.searchId++;
    this.scanId++;
  }

  private change(key: string, enabled: boolean): void {
    try {
      this.store!.save(key, enabled ? '1' : '0');
      if (key === 'routeGain') this.showGain = enabled;
      else this.prefer = enabled;
    } catch {
      showNotice(this.getUIContext(), this.l10n.t('无法保存实验设置。'));
    }
  }

  private search(): void {
    const id = ++this.searchId;
    if (this.searching) {
      this.searching = false;
      return;
    }
    let center: IPoint;
    try { center = this.scene!.mapCenter(); } catch {
      this.results.roadStatus = this.l10n.t('地图尚未就绪。');
      return;
    }
    this.searching = true;
    this.results.roads = [];
    this.results.roadStatus = '';
    const context = this.getUIContext().getHostContext() as common.UIAbilityContext;
    nearbyRoads(context, center, this.store!.blocks, () => this.searchId === id).then(roads => {
      if (id !== this.searchId) return;
      this.results.roads = roads;
      if (!roads.length) this.results.roadStatus = this.l10n.t('未找到符合条件的路段，请移动地图后重试。');
    }).catch((error: Error) => {
      if (id === this.searchId) this.results.roadStatus = this.l10n.error(error.message, '无法处理路线，请稍后重试。');
    }).finally(() => { if (id === this.searchId) this.searching = false; });
  }

  private inspect(): void {
    const id = ++this.scanId;
    if (this.inspecting) {
      this.inspecting = false;
      return;
    }
    this.inspecting = true;
    this.results.findings = [];
    this.results.inspectionStatus = '';
    inspectTracks(this.store!.blocks, () => id === this.scanId).then(results => {
      if (id !== this.scanId) return;
      this.results.findings = results;
      this.results.inspectionStatus = this.l10n.t(results.length ? '点选位置查看地图，可补绘或擦除。最多显示 30 处。' : '没有发现可疑轨迹。');
    }).catch(() => {
      if (id === this.scanId) this.results.inspectionStatus = this.l10n.t('检查失败，请重试。');
    }).finally(() => { if (id === this.scanId) this.inspecting = false; });
  }

  private findingTitle(item: IFinding): string {
    return item.count ? this.l10n.t('孤立区域 · {0} 格', item.count) :
      this.l10n.t('直线延伸至少 {0}', this.l10n.units.distance(1000));
  }

  @Builder
  private option(key: string, title: string, detail: string) {
    Row({ space: 12 }) {
      Column({ space: 5 }) {
        Text(this.l10n.t(title)).fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        Text(this.l10n.t(detail)).fontSize(13).fontColor($r('app.color.muted'))
      }.layoutWeight(1).alignItems(HorizontalAlign.Start).accessibilityLevel('no-hide-descendants')
      Toggle({ type: ToggleType.Switch, isOn: key === 'routeGain' ? this.showGain : this.prefer }).selectedColor('#0061D9')
        .accessibilityText(this.l10n.t(title)).accessibilityDescription(this.l10n.t(detail))
        .onChange((on: boolean) => this.change(key, on))
    }.width('100%').padding({ top: 15, bottom: 15 })
  }

  @Builder
  private action(detail: string, label: string, busy: () => boolean, status: () => string, run: () => void, needsMap: boolean) {
    Column({ space: 12 }) {
      Text(detail).fontSize(14).fontColor($r('app.color.muted')).width('100%')
      Button({ type: ButtonType.Normal }) {
        Row({ space: 8 }) {
          if (busy()) {
            LoadingProgress().width(16).height(16).color($r('app.color.blue'))
          }
          Text(this.l10n.t(busy() ? '取消' : label)).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.blue'))
        }
      }.width('100%').height(42).borderRadius(12).backgroundColor($r('app.color.soft'))
      .enabled(busy() || (!this.locked && (!needsMap || this.mapReady)))
      .accessibilityText(this.l10n.t(busy() ? '取消' : label)).onClick(run)
      if (this.locked || (needsMap && !this.mapReady) || status()) {
        Text(this.locked ? this.l10n.t('请先结束记录') : needsMap && !this.mapReady ?
          this.l10n.t('地图尚未就绪。') : status()).width('100%').fontSize(13).fontColor($r('app.color.muted'))
      }
    }.width('100%').padding({ top: 14, bottom: 14 })
  }

  @Builder
  private result(label: string, detail: string, open: () => void) {
    Divider().color($r('app.color.separator'))
    Row({ space: 10 }) {
      Column({ space: 4 }) {
        Text(label).fontSize(15).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink'))
        Text(detail).fontSize(13).fontColor($r('app.color.muted')).fontFeature('tnum 1')
      }.alignItems(HorizontalAlign.Start).layoutWeight(1)
      SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(13).fontColor([$r('app.color.muted')])
    }.width('100%').padding({ top: 12, bottom: 12 }).focusable(true).accessibilityGroup(true)
    .accessibilityRole(AccessibilityRoleType.BUTTON).onClick(open)
  }

  build() {
    Column({ space: 18 }) {
      SettingsSection({ title: this.l10n.t('路线规划') }) {
        this.option('routeGain', '路线探索收益', '规划时显示未探索里程、占比和预计新增面积。')
        Divider().color($r('app.color.separator'))
        this.option('preferExploration', '探索优先路线', '为步行、骑行和驾车添加探索优先按钮，点按后向华为地图请求备选路线。')
      }
      SettingsSection({ title: this.l10n.t('附近未探索道路') }) {
        this.action(this.l10n.t('以地图中心为起点，向华为地图查询 8 个方向的步行路线。点选结果查看路线。'),
          '查找路段', () => this.searching, () => this.results.roadStatus, () => this.search(), true)
        ForEach(this.results.roads, (road: INearbyRoad, i: number) => {
          this.result(road.name || this.l10n.t('步行路线 {0}', i + 1),
            this.l10n.t('连续未探索 {0} · 全程 {1}', this.l10n.units.distance(road.meters), this.l10n.units.distance(road.route.meters)),
            () => this.plan(road.route))
        }, (road: INearbyRoad, i: number) => String(i) + '/' + String(road.end.latitude) + '/' + String(road.end.longitude))
      }
      SettingsSection({ title: this.l10n.t('异常轨迹检查') }) {
        this.action(this.l10n.t('在本机查找孤立探索格和过长的直线轨迹。结果可能包含正常出行，不会自动擦除。'),
          '开始检查', () => this.inspecting, () => this.results.inspectionStatus, () => this.inspect(), false)
        ForEach(this.results.findings, (item: IFinding) => {
          this.result(this.findingTitle(item),
            coordinateText(item.point, true, this.l10n.locale) + '  ' + coordinateText(item.point, false, this.l10n.locale),
            () => this.review(item.point, this.findingTitle(item)))
        }, (item: IFinding) => String(item.point.latitude) + '/' + String(item.point.longitude))
      }
    }.width('100%')
  }
}
