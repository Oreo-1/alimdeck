import test from 'node:test';
import assert from 'node:assert/strict';
import { attachClipboard } from '../src/lib/terminal-clipboard.js';

const base64 = (text) => Buffer.from(text).toString('base64');

/** Stands in for xterm.js: keeps the handlers, the replies and what was copied. */
function open() {
  const t = { replies: [], copied: [] };
  const parser = {
    registerOscHandler: (id, handler) => (t[`osc${id}`] = handler),
    registerCsiHandler: ({ final }, handler) => (t[`csi ${final}`] = handler),
    registerDcsHandler: ({ intermediates, final }, handler) => (t[`dcs ${intermediates}${final}`] = handler),
  };
  attachClipboard({ parser, input: (text) => t.replies.push(text) }, (text) => t.copied.push(text));
  return t;
}

test('copies text for every target', () => {
  const t = open();
  for (const target of ['c', 'p', '']) assert.equal(t.osc52(`${target};${base64('é 😀\nline\n')}`), true);
  assert.deepEqual(t.copied, Array(3).fill('é 😀\nline\n'));
  assert.deepEqual(t.replies, []);
});

test('ignores broken and empty text', () => {
  const t = open();
  for (const data of ['', 'c', 'c;', 'c;%%%', 'c;a']) assert.equal(t.osc52(data), true);
  assert.deepEqual(t.copied, []);
});

test('pasting returns only what was copied in this terminal', () => {
  const t = open();
  t.osc52('c;?');
  t.osc52(`c;${base64('yanked\n')}`);
  t.osc52('p;?');
  assert.deepEqual(t.replies, ['\x1b]52;c;\x1b\\', `\x1b]52;p;${base64('yanked\n')}\x1b\\`]);
});

test('a reply never contains a line break, which a shell would run', () => {
  const t = open();
  t.osc52('c;aGVs\nbG8=\r');
  t.osc52('c\r\nid\n;?');
  assert.deepEqual(t.copied, ['hello']);
  assert.deepEqual(t.replies, ['\x1b]52;cid;aGVsbG8=\x1b\\']);
});

test('tells programs that copying works', () => {
  const t = open();
  assert.equal(t['csi c']([0]), true);
  assert.equal(t['csi c']([1]), false);
  assert.equal(t['dcs +q']('4d73'), true);
  assert.equal(t['dcs +q']('524742'), false);
  assert.equal(t.replies[0], '\x1b[?1;2;52c');
  const [, value] = /^\x1bP1\+r4d73=([0-9a-f]+)\x1b\\$/.exec(t.replies[1]);
  assert.equal(Buffer.from(value, 'hex').toString(), '\x1b]52;%p1%s;%p2%s\x07');
});
