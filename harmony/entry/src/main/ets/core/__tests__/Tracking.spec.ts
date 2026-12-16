import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { reliable } from '../Fog';
import { displayable, followZoom, locationSignal, signalBars } from '../Tracking';

test('following zooms in from the world view but keeps exact city and street zoom levels', () => {
  assert.equal(followZoom(9.99), 17);
  for (const zoom of [10, 11.5, 14.8, 19]) assert.equal(followZoom(zoom), zoom);
});

test('a recent low-precision position can update the marker without adding to the trail', () => {
  const fix = { latitude: 3, longitude: 42, time: 1000, accuracy: 55 };
  assert.ok(displayable(fix, 1001));
  assert.ok(!reliable(fix, 1001));
  assert.ok(!displayable(fix, 12000));
  assert.ok(!displayable({ ...fix, accuracy: 0 }, 1001));
  assert.ok(!displayable({ ...fix, latitude: 92 }, 1001));
});

test('location bars distinguish a missing, weak and recordable fix', () => {
  for (const accuracy of [0, -1, Infinity, NaN]) assert.equal(signalBars(accuracy, false), 0);
  const meters = [60, 35, 17, 6];
  const bars = meters.map(accuracy => signalBars(accuracy, false));
  assert.ok(bars.every((value, i) => value > 0 && (!i || value > bars[i - 1])));
  assert.equal(signalBars(6, true), bars[0]);
});

test('the signal popup drops stale accuracy and never presents a weak fix as strong', () => {
  const point = { latitude: 31, longitude: 121, accuracy: 6.3, time: 10000 };
  const current = locationSignal(point, 11000, 'recording');
  assert.equal(current.precision, '7 m');
  assert.ok(current.bars > locationSignal(point, 11000, 'weak').bars);
  assert.equal(locationSignal(point, 11000, 'weak').quality, locationSignal({ ...point, accuracy: 90 }, 11000, 'recording').quality);
  const expired = locationSignal(point, 21000, 'recording');
  assert.equal(expired.bars, 0);
  assert.equal(expired.precision, '');
  assert.deepEqual(expired, locationSignal(undefined, 21000, 'recording'));
});

test('preview accuracy spans a stationary update gap without extending marker or recording validity', () => {
  const point = { latitude: 31, longitude: 121, accuracy: 14.8, time: 10000 };
  const next = point.time + 20000;
  assert.deepEqual(locationSignal(point, next, 'preview'), locationSignal(point, point.time, 'preview'));
  assert.equal(locationSignal(point, next, 'preview').precision, '15 m');
  assert.equal(displayable(point, next), false);
  assert.equal(locationSignal(point, next, 'recording').bars, 0);
  assert.equal(reliable(point, next), false);
  assert.equal(locationSignal(point, point.time + 30001, 'preview').bars, 0);
  assert.equal(locationSignal({ ...point, accuracy: NaN }, next, 'preview').bars, 0);
});
