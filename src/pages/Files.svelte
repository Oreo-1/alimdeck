<script>
  import { tick, untrack } from 'svelte';
  import { store } from '../lib/store.svelte.js';
  import { ui, showPage } from '../lib/ui.svelte.js';
  import { chat, getMessages, connect, signOut, loadOlder, markSeen, sendMessage } from '../lib/chat.svelte.js';
  import { forgetDownloads } from '../lib/downloads.svelte.js';
  import { formatDay } from '../lib/format.js';
  import PageHeader from '../components/PageHeader.svelte';
  import Status from '../components/Status.svelte';
  import LoginForm from '../components/LoginForm.svelte';
  import MessageBubble from '../components/MessageBubble.svelte';
  import MediaViewer from '../components/MediaViewer.svelte';
  import DeleteDialog from '../components/DeleteDialog.svelte';
  import Composer from '../components/Composer.svelte';

  const STATUS = {
    connecting: { tone: 'busy', label: 'Connecting' },
    live: { tone: 'good', label: 'Live' },
    offline: { tone: 'bad', label: 'Offline' },
  };
  const NEAR = 60; // px from the bottom that still counts as reading the newest messages

  let composer = $state();
  let login = $state();
  let list = $state();
  let dragging = $state(false);
  let viewing = $state(null); // { message, name }
  let deleting = $state(null); // message
  let hasFocus = $state(document.hasFocus());

  let isShown = $derived(ui.tab === null && ui.page === 'files');
  let messages = $derived(getMessages());
  let atBottom = $state(true);
  let position = 0; // a hidden list forgets where it was scrolled to

  $effect(() => {
    if (!chat.user) forgetDownloads();
  });
  $effect(() => {
    if (isShown && hasFocus && atBottom && messages.length) untrack(markSeen);
  });

  $effect(() => {
    if (isShown) (composer ?? login)?.focus();
  });

  // --- Scrolling: stay at the newest message, or stay put while older ones are added above.

  let before = { first: null, height: 0 };
  $effect.pre(() => {
    messages;
    if (list) before = { first: before.first, height: list.scrollHeight };
  });
  $effect(() => {
    const first = messages[0]?.id;
    if (!list) return;
    if (untrack(() => atBottom)) toBottom();
    else if (first !== before.first) list.scrollTop = position + list.scrollHeight - before.height;
    before.first = first;
    untrack(fillScreen);
  });
  $effect(() => {
    if (!isShown || !list) return;
    if (untrack(() => atBottom)) toBottom();
    else list.scrollTop = position;
    untrack(fillScreen);
  });
  $effect(() => {
    if (!list) return;
    const observer = new ResizeObserver(() => atBottom && toBottom()); // window or input field changed size
    observer.observe(list);
    return () => observer.disconnect();
  });

  function toBottom() {
    list.scrollTop = list.scrollHeight;
  }
  /** Short messages may not fill a tall window, and then there is nothing to scroll. */
  function fillScreen() {
    if (isShown && list.scrollHeight <= list.clientHeight && !chat.older.failed) loadOlder();
  }
  function onscroll() {
    if (!isShown) return;
    position = list.scrollTop;
    atBottom = list.scrollHeight - list.clientHeight - position < NEAR;
    if (position < 400 && !chat.older.failed) loadOlder();
  }

  async function send(message, onProgress, signal) {
    const problem = await sendMessage(message, onProgress, signal);
    if (!problem) {
      atBottom = true;
      await tick();
      if (list) toBottom();
    }
    return problem;
  }

  // --- Dropping files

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
    const items = [...event.dataTransfer.items].filter((item) => item.kind === 'file');
    const folders = items.filter((item) => item.webkitGetAsEntry()?.isDirectory);
    composer.addFiles(items.filter((item) => !folders.includes(item)).map((item) => item.getAsFile()).filter(Boolean), folders.length);
  }
</script>

<svelte:window onfocus={() => (hasFocus = true)} onblur={() => (hasFocus = false)} />

<PageHeader title="Files" subtitle={chat.user}>
  {#if chat.user}
    <Status {...STATUS[chat.status]} />
    <button class="btn" onclick={() => signOut()}>Sign out</button>
  {/if}
</PageHeader>

{#if !store.settings.pocketbaseUrl}
  <div class="center">
    <p>Enter your PocketBase address first.</p>
    <button class="btn primary" onclick={() => showPage('settings')}>Open settings</button>
  </div>
{:else if chat.status === 'signedOut'}
  <LoginForm bind:this={login} />
{:else if chat.user}
  {#if chat.status === 'offline'}
    <div class="notice" role="status">
      <p>{chat.message}</p>
      <button class="btn" onclick={() => connect()}>Try now</button>
    </div>
  {/if}
  <div class="chat" role="region" aria-label="Messages" {ondragover} {ondragleave} {ondrop}>
    {#if !messages.length}
      <div class="center"><p>{chat.loaded ? 'No messages yet.' : chat.status === 'offline' ? '' : 'Loading messages…'}</p></div>
    {:else}
      <ul bind:this={list} {onscroll}>
        <li class="top">
          {#if chat.older.failed}
            <span>{chat.older.failed}</span> <button class="btn" onclick={loadOlder}>Load older messages</button>
          {:else}
            {chat.hasMore ? 'Loading older messages…' : 'Start of the chat'}
          {/if}
        </li>
        {#each messages as message, i (message.id)}
          {const day = $derived(formatDay(new Date(message.created)))}
          {#if i === 0 || day !== formatDay(new Date(messages[i - 1].created))}<li class="day">{day}</li>{/if}
          <MessageBubble {message} onview={(name) => (viewing = { message, name })} ondelete={() => (deleting = message)} />
        {/each}
      </ul>
    {/if}
    <Composer bind:this={composer} onsend={send} />
    {#if dragging}<div class="drop">Drop files to attach them</div>{/if}
  </div>
{/if}

{#if viewing}<MediaViewer {...viewing} onclose={() => (viewing = null)} />{/if}
{#if deleting}<DeleteDialog message={deleting} onclose={() => (deleting = null)} />{/if}

<style>
  .chat { position: relative; display: flex; flex-direction: column; flex: 1; min-height: 0; }
  ul { display: flex; flex-direction: column; flex: 1; gap: 10px; min-height: 0; margin: 0; padding: 20px; overflow-y: auto; list-style: none; }
  /* Short chats sit at the bottom, next to the composer. */
  .top { margin-top: auto; }
  .top, .day { align-self: center; color: var(--text-dim); font-size: 13px; text-align: center; }
  .day { padding: 6px 0 2px; }
  .center { display: grid; place-content: center; justify-items: center; flex: 1; gap: 14px; min-height: 0; color: var(--text-dim); }
  .notice { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex: none; padding: 8px 12px 8px 20px; border-bottom: 1px solid var(--border); background: var(--surface); }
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
</style>
