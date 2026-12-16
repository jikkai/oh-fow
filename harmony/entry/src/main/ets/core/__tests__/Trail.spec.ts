import type { IFix } from '../Fog';
import type { TrackMode } from '../Trail';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinate, explored, keyAt, origin, project, reveal, WORLD } from '../Fog';
import { Trail } from '../Trail';

function fix(x: number, time: number, accuracy = 4): IFix {
  return { ...coordinate(x, WORLD / 2), time, accuracy };
}

test('a repeated fix never increments area, and staging a line does not change committed cells', () => {
  const trail = new Trail();
  const x = WORLD / 2;
  const first = trail.append(new Map(), fix(x, 10000), 10000)!;
  assert.ok(first.area > 90 && first.area < 92);
  assert.equal(trail.append(first.changed, fix(x, 11000), 11000)?.area, 0);
  const next = trail.append(first.changed, fix(x + 3, 12000), 12000)!;
  assert.ok(Math.abs(next.area - 3 * first.area) < 1e-6);
  assert.equal(explored(first.changed), first.area);
  assert.equal(explored(next.changed), first.area + next.area);
  assert.equal(trail.append(first.changed, fix(x + 1, 11000), 12000), undefined);
});

test('weak signals, stale samples, impossible jumps and restarts never bridge a gap', () => {
  for (const invalid of [fix(502, 2000, 90), fix(501, 2000, 0), fix(2500, 2000), fix(505, -30000)]) {
    const trail = new Trail();
    const start = trail.append(new Map(), fix(500, 1000), 1000)!;
    assert.equal(trail.append(start.changed, invalid, 2000), undefined);
    assert.equal(trail.append(start.changed, fix(512, 4000), 4000)!.area, start.area);
    trail.interrupt();
    assert.equal(trail.append(start.changed, fix(519, 6000), 6000)!.area, start.area);
    assert.equal(trail.append(start.changed, fix(5000, 60000), 60000)!.area, start.area);
  }
});

test('antimeridian travel uses the short path and addresses both edges of the map', () => {
  const trail = new Trail();
  const initial = trail.append(new Map(), fix(WORLD - 2, 1000), 1000)!;
  const delta = trail.append(initial.changed, fix(2, 3000), 3000)!;
  assert.equal(delta.changed.size, 2);
  assert.ok(Math.abs(delta.area - initial.area * 4) < 0.001);
  assert.ok(delta.changed.has(keyAt(0, WORLD / 2)));
  assert.deepEqual(origin(keyAt(WORLD - 1, WORLD - 1)), { x: WORLD - 64, y: WORLD - 64 });
});

function position(metres: number, seconds: number, north = 0): IFix {
  const degree = 6371008.8 * Math.PI / 180;
  return { longitude: metres / degree, latitude: north / degree, time: 100000 + seconds * 1000, accuracy: 5 };
}

function journey(mode: TrackMode = '自动') {
  const trail = new Trail(mode);
  const blocks = new Map<number, Uint8Array>();
  function add(point: IFix) {
    const delta = trail.append(blocks, point, point.time);
    delta?.changed.forEach((bytes, key) => blocks.set(key, bytes));
    return delta;
  }
  function continuous(end: number) {
    const expected = new Map<number, Uint8Array>();
    reveal(new Map(), expected, project(position(end, 1)), project(position(0, 0)));
    assert.deepEqual(blocks, expected);
  }
  add(position(0, 0));
  return { trail, add, blocks, continuous };
}

test('auto verifies a fast leg before committing it, then fills every cell across a short dropout', () => {
  for (const kmh of [400, 950, 1300]) {
    const speed = kmh / 3.6;
    const { trail, add, continuous } = journey();
    assert.equal(add(position(speed, 1)), undefined);
    continuous(0);
    add(position(speed * 2, 2));
    assert.equal(trail.movement, '高速');
    continuous(speed * 2);
    add(position(speed * 12, 12));
    continuous(speed * 12);
  }
});

test('a train starting with a ten-second gap can confirm the missing segment with the next fix', () => {
  const { add, continuous } = journey();
  const speed = 400 / 3.6;
  add(position(10 * speed, 10));
  continuous(0);
  add(position(11 * speed, 11));
  continuous(11 * speed);
});

test('400 km/h stays connected with opposing 5 m errors, a poor sample and a lateral spike', () => {
  const { add, continuous } = journey();
  const speed = 400 / 3.6;
  for (let second = 1; second <= 60; second++) {
    const jitter = second === 18 ? -5 : second === 19 ? 5 : 0;
    const point = position(second * speed + jitter, second, second === 40 ? 180 : 0);
    if (second === 25) point.accuracy = 50;
    add(point);
  }
  continuous(60 * speed);
});

test('regular and fast enforce their own ceilings, including against reported device speed', () => {
  for (const mode of ['常规', '高速', '自动'] as TrackMode[]) {
    const limit = (mode === '常规' ? 200 : 1300) / 3.6;
    const { add, continuous } = journey(mode);
    for (const second of [1, 2, 3]) {
      const speed = limit + 10;
      add({ ...position(speed * second, second), speed, course: 90 });
    }
    continuous(0);
  }
  const normal = journey('常规');
  normal.add(position(200 / 3.6, 1));
  normal.continuous(200 / 3.6);
});

