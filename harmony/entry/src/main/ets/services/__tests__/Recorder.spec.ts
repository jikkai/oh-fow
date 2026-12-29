import { strict as assert } from 'node:assert';
import { EventEmitter } from 'node:events';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { SessionFrame } from '../../core/Comparison';
import { coordinate, explored, WORLD } from '../../core/Fog';
import { milestoneCount, ringProgress } from '../../core/LevelProgress';
import { locationSignal } from '../../core/Tracking';
import { database, Storage } from './sqlite';

const location = new EventEmitter();
let network: string | undefined = '';
const wifi = Object.assign(new EventEmitter(), {
  ConnState: { CONNECTED: 4 },
  isWifiActive: () => true,
  isConnected: () => network !== '',
  getLinkedInfoSync: () => {
    if (network === undefined) throw new Error('Service unavailable');
    return { connState: 4, ssid: network };
  }
});
function connect(name: string | undefined) {
  network = name;
  wifi.emit('wifiConnectionChange', name ? 1 : 0);
}
const tasks = Object.assign(new EventEmitter(), {
  ContinuousTaskCancelReason: { USER_CANCEL: 1 },
  startBackgroundRunning: async () => ({ continuousTaskId: 33 }),
  stopBackgroundRunning: async () => {},
  getAllContinuousTasks: async () => [{ continuousTaskId: 33, suspendState: false }]
});

interface IStoredSession {
  startRank?: number;
  active: boolean;
  started: number;
  elapsed: number;
  saved: number;
  gained: number;
  lastFix?: number;
  breaks?: number;
  samples?: number;
  accepted?: number;
  gapTime?: number;
}

function emptySession(): IStoredSession {
  return { active: false, started: 0, elapsed: 0, saved: 0, gained: 0 };
}

const platform = {
  abilityAccessCtrl: { createAtManager: () => ({ checkAccessTokenSync: () => 0 }) },
  wantAgent: {
    OperationType: { START_ABILITY: 1 }, WantAgentFlags: { UPDATE_PRESENT_FLAG: 1 },
    getWantAgent: async (options: { wants: { bundleName: string; abilityName: string }[] }) => options
  },
  geoLocationManager: {
    UserActivityScenario: { SPORT: 1 }, isLocationEnabled: () => true,
    LocationSourceType: { GNSS: 1, NETWORK: 2, INDOOR: 3, RTK: 4 },
    on: (name: string, _options: object, listener: () => void) => location.on(name, listener),
    off: (name: string, listener: () => void) => location.off(name, listener)
  },
  backgroundTaskManager: tasks, wifiManager: wifi, emptySession
};
const key = Symbol.for('fow.recorder.tests');
Reflect.set(globalThis, key, platform);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!context.parentURL?.match(/\/(Recorder|WifiMonitor)\.ets$/) || (!name.startsWith('@kit.') && name !== './Storage')) {
      return next(name, context);
    }
    const source = 'export const { ' + Object.keys(platform).join(', ') + ' } = globalThis[Symbol.for("fow.recorder.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { Recorder } = await import(new URL('../Recorder.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

function setup(settings = new Map<string, string>()) {
  const store = {
    value(name: string) { return settings.get(name) || ''; },
    save(name: string, value: string) { settings.set(name, value); },
    session: emptySession(), blocks: new Map<number, Uint8Array>(), area: 0,
    persist(session: ReturnType<typeof emptySession>, changed: Map<number, Uint8Array>, area: number) {
      this.session = session;
      changed.forEach((bits, id) => this.blocks.set(id, bits));
      this.area = area;
    }
  };
  const recorder = new Recorder({ applicationInfo: { accessTokenId: 1, name: 'org.example.tracks' } }, store, () => {});
  return { recorder, store };
}

function fix(offset: number, timeStamp: number) {
  location.emit('locationChange', { ...coordinate(WORLD / 2 + offset + 0.5, WORLD / 2 + 0.5), timeStamp, accuracy: 4 });
}

test('the background recording notification opens the installed application', async t => {
  const { recorder } = setup();
  t.after(() => recorder.release());
  const agent = t.mock.method(platform.wantAgent, 'getWantAgent');
  await recorder.start();
  assert.deepEqual(agent.mock.calls[0].arguments[0].wants, [
    { bundleName: 'org.example.tracks', abilityName: 'EntryAbility' }
  ]);
});

