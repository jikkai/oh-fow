import type { IDatabase } from '../core/Databases';
import type { Bitmap, IComparison, IMapDelta } from '../core/Comparison';
import type { Eraser } from '../core/Eraser';
import type { IDailyGain } from '../core/ExplorationCard';
import type { IExploration } from '../core/Exploration';
import type { SnapshotFormat } from '../core/Archive';
import type { common } from '@kit.AbilityKit';
import type { IPreview } from '../core/Fog';
import type { IStyle } from '../core/Mist';
import { zlib } from '@kit.BasicServicesKit';
import { taskpool, util } from '@kit.ArkTS';
import { relationalStore } from '@kit.ArkData';
import { fileIo as fs, picker } from '@kit.CoreFileKit';
import { compareTiles } from 'libmist.so';
import { archiveTiles, decode, sameBlocks, encode, encodeVrss, FILE_LIMIT, snapshotName } from '../core/Archive';
import { databaseName, DatabaseScope, PRIMARY } from '../core/Databases';
import { comparison } from '../core/Comparison';
import { Drawing } from '../core/Drawing';
import { dailyGain } from '../core/ExplorationCard';
import { Exploration } from '../core/Exploration';
import { History } from '../core/History';
import { GPX_LIMIT, parseGpx } from '../core/Gpx';
import { expand, flatten, mergeChanges, preview } from '../core/Fog';

export interface ISession {
  active: boolean;
  started: number;
  saved: number;
  elapsed: number;
  gained: number;
  startRank?: number;
  lastFix?: number;
  breaks?: number;
  filtered?: string;
  samples?: number;
  accepted?: number;
  gapTime?: number;
}

export interface ICheckpoint {
  database: string;
  checkpoint: number;
  name: string;
  time: number;
  area: number;
}

export interface IRestore {
  format: SnapshotFormat | 'GPX' | '本机快照' | '数据库';
  database: string;
  segments?: number;
  points?: number;
  splits?: number;
  skipped?: number;
  revision: number;
  incoming: Map<number, Uint8Array>;
  diff: IPreview;
}

export function emptySession(): ISession {
  return { active: false, started: 0, saved: 0, elapsed: 0, gained: 0 };
}

interface IUnpacked {
  format: SnapshotFormat | 'GPX';
  segments?: number;
  points?: number;
  splits?: number;
  skipped?: number;
  changed: ArrayBuffer;
  missing?: ArrayBuffer;
  diff: IPreview;
}

@Concurrent
async function pack(buffer: ArrayBuffer, format: SnapshotFormat, source?: Uint8Array): Promise<Uint8Array> {
  const blocks = expand(buffer);
  const zip = zlib.createZipSync();
  const compress = async (raw: Uint8Array): Promise<Uint8Array> => {
    const dest = new ArrayBuffer(await zip.compressBound(raw.length));
    const result = await zip.compress(dest, raw.buffer, raw.length);
    if (result.status !== zlib.ReturnStatus.OK) throw new Error('存档压缩失败。');
    return new Uint8Array(dest, 0, result.destLen).slice();
  };
  const data = format === 'VRSS' ? await encodeVrss(blocks, compress, source) : await encode(blocks, compress);
  const verified = decode(data);
  if (verified.format !== format || !sameBlocks(verified.blocks, blocks)) throw new Error('生成的快照与本机数据不一致。');
  return data;
}

@Concurrent
function compareDatabases(local: ArrayBuffer, incoming: ArrayBuffer): IPreview {
  return preview(expand(local), expand(incoming));
}

@Concurrent
function snapshotDelta(file: Uint8Array, base: ArrayBuffer): IMapDelta {
  const archive = archiveTiles(file);
  return compareTiles(base, archive.ids, archive.tiles);
}

export async function snapshotBlocks(file: Uint8Array): Promise<Bitmap> {
  const task = new taskpool.Task(snapshotDelta, file, new ArrayBuffer(0));
  const result = await taskpool.execute(task) as IMapDelta;
  return expand(result.changed);
}

