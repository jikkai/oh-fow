import type { IModelTile } from './Model';
import { unzipSync, unzlibSync, zipSync } from 'fflate';
import { crc32 } from './Checksum';
import { explored } from './Fog';
import { encodeAreaMetadata, encodeBitmapModel, encodeHashModel, encodeLayerModel, encodeModelFilename,
  encodePresenceMetadata, encodeVrssTile, mergeChild, modelTileFromFogTile, tileId, tileName } from './Model';

export interface IFile {
  name: string;
  size: number;
  time: number;
}

export interface IFogTile {
  id: number;
  x: number;
  y: number;
  blocks: Map<number, Uint8Array>;
}

export const FILE_LIMIT = 100 * 1024 * 1024;
const HEADER = 32768;
const STRIDE = 515;
const MAX_TILE = HEADER + 16384 * STRIDE;
const DATA = 'Model/*/';

export type SnapshotFormat = 'FWSS' | 'VRSS';

export function snapshotName(date: Date, format: SnapshotFormat = 'FWSS'): string {
  const two = (n: number) => String(n).padStart(2, '0');
  if (format === 'VRSS') {
    return 'Snapshot-' + date.getFullYear() + '-' + two(date.getMonth() + 1) + '-' + two(date.getDate()) +
      '_' + two(date.getHours()) + '_' + two(date.getMinutes()) + '_' + two(date.getSeconds()) + '.vrss';
  }
  const day = String(date.getFullYear()) + two(date.getMonth() + 1) + two(date.getDate());
  const offset = -date.getTimezoneOffset();
  return 'Snapshot-' + day + 'T' + two(date.getHours()) + two(date.getMinutes()) + two(date.getSeconds()) +
    (offset < 0 ? '-' : '+') + two(Math.floor(Math.abs(offset) / 60)) + two(Math.abs(offset) % 60) + '.fwss';
}

export function sameBlocks(first: Map<number, Uint8Array>, second: Map<number, Uint8Array>): boolean {
  if (first.size !== second.size) return false;
  for (const [key, a] of first) {
    const b = second.get(key);
    if (!b || b.length !== a.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  }
  return true;
}

function groupTiles(blocks: Map<number, Uint8Array>): IFogTile[] {
  if (!blocks.size) throw new Error('还没有探索数据可备份。');
  const grouped = new Map<number, IFogTile>();
  blocks.forEach((bitmap, key) => {
    const id = Math.floor(key / 16384);
    if (bitmap.length !== 512 || !Number.isInteger(key) || key < 0 || key >= 2 ** 32) throw new Error('本机瓦片数据异常。');
    let tile = grouped.get(id);
    if (!tile) {
      tile = { id, x: id % 512, y: id >> 9, blocks: new Map() };
      grouped.set(id, tile);
    }
    tile.blocks.set(key % 16384, bitmap);
  });
  return Array.from(grouped.values()).sort((a, b) => a.id - b.id);
}

export async function encode(blocks: Map<number, Uint8Array>,
  compress: (data: Uint8Array) => Promise<Uint8Array>): Promise<Uint8Array> {
  const tiles = groupTiles(blocks);
  const entries: Record<string, Uint8Array> = {};
  let children = tiles.map(modelTileFromFogTile);
  for (let i = 0; i < children.length; i++) {
    const tile = children[i];
    entries[DATA + tileName(tiles[i].id)] = await compress(encodeBitmapModel(tile));
    entries['Model/#/' + encodeModelFilename(tile.coordinate, '#')] = await compress(encodeHashModel(tile));
  }
  for (let zoom = 8; zoom >= -6; zoom--) {
    const parents = new Map<string, IModelTile>();
    for (const child of children) {
      const coordinate = child.coordinate.parent();
      let parent = parents.get(coordinate.key());
      if (!parent) {
        parent = { coordinate, blocks: new Map() };
        parents.set(coordinate.key(), parent);
      }
      mergeChild(parent, child);
    }
    children = Array.from(parents.values());
    for (const parent of children) {
      entries['Model/~/' + encodeModelFilename(parent.coordinate, '~')] = await compress(encodeLayerModel(parent));
    }
  }
  entries['Model/#/01abfc750a'] = await compress(encodeAreaMetadata(explored(blocks)));
  entries['Model/#/3389dae361'] = await compress(encodePresenceMetadata(tiles));
  const output = zipSync(entries, { level: 0 });
  if (output.length > FILE_LIMIT) throw new Error('快照超过 100 MiB。');
  return output;
}

// fflate does not verify CRCs. Read the central directory before trusting any entries.
function directory(bytes: Uint8Array): Map<string, number> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0 || end + 22 + view.getUint16(end + 20, true) !== bytes.length) throw new Error('快照不完整。');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const checksums = new Map<string, number>();
  let total = 0;
  if (count > 20000) throw new Error('快照条目过多。');
  for (let i = 0; i < count; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('快照目录无效。');
    const length = view.getUint16(at + 28, true);
    const size = view.getUint32(at + 24, true);
    total += size;
    if (length > 1024 || size > MAX_TILE + 65536 || total > 192 * 1024 * 1024) throw new Error('快照超过解压限制。');
    const name = String.fromCharCode(...bytes.subarray(at + 46, at + 46 + length));
    if (checksums.has(name)) throw new Error('快照有重复条目。');
    checksums.set(name, view.getUint32(at + 16, true));
    at += 46 + length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  if (at !== end) throw new Error('快照目录长度异常。');
  return checksums;
}

