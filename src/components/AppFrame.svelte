<script>
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import { store, saveApp } from '../lib/store.svelte.js';
  import { closeTab, openInBrowser, retryTab } from '../lib/tabs.svelte.js';

  let { tab } = $props();
  let name = $derived(store.apps.find((app) => app.id === tab.id)?.name ?? 'App');

  function useBrowser() {
    saveApp(tab.id, { openIn: 'browser' });
    openInBrowser(tab.port);
    closeTab(tab.id);
  }
</script>

<!--
  Never add allow-top-navigation: Neutralino gives its access token to whatever page fills
  the window, so an app that could replace this one would be able to run ssh.
-->
{#if tab.url}
  <iframe
    src={tab.url}
    title={name}
    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads"
    allow="fullscreen; clipboard-write"
  ></iframe>
{/if}

{#if tab.status === 'lost'}
  <div class="bar" role="status">
    {tab.message}
    <button class="btn" onclick={() => retryTab(tab.id)}><RotateCw size={16} />Retry</button>
  </div>
{:else if tab.status !== 'ready'}
  <div class="message" role="status">
    {#if tab.status === 'opening'}
      <p>Opening {name}…</p>
    {:else}
      <h2>{tab.status === 'blocked' ? `${name} has to open in your browser` : `Can't open ${name}`}</h2>
      <p class="hint">{tab.message}</p>
      <div class="buttons">
        {#if tab.status === 'failed'}
          <button class="btn primary" onclick={() => retryTab(tab.id)}><RotateCw size={16} />Retry</button>
        {/if}
        <button class={['btn', { primary: tab.status === 'blocked' }]} onclick={() => openInBrowser(tab.port)}><ExternalLink size={16} />Open in browser</button>
        {#if tab.status === 'blocked'}<button class="btn" onclick={useBrowser}>Always use browser</button>{/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  /* Web pages without a background of their own expect white. */
  iframe { flex: 1; width: 100%; border: 0; background: #fff; color-scheme: normal; }
  .bar {
    position: absolute;
    inset: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 8px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .message { display: grid; align-content: center; justify-items: center; flex: 1; gap: 10px; padding: 20px; text-align: center; }
  .message .hint { max-width: 460px; }
  .buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 8px; }
</style>
