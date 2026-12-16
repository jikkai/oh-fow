import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinate, WORLD } from '../Fog';
import { mistGrid } from '../MistGrid';

test('the next short pan is already covered in every direction, including across the date line', () => {
  const z = 14;
  const span = WORLD / 2 ** z;
  const north = WORLD / 2 + 40;
  const grid = mistGrid(coordinate(WORLD - 80, north), coordinate(100, north + 160), z);
  for (const dx of [-span, 0, span]) {
    for (const dy of [-span, 0, span]) {
      for (const x of [WORLD - 80, 100]) {
        const point = coordinate((x + dx + WORLD) % WORLD, north + dy);
        const covering = grid.filter(tile =>
          tile.southwest.longitude <= point.longitude && point.longitude < tile.northeast.longitude &&
          tile.southwest.latitude <= point.latitude && point.latitude < tile.northeast.latitude);
        assert.equal(covering.length, 1);
      }
    }
  }
});

test('a world view has no duplicate masks or out-of-range tiles at the poles', () => {
  const tiles = mistGrid(coordinate(0, 0), coordinate(WORLD, WORLD), 2);
  assert.equal(new Set(tiles.map(tile => tile.key)).size, tiles.length);
  assert.equal(tiles.reduce((sum, tile) => sum + (WORLD / 2 ** tile.zoom) ** 2, 0), WORLD ** 2);
  assert.ok(tiles.every(tile => tile.y >= 0 && tile.y < 2 ** tile.zoom));
});

test('inconsistent camera and projection frames cannot allocate a world of street tiles', () => {
  assert.deepEqual(mistGrid(coordinate(0, 0), coordinate(WORLD, WORLD), 19), []);
});
