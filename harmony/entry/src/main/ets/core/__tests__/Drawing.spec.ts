import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Drawing } from '../Drawing';
import { coordinate, explored, keyAt, WORLD } from '../Fog';
import { parseGpx } from '../Gpx';

const y = WORLD / 2;
const at = (x: number) => coordinate(x, y);

test('a tap reveals one cell, a stroke fills gaps across blocks without widening or counting overlaps twice', () => {
  const source = new Map([[keyAt(60, y), new Uint8Array(512)]]);
  source.get(keyAt(60, y))![7] = 8;
  const drawing = new Drawing(source, 0);
  drawing.stroke([at(61)]);
  const oneCell = drawing.added;
  assert.equal(drawing.blocks.get(keyAt(60, y))![7], 12);
  drawing.stroke([at(60), at(67), at(60)]);
  assert.equal(drawing.changes().size, 2);
  const left = new Uint8Array(512);
  left[7] = 15;
  const right = new Uint8Array(512);
  right[0] = 240;
  assert.deepEqual(drawing.blocks, new Map([[keyAt(60, y), left], [keyAt(67, y), right]]));
  assert.ok(Math.abs(drawing.added - oneCell * 7) < 1e-6);
  assert.equal(source.get(keyAt(60, y))![7], 8);
  drawing.undo();
  assert.equal(drawing.added, oneCell);
  assert.equal(drawing.blocks.size, 1);
  drawing.undo();
  assert.deepEqual(drawing.blocks, source);
  assert.equal(drawing.changes().size, 0);
  drawing.redo();
  drawing.redo();
  assert.equal(drawing.blocks.get(keyAt(67, y))![0], 240);
});

test('line vertices, separate strokes and single taps round-trip through GPX without phantom links', () => {
  const drawing = new Drawing(new Map(), 0);
  drawing.vertex(at(10));
  drawing.vertex(at(15));
  drawing.vertex(coordinate(15, y + 7));
  drawing.endLine();
  drawing.vertex(at(380));
  drawing.vertex(at(420));
  drawing.stroke([at(1000), coordinate(1050.5, y + 13.5), coordinate(1100, y + 80)]);
  assert.equal(drawing.anchor, undefined);
  drawing.stroke([at(1500)]);
  const track = parseGpx(drawing.gpx());
  assert.deepEqual(track.blocks, drawing.blocks);
  assert.equal(track.segments, 4);
  assert.equal(track.points, 9);
  assert.ok(!drawing.blocks.has(keyAt(200, y)));
  assert.ok(!drawing.blocks.has(keyAt(600, y)));
  assert.ok(!drawing.blocks.has(keyAt(1300, y)));
  assert.ok(Math.abs(drawing.added - explored(drawing.blocks)) < 1e-5);
});

test('undo restores the line anchor, branching drops redo, ended lines stay separate', () => {
  const drawing = new Drawing(new Map(), 0);
  drawing.vertex(at(5));
  const first = drawing.anchor;
  drawing.vertex(at(120));
  const line = drawing.gpx();
  drawing.undo();
  assert.deepEqual(drawing.anchor, first);
  assert.equal(parseGpx(drawing.gpx()).points, 1);
  drawing.redo();
  assert.equal(drawing.gpx(), line);
  drawing.undo();
  drawing.vertex(at(9));
  assert.ok(!drawing.canRedo);
  assert.equal(drawing.blocks.size, 1);
  drawing.endLine();
  drawing.vertex(at(900));
  drawing.undo();
  assert.equal(drawing.anchor, undefined);
  drawing.vertex(at(901));
  assert.equal(parseGpx(drawing.gpx()).segments, 2);
  assert.equal(drawing.blocks.size, 2);
});

test('tracing an explored line still exports its geometry and date-line crossings take the short way', () => {
  const route = new Drawing(new Map(), 0);
  route.vertex(at(WORLD - 1));
  route.vertex(at(1));
  assert.equal(route.blocks.size, 2);
  const drawing = new Drawing(route.blocks, 0);
  drawing.vertex(at(WORLD - 1));
  drawing.vertex(at(1));
  assert.equal(drawing.added, 0);
  assert.equal(drawing.changes().size, 0);
  assert.deepEqual(parseGpx(drawing.gpx()).blocks, route.blocks);
  drawing.vertex(at(4));
  assert.equal(drawing.changes().size, 1);
});

test('a rejected stroke neither publishes a partial preview nor destroys the redo branch', () => {
  const drawing = new Drawing(new Map(), 0);
  drawing.vertex(at(22));
  drawing.vertex(at(25));
  drawing.undo();
  const before = drawing.gpx();
  const area = drawing.added;
  assert.throws(() => drawing.stroke([at(300), at(500), at(NaN)]));
  assert.ok(drawing.canRedo);
  assert.equal(drawing.gpx(), before);
  assert.equal(drawing.added, area);
  assert.deepEqual(drawing.blocks, parseGpx(before).blocks);
});
