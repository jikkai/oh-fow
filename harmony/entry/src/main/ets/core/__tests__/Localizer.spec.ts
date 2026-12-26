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
  for (const system of ['ja-JP', 'ja_Jpan_JP', 'ko-KR', 'ko_Kore_KR']) {
    assert.equal(new Localizer('system', system).locale, system.slice(0, 2));
  }
  for (const system of ['zh-Hans-TW', 'zh-CN', 'fr-FR', '']) {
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

test('language and units are independent for spoken progress, location diagnostics and route limits', () => {
  const ja = new Localizer(readLanguage('ja'), 'ko-KR', 'imperial');
  const ko = new Localizer(readLanguage('ko'), 'ja-JP');
  assert.equal(ja.t('已探索 {0} 格', 2345), '探索済み 2,345 マス');
  assert.equal(ko.t('已探索 {0} 格', 2345), '2,345칸 탐색');
  assert.equal(ja.gained(1), '10.8 平方フィート');
  assert.equal(ko.gained(1), '1.0제곱미터');
  assert.match(ja.rejection('定位误差超过 35 m'), /115\u00a0ft/);
  assert.match(ko.rejection('网络或室内定位误差超过 20 m'), /20\u00a0m/);
  assert.match(ja.error('跨城公交的起终点直线距离不能超过 100 公里。', '未找到路线，请调整选点。'), /62\.14\u00a0mi/);
});

test('worker and backup errors preserve limits and status codes but hide arbitrary server details', () => {
  const en = new Localizer('en');
  const fallback = '无法读取数据库，请重试。';
  assert.match(en.error('WebDAV 请求失败（HTTP 403）。', fallback), /WebDAV.*HTTP 403/);
  assert.match(new Localizer('zh-TW').error('文件为空或超过 128 MiB。', fallback), /檔案.*128 MiB/);
  assert.equal(en.error('请求失败 https://private.example/secret', fallback), en.t(fallback));
});
