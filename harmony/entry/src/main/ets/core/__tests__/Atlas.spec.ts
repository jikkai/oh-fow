import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { atlas, COLUMNS, dotPositions, prepareAtlas, ROWS } from '../Atlas';
import { Exploration } from '../Exploration';
import { keyAt, project, reveal, WORLD } from '../Fog';

function places(points: number[][]): Map<number, Uint8Array> {
  const blocks = new Map<number, Uint8Array>();
  for (const [longitude, latitude] of points) {
    const cell = project({ longitude, latitude });
    const bits = new Uint8Array(512);
    bits[0] = 128;
    blocks.set(keyAt(cell.x, cell.y), bits);
  }
  return blocks;
}

function views(blocks: Map<number, Uint8Array>, mask: Uint8Array) {
  return atlas(prepareAtlas(blocks, new Exploration(blocks).summary().count), mask);
}

const ocean = new Uint8Array(2048 * 1024 / 8);

test('an unavailable basemap leaves the exploration dots visible at both scales', () => {
  const results = views(places([[120, 32], [123, 31]]), new Uint8Array(0));
  for (const map of [results.global, results.local!]) {
    assert.equal(map.visits.reduce((total, count) => total + count), 2);
    assert.equal(map.land.length, map.visits.length);
    assert.equal(map.land.some(Boolean), false);
  }
});

test('the overview has no invented visits and groups nearby blocks even offshore', () => {
  const empty = views(new Map(), ocean).global;
  assert.ok(!empty.visits.some(Boolean));
  const points = places([[1, 1], [1.2, 1.1], [-90, -45]]);
  const map = views(points, ocean).global;
  assert.equal(map.visits[(ROWS / 2 - 1) * COLUMNS + COLUMNS / 2], 2);
  assert.equal(map.visits.reduce((sum, count) => sum + count), 3);
  const local = views(places([[1, 1], [1.2, 1.1]]), ocean).local!;
  assert.equal(local.visits.filter(Boolean).length, 2);
});

test('fitting tracks wraps at the date line and retains polar and single-block visits', () => {
  const focus = views(places([[179, 30], [-179, 30]]), ocean).local!;
  const cols = Array.from(focus.visits.keys()).filter(i => focus.visits[i]).map(i => i % COLUMNS);
  assert.equal(cols.length, 2);
  assert.ok(cols[0] > 0 && cols[1] < COLUMNS - 1 && cols[1] - cols[0] > COLUMNS / 2);
  for (const lat of [85, -85]) {
    const single = views(places([[30, lat]]), ocean).local!;
    assert.ok(single.visits.some(Boolean));
    const wide = views(places([[12, lat], [75, lat], [165, lat]]), ocean).local!;
    assert.equal(wide.visits.reduce((sum, count) => sum + count), 3);
  }
});

test('regional dots fan out from the correct hemisphere and return to the same globe positions', () => {
  const maps = views(places([[121, 31], [123, 33]]), ocean);
  const region = maps.local!;
  const start = dotPositions(region, 0, true);
  const mid = dotPositions(region, 0.5, true);
  const end = dotPositions(region, 1, true);
  const globe = dotPositions(region, 0, false);
  assert.deepEqual(globe, end);
  assert.ok(mid.spacing <= mid.x[1] - mid.x[0] + 0.00001);
  assert.ok(mid.spacing <= mid.y[1] - mid.y[0] + 0.00001);
  for (let i = 0; i < region.visits.length; i++) {
    if (!region.visits[i]) continue;
    const col = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    assert.ok(start.x[col] > COLUMNS * 0.8 && start.y[row] < ROWS / 2);
    assert.ok(mid.x[col] < start.x[col] && mid.x[col] > end.x[col]);
    assert.equal(end.x[col], col + 0.5);
    assert.equal(end.y[row], row + 0.5);
  }
});

test('nearby streets within one block remain distinct on the local map without magnifying land pixels', () => {
  const blocks = new Map<number, Uint8Array>();
  for (const x of [1, 6, 50]) reveal(new Map(), blocks, { x: WORLD / 2 + x, y: WORLD / 2 + x });
  const maps = views(blocks, ocean.slice().fill(255));
  // More streets inside the same block must not intensify its halo on the globe.
  assert.equal(maps.global.visits.reduce((sum, count) => sum + count), 1);
  assert.equal(maps.local!.visits.filter(Boolean).length, 3);
  assert.equal(maps.local!.land.some(Boolean), false);
});

test('large libraries keep a bounded overview while the statistics count all individual visits', () => {
  const blocks = new Map<number, Uint8Array>();
  for (let i = 0; i < 17; i++) blocks.set(keyAt(WORLD / 2 + 64 * i, WORLD / 2), new Uint8Array(512).fill(255));
  const stats = new Exploration(blocks).summary();
  assert.equal(stats.count, 17 * 4096);
  const maps = atlas(prepareAtlas(blocks, stats.count), ocean);
  assert.equal(maps.local!.visits.reduce((sum, n) => sum + n), blocks.size);
  assert.equal(maps.local!.visits.filter(Boolean).length, blocks.size);
});

test('transferring a map preview preserves the database and isolates later recording changes', () => {
  const blocks = new Map<number, Uint8Array>();
  for (const x of [1, 63, 68]) reveal(new Map(), blocks, { x, y: WORLD / 2 });
  const preview = prepareAtlas(blocks, 3);
  const payload = structuredClone(preview, { transfer: [preview.keys.buffer, preview.bits!.buffer] });
  const changed = new Map<number, Uint8Array>();
  reveal(blocks, changed, { x: 16, y: WORLD / 2 });
  for (const [key, bits] of changed) blocks.set(key, bits);
  const before = atlas(payload, ocean);
  const after = views(blocks, ocean);
  assert.equal(before.local!.visits.reduce((sum, count) => sum + count), 3);
  assert.equal(after.local!.visits.reduce((sum, count) => sum + count), 4);
  assert.deepEqual(before.global, after.global);
});
