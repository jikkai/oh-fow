// Convert the Natural Earth 1:50m Land polygons to a bit per sample.
// See README for the source and command. No borders or track data are used.
import { readFileSync, writeFileSync } from 'node:fs';

const data = readFileSync(0);
const width = 2048;
const height = width / 2;
const land = Buffer.alloc(width * height / 8);
if (data.readInt32BE(0) !== 9994 || data.readInt32LE(32) !== 5 || data.readInt32BE(24) * 2 !== data.length) {
  throw new Error('Expected a complete Polygon shapefile');
}

for (let record = 100; record < data.length;) {
  const start = record + 8;
  record = start + data.readInt32BE(record + 4) * 2;
  const rings = data.readInt32LE(start + 36);
  const count = data.readInt32LE(start + 40);
  const coords = start + 44 + rings * 4;
  const crossings = new Map();
  for (let ring = 0; ring < rings; ring++) {
    const first = data.readInt32LE(start + 44 + 4 * ring);
    const end = ring + 1 < rings ? data.readInt32LE(start + 48 + 4 * ring) : count;
    let x, y;
    for (let i = first; i < end; i++) {
      const u = (data.readDoubleLE(coords + i * 16) + 180) * width / 360;
      const v = (90 - data.readDoubleLE(coords + i * 16 + 8)) * height / 180;
      if (i > first) {
        for (let row = Math.ceil(Math.min(y, v) - 0.5); row + 0.5 < Math.max(y, v); row++) {
          if (!crossings.has(row)) crossings.set(row, []);
          crossings.get(row).push(x + (row + 0.5 - y) * (u - x) / (v - y));
        }
      }
      x = u;
      y = v;
    }
  }
  for (const [row, edges] of crossings) {
    edges.sort((a, b) => a - b);
    if (edges.length % 2) throw new Error('Open land polygon');
    for (let i = 0; i < edges.length; i += 2) {
      for (let col = Math.ceil(edges[i] - 0.5); col + 0.5 < edges[i + 1]; col++) {
        const bit = row * width + col;
        land[bit >> 3] |= 1 << (bit & 7);
      }
    }
  }
}

writeFileSync(new URL('../entry/src/main/resources/rawfile/land.bin', import.meta.url), land);
