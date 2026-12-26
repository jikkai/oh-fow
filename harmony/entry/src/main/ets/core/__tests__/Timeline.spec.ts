import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Localizer } from '../Localizer';
import { calendarDate, monthOf, monthTitle, shotDate, shotTime, snapshotInfo, Timeline } from '../Timeline';

function file(name: string, date: string) {
  return { name, time: new Date(date).getTime(), size: 100 };
}

test('calendar month and snapshot dates use the selected language and local calendar day', () => {
  const time = new Date(2024, 1, 29, 23, 59).getTime();
  const en = new Localizer('en');
  assert.equal(monthTitle(monthOf(time), en), 'Feb 2024');
  assert.equal(shotDate(time, en), 'Feb 29');
  assert.equal(shotDate(time, new Localizer('zh-TW'), true), '2024年2月29日');
  assert.equal(shotDate(0, en), 'Unknown date');
});

test('calendar groups same-day backups in time order, keeps all days of leap months and never assigns an unknown date', () => {
  const early = file('first.fwss', '2024-02-29T00:00:10');
  const late = file('other.vrss', '2024-02-29T23:59:59');
  const files = [late, file('unknown.fwss', 'bad'), early, file('old.fwss', '2023-12-31T21:00:00')];
  const calendar = new Timeline(files);
  assert.equal(files[0], late);
  assert.equal(calendar.current, 3);
  assert.equal(calendar.months.length, 2);
  assert.deepEqual(calendar.years, [2024, 2023]);
  const cells = calendar.month(monthOf(early.time));
  const leap = cells.find(day => day.date === calendarDate(early.time))!;
  assert.deepEqual(leap.indices.map(i => shotTime(calendar.files[i].time, true)), ['00:00:10', '23:59:59']);
  assert.equal(cells.findIndex(day => day.number === 1), 3);
  assert.equal(cells.filter(day => day.number).length, 29);
  assert.ok(cells.filter(day => day.number !== 29).every(day => day.indices.length === 0));
  assert.equal(calendar.month(monthOf(early.time) - 1).filter(day => day.indices.length).length, 0);
});

test('snapshot choices show the archive format even when the server omits the size', () => {
  const shot = file('same-time.vrss', '2026-01-20T19:00:00');
  assert.equal(snapshotInfo({ ...shot, size: 0 }, 'zh-CN'), 'VRSS');
  assert.equal(snapshotInfo({ ...shot, size: 2621440 }, 'en'), 'VRSS · 2.5 MB');
  assert.equal(snapshotInfo({ ...shot, size: 2621440 }, 'de'), 'VRSS · 2,5 MB');
  assert.equal(snapshotInfo({ ...shot, name: 'other.Fwss', size: 1536 }, 'zh-CN'), 'FWSS · 1.5 KB');
});

test('arbitrary endpoints stay chronological across years and stepping cannot run past the current map', () => {
  const t = new Timeline([file('a', '2025-12-31T22:12:00'), file('b', '2026-01-02T07:00:00'),
    file('c', '2026-01-02T08:00:00'), file('d', '2026-07-15T10:00:00')]);
  const initial = t.select(2);
  assert.deepEqual(initial, { start: 1, end: 2 });
  assert.deepEqual(t.edit(initial, '基准', 3), { start: 2, end: 3 });
  assert.deepEqual(t.edit(initial, '对照', 0), { start: 0, end: 1 });
  assert.throws(() => t.edit(initial, '对照', 1), /另一份/);
  const wide = t.edit(t.select(3), '基准', 0);
  assert.deepEqual(wide, { start: 0, end: 3 });
  assert.equal(t.shift(wide, -1), undefined);
  assert.deepEqual(t.shift(wide, 1), t.select(1, true));
  assert.equal(t.shift(t.select(2, true), 1), undefined);
  const only = new Timeline([t.files[0]]);
  assert.deepEqual(only.select(0), { start: 0, end: only.current });
  assert.throws(() => new Timeline([]).select(0), /没有/);
});
