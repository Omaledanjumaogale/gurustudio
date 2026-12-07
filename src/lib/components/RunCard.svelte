<script lang="ts">
  import Artwork from './Artwork.svelte';
  import Glyph from './Glyph.svelte';
  import type { Run } from '$lib/types';
  import { timeAgo } from '$lib/utils/format';

  let { run, onopen, compact = false }: { run: Run; onopen: (run: Run) => void; compact?: boolean } = $props();

  const ratio = $derived(run.aspect.replace(':', '/') || '16/9');
  const kindLabel = $derived(run.kind === 'video' ? 'FILM' : run.kind === 'image' ? 'STILL' : run.kind === 'audio' ? 'AUDIO' : run.kind === 'bundle' ? 'SHEET' : 'TEXT');
</script>

<article class="run-card" class:compact>
  <button class="thumb" onclick={() => onopen(run)} aria-label={`Open ${run.title}`} style={`aspect-ratio:${ratio}`}>
    <Artwork {run} alt={run.title} />
    <span class="shade"></span>
    <span class="kind">{kindLabel}</span>
    {#if run.status === 'rendering' || run.status === 'queued'}
      <span class="progress-overlay">
        <span class="progress-label">{run.status === 'queued' ? 'In queue' : `${run.progress}%`}</span>
        <span class="bar"><i style={`width:${run.progress}%`}></i></span>
      </span>
    {:else if run.status === 'failed'}
      <span class="state failed"><Glyph name="warning" size={13} /> Failed</span>
    {:else}
      <span class="play"><Glyph name={run.kind === 'audio' ? 'play' : 'circlePlay'} size={run.kind === 'audio' ? 18 : 26} /></span>
    {/if}
    {#if run.favorite}<span class="fav"><Glyph name="heart" size={13} /></span>{/if}
  </button>
  <div class="body">
    <div class="copy">
      <h3>{run.title}</h3>
      {#if !compact}<p>{run.modelLabel} · {run.resolution} · {run.duration}s</p>{/if}
    </div>
    <span class="time">{run.status === 'rendering' ? 'rendering' : timeAgo(run.createdAt)}</span>
  </div>
</article>

<style>
  .run-card { min-width: 0; }
  .thumb { position: relative; display: block; width: 100%; padding: 0; border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; background: #141417; isolation: isolate; }
  .thumb :global(img) { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .7s cubic-bezier(.2,.7,.2,1); }
  .thumb:hover :global(img) { transform: scale(1.035); }
  .shade { position: absolute; inset: 0; z-index: 1; background: linear-gradient(180deg, rgba(0,0,0,.28), transparent 24%, transparent 60%, rgba(0,0,0,.55)); pointer-events: none; }
  .kind { position: absolute; z-index: 2; top: .5rem; left: .5rem; font-size: var(--fs-2xs); letter-spacing: .13em; color: var(--text-primary); background: rgba(5,5,7,.55); border: 1px solid var(--border); padding: .2rem .32rem; border-radius: var(--r-xs); backdrop-filter: blur(6px); }
  .play { position: absolute; z-index: 2; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: var(--scrim); border: 1px solid var(--border-strong); color: var(--text-primary); backdrop-filter: blur(8px); opacity: 0; transition: opacity .2s ease, background .2s ease; }
  .thumb:hover .play, .thumb:focus-visible .play { opacity: 1; background: rgba(52,211,153,.9); color: #04120c; border-color: transparent; }
  .fav { position: absolute; z-index: 2; right: .5rem; top: .5rem; width: 24px; height: 24px; border-radius: 50%; background: rgba(5,5,7,.55); color: #ff8caa; display: grid; place-items: center; backdrop-filter: blur(6px); }
  .progress-overlay { position: absolute; z-index: 2; inset: auto .55rem .55rem; display: flex; flex-direction: column; gap: .3rem; }
  .progress-label { font-size: var(--fs-xs); color: var(--text-primary); letter-spacing: .07em; text-transform: uppercase; }
  .bar { height: 3px; background: var(--border-strong); border-radius: 999px; overflow: hidden; }
  .bar i { display: block; height: 100%; background: #34d399; border-radius: inherit; transition: width .4s ease; }
  .state.failed { position: absolute; z-index: 2; bottom: .55rem; left: .55rem; display: flex; gap: .25rem; align-items: center; font-size: var(--fs-xs); color: #fb923c; background: rgba(5,5,7,.6); padding: .2rem .35rem; border-radius: var(--r-xs); }
  .body { display: flex; align-items: flex-start; gap: .5rem; padding: .55rem .1rem 0; }
  .copy { flex: 1; min-width: 0; }
  h3 { margin: 0; font-size: var(--fs-xs); font-weight: 600; letter-spacing: -.012em; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  p { margin: .22rem 0 0; font-size: var(--fs-sm); color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .time { flex: none; margin-top: .12rem; font-size: var(--fs-xs); color: var(--text-faint); white-space: nowrap; }
  .compact h3 { font-size: var(--fs-base); }
</style>
