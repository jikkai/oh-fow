import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { levelSpan } from '../Fog';
import { milestoneCount, readRingMode, ringHint, ringProgress, ringScale, turnFill } from '../LevelProgress';
import { Localizer } from '../Localizer';

const zh = new Localizer('zh-CN');

function recording(gained: number, startRank: number) {
  return { active: true, started: 1000, gained, startRank };
}

test('feedback follows only the selected ring and counts the final lap exactly once on level-up', () => {
  const session = recording(80, 0);
  assert.equal(milestoneCount('仅等级', 3900, session, 99), 0);
  assert.equal(milestoneCount('仅等级', 3900, session, 100), 1);
  assert.equal(milestoneCount('本级放大', 3900, session, 100), 1);
  assert.equal(milestoneCount('本级放大', 3900, session, 2100), 3);
  assert.equal(milestoneCount('本级放大', 4000, session, 1), 0);
  assert.equal(milestoneCount('仅等级', 3900, session, 12100), 2);
  assert.equal(milestoneCount('本级放大', 3900, session, 12100), 13);
});

test('gold laps use the unrounded ring boundary and never replay a completed lap', () => {
  const session = recording(0, 2);
  const start = 16000;
  assert.ok(ringProgress(start + 1428.5, session, '本级放大').turns < 1);
  assert.equal(milestoneCount('本级放大', start, session, 1428.5), 0);
  assert.equal(milestoneCount('本级放大', start + 1428.5, session, 0.1), 1);
  assert.equal(milestoneCount('本级放大', start + 1428.6, session, 1), 0);
});

test('session dots fire individually, keep their starting scale and do not stack with level-ups or a tenth dot', () => {
  const session = recording(950, 1);
  assert.equal(milestoneCount('本次点阵', 15999, session, 1), 0);
  assert.equal(milestoneCount('本次点阵', 15999, session, 50), 1);
  assert.equal(milestoneCount('本次点阵', 15999, session, 250), 3);
  assert.equal(milestoneCount('本次点阵', 16249, recording(1200, 1), 0), 0);
  assert.equal(milestoneCount('本次点阵', 16249, recording(1200, 1), 100), 1);
});

test('the blue ring alone tracks the whole level without the gold milestones or session dots', () => {
  const single = readRingMode('仅等级');
  const area = 241167994;
  const before = ringProgress(area, recording(0, 245), single);
  const after = ringProgress(area + 1000, recording(1000, 245), single);
  assert.equal(after.rank, 245);
  assert.ok(Math.abs(turnFill(after.turns, single) - after.percent / 100) < 1e-12);
  assert.ok(Math.abs(after.turns - before.turns - 1000 / 1964000) < 1e-12);
  assert.deepEqual(ringProgress(area, recording(7850, 245), single), before);
  assert.equal(ringHint(area, recording(7850, 245), single, zh), '');
  assert.equal(ringProgress(242064000, recording(7850, 245), single).turns, 0);
});

test('the three styles share the same level and settings describe the targets actually used', () => {
  const area = 241180200;
  const session = recording(2000, 245);
  const dots = ringProgress(area, session, readRingMode('本次点阵'));
  const single = ringProgress(area, session, readRingMode('仅等级'));
  const magnified = ringProgress(area, session, readRingMode(''));
  assert.equal(turnFill(dots.turns, dots.mode), 0.5);
  assert.equal(turnFill(single.turns, single.mode), 0.55);
  assert.equal(single.percent, dots.percent);
  assert.equal(single.percent, magnified.percent);
  const next = ringProgress(area + 1000, session, magnified.mode);
  assert.equal(next.turns - magnified.turns, 0.25);
  assert.match(ringScale(magnified.mode, 245, zh), /4,000 m²/);
  assert.match(ringScale(magnified.mode, 245, new Localizer('de')), /4\.000 m²/);
  assert.match(ringScale(dots.mode, 245, zh), /400 m²/);
  assert.match(ringHint(area, session, magnified.mode, zh), /3,800 m²/);
});

