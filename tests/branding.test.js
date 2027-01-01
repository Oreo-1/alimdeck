import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { brandHtml, brandNeutralino, fileName } from '../src/lib/branding.js';

const text = fs.readFileSync(new URL('../neutralino.config.json', import.meta.url), 'utf8');

test('file names', () => {
  for (const [name, expected] of [['Alimdeck', 'alimdeck'], ['My Déck 2', 'my-deck-2'], ["../Bob's; rm", 'bob-s-rm'], ['甲板', 'app']]) assert.equal(fileName(name), expected);
});

test('only the name changes in neutralino.config.json', () => {
  const name = 'A "quoted" \\ $& name';
  const before = JSON.parse(text);
  const after = JSON.parse(brandNeutralino(text, name));
  assert.equal(after.applicationName, name);
  assert.equal(after.modes.window.title, name);
  assert.equal(after.cli.binaryName, 'a-quoted-name');
  assert.equal(after.applicationId, before.applicationId); // the saved data would seem lost
  after.applicationName = before.applicationName;
  after.modes.window.title = before.modes.window.title;
  after.cli.binaryName = before.cli.binaryName;
  assert.deepEqual(after, before);
  assert.equal(brandNeutralino(brandNeutralino(text, name), before.applicationName), brandNeutralino(text, before.applicationName));
  assert.throws(() => brandNeutralino('{}', name), /applicationName/);
});

test('the page title is text, not HTML', () => {
  assert.equal(brandHtml('<title>%APP_NAME%</title>', 'A & <b> $&'), '<title>A &amp; &lt;b&gt; $&amp;</title>');
});
