import { app } from '@neutralinojs/lib';
import config from '../../app.config.js';
import { shell } from './shell.svelte.js';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import SquareTerminal from '@lucide/svelte/icons/square-terminal';
import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
import Settings from '@lucide/svelte/icons/settings';

/** Order matters: Ctrl+1..3 follow it. */
export const mainPages = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'terminal', label: 'Terminal', icon: SquareTerminal },
  { id: 'files', label: 'Files', icon: ArrowLeftRight },
];
export const settingsPage = { id: 'settings', label: 'Settings', icon: Settings };

/** `tab` is the id of the server app on screen, or null while a page is shown. */
export const ui = $state({ page: config.startPage, tab: null });

export function showPage(id) {
  ui.page = id;
  ui.tab = null;
}
export function showTab(id) {
  ui.tab = id;
}

function quit() {
  if (!shell.connected) return;
  // On Linux, app.exit() of Neutralino 6.11 closes the window from the wrong thread and crashes.
  if (window.NL_OS === 'Linux') app.killProcess();
  else app.exit();
}

/** Ctrl + key. They win over the terminal, so don't use keys that shells need. */
const shortcuts = {
  q: { run: quit, inDialogs: true },
  ...Object.fromEntries(mainPages.map(({ id }, i) => [i + 1, { run: () => showPage(id) }])),
};

export function handleShortcut(event) {
  if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
  const shortcut = shortcuts[event.key.toLowerCase()]; // upper case with Caps Lock
  if (!shortcut || (!shortcut.inDialogs && document.querySelector('dialog[open]'))) return;

  event.preventDefault();
  event.stopPropagation(); // keep it away from the terminal
  shortcut.run();
}
