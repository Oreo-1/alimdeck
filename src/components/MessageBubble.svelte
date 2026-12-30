<script>
  import Check from '@lucide/svelte/icons/check';
  import Copy from '@lucide/svelte/icons/copy';
  import ImageOff from '@lucide/svelte/icons/image-off';
  import Link from '@lucide/svelte/icons/link';
  import Play from '@lucide/svelte/icons/play';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { urlOf } from '../lib/chat.svelte.js';
  import { DEVICE, displayName, isImage, isVideo, splitLinks } from '../lib/chat-model.js';
  import { openUrl } from '../lib/open.js';
  import { formatTime } from '../lib/format.js';
  import FileRow from './FileRow.svelte';

  /** Right side when sent from this app, left otherwise. */
  let { message, onview, ondelete } = $props();

  let media = $derived(message.files.filter((name) => isImage(name) || isVideo(name)));
  let others = $derived(message.files.filter((name) => !media.includes(name)));
  let broken = $state({}); // file name -> true
  let copied = $state('');

  async function copy(what, text) {
    await navigator.clipboard.writeText(text);
    copied = what;
    setTimeout(() => (copied = ''), 1500);
  }

  function openLink(event, url) {
    event.preventDefault();
    openUrl(url);
  }
</script>

<li class={{ mine: message.device === DEVICE }}>
  <div class="bubble">
    {#if media.length}
      <div class={['media', { several: media.length > 1 }]}>
        {#each media as name (name)}
          <button class="tile" aria-label="View {displayName(name)}" title={displayName(name)} onclick={() => onview(name)}>
            {#if isVideo(name)}<Play size={36} />
            {:else if broken[name]}<ImageOff size={28} />
            {:else}<img src={urlOf(message, name, '?thumb=480x0')} alt="" loading="lazy" onerror={() => (broken[name] = true)} />{/if}
          </button>
        {/each}
      </div>
    {/if}
    {#each others as name (name)}<FileRow {message} {name} />{/each}
    {#if message.text}
      <p>{#each splitLinks(message.text) as part, i (i)}{#if part.url}<a href={part.url} onclick={(event) => openLink(event, part.url)}>{part.text}</a>{:else}{part.text}{/if}{/each}</p>
    {/if}
    <footer>{message.device} · {formatTime(new Date(message.created))}</footer>
  </div>
  <div class="actions">
    {#if message.text}
      <button class="icon-btn" aria-label="Copy text" title="Copy text" onclick={() => copy('text', message.text)}>
        {#if copied === 'text'}<Check size={16} />{:else}<Copy size={16} />{/if}
      </button>
    {/if}
    {#if message.files.length}
      <button class="icon-btn" aria-label="Copy file links" title="Copy file links. Anyone who has a link can download the file." onclick={() => copy('links', message.files.map((name) => urlOf(message, name)).join('\n'))}>
        {#if copied === 'links'}<Check size={16} />{:else}<Link size={16} />{/if}
      </button>
    {/if}
    <button class="icon-btn" aria-label="Delete message" title="Delete" onclick={ondelete}><Trash2 size={16} /></button>
  </div>
</li>

<style>
  li { display: flex; align-items: flex-start; gap: 4px; }
  li.mine { flex-direction: row-reverse; }
  .bubble { display: grid; gap: 6px; min-width: 0; max-width: min(560px, 78%); padding: 8px 12px; border-radius: var(--radius); background: var(--surface-2); }
  .mine .bubble { background: var(--accent-soft); }
  p { white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
  a { color: var(--accent-hover); }
  footer { color: var(--text-dim); font-size: 12px; text-align: right; }

  /* Fixed sizes, so the chat doesn't jump while pictures load. */
  .media { display: grid; gap: 4px; margin: 0 -4px; }
  .media.several { grid-template-columns: repeat(2, 140px); }
  .tile { display: grid; place-items: center; width: 284px; height: 200px; padding: 0; border: 0; border-radius: var(--radius); background: rgb(0 0 0 / 0.35); color: var(--text-dim); overflow: hidden; }
  .several .tile { width: 140px; height: 140px; }
  .tile:hover { filter: brightness(1.12); }
  img { width: 100%; height: 100%; object-fit: cover; }

  .actions { display: flex; opacity: 0; transition: opacity var(--fast); }
  li:hover .actions, .actions:focus-within { opacity: 1; }
  .actions .icon-btn { width: 30px; height: 30px; }
</style>
