import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { RecordingHealth } from '../RecordingHealth';

test('a stationary reminder needs continuous fixes, ignores jitter and stays dismissed until real movement', () => {
  const health = new RecordingHealth();
  const events: string[] = [];
  const report = (time: number, x: number) => {
    const event = health.accept({ latitude: 0, longitude: x, accuracy: 8, time }, time);
    if (event) events.push(event);
  };
  health.start(0, false);
  for (let i = 0; i < 180; i++) report(i * 10000, i % 2 ? 0 : 0.00004);
  assert.deepEqual(events, ['first']);
  report(1800000, 0);
  assert.equal(health.stationary, true);
  health.stationary = false;
  for (let i = 181; i < 400; i++) report(i * 10000, 0);
  assert.deepEqual(events, ['first', 'stationary']);
  for (let i = 400; i <= 580; i++) report(i * 10000, 0.001);
  assert.equal(health.stationary, true);
  report(5810000, 0.002);
  assert.equal(health.stationary, false);
  assert.deepEqual(events, ['first', 'stationary', 'stationary', 'clear']);
});

test('loss of signal or a suspension breaks a rest, even if the timer was frozen', () => {
  const health = new RecordingHealth();
  const point = { latitude: 12, longitude: 21, accuracy: 5, time: 10000 };
  health.start(10000, false);
  health.accept(point, 10000);
  assert.equal(health.accept({ ...point, time: 1810000 }, 1810000), 'recovered');
  health.pause(true);
  assert.equal(health.check(4000000), undefined);
  health.resume(4000000);
  assert.equal(health.accept({ ...point, time: 4000000 }, 4000000), undefined);
  assert.equal(health.stationary, false);
  assert.equal(health.check(4020000), 'lost');
  assert.equal(health.check(5000000), undefined);
});
