import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { zipSync, zlibSync } from 'fflate';
import { encode, encodeVrss } from '../../core/Archive';
import { PRIMARY } from '../../core/Databases';
import { Drawing } from '../../core/Drawing';
import { Eraser } from '../../core/Eraser';
import { coordinate, explored, mergeChanges, preview, WORLD } from '../../core/Fog';
import { readRingMode } from '../../core/LevelProgress';
import { tileName } from '../../core/Model';
import { database, emptySession, Storage } from './sqlite';

function tile(value: number) {
  const bits = new Uint8Array(512);
  bits[0] = value;
  return new Map([[0x80000000, bits]]);
}

test('snapshot previews and confirmed restores preserve unchanged, overlapping and one-sided blocks at all latitudes', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  const local = tile(3);
  const remote = tile(6);
  let seed = 103;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  for (const id of [0, 0xffffffff, 0x80003fff, 0x14113344, 0xf0000000, 0x1ff, 0x7fffffff]) {
    const a = Uint8Array.from({ length: 512 }, () => random() >>> 24);
    const b = a.slice();
    if (id !== 0x1ff) {
      b[0] ^= 1;
      b[511] ^= 0x80;
    }
    if (id !== 0xf0000000) local.set(id, a);
    if (id !== 0x14113344) remote.set(id, b);
  }
  const compress = async (bytes: Uint8Array) => zlibSync(bytes);
  const fwss = await encode(remote, compress);
  const vrss = await encodeVrss(remote, compress);
  const initial = await main.inspect(fwss);
  assert.deepEqual(initial.incoming, remote);
  assert.equal(initial.diff.removed, 0);
  assert.ok(Math.abs(initial.diff.added - explored(remote)) < 0.001);
  main.persist(emptySession(), local, explored(local));
  const expected = preview(local, remote);
  for (const bytes of [fwss, vrss]) {
    const plan = await main.inspect(bytes);
    assert.deepEqual(plan.incoming, remote);
    assert.ok(Math.abs(plan.diff.added - expected.added) < 0.001);
    assert.ok(Math.abs(plan.diff.removed - expected.removed) < 0.001);
    assert.ok(Math.abs(plan.diff.incomingArea - expected.incomingArea) < 0.001);
    assert.equal(main.files().length, 0);
  }
  const saved = new Map(local);
  const merged = new Map([...local, ...mergeChanges(local, remote)]);
  const first = await main.inspect(vrss);
  main.restore(first, false);
  assert.deepEqual(main.blocks, merged);
  assert.throws(() => main.restore(first, true), /重新预览/);
  const before = await main.select({}, main.files()[0]);
  assert.deepEqual(before.incoming, saved);
  main.restore(await main.inspect(fwss), true);
  assert.deepEqual((await Storage.open({ store })).blocks, remote);
  const identical = await main.inspect(fwss);
  assert.equal(identical.diff.added, 0);
  assert.equal(identical.diff.removed, 0);
  assert.deepEqual(identical.incoming, remote);
});

test('preview rejects damaged containers, invalid block references and corrupt zlib data before any write', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  main.persist(emptySession(), tile(7), explored(tile(7)));
  const pack = (data: Uint8Array) => zipSync({ ['Model/*/' + tileName(0)]: data });
  const raw = new Uint8Array(32768 + 515);
  raw[0] = 1;
  raw[32768] = 1;
  const invalid = zlibSync(raw);
  invalid[invalid.length - 1] ^= 1;
  await assert.rejects(main.inspect(pack(invalid)), /校验/);
  const broken = pack(zlibSync(raw));
  broken[new DataView(broken.buffer).getUint32(broken.length - 6, true) + 16] ^= 1;
  await assert.rejects(main.inspect(broken), /校验/);
  for (const row of [1, 2, 255]) {
    raw[2] = row;
    await assert.rejects(main.inspect(pack(zlibSync(raw))), /索引/);
  }
  await assert.rejects(main.inspect(pack(zlibSync(raw.slice(0, -1)))), /长度/);
  await assert.rejects(main.inspect(pack(zlibSync(new Uint8Array(32768)))), /有效/);
  assert.deepEqual(main.blocks, tile(7));
  assert.equal(main.files().length, 0);
});

