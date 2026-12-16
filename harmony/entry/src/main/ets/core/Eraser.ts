import type { ICell } from './Fog';
import { blockArea, keyAt, WORLD } from './Fog';
import { FogEdit } from './FogEdit';

export interface IGrid {
  left: number;
  top: number;
  step: number;
}

// The renderer draws each explored bit at integer world coordinates. Use the
// same half-cell boundaries for displaying the grid and hit testing.
export function gridCell(grid: IGrid, x: number, y: number): ICell {
  return { x: (Math.round(grid.left + x / grid.step) + WORLD) % WORLD, y: Math.round(grid.top + y / grid.step) };
}

export class Eraser extends FogEdit<undefined> {
  get removed(): number { return this.area; }

  occupied(x: number, y: number, original: boolean = false): boolean {
    if (y < 0 || y >= WORLD) return false;
    const bits = (original ? this.source : this.blocks).get(keyAt((x + WORLD) % WORLD, y));
    return !!bits && !!(bits[(y & 63) * 8 + ((x & 63) >> 3)] & (128 >> (x & 7)));
  }

  eraseCell(cell: ICell): boolean {
    if (!Number.isInteger(cell.x) || !Number.isInteger(cell.y) || cell.x < 0 || cell.x >= WORLD ||
      !this.occupied(cell.x, cell.y)) return false;
    // Center exactly on the requested bit. The radius never reaches its neighbours.
    return this.stroke([cell], 0.5);
  }

  stroke(points: ICell[], radius: number): boolean {
    if (!points.length) return false;
    if (!Number.isFinite(radius) || radius <= 0 || radius > 32) throw new Error('请放大地图后再擦除。');
    const after = new Map<number, Uint8Array>();
    let budget = 4000000;
    const dab = (cx: number, cy: number): void => {
      const first = Math.max(0, Math.ceil(cy - radius));
      const last = Math.min(WORLD - 1, Math.floor(cy + radius));
      for (let y = first; y <= last; y++) {
        const w = Math.sqrt(Math.max(0, radius * radius - (y - cy) ** 2));
        for (let u = Math.ceil(cx - w); u <= cx + w; u++) {
          if (--budget < 0) throw new Error('这一笔过长，请分段擦除。');
          const x = (u + WORLD) % WORLD;
          const key = keyAt(x, y);
          const current = this.blocks.get(key);
          if (!current) continue;
          const at = (y & 63) * 8 + ((x & 63) >> 3);
          const bit = 128 >> (x & 7);
          if (!(current[at] & bit)) continue;
          let bits = after.get(key);
          if (!bits) {
            bits = current.slice();
            after.set(key, bits);
          }
          bits[at] &= ~bit;
        }
      }
    };
    let previous: ICell | undefined;
    for (const p of points) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < 0 || p.x >= WORLD || p.y < 0 || p.y >= WORLD) {
        throw new Error('擦除范围超出地图。');
      }
      if (previous) {
        let dx = p.x - previous.x;
        if (dx > WORLD / 2) dx -= WORLD;
        if (dx < -WORLD / 2) dx += WORLD;
        const dy = p.y - previous.y;
        const steps = Math.ceil(Math.hypot(dx, dy) / Math.max(0.5, radius / 2));
        if (steps > 4096) throw new Error('地图视野已变化，请重新擦除。');
        for (let k = 1; k <= steps; k++) dab(previous.x + dx * k / steps, previous.y + dy * k / steps);
      } else {
        dab(p.x, p.y);
      }
      previous = p;
    }
    if (!after.size) return false;
    let area = 0;
    after.forEach((bits, id) => {
      area += blockArea(id, this.blocks.get(id)!) - blockArea(id, bits);
      if (!bits.some(b => b !== 0)) after.set(id, new Uint8Array(0));
    });
    this.append(after, area, undefined);
    return true;
  }
}
