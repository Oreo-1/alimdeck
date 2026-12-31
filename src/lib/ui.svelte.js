import config from '../../app.config.js';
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