export async function compareSnapshot(file: Uint8Array, base: Bitmap, reverse: boolean): Promise<IComparison> {
  const task = new taskpool.Task(snapshotDelta, file, flatten(base));
  const result = await taskpool.execute(task) as IMapDelta;
  return comparison(base, result, reverse);
}

@Concurrent
function unpack(file: Uint8Array, local: ArrayBuffer, area: number, gpx: boolean): IUnpacked {
  if (gpx) {
    const text = util.TextDecoder.create('utf-8', { fatal: true }).decodeToString(file);
    const track = parseGpx(text);
    return { format: 'GPX', points: track.points, segments: track.segments, splits: track.splits, skipped: track.skipped,
      changed: flatten(track.blocks), diff: preview(expand(local), track.blocks) };
  }
  const archive = archiveTiles(file);
  const delta = compareTiles(local, archive.ids, archive.tiles);
  return { format: archive.format, changed: delta.changed, missing: delta.missing,
    diff: { added: delta.added, removed: delta.removed, incomingArea: Math.max(0, area + delta.added - delta.removed) } };
}

export async function archive(blocks: Map<number, Uint8Array>, format: SnapshotFormat = 'FWSS', source?: Uint8Array): Promise<Uint8Array> {
  return await taskpool.execute(new taskpool.Task(pack, flatten(blocks), format, source)) as Uint8Array;
}

function read(path: string, limit: number = FILE_LIMIT): Uint8Array {
  const file = fs.openSync(path, fs.OpenMode.READ_ONLY);
  try {
    const size = fs.statSync(file.fd).size;
    if (size <= 0 || size > limit) throw new Error('文件为空或超过 ' + limit / 1048576 + ' MiB。');
    const data = new Uint8Array(size);
    const chunk = new ArrayBuffer(Math.min(size, 1024 * 1024));
    let offset = 0;
    while (offset < size) {
      const count = fs.readSync(file.fd, chunk, { length: Math.min(chunk.byteLength, size - offset) });
      if (!count) throw new Error('文件读取不完整。');
      data.set(new Uint8Array(chunk, 0, count), offset);
      offset += count;
    }
    return data;
  } finally {
    fs.closeSync(file);
  }
}

function write(path: string, data: Uint8Array): void {
  const file = fs.openSync(path, fs.OpenMode.WRITE_ONLY | fs.OpenMode.CREATE | fs.OpenMode.TRUNC);
  try {
    const written = fs.writeSync(file.fd, data.buffer, { length: data.length });
    if (written !== data.length) throw new Error('文件写入不完整。');
    fs.fsyncSync(file.fd);
  } finally {
    fs.closeSync(file);
  }
}

export class Storage {
  private db: relationalStore.RdbStore;
  private scope: DatabaseScope;
  private history: History;
  private exploration?: Exploration;
  blocks: Map<number, Uint8Array> = new Map();
  highlights = new Map<number, Uint8Array>();
  session: ISession = emptySession();
  today: IDailyGain = { day: '', area: 0 };
  revision = 0;
  changedKeys: number[] = [];
  area = 0;
  style: IStyle = { white: false, heavy: false, width: 1 };

  private constructor(db: relationalStore.RdbStore, id: string) {
    this.db = db;
    this.scope = new DatabaseScope(id);
    this.history = new History((sql, args) => {
      db.executeSync(sql, args);
    }, async (sql, id, visit) => {
      // Step a single cursor. A windowed result set can re-run the entire
      // grouped query for each window when previewing a large replacement.
      const rows = await db.queryByStep(sql, [id]);
      try {
        let sliceStart = Date.now();
        while (rows.goToNextRow()) {
          visit(rows.getLong(0), rows.isColumnNull(1) ? undefined : rows.getBlob(1));
          if (Date.now() - sliceStart >= 12) {
            await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
            sliceStart = Date.now();
          }
        }
      } finally {
        rows.close();
      }
    }, this.scope);
  }

