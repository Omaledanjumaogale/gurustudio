<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import { MODEL_CATALOG, MODEL_COUNT, MODEL_ROUTE_TOTAL, expandRoutes } from '$lib/data/models';
  import { getStudio } from '$lib/data/studios';
  import { formatNumber } from '$lib/utils/format';
  import { seedFrom } from '$lib/utils/random';
  import type { Model } from '$lib/types';
  import Glyph from '$lib/components/Glyph.svelte';

  const providerList = Array.from(new Set(MODEL_CATALOG.map((model) => model.provider))).sort();
  const accents = ['#34d399', 'var(--color-sky)', '#f4c76b', '#ff8caa', 'var(--color-violet)', '#6fe3c1', '#f97316'];
  let query = $state('');
  let provider = $state('all');
  let modality = $state('all');
  let speed = $state('all');
  let openOnly = $state(false);
  let showAll = $state(false);
  let selected = $state<Model | null>(null);

  const filtered = $derived(MODEL_CATALOG.filter((model) => {
    if (provider !== 'all' && model.provider !== provider) return false;
    if (modality !== 'all' && !model.modalities.includes(modality as Model['modalities'][number])) return false;
    if (speed !== 'all' && model.speed !== speed) return false;
    if (openOnly && !model.open) return false;
    const text = `${model.name} ${model.family} ${model.provider} ${model.description} ${model.modes.join(' ')} ${model.license}`.toLowerCase();
    return !query.trim() || text.includes(query.trim().toLowerCase());
  }));
  const displayed = $derived(showAll ? filtered : filtered.slice(0, 30));
  const routes = $derived(selected ? expandRoutes(selected) : []);

  function accent(model: Model): string { return accents[seedFrom(model.family) % accents.length]; }
  function routeTotal(): number { return filtered.reduce((sum, model) => sum + model.routeCount, 0); }
  function openModel(model: Model): void { selected = model; }
  function close(): void { selected = null; }
  function footerStudio(model: Model) { return getStudio(model.studios[0]) ?? null; }
  function copyId(): void {
    if (!selected) return;
    void navigator.clipboard?.writeText(selected.id);
    studio.toast(`Copied ${selected.id}`, 'success');
  }
  function reset(): void { query = ''; provider = 'all'; modality = 'all'; speed = 'all'; openOnly = false; showAll = false; }
</script>

<svelte:head><title>Model catalog — GuruStudio</title></svelte:head>