function expandTile(data: Uint8Array): Uint8Array {
  let capacity = HEADER + 256 * 1024;
  for (;;) {
    const raw = unzlibSync(data, { out: new Uint8Array(capacity) });
    if (raw.length < capacity) {
      if (raw.length < HEADER || (raw.length - HEADER) % STRIDE) throw new Error('瓦片长度无效。');
      let a = 1;
      let b = 0;
      for (let start = 0; start < raw.length; start += 5552) {
        const end = Math.min(raw.length, start + 5552);
        for (let i = start; i < end; i++) {
          a += raw[i];
          b += a;
        }
        a %= 65521;
        b %= 65521;
      }
      if (new DataView(data.buffer, data.byteOffset).getUint32(data.length - 4) !== b * 65536 + a) {
        throw new Error('瓦片校验失败。');
      }
      return raw;
    }
    if (capacity > MAX_TILE) throw new Error('瓦片超出限制。');
    capacity = Math.min(capacity * 2, MAX_TILE + 1);
  }
}

export interface IArchive {
  format: SnapshotFormat;
  blocks: Map<number, Uint8Array>;
}

export interface IArchiveTiles {
  format: SnapshotFormat;
  ids: Uint32Array;
  tiles: Uint8Array[];
}

function vrssTile(name: string): boolean {
  return !name.includes('/') && name.endsWith('.tile');
}

// Both restore preview and export verification check the whole container,
// including the model entries that aren't needed to draw the map.
export function archiveTiles(bytes: Uint8Array): IArchiveTiles {
  if (bytes.length > FILE_LIMIT) throw new Error('快照超过 100 MiB。');
  const checksums = directory(bytes);
  // Select the format from the container itself, including for downloads with renamed files.
  const names = Array.from(checksums.keys());
  const fwss = names.some(name => name.startsWith(DATA) && !name.endsWith('/'));
  const vrss = checksums.has('version_1') && names.some(vrssTile);
  if (fwss && vrss) throw new Error('存档同时包含 FWSS 和 VRSS 数据，无法判断来源。');
  if (!fwss && !vrss) throw new Error('未识别出 FWSS 或 VRSS 存档。');
  const entries = unzipSync(bytes, { filter: (item) => vrss
    ? item.name === 'version_1' || vrssTile(item.name)
    : item.name.startsWith('Model/') && !item.name.endsWith('/') });
  const ids: number[] = [];
  const tiles: Uint8Array[] = [];
  for (const name of Object.keys(entries)) {
    const data = entries[name];
    if (checksums.get(name) !== crc32(data)) throw new Error('存档完整性校验失败。');
    if (vrss ? !vrssTile(name) : !name.startsWith(DATA)) continue;
    ids.push(tileId(vrss ? name.slice(0, -5) : name.slice(DATA.length)));
    tiles.push(data);
  }
  return { format: vrss ? 'VRSS' : 'FWSS', ids: new Uint32Array(ids), tiles };
}

export function decode(bytes: Uint8Array): IArchive {
  const archive = archiveTiles(bytes);
  const blocks = new Map<number, Uint8Array>();
  for (let tile = 0; tile < archive.tiles.length; tile++) {
    const id = archive.ids[tile];
    const raw = expandTile(archive.tiles[tile]);
    const view = new DataView(raw.buffer, raw.byteOffset, raw.length);
    const seen = new Set<number>();
    for (let i = 0; i < 16384; i++) {
      const row = view.getUint16(i * 2, true);
      if (!row) continue;
      const offset = HEADER + (row - 1) * STRIDE;
      if (seen.has(row) || offset + STRIDE > raw.length) throw new Error('瓦片块索引无效。');
      seen.add(row);
      const bitmap = raw.slice(offset, offset + 512);
      if (bitmap.some((n) => n !== 0)) blocks.set(id * 16384 + i, bitmap);
      if (blocks.size > 262144) throw new Error('快照包含过多探索区域。');
    }
  }
  if (!blocks.size) throw new Error('未找到有效的探索数据。');
  return { format: archive.format, blocks };
}

function auxiliary(name: string): boolean {
  return ['version_1', 'badges', 'badge_infos', 'badge_states', 'markers'].includes(name) ||
    /^reveal_log_\d{4}\.bin$/.test(name);
}

export async function encodeVrss(blocks: Map<number, Uint8Array>,
  compress: (raw: Uint8Array) => Promise<Uint8Array>, source?: Uint8Array): Promise<Uint8Array> {
  const entries: Record<string, Uint8Array> = {
    version_1: new Uint8Array(1), badges: new Uint8Array([91, 93]), badge_infos: new Uint8Array([91, 93]),
    markers: new Uint8Array([91, 93])
  };
  let template: Record<string, Uint8Array> = {};
  if (source) {
    const decoded = decode(source);
    if (decoded.format !== 'VRSS') throw new Error('请选择 VRSS 原始快照。');
    for (const [key, bits] of decoded.blocks) {
      const current = blocks.get(key);
      if (!current || bits.some((byte, i) => (byte & current[i]) !== byte)) {
        throw new Error('当前地图未包含这份 VRSS 的全部区域，请先合并或仅导出探索区域。');
      }
    }
    const checksums = directory(source);
    template = unzipSync(source, { filter: (item) => auxiliary(item.name) || vrssTile(item.name) });
    for (const name of Object.keys(template)) {
      if (!auxiliary(name)) continue;
      if (checksums.get(name) !== crc32(template[name])) throw new Error('VRSS 附加数据校验失败。');
      entries[name] = template[name];
    }
  }
  for (const tile of groupTiles(blocks)) {
    const name = tileName(tile.id) + '.tile';
    const original = template[name] ? expandTile(template[name]) : undefined;
    entries[name] = await compress(encodeVrssTile(tile, original));
  }
  const output = zipSync(entries, { level: 0 });
  if (output.length > FILE_LIMIT) throw new Error('快照超过 100 MiB。');
  return output;
}
