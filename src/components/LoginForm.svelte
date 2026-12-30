<script>
  import { store } from '../lib/store.svelte.js';
  import { chat, signIn } from '../lib/chat.svelte.js';

  let username = $state('');
  let password = $state('');
  let problem = $state('');
  let busy = $state(false);
  let first;

  export const focus = () => first.focus();

  async function submit(event) {
    event.preventDefault();
    if (!username.trim() || !password) return (problem = 'Enter your user name and password.');
    busy = true;
    problem = await signIn(username.trim(), password);
    busy = false;
  }
</script>

<div class="login">
  <form class="card" onsubmit={submit} novalidate>
    <h2>Sign in to ft-chat</h2>
    <p class="hint">{store.settings.pocketbaseUrl}</p>
    {#if chat.message && !problem}<p class="error" role="alert">{chat.message}</p>{/if}
    <label class="field"><span>User name</span><input bind:this={first} bind:value={username} autocomplete="username" /></label>
    <label class="field"><span>Password</span><input type="password" bind:value={password} autocomplete="current-password" /></label>
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    <button class="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form>
</div>

<style>
  .login { display: grid; place-items: center; flex: 1; min-height: 0; padding: 20px; overflow-y: auto; }
  form { display: grid; gap: 14px; width: min(340px, 100%); padding: 20px; }
  .hint { margin-top: -10px; overflow-wrap: anywhere; }
</style>
