<script>
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import Lock from '@lucide/svelte/icons/lock';
  import Pencil from '@lucide/svelte/icons/pencil';
  import AppIcon from './AppIcon.svelte';

  /** `online`: true, false or null when it isn't known. */
  let { app, online = null, onopen, onedit } = $props();
  let isHttps = $derived(!app.website && app.protocol === 'https');
  let inBrowser = $derived(!!app.website || isHttps || app.openIn === 'browser');
</script>

<article class="card tile">
  <button class="open" title={inBrowser ? 'Open in browser' : 'Open'} onclick={onopen}>
    <AppIcon name={app.name} icon={app.icon} />
    <span class="text">
      <span class="name">{app.name}</span>
      <span class="address"><span>{app.website ? new URL(app.website).host : `:${app.port}`}</span>{#if isHttps}<Lock size={12} aria-label="HTTPS" />{/if}{#if inBrowser}<ExternalLink size={12} aria-label="opens in browser" />{/if}</span>
      {#if online !== null}<span class={['state', { online }]}>{online ? 'Online' : 'Offline'}</span>{/if}
    </span>
  </button>
  <button class="icon-btn" aria-label="Edit {app.name}" title="Edit" onclick={onedit}><Pencil size={16} /></button>
</article>

<style>
  .tile { display: flex; align-items: center; min-width: 0; height: 76px; padding-right: 10px; transition: background var(--fast); }
  .tile:hover { background: var(--surface-2); }
  .open { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; height: 100%; padding: 0 8px 0 14px; border: 0; border-radius: var(--radius); background: transparent; text-align: left; }
  .text { display: grid; min-width: 0; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  .address { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--text-dim); font: 13px var(--mono); }
  .address span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .address :global(svg) { flex: none; }
  .state { color: var(--critical); font-size: 12px; }
  .state.online { color: var(--good); }
</style>
