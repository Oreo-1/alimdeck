<script>
  /** Small trend line. `max` fixes the scale (100 for percentages); by default it fits the data. */
  let { values, max = Math.max(...values, 1), hovered = $bindable(null) } = $props();

  const W = 100;
  const H = 32;
  const PAD = 2;

  let step = $derived(W / Math.max(values.length - 1, 1));
  let y = $derived((v) => H - PAD - (Math.min(v, max) / max) * (H - PAD * 2));
  let line = $derived(values.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(2)} ${y(v).toFixed(2)}`).join(''));

  function onpointermove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const i = Math.round(((event.clientX - box.left) / box.width) * (values.length - 1));
    hovered = Math.max(0, Math.min(values.length - 1, i));
  }
</script>

<!-- Decorative for screen readers: the card prints the current value as text. -->
<div class="spark" aria-hidden="true" {onpointermove} onpointerleave={() => (hovered = null)}>
  <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none">
    <path class="area" d="{line}L{W} {H}L0 {H}Z" />
    <path class="line" d={line} />
  </svg>
  {#if hovered !== null && hovered < values.length}
    <span class="cursor" style:left="{hovered * step}%"></span>
    <span class="point" style:left="{hovered * step}%" style:top="{(y(values[hovered]) / H) * 100}%"></span>
  {/if}
</div>

<style>
  .spark { position: relative; height: var(--spark-height, 40px); }
  /* Absolute, so its proportions never stretch the card. */
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .area { fill: var(--accent); opacity: 0.12; }
  .line { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .cursor { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--border-strong); pointer-events: none; }
  .point {
    position: absolute;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px var(--surface);
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
</style>
