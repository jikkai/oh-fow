import type { IPoint } from './Fog';
import { LIMIT, project, reveal } from './Fog';
import { FogEdit } from './FogEdit';
import { encodeGpx, POINT_LIMIT, STEP_LIMIT } from './Gpx';

interface IPath {
  points: IPoint[];
  line?: number;
  count: number;
  steps: number;
}

export class Drawing extends FogEdit<IPath> {
  private line = 0;

  get added(): number { return this.area; }

  private get last(): IPath | undefined {
    return this.cursor ? this.history[this.cursor - 1].data : undefined;
  }

  get anchor(): IPoint | undefined {
    const path = this.last;
    return path && path.line === this.line ? path.points[path.points.length - 1] : undefined;
  }

  endLine(): void {
    this.line++;
  }

  vertex(point: IPoint): void {
    this.draw([point], this.line, this.anchor);
  }

  stroke(points: IPoint[]): void {
    if (!points.length) return;
    this.draw(points);
    this.endLine();
  }

  private draw(samples: IPoint[], line?: number, anchor?: IPoint): void {
    const count = (this.last?.count ?? 0) + samples.length;
    if (count > POINT_LIMIT) throw new Error('路线超过 25 万个点，请分段保存。');
    let steps = this.last?.steps ?? 0;
    let area = 0;
    let previous = anchor ? project(anchor) : undefined;
    const changed = new Map<number, Uint8Array>();
    const points: IPoint[] = [];
    for (const sample of samples) {
      if (!(Math.abs(sample.latitude) <= LIMIT && sample.longitude >= -180 && sample.longitude < 180)) {
        throw new Error('绘制位置超出地图。');
      }
      // Rasterize at GPX precision so exporting and re-importing visits the
      // exact same cells, even when the line grazes a half-cell boundary.
      const lon = Number(sample.longitude.toFixed(8));
      const point: IPoint = { latitude: Number(sample.latitude.toFixed(8)), longitude: lon === 180 ? -180 : lon };
      const target = project(point);
      const delta = reveal(this.blocks, changed, target, previous, STEP_LIMIT - steps);
      area += delta.area;
      steps += delta.steps;
      points.push(point);
      previous = target;
    }
    // A point in an already explored cell still defines the route and may
    // be the start of a new line. Keep it for undo and export.
    this.append(changed, area, { points, line, count, steps });
  }

  gpx(): string {
    const segments: IPoint[][] = [];
    let previous: number | undefined;
    for (let i = 0; i < this.cursor; i++) {
      const path = this.history[i].data;
      if (path.line === undefined || path.line !== previous) segments.push([]);
      const line = segments[segments.length - 1];
      for (const p of path.points) line.push(p);
      previous = path.line;
    }
    return encodeGpx(segments);
  }
}
