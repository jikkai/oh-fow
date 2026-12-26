import type { IPoint } from './Fog';
import { coordinate, origin } from './Fog';

export const COLUMNS = 116;
export const ROWS = 58;
const LAND_WIDTH = 2048;
export const MIN_LAND_SPAN = 2;

export interface IDotMap {
  frame: IFrame;
  land: Uint8Array;
  visits: Uint32Array;
}

export interface IAtlas {
  global: IDotMap;
  local?: IDotMap;
}

interface IFrame {
  west: number;
  north: number;
  width: number;
  height: number;
}

const globe: IFrame = { west: -180, north: 90, width: 360, height: 180 };

// Keep the smallest arc containing the explored longitudes. A journey across
// the date line should fit in a local view, not stretch across an empty world.
function fit(longitudes: Set<number>, low: number, high: number): IFrame {
  const xs = Array.from(longitudes).sort((a, b) => a - b);
  if (!xs.length) return globe;
  let west = xs[0];
  let gap = west + 360 - xs[xs.length - 1];
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] - xs[i - 1] > gap) {
      gap = xs[i] - xs[i - 1];
      west = xs[i];
    }
  }
  const middle = (low + high) / 2;
  const ratio = COLUMNS / ROWS / Math.cos(middle * Math.PI / 180);
  const width = Math.max(0.002, (360 - gap) * 1.18, (high - low) * ratio * 1.22);
  if (width >= 360) return globe;
  const height = width / ratio;
  const north = Math.min(90, Math.max(-90 + height, middle + height / 2));
  return { west: west + (360 - gap - width) / 2, north, width, height };
}

// Preserve nearby streets in small libraries without expanding a large
// archive into millions of coordinates on the UI thread.
function detailedAtlas(blockCount: number, cells: number): boolean {
  return blockCount <= 512 && cells <= 65536;
}

export interface IAtlasInput {
  keys: Uint32Array;
  cells: number;
  bits?: Uint8Array;
}

// TaskPool may take ownership of the buffers. Never send the live bitmaps.
// At overview resolution only block centres matter, even for a local view.
export function prepareAtlas(blocks: Map<number, Uint8Array>, cells: number): IAtlasInput {
  const keys = new Uint32Array(blocks.size);
  const bits = detailedAtlas(blocks.size, cells) ? new Uint8Array(blocks.size * 512) : undefined;
  let index = 0;
  blocks.forEach((block, key) => {
    keys[index] = key;
    if (bits) bits.set(block, index * 512);
    index++;
  });
  return { keys, cells, bits };
}

export function atlas(input: IAtlasInput, mask: Uint8Array): IAtlas {
  const longitudes = new Set<number>();
  const bits = input.bits;
  // A world dot measures occupied blocks, even if we can resolve streets locally.
  const overview = new Float64Array(input.keys.length * 2);
  const coordinates = bits ? new Float64Array(input.cells * 2) : overview;
  let low = 90;
  let high = -90;
  let n = 0;
  const visit = (p: IPoint): void => {
    longitudes.add(p.longitude);
    low = Math.min(low, p.latitude);
    high = Math.max(high, p.latitude);
    coordinates[n++] = p.longitude;
    coordinates[n++] = p.latitude;
  };
  for (let index = 0; index < input.keys.length; index++) {
    const start = origin(input.keys[index]);
    const center = coordinate(start.x + 32, start.y + 32);
    if (!bits) {
      visit(center);
      continue;
    }
    overview[index * 2] = center.longitude;
    overview[index * 2 + 1] = center.latitude;
    for (let i = 0; i < 512; i++) {
      for (let byte = bits[index * 512 + i]; byte; byte &= byte - 1) {
        visit(coordinate(start.x + (i & 7) * 8 + Math.clz32(byte & -byte) - 24, start.y + (i >> 3)));
      }
    }
  }
  const local = fit(longitudes, low, high);
  return {
    global: dotMap(overview, mask, globe),
    local: local === globe ? undefined : dotMap(coordinates, mask, local)
  };
}

function dotMap(coordinates: Float64Array, mask: Uint8Array, frame: IFrame): IDotMap {
  const land = new Uint8Array(COLUMNS * ROWS);
  const visits = new Uint32Array(COLUMNS * ROWS);
  // The offline mask cannot resolve street-level coastlines.
  for (let row = 0; mask.length && frame.width >= MIN_LAND_SPAN && row < ROWS; row++) {
    const lat = frame.north - (row + 0.5) * frame.height / ROWS;
    const y = Math.floor((90 - lat) * LAND_WIDTH / 360);
    for (let col = 0; col < COLUMNS; col++) {
      const lon = frame.west + (col + 0.5) * frame.width / COLUMNS;
      const x = Math.floor(((lon + 540) % 360) * LAND_WIDTH / 360);
      const bit = y * LAND_WIDTH + x;
      land[row * COLUMNS + col] = (mask[bit >> 3] >> (bit & 7)) & 1;
    }
  }
  for (let i = 0; i < coordinates.length; i += 2) {
    const col = Math.floor(((coordinates[i] - frame.west + 720) % 360) * COLUMNS / frame.width);
    const row = Math.floor((frame.north - coordinates[i + 1]) * ROWS / frame.height);
    visits[row * COLUMNS + col]++;
  }
  return { frame, land, visits };
}

export interface IDotPositions {
  x: Float32Array;
  y: Float32Array;
  spacing: number;
}

// Move the regional dots out from their geographic positions on the globe.
// The outgoing grid moves around the same focal point, leaving the viewport
// as the finer grid takes over. Positions are in grid units, independent of vp.
export function dotPositions(region: IDotMap, progress: number, detail: boolean): IDotPositions {
  const frame = region.frame;
  const x = new Float32Array(COLUMNS);
  const y = new Float32Array(ROWS);
  const spanX = frame.width / 360;
  const spanY = frame.height / 180;
  const left = (frame.west + 180) / 360;
  const top = (90 - frame.north) / 180;
  const cx = (left + spanX / 2 + 1) % 1;
  const cy = top + spanY / 2;
  for (let i = 0; i < COLUMNS; i++) {
    const u = (i + 0.5) / COLUMNS;
    const from = detail ? (left + spanX * u + 1) % 1 : u;
    const to = detail ? u : 0.5 + (u - cx) * Math.min(3, 1 / spanX);
    x[i] = COLUMNS * (from + (to - from) * progress);
  }
  for (let i = 0; i < ROWS; i++) {
    const v = (i + 0.5) / ROWS;
    const from = detail ? top + spanY * v : v;
    const to = detail ? v : 0.5 + (v - cy) * Math.min(3, 1 / spanY);
    y[i] = ROWS * (from + (to - from) * progress);
  }
  // Bound the radius by the tighter axis while the local grid is compressed.
  const spacing = detail ? progress + Math.min(spanX, spanY) * (1 - progress) : 1;
  return { x, y, spacing };
}
