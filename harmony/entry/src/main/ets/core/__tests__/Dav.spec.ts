import type { IAccount, IResponse, ITransport } from '../Dav';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { backupDestination, Dav, dayKey, remoteEntries, shouldBackup } from '../Dav';

const account: IAccount = { username: 'user', password: 'sample', endpoint: 'https://example.org/dav/', directory: '世界 迷雾' };

function transport(request: ITransport['request']): ITransport {
  return { request, text: bytes => new TextDecoder().decode(bytes) };
}

function response(status: number, body = new Uint8Array()): IResponse {
  return { status, body };
}

test('lists FWSS and VRSS in the chosen directory only, normalizes filenames and sorts newest first', () => {
  const folder = 'https://example.org/dav/' + encodeURIComponent(account.directory) + '/';
  const base = new URL(folder).pathname;
  const older = 'Snapshot-20261201T103050+0800.fwss';
  const newer = 'Snapshot-2026-12-08_00_58_00.vrss';
  const paths = [base + encodeURIComponent(older), folder + newer, base + newer, base + 'nested/a.fwss',
    'https://other.example.org' + base + older, base + 'a%2Fb.vrss', base + 'bad%zz.vrss', base + 'draft.tmp'];
  const xml = '<d:multistatus xmlns:d="DAV:">' + paths.map(href =>
    '<d:response><d:href>' + href + '</d:href><d:propstat><d:prop><d:getcontentlength>60</d:getcontentlength>' +
    '</d:prop></d:propstat></d:response>').join('') + '</d:multistatus>';
  const files = remoteEntries(xml, folder);
  assert.deepEqual(files.map(f => f.name), [newer, older]);
  assert.equal(files[1].time, Date.parse('2026-12-01T10:30:50+08:00'));
  assert.equal(files[0].size, 60);
});

test('connection rejects plaintext, embedded passwords and parent paths before sending credentials', async () => {
  const client = transport(async () => assert.fail('unexpected request'));
  assert.throws(() => new Dav({ ...account, endpoint: 'http://example.org/' }, client));
  assert.throws(() => new Dav({ ...account, endpoint: 'https://name:secret@example.org/' }, client));
  assert.throws(() => new Dav({ ...account, directory: '../outside' }, client));
  const dav = new Dav(account, client);
  await assert.rejects(dav.read('../../elsewhere.fwss'), /文件名/);
  await assert.rejects(dav.upload('unrelated.txt', new Uint8Array([1])), /文件名/);
  await assert.rejects(dav.upload('../another.fwss', new Uint8Array([1])), /文件名/);
});

test('password rotation and equivalent WebDAV roots retain the destination across libraries', () => {
  const first = backupDestination(account);
  const url = 'https://EXAMPLE.ORG:443/dav/' + encodeURIComponent(account.directory);
  for (const suffix of ['/', '/Databases/', '/Databases/Primary.fwdb/Snapshots/', '/Databases/Flight.fwdb']) {
    assert.equal(backupDestination({ ...account, endpoint: url + suffix, directory: '', password: 'updated' }), first);
  }
  for (const change of [{ username: 'User' }, { endpoint: 'https://example.org:8443/dav/' },
    { endpoint: 'https://other.org/dav/' }, { directory: 'Other' }, { endpoint: 'https://example.org/DAV/' }]) {
    assert.notEqual(backupDestination({ ...account, ...change }), first);
  }
});

test('testing a new connection and viewing history do not create a missing folder', async () => {
  const dav = new Dav(account, transport(async (method, url) => {
    assert.equal(method, 'PROPFIND');
    assert.equal(decodeURIComponent(url), account.endpoint + account.directory + '/Databases/Primary.fwdb/Snapshots/');
    return response(404);
  }));
  assert.equal(await dav.test(false), false);
  assert.deepEqual(await dav.list(), []);
});

