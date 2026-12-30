import type { IRoute } from '../Route';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinate, distance, reveal, WORLD } from '../Fog';
import { detourPoints, distinctRoads, nearbyRoad, routeGain, withinDetour } from '../RouteExploration';

const y = WORLD / 2;
const west = coordinate(y, y);
const east = coordinate(y + 50, y);
const route: IRoute = { segments: [[west, east]], meters: 480, seconds: 320 };

test('estimated gain counts repeated distance but reveals a new cell only once without writing to the library', () => {
  const blocks = new Map<number, Uint8Array>();
  reveal(new Map(), blocks, { x: y, y }, { x: y + 24, y });
  const before = structuredClone(blocks);
  const out = routeGain(route.segments, route.meters, blocks);
  const roundTrip = routeGain([[west, east, west]], route.meters * 2, blocks);
  assert.ok(out.fraction > 0.49 && out.fraction < 0.53);
  assert.ok(out.area > 0);
  assert.ok(Math.abs(roundTrip.meters - out.meters * 2) < 0.01);
  assert.equal(roundTrip.area, out.area);
  assert.deepEqual(blocks, before);
  const full = new Map<number, Uint8Array>();
  reveal(new Map(), full, { x: y, y }, { x: y + 50, y });
  assert.deepEqual(routeGain(route.segments, 480, full), { area: 0, meters: 0, fraction: 0 });
});

test('disconnected legs never credit the line across a gap, and date line crossings stay short', () => {
  const blocks = new Map<number, Uint8Array>();
  const line = [coordinate(WORLD - 3, y), coordinate(2, y)];
  const gain = routeGain([line, route.segments[0]], 540, blocks);
  assert.equal(gain.meters, 540);
  assert.ok(Math.abs(gain.area - routeGain([line], 60, blocks).area - routeGain(route.segments, 480, blocks).area) < 0.001);
});

test('nearby results use corrected cells, split known sections and avoid duplicate street suggestions', () => {
  const blocks = new Map<number, Uint8Array>();
  const corrected = [[coordinate(y, y + 20), coordinate(y + 50, y + 20)]];
  reveal(new Map(), blocks, { x: y + 10, y: y + 20 }, { x: y + 25, y: y + 20 });
  const road = nearbyRoad(west, route, ['A'], route.segments, corrected, blocks)!;
  assert.ok(road.meters > 210 && road.meters < 245);
  assert.equal(road.end, east);
  const shorter = { ...road, meters: 100 };
  assert.deepEqual(distinctRoads([shorter, road]), [road]);
  reveal(new Map(), blocks, { x: y, y: y + 20 }, { x: y + 50, y: y + 20 });
  assert.equal(nearbyRoad(west, route, ['A'], route.segments, corrected, blocks), undefined);
  assert.equal(nearbyRoad(coordinate(y + 500, y), route, ['A'], route.segments, corrected, new Map()), undefined);
  const loop = [[west, east, west]];
  assert.equal(nearbyRoad(west, { ...route, segments: loop }, ['A'], loop, loop, new Map()), undefined);
});

test('detours respect both time and distance limits and never probe far away across the date line', () => {
  const points = detourPoints(coordinate(WORLD - 30, y), coordinate(30, y));
  assert.equal(points.length, 2);
  assert.ok(points.every(p => distance(p, coordinate(0, y)) < 100));
  assert.ok(points[0].latitude * points[1].latitude < 0);
  assert.ok(withinDetour(route, { ...route, meters: 600, seconds: 400 }));
  assert.ok(!withinDetour(route, { ...route, meters: 601 }));
  assert.ok(!withinDetour(route, { ...route, seconds: 401 }));
  assert.ok(!withinDetour(route, { ...route, seconds: 0 }));
});
