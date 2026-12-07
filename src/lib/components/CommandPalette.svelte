<script lang="ts">
  import { goto } from '$app/navigation';
  import { tick } from 'svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import { ALL_NAV } from '$lib/data/nav';
  import Glyph from './Glyph.svelte';

  let query = $state('');
  let inputEl: HTMLInputElement | undefined = $state();
  let active = $state(0);

  const actions = [
    { label: 'Start a new film', href: '/app/studio/cinema', glyph: 'cinema', description: 'Open Cinema Studio' },
    { label: 'Plan shorts from YouTube', href: '/app/studio/clipping', glyph: 'clipping', description: 'Paste a URL and find moments' },
    { label: 'Build a full-body avatar', href: '/app/studio/avatars', glyph: 'avatars', description: 'Upload and export angles' },
    { label: 'Compose a score', href: '/app/studio/music', glyph: 'music', description: 'Original music with a prompt' },
    { label: 'Check the render queue', href: '/app/queue', glyph: 'queue', description: 'Live progress and checkpoints' },
    { label: 'Change plan', href: '/app/billing', glyph: 'billing', description: 'Credits, downloads and usage' }
  ];

  const results = $derived([...actions, ...ALL_NAV]
    .filter((item) => `${item.label} ${item.description ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 9));

  $effect(() => {
    if (studio.commandOpen) {
      query = '';
      active = 0;
      void tick().then(() => inputEl?.focus());
    }
  });

  function close(): void {
    studio.commandOpen = false;
  }

  function go(href: string): void {
    close();
    void goto(href);
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      active = Math.min(results.length - 1, active + 1);
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      active = Math.max(0, active - 1);
    }
    if (event.key === 'Enter' && results[active]) {
      event.preventDefault();
      go(results[active].href);
    }
  }
</script>

{#if studio.commandOpen}
  <div class="backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
      <div class="field-row">
        <Glyph name="search" size={18} />
        <input bind:this={inputEl} bind:value={query} oninput={() => active = 0} onkeydown={onKey} placeholder="Search studios, tools and actions…" aria-label="Search commands" />
        <button class="esc" onclick={close}>ESC</button>
      </div>
      <div class="results">
        <p class="micro">Jump to</p>
        {#each results as item, index (item.href + item.label)}
          <button class="result" class:active={index === active} onclick={() => go(item.href)} onmouseenter={() => active = index}>
            <span class="result-icon"><Glyph name={item.glyph} size={17} /></span>
            <span class="result-copy"><strong>{item.label}</strong>{#if item.description}<span>{item.description}</span>{/if}</span>
            <Glyph name="arrowUpRight" size={14} />
          </button>
        {/each}
        {#if results.length === 0}
          <p class="empty">No route matches “{query}”. Try a studio name.</p>
        {/if}
      </div>
      <div class="foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div>
    </div>
  </div>
{/if}

<style>
  .backdrop { position: fixed; inset: 0; z-index: 100; background: rgba(4,4,6,.7); backdrop-filter: blur(8px); display: flex; align-items: flex-start; justify-content: center; padding: 12vh 1rem 1rem; animation: fade .15s ease; }
  .palette { width: min(620px, 100%); border: 1px solid var(--border); border-radius: var(--r-md); background: rgba(17,17,21,.98); box-shadow: 0 30px 90px rgba(0,0,0,.6); overflow: hidden; }
  .field-row { display: flex; align-items: center; gap: .6rem; padding: .85rem 1rem; border-bottom: 1px solid var(--border); color: var(--text-muted); }
  .field-row input { flex: 1; background: none; border: 0; outline: 0; color: var(--text-primary); font-size: var(--fs-base); }
  .field-row input::placeholder { color: #6b6963; }
  .esc { border: 1px solid var(--border); background: var(--surface); color: #88867f; font-size: var(--fs-xs); letter-spacing: .08em; border-radius: var(--r-xs); padding: .2rem .35rem; }
  .results { padding: .5rem; max-height: 48vh; overflow-y: auto; }
  .results > .micro { padding: .4rem .6rem .35rem; }
  .result { width: 100%; display: flex; align-items: center; gap: .65rem; padding: .55rem .6rem; border: 0; border-radius: var(--r-sm); background: none; text-align: left; color: var(--text-secondary); }
  .result.active { background: rgba(52,211,153,.09); color: var(--text-primary); }
  .result-icon { width: 31px; height: 31px; border-radius: var(--r-sm); border: 1px solid var(--border); display: grid; place-items: center; color: var(--acid-text); background: var(--surface); flex: none; }
  .result-copy { display: flex; flex-direction: column; gap: .15rem; flex: 1; min-width: 0; }
  .result-copy strong { font-size: var(--fs-xs); font-weight: 600; }
  .result-copy span { font-size: var(--fs-base); color: var(--text-muted); }
  .result > :global(svg) { color: var(--text-faint); }
  .empty { padding: 1.4rem .8rem; color: var(--text-muted); font-size: var(--fs-xs); text-align: center; }
  .foot { display: flex; gap: 1rem; padding: .6rem .9rem; border-top: 1px solid var(--border); color: var(--text-faint); font-size: var(--fs-xs); }
  .foot span { display: flex; align-items: center; gap: .25rem; }
  .foot kbd { border: 1px solid var(--border); border-radius: var(--r-xs); padding: .08rem .22rem; color: var(--text-muted); }
  @media (max-width: 640px) { .backdrop { padding-top: 8vh; } .foot { display: none; } }
</style>
