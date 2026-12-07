<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import { artworkDataUri } from '$lib/engine/artwork';
  import { specFromRun, renderRunVideo, renderArtworkPng, storyboardToSrt } from '$lib/engine/render';
  import { scoreBlob, speak } from '$lib/engine/audio';
  import { downloadBlob, formatNumber, slugify, timeAgo } from '$lib/utils/format';
  import type { Run } from '$lib/types';
  import Artwork from './Artwork.svelte';
  import Glyph from './Glyph.svelte';

  let { run, onclose }: { run: Run; onclose: () => void } = $props();
  let videoUrl = $state('');
  let audioUrl = $state('');
  let rendering = $state(false);
  let progress = $state(0);
  let error = $state('');
  let copied = $state(false);

  const spec = $derived(specFromRun(run));
  // A real render (Workers AI still) always wins over the procedural preview.
  const art = $derived(run.media?.url ?? artworkDataUri(spec));
  const canDownload = $derived(studio.canDownload());

  onMount(() => {
    if (run.kind === 'audio') {
      if (run.media?.url) {
        // Real TTS render — stream it from KV/R2 through the signed media URL.
        audioUrl = run.media.url;
        return;
      }
      try {
        const blob = scoreBlob({ seed: run.seed, duration: Math.min(run.duration || 20, 30), bpm: run.settings.bpm });
        audioUrl = URL.createObjectURL(blob);
      } catch {
        audioUrl = '';
      }
    }
  });

  onDestroy(() => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  });

  async function playVideo(): Promise<void> {
    if (videoUrl) return;
    rendering = true;
    progress = 0;
    error = '';
    try {
      const blob = await renderRunVideo(run, { duration: Math.min(run.duration || 6, 8), onProgress: (value) => progress = value });
      videoUrl = URL.createObjectURL(blob);
    } catch (err) {
      error = err instanceof Error ? err.message : 'Video rendering failed in this browser.';
    } finally {
      rendering = false;
    }
  }

  function speakPrompt(): void {
    speak(run.prompt, { rate: 0.94 });
  }

  async function download(): Promise<void> {
    if (!studio.gateDownload()) return;
    try {
      if (run.kind === 'image' && run.media?.url) {
        const response = await fetch(run.media.url);
        if (!response.ok) throw new Error('The render has expired. Generate it again to download.');
        const blob = await response.blob();
        const extension = run.media.contentType.includes('png') ? 'png' : run.media.contentType.includes('webp') ? 'webp' : 'jpg';
        downloadBlob(blob, `${slugify(run.title) || 'gurustudio'}-${run.seed}.${extension}`);
      } else if (run.kind === 'image') {
        const blob = await renderArtworkPng(run);
        downloadBlob(blob, `${slugify(run.title) || 'gurustudio'}-${run.seed}.png`);
      } else if (run.kind === 'video') {
        if (!videoUrl) await playVideo();
        if (videoUrl) {
          const link = document.createElement('a');
          link.href = videoUrl;
          link.download = `${slugify(run.title) || 'gurustudio'}-${run.seed}.webm`;
          link.click();
        }
      } else if (audioUrl) {
        const link = document.createElement('a');
        link.href = audioUrl;
        link.download = `${slugify(run.title) || 'gurustudio'}-${run.seed}.wav`;
        link.click();
      } else {
        const text = `${run.title}\n\n${run.prompt}\n\n${run.modelLabel} · ${run.aspect} · ${run.duration}s\nSeed ${run.seed}`;
        downloadBlob(new Blob([text], { type: 'text/plain' }), `${slugify(run.title) || 'gurustudio'}.txt`);
      }
      studio.toast('Download started.', 'success');
    } catch (err) {
      studio.toast(err instanceof Error ? err.message : 'The download could not be prepared.', 'error');
    }
  }

  function copyPrompt(): void {
    void navigator.clipboard?.writeText(run.prompt).then(() => {
      copied = true;
      setTimeout(() => copied = false, 1500);
    });
  }

  function copySrt(): void {
    const plan = { title: run.title, shots: [], logline: '', genre: '', characters: [], directorNotes: '', estimatedCredits: 0, accent: run.accent, seed: run.seed };
    const text = run.prompt.split(/(?<=[.!?])\s+/).map((line, index) => `${index + 1}\n00:00:0${index},000 --> 00:00:0${index + 1},000\n${line}`).join('\n\n');
    void plan;
    downloadBlob(new Blob([text], { type: 'text/plain' }), `${slugify(run.title) || 'captions'}.srt`);
  }
</script>

