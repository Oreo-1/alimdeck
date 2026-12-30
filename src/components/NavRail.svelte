<script>
  import { ui, mainPages, settingsPage, showPage } from '../lib/ui.svelte.js';
</script>

{#snippet item(page, shortcut)}
  <button
    class="item"
    aria-label={page.label}
    aria-current={ui.tab === null && ui.page === page.id ? 'page' : undefined}
    onclick={() => showPage(page.id)}
  >
    <page.icon size={22} />
    <span class="tip" aria-hidden="true">{page.label}{#if shortcut}<kbd>{shortcut}</kbd>{/if}</span>
  </button>
{/snippet}

<nav aria-label="Main">
  {#each mainPages as page, i (page.id)}
    {@render item(page, `Ctrl+${i + 1}`)}
  {/each}
  <div class="spacer"></div>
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
  .item:hover { background: var(--surface-3); color: var(--text); }
  .item[aria-current] { background: var(--accent-soft); color: var(--accent-hover); }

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
  .item:hover .tip, .item:focus-visible .tip { opacity: 1; }
  kbd { margin-left: 8px; color: var(--text-dim); font: 12px var(--mono); }
</style>
