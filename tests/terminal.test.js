import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { startScript, sizeLine, shownLine, inputLine, createDecoder } from '../src/lib/terminal-protocol.js';

const helper = fs.readFileSync(new URL('../src/lib/terminal-helper.py', import.meta.url), 'utf8');

const children = new Set();
afterEach(() => {
  for (const child of children) child.kill('SIGKILL');
  children.clear();
});

/** Starts the real helper on this computer, the way ssh does on the server. */
async function open({ cols = 100, rows = 30, env = {}, acknowledge = true, name = 'Test' } = {}) {
  const child = spawn('/bin/sh', { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'inherit'] });
  children.add(child);
  const decode = createDecoder();
  const t = { child, bytes: Buffer.alloc(0), events: [], send: (line) => child.stdin.write(line) };
  t.text = () => t.bytes.toString();
  t.type = (text) => t.send(inputLine(text));
  child.stdout.on('data', (chunk) => {
    for (const event of decode(chunk.toString())) {
      if (event.type !== 'output') t.events.push(event);
      else {
        t.bytes = Buffer.concat([t.bytes, event.data]);
        if (acknowledge) t.send(shownLine(event.data.length));
      }
    }
  });
  child.stdin.on('error', () => {});
  t.until = async (what, isDone, ms = 8000) => {
    for (const end = Date.now() + ms; !isDone(); ) {
      if (Date.now() > end) assert.fail(`timed out: ${what}; got ${JSON.stringify(t.text().slice(-300))} ${JSON.stringify(t.events)}`);
      await new Promise((r) => setTimeout(r, 15));
    }
  };
  t.send(startScript(helper, cols, rows, name));
  await t.until('ready', () => t.events.length);
  return t;
}
const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

test('lines', () => {
  assert.equal(sizeLine(80, 24), 's 80 24\n');
  assert.equal(inputLine('é'), 'i w6k=\n');
  assert.equal(inputLine('\xe9', true), 'i 6Q==\n');
  const long = 'aé€😀'.repeat(50_000);
  assert.equal(Buffer.from(inputLine(long).slice(2), 'base64').toString(), long);
  assert.throws(() => startScript(helper, '80; reboot', 24, 'Test'));
  assert.throws(() => startScript(helper, 0, 24, 'Test'));
});

test('decoder: banners, any chunk size, no Python', () => {
  const stream = `Welcome\naGk=\n@ready\n${Buffer.from('é😀').toString('base64')}\n@exit 3\n`;
  for (const size of [1, 3, 1000]) {
    const decode = createDecoder();
    const events = [];
    for (let i = 0; i < stream.length; i += size) events.push(...decode(stream.slice(i, i + size)));
    assert.deepEqual(events.map((e) => e.type), ['ready', 'output', 'exit']);
    assert.equal(Buffer.from(events[1].data).toString(), 'é😀');
    assert.equal(events[2].code, 3);
  }
  assert.deepEqual(createDecoder()('@nopython\n'), [{ type: 'nopython' }]);
});

test('login shell with the right size, resize and exit code', async () => {
  const t = await open();
  t.type('stty size; echo "arg0=$0 term=$TERM dir=$PWD"; tty\r');
  await t.until('size', () => /30 100[^]*arg0=-\w+ term=xterm-256color[^]*\/dev\/pts\/\d+/.test(t.text()));
  assert.ok(t.text().includes(`dir=${os.homedir()}`));
  t.type(`(trap 'echo "resized:$(stty size)"; exit' WINCH; echo wait-$((1+1)); while :; do sleep 0.05; done)\r`);
  await t.until('waiting', () => t.text().includes('wait-2'));
  t.send(sizeLine(133, 41));
  await t.until('resize', () => t.text().includes('resized:41 133'));
  t.type('exit 7\r');
  await t.until('exit', () => t.events.at(-1).type === 'exit');
  assert.equal(t.events.at(-1).code, 7);
});

test('tools that look up the terminal find the name of the app', async () => {
  for (const [name, expected] of [['Alimdeck', 'Alimdeck'], ["Bob's $(id) `id`", "Bob's $(id) `id"], ['12345678901234é', '12345678901234']]) {
    const t = await open({ name });
    assert.equal(fs.readFileSync(`/proc/${t.child.pid}/comm`, 'utf8'), `${expected}\n`);
  }
});

test('every byte arrives unchanged', async () => {
  const t = await open();
  t.type(`stty raw -echo; echo START; python3 -c 'import sys;sys.stdout.buffer.write(bytes(range(256))*800)'; echo END; exit\r`);
  await t.until('exit', () => t.events.at(-1).type === 'exit');
  const from = t.bytes.lastIndexOf('START\n') + 6;
  assert.ok(t.bytes.subarray(from, t.bytes.lastIndexOf('END\n')).equals(Buffer.concat(Array(800).fill(Buffer.from(Uint8Array.from({ length: 256 }, (_, i) => i))))));
});

test('a large paste arrives whole while the program is slow to read', async () => {
  const t = await open();
  const paste = 'line é 😀\r'.repeat(80_000);
  const bytes = Buffer.from(paste); // about 1 MB
  t.type(`stty raw -echo; echo GO; sleep 0.5; head -c ${bytes.length} | sha256sum; stty sane; exit\r`);
  await t.until('go', () => t.text().includes('GO\n'));
  t.type(paste);
  await t.until('exit', () => t.events.at(-1).type === 'exit');
  const { createHash } = await import('node:crypto');
  assert.ok(t.text().includes(createHash('sha256').update(bytes).digest('hex')), t.text().slice(-200));
});

test('endless output pauses until it is shown, and Ctrl+C still works', async () => {
  const t = await open({ acknowledge: false });
  t.type('yes\r');
  await t.until('flood', () => t.bytes.length > 200_000);
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(t.bytes.length < 400_000, `${t.bytes.length}`);
  t.type('\x03');
  t.send(shownLine(t.bytes.length));
  t.type('echo back-$((40+2))\r');
  await t.until('prompt', () => t.text().includes('back-42'));
  t.child.stdin.end();
});

test('programs die with the app, and SIGPIPE works as usual', async () => {
  const t = await open();
  t.type('yes | head -1; echo "pipe ${PIPESTATUS[0]}${pipestatus[1]}"; sleep 300 & echo "pids $$ $!"; sleep 301\r');
  await t.until('pids', () => /pids \d+ \d+/.test(t.text()));
  if (/bash|zsh/.test(os.userInfo().shell)) assert.match(t.text(), /pipe 141/);
  const pids = /pids (\d+) (\d+)/.exec(t.text()).slice(1).map(Number);
  assert.ok(pids.every(isAlive));
  t.child.stdin.end();
  await t.until('all gone', () => !pids.some(isAlive));
});

test('exit works while a background program keeps the terminal open', async () => {
  const t = await open();
  t.type('(trap "" HUP; exec sleep 3) & exit 0\r');
  await t.until('exit', () => t.events.at(-1).type === 'exit', 2000);
});

test('no Python on the server', async () => {
  const t = await open({ env: { PATH: '/nonexistent' } });
  assert.deepEqual(t.events, [{ type: 'nopython' }]);
});
