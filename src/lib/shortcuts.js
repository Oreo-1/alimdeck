import { getRefresh } from './refresh.js';
import { mainPages, showPage } from './ui.svelte.js';
import { quit } from './window.svelte.js';

/** Ctrl + key. They win over the terminal, so don't use keys that shells need, or leave them alone with `skip`. */
const shortcuts = {
  q: { run: quit, inDialogs: true },
  // Shells search their history with Ctrl+R, so a running terminal keeps it.
  r: { run: () => getRefresh()?.(), skip: (event) => !getRefresh() && event.target.closest('.xterm') },
  ...Object.fromEntries(mainPages.map(({ id }, i) => [i + 1, { run: () => showPage(id) }])),
};

export function handleShortcut(event) {
  if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
  const shortcut = shortcuts[event.key.toLowerCase()]; // upper case with Caps Lock
  if (!shortcut || shortcut.skip?.(event) || (!shortcut.inDialogs && document.querySelector('dialog[open]'))) return;

  event.preventDefault();
  event.stopPropagation(); // keep it away from the terminal
  if (!event.repeat) shortcut.run();
}
