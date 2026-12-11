<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import { buildMomentClips, captionText, formatTimecode, parseYouTubeId, youtubeThumbnail, type YouTubeMeta } from '$lib/engine/shorts';
  import { describeLayout } from '$lib/engine/layout';
  import type { Clip, Run } from '$lib/types';
  import Glyph from '../Glyph.svelte';
  import Artwork from '../Artwork.svelte';
  import { stillForSeed } from '$lib/engine/artwork';
  import LayoutPreview from './LayoutPreview.svelte';
  import { chooseShortLayout } from '$lib/engine/layout';

  let { onopen }: { onopen: (run: Run) => void } = $props();
  let url = $state('');
  let desired = $state(5);
  let analyzing = $state(false);
  let saving = $state(false);
  let error = $state('');
  let meta = $state<YouTubeMeta | null>(null);
  let moments = $state<Clip[]>([]);
  let active = $state(0);

  const activeClip = $derived(moments[active]);
  const previewLayout = $derived(activeClip ? chooseShortLayout({ id: activeClip.id, start: activeClip.start, end: activeClip.end, speakers: activeClip.speakers, facesDetected: activeClip.speakers, framing: activeClip.speakers > 1 ? 'medium' : 'close', captionText: activeClip.transcript }) : chooseShortLayout({ id: 'empty', start: 0, end: 0, speakers: 2, facesDetected: 2, framing: 'medium', captionText: '' }));

  async function analyze(): Promise<void> {
    error = '';
    const id = parseYouTubeId(url.trim());
    if (!id) { error = 'Paste a YouTube watch, Shorts, live or youtu.be link.'; return; }
    analyzing = true;
    moments = [];
    meta = null;
    try {
      const response = await fetch(`/api/youtube/oembed?url=${encodeURIComponent(url.trim())}`);
      const data = response.ok ? await response.json() as { title?: string; author_name?: string; thumbnail_url?: string } : {};
      const resolved: YouTubeMeta = {
        title: data.title || 'Untitled source',
        author: data.author_name || 'YouTube creator',
        thumbnail: data.thumbnail_url || youtubeThumbnail(id),
        videoId: id,
        url: `https://www.youtube.com/watch?v=${id}`,
        duration: 540
      };
      meta = resolved;
      moments = buildMomentClips(resolved, desired);
      active = 0;
    } catch {
      const resolved: YouTubeMeta = { title: 'Source video', author: 'YouTube creator', thumbnail: youtubeThumbnail(id), videoId: id, url: `https://www.youtube.com/watch?v=${id}`, duration: 540 };
      meta = resolved;
      moments = buildMomentClips(resolved, desired);
      active = 0;
    } finally {
      analyzing = false;
    }
  }

  function describeClip(clip: Clip): string {
    return describeLayout(chooseShortLayout({ id: clip.id, start: clip.start, end: clip.end, speakers: clip.speakers, facesDetected: clip.speakers, framing: clip.speakers > 1 ? 'medium' : 'close', captionText: clip.transcript }));
  }

  function setLayout(clip: Clip, layout: Clip['layout']): void {
    moments = moments.map((item) => item.id === clip.id ? { ...item, layout } : item);
  }

  function save(): void {
    if (!meta || !moments.length) return;
    saving = true;
    studio.addClips(moments, { sourceUrl: meta.url, title: meta.title, author: meta.author, duration: meta.duration });
    saving = false;
  }

  function makeShort(clip: Clip): void {
    const run = studio.createRun({
      studio: 'shorts',
      prompt: `${clip.hook} Cut a 9:16 short titled “${clip.title}” from ${meta?.title ?? 'the source'}. Keep the hook inside the first three seconds, captions on screen, and use a ${clip.speakers > 1 ? 'stacked two-up' : 'face-tracked'} layout.`,
      mode: 'Long video to short',
      aspect: '9:16',
      duration: Math.min(10, Math.max(4, Math.round((clip.end - clip.start) / 6))),
      title: clip.title
    });
    if (run) onopen(run);
  }

  function useExample(): void {
    url = 'https://www.youtube.com/watch?v=ScMzIvxBSi4';
  }