test('previewing the signal updates the fix without starting a task or writing exploration data', t => {
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  const requests = t.mock.method(tasks, 'startBackgroundRunning');
  const now = Date.now();
  recorder.watchMap(true);
  fix(0, now);
  fix(3, now + 100);
  assert.equal(recorder.lastPoint.time, now + 100);
  recorder.watchMap(false);
  fix(5, now + 200);
  assert.equal(recorder.lastPoint.time, now + 100);
  assert.equal(store.session.active, false);
  assert.equal(store.blocks.size, 0);
  assert.equal(requests.mock.callCount(), 0);
});

test('coordinates and motion follow the provider when preview switches between network, GNSS and unknown fixes', t => {
  const { recorder } = setup();
  t.after(() => recorder.release());
  const now = Date.now();
  const point = { ...coordinate(10, 10), accuracy: 14, timeStamp: now, speed: 0, altitude: 0 };
  recorder.watchMap(true);
  location.emit('locationChange', { ...point, sourceType: platform.geoLocationManager.LocationSourceType.NETWORK });
  assert.equal(recorder.lastPoint.source, '网络');
  const networkFix = locationSignal(recorder.lastPoint, now, 'preview', recorder.satelliteOnly);
  assert.equal(networkFix.network?.point.accuracy, 14);
  assert.equal(networkFix.network?.point.longitude, point.longitude);
  assert.equal(networkFix.network?.point.speed, 0);
  assert.equal(networkFix.satellite, undefined);
  location.emit('locationChange', { ...point, longitude: 45, speed: 6, direction: 86, altitude: 13, accuracy: 5, timeStamp: now + 1,
    sourceType: platform.geoLocationManager.LocationSourceType.GNSS });
  assert.equal(recorder.lastPoint.source, '卫星');
  const satelliteFix = locationSignal(recorder.lastPoint, now + 1, 'preview', recorder.satelliteOnly);
  assert.equal(satelliteFix.satellite?.point.accuracy, 5);
  assert.equal(satelliteFix.satellite?.point.longitude, 45);
  assert.equal(satelliteFix.satellite?.point.course, 86);
  assert.equal(satelliteFix.satellite?.point.altitude, 13);
  assert.equal(satelliteFix.network, undefined);
  location.emit('locationChange', { ...point, timeStamp: now + 2 });
  assert.equal(recorder.lastPoint.source, undefined);
  const unknown = locationSignal(recorder.lastPoint, now + 2, 'preview', recorder.satelliteOnly);
  assert.equal(unknown.other?.point.accuracy, 14);
  assert.equal(unknown.satellite, undefined);
  assert.equal(unknown.network, undefined);
});

test('the map gets live accuracy across recording transitions without duplicate subscriptions or preview writes', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  recorder.watchMap(true);
  fix(0, now);
  assert.equal(locationSignal(recorder.lastPoint, now, 'preview', recorder.satelliteOnly).other?.point.accuracy, 4);
  assert.equal(store.area, 0);

  await recorder.start();
  recorder.watchMap(true);
  assert.equal(location.listenerCount('locationChange'), 1);
  recorder.watchMap(false);
  fix(4, ++now);
  assert.ok(store.area > 0);
  const recorded = store.area;
  await recorder.stop();
  recorder.watchMap(true);
  fix(30, ++now);
  now += 20000;
  fix(31, now);
  assert.equal(recorder.lastPoint.time, now);
  assert.equal(locationSignal(recorder.lastPoint, now, 'preview', recorder.satelliteOnly).other?.point.accuracy, 4);
  assert.equal(store.area, recorded);
  recorder.watchMap(false);
  assert.equal(location.listenerCount('locationChange'), 0);
});

test('a fresh or recovered recording ignores cached positions from before the new subscription', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  for (const offset of [0, 200]) {
    const before = store.area;
    const samples = store.session.samples ?? 0;
    await recorder.start();
    fix(offset + 3, now - 10000);
    fix(offset + 4, now - 1);
    assert.equal(store.area, before);
    assert.equal(recorder.samples, samples);
    assert.equal(recorder.lastPoint, undefined);
    fix(offset, now);
    assert.equal(recorder.lastFix, now);
    assert.ok(store.area > before && store.area < before + 100);
    await recorder.release();
    now += 12000;
  }
});

