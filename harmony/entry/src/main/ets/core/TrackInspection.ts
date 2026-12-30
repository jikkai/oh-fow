import type { ICell, IPoint } from './Fog';
import { coordinate, distance, keyAt, origin, WORLD } from './Fog';

export interface IFinding {
  point: IPoint;
  count: number;
  length: number;
}

function occupied(blocks: Map<number, Uint8Array>, x: number, y: number): boolean {
  if (y < 0 || y >= WORLD) return false;
  const col = (x + WORLD) % WORLD;
  const bits = blocks.get(keyAt(col, y));
  return !!bits && !!(bits[(y & 63) * 8 + ((col & 63) >> 3)] & (128 >> (col & 7)));
}

// Only the topmost, then leftmost cell can report a component. Keep unwrapped
// x coordinates locally so neighboring blocks across 180° are still connected.
function fragment(blocks: Map<number, Uint8Array>, x: number, y: number): number {
  const cells: ICell[] = [{ x, y }];
  let left = x;
  let right = x;
  let bottom = y;
  for (let i = 0; i < cells.length; i++) {
    const point = cells[i];
    for (let row = point.y - 1; row <= point.y + 1; row++) {
      for (let col = point.x - 1; col <= point.x + 1; col++) {
        if (!occupied(blocks, col, row)) continue;
        if (row < y || (row === y && col < x)) return 0;
        if (cells.some(cell => cell.x === col && cell.y === row)) continue;
        if (cells.length === 6) return 0;
        cells.push({ x: col, y: row });
        left = Math.min(left, col);
        right = Math.max(right, col);
        bottom = Math.max(bottom, row);
      }
    }
  }
  // Ignore short gaps and points close to a larger track.
  for (let row = y - 5; row <= bottom + 5; row++) {
    for (let col = left - 5; col <= right + 5; col++) {
      if (occupied(blocks, col, row) && !cells.some(cell => cell.x === col && cell.y === row)) return 0;
    }
  }
  return cells.length;
}

// Follow an unbranched, one-cell-wide tail. A long ruler-straight tail can
// be a real journey, so the result is only a location to review.
function straightTail(blocks: Map<number, Uint8Array>, x: number, y: number): number {
  let col = x;
  let row = y;
  let lastX = x;
  let lastY = y;
  const path: ICell[] = [];
  const start = coordinate(x, y);
  const step = distance(start, coordinate(x, y + 1));
  for (let i = 0; i < 1400; i++) {
    let nextX = col;
    let nextY = row;
    let found = false;
    for (let c = col - 1; c <= col + 1; c++) {
      for (let r = row - 1; r <= row + 1; r++) {
        if ((c === col && r === row) || (c === lastX && r === lastY) || !occupied(blocks, c, r)) continue;
        if (found) return 0;
        found = true;
        nextX = c;
        nextY = r;
      }
    }
    if (!found) return 0;
    lastX = col;
    lastY = row;
    col = nextX;
    row = nextY;
    const dx = col - x;
    const dy = row - y;
    const span = Math.hypot(dx, dy);
    path.push({ x: dx, y: dy });
    if (i > 16 && span < i * 0.9) return 0;
    if (span * step >= 1000 || (i > 16 && i % 32 === 0)) {
      if (path.some(p => Math.abs(p.x * dy - p.y * dx) > 1.5 * span)) return 0;
      const meters = distance(start, coordinate(col, row));
      if (meters >= 1000) return meters;
    }
  }
  return 0;
}

export async function inspectTracks(blocks: Map<number, Uint8Array>, active: () => boolean): Promise<IFinding[]> {
  const results: IFinding[] = [];
  let frame = Date.now();
  for (const entry of blocks) {
    const corner = origin(entry[0]);
    const bits = entry[1];
    for (let j = 0; j < bits.length; j++) {
      if (j % 64 === 0) {
        if (Date.now() - frame >= 8) {
          await new Promise<void>(resolve => { setTimeout(resolve, 0); });
          frame = Date.now();
        }
        if (!active()) return [];
      }
      if (!bits[j]) continue;
      const y = corner.y + (j >> 3);
      for (let bit = 0; bit < 8; bit++) {
        if (!(bits[j] & (128 >> bit))) continue;
        const x = corner.x + (j & 7) * 8 + bit;
        let neighbors = 0;
        let first = true;
        for (let r = y - 1; r <= y + 1; r++) {
          for (let c = x - 1; c <= x + 1; c++) {
            if ((c !== x || r !== y) && occupied(blocks, c, r)) {
              neighbors++;
              if (r < y || (r === y && c < x)) first = false;
            }
          }
        }
        const count = first ? fragment(blocks, x, y) : 0;
        const length = !count && neighbors === 1 ? straightTail(blocks, x, y) : 0;
        if (count || length) results.push({ point: coordinate(x, y), count, length });
        if (results.length === 30) return results;
      }
    }
  }
  return results;
}
