import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { atlas, COLUMNS, dotPositions, ROWS } from '../Atlas';
import { keyAt, project } from '../Fog';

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

const ocean = new Uint8Array(2048 * 1024 / 8);

test('an unavailable basemap leaves the exploration dots visible at both scales', () => {
  const results = atlas(places([[120, 32], [123, 31]]), new Uint8Array(0));
  for (const map of [results.global, results.local!]) {
    assert.equal(map.visits.reduce((total, count) => total + count), 2);
    assert.equal(map.land.length, map.visits.length);
    assert.equal(map.land.some(Boolean), false);
  }
});

test('the overview has no invented visits and groups nearby blocks even offshore', () => {
  const empty = atlas(new Map(), ocean).global;
  assert.ok(!empty.visits.some(Boolean));
  const points = places([[1, 1], [1.2, 1.1], [-90, -45]]);
  const map = atlas(points, ocean).global;
  assert.equal(map.visits[(ROWS / 2 - 1) * COLUMNS + COLUMNS / 2], 2);
  assert.equal(map.visits.reduce((sum, count) => sum + count), 3);
  const local = atlas(places([[1, 1], [1.2, 1.1]]), ocean).local!;
  assert.equal(local.visits.filter(Boolean).length, 2);
});

test('fitting tracks wraps at the date line and retains polar and single-block visits', () => {
  const focus = atlas(places([[179, 30], [-179, 30]]), ocean).local!;
  const cols = Array.from(focus.visits.keys()).filter(i => focus.visits[i]).map(i => i % COLUMNS);
  assert.equal(cols.length, 2);
  assert.ok(cols[0] > 0 && cols[1] < COLUMNS - 1 && cols[1] - cols[0] > COLUMNS / 2);
  for (const lat of [85, -85]) {
    const single = atlas(places([[30, lat]]), ocean).local!;
    assert.ok(single.visits.some(Boolean));
    const wide = atlas(places([[12, lat], [75, lat], [165, lat]]), ocean).local!;
    assert.equal(wide.visits.reduce((sum, count) => sum + count), 3);
  }
});

test('regional dots fan out from the correct hemisphere and return to the same globe positions', () => {
  const maps = atlas(places([[121, 31], [123, 33]]), ocean);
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
