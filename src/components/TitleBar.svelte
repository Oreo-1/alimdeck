<script>
  import Copy from '@lucide/svelte/icons/copy';
  import Minus from '@lucide/svelte/icons/minus';
  import Square from '@lucide/svelte/icons/square';
  import X from '@lucide/svelte/icons/x';
  import { frame, minimize, toggleMaximize, startMove, quit } from '../lib/window.svelte.js';

  const DRAG_START = 4; // px. Moving at once would swallow the release, and with it double clicks.
  // Mouse events, because the page never sees the release that ends a move. WebKit then thinks the
  // button is still down and leaves out the next pointerdown, so every second drag would do nothing.
  let pressed = null; // where the button went down
  let bar;

  function isOnBar({ target, clientX: x, clientY: y }) {
    if (bar.contains(target)) return !target.closest('button');
    // An open dialog lies over everything, but its dark backdrop still counts as the bar.
    if (y >= bar.offsetHeight || !target.matches?.('dialog')) return false;
    const box = target.getBoundingClientRect();
    return x < box.left || x > box.right || y < box.top;
  }

  function onmousedown(event) {
    pressed = event.button === 0 && isOnBar(event) ? { x: event.clientX, y: event.clientY } : null;
  }
  function onmousemove(event) {
    if (!pressed || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < DRAG_START) return;
    pressed = null; // from here on the desktop has the pointer
    startMove(event);
  }
  function ondblclick(event) {
    if (isOnBar(event)) toggleMaximize();
  }
</script>

<svelte:window {onmousedown} {ondblclick} {onmousemove} onmouseup={() => (pressed = null)} />

<!-- Like a system title bar, it never takes the keyboard away from the page: no Tab stops, and a click keeps the focus. -->
<header bind:this={bar} role="presentation" onmousedown={(event) => event.preventDefault()}>
  <button tabindex="-1" aria-label="Minimize" onclick={minimize}><Minus size={16} /></button>
  <button tabindex="-1" aria-label={frame.isMaximized ? 'Restore' : 'Maximize'} onclick={toggleMaximize}>
    {#if frame.isMaximized}<Copy size={14} class="restore" />{:else}<Square size={13} />{/if}
  </button>
  <button tabindex="-1" class="close" aria-label="Close" onclick={quit}><X size={17} /></button>
</header>

<style>
  header {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    height: 34px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    user-select: none;
    -webkit-user-select: none;
  }
  button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--text-dim);
    cursor: default;
    transition: background var(--fast), color var(--fast);
  }
  button:hover { background: var(--surface-3); color: var(--text); }
  .close:hover { background: var(--critical); color: var(--on-accent); }
  button :global(.restore) { transform: scaleX(-1); }
</style>
