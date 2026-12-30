import type { TestContext } from 'node:test';
import type { IMapPreferences } from '../../core/Appearance';
import type { IPoint } from '../../core/Fog';
import type { ITile } from '../../core/Mist';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks, stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { comparison, SessionFrame } from '../../core/Comparison';
import { coordinate, explored, flatten, keyAt, reveal, WORLD } from '../../core/Fog';
import { Localizer } from '../../core/Localizer';
import { database, Storage } from './sqlite';

const mapCommon = { CoordinateType: { WGS84: 1 }, ScaleUnit: { METRIC_UNIT: 0, IMPERIAL_UNIT: 1 }, DayNightMode: { DAY: 0, NIGHT: 1 },
  MapType: { STANDARD: 0, SATELLITE: 3, HYBRID: 4 } };
const { renderTile } = createRequire(import.meta.url)('../../../../../../build/mist.node');
class Task {
  readonly tile: ITile;
  readonly paint: (tile: ITile) => ArrayBuffer;
  constructor(paint: (tile: ITile) => ArrayBuffer, tile: ITile) {
    this.tile = tile;
    this.paint = paint;
  }
}
const platform = {
  mapCommon, map: {}, navi: {}, display: {}, sensor: {}, taskpool: { Task }, hilog: { warn(..._args: unknown[]) {} },
  util: { Base64Helper: class {
    encodeToStringSync(data: Uint8Array) { return Buffer.from(data).toString('base64'); }
  } }, renderTile
};
const key = Symbol.for('fow.map.tests');
Reflect.set(globalThis, key, platform);
const mist = new URL('../MistLayer.ets', import.meta.url);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('@kit.') && name !== 'libmist.so') return next(name, context);
    const source = 'export const { ' + Object.keys(platform).join(', ') + ' } = globalThis[Symbol.for("fow.map.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  },
  load(url, context, next) {
    if (url !== mist.href) return next(url, context);
    const code = readFileSync(mist, 'utf8').replace(/^@Concurrent$/gm, '');
    return { shortCircuit: true, format: 'module', source: stripTypeScriptTypes(code) };
  }
});
const { MapScene } = await import(new URL('../MapScene.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

test('map startup distinguishes an unconfigured build from a service failure', t => {
  const store = { blocks: new Map(), value: () => '' };
  const noop = () => {};
  const messages: string[] = [];
  for (const metadata of [[], [{ name: 'client_id', value: '123' }]]) {
    const context = { currentHapModuleInfo: { metadata } };
    const scene = new MapScene(context, store, 80, false, 'en', (message: string) => messages.push(message), noop, noop, noop);
    t.after(() => scene.destroy());
    scene.ready(new Error('Unavailable'), undefined);
  }
  const en = new Localizer('en');
  assert.match(en.t(messages[0]), /not configured.*Local recording still works/);
  assert.match(en.t(messages[1]), /connection or map service authorization/);
});

async function home(t: TestContext, initial = '', session?: SessionFrame) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const store = database();
  const storage = await Storage.open({ store });
  if (initial) storage.save('camera', initial);
  const events = new Map<string, (reason?: number) => void>();
  const warnings: boolean[] = [];
  const status: string[] = [];
  const noop = () => {};
  const follow = t.mock.fn();
  const toggle = t.mock.fn();
  const scene = new MapScene({}, storage, 80, false, 'zh-CN', (message: string) => status.push(message), toggle, follow, noop, session);
  scene.onCameraWarning = (visible: boolean) => warnings.push(visible);
  t.after(() => {
    scene.destroy();
    store.db.close();
  });
  const position = { target: { latitude: 31.5, longitude: 121.5 }, zoom: 10 };
  let style: IStyleRule[] = [];
  const controller = {
    moveCamera: t.mock.fn(), setLanguage: t.mock.fn(), setLogoPadding: noop, setBuildingEnabled: noop, getEventManager: () => ({
      on: (name: string, action: () => void) => events.set(name, action)
    }), getDayNightMode: () => mapCommon.DayNightMode.DAY, isTrafficEnabled: () => false,
    async setCustomMapStyle(options: { styleContent: string }) { style = JSON.parse(options.styleContent); },
    getCameraPosition: () => position
  };
  scene.ready(null, controller);
  events.get('mapLoad')!();
  const save = t.mock.method(storage, 'save');
  const block = () => store.db.exec(`CREATE TRIGGER refuse_camera BEFORE INSERT ON meta WHEN NEW.name='camera'
    BEGIN SELECT RAISE(ABORT,'unavailable'); END;`);
  const unblock = () => store.db.exec('DROP TRIGGER refuse_camera');
  return { scene, store, storage, position, controller, warnings, status, save, block, unblock, events, follow, toggle, rules: () => style,
    idle: () => events.get('cameraIdle')!(), read: () => JSON.parse(storage.value('camera') || 'null') };
}

test('switching a route to a bottom sheet releases the left map inset without persisting a new camera', async t => {
  const { scene, controller, save } = await home(t);
  const viewport = t.mock.fn();
  const logo = t.mock.fn();
  Object.assign(controller, { setPadding: viewport, setLogoPadding: logo });
  scene.insets(32, 460);
  assert.deepEqual(viewport.mock.calls.at(-1)!.arguments[0], { bottom: 32, left: 460 });
  assert.ok(logo.mock.calls.at(-1)!.arguments[0].left >= 460);
  scene.insets(220, 0);
  assert.deepEqual(viewport.mock.calls.at(-1)!.arguments[0], { bottom: 220, left: 0 });
  const restored = logo.mock.calls.at(-1)!.arguments[0];
  assert.ok(restored.left < 460 && restored.bottom >= 220);
  assert.equal(save.mock.callCount(), 0);
});

test('exploration uses corrected extreme points and viewport padding, and ignores late navigation after a switch', async t => {
  const { scene, storage, controller, position } = await home(t);
  const move = t.mock.fn();
  Object.assign(controller, { moveCamera: move });
  const offset = 0.003;
  const rectify = async (_ctx: unknown, batch: { location: typeof position.target }[]) => batch.map(({ location }) => ({
    location: { latitude: location.latitude, longitude: location.longitude + offset }
  }));
  Object.assign(platform.map, {
    newLatLng: (target: typeof position.target, zoom: number) => ({ target, zoom }),
    newLatLngBounds: (bounds: unknown, padding: unknown) => ({ bounds, padding }),
    rectifyCoordinate: rectify
  });
  t.after(() => {
    Reflect.deleteProperty(platform.map, 'rectifyCoordinate');
    Reflect.deleteProperty(platform.map, 'newLatLng');
    Reflect.deleteProperty(platform.map, 'newLatLngBounds');
  });
  const padding = { top: 40, bottom: 110, left: 20, right: 20 };
  await assert.rejects(scene.focusExploration(padding));
  const blocks = new Map<number, Uint8Array>();
  const middle = WORLD / 2;
  reveal(new Map(), blocks, { x: middle, y: middle });
  storage.persist(storage.session, blocks, explored(blocks));
  await scene.focusExploration(padding);
  assert.deepEqual(move.mock.calls.at(-1)!.arguments[0], { target: { latitude: 0, longitude: offset }, zoom: 17 });
  const more = new Map<number, Uint8Array>();
  reveal(storage.blocks, more, { x: middle - 64, y: middle + 50 });
  reveal(storage.blocks, more, { x: middle + 72, y: middle + 128 });
  storage.persist(storage.session, more, storage.area + explored(more));
  const { north, south, west, east } = storage.statistics.bounds;
  await scene.focusExploration(padding);
  assert.deepEqual(move.mock.calls.at(-1)!.arguments[0], {
    bounds: { northeast: { latitude: north.latitude, longitude: east.longitude + offset },
      southwest: { latitude: south.latitude, longitude: west.longitude + offset } }, padding
  });
  position.zoom = 19;
  scene.track(true);
  await scene.focusExploration(padding, west);
  assert.deepEqual(move.mock.calls.at(-1)!.arguments[0], {
    target: { latitude: west.latitude, longitude: west.longitude + offset }, zoom: 19
  });
  const pending = scene.focusExploration(padding, north);
  scene.setDatabase(storage.createDatabase('Other'));
  await pending;
  assert.equal(move.mock.callCount(), 3);
});

test('returning to experiment results restores the search area and ignores a late finding lookup', async t => {
  const { scene, storage, position, controller, idle, save } = await home(t);
  const original = structuredClone(position);
  const blocks = new Map<number, Uint8Array>();
  reveal(new Map(), blocks, { x: WORLD / 2, y: WORLD / 2 });
  storage.persist(storage.session, blocks, explored(blocks));
  save.mock.resetCalls();
  const pending = Promise.withResolvers<void>();
  Object.assign(platform.map, {
    newLatLng: (target: IPoint, zoom: number) => ({ target, zoom }),
    rectifyCoordinate: async (_: unknown, points: { location: IPoint }[]) => {
      await pending.promise;
      return points;
    }
  });
  t.after(() => {
    Reflect.deleteProperty(platform.map, 'rectifyCoordinate');
    Reflect.deleteProperty(platform.map, 'newLatLng');
  });
  scene.beginResultPreview();
  const focus = scene.focusExploration({ top: 0, bottom: 0, left: 0, right: 0 }, coordinate(WORLD / 2, WORLD / 2));
  position.target.latitude += 1;
  position.zoom = 17;
  idle();
  t.mock.timers.tick(800);
  assert.equal(save.mock.callCount(), 0);
  scene.endResultPreview();
  pending.resolve();
  await focus;
  assert.deepEqual(controller.moveCamera.mock.calls.map(call => call.arguments[0]), [original]);
});

test('changing languages updates the attached map without saving a new camera position', async t => {
  const { scene, controller, save } = await home(t);
  scene.setLanguage('zh-TW');
  scene.setLanguage('ja');
  scene.setLanguage('ko');
  scene.setLanguage('de');
  scene.setLanguage('en');
  t.mock.timers.tick(1000);
  assert.deepEqual(controller.setLanguage.mock.calls.map(call => call.arguments), [['zh-Hant'], ['ja'], ['ko'], ['de'], ['en-Latn-US']]);
  assert.equal(save.mock.callCount(), 0);
});

test('a map reopened for imperial units keeps the most recent viewport and changes the scale', async t => {
  const { scene, storage, position, idle } = await home(t);
  assert.equal(scene.options.scaleUnit, mapCommon.ScaleUnit.METRIC_UNIT);
  position.zoom = 13;
  idle();
  storage.save('units', 'imperial');
  scene.destroy();
  const noop = () => {};
  const reopened = new MapScene({}, storage, 80, false, 'ko', noop, noop, noop, noop);
  t.after(() => reopened.destroy());
  assert.equal(reopened.options.scaleUnit, mapCommon.ScaleUnit.IMPERIAL_UNIT);
  assert.deepEqual(reopened.options.position, position);
});

test('gestures delivered after a scale change cannot interrupt following or fold the new map', async t => {
  const { scene, events, follow, toggle } = await home(t);
  scene.track(true);
  scene.destroy();
  events.get('cameraMoveStart')!(1);
  events.get('mapClick')!();
  assert.deepEqual(follow.mock.calls.map(call => call.arguments), [[true]]);
  assert.equal(toggle.mock.callCount(), 0);
});

test('consecutive pans save only the last settled view and returning to it cancels a pending save', async t => {
  const { idle, read, position, save } = await home(t);
  idle();
  t.mock.timers.tick(300);
  position.zoom = 12.25;
  idle();
  position.target.latitude += 1;
  t.mock.timers.tick(400);
  assert.equal(read(), null);
  t.mock.timers.tick(500);
  position.target.latitude -= 1;
  assert.deepEqual(read(), position);
  position.zoom++;
  idle();
  position.zoom--;
  idle();
  t.mock.timers.tick(2000);
  assert.equal(save.mock.callCount(), 1);
});

test('continuous follow checkpoints periodically and flushes the latest view on background and close', async t => {
  const { scene, position, idle, read, save } = await home(t);
  scene.track(true);
  for (let i = 0; i < 6; i++) {
    position.target.longitude += 0.01;
    idle();
    t.mock.timers.tick(1000);
  }
  assert.equal(save.mock.callCount(), 1);
  assert.ok(read().target.longitude > 121.5);
  scene.flushCamera();
  assert.deepEqual(read(), position);
  position.zoom++;
  idle();
  scene.destroy();
  assert.deepEqual(read(), position);
  position.zoom++;
  idle();
  t.mock.timers.tick(20000);
  assert.equal(save.mock.callCount(), 3);
});

test('temporary SQLite failure retries the latest view silently and logs the code without coordinates', async t => {
  const log = t.mock.method(platform.hilog, 'warn');
  const { position, idle, read, block, unblock, warnings } = await home(t);
  block();
  idle();
  t.mock.timers.tick(800);
  assert.equal(read(), null);
  const diagnostic = JSON.stringify(log.mock.calls[0].arguments);
  assert.match(diagnostic, /ERR_SQLITE_ERROR/);
  assert.doesNotMatch(diagnostic, /121\.5|31\.5/);
  position.zoom++;
  idle();
  unblock();
  t.mock.timers.tick(2000);
  assert.deepEqual(read(), position);
  assert.deepEqual(warnings, []);
});

test('persistent failure gives one temporary warning, bounds retries and can recover without changing map status', async t => {
  const { scene, idle, read, position, save, block, unblock, warnings, status } = await home(t);
  block();
  idle();
  for (let i = 0; i < 30; i++) t.mock.timers.tick(1000);
  const attempts = save.mock.callCount();
  assert.ok(attempts > 1 && attempts < 10);
  t.mock.timers.tick(60000);
  assert.equal(save.mock.callCount(), attempts);
  assert.deepEqual(warnings, [true, false]);
  assert.ok(status.every(message => !message));
  unblock();
  scene.flushCamera();
  assert.deepEqual(read(), position);
});

test('a successful flush dismisses a visible warning immediately and cancels further retries', async t => {
  const { scene, idle, block, unblock, warnings, save } = await home(t);
  block();
  idle();
  for (let i = 0; i < 15 && !warnings.length; i++) t.mock.timers.tick(1000);
  assert.deepEqual(warnings, [true]);
  unblock();
  scene.flushCamera();
  assert.deepEqual(warnings, [true, false]);
  const attempts = save.mock.callCount();
  t.mock.timers.tick(30000);
  assert.equal(save.mock.callCount(), attempts);
});

test('invalid stored or native camera values cannot prevent startup or replace the last valid view', async t => {
  const { scene, idle, read, controller, position, warnings } = await home(t, '{invalid');
  assert.ok(Number.isFinite(scene.options.position.zoom));
  idle();
  scene.flushCamera();
  const saved = read();
  position.target.latitude = NaN;
  idle();
  controller.getCameraPosition = () => { throw new Error('map detached'); };
  idle();
  t.mock.timers.tick(10000);
  assert.deepEqual(read(), saved);
  assert.deepEqual(warnings, []);
});

test('a comparison has an independent camera and phase changes leave the viewed area in place', t => {
  const start = new Map<number, Uint8Array>();
  const end = new Map([[keyAt(WORLD / 2, WORLD / 2), new Uint8Array(512).fill(1)]]);
  const data = comparison(start, { changed: flatten(end), missing: new ArrayBuffer(0), added: 90, removed: 0 }, false);
  const writes: string[] = [];
  const store = {
    blocks: start, value: (key: string) => key === 'camera' ? '{"target":{"latitude":48,"longitude":31},"zoom":10}' : '',
    save: (name: string) => writes.push(name)
  };
  const noop = () => {};
  const scene = new MapScene({}, store, 80, false, 'zh-TW', noop, noop, noop, noop, data);
  t.after(() => scene.destroy());
  const events = new Map<string, () => void>();
  scene.ready(null, {
    setLogoPadding: noop, setBuildingEnabled: noop, getEventManager: () => ({
      on: (name: string, action: () => void) => events.set(name, action)
    }), getDayNightMode: () => mapCommon.DayNightMode.DAY, isTrafficEnabled: () => false,
    setCustomMapStyle: async () => {}, getCameraPosition: () => scene.options.position,
    moveCamera: () => assert.fail('phase change moved the camera')
  });
  assert.ok(Math.abs(scene.options.position.target.longitude) < 0.01);
  events.get('cameraIdle')!();
  for (const phase of ['之前', '差异', '之后']) scene.showChanges(data, phase, '全部');
  assert.equal(start.size, 0);
  scene.destroy();
  assert.deepEqual(writes, []);
});

test('the session map recenters on corrected gains without overwriting the home view or interrupting a pan', async t => {
  const cells = new Map<number, Uint8Array>();
  const middle = WORLD / 2;
  reveal(new Map(), cells, { x: middle, y: middle });
  const saved = { target: { latitude: 48, longitude: 31 }, zoom: 10 };
  const corrected = { latitude: 0.002, longitude: 0.003 };
  Object.assign(platform.map, {
    rectifyCoordinate: async () => [{ location: corrected }],
    newLatLng: (target: typeof corrected, zoom: number) => ({ target, zoom })
  });
  t.after(() => {
    Reflect.deleteProperty(platform.map, 'rectifyCoordinate');
    Reflect.deleteProperty(platform.map, 'newLatLng');
  });
  const { scene, controller, events, idle, read } = await home(t, JSON.stringify(saved), new SessionFrame(cells));
  const move = controller.moveCamera;
  await setImmediate();
  assert.deepEqual(move.mock.calls[0].arguments[0], { target: corrected, zoom: 19 });
  scene.fitSession(400, 220);
  events.get('cameraMoveStart')!(1);
  idle();
  await setImmediate();
  assert.equal(move.mock.callCount(), 1);
  scene.fitSession();
  await setImmediate();
  assert.deepEqual(move.mock.calls[1].arguments[0], { target: corrected, zoom: 19 });
  scene.fitSession();
  scene.destroy();
  await setImmediate();
  assert.equal(move.mock.callCount(), 2);
  assert.deepEqual(read(), saved);
});

function captureStreetTiles(t: TestContext, controller: object): ITile[] {
  const middle = WORLD / 2;
  const inputs: ITile[] = [];
  Object.assign(platform.taskpool, { execute: async (task: Task) => {
    inputs.push(task.tile);
    return task.paint(task.tile);
  } });
  Object.assign(platform.map, { rectifyCoordinate: async (_: unknown, batch: unknown[]) => batch });
  t.after(() => {
    Reflect.deleteProperty(platform.map, 'rectifyCoordinate');
    Reflect.deleteProperty(platform.taskpool, 'execute');
  });
  Object.assign(controller, {
    getProjection: () => ({ getVisibleRegion: () => ({
      farLeft: coordinate(middle + 2, middle + 2), nearRight: coordinate(middle + 23, middle + 23)
    }) }),
    addImageOverlay: async () => ({ remove() {}, setVisible() {} })
  });
  return inputs;
}

test('a recap still highlights the saved footprint when live highlights are off and the home map is empty', async t => {
  const middle = WORLD / 2;
  const cells = new Map<number, Uint8Array>();
  reveal(new Map(), cells, { x: middle + 12, y: middle + 12 });
  const { scene, storage, position, controller } = await home(t, '', new SessionFrame(cells));
  const prefs: IMapPreferences = scene.preferences;
  prefs.enabled = prefs.enabled.filter(key => key !== 'recent');
  scene.setPreferences(prefs);
  position.zoom = 17;
  const painted = captureStreetTiles(t, controller);
  scene.displayChanged();
  await setImmediate();
  const highlight = painted.find(tile => tile.recentPixels.some(Boolean));
  assert.ok(highlight);
  assert.deepEqual(highlight.recentPixels, highlight.pixels);
  assert.equal(storage.blocks.size, 0);
  assert.equal(storage.highlights.size, 0);
});

interface IStyleRule {
  mapFeature: string;
  options?: string;
  visibility?: boolean;
  paint?: { weight?: number; color?: string };
}

test('base map choices persist across libraries and a failed write restores the previous satellite layer and scale', async t => {
  const { scene, controller, storage, store, rules } = await home(t);
  let type = mapCommon.MapType.STANDARD;
  let scale = scene.options.scaleControlsEnabled;
  let buildings = false;
  Object.assign(controller, {
    setMapType(value: number) { type = value; }, getMapType: () => type,
    setScaleControlsEnabled(value: boolean) { scale = value; },
    setBuildingEnabled(value: boolean) { buildings = value; }
  });
  const other = storage.createDatabase('Travel');
  scene.setDatabase(other);
  assert.ok(rules().some(rule => rule.mapFeature === 'landcover.human-made.building' && rule.visibility === false));
  const changed: IMapPreferences = scene.preferences;
  changed.enabled = changed.enabled.filter(key => !['scale', 'satelliteRoads', 'water', 'boundaries'].includes(key));
  changed.enabled.push('parks', 'buildings');
  changed.textSize = 'large';
  changed.transparency = 4;
  scene.setPreferences(changed);
  assert.equal(buildings, true);
  assert.ok(rules().some(rule => rule.mapFeature === 'landcover.human-made.building' && rule.visibility && rule.paint?.color));
  assert.equal(scale, false);
  assert.ok(rules().some(rule => rule.mapFeature === 'landcover.parkland' && rule.paint?.color));
  assert.ok(!rules().some(rule => rule.mapFeature === 'water' && rule.paint?.color));
  assert.ok(rules().some(rule => rule.mapFeature === 'administrative' && rule.options === 'geometry.stroke' && !rule.visibility));
  assert.ok(rules().some(rule => rule.mapFeature === 'road' && rule.visibility === false));
  const text = () => rules().find(rule => rule.mapFeature === 'administrative' && rule.options === 'labels.text.fill')?.paint?.weight;
  const large = text()!;
  changed.textSize = 'small';
  scene.setPreferences(changed);
  assert.ok(text()! < large);
  scene.setSatellite(true);
  assert.equal(type, mapCommon.MapType.SATELLITE);
  assert.equal(scene.satellite, true);
  const retry = scene.preferences;
  retry.enabled.push('scale', 'satelliteRoads');
  store.db.exec("CREATE TRIGGER fail_pref BEFORE INSERT ON meta WHEN NEW.name='mapPreferences' BEGIN SELECT RAISE(ABORT,'disk full'); END");
  assert.throws(() => scene.setPreferences(retry), /disk full/);
  assert.equal(type, mapCommon.MapType.SATELLITE);
  assert.equal(scale, false);
  assert.deepEqual(scene.preferences, changed);
  store.db.exec('DROP TRIGGER fail_pref');
  const reopened = await Storage.open({ store });
  const noop = () => {};
  const fresh = new MapScene({}, reopened.useDatabase(storage.id), 0, false, 'en', noop, noop, noop, noop);
  t.after(() => fresh.destroy());
  assert.deepEqual(fresh.preferences, changed);
  assert.equal(fresh.options.mapType, mapCommon.MapType.SATELLITE);
  assert.equal(fresh.options.scaleControlsEnabled, false);
  scene.setPreferences(retry);
  assert.equal(type, mapCommon.MapType.HYBRID);
  assert.equal(scale, true);
  scene.setSatellite(false);
  assert.equal(type, mapCommon.MapType.STANDARD);
  assert.ok(rules().some(rule => rule.mapFeature === 'landcover.parkland'));
});

test('planning reduces fog temporarily and toggling live gold never discards the recording cells', async t => {
  const { scene, controller, storage, position } = await home(t);
  const middle = WORLD / 2;
  const changed = new Map<number, Uint8Array>();
  reveal(new Map(), changed, { x: middle + 12, y: middle + 12 });
  storage.persist({ ...storage.session, active: true }, changed, explored(changed));
  const saved = structuredClone(storage.highlights);
  assert.ok(saved.size);
  position.zoom = 17;
  const inputs = captureStreetTiles(t, controller);
  const frame = async () => {
    await setImmediate();
    const tile = inputs.find(item => item.recentOrigins.length) ?? inputs[0];
    assert.ok(tile);
    inputs.length = 0;
    return tile;
  };
  scene.refresh();
  scene.displayChanged();
  const normal = await frame();
  assert.ok(normal.recentOrigins.length);
  scene.startRoute(() => {});
  const planning = await frame();
  assert.ok(planning.alpha < normal.alpha);
  scene.endRoute();
  assert.equal((await frame()).alpha, normal.alpha);
  const prefs: IMapPreferences = scene.preferences;
  prefs.enabled = prefs.enabled.filter(key => key !== 'recent' && key !== 'fadeFog');
  prefs.transparency = 4;
  scene.setPreferences(prefs);
  const hidden = await frame();
  assert.equal(hidden.recentOrigins.length, 0);
  assert.ok(hidden.alpha < normal.alpha);
  scene.startRoute(() => {});
  scene.refresh(true);
  assert.equal((await frame()).alpha, hidden.alpha);
  prefs.enabled.push('recent');
  scene.setPreferences(prefs);
  assert.ok((await frame()).recentOrigins.length);
  assert.deepEqual(storage.highlights, saved);
});

test('editing map preferences drops unknown switches without resetting the saved selection', async t => {
  const { storage } = await home(t);
  storage.save('mapPreferences', JSON.stringify({ enabled: ['speedZoom', 'unused'], accuracy: 'always' }));
  const noop = () => {};
  const scene = new MapScene({}, storage, 0, false, 'en', noop, noop, noop, noop);
  t.after(() => scene.destroy());
  const prefs = scene.preferences;
  prefs.transparency = 4;
  scene.setPreferences(prefs);
  const saved = JSON.parse(storage.value('mapPreferences'));
  assert.deepEqual(saved.enabled, ['speedZoom']);
  assert.equal(saved.accuracy, 'always');
  assert.equal(saved.transparency, 4);
});

test('speed zoom follows the live location until the user pans, then preserves their view', async t => {
  const { scene, controller, position, events } = await home(t);
  const noop = () => {};
  const resource = Reflect.get(globalThis, '$r');
  Reflect.set(globalThis, '$r', noop);
  const view = { ...position, zoom: 12 };
  Object.assign(platform.map, {
    newLatLng: (target: typeof position.target, zoom: number) => ({ target, zoom }),
    rectifyCoordinate: async (_: unknown, batch: unknown[]) => batch
  });
  t.after(() => {
    if (resource === undefined) Reflect.deleteProperty(globalThis, '$r');
    else Reflect.set(globalThis, '$r', resource);
    Reflect.deleteProperty(platform.map, 'newLatLng');
    Reflect.deleteProperty(platform.map, 'rectifyCoordinate');
  });
  const apply = (next: typeof view) => Object.assign(view, next);
  Object.assign(controller, {
    getCameraPosition: () => view, animateCamera: apply, moveCamera: apply,
    addMarker: async () => ({ setPosition: noop, setRotation: noop, setVisible: noop, remove: noop }),
    addCircle: async () => ({ setCenter: noop, setRadius: noop, setVisible: noop, remove: noop })
  });
  const prefs: IMapPreferences = scene.preferences;
  prefs.enabled.push('speedZoom');
  scene.setPreferences(prefs);
  scene.active(true);
  scene.track(true);
  const fix = { ...position.target, longitude: 121.51, time: 10000, speed: 15, accuracy: 5 };
  await scene.showPoint(fix, false);
  assert.equal(view.target.longitude, fix.longitude);
  assert.ok(view.zoom > 12);
  events.get('cameraMoveStart')!(1);
  view.zoom = 11;
  view.target = { latitude: 20, longitude: 10 };
  events.get('cameraIdle')!();
  await scene.showPoint({ ...fix, time: 15000, speed: 5 }, false);
  assert.equal(view.zoom, 11);
  assert.deepEqual(view.target, { latitude: 20, longitude: 10 });
});

test('the accuracy ring switches immediately at the error threshold without hiding the location marker', async t => {
  const { scene, controller, position } = await home(t);
  const noop = () => {};
  const resource = Reflect.get(globalThis, '$r');
  Reflect.set(globalThis, '$r', noop);
  t.after(() => {
    if (resource === undefined) Reflect.deleteProperty(globalThis, '$r');
    else Reflect.set(globalThis, '$r', resource);
  });
  Object.assign(platform.map, { rectifyCoordinate: async (_: unknown, batch: unknown[]) => batch });
  t.after(() => { Reflect.deleteProperty(platform.map, 'rectifyCoordinate'); });
  const marker = t.mock.fn();
  let visible = false;
  let radius = 0;
  Object.assign(controller, {
    addMarker: async () => ({ setPosition: marker, remove: noop }),
    addCircle: async () => ({
      setVisible(value: boolean) { visible = value; }, setCenter: noop, setRadius(value: number) { radius = value; }
    })
  });
  scene.active(true);
  const fix = (accuracy: number) => scene.showPoint({ ...position.target, time: Date.now(), accuracy }, false);
  await fix(20);
  assert.equal(visible, false);
  await fix(21);
  assert.ok(visible && radius === 21);
  scene.setPreferences({ ...scene.preferences, accuracy: 'never' });
  assert.equal(visible, false);
  const previous = marker.mock.callCount();
  await fix(38);
  assert.equal(visible, false);
  assert.ok(marker.mock.callCount() > previous);
  scene.setPreferences({ ...scene.preferences, accuracy: 'always' });
  assert.equal(visible, true);
  await fix(5);
  assert.equal(visible, true);
  scene.setPreferences({ ...scene.preferences, accuracy: 'poor' });
  assert.equal(visible, false);
});

test('unexplored highlights can be disabled and compare corrected coordinates without editing the database', async t => {
  const { scene, controller, storage } = await home(t);
  const middle = WORLD / 2;
  const changed = new Map<number, Uint8Array>();
  reveal(new Map(), changed, { x: middle, y: middle });
  storage.persist(storage.session, changed, explored(changed));
  const revision = storage.revision;
  const project = t.mock.fn(async (_ctx: unknown, batch: { location: { longitude: number, latitude: number } }[]) =>
    batch.map(({ location }) => ({ location: { latitude: location.latitude, longitude: location.longitude + 0.01 } })));
  Object.assign(platform.map, { rectifyCoordinate: project });
  t.after(() => {
    Reflect.deleteProperty(platform.map, 'rectifyCoordinate');
  });
  const colors: number[][] = [];
  Object.assign(controller, { addPolyline: async () => ({
    setPoints() {}, remove() {}, setColors(value: number[]) { colors.push(value); }
  }) });
  const route = { segments: [
    [{ latitude: 0, longitude: 0.01 }, { latitude: 0, longitude: 0.011 }],
    [{ latitude: 0, longitude: 0.02 }, { latitude: 0, longitude: 0.021 }]
  ], meters: 220, seconds: 120 };
  await scene.startRoute(() => {}).draw(route, 1);
  await setImmediate();
  assert.equal(new Set(colors[0]).size, 2);
  assert.ok(colors[1].length >= 2, 'Map Kit rejects single-color arrays even for one straight edge');
  assert.ok(colors[1].every(color => color === colors[0].at(-1)), 'the isolated edge is entirely unexplored');
  scene.endRoute();
  const prefs: IMapPreferences = scene.preferences;
  prefs.enabled = prefs.enabled.filter(key => key !== 'unexplored');
  scene.setPreferences(prefs);
  project.mock.resetCalls();
  await scene.startRoute(() => {}).draw(route, 1);
  await setImmediate();
  assert.equal(project.mock.callCount(), 0);
  assert.equal(colors.length, 2);
  assert.equal(storage.revision, revision);
});

test('a hybrid cold start reapplies the latest layer choices after the SDK loads its own labels', async t => {
  const store = database();
  const storage = await Storage.open({ store });
  storage.save('satellite', '1');
  storage.save('traffic', '1');
  storage.save('roadNames', '0');
  const noop = () => {};
  const scene = new MapScene({}, storage, 80, false, 'zh-CN', noop, noop, noop, noop);
  t.after(() => { scene.destroy(); store.db.close(); });
  const events = new Map<string, () => void>();
  let traffic = false;
  let labels = true;
  let rail = false;
  assert.equal(scene.options.mapType, mapCommon.MapType.HYBRID);
  scene.ready(null, {
    setLogoPadding: noop, setBuildingEnabled: noop, getEventManager: () => ({
      on: (name: string, action: () => void) => events.set(name, action)
    }),
    isTrafficEnabled: () => traffic, setTrafficEnabled(value: boolean) { traffic = value; },
    async setCustomMapStyle(options: { styleContent: string }) {
      const rules: IStyleRule[] = JSON.parse(options.styleContent);
      labels = rules.find(rule => rule.mapFeature === 'road' && rule.options === 'labels.text.fill')?.visibility ?? true;
      rail = rules.find(rule => rule.mapFeature === 'transit')?.visibility ?? false;
    }
  });
  storage.save('transit', '1');
  scene.setDetails();
  // The native renderer loads its default style after the controller is ready.
  labels = true;
  rail = false;
  traffic = false;
  events.get('mapLoad')!();
  assert.deepEqual({ labels, rail, traffic }, { labels: false, rail: true, traffic: true });
  scene.setTraffic(false);
  assert.equal(storage.value('traffic'), '0');
  storage.save('roadNames', '1');
  scene.setDetails();
  assert.deepEqual({ labels, rail, traffic }, { labels: true, rail: true, traffic: false });
  storage.save('transit', '0');
  scene.setDetails();
  scene.setTraffic(true);
  assert.deepEqual({ labels, rail, traffic }, { labels: true, rail: false, traffic: true });
});

test('appearance switches recolor the standard map without losing layers or changing satellite imagery', t => {
  const prefs = new Map([['traffic', '1'], ['transit', '1'], ['roadNames', '0']]);
  const store = { blocks: new Map(), value: (name: string) => prefs.get(name), save: (name: string, v: string) => prefs.set(name, v) };
  const noop = () => {};
  const scene = new MapScene({}, store, 80, true, 'en', noop, noop, noop, noop);
  t.after(() => scene.destroy());
  let mode = mapCommon.DayNightMode.DAY;
  let type = mapCommon.MapType.STANDARD;
  let traffic = false;
  let rules: IStyleRule[] = [];
  scene.ready(null, {
    setLogoPadding: noop, setBuildingEnabled: noop, getEventManager: () => ({ on: noop }),
    getDayNightMode: () => mode, setDayNightMode(value: number) { mode = value; traffic = false; },
    getMapType: () => type, setMapType(value: number) { type = value; traffic = false; },
    isTrafficEnabled: () => traffic, setTrafficEnabled(value: boolean) { traffic = value; },
    async setCustomMapStyle(options: { styleContent: string }) { rules = JSON.parse(options.styleContent); }
  });
  assert.equal(mode, mapCommon.DayNightMode.NIGHT);
  assert.equal(traffic, true);
  const night = rules;
  scene.setDark(false);
  assert.equal(mode, mapCommon.DayNightMode.DAY);
  assert.equal(traffic, true);
  const day = rules;
  const color = (style: IStyleRule[], feature: string, options: string) =>
    style.find(rule => rule.mapFeature === feature && rule.options === options)?.paint?.color;
  assert.notEqual(color(day, 'landcover', 'geometry.fill'), color(night, 'landcover', 'geometry.fill'));
  assert.notEqual(color(day, 'administrative', 'geometry.stroke'), color(night, 'administrative', 'geometry.stroke'));
  assert.notEqual(color(day, 'transit', 'geometry.stroke'), color(night, 'transit', 'geometry.stroke'));
  scene.setSatellite(true);
  const hybrid = rules;
  assert.ok(!hybrid.some(rule => rule.mapFeature === 'landcover' || rule.mapFeature === 'water'));
  assert.ok(!hybrid.some(rule => rule.mapFeature === 'administrative' && rule.options?.startsWith('geometry.') && rule.paint),
    'satellite imagery keeps its native boundary style');
  for (const style of [day, night, hybrid]) {
    const roads = style.filter(rule => rule.mapFeature === 'road' || rule.mapFeature.startsWith('road.'));
    assert.equal(roads.find(rule => rule.options === 'labels.text.fill')?.visibility, false);
    const classes = ['road.highway', 'road.national', 'road.province'];
    assert.ok(roads.every(rule => !rule.paint || classes.includes(rule.mapFeature)), 'keep local streets native');
    const colors = classes.map(feature => color(style, feature, 'geometry.fill'));
    assert.ok(colors.every(Boolean), 'road classes remain highlighted with names hidden');
    assert.equal(new Set(colors).size, classes.length, 'each road class has its own color');
    assert.ok(style.some(rule => rule.mapFeature === 'transit' && rule.visibility));
    const fill = style.find(rule => rule.mapFeature === 'transit' && rule.options === 'geometry.fill');
    assert.ok((fill?.paint?.weight ?? 1) > 1);
    assert.equal(fill?.paint?.color, undefined, 'preserve individual subway line colors');
    const outline = color(style, 'transit', 'geometry.stroke');
    assert.ok(outline && !colors.includes(outline), 'railways have a distinct outline');
  }
  scene.setDark(true);
  assert.equal(type, mapCommon.MapType.HYBRID);
  assert.equal(traffic, true);
  assert.deepEqual(rules, hybrid);
  scene.setSatellite(false);
  assert.equal(mode, mapCommon.DayNightMode.NIGHT);
  assert.equal(traffic, true);
  assert.deepEqual(rules, night);

  prefs.set('transit', '0');
  scene.setDetails();
  assert.ok(rules.some(rule => rule.mapFeature === 'transit' && rule.visibility === false));
  assert.ok(!rules.some(rule => rule.mapFeature === 'transit' && rule.paint));
  assert.deepEqual(rules.filter(rule => rule.mapFeature !== 'transit'),
    night.filter(rule => rule.mapFeature !== 'transit'));
  assert.equal(traffic, true);
  prefs.set('transit', '1');
  scene.setDetails();
  assert.deepEqual(rules, night);
});

test('each enhancement restores only its own native lines and leaves layer visibility intact', async t => {
  const { scene, storage, rules } = await home(t);
  storage.save('transit', '1');
  storage.save('roadNames', '1');
  scene.setDetails();
  const original = rules();
  for (const feature of ['road.highway', 'road.national', 'road.province', 'transit'] as const) {
    scene.setLineEnhanced(feature, false);
    assert.deepEqual(rules(), original.filter(rule => rule.mapFeature !== feature || !rule.paint));
    scene.setLineEnhanced(feature, true);
    assert.deepEqual(rules(), original);
  }
  storage.save('transit', '0');
  scene.setLineEnhanced('transit', false);
  scene.setLineEnhanced('transit', true);
  assert.ok(rules().some(rule => rule.mapFeature === 'transit' && rule.visibility === false));
  assert.ok(!rules().some(rule => rule.mapFeature === 'transit' && rule.paint));
});

test('line choices made in another database survive restart and a failed change keeps the saved selection', async t => {
  const db = database();
  t.after(() => db.db.close());
  const primary = await Storage.open({ store: db });
  primary.save('transit', '1');
  const noop = () => {};
  const scene = new MapScene({}, primary, 80, false, 'zh-CN', noop, noop, noop, noop);
  t.after(() => scene.destroy());
  scene.setLineEnhanced('road.national', false);
  const flight = primary.createDatabase('Flight');
  scene.setDatabase(flight);
  scene.setLineEnhanced('transit', false);
  scene.setLineEnhanced('road.province', false);
  scene.setLineEnhanced('road.province', true);
  db.db.exec("CREATE TRIGGER refuse_setting BEFORE INSERT ON meta BEGIN SELECT RAISE(ABORT,'disk full'); END");
  assert.throws(() => scene.setLineEnhanced('road.national', true), /disk full/);
  db.db.exec('DROP TRIGGER refuse_setting');

  const reopened = await Storage.open({ store: db });
  const map = new MapScene({}, reopened.useDatabase(primary.id), 80, false, 'zh-CN', noop, noop, noop, noop);
  t.after(() => map.destroy());
  let rules: IStyleRule[] = [];
  map.ready(null, {
    setLogoPadding: noop, setBuildingEnabled: noop, getEventManager: () => ({ on: noop }),
    getDayNightMode: () => mapCommon.DayNightMode.DAY, isTrafficEnabled: () => false,
    async setCustomMapStyle(options: { styleContent: string }) { rules = JSON.parse(options.styleContent); }
  });
  assert.ok(rules.some(rule => rule.mapFeature === 'transit' && rule.visibility));
  const enhanced = new Set(rules.filter(rule => rule.paint).map(rule => rule.mapFeature));
  assert.ok(enhanced.has('road.highway') && enhanced.has('road.province'));
  assert.ok(!enhanced.has('transit') && !enhanced.has('road.national'));
});

test('guidance follows map coordinates, expires stale cues, restores the plan and discards late fixes', async t => {
  const { scene, controller, position, save } = await home(t);
  const homeView = structuredClone(position);
  const noop = () => {};
  const overlays: { points: typeof position.target[], visible: boolean, removed: boolean, color: number }[] = [];
  Object.assign(controller, {
    addPolyline: async (options: { points: typeof position.target[], visible?: boolean, color: number }) => {
      const line = { ...options, visible: options.visible ?? true, removed: false };
      overlays.push(line);
      return {
        setPoints: (points: typeof position.target[]) => { line.points = points; },
        setColor: (color: number) => { line.color = color; },
        setVisible: (visible: boolean) => { line.visible = visible; },
        remove: () => { line.removed = true; }
      };
    },
    addMarker: async () => ({ setPosition: noop, remove: noop }),
    addCircle: async () => ({ setCenter: noop, setRadius: noop, setVisible: noop }),
    moveCamera: (view: typeof position) => Object.assign(position, view),
    animateCamera: (view: typeof position) => Object.assign(position, view)
  });
  const rectify = async (input: unknown, batch: { location: typeof position.target }[]) => batch.map(({ location }) => ({
    location: { latitude: location.latitude, longitude: location.longitude + 0.01 }
  }));
  Object.assign(platform.map, {
    newLatLng: (target: typeof position.target, zoom: number) => ({ target, zoom }), rectifyCoordinate: rectify
  });
  const resource = Reflect.get(globalThis, '$r');
  Reflect.set(globalThis, '$r', noop);
  t.after(() => {
    if (resource === undefined) Reflect.deleteProperty(globalThis, '$r');
    else Reflect.set(globalThis, '$r', resource);
    Reflect.deleteProperty(platform.map, 'rectifyCoordinate');
    Reflect.deleteProperty(platform.map, 'newLatLng');
  });

  const layer = scene.startRoute(noop);
  const point = (longitude: number) => ({ latitude: 31.5, longitude });
  const route = { segments: [[point(121.51), point(121.512)], [point(121.52), point(121.522)]], meters: 400, seconds: 0 };
  const states: string[] = [];
  const time = Date.now();
  await layer.draw(route, 1);
  const planned = overlays.map(line => line.color);
  scene.active(true);
  await scene.startGuidance(route, (info: { state: string }) => states.push(info.state));
  const progress = overlays.at(-1)!;
  await scene.showPoint({ ...point(121.501), time, accuracy: 5 }, false);
  assert.equal(states.at(-1), '沿线行进');
  assert.equal(progress.visible, true);
  assert.ok(Math.abs(progress.points.at(-1)!.longitude - 121.511) < 1e-7);
  assert.ok(Math.abs(position.target.longitude - 121.511) < 1e-7);
  t.mock.timers.tick(10010);
  assert.equal(states.at(-1), '等待定位');
  await scene.showPoint({ ...point(121.511), time: time + 1000, accuracy: 5 }, false);
  assert.equal(states.at(-1), '沿线行进');
  assert.deepEqual(progress.points[0], route.segments[1][0]);
  assert.ok(overlays.some((line, i) => i < planned.length && line.color !== planned[i]));
  const late = scene.showPoint({ ...point(121.512), time: time + 1500, accuracy: 5 }, false);
  scene.endGuidance();
  await late;
  t.mock.timers.tick(20000);
  assert.deepEqual(states, ['沿线行进', '等待定位', '沿线行进']);
  assert.deepEqual(position, homeView);
  assert.ok(progress.removed);
  assert.deepEqual(overlays.filter(line => !line.removed).map(line => line.color), planned);
  assert.equal(save.mock.callCount(), 0);
});