  static async open(context: common.Context): Promise<Storage> {
    const db = await relationalStore.getRdbStore(context, {
      name: 'exploration.db', securityLevel: relationalStore.SecurityLevel.S3
    });
    try {
      const primary = new Storage(db, PRIMARY);
      return primary.transaction(() => {
        db.executeSync('CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, data TEXT NOT NULL)');
        db.executeSync('CREATE TABLE IF NOT EXISTS libraries (id TEXT PRIMARY KEY, name TEXT NOT NULL, area REAL NOT NULL)');
        db.executeSync('CREATE TABLE IF NOT EXISTS recording_cells (library TEXT, block INTEGER, bits BLOB NOT NULL, ' +
          'PRIMARY KEY(library, block)) WITHOUT ROWID');
        db.executeSync('INSERT OR IGNORE INTO libraries VALUES (?,?,0)', [PRIMARY, PRIMARY]);
        primary.initialize();
        const id = primary.value('activeDatabase') || PRIMARY;
        const selected = id === PRIMARY ? primary : primary.member(id);
        selected.load();
        return selected;
      });
    } catch (error) {
      await db.close();
      throw error as Error;
    }
  }

  private initialize(): void {
    this.db.executeSync('CREATE TABLE IF NOT EXISTS ' + this.scope.fog + ' (id INTEGER PRIMARY KEY, bits BLOB NOT NULL)');
    this.history.init();
  }

  private load(): void {
    const rows = this.db.querySqlSync('SELECT id, bits FROM ' + this.scope.fog);
    try {
      while (rows.goToNextRow()) {
        const bytes = rows.getBlob(1);
        if (bytes.length !== 512) throw new Error('本机数据不完整，请检查存储。');
        this.blocks.set(rows.getLong(0), bytes);
      }
    } finally {
      rows.close();
    }
    this.revision = Number(this.value('revision') || '0');
    const today = this.value('dailyGain');
    if (today) {
      try {
        const gain = JSON.parse(today) as IDailyGain;
        if (typeof gain.day === 'string' && Number.isFinite(gain.area) && gain.area >= 0) this.today = gain;
      } catch { /* A broken daily counter must not prevent opening a library. */ }
    }
    const session = this.value('session');
    if (session) this.session = JSON.parse(session) as ISession;
    if (this.session.active) {
      const recent = this.db.querySqlSync('SELECT block,bits FROM recording_cells WHERE library=?', [this.id]);
      try {
        while (recent.goToNextRow()) this.highlights.set(recent.getLong(0), recent.getBlob(1));
      } finally {
        recent.close();
      }
    }
    const style = this.value('style');
    if (style) this.style = JSON.parse(style) as IStyle;
    // Build the index during the required area scan so opening Exploration
    // never needs to walk the entire library again after a cold start.
    this.exploration = new Exploration(this.blocks);
    this.area = this.exploration.area;
    this.db.executeSync('UPDATE libraries SET area=? WHERE id=? AND area<>?', [this.area, this.id, this.area]);
  }

  get id(): string {
    return this.scope.id;
  }

  get statistics(): IExploration {
    if (!this.exploration) this.exploration = new Exploration(this.blocks);
    return this.exploration.summary();
  }

  databases(): IDatabase[] {
    const entries: IDatabase[] = [];
    const rows = this.db.querySqlSync('SELECT id,name,area FROM libraries ORDER BY rowid');
    try {
      while (rows.goToNextRow()) {
        entries.push({ id: rows.getString(0), name: rows.getString(1), area: rows.getDouble(2) });
      }
    } finally {
      rows.close();
    }
    return entries;
  }

  private entry(id: string): IDatabase {
    const entry = this.databases().find(item => item.id === id);
    if (!entry) throw new Error('数据库已不存在。');
    return entry;
  }

  get databaseName(): string {
    return this.entry(this.id).name;
  }

