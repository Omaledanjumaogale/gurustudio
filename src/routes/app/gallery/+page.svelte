<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import { getStudio } from '$lib/data/studios';
  import { timeAgo } from '$lib/utils/format';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import type { OutputKind, Run } from '$lib/types';
  import Artwork from '$lib/components/Artwork.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import RunViewer from '$lib/components/RunViewer.svelte';

  type KindFilter = 'all' | OutputKind;
  let kind = $state<KindFilter>('all');
  let favorites = $state(false);
  let search = $state('');
  let sort = $state<'new' | 'old'>('new');
  let selected = $state<Run | null>(null);

  const kinds: Array<{ id: KindFilter; label: string }> = [
    { id: 'all', label: 'Everything' }, { id: 'video', label: 'Video' }, { id: 'image', label: 'Images' },
    { id: 'audio', label: 'Audio' }, { id: 'text', label: 'Copy' }, { id: 'bundle', label: 'Bundles' }
  ];

  const visible = $derived(studio.runs.filter((run) => {
    if (kind !== 'all' && run.kind !== kind) return false;
    if (favorites && !run.favorite) return false;
    const query = search.trim().toLowerCase();
    return !query || `${run.title} ${run.prompt} ${run.studio} ${run.modelLabel}`.toLowerCase().includes(query);
  }).sort((a, b) => sort === 'new' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));

  function specFor(run: Run): ArtworkSpec {
    return { seed: run.seed, studio: run.studio, title: run.title, prompt: run.prompt, accent: run.accent, aspect: run.aspect, kind: run.modelLabel, label: `GURU / ${getStudio(run.studio)?.shortName.toUpperCase() ?? 'FRAME'}` } as ArtworkSpec;
  }

  function ratio(run: Run): string {
    return run.aspect === '9:16' ? '9 / 16' : run.aspect === '1:1' ? '1 / 1' : run.aspect === '4:5' ? '4 / 5' : run.aspect === '4:3' ? '4 / 3' : '16 / 9';
  }

  function toggleFavorite(run: Run, event: MouseEvent): void {
    event.stopPropagation();
    studio.toggleFavorite(run.id);
  }
</script>

<svelte:head><title>Gallery — GuruStudio</title></svelte:head>

