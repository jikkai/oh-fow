import type { SQLInputValue } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks, stripTypeScriptTypes } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

// Exercise the ArkTS storage service against real SQLite. Only the platform
// cursor, task runner and sandbox file APIs need host equivalents.
export function database() {
  const db = new DatabaseSync(':memory:');
  function query(sql: string, args: SQLInputValue[] = []) {
    const rows = db.prepare(sql).all(...args).map(row => Object.values(row));
    let index = -1;
    return {
      goToFirstRow: () => (index = 0) < rows.length,
      goToNextRow: () => ++index < rows.length,
      getString: (col: number) => String(rows[index][col]),
      getLong: (col: number) => Number(rows[index][col]),
      getDouble: (col: number) => Number(rows[index][col]),
      getBlob: (col: number) => rows[index][col],
      isColumnNull: (col: number) => rows[index][col] === null,
      close() {}
    };
  }
  return {
    db,
    executeSync: (sql: string, args: SQLInputValue[] = []) => db.prepare(sql).run(...args),
    querySqlSync: query,
    queryByStep: async (sql: string, args: SQLInputValue[]) => query(sql, args),
    batchInsertSync(table: string, batch: { id: number; bits: Uint8Array }[]) {
      const insert = db.prepare('INSERT INTO ' + table + '(id,bits) VALUES (?,?)');
      for (const row of batch) insert.run(row.id, row.bits);
      return batch.length;
    },
    beginTransaction: () => db.exec('BEGIN'),
    commit: () => db.exec('COMMIT'),
    rollBack: () => db.exec('ROLLBACK'),
    close: async () => db.close()
  };
}

class Task {
  run: () => unknown;
  constructor(call: (...args: unknown[]) => unknown, ...args: unknown[]) {
    this.run = () => call(...args);
  }
}

const platform = {
  compareTiles: createRequire(import.meta.url)('../../../../../../build/mist.node').compareTiles,
  relationalStore: {
    SecurityLevel: { S3: 3 },
    getRdbStore: async (context: { store: ReturnType<typeof database> }) => context.store
  },
  util: { generateRandomUUID: () => randomUUID() },
  fileIo: {},
  taskpool: { Task, execute: async (task: Task) => task.run() },
  zlib: {}, picker: {}
};

const key = Symbol.for('fow.storage.tests');
Reflect.set(globalThis, key, platform);
const sourceUrl = new URL('../Storage.ets', import.meta.url);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL !== sourceUrl.href || (!name.startsWith('@kit.') && name !== 'libmist.so')) return next(name, context);
    const source = 'export const { ' + Object.keys(platform).join(', ') + ' } = globalThis[Symbol.for("fow.storage.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  },
  load(url, context, next) {
    if (url !== sourceUrl.href) return next(url, context);
    const arkts = readFileSync(sourceUrl, 'utf8').replace(/^@Concurrent$/gm, '');
    return { shortCircuit: true, format: 'module', source: stripTypeScriptTypes(arkts) };
  }
});
export const { Storage, emptySession } = await import(sourceUrl.href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);
