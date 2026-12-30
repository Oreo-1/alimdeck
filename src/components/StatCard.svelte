<script>
  import { levelOf } from '../lib/format.js';
  import CardTop from './CardTop.svelte';
  import Meter from './Meter.svelte';
  import Sparkline from './Sparkline.svelte';

  /**
   * One resource. Pass `percent` for a meter, or `history` for a trend line.
   * `format` turns a history value into text while hovering the line; `interval` is seconds per value.
   * `wide` takes two columns.
   */
  let { label, title, icon, value, detail, percent = null, history = null, max, format = String, interval = 1, wide = false } = $props();

  let hovered = $state(null);

  let level = $derived(percent === null ? 'normal' : levelOf(percent));
  let shownDetail = $derived(
    hovered === null || !history || hovered >= history.length
      ? detail
      : hovered === history.length - 1
        ? `${format(history[hovered])} now`
        : `${format(history[hovered])}, ${(history.length - 1 - hovered) * interval}s ago`,
  );
</script>

<article class={['card stat', { wide }]}>
  <CardTop {label} {title} {icon} {level} />
  <div class="value">{value}</div>
  <div class="plot">
    {#if history?.length > 1}
      <Sparkline values={history} {max} bind:hovered />
    {:else if percent !== null}
      <Meter {label} {percent} {level} />
    {/if}
  </div>
  <div class="hint detail" title={shownDetail}>{shownDetail}</div>
</article>

<style>
  .stat { display: flex; flex-direction: column; min-width: 0; padding: 14px; }
  .wide { grid-column: span 2; }
  .value { margin-top: 4px; font-size: 26px; font-weight: 600; line-height: 1.25; white-space: nowrap; }
  .plot { display: flex; flex-direction: column; justify-content: center; height: 40px; margin: 8px 0; }
  .detail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
