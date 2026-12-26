import { keyAt, WORLD } from './Fog';

export interface IStyle {
  white: boolean;
  heavy: boolean;
  width: number;
}

const SIZE = 512;

// The middle step preserves the normal and dense fog presets. Only the
// uncleared portion changes opacity, independently of gold and history tints.
export function fogAlpha(heavy: boolean, transparency: number = 2): number {
  return (heavy ? [248, 236, 224, 164, 100] : [224, 196, 168, 112, 64])[transparency];
}

// The store adds keys or replaces the entire map. Committed bitmaps are immutable.
// Bucket by the zoom-9 tile so a country view does not scan the whole archive per tile.
interface IIndex {
  count: number;
  regions: Map<number, number[]>;
}
const indices = new WeakMap<Map<number, Uint8Array>, IIndex>();
const summaries = new WeakMap<Uint8Array, Uint8Array>();

// Undo followed by drawing elsewhere can replace keys without changing
// the total number of blocks between overview renders.
export function invalidateIndex(blocks: Map<number, Uint8Array>): void {
  indices.delete(blocks);
}

function indexOfBlocks(blocks: Map<number, Uint8Array>): IIndex {
  const cached = indices.get(blocks);
  if (cached && cached.count === blocks.size) return cached;
  const regions = new Map<number, number[]>();
  for (const key of blocks.keys()) {
    const tile = Math.floor(key / 16384);
    let group = regions.get(tile);
    if (!group) {
      group = [];
      regions.set(tile, group);
    }
    group.push(key);
  }
  const index = { count: blocks.size, regions };
  indices.set(blocks, index);
  return index;
}

// One occupancy bit per 8 × 8 cells. At zoom levels 9–10 the whole block
// occupies just 4–8 tile pixels.
function summary(bytes: Uint8Array): Uint8Array {
  const cached = summaries.get(bytes);
  if (cached) return cached;
  const rows = new Uint8Array(8);
  for (let i = 0; i < 512; i++) {
    if (bytes[i]) rows[i >> 6] |= 1 << (i & 7);
  }
  summaries.set(bytes, rows);
  return rows;
}

export interface ITileBounds {
  left: number;
  top: number;
  span: number;
  pad: number;
}

export function touchesTile(bounds: ITileBounds, x: number, y: number): boolean {
  const minX = bounds.left - bounds.pad - 64;
  const maxX = bounds.left + bounds.span + bounds.pad;
  const overlap = (pos: number): boolean => pos >= minX && pos <= maxX;
  return y + 64 >= bounds.top - bounds.pad && y <= bounds.top + bounds.span + bounds.pad &&
    (overlap(x) || overlap(x + WORLD) || overlap(x - WORLD));
}

export interface ITile extends ITileBounds {
  white: boolean;
  alpha: number;
  radius: number;
  zoom: number;
  origins: Int32Array;
  pixels: Uint8Array;
  recentOrigins: Int32Array;
  recentPixels: Uint8Array;
  comparing: boolean;
  lostOrigins: Int32Array;
  lostPixels: Uint8Array;
}

// Limit worker transfers to the visible blocks and the required level of detail.
// The storage buffers must stay attached as recording continues on the UI thread.
export function prepareTile(blocks: Map<number, Uint8Array>, x: number, y: number, zoom: number,
  shiftX: number, shiftY: number, style: IStyle, alpha: number = fogAlpha(style.heavy)): ITile {
  const span = WORLD / 2 ** zoom;
  const scale = SIZE / span;
  const left = x * span - shiftX;
  const top = y * span - shiftY;
  // Keep nearby parallel streets distinct at city scale, even on high-density displays.
  const radius = Math.max([0.86, 1.21, 1.95][style.width], [0.56, 0.78, 1.24][style.width] * scale);
  const pad = (radius + 1) / scale + (zoom >= 14 ? 1 : 0);
  const coords: number[] = [];
  const rows: Uint8Array[] = [];
  const visit = (bytes: Uint8Array, bx: number, by: number): void => {
    if (bx + 64 < left - pad || bx > left + span + pad || by + 64 < top - pad || by > top + span + pad) return;
    coords.push(bx, by);
    if (zoom > 8) rows.push(zoom <= 10 ? summary(bytes) : bytes);
  };
  if (zoom >= 11) {
    for (let gy = Math.max(0, Math.floor((top - pad) / 64) * 64); gy <= top + span + pad && gy < WORLD; gy += 64) {
      for (let gx = Math.floor((left - pad) / 64) * 64; gx <= left + span + pad; gx += 64) {
        const bytes = blocks.get(keyAt((gx + WORLD) % WORLD, gy));
        if (bytes) visit(bytes, gx, gy);
      }
    }
  } else {
    indexOfBlocks(blocks).regions.forEach((keys, id) => {
      const tx = (id % 512) * 8192;
      const ty = (id >> 9) * 8192;
      if (ty + 8192 < top - pad || ty > top + span + pad) return;
      const region = (x: number) => {
        if (x + 8192 < left - pad || x > left + span + pad) return;
        for (const key of keys) {
          visit(blocks.get(key)!, x + (key % 128) * 64, ty + ((key >> 7) & 127) * 64);
        }
      };
      region(tx);
      if (left < pad) region(tx - WORLD);
      if (left + span + pad >= WORLD) region(tx + WORLD);
    });
  }
  const stride = zoom <= 10 ? 8 : 512;
  const pixels = new Uint8Array(rows.length * stride);
  for (let i = 0; i < rows.length; i++) pixels.set(rows[i], i * stride);
  return { white: style.white, alpha, left, top, radius, zoom, span, pad,
    origins: new Int32Array(coords), pixels, recentOrigins: new Int32Array(0), recentPixels: new Uint8Array(0),
    comparing: false, lostOrigins: new Int32Array(0), lostPixels: new Uint8Array(0) };
}
