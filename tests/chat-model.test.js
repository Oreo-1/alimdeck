import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEvent, countUnread, displayName, explainRequest, fileUrl, isImage, isLoginExpired, isVideo, localName, newId, numberedName, splitLinks } from '../src/lib/chat-model.js';
import { fileAddress } from '../src/lib/open.js';
import { formatDay } from '../src/lib/format.js';

const message = (id, created, device = 'mobile') => ({ id, created, device, text: id, files: [] });
const list = [message('b', '2026-01-02 10:00:00.000Z'), message('d', '2026-01-04 10:00:00.000Z')];
const ids = (messages) => messages.map((m) => m.id).join('');

test('live events keep the order, without duplicates', () => {
  const create = (id, created) => ({ action: 'create', record: message(id, created) });
  assert.equal(ids(applyEvent(list, false, create('e', '2026-01-05 10:00:00.000Z'))), 'bde');
  assert.equal(ids(applyEvent(list, false, create('c', '2026-01-03 10:00:00.000Z'))), 'bcd');
  assert.equal(ids(applyEvent(list, false, create('d', '2026-01-04 10:00:00.000Z'))), 'bd');
  assert.equal(ids(applyEvent(list, false, create('c', '2026-01-04 10:00:00.000Z'))), 'bcd'); // same time: by id
  assert.equal(ids(applyEvent(list, false, create('a', '2026-01-01 10:00:00.000Z'))), 'abd');
  assert.equal(ids(applyEvent(list, true, create('a', '2026-01-01 10:00:00.000Z'))), 'bd'); // older than what is loaded
  assert.equal(ids(applyEvent([], true, create('a', '2026-01-01 10:00:00.000Z'))), 'a');
  assert.equal(ids(applyEvent(list, false, { action: 'delete', record: { id: 'b' } })), 'd');
  const edited = applyEvent(list, false, { action: 'update', record: { ...list[0], text: 'new' } });
  assert.equal(edited[0].text, 'new');
});

test('unread counts newer messages from other devices', () => {
  assert.equal(countUnread([...list, message('e', '2026-01-05 10:00:00.000Z', 'desktop')], '2026-01-02 10:00:00.000Z'), 1);
  assert.equal(countUnread(list, ''), 2);
});

test('ids fit PocketBase', () => assert.match(newId(), /^[a-z0-9]{15}$/));

test('file names', () => {
  assert.equal(displayName('report_final_a1B2c3D4e5.pdf'), 'report_final.pdf');
  assert.equal(displayName('LICENSE_a1B2c3D4e5'), 'LICENSE');
  assert.equal(displayName('archive.tar_a1B2c3D4e5.gz'), 'archive.tar.gz');
  assert.equal(displayName('short_abc.txt'), 'short_abc.txt');
  assert.ok(isImage('A.JPG') && isVideo('a.mp4') && !isImage('jpg') && !isImage('a.svg'));
  assert.equal(localName('../../.bashrc_a1B2c3D4e5'), '_.._.bashrc');
  assert.equal(localName('...'), 'file');
  assert.equal(numberedName('a.tar.gz', 0), 'a.tar.gz');
  assert.equal(numberedName('a.pdf', 2), 'a (2).pdf');
  assert.equal(numberedName('LICENSE', 1), 'LICENSE (1)');
  assert.equal(fileUrl('https://pb.example.com/', 'id1', 'a b#.pdf', '?download=1'), 'https://pb.example.com/api/files/ft_messages/id1/a%20b%23.pdf?download=1');
});

test('local file addresses are safe in a shell', () => {
  assert.equal(fileAddress('/home/me/a b#1?.pdf'), 'file:///home/me/a%20b%231%3F.pdf');
  assert.equal(fileAddress('/tmp/$(id)`id`"\\'), 'file:///tmp/%24(id)%60id%60%22%5C');
  assert.equal(fileAddress('C:/Users/me/x.pdf'), 'file:///C:/Users/me/x.pdf');
});

test('links in text', () => {
  const links = (text) => splitLinks(text).filter((p) => p.url).map((p) => p.url);
  assert.deepEqual(links('see https://a.com/x?y=1, and (http://b.com/c_(d)).'), ['https://a.com/x?y=1', 'http://b.com/c_(d)']);
  assert.deepEqual(links('no javascript:alert(1) or file:///etc'), []);
  for (const text of ['', 'plain\n text ', 'a https://x.y b https://z', 'https://x.y.']) assert.equal(splitLinks(text).map((p) => p.text).join(''), text);
});

test('request errors are explained', () => {
  assert.match(explainRequest({ status: 0 }), /Can't reach/);
  assert.match(explainRequest({ status: 404, response: {} }), /doesn't answer like PocketBase/);
  assert.equal(explainRequest({ status: 400, response: { message: 'Failed.', data: { text: { message: 'Too long.' } } } }), 'Failed. Too long.');
  assert.ok(isLoginExpired({ status: 401, response: { message: 'x' } }));
  assert.ok(!isLoginExpired({ status: 401, response: {} })); // a proxy, not PocketBase
});

test('days', () => {
  const now = new Date(2026, 0, 1, 0, 5);
  assert.equal(formatDay(new Date(2026, 0, 1, 0, 1), now), 'Today');
  assert.equal(formatDay(new Date(2025, 11, 31, 23, 59), now), 'Yesterday');
  assert.match(formatDay(new Date(2025, 11, 30), now), /2025/);
});
