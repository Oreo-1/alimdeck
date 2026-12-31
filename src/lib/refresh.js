import { chat, connect as connectChat } from './chat.svelte.js';
import { stats, retryStats } from './stats.svelte.js';
import { tabs, refreshTab } from './tabs.svelte.js';
import { terminals, restartTerminal } from './terminals.svelte.js';
import { ui } from './ui.svelte.js';

/** What the refresh button and Ctrl+R do for the app or page on screen, or null when there is nothing to refresh. */
export function getRefresh() {
  if (ui.tab !== null) {
    const tab = tabs.find(({ id }) => id === ui.tab);
    return tab && tab.status !== 'opening' ? () => refreshTab(tab.id) : null;
  }
  if (ui.page === 'dashboard') return stats.phase === 'unset' ? null : retryStats;
  if (ui.page === 'files') return chat.user ? () => connectChat() : null;
  if (ui.page === 'terminal') {
    // Never a running one: that would end what runs in it.
    const terminal = terminals.list.find(({ id }) => id === terminals.activeId);
    return ['ended', 'error'].includes(terminal?.status) ? () => restartTerminal(terminal.id) : null;
  }
  return null;
}
