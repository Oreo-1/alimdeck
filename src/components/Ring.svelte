<script>
  /** Meter as a circle, 0-100, with its content in the middle. As tall as its container. Colour follows the level. */
  let { label, percent, level = 'normal', children } = $props();
</script>

<div
  class="ring {level}"
  role="meter"
  aria-label={label}
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow={Math.round(percent)}
>
  <!-- pathLength makes the dash length a percentage; the rotation starts it at the top. -->
  <svg viewBox="0 0 72 72" aria-hidden="true">
    <circle class="track" cx="36" cy="36" r="32" />
    <circle class="fill" cx="36" cy="36" r="32" transform="rotate(-90 36 36)" pathLength="100" stroke-dasharray="{percent} 100" />
  </svg>
  <span>{@render children?.()}</span>
</div>

<style>
  .ring { --fill: var(--accent); position: relative; height: 100%; }
  .ring.high { --fill: var(--warning); }
  .ring.critical { --fill: var(--critical); }
  svg { display: block; width: 100%; height: 100%; }
  circle { fill: none; stroke-width: 8; }
  .track { stroke: color-mix(in srgb, var(--fill) 22%, var(--surface)); }
  .fill { stroke: var(--fill); transition: stroke-dasharray var(--medium); }
  span { position: absolute; inset: 0; display: grid; place-items: center; font-size: 20px; font-weight: 600; }
</style>
