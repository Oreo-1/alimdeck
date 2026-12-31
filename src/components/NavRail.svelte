<script>
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import { getUnread } from '../lib/chat.svelte.js';
  import { getRefresh } from '../lib/refresh.js';
  import { ui, mainPages, settingsPage, showPage } from '../lib/ui.svelte.js';

  let refresh = $derived(getRefresh());
</script>

{#snippet item(page, shortcut, unread = 0)}
  <button
    class="item"
    aria-label={unread ? `${page.label}, ${unread} new` : page.label}
    aria-current={ui.tab === null && ui.page === page.id ? 'page' : undefined}
    onclick={() => showPage(page.id)}
  >
    <page.icon size={22} />
    {#if unread}<span class="unread" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>{/if}
    <span class="tip" aria-hidden="true">{page.label}{#if shortcut}<kbd>{shortcut}</kbd>{/if}</span>
  </button>
{/snippet}

<nav aria-label="Main">
  {#each mainPages as page, i (page.id)}
    {@render item(page, `Ctrl+${i + 1}`, page.id === 'files' ? getUnread() : 0)}
  {/each}
  <div class="spacer"></div>
  <button class="item" aria-label="Refresh" disabled={!refresh} onclick={() => refresh()}>
    <RotateCw size={22} />
    <span class="tip" aria-hidden="true">Refresh<kbd>Ctrl+R</kbd></span>
  </button>
  {@render item(settingsPage)}
</nav>

<style>
  nav {
    grid-area: 2 / 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px 0;
    background: var(--surface);
    border-right: 1px solid var(--border);
  }
  .spacer { flex: 1; }
  .item {
    position: relative;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: var(--radius);
    background: transparent;
    color: var(--text-dim);
    transition: background var(--fast), color var(--fast);
  }
  .item:hover:not(:disabled) { background: var(--surface-3); color: var(--text); }
  .item[aria-current] { background: var(--accent-soft); color: var(--accent-hover); }

  .unread {
    position: absolute;
    top: 1px;
    right: 0;
    min-width: 17px;
    padding: 0 4px;
    border-radius: 9px;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 11px;
    font-weight: 600;
    line-height: 17px;
    text-align: center;
  }

  .tip {
    position: absolute;
    left: calc(100% + 10px);
    z-index: 10;
    padding: 5px 9px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface-3);
    color: var(--text);
    font-size: 13px;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transition: opacity var(--fast);
  }
  .item:hover:not(:disabled) .tip, .item:focus-visible .tip { opacity: 1; }
  kbd { margin-left: 8px; color: var(--text-dim); font: 12px var(--mono); }
</style>
