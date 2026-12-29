import type { common } from '@kit.AbilityKit';
import type { BusinessError } from '@kit.BasicServicesKit';
import type { IMapPreferences, MapLine } from '../core/Appearance';
import type { Bitmap, ChangeFilter, IComparison, MapPhase } from '../core/Comparison';
import type { Drawing } from '../core/Drawing';
import type { Eraser, IGrid } from '../core/Eraser';
import type { ICell, IFix, IPoint } from '../core/Fog';
import type { Locale } from '../core/Localizer';
import type { IRoute } from '../core/Route';
import type { IGuidance } from '../core/RouteGuidance';
import type { Storage } from './Storage';
import { display } from '@kit.ArkUI';
import { sensor } from '@kit.SensorServiceKit';
import { map, mapCommon } from '@kit.MapKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { mapLineStyles, mapPreferences, POOR_ACCURACY } from '../core/Appearance';
import { bearing } from '../core/Bearing';
import { blockView, changeView, SessionFrame } from '../core/Comparison';
import { coordinate, distance, origin, project, WORLD } from '../core/Fog';
import { fogAlpha } from '../core/Mist';
import { FollowCamera, followZoom } from '../core/Tracking';
import { MistLayer } from './MistLayer';
import { mapToWgs84, RouteLayer } from './RouteLayer';

interface IMapPaint {
  color?: string;
  weight?: number;
}

interface IMapRule {
  mapFeature: string;
  options?: string;
  paint?: IMapPaint;
  visibility?: boolean;
}

const CAMERA_RETRIES = [1000, 3000, 10000];

// Travel direction is transient. Reopen the saved view facing north.
function cameraView(camera: mapCommon.CameraPosition): mapCommon.CameraPosition {
  const latitude = camera?.target?.latitude;
  const longitude = camera?.target?.longitude;
  const zoom = camera?.zoom;
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 || !Number.isFinite(zoom) || zoom < 2 || zoom > 20) {
    throw new Error('Invalid camera position');
  }
  return { target: { latitude, longitude }, zoom };
}

function logCameraFailure(stage: string, error: BusinessError): void {
  // Native error messages can contain coordinates or SQL parameters.
  hilog.warn(0, 'Fow', 'Map camera %{public}s failed, code=%{public}s', stage, String(error?.code ?? 'unknown'));
}

function mapLanguage(locale: Locale): string {
  if (locale === 'de' || locale === 'ja' || locale === 'ko') return locale;
  if (locale === 'en') return 'en-Latn-US';
  return locale === 'zh-TW' ? 'zh-Hant' : 'zh-Hans';
}

export class MapScene {
  private comparison?: IComparison;
  private session?: SessionFrame;
  private sessionWidth = 320;
  private sessionHeight = 208;
  private sessionLoaded = false;
  private phase: MapPhase = '差异';
  private filter: ChangeFilter = '全部';
  private empty: Bitmap = new Map();
  private closed = false;
  private framing = 0;
  private fog?: MistLayer;
  options: mapCommon.MapOptions;
  private follow = false;
  private followCamera = new FollowCamera();
  private northOnIdle = false;
  private edit?: Eraser | Drawing;
  private anchor?: map.Marker;
  private anchorSerial = 0;
  private route?: RouteLayer;
  private moving = false;
  private toggle: () => void;
  private onFollow: (active: boolean) => void;
  private context: common.UIAbilityContext;
  private store: Storage;
  private controller?: map.MapComponentController;
  private marker?: map.Marker;
  private pointer?: map.Marker;
  private visible = false;
  private listening = false;
  private angle?: number;
  private course?: number;
  private shown?: number;
  private rotation = 0;
  private loaded: () => void;
  private radius?: map.MapCircle;
  private accuracy = 0;
  private settings: IMapPreferences = mapPreferences();
  private update: (status: string) => void;
  private revision = -1;
  private highlights?: Map<number, Uint8Array>;
  private serial = 0;
  private timeout = -1;
  private flash = -1;
  private savedCamera = '';
  private pendingCamera = '';
  private cameraTimer = -1;
  private cameraFailures = 0;
  private cameraNotice = -1;
  onCameraWarning: (visible: boolean) => void = () => {};