test('the primary preserves its blocks and preferences across creation, switching and restart', async t => {
  const store = database();
  t.after(() => store.db.close());
  const original = await Storage.open({ store });
  assert.equal(original.databaseName, 'Primary');
  original.persist(emptySession(), tile(1), explored(tile(1)));
  const revision = original.revision;
  original.save('connected', '1');
  original.save('daily', '1');
  original.save('lastDay', 'yesterday');
  original.save('satellite', '1');
  original.save('trackMode', '高速');
  const rule = JSON.stringify({ enabled: true, networks: ['Home'] });
  original.save('wifiStop', rule);
  original.save('keepScreenOn', '1');
  original.save('levelRing', '本次点阵');
  original.save('appearance', '深色');
  original.save('language', 'en');
  original.snapshot();
  const flight = original.createDatabase('Flight');
  assert.equal(flight.blocks.size, 0);
  assert.equal(flight.files().length, 0);
  assert.equal(flight.value('connected'), '1');
  assert.equal(flight.value('satellite'), '1');
  assert.equal(flight.value('traffic'), '');
  flight.save('traffic', '1');
  assert.equal(flight.value('trackMode'), '高速');
  assert.equal(flight.value('wifiStop'), rule);
  assert.equal(flight.value('keepScreenOn'), '1');
  assert.equal(flight.value('levelRing'), '本次点阵');
  assert.equal(flight.value('appearance'), '深色');
  assert.equal(flight.value('language'), 'en');
  flight.save('language', 'zh-TW');
  flight.save('appearance', '浅色');
  flight.save('levelRing', '仅等级');
  flight.save('keepScreenOn', '');
  flight.save('trackMode', '常规');
  assert.equal(flight.value('lastDay'), '');
  assert.deepEqual(flight.scheduledIds(), [PRIMARY]);
  flight.persist(emptySession(), tile(3), explored(tile(3)));
  flight.snapshot();
  flight.save('daily', '1');
  flight.save('lastDay', 'today');
  const reopened = await Storage.open({ store });
  assert.equal(reopened.remoteName, 'Flight');
  assert.deepEqual(reopened.blocks, tile(3));
  assert.deepEqual(reopened.scheduledIds(), [PRIMARY, flight.id]);
  assert.equal(reopened.forBackup(PRIMARY).value('lastDay'), 'yesterday');
  const main = reopened.useDatabase(PRIMARY);
  assert.equal(main.value('traffic'), '1');
  assert.equal(main.value('trackMode'), '常规');
  assert.equal(main.value('keepScreenOn'), '');
  assert.equal(readRingMode(main.value('levelRing')), '仅等级');
  assert.equal(main.value('appearance'), '浅色');
  assert.equal(main.value('language'), 'zh-TW');
  assert.deepEqual(main.blocks, tile(1));
  assert.equal(main.revision, revision);
  assert.equal(main.files().length, 1);
  assert.equal(main.value('lastDay'), 'yesterday');
  assert.equal((await Storage.open({ store })).id, PRIMARY);
});

test('switching archive targets isolates same-numbered snapshots, restores and WebDAV progress', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  main.persist(emptySession(), tile(1), explored(tile(1)));
  main.snapshot();
  main.save('lastTime', '123');
  main.save('backedUp', String(main.revision));
  const original = await main.select({}, main.files()[0]);
  const flight = main.createDatabase('Flight');
  flight.persist(emptySession(), tile(2), explored(tile(2)));
  flight.snapshot();
  assert.equal(flight.files()[0].checkpoint, main.files()[0].checkpoint);
  assert.equal(flight.value('lastTime'), '');
  assert.throws(() => flight.restore(original, false), /重新预览/);
  const plan = await flight.select({}, flight.files()[0]);
  assert.deepEqual(plan.incoming, tile(2));
  flight.remove(flight.files()[0]);
  const active = flight.useDatabase(PRIMARY);
  assert.throws(() => active.restore(plan, false), /重新预览/);
  assert.equal(active.value('lastTime'), '123');
  assert.equal(active.value('backedUp'), String(active.revision));
  assert.deepEqual((await active.select({}, active.files()[0])).incoming, tile(1));
  assert.deepEqual(active.useDatabase(flight.id).files(), []);
});

