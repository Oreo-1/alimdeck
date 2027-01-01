import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../app.config.js';
import { checkConfig } from '../src/lib/config-check.js';

const withValue = (group, key, value) => ({ ...config, [group]: { ...config[group], [key]: value } });

test('the current app.config.js is valid', () => checkConfig(config));

test('wrong values are named', () => {
  for (const [group, key, value] of [
    ['dashboard', 'updateSeconds', 0],
    ['dashboard', 'updateSeconds', '2; reboot'], // ends up in the script run on the server
    ['dashboard', 'diskUpdateSeconds', undefined],
    ['dashboard', 'showGpu', 'no'],
    ['dashboard', 'criticalPercent', 101],
    ['terminal', 'fontSize', '14px'],
    ['terminal', 'scrollbackLines', -1],
    ['apps', 'defaultOpenIn', 'window'],
    ['connection', 'timeoutSeconds', '10'], // ends up in the ssh command
    ['connection', 'reconnectSeconds', []],
    ['connection', 'reconnectSeconds', [2, 0]],
    ['files', 'maxUploadMiB', -1],
    ['files', 'offlineMessages', 1.5],
  ]) assert.throws(() => checkConfig(withValue(group, key, value)), new RegExp(`${group}\\.${key} must be`));
  for (const appName of ['', ' ', 'a\nb', 'x'.repeat(41), undefined]) assert.throws(() => checkConfig({ ...config, appName }), /appName must be/);
  assert.throws(() => checkConfig({ ...config, startPage: 'home' }), /startPage must be one of/);
  for (const red of ['red', '#f00', undefined]) {
    assert.throws(() => checkConfig(withValue('terminal', 'colors', { ...config.terminal.colors, red })), /terminal\.colors\.red must be a colour/);
  }
  assert.throws(() => checkConfig({}), /startPage[^]*files\.maxUploadMiB/);
  assert.throws(() => checkConfig({ ...config, dashboard: { ...config.dashboard, highPercent: 95, criticalPercent: 90 } }), /must not be above/);
});