  constructor(context: common.UIAbilityContext, store: Storage, bottom: number, dark: boolean, locale: Locale,
    update: (status: string) => void, toggle: () => void, onFollow: (active: boolean) => void, loaded: () => void,
    preview?: IComparison | SessionFrame) {
    this.loaded = loaded;
    this.toggle = toggle;
    this.onFollow = onFollow;
    this.store = store;
    const saved = store.value('mapPreferences');
    if (saved) {
      try { this.settings = mapPreferences(JSON.parse(saved) as IMapPreferences); }
      catch { hilog.warn(0, 'Fow', 'Unreadable map preferences'); }
    }
    if (preview instanceof SessionFrame) this.session = preview;
    else this.comparison = preview;
    this.context = context;
    this.update = (message: string) => {
      if (!this.closed) update(message);
    };
    const view = this.comparison ? changeView(this.comparison, '全部') : this.session?.view();
    this.options = {
      language: mapLanguage(locale),
      scaleUnit: store.value('units') === 'imperial' ? mapCommon.ScaleUnit.IMPERIAL_UNIT : mapCommon.ScaleUnit.METRIC_UNIT,
      mapType: store.value('satellite') === '1' ? this.satelliteType(this.settings) : mapCommon.MapType.STANDARD,
      dayNightMode: dark ? mapCommon.DayNightMode.NIGHT : mapCommon.DayNightMode.DAY,
      position: view ? { target: view.target, zoom: view.zoom } : this.initialCamera(),
      scrollGesturesEnabled: true, zoomGesturesEnabled: true,
      zoomControlsEnabled: false, tiltGesturesEnabled: false, rotateGesturesEnabled: false,
      myLocationControlsEnabled: false, scaleControlsEnabled: !this.comparison && this.settings.enabled.includes('scale'),
      compassControlsEnabled: false,
      maxZoom: 19, sphereEnabled: false, padding: { bottom }, logoScale: 0.8
    };
    this.timeout = setTimeout(() => this.reportLoadIssue('底图加载较慢，请检查网络。本机记录仍可使用。'), 15000);
  }

  private reportLoadIssue(message: string): void {
    const configured = this.context.currentHapModuleInfo.metadata?.some(item => item.name === 'client_id' && !!item.value);
    this.update(configured ? message : '此版本未配置华为地图服务。本机记录仍可使用。');
  }

  private initialCamera(): mapCommon.CameraPosition {
    try {
      const value = this.store.value('camera');
      if (value) {
        const camera = cameraView(JSON.parse(value) as mapCommon.CameraPosition);
        this.savedCamera = JSON.stringify(camera);
        return camera;
      }
    } catch (error) {
      logCameraFailure('restore', error as BusinessError);
    }
    return { target: { latitude: 30, longitude: 110 }, zoom: 4 };
  }

  private queueCamera(): void {
    if (!this.controller || this.closed || this.comparison || this.session) return;
    let value: string;
    try {
      value = JSON.stringify(cameraView(this.controller.getCameraPosition()));
    } catch (error) {
      logCameraFailure('capture', error as BusinessError);
      return;
    }
    if (value === this.savedCamera) {
      this.cameraSaved();
      return;
    }
    if (this.cameraTimer !== -1 && this.pendingCamera === value) return;
    this.pendingCamera = value;
    // An outstanding retry always writes the newest view. Do not restart
    // the backoff on each GPS update or wait forever while following.
    if (this.cameraTimer !== -1 && (this.cameraFailures > 0 || this.follow)) return;
    clearTimeout(this.cameraTimer);
    this.cameraTimer = setTimeout(() => this.flushCamera(), this.follow ? 5000 : 600);
  }

  private cameraSaved(): void {
    clearTimeout(this.cameraTimer);
    this.cameraTimer = -1;
    this.pendingCamera = '';
    this.cameraFailures = 0;
    if (this.cameraNotice !== -1) {
      clearTimeout(this.cameraNotice);
      this.cameraNotice = -1;
      if (!this.closed) this.onCameraWarning(false);
    }
  }

  flushCamera(): void {
    clearTimeout(this.cameraTimer);
    this.cameraTimer = -1;
    if (!this.pendingCamera) return;
    try {
      this.store.save('camera', this.pendingCamera);
    } catch (error) {
      logCameraFailure('save', error as BusinessError);
      if (this.closed) {
        this.pendingCamera = '';
        return;
      }
      const delay = CAMERA_RETRIES[this.cameraFailures++];
      if (delay !== undefined) this.cameraTimer = setTimeout(() => this.flushCamera(), delay);
      if (this.cameraFailures === CAMERA_RETRIES.length) {
        this.onCameraWarning(true);
        this.cameraNotice = setTimeout(() => {
          this.cameraNotice = -1;
          this.onCameraWarning(false);
        }, 3500);
      }
      return;
    }
    this.savedCamera = this.pendingCamera;
    this.cameraSaved();
  }

  insets(bottom: number, left: number): void {
    if (this.options.padding?.bottom === bottom && (this.options.padding.left ?? 0) === left) return;
    this.options.padding = { bottom, left };
    this.controller?.setPadding({ bottom, left });
    this.fog?.move();
    this.controller?.setLogoPadding({ left: left + 40, bottom });
  }

