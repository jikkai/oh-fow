import type { IPoint } from './Fog';
import type { IRoute } from './Route';
import { distance, LIMIT, project, reveal } from './Fog';
import { routeCoverage } from './Route';

export interface IRouteGain {
  meters: number;
  fraction: number;
  area: number;
}

export interface INearbyRoad {
  name: string;
  start: IPoint;
  end: IPoint;
  meters: number;
  route: IRoute;
}

// Length counts each traversal, while the area counts each new cell only once.
// Use corrected points for both, preserving breaks between snapped roads.
export function routeGain(wgs: IPoint[][], meters: number, blocks: Map<number, Uint8Array>): IRouteGain {
  const added = new Map<number, Uint8Array>();
  let total = 0;
  let fresh = 0;
  let area = 0;
  let budget = 1000000;
  for (const line of wgs) {
    if (line.length < 2) continue;
    let previous = project(line[0]);
    for (let i = 1; i < line.length; i++) {
      const next = project(line[i]);
      const stroke = reveal(blocks, added, next, previous, budget);
      budget -= stroke.steps;
      area += stroke.area;
      previous = next;
    }
    const coverage = routeCoverage(line, line, blocks);
    for (let i = 0; i < coverage.unexplored.length; i++) {
      const length = distance(coverage.points[i], coverage.points[i + 1]);
      total += length;
      if (coverage.unexplored[i]) fresh += length;
    }
  }
  const fraction = total > 0 ? fresh / total : 0;
  return { meters: meters * fraction, fraction, area };
}

// A service may route around barriers or snap both probes to the same street.
// Keep the longest continuous fresh section, never a straight line to the probe.
export function nearbyRoad(start: IPoint, route: IRoute, names: string[], lines: IPoint[][], wgs: IPoint[][],
  blocks: Map<number, Uint8Array>): INearbyRoad | undefined {
  const firstLine = route.segments[0];
  const lastLine = route.segments[route.segments.length - 1];
  if (!firstLine?.length || !lastLine?.length || !(route.meters > 0 && route.meters <= 1800) ||
    distance(start, firstLine[0]) > 120 || distance(firstLine[0], lastLine[lastLine.length - 1]) < 1) return undefined;
  let best: INearbyRoad | undefined;
  for (let i = 0; i < lines.length; i++) {
    const coverage = routeCoverage(lines[i], wgs[i], blocks);
    let length = 0;
    let first = 0;
    for (let j = 0; j < coverage.unexplored.length; j++) {
      const a = coverage.points[j];
      const b = coverage.points[j + 1];
      if (!coverage.unexplored[j] || distance(start, a) > 1000 || distance(start, b) > 1000) {
        length = 0;
        first = j + 1;
        continue;
      }
      length += distance(a, b);
      if (length >= 40 && length > (best?.meters ?? 0)) {
        best = { name: names[i], start: coverage.points[first], end: b, meters: length, route };
      }
    }
  }
  return best;
}

export function distinctRoads(roads: INearbyRoad[]): INearbyRoad[] {
  const result: INearbyRoad[] = [];
  for (const road of roads.slice().sort((a, b) => b.meters - a.meters)) {
    if (!result.some(other => (road.name && road.name === other.name) ||
      (distance(road.start, other.start) < 40 && distance(road.end, other.end) < 80))) result.push(road);
  }
  return result;
}

export function offsetPoint(p: IPoint, east: number, north: number): IPoint {
  const latitude = Math.min(LIMIT, Math.max(-LIMIT, p.latitude + north / 111195));
  const longitude = (p.longitude + east / (111195 * Math.cos(p.latitude * Math.PI / 180)) + 540) % 360 - 180;
  return { latitude, longitude };
}

// Walking and cycling return a single path. Probe either side of the leg,
// then ask the service for both halves so all bends are on routable roads.
export function detourPoints(a: IPoint, b: IPoint): IPoint[] {
  const length = distance(a, b);
  if (length < 120) return [];
  const dx = (b.longitude - a.longitude + 540) % 360 - 180;
  const center: IPoint = { latitude: (a.latitude + b.latitude) / 2, longitude: (a.longitude + dx / 2 + 540) % 360 - 180 };
  const angle = Math.atan2(b.latitude - a.latitude, dx * Math.cos(center.latitude * Math.PI / 180));
  const offset = Math.min(650, length * 0.14);
  return [-offset, offset].map(value => offsetPoint(center, -value * Math.sin(angle), value * Math.cos(angle)));
}

export function withinDetour(original: IRoute, option: IRoute): boolean {
  return option.meters > 0 && option.meters <= original.meters * 1.25 &&
    (original.seconds <= 0 || (option.seconds > 0 && option.seconds <= original.seconds * 1.25));
}
