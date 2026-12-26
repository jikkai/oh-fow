import type { Locale } from './Localizer';
import { percentText } from './Numbers';

export interface IPoint {
  latitude: number;
  longitude: number;
}
export interface IFix extends IPoint {
  time: number;
  accuracy: number;
  source?: string;
  course?: number;
  speed?: number;
  altitude?: number;
}
export interface ICell {
  x: number;
  y: number;
}
export interface IDelta {
  changed: Map<number, Uint8Array>;
  area: number;
}
export interface IPreview {
  added: number;
  removed: number;
  incomingArea: number;
}

// Each key addresses a 64 × 64 bitmap within a zoom-9 FWSS tile.
export const WORLD = 512 * 8192;
const RADIUS = 6371008.8;
const RAD = Math.PI / 180;
export const LIMIT = 85.05112878;
export const GLOBAL_AREA = 4 * Math.PI * RADIUS * RADIUS * Math.sin(LIMIT * RAD);
const COUNTS = new Uint8Array(256);
for (let i = 1; i < 256; i++) COUNTS[i] = COUNTS[i >> 1] + (i & 1);

export function keyAt(x: number, y: number): number {
  return ((y >> 13) * 512 + (x >> 13)) * 16384 + ((y >> 6) & 127) * 128 + ((x >> 6) & 127);
}

export function origin(key: number): ICell {
  const tile = Math.floor(key / 16384);
  return { x: (tile % 512) * 8192 + (key % 128) * 64, y: (tile >> 9) * 8192 + ((key >> 7) & 127) * 64 };
}

export function project(p: IPoint): ICell {
  return {
    x: ((p.longitude + 180) / 360) * WORLD,
    y: WORLD * (1 - Math.asinh(Math.tan(p.latitude * RAD)) / Math.PI) / 2
  };
}

export function coordinate(x: number, y: number): IPoint {
  return { longitude: x * 360 / WORLD - 180, latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / WORLD))) / RAD };
}

// Neighbouring blocks reuse up to 64 latitudes. Match the exact row
// before reusing its area, including when a track crosses a block boundary.
const cachedRows = new Int32Array(64).fill(-1);
const rowAreas = new Float64Array(64);

function cellArea(y: number): number {
  const row = y & 63;
  if (cachedRows[row] !== y) {
    const angle = Math.PI * (1 - 2 * y / WORLD);
    const step = 2 * Math.PI / WORLD;
    rowAreas[row] = RADIUS * RADIUS * step * (Math.tanh(angle) - Math.tanh(angle - step));
    cachedRows[row] = y;
  }
  return rowAreas[row];
}

export function blockArea(key: number, bytes: Uint8Array,
  visit?: (y: number, left: number, right: number, count: number) => void): number {
  let area = 0;
  if (!bytes.length) return 0;
  const start = origin(key);
  // A row is 64 cells, with the westernmost cell in the high bit.
  const rows = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let row = 0; row < 64; row++) {
    const offset = row * 8;
    const first = rows.getUint32(offset);
    const last = rows.getUint32(offset + 4);
    if (!(first | last)) continue;
    let count = 0;
    for (let i = offset; i < offset + 8; i++) count += COUNTS[bytes[i]];
    area += count * cellArea(start.y + row);
    if (visit) {
      const left = first ? Math.clz32(first) : 32 + Math.clz32(last);
      const right = last ? 32 + Math.clz32(last & -last) : Math.clz32(first & -first);
      visit(start.y + row, start.x + left, start.x + right, count);
    }
  }
  return area;
}

export function explored(blocks: Map<number, Uint8Array>): number {
  let area = 0;
  blocks.forEach((bytes, key) => { area += blockArea(key, bytes); });
  return area;
}

// Return only changed blocks so a short GPX import need not rewrite the whole archive.
export function mergeChanges(local: Map<number, Uint8Array>, incoming: Map<number, Uint8Array>): Map<number, Uint8Array> {
  const changed = new Map<number, Uint8Array>();
  incoming.forEach((bytes, key) => {
    const before = local.get(key);
    if (before === bytes) return; // Local snapshots share unchanged, immutable bitmaps.
    if (!before) {
      changed.set(key, bytes);
      return;
    }
    let bits: Uint8Array | undefined;
    for (let i = 0; i < 512; i++) {
      if (!(bytes[i] & ~before[i])) continue;
      if (!bits) bits = before.slice();
      bits[i] |= bytes[i];
    }
    if (bits) changed.set(key, bits);
  });
  return changed;
}

