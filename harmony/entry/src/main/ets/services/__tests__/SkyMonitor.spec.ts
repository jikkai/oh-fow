import type { ISatelliteInput } from '../../core/Satellites';
import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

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

test('satellite readings expire, unsubscribe on close, and ignore callbacks from an earlier panel', t => {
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
  assert.equal(sky.current(now + 11000), undefined);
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
