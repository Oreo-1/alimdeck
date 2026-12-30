<script>
  import X from '@lucide/svelte/icons/x';

  /** Mount it to open it. `onclose` runs for the close button, Esc and `dialog.close()`. */
  let { title, onclose, children } = $props();

  let dialog;
  $effect(() => {
    dialog.showModal();
    // The browser would focus the close button first.
    dialog.querySelector('[data-autofocus]')?.focus();
  });
</script>

<dialog bind:this={dialog} {onclose} aria-label={title}>
  <div class="head">
    <h2>{title}</h2>
    <button type="button" class="icon-btn" aria-label="Close" onclick={() => dialog.close()}><X size={18} /></button>
  </div>
  {@render children()}
</dialog>

<style>
  dialog {
    width: min(420px, calc(100vw - 32px));
    max-height: calc(100vh - 32px);
    padding: 18px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    animation: pop var(--fast) ease-out;
  }
  dialog::backdrop { background: rgb(0 0 0 / 0.55); }
  .head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
  @keyframes pop { from { opacity: 0; transform: scale(0.97); } }
</style>