<div class="page models-page">
  <header class="page-head">
    <div><p class="eyebrow">Workspace / Models</p><h1 class="display">One catalog.<br /><em>Every route.</em></h1><p>The agent chooses the best model per shot, then falls back automatically if a provider stalls. Browse the full inventory and inspect every route.</p></div>
    <div class="catalog-stat"><div class="big">{formatNumber(MODEL_ROUTE_TOTAL)}</div><div class="caption">routes · {MODEL_COUNT} models</div><div class="stat-line"><span>{MODEL_CATALOG.filter((model) => model.open).length} open</span><span>{providerList.length} providers</span><span>12 per model</span></div></div>
  </header>

  <div class="filter-bar">
    <label class="search"><Glyph name="search" size={14} /><input bind:value={query} placeholder="Search models, providers, licences…" /></label>
    <select bind:value={provider} aria-label="Provider"><option value="all">All providers</option>{#each providerList as item}<option value={item}>{item}</option>{/each}</select>
    <select bind:value={modality} aria-label="Modality"><option value="all">All modalities</option><option value="video">Video</option><option value="image">Image</option><option value="audio">Audio</option><option value="voice">Voice</option><option value="editing">Editing</option><option value="text">Text</option></select>
    <select bind:value={speed} aria-label="Speed"><option value="all">Any speed</option><option value="turbo">Turbo</option><option value="balanced">Balanced</option><option value="quality">Quality</option></select>
    <button class="open-toggle" class:on={openOnly} onclick={() => openOnly = !openOnly}><Glyph name="globe" size={12} /> Open weights</button>
    <button class="reset" onclick={reset}><Glyph name="refresh" size={12} /> Reset</button>
  </div>

  <div class="result-line"><span>{filtered.length} models · {formatNumber(routeTotal())} routes</span>{#if filtered.length > 30 && !showAll}<span class="hint">Showing the first 30</span>{/if}</div>

  <div class="model-grid">
    {#each displayed as model (model.id)}
      <button class="model-card" onclick={() => openModel(model)} style={`--accent:${accent(model)}`}>
        <div class="model-top"><span class="model-mark">{model.family.slice(0, 3).toUpperCase()}</span><div class="badges">{#if model.badge}<span class="badge hot">{model.badge}</span>{/if}{#if model.open}<span class="badge">OPEN</span>{/if}<span class="badge speed">{model.speed}</span></div></div>
        <h2>{model.name}</h2><p class="provider">{model.provider} · {model.license}</p>
        <p class="desc">{model.description}</p>
        <div class="mods">{#each model.modalities as item}<span>{item}</span>{/each}</div>
        <div class="model-foot"><span><Glyph name="layers" size={11} /> {model.routeCount} routes</span><span>{model.durations.filter((value) => value > 0).slice(0, 2).join('/')}s</span><strong>{model.cost < 30 ? `${model.cost} cr` : `${model.cost}+ cr`}</strong></div>
      </button>
    {/each}
  </div>

  {#if filtered.length > 30 && !showAll}<div class="show-all"><button class="btn btn-ghost" onclick={() => showAll = true}>Show all {filtered.length} models <Glyph name="arrowDown" size={14} /></button></div>{/if}
  {#if !filtered.length}<div class="empty"><Glyph name="search" size={24} /><h2>No route matches</h2><p>Loosen a filter or search for a modality instead.</p><button class="btn btn-ghost" onclick={reset}>Reset filters</button></div>{/if}
</div>

{#if selected}
  <div class="drawer-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div class="drawer" role="dialog" aria-modal="true" aria-labelledby="model-title">
      <div class="drawer-head"><div class="model-mark" style={`--accent:${accent(selected)}`}>{selected.family.slice(0, 3).toUpperCase()}</div><button class="close" onclick={close} aria-label="Close"><Glyph name="close" size={16} /></button></div>
      <div class="drawer-title"><p class="eyebrow">{selected.provider} / {selected.family}</p><h2 id="model-title" class="display">{selected.name}</h2><p>{selected.description}</p></div>
      <div class="drawer-stats"><div><span>Routes</span><strong>{selected.routeCount}</strong></div><div><span>Base cost</span><strong>{selected.cost}</strong></div><div><span>Speed</span><strong>{selected.speed}</strong></div><div><span>Audio</span><strong>{selected.audio ? 'native' : 'no'}</strong></div></div>
      <div class="drawer-section"><p class="micro">Modes</p><div class="chips">{#each selected.modes as item}<span>{item}</span>{/each}</div></div>
      <div class="drawer-section"><p class="micro">Resolution</p><div class="chips">{#each selected.resolutions as item}<span>{item}</span>{/each}</div></div>
      <div class="drawer-section"><p class="micro">Route table</p><div class="route-table">{#each routes as route (route.id)}<div class="route"><div><strong>{route.mode}</strong><span>{route.aspect} · {route.resolution} · {route.duration ? `${route.duration}s` : 'still'}</span></div><span class="route-credits">{route.credits} cr</span><span class="route-audio">{route.audio ? 'A+V' : '—'}</span></div>{/each}</div></div>
      <div class="drawer-foot"><button class="btn btn-ghost" onclick={copyId}><Glyph name="copy" size={13} /> Copy ID</button>{#if footerStudio(selected)}<a class="btn btn-acid" href={`/app/studio/${footerStudio(selected)?.slug}`} onclick={close}>Open in {footerStudio(selected)?.shortName} <Glyph name="arrowUpRight" size={13} /></a>{/if}</div>
      <p class="license"><Glyph name="admin" size={11} /> {selected.license}</p>
    </div>
  </div>
{/if}

<style>
  .page-head { display: grid; grid-template-columns: 1.3fr .7fr; gap: 1.5rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.75rem, 3.2vw, 2.25rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 62ch; margin: 0; }
  .catalog-stat { text-align: right; } .catalog-stat .big { font-size: clamp(1.65rem, 3vw, 2.2rem); line-height: .9; letter-spacing: -.06em; font-weight: 620; color: var(--acid-text); } .catalog-stat .caption { font-size: var(--fs-xs); color: var(--text-muted); margin-top: .2rem; } .stat-line { display: flex; gap: .6rem; justify-content: flex-end; margin-top: .4rem; font-size: var(--fs-base); color: var(--text-faint); }
  .filter-bar { display: flex; gap: .3rem; align-items: center; flex-wrap: wrap; margin: .9rem 0 .45rem; }
  .search { display: flex; align-items: center; gap: .3rem; border: 1px solid var(--border); border-radius: 999px; padding: .25rem .55rem; color: var(--text-faint); flex: 1; min-width: 180px; max-width: 340px; } .search input { background: none; border: 0; outline: 0; color: var(--text-secondary); font-size: var(--fs-xs); width: 100%; }
  .filter-bar select { border: 1px solid var(--border); background: var(--color-panel); color: var(--text-secondary); border-radius: 999px; font-size: var(--fs-xs); padding: .25rem .45rem; }
  .open-toggle, .reset { display: inline-flex; align-items: center; gap: .2rem; border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-muted); font-size: var(--fs-xs); padding: .25rem .45rem; } .open-toggle.on { color: var(--acid-text); border-color: rgba(52,211,153,.3); } .reset { color: var(--text-faint); }
  .result-line { display: flex; justify-content: space-between; font-size: var(--fs-2xs); color: var(--text-faint); margin-bottom: .5rem; } .hint { color: #3f3e3a; }
  .model-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; }
  .model-card { text-align: left; border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .6rem; color: inherit; display: flex; flex-direction: column; } .model-card:hover { border-color: color-mix(in srgb, var(--accent) 30%, transparent); background: var(--surface); }
  .model-top { display: flex; justify-content: space-between; align-items: flex-start; gap: .3rem; } .model-mark { width: 30px; height: 30px; border-radius: var(--r-xs); display: grid; place-items: center; background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); font-size: var(--fs-xs); letter-spacing: .04em; }
  .badges { display: flex; gap: .18rem; flex-wrap: wrap; justify-content: flex-end; } .badge { font-size: var(--fs-2xs); letter-spacing: .06em; text-transform: uppercase; border: 1px solid var(--border); border-radius: var(--r-xs); padding: .08rem .2rem; color: var(--text-muted); } .badge.hot { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 30%, transparent); } .badge.speed { color: var(--text-faint); }
  .model-card h2 { font-size: var(--fs-xs); font-weight: 620; margin: .4rem 0 .1rem; } .provider { font-size: var(--fs-base); color: var(--text-faint); margin: 0; }
  .desc { font-size: var(--fs-xs); line-height: 1.5; color: var(--text-muted); margin: .35rem 0; min-height: 3em; display: -webkit-box; line-clamp: 3; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .mods { display: flex; gap: .18rem; flex-wrap: wrap; } .mods span { font-size: var(--fs-base); color: var(--text-muted); border: 1px solid var(--border); border-radius: 999px; padding: .06rem .25rem; }
  .model-foot { display: flex; align-items: center; gap: .4rem; border-top: 1px solid var(--surface); margin-top: .45rem; padding-top: .35rem; font-size: var(--fs-xs); color: var(--text-faint); } .model-foot span { display: inline-flex; align-items: center; gap: .12rem; } .model-foot strong { margin-left: auto; color: var(--text-secondary); font-weight: 600; }
  .show-all { display: flex; justify-content: center; margin: 1rem 0; }
  .empty { display: flex; flex-direction: column; align-items: center; text-align: center; border: 1px dashed var(--border); border-radius: var(--r-sm); padding: 2.6rem 1rem; } .empty h2 { font-family: var(--font-display); font-weight: 500; font-size: var(--fs-3xl); margin: .5rem 0 .2rem; } .empty p { color: var(--text-muted); font-size: var(--fs-2xs); margin: 0 0 .8rem; }
  .drawer-backdrop { position: fixed; inset: 0; z-index: 90; background: rgba(0,0,0,.62); backdrop-filter: blur(5px); display: flex; justify-content: flex-end; }
  .drawer { width: min(420px, 100%); height: 100%; overflow-y: auto; background: #0d0d11; border-left: 1px solid var(--border); padding: .9rem; }
  .drawer-head { display: flex; justify-content: space-between; align-items: flex-start; } .close { border: 0; background: none; color: var(--text-muted); }
  .drawer-title h2 { font-size: var(--fs-4xl); margin: .25rem 0 .2rem; line-height: 1; } .drawer-title p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.55; margin: 0; }
  .drawer-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: .3rem; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); margin: .7rem 0; padding: .5rem 0; } .drawer-stats div { display: flex; flex-direction: column; gap: .1rem; } .drawer-stats span { font-size: var(--fs-base); color: var(--text-faint); } .drawer-stats strong { font-size: var(--fs-sm); font-weight: 600; text-transform: capitalize; }
  .drawer-section { margin-bottom: .6rem; } .chips { display: flex; flex-wrap: wrap; gap: .18rem; margin-top: .25rem; } .chips span { font-size: var(--fs-base); color: var(--text-secondary); border: 1px solid var(--border); border-radius: 999px; padding: .1rem .3rem; }
  .route-table { border: 1px solid var(--border); border-radius: var(--r-xs); overflow: hidden; margin-top: .25rem; } .route { display: grid; grid-template-columns: 1fr auto auto; gap: .3rem; align-items: center; padding: .3rem .4rem; border-bottom: 1px solid var(--surface); } .route:last-child { border: 0; } .route strong { display: block; font-size: var(--fs-2xs); font-weight: 580; } .route div span { font-size: var(--fs-base); color: var(--text-faint); } .route-credits { font-size: var(--fs-xs); color: var(--text-secondary); } .route-audio { font-size: var(--fs-2xs); color: var(--acid-text); width: 25px; text-align: right; }
  .drawer-foot { display: flex; gap: .3rem; margin-top: .7rem; } .drawer-foot .btn:last-child { flex: 1; }
  .license { display: flex; gap: .2rem; align-items: center; font-size: var(--fs-xs); color: var(--text-faint); margin: .5rem 0 0; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .catalog-stat { text-align: left; } .stat-line { justify-content: flex-start; } .model-grid { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 660px) { .model-grid { grid-template-columns: 1fr; } }
</style>