  ready = (err: BusinessError, controller: map.MapComponentController): void => {
    if (this.closed) return;
    if (err || !controller) {
      clearTimeout(this.timeout);
      this.reportLoadIssue('底图加载失败，请检查网络或地图服务授权后重试。');
      return;
    }
    this.controller = controller;
    this.sessionLoaded = false;
    controller.setLogoPadding({ left: (this.options.padding!.left ?? 0) + 40, bottom: this.options.padding!.bottom });
    this.restoreLayers();
    const events = controller.getEventManager();
    // Hybrid tiles can replace the initial label style when the first frame loads.
    let reapplyHybrid = this.satellite;
    events.on('mapLoad', () => {
      if (this.closed || this.controller !== controller) return;
      clearTimeout(this.timeout);
      this.fog?.move();
      this.update('');
      if (reapplyHybrid) {
        reapplyHybrid = false;
        if (this.satellite) this.restoreLayers();
      }
      if (this.session && !this.sessionLoaded) {
        this.sessionLoaded = true;
        if (!this.framing) this.fitChanges();
      } else if (this.comparison) {
        this.fitChanges();
      }
    });
    events.on('mapClick', (point: mapCommon.LatLng) => {
      if (this.controller !== controller) return;
      if (this.route) this.route.tap(point);
      else this.toggle();
    });
    events.on('cameraMoveStart', (reason: number) => {
      if (this.controller !== controller) return;
      this.moving = true;
      if (reason === 1 || reason === 2) {
        this.framing++;
        // Do not cancel the user's pan by moving the camera during the gesture.
        if (this.follow && this.settings.enabled.includes('courseUp')) this.northOnIdle = true;
        this.track(false);
      }
    });
    events.on('cameraMove', () => this.fog?.move());
    events.on('cameraMoveCancel', () => {
      this.moving = false;
      this.fog?.move();
    });
    events.on('cameraIdle', () => {
      this.fog?.move();
      this.moving = false;
      if (this.controller !== controller) return;
      if (this.northOnIdle) this.faceNorth();
      this.queueCamera();
    });
    this.resetFog();
    this.loaded();
  };

  get satellite(): boolean {
    return this.options.mapType === mapCommon.MapType.HYBRID || this.options.mapType === mapCommon.MapType.SATELLITE;
  }

  private satelliteType(settings: IMapPreferences): mapCommon.MapType {
    return settings.enabled.includes('satelliteRoads') ? mapCommon.MapType.HYBRID : mapCommon.MapType.SATELLITE;
  }

  get preferences(): IMapPreferences {
    return mapPreferences(this.settings);
  }

  setPreferences(value: IMapPreferences): void {
    const next = mapPreferences(value);
    const old = this.settings;
    const before = old.enabled;
    const after = next.enabled;
    const previousType = this.options.mapType!;
    const type = this.satellite ? this.satelliteType(next) : previousType;
    const scale = !this.comparison && after.includes('scale');
    const buildings = after.includes('buildings');
    const buildingChanged = buildings !== before.includes('buildings');
    const controller = this.controller;
    try {
      if (controller && type !== previousType) {
        controller.setMapType(type);
        if (controller.getMapType() !== type) throw new Error('底图不可用。');
      }
      if (scale !== this.options.scaleControlsEnabled) controller?.setScaleControlsEnabled(scale);
      if (buildingChanged) controller?.setBuildingEnabled(buildings);
      this.store.save('mapPreferences', JSON.stringify(next));
    } catch (error) {
      if (type !== previousType) {
        controller?.setMapType(previousType);
        this.restoreLayers();
      }
      if (scale !== this.options.scaleControlsEnabled) controller?.setScaleControlsEnabled(!scale);
      if (buildingChanged) controller?.setBuildingEnabled(!buildings);
      throw error as Error;
    }
    this.settings = next;
    if (before.includes('courseUp') !== after.includes('courseUp') ||
      before.includes('speedZoom') !== after.includes('speedZoom')) {
      this.followCamera = new FollowCamera();
      if (before.includes('courseUp') && !after.includes('courseUp')) this.faceNorth();
    }
    this.options.scaleControlsEnabled = scale;
    this.options.mapType = type;
    if (type !== previousType) this.restoreLayers();
    else if (old.textSize !== next.textSize || buildingChanged || before.includes('water') !== after.includes('water') ||
      before.includes('parks') !== after.includes('parks') || before.includes('boundaries') !== after.includes('boundaries')) {
      this.setDetails();
    }
    if (old.accuracy !== next.accuracy) this.radius?.setVisible(this.showAccuracy());
    if (old.transparency !== next.transparency || before.includes('recent') !== after.includes('recent') ||
      (this.route && before.includes('fadeFog') !== after.includes('fadeFog'))) this.invalidate([]);
  }

  setLanguage(locale: Locale): void {
    const language = mapLanguage(locale);
    if (language === this.options.language) return;
    try {
      this.controller?.setLanguage(language);
      this.options.language = language;
    } catch {
      hilog.warn(0, 'Fow', 'Failed to change map language');
    }
  }

  setDark(dark: boolean): void {
    const mode = dark ? mapCommon.DayNightMode.NIGHT : mapCommon.DayNightMode.DAY;
    if (mode === this.options.dayNightMode) return;
    this.options.dayNightMode = mode;
    if (this.controller && !this.satellite) this.restoreLayers();
  }

  setSatellite(enabled: boolean): void {
    const controller = this.controller;
    if (!controller) throw new Error('地图尚未就绪。');
    if (this.satellite === enabled) return;
    const previous = controller.getMapType();
    const next = enabled ? this.satelliteType(this.settings) : mapCommon.MapType.STANDARD;
    // Change only the base tiles. Keep the camera, fog overlay and location markers attached.
    try {
      controller.setMapType(next);
      if (controller.getMapType() !== next) throw new Error('底图不可用。');
      this.store.save('satellite', enabled ? '1' : '0');
    } catch (error) {
      if (controller.getMapType() !== previous) controller.setMapType(previous);
      this.restoreLayers();
      throw error as Error;
    }
    this.options.mapType = next;
    this.restoreLayers();
  }

