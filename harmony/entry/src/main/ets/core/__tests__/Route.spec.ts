import type { IPoint } from '../Fog';
import type { IRoute, RouteProvider } from '../Route';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinate, reveal, WORLD } from '../Fog';
import { routeCoverage, RouteDraft, routeSegments, toWgs84 } from '../Route';

const start = { latitude: 20, longitude: 10 };
const via = { latitude: 20.001, longitude: 10.004 };
const end = { latitude: 20.004, longitude: 10.006 };
const leg = (from: IPoint, to: IPoint): IRoute => ({ segments: [[from, to]], meters: 600, seconds: 300 });

test('a route crosses known cells between sparse vertices without moving its map geometry or revealing new cells', () => {
  const x = WORLD / 2;
  const blocks = new Map<number, Uint8Array>();
  reveal(new Map(), blocks, { x: x + 66, y: x }, { x: x + 62, y: x });
  const snapshot = structuredClone(blocks);
  const wgs = [coordinate(x + 60, x), coordinate(x + 69, x)];
  const line = [start, via];
  const part = routeCoverage(line, wgs, blocks);
  assert.deepEqual(part.unexplored, [true, false, true]);
  assert.equal(part.points[0], start);
  assert.equal(part.points.at(-1), via);
  assert.ok(part.points[1].longitude > start.longitude && part.points[1].longitude < part.points[2].longitude);
  assert.ok(part.points[2].longitude < via.longitude);
  assert.deepEqual(blocks, snapshot);
});

test('coverage follows the short arc at the date line and keeps bends in a single-color line', () => {
  const y = WORLD / 2;
  const blocks = new Map<number, Uint8Array>();
  const line = [coordinate(WORLD - 3, y), coordinate(1, y), coordinate(1, y + 2)];
  reveal(new Map(), blocks, { x: 1, y }, { x: WORLD - 1, y });
  const part = routeCoverage(line, line, blocks);
  assert.deepEqual(part.unexplored, [true, false, false, true]);
  assert.ok(part.points.every(point => Math.abs(point.longitude) > 179));
  assert.deepEqual(routeCoverage(line, line, new Map()), { points: line, unexplored: [true, true] });
});

test('adding and undoing stops retains earlier road geometry and never counts a leg twice', async () => {
  const draft = new RouteDraft();
  const requests: string[] = [];
  const provider: RouteProvider = async (mode, from, to) => {
    requests.push(mode);
    return leg(from, to);
  };
  draft.add(start);
  assert.equal(await draft.plan(provider), undefined);
  assert.throws(() => draft.add(start));
  draft.add(via);
  await draft.plan(provider);
  draft.add(end);
  const result = await draft.plan(provider);
  assert.deepEqual(result, { segments: [[start, via, end]], meters: 1200, seconds: 600 });
  draft.undo();
  assert.deepEqual(await draft.plan(provider), leg(start, via));
  draft.select('驾车');
  await draft.plan(provider);
  assert.deepEqual(requests, ['步行', '步行', '驾车']);
  draft.clear();
  assert.equal(await draft.plan(provider), undefined);
});

test('inserting a waypoint splits only the chosen leg and undo restores its geometry in edit order', async () => {
  const draft = new RouteDraft();
  const last = { latitude: 20.006, longitude: 10.007 };
  const first = { latitude: 20.0005, longitude: 10.002 };
  const requests: IPoint[][] = [];
  const provider: RouteProvider = async (_, from, to) => {
    requests.push([from, to]);
    return leg(from, to);
  };
  draft.add(start);
  draft.add(end);
  draft.add(last);
  const initial = await draft.plan(provider);
  draft.unsaved = false;
  draft.add(via, 1);
  assert.equal(draft.unsaved, true);
  const split = await draft.plan(provider);
  assert.deepEqual(split, { segments: [[start, via, end, last]], meters: 1800, seconds: 900 });
  assert.deepEqual(requests, [[start, end], [end, last], [start, via], [via, end]]);
  draft.add(first, 1);
  draft.add(start);
  draft.undo();
  assert.deepEqual(draft.points, [start, first, via, end, last]);
  draft.undo();
  assert.deepEqual(await draft.plan(provider), split);
  draft.undo();
  assert.deepEqual(await draft.plan(provider), initial);
  assert.equal(requests.length, 4);
});

