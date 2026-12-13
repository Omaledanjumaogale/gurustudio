<script lang="ts">
  import { chooseShortLayout, captionZone, describeLayout, type SceneAnalysis } from '$lib/engine/layout';
  import { studio } from '$lib/stores/studio.svelte';
  import type { Run } from '$lib/types';
  import Glyph from '../Glyph.svelte';
  import LayoutPreview from './LayoutPreview.svelte';
  import VariantLab from './VariantLab.svelte';

  let { onopen }: { onopen: (run: Run) => void } = $props();
  let sceneType = $state<'two' | 'single' | 'product' | 'wide'>('two');
  let seed = $state(4821);
  let prompt = $state('Two founders disagree about the future of the company — polite, tense, then funny. Night office, practical lights.');

  const scenes: Record<typeof sceneType, string> = { two: 'Two people on camera', single: 'One person, close', product: 'Presenter + product', wide: 'Wide establishing' };
  const scene = $derived({
    id: 'preview', start: 0, end: 30,
    speakers: sceneType === 'two' ? 2 : 1,
    facesDetected: sceneType === 'two' ? 2 : 1,
    framing: sceneType === 'wide' ? 'wide' : sceneType === 'single' ? 'close' : 'medium',
    hasProduct: sceneType === 'product',
    captionText: 'The part nobody tells you.'
  } as SceneAnalysis);
  const layout = $derived(chooseShortLayout(scene));
  const zone = $derived(captionZone(layout));

  function render(): void {
    const run = studio.createRun({
      studio: 'shorts',
      prompt: `${prompt} Auto-layout: ${describeLayout(layout)}. Keep the framing vertical, captions safe, and cut on the thought.`,
      mode: 'Two-person short',
      aspect: '9:16',
      duration: 8,
      title: sceneType === 'two' ? 'Two people, one frame' : sceneType === 'single' ? 'The close read' : sceneType === 'product' ? 'Object and voice' : 'The wide hold'
    });
    if (run) onopen(run);
  }
</script>