  get traffic(): boolean {
    return this.controller?.isTrafficEnabled() ?? false;
  }

  setTraffic(enabled: boolean): void {
    const controller = this.controller;
    if (!controller) throw new Error('地图尚未就绪。');
    const previous = controller.isTrafficEnabled();
    if (enabled === previous) return;
    try {
      controller.setTrafficEnabled(enabled);
      if (controller.isTrafficEnabled() !== enabled) throw new Error('路况暂不可用。');
      this.store.save('traffic', enabled ? '1' : '0');
    } catch (error) {
      controller.setTrafficEnabled(previous);
      throw error as Error;
    }
  }

  private restoreLayers(): void {
    this.controller?.setBuildingEnabled(this.settings.enabled.includes('buildings'));
    if (!this.satellite && this.controller) {
      try {
        const mode = this.options.dayNightMode!;
        if (this.controller.getDayNightMode() !== mode) this.controller.setDayNightMode(mode);
      } catch { this.update('无法切换底图外观。'); }
    }
    this.setDetails();
    const enabled = this.store.value('traffic') === '1';
    try {
      if (this.traffic !== enabled) this.controller?.setTrafficEnabled(enabled);
      if (this.traffic !== enabled) this.update('路况暂不可用。');
    } catch {
      this.update('路况暂不可用。');
    }
  }

  // Only opt-outs are stored. The rail layer's visibility is a separate preference.
  get nativeLines(): string[] {
    const value = this.store.value('nativeMapLines');
    return value ? value.split(',') : [];
  }

  setLineEnhanced(feature: MapLine, enabled: boolean): string[] {
    const current = this.nativeLines;
    const enhanced = !current.includes(feature);
    if (enabled === enhanced) return current;
    const next = enabled ? current.filter(line => line !== feature) : current.concat(feature);
    this.store.save('nativeMapLines', next.join(','));
    this.setDetails();
    return next;
  }

  setDetails(): void {
    if (this.options.mapType === mapCommon.MapType.SATELLITE) return;
    const features = this.settings.enabled;
    const roads = this.store.value('roadNames') === '1';
    const transit = this.store.value('transit') === '1';
    const night = this.options.dayNightMode === mapCommon.DayNightMode.NIGHT;
    const native = this.nativeLines;
    const boundaries = features.includes('boundaries');
    const border: IMapPaint | undefined = boundaries && !this.satellite ?
      { color: night ? '#BD9FB3' : '#896780', weight: 2 } : undefined;
    const rules: IMapRule[] = [
      { mapFeature: 'poi', visibility: false },
      { mapFeature: 'administrative', options: 'geometry.fill', visibility: boundaries, paint: border },
      { mapFeature: 'administrative', options: 'geometry.stroke', visibility: boundaries, paint: border },
      { mapFeature: 'road', options: 'labels.text.fill', visibility: roads },
      { mapFeature: 'transit', visibility: transit }
    ];
    if (this.settings.textSize !== 'standard') {
      const weight = this.settings.textSize === 'small' ? 10 : 16;
      const labels = ['administrative', 'water'];
      if (roads) labels.push('road');
      if (transit) labels.push('transit');
      for (const feature of labels) {
        rules.push({ mapFeature: feature, options: 'labels.text.fill', paint: { weight } });
      }
    }
    for (const line of mapLineStyles(night || this.satellite)) {
      const mapFeature = line.feature;
      if (native.includes(mapFeature)) continue;
      if (mapFeature === 'transit') {
        if (!transit) continue;
        // Map Kit ignores transit.railway on device. Leave the fill color to the
        // SDK so subway colors and railway dashes survive the wider outline.
        rules.push({ mapFeature, options: 'geometry.fill', paint: { weight: 2 } });
        rules.push({ mapFeature, options: 'geometry.stroke', paint: { color: line.color, weight: 3 } });
      } else {
        rules.push({ mapFeature, options: 'geometry.fill', paint: { color: line.color } });
        if (line.edge) rules.push({ mapFeature, options: 'geometry.stroke', paint: { color: line.edge } });
      }
    }
    if (!this.satellite) {
      const land = night ? '#314359' : '#E2EAF2';
      const water = night ? '#216696' : '#569BC6';
      rules.push({ mapFeature: 'landcover', options: 'geometry.fill', paint: { color: land } });
      rules.push({ mapFeature: 'landcover', options: 'labels.text.fill', visibility: false });
      rules.push({ mapFeature: 'landcover.natural', options: 'geometry.fill', paint: { color: land } });
      // setBuildingEnabled controls the elevated layer. Keep the footprints
      // distinct in the top-down view even with the uniform landcover fill.
      if (features.includes('buildings')) {
        rules.push({ mapFeature: 'landcover.human-made.building', options: 'geometry.fill',
          paint: { color: night ? '#5C7289' : '#ABB6C4' }, visibility: true });
      } else {
        rules.push({ mapFeature: 'landcover.human-made.building', visibility: false });
      }
      if (features.includes('water')) {
        rules.push({ mapFeature: 'water', options: 'geometry.fill', paint: { color: water } });
      }
      if (features.includes('parks')) {
        rules.push({ mapFeature: 'landcover.parkland', options: 'geometry.fill', paint: { color: night ? '#397662' : '#91C3A2' } });
      }
    }
    this.controller?.setCustomMapStyle({ styleContent: JSON.stringify(rules) }).catch(() => this.update('底图样式暂不可用'));
  }

