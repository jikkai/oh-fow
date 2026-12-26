import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Measurements, readUnits } from '../Measurements';

test('distances switch to miles at a mile, independently of regional number separators', () => {
  const de = new Measurements('de', readUnits('imperial'));
  assert.equal(de.distance(304.8), '1.000\u00a0ft');
  assert.equal(de.distance(1609.344), '1,00\u00a0mi');
  assert.equal(new Measurements('en', readUnits('')).distance(1609.344), '1.61\u00a0km');
  assert.equal(new Measurements('ja', readUnits('invalid')).distance(304.8), '305\u00a0m');
});

test('totals retain square metre resolution and changes use the selected square unit', () => {
  const us = new Measurements('en', 'imperial');
  const mile = 2589988.110336;
  assert.equal(us.area(mile), '1.0000000 mi²');
  assert.notEqual(us.area(mile), us.area(mile + 1));
  assert.equal(us.change(mile), us.area(mile));
  assert.equal(us.change(1), '11 ft²');
  assert.equal(us.change(10000), '107,639 ft²');
  assert.equal(us.smallArea(1, 1), '10.8 ft²');
  assert.equal(us.remaining(0.01), '1 ft²');
  assert.equal(us.difference(0), '0 ft²');
  assert.equal(us.difference(-0.01), '−0.11 ft²');
  assert.equal(us.difference(0.01), '+0.11 ft²');
  assert.equal(us.difference(0.0009), '+0.01 ft²');
  assert.equal(us.difference(-0.0001), '0 ft²');
  assert.equal(new Measurements('de', 'metric').difference(-0.01), '−0,01 m²');
});
