<script>
  import { shell } from '../lib/shell.svelte.js';
  import { store, saveSettings } from '../lib/store.svelte.js';
  import { connectStats } from '../lib/stats.svelte.js';
  import { closeAllTabs } from '../lib/tabs.svelte.js';
  import { closeAllTerminals } from '../lib/terminals.svelte.js';
  import { chat, signOut } from '../lib/chat.svelte.js';
  import { isHost, isUser, isPort, parsePort } from '../lib/ssh.js';
  import PageHeader from '../components/PageHeader.svelte';
  import Status from '../components/Status.svelte';

  // Mounted after the store has loaded.
  let host = $state(store.settings.host);
  let user = $state(store.settings.user);
  let port = $state(String(store.settings.port));
  let pocketbaseUrl = $state(store.settings.pocketbaseUrl);

  let submitted = $state(false);
  let saved = $state(false);

  const isWebAddress = (text) => URL.canParse(text) && /^https?:$/.test(new URL(text).protocol);
  let errors = $derived({
    host: isHost(host.trim()) ? '' : 'Enter a name or IP address, without http:// or a port.',
    user: isUser(user.trim()) ? '' : 'Enter the user you log in as.',
    port: isPort(parsePort(port)) ? '' : 'Enter a port from 1 to 65535.',
    pocketbaseUrl: !pocketbaseUrl.trim() || isWebAddress(pocketbaseUrl.trim()) ? '' : 'Enter an address starting with http:// or https://.',
  });

  async function submit(event) {
    event.preventDefault();
    submitted = true;
    saved = false;
    if (Object.values(errors).some(Boolean)) return;

    const next = { host: host.trim(), user: user.trim(), port: parsePort(port), pocketbaseUrl: pocketbaseUrl.trim() };
    const old = store.settings;
    const serverChanged = ['host', 'user', 'port'].some((key) => next[key] !== old[key]);
    // The login belongs to the old address.
    if (next.pocketbaseUrl !== old.pocketbaseUrl && chat.user) await signOut();
    await saveSettings(next);
    saved = !store.error;
    if (serverChanged) {
      closeAllTabs();
      closeAllTerminals();
      connectStats(next);
    }
  }
</script>

{#snippet error(text)}
  {#if submitted && text}<span class="error" role="alert">{text}</span>{/if}
{/snippet}

<PageHeader title="Settings">
  <Status
    tone={shell.connected ? 'good' : 'off'}
    label={shell.connected ? `Neutralino ${shell.version}` : 'Running in a browser'}
  />
</PageHeader>

<div class="page">
  <form onsubmit={submit} oninput={() => (saved = false)} novalidate>
    <h2>Server</h2>
    <label class="field">
      <span>Host or IP address</span>
      <input bind:value={host} placeholder="192.168.1.10" aria-invalid={submitted && !!errors.host} />
      {@render error(errors.host)}
    </label>
    <div class="pair">
      <label class="field">
        <span>SSH user</span>
        <input bind:value={user} placeholder="user" aria-invalid={submitted && !!errors.user} />
        {@render error(errors.user)}
      </label>
      <label class="field">
        <span>SSH port</span>
        <input bind:value={port} inputmode="numeric" placeholder="22" aria-invalid={submitted && !!errors.port} />
        {@render error(errors.port)}
      </label>
    </div>
    <p class="hint">Uses the SSH key already set up on this computer. No password is stored.</p>

    <h2>File transfer</h2>
    <label class="field">
      <span>PocketBase URL</span>
      <input bind:value={pocketbaseUrl} placeholder="https://pb.example.com" aria-invalid={submitted && !!errors.pocketbaseUrl} />
      {@render error(errors.pocketbaseUrl)}
    </label>

    <div class="save">
      <button class="btn primary">Save</button>
      {#if saved}<span class="hint" role="status">Saved</span>{/if}
    </div>
  </form>
</div>

<style>
  .page { flex: 1; min-height: 0; padding: 20px; overflow-y: auto; }
  form { display: grid; gap: 14px; max-width: 480px; }
  h2:not(:first-child) { margin-top: 14px; }
  .pair { display: grid; grid-template-columns: 2fr 1fr; align-items: start; gap: 12px; }
  .field .error { color: var(--critical); }
  .save { display: flex; align-items: center; gap: 12px; margin-top: 6px; }
</style>
