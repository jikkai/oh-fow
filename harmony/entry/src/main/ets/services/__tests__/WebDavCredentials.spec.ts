import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// Model AssetStoreKit's per-application key space, including the case where
// app data survives a change of signing identity but the credential does not.
const account = { endpoint: 'https://example.org/dav/', username: 'user', password: '密码', directory: 'Fow' };
const assets = new Map<string, Uint8Array>();
const tag = { ALIAS: 1, SECRET: 2, ACCESSIBILITY: 3, CONFLICT_RESOLUTION: 4, RETURN_TYPE: 5 };
const codes = { NOT_FOUND: 24000002, STATUS_MISMATCH: 24000005, DATA_CORRUPTED: 24000007 };
function alias(data: Map<number, Uint8Array>) {
  return new TextDecoder().decode(data.get(tag.ALIAS));
}

const asset = {
  Tag: tag, ErrorCode: codes, ReturnType: { ALL: 0 }, Accessibility: { DEVICE_FIRST_UNLOCKED: 1 },
  ConflictResolution: { OVERWRITE: 1 },
  async add(data: Map<number, Uint8Array>) {
    assets.set(alias(data), data.get(tag.SECRET)!.slice());
  },
  async query(data: Map<number, Uint8Array>) {
    const secret = assets.get(alias(data));
    if (!secret) throw Object.assign(new Error(), { code: codes.NOT_FOUND });
    return [new Map([[tag.SECRET, secret]])];
  },
  async remove(data: Map<number, Uint8Array>) {
    if (!assets.delete(alias(data))) throw Object.assign(new Error(), { code: codes.NOT_FOUND });
  }
};
const util = {
  TextEncoder: class { encodeInto(value: string) { return new TextEncoder().encode(value); } },
  TextDecoder: { create: () => ({ decodeToString: (value: Uint8Array) => new TextDecoder().decode(value) }) }
};
const key = Symbol.for('fow.credential.tests');
Reflect.set(globalThis, key, { asset, util });
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== '@kit.ArkTS' && name !== '@kit.AssetStoreKit') return next(name, context);
    const source = 'export const { asset, util } = globalThis[Symbol.for("fow.credential.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { readAccount, saveAccount, removeAccount, CredentialError } =
  await import(new URL('../WebDavCredentials.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

test('existing shared credentials remain readable and can be replaced after a missing asset', async t => {
  t.after(() => assets.clear());
  assets.set('fow-webdav', new TextEncoder().encode(JSON.stringify(account)));
  assert.deepEqual(await readAccount(), account);
  assets.clear();
  await assert.rejects(readAccount(), { reconnect: true });
  const updated = { ...account, password: 'new' };
  await saveAccount(updated);
  assert.deepEqual(await readAccount(), updated);
  await removeAccount();
  await removeAccount();
  await assert.rejects(readAccount(), { reconnect: true });
});

test('device lock asks for retry and leaves the stored credential intact', async t => {
  t.after(() => assets.clear());
  await saveAccount(account);
  t.mock.method(asset, 'query', async () => {
    throw Object.assign(new Error(), { code: codes.STATUS_MISMATCH });
  }, { times: 1 });
  await assert.rejects(readAccount(), { reconnect: false });
  assert.deepEqual(await readAccount(), account);
});

test('empty or malformed query results require reconnection without exposing credential data', async t => {
  t.mock.method(asset, 'query', async () => [], { times: 1 });
  await assert.rejects(readAccount(), { reconnect: true });
  for (const raw of ['private-text', JSON.stringify({ username: 'private-text' })]) {
    t.mock.method(asset, 'query', async () => [new Map([[tag.SECRET, new TextEncoder().encode(raw)]])], { times: 1 });
    await assert.rejects(readAccount(), (error: Error & { reconnect?: boolean }) =>
      error instanceof CredentialError && error.reconnect === true && !error.message.includes('private-text'));
  }
});

test('a write that returns a stale password on readback cannot report a successful connection', async t => {
  t.after(() => assets.clear());
  await saveAccount(account);
  t.mock.method(asset, 'add', async () => {});
  await assert.rejects(saveAccount({ ...account, password: 'new' }), { reconnect: true });
});
