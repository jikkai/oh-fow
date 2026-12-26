import type { IPoint } from '../../core/Fog';
import type { ITile } from '../../core/Mist';
import type { TestContext } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks, stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { coordinate, keyAt, WORLD } from '../../core/Fog';
import { fogAlpha } from '../../core/Mist';

// Use the real worker and native PNG encoder. Only replace HarmonyOS and Map Kit.
const { renderTile }: { renderTile(tile: ITile): ArrayBuffer } = createRequire(import.meta.url)('../../../../../../build/mist.node');
class Task {
  run: () => ArrayBuffer;
  constructor(call: (tile: ITile) => ArrayBuffer, tile: ITile) {
    this.run = () => call(tile);
  }
}
class Base64Helper {
  encodeToStringSync(data: Uint8Array) { return Buffer.from(data).toString('base64'); }
}
const platform = {
  renderTile, util: { Base64Helper }, hilog: { warn() {} },
  taskpool: { Task, execute: async (task: Task) => task.run() },
  mapCommon: { CoordinateType: { WGS84: 1 } },
  map: { rectifyCoordinate: async (_context: object, points: { location: IPoint }[]) => points }
};

const key = Symbol.for('fow.mist.tests');
Reflect.set(globalThis, key, platform);
const sourceUrl = new URL('../MistLayer.ets', import.meta.url);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL !== sourceUrl.href || (!name.startsWith('@kit.') && name !== 'libmist.so')) {
      return next(name, context);
    }
    const source = 'export const { ' + Object.keys(platform).join(', ') + ' } = globalThis[Symbol.for("fow.mist.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  },
  load(url, context, next) {
    if (url !== sourceUrl.href) return next(url, context);
    const arkts = readFileSync(sourceUrl, 'utf8').replace(/^@Concurrent$/gm, '');
    return { shortCircuit: true, format: 'module', source: stripTypeScriptTypes(arkts) };
  }
});
const { MistLayer } = await import(sourceUrl.href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

const style = { white: false, heavy: false, width: 1 };
const center = WORLD / 2;
const block = keyAt(center + 96, center + 96);
interface IImage {
  bounds: { southwest: IPoint; northeast: IPoint };
  visible: boolean;
  image: string;
}

function scene(blocks = new Map([[block, new Uint8Array(512).fill(255)]])) {
  const images = new Set<IImage>();
  const shown: IImage[] = [];
  const visible = () => Array.from(images).filter(entry => entry.visible);
  const camera = { x: 0, zoom: 14 };
  const controller = {
    getCameraPosition: () => camera,
    getProjection: () => ({
      getVisibleRegion: () => ({
        farLeft: coordinate(center + 40 + camera.x, center + 40),
        nearRight: coordinate(center + 200 + camera.x, center + 200)
      })
    }),
    async addImageOverlay(image: IImage) {
      images.add(image);
      if (image.visible) shown.push(image);
      return {
        remove: () => images.delete(image),
        setVisible(on: boolean) {
          image.visible = on;
          if (on) shown.push(image);
        }
      };
    }
  };
  const highlights = new Map<number, Uint8Array>();
  const layer = new MistLayer({}, controller, () => blocks, style, () => fogAlpha(style.heavy), () => highlights);
  async function pan(x: number, zoom = 14) {
    camera.x = x;
    camera.zoom = zoom;
    layer.move();
    await setImmediate();
  }
  function delayImages(t: TestContext) {
    const add = controller.addImageOverlay;
    let release!: () => void;
    const pause = new Promise<void>(resolve => { release = resolve; });
    t.mock.method(controller, 'addImageOverlay', async (options: IImage) => {
      const overlay = await add(options);
      await pause;
      return overlay;
    });
    return release;
  }
  return { layer, pan, controller, visible, images, shown, blocks, highlights, delayImages };
}

test('a rotated map covers the northern and southern corners even with a horizontal screen diagonal', async () => {
  const map = scene();
  const span = WORLD / 2 ** 14;
  const north = coordinate(center, center - span * 2);
  const south = coordinate(center, center + span * 2);
  Object.assign(map.controller.getCameraPosition(), { bearing: 45 });
  const region = {
    farLeft: coordinate(center - span * 2, center),
    nearRight: coordinate(center + span * 2, center),
    bounds: { northeast: coordinate(center + span * 2, center - span * 2),
      southwest: coordinate(center - span * 2, center + span * 2) }
  };
  map.controller.getProjection = () => ({ getVisibleRegion: () => region });
  await map.pan(0);
  for (const corner of [north, south]) {
    assert.ok(map.visible().some(({ bounds }) => bounds.northeast.latitude >= corner.latitude &&
      bounds.southwest.latitude <= corner.latitude && bounds.northeast.longitude >= corner.longitude &&
      bounds.southwest.longitude <= corner.longitude));
  }
  map.layer.destroy();
});

test('reversing a short pan reuses overlays, returning from a long pan reuses the encoded track', async t => {
  const map = scene();
  const mounts = t.mock.method(map.controller, 'addImageOverlay');
  const corrections = t.mock.method(platform.map, 'rectifyCoordinate');
  const workers = t.mock.method(platform.taskpool, 'execute');
  await map.pan(0);
  const original = map.visible();
  const painted = workers.mock.callCount();
  assert.ok(painted > 0);
  await map.pan(256);
  const mounted = mounts.mock.callCount();
  const corrected = corrections.mock.callCount();
  await map.pan(0);
  assert.equal(mounts.mock.callCount(), mounted);
  assert.equal(corrections.mock.callCount(), corrected);
  assert.deepEqual(map.visible(), original);
  for (let i = 1; i <= 12; i++) await map.pan(256 * i);
  assert.ok(original.every(overlay => !map.images.has(overlay)));
  const beforeReturn = corrections.mock.callCount();
  await map.pan(0);
  assert.equal(corrections.mock.callCount(), beforeReturn);
  assert.equal(workers.mock.callCount(), painted);
  assert.deepEqual(map.visible().map(item => item.image).sort(), original.map(item => item.image).sort());
  map.layer.destroy();
  assert.equal(map.images.size, 0);
});

test('recording updates only the affected image, including when it is parked offscreen', async t => {
  const map = scene();
  const mounts = t.mock.method(map.controller, 'addImageOverlay');
  await map.pan(0);
  const original = map.visible();
  const before = mounts.mock.callCount();
  map.blocks.set(block, new Uint8Array(512).fill(7));
  map.layer.refresh(style, [block]);
  await setImmediate();
  assert.equal(mounts.mock.callCount(), before + 1);
  const updated = map.visible().filter(item => !original.includes(item));
  assert.equal(updated.length, 1);
  assert.ok(!original.some(item => item.image === updated[0].image));
  await map.pan(512);
  map.blocks.set(block, new Uint8Array(512).fill(1));
  map.layer.refresh(style, [block]);
  await setImmediate();
  await map.pan(0);
  assert.ok(!map.visible().some(item => item.image === updated[0].image));
  assert.equal(map.visible().length, original.length);
  map.layer.destroy();
});

test('a reversed pinch keeps the previous grid visible and never publishes a late zoom level', async t => {
  const map = scene();
  await map.pan(0);
  const first = map.visible();
  const release = map.delayImages(t);
  map.shown.length = 0;
  await map.pan(0, 15);
  assert.ok(map.images.size > first.length);
  assert.deepEqual(map.visible(), first);
  await map.pan(0, 14);
  release();
  await setImmediate();
  assert.deepEqual(map.shown, []);
  assert.deepEqual(map.visible(), first);
  map.layer.destroy();
});

test('drawing the first track discards in-flight blank images even if Map Kit resolves them later', async t => {
  const map = scene(new Map());
  const release = map.delayImages(t);
  await map.pan(0);
  const stale = Array.from(map.images);
  assert.ok(stale.length);
  map.blocks.set(block, new Uint8Array(512).fill(255));
  map.layer.refresh(style, [block]);
  release();
  await setImmediate();
  assert.ok(stale.every(image => !map.shown.includes(image) && !map.images.has(image)));
  assert.equal(new Set(map.visible().map(item => item.image)).size, 2);
  map.layer.destroy();
});

test('switching databases removes the old tracks immediately and ignores late image callbacks', async t => {
  const map = scene();
  await map.pan(0);
  const release = map.delayImages(t);
  const shown = map.shown.length;
  await map.pan(256);
  map.layer.destroy();
  assert.equal(map.visible().length, 0);
  release();
  await setImmediate();
  assert.equal(map.images.size, 0);
  assert.equal(map.shown.length, shown);
});

test('ending a session restores unmodified overlays after panning and zooming', async () => {
  const view = scene();
  const visible = () => view.visible().map(image => image.image).sort();
  await view.pan(0);
  const normal = visible();
  view.highlights.set(block, view.blocks.get(block)!);
  view.layer.refresh(style, [block]);
  await setImmediate();
  assert.ok(visible().some(image => !normal.includes(image)));
  await view.pan(500);
  await view.pan(0, 15);
  view.highlights.clear();
  view.layer.refresh(style, [block]);
  await setImmediate();
  await view.pan(0);
  assert.deepEqual(visible(), normal);
  view.layer.destroy();
});
