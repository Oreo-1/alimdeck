<script>
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import { levelOf } from '../lib/format.js';
  import Meter from './Meter.svelte';
  import Sparkline from './Sparkline.svelte';

  /**
   * One resource. Pass `percent` for a meter, or `history` for a trend line.
   * `format` turns a history value into text while hovering the line; `interval` is seconds per value.
   */
  let { label, icon: Icon, value, detail, percent = null, history = null, max, format = String, interval = 1 } = $props();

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

<article class="card stat">
  <div class="top">
    <Icon size={16} />
    <span>{label}</span>
    {#if level !== 'normal'}
      <span class="level {level}"><TriangleAlert size={13} />{level === 'high' ? 'High' : 'Critical'}</span>
    {/if}
  </div>
  <div class="value">{value}</div>
  <div class="plot">
    {#if history?.length > 1}
      <Sparkline values={history} {max} bind:hovered />
    {:else if percent !== null}
      <Meter {label} {percent} {level} />
    {/if}
  </div>
  <div class="hint detail">{shownDetail}</div>
</article>

<style>
  .stat { display: flex; flex-direction: column; min-width: 0; padding: 14px; }
  .top { display: flex; align-items: center; gap: 7px; color: var(--text-dim); }
  .level { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; font-size: 12px; }
  .level.high { color: var(--warning); }
  .level.critical { color: var(--critical); }
  .value { margin-top: 4px; font-size: 26px; font-weight: 600; line-height: 1.25; white-space: nowrap; }
  .plot { display: flex; flex-direction: column; justify-content: center; height: 40px; margin: 8px 0; }
  .detail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
