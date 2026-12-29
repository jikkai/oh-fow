import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { changeView, comparison, SessionFrame } from '../Comparison';
import { coordinate, flatten, keyAt, reveal, WORLD } from '../Fog';

function bits(value: number) {
  const block = new Uint8Array(512);
  block[0] = value;
  return block;
}

test('a session frames a single new cell at street level, including the far edge of a block', () => {
  const footprint = new Map<number, Uint8Array>();
  const x = WORLD / 2 + 63;
  const y = WORLD / 2 + 3;
  assert.equal(new SessionFrame(footprint).view(), undefined);
  reveal(new Map(), footprint, { x, y });
  const view = new SessionFrame(footprint).view(300, 216)!;
  assert.deepEqual(view.target, coordinate(x, y));
  assert.equal(view.zoom, 19);
});

test('a session keeps an entire street in view across the date line and fits the available width', () => {
  const footprint = new Map<number, Uint8Array>();
  const y = WORLD / 2;
  reveal(new Map(), footprint, { x: WORLD - 45, y }, { x: 45, y });
  const frame = new SessionFrame(footprint);
  const narrow = frame.view(250, 216)!;
  const wide = frame.view(490, 216)!;
  assert.ok(Math.abs(narrow.target.longitude) > 179.99);
  assert.ok(wide.zoom > narrow.zoom);
  for (const [view, width] of [[narrow, 250], [wide, 490]] as const) {
    const span = 90 * 256 * 2 ** view.zoom / WORLD;
    assert.ok(span > width / 2 && span < width);
  }
});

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