test('previewing a nearby road can be dismissed immediately, but changing its stops or mode needs confirmation', async () => {
  const route = leg(start, end);
  const draft = RouteDraft.walk(route);
  assert.deepEqual(await draft.plan(async () => { throw new Error('Unexpected directions request'); }), route);
  assert.equal(draft.unsaved, false);
  draft.add(via, 1);
  assert.equal(draft.unsaved, true);
  draft.clear();
  assert.equal(draft.unsaved, false);
  const changed = RouteDraft.walk(route);
  changed.select('骑行');
  assert.equal(changed.unsaved, true);
});

test('an invalid insertion leaves the route, export status and undo history intact', () => {
  const draft = new RouteDraft();
  draft.add(start);
  draft.add(end);
  draft.unsaved = false;
  assert.throws(() => draft.add(start, 1), /太近/);
  assert.throws(() => draft.add({ ...end, latitude: end.latitude + 0.000001 }, 1), /太近/);
  assert.throws(() => draft.add(via, 2));
  assert.throws(() => draft.add(via, 0));
  assert.deepEqual(draft.points, [start, end]);
  assert.equal(draft.unsaved, false);
  draft.undo();
  assert.deepEqual(draft.points, [start]);
});

test('a late direct route cannot replace an insertion and undo never revives another travel mode', async () => {
  const draft = new RouteDraft();
  draft.add(start);
  draft.add(end);
  const old = draft.plan(async () => leg(start, end));
  draft.add(via, 1);
  const active = draft.plan(async (_, from, to) => leg(from, to));
  assert.equal(await old, undefined);
  assert.deepEqual((await active)?.segments, [[start, via, end]]);
  draft.add({ latitude: 20.002, longitude: 10.005 }, 2);
  draft.select('骑行');
  draft.undo();
  const route = await draft.plan(async (_, from, to) => ({ ...leg(from, to), seconds: 90 }));
  assert.equal(route?.seconds, 180);
  draft.clear();
  draft.add(start);
  draft.add(end);
  draft.undo();
  assert.deepEqual(draft.points, [start]);
});

test('an unavailable route keeps the stops for retry with a different travel mode', async () => {
  const draft = new RouteDraft();
  draft.add(start);
  draft.add(end);
  const unavailable = async (): Promise<IRoute> => { throw new Error('unavailable'); };
  await assert.rejects(draft.plan(unavailable), /unavailable/);
  draft.select('骑行');
  const route = await draft.plan(async (mode, from, to) => {
    assert.equal(mode, '骑行');
    return { segments: [[from, via, to]], meters: 875, seconds: 185 };
  });
  assert.deepEqual(route, { segments: [[start, via, end]], meters: 875, seconds: 185 });
});

test('an old route arriving after undo cannot replace the new destination', async () => {
  const draft = new RouteDraft();
  draft.add(start);
  draft.add(via);
  const old = draft.plan(async () => leg(start, via));
  draft.undo();
  draft.add(end);
  const active = draft.plan(async () => leg(start, end));
  assert.equal(await old, undefined);
  assert.deepEqual(await active, leg(start, end));
});

test('road polylines preserve bends and breaks when individual legs snap to different streets', () => {
  const bend = { latitude: 20.003, longitude: 10.003 };
  const far = { latitude: 20.02, longitude: 10.02 };
  assert.deepEqual(routeSegments([[start, bend, bend], [bend, via], [far, end]]),
    [[start, bend, via], [far, end]]);
  assert.throws(() => routeSegments([[start, start]]));
});

test('reprojecting exported WGS84 points recovers the selected map geometry across batches and segments', async () => {
  const forward = (p: IPoint): IPoint => ({
    latitude: p.latitude + 0.002 * Math.cos(p.longitude),
    longitude: p.longitude + 0.004 * Math.sin(p.latitude)
  });
  const source = Array.from({ length: 231 }, (_, i) => ({ latitude: 20 + i / 10000, longitude: 10 + i / 10000 }));
  const drawn = [source.map(forward), [forward(via), forward(end)]];
  const converted = await toWgs84(drawn, async points => points.map(forward));
  assert.deepEqual(converted.map(line => line.length), [231, 2]);
  converted.forEach((line, i) => line.forEach((point, j) => {
    const actual = forward(point);
    assert.ok(Math.abs(actual.longitude - drawn[i][j].longitude) < 1e-7);
    assert.ok(Math.abs(actual.latitude - drawn[i][j].latitude) < 1e-7);
  }));
  assert.deepEqual(await toWgs84(drawn, async points => points), drawn);
  await assert.rejects(toWgs84(drawn, async () => []));
  await assert.rejects(toWgs84(drawn, async points => points.map(() => start)));
});
