import type { ICardView } from '../../core/ExplorationCard';
import { strict as assert } from 'node:assert';
import { closeSync, constants, mkdtempSync, openSync, readFileSync, renameSync, rmSync, writeSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { dailyGain } from '../../core/ExplorationCard';
import { Localizer } from '../../core/Localizer';

const forms = [{ formName: 'Exploration', formId: 'small', dimension: 1 },
  { formName: 'Exploration', formId: 'large', dimension: 2 }];
const formProvider = {
  getPublishedRunningFormInfos: async () => forms,
  setFormNextRefreshTime: async () => {},
  updateForm: async (_id: string, _data: ICardView) => {}
};
const platform = {
  formProvider,
  formBindingData: { createFormBindingData: (data: ICardView) => data },
  formInfo: { FormDimension: { Dimension_2_4: 2 } },
  util: { TextEncoder: class { encodeInto(text: string) { return new TextEncoder().encode(text); } } },
  fileIo: {
    OpenMode: { WRITE_ONLY: constants.O_WRONLY, CREATE: constants.O_CREAT, TRUNC: constants.O_TRUNC },
    openSync: (path: string, flags: number) => ({ fd: openSync(path, flags) }),
    closeSync: (file: { fd: number }) => closeSync(file.fd),
    writeSync: (fd: number, data: ArrayBuffer) => writeSync(fd, new Uint8Array(data)),
    renameSync,
    readTextSync: (path: string) => readFileSync(path, 'utf8')
  },
  hilog: { warn() {} }
};
const key = Symbol.for('fow.card.tests');
Reflect.set(globalThis, key, platform);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('@kit.')) return next(name, context);
    const source = 'export const { ' + Object.keys(platform).join(', ') + ' } = globalThis[Symbol.for("fow.card.tests")]';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { CardUpdates, readCard } = await import(new URL('../CardUpdates.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);

test('a slow launcher gets the newest library and status, and the extension reads the same snapshot after restart', async t => {
  const context = { filesDir: mkdtempSync(join(tmpdir(), 'fow-widget-')) };
  t.after(() => rmSync(context.filesDir, { recursive: true, force: true }));
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 0, 11, 12).getTime() });
  const pending = Promise.withResolvers<typeof forms>();
  t.mock.method(formProvider, 'getPublishedRunningFormInfos', () => pending.promise);
  const publish = t.mock.method(formProvider, 'updateForm');
  const updates = new CardUpdates();
  const language = new Localizer('en');
  const today = dailyGain({ day: '', area: 0 }, Date.now(), 42);
  const store = { id: 'private-name', area: 42, today, blocks: new Map(), latitude: 33 };
  const second = { ...store, id: 'another-library', area: 9000, today: { ...today, area: 17 } };
  updates.refresh(context, store, '未记录', language);
  updates.refresh(context, second, '等待定位', language);
  updates.refresh(context, second, '记录正常', language);
  pending.resolve(forms);
  await setImmediate();
  assert.equal(publish.mock.callCount(), 2);
  for (const call of publish.mock.calls) {
    const [id, view] = call.arguments;
    assert.equal(view.wide, id === 'large');
    assert.equal(view.daily + ' ' + view.unit, '17 m²');
    assert.equal(view.actionText, 'Recording');
    assert.deepEqual(readCard(context, view.wide ? 2 : 1, id), view);
  }
  const saved = readFileSync(join(context.filesDir, 'exploration-card.json'), 'utf8');
  assert.doesNotMatch(saved, /another-library|latitude|blocks/);
  t.mock.timers.tick(150000);
  assert.notEqual(readCard(context, 2, 'large').actionText, 'Recording');
  updates.refresh(context, second, '未记录', language);
  await setImmediate();
  assert.equal(readCard(context, 1, 'small').action, 'record');
});
