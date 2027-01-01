// Text sent to and from terminal-helper.py. Pure functions, tested in tests/.
//
// App to helper, one per line:   i BASE64 (typed text)   s COLS ROWS (size)   a BYTES (shown)
// Helper to app, one per line:   @ready   BASE64 (output)   @exit CODE   @nopython
//
// Base64, because Neutralino passes program output on as text and replaces every
// character that happens to be split between two chunks.

const quote = (text) => `'${text.replaceAll("'", `'\\''`)}'`;

/** Shell script that starts the helper. `name` is what programs see as the terminal's name. Send nothing else before 'ready': `sh` may read ahead. */
export function startScript(helper, cols, rows, name) {
  if (![cols, rows].every((n) => Number.isInteger(n) && n > 0 && n < 10_000)) throw new Error('Invalid terminal size');
  return `command -v python3 >/dev/null 2>&1 || { echo @nopython; exit 1; }\nexec python3 -c ${quote(helper)} ${cols} ${rows} ${quote(name)}\n`;
}

export const sizeLine = (cols, rows) => `s ${cols} ${rows}\n`;
export const shownLine = (bytes) => `a ${bytes}\n`;

const STEP = 0x6000; // divisible by 3, so the pieces join into valid base64

/** `text` is what was typed; with `binary`, each character is one byte (mouse reports). */
export function inputLine(text, binary = false) {
  const bytes = binary ? Uint8Array.from(text, (c) => c.charCodeAt(0)) : new TextEncoder().encode(text);
  let base64 = '';
  for (let i = 0; i < bytes.length; i += STEP) base64 += btoa(String.fromCharCode(...bytes.subarray(i, i + STEP)));
  return `i ${base64}\n`;
}

/** Collects output chunks and returns the complete events: { type, data?, code? }. */
export function createDecoder() {
  let pending = [];
  let ready = false;

  return (chunk) => {
    const lines = chunk.split('\n');
    pending.push(lines[0]);
    if (lines.length === 1) return [];
    lines[0] = pending.join('');
    pending = [lines.pop()];

    const events = [];
    for (const line of lines) {
      if (!ready) {
        // Login banners may come first.
        if (line === '@nopython') events.push({ type: 'nopython' });
        else if (line === '@ready') events.push({ type: 'ready' });
        ready ||= line === '@ready';
      } else if (line.startsWith('@exit ')) {
        events.push({ type: 'exit', code: Number(line.slice(6)) });
      } else {
        events.push({ type: 'output', data: Uint8Array.from(atob(line), (c) => c.charCodeAt(0)) });
      }
    }
    return events;
  };
}
