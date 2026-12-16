import type { IPreview } from './Fog';
import { DatabaseScope, PRIMARY } from './Databases';
import { blockArea } from './Fog';

export interface ILocalView {
  blocks: Map<number, Uint8Array>;
  diff: IPreview;
}

type Execute = (sql: string, values: (number | string)[]) => void;
type Scan = (sql: string, id: number, row: (key: number, bits?: Uint8Array) => void) => Promise<void>;

// A checkpoint shares all unmodified blocks with the live map. The first write
// after it saves the prior bitmap, or NULL if the block did not exist yet.
// All mutations run inside the same transaction as the live fog changes.
export class History {
  private execute: Execute;
  private scan: Scan;

  private tables: DatabaseScope;

  constructor(execute: Execute, scan: Scan, tables: DatabaseScope = new DatabaseScope(PRIMARY)) {
    this.tables = tables;
    this.execute = execute;
    this.scan = scan;
  }

  init(): void {
    this.execute(`CREATE TABLE IF NOT EXISTS ${this.tables.checkpoints} (` +
      'id INTEGER PRIMARY KEY AUTOINCREMENT, created INTEGER NOT NULL, label TEXT NOT NULL, area REAL NOT NULL)', []);
    this.execute(`CREATE TABLE IF NOT EXISTS ${this.tables.prior} (` +
      'checkpoint INTEGER NOT NULL, block INTEGER NOT NULL, bits BLOB, PRIMARY KEY(checkpoint,block)) WITHOUT ROWID', []);
  }

  mark(label: string, area: number): void {
    this.execute(`INSERT INTO ${this.tables.checkpoints}(created,label,area) VALUES (?,?,?)`, [Date.now(), label, area]);
  }

  capture(key: number): void {
    this.execute(`INSERT OR IGNORE INTO ${this.tables.prior}(checkpoint,block,bits) ` +
      `SELECT id,?,(SELECT bits FROM ${this.tables.fog} AS fog WHERE id=?) FROM ${this.tables.checkpoints} ORDER BY id DESC LIMIT 1`, [key, key]);
  }

  replace(write: () => void): void {
    const insert = `INSERT OR IGNORE INTO ${this.tables.prior}(checkpoint,block,bits) SELECT latest.id,fog.id,`;
    const from = ` FROM (SELECT id FROM ${this.tables.checkpoints} ORDER BY id DESC LIMIT 1) latest CROSS JOIN ${this.tables.fog} AS fog`;
    this.execute(insert + 'fog.bits' + from, []);
    write();
    // Blocks found only in the replacement must be absent from older snapshots.
    this.execute(insert + 'NULL' + from, []);
  }

  discard(id: number): void {
    // Preserve the oldest previous value when joining two intervals.
    this.execute(`INSERT OR IGNORE INTO ${this.tables.prior}(checkpoint,block,bits) ` +
      `SELECT older.id,p.block,p.bits FROM (SELECT id FROM ${this.tables.checkpoints} WHERE id<? ORDER BY id DESC LIMIT 1) older ` +
      `CROSS JOIN ${this.tables.prior} p WHERE p.checkpoint=?`, [id, id]);
    this.execute(`DELETE FROM ${this.tables.prior} WHERE checkpoint=?`, [id]);
    this.execute(`DELETE FROM ${this.tables.checkpoints} WHERE id=?`, [id]);
  }

  async read(id: number, current: Map<number, Uint8Array>, area: number): Promise<ILocalView> {
    const blocks = new Map(current);
    const gain = new Uint8Array(512);
    const loss = new Uint8Array(512);
    let added = 0;
    let removed = 0;
    // Across later checkpoints, the earliest change of each key wins.
    await this.scan(`SELECT p.block,p.bits FROM ${this.tables.prior} p JOIN ` +
      `(SELECT block,MIN(checkpoint) AS first_id FROM ${this.tables.prior} WHERE checkpoint>=? GROUP BY block) firsts ` +
      'ON p.block=firsts.block AND p.checkpoint=firsts.first_id ' +
      `LEFT JOIN ${this.tables.fog} AS fog ON fog.id=p.block WHERE p.bits IS NOT fog.bits`, id, (key, bits) => {
      const live = blocks.get(key);
      if (!bits) {
        if (live) removed += blockArea(key, live);
        blocks.delete(key);
        return;
      }
      if (bits.length !== 512) throw new Error('本机快照数据不完整。');
      blocks.set(key, bits);
      // Compute the difference as rows arrive, instead of scanning both maps
      // again on the UI thread after the last batch.
      if (!live) {
        added += blockArea(key, bits);
        return;
      }
      for (let i = 0; i < bits.length; i++) {
        gain[i] = bits[i] & ~live[i];
        loss[i] = live[i] & ~bits[i];
      }
      added += blockArea(key, gain);
      removed += blockArea(key, loss);
    });
    return { blocks, diff: { added, removed, incomingArea: area } };
  }
}
