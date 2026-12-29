import { readFileSync, writeFileSync } from 'node:fs';

// Orthographic view of the existing Natural Earth mask. Build once so the
// launcher never needs the full mask, a canvas or any location data.
const resources = new URL('../entry/src/main/resources/', import.meta.url);
const mask = readFileSync(new URL('rawfile/land.bin', resources));
const width = 2048;
if (mask.length !== width * width / 16) throw new Error('Invalid land mask');

const rad = Math.PI / 180;
const tilt = 28 * rad;
const rows = [];
for (let lat = -87; lat < 90; lat += 3) {
  const radius = Math.cos(lat * rad);
  const count = Math.round(120 * radius);
  let line = '';
  for (let i = 0; i < count; i++) {
    const lon = 360 * i / count - 180;
    const bit = Math.floor((90 - lat) * width / 360) * width + Math.floor((lon + 180) * width / 360);
    if (!(mask[bit >> 3] & (1 << (bit & 7)))) continue;
    const angle = (lon - 92) * rad;
    const z = radius * Math.cos(angle);
    const north = Math.sin(lat * rad);
    if (north * Math.sin(tilt) + z * Math.cos(tilt) <= 0) continue;
    const x = radius * Math.sin(angle);
    const y = z * Math.sin(tilt) - north * Math.cos(tilt);
    line += 'M' + Math.round(256 + 250 * x) + ' ' + Math.round(256 + 250 * y) + 'h1';
  }
  if (line) rows.push(line);
}
if (!rows.length) throw new Error('Empty land mask');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <circle cx="256" cy="256" r="251" fill="#4593ef" fill-opacity=".09"/>
  <path stroke="#4593ef" stroke-width="7" stroke-linecap="round" fill="none" d="
    ${rows.join('\n    ')}"/>
</svg>
`;
writeFileSync(new URL('base/media/widget_globe.svg', resources), svg);
