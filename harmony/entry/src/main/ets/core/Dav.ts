import type { IFile } from './Archive';
import { databaseName, PRIMARY } from './Databases';

export interface IAccount {
  endpoint: string;
  directory: string;
  username: string;
  password: string;
}

export interface IResponse {
  status: number;
  body: Uint8Array;
  etag?: string;
}
export interface ITransport {
  request(method: string, url: string, data?: Uint8Array, depth?: number, ifNoneMatch?: string): Promise<IResponse>;
  text(data: Uint8Array): string;
}

export function dayKey(time: number): string {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

export function shouldBackup(automatic: boolean, wifiOnly: boolean, wifi: boolean, lastDay: string,
  now: number, previous: string, current: string): boolean {
  return automatic && (!wifiOnly || wifi) && lastDay !== dayKey(now) && previous !== current;
}

function pathParts(value: string): string[] {
  const parts = value.split('/').filter(Boolean);
  if (parts.some(p => p === '.' || p === '..' || /[\\/\x00-\x1f]/.test(p))) throw new Error('目录不能包含相对路径。');
  return parts;
}

export function snapshotDirectory(database: string): string {
  return 'Databases/' + databaseName(database, [], database) + '.fwdb/Snapshots';
}

// An existing connection can include part or all of the primary path, even
// inside the endpoint URL. Resolve the library before building MKCOL parents.
function snapshotPath(parts: string[], database: string): string[] {
  const folders = snapshotDirectory(database).split('/');
  const last = (parts[parts.length - 1] ?? '').toLowerCase();
  const snapshots = last === 'snapshots';
  const index = parts.length - (snapshots ? 2 : 1);
  if (index >= 0 && parts[index].toLowerCase().endsWith('.fwdb')) {
    return parts.slice(0, index).concat(folders.slice(1));
  }
  if (snapshots && database === PRIMARY) return parts;
  if (last === 'databases') return parts.concat(folders.slice(1));
  return parts.concat(folders);
}

interface IDavAddress {
  origin: string;
  endpoint: string[];
  parts: string[];
}

function addressOf(account: IAccount): IDavAddress {
  const address = account.endpoint.trim();
  const origin = /^https:\/\/[^@/?#\\\s]+/i.exec(address)?.[0];
  if (!origin || /[?#\\\x00-\x1f]/.test(address) || address.slice(origin.length, origin.length + 1) === '@') {
    throw new Error('请填写完整的 HTTPS WebDAV 地址，账号和密码请分开填写。');
  }
  if (!account.username.trim() || /[:\r\n]/.test(account.username) || !account.password) throw new Error('请填写账号和应用密码。');
  const suffix = address.slice(origin.length);
  if (suffix && !suffix.startsWith('/')) throw new Error('服务器地址无效。');
  const endpoint = pathParts(decodeURIComponent(suffix));
  return { origin, endpoint, parts: endpoint.concat(pathParts(account.directory.trim())) };
}

// Compare the actual folders for both path rules, independent of the active
// library and where the user split the URL between endpoint and root.
export function backupDestination(account: IAccount): string {
  const address = addressOf(account);
  return JSON.stringify([address.origin.toLowerCase().replace(/:443$/, ''), account.username,
    snapshotPath(address.parts, PRIMARY).join('/'), snapshotPath(address.parts, 'Secondary').join('/')]);
}

function failure(status: number): Error {
  switch (status) {
    case 401: return new Error('账号或应用密码无效，请重新连接。');
    case 403: return new Error('当前账号无权访问此目录，请检查读写权限。');
    case 404: return new Error('未找到远程目录或文件。');
    case 405: return new Error('该地址不支持所需的 WebDAV 操作。');
    case 429: return new Error('服务器请求频率受限，请稍后重试。');
    case 507: return new Error('远程空间不足，请清理后重试。');
    default: return new Error('WebDAV 请求失败（HTTP ' + status + '）。');
  }
}

function attribute(xml: string, key: string): string {
  const pattern = new RegExp('<(?:[\\w.-]+:)?' + key + '\\b[^>]*>([^<]*)<\\/', 'i');
  return (pattern.exec(xml)?.[1] ?? '').trim()
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

export function remoteEntries(xml: string, folder: string): IFile[] {
  if (!/<(?:[\w.-]+:)?multistatus\b/i.test(xml)) throw new Error('服务端未返回有效目录。');
  const origin = folder.match(/^https:\/\/[^/]+/i)![0];
  const directory = decodeURIComponent(folder.slice(origin.length));
  const names = new Set<string>();
  const files: IFile[] = [];
  const rows = xml.match(/<(?:[\w.-]+:)?response\b[^>]*>[\s\S]*?<\/(?:[\w.-]+:)?response\s*>/gi) ?? [];
  for (const row of rows) {
    const href = attribute(row, 'href');
    if (!href || /<(?:[\w.-]+:)?collection\b/i.test(row)) continue;
    let path = href.startsWith(origin + '/') ? href.slice(origin.length) : href;
    if (!path.startsWith('/') && !path.includes('/')) path = folder.slice(origin.length) + path;
    let decoded: string;
    try { decoded = decodeURIComponent(path); } catch { continue; }
    if (!decoded.startsWith(directory)) continue;
    const name = decoded.slice(directory.length);
    if (!/^[^/\\\x00-\x1f]+\.(?:fwss|vrss)$/i.test(name) || names.has(name)) continue;
    const iso = name.replace(/^Snapshot-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})([+-]\d{2})(\d{2})\.fwss$/i,
      '$1-$2-$3T$4:$5:$6$7:$8');
    const local = /^Snapshot-(\d{4}-\d{2}-\d{2})_(\d{2})_(\d{2})_(\d{2})\.vrss$/i.exec(name);
    const modified = Date.parse(attribute(row, 'getlastmodified'));
    const time = local ? Date.parse(local[1] + 'T' + local.slice(2).join(':')) : iso !== name ? Date.parse(iso) : modified;
    names.add(name);
    files.push({ name, time: time || modified || 0, size: Number(attribute(row, 'getcontentlength')) || 0 });
  }
  return files.sort((a, b) => b.time - a.time);
}

export class Dav {
  readonly directory: string;
  private readonly folder: string;
  private readonly parents: string[] = [];
  private readonly client: ITransport;

  constructor(account: IAccount, client: ITransport, database: string = PRIMARY) {
    const address = addressOf(account);
    const origin = address.origin;
    const endpoint = address.endpoint;
    const target = snapshotPath(address.parts, database);
    let common = 0;
    while (common < endpoint.length && endpoint[common] === target[common]) common++;
    const dirs = target.slice(common);
    this.directory = dirs.join('/') || '/';
    let path = origin + '/' + endpoint.slice(0, common).map(encodeURIComponent).map(s => s + '/').join('');
    for (const dir of dirs) {
      path += encodeURIComponent(dir) + '/';
      this.parents.push(path);
    }
    this.folder = path;
    this.client = client;
  }

  private async contents(create: boolean, depth: number): Promise<IFile[] | undefined> {
    let result = await this.client.request('PROPFIND', this.folder, undefined, depth);
    if (result.status === 404 && this.parents.length) {
      if (!create) return undefined;
      // Start at the nearest existing parent, including when updating a saved connection.
      let first = this.parents.length - 1;
      while (first > 0) {
        const parent = await this.client.request('PROPFIND', this.parents[first - 1], undefined, 0);
        if (parent.status === 207) break;
        if (parent.status !== 404) throw failure(parent.status);
        first--;
      }
      for (let i = first; i < this.parents.length; i++) {
        const mkdir = await this.client.request('MKCOL', this.parents[i]);
        if (![201, 405].includes(mkdir.status)) throw failure(mkdir.status);
      }
      result = await this.client.request('PROPFIND', this.folder, undefined, depth);
    }
    if (result.status !== 207) throw failure(result.status);
    return remoteEntries(this.client.text(result.body), this.folder);
  }

  async list(): Promise<IFile[]> {
    return await this.contents(false, 1) ?? [];
  }

  private snapshotUrl(name: string): string {
    if (!/^[^/\\\x00-\x1f]+\.(?:fwss|vrss)$/i.test(name)) throw new Error('快照文件名不正确。');
    return this.folder + encodeURIComponent(name);
  }

  private async get(url: string, etag?: string): Promise<IResponse> {
    let response = await this.client.request('GET', url, undefined, undefined, etag);
    if (etag && response.status === 304 && (!response.etag || response.etag === etag)) return response;
    if (etag && [304, 400, 405, 412, 501].includes(response.status)) {
      response = await this.client.request('GET', url);
    }
    if (response.status !== 200) throw failure(response.status);
    return response;
  }

  private async put(url: string, data: Uint8Array): Promise<void> {
    const result = await this.client.request('PUT', url, data);
    if (![200, 201, 204].includes(result.status)) throw failure(result.status);
  }

  private async verify(url: string, data: Uint8Array): Promise<void> {
    const stored = (await this.get(url)).body;
    if (data.length !== stored.length || !stored.every((b, i) => b === data[i])) {
      throw new Error('文件回读校验失败，请检查服务器。');
    }
  }

  async read(name: string, etag?: string): Promise<IResponse> {
    return this.get(this.snapshotUrl(name), etag);
  }

  async upload(name: string, data: Uint8Array): Promise<void> {
    const url = this.snapshotUrl(name);
    await this.contents(true, 0);
    await this.put(url, data);
    await this.verify(url, data);
  }

  async test(create: boolean): Promise<boolean> {
    if (!await this.contents(create, 1)) return false;
    const probe = this.folder + 'fow-test-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.tmp';
    const data = new Uint8Array([70, 87]);
    await this.put(probe, data);
    try {
      await this.verify(probe, data);
    } finally {
      const clean = await this.client.request('DELETE', probe);
      if (![200,202,204].includes(clean.status)) throw new Error('测试文件清理失败，请检查目录权限。');
    }
    return true;
  }
}
