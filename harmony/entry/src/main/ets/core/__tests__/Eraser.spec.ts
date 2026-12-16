import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Eraser, gridCell } from '../Eraser';
import { explored, keyAt, WORLD } from '../Fog';

const y = WORLD / 2;

test('a continuous stroke crosses blocks without changing the live archive and only charges removed cells', () => {
  const a = new Uint8Array(512);
  a[7] = 15;
  a[23] = 2;
  const b = new Uint8Array(512);
  b[0] = 240;
  const source = new Map([[keyAt(60, y), a], [keyAt(66, y), b]]);
  const area = explored(source);
  const draft = new Eraser(source, 3);
  assert.ok(draft.stroke([{ x: 60, y }, { x: 67, y }], 0.85));
  assert.equal(explored(source), area);
  assert.equal(draft.blocks.size, 1);
  assert.equal(draft.blocks.get(keyAt(60, y))![23], 2);
  assert.equal(draft.changes().get(keyAt(66, y))!.length, 0);
  assert.ok(Math.abs(area - explored(draft.blocks) - draft.removed) < 0.00001);
  assert.ok(!draft.stroke([{ x: 60, y }], 0.85));
  draft.undo();
  assert.equal(draft.removed, 0);
  assert.deepEqual(draft.blocks, source);
  assert.equal(draft.changes().size, 0);
  draft.redo();
  assert.equal(draft.blocks.size, 1);
});

test('successive edits of a block restore exactly the preceding state and branch after undo', () => {
  const bits = new Uint8Array(512);
  bits[0] = 0xff;
  const key = keyAt(0, y);
  const edit = new Eraser(new Map([[key, bits]]), 0);
  edit.stroke([{ x: 0, y }], 1);
  edit.stroke([{ x: 3, y }], 1);
  assert.equal(edit.changes().get(key)![0], 7);
  edit.undo();
  assert.equal(edit.changes().get(key)![0], 63);
  assert.ok(!edit.stroke([{ x: 50, y }], 1));
  assert.ok(edit.canRedo);
  edit.stroke([{ x: 7, y }], 1);
  assert.ok(!edit.canRedo);
  assert.equal(edit.changes().get(key)![0], 60);
  assert.equal(bits[0], 255);
});

test('date line strokes touch both world edges and invalid strokes never partially apply', () => {
  const a = new Uint8Array(512);
  a[7] = 1;
  const b = new Uint8Array(512);
  b[0] = 128;
  const source = new Map([[keyAt(WORLD - 1, y), a], [keyAt(0, y), b]]);
  const edit = new Eraser(source, 0);
  assert.throws(() => edit.stroke([{ x: 0, y }, { x: NaN, y }], 2));
  assert.throws(() => edit.stroke([{ x: 0, y }], 500));
  assert.deepEqual(edit.blocks, source);
  edit.stroke([{ x: WORLD - 2, y }, { x: 1, y }], 0.8);
  assert.equal(edit.blocks.size, 0);
  assert.equal(edit.removed, explored(source));
  edit.undo();
  assert.deepEqual(edit.blocks, source);
});

test('single-cell editing only clears the selected bit even at byte, block and world boundaries', () => {
  const keys = [keyAt(0, y), keyAt(WORLD - 1, y), keyAt(64, y), keyAt(0, y - 1)];
  for (const x of [0, 7, 8, 63, 64, WORLD - 1]) {
    const source = new Map(keys.map(key => [key, new Uint8Array(512).fill(255)]));
    const edit = new Eraser(source, 1);
    const grid = { left: x - 4.25, top: y - 1.125, step: 32 };
    const chosen = gridCell(grid, 4.74 * 32, 0.63 * 32);
    assert.deepEqual(chosen, { x, y });
    assert.ok(edit.eraseCell(chosen));
    assert.equal(edit.changes().size, 1);
    const expected = new Uint8Array(512).fill(255);
    expected[(x & 63) >> 3] ^= 128 >> (x & 7);
    assert.deepEqual(edit.blocks.get(keyAt(x, y)), expected);
    assert.ok(!edit.eraseCell(chosen));
    assert.ok(!edit.occupied(x, y));
    assert.ok(edit.occupied(x - 1, y));
    assert.ok(edit.occupied(x + 1, y));
    edit.undo();
    assert.deepEqual(edit.blocks, source);
    edit.redo();
    assert.deepEqual(edit.blocks.get(keyAt(x, y)), expected);
  }
});

test('the final single bit removes its block, undo restores it, and a tap on empty fog is inert', () => {
  const key = keyAt(63, y + 63);
  const bits = new Uint8Array(512);
  bits[511] = 1;
  const edit = new Eraser(new Map([[key, bits]]), 0);
  assert.equal(edit.eraseCell({ x: 62, y: y + 63 }), false);
  assert.ok(!edit.canUndo);
  assert.ok(edit.eraseCell({ x: 63, y: y + 63 }));
  assert.equal(edit.blocks.size, 0);
  assert.equal(edit.changes().get(key)!.length, 0);
  edit.undo();
  assert.deepEqual(edit.blocks.get(key), bits);
});
