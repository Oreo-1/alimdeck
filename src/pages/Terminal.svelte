<script>
  import { untrack } from 'svelte';
  import config from '../../app.config.js';
  import { store } from '../lib/store.svelte.js';
  import { isConfigured } from '../lib/ssh.js';
  import { ui, showPage } from '../lib/ui.svelte.js';
  import { terminals, openTerminal, openFirstTerminal } from '../lib/terminals.svelte.js';
  import PageHeader from '../components/PageHeader.svelte';
  import Status from '../components/Status.svelte';
  import TerminalTabs from '../components/TerminalTabs.svelte';
  import TerminalView from '../components/TerminalView.svelte';

  const STATUS = {
    connecting: { tone: 'busy', label: 'Connecting' },
    connected: { tone: 'good', label: 'Connected' },
    ended: { tone: 'off', label: 'Ended' },
    error: { tone: 'bad', label: 'Not connected' },
  };

  let isShown = $derived(ui.tab === null && ui.page === 'terminal');
  let hasServer = $derived(isConfigured(store.settings));
  let active = $derived(terminals.list.find((terminal) => terminal.id === terminals.activeId));

  $effect(() => {
    if (isShown && hasServer) untrack(openFirstTerminal);
  });
</script>

<PageHeader title="Terminal" subtitle={hasServer ? `${store.settings.user}@${store.settings.host}` : ''}>
  {#if active}<Status {...STATUS[active.status]} />{/if}
</PageHeader>

{#if terminals.list.length}<TerminalTabs />{/if}
<div class="views" style:--terminal-bg={config.terminal.colors.background}>
  {#each terminals.list as terminal (terminal.id)}
    <TerminalView {terminal} isVisible={isShown && terminal.id === terminals.activeId} />
  {:else}
    <div class="empty">
      {#if hasServer}
        <p>No terminal is open.</p>
        <button class="btn primary" onclick={openTerminal}>New terminal</button>
      {:else}
        <p>Enter your server's address and your SSH user first.</p>
        <button class="btn primary" onclick={() => showPage('settings')}>Open settings</button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .views { position: relative; flex: 1; min-height: 0; background: var(--terminal-bg); }
  .empty { display: grid; place-content: center; justify-items: center; gap: 14px; height: 100%; color: var(--text-dim); }
</style>
