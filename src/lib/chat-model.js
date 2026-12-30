// Rules shared with the ft-chat phone app. No network or native calls here: see chat.svelte.js.

export const DEVICE = 'desktop';
export const MAX_FILES = 20; // limit of the `files` field

/** Keeps what the app uses of a PocketBase record. `created` sorts correctly as text. */
export const toMessage = ({ id, text, device, files, created }) => ({ id, text, device, files, created });

const compare = (a, b) => (a.created < b.created ? -1 : a.created > b.created ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Applies a live event to the list (oldest first) and returns the new list. */
export function applyEvent(messages, hasMore, { action, record }) {
  const others = messages.filter((m) => m.id !== record.id);
  if (action === 'delete') return others;
  const message = toMessage(record);
  // Older than what is loaded: it comes along when scrolling up.
  if (hasMore && others.length && compare(message, others[0]) < 0) return others;
  const index = others.findIndex((m) => compare(m, message) > 0);
  return index === -1 ? [...others, message] : others.toSpliced(index, 0, message);
}

export const countUnread = (messages, lastSeen) => messages.filter((m) => m.device !== DEVICE && m.created > lastSeen).length;

const IDS = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(15)), (n) => IDS[n % IDS.length]).join('');

const extension = (name) => /\.([^.]+)$/.exec(name)?.[1].toLowerCase() ?? '';
export const isImage = (name) => ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(extension(name));
export const isVideo = (name) => ['mp4', 'mov', 'webm', 'mkv', 'avi', '3gp', 'm4v'].includes(extension(name));
export const fileType = (name) => extension(name).toUpperCase() || 'File';

/** PocketBase stores "name_<10 random characters>.ext". */
export const displayName = (name) => name.replace(/_[a-zA-Z0-9]{10}(?=\.[^.]+$|$)/, '');

/** A name that is safe to create in the Downloads folder. */
export const localName = (name) => displayName(name).replace(/[\\/:*?"<>|\p{Cc}]/gu, '_').replace(/^\.+/, '') || 'file';

/** "report.pdf", "report (1).pdf", "report (2).pdf"… */
export function numberedName(name, number) {
  if (!number) return name;
  const dot = name.lastIndexOf('.');
  return dot > 0 ? `${name.slice(0, dot)} (${number})${name.slice(dot)}` : `${name} (${number})`;
}

export function fileUrl(server, id, name, query = '') {
  return `${server.replace(/\/+$/, '')}/api/files/ft_messages/${id}/${encodeURIComponent(name)}${query}`;
}

/** Splits a text into { text, url } parts; `url` is set for web links. */
export function splitLinks(text) {
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
    let url = match[0].replace(/[.,:;!?'*_]+$/, '');
    // "(see https://example.com)" but not "https://example.com/a_(b)"
    while (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1);
    if (!URL.canParse(url)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: url, url });
    end = match.index + url.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

/** Whether an error answer really came from PocketBase, and not from something in between. */
const isAnswer = (error) => error.status > 0 && typeof error.response?.message === 'string';

/** The saved login is no longer accepted. */
export const isLoginExpired = (error) => error.status === 401 && isAnswer(error);

/** Plain message for a failed request (a ClientResponseError of the PocketBase library). */
export function explainRequest(error) {
  if (!('status' in error)) return `Something went wrong: ${error.message}`;
  if (error.status === 0) return "Can't reach the file server. It may be off, or this computer is offline.";
  if (error.status === 413) return 'The server refused it because it is too large.';
  if (error.status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (error.status >= 500) return `The file server isn't working right now (error ${error.status}).`;
  if (!isAnswer(error)) return `The PocketBase address in Settings doesn't answer like PocketBase (error ${error.status}).`;
  const details = Object.values(error.response.data ?? {}).map((d) => d?.message).filter(Boolean);
  return [error.response.message, ...details].join(' ');
}
