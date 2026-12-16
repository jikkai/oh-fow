import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { comparison } from '../../core/Comparison';
import { flatten, keyAt, WORLD } from '../../core/Fog';

const mapCommon = { DayNightMode: { DAY: 0, NIGHT: 1 }, MapType: { STANDARD: 1, SATELLITE: 2 } };
const platform = {
  mapCommon, map: {}, navi: {}, display: {}, sensor: {}, taskpool: {}, hilog: {},
  util: { Base64Helper: class {} }, renderTile() { throw new Error('Projection not ready'); }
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
    const scene = new MapScene(context, store, 80, false, (message: string) => messages.push(message), noop, noop, noop);
    t.after(() => scene.destroy());
    scene.ready(new Error('Unavailable'), undefined);
  }
  assert.match(messages[0], /未配置.*本机记录仍可使用/);
  assert.match(messages[1], /网络或地图服务授权/);
});

test('a comparison has an independent camera and phase changes leave the viewed area in place', t => {
  const start = new Map<number, Uint8Array>();
  const end = new Map([[keyAt(WORLD / 2, WORLD / 2), new Uint8Array(512).fill(1)]]);
  const data = comparison(start, { changed: flatten(end), missing: new ArrayBuffer(0), added: 90, removed: 0 }, false);
  const store = {
    blocks: start, value: (key: string) => key === 'camera' ? '{"target":{"latitude":48,"longitude":31},"zoom":10}' : '',
    save: () => assert.fail('the comparison must never save the main camera')
  };
  const noop = () => {};
  const scene = new MapScene({}, store, 80, false, noop, noop, noop, noop, data);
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
});

test('appearance switches recolor the standard map without losing layers or changing satellite imagery', t => {
  const prefs = new Map([['traffic', '1'], ['transit', '1'], ['roadNames', '0']]);
  const store = { blocks: new Map(), value: (name: string) => prefs.get(name), save: (name: string, v: string) => prefs.set(name, v) };
  const noop = () => {};
  const scene = new MapScene({}, store, 80, true, noop, noop, noop, noop);
  t.after(() => scene.destroy());
  let mode = mapCommon.DayNightMode.DAY;
  let type = mapCommon.MapType.STANDARD;
  let traffic = false;
  const styles: string[] = [];
  scene.ready(null, {
    setLogoPadding: noop, setBuildingEnabled: noop, getEventManager: () => ({ on: noop }),
    getDayNightMode: () => mode, setDayNightMode(value: number) { mode = value; traffic = false; },
    getMapType: () => type, setMapType(value: number) { type = value; },
    isTrafficEnabled: () => traffic, setTrafficEnabled(value: boolean) { traffic = value; },
    async setCustomMapStyle(options: { styleContent: string }) { styles.push(options.styleContent); }
  });
  assert.equal(mode, mapCommon.DayNightMode.NIGHT);
  assert.equal(traffic, true);
  scene.setDark(false);
  assert.equal(mode, mapCommon.DayNightMode.DAY);
  assert.equal(traffic, true);
  assert.notEqual(styles.at(-1), styles[0]);
  scene.setSatellite(true);
  const count = styles.length;
  scene.setDark(true);
  assert.equal(type, mapCommon.MapType.SATELLITE);
  assert.equal(traffic, false);
  assert.equal(styles.length, count);
  scene.setSatellite(false);
  assert.equal(mode, mapCommon.DayNightMode.NIGHT);
  assert.equal(traffic, true);
  interface IStyleRule {
    mapFeature: string;
    options?: string;
    visibility?: boolean;
    paint?: { weight?: number; color?: string };
  }
  const rules = (): IStyleRule[] => JSON.parse(styles.at(-1)!);
  const enabled = rules();
  assert.ok(enabled.some(rule => rule.mapFeature === 'transit' && rule.visibility));
  const roads = enabled.filter(rule => rule.mapFeature === 'road' || rule.mapFeature.startsWith('road.'));
  assert.equal(roads.find(rule => rule.options === 'labels.text.fill')?.visibility, false);
  assert.ok(roads.every(rule => !rule.paint), 'the map must not mute or thin ordinary roads');
  const rail = enabled.find(rule => rule.mapFeature === 'transit' && rule.options === 'geometry.fill');
  assert.ok((rail?.paint?.weight ?? 1) > 1);
  assert.equal(rail?.paint?.color, undefined, 'preserve the individual subway line colors');

  prefs.set('transit', '0');
  scene.setDetails();
  const disabled = rules();
  assert.ok(disabled.some(rule => rule.mapFeature === 'transit' && rule.visibility === false));
  assert.ok(!disabled.some(rule => rule.mapFeature === 'transit' && rule.paint));
  assert.deepEqual(disabled.filter(rule => rule.mapFeature !== 'transit'),
    enabled.filter(rule => rule.mapFeature !== 'transit'));
  assert.equal(traffic, true);
  prefs.set('transit', '1');
  scene.setDetails();
  assert.deepEqual(rules(), enabled);
});
