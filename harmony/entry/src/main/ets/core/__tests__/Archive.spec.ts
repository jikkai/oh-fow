import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { unzipSync, unzlibSync, zipSync, zlibSync } from 'fflate';
import { decode, sameBlocks, encode, encodeVrss, snapshotName } from '../Archive';
import { encodeModelFilename, TileCoordinate, tileName } from '../Model';

async function compress(raw: Uint8Array): Promise<Uint8Array> {
  return zlibSync(raw);
}

function vrss() {
  const raw = new Uint8Array(32768 + 515);
  raw[20] = 1;
  raw[32768] = 0b10101101;
  return {
    version_1: new Uint8Array(1),
    markers: new Uint8Array([1, 2]),
    [tileName(114257) + '.tile']: zlibSync(raw)
  };
}

test('reads VRSS exploration cells and exports a standard FWSS without auxiliary user history', async () => {
  const result = decode(zipSync(vrss()));
  assert.equal(result.format, 'VRSS');
  assert.equal(result.blocks.get(114257 * 16384 + 10)![0], 0b10101101);
  const saved = await encode(result.blocks, compress);
  const back = decode(saved);
  assert.equal(back.format, 'FWSS');
  assert.deepEqual(back.blocks, result.blocks);
  assert.ok(!('markers' in unzipSync(saved)));
});

test('FWSS round trips edge tiles, multi-block tiles, hierarchy and area metadata', async () => {
  const bits = new Uint8Array(512);
  bits[0] = 128;
  bits[511] = 1;
  const blocks = new Map([[0xffffffff, bits], [0, bits], [16383, bits]]);
  const bytes = await encode(blocks, compress);
  assert.deepEqual(decode(bytes).blocks, blocks);
  const names = Object.keys(unzipSync(bytes));
  assert.ok(names.includes('Model/#/01abfc750a') && names.some(name => name.startsWith('Model/~/')));
  assert.ok(sameBlocks(blocks, new Map(Array.from(blocks).reverse())));
  assert.match(snapshotName(new Date(2026, 11, 12, 2, 8, 3)), /^Snapshot-20261212T020803[+-]\d{4}\.fwss$/);
});

test('rejects corrupt, ambiguous and oversized input before restore', async () => {
  const v = vrss();
  const bytes = zipSync(v);
  assert.throws(() => decode(bytes.slice(0, -9)));
  const directory = new DataView(bytes.buffer).getUint32(bytes.length - 6, true);
  const broken = bytes.slice();
  broken[directory + 16] ^= 1;
  assert.throws(() => decode(broken), /校验/);
  const oversized = bytes.slice();
  new DataView(oversized.buffer).setUint32(directory + 24, 200000000, true);
  assert.throws(() => decode(oversized), /限制/);
  assert.throws(() => decode(zipSync({ ...v, 'Model/*/invalid': new Uint8Array(5) })), /同时/);
  const tile = v[tileName(114257) + '.tile'];
  tile[tile.length - 1] ^= 1;
  assert.throws(() => decode(zipSync(v)), /校验/);
  await assert.rejects(encode(new Map(), compress), /没有探索/);
});

test('overview preserves individual quadrants when adjacent child blocks are reduced', async () => {
  const a = new Uint8Array(512);
  a[0] = 128;
  const b = new Uint8Array(512);
  b[511] = 1;
  const files = unzipSync(await encode(new Map([[0, a], [1, b], [128, b], [129, a]]), compress));
  const parent = unzlibSync(files['Model/~/' + encodeModelFilename(new TileCoordinate(0, 0, 8), '~')]);
  const bitmap = parent.slice(32768);
  assert.equal(bitmap[0], 128);
  assert.equal(bitmap[31 * 8 + 7], 1);
  assert.equal(bitmap[63 * 8 + 3], 1);
  assert.equal(bitmap[32 * 8 + 4], 128);
});

test('VRSS export uses its own container and keeps history and block metadata only when requested', async () => {
  const entries = vrss();
  const tile = tileName(114257) + '.tile';
  const raw = unzlibSync(entries[tile]);
  raw.set([128, 77, 51], raw.length - 3);
  entries[tile] = zlibSync(raw);
  const source = zipSync({ ...entries, 'reveal_log_2026.bin': new Uint8Array([1, 7]), 'other': new Uint8Array([8]) });
  const { blocks } = decode(source);
  const extra = new Uint8Array(512);
  extra[0] = 128;
  blocks.set(114257 * 16384, extra);
  const bytes = await encodeVrss(blocks, compress, source);
  assert.equal(decode(bytes).format, 'VRSS');
  assert.deepEqual(decode(bytes).blocks, blocks);
  const saved = unzipSync(bytes);
  assert.deepEqual(saved.markers, entries.markers);
  assert.deepEqual(saved['reveal_log_2026.bin'], new Uint8Array([1, 7]));
  assert.deepEqual(unzlibSync(saved[tile]).slice(-3), new Uint8Array([128, 77, 51]));
  assert.ok(!('other' in saved));
  const clean = unzipSync(await encodeVrss(blocks, compress));
  assert.ok(!('reveal_log_2026.bin' in clean));
  assert.deepEqual(clean.markers, new Uint8Array([91, 93]));
  assert.equal(snapshotName(new Date(2026, 11, 12, 2, 8, 3), 'VRSS'), 'Snapshot-2026-12-12_02_08_03.vrss');
  blocks.delete(114257 * 16384 + 10);
  await assert.rejects(encodeVrss(blocks, compress, source), /全部区域/);
});
