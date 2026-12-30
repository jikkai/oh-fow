import type { IPoint } from '../../core/Fog';
import type { IRoute, RouteProvider } from '../../core/Route';
import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { project, reveal } from '../../core/Fog';
import { parseGpx } from '../../core/Gpx';
import { RouteDraft } from '../../core/Route';

interface IRoadQuery {
  origins: IPoint[];
  destination: IPoint;
  alternatives?: boolean;
}

interface IQuery {
  origin: IPoint;
  destination: IPoint;
  preference: number;
  departureTime?: number;
}

const platform = {
  mapCommon: { CoordinateType: { WGS84: 1 } },
  map: { rectifyCoordinate: async (_: unknown, batch: { location: IPoint }[]) => batch },
  navi: {
    TransitMode: { BUS: 'bus', SUBWAY: 'subway' },
    getWalkingRoutes: async (_: unknown, _query: IRoadQuery): Promise<unknown> => ({}),
    getCyclingRoutes: async (_: unknown, _query: IRoadQuery): Promise<unknown> => ({}),
    getDrivingRoutes: async (_: unknown, _query: IRoadQuery): Promise<unknown> => ({}),
    getTransitRoutes: async (_: unknown, _query: IQuery): Promise<unknown> => ({})
  },
  util: { TextEncoder: class { encodeInto(text: string) { return new TextEncoder().encode(text); } } }
};
const key = Symbol.for('fow.route.tests');
Reflect.set(globalThis, key, platform);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== '@kit.MapKit' && name !== '@kit.ArkTS') return next(name, context);
    const source = 'export const { map, mapCommon, navi, util } = globalThis[Symbol.for("fow.route.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { RouteLayer, nearbyRoads } = await import(new URL('../RouteLayer.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

const layer: { directions: RouteProvider, gpx(route: IRoute): Promise<Uint8Array> } = new RouteLayer({}, {}, () => {});
const a = { latitude: 31, longitude: 121 };
const b = { latitude: 31, longitude: 121.001 };
const c = { latitude: 31.001, longitude: 121.001 };
const d = { latitude: 31.001, longitude: 121.002 };

test('replacing a long route stops pending coverage batches without repainting removed overlays', async t => {
  let release!: () => void;
  const paused = new Promise<void>(resolve => { release = resolve; });
  const rectify = t.mock.method(platform.map, 'rectifyCoordinate', async (_: unknown, batch: { location: IPoint }[]) => {
    await paused;
    return batch;
  });
  const repaint = t.mock.fn();
  const editor = new RouteLayer({}, {
    addPolyline: async () => ({ setPoints: repaint, setColors: repaint, remove() {} })
  }, () => {}, new Map([[1, new Uint8Array(512).fill(255)]]));
  const line = Array.from({ length: 150 }, (_, i) => ({ latitude: 31, longitude: 121 + i * 0.001 }));
  await editor.draw({ segments: [line], meters: 15000, seconds: 900 }, 1);
  editor.clear();
  release();
  await setImmediate();
  assert.equal(rectify.mock.callCount(), 1);
  assert.equal(repaint.mock.callCount(), 0);
});

test('insertion highlights only the selected stops, including markers that finish loading later', async t => {
  const resource = Reflect.get(globalThis, '$r');
  Reflect.set(globalThis, '$r', (name: string) => name);
  t.after(() => {
    if (resource === undefined) Reflect.deleteProperty(globalThis, '$r');
    else Reflect.set(globalThis, '$r', resource);
  });
  const opacity = new Map<IPoint, number>();
  const editor = new RouteLayer({}, {
    async addMarker({ position }: { position: IPoint }) {
      opacity.set(position, 1);
      return { setAlpha: (alpha: number) => opacity.set(position, alpha), remove: () => opacity.delete(position) };
    }
  }, () => {});
  const visible = () => Array.from(opacity.keys()).filter(point => opacity.get(point) === 1);
  const pending = editor.stops([a, b, c, d]);
  editor.highlightLeg(2);
  await pending;
  assert.deepEqual(visible(), [b, c]);
  editor.highlightLeg(1);
  assert.deepEqual(visible(), [a, b]);
  editor.highlightLeg(0);
  assert.deepEqual(visible(), [a, b, c, d]);
  editor.clear();
});

const walk = { type: 'pedestrian', pedestrianSection: {
  polyline: [a, b], travelSummary: { length: 96, duration: 75 }
} };
function ride(mode: string, name: string, polyline: IPoint[]) {
  return { type: 'transit', transitSection: {
    transport: { mode, name, headsign: '终点站' }, departure: { place: { name: '南站' } },
    arrival: { place: { name: '西站' } }, intermediateStops: [{}, {}], polyline,
    travelSummary: { length: 210, duration: 100, waitTime: 15 }
  } };
}

