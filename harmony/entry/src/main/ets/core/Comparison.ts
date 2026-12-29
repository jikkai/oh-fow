import type { IPoint } from './Fog';
import { blockArea, coordinate, origin, WORLD } from './Fog';

export type Bitmap = Map<number, Uint8Array>;
export type MapPhase = '之前' | '差异' | '之后';
export type ChangeFilter = '全部' | '新增' | '减少';

export interface IComparison {
  start: Bitmap;
  end: Bitmap;
  union: Bitmap;
  gain: Bitmap;
  loss: Bitmap;
  added: number;
  removed: number;
}

export interface IView {
  target: IPoint;
  zoom: number;
}

export interface IMapDelta {
  changed: ArrayBuffer;
  missing: ArrayBuffer;
  added: number;
  removed: number;
}

// Only visit the native comparator's changed records. A block present on
// one side only can share its bitmap, including when a drawing was erased.
export function comparison(base: Bitmap, delta: IMapDelta, reverse: boolean): IComparison {
  const incoming = new Map(base);
  const union = new Map(base);
  const gain: Bitmap = new Map();
  const loss: Bitmap = new Map();
  const keys = new DataView(delta.changed);
  for (let i = 0; i < delta.changed.byteLength; i += 516) {
    const key = keys.getUint32(i, true);
    const next = new Uint8Array(delta.changed, i + 4, 512);
    const old = base.get(key);
    incoming.set(key, next);
    if (!old) {
      gain.set(key, next);
      union.set(key, next);
      continue;
    }
    const plus = new Uint8Array(512);
    const minus = new Uint8Array(512);
    const combined = new Uint8Array(512);
    let added = 0;
    let removed = 0;
    for (let j = 0; j < 512; j++) {
      plus[j] = next[j] & ~old[j];
      minus[j] = old[j] & ~next[j];
      combined[j] = old[j] | next[j];
      added |= plus[j];
      removed |= minus[j];
    }
    if (added) gain.set(key, plus);
    if (removed) loss.set(key, minus);
    union.set(key, added ? (removed ? combined : next) : old);
  }
  new Uint32Array(delta.missing).forEach((key: number) => {
    incoming.delete(key);
    loss.set(key, base.get(key)!);
  });
  return reverse ? { start: incoming, end: base, union, gain: loss, loss: gain, added: delta.removed, removed: delta.added } :
    { start: base, end: incoming, union, gain, loss, added: delta.added, removed: delta.removed };
}

export function changeView(data: IComparison, filter: ChangeFilter): IView | undefined {
  const layers: Bitmap[] = [];
  if (filter !== '减少' && data.gain.size) layers.push(data.gain);
  if (filter !== '新增' && data.loss.size) layers.push(data.loss);
  return blockView(layers.length ? layers : [data.union]);
}

// Exclude the largest empty longitudinal gap to keep both sides of the
// date line together when framing a library or a snapshot comparison.
export function blockView(layers: Bitmap[]): IView | undefined {
  const columns = new Set<number>();
  let low = WORLD;
  let high = 0;
  for (const blocks of layers) {
    for (const key of blocks.keys()) {
      const cell = origin(key);
      low = Math.min(low, cell.y);
      high = Math.max(high, cell.y + 64);
      columns.add(cell.x);
    }
  }
  if (!columns.size) return undefined;
  const span = longitudeSpan(columns);
  const width = span.width + 64;
  const zoom = Math.log2(WORLD / Math.max(width, high - low)) - 0.4;
  return { target: coordinate((span.west + width / 2) % WORLD, (high + low) / 2), zoom: Math.max(2, Math.min(16, zoom)) };
}

interface ILongitudeSpan {
  west: number;
  width: number;
}

function longitudeSpan(columns: Set<number>): ILongitudeSpan {
  const xs = Array.from(columns).sort((a, b) => a - b);
  let west = xs[0];
  let gap = west + WORLD - xs[xs.length - 1];
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] - xs[i - 1] > gap) {
      gap = xs[i] - xs[i - 1];
      west = xs[i];
    }
  }
  return { west, width: WORLD - gap };
}

// A short walk can occupy a single corner of a 64x64 block. Frame the
// actual cleared cells, preserving their Mercator scale across the date line.
export class SessionFrame {
  readonly footprint: Bitmap;
  private target?: IPoint;
  private columns = 0;
  private rows = 0;

  constructor(footprint: Bitmap) {
    this.footprint = footprint;
    let north = WORLD;
    let south = 0;
    const xs = new Set<number>();
    const include = (y: number, left: number, right: number): void => {
      north = Math.min(y, north);
      south = Math.max(y, south);
      xs.add(left);
      xs.add(right);
    };
    footprint.forEach((bits, key) => blockArea(key, bits, include));
    if (!xs.size) return;
    const span = longitudeSpan(xs);
    // reveal() centres the cell on the rounded coordinate, not x + 0.5.
    this.target = coordinate((span.west + span.width / 2) % WORLD, (north + south) / 2);
    this.columns = span.width;
    this.rows = south - north;
  }

  view(width: number = 320, height: number = 208): IView | undefined {
    if (!this.target) return undefined;
    // Leave room for the rounded brush ends and map controls. Zoom 19
    // keeps a single cell large enough to see against nearby buildings.
    const scale = Math.min(width / (this.columns + 3), height / (this.rows + 3));
    const zoom = Math.log2(WORLD * scale * 0.75 / 256);
    return { target: this.target, zoom: Math.max(2, Math.min(19, zoom)) };
  }
}