  get remoteName(): string {
    return this.id === PRIMARY ? PRIMARY : this.databaseName;
  }

  private member(id: string): Storage {
    return new Storage(this.db, this.entry(id).id);
  }

  private requireIdle(): void {
    if (this.session.active) throw new Error('请先结束记录，再管理数据库。');
    if ((this.value('activeDatabase') || PRIMARY) !== this.id) throw new Error('当前数据库已变化，请重新打开。');
  }

  createDatabase(input: string): Storage {
    return this.transaction(() => {
      this.requireIdle();
      const name = databaseName(input, this.databases());
      const id = util.generateRandomUUID(true).replace(/-/g, '');
      const next = new Storage(this.db, id);
      this.db.executeSync('INSERT INTO libraries VALUES (?,?,0)', [id, name]);
      next.initialize();
      next.style = this.style;
      this.save('activeDatabase', id);
      return next;
    });
  }

  useDatabase(id: string): Storage {
    return this.transaction(() => {
      this.requireIdle();
      const next = this.member(id);
      next.load();
      this.save('activeDatabase', id);
      return next;
    });
  }

  renameDatabase(id: string, input: string): void {
    this.transaction(() => {
      this.requireIdle();
      const other = this.member(id);
      other.requireNoBackup();
      const name = databaseName(input, this.databases(), id);
      if (name === other.databaseName) return;
      this.db.executeSync('UPDATE libraries SET name=? WHERE id=?', [name, id]);
      if (id !== PRIMARY) other.clearBackupState();
    });
  }

  deleteDatabase(id: string): void {
    this.transaction(() => {
      this.requireIdle();
      if (id === PRIMARY || id === this.id) throw new Error('无法删除主数据库或当前数据库。');
      const other = this.member(id);
      other.requireNoBackup();
      this.db.executeSync('DROP TABLE ' + other.scope.prior);
      this.db.executeSync('DROP TABLE ' + other.scope.checkpoints);
      this.db.executeSync('DROP TABLE ' + other.scope.fog);
      this.db.executeSync('DELETE FROM recording_cells WHERE library=?', [id]);
      this.db.executeSync('DELETE FROM meta WHERE name LIKE ?', [id + '/%']);
      this.db.executeSync('DELETE FROM libraries WHERE id=?', [id]);
    });
  }

  async inspectDatabase(id: string): Promise<IRestore> {
    this.requireIdle();
    if (id === this.id) throw new Error('请选择其他数据库。');
    const revision = this.revision;
    const other = this.member(id);
    this.transaction(() => other.load());
    const task = new taskpool.Task(compareDatabases, flatten(this.blocks), flatten(other.blocks));
    const diff = await taskpool.execute(task) as IPreview;
    return { format: '数据库', database: this.id, revision, incoming: other.blocks, diff };
  }

  private requireNoBackup(): void {
    if (Number(this.value('lease')) > Date.now()) throw new Error('备份正在进行，请稍后再操作。');
  }

  private clearBackupState(): void {
    for (const key of ['lastDay', 'lastTime', 'latestSnapshot', 'backedUp', 'lastDigest', 'backupError']) this.save(key, '');
  }

  // The shared credential can be replaced before SQLite commits. Bind all
  // uploads to the last confirmed destination, even across a process restart.
  rememberDestination(target: string): void {
    this.transaction(() => {
      if (!this.value('connected')) throw new Error('请先连接 WebDAV。');
      const stored = this.value('davTarget');
      if (stored && stored !== target) throw new Error('WebDAV 目标已变化，请重新连接。');
      if (!stored) this.save('davTarget', target);
    });
  }

  beginConnectionChange(unknown: boolean): string {
    return this.transaction(() => {
      const now = Date.now();
      if (Number(this.value('davLease')) > now) throw new Error('正在更新 WebDAV 连接，请稍后再试。');
      this.checkBackupLeases();
      const lease = String(now + 60000);
      this.save('davLease', lease);
      // With no old credential or target, even a restart during save must
      // require confirmation before trusting a new account for daily uploads.
      if (unknown) this.save('davTarget', 'unconfirmed');
      return lease;
    });
  }