test('a suspended recording saves elapsed time and resumes without stale points or a connecting line', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  await recorder.start();
  fix(0, now);
  const first = store.area;
  assert.ok(first > 0);
  now += 2000;
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  now += 6000;
  fix(3, now);
  assert.equal(recorder.elapsed(), 2000);
  assert.equal(store.session.elapsed, 2000);
  tasks.emit('continuousTaskActive', { id: 33 });
  fix(5, now - 1);
  assert.equal(store.area, first);
  now += 1000;
  fix(8, now);
  await recorder.stop();
  assert.equal(store.session.elapsed, 3000);
  assert.equal(store.session.active, false);
  assert.equal(store.area, first * 2);
});

test('stale task queries and other task events cannot interrupt an active recording', async t => {
  const { recorder } = setup();
  t.after(() => recorder.release());
  await recorder.start();
  t.mock.method(tasks, 'getAllContinuousTasks', async () => []);
  const check = recorder.checkBackgroundTask();
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  tasks.emit('continuousTaskActive', { id: 88 });
  tasks.emit('continuousTaskCancel', { id: 88 });
  await check;
  assert.ok(recorder.running && recorder.suspended);
  tasks.emit('continuousTaskActive', { id: 33 });
  assert.ok(recorder.running && !recorder.suspended);
});

test('foreground checks reconcile a missed suspension and activation without requesting another task', async t => {
  const { recorder } = setup();
  t.after(() => recorder.release());
  const requests = t.mock.method(tasks, 'startBackgroundRunning');
  let paused = true;
  t.mock.method(tasks, 'getAllContinuousTasks', async () => [{ continuousTaskId: 33, suspendState: paused }]);
  await recorder.start();
  await recorder.checkBackgroundTask();
  assert.ok(recorder.suspended);
  paused = false;
  await recorder.checkBackgroundTask();
  assert.ok(recorder.running && !recorder.suspended);
  assert.equal(requests.mock.callCount(), 1);
});

test('a missing task or explicit cancellation preserves a recoverable session without restarting location', async t => {
  t.mock.method(tasks, 'getAllContinuousTasks', async () => []);
  for (const removed of [false, true]) {
    const { recorder, store } = setup();
    t.after(() => recorder.release());
    await recorder.start();
    fix(0, Date.now());
    const area = store.area;
    if (removed) tasks.emit('continuousTaskCancel', { id: 33, reason: 1 });
    else await recorder.checkBackgroundTask();
    assert.equal(recorder.running, false);
    assert.equal(store.session.active, true);
    fix(3, Date.now() + 1000);
    assert.equal(store.area, area);
    assert.equal(location.listenerCount('locationChange'), 0);
    assert.equal(tasks.listenerCount('continuousTaskActive'), 0);
  }
});

test('changing mode during recording preserves the session, updates filtering and survives a restart', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const settings = new Map<string, string>();
  const { recorder, store } = setup(settings);
  t.after(() => recorder.release());
  const requests = t.mock.method(tasks, 'startBackgroundRunning');
  assert.equal(recorder.mode, '自动');
  await recorder.start();
  const started = store.session.started;
  fix(0, now);
  const first = store.area;
  recorder.selectMode('常规');
  fix(12, now += 1000);
  fix(24, now += 1000);
  assert.equal(store.area, first);
  recorder.selectMode('高速');
  fix(36, now += 1000);
  fix(48, now += 1000);
  fix(60, now += 1000);
  assert.ok(Math.abs(store.area - first * 26) < 1e-6);
  assert.equal(recorder.elapsed(), 5000);
  assert.equal(store.session.started, started);
  assert.equal(requests.mock.callCount(), 1);
  assert.equal(location.listenerCount('locationChange'), 1);
  await recorder.stop();
  assert.equal(setup(settings).recorder.mode, '高速');
});

test('only committed exploration earns feedback, with no duplicate on resume or after crossing old cells', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  const events: number[] = [];
  recorder.onExplored = (area: number, session: IStoredSession, delta: number) => {
    assert.equal(store.area, area + delta);
    events.push(milestoneCount('仅等级', area, session, delta));
  };
  store.area = 15990;
  await recorder.start();
  fix(0, now);
  assert.deepEqual(events, [1]);
  await recorder.release();
  await recorder.start();
  fix(0, now += 1000);
  assert.deepEqual(events, [1]);
  await recorder.stop();
  store.area = 35999;
  await recorder.start();
  t.mock.method(store, 'persist', () => { throw new Error('disk full'); });
  fix(20, now += 1000);
  assert.ok(recorder.error);
  assert.deepEqual(events, [1]);
});

