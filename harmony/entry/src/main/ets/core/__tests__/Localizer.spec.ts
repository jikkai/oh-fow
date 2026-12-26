import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Localizer, readLanguage } from '../Localizer';

test('system language honors explicit scripts and regional variants, with simplified Chinese as the default', () => {
  for (const system of ['zh-Hant', 'zh-Hant-TW', 'zh_TW', 'zh-HK', 'zh-MO']) {
    assert.equal(new Localizer('system', system).locale, 'zh-TW');
  }
  for (const system of ['de', 'de-DE', 'de_AT', 'de-Latn-DE']) {
    assert.equal(new Localizer('system', system).locale, 'de');
  }
  for (const system of ['zh-Hans-TW', 'zh-CN', 'ja-JP', '']) {
    assert.equal(new Localizer('system', system).locale, 'zh-CN');
  }
  assert.equal(new Localizer(readLanguage('invalid'), 'en-GB').locale, 'en');
  assert.equal(new Localizer(readLanguage('zh-TW'), 'en-US').locale, 'zh-TW');
  assert.equal(new Localizer(readLanguage('en'), 'zh-Hant').locale, 'en');
});

test('formatted messages preserve literal database names and use the English count form', () => {
  const en = new Localizer('en');
  assert.equal(en.t('已切换至「{0}」', 'Trip {0} $&'), 'Switched to “Trip {0} $&”');
  assert.equal(en.t('{0} 个网络', 1), '1 network');
  assert.equal(en.t('{0} 个网络', 2), '2 networks');
  assert.equal(new Localizer('zh-TW').t('{0} 个网络', 1), '1 個網路');
});

test('a saved German preference groups counts but leaves names and dates intact', () => {
  const de = new Localizer(readLanguage('de'), 'en-US');
  assert.equal(de.t('已探索 {0} 格', 1), '1 Feld');
  assert.equal(de.t('已探索 {0} 格', 1234567), '1.234.567 Felder');
  assert.equal(de.t('已切换至「{0}」', '2026 {0} $&'), 'Zu „2026 {0} $&“ gewechselt');
  assert.equal(de.t('{0} 年', '2026'), '2026');
  assert.equal(new Localizer('en', 'de-DE').t('已探索 {0} 格', 1234567), '1,234,567 cells');
});

test('worker and backup errors preserve limits and status codes but hide arbitrary server details', () => {
  const en = new Localizer('en');
  const fallback = '无法读取数据库，请重试。';
  assert.match(en.error('WebDAV 请求失败（HTTP 403）。', fallback), /WebDAV.*HTTP 403/);
  assert.match(new Localizer('zh-TW').error('文件为空或超过 128 MiB。', fallback), /檔案.*128 MiB/);
  assert.equal(en.error('请求失败 https://private.example/secret', fallback), en.t(fallback));
});
