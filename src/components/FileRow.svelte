<script>
  import Download from '@lucide/svelte/icons/download';
  import File from '@lucide/svelte/icons/file';
  import X from '@lucide/svelte/icons/x';
  import { chat, loadSize } from '../lib/chat.svelte.js';
  import { displayName, fileType } from '../lib/chat-model.js';
  import { downloads, downloadKey, startDownload, cancelDownload, showFolder } from '../lib/downloads.svelte.js';
  import { openFile } from '../lib/open.js';
  import { formatBytes, formatPercent } from '../lib/format.js';

  let { message, name } = $props();

  let key = $derived(downloadKey(message, name));
  let download = $derived(downloads[key]);
  let size = $derived(chat.sizes[key]);
  let shown = $derived(displayName(name));

  /** Asks for the size once the row is scrolled into view. */
  function whenVisible(node) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadSize(message, name);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }
</script>

<div class="file" {@attach whenVisible}>
  <File size={20} />
  <div class="text">
    <span class="name" title={shown}>{shown}</span>
    {#if download?.status === 'failed'}
      <span class="error" role="alert">{download.message}</span>
    {:else if download?.status === 'done'}
      <span class="hint" title={download.path}>Saved as {download.name}</span>
    {:else}
      <span class="hint">{fileType(name)}{size == null ? '' : ` · ${formatBytes(size)}`}{download ? ` · ${formatPercent(download.progress * 100)}` : ''}</span>
    {/if}
  </div>
  {#if download?.status === 'running'}
    <button class="icon-btn" aria-label="Cancel download of {shown}" title="Cancel" onclick={() => cancelDownload(key)}><X size={18} /></button>
    <progress value={download.progress} aria-label="Download progress"></progress>
  {:else if download?.status === 'done'}
    <button class="btn" onclick={() => openFile(download.path)}>Open</button>
    <button class="btn" onclick={showFolder}>Show folder</button>
  {:else}
    <button class="icon-btn" aria-label="Download {shown}" title={download ? 'Try again' : 'Download'} onclick={() => startDownload(message, name)}><Download size={18} /></button>
  {/if}
</div>

<style>
  .file {
    position: relative;
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: min(300px, 100%);
    padding: 7px 7px 7px 11px;
    border-radius: var(--radius);
    background: rgb(0 0 0 / 0.22);
    overflow: hidden;
  }
  .file :global(svg) { flex: none; }
  .text { display: grid; flex: 1; min-width: 0; }
  .name, .hint { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .btn { flex: none; min-height: 32px; padding: 0 10px; }
  progress { position: absolute; inset: auto 0 0; width: 100%; height: 3px; }
</style>
