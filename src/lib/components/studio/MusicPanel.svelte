<script lang="ts">
  import { onDestroy } from 'svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import { downloadMusic, scoreBlob } from '$lib/engine/audio';
  import { titleFromPrompt } from '$lib/engine/planner';
  import type { MusicTrack, Run } from '$lib/types';
  import Artwork from '../Artwork.svelte';
  import Glyph from '../Glyph.svelte';
  import { stillForSeed, type ArtworkSpec } from '$lib/engine/artwork';

  let { onopen }: { onopen: (run: Run) => void } = $props();
  let prompt = $state('Slow Afrobeat strings under a lone trumpet, dusk on a rooftop, warm tape hiss, no drums for the first eight bars.');
  let genre = $state('Afrobeat / score');
  let mood = $state('warm');
  let bpm = $state(84);
  let duration = $state(24);
  let title = $state('');
  let composing = $state(false);
  let track = $state<MusicTrack | null>(null);
  let audioUrl = $state('');

  const coverSpec = $derived({ seed: track?.seed ?? 3188, studio: 'music', title: track?.title ?? 'Untitled score', prompt, accent: 'var(--color-violet)', aspect: '1:1', kind: track ? `${track.bpm} bpm / ${track.duration}s` : 'score preview', label: 'GURU / MUSIC' } as ArtworkSpec);

  function compose(): void {
    if (!prompt.trim()) { studio.toast('Describe the score first.', 'error'); return; }
    composing = true;
    const resolvedTitle = title.trim() || titleFromPrompt(prompt, 'Untitled score');
    const next = studio.addTrack({ title: resolvedTitle, prompt, genre, mood, duration, bpm });
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(scoreBlob({ seed: next.seed, duration: Math.min(duration, 60), bpm, mood }));
    track = next;
    composing = false;
    studio.toast(`“${next.title}” composed. Press play to listen.`, 'success');
  }

  function renderRun(): void {
    if (!track) { compose(); return; }
    const run = studio.createRun({
      studio: 'music',
      prompt: `${prompt} Genre: ${genre}. Mood: ${mood}. ${bpm} BPM, ${duration} seconds. Original instrumental score.`,
      mode: 'Text to music',
      aspect: '1:1',
      duration,
      audio: true,
      bpm,
      title: track.title
    });
    if (run) onopen(run);
  }

  function download(): void {
    if (!track) return;
    if (!studio.gateDownload()) return;
    downloadMusic(track);
  }

  onDestroy(() => { if (audioUrl) URL.revokeObjectURL(audioUrl); });
</script>

