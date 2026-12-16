import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { coordinate, explored, keyAt, mergeChanges, preview, WORLD } from '../Fog';
import { encodeGpx, parseGpx } from '../Gpx';

function point(x: number): string {
  return `<g:trkpt lon="${coordinate(x, WORLD / 2).longitude}" lat='0'><ele>12</ele></g:trkpt>`;
}

test('reads prefixed tracks, respects segment and route breaks, and ignores waypoints and extensions', () => {
  const x = WORLD / 2 + 10000;
  const result = parseGpx(`<?xml version="1.0"?><g:gpx xmlns:g="http://www.topografix.com/GPX/1/1">
    <wpt lat="10" lon="20"/><g:trk><g:trkseg>${point(x)}${point(x + 4)}</g:trkseg>
    <g:trkseg>${point(x + 200)}</g:trkseg></g:trk>
    <rte><rtept lat="0" lon="60"/></rte><rte><rtept lat="0" lon="61"/></rte>
    <extensions><trk><trkseg>${point(x + 100)}</trkseg></trk></extensions></g:gpx>`);
  assert.equal(result.points, 5);
  assert.equal(result.segments, 4);
  assert.ok(!result.blocks.has(keyAt(x + 100, WORLD / 2)));
  const one = parseGpx(`<gpx><trk><trkseg>${point(x)}</trkseg></trk></gpx>`).blocks;
  assert.ok(Math.abs(explored(result.blocks) - 8 * explored(one)) < 1e-5);
  const merged = new Map(one);
  mergeChanges(one, result.blocks).forEach((bits, key) => merged.set(key, bits));
  assert.equal(preview(merged, result.blocks).added, 0);
});

test('uses the short route across the date line and excludes duplicate cells', () => {
  const data = parseGpx(`<gpx><trk><trkseg>${point(1)}${point(WORLD - 1)}${point(1)}</trkseg></trk></gpx>`);
  assert.equal(data.blocks.size, 2);
  assert.ok(explored(data.blocks) < 300);
});

test('rejects malformed files, invalid points and DTDs before import', () => {
  for (const file of ['<gpx/>', '<gpx><wpt lon="1" lat="2"/></gpx>',
    '<gpx><rte><rtept lat="2"/></rte></gpx>', '<gpx><rte><rtept lon="184" lat="2"/></rte></gpx>',
    '<!DOCTYPE gpx><gpx><rte><rtept lon="1" lat="2"/></rte></gpx>',
    '<gpx><rte><rtept lon="1" lat="2"/></gpx>']) {
    assert.throws(() => parseGpx(file));
  }
});

test('a planned GPX round-trips as the same explored cells without bridging separate legs', () => {
  const x = WORLD / 2 + 10000.25;
  const y = WORLD / 2 + 0.25;
  const points = [0, 5, 250, 259].map(dx => coordinate(x + dx, y));
  const text = encodeGpx([points.slice(0, 2), points.slice(2)]);
  const track = parseGpx(text);
  assert.equal(track.segments, 2);
  assert.equal(track.points, 4);
  const expected = parseGpx(`<gpx><trk><trkseg>${point(x)}${point(x + 5)}</trkseg>
    <trkseg>${point(x + 250)}${point(x + 259)}</trkseg></trk></gpx>`);
  assert.deepEqual(track.blocks, expected.blocks);
  const local = parseGpx(encodeGpx([points.slice(0, 2)])).blocks;
  const diff = preview(local, track.blocks);
  assert.ok(diff.added > 0 && diff.added < diff.incomingArea);
  mergeChanges(local, track.blocks).forEach((bits, key) => local.set(key, bits));
  assert.equal(preview(local, track.blocks).added, 0);
});

test('route export rejects empty legs and invalid coordinates before the file picker', () => {
  const point = { latitude: 10, longitude: -75 };
  assert.throws(() => encodeGpx([]));
  assert.throws(() => encodeGpx([[]]));
  assert.throws(() => encodeGpx([[point, { ...point, latitude: NaN }]]));
  assert.throws(() => encodeGpx([[point, { ...point, longitude: 360 }]]));
});

function timedTrack(samples: [number, string][]) {
  const points = samples.map(([lon, time]) => '<trkpt lat="0" lon="' + lon + '"><time>' + time + '</time></trkpt>');
  return parseGpx('<gpx><trk><trkseg>' + points.join('') + '</trkseg></trk></gpx>');
}

test('GPX splits dropouts and time reversals without drawing straight lines through missing data', () => {
  const track = timedTrack([[0, '2026-01-01T00:00:00Z'], [0.009, '2026-01-01T01:00:00Z'],
    [0.018, '2026-01-01T00:59:59Z']]);
  assert.equal(track.segments, 3);
  assert.equal(track.splits, 2);
  assert.ok(explored(track.blocks) < 300);
});

test('isolated impossible GPX spike is discarded but fast consistent travel survives', () => {
  const a = '2026-01-01T00:00:00Z', b = '2026-01-01T08:00:01+08:00', c = '2026-01-01T00:00:02Z';
  const clean = timedTrack([[0, a], [0.002, c]]);
  const spike = timedTrack([[0, a], [1, b], [0.002, c]]);
  assert.equal(spike.skipped, 1);
  assert.deepEqual(spike.blocks, clean.blocks);
  assert.equal(clean.segments, 1);
  const broken = timedTrack([[0, a], [1, b]]);
  assert.equal(broken.segments, 2);
  assert.ok(explored(broken.blocks) < 200);
  assert.throws(() => timedTrack([[0, a], [1, 'bad time']]), /时间/);
});

test('a timestamp between untimed points cannot be discarded to bridge a missing interval', () => {
  const track = parseGpx('<gpx><trk><trkseg><trkpt lat="0" lon="0"/>' +
    '<trkpt lat="0" lon="1"><time>2026-01-01T00:00:00Z</time></trkpt>' +
    '<trkpt lat="0" lon="0.1"/></trkseg></trk></gpx>');
  assert.equal(track.skipped, 0);
  assert.equal(track.segments, 3);
  assert.ok(explored(track.blocks) < 300);
});
