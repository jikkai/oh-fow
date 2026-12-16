import type { TestContext } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { zlibSync } from 'fflate';
import { encode, encodeVrss } from '../../core/Archive';
import { explored, preview } from '../../core/Fog';
import { database, emptySession, Storage } from './sqlite';

// Use the production credential codec, destination resolver and SQLite storage.
// Only the HarmonyOS services are replaced. All WebDAV traffic stays in memory.
const account = { endpoint: 'https://example.org/dav/', directory: 'Fow', username: 'alice', password: 'old' };
const updated = { ...account, password: 'new' };
let secret: Uint8Array | undefined;
const asset = {
  Tag: { ALIAS: 1, SECRET: 2, ACCESSIBILITY: 3, CONFLICT_RESOLUTION: 4, RETURN_TYPE: 5 },
  Accessibility: { DEVICE_FIRST_UNLOCKED: 1 }, ConflictResolution: { OVERWRITE: 1 },
  ReturnType: { ALL: 0 }, ErrorCode: { NOT_FOUND: 24000002, DATA_CORRUPTED: 24000007 },
  async add(data: Map<number, Uint8Array>) { secret = data.get(this.Tag.SECRET); },
  async remove() { secret = undefined; },
  async query() { return secret ? [new Map([[this.Tag.SECRET, secret]])] : []; }
};
const jobs = new Set<number>();
const scheduler = {
  NetworkType: { NETWORK_TYPE_ANY: 1 },
  obtainAllWorks: async () => Array.from(jobs, workId => ({ workId })),
  startWork: (job: { workId: number; bundleName: string }) => jobs.add(job.workId),
  stopWork: (job: { workId: number; bundleName: string }) => jobs.delete(job.workId),
  getWorkStatus: async (id: number) => assert.ok(jobs.has(id))
};
const http = {
  HttpDataType: { ARRAY_BUFFER: 1 },
  createHttp: () => { throw new Error('Unexpected WebDAV request'); }
};
const platform = {
  asset, workScheduler: scheduler, connection: {}, http,
  bundleManager: {
    BundleFlag: { GET_BUNDLE_INFO_DEFAULT: 0 },
    getBundleInfoForSelfSync: () => ({ name: 'org.example.tracks' })
  },
  util: {
    TextEncoder: class { encodeInto(value: string) { return new TextEncoder().encode(value); } },
    TextDecoder: { create: () => ({ decodeToString: (data: Uint8Array) => new TextDecoder().decode(data) }) },
    Base64Helper: class { encodeToStringSync(data: Uint8Array) { return Buffer.from(data).toString('base64'); } }
  },
  cryptoFramework: {
    createMd(algorithm: string) {
      const hash = createHash(algorithm);
      return {
        updateSync: (input: { data: Uint8Array }) => hash.update(input.data),
        digestSync: () => ({ data: hash.digest() })
      };
    }
  }
};
const key = Symbol.for('fow.backup.tests');
Reflect.set(globalThis, key, platform);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('@kit.')) return next(name, context);
    const source = 'export const { ' + Object.keys(platform).join(', ') + ' } = globalThis[Symbol.for("fow.backup.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { Backup } = await import(new URL('../Backup.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

async function libraries(t: TestContext) {
  const store = database();
  t.after(() => {
    store.db.close();
    secret = undefined;
    jobs.clear();
  });
  const main = await Storage.open({ store });
  const flight = main.createDatabase('Flight');
  main.save('connected', '1');
  main.save('daily', '1');
  main.save('wifi', '0');
  main.save('lastTime', '1000');
  main.save('lastDay', '2026-12-01');
  main.save('lastDigest', 'main-digest');
  main.save('backedUp', '37');
  flight.save('lastTime', '2000');
  flight.save('backupError', '凭据缺失');
  return { store, main, flight, backup: new Backup(flight) };
}

