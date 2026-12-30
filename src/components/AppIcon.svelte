<script>
  /** Uploaded image, or the first letter of the name. */
  let { name, icon, size = 48 } = $props();
</script>

<span class="icon" style:width="{size}px" style:height="{size}px" style:font-size="{size * 0.42}px">
  {#if icon}<img src={icon} alt="" />{:else}{[...name.trim()][0]?.toUpperCase() ?? '?'}{/if}
</span>

<style>
  .icon {
    display: grid;
    place-items: center;
    flex: none;
    border-radius: var(--radius);
    background: var(--accent-soft);
    color: var(--accent-hover);
    font-weight: 600;
    overflow: hidden;
  }
  img { width: 100%; height: 100%; object-fit: cover; }
</style>