test('partial and full Fog of World paths locate the same primary snapshots without nesting twice', async () => {
  const full = 'Fog of World/Databases/Primary.fwdb/Snapshots';
  const expected = account.endpoint + 'Fog%20of%20World/Databases/Primary.fwdb/Snapshots/';
  const client = transport(async (method, url) => {
    assert.equal(method, 'PROPFIND');
    assert.equal(url, expected);
    return response(207, new TextEncoder().encode('<multistatus/>'));
  });
  for (const directory of ['/Fog of World/', 'Fog of World/Databases', 'Fog of World/Databases/Primary.fwdb', full]) {
    await new Dav({ ...account, directory }, client).list();
  }
  await new Dav({ ...account, endpoint: account.endpoint + 'Fog%20of%20World/', directory: '' }, client).list();
  await new Dav({ ...account, endpoint: expected, directory: '' }, client).list();
  const root = new Dav({ ...account, directory: '' }, transport(async (method, url) => {
    assert.equal(url, account.endpoint + 'Databases/Primary.fwdb/Snapshots/');
    return response(207, new TextEncoder().encode('<multistatus/>'));
  }));
  await root.list();
});

test('a saved connection creates only missing folders and reads back the listed snapshot from the same database', async () => {
  const root = account.endpoint + 'Fow/';
  const target = root + 'Databases/Primary.fwdb/Snapshots/';
  const name = 'Snapshot-20261212T180001+0800.fwss';
  const filename = target + encodeURIComponent(name);
  const folders = new Set([root, root + 'Databases/']);
  let stored: Uint8Array | undefined;
  const dav = new Dav({ ...account, directory: 'Fow' }, transport(async (method, url, data, depth) => {
    if (method === 'PROPFIND') {
      if (!folders.has(url)) return response(404);
      const file = stored && url === target && depth === 1 ?
        '<response><href>' + new URL(filename).pathname + '</href></response>' : '';
      return response(207, new TextEncoder().encode('<multistatus>' + file + '</multistatus>'));
    }
    if (method === 'MKCOL') {
      if (!folders.has(new URL('../', url).href) || folders.has(url)) return response(403);
      folders.add(url);
      return response(201);
    }
    if (url !== filename || !folders.has(target)) return response(409);
    if (method === 'PUT' && data) {
      stored = data.slice();
      return response(201);
    }
    if (method === 'GET' && stored) return response(200, stored.slice());
    return response(404);
  }));
  const bytes = new Uint8Array([7, 23, 92]);
  await dav.upload(name, bytes);
  const history = await dav.list();
  assert.deepEqual(history.map(file => file.name), [name]);
  assert.deepEqual((await dav.read(history[0].name)).body, bytes);
});

test('folder creation denied by the server cannot redirect the write to the parent', async () => {
  const dav = new Dav(account, transport(async (method) => {
    if (method === 'PROPFIND') return response(404);
    if (method === 'MKCOL') return response(403);
    return assert.fail('unexpected write');
  }));
  await assert.rejects(dav.upload('test.fwss', new Uint8Array([1])), /无权/);
});

test('connection and backups work with regular PUT and keep other snapshots intact', async () => {
  const files = new Map<string, Uint8Array>();
  const dav = new Dav(account, transport(async (method, url, data) => {
    if (method === 'PROPFIND') return response(207, new TextEncoder().encode('<multistatus/>'));
    if (method === 'PUT' && data) {
      const status = files.has(url) ? 204 : 201;
      files.set(url, data.slice());
      return response(status);
    }
    if (method === 'GET' && files.has(url)) return response(200, files.get(url)!.slice());
    if (method === 'DELETE' && files.delete(url)) return response(204);
    return response(404);
  }));
  const original = new Uint8Array([1, 2, 3]);
  const latest = new Uint8Array([4, 5]);
  await dav.upload('old.fwss', original);
  assert.equal(await dav.test(false), true);
  await dav.upload('new.fwss', original);
  await dav.upload('new.fwss', latest);
  assert.deepEqual((await dav.read('old.fwss')).body, original);
  assert.deepEqual((await dav.read('new.fwss')).body, latest);
  assert.equal(files.size, 2);
});

test('a failed probe readback rejects the connection and still removes the temporary file', async () => {
  const files = new Set<string>();
  const dav = new Dav(account, transport(async (method, url) => {
    if (method === 'PROPFIND') return response(207, new TextEncoder().encode('<multistatus/>'));
    if (method === 'PUT') files.add(url);
    if (method === 'GET') return response(200, new Uint8Array([0, 0]));
    if (method === 'DELETE') files.delete(url);
    return response(200);
  }));
  await assert.rejects(dav.test(false), /校验/);
  assert.equal(files.size, 0);
});

