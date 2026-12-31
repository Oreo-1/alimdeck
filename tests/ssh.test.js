import test from 'node:test';
import assert from 'node:assert/strict';
import { isHost, isUser, isPort, parsePort, shellCommand, tunnelCommand, directUrl, explainError } from '../src/lib/ssh.js';
import { allowsEmbedding, redirectTarget } from '../src/lib/embed.js';

const server = { host: '192.168.1.10', user: 'oreo', port: 22 };

test('normal hosts and users pass', () => {
  for (const h of ['192.168.1.10', 'server', 'my-server.lan', 'a', 'nas_1', '::1', 'fd00::1:2']) assert.ok(isHost(h), h);
  for (const u of ['oreo', 'root', '_svc', 'first.last', 'user-1']) assert.ok(isUser(u), u);
});

test('values that could change the command are refused', () => {
  const bad = ['', ' ', '-oProxyCommand=x', 'a b', 'a;reboot', 'a|b', 'a&b', '$(id)', '`id`', "a'b", 'a"b', 'a\nb', 'a\n', 'a/b', 'a@b', '%h', 'a>b', 'a\\b', 'ü', null, undefined, 5];
  for (const v of bad) {
    assert.equal(isHost(v), false, `host ${JSON.stringify(v)}`);
    assert.equal(isUser(v), false, `user ${JSON.stringify(v)}`);
    assert.throws(() => shellCommand({ ...server, host: v }));
    assert.throws(() => shellCommand({ ...server, user: v }));
  }
  for (const p of [0, -1, 65536, 1.5, '22', NaN, '22;id']) {
    assert.equal(isPort(p), false);
    assert.throws(() => shellCommand({ ...server, port: p }));
    assert.throws(() => tunnelCommand(server, 18096, p));
    assert.throws(() => tunnelCommand(server, p, 8096));
  }
});

test('ports from text', () => {
  assert.equal(parsePort(' 8096 '), 8096);
  for (const t of ['', '80a', '-1', '8.5', '1e3', '0x50']) assert.ok(Number.isNaN(parsePort(t)), t);
});

test('commands contain nothing the shell would interpret', () => {
  assert.match(shellCommand(server), /^ssh -T .*BatchMode=yes.* -p 22 oreo@192\.168\.1\.10 sh$/);
  assert.match(tunnelCommand(server, 18096, 8096), /-L 127\.0\.0\.1:18096:localhost:8096 -p 22 oreo@192\.168\.1\.10 cat$/);
  for (const c of [shellCommand(server), tunnelCommand(server, 18096, 8096)]) assert.doesNotMatch(c, /[;|&><$`(){}'"\\\n*?~]/);
});

test('addresses of apps', () => {
  assert.equal(directUrl(server, { port: 80 }), 'http://192.168.1.10:80'); // saved before there was a protocol
  assert.equal(directUrl(server, { port: 80, protocol: 'http' }), 'http://192.168.1.10:80');
  assert.equal(directUrl(server, { port: 9443, protocol: 'https' }), 'https://192.168.1.10:9443');
  assert.equal(directUrl({ host: 'fd00::1' }, { port: 80 }), 'http://[fd00::1]:80');
});

test('login problems are never retried automatically', () => {
  for (const [text, retry] of [
    ['oreo@x: Permission denied (publickey).', false],
    ['No ED25519 host key is known for x and you have requested strict checking.\nHost key verification failed.', false],
    ['@ WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED! @\nHost key verification failed.', false],
    ['ssh: Could not resolve hostname x: Name or service not known', true],
    ['ssh: connect to host x port 22: Connection refused', true],
    ['ssh: connect to host x port 22: Connection timed out', true],
    ['', true],
  ]) assert.equal(explainError(text, server).retry, retry, text);
  assert.match(explainError('REMOTE HOST IDENTIFICATION HAS CHANGED', server).message, /identity changed/);
  assert.match(explainError('Host key verification failed.', { ...server, port: 2222 }).message, /"ssh -p 2222 oreo@192\.168\.1\.10"/);
});

test('embedding headers', () => {
  assert.ok(allowsEmbedding({}));
  assert.ok(allowsEmbedding(undefined));
  assert.ok(allowsEmbedding({ 'content-security-policy': "default-src 'self'" }));
  assert.ok(allowsEmbedding({ 'X-Frame-Options': 'DENY', 'Content-Security-Policy': 'frame-ancestors *' }));
  assert.equal(allowsEmbedding({ 'X-Frame-Options': 'SAMEORIGIN' }), false);
  assert.equal(allowsEmbedding({ 'x-frame-options': 'deny' }), false);
  assert.equal(allowsEmbedding({ 'Content-Security-Policy': "default-src 'self'; frame-ancestors 'self'" }), false);
  assert.equal(allowsEmbedding({ 'Content-Security-Policy': "frame-ancestors 'none'" }), false);
});

test('redirects', () => {
  const at = 'http://127.0.0.1:18096/';
  assert.equal(redirectTarget(200, { Location: '/x' }, at), null);
  assert.deepEqual(redirectTarget(302, { Location: '/web/' }, at), { url: 'http://127.0.0.1:18096/web/' });
  assert.deepEqual(redirectTarget(301, { location: 'https://git.example.com/a' }, at), { external: 'https://git.example.com' });
});
