import './app.css';
import { mount } from 'svelte';
import { shell, startShell } from './lib/shell.svelte.js';
import { stopLeftovers } from './lib/process.js';
import { store, loadStore } from './lib/store.svelte.js';
import { connectStats } from './lib/stats.svelte.js';
import { startChat } from './lib/chat.svelte.js';
import { handleNewWindows } from './lib/tabs.svelte.js';
import App from './App.svelte';

export default mount(App, { target: document.getElementById('app') });

await startShell();
if (shell.connected) {
  handleNewWindows();
  await stopLeftovers();
}
await loadStore();
connectStats({ ...store.settings });
startChat();