test('dot scale survives a level up, an interruption and a restart, then updates on the next outing', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  store.area = 15990;
  const dots = () => ringProgress(store.area, store.session, '本次点阵');
  await recorder.start();
  fix(0, now);
  const first = dots();
  assert.equal(first.rank, 2);
  assert.ok(Math.abs(first.turns - store.session.gained / 1000) < 1e-10);
  await recorder.release();
  await recorder.start();
  assert.deepEqual(dots(), first);
  await recorder.stop();
  store.area += 40000000;
  assert.equal(dots().turns, first.turns);
  await recorder.start();
  assert.equal(dots().turns, 0);
  fix(8, ++now);
  assert.ok(dots().turns > 0 && dots().turns < first.turns);
});

test('automatic preview never leaks motion or an unconfirmed segment into recording', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  recorder.watchMap(true);
  fix(0, now);
  fix(12, now += 1000);
  fix(24, now += 1000);
  assert.equal(recorder.movement, '高速');
  assert.equal(store.area, 0);
  await recorder.start();
  fix(36, now += 1000);
  assert.ok(store.area > 0 && store.area < 100);
  assert.notEqual(recorder.movement, '高速');
});

test('a failed preference write leaves the existing mode in effect', t => {
  const { recorder, store } = setup();
  t.mock.method(store, 'save', () => { throw new Error('disk full'); });
  assert.throws(() => recorder.selectMode('高速'), /disk full/);
  assert.equal(recorder.mode, '自动');
});

test('matching Wi-Fi stops writing, tolerates roaming and resumes with a clean segment and clock', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const { recorder, store } = setup();
  t.after(async () => { await recorder.release(); network = ''; });
  recorder.configureWifi({ enabled: true, networks: ['Home', '屋里 5G'] });
  await recorder.start();
  fix(0, Date.now());
  const first = store.area;
  t.mock.timers.tick(1000);
  connect('home');
  assert.ok(!recorder.suspended);
  connect('Home');
  assert.ok(recorder.wifiPaused);
  assert.equal(store.session.elapsed, 1000);
  assert.equal(location.listenerCount('locationChange'), 0);
  connect('');
  t.mock.timers.tick(4000);
  connect('屋里 5G');
  t.mock.timers.tick(2000);
  assert.ok(recorder.suspended);
  connect('Other');
  connect(undefined);
  t.mock.timers.tick(6000);
  assert.ok(recorder.suspended);
  connect('Other');
  t.mock.timers.tick(5000);
  assert.ok(!recorder.suspended);
  assert.equal(location.listenerCount('locationChange'), 1);
  fix(5, Date.now() - 1);
  fix(8, Date.now());
  assert.equal(store.area, first * 2);
  t.mock.timers.tick(2000);
  await recorder.stop();
  assert.equal(store.session.elapsed, 3000);
  assert.equal(store.session.active, false);
  assert.equal(wifi.listenerCount('wifiConnectionChange'), 0);
});

test('already connected at startup, independent OS pause and manual stop never trigger an unwanted restart', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const prefs = new Map<string, string>();
  setup(prefs).recorder.configureWifi({ enabled: true, networks: ['Home'] });
  const { recorder, store } = setup(prefs);
  t.after(async () => { await recorder.release(); network = ''; });
  connect('Home');
  await recorder.start();
  assert.ok(recorder.wifiPaused);
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  connect('');
  t.mock.timers.tick(6000);
  fix(1, Date.now());
  assert.equal(store.area, 0);
  tasks.emit('continuousTaskActive', { id: 33 });
  fix(5, Date.now());
  assert.ok(store.area > 0);
  connect('Home');
  connect('');
  await recorder.stop();
  t.mock.timers.tick(6000);
  assert.equal(location.listenerCount('locationChange'), 0);
  assert.ok(!recorder.running && !store.session.active);
});

test('changing the Wi-Fi rule applies during recording and disabling it cancels a pending resume', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const { recorder } = setup();
  t.after(async () => { await recorder.release(); network = ''; });
  connect('Desk');
  await recorder.start();
  assert.equal(wifi.listenerCount('wifiConnectionChange'), 0);
  recorder.configureWifi({ enabled: true, networks: ['Desk'] });
  assert.ok(recorder.wifiPaused);
  connect('');
  recorder.configureWifi({ enabled: false, networks: ['Desk'] });
  assert.ok(!recorder.suspended);
  t.mock.timers.tick(8000);
  assert.equal(location.listenerCount('locationChange'), 1);
  assert.equal(wifi.listenerCount('wifiConnectionChange'), 0);
});

