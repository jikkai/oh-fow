import type { ICell, IPoint } from './Fog';
import type { Locale } from './Localizer';
import { bitCount, coordinate, origin } from './Fog';
import { numberText } from './Numbers';

export interface IBounds {
  north: IPoint;
  south: IPoint;
  west: IPoint;
  east: IPoint;
}

export interface IExploration {
  count: number;
  bounds?: IBounds;
}

// Keep both coordinates of each visited cell. Ties must resolve to the same
// place after SQLite reloads the blocks in a different order.
export class Exploration {
  private count = 0;
  private north: ICell = { x: 0, y: Infinity };
  private south: ICell = { x: 0, y: -Infinity };
  private west: ICell = { x: Infinity, y: 0 };
  private east: ICell = { x: -Infinity, y: 0 };

  constructor(blocks: Map<number, Uint8Array>) {
    blocks.forEach((bits, key) => this.include(key, bits));
  }

  // Recording, drawing and merges only add bits. An erasure can move any
  // extreme inward, so discard this index on the first removed bit.
  include(key: number, bits: Uint8Array, before?: Uint8Array): boolean {
    if (!bits.length) return false;
    const start = origin(key);
    for (let i = 0; i < bits.length; i++) {
      const old = before ? before[i] : 0;
      if (old & ~bits[i]) return false;
      const byte = bits[i] & ~old;
      if (!byte) continue;
      this.count += bitCount(byte);
      const y = start.y + (i >> 3);
      const x = start.x + (i & 7) * 8;
      const left = x + Math.clz32(byte) - 24;
      const right = x + Math.clz32(byte & -byte) - 24;
      if (left < this.west.x || (left === this.west.x && y < this.west.y)) this.west = { x: left, y };
      if (right > this.east.x || (right === this.east.x && y < this.east.y)) this.east = { x: right, y };
      if (y < this.north.y || (y === this.north.y && left < this.north.x)) this.north = { x: left, y };
      if (y > this.south.y || (y === this.south.y && left < this.south.x)) this.south = { x: left, y };
    }
    return true;
  }

  summary(): IExploration {
    if (!this.count) return { count: 0 };
    // reveal() rounds to the nearest integer. Adding half a cell here
    // would put the camera on the boundary of the adjacent cell.
    return { count: this.count, bounds: {
      north: coordinate(this.north.x, this.north.y), south: coordinate(this.south.x, this.south.y),
      west: coordinate(this.west.x, this.west.y), east: coordinate(this.east.x, this.east.y)
    } };
  }
}

export function coordinateText(point: IPoint, latitude: boolean, locale: Locale): string {
  const value = latitude ? point.latitude : point.longitude;
  const direction = latitude ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : locale === 'de' ? 'O' : 'E');
  return numberText(Math.abs(value), locale, 6) + '° ' + direction;
}
