// The app's own window frame: neutralino.config.json turns the system's off (`borderless`).

import { app, events, window as native } from '@neutralinojs/lib';
import { shell } from './shell.svelte.js';
import { readSaved, writeSaved } from './store.svelte.js';

/** False in a plain browser, which has a frame of its own. */
export const hasOwnFrame = Boolean(window.NL_PORT);

export const frame = $state({ isMaximized: false });

const KEY = 'window';
let size = null; // { width, height } while not maximized
let saveTimer;

/**
 * Shows the window, which starts hidden, at its last size. Neutralino could remember the size too
 * (`useSavedState`), but without the system's frame it comes back a bit smaller every time.
 */
export async function openWindow() {
  let saved = null;
  try {
    saved = JSON.parse(await readSaved(KEY));
    const { width, height } = saved?.width > 0 && saved?.height > 0 ? saved : await native.getSize();
    size = { width, height };
    await native.setSize(size);
    if (saved?.isMaximized) await native.maximize();
  } catch (error) {
    console.error('Restoring the window size failed', error);
  }
  await native.show();
  if (size && !saved?.isMaximized) await keepSize();

  addEventListener('resize', onResize);
  events.on('windowMaximize', onResize);
  events.on('windowRestore', onResize);
  onResize();
}

/** While the window appears, GTK takes the shadow of the missing frame off its size, at no fixed moment. */
async function keepSize() {
  let good = 0;
  // Gives up after a second: the size may not fit on this screen.
  for (let i = 0; i < 20 && good < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (innerWidth === size.width && innerHeight === size.height) good++;
    else {
      good = 0;
      await native.setSize(size);
    }
  }
}

async function onResize() {
  frame.isMaximized = await native.isMaximized();
  if (!frame.isMaximized) size = { width: innerWidth, height: innerHeight };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 500);
}

const save = () => writeSaved(KEY, JSON.stringify({ ...size, isMaximized: frame.isMaximized })).catch(console.error);

export const minimize = () => native.minimize();
export const toggleMaximize = () => (frame.isMaximized ? native.unmaximize() : native.maximize());

/** Moves the window with the pointer until the button is released. */
export const startMove = (event) => native.beginDrag(event.screenX, event.screenY);

/** Resizing in small steps: only the latest size is sent, and only when the one before it is done. */
let wanted = null;
let isResizing = false;
export async function resizeTo(width, height) {
  wanted = { width: Math.round(width), height: Math.round(height) };
  if (isResizing) return;
  isResizing = true;
  try {
    while (wanted) {
      const next = wanted;
      wanted = null;
      await native.setSize(next);
    }
  } finally {
    isResizing = false;
  }
}

export async function quit() {
  if (!shell.connected) return;
  clearTimeout(saveTimer);
  await save();
  // On Linux, app.exit() of Neutralino 6.11 closes the window from the wrong thread and crashes.
  if (window.NL_OS === 'Linux') app.killProcess();
  else app.exit();
}
