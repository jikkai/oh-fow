import type { IPoint } from '../../core/Fog';
import type { IRoute, RouteProvider } from '../../core/Route';
import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { parseGpx } from '../../core/Gpx';
import { RouteDraft } from '../../core/Route';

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
const { RouteLayer } = await import(new URL('../RouteLayer.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

const layer: { directions: RouteProvider, gpx(route: IRoute): Promise<Uint8Array> } = new RouteLayer({}, {}, () => {});
const a = { latitude: 31, longitude: 121 };
const b = { latitude: 31, longitude: 121.001 };
const c = { latitude: 31.001, longitude: 121.001 };
const d = { latitude: 31.001, longitude: 121.002 };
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
});
