import type { ICardSnapshot } from '../ExplorationCard';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { cardView, dailyGain } from '../ExplorationCard';

const now = new Date(2026, 4, 1, 23, 59).getTime();
const snapshot: ICardSnapshot = {
  area: 6000, today: dailyGain({ day: '', area: 0 }, now, 1234), status: '未记录',
  updated: now, locale: 'de', units: 'metric'
};

test('the widget rolls over at local midnight without losing progress or changing the stored count', () => {
  const before = cardView(snapshot, false, now);
  assert.equal(before.daily + ' ' + before.unit, '1.234 m²');
  assert.equal(before.action, 'record');
  assert.ok(!before.recording && !before.alert);
  const after = cardView(snapshot, true, now + 60000);
  assert.equal(after.daily + ' ' + after.unit, '0 m²');
  assert.ok(before.progress > 0 && before.progress === after.progress && before.rank === after.rank);
  assert.equal(snapshot.today.area, 1234);
  const imperial = cardView({ ...snapshot, locale: 'en', units: 'imperial' }, true, now);
  assert.equal(imperial.daily + ' ' + imperial.unit, '13,283 ft²');
  assert.match(imperial.total, /mi²/);
});

test('a small but positive gain stays visible when the value and the unit use different sizes', () => {
  const data = { ...snapshot, today: { ...snapshot.today, area: 0.68 } };
  const view = cardView(data, false, now);
  assert.equal(view.daily, '0,68');
  assert.equal(view.unit, 'm²');
});

test('an active or stale card can only open recording details and cannot look healthy indefinitely', () => {
  const recording = { ...snapshot, status: '记录正常' as const };
  const live = cardView(recording, true, now);
  const lost = cardView({ ...recording, status: '定位不稳定' }, false, now);
  const stale = cardView(recording, true, now + 180000);
  assert.ok(live.recording && !live.alert);
  assert.ok(lost.alert && !lost.recording);
  assert.ok(!stale.recording && !stale.alert);
  assert.notEqual(stale.actionText, live.actionText);
  assert.ok([live, lost, stale].every(view => view.action === 'status'));
});