  endConnectionChange(lease: string): void {
    this.transaction(() => {
      if (this.value('davLease') === lease) this.save('davLease', '');
    });
  }

  updateConnection(lease: string, target: string, keep: boolean): void {
    this.transaction(() => {
      if (this.value('davLease') !== lease) throw new Error('WebDAV 连接已变化，请重试。');
      this.checkBackupLeases();
      const previous = this.value('davTarget');
      if (keep && (!target || !this.value('connected') || (previous !== 'unconfirmed' && previous !== target))) {
        throw new Error('WebDAV 目标已变化，请重新确认。');
      }
      this.save('connected', target ? '1' : '');
      this.save('davTarget', target);
      for (const entry of this.databases()) {
        const other = new Storage(this.db, entry.id);
        if (keep) {
          other.save('backupError', '');
        } else {
          other.save('daily', '');
          other.clearBackupState();
        }
      }
    });
  }

  private checkBackupLeases(): void {
    for (const entry of this.databases()) new Storage(this.db, entry.id).requireNoBackup();
  }

  scheduledIds(): string[] {
    return this.databases().filter(entry => new Storage(this.db, entry.id).value('daily') === '1')
      .map(entry => entry.id);
  }

  // The scheduler reads a separate view without changing the active library.
  forBackup(id: string): Storage {
    return this.transaction(() => {
      const other = this.member(id);
      other.load();
      return other;
    });
  }

  close(): Promise<void> {
    return this.db.close();
  }

  transaction<T>(work: () => T): T {
    this.db.beginTransaction();
    try {
      const result = work();
      this.db.commit();
      return result;
    } catch (e) {
      this.db.rollBack();
      throw e as Error;
    }
  }

  value(key: string): string {
    const result = this.db.querySqlSync('SELECT data FROM meta WHERE name=?', [this.scope.key(key)]);
    try {
      return result.goToFirstRow() ? result.getString(0) : '';
    } finally {
      result.close();
    }
  }

  save(key: string, value: string): void {
    this.db.executeSync('INSERT OR REPLACE INTO meta (name,data) VALUES (?,?)', [this.scope.key(key), value]);
  }

