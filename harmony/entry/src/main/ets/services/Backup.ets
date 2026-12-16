import type { BusinessError } from '@kit.BasicServicesKit';
import type { IFile } from '../core/Archive';
import type { Bitmap, IComparison } from '../core/Comparison';
import type { IAccount, IResponse, ITransport } from '../core/Dav';
import type { IRestore, Storage } from './Storage';
import { bundleManager } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { workScheduler } from '@kit.BackgroundTasksKit';
import { connection, http } from '@kit.NetworkKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { flatten } from '../core/Fog';
import { FILE_LIMIT, snapshotName } from '../core/Archive';
import { backupDestination, Dav, dayKey, shouldBackup } from '../core/Dav';
import { PRIMARY } from '../core/Databases';
import { archive, compareSnapshot, snapshotBlocks } from './Storage';
import { CredentialError, readAccount, removeAccount, saveAccount } from './WebDavCredentials';

export type ConnectionChange = 'new' | 'same' | 'changed' | 'unknown';

function digest(data: Uint8Array): string {
  const hash = cryptoFramework.createMd('SHA256');
  hash.updateSync({ data });
  return new util.Base64Helper().encodeToStringSync(hash.digestSync().data);
}

function destinationId(account: IAccount): string {
  return digest(new util.TextEncoder().encodeInto(backupDestination(account)));
}

class Transport implements ITransport {
  private authorization: string;

  constructor(account: IAccount) {
    const auth = new util.TextEncoder().encodeInto(account.username + ':' + account.password);
    this.authorization = 'Basic ' + new util.Base64Helper().encodeToStringSync(auth);
  }

  text(data: Uint8Array): string {
    return util.TextDecoder.create('utf-8').decodeToString(data);
  }

  async request(method: string, url: string, data?: Uint8Array, depth: number = 1, ifNoneMatch?: string): Promise<IResponse> {
    const client = http.createHttp();
    try {
      const headers: Record<string, string> = { 'Authorization': this.authorization };
      if (method === 'PROPFIND') headers['Depth'] = String(depth);
      if (method === 'GET' && ifNoneMatch) headers['If-None-Match'] = ifNoneMatch;
      const options: http.HttpRequestOptions = {
        header: headers, customMethod: method, usingCache: false, maxRedirects: 0,
        connectTimeout: 12000, readTimeout: 60000, maxLimit: FILE_LIMIT,
        expectDataType: http.HttpDataType.ARRAY_BUFFER
      };
      if (data) {
        headers['Content-Type'] = 'application/octet-stream';
        options.method = http.RequestMethod.PUT;
        options.extraData = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
      }
      const response = await client.request(url, options);
      const body = response.responseCode === 304 ? new Uint8Array(0) : new Uint8Array(response.result as ArrayBuffer);
      return { status: response.responseCode, body, etag: this.entityTag(response) };
    } catch (e) {
      const code = Number((e as BusinessError).code);
      if (code === 2300047) throw new Error('服务器发生重定向，请填写最终的 HTTPS 地址。');
      if (code === 2300060) throw new Error('服务器证书验证失败。');
      throw new Error('无法访问 WebDAV，请检查网络和服务器地址后重试。');
    } finally {
      client.destroy();
    }
  }

  private entityTag(response: http.HttpResponse): string | undefined {
    try {
      const raw = response.header;
      const fields = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, string>;
      const key = Object.keys(fields).find(name => name.toLowerCase() === 'etag');
      const tag = key ? fields[key].trim() : '';
      // Only a strong, quoted validator may stand in for the actual bytes.
      if (/^"[!#-~]{1,512}"$/.test(tag)) return tag;
    } catch { /* A server without a usable validator returns the full file. */ }
    return undefined;
  }
}

export function clientFor(account: IAccount, database: string): Dav {
  return new Dav(account, new Transport(account), database);
}

function onWifi(): boolean {
  try {
    return connection.getNetCapabilitiesSync(connection.getDefaultNetSync()).bearerTypes.includes(connection.NetBearType.BEARER_WIFI);
  } catch {
    return false;
  }
}

interface ICachedPreview {
  target: string;
  directory: string;
  name: string;
  etag?: string;
  hash: string;
  plan: IRestore;
}

interface ISource {
  name: string;
  etag?: string;
  hash: string;
  blocks?: Bitmap;
  bytes?: Uint8Array;
}

export class Backup {
  private storage: Storage;
  private cached?: ICachedPreview;
  private sources: ISource[] = [];
  private lastPair?: IComparison;
  private localRevision = -1;
  private scope = '';

  constructor(storage: Storage) {
    this.storage = storage;
  }

  async account(): Promise<IAccount> {
    const account = await readAccount();
    const target = destinationId(account);
    const previous = this.storage.value('davTarget');
    if (previous && previous !== target) {
      throw new CredentialError('WebDAV 目标已变化，请重新连接。', true);
    }
    if (!previous) this.storage.rememberDestination(target);
    return account;
  }

  async client(): Promise<Dav> {
    return clientFor(await this.account(), this.storage.remoteName);
  }