test('only explicit fast mode accepts an initial high speed fix with matching receiver speed and course', () => {
  const flight = journey('高速');
  const fix = { ...position(250, 1), speed: 250, course: 90 };
  flight.add(fix);
  flight.continuous(250);
  for (const point of [{ ...fix, course: 270 }, { ...fix, speed: 15 }, position(250, 1)]) {
    const other = journey('高速');
    other.add(point);
    other.continuous(0);
  }
  const auto = journey();
  auto.add(fix);
  auto.continuous(0);
});

test('a rejected jump cannot promote auto or clear a detour, and relocation recovers without a link', () => {
  const { add, trail, continuous, blocks } = journey();
  add(position(10, 1));
  add(position(10, 2, 220));
  add(position(30, 3));
  assert.equal(trail.movement, '常规');
  continuous(30);
  add(position(8000, 4));
  const before = explored(blocks);
  add(position(8005, 5));
  assert.ok(explored(blocks) - before < 100);
  assert.ok(add(position(8020, 6))!.area > 0);
});

test('a turn inside a dropout or a gap longer than fifteen seconds starts a new segment', () => {
  for (const end of [position(200, 12, 1000), position(1800, 18)]) {
    const { add, blocks } = journey();
    add(position(100, 1));
    add(position(200, 2));
    const before = explored(blocks);
    add(end);
    const gained = explored(blocks) - before;
    assert.ok(gained > 0 && gained < 100);
  }
});

test('auto returns to regular pace and keeps the complete path through deceleration', () => {
  const { add, trail, continuous } = journey();
  for (const [i, x] of [100, 200, 250, 290, 320, 340, 350].entries()) add(position(x, i + 1));
  assert.equal(trail.movement, '常规');
  continuous(350);
});

test('switching modes preserves a confirmed track without restarting the segment', () => {
  const { add, trail, continuous } = journey();
  add(position(15, 1));
  trail.select('常规');
  add(position(30, 2));
  trail.select('高速');
  add(position(45, 3));
  trail.select('自动');
  add(position(60, 4));
  continuous(60);
});

test('stationary drift never expands a clearing, even after a slow network update', () => {
  for (const source of ['网络', '室内', '卫星', undefined]) {
    const trail = new Trail();
    const blocks = new Map<number, Uint8Array>();
    const add = (x: number, t: number) => {
      const point = { ...position(x, t), source, speed: 0, accuracy: 16 };
      trail.append(blocks, point, point.time)?.changed.forEach((bytes, key) => blocks.set(key, bytes));
    };
    add(0, 0);
    add(0, 1);
    const area = explored(blocks);
    assert.ok(area > 0);
    add(18, 2);
    add(0, 3);
    add(7, 17);
    add(-10, 25);
    assert.equal(explored(blocks), area);
  }
});

test('stationary fixes on opposite edges of a cell cannot paint a line without credible motion', () => {
  for (const speed of [undefined, -1, 0, 0.7, 1.4]) {
    const trail = new Trail();
    const blocks = new Map<number, Uint8Array>();
    for (let i = 0; i < 120; i++) {
      const x = [-5, 4.8, -5, 5, -5.6, 5.6][i % 6];
      const point = { ...position(x, i), source: '卫星', speed };
      const delta = trail.append(blocks, point, point.time)!;
      if (i === 0) {
        assert.ok(delta.area > 0);
        delta.changed.forEach((value, id) => blocks.set(id, value));
      } else {
        assert.equal(delta.area, 0);
        assert.equal(trail.newSegment, false);
      }
    }
  }
});

test('slow steady steps clear the path inside the error radius and after a stationary wait', () => {
  for (const speed of [undefined, 0.7, 0.35]) {
    const { add, continuous, trail } = journey();
    const stepSize = speed ?? 0.7;
    for (let t = 1; t <= 24; t++) add({ ...position(t % 2 ? 2 : -2, t), speed });
    continuous(0);
    for (let step = 1; step <= 40; step++) {
      const x = step * stepSize;
      add({ ...position(x, 24 + step), speed });
      if (step % 10 === 0) continuous(x);
    }
    assert.equal(trail.newSegment, false);
  }
});

test('network fixes need corroboration, isolated jumps do not create a detour and movement can resume', () => {
  const trail = new Trail();
  const blocks = new Map<number, Uint8Array>();
  const add = (x: number, t: number, accuracy = 12) => {
    const point = { ...position(x, t), source: '网络', accuracy, speed: 0 };
    trail.append(blocks, point, point.time)?.changed.forEach((bytes, key) => blocks.set(key, bytes));
  };
  add(0, 0, 30);
  add(400, 1);
  add(0, 2);
  assert.equal(blocks.size, 0);
  add(0, 3);
  const anchor = explored(blocks);
  assert.ok(anchor > 0);
  add(42, 4);
  add(0, 5);
  assert.equal(explored(blocks), anchor);
  add(28, 10);
  add(35, 11);
  assert.ok(explored(blocks) > anchor);
});

test('a stationary wait keeps the same anchor but does not break the next moving leg', () => {
  const trail = new Trail();
  for (let i = 0; i < 25; i++) {
    const point = { ...position(i ? 7 : 0, i), speed: 0 };
    trail.observe(point, point.time);
  }
  const next = position(17, 25);
  const path = trail.observe(next, next.time);
  assert.equal(path?.length, 2);
  assert.equal(path?.[0].longitude, 0);
});
