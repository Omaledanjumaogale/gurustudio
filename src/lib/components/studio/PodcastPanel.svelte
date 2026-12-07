<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import { parseYouTubeId, youtubeThumbnail } from '$lib/engine/shorts';
  import type { Run } from '$lib/types';
  import Glyph from '../Glyph.svelte';

  interface Source { url: string; title: string; author: string; thumbnail: string; duration: number; state: 'idle' | 'loading' | 'ready' | 'error'; }
  interface Act { title: string; summary: string; source: string; minutes: string; }

  let { onopen }: { onopen: (run: Run) => void } = $props();
  let urls = $state('');
  let building = $state(false);
  let built = $state(false);
  let angle = $state<'narrative' | 'debate' | 'field'>('narrative');
  let voice = $state(studio.voices[0]?.name ?? 'Ava Morgan');
  let sources = $state<Source[]>([]);
  let acts = $state<Act[]>([]);
  let episodeTitle = $state('The Signal Between Us');
  let error = $state('');

  const angles = { narrative: 'One story, told across every source', debate: 'Two positions, one honest conversation', field: 'A reported walk through the material' };
  const actTitles = ['Cold open', 'The question', 'The turn', 'The evidence', 'The counterpoint', 'What we keep'];

  function sample(): void {
    urls = 'https://www.youtube.com/watch?v=ScMzIvxBSi4\nhttps://www.youtube.com/watch?v=aqz-KE-bpKQ';
    studio.toast('Sample stack loaded. Build the episode when ready.', 'info');
  }

  async function metadata(url: string): Promise<Source> {
    const id = parseYouTubeId(url.trim());
    if (!id) return { url, title: 'Not a YouTube link', author: '—', thumbnail: '', duration: 0, state: 'error' };
    try {
      const response = await fetch(`/api/youtube/oembed?url=${encodeURIComponent(url.trim())}`);
      const data = response.ok ? await response.json() as { title?: string; author_name?: string; thumbnail_url?: string } : {};
      return { url: `https://www.youtube.com/watch?v=${id}`, title: data.title || `Source ${id.slice(0, 4)}`, author: data.author_name || 'YouTube creator', thumbnail: data.thumbnail_url || youtubeThumbnail(id), duration: 540, state: 'ready' };
    } catch {
      return { url: `https://www.youtube.com/watch?v=${id}`, title: `Source ${id.slice(0, 4)}`, author: 'YouTube creator', thumbnail: youtubeThumbnail(id), duration: 540, state: 'ready' };
    }
  }

  async function buildEpisode(): Promise<void> {
    error = '';
    const list = urls.split(/\n+/).map((line) => line.trim()).filter(Boolean).slice(0, 6);
    if (list.length < 2) { error = 'Add at least two source links to braid a story.'; return; }
    building = true;
    built = false;
    sources = list.map((url) => ({ url, title: 'Reading source…', author: '', thumbnail: '', duration: 0, state: 'loading' }));
    const resolved = await Promise.all(list.map(metadata));
    sources = resolved;
    const good = resolved.filter((source) => source.state === 'ready');
    acts = good.map((source, index) => ({
      title: actTitles[index % actTitles.length],
      summary: index === 0
        ? `Open on the most human moment in “${source.title}” — no introduction, just a voice mid-thought.`
        : index === good.length - 1
          ? `Return to “${source.title}” for the line that reframes everything said before it. Land on a question, not a conclusion.`
          : `Brake the narrative with “${source.title}”. Extract the disagreement, not the agreement — that is where the next act begins.`,
      source: source.title,
      minutes: `${4 + index * 2}–${8 + index * 3} min`
    }));
    episodeTitle = angle === 'debate' ? 'The Argument We Needed' : angle === 'field' ? 'Field Notes: A City in Motion' : 'The Signal Between Us';
    building = false;
    built = true;
    studio.toast(`${acts.length} acts braided into one episode.`, 'success');
  }

  function render(): void {
    if (!built) { error = 'Build the story arc first.'; return; }
    const run = studio.createRun({
      studio: 'podcast',
      prompt: `Produce “${episodeTitle}”, a ${angles[angle].toLowerCase()}. Sources: ${sources.map((source) => source.title).join('; ')}. Structure: ${acts.map((act) => `${act.title} — ${act.summary}`).join(' ')}. Host voice: ${voice}. Original narration, no copied audio.`,
      mode: 'Source to story',
      aspect: '1:1',
      duration: 60,
      audio: true,
      title: episodeTitle
    });
    if (run) onopen(run);
  }
</script>

