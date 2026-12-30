<script>
  import File from '@lucide/svelte/icons/file';
  import { formatBytes, formatTime } from '../lib/format.js';

  /** Right side when sent from this app (device "desktop"), left otherwise. */
  let { message } = $props();
</script>

<li class={{ mine: message.device === 'desktop' }}>
  {#each message.files as file, i (i)}
    <div class="file">
      <File size={20} />
      <span class="name" title={file.name}>{file.name}</span>
      <span class="hint">{formatBytes(file.size)}</span>
    </div>
  {/each}
  {#if message.text}<p>{message.text}</p>{/if}
  <footer>{message.device} · {formatTime(message.created)}</footer>
</li>

<style>
  li {
    display: grid;
    gap: 6px;
    align-self: flex-start;
    max-width: min(560px, 78%);
    padding: 8px 12px;
    border-radius: var(--radius);
    background: var(--surface-2);
  }
  li.mine { align-self: flex-end; background: var(--accent-soft); }
  p { white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
  .file {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    padding: 9px 11px;
    border-radius: var(--radius);
    background: rgb(0 0 0 / 0.22);
  }
  .file :global(svg) { flex: none; }
  .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .file .hint { flex: none; }
  footer { color: var(--text-dim); font-size: 12px; text-align: right; }
</style>
