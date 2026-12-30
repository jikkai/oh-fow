import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinate, reveal, WORLD } from '../Fog';
import { inspectTracks } from '../TrackInspection';

const y = WORLD / 2;
const active = () => true;

test('one report per isolated component including block boundaries and the antimeridian, with no bitmap changes', async () => {
  const blocks = new Map<number, Uint8Array>();
  reveal(new Map(), blocks, { x: 63, y }, { x: 65, y });
  reveal(new Map(), blocks, { x: WORLD - 1, y }, { x: 0, y });
  const before = structuredClone(blocks);
  const found = await inspectTracks(blocks, active);
  assert.deepEqual(found.map(f => f.count).sort(), [2, 3]);
  assert.deepEqual(blocks, before);
  assert.deepEqual(await inspectTracks(blocks, () => false), []);
});

test('ignores small gaps close to a track, short streets and bends', async () => {
  const blocks = new Map<number, Uint8Array>();
  reveal(new Map(), blocks, { x: 100, y }, { x: 178, y });
  reveal(new Map(), blocks, { x: 178, y }, { x: 178, y: y + 75 });
  reveal(new Map(), blocks, { x: 97, y });
  assert.deepEqual(await inspectTracks(blocks, active), []);
});

test('a long unbranched tail can be reviewed at its endpoint without reconstructing movement times', async () => {
  const blocks = new Map<number, Uint8Array>();
  reveal(new Map(), blocks, { x: 10, y }, { x: 190, y });
  reveal(new Map(), blocks, { x: 190, y: y - 10 }, { x: 190, y: y + 10 });
  const found = await inspectTracks(blocks, active);
  assert.equal(found.length, 1);
  assert.ok(found[0].length >= 1000);
  assert.deepEqual(found[0].point, coordinate(10, y));
});
