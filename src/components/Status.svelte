<script>
  /** tone: 'good' | 'busy' | 'bad' | 'off' */
  let { tone = 'off', label } = $props();
</script>

<span class="status"><span class="dot {tone}"></span>{label}</span>

<style>
  .status { display: inline-flex; align-items: center; gap: 7px; color: var(--text-dim); font-size: 13px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; border: 2px solid var(--border-strong); }
  .dot.good { border-color: var(--good); background: var(--good); }
  .dot.bad { border-color: var(--critical); background: var(--critical); }
  .dot.busy { border-color: var(--accent); animation: pulse 1.2s ease-in-out infinite alternate; }
  @keyframes pulse { to { opacity: 0.3; } }
</style>
