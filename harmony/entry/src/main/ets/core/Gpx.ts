import type { ICell, IPoint } from './Fog';
import sax from 'sax';
import { distance, LIMIT, project, reveal } from './Fog';
import { GAP_MS, MAX_SPEED } from './Trail';

export interface ITrack {
  blocks: Map<number, Uint8Array>;
  points: number;
  segments: number;
  splits: number;
  skipped: number;
}

interface ISample extends IPoint {
  time?: number;
}

function disconnected(a: ISample, b: ISample): boolean {
  if (a.time === undefined || b.time === undefined) return a.time !== b.time;
  const ms = b.time - a.time;
  return ms <= 0 || ms > GAP_MS || distance(a, b) > ms / 1000 * MAX_SPEED + 0.001;
}

interface ITag {
  name: string;
}

interface IAttribute {
  name: string;
  value: string;
}

export const GPX_LIMIT = 24 * 1024 * 1024;

function decimal(value: string, limit: number): number {
  const text = value.trim();
  const n = Number(text);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) || !Number.isFinite(n) || Math.abs(n) > limit) {
    throw new Error('轨迹坐标缺失或超出可绘制范围。');
  }
  return n;
}

export const POINT_LIMIT = 250000;
export const STEP_LIMIT = 8000000;

export function encodeGpx(segments: IPoint[][]): string {
  if (!segments.length) throw new Error('没有可导出的路线。');
  const lines: string[] = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="OH FOW" xmlns="http://www.topografix.com/GPX/1/1">', '<trk>'];
  let count = 0;
  for (const segment of segments) {
    if (!segment.length) throw new Error('路线段缺少坐标。');
    lines.push('<trkseg>');
    for (const point of segment) {
      if (++count > POINT_LIMIT) throw new Error('轨迹超过 25 万个点，请拆分路线。');
      if (!(Math.abs(point.latitude) <= LIMIT && point.longitude >= -180 && point.longitude < 180)) {
        throw new Error('轨迹坐标超出可绘制范围。');
      }
      lines.push('<trkpt lat="' + point.latitude.toFixed(8) + '" lon="' + point.longitude.toFixed(8) + '"/>');
    }
    lines.push('</trkseg>');
  }
  lines.push('</trk>', '</gpx>');
  const text = lines.join('\n');
  if (text.length > GPX_LIMIT) throw new Error('GPX 文件不能超过 24 MiB。');
  return text;
}

export function parseGpx(source: string): ITrack {
  if (source.length > GPX_LIMIT) throw new Error('GPX 文件不能超过 24 MiB。');
  const reader = sax.parser(true, { position: false });
  const blocks = new Map<number, Uint8Array>();
  const empty = new Map<number, Uint8Array>();
  const path: string[] = [];
  let previous: ISample | undefined;
  let pending: ISample | undefined;
  let sample: ISample | undefined;
  let time = '';
  let splits = 0;
  let skipped = 0;
  let budget = STEP_LIMIT;
  let points = 0;
  let segments = 0;
  let root = false;
  let lat = '';
  let lon = '';
  const flush = (next?: ISample): void => {
    const current = pending;
    pending = next;
    if (!current) return;
    if (previous && disconnected(previous, current)) {
      // Only discard an isolated outlier if both neighbours agree.
      if (next && previous.time !== undefined && current.time !== undefined && next.time !== undefined &&
        previous.time < current.time && current.time < next.time &&
        disconnected(current, next) && !disconnected(previous, next)) {
        skipped++;
        return;
      }
      previous = undefined;
      splits++;
    }
    if (!previous) segments++;
    const from: ICell | undefined = previous ? project(previous) : undefined;
    budget -= reveal(empty, blocks, project(current), from, budget).steps;
    previous = current;
  };
  reader.ondoctype = () => { throw new Error('不支持包含 DTD 的 GPX 文件。'); };
  reader.onerror = () => { throw new Error('GPX 文件的 XML 格式无效。'); };
  reader.onopentagstart = () => {
    lat = '';
    lon = '';
  };
  reader.onattribute = (attr: IAttribute) => {
    if (attr.name === 'lat') lat = attr.value;
    if (attr.name === 'lon') lon = attr.value;
  };
  reader.onopentag = (tag: ITag) => {
    const name = tag.name.slice(tag.name.lastIndexOf(':') + 1);
    if (!path.length) {
      if (root || name !== 'gpx') throw new Error('请选择有效的 GPX 文件。');
      root = true;
    }
    if (path.length >= 64) throw new Error('GPX 层级过多。');
    path.push(name);
    const track = path[1] === 'trk' && path[2] === 'trkseg';
    const route = path[1] === 'rte';
    if (!(track && path.length === 4 && name === 'trkpt') && !(route && path.length === 3 && name === 'rtept')) return;
    if (++points > POINT_LIMIT) throw new Error('轨迹超过 25 万个点，请拆分文件。');
    sample = { latitude: decimal(lat, LIMIT), longitude: decimal(lon, 180) };
    time = '';
  };
  const readTime = (text: string): void => {
    if (sample && path.length === 5 && path[4] === 'time') time += text;
  };
  reader.ontext = readTime;
  reader.oncdata = readTime;
  reader.onclosetag = () => {
    const name = path.pop();
    if (sample && path.length === 4 && name === 'time') {
      const stamp = Date.parse(time.trim());
      if (!Number.isFinite(stamp)) throw new Error('轨迹点时间无效，请检查 GPX 文件。');
      sample.time = stamp;
    } else if (sample && ((path.length === 3 && name === 'trkpt') || (path.length === 2 && name === 'rtept'))) {
      flush(sample);
      sample = undefined;
    } else if ((path.length === 2 && name === 'trkseg') || (path.length === 1 && name === 'rte')) {
      flush();
      previous = undefined;
    }
  };
  reader.write(source).close();
  if (!points) throw new Error('未找到轨迹或路线，独立航点不会用于消雾。');
  return { blocks, points, segments, splits, skipped };
}
