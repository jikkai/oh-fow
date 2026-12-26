import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { reliable } from '../Fog';
import { Localizer } from '../Localizer';
import { satelliteReport, signalStrength } from '../Satellites';
import { displayable, dockAccuracy, followZoom, locationSignal, motionReadings } from '../Tracking';

const zh = new Localizer('zh-CN');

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

test('location details omit missing readings while preserving real zeroes and negative altitude', () => {
  assert.deepEqual(motionReadings(point, 'zh-CN'), []);
  assert.deepEqual(motionReadings({ ...point, speed: -1, altitude: NaN, course: Infinity }, 'zh-CN'), []);
  assert.deepEqual(motionReadings({ ...point, speed: 0, altitude: 0 }, 'zh-CN'), [
    { label: '速度', value: '0.0 km/h' }, { label: '海拔', value: '0 m' }
  ]);
  assert.deepEqual(motionReadings({ ...point, speed: 5, altitude: -10, course: 359.9 }, 'zh-CN').map(m => m.value),
    ['18.0 km/h', '-10 m', '0°']);
});

test('German location details distinguish grouped metres from fractional speeds', () => {
  const fix = { ...point, speed: 2.5, altitude: 1234.6, accuracy: 1234.1 };
  assert.deepEqual(motionReadings(fix, 'de').map(m => m.value), ['9,0 km/h', '1.235 m']);
  const signal = locationSignal(fix, point.time, 'preview', false);
  assert.equal(dockAccuracy(signal, false, new Localizer('de')), 'Satellit ±1.235 m');
});

test('network fixes stay separate even when satellite-only mode hides their accuracy on the map', () => {
  const fix = { ...point, source: '网络', accuracy: 16 };
  const signal = locationSignal(fix, point.time, 'preview', true, sky(40, [0, 0, 0]));
  assert.equal(signal.network?.precision, 16);
  assert.equal(signal.satellite, undefined);
  assert.equal(signal.level, 0);
  assert.equal(dockAccuracy(signal, true, zh), '');
  assert.equal(dockAccuracy(locationSignal(fix, point.time, 'preview', false), false, zh), '网络 ±16 m');
});

function sky(strength: number, flags?: number[]) {
  return satelliteReport({ satellitesNumber: 3, satelliteIds: [1, 2, 3], satelliteAdditionalInfo: flags,
    carrierToNoiseDensitys: [strength, 0, 55], altitudes: [10, 30, 75], azimuths: [0, 20, 40] }, point.time);
}

test('many faint satellites do not hide the strongest signals contributing to a fix', () => {
  const ids = Array.from({ length: 91 }, (_, i) => i + 1);
  const report = (peak: number) => satelliteReport({
    satellitesNumber: ids.length, satelliteIds: ids, satelliteAdditionalInfo: ids.map(id => id <= 85 ? 4 : 0),
    carrierToNoiseDensitys: ids.map(id => id > 85 ? 50 : id === 1 ? peak : id % 25 === 0 ? 26 : 22),
    altitudes: ids.map(() => 45), azimuths: ids.map(() => 90)
  }, point.time);
  // Both frames round to 22 dB-Hz overall. The best four average 30 and 29.75.
  const strong = report(42);
  const moderate = report(41);
  assert.equal(signalStrength(strong), '22 dB-Hz');
  assert.equal(signalStrength(moderate), '22 dB-Hz');
  for (const mode of ['recording', 'preview'] as const) {
    const fix = { ...point, accuracy: 4 };
    assert.equal(locationSignal(fix, 11000, mode, true, strong).level, 4);
    assert.equal(locationSignal(fix, 11000, mode, true, moderate).level, 3);
  }
});

