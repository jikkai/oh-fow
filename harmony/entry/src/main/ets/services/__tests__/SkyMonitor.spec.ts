import type { ISatelliteInput } from '../../core/Satellites';
import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { locationSignal } from '../../core/Tracking';

const subscriptions = new Set<(frame: ISatelliteInput) => void>();
const platform = {
  isGnssServiceSupported: () => true,
  on(_event: string, callback: (frame: ISatelliteInput) => void) { subscriptions.add(callback); },
  off(_event: string, callback: (frame: ISatelliteInput) => void) { subscriptions.delete(callback); }
};
const key = Symbol.for('fow.sky.tests');
Reflect.set(globalThis, key, platform);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== '@kit.LocationKit') return next(name, context);
    const source = 'export const geoLocationManager = globalThis[Symbol.for("fow.sky.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { SkyMonitor } = await import(new URL('../SkyMonitor.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

test('satellite bars expire even with a fresh position and ignore callbacks after leaving the map', t => {
  const sky = new SkyMonitor();
  t.after(() => sky.watch(false));
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  sky.watch(true);
  sky.watch(true);
  assert.equal(subscriptions.size, 1);
  const callback = Array.from(subscriptions)[0];
  const frame = { satellitesNumber: 1, satelliteIds: [5], altitudes: [12], azimuths: [15],
    satelliteAdditionalInfo: [4], carrierToNoiseDensitys: [38] };
  callback(frame);
  assert.equal(sky.current(now).mean, 38);
  const fix = { latitude: 31, longitude: 121, time: now, accuracy: 4, source: '卫星' };
  assert.equal(locationSignal(fix, now, 'preview', true, sky.current(now)).level, 4);
  assert.equal(sky.current(now + 11000), undefined);
  assert.equal(locationSignal(fix, now + 11000, 'preview', true, sky.current(now + 11000)).level, 0);
  sky.watch(false);
  assert.equal(subscriptions.size, 0);
  sky.watch(true);
  callback(frame);
  assert.equal(sky.current(now), undefined);
});

test('unsupported or temporarily unavailable satellite status leaves location usable', t => {
  const sky = new SkyMonitor();
  t.mock.method(platform, 'isGnssServiceSupported', () => false);
  sky.watch(true);
  assert.match(sky.status, /不支持/);
  assert.equal(subscriptions.size, 0);
  sky.watch(false);
  t.mock.restoreAll();
  t.mock.method(platform, 'on', () => { throw new Error('unavailable'); });
  sky.watch(true);
  assert.match(sky.status, /不可用/);
  assert.equal(sky.current(Date.now()), undefined);
});
