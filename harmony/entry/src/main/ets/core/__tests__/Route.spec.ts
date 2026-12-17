import type { IPoint } from '../Fog';
import type { IRoute, RouteProvider } from '../Route';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { RouteDraft, routeSegments, toWgs84 } from '../Route';

const start = { latitude: 20, longitude: 10 };
const via = { latitude: 20.001, longitude: 10.004 };
const end = { latitude: 20.004, longitude: 10.006 };
const leg = (from: IPoint, to: IPoint): IRoute => ({ segments: [[from, to]], meters: 600, seconds: 300 });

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
