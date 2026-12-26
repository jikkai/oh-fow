import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mapLayout, overEditTools } from '../MapLayout';

test('resizing the same window from landscape to portrait to split screen keeps the dock reachable', () => {
  const wide = mapLayout(1200, 800, 32, 8, 28, 20);
  assert.ok(wide.wide);
  assert.ok(wide.dockLeft > 32 && wide.dockLeft + wide.dockWidth < 600);
  assert.equal(wide.mapWidth + wide.dockWidth + 32, 1200);
  const portrait = mapLayout(800, 1200, 32, 8, 28, 20);
  assert.ok(portrait.floating && !portrait.wide);
  assert.equal(portrait.dockLeft - 32, 800 - 8 - portrait.dockLeft - portrait.dockWidth);
  const narrow = mapLayout(420, 800, 0, 0, 28, 20);
  assert.ok(!narrow.floating && !narrow.wide);
  assert.equal(narrow.dockWidth, narrow.mapWidth);
  assert.equal(narrow.dockBottom, 0);
});

test('side panels leave room for the map and avoid system bars on short or inset windows', () => {
  for (const width of [880, 960, 1440, 2048]) {
    const layout = mapLayout(width, 480, 32, 8, 32, 24);
    assert.ok(layout.wide && layout.mapWidth - 8 > layout.dockWidth);
    assert.ok(layout.panelHeight > 0 && layout.panelHeight + layout.dockBottom + 120 <= 480 - 32);
  }
  assert.ok(!mapLayout(850, 800, 32, 8, 0, 0).wide);
  assert.ok(!mapLayout(960, 420, 0, 0, 32, 24).floating);
});

test('drawing and erasing can reach the map on either side of the floating toolbar', () => {
  assert.ok(!overEditTools(160, 732, 1200, 776, true));
  assert.ok(!overEditTools(1040, 732, 1200, 776, true));
  assert.ok(overEditTools(600, 660, 1200, 776, true));
  assert.ok(!overEditTools(600, 600, 1200, 776, true));
  assert.ok(overEditTools(30, 740, 390, 776, false));
});
