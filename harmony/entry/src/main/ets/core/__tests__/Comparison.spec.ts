import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { changeView, comparison } from '../Comparison';
import { flatten, keyAt, WORLD } from '../Fog';

function bits(value: number) {
  const block = new Uint8Array(512);
  block[0] = value;
  return block;
}

test('map filters retain single-cell changes on both sides of a block and preserve both source maps', () => {
  const key = keyAt(0, WORLD / 2);
  const absent = keyAt(128, WORLD / 2);
  const fresh = keyAt(256, WORLD / 2);
  const local = new Map([[key, bits(0xc0)], [absent, bits(0x04)]]);
  const incoming = new Map([[key, bits(0xa0)], [fresh, bits(0x01)]]);
  const delta = { added: 5, removed: 7, changed: flatten(incoming), missing: new Uint32Array([absent]).buffer };
  const data = comparison(local, delta, false);
  assert.deepEqual(data.gain, new Map([[key, bits(0x20)], [fresh, bits(1)]]));
  assert.deepEqual(data.loss, new Map([[key, bits(0x40)], [absent, bits(4)]]));
  assert.deepEqual(data.union, new Map([[key, bits(0xe0)], [absent, bits(4)], [fresh, bits(1)]]));
  assert.deepEqual(data.start, local);
  assert.deepEqual(data.end, incoming);
  const reverse = comparison(local, delta, true);
  assert.deepEqual(reverse.start, incoming);
  assert.deepEqual(reverse.end, local);
  assert.deepEqual(reverse.gain, data.loss);
  assert.deepEqual(reverse.loss, data.gain);
  assert.equal(reverse.added, data.removed);
  assert.equal(reverse.removed, data.added);
  assert.deepEqual(local.get(key), bits(0xc0));
});

test('auto-fit ignores distant unchanged blocks, wraps the date line and follows a selected change layer', () => {
  const key = keyAt(WORLD / 2, WORLD / 2);
  const east = keyAt(WORLD - 64, WORLD / 2);
  const west = keyAt(0, WORLD / 2);
  const local = new Map([[key, bits(1)], [east, bits(8)]]);
  const delta = { added: 5, removed: 7, changed: flatten(new Map([[west, bits(2)]])), missing: new Uint32Array([east]).buffer };
  const data = comparison(local, delta, false);
  const view = changeView(data, '全部')!;
  assert.ok(Math.abs(view.target.longitude) > 179.9);
  assert.ok(view.zoom > 13);
  assert.ok(changeView(data, '新增')!.target.longitude < -179);
  assert.ok(changeView(data, '减少')!.target.longitude > 179);
});