<div class="page gallery-page">
  <header class="page-head">
    <div><p class="eyebrow">Workspace / Gallery</p><h1 class="display">Everything<br /><em>you made.</em></h1><p>Frames, films, voices and scores — every render stays here, searchable and ready to download on a paid plan.</p></div>
    <div class="head-side"><div class="gallery-stat"><strong>{studio.runs.filter((run) => run.status === 'complete').length}</strong><span>finished renders</span></div><div class="gallery-stat"><strong>{studio.runs.filter((run) => run.favorite).length}</strong><span>favourites</span></div></div>
  </header>

  <div class="toolbar">
    <div class="filter-row">{#each kinds as item}<button class:on={kind === item.id} onclick={() => kind = item.id}>{item.label}</button>{/each}<button class:fav={favorites} onclick={() => favorites = !favorites}><Glyph name="heart" size={11} /> Favourites</button></div>
    <div class="tool-right"><label class="search"><Glyph name="search" size={13} /><input bind:value={search} placeholder="Search the gallery" /></label><select bind:value={sort} aria-label="Sort gallery"><option value="new">Newest first</option><option value="old">Oldest first</option></select></div>
  </div>

  {#if visible.length}
    <div class="gallery-grid">
      {#each visible as run, index (run.id)}
        <article class="tile" class:wide={index % 7 === 0 && kind === 'all'} style={`--span:${run.aspect === '9:16' ? 0.72 : 1}`}>
          <div class="tile-btn">
            <button class="art-btn" onclick={() => selected = run} aria-label={`Open ${run.title}`}>
              <div class="tile-art" style={`aspect-ratio:${ratio(run)}`}><Artwork {run} spec={specFor(run)} alt={run.title} />
                {#if run.status !== 'complete'}<span class="status-overlay">{run.status === 'rendering' ? `${run.progress}%` : run.status}</span>{/if}
                {#if run.kind === 'audio'}<span class="audio-orb"><Glyph name="audioWave" size={18} /></span>{/if}
                {#if run.kind === 'video'}<span class="play-orb"><Glyph name="play" size={15} /></span>{/if}
                <span class="kind-tag">{run.kind}{#if run.duration && run.kind !== 'image'} · {run.duration}s{/if}</span>
              </div>
            </button>
            <div class="tile-body"><div class="tile-top"><button class="title-btn" onclick={() => selected = run}><h2>{run.title}</h2></button><button class="heart" class:on={run.favorite} onclick={(event) => toggleFavorite(run, event)} aria-label="Toggle favourite"><Glyph name="heart" size={13} /></button></div><div class="tile-meta"><span>{getStudio(run.studio)?.shortName}</span><span>{run.modelLabel}</span><span>{timeAgo(run.createdAt)}</span></div></div>
          </div>
        </article>
      {/each}
    </div>
  {:else}
    <div class="empty"><Glyph name="gallery" size={25} /><h2>Nothing in this view</h2><p>{favorites ? 'Favourite a render and it will appear here.' : 'Choose another filter, or generate something new in a studio.'}</p><a class="btn btn-acid" href="/app/studio/cinema"><Glyph name="sparkles" size={14} /> Open a studio</a></div>
  {/if}
</div>

{#if selected}<RunViewer run={selected} onclose={() => selected = null} />{/if}

<style>
  .page-head { display: grid; grid-template-columns: 1.2fr .8fr; gap: 1.5rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.75rem, 3.2vw, 2.25rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 62ch; margin: 0; }
  .head-side { display: flex; gap: 1.3rem; justify-content: flex-end; } .gallery-stat { text-align: right; } .gallery-stat strong { display: block; font-size: var(--fs-3xl); font-weight: 620; letter-spacing: -.04em; } .gallery-stat span { font-size: var(--fs-2xs); color: var(--text-faint); }
  .toolbar { display: flex; justify-content: space-between; align-items: center; gap: .7rem; flex-wrap: wrap; margin: .9rem 0 .7rem; }
  .filter-row { display: flex; gap: .2rem; flex-wrap: wrap; }
  .filter-row button { display: inline-flex; align-items: center; gap: .2rem; border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-muted); font-size: var(--fs-xs); padding: .24rem .48rem; }
  .filter-row button.on, .filter-row button.fav { color: var(--acid-text); border-color: rgba(52,211,153,.3); background: rgba(52,211,153,.04); }
  .tool-right { display: flex; gap: .3rem; align-items: center; }
  .search { display: flex; align-items: center; gap: .3rem; border: 1px solid var(--border); border-radius: 999px; padding: .22rem .5rem; color: var(--text-faint); }
  .search input { background: none; border: 0; outline: 0; color: var(--text-secondary); font-size: var(--fs-xs); width: 140px; }
  .tool-right select { border: 1px solid var(--border); background: var(--color-panel); color: var(--text-secondary); border-radius: 999px; font-size: var(--fs-xs); padding: .22rem .4rem; }
  .gallery-grid { columns: 3 240px; column-gap: .55rem; }
  .tile { break-inside: avoid; margin-bottom: .55rem; } .tile-btn { display: block; width: 100%; text-align: left; } .art-btn, .title-btn { display: block; width: 100%; text-align: left; border: 0; padding: 0; background: none; color: inherit; }
  .tile-art { position: relative; border: 1px solid var(--border); border-radius: var(--r-sm); overflow: hidden; background: var(--color-panel); }
  .tile-art :global(img) { width: 100%; height: 100%; object-fit: cover; transition: transform .45s ease; } .tile:hover .tile-art :global(img) { transform: scale(1.04); }
  .tile-body { padding: .4rem .15rem .1rem; } .tile-top { display: flex; justify-content: space-between; gap: .3rem; align-items: flex-start; }
  .tile-body h2 { font-family: var(--font-display); font-size: var(--fs-md); font-weight: 500; margin: 0; line-height: 1.1; }
  .heart { border: 0; background: none; color: #4f4d49; padding: .05rem; } .heart.on { color: #ff8caa; }
  .tile-meta { display: flex; gap: .35rem; margin-top: .18rem; font-size: var(--fs-xs); color: var(--text-faint); } .tile-meta span:not(:last-child)::after { content: '·'; margin-left: .35rem; color: #3a3935; }
  .status-overlay, .kind-tag { position: absolute; font-size: var(--fs-base); text-transform: uppercase; letter-spacing: .07em; border-radius: var(--r-xs); padding: .12rem .24rem; background: rgba(5,5,7,.64); color: var(--text-primary); backdrop-filter: blur(6px); }
  .status-overlay { top: .35rem; right: .35rem; color: var(--acid-text); } .kind-tag { bottom: .35rem; left: .35rem; }
  .play-orb, .audio-orb { position: absolute; inset: 0; margin: auto; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: rgba(5,5,7,.55); border: 1px solid var(--border-strong); color: var(--text-primary); backdrop-filter: blur(5px); }
  .audio-orb { color: var(--color-violet); border-color: rgba(184,161,255,.35); }
  .empty { display: flex; flex-direction: column; align-items: center; text-align: center; border: 1px dashed var(--border); border-radius: var(--r-sm); padding: 3rem 1rem; } .empty :global(svg) { color: var(--acid-text); } .empty h2 { font-family: var(--font-display); font-weight: 500; font-size: var(--fs-3xl); margin: .5rem 0 .2rem; } .empty p { color: var(--text-muted); font-size: var(--fs-2xs); margin: 0 0 .8rem; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .head-side { justify-content: flex-start; } .gallery-grid { columns: 2 220px; } }
  @media (max-width: 560px) { .gallery-grid { columns: 1; } .gallery-stat { text-align: left; } }
</style>