<div class="backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) onclose(); }}>
  <div class="viewer" role="dialog" aria-modal="true" aria-labelledby="viewer-title">
    <button class="close" onclick={onclose} aria-label="Close viewer"><Glyph name="close" size={18} /></button>
    <div class="stage">
      {#if videoUrl}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video src={videoUrl} controls autoplay loop playsinline></video>
      {:else if run.kind === 'video'}
        <img src={art} alt={run.title} />
        {#if rendering}
          <div class="render-state"><span class="ring" style={`--p:${Math.round(progress * 100)}`}></span><p>Rendering your preview… {Math.round(progress * 100)}%</p><span>WebM · {run.resolution} · local engine</span></div>
        {:else}
          <button class="big-play" onclick={playVideo} disabled={run.status !== 'complete'}><Glyph name="play" size={30} /><span>Play local preview</span></button>
        {/if}
      {:else if run.kind === 'audio'}
        <div class="audio-stage"><Artwork {run} alt={run.title} /><div class="audio-overlay"><span class="audio-wave">{#each Array(28) as _, i}<i style={`height:${8 + Math.abs(Math.sin(i * .7)) * 38}px`}></i>{/each}</span><audio src={audioUrl} controls></audio></div></div>
      {:else}
        <img src={art} alt={run.title} />
      {/if}
      {#if error}<p class="error">{error}</p>{/if}
    </div>
    <aside class="panel">
      <div class="panel-head">
        <div class="badges"><span class="chip">{run.kind}</span><span class="chip">{run.studio}</span>{#if run.favorite}<span class="chip chip-acid">favourite</span>{/if}</div>
        <h2 id="viewer-title" class="display">{run.title}</h2>
        <p class="meta">{run.modelLabel} · {run.resolution} · {run.aspect} · {run.duration}s</p>
      </div>
      <div class="facts">
        <div><span>Status</span><strong class:acid={run.status === 'complete'}>{run.status}</strong></div>
        <div><span>Credits</span><strong>{formatNumber(run.credits)}</strong></div>
        <div><span>Seed</span><strong class="mono">{run.seed}</strong></div>
        <div><span>Created</span><strong>{timeAgo(run.createdAt)}</strong></div>
      </div>
      <div class="prompt-box"><p class="micro">Direction</p><p>{run.prompt}</p><button onclick={copyPrompt}><Glyph name={copied ? 'check' : 'copy'} size={13} /> {copied ? 'Copied' : 'Copy prompt'}</button></div>
      {#if run.note}<p class="note"><Glyph name="info" size={14} /> {run.note}</p>{/if}
      <div class="actions">
        <button class="btn btn-acid" onclick={download}><Glyph name={canDownload ? 'download' : 'lock'} size={16} /> {canDownload ? 'Download' : 'Upgrade to download'}</button>
        {#if run.kind === 'video'}<button class="btn btn-ghost" onclick={playVideo}><Glyph name="refresh" size={15} /> Re-render</button>{/if}
        {#if run.kind === 'audio'}<button class="btn btn-ghost" onclick={speakPrompt}><Glyph name="volume" size={15} /> Speak prompt</button>{/if}
      </div>
      <div class="small-actions">
        <button onclick={() => studio.toggleFavorite(run.id)}><Glyph name="heart" size={14} /> {run.favorite ? 'Unfavourite' : 'Favourite'}</button>
        <button onclick={() => { studio.duplicateRun(run.id); onclose(); }}><Glyph name="copy" size={14} /> Duplicate</button>
        <button onclick={copySrt}><Glyph name="captions" size={14} /> Captions</button>
        <button onclick={() => { studio.deleteRun(run.id); onclose(); }}><Glyph name="trash" size={14} /> Delete</button>
      </div>
      {#if !canDownload}<p class="upgrade-note">You can watch and listen on the trial. Downloads unlock on Studio or Enterprise.</p>{/if}
    </aside>
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 90; background: var(--backdrop); backdrop-filter: blur(12px); overflow-y: auto; padding: 2vh 1rem; display: flex; justify-content: center; align-items: flex-start; }
  .viewer { position: relative; display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(310px, .85fr); width: min(1240px, 100%); min-height: 70vh; border: 1px solid var(--border); border-radius: var(--r-lg); overflow: hidden; background: var(--color-ink-2); box-shadow: 0 40px 120px rgba(0,0,0,.65); }
  .close { position: absolute; top: .8rem; right: .8rem; z-index: 8; width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--border); background: rgba(5,5,7,.62); color: var(--text-secondary); display: grid; place-items: center; backdrop-filter: blur(10px); }
  .stage { position: relative; background: var(--color-ink-2); display: flex; align-items: center; justify-content: center; min-height: 420px; }
  .stage > img, .stage > video { width: 100%; height: 100%; max-height: 78vh; object-fit: contain; display: block; }
  .big-play { position: absolute; display: flex; flex-direction: column; align-items: center; gap: .6rem; left: 50%; top: 50%; transform: translate(-50%, -50%); border: 1px solid var(--border-strong); background: rgba(5,5,7,.62); color: var(--text-primary); border-radius: var(--r-md); padding: 1.15rem 1.4rem; backdrop-filter: blur(12px); }
  .big-play:hover:not(:disabled) { background: #34d399; color: #04120c; border-color: var(--acid-text); }
  .big-play span { font-size: var(--fs-base); letter-spacing: .04em; }
  .big-play:disabled { opacity: .4; }
  .render-state { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .5rem; background: rgba(4,4,6,.65); backdrop-filter: blur(4px); }
  .render-state p { margin: 0; font-size: var(--fs-xs); }
  .render-state > span:last-child { font-size: var(--fs-2xs); color: var(--text-muted); }
  .ring { width: 44px; height: 44px; border-radius: 50%; background: conic-gradient(#34d399 calc(var(--p) * 1%), var(--border) 0); mask: radial-gradient(farthest-side, transparent 62%, #000 64%); }
  .audio-stage { position: relative; width: 100%; }
  .audio-stage :global(img) { width: 100%; opacity: .75; }
  .audio-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 1rem; padding: 1.5rem; background: linear-gradient(transparent 30%, rgba(4,4,6,.8)); }
  .audio-wave { display: flex; align-items: center; gap: 4px; height: 60px; }
  .audio-wave i { width: 3px; border-radius: var(--r-xs); background: #34d399; opacity: .75; }
  .audio-overlay audio { width: min(440px, 100%); height: 36px; }
  .panel { padding: 1.5rem 1.4rem; border-left: 1px solid var(--border); display: flex; flex-direction: column; gap: 1rem; max-height: 85vh; overflow-y: auto; }
  .badges { display: flex; gap: .3rem; flex-wrap: wrap; }
  h2 { font-size: clamp(1.4rem, 3.5vw, 2rem); margin: .65rem 0 .45rem; }
  .meta { color: var(--text-muted); font-size: var(--fs-base); margin: 0; }
  .facts { display: grid; grid-template-columns: 1fr 1fr; gap: .65rem; padding: .75rem; border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface); }
  .facts div { display: flex; flex-direction: column; gap: .2rem; }
  .facts span { font-size: var(--fs-xs); color: var(--text-muted); text-transform: uppercase; letter-spacing: .08em; }
  .facts strong { font-size: var(--fs-base); font-weight: 580; text-transform: capitalize; }
  .facts strong.acid { color: var(--acid-text); }
  .prompt-box { border: 1px solid var(--border); border-radius: var(--r-sm); padding: .7rem .75rem; background: var(--surface-soft); }
  .prompt-box p { margin: .25rem 0; color: #b9b6ae; font-size: var(--fs-base); line-height: 1.55; }
  .prompt-box button { display: inline-flex; align-items: center; gap: .3rem; border: 0; background: none; color: var(--text-muted); font-size: var(--fs-2xs); padding: .25rem 0 0; }
  .prompt-box button:hover { color: var(--acid-text); }
  .note { display: flex; gap: .4rem; align-items: flex-start; color: var(--acid-text); font-size: var(--fs-base); margin: 0; line-height: 1.4; }
  .actions { display: flex; gap: .45rem; margin-top: auto; }
  .actions .btn { flex: 1; }
  .small-actions { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; }
  .small-actions button { display: flex; align-items: center; gap: .35rem; padding: .4rem .5rem; border: 1px solid transparent; border-radius: var(--r-sm); background: none; color: var(--text-muted); font-size: var(--fs-base); }
  .small-actions button:hover { border-color: var(--border); background: var(--surface); color: var(--text-primary); }
  .small-actions button:last-child:hover { color: #ff8f70; }
  .upgrade-note { color: var(--text-faint); font-size: var(--fs-2xs); margin: 0; line-height: 1.5; }
  .error { position: absolute; bottom: .7rem; left: .7rem; right: .7rem; background: rgba(60,16,8,.9); color: #ffb19c; font-size: var(--fs-base); padding: .5rem .6rem; border-radius: var(--r-sm); margin: 0; }
  @media (max-width: 860px) { .viewer { grid-template-columns: 1fr; } .panel { max-height: none; border-left: 0; border-top: 1px solid var(--border); } .stage { min-height: 300px; } .stage > img, .stage > video { max-height: 52vh; } }
  @media (max-width: 520px) { .backdrop { padding: 0; } .viewer { border-radius: 0; min-height: 100dvh; } .panel { padding: 1.1rem; } }
</style>
