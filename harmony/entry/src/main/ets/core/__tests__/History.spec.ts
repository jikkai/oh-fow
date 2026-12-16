import { strict as assert } from 'node:assert';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { explored, preview } from '../Fog';
import { History } from '../History';

function bitmap(value: number): Uint8Array {
  const bits = new Uint8Array(512);
  bits[0] = value;
  return bits;
}

function database() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE fog (id INTEGER PRIMARY KEY, bits BLOB NOT NULL)');
  const history = new History((sql, params) => {
    db.prepare(sql).run(...params);
  }, async (sql, id, visit) => {
    for (const row of db.prepare(sql).iterate(id)) visit(Number(row.block), row.bits as Uint8Array | undefined);
  });
  history.init();
  const live = (): Map<number, Uint8Array> => new Map(db.prepare('SELECT * FROM fog').all()
    .map(row => [Number(row.id), row.bits as Uint8Array]));
  const put = (id: number, bits: number) => {
    history.capture(id);
    if (bits) db.prepare('INSERT OR REPLACE INTO fog VALUES (?,?)').run(id, bitmap(bits));
    else db.prepare('DELETE FROM fog WHERE id=?').run(id);
  };
  const mark = () => {
    const snapshot = live();
    history.mark('编辑前', explored(snapshot));
    const id = Number(db.prepare('SELECT MAX(id) AS id FROM checkpoints').get()!.id);
    return {
      id,
      verify: async () => {
        const current = live();
        const result = await history.read(id, current, explored(snapshot));
        assert.deepEqual(result.blocks, snapshot);
        const diff = preview(current, snapshot);
        assert.ok(Math.abs(diff.added - result.diff.added) < 0.001);
        assert.ok(Math.abs(diff.removed - result.diff.removed) < 0.001);
        assert.equal(result.diff.incomingArea, diff.incomingArea);
      }
    };
  };
  return { db, history, live, put, mark };
}

test('saving one edit shares unchanged blocks and keeps the first version across later recording and deletion', async () => {
  const { db, put, mark } = database();
  for (let i = 0; i < 150; i++) put(i, 255);
  const saved = mark();
  await saved.verify();
  put(1, 253);
  put(1, 252);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM prior_blocks').get()!.n, 1);
  put(1, 0);
  put(0xffffffff, 2);
  put(0xffffffff, 6);
  await saved.verify();
  db.close();
});

test('dropping middle and newest snapshots preserves older views across repeated changes and full replacement', async () => {
  const { db, put, history, mark } = database();
  put(1, 3);
  put(2, 4);
  const a = mark();
  put(1, 1);
  const b = mark();
  put(1, 0);
  put(2, 7);
  const c = mark();
  history.replace(() => {
    db.exec('DELETE FROM fog');
    db.prepare('INSERT INTO fog VALUES (?,?)').run(2, bitmap(8));
    db.prepare('INSERT INTO fog VALUES (?,?)').run(3, bitmap(128));
  });
  put(3, 192);
  await a.verify();
  await b.verify();
  await c.verify();
  history.discard(b.id);
  await a.verify();
  await c.verify();
  history.discard(c.id);
  put(3, 0);
  await a.verify();
  history.discard(a.id);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM prior_blocks').get()!.n, 0);
  db.close();
});

test('rollback publishes neither snapshot nor changed bitmap, and a map erased to zero can be recovered', async () => {
  const { db, put, mark, live } = database();
  put(12, 1);
  db.exec('BEGIN');
  mark();
  put(12, 0);
  db.exec('ROLLBACK');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM checkpoints').get()!.n, 0);
  assert.deepEqual(live().get(12), bitmap(1));
  const snapshot = mark();
  put(12, 0);
  await snapshot.verify();
  db.close();
});
