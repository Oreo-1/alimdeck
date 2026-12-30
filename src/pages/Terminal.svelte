<script>
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import { store } from '../lib/store.svelte.js';
  import { isConfigured } from '../lib/ssh.js';
  import PageHeader from '../components/PageHeader.svelte';
  import Status from '../components/Status.svelte';
</script>

<PageHeader title="Terminal" subtitle={isConfigured(store.settings) ? `${store.settings.user}@${store.settings.host}` : ''}>
  <Status label="Not connected" />
  <button class="btn" disabled><RotateCw size={16} />Reconnect</button>
</PageHeader>

<!-- xterm.js will mount in this element. -->
<div class="terminal">
  <p>The SSH session will open here.</p>
</div>

<style>
  .terminal {
    display: grid;
    place-items: center;
    flex: 1;
    min-height: 0;
    background: #0b0d11;
    color: var(--text-dim);
    font-family: var(--mono);
  }
</style>