<section class="music-panel">
  <div class="panel-head"><div><p class="eyebrow">Original score</p><h2 class="display">A soundtrack<br /><em>written for the cut.</em></h2></div><p>Describe the feeling, the room and the instrumentation. The studio composes an original cue, renders a WAV you can keep, and can stretch the same motif across a full film.</p></div>

  <div class="music-grid">
    <div class="music-form">
      <label class="label" for="music-prompt">Score brief</label>
      <textarea id="music-prompt" bind:value={prompt} rows="4"></textarea>
      <div class="form-row">
        <label><span class="micro">Genre</span><select bind:value={genre}><option>Afrobeat / score</option><option>Cinematic orchestral</option><option>Ambient minimal</option><option>Neo-soul</option><option>Electronic / pulse</option><option>Documentary acoustic</option></select></label>
        <label><span class="micro">Mood</span><select bind:value={mood}><option>warm</option><option>tense</option><option>hopeful</option><option>melancholy</option><option>playful</option><option>epic</option></select></label>
      </div>
      <div class="slider-row"><div><span class="micro">Tempo</span><strong>{bpm} <em>bpm</em></strong></div><input type="range" min="56" max="150" step="1" bind:value={bpm} /></div>
      <div class="slider-row"><div><span class="micro">Length</span><strong>{duration} <em>seconds</em></strong></div><input type="range" min="8" max="60" step="2" bind:value={duration} /></div>
      <label class="label" for="music-title">Title <span>optional</span></label>
      <input class="field" id="music-title" bind:value={title} placeholder="The agent will name it" />
      <button class="btn btn-acid compose" onclick={compose} disabled={composing}>{#if composing}<Glyph name="loader" size={14} class="spin" /> Composing…{:else}<Glyph name="music" size={15} /> Compose cue{/if}</button>
      <p class="cost"><Glyph name="zap" size={11} /> 18 credits · original audio · WAV download on paid plans</p>
    </div>

    <div class="music-stage">
      {#if track}
        <div class="track-card">
          <div class="cover"><Artwork spec={coverSpec} src={stillForSeed(coverSpec.seed)} alt={track.title} /><span class="cover-tag"><Glyph name="audioWave" size={11} /> original</span></div>
          <div class="track-info"><p class="micro">Now playing</p><h3>{track.title}</h3><span>{genre} · {bpm} BPM · {mood}</span></div>
          <audio controls src={audioUrl}></audio>
          <div class="track-actions"><button class="btn btn-ghost" onclick={download}><Glyph name={studio.canDownload() ? 'download' : 'lock'} size={14} /> WAV</button><button class="btn btn-acid" onclick={renderRun}><Glyph name="sparkles" size={14} /> Send to render queue</button></div>
        </div>
        <div class="track-bars" aria-hidden="true">{#each Array(38) as _, index}<span style={`height:${20 + (Math.sin(index * 1.4) + 1) * 24}%`} class:on={index < 18}></span>{/each}</div>
      {:else}
        <div class="music-empty">
          <div class="vinyl"><span></span><Glyph name="music" size={24} /></div>
          <h3>The cue appears here</h3>
          <p>A local score engine composes original audio from the seed, tempo and mood. No samples, no licensing, no watermark.</p>
          <div class="mood-chips">{#each studio.tracks.slice(0, 3) as existing}<button onclick={() => { prompt = existing.prompt; bpm = existing.bpm; mood = existing.mood; }}>{existing.title}</button>{/each}</div>
        </div>
      {/if}
    </div>
  </div>
</section>

<style>
  .music-panel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: clamp(.9rem, 2vw, 1.25rem); margin-top: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1.5rem; align-items: end; margin-bottom: 1rem; }
  .panel-head h2 { font-size: clamp(1.4rem, 3.4vw, 2rem); margin: .35rem 0 0; }
  .panel-head h2 em { color: var(--acid-text); font-style: italic; }
  .panel-head > p { margin: 0 0 .2rem; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; max-width: 48ch; }
  .music-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.1rem; align-items: start; }
  textarea { width: 100%; border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.18); color: var(--text-primary); font-size: var(--fs-base); line-height: 1.55; padding: .5rem; resize: vertical; font-family: inherit; outline: 0; }
  textarea:focus { border-color: rgba(184,161,255,.4); }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem; margin-top: .6rem; }
  .form-row label, .slider-row { display: flex; flex-direction: column; gap: .2rem; }
  .form-row select { border: 1px solid var(--border); background: var(--color-panel); color: var(--text-primary); border-radius: var(--r-xs); font-size: var(--fs-xs); padding: .32rem; }
  .slider-row { margin-top: .6rem; }
  .slider-row > div { display: flex; justify-content: space-between; align-items: baseline; }
  .slider-row strong { font-size: var(--fs-base); color: var(--text-primary); font-weight: 610; }
  .slider-row strong em { font-style: normal; font-size: var(--fs-2xs); color: var(--text-faint); }
  .slider-row input { accent-color: var(--color-violet); width: 100%; }
  .label span { color: var(--text-faint); text-transform: none; letter-spacing: 0; }
  .compose { width: 100%; margin-top: .7rem; }
  .cost { display: flex; align-items: center; gap: .2rem; justify-content: center; margin: .4rem 0 0; font-size: var(--fs-2xs); color: var(--text-faint); }
  .music-stage { border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.14); padding: .8rem; min-height: 360px; }
  .track-card { display: flex; flex-direction: column; gap: .5rem; }
  .cover { position: relative; aspect-ratio: 1; max-height: 230px; border-radius: var(--r-xs); overflow: hidden; }
  .cover :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .cover-tag { position: absolute; top: .4rem; left: .4rem; display: inline-flex; align-items: center; gap: .2rem; font-size: var(--fs-xs); letter-spacing: .08em; text-transform: uppercase; color: #04120c; background: var(--color-violet); border-radius: var(--r-xs); padding: .15rem .28rem; }
  .track-info h3 { font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; margin: .1rem 0 .1rem; }
  .track-info span { font-size: var(--fs-xs); color: var(--text-muted); }
  audio { width: 100%; height: 32px; filter: invert(1) hue-rotate(180deg) saturate(.4); opacity: .75; }
  .track-actions { display: flex; gap: .35rem; } .track-actions .btn:last-child { flex: 1; }
  .track-bars { display: flex; align-items: flex-end; gap: 2px; height: 44px; margin-top: .5rem; opacity: .6; }
  .track-bars span { flex: 1; background: rgba(184,161,255,.22); border-radius: var(--r-xs); }
  .track-bars span.on { background: rgba(184,161,255,.7); }
  .music-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; min-height: 330px; padding: 1rem; }
  .vinyl { position: relative; width: 88px; height: 88px; border-radius: 50%; display: grid; place-items: center; background: repeating-radial-gradient(circle, var(--color-panel-2) 0 2px, var(--color-panel) 2px 4px); border: 1px solid var(--border); color: var(--color-violet); margin-bottom: .8rem; }
  .vinyl span { position: absolute; width: 26px; height: 26px; border-radius: 50%; background: #08080a; border: 1px solid rgba(184,161,255,.25); }
  .music-empty h3 { font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; margin: 0 0 .35rem; }
  .music-empty p { margin: 0; max-width: 42ch; color: var(--text-muted); font-size: var(--fs-2xs); line-height: 1.6; }
  .mood-chips { display: flex; gap: .25rem; flex-wrap: wrap; justify-content: center; margin-top: .8rem; }
  .mood-chips button { border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-muted); font-size: var(--fs-2xs); padding: .2rem .4rem; max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mood-chips button:hover { color: var(--color-violet); border-color: rgba(184,161,255,.3); }
  @media (max-width: 880px) { .panel-head, .music-grid { grid-template-columns: 1fr; gap: .8rem; } }
</style>
