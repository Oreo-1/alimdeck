<script>
  import Plus from '@lucide/svelte/icons/plus';
  import X from '@lucide/svelte/icons/x';
  import config from '../../app.config.js';
  import { store } from '../lib/store.svelte.js';
  import { terminals, openTerminal, closeTerminal } from '../lib/terminals.svelte.js';

  const titleOf = (terminal) => terminal.title || `${store.settings.user}@${store.settings.host}`;

  function onauxclick(event, id) {
    if (event.button !== 1) return;
    event.preventDefault();
    closeTerminal(id);
  }
</script>

<nav aria-label="Terminals" style:--terminal-bg={config.terminal.colors.background}>
  {#each terminals.list as terminal (terminal.id)}
    <!-- Middle click is an extra; the close button does the same. -->
    <div class={['tab', { active: terminals.activeId === terminal.id }]} role="presentation" onauxclick={(e) => onauxclick(e, terminal.id)}>
      <button class="open" title={titleOf(terminal)} aria-current={terminals.activeId === terminal.id ? 'true' : undefined} onclick={() => (terminals.activeId = terminal.id)}>
        <span class={{ stopped: terminal.status === 'ended' || terminal.status === 'error' }}>{titleOf(terminal)}</span>
      </button>
      <button class="close" aria-label="Close {titleOf(terminal)}" onclick={() => closeTerminal(terminal.id)}><X size={14} /></button>
    </div>
  {/each}
  <button class="add" aria-label="New terminal" title="New terminal" onclick={openTerminal}><Plus size={16} /></button>
</nav>

<style>
  nav {
    display: flex;
    flex: none;
    gap: 4px;
    height: 36px;
    padding: 4px 8px 0;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab {
    display: flex;
    align-items: center;
    flex: 0 1 220px;
    min-width: 96px;
    margin-bottom: -1px;
    border: 1px solid transparent;
    border-bottom: 0;
    border-radius: var(--radius) var(--radius) 0 0;
    color: var(--text-dim);
    transition: background var(--fast), color var(--fast);
  }
  .tab:hover { background: var(--surface-2); color: var(--text); }
  .tab.active { border-color: var(--border); background: var(--terminal-bg); color: var(--text); }
  button { height: 100%; padding: 0; border: 0; border-radius: var(--radius); background: transparent; }
  button:focus-visible { outline-offset: -2px; }
  .open { flex: 1; min-width: 0; padding-left: 11px; text-align: left; }
  .open span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stopped { text-decoration: line-through; opacity: 0.7; }
  .close, .add { display: grid; place-items: center; flex: none; }
  .close { width: 22px; height: 22px; margin: 0 6px 0 4px; }
  .close:hover, .add:hover { background: var(--surface-3); color: var(--text); }
  .add { width: 28px; height: 28px; color: var(--text-dim); }
</style>
