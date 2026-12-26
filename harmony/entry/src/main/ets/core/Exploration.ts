import type { ICell, IPoint } from './Fog';
import type { Locale } from './Localizer';
import { blockArea, coordinate } from './Fog';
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
  area = 0;
  private count = 0;
  private delta = new Uint8Array(512);
  private north: ICell = { x: 0, y: Infinity };
  private south: ICell = { x: 0, y: -Infinity };
  private west: ICell = { x: Infinity, y: 0 };
  private east: ICell = { x: -Infinity, y: 0 };

  constructor(blocks: Map<number, Uint8Array>) {
    blocks.forEach((bits, key) => this.include(key, bits));
  }

  private visit = (y: number, left: number, right: number, count: number): void => {
    this.count += count;
    if (left < this.west.x || (left === this.west.x && y < this.west.y)) this.west = { x: left, y };
    if (right > this.east.x || (right === this.east.x && y < this.east.y)) this.east = { x: right, y };
    if (y < this.north.y || (y === this.north.y && left < this.north.x)) this.north = { x: left, y };
    if (y > this.south.y || (y === this.south.y && left < this.south.x)) this.south = { x: left, y };
  };

  // Recording, drawing and merges only add bits. An erasure can move any
  // extreme inward, so discard this index on the first removed bit.
  include(key: number, bits: Uint8Array, before?: Uint8Array): boolean {
    if (!bits.length) return false;
    let added = bits;
    if (before) {
      added = this.delta;
      for (let i = 0; i < bits.length; i++) {
        if (before[i] & ~bits[i]) return false;
        added[i] = bits[i] & ~before[i];
      }
    }
    this.area += blockArea(key, added, this.visit);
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