</script>

<section class="clip-panel">
  <div class="panel-head">
    <div><p class="eyebrow">AI clipping</p><h2 class="display">Long video in.<br /><em>Vertical story out.</em></h2></div>
    <p>Paste a YouTube link. The agent reads the transcript, ranks the moments worth keeping, chooses a layout per scene and writes the captions.</p>
  </div>

  <div class="source-row">
    <div class="url-field">
      <Glyph name="globe" size={16} />
      <input bind:value={url} placeholder="https://youtube.com/watch?v=…" aria-label="YouTube source URL" onkeydown={(event) => { if (event.key === 'Enter') void analyze(); }} />
      <button class="example" onclick={useExample}>Use example</button>
    </div>
    <label class="count"><span>Moments</span><select bind:value={desired}>{#each [3, 5, 7, 9] as value}<option value={value}>{value}</option>{/each}</select></label>
    <button class="btn btn-acid" onclick={() => void analyze()} disabled={analyzing}>{#if analyzing}<Glyph name="loader" size={14} class="spin" /> Reading the cut…{:else}<Glyph name="wandSparkles" size={15} /> Find moments{/if}</button>
  </div>
  {#if error}<p class="err"><Glyph name="warning" size={13} /> {error}</p>{/if}

  {#if meta}
    <div class="source-card">
      <img src={meta.thumbnail} alt={meta.title} loading="lazy" />
      <div><p class="micro">Source locked</p><h3>{meta.title}</h3><span>{meta.author} · {moments.length} moments selected · layout auto</span></div>
      <button class="btn btn-ghost" onclick={save} disabled={saving}><Glyph name="plus" size={14} /> Save plan</button>
    </div>
  {/if}

  {#if moments.length}
    <div class="clip-grid">
      <div class="moment-list">
        {#each moments as clip, index}
          <button class="moment" class:active={active === index} onclick={() => active = index}>
            <span class="moment-index mono">{String(index + 1).padStart(2, '0')}</span>
            <div class="moment-art"><Artwork spec={{ seed: clip.thumbnailSeed, studio: 'shorts', title: clip.title, prompt: clip.transcript, accent: clip.accent, aspect: '9:16', kind: `${clip.speakers > 1 ? 'two-up' : 'face-track'}`, label: clip.source }} src={parseYouTubeId(clip.sourceUrl) ? youtubeThumbnail(parseYouTubeId(clip.sourceUrl) as string) : stillForSeed(clip.thumbnailSeed)} alt={clip.title} /><span class="virality"><Glyph name="trending" size={10} />{clip.virality}</span></div>
            <div class="moment-copy"><strong>{clip.title}</strong><span>{formatTimecode(clip.start)}–{formatTimecode(clip.end)} · {clip.speakers > 1 ? '2 speakers' : '1 speaker'}</span><em>{describeClip(clip)}</em></div>
          </button>
        {/each}
      </div>

      {#if activeClip}
        <div class="moment-detail">
          <div class="detail-head"><div><p class="micro">Moment {String(active + 1).padStart(2, '0')}</p><h3>{activeClip.title}</h3></div><span class="score">{activeClip.virality}<small>virality</small></span></div>
          <LayoutPreview layout={previewLayout} seed={activeClip.thumbnailSeed} accent={activeClip.accent} />
          <div class="layout-switch">
            <span class="micro">Layout</span>
            <button class:on={activeClip.layout === 'stack'} onclick={() => setLayout(activeClip, 'stack')}>Stack</button>
            <button class:on={activeClip.layout === 'face-track'} onclick={() => setLayout(activeClip, 'face-track')}>Face track</button>
            <button class:on={activeClip.layout === 'general'} onclick={() => setLayout(activeClip, 'general')}>Wide</button>
          </div>
          <div class="transcript"><p class="micro">Caption pass</p><p>{captionText(activeClip)}</p></div>
          <div class="detail-actions"><button class="btn btn-ghost" onclick={() => void navigator.clipboard?.writeText(captionText(activeClip)).then(() => studio.toast('Captions copied.', 'success'))}><Glyph name="copy" size={13} /> Copy captions</button><button class="btn btn-acid" onclick={() => makeShort(activeClip)}><Glyph name="sparkles" size={14} /> Render this short</button></div>
        </div>
      {/if}
    </div>
  {:else}
    <div class="clip-empty">
      <div class="empty-orbit"><span></span><span></span><span></span><Glyph name="clipping" size={24} /></div>
      <p>Drop a link to see the moment map. The agent will detect speakers, pick stacked two-up or face-tracked crops, and place captions on the seam.</p>
      <div class="empty-tags"><span>hook detection</span><span>face tracking</span><span>burned captions</span><span>9:16</span></div>
    </div>
  {/if}
</section>

<style>
  .clip-panel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: clamp(.9rem, 2vw, 1.25rem); margin-top: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1.5rem; align-items: end; margin-bottom: 1rem; }
  .panel-head h2 { font-size: clamp(1.4rem, 3.4vw, 2rem); margin: .35rem 0 0; }
  .panel-head h2 em { color: var(--acid-text); font-style: italic; }
  .panel-head > p { margin: 0 0 .2rem; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; max-width: 46ch; }
  .source-row { display: flex; gap: .45rem; align-items: center; }
  .url-field { flex: 1; display: flex; align-items: center; gap: .45rem; height: 38px; border: 1px solid var(--border); border-radius: var(--r-sm); padding: 0 .6rem; background: rgba(0,0,0,.18); min-width: 0; }
  .url-field :global(svg) { color: #ff6a6a; flex: none; }
  .url-field input { flex: 1; border: 0; background: none; outline: 0; color: var(--text-primary); font-size: var(--fs-xs); min-width: 0; }
  .example { border: 0; background: none; color: var(--text-muted); font-size: var(--fs-xs); white-space: nowrap; }
  .example:hover { color: var(--acid-text); }
  .count { display: flex; align-items: center; gap: .35rem; height: 38px; border: 1px solid var(--border); border-radius: var(--r-sm); padding: 0 .5rem; font-size: var(--fs-sm); color: var(--text-muted); }
  .count select { border: 0; background: var(--color-panel); color: var(--text-primary); font-size: var(--fs-sm); outline: 0; }
  .err { display: flex; align-items: center; gap: .3rem; color: #fb923c; font-size: var(--fs-sm); margin: .5rem 0 0; }
  .source-card { display: flex; align-items: center; gap: .6rem; margin-top: .6rem; border: 1px solid var(--border); border-radius: var(--r-sm); padding: .45rem; background: rgba(0,0,0,.14); }
  .source-card img { width: 76px; height: 44px; object-fit: cover; border-radius: var(--r-xs); flex: none; }
  .source-card > div { flex: 1; min-width: 0; }
  .source-card h3 { margin: .1rem 0 .1rem; font-size: var(--fs-xs); font-weight: 610; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .source-card span { font-size: var(--fs-xs); color: var(--text-muted); }
  .clip-grid { display: grid; grid-template-columns: 1.05fr .95fr; gap: .9rem; margin-top: .9rem; }
  .moment-list { display: flex; flex-direction: column; gap: .3rem; max-height: 620px; overflow-y: auto; padding-right: .2rem; }
  .moment { display: flex; align-items: center; gap: .5rem; text-align: left; border: 1px solid var(--border-soft); border-radius: var(--r-sm); background: var(--surface-soft); padding: .35rem; color: var(--text-secondary); }
  .moment:hover { border-color: var(--border-strong); }
  .moment.active { border-color: rgba(52,211,153,.32); background: rgba(52,211,153,.035); }
  .moment-index { font-size: var(--fs-2xs); color: var(--text-faint); width: 14px; flex: none; }
  .moment.active .moment-index { color: var(--acid-text); }
  .moment-art { position: relative; width: 43px; height: 54px; border-radius: var(--r-xs); overflow: hidden; flex: none; }
  .moment-art :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .virality { position: absolute; bottom: 2px; right: 2px; display: inline-flex; align-items: center; gap: .1rem; font-size: var(--fs-2xs); background: rgba(5,5,7,.74); color: var(--acid-text); padding: .1rem .14rem; border-radius: var(--r-xs); }
  .moment-copy { display: flex; flex-direction: column; gap: .1rem; min-width: 0; flex: 1; }
  .moment-copy strong { font-size: var(--fs-sm); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .moment-copy span { font-size: var(--fs-2xs); color: var(--text-faint); }
  .moment-copy em { font-style: normal; font-size: var(--fs-base); color: var(--text-secondary); }
  .moment-detail { border: 1px solid var(--border); border-radius: var(--r-sm); padding: .75rem; background: rgba(0,0,0,.12); }
  .detail-head { display: flex; justify-content: space-between; gap: .5rem; align-items: flex-start; margin-bottom: .6rem; }
  .detail-head h3 { margin: .2rem 0 0; font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; line-height: 1.1; }
  .score { font-size: var(--fs-xl); color: var(--acid-text); font-weight: 630; display: flex; flex-direction: column; align-items: flex-end; line-height: 1; }
  .score small { font-size: var(--fs-base); color: var(--text-muted); text-transform: uppercase; letter-spacing: .08em; margin-top: .15rem; }
  .layout-switch { display: flex; align-items: center; gap: .25rem; margin-top: .6rem; }
  .layout-switch .micro { margin-right: .2rem; }
  .layout-switch button { border: 1px solid var(--border); background: none; border-radius: var(--r-xs); color: var(--text-muted); font-size: var(--fs-xs); padding: .22rem .38rem; }
  .layout-switch button.on { background: rgba(52,211,153,.1); border-color: rgba(52,211,153,.3); color: var(--acid-text); }
  .transcript { margin-top: .6rem; padding-top: .5rem; border-top: 1px solid var(--border-soft); }
  .transcript p:last-child { margin: .2rem 0 0; font-size: var(--fs-xs); line-height: 1.55; color: var(--text-secondary); white-space: pre-line; }
  .detail-actions { display: flex; justify-content: flex-end; gap: .35rem; margin-top: .7rem; flex-wrap: wrap; }
  .clip-empty { border: 1px dashed var(--border); border-radius: var(--r-sm); padding: 2.6rem 1.5rem; text-align: center; margin-top: .8rem; }
  .empty-orbit { position: relative; width: 68px; height: 68px; margin: 0 auto 1rem; display: grid; place-items: center; color: var(--acid-text); }
  .empty-orbit span { position: absolute; inset: 0; border: 1px solid rgba(52,211,153,.16); border-radius: 50%; }
  .empty-orbit span:nth-child(2) { inset: 9px; border-color: rgba(52,211,153,.24); }
  .empty-orbit span:nth-child(3) { inset: 18px; border-color: rgba(52,211,153,.3); }
  .clip-empty > p { max-width: 52ch; margin: 0 auto; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; }
  .empty-tags { display: flex; gap: .3rem; justify-content: center; flex-wrap: wrap; margin-top: .9rem; }
  .empty-tags span { font-size: var(--fs-xs); color: var(--text-faint); border: 1px solid var(--border); border-radius: 999px; padding: .2rem .45rem; }
  @media (max-width: 880px) { .panel-head { grid-template-columns: 1fr; gap: .6rem; } .clip-grid { grid-template-columns: 1fr; } .source-row { flex-wrap: wrap; } .url-field { flex-basis: 100%; } }
</style>
