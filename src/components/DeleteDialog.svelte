<script>
  import { deleteMessage } from '../lib/chat.svelte.js';
  import Modal from './Modal.svelte';

  let { message, onclose } = $props();

  let busy = $state(false);
  let problem = $state('');
  let files = $derived(message.files.length);

  async function remove() {
    busy = true;
    problem = await deleteMessage(message.id);
    busy = false;
    if (!problem) onclose();
  }
</script>

<Modal title="Delete message?" {onclose}>
  <p>This removes it{files ? ` and its ${files === 1 ? 'file' : `${files} files`}` : ''} from the server and all your devices.</p>
  {#if problem}<p class="error" role="alert">{problem}</p>{/if}
  <div class="buttons">
    <button class="btn" data-autofocus onclick={onclose}>Cancel</button>
    <button class="btn danger" disabled={busy} onclick={remove}>Delete</button>
  </div>
</Modal>

<style>
  .error { margin-top: 10px; }
  .buttons { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
</style>
