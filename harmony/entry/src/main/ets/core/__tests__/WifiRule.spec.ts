import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { wifiRule } from '../WifiRule';

test('a damaged or empty Wi-Fi rule is inert and network matching preserves case and spaces', () => {
  assert.ok(!wifiRule('{').enabled);
  assert.ok(!wifiRule(JSON.stringify({ enabled: true, networks: ['', '<unknown ssid>'] })).enabled);
  const rule = wifiRule(JSON.stringify({ enabled: true, networks: ['A', 'A', 'a', ' A ', '中文'] }));
  assert.deepEqual(rule.networks, ['A', 'a', ' A ', '中文']);
});
