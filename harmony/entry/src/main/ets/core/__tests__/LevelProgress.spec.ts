import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readRingMode, ringHint, ringProgress, turnFill } from '../LevelProgress';

test('the blue ring alone tracks the whole level without the gold milestones or session dots', () => {
  const single = readRingMode('仅等级');
  const area = 241167994;
  const before = ringProgress(area, 0, single);
  const after = ringProgress(area + 1000, 1000, single);
  assert.equal(after.rank, 245);
  assert.ok(Math.abs(turnFill(after.turns, single) - after.percent / 100) < 1e-12);
  assert.ok(Math.abs(after.turns - before.turns - 1000 / 1964000) < 1e-12);
  assert.deepEqual(ringProgress(area, 7850, single), before);
  assert.equal(ringHint(area, 7850, single, true, true), '');
  assert.equal(ringProgress(242064000, 7850, single).turns, 0);
});

test('changing the ring display leaves both the level and this session’s progress intact', () => {
  const area = 241180200;
  const dots = ringProgress(area, 2500, readRingMode('本次点阵'));
  const single = ringProgress(area, 2500, readRingMode('仅等级'));
  const magnified = ringProgress(area, 2500, readRingMode(''));
  assert.equal(turnFill(dots.turns, dots.mode), 0.5);
  assert.equal(turnFill(single.turns, single.mode), 0.55);
  assert.equal(turnFill(magnified.turns, magnified.mode), 0);
  assert.equal(single.percent, dots.percent);
  assert.equal(single.percent, magnified.percent);
});

test('a high level keeps its true progress while one percentage point fills the gold ring', () => {
  const before = ringProgress(241167994, 0, '本级放大');
  const after = ringProgress(241168994, 1000, '本级放大');
  assert.equal(after.rank, 245);
  assert.ok(Math.abs((after.percent - before.percent) / 100 - 1000 / 1964000) < 1e-12);
  const moved = turnFill(after.turns, after.mode) - turnFill(before.turns, before.mode);
  assert.ok(Math.abs(moved - 1000 / 19640) < 1e-12);
  assert.match(ringHint(241168994, 1000, after.mode, true, true), /55%.*11,206/);
  const boundary = ringProgress(241180200, 0, '本级放大');
  assert.equal(turnFill(boundary.turns, boundary.mode), 0);
  assert.match(ringHint(241180200, 0, boundary.mode, false, true), /56%.*19,640/);
});

test('level progress restarts with the new span while session dots survive a level up', () => {
  assert.equal(ringProgress(242064000, 1500, '本级放大').turns, 0);
  assert.match(ringHint(242064000, 1500, '本级放大', true, true), /1%.*19,720/);
  const dots = ringProgress(242064000, 1500, '本次点阵');
  assert.equal(dots.percent, 0);
  assert.equal(turnFill(dots.turns, dots.mode), 0.3);
  assert.equal(ringProgress(242064000, 0, '本次点阵').turns, 0);
});

test('session dots advance within each 500 m², hold the tenth dot, then carry over only the surplus', () => {
  const fill = (gained: number): number => {
    const ring = ringProgress(241167994 + gained, gained, '本次点阵');
    return turnFill(ring.turns, ring.mode);
  };
  assert.equal(fill(0), 0);
  assert.ok(fill(66.6) > 0 && fill(66.6) < 0.1);
  assert.equal(fill(500), 0.1);
  assert.equal(fill(5000), 1);
  assert.equal(fill(10000), 1);
  assert.ok(Math.abs(fill(10250) - 0.05) < 1e-12);
  assert.match(ringHint(241167994, 10250, '本次点阵', true, true), /20 颗.*250/);
  assert.match(ringHint(241167994, 10250, '本次点阵', false, true), /上次.*20 颗/);
});