test('the same lap and dot goals translate to square feet without rounding the distance left in metres', () => {
  const us = new Localizer('en', '', 'imperial');
  assert.equal(ringScale('本级放大', 245, us), '43,056 ft²/lap');
  assert.equal(ringScale('本次点阵', 245, us), '4,306 ft²/dot');
  const session = recording(399.9, 245);
  assert.match(ringHint(241180200, session, '本次点阵', us), /2 ft²/);
  assert.match(ringHint(241180200, session, '本次点阵', zh), /1 m²/);
});

test('a single cell is visible in the first level and the last lap never gets cut short', () => {
  const session = recording(0, 0);
  assert.equal(ringProgress(80, session, '本级放大').turns, 0.08);
  for (const rank of [0, 1, 2, 10, 50, 100, 245, 500, 1000, 5000, 250000]) {
    const start = rank * rank * 4000;
    const span = levelSpan(rank);
    const middle = ringProgress(start + span / 2, session, '本级放大');
    const laps = middle.turns * 2;
    assert.ok(Number.isInteger(laps));
    const step = span / laps;
    assert.ok(step >= 1000 && step <= 8000);
    assert.equal(middle.percent, 50);
    const last = ringProgress(start + span - 1, session, middle.mode);
    assert.ok(Math.abs(last.turns - (laps - 1 / step)) < 1e-8);
    assert.match(ringHint(start + span - 1, session, middle.mode, zh), /最后一圈/);
    assert.equal(ringProgress(start + span, session, middle.mode).turns, 0);
  }
});

test('fractional laps and exact boundaries have matching countdowns, including sub-metre distances', () => {
  const session = recording(0, 2);
  assert.match(ringHint(16000, session, '本级放大', zh), /1,429 m²/);
  assert.equal(ringProgress(26000, session, '本级放大').turns, 7);
  assert.match(ringHint(25999.98, session, '本级放大', zh), / 1 m²/);
  assert.match(ringHint(26000, session, '本级放大', zh), /1,429 m²/);
});

test('session dots keep the scale from the start across rank changes, edits and a completed session', () => {
  const session = recording(350, 1);
  const dots = ringProgress(16200, session, '本次点阵');
  assert.equal(dots.rank, 2);
  assert.equal(turnFill(dots.turns, dots.mode), 0.35);
  assert.match(ringHint(16200, session, dots.mode, zh), /3 颗.*50 m²/);
  assert.match(ringScale(dots.mode, dots.rank, zh, session.startRank), /100 m²/);
  const finished = { ...session, active: false };
  assert.equal(ringProgress(241180200, finished, dots.mode).turns, dots.turns);
  assert.match(ringHint(241180200, finished, dots.mode, zh), /上次点亮 3 颗/);
  const fresh = recording(0, dots.rank);
  assert.equal(ringProgress(16200, fresh, dots.mode).turns, 0);
  assert.match(ringHint(16200, fresh, dots.mode, zh), /150 m²/);
});

test('dots grow with partial cells, stay lit after a whole turn and carry excess into the next turn', () => {
  for (const [rank, step] of [[0, 100], [25, 200], [100, 300], [245, 400], [2000, 800]]) {
    const fill = (gained: number): number => {
      const ring = ringProgress(rank * rank * 4000 + gained, recording(gained, rank), '本次点阵');
      return turnFill(ring.turns, ring.mode);
    };
    assert.equal(fill(0), 0);
    assert.ok(fill(66.6) > 0 && fill(66.6) < 0.1);
    assert.equal(fill(step), 0.1);
    assert.equal(fill(step * 10), 1);
    assert.equal(fill(step * 20), 1);
    assert.ok(Math.abs(fill(step * 20.5) - 0.05) < 1e-12);
    const empty = { started: 0, gained: 0, active: false };
    assert.ok(ringHint(rank * rank * 4000, empty, '本次点阵', zh).includes(step + ' m²'));
  }
});
