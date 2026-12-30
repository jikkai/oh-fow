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

test('map options preserve the original phone sheet on open and leave the map visible when expanded', () => {
  const phone = mapLayout(440, 744, 0, 0, 42, 28, 1 / 3);
  // The original quick controls measured 1276 physical pixels on this 1320 × 2232 phone.
  assert.equal(Math.round(phone.layersHeight * 3), 1276);
  assert.ok(phone.expandedLayersHeight > phone.layersHeight);
  assert.ok(phone.expandedLayersHeight < 744 - 42);
  const tablet = mapLayout(1200, 800, 32, 8, 28, 20);
  assert.ok(tablet.expandedLayersHeight > tablet.layersHeight);
  assert.ok(tablet.expandedLayersHeight <= tablet.panelHeight);
});

test('short phone and split tablet windows use a single scrollable height within the available space', () => {
  const landscape = mapLayout(850, 360, 16, 0, 22, 16);
  assert.equal(landscape.expandedLayersHeight, landscape.layersHeight);
  assert.ok(landscape.layersHeight > 0 && landscape.layersHeight <= 360 - 22);
  const split = mapLayout(650, 480, 16, 0, 22, 16);
  assert.ok(split.floating);
  assert.equal(split.expandedLayersHeight, split.layersHeight);
  assert.ok(split.layersHeight > 0 && split.layersHeight <= split.panelHeight);
});

test('drawing and erasing can reach the map on either side of the floating toolbar', () => {
  assert.ok(!overEditTools(160, 732, 1200, 776, true));
  assert.ok(!overEditTools(1040, 732, 1200, 776, true));
  assert.ok(overEditTools(600, 660, 1200, 776, true));
  assert.ok(!overEditTools(600, 600, 1200, 776, true));
  assert.ok(overEditTools(30, 740, 390, 776, false));
});
