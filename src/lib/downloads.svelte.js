import { filesystem, os } from '@neutralinojs/lib';
import { shell } from './shell.svelte.js';
import { openUrl, openFile } from './open.js';
import { urlOf } from './chat.svelte.js';
import { localName, newId, numberedName } from './chat-model.js';

/** "message id/file name" -> { status: 'running' | 'done' | 'failed', progress, name, path, message } */
export const downloads = $state({});

// Neutralino drops the connection on messages above 32 MB, and the browser hands over bigger pieces.
const WRITE_BYTES = 512 * 1024;

const controllers = new Map();
let folder;
let finishing = Promise.resolve(); // one at a time, so two files don't pick the same free name

export const downloadKey = (message, name) => `${message.id}/${name}`;
export const cancelDownload = (key) => controllers.get(key)?.abort();
export const showFolder = () => openFile(folder);

export async function startDownload(message, name) {
  if (!shell.connected) return openUrl(urlOf(message, name, '?download=1'));

  const key = downloadKey(message, name);
  if (controllers.has(key)) return;
  const controller = new AbortController();
  controllers.set(key, controller);
  downloads[key] = { status: 'running', progress: 0, name: '', path: '', message: '' };
  const state = downloads[key];
  let part = null;

  try {
    folder = await os.getPath('downloads');
    const wanted = localName(name);
    const response = await fetch(urlOf(message, name), { signal: controller.signal });
    if (!response.ok) throw new Error(response.status === 404 ? 'This file is no longer on the server.' : `The server answered with error ${response.status}.`);

    const total = Number(response.headers.get('content-length'));
    let received = 0;
    part = `${folder}/${wanted}.${newId()}.part`;
    await filesystem.appendBinaryFile(part, new ArrayBuffer(0)); // so an empty file exists too
    for (const reader = response.body.getReader(); ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      for (let start = 0; start < value.length; start += WRITE_BYTES) {
        controller.signal.throwIfAborted();
        const piece = value.slice(start, start + WRITE_BYTES);
        await filesystem.appendBinaryFile(part, piece.buffer);
        received += piece.length;
        state.progress = total ? Math.min(received / total, 1) : 0;
      }
    }
    controller.signal.throwIfAborted();
    // A full disk isn't reported while writing.
    if ((await filesystem.getStats(part)).size !== received) throw new Error('The file could not be written completely. Is the disk full?');

    finishing = finishing.catch(() => {}).then(async () => {
      state.name = await freeName(wanted);
      state.path = `${folder}/${state.name}`;
      await filesystem.move(part, state.path);
    });
    await finishing;
    state.status = 'done';
  } catch (error) {
    if (part) await filesystem.remove(part).catch(() => {});
    if (controller.signal.aborted) delete downloads[key];
    else Object.assign(state, { status: 'failed', message: explain(error) });
  } finally {
    controllers.delete(key);
  }
}

async function freeName(name) {
  for (let number = 0; ; number++) {
    const candidate = numberedName(name, number);
    try {
      await filesystem.getStats(`${folder}/${candidate}`);
    } catch (error) {
      if (error.code === 'NE_FS_NOPATHE') return candidate;
      throw error;
    }
  }
}

function explain(error) {
  if (error.code?.startsWith?.('NE_FS')) return `Could not write to ${folder}.`;
  return error.name === 'TypeError' ? 'The connection was lost during the download.' : error.message;
}

/** After signing out. The files stay. */
export function forgetDownloads() {
  for (const controller of controllers.values()) controller.abort();
  for (const key of Object.keys(downloads)) delete downloads[key];
}