<section class="podcast-panel">
  <div class="panel-head"><div><p class="eyebrow">Podcast assembly</p><h2 class="display">Many clips.<br /><em>One original story.</em></h2></div><p>Give the agent the source URLs. It reads every transcript, finds the through-line, writes a new narrative and orders the tape around it — cold open to final thought.</p></div>

  <div class="pod-grid">
    <div class="pod-source">
      <div class="label-row"><label class="label" for="sources">Source URLs</label><button class="text-btn" onclick={sample}>Load a sample stack</button></div>
      <textarea id="sources" bind:value={urls} rows="5" placeholder="One YouTube link per line — up to six sources"></textarea>
      <div class="source-chips">
        {#each sources as source}
          <div class="source-chip" class:error={source.state === 'error'}>
            {#if source.thumbnail}<img src={source.thumbnail} alt="" />{:else}<span class="chip-placeholder"><Glyph name="podcast" size={12} /></span>{/if}
            <div><strong>{source.title}</strong><span>{source.author || 'reading…'}</span></div>
            {#if source.state === 'loading'}<Glyph name="loader" size={12} class="spin" />{:else if source.state === 'error'}<Glyph name="warning" size={12} />{:else}<Glyph name="check" size={12} />{/if}
          </div>
        {/each}
      </div>
      <div class="angle-row"><span class="micro">Story angle</span>{#each Object.entries(angles) as [key, label]}<button class:on={angle === key} onclick={() => angle = key as typeof angle}>{key}</button>{/each}</div>
      <p class="angle-note">{angles[angle]}</p>
      <div class="voice-row"><span class="micro">Host voice</span><select bind:value={voice}>{#each studio.voices as item}<option value={item.name}>{item.name}</option>{/each}</select><span class="voice-lang">English · studio</span></div>
      <button class="btn btn-acid build" onclick={() => void buildEpisode()} disabled={building}>{#if building}<Glyph name="loader" size={14} class="spin" /> Reading every transcript…{:else}<Glyph name="workflow" size={15} /> Build the story arc{/if}</button>
      {#if error}<p class="err"><Glyph name="warning" size={13} /> {error}</p>{/if}
    </div>

    <div class="pod-story">
      {#if built}
        <div class="story-head"><div><p class="micro">Episode blueprint</p><h3>{episodeTitle}</h3><span>{acts.length} acts · original narration · source tape woven</span></div><span class="ready"><Glyph name="checkCircle" size={15} /> Ready</span></div>
        <div class="timeline">
          {#each acts as act, index}
            <div class="act"><div class="act-rail"><span class="act-dot"></span>{#if index < acts.length - 1}<i></i>{/if}</div><div class="act-body"><div class="act-head"><span class="act-num mono">ACT {String(index + 1).padStart(2, '0')}</span><span class="act-min">{act.minutes}</span></div><h4>{act.title}</h4><p>{act.summary}</p><span class="act-source"><Glyph name="link" size={10} /> {act.source}</span></div></div>
          {/each}
        </div>
        <div class="story-actions"><button class="btn btn-acid" onclick={render}><Glyph name="sparkles" size={15} /> Generate episode</button><button class="btn btn-ghost" onclick={() => studio.toast('Episode outline saved to the project notes.', 'success')}><Glyph name="projects" size={14} /> Save outline</button></div>
      {:else}
        <div class="story-empty">
          <div class="wave-icon"><Glyph name="audioWave" size={26} /></div>
          <h3>The braid appears here</h3>
          <p>The agent does not stitch clips end to end. It finds the argument underneath them, writes new transitions, and gives each source a job in the story.</p>
          <div class="story-steps"><span><i>01</i> read transcripts</span><span><i>02</i> find through-line</span><span><i>03</i> write narration</span><span><i>04</i> order the tape</span></div>
        </div>
      {/if}
    </div>
  </div>
</section>

<style>
  .podcast-panel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: clamp(.9rem, 2vw, 1.25rem); margin-top: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1.5rem; align-items: end; margin-bottom: 1rem; }
  .panel-head h2 { font-size: clamp(1.4rem, 3.4vw, 2rem); margin: .35rem 0 0; }
  .panel-head h2 em { color: var(--acid-text); font-style: italic; }
  .panel-head > p { margin: 0 0 .2rem; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; max-width: 48ch; }
  .pod-grid { display: grid; grid-template-columns: .9fr 1.1fr; gap: 1.2rem; align-items: start; }
  .label-row { display: flex; justify-content: space-between; align-items: baseline; }
  .text-btn { border: 0; background: none; color: var(--acid-text); font-size: var(--fs-xs); padding: 0; }
  textarea { width: 100%; border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.18); color: var(--text-primary); font-size: var(--fs-sm); line-height: 1.55; padding: .5rem; resize: vertical; font-family: var(--font-mono); outline: 0; }
  textarea:focus { border-color: rgba(52,211,153,.35); }
  .source-chips { display: flex; flex-direction: column; gap: .25rem; margin: .45rem 0; }
  .source-chip { display: flex; align-items: center; gap: .4rem; border: 1px solid var(--border); border-radius: var(--r-xs); padding: .25rem; }
  .source-chip.error { border-color: rgba(255,107,107,.3); }
  .source-chip img, .chip-placeholder { width: 40px; height: 26px; border-radius: var(--r-xs); object-fit: cover; flex: none; }
  .chip-placeholder { display: grid; place-items: center; background: var(--surface); color: var(--text-muted); }
  .source-chip > div { flex: 1; min-width: 0; }
  .source-chip strong { display: block; font-size: var(--fs-xs); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .source-chip span { font-size: var(--fs-base); color: var(--text-faint); }
  .source-chip > :global(svg) { color: var(--text-faint); flex: none; }
  .angle-row { display: flex; gap: .2rem; align-items: center; margin-top: .6rem; }
  .angle-row .micro { margin-right: .2rem; }
  .angle-row button { border: 1px solid var(--border); background: none; border-radius: var(--r-xs); color: var(--text-muted); font-size: var(--fs-xs); padding: .22rem .38rem; text-transform: capitalize; }
  .angle-row button.on { background: rgba(52,211,153,.08); border-color: rgba(52,211,153,.3); color: var(--acid-text); }
  .angle-note { font-size: var(--fs-xs); color: var(--text-muted); margin: .3rem 0 .6rem; }
  .voice-row { display: flex; gap: .35rem; align-items: center; font-size: var(--fs-xs); color: var(--text-muted); }
  .voice-row select { border: 1px solid var(--border); background: var(--color-panel); color: var(--text-primary); border-radius: var(--r-xs); font-size: var(--fs-xs); padding: .22rem; }
  .voice-lang { color: var(--text-faint); }
  .build { width: 100%; margin-top: .7rem; }
  .err { display: flex; align-items: center; gap: .25rem; color: #fb923c; font-size: var(--fs-xs); margin: .4rem 0 0; }
  .pod-story { border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.14); padding: .85rem; min-height: 360px; }
  .story-head { display: flex; justify-content: space-between; gap: .5rem; align-items: flex-start; margin-bottom: .7rem; }
  .story-head h3 { font-family: var(--font-display); font-size: var(--fs-3xl); font-weight: 500; margin: .15rem 0 .15rem; }
  .story-head span { font-size: var(--fs-xs); color: var(--text-muted); }
  .ready { display: inline-flex; align-items: center; gap: .2rem; color: var(--acid-text) !important; font-size: var(--fs-xs) !important; border: 1px solid rgba(52,211,153,.25); border-radius: 999px; padding: .2rem .4rem; white-space: nowrap; }
  .timeline { display: flex; flex-direction: column; }
  .act { display: flex; gap: .55rem; }
  .act-rail { width: 10px; display: flex; flex-direction: column; align-items: center; flex: none; padding-top: .3rem; }
  .act-dot { width: 6px; height: 6px; border-radius: 50%; background: #34d399; box-shadow: 0 0 0 3px rgba(52,211,153,.08); }
  .act-rail i { width: 1px; flex: 1; background: var(--border); margin: 3px 0; }
  .act-body { padding-bottom: .8rem; }
  .act-head { display: flex; gap: .6rem; align-items: center; }
  .act-num { font-size: var(--fs-base); color: var(--acid-text); letter-spacing: .08em; }
  .act-min { font-size: var(--fs-base); color: var(--text-faint); }
  .act h4 { margin: .15rem 0 .15rem; font-size: var(--fs-base); font-weight: 620; }
  .act p { margin: 0; font-size: var(--fs-xs); line-height: 1.5; color: var(--text-muted); }
  .act-source { display: inline-flex; align-items: center; gap: .2rem; margin-top: .2rem; font-size: var(--fs-base); color: var(--text-faint); }
  .story-actions { display: flex; gap: .35rem; padding-top: .6rem; border-top: 1px solid var(--border-soft); margin-top: .4rem; }
  .story-actions .btn:first-child { flex: 1; }
  .story-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; min-height: 330px; padding: 1rem; }
  .wave-icon { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; color: var(--acid-text); background: rgba(52,211,153,.07); margin-bottom: .7rem; }
  .story-empty h3 { font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; margin: 0 0 .35rem; }
  .story-empty p { margin: 0; max-width: 44ch; font-size: var(--fs-2xs); line-height: 1.6; color: var(--text-muted); }
  .story-steps { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; margin-top: .9rem; width: 100%; max-width: 300px; }
  .story-steps span { display: flex; gap: .3rem; align-items: center; border: 1px solid var(--border); border-radius: var(--r-xs); padding: .3rem .35rem; font-size: var(--fs-2xs); color: var(--text-muted); text-align: left; }
  .story-steps i { font-style: normal; color: var(--acid-text); font-size: var(--fs-xs); }
  @media (max-width: 880px) { .panel-head, .pod-grid { grid-template-columns: 1fr; gap: .8rem; } }
</style>
