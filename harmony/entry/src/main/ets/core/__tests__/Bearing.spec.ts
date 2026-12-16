import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { bearing } from '../Bearing';

test('turns through north in either direction without swinging through south', () => {
  const clockwise = bearing(357, 5, 0)!;
  const reverse = bearing(4, 355, 0)!;
  assert.ok(clockwise < 5 || clockwise > 357);
  assert.ok(reverse > 355 || reverse < 4);
  assert.equal(bearing(0, 359.9, 0), 0);
});

test('points along the top edge of the rotated display and ignores missing headings', () => {
  assert.equal(bearing(undefined, 270, 1), 0);
  assert.equal(bearing(undefined, 90, 3), 0);
  assert.equal(bearing(undefined, 360, 0), 0);
  assert.equal(bearing(90, Number.NaN, 0), undefined);
  assert.equal(bearing(90, -1, 0), undefined);
});