test('age of the last accepted fix stays consistent across a pause and rejected updates', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder } = setup();
  t.after(() => recorder.release());
  await recorder.start();
  fix(0, now);
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  now += 420000;
  tasks.emit('continuousTaskActive', { id: 33 });
  location.emit('locationChange', { ...coordinate(1, 1), accuracy: 45, timeStamp: now });
  assert.equal(recorder.lastFix, 100000);
  assert.equal(recorder.sinceFix(now), now - recorder.lastFix);
  fix(5, ++now);
  assert.equal(recorder.sinceFix(now + 1500), 1500);
  assert.equal(recorder.breaks, 0);
});

test('recovering a session keeps its last fix time, a fresh session starts waiting at zero', async t => {
  const now = 520000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  store.session = { ...emptySession(), active: true, started: 90000, lastFix: 100000, elapsed: 10000 };
  await recorder.start();
  assert.equal(recorder.sinceFix(now), 420000);
  assert.equal(recorder.elapsed(), 10000);
  await recorder.stop();
  await recorder.start();
  assert.equal(recorder.sinceFix(now + 3000), 3000);
});

test('quality statistics distinguish filtered samples, genuine breaks and intentional pauses', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  await recorder.start();
  fix(0, now);
  now += 1000;
  location.emit('locationChange', { ...coordinate(1, 1), accuracy: 45, timeStamp: now });
  assert.equal(recorder.lastFix, 100000);
  assert.match(recorder.filtered, /误差/);
  now += 16000;
  fix(40, now);
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  tasks.emit('continuousTaskActive', { id: 33 });
  fix(41, ++now);
  await recorder.stop();
  assert.equal(store.session.breaks, 1);
  assert.equal(store.session.lastFix, now);
});

test('stationary re-anchoring and a missed network event during OS suspension do not corrupt the session', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(async () => { await recorder.release(); network = ''; });
  recorder.configureWifi({ enabled: true, networks: ['Home'] });
  await recorder.start();
  for (let i = 0; i < 20; i++) fix(0, now += 1000);
  assert.equal(recorder.breaks, 0);
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  const area = store.area;
  network = 'Home';
  tasks.emit('continuousTaskActive', { id: 33 });
  fix(20, now += 10000);
  assert.ok(recorder.wifiPaused);
  assert.equal(store.area, area);
  assert.equal(recorder.elapsed(), 20000);
});

test('the foreground map can preview a position on home Wi-Fi without clearing fog or linking across departure', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const { recorder, store } = setup();
  t.after(async () => { await recorder.release(); network = ''; });
  recorder.configureWifi({ enabled: true, networks: ['Home'] });
  await recorder.start();
  fix(0, Date.now());
  const first = store.area;
  connect('Home');
  recorder.watchMap(true);
  fix(4, Date.now() + 500);
  assert.equal(recorder.lastPoint.time, Date.now() + 500);
  assert.equal(store.area, first);
  connect('');
  t.mock.timers.tick(5000);
  assert.equal(location.listenerCount('locationChange'), 1);
  fix(8, Date.now());
  assert.equal(store.area, first * 2);
});

test('satellite-only preference persists and excludes network and unspecified sources across suspension', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const settings = new Map<string, string>();
  setup(settings).recorder.setSatelliteOnly(true);
  const { recorder, store } = setup(settings);
  t.after(() => recorder.release());
  await recorder.start();
  const report = (sourceType?: number) => location.emit('locationChange',
    { ...coordinate(WORLD / 2, WORLD / 2), accuracy: 6, timeStamp: ++now, sourceType });
  const types = platform.geoLocationManager.LocationSourceType;
  report(types.NETWORK);
  assert.equal(recorder.waitingTooLong(now), false);
  assert.equal(recorder.waitingTooLong(now + 16000), true);
  report(types.NETWORK);
  report();
  assert.equal(store.area, 0);
  assert.equal(recorder.lastPoint.accuracy, 6);
  assert.throws(() => recorder.setSatelliteOnly(false));
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  tasks.emit('continuousTaskActive', { id: 33 });
  report(types.INDOOR);
  report(types.INDOOR);
  assert.equal(store.area, 0);
  report(types.RTK);
  assert.ok(store.area > 0);
  report(types.GNSS);
  assert.equal(recorder.accepted, 2);
  assert.equal(recorder.samples, 7);
});

