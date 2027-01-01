// Puts `appName` from app.config.js where app.config.js can't be imported. Used by vite.config.js,
// which runs before Neutralino reads its config, both in `pnpm dev` and in `pnpm build`.

/** Name for files and folders: "My Déck 2" becomes "my-deck-2". */
export const fileName = (appName) =>
  appName.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app';

/** The text of neutralino.config.json with the name filled in. Everything else, also its layout, stays as it is. */
export function brandNeutralino(text, appName) {
  // Not applicationId: the folder with the saved data is named after it.
  const values = { applicationName: appName, title: appName, binaryName: fileName(appName) };
  for (const [key, value] of Object.entries(values)) {
    const line = new RegExp(`("${key}": *)"(?:[^"\\\\]|\\\\.)*"`);
    if (!line.test(text)) throw new Error(`"${key}" is missing in neutralino.config.json`);
    text = text.replace(line, (_, start) => start + JSON.stringify(value));
  }
  return text;
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
export const brandHtml = (html, appName) => html.replace('%APP_NAME%', () => appName.replace(/[&<>]/g, (char) => ENTITIES[char]));
