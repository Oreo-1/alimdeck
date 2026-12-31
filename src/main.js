import './app.css';
import { mount } from 'svelte';
import { shell, startShell } from './lib/shell.svelte.js';
import { stopLeftovers } from './lib/process.js';
import { store, loadStore } from './lib/store.svelte.js';
import { connectStats } from './lib/stats.svelte.js';
import { startChat } from './lib/chat.svelte.js';
import { handleNewWindows } from './lib/tabs.svelte.js';
import { openWindow } from './lib/window.svelte.js';
import App from './App.svelte';

// The window's right-click menu is a browser's (Back, Reload), and Reload would end every terminal.
addEventListener('contextmenu', (event) => event.preventDefault(), { capture: true });

export default mount(App, { target: document.getElementById('app') });

await startShell();
if (shell.connected) {
  openWindow().catch(console.error); // the rest needn't wait for it
  handleNewWindows();
  await stopLeftovers();
}
await loadStore();
connectStats({ ...store.settings });
startChat();
