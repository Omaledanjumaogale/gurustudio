<script lang="ts">
  import {
    VARIANT_ANGLES, generateVariants, variantsToText, type Variant, type VariantAngle
  } from '$lib/engine/variants';
  import { studio } from '$lib/stores/studio.svelte';
  import type { Run } from '$lib/types';
  import Glyph from '../Glyph.svelte';

  let { onopen }: { onopen: (run: Run) => void } = $props();

  let topic = $state('filming vertical shorts that people actually finish');
  let count = $state(10);
  let angles = $state<Record<VariantAngle, boolean>>({
    'hot-take': true, story: true, tutorial: true, contrarian: true, checklist: true, myth: true
  });
  let variants = $state<Variant[]>([]);
  let showAll = $state(false);
  let enhancingId = $state<string | null>(null);

  const selectedAngles = $derived((Object.keys(angles) as VariantAngle[]).filter((angle) => angles[angle]));
  const visible = $derived(showAll ? variants : variants.slice(0, 12));

  function generate() {
    if (!topic.trim()) { studio.toast('Give the lab a topic or a rough transcript first.', 'error'); return; }
    variants = generateVariants(topic, count, selectedAngles);
    showAll = false;
    studio.toast(`${variants.length} variants scored locally — generation is free, rendering spends credits.`, 'success');
  }

  function renderVariant(variant: Variant) {
    const run = studio.createRun({
      studio: 'shorts',
      prompt: `${variant.hook} Beats: ${variant.beats.join(' ')} Caption: ${variant.caption} CTA: ${variant.cta}`,
      mode: 'Faceless short',
      aspect: '9:16',
      duration: 8,
      title: variant.hook.slice(0, 48)
    });
    if (run) onopen(run);
  }

  async function enhance(variant: Variant) {
    if (enhancingId) return;
    enhancingId = variant.id;
    try {
      const response = await fetch('/api/agent/enhance', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: `${variant.hook} Beats: ${variant.beats.join(' ')} CTA: ${variant.cta}`, studio: 'shorts' })
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; prompt?: string; error?: string };
      if (!payload.ok || !payload.prompt) {
        studio.toast(payload.error ?? 'AI rewrite unavailable — the local variant is unchanged.', 'info');
        return;
      }
      const hook = payload.prompt.split('\n')[0].replace(/^hook:\s*/i, '').trim().slice(0, 120);
      variants = variants.map((item) => item.id === variant.id ? { ...item, hook: hook || item.hook } : item);
      studio.toast('Hook rewritten by the agent — score stands, words are sharper.', 'success');
    } catch {
      studio.toast('AI rewrite unavailable — the local variant is unchanged.', 'info');
    } finally {
      enhancingId = null;
    }
  }

  function downloadPack() {
    if (!variants.length) return;
    const url = URL.createObjectURL(new Blob([variantsToText(topic, variants)], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'variant-pack.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
</script>

<div class="variant-lab">
  <div class="vl-head">
    <div><p class="eyebrow">Variant Lab</p><h3 class="display">One format.<br /><em>100 angles.</em></h3></div>
    <p>Feed the lab a topic, a reference URL’s idea, or a rough transcript. It clones the <em>structure</em> — hook, beats, caption, CTA — then varies the angle and scores every hook transparently. Scoring runs locally and is free; only the final render spends credits.</p>
  </div>

  <div class="vl-controls">
    <label>Source topic / transcript
      <textarea rows="2" bind:value={topic} placeholder="Describe the video you want to clone the format of…"></textarea>
    </label>
    <label>Variants
      <select bind:value={count}>
        <option value={5}>5</option><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
      </select>
    </label>
  </div>
  <div class="angle-row">
    {#each Object.entries(VARIANT_ANGLES) as [id, meta]}
      <label class="angle" class:on={angles[id as VariantAngle]}>
        <input type="checkbox" bind:checked={angles[id as VariantAngle]} /> {meta.label}
      </label>
    {/each}
  </div>
  <div class="vl-actions">
    <button class="btn acid" onclick={generate}><Glyph name="sparkles" size={15} /> Generate variants · free</button>
    {#if variants.length}
      <button class="btn ghost" onclick={downloadPack}><Glyph name="download" size={14} /> Download pack</button>
      <span class="count-note">{variants.length} variants · top score {variants[0].score}/100</span>
    {/if}
  </div>

  {#if variants.length}
    <div class="variant-list">
      {#each visible as variant, i (variant.id)}
        <article class="variant-card">
          <header>
            <span class="rank">#{i + 1}</span>
            <span class="angle-badge">{VARIANT_ANGLES[variant.angle].label}</span>
            <span class="score" title={variant.scoreWhy.join('\n')}>{variant.score}/100</span>
          </header>
          <p class="hook">“{variant.hook}”</p>
          <ol class="beats">{#each variant.beats as beat}<li>{beat}</li>{/each}</ol>
          <p class="cta-line"><Glyph name="zap" size={12} /> {variant.cta}</p>
          <details class="why">
            <summary>Why this score?</summary>
            <ul>{#each variant.scoreWhy as reason}<li>{reason}</li>{/each}</ul>
          </details>
          <div class="variant-actions">
            <button class="btn acid small" onclick={() => renderVariant(variant)}><Glyph name="play" size={13} /> Render this short</button>
            <button class="btn ghost small" disabled={enhancingId === variant.id} onclick={() => enhance(variant)}>
              <Glyph name="wand" size={13} /> {enhancingId === variant.id ? 'Rewriting…' : 'AI rewrite hook'}
            </button>
          </div>
        </article>
      {/each}
    </div>
    {#if variants.length > 12}
      <button class="btn ghost" onclick={() => (showAll = !showAll)}>{showAll ? 'Show top 12' : `Show all ${variants.length} variants`}</button>
    {/if}
  {/if}
</div>

<style>
  .variant-lab { margin-top: 1.4rem; border-top: 1px solid var(--line, rgba(148,163,184,.18)); padding-top: 1.2rem; display: flex; flex-direction: column; gap: .8rem; }
  .vl-head { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: end; }
  .vl-head > p { color: var(--text-muted); font-size: var(--fs-sm); line-height: 1.6; margin: 0; }
  .vl-controls { display: grid; grid-template-columns: 1fr 170px; gap: .8rem; }
  .vl-controls label, .angle-row label { display: flex; flex-direction: column; gap: .3rem; font-size: var(--fs-xs); color: var(--text-secondary); }
  .vl-controls textarea, .vl-controls select {
    background: rgba(7,9,11,.55); border: 1px solid var(--line, rgba(148,163,184,.2)); border-radius: 10px;
    color: #f4f6f2; padding: .5rem .65rem; font-size: var(--fs-sm); font-family: inherit; width: 100%;
  }
  .vl-controls textarea:focus, .vl-controls select:focus { outline: none; border-color: rgba(255,140,170,.45); }
  .angle-row { display: flex; gap: .45rem; flex-wrap: wrap; }
  .angle { flex-direction: row !important; align-items: center; gap: .4rem !important; border: 1px solid var(--line, rgba(148,163,184,.2)); border-radius: 999px; padding: .35rem .75rem; cursor: pointer; font-size: var(--fs-xs); }
  .angle.on { border-color: rgba(255,140,170,.55); background: rgba(255,140,170,.08); color: #f4f6f2; }
  .angle input { accent-color: #ff8caa; }
  .vl-actions { display: flex; gap: .6rem; align-items: center; flex-wrap: wrap; }
  .count-note { font-size: var(--fs-xs); color: var(--text-muted); }
  .btn { display: inline-flex; align-items: center; gap: .45rem; border-radius: 999px; padding: .55rem 1rem; font-size: var(--fs-sm); font-weight: 700; cursor: pointer; border: 1px solid transparent; }
  .btn.acid { background: #b7f04a; color: #10140c; }
  .btn.ghost { background: rgba(255,255,255,.04); color: #f4f6f2; border-color: var(--line, rgba(148,163,184,.2)); }
  .btn.small { padding: .42rem .8rem; font-size: var(--fs-xs); }
  .btn:disabled { opacity: .5; cursor: wait; }
  .variant-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: .8rem; }
  .variant-card { border: 1px solid var(--line, rgba(148,163,184,.18)); border-radius: 16px; padding: .9rem; background: rgba(255,255,255,.02); display: flex; flex-direction: column; gap: .5rem; }
  .variant-card header { display: flex; align-items: center; gap: .5rem; }
  .rank { font-family: ui-monospace, monospace; font-size: var(--fs-xs); color: var(--text-faint); }
  .angle-badge { font-size: var(--fs-2xs); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #ff8caa; border: 1px solid rgba(255,140,170,.4); border-radius: 999px; padding: .12rem .55rem; }
  .score { margin-left: auto; font-family: ui-monospace, monospace; font-size: var(--fs-xs); font-weight: 700; color: #b7f04a; }
  .hook { font-size: var(--fs-base); font-weight: 700; line-height: 1.45; margin: 0; }
  .beats { margin: 0; padding-left: 1.15rem; color: var(--text-secondary); font-size: var(--fs-xs); line-height: 1.6; }
  .cta-line { display: flex; gap: .35rem; align-items: center; font-size: var(--fs-xs); color: var(--text-muted); margin: 0; }
  .why summary { font-size: var(--fs-2xs); color: var(--text-faint); cursor: pointer; }
  .why ul { margin: .35rem 0 0; padding-left: 1.1rem; font-size: var(--fs-2xs); color: var(--text-muted); line-height: 1.55; }
  .variant-actions { display: flex; gap: .45rem; flex-wrap: wrap; margin-top: auto; }
  @media (max-width: 880px) { .vl-head, .vl-controls { grid-template-columns: 1fr; } }
</style>
