import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Localizer } from '../Localizer';
import { constellations, satelliteCount, satelliteReport, signalStrength, skyProfile, visibleInSky } from '../Satellites';

const zh = new Localizer('zh-CN');

const frame = {
  satellitesNumber: 4, satelliteIds: [1, 1, 2, 3], satelliteConstellation: [1, 5, 5, 1],
  carrierToNoiseDensitys: [24, 41, 0, 48], altitudes: [0, 90, -1, 35], azimuths: [360, 270, 30, 45]
};

test('used-in-fix is a bit flag and signal mean excludes unused and invalid measurements', () => {
  const sky = satelliteReport({ ...frame, satelliteAdditionalInfo: [15, 4, 6, 3] }, 1000);
  assert.equal(satelliteCount(sky, zh), '3 / 4');
  assert.equal(signalStrength(sky), '33 dB-Hz');
  assert.deepEqual(sky.satellites.filter(visibleInSky).map(s => s.constellation), ['GPS', '北斗', 'GPS']);
});

test('missing or partial metadata cannot masquerade as zero satellites used', () => {
  for (const satelliteAdditionalInfo of [undefined, [4, 4]]) {
    const sky = satelliteReport({ ...frame, satelliteAdditionalInfo }, 1000);
    assert.equal(satelliteCount(sky, zh), '4 颗');
    assert.equal(sky.mean, undefined);
  }
  const none = satelliteReport({ ...frame, satelliteAdditionalInfo: [0, 0, 0, 0] }, 1000);
  assert.equal(satelliteCount(none, zh), '0 / 4');
  assert.equal(none.mean, undefined);
  assert.equal(signalStrength(none), '');
});

test('constellation counts and signal readings follow each report, even with overlapping satellite IDs', () => {
  const first = satelliteReport({ ...frame, satelliteAdditionalInfo: [4, 4, 0, 4] }, 1000);
  const groups = constellations(first);
  assert.equal(groups.reduce((sum, group) => sum + group.used!, 0), first.used);
  assert.equal(groups.reduce((sum, group) => sum + group.satellites.length, 0), first.total);
  assert.deepEqual(groups.find(group => group.name === 'GPS')?.satellites.map(sat => sat.cn0), [24, 48]);
  const next = satelliteReport({ ...frame, satelliteAdditionalInfo: [0, 0, 4, 4] }, 2000);
  assert.equal(constellations(next).find(group => group.name === '北斗')?.satellites[0].used, false);
  assert.equal(signalStrength(next), '48 dB-Hz');
  assert.ok(constellations(satelliteReport(frame, 3000)).every(group => group.used === undefined));
});

test('the satellite profile maps north through east to north, keeping the horizon below the zenith', () => {
  const [north, zenith, invalid] = satelliteReport(frame, 0).satellites;
  assert.deepEqual(skyProfile(north, 320, 100), { x: 320, y: 100 });
  assert.deepEqual(skyProfile(zenith, 320, 100), { x: 240, y: 0 });
  assert.deepEqual(skyProfile({ ...north, azimuth: 90, elevation: 45 }, 320, 100), { x: 80, y: 50 });
  assert.equal(skyProfile(invalid, 320, 100), undefined);
  assert.equal(skyProfile({ ...north, azimuth: NaN }, 320, 100), undefined);
});
