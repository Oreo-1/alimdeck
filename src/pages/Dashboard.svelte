<script>
  import Cpu from '@lucide/svelte/icons/cpu';
  import Gpu from '@lucide/svelte/icons/gpu';
  import MemoryStick from '@lucide/svelte/icons/memory-stick';
  import Plus from '@lucide/svelte/icons/plus';
  import RotateCw from '@lucide/svelte/icons/rotate-cw';
  import config from '../../app.config.js';
  import { store, saveApp, removeApp } from '../lib/store.svelte.js';
  import { stats, retryStats } from '../lib/stats.svelte.js';
  import { openApp, closeTab } from '../lib/tabs.svelte.js';
  import { showPage } from '../lib/ui.svelte.js';
  import { formatBytes, formatPercent, formatUptime, formatUsage } from '../lib/format.js';
  import PageHeader from '../components/PageHeader.svelte';
  import Status from '../components/Status.svelte';
  import StatCard from '../components/StatCard.svelte';
  import DiskCard from '../components/DiskCard.svelte';
  import NetworkCard from '../components/NetworkCard.svelte';
  import AppTile from '../components/AppTile.svelte';
  import AppDialog from '../components/AppDialog.svelte';

  const NONE = '–';
  const STATUS = {
    unset: { tone: 'off', label: 'Not set up' },
    connecting: { tone: 'busy', label: 'Connecting' },
    connected: { tone: 'good', label: 'Connected' },
    error: { tone: 'bad', label: 'Not connected' },
  };
  const show = (value, format) => (value === null || value === undefined ? NONE : format(value));

  let live = $derived(stats.phase === 'connected');
  let memoryPercent = $derived(stats.memory && (stats.memory.used / stats.memory.total) * 100);

  // Three columns: CPU and memory with the GPUs in pairs below them, and network beside all rows.
  let rows = $derived(1 + Math.ceil(stats.gpus.length / 2));
  const isAlone = (i) => i === stats.gpus.length - 1 && i % 2 === 0; // no partner, so it fills the row

  /** null for websites, and while the server isn't connected. */
  const isOnline = (app) => (live && stats.ports && app.port ? stats.ports.includes(app.port) : null);

  function gpuDetail({ memory, temperature, power, estimated }) {
    const parts = [];
    if (memory) parts.push(formatUsage(memory.used, memory.total));
    if (temperature !== null) parts.push(`${Math.round(temperature)} °C`);
    if (power !== null) parts.push(`${Math.round(power)} W`);
    if (estimated) parts.push('Estimated');
    return parts.join(', ');
  }

  let cpuDetail = $derived([stats.cores && `${stats.cores} cores`, stats.temperature !== null && `${Math.round(stats.temperature)} °C`].filter(Boolean).join(', '));

  /** null = closed, otherwise { app } with app null when adding. */
  let dialog = $state.raw(null);

  function save(values) {
    const { app } = dialog;
    // An open tab still points at the old address.
    if (app && (app.port !== values.port || values.protocol === 'https')) closeTab(app.id);
    saveApp(app?.id ?? null, values);
    dialog = null;
  }

  function remove() {
    closeTab(dialog.app.id);
    removeApp(dialog.app.id);
    dialog = null;
  }
</script>

<PageHeader title="Dashboard" subtitle={live ? `Up ${formatUptime(stats.uptime)}` : ''}>
  <Status {...STATUS[stats.phase]} />
</PageHeader>

<div class="page">
  {#if stats.phase === 'unset'}
    <div class="card setup">
      <div>
        <h2>Set up your server</h2>
        <p class="hint">Enter its address and your SSH user to see live stats and open your apps.</p>
      </div>
      <button class="btn primary" onclick={() => showPage('settings')}>Open settings</button>
    </div>
  {:else}
    {#if stats.phase === 'error'}
      <div class="card problem" role="alert">
        <p>{stats.error}{stats.retrying ? ' Trying again automatically.' : ''}</p>
        <button class="btn" onclick={retryStats}><RotateCw size={16} />Retry</button>
      </div>
    {/if}
    <!-- Old numbers are dimmed while disconnected, so they never pass for live ones. -->
    <div class={{ stale: !live }}>
      <div class="stats">
        <StatCard label="CPU" icon={Cpu} value={show(stats.cpuHistory.at(-1), formatPercent)} detail={cpuDetail} history={stats.cpuHistory} max={100} format={formatPercent} interval={config.dashboard.updateSeconds} />
        <StatCard label="Memory" icon={MemoryStick} value={show(memoryPercent, formatPercent)} detail={stats.memory ? `${formatBytes(stats.memory.used)} of ${formatBytes(stats.memory.total)}` : ''} percent={memoryPercent} />
        {#each stats.gpus as gpu, i (gpu.id)}
          <StatCard wide={isAlone(i)} label={stats.gpus.length > 1 ? `GPU ${gpu.name}` : 'GPU'} title={gpu.name} icon={Gpu} value={show(gpu.history.at(-1), formatPercent)} detail={gpuDetail(gpu)} history={gpu.history} max={100} format={formatPercent} interval={config.dashboard.updateSeconds} />
        {/each}
        <NetworkCard name={stats.network} down={stats.downHistory} up={stats.upHistory} {rows} interval={config.dashboard.updateSeconds} />
      </div>
      {#if stats.disks.length}
        <h2>Disks</h2>
        <div class="disks">
          {#each stats.disks as disk (disk.id)}
            <DiskCard {disk} />
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  <h2>Apps</h2>
  <div class="apps">
    {#each store.apps as app (app.id)}
      <AppTile {app} online={isOnline(app)} onopen={() => openApp(app)} onedit={() => (dialog = { app })} />
    {/each}
    <button class="add" onclick={() => (dialog = { app: null })}><Plus size={18} />Add app</button>
  </div>
</div>

{#if dialog}
  <AppDialog app={dialog.app} onsave={save} onremove={remove} onclose={() => (dialog = null)} />
{/if}

<style>
  .page { flex: 1; min-height: 0; padding: 20px; overflow-y: auto; }
  .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 12px; }
  .disks { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
  h2 { margin: 26px 0 12px; }
  .stale { opacity: 0.45; }
  .setup, .problem { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 14px 16px; }
  .setup h2 { margin: 0 0 4px; }
  .problem { margin-bottom: 12px; border-color: var(--critical); }
  .problem .btn { flex: none; }
  .apps { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
  .add {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 76px;
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius);
    background: transparent;
    color: var(--text-dim);
    transition: background var(--fast), color var(--fast);
  }
  .add:hover { background: var(--surface); color: var(--text); }
</style>
