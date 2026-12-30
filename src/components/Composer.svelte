<script>
  import Paperclip from '@lucide/svelte/icons/paperclip';
  import SendHorizontal from '@lucide/svelte/icons/send-horizontal';
  import X from '@lucide/svelte/icons/x';
  import { formatBytes } from '../lib/format.js';

  let { onsend } = $props();

  // Same per-message limit as the mobile app (Cloudflare tunnel request cap).
  const MAX_UPLOAD_BYTES = 95 * 1024 * 1024;

  let text = $state('');
  let files = $state.raw([]);
  let notice = $state('');
  let fileInput;

  let canSend = $derived(text.trim() !== '' || files.length > 0);

  /** Also called by the page when files are dropped on it. */
  export function addFiles(list) {
    let total = files.reduce((sum, f) => sum + f.size, 0);
    const accepted = [];
    let skipped = 0;
    for (const file of list) {
      if (total + file.size > MAX_UPLOAD_BYTES) {
        skipped++;
        continue;
      }
      total += file.size;
      accepted.push(file);
    }
    files = [...files, ...accepted];
    notice = skipped ? `${skipped} file(s) skipped: one message can hold ${formatBytes(MAX_UPLOAD_BYTES)}.` : '';
  }

  function pick(event) {
    addFiles(event.currentTarget.files);
    event.currentTarget.value = '';
  }

  function send() {
    if (!canSend) return;
    onsend(text.trim(), files);
    text = '';
    files = [];
    notice = '';
  }

  function onkeydown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    send();
  }
</script>

<div class="composer">
  {#if notice}<p class="error" role="alert">{notice}</p>{/if}
  {#if files.length}
    <ul>
      {#each files as file (file)}
        <li>
          <span class="name" title={file.name}>{file.name}</span>
          <span class="hint">{formatBytes(file.size)}</span>
          <button aria-label="Remove {file.name}" onclick={() => (files = files.filter((f) => f !== file))}><X size={14} /></button>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="row">
    <div class="input">
      <button class="icon-btn" aria-label="Attach files" title="Attach files" onclick={() => fileInput.click()}><Paperclip size={18} /></button>
      <input bind:this={fileInput} type="file" multiple hidden onchange={pick} />
      <div class="grow" data-text={text + ' '}>
        <textarea bind:value={text} rows="1" placeholder="Message" aria-label="Message" {onkeydown}></textarea>
      </div>
    </div>
    <button class="btn primary send" aria-label="Send" title="Send" disabled={!canSend} onclick={send}><SendHorizontal size={18} /></button>
  </div>
</div>

<style>
  .composer { flex: none; display: grid; gap: 8px; padding: 10px 20px 14px; border-top: 1px solid var(--border); }
  .row { display: flex; align-items: flex-end; gap: 8px; }
  .input {
    display: flex;
    align-items: flex-end;
    flex: 1;
    min-width: 0;
    padding: 3px;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface-2);
  }
  .input:focus-within { outline: 2px solid var(--accent); outline-offset: -1px; }

  /* The hidden ::after copy of the text sizes the textarea, up to about six lines. */
  .grow { display: grid; flex: 1; min-width: 0; max-height: 140px; overflow-y: auto; }
  .grow::after { content: attr(data-text); visibility: hidden; }
  .grow::after, textarea {
    grid-area: 1 / 1;
    min-width: 0;
    padding: 8px;
    border: 0;
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  textarea { width: 100%; resize: none; overflow: hidden; background: transparent; outline: none; }
  .send { width: 44px; height: 44px; padding: 0; }

  ul { display: flex; flex-wrap: wrap; gap: 6px; max-height: 110px; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
  li { display: flex; align-items: center; gap: 8px; max-width: 280px; padding: 4px 4px 4px 10px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-2); }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  li .hint { flex: none; }
  li button { display: grid; place-items: center; flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: var(--radius); background: transparent; color: var(--text-dim); }
  li button:hover { background: var(--surface-3); color: var(--text); }
</style>
