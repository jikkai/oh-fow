import { strict as assert } from 'node:assert';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';

interface INotification {
  id: number;
  autoDeletedTime: number;
  content: { normal: { text: string } };
}

const notificationManager = {
  SlotType: { SERVICE_INFORMATION: 1 },
  ContentType: { NOTIFICATION_CONTENT_BASIC_TEXT: 1 },
  isNotificationEnabled: async () => true,
  requestEnableNotification: async () => {},
  cancel: async (_id: number) => {},
  publish: async (_notice: INotification) => {}
};
const key = Symbol.for('fow.notification.tests');
Reflect.set(globalThis, key, notificationManager);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (!name.startsWith('@kit.')) return next(name, context);
    const source = 'export const notificationManager=globalThis[Symbol.for("fow.notification.tests")],hilog={warn(){}},wantAgent={}';
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
  }
});
const { RecordingAlerts, allowAlerts } = await import(new URL('../RecordingAlerts.ets', import.meta.url).href);
hooks.deregister();
Reflect.deleteProperty(globalThis, key);
const context = { abilityInfo: { bundleName: 'test.fow' } };

test('recovery cancels the expiring system alert even when the first request completes late', async t => {
  const pending = Promise.withResolvers<void>();
  const publish = t.mock.method(notificationManager, 'publish', () => pending.promise);
  const cancel = t.mock.method(notificationManager, 'cancel');
  const alerts = new RecordingAlerts();
  const now = Date.now();
  alerts.update(context, 'Signal', 'Lost');
  await setImmediate();
  alerts.update(context, 'Motion', 'Stationary');
  alerts.update(context);
  await setImmediate();
  assert.equal(cancel.mock.callCount(), 0);
  pending.resolve();
  await setImmediate();
  assert.equal(publish.mock.callCount(), 1);
  const notice = publish.mock.calls[0].arguments[0];
  assert.equal(notice.content.normal.text, 'Lost');
  assert.ok(notice.autoDeletedTime > now && notice.autoDeletedTime <= Date.now() + 60000);
  assert.equal(cancel.mock.calls[0].arguments[0], notice.id);
});

test('revoked notification access does not trigger a permission dialog from the background', async t => {
  t.mock.method(notificationManager, 'isNotificationEnabled', async () => false);
  const ask = t.mock.method(notificationManager, 'requestEnableNotification', async () => { throw new Error('denied'); });
  const publish = t.mock.method(notificationManager, 'publish');
  new RecordingAlerts().update(context, 'Signal', 'Lost');
  await setImmediate();
  assert.equal(ask.mock.callCount(), 0);
  assert.equal(publish.mock.callCount(), 0);
  assert.equal(await allowAlerts(context), false);
  assert.equal(ask.mock.callCount(), 1);
});