test('GNSS and RTK bars follow participating satellites, independently of accuracy and unused signals', () => {
  for (const source of ['卫星', 'RTK']) {
    const fix = { ...point, source };
    const samples = [12, 18, 24, 41].map(strength =>
      locationSignal(fix, 11000, 'recording', true, sky(strength, [4, 4, 0])));
    assert.deepEqual(samples.map(sample => sample.level), [1, 2, 3, 4]);
    assert.ok(samples.every(sample => sample.satellite?.source === source && sample.satellite.precision === 7));
    assert.ok(samples.every(sample => !sample.network && !sample.other && dockAccuracy(sample, true, zh) === source + ' ±7 m'));
    const imprecise = locationSignal({ ...fix, accuracy: 70 }, 11000, 'recording', true, sky(41, [4, 4, 0]));
    assert.equal(imprecise.level, samples[3].level);
    assert.equal(imprecise.satellite?.precision, 70);
  }
});

test('combined positioning follows the reported error even when GNSS signals are weak or unavailable', () => {
  for (const source of ['卫星', 'RTK', '网络', '室内', undefined]) {
    for (const report of [sky(12, [4, 4, 0]), sky(40, [4, 4, 0]), undefined]) {
      const samples = [4, 10, 10.1, 20, 20.1, 35, 35.1].map(accuracy =>
        locationSignal({ ...point, source, accuracy }, 11000, 'recording', false, report));
      assert.deepEqual(samples.map(sample => sample.level), [4, 4, 3, 3, 2, 2, 1]);
      assert.equal(dockAccuracy(samples[0], false, zh), (source || '来源未知') + ' ±4 m');
      assert.match(samples[0].quality, /精度/);
    }
  }
});

test('satellite-only mode drops bars on a provider switch without dropping the new position', () => {
  const strong = sky(40, [4, 4, 4]);
  for (const source of ['网络', '室内', undefined]) {
    const signal = locationSignal({ ...point, source }, 11000, 'preview', true, strong);
    assert.equal(signal.level, 0);
    assert.equal(signal.quality, '等待卫星定位');
    const reading = source === '网络' ? signal.network : signal.other;
    assert.equal(reading?.source, source || '未知');
    assert.equal(reading?.precision, 7);
    assert.equal(signal.satellite, undefined);
    assert.equal(dockAccuracy(signal, true, zh), '');
  }
});

test('missing, unused and invalid satellite observations never produce bars, and stale fixes lose their source', () => {
  for (const report of [undefined, sky(40), sky(40, [0, 0, 0]), sky(NaN, [4, 4, 0])]) {
    const signal = locationSignal(point, 11000, 'recording', true, report);
    assert.equal(signal.level, 0);
    assert.equal(signal.satellite?.precision, 7);
    assert.equal(signal.network, undefined);
    assert.equal(signal.satellite?.source, '卫星');
  }
  const expired = locationSignal(point, 21000, 'recording', true, sky(40, [4, 4, 4]));
  assert.equal(expired.level, 0);
  assert.equal(expired.satellite, undefined);
  assert.equal(expired.network, undefined);
  assert.equal(expired.other, undefined);
  assert.deepEqual(expired, locationSignal(undefined, 21000, 'recording', true));
});

test('preview accuracy spans a stationary update gap without extending marker or recording validity', () => {
  const point = { latitude: 31, longitude: 121, accuracy: 14.8, time: 10000, source: '网络' };
  const next = point.time + 20000;
  assert.deepEqual(locationSignal(point, next, 'preview', false), locationSignal(point, point.time, 'preview', false));
  assert.equal(locationSignal(point, next, 'preview', false).network?.precision, 15);
  assert.equal(locationSignal(point, next, 'preview', false).level, 3);
  assert.equal(displayable(point, next), false);
  assert.equal(locationSignal(point, next, 'recording', false).network, undefined);
  assert.equal(reliable(point, next), false);
  assert.equal(locationSignal(point, point.time + 30001, 'preview', false).level, 0);
  assert.equal(locationSignal({ ...point, accuracy: NaN }, next, 'preview', false).network, undefined);
});