test('manual backup requires successful upload and identical readback', async () => {
  const bytes = new Uint8Array([1, 3, 2]);
  for (const [status, expected] of [[401, /密码/], [412, /HTTP 412/], [507, /空间/]] as const) {
    const dav = new Dav(account, transport(async method => method === 'PROPFIND' ?
      response(207, new TextEncoder().encode('<multistatus/>')) : response(status)));
    await assert.rejects(dav.upload('test.fwss', bytes), expected);
  }
  for (const status of [200, 201, 204]) {
    const altered = new Dav(account, transport(async method => {
      if (method === 'PROPFIND') return response(207, new TextEncoder().encode('<multistatus/>'));
      if (method === 'PUT') return response(status);
      return response(200, new Uint8Array([1, 2, 3]));
    }));
    await assert.rejects(altered.upload('test.fwss', bytes), /校验/);
  }
});

test('daily backup waits for local day rollover, a content change and the selected network', () => {
  const before = new Date(2026, 11, 31, 23, 59, 59).getTime();
  const after = before + 2000;
  assert.equal(shouldBackup(true, true, true, dayKey(before), before, 'old', 'new'), false);
  assert.equal(shouldBackup(true, true, false, dayKey(before), after, 'old', 'new'), false);
  assert.equal(shouldBackup(true, false, false, dayKey(before), after, 'old', 'old'), false);
  assert.equal(shouldBackup(false, true, true, dayKey(before), after, 'old', 'new'), false);
  assert.equal(shouldBackup(true, true, true, dayKey(before), after, 'old', 'new'), true);
});

test('secondary libraries resolve the same sibling folder for shared roots and saved complete primary URLs', async () => {
  const root = account.endpoint + 'Fow/Databases/';
  const flight = root + 'Flight.fwdb/Snapshots/';
  const calls: string[] = [];
  const client = transport(async (method, url) => {
    calls.push(method + ' ' + decodeURIComponent(url));
    return response(207, new TextEncoder().encode('<multistatus/>'));
  });
  for (const directory of ['Fow', 'Fow/Databases', 'Fow/Databases/Primary.fwdb', 'Fow/Databases/Primary.fwdb/Snapshots']) {
    await new Dav({ ...account, directory }, client, 'Flight').list();
  }
  await new Dav({ ...account, endpoint: root + 'Primary.fwdb/Snapshots/', directory: '' }, client, 'Flight').list();
  assert.deepEqual(calls, Array(5).fill('PROPFIND ' + flight));
  await new Dav({ ...account, directory: 'Fow' }, client, '旅途 01').list();
  assert.equal(calls.at(-1), 'PROPFIND ' + root + '旅途 01.fwdb/Snapshots/');
  assert.throws(() => new Dav(account, client, '../Primary'));
});

test('an identical snapshot filename is isolated between Flight and Primary for upload, verification and restore', async () => {
  const files = new Map<string, Uint8Array>();
  const client = transport(async (method, url, data) => {
    if (method === 'PROPFIND') return response(207, new TextEncoder().encode('<multistatus/>'));
    if (method === 'PUT' && data) {
      files.set(url, data.slice());
      return response(201);
    }
    const file = files.get(url);
    return file ? response(200, file.slice()) : response(404);
  });
  const main = new Dav({ ...account, directory: 'Fow' }, client);
  const flight = new Dav({ ...account, directory: 'Fow' }, client, 'Flight');
  const name = 'Snapshot-20250101T120000+0800.fwss';
  await main.upload(name, new Uint8Array([1, 2]));
  await flight.upload(name, new Uint8Array([3, 4]));
  assert.deepEqual((await main.read(name)).body, new Uint8Array([1, 2]));
  assert.deepEqual((await flight.read(name)).body, new Uint8Array([3, 4]));
});

test('conditional reads retry without the header on unsupported servers and never reuse an unauthorized snapshot', async () => {
  const calls: (string | undefined)[] = [];
  const dav = new Dav(account, transport(async (_method, _url, _data, _depth, tag) => {
    calls.push(tag);
    return tag ? response(412) : response(200, new Uint8Array([4, 5]));
  }));
  assert.deepEqual((await dav.read('old.fwss', '"prior"')).body, new Uint8Array([4, 5]));
  assert.deepEqual(calls, ['"prior"', undefined]);
  const denied = new Dav(account, transport(async () => response(403)));
  await assert.rejects(denied.read('old.fwss', '"prior"'), /无权/);
});