  async history(): Promise<IFile[]> {
    const store = this.storage;
    const client = await this.client();
    const target = store.value('davTarget');
    const directory = store.remoteName;
    const files = await client.list();
    this.checkHistory(target, directory);
    store.save('latestSnapshot', String(files.reduce((latest, file) => Math.max(latest, file.time), 0)));
    return files;
  }

  private checkHistory(target: string, directory: string): void {
    const store = this.storage;
    if (!store.value('connected') || (store.value('activeDatabase') || PRIMARY) !== store.id ||
      store.value('davTarget') !== target || store.remoteName !== directory) {
      throw new Error('数据库或连接已变化，请重新打开备份历史。');
    }
  }

  private async source(client: Dav, name: string, reuse: boolean = true): Promise<ISource> {
    const cached = reuse ? this.sources.find(item => item.name === name) : undefined;
    const response = await client.read(name, cached?.etag);
    if (cached && response.status === 304) return cached;
    const hash = digest(response.body);
    return { name, etag: response.etag, hash, blocks: cached && hash === cached.hash ? cached.blocks : undefined, bytes: response.body };
  }

  // The viewer owns at most one pair. Revalidate before sharing a decoded
  // endpoint, including the middle snapshot when stepping to the next pair.
  async compare(start: string, end: string | undefined, target: string, directory: string,
    progress: (message: string) => void): Promise<IComparison> {
    this.checkHistory(target, directory);
    if (start === end) throw new Error('请选择另一份快照。');
    const scope = JSON.stringify([target, directory]);
    if (this.scope !== scope) {
      this.sources = [];
      this.lastPair = undefined;
      this.scope = scope;
    }
    const client = await this.client();
    this.checkHistory(target, directory);
    progress(end ? '正在读取基准快照' : '正在读取快照');
    const revision = this.storage.revision;
    const reuseLocal = this.sources.length === 1 && this.localRevision === revision;
    const local = !end ? (reuseLocal && this.lastPair ? this.lastPair.end : new Map(this.storage.blocks)) : undefined;
    const first = await this.source(client, start, !!end || reuseLocal);
    this.checkHistory(target, directory);
    if (end) progress('正在读取对照快照');
    const last = end ? await this.source(client, end) : undefined;
    this.checkHistory(target, directory);
    progress('正在比对地图');
    let result: IComparison;
    if (this.lastPair && first.blocks === this.lastPair.start &&
      (last ? last.blocks === this.lastPair.end : reuseLocal)) {
      result = this.lastPair;
    } else if (this.lastPair && last && first.blocks === this.lastPair.end && last.blocks === this.lastPair.start) {
      // A refreshed listing may reorder snapshots dated by server modification time.
      const prior = this.lastPair;
      result = { start: prior.end, end: prior.start, union: prior.union, gain: prior.loss,
        loss: prior.gain, added: prior.removed, removed: prior.added };
    } else if (!last) {
      // Store writes replace bitmaps. Freeze membership at comparison time
      // so an active recording never changes the displayed end underneath us.
      result = await compareSnapshot(first.bytes!, local!, true);
    } else if (last.blocks && !first.blocks) {
      result = await compareSnapshot(first.bytes!, last.blocks, true);
    } else {
      const base = first.blocks ?? await snapshotBlocks(first.bytes!);
      result = await compareSnapshot(last.bytes!, base, false);
    }
    this.checkHistory(target, directory);
    first.blocks = result.start;
    first.bytes = undefined;
    this.sources = [first];
    if (last) {
      last.blocks = result.end;
      last.bytes = undefined;
      this.sources.push(last);
    }
    this.localRevision = revision;
    this.lastPair = result;
    return result;
  }

  // The history page owns this instance. Revalidate even on a cache hit:
  // a snapshot with the same name can be overwritten from another device.
  async inspect(name: string, comparing: () => void): Promise<IRestore> {
    const store = this.storage;
    if (store.session.active) throw new Error('请先结束记录，再恢复存档。');
    const client = await this.client();
    const target = store.value('davTarget');
    const directory = store.remoteName;
    const revision = store.revision;
    let hit = this.cached;
    this.cached = undefined;
    if (hit && (hit.target !== target || hit.directory !== directory || hit.name !== name ||
      hit.plan.database !== store.id || hit.plan.revision !== revision)) hit = undefined;
    const checkTarget = (): void => {
      if (store.revision !== revision || store.value('davTarget') !== target || store.remoteName !== directory ||
        store.session.active) throw new Error('数据库或连接已变化，请重新预览。');
    };
    const result = await client.read(name, hit?.etag);
    checkTarget();
    if (hit && result.status === 304) {
      this.cached = hit;
      return hit.plan;
    }
    comparing();
    const hash = digest(result.body);
    if (hit && hit.hash !== hash) hit = undefined;
    const plan = hit ? hit.plan : await store.inspect(result.body);
    checkTarget();
    this.cached = { target, directory, name, etag: result.etag, hash, plan };
    return plan;
  }