  private async corrected(p: IPoint, requireCorrection: boolean = false): Promise<mapCommon.LatLng> {
    const location: mapCommon.LatLng = { latitude: p.latitude, longitude: p.longitude };
    const input: mapCommon.CoordinateLatLng = { location, coordinateType: mapCommon.CoordinateType.WGS84 };
    try {
      return (await map.rectifyCoordinate(this.context, [input]))[0].location;
    } catch {
      if (requireCorrection) throw new Error('暂时无法校准定位，请稍后重试。');
      return location;
    }
  }

  setDatabase(store: Storage): void {
    this.framing++;
    this.clearPoint();
    this.edit = undefined;
    this.store = store;
    this.resetFog();
  }

  private fogOpacity = (): number => {
    const alpha = fogAlpha(this.store.style.heavy, this.settings.transparency);
    return this.route && !this.route.guiding && this.settings.enabled.includes('fadeFog') ? Math.round(alpha * 0.45) : alpha;
  };

  private resetFog(): void {
    // A slow render from another library must never appear over the new one.
    this.fog?.destroy();
    if (!this.controller) return;
    if (this.session) {
      // Show only this trip's gains over readable streets. The home map's
      // opacity and live highlight preference are independent of the recap.
      const cells = this.session.footprint;
      this.fog = new MistLayer(this.context, this.controller, () => cells, this.store.style, () => 46, () => cells);
      this.fog.move();
      return;
    }
    if (this.comparison) {
      this.fog = new MistLayer(this.context, this.controller, () => this.phase === '之前' ? this.comparison!.start :
        this.phase === '之后' ? this.comparison!.end : this.comparison!.union, this.store.style, this.fogOpacity,
        () => this.phase === '差异' && this.filter !== '减少' ? this.comparison!.gain : this.empty,
        () => this.phase !== '差异' ? undefined : this.filter !== '新增' ? this.comparison!.loss : this.empty);
      this.fog.move();
      return;
    }
    this.highlights = this.store.highlights;
    this.fog = new MistLayer(this.context, this.controller, () => this.edit?.blocks ?? this.store.blocks,
      this.store.style, this.fogOpacity, () => this.settings.enabled.includes('recent') ? this.store.highlights : this.empty);
    this.fog.move();
    this.revision = this.store.revision;
  }

  refresh(force: boolean = false): void {
    if (this.highlights !== this.store.highlights) {
      const previous = this.highlights;
      this.highlights = this.store.highlights;
      if (previous && this.revision === this.store.revision && !force) {
        if (previous.size) this.invalidate(previous.size > 128 ? [] : Array.from(previous.keys()));
        return;
      }
      force = true;
    }
    if (!force && this.revision === this.store.revision) return;
    this.invalidate(force || this.revision + 1 !== this.store.revision ? [] : this.store.changedKeys);
    this.revision = this.store.revision;
  }

  showChanges(data: IComparison, phase: MapPhase, filter: ChangeFilter): void {
    if (!this.comparison) return;
    const changed = this.comparison !== data;
    this.comparison = data;
    this.phase = phase;
    this.filter = filter;
    this.invalidate([]);
    if (changed) this.fitChanges();
  }

  fitSession(width?: number, height?: number): void {
    if (!this.session) return;
    if (width !== undefined && height !== undefined) {
      if (!(width > 0 && height > 0)) return;
      this.sessionWidth = width;
      this.sessionHeight = height;
      if (!this.sessionLoaded) return;
    }
    this.fitChanges();
  }

  private fitChanges(): void {
    if (!this.controller) return;
    const view = this.comparison ? changeView(this.comparison, this.filter) :
      this.session?.view(this.sessionWidth, this.sessionHeight);
    if (!view) return;
    const request = ++this.framing;
    this.corrected(view.target).then((point: mapCommon.LatLng) => {
      if (request === this.framing) this.controller?.moveCamera(map.newLatLng(point, view.zoom));
    }).catch(() => {
      if (request === this.framing) this.update(this.session ? '无法定位新增区域，请手动移动地图。' : '无法定位差异区域，请手动移动地图。');
    });
  }

  private invalidate(keys: number[]): void {
    this.fog?.refresh(this.store.style, keys);
  }

  private faceNorth(): void {
    this.northOnIdle = false;
    if (!this.controller) return;
    try {
      const view = this.controller.getCameraPosition();
      if (view.bearing) this.controller.moveCamera(map.newCameraPosition({ target: view.target, zoom: view.zoom, bearing: 0 }));
    } catch (error) {
      logCameraFailure('north', error as BusinessError);
    }
  }

