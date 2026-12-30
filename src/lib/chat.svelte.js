import PocketBase, { BaseAuthStore } from 'pocketbase';
import config from '../../app.config.js';
import { store, readSaved, writeSaved, removeSaved } from './store.svelte.js';
import { DEVICE, toMessage, applyEvent, countUnread, fileUrl, isLoginExpired, explainRequest } from './chat-model.js';

const PAGE = 40;
const MAX_PAGE = 500; // PocketBase's limit
const LOGIN = 'chat-login';
const COPY = 'chat-copy';
const KEEP = config.files.offlineMessages;

export const chat = $state({
  /** 'starting' | 'signedOut' | 'connecting' | 'live' | 'offline' */
  status: 'starting',
  /** Why we are offline or signed out. */
  message: '',
  /** User name. */
  user: '',
  hasMore: false,
  /** False until there is something to show, even if that is an empty chat. */
  loaded: false,
  older: { loading: false, failed: '' },
  /** Newest message the user has looked at. */
  lastSeen: '',
  /** "message id/file name" -> bytes */
  sizes: {},
});

let messages = $state.raw([]); // oldest first
let unread = $derived(countUnread(messages, chat.lastSeen));
export const getMessages = () => messages;
export const getUnread = () => unread;

let pb = null;
let attempt = 0; // the latest connect(); older ones stop when they notice
let failures = 0;
let retryTimer;
let lastSync = 0;
let missed = null; // live events that arrive while the list is being fetched
const collection = () => pb.collection('ft_messages');

// --- Signing in and out

function createClient(url) {
  const client = new PocketBase(url, new BaseAuthStore()); // we save the login ourselves
  client.autoCancellation(false);
  client.realtime.onDisconnect = (subscriptions) => {
    // Also happens after five quiet minutes. Empty when we closed it.
    if (client === pb && subscriptions.length) connect({ quiet: true });
  };
  return client;
}

const saveLogin = () =>
  save(LOGIN, { url: store.settings.pocketbaseUrl, token: pb.authStore.token, record: pb.authStore.record, lastSeen: chat.lastSeen });

/** Continues the saved login, if there is one for the current address. */
export async function startChat() {
  watchConnection();
  const url = store.settings.pocketbaseUrl;
  const login = await load(LOGIN);
  if (!url || login?.url !== url || !login.token || !login.record?.id) {
    chat.status = 'signedOut';
    return;
  }
  pb = createClient(url);
  pb.authStore.save(login.token, login.record);
  Object.assign(chat, { user: login.record.username, lastSeen: login.lastSeen ?? '' });

  const copy = KEEP ? await load(COPY) : null;
  if (copy?.userId === login.record.id && copy.url === url && Array.isArray(copy.messages)) {
    messages = copy.messages;
    Object.assign(chat, { hasMore: copy.hasMore, sizes: copy.sizes ?? {}, loaded: true });
  }
  connect();
}

/** Resolves to an error message, or '' when signed in. */
export async function signIn(username, password) {
  const client = createClient(store.settings.pocketbaseUrl);
  try {
    await client.collection('ft_users').authWithPassword(username, password);
  } catch (error) {
    return error.status === 400 ? 'Wrong user name or password.' : explainRequest(error);
  }
  pb = client;
  Object.assign(chat, { user: client.authStore.record.username, message: '' });
  await saveLogin();
  connect();
  return '';
}

/** Also forgets the offline copy. Downloaded files stay. */
export async function signOut(message = '') {
  const client = pb;
  pb = null;
  attempt++;
  clearTimeout(retryTimer);
  clearTimeout(copyTimer);
  client?.realtime.unsubscribe().catch(() => {});
  client?.authStore.clear();
  messages = [];
  Object.assign(chat, { status: 'signedOut', message, user: '', hasMore: false, loaded: false, lastSeen: '', sizes: {}, older: { loading: false, failed: '' } });
  await Promise.all([forget(LOGIN), forget(COPY)]);
}

