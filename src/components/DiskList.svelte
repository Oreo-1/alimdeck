<script>
  import { formatBytes, formatPercent, levelOf } from '../lib/format.js';
  import Meter from './Meter.svelte';

  let { disks } = $props();
</script>

<ul class="card">
  {#each disks as disk (disk.id)}
    <li>
      <span class="name" title="{disk.name} ({disk.id})">{disk.name}</span>
      <Meter label={disk.name} percent={disk.percent} level={levelOf(disk.percent)} />
      <span class="percent">{formatPercent(disk.percent)}</span>
      <span class="hint">{formatBytes(disk.used)} of {formatBytes(disk.total)}</span>
    </li>
  {/each}
</ul>

<style>
  ul { margin: 0; padding: 4px 14px; list-style: none; }
  li { display: grid; grid-template-columns: minmax(0, 220px) minmax(80px, 1fr) 44px 170px; align-items: center; gap: 14px; min-height: 38px; }
  li + li { border-top: 1px solid var(--border); }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .percent, .hint { text-align: right; font-variant-numeric: tabular-nums; }
</style>