  track(active: boolean): void {
    if (this.closed || this.follow === active) return;
    this.followCamera = new FollowCamera();
    if (active) {
      this.northOnIdle = false;
      this.framing++;
    }
    this.follow = active;
    if (!active && !this.northOnIdle && this.settings.enabled.includes('courseUp')) this.faceNorth();
    this.onFollow(active);
  }

  displayChanged(): void {
    this.fog?.move();
    try {
      const rotation = display.getDefaultDisplaySync().rotation;
      if (rotation !== this.rotation) {
        this.rotation = rotation;
        this.angle = undefined;
      }
    } catch { /* Keep the current rotation while a screen is being detached. */ }
  }

  clearPoint(): void {
    this.serial++;
    clearTimeout(this.flash);
    this.accuracy = 0;
    this.track(false);
    this.marker?.remove();
    this.marker = undefined;
    this.pointer?.remove();
    this.pointer = undefined;
    this.radius?.remove();
    this.radius = undefined;
    this.course = undefined;
    this.shown = undefined;
  }

  active(visible: boolean): void {
    this.visible = visible;
    if (visible && this.pointer && !this.listening) {
      try {
        this.displayChanged();
        sensor.on(sensor.SensorId.ORIENTATION, this.orient, { interval: 100000000 });
        this.listening = true;
      } catch { /* Use the direction of travel on devices without a compass. */ }
    } else if (!visible && this.listening) {
      this.listening = false;
      try { sensor.off(sensor.SensorId.ORIENTATION, this.orient); } catch { /* Already detached. */ }
      this.angle = undefined;
    }
    this.pointDirection();
  }

  private orient = (event: sensor.OrientationResponse): void => {
    if (!this.listening) return;
    this.angle = event.accuracy === sensor.SensorAccuracy.ACCURACY_UNRELIABLE ? undefined :
      bearing(this.angle, event.alpha, this.rotation);
    this.pointDirection();
  };

  private pointDirection(): void {
    if (!this.pointer) return;
    const direction = this.visible ? this.angle ?? this.course : undefined;
    if (this.shown === direction) return;
    if (direction !== undefined) this.pointer.setRotation(direction);
    if ((direction === undefined) !== (this.shown === undefined)) this.pointer.setVisible(direction !== undefined);
    this.shown = direction;
  }

  private showAccuracy(): boolean {
    return this.settings.accuracy === 'always' || (this.settings.accuracy === 'poor' && this.accuracy > POOR_ACCURACY);
  }

  async showPoint(point: IFix, added: boolean): Promise<void> {
    const controller = this.controller;
    if (!controller || !this.visible || this.edit) return;
    const serial = ++this.serial;
    const position = await this.corrected(point, !!this.route?.guiding);
    if (serial !== this.serial || !this.visible || this.edit) return;
    this.route?.position(position, point);
    if (this.follow) {
      const camera = controller.getCameraPosition();
      const normal = this.route?.guiding && camera.zoom < 15 ? 17 : followZoom(camera.zoom);
      const zoom = this.settings.enabled.includes('speedZoom') ? this.followCamera.zoom(point, normal) : normal;
      const rotate = this.settings.enabled.includes('courseUp');
      const heading = rotate ? this.followCamera.direction(point) : 0;
      const turn = Math.abs(((camera.bearing ?? 0) - heading + 540) % 360 - 180);
      const jump = this.route?.guiding && distance(camera.target, position) > 2000;
      if (jump || turn >= 1 || zoom !== camera.zoom || Math.abs(camera.target.latitude - position.latitude) > 0.000001 ||
        Math.abs(camera.target.longitude - position.longitude) > 0.000001) {
        const update = rotate ? map.newCameraPosition({ target: position, zoom, bearing: heading }) : map.newLatLng(position, zoom);
        if (jump) controller.moveCamera(update);
        else controller.animateCamera(update, 420);
      }
    }
    if (!this.marker) {
      const marker = await controller.addMarker({
        position, icon: $r('app.media.pin'), anchorU: 0.5, anchorV: 0.5, clickable: false, zIndex: 11
      });
      if (serial !== this.serial) { marker.remove(); return; }
      this.marker = marker;
    }
    if (!this.pointer) {
      const pointer = await controller.addMarker({
        position, icon: $r('app.media.heading'), anchorU: 0.5, anchorV: 0.5, flat: true, clickable: false, visible: false, zIndex: 10
      });
      if (serial !== this.serial) { pointer.remove(); return; }
      this.pointer = pointer;
      this.active(this.visible);
    }
    this.marker.setPosition(position);
    this.pointer.setPosition(position);
    this.course = point.course;
    this.pointDirection();
    this.accuracy = point.accuracy;
    const radius = Math.min(500, point.accuracy);
    if (!this.radius) {
      const circle = await controller.addCircle({
        center: position, radius, visible: this.showAccuracy(), strokeWidth: 1, strokeColor: 0x8861B2FF,
        fillColor: 0x402780FF, zIndex: 3
      });
      if (serial !== this.serial) { circle.remove(); return; }
      this.radius = circle;
    }
    this.radius.setCenter(position);
    this.radius.setRadius(radius);
    this.radius.setVisible(this.showAccuracy());
    if (added && this.settings.enabled.includes('recent')) {
      clearTimeout(this.flash);
      this.radius.setFillColor(0x99449AFF);
      this.flash = setTimeout(() => this.radius?.setFillColor(0x402780FF), 1200);
    }
  }

