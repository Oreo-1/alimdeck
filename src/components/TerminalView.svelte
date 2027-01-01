<script>
  import '@xterm/xterm/css/xterm.css';
  import { Terminal } from '@xterm/xterm';
  import { FitAddon } from '@xterm/addon-fit';
  import { SearchAddon } from '@xterm/addon-search';
  import { WebLinksAddon } from '@xterm/addon-web-links';
  import { onMount, untrack } from 'svelte';
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import config from '../../app.config.js';
  import { openUrl } from '../lib/open.js';
  import { store } from '../lib/store.svelte.js';
  import { isConfigured } from '../lib/ssh.js';
  import { showPage } from '../lib/ui.svelte.js';
  import { attachClipboard } from '../lib/terminal-clipboard.js';
  import { connect, onRestart, sendInput, sendSize, sendShown } from '../lib/terminals.svelte.js';
  import TerminalSearch from './TerminalSearch.svelte';

  /** `terminal` is an entry of terminals.list. `isVisible`: its tab and the page are on screen. */
  let { terminal, isVisible } = $props();

  // Turns off mouse reporting and other modes that the lost program had turned on.
  const RESET_MODES = '\x1b[!p\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?1004l\x1b[?2004l\x1b[0m\x1b[?25h';
  const LEAVE_FULL_SCREEN = '\x1b[?1049l'; // also moves the cursor, so only for a program that was full-screen

  // Ctrl+W, which shells and vim know. Alt+Backspace starts with Escape, so it would leave vim's insert mode.
  const DELETE_WORD = '\x17';

  let container;
  let term = $state.raw();
  let fitter;
  const search = new SearchAddon();
  let searchBar = $state();
  let isStopped = $derived(terminal.status === 'ended' || terminal.status === 'error');

  function openLink(event, url) {
    if (event.ctrlKey || event.metaKey) openUrl(url);
  }

  const copy = (text) => navigator.clipboard.writeText(text).catch(console.error);

  function start() {
    connect(terminal.id, term, (data) => term.write(data, () => sendShown(terminal.id, data.length)));
    term.focus();
  }

  function restart() {
    if (term.buffer.active.length > 1 || term.buffer.active.cursorX) term.write('\r\n');
    start();
  }

  /** Runs for every key before xterm.js handles it. false: xterm.js ignores the key. */
  function onKey(event) {
    if (event.code === 'Backspace' && event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      if (event.type === 'keydown') term.input(DELETE_WORD);
      return false;
    }
    if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) return true;
    if (event.code === 'KeyC') {
      event.preventDefault();
      if (event.type === 'keydown' && term.hasSelection()) copy(term.getSelection());
      return false;
    }
    // The browser pastes by itself, and xterm.js handles that event.
    return event.code !== 'KeyV';
  }

  /** Ctrl+F, wherever the cursor is on this page. Full-screen programs keep it: they have their own search or use it to page. */
  function onWindowKey(event) {
    if (!isVisible || event.code !== 'KeyF' || !event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    if (term.buffer.active.type === 'alternate' && !event.target.closest('.search')) return;
    event.preventDefault();
    event.stopPropagation();
    if (terminal.isSearching) searchBar.focus();
    else terminal.isSearching = true;
  }

  onMount(() => {
    term = new Terminal({
      allowProposedApi: true, // for the highlights of the search
      fontSize: config.terminal.fontSize,
      fontFamily: config.terminal.fontFamily,
      scrollback: config.terminal.scrollbackLines,
      cursorBlink: config.terminal.cursorBlink,
      linkHandler: { activate: openLink },
      drawBoldTextInBrightColors: config.terminal.boldInBrightColors,
      theme: config.terminal.colors,
    });
    fitter = new FitAddon();
    term.loadAddon(fitter);
    term.loadAddon(search);
    term.loadAddon(new WebLinksAddon(openLink));
    attachClipboard(term, copy);
    term.attachCustomKeyEventHandler(onKey);
    term.open(container);
    fitter.fit();

    term.onData((text) => {
      if (!isStopped) sendInput(terminal.id, text);
      else if (text === '\r') restart();
    });
    term.onBinary((text) => sendInput(terminal.id, text, true));
    term.onResize(({ cols, rows }) => sendSize(terminal.id, cols, rows));
    term.onTitleChange((title) => (terminal.title = title));

    // A hidden terminal has no size; it catches up when it is shown again.
    const observer = new ResizeObserver(() => container.clientWidth && fitter.fit());
    observer.observe(container);
    start();
    const forgetRestart = onRestart(terminal.id, restart);

    return () => {
      forgetRestart();
      observer.disconnect();
      term.dispose();
    };
  });

  $effect(() => {
    if (isVisible && !terminal.isSearching) term.focus();
  });
  $effect(() => {
    // The empty write waits until all earlier output is on screen.
    if (isStopped) untrack(() => term.write('', () => term.write((term.buffer.active.type === 'alternate' ? LEAVE_FULL_SCREEN : '') + RESET_MODES)));
  });
</script>

<svelte:window onkeydowncapture={onWindowKey} />

<div class="view" hidden={!isVisible}>
  {#if isStopped}
    <div class="notice" role="status">
      <p>{terminal.message}</p>
      {#if isConfigured(store.settings)}
        <button class="btn" onclick={restart}><RotateCw size={16} />New session</button>
      {:else}
        <button class="btn primary" onclick={() => showPage('settings')}>Open settings</button>
      {/if}
    </div>
  {/if}
  <div class="screen">
    <div class="xterm-holder" bind:this={container}></div>
    {#if terminal.isSearching}
      <TerminalSearch bind:this={searchBar} {term} {search} {isVisible} onclose={() => (terminal.isSearching = false)} />
    {/if}
  </div>
</div>

<style>
  .view { position: absolute; inset: 0; display: flex; flex-direction: column; }
  .notice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 8px 12px 8px 20px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .notice .btn { flex: none; }
  .screen { position: relative; flex: 1; min-height: 0; padding: 10px 4px 6px 12px; }
  .xterm-holder { height: 100%; }
</style>