test('satellite-only mode keeps the accepted fix when a new network preview arrives', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  recorder.setSatelliteOnly(true);
  await recorder.start();
  const types = platform.geoLocationManager.LocationSourceType;
  const point = { ...coordinate(WORLD / 2, WORLD / 2), accuracy: 5 };
  location.emit('locationChange', { ...point, timeStamp: ++now, sourceType: types.GNSS });
  const area = store.area;
  assert.ok(area > 0);
  location.emit('locationChange', { ...point, timeStamp: ++now, sourceType: types.NETWORK });
  assert.equal(recorder.acceptedPoint.source, '卫星');
  assert.equal(recorder.lastPoint.source, '网络');
  assert.equal(store.area, area);
});

test('confirmation, stationary fixes and filtering update the accepted position independently of area gain', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  const types = platform.geoLocationManager.LocationSourceType;
  const report = (offset: number, sourceType: number, accuracy = 4) => {
    now += 1000;
    location.emit('locationChange', { ...coordinate(WORLD / 2 + offset + 0.5, WORLD / 2 + 0.5),
      accuracy, timeStamp: now, sourceType });
  };
  await recorder.start();
  report(0, types.NETWORK);
  assert.equal(store.area, 0);
  report(0, types.NETWORK);
  assert.ok(store.area > 0);
  const stationary = store.area;
  report(0, types.GNSS);
  assert.equal(recorder.lastFix, now);
  assert.equal(store.area, stationary);
  report(3, types.GNSS);
  const area = store.area;
  assert.ok(area > stationary);
  report(0, types.GNSS);
  assert.equal(store.area, area);
  const lastFix = recorder.lastFix;
  assert.equal(lastFix, now);
  report(5, types.INDOOR, 30);
  assert.equal(recorder.lastPoint.source, '室内');
  assert.equal(recorder.lastFix, lastFix);
  assert.equal(store.area, area);
});

test('quality counts include confirmed fast points and exclude rejected fixes, previews and paused time', async t => {
  let now = 100000;
  t.mock.method(Date, 'now', () => now);
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  await recorder.start();
  fix(0, now);
  fix(12, now += 1000);
  fix(24, now += 1000);
  fix(300, now += 1000);
  assert.equal(recorder.accepted, 3);
  assert.equal(recorder.samples, 4);
  fix(70, now += 16000);
  assert.equal(recorder.gapTime, 17000);
  assert.equal(recorder.gaps[0].from.time, 102000);
  assert.equal(recorder.gaps[0].to.time, 119000);
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  fix(90, now += 60000);
  tasks.emit('continuousTaskActive', { id: 33 });
  fix(100, ++now);
  await recorder.stop();
  assert.equal(recorder.gaps.length, 0);
  assert.equal(store.session.gapTime, 17000);
  assert.equal(store.session.samples, 6);
  assert.equal(store.session.accepted, 5);
  assert.ok(!JSON.stringify(store.session).includes('latitude'));
  await recorder.start();
  assert.equal(recorder.samples, 0);
  assert.equal(recorder.gapTime, 0);
});

test('only accepted fixes trigger feedback, silence warns once and recovery includes a stationary repeat visit', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 100000 });
  const { recorder, store } = setup();
  t.after(() => recorder.release());
  const events: string[] = [];
  recorder.onHealth = (event: string) => events.push(event);
  await recorder.start();
  assert.equal(recorder.health.status, '等待定位');
  location.emit('locationChange', { ...coordinate(10, 10), timeStamp: Date.now(), accuracy: 60 });
  assert.deepEqual(events, []);
  t.mock.timers.tick(20000);
  assert.equal(recorder.health.status, '定位不稳定');
  t.mock.timers.tick(10000);
  fix(0, Date.now());
  const area = store.area;
  assert.equal(recorder.health.status, '记录正常');
  t.mock.timers.tick(5000);
  fix(0, Date.now());
  t.mock.timers.tick(21000);
  fix(0, Date.now());
  assert.equal(store.area, area);
  assert.deepEqual(events, ['lost', 'first', 'lost', 'recovered']);
  tasks.emit('continuousTaskSuspend', { continuousTaskId: 33, suspendState: true });
  assert.equal(recorder.health.status, '系统暂停');
  t.mock.timers.tick(60000);
  tasks.emit('continuousTaskActive', { id: 33 });
  fix(3, Date.now() - 1);
  fix(3, Date.now());
  assert.deepEqual(events.slice(4), ['suspended', 'clear', 'recovered']);
  await recorder.stop();
  assert.equal(recorder.health.status, '未记录');
  t.mock.timers.tick(30000);
  assert.equal(events.at(-1), 'clear');
});

