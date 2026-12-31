<script>
  import { resizeTo } from '../lib/window.svelte.js';

  // Only these three. The others would have to move the window as well, which Wayland doesn't let apps do.
  const edges = [
    { name: 'right', x: 1, y: 0 },
    { name: 'bottom', x: 0, y: 1 },
    { name: 'corner', x: 1, y: 1 },
  ];
  let start = null; // pointer and window size when the button went down
  let pointerId;

  // Not pointerdown, which WebKit leaves out after the window was moved: see TitleBar.
  function onmousedown(event) {
    if (event.button !== 0) return;
    event.preventDefault(); // keeps the focus where it is
    event.currentTarget.setPointerCapture(pointerId); // also over app tabs and outside the window
    start = { x: event.clientX, y: event.clientY, width: innerWidth, height: innerHeight };
  }
  function onpointermove(event, edge) {
    pointerId = event.pointerId;
    if (start) resizeTo(start.width + edge.x * (event.clientX - start.x), start.height + edge.y * (event.clientY - start.y));
  }
</script>

{#each edges as edge (edge.name)}
  <div
    class={edge.name}
    role="presentation"
    {onmousedown}
    onpointermove={(event) => onpointermove(event, edge)}
    onlostpointercapture={() => (start = null)}
  ></div>
{/each}

<style>
  div { position: fixed; right: 0; bottom: 0; z-index: 100; touch-action: none; }
  .right { top: 34px; width: 5px; cursor: ew-resize; }
  .bottom { left: 0; height: 5px; cursor: ns-resize; }
  .corner { width: 14px; height: 14px; cursor: nwse-resize; }
</style>