  async connectionChange(account: IAccount): Promise<ConnectionChange> {
    if (!this.storage.value('connected')) return 'new';
    let target = this.storage.value('davTarget');
    if (target === 'unconfirmed') return 'unknown';
    if (!target) {
      try {
        target = destinationId(await this.account());
      } catch (e) {
        if (e instanceof CredentialError && e.reconnect) return 'unknown';
        throw e as Error;
      }
    }
    return target === destinationId(account) ? 'same' : 'changed';
  }

  async schedule(enabled: boolean): Promise<void> {
    if (!enabled) {
      this.storage.save('daily', '');
      if (this.storage.scheduledIds().length) return;
    }
    await this.scheduleWork(enabled);
    if (enabled) this.storage.save('daily', '1');
  }

  private async scheduleWork(enabled: boolean): Promise<void> {
    const bundleName = bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT).name;
    const work: workScheduler.WorkInfo = {
      workId: 311, bundleName, abilityName: 'BackupAbility',
      networkType: workScheduler.NetworkType.NETWORK_TYPE_ANY, isPersisted: true,
      isRepeat: true, repeatCycleTime: 3600000
    };
    if (!enabled) {
      try { workScheduler.stopWork(work, true); } catch { /* No work was scheduled. */ }
      return;
    }
    try {
      const jobs = await workScheduler.obtainAllWorks();
      if (!jobs.some((job: workScheduler.WorkInfo) => job.workId === work.workId)) workScheduler.startWork(work);
      await workScheduler.getWorkStatus(work.workId);
    } catch {
      throw new Error('系统暂时无法启用定时备份，请稍后重试。');
    }
  }

  async configure(account?: IAccount, original?: boolean): Promise<boolean> {
    const store = this.storage;
    const target = account ? destinationId(account) : '';
    const change = account ? await this.connectionChange(account) : 'changed';
    const keep = change === 'same' || (change === 'unknown' && original === true);
    if ((account && original !== undefined && keep !== original) || (change === 'unknown' && original === undefined)) {
      throw new Error('WebDAV 目标已变化，请重新确认。');
    }
    // AssetStore operations cannot run inside a synchronous SQLite transaction.
    // Hold a shared lease so no library starts an upload during the exchange.
    const lease = store.beginConnectionChange(change === 'unknown');
    try {
      if (account) await saveAccount(account);
      else await removeAccount();
      store.updateConnection(lease, target, keep);
    } finally {
      store.endConnectionChange(lease);
    }
    try {
      await this.scheduleWork(store.scheduledIds().length > 0);
      return true;
    } catch {
      // The credential and library settings are already committed.
      return false;
    }
  }

  async upload(manual: boolean): Promise<boolean> {
    const store = this.storage;
    const now = Date.now();
    if (!store.blocks.size) {
      if (manual) throw new Error('还没有探索数据可备份。');
      return false;
    }
    const revision = String(store.revision);
    if (!manual && (!store.value('daily') || revision === store.value('backedUp') ||
      store.value('lastDay') === dayKey(now) || (store.value('wifi') !== '0' && !onWifi()))) return false;
    // Bitmap commits are copy-on-write. Later fixes cannot change this version in flight.
    const snapshot = new Map<number, Uint8Array>();
    Array.from(store.blocks.keys()).sort((a: number, b: number) => a - b).forEach((id: number) => {
      snapshot.set(id, store.blocks.get(id)!);
    });
    const checksum = digest(new Uint8Array(flatten(snapshot)));
    const lease = String(now + 300000);
    let acquired = false;
    store.transaction(() => {
      if (Number(store.value('davLease')) > now) {
        if (manual) throw new Error('正在更新 WebDAV 连接，请稍后再试。');
        return;
      }
      if (!store.value('connected') || store.value('davTarget') === 'unconfirmed') {
        if (manual) throw new CredentialError('请先重新连接 WebDAV。', true);
        return;
      }
      if (Number(store.value('lease')) > now) return;
      if (!manual) {
        const previous = store.value('lastDigest');
        if (previous === checksum) {
          store.save('backedUp', revision);
          return;
        }
        const wifiOnly = store.value('wifi') !== '0';
        if (!shouldBackup(store.value('daily') === '1', wifiOnly, wifiOnly && onWifi(),
          store.value('lastDay'), now, previous, checksum)) return;
      }
      store.save('lease', lease);
      acquired = true;
    });
    if (!acquired) {
      if (manual) throw new Error('已有备份正在进行，请稍后重试。');
      return false;
    }
    try {
      const client = await this.client();
      const bytes = await archive(snapshot);
      if (!manual && (!store.value('daily') || (store.value('wifi') !== '0' && !onWifi()))) return false;
      await client.upload(snapshotName(new Date(now)), bytes);
      const completed = Date.now();
      store.transaction(() => {
        store.save('lastDay', dayKey(completed));
        store.save('lastDigest', checksum);
        store.save('backedUp', revision);
        store.save('lastTime', String(completed));
        store.save('latestSnapshot', String(now));
        store.save('backupError', '');
      });
      return true;
    } catch (e) {
      store.save('backupError', (e as Error).message || '备份失败，请稍后重试。');
      throw e as Error;
    } finally {
      store.transaction(() => {
        if (store.value('lease') === lease) store.save('lease', '');
      });
    }
  }
}
