import type { BusinessError } from '@kit.BasicServicesKit';
import type { IAccount } from '../core/Dav';
import { util } from '@kit.ArkTS';
import { asset } from '@kit.AssetStoreKit';

export class CredentialError extends Error {
  readonly reconnect: boolean;

  constructor(message: string, reconnect: boolean) {
    super(message);
    this.reconnect = reconnect;
  }
}

function credentials(): asset.AssetMap {
  const data: asset.AssetMap = new Map();
  data.set(asset.Tag.ALIAS, new util.TextEncoder().encodeInto('fow-webdav'));
  return data;
}

export async function readAccount(): Promise<IAccount> {
  const query = credentials();
  query.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ALL);
  let results: asset.AssetMap[];
  try {
    results = await asset.query(query);
  } catch (e) {
    const code = Number((e as BusinessError).code);
    if (code === asset.ErrorCode.NOT_FOUND) results = [];
    else if (code === asset.ErrorCode.DATA_CORRUPTED) {
      throw new CredentialError('WebDAV 凭据已损坏，请重新连接。', true);
    } else {
      throw new CredentialError('暂时无法读取 WebDAV 凭据，请解锁设备后重试。', false);
    }
  }
  if (!results.length) throw new CredentialError('本机找不到 WebDAV 凭据，请重新连接。', true);
  try {
    const secret = results[0].get(asset.Tag.SECRET) as Uint8Array;
    const account = JSON.parse(util.TextDecoder.create('utf-8', { fatal: true }).decodeToString(secret)) as IAccount;
    if (typeof account.endpoint === 'string' && account.endpoint && typeof account.directory === 'string' &&
      typeof account.username === 'string' && account.username && typeof account.password === 'string' && account.password) {
      return account;
    }
  } catch {
    // Never pass through JSON parse errors containing account data.
  }
  throw new CredentialError('WebDAV 凭据不完整，请重新连接。', true);
}

export async function saveAccount(account: IAccount): Promise<void> {
  const data = credentials();
  data.set(asset.Tag.SECRET, new util.TextEncoder().encodeInto(JSON.stringify(account)));
  data.set(asset.Tag.ACCESSIBILITY, asset.Accessibility.DEVICE_FIRST_UNLOCKED);
  data.set(asset.Tag.CONFLICT_RESOLUTION, asset.ConflictResolution.OVERWRITE);
  try {
    await asset.add(data);
  } catch {
    throw new Error('无法保存 WebDAV 凭据，请解锁设备后重试。');
  }
  const saved = await readAccount();
  if (saved.endpoint !== account.endpoint || saved.directory !== account.directory ||
    saved.username !== account.username || saved.password !== account.password) {
    throw new CredentialError('WebDAV 凭据回读不一致，请重新连接。', true);
  }
}

export async function removeAccount(): Promise<void> {
  try {
    await asset.remove(credentials());
  } catch (e) {
    if (Number((e as BusinessError).code) !== asset.ErrorCode.NOT_FOUND) {
      throw new Error('无法移除系统凭据，请解锁后重试。');
    }
  }
}