  persist(session: ISession, changed: Map<number, Uint8Array>, area: number, replace: boolean = false,
    checkpoint?: string): void {
    const revision = this.revision + (changed.size || replace ? 1 : 0);
    const recent = new Map<number, Uint8Array>();
    const ended = this.session.active && !session.active;
    const today: IDailyGain = replace ? { day: '', area: 0 } :
      session.active && area > this.area ? dailyGain(this.today, session.saved, area - this.area) : this.today;
    this.transaction(() => {
      if (ended) this.db.executeSync('DELETE FROM recording_cells WHERE library=?', [this.id]);
      if (checkpoint) this.history.mark(checkpoint, this.area);
      if (replace) {
        this.history.replace(() => {
          this.db.executeSync('DELETE FROM ' + this.scope.fog);
          let batch: relationalStore.ValuesBucket[] = [];
          const flush = (): void => {
            if (batch.length && this.db.batchInsertSync(this.scope.fog, batch) !== batch.length) {
              throw new Error('存档写入不完整，已回滚。');
            }
            batch = [];
          };
          changed.forEach((bits: Uint8Array, id: number) => {
            batch.push({ id, bits });
            if (batch.length === 400) flush();
          });
          flush();
        });
      } else {
        changed.forEach((bits: Uint8Array, id: number) => {
          this.history.capture(id);
          // Store only bits first visited during this session, in the same transaction
          // as the committed fog. This survives an interruption without a point log.
          if (session.active && bits.length) {
            const before = this.blocks.get(id);
            const delta = this.highlights.get(id)?.slice() ?? new Uint8Array(512);
            for (let i = 0; i < bits.length; i++) delta[i] |= bits[i] & ~(before?.[i] ?? 0);
            this.db.executeSync('INSERT OR REPLACE INTO recording_cells VALUES (?,?,?)', [this.id, id, delta]);
            recent.set(id, delta);
          }
          if (!bits.length) this.db.executeSync('DELETE FROM ' + this.scope.fog + ' WHERE id=?', [id]);
          else this.db.executeSync('INSERT OR REPLACE INTO ' + this.scope.fog + ' (id,bits) VALUES (?,?)', [id, bits]);
        });
      }
      if (today !== this.today) this.save('dailyGain', JSON.stringify(today));
      this.save('session', JSON.stringify(session));
      if (revision !== this.revision) {
        this.db.executeSync('UPDATE libraries SET area=? WHERE id=?', [area, this.id]);
        this.save('revision', String(revision));
        this.save('updated', String(Date.now()));
      }
    });
    this.today = today;
    this.session = session;
    if (ended && this.highlights.size) this.highlights = new Map<number, Uint8Array>();
    else recent.forEach((bits: Uint8Array, id: number) => this.highlights.set(id, bits));
    if (replace) {
      this.blocks = changed;
      this.exploration = undefined;
    } else changed.forEach((bits: Uint8Array, id: number) => {
      if (this.exploration && !this.exploration.include(id, bits, this.blocks.get(id))) this.exploration = undefined;
      if (bits.length) this.blocks.set(id, bits);
      else this.blocks.delete(id);
    });
    this.area = area;
    if (revision !== this.revision) this.changedKeys = replace ? [] : Array.from(changed.keys());
    this.revision = revision;
  }

  saveEdit(edit: Drawing | Eraser): void {
    this.requireIdle();
    if (this.blocks !== edit.source || this.revision !== edit.revision) throw new Error('探索数据已变化，请重新编辑。');
    if (!edit.canUndo) return;
    if (edit instanceof Drawing) {
      if (edit.added > 0) this.persist(this.session, edit.changes(), this.area + edit.added, false, '绘制前');
      return;
    }
    const area = edit.blocks.size ? Math.max(0, this.area - edit.removed) : 0;
    this.persist(this.session, edit.changes(), area, false, '擦除前');
  }

  files(): ICheckpoint[] {
    const list: ICheckpoint[] = [];
    const rows = this.db.querySqlSync('SELECT id,created,label,area FROM ' + this.scope.checkpoints + ' ORDER BY id DESC');
    try {
      while (rows.goToNextRow()) {
        list.push({ database: this.id, name: rows.getString(2), time: rows.getLong(1),
          checkpoint: rows.getLong(0), area: rows.getDouble(3) });
      }
    } finally {
      rows.close();
    }
    return list;
  }

  remove(file: ICheckpoint): void {
    if (file.database !== this.id) throw new Error('数据库已变化，请重新选择快照。');
    this.transaction(() => this.history.discard(file.checkpoint));
  }

  snapshot(): void {
    if (!this.blocks.size) throw new Error('还没有探索数据可备份。');
    this.transaction(() => this.history.mark('手动快照', this.area));
  }

  private async localPlan(file: ICheckpoint): Promise<IRestore> {
    if (file.database !== this.id) throw new Error('数据库已变化，请重新选择快照。');
    const id = file.checkpoint;
    const revision = this.revision;
    const rows = this.db.querySqlSync('SELECT area FROM ' + this.scope.checkpoints + ' WHERE id=?', [id]);
    let area = 0;
    try {
      if (!rows.goToFirstRow()) throw new Error('这份快照已删除。');
      area = rows.getDouble(0);
    } finally {
      rows.close();
    }
    const view = await this.history.read(id, this.blocks, area);
    if (this.revision !== revision) throw new Error('探索数据已变化，请重新打开快照。');
    return { database: this.id, revision, format: '本机快照', incoming: view.blocks, diff: view.diff };
  }

