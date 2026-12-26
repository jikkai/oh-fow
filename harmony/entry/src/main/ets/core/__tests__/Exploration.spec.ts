import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinateText, Exploration } from '../Exploration';
import { coordinate, keyAt, project, reveal, WORLD } from '../Fog';

test('every extreme locates a real explored cell, even if none occupies a bounding box corner', () => {
  const points = [
    { longitude: 116, latitude: 40 }, { longitude: 120, latitude: -31 },
    { longitude: -108, latitude: 34 }, { longitude: 122, latitude: 32 }
  ];
  const blocks = new Map<number, Uint8Array>();
  for (const point of [...points, ...points]) reveal(new Map(), blocks, project(point));
  const { count, bounds } = new Exploration(blocks).summary();
  assert.equal(count, 4);
  assert.ok(bounds);
  for (const [index, point] of [bounds.north, bounds.south, bounds.west, bounds.east].entries()) {
    assert.ok(Math.abs(point.longitude - points[index].longitude) < 0.00005);
    assert.ok(Math.abs(point.latitude - points[index].latitude) < 0.00005);
    assert.equal(reveal(blocks, new Map(), project(point)).area, 0);
  }
  assert.match(coordinateText(bounds.south, true, 'zh-CN'), /^\d+\.\d{6}° S$/);
  assert.match(coordinateText(bounds.west, false, 'zh-CN'), /° W$/);
  assert.match(coordinateText(bounds.east, false, 'de'), /^\d+,\d{6}° O$/);
});

test('the high and low bits of the last byte are distinct and empty bitmaps have no bounds', () => {
  const bits = new Uint8Array(512);
  const blocks = new Map([[keyAt(WORLD - 1, WORLD - 1), bits]]);
  assert.deepEqual(new Exploration(blocks).summary(), { count: 0 });
  bits[511] = 0b10100001;
  const { bounds, count } = new Exploration(blocks).summary();
  assert.equal(count, 3);
  assert.deepEqual(bounds!.west, coordinate(WORLD - 8, WORLD - 1));
  assert.deepEqual(bounds!.east, coordinate(WORLD - 1, WORLD - 1));
});

test('ties across blocks stay at the same visited coordinates when block order changes', () => {
  const blocks = new Map<number, Uint8Array>();
  for (const x of [105, 21]) {
    for (const y of [301, 113]) reveal(new Map(), blocks, { x, y });
  }
  const first = new Exploration(blocks).summary();
  const reordered = new Exploration(new Map([...blocks].reverse())).summary();
  assert.deepEqual(first, reordered);
});