test('history lists metadata only and compares selected FWSS, VRSS and live data without restoring or uploading', async t => {
  const { flight, backup, main } = await libraries(t);
  secret = new TextEncoder().encode(JSON.stringify(account));
  const names = ['Snapshot-20261208T120000+0800.fwss', 'Snapshot-2026-12-09_21_50_30.vrss', 'Snapshot-20261210T120000+0800.fwss'];
  const tile = (value: number) => {
    const bits = new Uint8Array(512);
    bits[1] = value;
    return new Map([[0x80000000, bits]]);
  };
  const zip = async (bytes: Uint8Array) => zlibSync(bytes);
  const bytes = [await encode(tile(1), zip), await encodeVrss(tile(6), zip), await encode(tile(7), zip)];
  const tags = ['"v1"', '"v2"', '"v3"'];
  const transfers: number[] = [];
  let fail = false;
  t.mock.method(http, 'createHttp', () => ({
    async request(url: string, options: { customMethod: string; header: Record<string, string> }) {
      assert.match(url, /Flight\.fwdb\/Snapshots\//);
      if (options.customMethod === 'PROPFIND') {
        const rows = names.map(name => '<d:response><d:href>' + encodeURIComponent(name) + '</d:href></d:response>');
        return { responseCode: 207, result: new TextEncoder().encode('<d:multistatus>' + rows.join('') + '</d:multistatus>').buffer };
      }
      assert.equal(options.customMethod, 'GET');
      const i = names.indexOf(decodeURIComponent(url.split('/').at(-1)!));
      assert.ok(i >= 0);
      if (fail) return { responseCode: 404, result: new ArrayBuffer(0) };
      if (tags[i] === options.header['If-None-Match']) return { responseCode: 304, header: { ETag: tags[i] } };
      transfers.push(i);
      return { responseCode: 200, header: { ETag: tags[i] }, result: bytes[i].slice().buffer };
    },
    destroy() {}
  }));
  const files = await backup.history();
  assert.deepEqual(files.map((file: { name: string }) => file.name), names.slice().reverse());
  assert.equal(transfers.length, 0);
  assert.equal(flight.value('latestSnapshot'), String(files[0].time));
  assert.equal(main.value('latestSnapshot'), '');
  const target = flight.value('davTarget');
  const compare = (a: number, b?: number) => backup.compare(names[a], b === undefined ? undefined : names[b], target, 'Flight', () => {});
  const first = await compare(0, 1);
  const expected = preview(tile(1), tile(6));
  assert.deepEqual(first.start, tile(1));
  assert.deepEqual(first.end, tile(6));
  assert.ok(Math.abs(first.added - expected.added) < 0.001);
  assert.ok(Math.abs(first.removed - expected.removed) < 0.001);
  assert.deepEqual(first.gain, tile(6));
  assert.deepEqual(first.loss, tile(1));
  assert.deepEqual((await compare(1, 2)).gain, tile(1));
  assert.deepEqual(transfers, [0, 1, 2]);
  assert.deepEqual((await compare(0, 1)).loss, tile(1));
  assert.deepEqual(transfers, [0, 1, 2, 0]);
  assert.deepEqual((await compare(0, 1)).gain, tile(6));
  const reversed = await compare(1, 0);
  assert.deepEqual(reversed.gain, first.loss);
  assert.deepEqual(reversed.loss, first.gain);
  assert.equal(reversed.added, first.removed);
  assert.equal(reversed.removed, first.added);
  assert.equal(transfers.length, 4);
  tags[0] = '"v4"';
  bytes[0] = await encode(tile(3), zip);
  assert.deepEqual((await compare(0, 1)).gain, tile(4));
  assert.equal(flight.revision, 0);
  assert.equal(flight.files().length, 0);
  assert.equal(flight.blocks.size, 0);
  const empty = await compare(1);
  assert.equal(empty.added, 0);
  assert.deepEqual(empty.loss, tile(6));
  flight.persist({ ...emptySession(), active: true }, tile(7), explored(tile(7)));
  const live = await compare(1);
  assert.deepEqual(live.gain, tile(1));
  assert.equal(live.removed, 0);
  flight.persist(emptySession(), tile(15), explored(tile(15)));
  assert.deepEqual(live.end, tile(7));
  assert.deepEqual((await compare(1)).gain, tile(9));
  fail = true;
  await assert.rejects(compare(1), /未找到/);
  flight.useDatabase(main.id);
  await assert.rejects(compare(0, 1), /数据库或连接/);
  assert.deepEqual(flight.blocks, tile(15));
  assert.equal(flight.files().length, 0);
});

test('reopening a WebDAV snapshot revalidates it and never reuses a preview after a remote or local change', async t => {
  const { flight, backup } = await libraries(t);
  secret = new TextEncoder().encode(JSON.stringify(account));
  const name = 'Snapshot-20261212T180001+0800.fwss';
  const file = async (cell: number) => {
    const bits = new Uint8Array(512);
    bits[1] = cell;
    return encode(new Map([[0x80000000, bits]]), async raw => zlibSync(raw));
  };
  let payload = await file(1);
  let etag = '"first"';
  const requests: (string | undefined)[] = [];
  let sent = 0;
  t.mock.method(http, 'createHttp', () => ({
    async request(url: string, options: { customMethod: string; header: Record<string, string> }) {
      assert.equal(options.customMethod, 'GET');
      assert.match(url, /Flight\.fwdb\/Snapshots\//);
      const tag = options.header['If-None-Match'];
      requests.push(tag);
      if (tag && tag === etag) return { responseCode: 304, header: { ETag: etag } };
      sent++;
      return { responseCode: 200, header: { ETag: etag }, result: payload.slice().buffer };
    },
    destroy() {}
  }));
  const first = await backup.inspect(name, () => {});
  const again = await backup.inspect(name, () => assert.fail('unchanged data was downloaded'));
  assert.deepEqual(again.diff, first.diff);
  assert.equal(sent, 1);
  payload = await file(3);
  etag = '"second"';
  const changed = await backup.inspect(name, () => {});
  assert.equal(changed.diff.added, first.diff.added * 2);
  assert.equal(flight.blocks.size, 0);
  flight.restore(changed, false);
  const same = await backup.inspect(name, () => {});
  assert.equal(same.diff.added, 0);
  assert.equal(same.diff.removed, 0);
  assert.deepEqual(requests, [undefined, '"first"', '"first"', undefined]);
  assert.equal(sent, 3);

  // The same ETag is only meaningful for the original resource.
  await backup.configure({ ...account, directory: 'Other' }, false);
  payload = await file(7);
  const other = await backup.inspect(name, () => {});
  assert.equal(requests.at(-1), undefined);
  assert.equal(other.diff.added, first.diff.added);
});

test('servers without strong validators require fresh bytes, including for same-size overwrites and read errors', async t => {
  const { backup } = await libraries(t);
  secret = new TextEncoder().encode(JSON.stringify(account));
  const name = 'snapshot.fwss';
  const bits = new Uint8Array(512);
  bits[0] = 128;
  const payload = await encode(new Map([[0x80000000, bits]]), async raw => zlibSync(raw));
  let status = 200;
  let reads = 0;
  t.mock.method(http, 'createHttp', () => ({
    async request(_url: string, options: { header: Record<string, string> }) {
      reads++;
      assert.equal(options.header['If-None-Match'], undefined);
      return { responseCode: status, header: { etag: 'W/"weak"' }, result: payload.slice().buffer };
    },
    destroy() {}
  }));
  const first = await backup.inspect(name, () => {});
  assert.deepEqual((await backup.inspect(name, () => {})).diff, first.diff);
  payload[0] ^= 1;
  payload[payload.length - 22] ^= 1;
  await assert.rejects(backup.inspect(name, () => {}), /不完整/);
  status = 404;
  await assert.rejects(backup.inspect(name, () => {}), /未找到/);
  assert.equal(reads, 4);
});

test('daily backup starts and stops work in the installed application', async t => {
  const { main, backup } = await libraries(t);
  main.save('daily', '');
  const start = t.mock.method(scheduler, 'startWork');
  const stop = t.mock.method(scheduler, 'stopWork');
  await backup.schedule(true);
  await backup.schedule(false);
  assert.equal(start.mock.calls[0].arguments[0].bundleName, 'org.example.tracks');
  assert.equal(stop.mock.calls[0].arguments[0].bundleName, 'org.example.tracks');
});

test('rotating a password from Flight keeps Primary scheduled and the two backup histories distinct', async t => {
  const { store, main, flight, backup } = await libraries(t);
  secret = new TextEncoder().encode(JSON.stringify(account));
  assert.equal(await backup.connectionChange(updated), 'same');
  await backup.configure(updated);
  assert.deepEqual(await backup.account(), updated);
  assert.equal((await backup.client()).directory, 'Fow/Databases/Flight.fwdb/Snapshots');
  assert.equal(main.value('wifi'), '0');
  assert.equal(main.value('lastTime'), '1000');
  assert.equal(main.value('lastDay'), '2026-12-01');
  assert.equal(main.value('lastDigest'), 'main-digest');
  assert.equal(main.value('backedUp'), '37');
  assert.equal(flight.value('lastTime'), '2000');
  assert.equal(flight.value('backupError'), '');
  assert.equal(jobs.size, 1);
  secret = undefined;
  const reopened = await Storage.open({ store });
  const active = new Backup(reopened.useDatabase(main.id));
  assert.equal(await active.connectionChange(account), 'same');
  await active.configure(account, true);
  assert.deepEqual(reopened.scheduledIds(), [main.id]);
  assert.equal((await active.client()).directory, 'Fow/Databases/Primary.fwdb/Snapshots');
});

test('missing credentials with no destination require an explicit choice before resuming any uploads', async t => {
  const { main, flight, backup } = await libraries(t);
  assert.equal(await backup.connectionChange(updated), 'unknown');
  await assert.rejects(backup.configure(updated), /确认/);
  assert.equal(secret, undefined);
  await backup.configure(updated, true);
  assert.equal(main.value('lastTime'), '1000');
  assert.deepEqual(flight.scheduledIds(), [main.id]);
  await backup.configure();
  assert.deepEqual(flight.scheduledIds(), []);
  assert.equal(await backup.connectionChange(account), 'new');
  assert.equal(secret, undefined);
});

test('an account, directory or server change cannot inherit any library’s automatic uploads', async t => {
  const { main, flight, backup } = await libraries(t);
  secret = new TextEncoder().encode(JSON.stringify(account));
  await backup.account();
  secret = undefined;
  for (const change of [{ username: 'bob' }, { endpoint: 'https://other.org/' }, { directory: 'other' }]) {
    const next = { ...account, ...change };
    assert.equal(await backup.connectionChange(next), 'changed');
    await assert.rejects(backup.configure(next, true), /确认/);
    assert.equal(secret, undefined);
  }
  await backup.configure({ ...account, directory: 'other' }, false);
  assert.deepEqual(main.scheduledIds(), []);
  assert.equal(main.value('lastTime'), '');
  assert.equal(flight.value('lastTime'), '');
  assert.equal(main.value('lastDigest'), '');
  assert.equal(main.value('backedUp'), '');
  assert.equal(jobs.size, 0);
});

test('a failed credential readback never pairs an unconfirmed server with old automatic backups', async t => {
  const { main, backup } = await libraries(t);
  t.mock.method(asset, 'query', async () => []);
  await assert.rejects(backup.configure(updated, false), /凭据/);
  t.mock.restoreAll();
  assert.equal(await backup.connectionChange(updated), 'unknown');
  await assert.rejects(backup.client(), /重新连接/);
  assert.equal(main.value('lastTime'), '1000');
  await backup.configure(updated, false);
  assert.deepEqual(main.scheduledIds(), []);
});

test('a backup in another library and a credential change exclude each other', async t => {
  const { main, backup } = await libraries(t);
  secret = new TextEncoder().encode(JSON.stringify(account));
  const changed = { ...updated, directory: 'new' };
  main.save('lease', String(Date.now() + 60000));
  await assert.rejects(backup.configure(changed, false), /备份正在进行/);
  assert.deepEqual(await backup.account(), account);
  main.save('lease', '');
  const source = new Backup(main);
  const block = new Uint8Array(512);
  block[0] = 1;
  main.blocks.set(1, block);
  let duringUpdate = false;
  t.mock.method(asset, 'add', async (data: Map<number, Uint8Array>) => {
    secret = data.get(asset.Tag.SECRET);
    assert.equal(await source.upload(false), false);
    await assert.rejects(source.upload(true), /正在更新/);
    duringUpdate = true;
  });
  await backup.configure(changed, false);
  assert.ok(duringUpdate);
  assert.deepEqual(await source.account(), changed);
  assert.deepEqual(main.scheduledIds(), []);
  assert.equal(await source.upload(false), false);
});

test('a failed scheduler restart still saves the new password and keeps the selected libraries for retry', async t => {
  const { main, backup } = await libraries(t);
  secret = new TextEncoder().encode(JSON.stringify(account));
  t.mock.method(scheduler, 'startWork', () => { throw new Error('unavailable'); });
  assert.equal(await backup.configure(updated, true), false);
  assert.deepEqual(await backup.account(), updated);
  assert.deepEqual(main.scheduledIds(), [main.id]);
  assert.equal(main.value('lastTime'), '1000');
  t.mock.restoreAll();
  assert.equal(await backup.configure(updated, true), true);
  assert.equal(jobs.size, 1);
});