test('request no subway and choose the first complete bus itinerary, preserving walking and the actual bends in GPX', async t => {
  const service = t.mock.method(platform.navi, 'getTransitRoutes', async () => ({ routes: [
    { sections: [walk, ride('subway', '1号线', [b, d])] },
    { sections: [walk, ride('bus', '12路', [b, c, d])], busSortInfo: { totalCost: 220 } }
  ] }));
  const result = await layer.directions('公交', a, d);
  assert.deepEqual(service.mock.calls[0].arguments[1], { origin: a, destination: d, preference: 5 });
  assert.equal(result.seconds, 220);
  assert.equal(result.meters, 306);
  assert.deepEqual(result.transit, [
    { kind: '步行', meters: 96 },
    { kind: '公交', meters: 210, line: '12路', from: '南站', to: '西站', direction: '终点站', stops: 3 }
  ]);
  const gpx = new TextDecoder().decode(await layer.gpx(result));
  assert.ok(gpx.includes('lat="31.00100000" lon="121.00100000"'));
  assert.equal(parseGpx(gpx).segments, 2);
});

test('reject mixed, walking-only, unknown and incomplete itineraries instead of silently skipping a section', async t => {
  const bus = ride('bus', '12路', [b, c]);
  t.mock.method(platform.navi, 'getTransitRoutes', async () => ({ routes: [
    { sections: [walk] },
    { sections: [walk, bus, ride('subway', '2号线', [c, d])] },
    { sections: [walk, bus, ride('unknown', 'X', [c, d])] },
    { sections: [walk, bus, { type: 'transit', transitSection: {} }] },
    { sections: [walk, bus, ride('bus', '15路', [])] },
    { sections: [walk, bus, { type: 'pedestrian', pedestrianSection: {} }] }
  ] }));
  await assert.rejects(layer.directions('公交', a, d), /未找到不含地铁/);
});

test('transit starts the next leg after the earlier bus and refreshes times on a new request', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000000 });
  const service = t.mock.method(platform.navi, 'getTransitRoutes', async (_: unknown, query: IQuery) => ({
    routes: [{ sections: [ride('bus', query.origin === a ? '12路' : '15路', [query.origin, query.destination])] }]
  }));
  const draft = new RouteDraft();
  draft.select('公交');
  draft.add(a);
  draft.add(b);
  draft.add(c);
  const result = await draft.plan(layer.directions);
  assert.equal(service.mock.calls[1].arguments[1].departureTime, 1115);
  assert.deepEqual(result?.segments, [[a, b], [b, c]]);
  assert.deepEqual(result?.transit?.map(step => step.line), ['12路', '15路']);
  assert.equal(result?.seconds, 230);
  t.mock.timers.tick(60000);
  await draft.plan(layer.directions);
  assert.equal(service.mock.calls[3].arguments[1].departureTime, 1175);

  draft.add(d, 1);
  const rerouted = await draft.plan(layer.directions);
  assert.deepEqual(service.mock.calls.slice(4).map(call => {
    const query = call.arguments[1];
    return [query.origin, query.destination, query.departureTime];
  }), [[a, d, undefined], [d, b, 1175], [b, c, 1290]]);
  assert.equal(rerouted?.seconds, 345);
  assert.deepEqual(rerouted?.segments, [[a, d], [d, b], [b, c]]);
  const xml = new TextDecoder().decode(await layer.gpx(rerouted!));
  assert.equal(parseGpx(xml).segments, 3);
  assert.match(xml, /lon="121\.00200000"[\s\S]*lon="121\.00100000"/);
});

function providerRoad(polyline: IPoint[], meters: number, seconds: number, roadName = '') {
  return { steps: [{ roads: [{ polyline, roadName, distance: meters, duration: seconds }] }] };
}

test('walking suggestions open the exact sampled route without another request and stop after cancellation', async t => {
  const service = t.mock.method(platform.navi, 'getWalkingRoutes', async (_: unknown, query: IRoadQuery) => {
    return { routes: [providerRoad([query.origins[0], query.destination], 840, 690, 'Loop')] };
  });
  const roads = await nearbyRoads({}, a, new Map(), () => true);
  assert.equal(roads.length, 1);
  assert.equal(roads[0].name, 'Loop');
  const draft = RouteDraft.walk(roads[0].route);
  assert.deepEqual(await draft.plan(async () => { throw new Error('already planned'); }), roads[0].route);
  assert.deepEqual(draft.points, roads[0].route.segments[0]);
  const old = service.mock.callCount();
  assert.deepEqual(await nearbyRoads({}, a, new Map(), () => service.mock.callCount() === old), []);
  assert.equal(service.mock.callCount(), old + 1);
});