// --- Staying connected

/** `quiet` keeps showing "Live" unless it fails. */
export async function connect({ quiet = false } = {}) {
  if (!pb) return;
  const client = pb;
  const mine = ++attempt;
  const isCurrent = () => client === pb && mine === attempt;
  clearTimeout(retryTimer);
  if (!quiet || chat.status !== 'live') chat.status = 'connecting';

  try {
    // First, because PocketBase answers an expired login with an empty list instead of an error.
    await client.collection('ft_users').authRefresh();
    if (!isCurrent()) return;
    saveLogin();
    await client.realtime.unsubscribe();
    // Subscribing before fetching, so nothing in between is missed.
    await client.collection('ft_messages').subscribe('*', (event) => client === pb && receive(event));
    if (!isCurrent()) return;
    await fetchLatest(isCurrent);
    if (!isCurrent()) return;
    failures = 0;
    Object.assign(chat, { status: 'live', message: '' });
  } catch (error) {
    if (!isCurrent()) return;
    if (isLoginExpired(error)) return signOut('Your login has expired. Sign in again.');
    Object.assign(chat, { status: 'offline', message: explainRequest(error) });
    const waits = config.connection.reconnectSeconds;
    retryTimer = setTimeout(connect, waits[Math.min(failures++, waits.length - 1)] * 1000);
  }
}

function watchConnection() {
  const CHECK_MS = 10_000;
  let last = Date.now();
  setInterval(() => {
    if (Date.now() - last > CHECK_MS * 3) connect({ quiet: true }); // the computer was asleep
    last = Date.now();
  }, CHECK_MS);
  addEventListener('online', () => connect({ quiet: true }));
  // A connection can die without anyone noticing, so look again when the user comes back.
  addEventListener('focus', () => {
    if (chat.status === 'offline' || (chat.status === 'live' && Date.now() - lastSync > 60_000)) connect({ quiet: true });
  });
}

// --- Messages

function show(list) {
  messages = list;
  saveCopy();
}

function receive(event) {
  missed?.push(event);
  show(applyEvent(messages, chat.hasMore, event));
}

function fetchPage(before, size) {
  const filter = before ? pb.filter('created < {:created} || (created = {:created} && id < {:id})', { created: before.created, id: before.id }) : '';
  return collection().getList(1, size, { sort: '-created,-id', skipTotal: true, filter }).then(({ items }) => items.map(toMessage));
}

/** Replaces the list with the server's, as far back as it is shown now. Picks up edits and deletions too. */
async function fetchLatest(isCurrent) {
  const depth = Math.max(PAGE, messages.length);
  const events = (missed = []);
  try {
    const list = []; // newest first
    let isEnd = false;
    while (!isEnd && list.length < depth) {
      const size = Math.min(MAX_PAGE, depth - list.length);
      const page = await fetchPage(list.at(-1), size);
      if (!isCurrent()) return;
      list.push(...page);
      isEnd = page.length < size;
    }
    chat.hasMore = !isEnd;
    // The first time, everything counts as seen.
    if (!chat.loaded && !chat.lastSeen) chat.lastSeen = list[0]?.created ?? '';
    chat.loaded = true;
    lastSync = Date.now();
    show(events.reduce((result, event) => applyEvent(result, chat.hasMore, event), list.reverse()));
  } finally {
    if (missed === events) missed = null;
  }
}

export async function loadOlder() {
  if (chat.older.loading || !chat.hasMore || !messages.length || !pb) return;
  const client = pb;
  const oldest = messages[0];
  chat.older = { loading: true, failed: '' };
  let failed = '';
  try {
    const page = await fetchPage(oldest, PAGE);
    if (client !== pb) return;
    if (messages[0]?.id === oldest.id) { // else the list was replaced meanwhile
      chat.hasMore = page.length === PAGE;
      show([...page.reverse(), ...messages]);
    }
  } catch (error) {
    failed = explainRequest(error);
  } finally {
    if (client === pb) chat.older = { loading: false, failed };
  }
}