export function preview(local: Map<number, Uint8Array>, incoming: Map<number, Uint8Array>): IPreview {
  const incomingArea = explored(incoming);
  if (!local.size) return { added: incomingArea, removed: 0, incomingArea };
  let added = 0;
  incoming.forEach((bytes, key) => {
    const before = local.get(key);
    if (!before) {
      added += blockArea(key, bytes);
      return;
    }
    const difference = new Uint8Array(512);
    for (let i = 0; i < 512; i++) difference[i] = bytes[i] & ~before[i];
    added += blockArea(key, difference);
  });
  const removed = Math.max(0, explored(local) + added - incomingArea);
  return { added, removed: removed < 0.001 ? 0 : removed, incomingArea };
}

export function distance(a: IPoint, b: IPoint): number {
  const dy = Math.sin((a.latitude - b.latitude) * RAD / 2);
  const dx = Math.sin((a.longitude - b.longitude) * RAD / 2);
  return 2 * RADIUS * Math.asin(Math.sqrt(dy * dy + Math.cos(a.latitude * RAD) * Math.cos(b.latitude * RAD) * dx * dx));
}

export function reliable(p: IFix, now: number): boolean {
  return Math.abs(p.latitude) <= LIMIT && Math.abs(p.longitude) <= 180 &&
    p.accuracy > 0 && p.accuracy <= 35 && p.time >= now - 15000 && p.time <= now + 2000;
}

export interface IStroke {
  steps: number;
  area: number;
}

// Longitudes wrap at the date line. Never connect different GPX segments.
export function reveal(blocks: Map<number, Uint8Array>, changed: Map<number, Uint8Array>,
  target: ICell, start?: ICell, budget: number = WORLD): IStroke {
  let dx = start ? start.x - target.x : 0;
  if (dx > WORLD / 2) dx -= WORLD;
  if (dx < -WORLD / 2) dx += WORLD;
  const dy = start ? start.y - target.y : 0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  if (steps > budget) throw new Error('轨迹跨度过大，请分成多个 GPX 文件。');
  let area = 0;
  for (let i = 0; i <= steps; i++) {
    const x = (Math.round(target.x + dx * i / steps) + WORLD) % WORLD;
    const y = Math.min(WORLD - 1, Math.max(0, Math.round(target.y + dy * i / steps)));
    const key = keyAt(x, y);
    const byte = (y & 63) * 8 + ((x & 63) >> 3);
    const bit = 128 >> (x & 7);
    const existing = changed.get(key) ?? blocks.get(key);
    if (existing && (existing[byte] & bit)) continue;
    const bitmap = changed.get(key) ?? existing?.slice() ?? new Uint8Array(512);
    bitmap[byte] |= bit;
    changed.set(key, bitmap);
    if (changed.size > 65536) throw new Error('轨迹覆盖过大，请拆分 GPX 文件。');
    area += cellArea(y);
  }
  return { steps, area };
}

export interface ILevel {
  rank: number;
  percent: number;
  remaining: number;
}

export function levelSpan(rank: number): number {
  return (2 * rank + 1) * 4000;
}

export function level(area: number): ILevel {
  const rank = Math.floor(Math.sqrt(area / 4000));
  const start = rank * rank * 4000;
  const span = levelSpan(rank);
  return { rank, percent: (area - start) * 100 / span, remaining: start + span - area };
}

export function formatLevelPercent(percent: number, locale: Locale): string {
  // Don't show the next milestone while the gold ring is still approaching it.
  return percentText(Math.min(percent, Math.floor(percent) + 0.99, 99.99), locale, 2);
}

export function coverageText(area: number, locale: Locale): string {
  if (!area) return percentText(0, locale, 0);
  const percent = area * 100 / GLOBAL_AREA;
  // Even one cell near the Mercator limit must have non-zero coverage.
  const zeros = Math.max(0, Math.ceil(-Math.log10(percent)) - 1);
  return percentText(percent, locale, Math.max(11, Math.min(14, zeros + 6)));
}

export function duration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0')).join(':');
}

// Transport only dedicated buffers to workers. Serializing the Map and its thousands of
// typed-array objects exceeds TaskPool's message limit for large VRSS archives.
export function flatten(blocks: Map<number, Uint8Array>): ArrayBuffer {
  const bytes = new Uint8Array(blocks.size * 516);
  const keys = new DataView(bytes.buffer);
  let offset = 0;
  blocks.forEach((bits, id) => {
    keys.setUint32(offset, id, true);
    bytes.set(bits, offset + 4);
    offset += 516;
  });
  return bytes.buffer;
}

export function expand(buffer: ArrayBuffer, blocks: Map<number, Uint8Array> = new Map()): Map<number, Uint8Array> {
  const keys = new DataView(buffer);
  for (let offset = 0; offset < buffer.byteLength; offset += 516) {
    blocks.set(keys.getUint32(offset, true), new Uint8Array(buffer, offset + 4, 512));
  }
  return blocks;
}