  startRoute(tap: (point: IPoint) => void): RouteLayer {
    if (!this.controller) throw new Error('地图尚未就绪。');
    this.track(false);
    this.route = new RouteLayer(this.context, this.controller, tap,
      this.settings.enabled.includes('unexplored') ? this.store.blocks : undefined);
    if (this.settings.enabled.includes('fadeFog')) this.invalidate([]);
    return this.route;
  }

  endRoute(): void {
    const faded = this.route && !this.route.guiding && this.settings.enabled.includes('fadeFog');
    this.route?.clear();
    this.route = undefined;
    if (faded && !this.closed) this.invalidate([]);
  }

  async startGuidance(route: IRoute, changed: (info: IGuidance) => void): Promise<IGuidance> {
    if (!this.route || !this.controller) throw new Error('请先规划路线。');
    const view = cameraView(this.controller.getCameraPosition());
    const state = await this.route.startGuidance(route, view, changed);
    if (this.settings.enabled.includes('fadeFog')) this.invalidate([]);
    this.serial++;
    this.track(true);
    return state;
  }

  endGuidance(): void {
    this.serial++;
    this.track(false);
    this.route?.endGuidance();
    if (this.route && this.settings.enabled.includes('fadeFog')) this.invalidate([]);
  }

  previewEdit(edit?: Eraser | Drawing): void {
    const previous = this.edit;
    this.edit = edit;
    if (!previous) return;
    if (edit) {
      if (edit.changedKeys.length) this.invalidate(edit.changedKeys);
    } else if (previous.revision !== this.store.revision) {
      // A successful commit publishes exactly the preview that's already visible.
      this.revision = this.store.revision;
    } else if (previous.canUndo) {
      const changes = previous.changes();
      if (changes.size) this.invalidate(Array.from(changes.keys()));
    }
    if (!edit) this.clearAnchor();
  }

  async drawStroke(edit: Drawing, pixels: ICell[], line: boolean): Promise<void> {
    const controller = this.controller;
    if (!controller || this.edit !== edit || this.moving) throw new Error('请等待地图停止移动。');
    const projection = controller.getProjection();
    const path: IPoint[] = pixels.map(p => projection.fromScreenLocation({ positionX: p.x, positionY: p.y }));
    const points = (await mapToWgs84(this.context, [path]))[0];
    if (this.edit !== edit || this.moving) throw new Error('地图视野已变化，请重新绘制。');
    if (line) edit.vertex(points[0]);
    else edit.stroke(points);
  }

  private clearAnchor(): void {
    this.anchorSerial++;
    this.anchor?.remove();
    this.anchor = undefined;
  }

  async lineAnchor(edit: Drawing): Promise<void> {
    const controller = this.controller;
    if (!controller || edit !== this.edit) return;
    const point = edit.anchor;
    if (!point) {
      this.clearAnchor();
      return;
    }
    const serial = ++this.anchorSerial;
    const position = await this.corrected(point);
    if (serial !== this.anchorSerial) return;
    if (this.anchor) {
      this.anchor.setPosition(position);
      return;
    }
    try {
      const marker = await controller.addMarker({
        position, icon: $r('app.media.pin'), anchorU: 0.5, anchorV: 0.5, clickable: false, zIndex: 9
      });
      if (serial !== this.anchorSerial) marker.remove();
      else this.anchor = marker;
    } catch {
      if (serial === this.anchorSerial) throw new Error('无法显示连线端点。');
    }
  }

  anchorPixel(): ICell | undefined {
    if (!this.anchor || !this.controller) return undefined;
    const p = this.controller.getProjection().toScreenLocation(this.anchor.getPosition());
    return { x: p.positionX, y: p.positionY };
  }

  canDraw(): boolean {
    return !!this.controller && this.controller.getCameraPosition().zoom >= 15;
  }

  setDrawing(drawing: boolean): void {
    this.controller?.setScrollGesturesEnabled(!drawing);
    this.controller?.setZoomGesturesEnabled(!drawing);
  }

  async cellGrid(viewWidth: number, density: number): Promise<IGrid> {
    const controller = this.controller;
    const edit = this.edit;
    if (!controller || !edit) throw new Error('地图尚未就绪。');
    const camera = controller.getCameraPosition();
    if (camera.zoom < 18.99) {
      await controller.animateCameraStatus(map.newLatLng(camera.target, 19), 300);
    }
    const view = controller.getCameraPosition();
    if (view.zoom < 18.99 || edit !== this.edit) throw new Error('请放大地图后再试。');
    const projection = controller.getProjection();
    const left = project(projection.fromScreenLocation({ positionX: 0, positionY: 0 }));
    const right = project(projection.fromScreenLocation({ positionX: viewWidth, positionY: 0 }));
    const wide = (right.x - left.x + WORLD) % WORLD;
    const step = viewWidth / wide / density;
    if (!Number.isFinite(step) || step < 4) throw new Error('无法确定探索格的大小。');
    const center = project(view.target);
    const input: mapCommon.CoordinateLatLng = { location: view.target, coordinateType: mapCommon.CoordinateType.WGS84 };
    const result = await map.rectifyCoordinate(this.context, [input]);
    const corrected = project(result[0].location);
    return { left: left.x - (corrected.x - center.x), top: left.y - (corrected.y - center.y), step };
  }

