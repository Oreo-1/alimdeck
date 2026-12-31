<script>
  import X from '@lucide/svelte/icons/x';
  import { store } from '../lib/store.svelte.js';
  import { ui, showTab } from '../lib/ui.svelte.js';
  import { tabs, closeTab } from '../lib/tabs.svelte.js';
  import AppIcon from './AppIcon.svelte';

  const appOf = (tab) => store.apps.find((app) => app.id === tab.id);

  function onauxclick(event, id) {
    if (event.button !== 1) return;
    event.preventDefault();
    closeTab(id);
  }
</script>

<nav aria-label="Open apps">
  {#each tabs as tab (tab.id)}
    {@const app = appOf(tab)}
    {#if app}
      <!-- Middle click is an extra; the close button does the same. -->
      <div class={['tab', { active: ui.tab === tab.id }]} role="presentation" onauxclick={(e) => onauxclick(e, tab.id)}>
        <button class="open" title={app.name} aria-current={ui.tab === tab.id ? 'page' : undefined} onclick={() => showTab(tab.id)}>
          <AppIcon name={app.name} icon={app.icon} size={18} />
          <span>{app.name}</span>
        </button>
        <button class="close" aria-label="Close {app.name}" onclick={() => closeTab(tab.id)}><X size={14} /></button>
      </div>
    {/if}
  {/each}
</nav>

<style>
  nav {
    grid-area: 2 / 1 / auto / -1;
    display: flex;
    gap: 4px;
    height: 38px;
    padding: 5px 8px 0;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab {
    display: flex;
    align-items: center;
    flex: 0 1 200px;
    min-width: 96px;
    margin-bottom: -1px;
    border: 1px solid transparent;
    border-bottom: 0;
    border-radius: var(--radius) var(--radius) 0 0;
    color: var(--text-dim);
    transition: background var(--fast), color var(--fast);
  }
  .tab:hover { background: var(--surface-2); color: var(--text); }
  .tab.active { border-color: var(--border); background: var(--bg); color: var(--text); }
  button { height: 100%; padding: 0; border: 0; border-radius: var(--radius); background: transparent; }
  button:focus-visible { outline-offset: -2px; }
  .open { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; padding-left: 9px; text-align: left; }
  .open span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .close { display: grid; place-items: center; flex: none; width: 22px; height: 22px; margin: 0 6px 0 4px; }
  .close:hover { background: var(--surface-3); }
</style>
