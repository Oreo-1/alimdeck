<script>
  import CaseSensitive from '@lucide/svelte/icons/case-sensitive';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronUp from '@lucide/svelte/icons/chevron-up';
  import X from '@lucide/svelte/icons/x';
  import { onMount } from 'svelte';
  import config from '../../app.config.js';

  /** `search` is the xterm.js add-on of `term`. */
  let { term, search, isVisible, onclose } = $props();

  const MAX_COUNT = 1000; // the add-on stops counting there
  const color = config.terminal.searchMatchColor;
  // The current match is selected, so it has the selection's colours.
  const decorations = { matchBackground: color, matchOverviewRuler: color, activeMatchColorOverviewRuler: color };

  let input;
  let text = $state('');
  let caseSensitive = $state(false);
  let results = $state.raw({ resultIndex: -1, resultCount: 0 });

  let summary = $derived.by(() => {
    const { resultIndex, resultCount } = results;
    if (!text) return '';
    if (!resultCount) return 'No matches';
    const count = resultCount >= MAX_COUNT ? `${MAX_COUNT}+` : resultCount;
    return resultIndex === -1 ? `${count} matches` : `${resultIndex + 1} of ${count}`;
  });

  const options = () => ({ caseSensitive, decorations });
  const older = () => search.findPrevious(text, options());
  const newer = () => search.findNext(text, options());

  /** After a change of what is searched for: starts at the newest output. */
  function restart() {
    term.clearSelection();
    older();
  }

  function toggleCase() {
    caseSensitive = !caseSensitive;
    restart();
  }

  function onkeydown(event) {
    if (event.isComposing) return;
    if (event.key === 'Escape') onclose();
    else if (event.key === 'Enter' && event.target === input) event.shiftKey ? newer() : older();
    else return;
    event.preventDefault();
  }

  export function focus() {
    input.focus();
    input.select();
  }

  onMount(() => {
    const listener = search.onDidChangeResults((value) => (results = value));
    // Start with the selected word, if there is one.
    const selected = term.getSelection();
    if (selected.trim() && selected.length <= 200 && !selected.includes('\n')) {
      text = selected;
      older();
    }
    return () => {
      listener.dispose();
      search.clearDecorations();
    };
  });

  $effect(() => {
    if (isVisible) focus();
  });
</script>

<!-- Only catches Enter and Esc from the controls inside. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="search" role="search" aria-label="Search this terminal" {onkeydown}>
  <input bind:this={input} bind:value={text} oninput={restart} placeholder="Search" aria-label="Search" autocomplete="off" spellcheck="false" />
  <span class="summary" role="status">{summary}</span>
  <button class="icon-btn" aria-label="Match case" title="Match case" aria-pressed={caseSensitive} onclick={toggleCase}><CaseSensitive size={18} /></button>
  <button class="icon-btn" aria-label="Older match" title="Older match (Enter)" disabled={!results.resultCount} onclick={older}><ChevronUp size={18} /></button>
  <button class="icon-btn" aria-label="Newer match" title="Newer match (Shift+Enter)" disabled={!results.resultCount} onclick={newer}><ChevronDown size={18} /></button>
  <button class="icon-btn" aria-label="Close search" title="Close (Esc)" onclick={onclose}><X size={18} /></button>
</div>

<style>
  /* Lies over the output. Taking space from it would resize the terminal and make programs redraw. */
  .search {
    position: absolute;
    top: 8px;
    right: 20px;
    z-index: 20; /* above the layers of xterm.js */
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.4);
  }
  input { width: 200px; height: 30px; padding: 0 8px; border: 0; border-radius: var(--radius); background: var(--bg); }
  input:focus { outline: 2px solid var(--accent); outline-offset: -1px; }
  .summary { min-width: 92px; padding: 0 8px; color: var(--text-dim); font-size: 13px; text-align: right; white-space: nowrap; }
  .icon-btn { width: 30px; height: 30px; }
  .icon-btn[aria-pressed='true'] { background: var(--accent-soft); color: var(--accent-hover); }
</style>
