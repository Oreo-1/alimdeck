import { os } from '@neutralinojs/lib';

// os.open() puts the address between double quotes in a shell command without escaping it, so a
// link containing $(…) would run as a command. These four characters are special there.
const encode = (address) => address.replace(/[$`"\\]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

/** The address to hand to os.open(), or null when it isn't a web link. */
export function safeUrl(text) {
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  return ['http:', 'https:'].includes(url.protocol) ? encode(url.href) : null;
}

/** Opens a web link in the browser. Always use this instead of os.open(). */
export function openUrl(text) {
  const url = safeUrl(text);
  if (!url) return;
  if (window.NL_PORT) os.open(url).catch(console.error);
  else window.open(url, '_blank', 'noopener');
}

/** file:// address of an absolute path. */
export const fileAddress = (path) => encode(`file://${path.startsWith('/') ? '' : '/'}${encodeURI(path).replace(/[?#]/g, encodeURIComponent)}`);

/** Opens a file or folder on this computer with its usual program. */
export const openFile = (path) => os.open(fileAddress(path)).catch(console.error);
