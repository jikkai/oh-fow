import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { lightStatusIcons, readAppearance, usesDarkColors } from '../Appearance';

test('an unset or reset appearance follows future changes while manual choices stay fixed', () => {
  for (const dark of [false, true, false]) {
    assert.equal(usesDarkColors(readAppearance(''), dark), dark);
    assert.equal(usesDarkColors(readAppearance('跟随系统'), dark), dark);
    assert.equal(usesDarkColors(readAppearance('深色'), dark), true);
    assert.equal(usesDarkColors(readAppearance('浅色'), dark), false);
  }
});

test('map status icons contrast with the fog even when the application has the opposite appearance', () => {
  for (const dark of [false, true]) {
    assert.equal(lightStatusIcons(true, true, dark), false);
    assert.equal(lightStatusIcons(true, false, dark), true);
    assert.equal(lightStatusIcons(false, true, dark), dark);
    assert.equal(lightStatusIcons(false, false, dark), dark);
  }
});
