<script>
  import HardDrive from '@lucide/svelte/icons/hard-drive';
  import { formatBytes, formatPercent, formatUsage, levelOf } from '../lib/format.js';
  import CardTop from './CardTop.svelte';
  import Ring from './Ring.svelte';

  /** A square card. */
  let { disk } = $props();

  let level = $derived(levelOf(disk.percent));
  let used = $derived(`${formatUsage(disk.used, disk.total)} used`);
</script>

<article class="card disk">
  <CardTop label={disk.name} title="{disk.name} ({disk.id})" icon={HardDrive} {level} />
  <div class="ring"><Ring label={disk.name} percent={disk.percent} {level}>{formatPercent(disk.percent)}</Ring></div>
  <strong class="free">{formatBytes(disk.free)} free</strong>
  <span class="hint used" title={used}>{used}</span>
</article>

<style>
  .disk { display: flex; flex-direction: column; aspect-ratio: 1; min-width: 0; padding: 14px; text-align: center; }
  /* The ring takes the height the text leaves over. */
  .ring { flex: 1; min-height: 0; margin: 10px 0 8px; }
  .free { font-size: 15px; font-weight: 600; white-space: nowrap; }
  .used { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
