import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinate, coverageText, expand, explored, flatten, formatLevelPercent, GLOBAL_AREA, keyAt, level, mergeChanges, preview, WORLD } from '../Fog';
import { Measurements } from '../Measurements';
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
  assert.equal(formatLevelPercent(level(241131329.5).percent, 'zh-CN'), '52.51%');
  assert.equal(formatLevelPercent(level(241180190).percent, 'zh-CN'), '54.99%');
  assert.equal(formatLevelPercent(level(241180200).percent, 'zh-CN'), '55.00%');
  assert.equal(formatLevelPercent(level(242063999).percent, 'zh-CN'), '99.99%');
  assert.equal(formatLevelPercent(level(242064000).percent, 'zh-CN'), '0.00%');
});

test('total area keeps square metre precision below one km² and after a single new cell', () => {
  const metric = new Measurements('zh-CN', 'metric');
  assert.equal(metric.area(0), '0.000000 km²');
  const trail = new Trail();
  const first = trail.append(new Map(), { ...coordinate(501, WORLD / 2), time: 1000, accuracy: 4 }, 1000)!;
  assert.equal(metric.area(first.area), '0.000091 km²');
  const area = 241131329.4;
  assert.equal(metric.area(area), '241.131329 km²');
  assert.equal(metric.area(area + first.area), '241.131420 km²');
  assert.equal(metric.change(first.area), '91 m²');
  assert.notEqual(coverageText(area, 'zh-CN'), coverageText(area + first.area, 'zh-CN'));
  assert.equal(coverageText(0, 'zh-CN'), '0%');
});

test('area, change and percentages use the selected separators without rounding away precision', () => {
  for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const) {
    const metric = new Measurements(locale, 'metric');
    assert.equal(metric.area(1234567890), '1,234.567890 km²');
    assert.equal(metric.change(12345), '12,345 m²');
    assert.equal(formatLevelPercent(99.999, locale), '99.99%');
  }
  const german = new Measurements('de', 'metric');
  assert.equal(german.area(1234567890), '1.234,567890 km²');
  assert.equal(german.change(1234567890), '1.234,567890 km²');
  assert.equal(german.change(12345), '12.345 m²');
  assert.equal(formatLevelPercent(99.999, 'de'), '99,99\u00a0%');
  assert.equal(coverageText(10000, 'de'), '0,00000000196787\u00a0%');
  assert.equal(coverageText(0, 'de'), '0\u00a0%');
});

test('world coverage stays precise on both sides of 0.0001% and for small areas', () => {
  const threshold = GLOBAL_AREA / 1e6;
  assert.equal(coverageText(threshold - 100, 'zh-CN'), '0.00009999998%');
  assert.equal(coverageText(threshold + 100, 'zh-CN'), '0.00010000002%');
  assert.equal(coverageText(1e10, 'zh-CN'), '0.00196786711%');
  assert.equal(coverageText(10000, 'zh-CN'), '0.00000000196787%');
});

test('even the smallest polar cell has visible coverage in decimal notation', () => {
  const bits = new Uint8Array(512);
  bits[0] = 128;
  const polar = explored(new Map([[0, bits]]));
  assert.equal(coverageText(polar, 'zh-CN'), '0.00000000000013%');
});
