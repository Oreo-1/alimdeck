<script>
  import Network from '@lucide/svelte/icons/network';
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import { formatBytes } from '../lib/format.js';
  import CardTop from './CardTop.svelte';
  import Sparkline from './Sparkline.svelte';

  /**
   * Download on top, upload below. Histories are bytes per second; `interval` is seconds per value.
   * Sits in the third column, `rows` grid rows tall.
   */
  let { name, down, up, interval, rows = 1 } = $props();

  let hoveredDown = $state(null);
  let hoveredUp = $state(null);

  function textOf(history, hovered, label) {
    if (!history.length) return { label, value: '–' };
    const last = history.length - 1;
    const index = hovered === null || hovered > last ? last : hovered;
    return { label: index === last ? label : `${(last - index) * interval}s ago`, value: `${formatBytes(history[index])}/s` };
  }
  let downText = $derived(textOf(down, hoveredDown, 'Down'));
  let upText = $derived(textOf(up, hoveredUp, 'Up'));
</script>

<article class={['card network', { tall: rows > 1 }]} style:grid-area="1 / 3 / span {rows}">
  <CardTop label={name ? `Network (${name})` : 'Network'} title={name} icon={Network} />
  <div class="half">
    <div class="text">
      <span class="hint"><ArrowDown size={13} />{downText.label}</span>
      <strong>{downText.value}</strong>
    </div>
    <div class="line">{#if down.length > 1}<Sparkline values={down} bind:hovered={hoveredDown} />{/if}</div>
  </div>
  <div class="half">
    <div class="text">
      <span class="hint"><ArrowUp size={13} />{upText.label}</span>
      <strong>{upText.value}</strong>
    </div>
    <div class="line">{#if up.length > 1}<Sparkline values={up} bind:hovered={hoveredUp} />{/if}</div>
  </div>
</article>

<style>
  .network { display: flex; flex-direction: column; min-width: 0; padding: 14px 14px 6px; }
  .half { display: flex; flex: 1; align-items: center; gap: 12px; min-height: 56px; }
  .half + .half { border-top: 1px solid var(--border); }
  /* Fixed width, so the line doesn't move when the number gets longer. */
  .text { flex: none; width: 88px; white-space: nowrap; }
  .hint { display: flex; align-items: center; gap: 4px; }
  strong { font-size: 16px; font-weight: 600; }
  .line { flex: 1; min-width: 0; }

  /* With more room, the numbers go above the lines instead of beside them. */
  .tall { padding-bottom: 14px; }
  .tall .half { flex-direction: column; align-items: stretch; gap: 8px; padding: 10px 0; }
  .tall .half + .half { padding-bottom: 0; }
  .tall .text { width: auto; }
  .tall strong { font-size: 26px; line-height: 1.25; }
  .tall .line { --spark-height: 100%; min-height: 40px; }
</style>
