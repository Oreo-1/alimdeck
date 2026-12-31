<script>
  import { ui } from './lib/ui.svelte.js';
  import { handleShortcut } from './lib/shortcuts.js';
  import { store } from './lib/store.svelte.js';
  import { stats } from './lib/stats.svelte.js';
  import { tabs, reconnectLostTabs } from './lib/tabs.svelte.js';
  import { untrack } from 'svelte';
  import { frame, hasOwnFrame } from './lib/window.svelte.js';
  import TitleBar from './components/TitleBar.svelte';
  import ResizeEdges from './components/ResizeEdges.svelte';
  import NavRail from './components/NavRail.svelte';
  import TabStrip from './components/TabStrip.svelte';
  import AppFrame from './components/AppFrame.svelte';
  import Dashboard from './pages/Dashboard.svelte';
  import Terminal from './pages/Terminal.svelte';
  import Files from './pages/Files.svelte';
  import Settings from './pages/Settings.svelte';

  const isShown = (page) => ui.tab === null && ui.page === page;

  $effect(() => {
    if (stats.phase === 'connected') untrack(reconnectLostTabs);
  });
</script>

<svelte:window onkeydowncapture={handleShortcut} />

<div class={['shell', { framed: hasOwnFrame && !frame.isMaximized }]}>
  {#if hasOwnFrame}<TitleBar />{/if}
  {#if tabs.length}<TabStrip />{/if}
  <NavRail />
  <main>
    {#if store.error}<p class="error banner" role="alert">{store.error}</p>{/if}
    <!-- Pages stay mounted while hidden, so the terminal session and drafts survive switching. -->
    {#if store.loaded}
      <div class="views">
        <section hidden={!isShown('dashboard')}><Dashboard /></section>
        <section hidden={!isShown('terminal')}><Terminal /></section>
        <section hidden={!isShown('files')}><Files /></section>
        <section hidden={!isShown('settings')}><Settings /></section>
        {#each tabs as tab (tab.id)}
          <section class={{ away: ui.tab !== tab.id }}><AppFrame {tab} /></section>
        {/each}
      </div>
    {/if}
  </main>
</div>
{#if hasOwnFrame && !frame.isMaximized}<ResizeEdges />{/if}

<style>
  .shell { display: grid; grid-template: auto auto minmax(0, 1fr) / var(--rail) minmax(0, 1fr); height: 100%; }
  /* The desktop draws no edge or shadow around the window. */
  .framed { border: 1px solid var(--border); }
  main { grid-area: 3 / 2; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .banner { padding: 8px 20px; border-bottom: 1px solid var(--border); background: var(--surface); }
  .views { position: relative; flex: 1; min-height: 0; }
  section { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bg); }
  /* Not display:none, which makes some embedded apps lose their scroll position. */
  .away { visibility: hidden; }
</style>
