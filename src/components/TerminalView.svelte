<script>
  import '@xterm/xterm/css/xterm.css';
  import { Terminal } from '@xterm/xterm';
  import { FitAddon } from '@xterm/addon-fit';
  import { WebLinksAddon } from '@xterm/addon-web-links';
  import { os } from '@neutralinojs/lib';
  import { onMount, untrack } from 'svelte';
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import config from '../../app.config.js';
  import { store } from '../lib/store.svelte.js';
  import { isConfigured } from '../lib/ssh.js';
  import { showPage } from '../lib/ui.svelte.js';
  import { connect, sendInput, sendSize, sendShown } from '../lib/terminals.svelte.js';

  /** `terminal` is an entry of terminals.list. `isVisible`: its tab and the page are on screen. */
  let { terminal, isVisible } = $props();

  // Turns off mouse reporting and other modes that the lost program had turned on.
  const RESET_MODES = '\x1b[!p\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?1004l\x1b[?2004l\x1b[0m\x1b[?25h';
  const LEAVE_FULL_SCREEN = '\x1b[?1049l'; // also moves the cursor, so only for a program that was full-screen

  let container;
  let term;
  let fitter;
  let isStopped = $derived(terminal.status === 'ended' || terminal.status === 'error');

  function openLink(event, url) {
    if ((event.ctrlKey || event.metaKey) && /^https?:\/\//i.test(url)) os.open(url);
  }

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
    if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey) return true;
    if (event.code === 'KeyC') {
      event.preventDefault();
      if (event.type === 'keydown' && term.hasSelection()) navigator.clipboard.writeText(term.getSelection()).catch(console.error);
      return false;
    }
    // The browser pastes by itself, and xterm.js handles that event.
    return event.code !== 'KeyV';
  }

  onMount(() => {
    const color = (name) => getComputedStyle(container).getPropertyValue(name).trim();
    term = new Terminal({
      fontSize: config.terminal.fontSize,
      fontFamily: config.terminal.fontFamily,
      scrollback: config.terminal.scrollbackLines,
      cursorBlink: config.terminal.cursorBlink,
      linkHandler: { activate: openLink },
      theme: {
        background: color('--terminal-bg'),
        foreground: color('--text'),
        cursor: color('--accent-hover'),
        cursorAccent: color('--terminal-bg'),
        selectionBackground: '#3a5080',
        black: '#2c313b',
        red: '#f0605f',
        green: '#3fb56b',
        yellow: '#e5b045',
        blue: '#5b8def',
        magenta: '#c17ce0',
        cyan: '#46b9c9',
        white: '#c9cedb',
        brightBlack: '#7a8394',
        brightRed: '#ff8a88',
        brightGreen: '#6fd394',
        brightYellow: '#ffd070',
        brightBlue: '#8fb3f7',
        brightMagenta: '#d9a3f0',
        brightCyan: '#7ed8e4',
        brightWhite: '#ffffff',
      },
    });
    fitter = new FitAddon();
    term.loadAddon(fitter);
    term.loadAddon(new WebLinksAddon(openLink));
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

    return () => {
      observer.disconnect();
      term.dispose();
    };
  });

  $effect(() => {
    if (isVisible) term.focus();
  });
  $effect(() => {
    // The empty write waits until all earlier output is on screen.
    if (isStopped) untrack(() => term.write('', () => term.write((term.buffer.active.type === 'alternate' ? LEAVE_FULL_SCREEN : '') + RESET_MODES)));
  });
</script>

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
  <div class="screen"><div class="xterm-holder" bind:this={container}></div></div>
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
  .screen { flex: 1; min-height: 0; padding: 10px 4px 6px 12px; background: var(--terminal-bg); }
  .xterm-holder { height: 100%; }
</style>