  async eraseStroke(edit: Eraser, pixels: ICell[], radius: number): Promise<boolean> {
    const controller = this.controller;
    if (!controller || this.edit !== edit || this.moving) throw new Error('请等待地图停止移动。');
    const camera = controller.getCameraPosition();
    if (camera.zoom < 15) throw new Error('请切换到移动，放大地图后再擦除。');
    const projection = controller.getProjection();
    const at = (p: ICell): ICell => project(projection.fromScreenLocation({ positionX: p.x, positionY: p.y }));
    const a = at({ x: 0, y: 0 });
    const b = at({ x: radius, y: 0 });
    const width = Math.min(Math.abs(b.x - a.x), WORLD - Math.abs(b.x - a.x));
    const points = pixels.map(at);
    // Undo the exact local displacement used when rendering a fog tile. Never
    // erase at an uncorrected position if the coordinate service is unavailable.
    const span = WORLD / Math.pow(2, Math.floor(camera.zoom));
    const shifts = new Map<number, ICell>();
    for (const p of points) {
      const u = Math.floor(p.x / span);
      const v = Math.floor(p.y / span);
      const key = v * (WORLD / span) + u;
      let shift = shifts.get(key);
      if (!shift) {
        const x = (u + 0.5) * span;
        const y = (v + 0.5) * span;
        const center = coordinate(x, y);
        const input: mapCommon.CoordinateLatLng = { location: { latitude: center.latitude, longitude: center.longitude },
          coordinateType: mapCommon.CoordinateType.WGS84 };
        const result = await map.rectifyCoordinate(this.context, [input]);
        const adjusted = project(result[0].location);
        shift = { x: adjusted.x - x, y: adjusted.y - y };
        shifts.set(key, shift);
      }
      p.x = (p.x - shift.x + WORLD) % WORLD;
      p.y -= shift.y;
    }
    if (this.edit !== edit || this.moving || !Number.isFinite(width) || width <= 0) throw new Error('请重新擦除。');
    return edit.stroke(points, Math.max(0.71, width));
  }

  async focusExploration(padding: mapCommon.Padding, point?: IPoint): Promise<void> {
    const controller = this.controller;
    const bounds = this.store.statistics.bounds;
    if (!controller || !bounds) throw new Error('无法显示探索位置。');
    const request = ++this.framing;
    this.track(false);
    let update: map.CameraUpdate;
    if (point || (bounds.north.latitude === bounds.south.latitude && bounds.east.longitude === bounds.west.longitude)) {
      const zoom = point ? Math.max(17, controller.getCameraPosition().zoom) : 17;
      update = map.newLatLng(await this.corrected(point ?? bounds.north, true), zoom);
    } else if (bounds.east.longitude - bounds.west.longitude > 180) {
      const view = blockView([this.store.blocks])!;
      update = map.newLatLng(await this.corrected(view.target, true), view.zoom);
    } else {
      const points = await Promise.all([bounds.north, bounds.south, bounds.west, bounds.east]
        .map((p: IPoint) => this.corrected(p, true)));
      const latitudes = points.map((p: mapCommon.LatLng) => p.latitude);
      const longitudes = points.map((p: mapCommon.LatLng) => p.longitude);
      update = map.newLatLngBounds({
        northeast: { latitude: Math.max(...latitudes), longitude: Math.max(...longitudes) },
        southwest: { latitude: Math.min(...latitudes), longitude: Math.min(...longitudes) }
      }, padding);
    }
    if (this.framing === request && this.controller === controller) controller.moveCamera(update);
  }

  async focusGap(point: IPoint): Promise<void> {
    const position = await this.corrected(point);
    this.track(false);
    this.controller?.moveCamera(map.newLatLng(position, 17));
  }

  async focusImport(blocks: Map<number, Uint8Array>): Promise<void> {
    // Restoring the checkpoint before a library's first stroke has no target.
    if (!blocks.size) return;
    const id = blocks.keys().next().value as number;
    const cell = origin(id);
    const position = await this.corrected(coordinate(cell.x + 32, cell.y + 32));
    this.track(false);
    this.controller?.moveCamera(map.newLatLng(position, 14));
  }

  destroy(): void {
    if (this.closed) return;
    this.closed = true;
    this.flushCamera();
    clearTimeout(this.cameraNotice);
    this.framing++;
    this.endRoute();
    this.clearAnchor();
    this.edit = undefined;
    this.active(false);
    this.fog?.destroy();
    this.fog = undefined;
    clearTimeout(this.timeout);
    clearTimeout(this.flash);
    this.serial++;
    this.controller = undefined;
  }
}