test('renaming the primary survives a restart and preserves the WebDAV directory', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  const flight = main.createDatabase('Flight');
  flight.renameDatabase(PRIMARY, '主数据库');
  const reopened = await Storage.open({ store });
  assert.equal(reopened.databaseName, 'Flight');
  const renamed = reopened.useDatabase(PRIMARY);
  assert.equal(renamed.databaseName, '主数据库');
  assert.equal(renamed.remoteName, 'Primary');
});

test('a stale local checkpoint cannot read, export or delete the same checkpoint number in another library', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  main.persist(emptySession(), tile(1), explored(tile(1)));
  main.snapshot();
  const stale = main.files()[0];
  const flight = main.createDatabase('Flight');
  flight.persist(emptySession(), tile(2), explored(tile(2)));
  flight.snapshot();
  await assert.rejects(flight.select({}, stale), /数据库已变化/);
  await assert.rejects(flight.exportFile({}, 'FWSS', stale), /数据库已变化/);
  assert.throws(() => flight.remove(stale), /数据库已变化/);
  assert.deepEqual((await flight.select({}, flight.files()[0])).incoming, tile(2));
});

test('merging adds only new cells, leaves the source unchanged and preserves each checkpoint independently', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  main.persist(emptySession(), tile(1), explored(tile(1)));
  const other = main.createDatabase('Flight');
  other.persist(emptySession(), tile(2), explored(tile(2)));
  other.snapshot();
  const active = other.useDatabase(PRIMARY);
  const plan = await active.inspectDatabase(other.id);
  assert.throws(() => active.restore(plan, true));
  active.restore(plan, false);
  assert.deepEqual(active.blocks, tile(3));
  assert.throws(() => active.restore(plan, false));
  const before = await active.select({}, active.files()[0]);
  assert.deepEqual(before.incoming, tile(1));
  const source = active.useDatabase(other.id);
  assert.deepEqual(source.blocks, tile(2));
  assert.deepEqual((await source.select({}, source.files()[0])).incoming, tile(2));
  assert.throws(() => source.restore(plan, false));
  assert.equal((await source.inspectDatabase(PRIMARY)).diff.added, explored(tile(1)));
});

test('recording, reserved names, active backup leases and primary protection guard database management', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  for (const name of [' ', '../test', 'PRIMARY', 'x/y', 'x\\y', '..']) assert.throws(() => main.createDatabase(name));
  const flight = main.createDatabase('Flight');
  assert.throws(() => flight.deleteDatabase(PRIMARY));
  assert.throws(() => flight.deleteDatabase(flight.id));
  assert.throws(() => flight.createDatabase(' flight '));
  flight.persist({ ...emptySession(), active: true }, tile(2), explored(tile(2)));
  assert.throws(() => flight.useDatabase(PRIMARY));
  assert.throws(() => flight.createDatabase('Test'));
  flight.persist(emptySession(), new Map(), flight.area);
  flight.save('lease', String(Date.now() + 100000));
  const active = flight.useDatabase(PRIMARY);
  assert.throws(() => active.deleteDatabase(flight.id));
  assert.throws(() => active.renameDatabase(flight.id, '旅行'));
  flight.save('lease', '');
  flight.save('lastTime', '123');
  active.renameDatabase(flight.id, '旅行');
  const renamed = active.forBackup(flight.id);
  assert.equal(renamed.remoteName, '旅行');
  assert.equal(renamed.value('lastTime'), '');
  assert.deepEqual(renamed.blocks, tile(2));
  active.deleteDatabase(flight.id);
  assert.throws(() => active.useDatabase(flight.id));
  assert.equal(active.createDatabase('旅行').blocks.size, 0);
});

test('saving only the drawn cells protects the original library and restores an initially empty one', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  main.persist(emptySession(), tile(1), explored(tile(1)));
  const flight = main.createDatabase('Flight');
  const drawing = new Drawing(flight.blocks, flight.revision);
  drawing.stroke([coordinate(60, WORLD / 2), coordinate(75, WORLD / 2)]);
  assert.equal(flight.area, 0);
  assert.equal(flight.files().length, 0);
  flight.saveEdit(drawing);
  assert.throws(() => flight.saveEdit(drawing));
  const reopened = await Storage.open({ store });
  assert.deepEqual(reopened.blocks, drawing.blocks);
  assert.ok(Math.abs(reopened.area - drawing.added) < 0.00001);
  assert.equal(reopened.files().length, 1);
  const before = await reopened.select({}, reopened.files()[0]);
  assert.equal(before.incoming.size, 0);
  assert.equal(before.diff.removed, reopened.area);
  reopened.restore(before, true);
  assert.equal(reopened.area, 0);
  assert.equal((await Storage.open({ store })).blocks.size, 0);
  const primary = reopened.useDatabase(PRIMARY);
  assert.deepEqual(primary.blocks, tile(1));
  assert.equal(primary.files().length, 0);
});

