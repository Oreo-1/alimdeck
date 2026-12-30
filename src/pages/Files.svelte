<script>
  import { sampleMessages } from '../lib/sample.js';
  import PageHeader from '../components/PageHeader.svelte';
  import MessageBubble from '../components/MessageBubble.svelte';
  import Composer from '../components/Composer.svelte';

  // Placeholder until PocketBase login exists: switches between the two layouts.
  let signedIn = $state(true);

  let messages = $state.raw(sampleMessages);
  let nextId = 1;
  let composer = $state();
  let list = $state();
  let dragging = $state(false);

  // Keep the newest message in view.
  $effect(() => {
    messages;
    if (list) list.scrollTop = list.scrollHeight;
  });

  function send(text, files) {
    messages = [...messages, { id: `new-${nextId++}`, device: 'desktop', text, files, created: new Date() }];
  }

  const hasFiles = (event) => event.dataTransfer?.types.includes('Files');

  function ondragover(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragging = true;
  }
  function ondragleave(event) {
    // Ignore moves between child elements.
    if (!event.currentTarget.contains(event.relatedTarget)) dragging = false;
  }
  function ondrop(event) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragging = false;
    composer.addFiles(event.dataTransfer.files);
  }
</script>

<PageHeader title="Files" sample>
  <button class="btn" onclick={() => (signedIn = !signedIn)}>{signedIn ? 'Show login layout' : 'Show chat layout'}</button>
</PageHeader>

{#if signedIn}
  <div class="chat" role="region" aria-label="Messages" {ondragover} {ondragleave} {ondrop}>
    <ul bind:this={list}>
      {#each messages as message (message.id)}
        <MessageBubble {message} />
      {/each}
    </ul>
    <Composer bind:this={composer} onsend={send} />
    {#if dragging}<div class="drop">Drop files to attach them</div>{/if}
  </div>
{:else}
  <div class="login">
    <form class="card" onsubmit={(event) => event.preventDefault()}>
      <h2>Sign in to ft-chat</h2>
      <label class="field"><span>Username</span><input autocomplete="username" /></label>
      <label class="field"><span>Password</span><input type="password" autocomplete="current-password" /></label>
      <button class="btn primary" disabled>Sign in</button>
    </form>
  </div>
{/if}

<style>
  .chat { position: relative; display: flex; flex-direction: column; flex: 1; min-height: 0; }
  ul { display: flex; flex-direction: column; flex: 1; gap: 10px; min-height: 0; margin: 0; padding: 20px; overflow-y: auto; list-style: none; }
  /* Short chats sit at the bottom, next to the composer. */
  ul > :global(:first-child) { margin-top: auto; }
  .drop {
    position: absolute;
    inset: 10px;
    display: grid;
    place-items: center;
    border: 2px dashed var(--accent);
    border-radius: var(--radius);
    background: rgb(17 19 24 / 0.88);
    font-size: 16px;
    pointer-events: none;
  }
  .login { display: grid; place-items: center; flex: 1; min-height: 0; padding: 20px; overflow-y: auto; }
  form { display: grid; gap: 14px; width: min(340px, 100%); padding: 20px; }
</style>
