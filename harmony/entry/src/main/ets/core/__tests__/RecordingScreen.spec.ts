import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { RecordingScreen } from '../RecordingScreen';

const recording = { running: true, suspended: false };
const paused = { running: true, suspended: true };
const idle = { running: false, suspended: false };

test('only active foreground recording holds the screen, even when the preference changes mid-session', async () => {
  const changes: boolean[] = [];
  const screen = new RecordingScreen(async on => { changes.push(on); }, assert.fail);
  screen.update(true, true, idle);
  screen.update(false, true, recording);
  screen.update(true, false, recording);
  screen.update(true, true, paused);
  assert.deepEqual(changes, []);

  screen.update(true, true, recording);
  await setImmediate();
  screen.update(true, true, recording);
  screen.update(false, true, recording);
  await setImmediate();
  screen.update(true, true, recording);
  screen.update(true, true, paused);
  await setImmediate();
  screen.update(true, false, recording);
  assert.deepEqual(changes, [true, false, true, false]);
  screen.update(true, true, recording);
  screen.update(true, false);
  await setImmediate();
  assert.deepEqual(changes.slice(4), [true, false]);
});

test('stopping before an outstanding window request finishes cannot leave the display awake', async () => {
  const changes: boolean[] = [];
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const screen = new RecordingScreen(async on => {
    if (on) await pending;
    changes.push(on);
  }, assert.fail);
  screen.update(true, true, recording);
  screen.update(true, false);
  screen.update(true, true, recording);
  screen.update(true, true, idle);
  finish();
  await setImmediate();
  assert.deepEqual(changes, [true, false]);
});

test('a transient release failure is retried and a failed activation does not flood each fix with errors', async () => {
  const errors: Error[] = [];
  let awake = false;
  let unavailable = true;
  const screen = new RecordingScreen(async on => {
    if (unavailable) {
      unavailable = false;
      throw new Error('Window unavailable');
    }
    awake = on;
  }, error => errors.push(error));
  screen.update(true, true, recording);
  await setImmediate();
  screen.update(true, true, recording);
  assert.equal(errors.length, 1);
  assert.equal(awake, false);
  screen.update(true, false);
  screen.update(true, true, recording);
  await setImmediate();
  assert.equal(awake, true);
  unavailable = true;
  screen.update(true, true, idle);
  await setImmediate();
  assert.equal(awake, false);
  assert.equal(errors.length, 1);
});
