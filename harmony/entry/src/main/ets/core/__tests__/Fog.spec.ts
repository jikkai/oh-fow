import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { areaText, changeText, coordinate, coverageText, expand, explored, flatten, formatLevelPercent, GLOBAL_AREA, keyAt, level, mergeChanges, preview, WORLD } from '../Fog';
import { Trail } from '../Trail';

test('merge preserves local-only pixels, preview reports replacement loss and duplicate import is idempotent', () => {
  const a = new Uint8Array(512);
  const b = new Uint8Array(512);
  a[0] = 0b11000000;
  b[0] = 0b01100000;
  const key = keyAt(0, WORLD / 2);
  const before = new Map([[key, a]]);
  const incoming = new Map([[key, b]]);
  const diff = preview(before, incoming);
  assert.ok(diff.added > 0);
  assert.ok(Math.abs(diff.added - diff.removed) < 0.0001);
  const combined = mergeChanges(before, incoming);
  assert.equal(combined.get(key)![0], 0b11100000);
  assert.equal(a[0], 0b11000000);
  assert.equal(preview(combined, incoming).added, 0);
  assert.equal(preview(before, combined).removed, 0);
  assert.equal(mergeChanges(combined, incoming).size, 0);
});

test('worker snapshot transfer keeps live bitmaps usable even beyond a 16 MiB payload', () => {
  const blocks = new Map<number, Uint8Array>();
  const bits = new Uint8Array(512);
  bits[500] = 19;
  for (let i = 0; i < 33000; i++) blocks.set(0xffffffff - i, bits);
  const payload = flatten(blocks);
  const received = expand(structuredClone(payload, { transfer: [payload] }));
  assert.equal(bits[500], 19);
  assert.equal(received.size, blocks.size);
  assert.equal(received.get(0xffffffff)![500], 19);
  received.get(0xffffffff)![500] = 2;
  assert.equal(received.get(0xfffffffe)![500], 19);
  assert.equal(bits[500], 19);
});

test('level thresholds and progress follow unique square metres, including the first level', () => {
  assert.deepEqual(level(0), { rank: 0, percent: 0, remaining: 4000 });
  assert.equal(level(3999).rank, 0);
  assert.deepEqual(level(4000), { rank: 1, percent: 0, remaining: 12000 });
  assert.equal(level(10000).percent, 50);
  assert.equal(level(242064000).rank, 246);
  assert.equal(level(242063999).remaining, 1);
});

test('rounding cannot announce a new percentage or level before the ring crosses it', () => {
  assert.equal(formatLevelPercent(level(241131329.5).percent), '52.51%');
  assert.equal(formatLevelPercent(level(241180190).percent), '54.99%');
  assert.equal(formatLevelPercent(level(241180200).percent), '55.00%');
  assert.equal(formatLevelPercent(level(242063999).percent), '99.99%');
  assert.equal(formatLevelPercent(level(242064000).percent), '0.00%');
});

test('total area keeps square metre precision below one km² and after a single new cell', () => {
  assert.equal(areaText(0), '0.000000 km²');
  const trail = new Trail();
  const first = trail.append(new Map(), { ...coordinate(501, WORLD / 2), time: 1000, accuracy: 4 }, 1000)!;
  assert.equal(areaText(first.area), '0.000091 km²');
  const area = 241131329.4;
  assert.equal(areaText(area), '241.131329 km²');
  assert.equal(areaText(area + first.area), '241.131420 km²');
  assert.equal(changeText(first.area, 'zh-CN'), '91 m²');
  assert.notEqual(coverageText(area), coverageText(area + first.area));
  assert.equal(coverageText(0), '0%');
});

test('rounded coverage distinguishes an empty map from one polar cell and precision remains available', () => {
  assert.equal(coverageText(0, false), '0%');
  const bits = new Uint8Array(512);
  bits[0] = 128;
  const polar = explored(new Map([[0, bits]]));
  assert.equal(coverageText(polar, false), '<0.0001%');
  assert.ok(Number.parseFloat(coverageText(polar)) > 0);
  const threshold = GLOBAL_AREA / 1e6;
  assert.equal(coverageText(threshold - 1, false), '<0.0001%');
  assert.equal(coverageText(threshold + 1, false), '0.0001%');
  assert.equal(coverageText(1e10, false), '0.002%');
  assert.ok(Math.abs(Number.parseFloat(coverageText(10000)) - 1e6 / GLOBAL_AREA) < 1e-14);
});