/** Call while the newest messages are on screen. */
export function markSeen() {
  const newest = messages.at(-1)?.created;
  if (!pb || !newest || newest <= chat.lastSeen) return;
  chat.lastSeen = newest;
  saveLogin();
}

/** XMLHttpRequest behind a fetch() face: only it reports how much was sent. */
const uploadFetch = (onProgress, signal) => (url, { method, headers, body }) =>
  new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    request.open(method, url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = ({ loaded, total }) => onProgress(total ? loaded / total : 0);
    request.onload = () => resolve(new Response(request.response, { status: request.status }));
    request.onerror = () => reject(new TypeError('Network error'));
    request.onabort = () => reject(new DOMException('Cancelled', 'AbortError'));
    request.onloadend = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort);
    request.send(body);
  });

/**
 * Sends a message. `id` is chosen by the caller and reused for a retry, so a message whose
 * answer got lost isn't created twice. Resolves to an error message, or '' when sent.
 */
export async function sendMessage({ id, text, files }, onProgress, signal) {
  // Not a FormData of our own: that would turn line breaks into \r\n.
  const body = { id, user: pb.authStore.record.id, device: DEVICE, text, files };

  try {
    receive({ action: 'create', record: await collection().create(body, { fetch: uploadFetch(onProgress, signal) }) });
  } catch (error) {
    if (!pb) return 'You were signed out.';
    if (messages.some((m) => m.id === id)) return ''; // it did arrive, only the answer didn't
    if (error.response?.data?.id) {
      const record = await collection().getOne(id).catch(() => null);
      if (record) return receive({ action: 'create', record }), '';
    }
    return signal.aborted ? 'Cancelled.' : explainRequest(error);
  }
  return '';
}

/** Resolves to an error message, or '' when deleted. */
export async function deleteMessage(id) {
  try {
    await collection().delete(id);
  } catch (error) {
    if (error.status !== 404) return explainRequest(error); // 404: already deleted elsewhere
  }
  receive({ action: 'delete', record: { id } });
  return '';
}

// --- Files

export const urlOf = (message, name, query) => fileUrl(store.settings.pocketbaseUrl, message.id, name, query);

/** PocketBase doesn't list file sizes, so each is asked for once. */
export async function loadSize(message, name) {
  const key = `${message.id}/${name}`;
  if (key in chat.sizes) return;
  chat.sizes[key] = null; // being asked for
  try {
    const response = await fetch(urlOf(message, name), { method: 'HEAD' });
    const length = response.headers.get('content-length');
    if (!response.ok || length === null) return;
    chat.sizes[key] = Number(length);
    saveCopy();
  } catch {
    delete chat.sizes[key]; // offline: ask again later
  }
}

// --- Saving. One write at a time, so an old one never lands after a newer one.

let writing = Promise.resolve();
const queue = (job) => (writing = writing.then(job).catch((error) => console.error('Saving the chat failed', error)));
const save = (key, value) => {
  const text = JSON.stringify(value);
  return queue(() => writeSaved(key, text));
};
const forget = (key) => queue(() => removeSaved(key));

/** Unreadable content counts as nothing saved: the server has the real data. */
async function load(key) {
  try {
    return JSON.parse(await readSaved(key));
  } catch (error) {
    console.error(key, error);
    return null;
  }
}

let copyTimer;
function saveCopy() {
  if (!KEEP) return;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    if (!pb) return;
    const kept = messages.slice(-KEEP);
    const ids = new Set(kept.map((m) => m.id));
    const sizes = Object.fromEntries(Object.entries(chat.sizes).filter(([key, size]) => size !== null && ids.has(key.split('/')[0])));
    save(COPY, { url: store.settings.pocketbaseUrl, userId: pb.authStore.record.id, hasMore: chat.hasMore || kept.length < messages.length, messages: kept, sizes });
  }, 1000);
}
