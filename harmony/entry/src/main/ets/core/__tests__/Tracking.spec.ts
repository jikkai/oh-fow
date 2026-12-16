import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { reliable } from '../Fog';
import { satelliteReport } from '../Satellites';
import { displayable, followZoom, locationSignal } from '../Tracking';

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

const point = { latitude: 31, longitude: 121, accuracy: 6.3, time: 10000, source: '卫星' };
function sky(strength: number, flags?: number[]) {
  return satelliteReport({ satellitesNumber: 3, satelliteIds: [1, 2, 3], satelliteAdditionalInfo: flags,
    carrierToNoiseDensitys: [strength, 0, 55], altitudes: [10, 30, 75], azimuths: [0, 20, 40] }, point.time);
}

test('GNSS and RTK bars follow participating satellites, independently of accuracy and unused signals', () => {
  for (const source of ['卫星', 'RTK']) {
    const fix = { ...point, source };
    const samples = [18, 27, 32, 41].map(strength =>
      locationSignal(fix, 11000, 'recording', sky(strength, [4, 4, 0])));
    assert.deepEqual(samples.map(sample => sample.bars), [1, 2, 3, 4]);
    assert.ok(samples.every(sample => sample.source === source && sample.precision === '7 m'));
    const imprecise = locationSignal({ ...fix, accuracy: 70 }, 11000, 'recording', sky(41, [4, 4, 0]));
    assert.equal(imprecise.bars, samples[3].bars);
    assert.equal(imprecise.precision, '70 m');
  }
});

test('a provider switch immediately drops satellite bars without dropping the new position', () => {
  const strong = sky(40, [4, 4, 4]);
  for (const source of ['网络', '室内', undefined]) {
    const signal = locationSignal({ ...point, source }, 11000, 'preview', strong);
    assert.equal(signal.bars, 0);
    assert.equal(signal.quality, '强度未知');
    assert.equal(signal.source, source || '未知');
    assert.equal(signal.precision, '7 m');
  }
});

test('missing, unused and invalid satellite observations never produce bars, and stale fixes lose their source', () => {
  for (const report of [undefined, sky(40), sky(40, [0, 0, 0]), sky(NaN, [4, 4, 0])]) {
    const signal = locationSignal(point, 11000, 'recording', report);
    assert.equal(signal.bars, 0);
    assert.equal(signal.precision, '7 m');
    assert.equal(signal.source, '卫星');
  }
  const expired = locationSignal(point, 21000, 'recording', sky(40, [4, 4, 4]));
  assert.equal(expired.bars, 0);
  assert.equal(expired.precision, '');
  assert.equal(expired.source, '');
  assert.deepEqual(expired, locationSignal(undefined, 21000, 'recording'));
});

test('preview accuracy spans a stationary update gap without extending marker or recording validity', () => {
  const point = { latitude: 31, longitude: 121, accuracy: 14.8, time: 10000, source: '网络' };
  const next = point.time + 20000;
  assert.deepEqual(locationSignal(point, next, 'preview'), locationSignal(point, point.time, 'preview'));
  assert.equal(locationSignal(point, next, 'preview').precision, '15 m');
  assert.equal(displayable(point, next), false);
  assert.equal(locationSignal(point, next, 'recording').source, '');
  assert.equal(reliable(point, next), false);
  assert.equal(locationSignal(point, point.time + 30001, 'preview').precision, '');
  assert.equal(locationSignal({ ...point, accuracy: NaN }, next, 'preview').precision, '');
});
