<script>
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import X from '@lucide/svelte/icons/x';
  import { urlOf } from '../lib/chat.svelte.js';
  import { displayName, isImage, isVideo } from '../lib/chat-model.js';
  import FileRow from './FileRow.svelte';

  /** Pictures and videos of one message, starting with `name`. */
  let { message, name, onclose } = $props();

  // The viewer is created fresh each time it opens.
  // svelte-ignore state_referenced_locally
  const media = message.files.filter((file) => isImage(file) || isVideo(file));
  // svelte-ignore state_referenced_locally
  let index = $state(media.indexOf(name));
  let current = $derived(media[index]);
  let failed = $state('');

  let dialog;
  $effect(() => dialog.showModal());

  const go = (step) => (index = (index + step + media.length) % media.length);

  function onkeydown(event) {
    if (media.length < 2 || event.target.tagName === 'VIDEO') return; // there they seek
    if (event.key === 'ArrowLeft') go(-1);
    else if (event.key === 'ArrowRight') go(1);
  }
</script>

<dialog bind:this={dialog} {onclose} {onkeydown} aria-label={displayName(current)}>
  <div class="stage">
    {#key current}
      {#if failed === current}
        <p>{isVideo(current) ? "This video can't be played here. Download it to watch it." : "This picture can't be shown."}</p>
      {:else if isVideo(current)}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video src={urlOf(message, current)} controls autoplay onerror={() => (failed = current)}></video>
      {:else}
        <img src={urlOf(message, current)} alt={displayName(current)} onerror={() => (failed = current)} />
      {/if}
    {/key}
    {#if media.length > 1}
      <button class="icon-btn previous" aria-label="Previous" onclick={() => go(-1)}><ChevronLeft size={24} /></button>
      <button class="icon-btn next" aria-label="Next" onclick={() => go(1)}><ChevronRight size={24} /></button>
    {/if}
  </div>
  <div class="bar">
    {#key current}<FileRow {message} name={current} />{/key}
    {#if media.length > 1}<span class="hint">{index + 1} of {media.length}</span>{/if}
    <button class="btn close" onclick={() => dialog.close()}><X size={16} />Close</button>
  </div>
</dialog>

<style>
  dialog { width: 100vw; max-width: none; height: 100vh; max-height: none; padding: 0; border: 0; background: rgb(8 9 12 / 0.96); color: var(--text); }
  dialog[open] { display: flex; flex-direction: column; }
  .stage { position: relative; display: grid; place-items: center; flex: 1; min-height: 0; padding: 16px 64px; }
  img, video { max-width: 100%; max-height: 100%; min-height: 0; object-fit: contain; }
  .previous, .next { position: absolute; top: calc(50% - 22px); width: 44px; height: 44px; background: var(--surface-2); }
  .previous { left: 12px; }
  .next { right: 12px; }
  .bar { display: flex; align-items: center; gap: 14px; flex: none; padding: 10px 16px; border-top: 1px solid var(--border); background: var(--surface); }
  .bar > :global(.file) { flex: 0 1 460px; }
  .close { margin-left: auto; }
</style>