test('Wi-Fi rest, resumed recording and persistence errors never masquerade as a fresh fix', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now: 100000 });
  const { recorder, store } = setup();
  t.after(async () => { await recorder.release(); connect(''); });
  const events: string[] = [];
  recorder.onHealth = (event: string) => events.push(event);
  recorder.configureWifi({ enabled: true, networks: ['Test'] });
  await recorder.start();
  fix(0, Date.now());
  connect('Test');
  assert.equal(recorder.health.status, 'Wi-Fi 暂停');
  t.mock.timers.tick(61000);
  connect('');
  t.mock.timers.tick(6000);
  fix(4, Date.now());
  assert.deepEqual(events.filter(event => event !== 'clear'), ['first']);
  recorder.interrupt('interrupt');
  assert.equal(recorder.health.status, '已中断');
  await recorder.start();
  t.mock.timers.tick(2000);
  fix(4, Date.now());
  assert.equal(events.at(-1), 'recovered');
  t.mock.timers.tick(20000);
  t.mock.method(store, 'persist', () => { throw new Error('disk full'); });
  fix(9, Date.now());
  assert.equal(events.at(-1), 'interrupted');
  assert.equal(recorder.health.status, '已中断');
  assert.equal(events.filter(e => e === 'recovered').length, 1);
});

test('a saved result retains only new cells across a failed stop, recovery and a repeat trip', async t => {
  let now = 200000;
  t.mock.method(Date, 'now', () => now);
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  const context = { applicationInfo: { accessTokenId: 1 } };
  const recorder = new Recorder(context, main, () => {});
  t.after(() => recorder.release());
  await recorder.start();
  fix(0, now);
  const first = await recorder.stop();
  const old = main.area;
  assert.ok(first.session.gained > 0);
  await recorder.start();
  fix(0, now += 1000);
  fix(3, now += 4000);
  assert.ok(main.area > old);
  store.db.exec("CREATE TRIGGER failEnd BEFORE DELETE ON recording_cells BEGIN SELECT RAISE(ABORT,'disk full'); END");
  await assert.rejects(recorder.stop(), /disk full/);
  assert.ok(main.session.active);
  store.db.exec('DROP TRIGGER failEnd');
  const recovered = await Storage.open({ store });
  const resumed = new Recorder(context, recovered, () => {});
  t.after(() => resumed.release());
  const result = await resumed.stop();
  assert.ok(!result.session.active && result.session.elapsed === 5000);
  assert.ok(Math.abs(explored(result.footprint) - (result.area - old)) < 1e-6);
  assert.ok(Math.abs(result.session.gained - explored(result.footprint)) < 1e-6);
  assert.ok(new SessionFrame(result.footprint).view());
  assert.equal((await Storage.open({ store })).highlights.size, 0);
  await resumed.start();
  fix(0, now += 1000);
  const repeat = await resumed.stop();
  assert.equal(repeat.footprint.size, 0);
  assert.equal(repeat.session.gained, 0);
  assert.equal(repeat.session.lastFix, now);
  await resumed.start();
  const none = await resumed.stop();
  assert.equal(none.footprint.size, 0);
  assert.ok(!none.session.lastFix);
});

test('a 20-second indoor network cadence confirms the first fix without repeated loss and recovery alerts', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 100000 });
  const { recorder } = setup();
  t.after(() => recorder.release());
  const events: string[] = [];
  recorder.onHealth = (event: string) => events.push(event);
  await recorder.start();
  const report = () => location.emit('locationChange', { ...coordinate(WORLD / 2, WORLD / 2),
    timeStamp: Date.now(), accuracy: 15, sourceType: platform.geoLocationManager.LocationSourceType.NETWORK });
  report();
  for (let i = 0; i < 91; i++) {
    t.mock.timers.tick(20000);
    report();
  }
  assert.deepEqual(events, ['first', 'stationary']);
  t.mock.timers.tick(35000);
  assert.equal(recorder.health.stationary, false);
  report();
  assert.deepEqual(events, ['first', 'stationary', 'lost', 'recovered']);
});
