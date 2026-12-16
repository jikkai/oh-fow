import type { IPoint } from './Fog';
import { coordinate, project, WORLD } from './Fog';

export interface IMistTile {
  key: string;
  x: number;
  y: number;
  zoom: number;
  center: IPoint;
  southwest: IPoint;
  northeast: IPoint;
}

// Rotation and tilt are disabled. Keep one spare row on every edge, including
// across the date line. Two copies of the same translucent mask must never overlap.
export function mistGrid(northwest: IPoint, southeast: IPoint, zoom: number,
  previous: IMistTile[] = []): IMistTile[] {
  const z = Math.max(2, Math.min(19, Math.floor(zoom)));
  const count = 2 ** z;
  const span = WORLD / count;
  const start = project(northwest);
  const end = project(southeast);
  const left = Math.floor(start.x / span) - 1;
  const right = Math.min(left + count - 1, Math.floor(end.x / span) + (end.x < start.x ? count : 0) + 1);
  const top = Math.max(0, Math.floor(start.y / span) - 1);
  const bottom = Math.min(count - 1, Math.floor(end.y / span) + 1);
  // The camera and projection can describe different frames while the map starts.
  if ((right - left + 1) * (bottom - top + 1) > 100 || !Number.isFinite(left + right + top + bottom)) return [];
  const first = previous[0];
  const last = previous[previous.length - 1];
  if (first && first.zoom === z && first.x === (left + count) % count && first.y === top &&
    last.x === (right + count) % count && last.y === bottom) return previous;
  const tiles: IMistTile[] = [];
  for (let y = top; y <= bottom; y++) {
    for (let column = left; column <= right; column++) {
      const x = (column + count) % count;
      tiles.push({ key: z + '/' + x + '/' + y, x, y, zoom: z,
        center: coordinate((x + 0.5) * span, (y + 0.5) * span),
        southwest: coordinate(x * span, (y + 1) * span), northeast: coordinate((x + 1) * span, y * span) });
    }
  }
  return tiles;
}