test('driving compares corrected alternatives against the saved bitmap, preserving the original and each stop', async t => {
  const draft = new RouteDraft();
  const editor = new RouteLayer({}, {}, () => {});
  const blocks = new Map<number, Uint8Array>();
  const midpoint = { latitude: 31.0002, longitude: 121.0005 };
  t.mock.method(platform.navi, 'getDrivingRoutes', async (_: unknown, query: IRoadQuery) => {
    if (!query.alternatives) {
      const line = [query.origins[0], query.destination];
      return { routes: [providerRoad(line, query.origins[0] === a ? 150 : 100, 20)] };
    }
    return { routes: [providerRoad([a, b], 150, 20), providerRoad([a, d, b], 220, 22), providerRoad([a, d, b], 190, 0),
      providerRoad([a, midpoint, b], 160, 21)] };
  });
  draft.select('驾车');
  draft.add(a);
  draft.add(c);
  draft.add(b, 1);
  reveal(new Map(), blocks, project(a), project(b));
  reveal(new Map(), blocks, project(b), project(c));
  const base = await draft.plan(editor.directions);
  const found = await editor.explore(draft, base, blocks);
  assert.deepEqual(found.segments, [[a, midpoint, b, c]]);
  assert.equal(found.meters, 260);
  assert.ok((await editor.gains(found, blocks)).area > (await editor.gains(base, blocks)).area);
  assert.deepEqual(await draft.plan(editor.directions), base);
  assert.deepEqual(draft.points, [a, b, c]);
  draft.undo();
  assert.deepEqual(draft.points, [a, c]);
});

test('cycling uses connected service geometry, ignores a failed probe and never leaks a stale result after clear', async t => {
  const end = { longitude: 121.005, latitude: 31 };
  const draft = new RouteDraft();
  draft.select('骑行');
  draft.add(a);
  draft.add(end);
  const editor = new RouteLayer({}, {}, () => {});
  const base = await draft.plan(async () => ({ segments: [[a, end]], meters: 500, seconds: 120 }));
  const blocks = new Map<number, Uint8Array>();
  reveal(new Map(), blocks, project(a), project(end));
  const provider = t.mock.method(platform.navi, 'getCyclingRoutes', async (_: unknown, q: IRoadQuery) => {
    if (q.destination.latitude < a.latitude) throw new Error('unavailable');
    return { routes: [providerRoad([q.origins[0], q.destination], 261, 64)] };
  });
  const result = await editor.explore(draft, base, blocks);
  assert.equal(result.meters, 522);
  assert.equal(result.segments[0].length, 3);
  provider.mock.mockImplementation(async (_: unknown, q: IRoadQuery) => ({
    routes: [providerRoad([q.origins[0], q.destination], 261, q.destination === end ? 0 : 64)]
  }));
  assert.equal(await editor.explore(draft, base, blocks), undefined);
  const pause = Promise.withResolvers<void>();
  provider.mock.mockImplementationOnce(async () => {
    await pause.promise;
    return { routes: [providerRoad([a, d], 218, 58)] };
  });
  const pending = editor.explore(draft, base, blocks);
  await setImmediate();
  editor.clear();
  const calls = provider.mock.callCount();
  pause.resolve();
  assert.equal(await pending, undefined);
  assert.equal(provider.mock.callCount(), calls);
});

test('a quota error stops nearby sampling without implying there are no unexplored roads', async t => {
  const service = t.mock.method(platform.navi, 'getWalkingRoutes', async () => { throw { code: 1002600006 }; });
  await assert.rejects(nearbyRoads({}, a, new Map(), () => true), /调用限额/);
  assert.equal(service.mock.callCount(), 1);
});

test('quota failures after a filtered sample and while comparing detours stop new requests and reach the user', async t => {
  const service = t.mock.method(platform.navi, 'getWalkingRoutes', async () => { throw { code: 1002600006 }; });
  service.mock.mockImplementationOnce(async () => ({ routes: [providerRoad([a, c], 2100, 1200)] }));
  await assert.rejects(nearbyRoads({}, a, new Map(), () => true), /调用限额/);
  assert.equal(service.mock.callCount(), 2);
  const base = { segments: [[a, { latitude: 31, longitude: 121.01 }]], meters: 1100, seconds: 810 };
  const draft = RouteDraft.walk(base);
  const layer = new RouteLayer({}, {}, () => {});
  await assert.rejects(layer.explore(draft, base, new Map()), /调用限额/);
  assert.equal(service.mock.callCount(), 3);
});