<section class="shorts-panel">
  <div class="panel-head"><div><p class="eyebrow">Vertical director</p><h2 class="display">Don’t shrink the<br /><em>wide shot.</em></h2></div><p>The agent reads the scene and chooses the frame: stacked two-up with captions on the seam, or a face-tracked crop for a single speaker. You can override every cut.</p></div>

  <div class="shorts-grid">
    <div class="shorts-controls">
      <p class="micro">Scene type</p>
      <div class="scene-grid">
        {#each Object.entries(scenes) as [key, label]}
          <button class:on={sceneType === key} onclick={() => sceneType = key as typeof sceneType}>
            <Glyph name={key === 'two' ? 'users' : key === 'single' ? 'user' : key === 'product' ? 'layers' : 'scene'} size={17} />
            <span>{label}</span>
          </button>
        {/each}
      </div>
      <div class="layout-note">
        <div><p class="micro">Agent choice</p><strong>{describeLayout(layout)}</strong></div>
        <span class="confidence">auto</span>
      </div>
      <p class="reason">{layout.reason}</p>
      <div class="safe-read"><span>caption safe</span><span>{zone.top}%–{zone.bottom}%</span><span class="seam-label" class:on={zone.onSeam}>{zone.onSeam ? 'on the seam' : 'lower third'}</span></div>
      <label class="brief-label" for="short-brief">Scene brief</label>
      <textarea id="short-brief" bind:value={prompt} rows="3"></textarea>
      <div class="seed-row"><span class="micro">Look seed</span><span class="mono">{seed}</span><button onclick={() => { seed = Math.floor(Math.random() * 90000) + 1000; studio.toast('New look seed. Preview re-graded.', 'info'); }}><Glyph name="refresh" size={13} /> Re-roll</button></div>
      <button class="btn btn-acid render" onclick={render}><Glyph name="sparkles" size={15} /> Render vertical short</button>
    </div>

    <div class="shorts-stage">
      <div class="stage-glow" style={`--accent:${sceneType === 'two' ? '#ff8caa' : '#34d399'}`}></div>
      <LayoutPreview layout={layout} {seed} accent={sceneType === 'two' ? '#ff8caa' : sceneType === 'product' ? '#f4c76b' : '#34d399'} />
      <div class="stage-notes"><span><Glyph name="captions" size={12} /> burned captions</span><span><Glyph name="scanFace" size={12} /> face track</span><span><Glyph name="shorts" size={12} /> 1080 × 1920</span></div>
    </div>
  </div>

  <VariantLab {onopen} />
</section>

<style>
  .shorts-panel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: clamp(.9rem, 2vw, 1.25rem); margin-top: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1.5rem; align-items: end; margin-bottom: 1rem; }
  .panel-head h2 { font-size: clamp(1.4rem, 3.4vw, 2rem); margin: .35rem 0 0; }
  .panel-head h2 em { color: var(--acid-text); font-style: italic; }
  .panel-head > p { margin: 0 0 .2rem; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; max-width: 48ch; }
  .shorts-grid { display: grid; grid-template-columns: 1.05fr .95fr; gap: 1.4rem; align-items: start; }
  .scene-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; margin-top: .4rem; }
  .scene-grid button { display: flex; align-items: center; gap: .4rem; text-align: left; border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); color: var(--text-secondary); font-size: var(--fs-2xs); padding: .5rem .55rem; }
  .scene-grid button.on { border-color: rgba(52,211,153,.32); background: rgba(52,211,153,.05); color: var(--acid-text); }
  .scene-grid button :global(svg) { flex: none; }
  .layout-note { display: flex; justify-content: space-between; align-items: center; margin-top: .8rem; border-top: 1px solid var(--border); padding-top: .65rem; }
  .layout-note strong { display: block; font-size: var(--fs-base); font-weight: 610; margin-top: .15rem; }
  .confidence { font-size: var(--fs-2xs); color: #04120c; background: #34d399; border-radius: var(--r-xs); padding: .15rem .3rem; text-transform: uppercase; letter-spacing: .07em; }
  .reason { margin: .5rem 0; color: var(--text-muted); font-size: var(--fs-sm); line-height: 1.5; }
  .safe-read { display: flex; align-items: center; gap: .5rem; border: 1px solid var(--border); border-radius: var(--r-xs); padding: .35rem .45rem; font-size: var(--fs-xs); color: var(--text-faint); }
  .safe-read span:nth-child(2) { color: var(--text-secondary); }
  .seam-label { margin-left: auto; color: var(--text-muted); }
  .seam-label.on { color: var(--acid-text); }
  .brief-label { display: block; font-size: var(--fs-xs); color: var(--text-muted); margin: .7rem 0 .3rem; }
  textarea { width: 100%; border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.18); color: var(--text-primary); font-size: var(--fs-base); line-height: 1.5; padding: .5rem; resize: vertical; font-family: inherit; outline: 0; }
  textarea:focus { border-color: rgba(52,211,153,.35); }
  .seed-row { display: flex; align-items: center; gap: .4rem; margin: .45rem 0 .7rem; font-size: var(--fs-xs); color: var(--text-faint); }
  .seed-row .mono { color: var(--text-secondary); }
  .seed-row button { margin-left: auto; display: inline-flex; align-items: center; gap: .2rem; border: 0; background: none; color: var(--text-muted); font-size: var(--fs-xs); }
  .seed-row button:hover { color: var(--acid-text); }
  .render { width: 100%; }
  .shorts-stage { position: relative; display: flex; flex-direction: column; align-items: center; gap: .6rem; }
  .stage-glow { position: absolute; width: 260px; height: 260px; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%); filter: blur(20px); top: 12%; }
  .stage-notes { display: flex; gap: .55rem; flex-wrap: wrap; justify-content: center; font-size: var(--fs-2xs); color: var(--text-faint); }
  .stage-notes span { display: inline-flex; align-items: center; gap: .2rem; }
  @media (max-width: 880px) { .panel-head, .shorts-grid { grid-template-columns: 1fr; gap: .8rem; } .shorts-stage { order: -1; } }
</style>
