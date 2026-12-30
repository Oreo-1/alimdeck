<script>
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

  /** First line of a dashboard card. `level` comes from levelOf(); `title` is the tooltip. */
  let { label, title, icon: Icon, level = 'normal' } = $props();
</script>

<div class="top">
  <Icon size={16} />
  <span class="label" {title}>{label}</span>
  {#if level !== 'normal'}
    <span class="level {level}"><TriangleAlert size={13} />{level === 'high' ? 'High' : 'Critical'}</span>
  {/if}
</div>

<style>
  .top { display: flex; align-items: center; gap: 7px; color: var(--text-dim); }
  .top > :global(svg) { flex: none; } /* long names shrink, not the icon */
  .label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .level { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; font-size: 12px; }
  .level.high { color: var(--warning); }
  .level.critical { color: var(--critical); }
</style>
