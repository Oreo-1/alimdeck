<script>
  /** How full something is, 0-100. Colour follows the level; StatCard prints the level as text. */
  let { label, percent, level = 'normal' } = $props();
</script>

<div
  class="meter {level}"
  role="meter"
  aria-label={label}
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={Math.round(percent)}
>
  <div class="fill" style:width="{percent}%"></div>
</div>

<style>
  .meter {
    --fill: var(--accent);
    height: 8px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--fill) 22%, var(--surface));
    overflow: hidden;
  }
  .meter.high { --fill: var(--warning); }
  .meter.critical { --fill: var(--critical); }
  .fill { height: 100%; border-radius: 4px; background: var(--fill); transition: width var(--medium); }
</style>
