import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { milestoneCount } from '../../core/LevelProgress';

interface IPulse {
  at: number;
  duration: number;
}

const effects: IPulse[] = [];
const vibrator = {
  HapticFeedback: { EFFECT_SOFT: 'soft', EFFECT_SHARP: 'sharp', EFFECT_HARD: 'hard' },
  isSupportEffect: async () => true,
  startVibration: async (effect: { type: string; duration?: number; effectId?: string }) => {
    // Durations reported by the device for the old presets.
    const preset = effect.effectId === 'hard' ? 14 : 12;
    effects.push({ at: Date.now(), duration: effect.type === 'time' ? effect.duration! : preset });
  }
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

test('turning on each switch previews its actual feedback once, even in quick succession', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  effects.length = 0;
  const feedback = new RecordingHaptics();
  feedback.preview('start', true);
  feedback.preview('fix', true);
  feedback.preview('milestone', true);
  for (let i = 0; i < 4; i++) {
    await setImmediate();
    t.mock.timers.tick(300);
  }
  const previews = effects.splice(0).map(pulse => pulse.duration);
  feedback.record('start');
  feedback.fix(false);
  feedback.enqueue(1);
  for (let i = 0; i < 4; i++) {
    await setImmediate();
    t.mock.timers.tick(300);
  }
  assert.equal(previews.length, 3);
  assert.deepEqual(previews, effects.map(pulse => pulse.duration));
  feedback.clear();
});

test('disabling a queued preview preserves recovery feedback and real milestones', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  effects.length = 0;
  const feedback = new RecordingHaptics();
  feedback.fix(true);
  feedback.enqueue(1);
  feedback.preview('start', true);
  feedback.preview('start', false);
  feedback.preview('fix', true);
  for (let i = 0; i < 5; i++) {
    await setImmediate();
    t.mock.timers.tick(300);
  }
  assert.equal(effects.length, 4);
  const [first, second, preview, milestone] = effects;
  assert.equal(first.duration, second.duration);
  assert.equal(first.duration, preview.duration);
  assert.ok(milestone.at > preview.at + preview.duration);
  feedback.clear();
});

test('a new fix and concurrent ring milestones each produce a distinct, sustained pulse', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  effects.length = 0;
  const feedback = new RecordingHaptics();
  const session = { active: true, started: 1, gained: 80, startRank: 0 };
  feedback.fix(false);
  feedback.enqueue(milestoneCount('本次点阵', 80, session, 140));
  await setImmediate();
  t.mock.timers.tick(1000);
  await setImmediate();
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.equal(effects.length, 3);
  assert.ok(effects.every(pulse => pulse.duration >= 40 && pulse.duration <= 120));
  for (let i = 1; i < effects.length; i++) {
    assert.ok(effects[i].at > effects[i - 1].at + effects[i - 1].duration);
  }
  feedback.clear();
});

test('the first fix waits for the start pulse and stopping still produces feedback when the session closes', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  effects.length = 0;
  const feedback = new RecordingHaptics();
  feedback.record('start');
  feedback.fix(false);
  await setImmediate();
  assert.equal(effects.length, 1);
  t.mock.timers.tick(250);
  await setImmediate();
  assert.equal(effects.length, 2);
  feedback.enqueue(2);
  feedback.record('stop');
  feedback.cancelMilestones();
  feedback.cancelFix();
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.equal(effects.length, 3);
  const [start, fix, stop] = effects;
  assert.ok(start.duration >= 40 && stop.duration > start.duration);
  assert.ok(fix.at > start.at + start.duration && stop.at > fix.at + fix.duration);
  feedback.clear();
});

test('cancelling milestones preserves both recovery taps and cancelling fixes preserves the next milestone', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  effects.length = 0;
  const feedback = new RecordingHaptics();
  feedback.fix(true);
  feedback.enqueue(2);
  feedback.cancelMilestones();
  await setImmediate();
  t.mock.timers.tick(300);
  await setImmediate();
  assert.equal(effects.length, 2);
  feedback.fix(true);
  feedback.enqueue(1);
  feedback.cancelFix();
  t.mock.timers.tick(1000);
  await setImmediate();
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.equal(effects.length, 3);
  feedback.enqueue(3);
  await setImmediate();
  feedback.clear();
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.equal(effects.length, 4);
});

test('a motor error does not drop subsequent milestones or retry the failed pulse', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  effects.length = 0;
  const send = t.mock.method(vibrator, 'startVibration');
  send.mock.mockImplementationOnce(async () => { throw new Error('motor unavailable'); });
  const feedback = new RecordingHaptics();
  feedback.enqueue(2);
  await setImmediate();
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.equal(send.mock.callCount(), 2);
  assert.equal(effects.length, 1);
  feedback.clear();
});

test('a slow motor response cannot overlap the next tap or restart a cleared queue', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  const pending = Promise.withResolvers<void>();
  const send = t.mock.method(vibrator, 'startVibration');
  send.mock.mockImplementationOnce(() => pending.promise);
  const feedback = new RecordingHaptics();
  feedback.record('start');
  feedback.fix(true);
  feedback.enqueue(1);
  t.mock.timers.tick(1000);
  await setImmediate();
  assert.equal(send.mock.callCount(), 1);
  feedback.clear();
  pending.resolve();
  await setImmediate();
  t.mock.timers.tick(1000);
  assert.equal(send.mock.callCount(), 1);
  feedback.record('stop');
  await setImmediate();
  assert.equal(send.mock.callCount(), 2);
  feedback.clear();
});