test('no-op, wrong-library and active recording edits cannot write blocks or checkpoints', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  const draw = new Drawing(main.blocks, main.revision);
  draw.vertex(coordinate(0, WORLD / 2));
  const other = main.createDatabase('Other');
  assert.throws(() => main.saveEdit(draw));
  assert.throws(() => other.saveEdit(draw));
  other.persist({ ...emptySession(), active: true }, new Map(), 0);
  const edit = new Drawing(other.blocks, other.revision);
  edit.vertex(coordinate(1, WORLD / 2));
  assert.throws(() => other.saveEdit(edit));
  other.persist(emptySession(), new Map(), 0);
  assert.equal(other.files().length, 0);
  other.saveEdit(edit);
  const overlap = new Drawing(other.blocks, other.revision);
  overlap.vertex(coordinate(1, WORLD / 2));
  other.saveEdit(overlap);
  assert.equal(other.files().length, 1);
  const eraser = new Eraser(other.blocks, other.revision);
  assert.ok(eraser.eraseCell({ x: 1, y: WORLD / 2 }));
  other.saveEdit(eraser);
  assert.equal(other.area, 0);
  assert.deepEqual((await other.select({}, other.files()[0])).incoming, edit.blocks);
});

test('drawing rolls the checkpoint and all edited blocks back together after a failed write', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  main.persist(emptySession(), tile(1), explored(tile(1)));
  const drawing = new Drawing(main.blocks, main.revision);
  drawing.stroke([coordinate(60, WORLD / 2), coordinate(75, WORLD / 2)]);
  store.db.exec("CREATE TRIGGER full BEFORE INSERT ON fog WHEN NEW.id != 2147483648 BEGIN SELECT RAISE(ABORT, 'full'); END");
  assert.throws(() => main.saveEdit(drawing), /full/);
  assert.deepEqual(main.blocks, tile(1));
  assert.deepEqual((await Storage.open({ store })).blocks, tile(1));
  assert.equal(main.files().length, 0);
  store.db.exec('DROP TRIGGER full');
  main.saveEdit(drawing);
  assert.deepEqual(main.blocks, drawing.blocks);
  assert.deepEqual((await main.select({}, main.files()[0])).incoming, tile(1));
});

test('recording highlights keep only new bits through restart and rollback, clearing without erasing the map', async t => {
  const store = database();
  t.after(() => store.db.close());
  const main = await Storage.open({ store });
  main.persist(emptySession(), tile(1), explored(tile(1)));
  const session = { ...emptySession(), active: true, started: 1000 };
  main.persist(session, tile(3), explored(tile(3)));
  assert.deepEqual(main.highlights, tile(2));
  main.persist(session, tile(7), explored(tile(7)));
  const resumed = await Storage.open({ store });
  assert.deepEqual(resumed.highlights, tile(6));
  assert.deepEqual(resumed.blocks, tile(7));
  store.db.exec("CREATE TRIGGER failWrite BEFORE INSERT ON fog BEGIN SELECT RAISE(ABORT,'disk full'); END");
  assert.throws(() => resumed.persist(session, tile(15), explored(tile(15))), /disk full/);
  assert.deepEqual(resumed.highlights, tile(6));
  assert.deepEqual((await Storage.open({ store })).highlights, tile(6));
  resumed.persist({ ...session, active: false }, new Map(), resumed.area);
  assert.equal(resumed.highlights.size, 0);
  const fresh = await Storage.open({ store });
  assert.deepEqual(fresh.blocks, tile(7));
  fresh.persist({ ...session, started: 2000 }, new Map(), fresh.area);
  assert.equal((await Storage.open({ store })).highlights.size, 0);
});
