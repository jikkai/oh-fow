import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

const effects: number[] = [];
const vibrator = {
  HapticFeedback: { EFFECT_SOFT: 'soft' },
  isSupportEffect: async () => true,
  startVibration: async () => { effects.push(Date.now()); }
};
const key = Symbol.for('fow.haptics.tests');
Reflect.set(globalThis, key, vibrator);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('@kit.')) return next(name, context);
    const source = 'export const vibrator=globalThis[Symbol.for("fow.haptics.tests")], hilog={warn(){}}';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { RecordingHaptics } = await import(new URL('../Haptics.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

test('each milestone receives a distinct pulse, including new fixes during playback, and disabling cancels the rest', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  const feedback = new RecordingHaptics();
  feedback.enqueue(2);
  feedback.enqueue(1);
  await setImmediate();
  assert.equal(effects.length, 1);
  for (let i = 0; i < 4; i++) {
    t.mock.timers.tick(1000);
    await setImmediate();
  }
  assert.equal(effects.length, 3);
  assert.ok(effects[0] < effects[1] && effects[1] < effects[2]);
  feedback.enqueue(2);
  await setImmediate();
  feedback.clear();
  feedback.enqueue(1);
  feedback.clear();
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.equal(effects.length, 4);
});

test('a fix taps once, recovery taps twice and neither drops a simultaneous milestone', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  effects.length = 0;
  const feedback = new RecordingHaptics();
  feedback.fix(false);
  await setImmediate();
  assert.equal(effects.length, 1);
  t.mock.timers.tick(300);
  feedback.fix(true);
  feedback.enqueue(1);
  for (let i = 0; i < 4; i++) {
    await setImmediate();
    t.mock.timers.tick(300);
  }
  assert.equal(effects.length, 4);
  assert.equal(new Set(effects).size, 4);
  feedback.clear();
});
