import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parseWebsite, safeUrl } from '../src/lib/open.js';

test('normal links stay as they are', () => {
  for (const url of ['https://example.com/a/b?c=d&e=f#g', 'http://192.168.1.10:3000/', "https://example.com/it's(ok)!"]) assert.equal(safeUrl(url), url);
});

test('only web links are opened', () => {
  for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'ssh://host', '-x', '', undefined]) assert.equal(safeUrl(url), null);
});

test('a website can be typed with or without https://', () => {
  assert.equal(parseWebsite(' github.com '), 'https://github.com/');
  assert.equal(parseWebsite('example.com:8443/a?b=c'), 'https://example.com:8443/a?b=c');
  assert.equal(parseWebsite('http://example.com/a'), 'http://example.com/a');
  assert.equal(parseWebsite('HTTPS://example.com'), 'https://example.com/');
});

test('things that are not websites are refused', () => {
  for (const text of ['', '  ', 'two words', 'https://', 'file:///etc/passwd', 'ftp://example.com', 'javascript:alert(1)', 'mailto:me@example.com']) assert.equal(parseWebsite(text), null, text);
});

test('a link cannot run commands in the shell that os.open() uses', () => {
  for (const url of ['http://x/$(echo$IFS/hacked)', 'http://x/?a=`echo hacked`', 'http://x/#$(echo hacked)', 'http://x/?a=\\"; echo hacked; "', 'http://x/$HOME', 'http://x/?a=\\', 'http://user:$(id)@x/']) {
    const safe = safeUrl(url);
    // The same quoting as Neutralino's os::open().
    assert.equal(execFileSync('/bin/sh', ['-c', `printf %s "${safe}"`], { encoding: 'utf8' }), safe);
  }
});
