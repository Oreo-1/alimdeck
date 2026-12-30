<script>
  let { title, subtitle = '', children } = $props();
</script>

<header>
  <h1>{title}</h1>
  {#if subtitle}<span class="subtitle">{subtitle}</span>{/if}
  <div class="actions">{@render children?.()}</div>
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: none;
    height: 56px;
    padding: 0 20px;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }
  h1 { font-size: 17px; font-weight: 600; }
  .subtitle { overflow: hidden; text-overflow: ellipsis; color: var(--text-dim); }
  .actions { display: flex; align-items: center; gap: 10px; margin-left: auto; }
</style>