  async exportFile(context: common.UIAbilityContext, format: SnapshotFormat, file?: ICheckpoint,
    chooseTemplate: boolean = false): Promise<boolean> {
    let source: Uint8Array | undefined;
    if (chooseTemplate) {
      const files = await new picker.DocumentViewPicker(context).select({ maxSelectNumber: 1, fileSuffixFilters: ['VRSS|.vrss'] });
      if (!files.length) return false;
      source = read(files[0]);
    }
    const name = snapshotName(new Date(file?.time ?? Date.now()), format);
    const blocks = file ? (await this.localPlan(file)).incoming : this.blocks;
    const data = await archive(blocks, format, source);
    return this.saveDocument(context, name, data);
  }

  async exportTrack(context: common.UIAbilityContext, data: Uint8Array): Promise<boolean> {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0];
    return this.saveDocument(context, 'Route-' + stamp + 'Z.gpx', data);
  }

  private async saveDocument(context: common.UIAbilityContext, name: string, data: Uint8Array): Promise<boolean> {
    const uris = await new picker.DocumentViewPicker(context).save({ newFileNames: [name] });
    if (!uris.length) return false;
    write(uris[0], data);
    return true;
  }

  async select(context: common.UIAbilityContext, file?: ICheckpoint): Promise<IRestore | undefined> {
    if (this.session.active) throw new Error('请先结束记录，再恢复存档。');
    if (file) return this.localPlan(file);
    const uris = await new picker.DocumentViewPicker(context).select({ maxSelectNumber: 1, fileSuffixFilters: ['FWSS / VRSS|.fwss,.vrss'] });
    if (!uris.length) return undefined;
    return this.inspect(read(uris[0]));
  }

  async selectTrack(context: common.UIAbilityContext): Promise<IRestore | undefined> {
    const files = await new picker.DocumentViewPicker(context).select({ maxSelectNumber: 1, fileSuffixFilters: ['GPX|.gpx'] });
    if (!files.length) return undefined;
    return this.inspect(read(files[0], GPX_LIMIT), true);
  }

  async inspect(data: Uint8Array, gpx: boolean = false): Promise<IRestore> {
    if (this.session.active) throw new Error('请先结束记录，再恢复数据。');
    const revision = this.revision;
    const task = new taskpool.Task(unpack, data, flatten(this.blocks), this.area, gpx);
    const result = await taskpool.execute(task) as IUnpacked;
    if (revision !== this.revision || this.session.active) throw new Error('探索数据已变化，请重新预览。');
    // Unchanged bitmaps are immutable and shared until a write. A GPX is a
    // standalone path, so never fill in local blocks for its map preview.
    const incoming = gpx ? new Map<number, Uint8Array>() : new Map(this.blocks);
    if (result.missing) new Uint32Array(result.missing).forEach((key: number) => { incoming.delete(key); });
    expand(result.changed, incoming);
    return { database: this.id, revision, format: result.format, segments: result.segments, points: result.points,
      splits: result.splits, skipped: result.skipped, incoming, diff: result.diff };
  }

  restore(plan: IRestore, replace: boolean): void {
    this.requireIdle();
    if (plan.database !== this.id || plan.revision !== this.revision) throw new Error('数据已变化，请重新预览。');
    if (replace && (plan.format === 'GPX' || plan.format === '数据库')) throw new Error('仅支持合并新增区域。');
    if (!replace && !plan.diff.added) return;
    const label = !this.blocks.size ? undefined :
      plan.format === 'GPX' ? '导入轨迹前' : plan.format === '数据库' ? '合并数据库前' : '恢复前';
    if (replace) {
      this.persist(emptySession(), plan.incoming, plan.diff.incomingArea, true, label);
    } else {
      const changed = mergeChanges(this.blocks, plan.incoming);
      this.persist(this.session, changed, this.area + plan.diff.added, this.blocks.size === 0, label);
    }
  }
}
