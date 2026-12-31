<script>
  import config from '../../app.config.js';
  import { readIcon } from '../lib/icon.js';
  import { parseWebsite } from '../lib/open.js';
  import { isPort, parsePort } from '../lib/ssh.js';
  import Upload from '@lucide/svelte/icons/upload';
  import Modal from './Modal.svelte';
  import AppIcon from './AppIcon.svelte';

  /** `app` is the app being edited, or null to add one. */
  let { app = null, onsave, onremove, onclose } = $props();

  // The dialog is created fresh each time it opens, so it only needs the initial values.
  // svelte-ignore state_referenced_locally
  let name = $state(app?.name ?? '');
  // svelte-ignore state_referenced_locally
  let type = $state(app?.website ? 'website' : 'server');
  // svelte-ignore state_referenced_locally
  let website = $state(app?.website ?? '');
  // svelte-ignore state_referenced_locally
  let port = $state(String(app?.port ?? ''));
  // svelte-ignore state_referenced_locally
  let icon = $state(app?.icon ?? null);
  // svelte-ignore state_referenced_locally
  let openIn = $state(app?.openIn ?? config.apps.defaultOpenIn);
  // svelte-ignore state_referenced_locally
  let protocol = $state(app?.protocol ?? 'http');

  let submitted = $state(false);
  let iconError = $state('');
  let confirmRemove = $state(false);
  let fileInput;

  let nameError = $derived(name.trim() ? '' : 'Enter a name.');
  let portError = $derived(type === 'website' || isPort(parsePort(port)) ? '' : 'Enter a port from 1 to 65535.');
  let websiteError = $derived(type === 'server' || parseWebsite(website) ? '' : 'Enter a web address, such as https://example.com.');

  async function pickIcon(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = ''; // allow picking the same file again
    if (!file) return;
    try {
      iconError = '';
      icon = await readIcon(file);
    } catch (error) {
      iconError = error.message;
    }
  }

  function submit(event) {
    event.preventDefault();
    submitted = true;
    if (nameError || portError || websiteError) return;
    const shared = { name: name.trim(), icon };
    if (type === 'website') onsave({ ...shared, website: parseWebsite(website), port: null });
    else onsave({ ...shared, website: null, port: parsePort(port), protocol, openIn });
  }

  function remove() {
    if (confirmRemove) onremove();
    else confirmRemove = true;
  }
</script>

<Modal title={app ? 'Edit app' : 'Add app'} {onclose}>
  <form onsubmit={submit} novalidate>
    <fieldset>
      <legend>Type</legend>
      <label><input type="radio" value="server" bind:group={type} />App on my server</label>
      <label><input type="radio" value="website" bind:group={type} />Website</label>
    </fieldset>

    <div class="icon-row">
      <AppIcon {name} {icon} size={64} />
      <div class="icon-actions">
        <button type="button" class="btn" onclick={() => fileInput.click()}><Upload size={16} />Upload icon</button>
        {#if icon}<button type="button" class="btn" onclick={() => (icon = null)}>Clear</button>{/if}
        <input bind:this={fileInput} type="file" accept="image/*" hidden onchange={pickIcon} />
      </div>
    </div>
    {#if iconError}<p class="error" role="alert">{iconError}</p>{/if}

    <label class="field">
      <span>Name</span>
      <input data-autofocus bind:value={name} placeholder={type === 'website' ? 'GitHub' : 'Jellyfin'} aria-invalid={submitted && !!nameError} />
      {#if submitted && nameError}<span class="error" role="alert">{nameError}</span>{/if}
    </label>

    {#if type === 'website'}
      <label class="field">
        <span>Address</span>
        <input bind:value={website} inputmode="url" placeholder="https://github.com" aria-invalid={submitted && !!websiteError} />
        {#if submitted && websiteError}<span class="error" role="alert">{websiteError}</span>{/if}
      </label>
      <p class="hint">Websites open in your browser.</p>
    {:else}
      <label class="field">
        <span>Port</span>
        <input bind:value={port} inputmode="numeric" placeholder="8096" aria-invalid={submitted && !!portError} />
        {#if submitted && portError}<span class="error" role="alert">{portError}</span>{/if}
      </label>

      <fieldset>
        <legend>Protocol</legend>
        <label><input type="radio" value="http" bind:group={protocol} />HTTP</label>
        <label><input type="radio" value="https" bind:group={protocol} />HTTPS</label>
      </fieldset>

      {#if protocol === 'https'}
        <p class="hint">HTTPS apps open in your browser. Their certificate isn't valid inside a tab here.</p>
      {:else}
        <fieldset>
          <legend>Open in</legend>
          <label><input type="radio" value="tab" bind:group={openIn} />Tab in this app</label>
          <label><input type="radio" value="browser" bind:group={openIn} />Browser</label>
        </fieldset>
      {/if}
    {/if}

    <div class="buttons">
      {#if app}
        <button type="button" class="btn danger" onclick={remove}>{confirmRemove ? 'Confirm remove' : 'Remove'}</button>
      {/if}
      <button type="submit" class="btn primary">{app ? 'Save' : 'Add app'}</button>
    </div>
  </form>
</Modal>

<style>
  form { display: grid; gap: 14px; }
  .icon-row { display: flex; align-items: center; gap: 14px; }
  .icon-actions { display: flex; flex-wrap: wrap; gap: 8px; }
  fieldset { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 0; padding: 0; border: 0; }
  legend { margin-bottom: 6px; padding: 0; color: var(--text-dim); font-size: 13px; }
  fieldset label { display: flex; align-items: center; gap: 7px; }
  input[type='radio'] { width: 16px; height: 16px; margin: 0; accent-color: var(--accent); }
  .buttons { display: flex; gap: 8px; margin-top: 4px; }
  .buttons .primary { margin-left: auto; }
</style>
