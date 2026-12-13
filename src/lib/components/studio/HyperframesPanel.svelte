<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    HYPER_DIMENSIONS, HYPER_TEMPLATES, applyTemplate, compToHtml, lintHyper, sampleHyper,
    type HyperComp
  } from '$lib/engine/hyperframes';
  import { ARTWORK_STILLS, stillForSeed } from '$lib/engine/artwork';
  import { studio } from '$lib/stores/studio.svelte';
  import type { Run } from '$lib/types';
  import Glyph from '../Glyph.svelte';

  let { onopen }: { onopen: (run: Run) => void } = $props();

  let comp = $state<HyperComp>({
    title: 'Launch hook',
    templateId: 'hook-frame',
    aspect: '9:16',
    duration: 8,
    headline: 'Stop scrolling. Watch this.',
    subhead: 'The 20-second version, with proof.',
    caption: 'Captions carry the story even with sound off.',
    cta: 'Follow for part two',
    brand: 'GuruStudio',
    accent: '#b7f04a',
    bg: stillForSeed(7),
    animation: 'rise',
    captionStyle: 'lower',
    showBrand: true
  });

  let canvas: HTMLCanvasElement | null = null;
  let bgImage = $state<HTMLImageElement | null>(null);
  let t = $state(0);
  let playing = $state(false);
  let exporting = $state(false);
  let exportUrl = $state<string | null>(null);
  let raf = 0;
  let startedAt = 0;
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];

  const dims = $derived(HYPER_DIMENSIONS[comp.aspect]);
  const warnings = $derived(lintHyper(comp));
  const sample = $derived(sampleHyper(comp, t));

  $effect(() => {
    const src = comp.bg;
    if (!src) { bgImage = null; return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { bgImage = img; draw(); };
    img.onerror = () => { bgImage = null; draw(); };
    img.src = src;
  });

  $effect(() => { draw(); });

  function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, scale: number) {
    const ratio = Math.max(w / img.naturalWidth, h / img.naturalHeight) * scale;
    const dw = img.naturalWidth * ratio;
    const dh = img.naturalHeight * ratio;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, h / 2);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = dims;
    const s = sampleHyper(comp, t);
    ctx.clearRect(0, 0, w, h);
    // Background: still (with optional Ken Burns push) or accent gradient.
    if (bgImage) {
      drawCover(ctx, bgImage, w, h, s.bgScale);
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, comp.accent);
      grad.addColorStop(1, '#0b0f0c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
    const scrim = ctx.createLinearGradient(0, h * 0.3, 0, h);
    scrim.addColorStop(0, 'rgba(4,6,5,0)');
    scrim.addColorStop(1, 'rgba(4,6,5,0.82)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
    const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.22);
    topScrim.addColorStop(0, 'rgba(4,6,5,0.55)');
    topScrim.addColorStop(1, 'rgba(4,6,5,0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, w, h * 0.22);

    const margin = w * 0.07;
    // Brand bar
    if (comp.showBrand) {
      ctx.save();
      ctx.globalAlpha = s.brand.alpha;
      ctx.fillStyle = '#f4f6f2';
      ctx.font = `700 ${Math.round(w * 0.034)}px system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText((comp.brand || 'GuruStudio').toUpperCase(), margin, h * 0.045);
      ctx.textAlign = 'right';
      ctx.fillText(comp.aspect, w - margin, h * 0.045);
      ctx.restore();
    }
    // Headline + subhead
    ctx.save();
    ctx.translate(w / 2, h * 0.38 + s.headline.dy);
    ctx.scale(s.headline.scale, s.headline.scale);
    ctx.translate(-w / 2, -(h * 0.38));
    ctx.globalAlpha = s.headline.alpha;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const headlineSize = Math.round(w * (comp.aspect === '16:9' ? 0.062 : 0.085));
    ctx.font = `800 ${headlineSize}px system-ui, sans-serif`;
    const headlineLines = wrapLines(ctx, comp.headline, w - margin * 2);
    headlineLines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.2 + i * headlineSize * 1.12));
    ctx.restore();

    const subY = h * 0.2 + headlineLines.length * headlineSize * 1.12 + h * 0.02;
    ctx.save();
    ctx.globalAlpha = s.subhead.alpha;
    ctx.fillStyle = 'rgba(244,246,242,0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `500 ${Math.round(w * 0.04)}px system-ui, sans-serif`;
    wrapLines(ctx, comp.subhead, w - margin * 2).slice(0, 2).forEach((line, i) =>
      ctx.fillText(line, w / 2, subY + s.subhead.dy + i * w * 0.052));
    ctx.restore();

    // CTA pill
    if (comp.cta.trim()) {
      ctx.save();
      ctx.globalAlpha = s.cta.alpha;
      ctx.font = `800 ${Math.round(w * 0.038)}px system-ui, sans-serif`;
      const ctaW = ctx.measureText(comp.cta).width + w * 0.09;
      const ctaH = w * 0.085;
      const cx = (w - ctaW) / 2;
      const cy = h * 0.68 + s.cta.dy;
      pill(ctx, cx, cy, ctaW, ctaH, comp.accent);
      ctx.fillStyle = '#10140c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(comp.cta, w / 2, cy + ctaH / 2 + 1);
      ctx.restore();
    }

    // Caption treatment
    if (comp.caption.trim()) {
      ctx.save();
      ctx.globalAlpha = s.caption.alpha;
      const fontPx = Math.round(w * 0.042);
      ctx.font = `700 ${fontPx}px system-ui, sans-serif`;
      const lines = wrapLines(ctx, comp.caption, w - margin * 2 - (comp.captionStyle === 'lower' ? w * 0.06 : 0)).slice(0, 3);
      const lineH = fontPx * 1.3;
      if (comp.captionStyle === 'banner') {
        const barH = lines.length * lineH + h * 0.035;
        ctx.fillStyle = comp.accent;
        ctx.fillRect(0, h - barH, w, barH);
        ctx.fillStyle = '#10140c';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        lines.forEach((line, i) => ctx.fillText(line, w / 2, h - barH + h * 0.017 + i * lineH));
      } else if (comp.captionStyle === 'center') {
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.8 + i * lineH));
      } else {
        const maxW = Math.max(...lines.map((line) => ctx.measureText(line).width)) + w * 0.07;
        const boxH = lines.length * lineH + h * 0.028;
        const bx = (w - maxW) / 2;
        const by = h - boxH - h * 0.045;
        pill(ctx, bx, by, maxW, boxH, 'rgba(5,8,7,0.72)');
        ctx.fillStyle = '#f4f6f2';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        lines.forEach((line, i) => ctx.fillText(line, w / 2, by + h * 0.014 + i * lineH));
      }
      ctx.restore();
    }
  }

  function stopPlayback() {
    playing = false;
    cancelAnimationFrame(raf);
  }

  function tick(now: number) {
    const elapsed = (now - startedAt) / 1000;
    if (exporting) {
      t = Math.min(comp.duration, elapsed);
      draw();
      if (elapsed >= comp.duration) { finishExport(); return; }
      raf = requestAnimationFrame(tick);
      return;
    }
    if (elapsed >= comp.duration) {
      if (playing) { startedAt = now; t = 0; raf = requestAnimationFrame(tick); }
      return;
    }
    t = elapsed;
    raf = requestAnimationFrame(tick);
  }

  function play() {
    stopPlayback();
    playing = true;
    startedAt = performance.now() - t * 1000;
    raf = requestAnimationFrame(tick);
  }

  function pickMime(): string | undefined {
    const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    return candidates.find((type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type));
  }

  function registerRun(blob: Blob | null, note: string): Run | null {
    const run = studio.createRun({
      studio: 'hyperframes',
      prompt: `${comp.headline} ${comp.subhead} Caption: ${comp.caption} CTA: ${comp.cta} Template: ${comp.templateId}.`,
      mode: HYPER_TEMPLATES.find((item) => item.id === comp.templateId)?.name ?? 'Hook frame',
      aspect: comp.aspect,
      duration: Math.round(comp.duration),
      title: comp.title || comp.headline.slice(0, 42)
    }, { simulate: false });
    if (!run) return null;
    studio.runs = studio.runs.map((item) => item.id === run.id ? {
      ...item,
      status: 'complete' as const,
      progress: 100,
      media: {
        id: run.id,
        url: stillForSeed(run.seed),
        model: 'Browser engine (free)',
        engine: 'local' as const,
        contentType: 'image/png',
        bytes: blob?.size ?? 0,
        createdAt: Date.now()
      },
      note
    } : item);
    studio.queue = studio.queue.map((job) => job.runId === run.id ? { ...job, status: 'done' as const, progress: 100, eta: 'Ready' } : job);
    studio.persist();
    return run;
  }

  function finishExport() {
    exporting = false;
    cancelAnimationFrame(raf);
    const rec = recorder;
    recorder = null;
    if (rec && rec.state !== 'inactive') rec.stop();
    else finalizeExport(null);
  }

  function finalizeExport(blob: Blob | null) {
    if (blob && blob.size > 0) {
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      exportUrl = URL.createObjectURL(blob);
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const a = document.createElement('a');
      a.href = exportUrl;
      a.download = `${(comp.title || 'hyperframe').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
      a.click();
      const run = registerRun(blob, 'Rendered locally in your browser — the HyperFrames engine is free, no credits spent.');
      studio.toast(`“${comp.title}” exported. The browser engine is free — no credits spent.`, 'success');
      if (run) onopen(run);
    } else {
      studio.toast('Export was empty — try again, or download the HTML composition.', 'error');
    }
  }

  function exportVideo() {
    if (!canvas || exporting) return;
    draw();
    const mime = pickMime();
    if (!mime || typeof MediaRecorder === 'undefined') {
      studio.toast('Video recording is not supported in this browser — download the HTML instead.', 'error');
      return;
    }
    chunks = [];
    const stream = canvas.captureStream(30);
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => finalizeExport(new Blob(chunks, { type: mime.split(';')[0] }));
    stopPlayback();
    exporting = true;
    t = 0;
    draw();
    recorder.start();
    startedAt = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function downloadHtml() {
    const html = compToHtml(comp);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(comp.title || 'hyperframe').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    studio.toast('HTML composition downloaded — same scene, portable file.', 'success');
  }

  function saveComposition() {
    const run = registerRun(null, 'Composition saved. Export video from the HyperFrames studio any time — free engine.');
    if (run) { studio.toast(`“${run.title}” saved to your gallery.`, 'success'); onopen(run); }
  }

  onDestroy(() => {
    cancelAnimationFrame(raf);
    if (exportUrl) URL.revokeObjectURL(exportUrl);
  });
</script>

<section class="hf-panel">
  <div class="panel-head">
    <div><p class="eyebrow">Write HTML · Render video</p><h2 class="display">Scenes with a<br /><em>timeline.</em></h2></div>
    <p>A composition is timed layers — background, brand, headline, captions, CTA — sampled frame by frame and rendered right here in your browser. The engine and pipeline are free; only model generation spends credits. Prefer a file? Export the same scene as standalone HTML.</p>
  </div>

  <div class="hf-grid">
    <div class="hf-controls card">
      <p class="group-label">Template</p>
      <div class="templates">
        {#each HYPER_TEMPLATES as template}
          <button class="template" class:on={comp.templateId === template.id} onclick={() => { comp = applyTemplate(comp, template.id); t = 0; }} title={template.blurb}>
            <strong>{template.name}</strong><span>{template.blurb}</span>
          </button>
        {/each}
      </div>

      <label>Title<input bind:value={comp.title} placeholder="Launch hook" /></label>
      <label>Headline<textarea rows="2" bind:value={comp.headline}></textarea></label>
      <label>Subhead<input bind:value={comp.subhead} /></label>
      <label>Caption<input bind:value={comp.caption} /></label>
      <div class="row2">
        <label>Call to action<input bind:value={comp.cta} /></label>
        <label>Brand<input bind:value={comp.brand} disabled={!comp.showBrand} /></label>
      </div>
      <label class="check"><input type="checkbox" bind:checked={comp.showBrand} /> Show brand bar</label>

      <div class="row2">
        <label>Aspect
          <select bind:value={comp.aspect}>
            <option value="9:16">9:16 · Vertical</option>
            <option value="1:1">1:1 · Square</option>
            <option value="16:9">16:9 · Wide</option>
          </select>
        </label>
        <label>Animation
          <select bind:value={comp.animation}>
            <option value="rise">Rise in</option>
            <option value="fade">Fade</option>
            <option value="scale">Scale pop</option>
            <option value="kenburns">Ken Burns push</option>
          </select>
        </label>
      </div>
      <div class="row2">
        <label>Caption style
          <select bind:value={comp.captionStyle}>
            <option value="lower">Lower pill</option>
            <option value="center">Centred block</option>
            <option value="banner">Accent banner</option>
          </select>
        </label>
        <label>Duration · {comp.duration.toFixed(0)}s
          <input type="range" min="2" max="30" step="1" bind:value={comp.duration} />
        </label>
      </div>
      <label>Accent colour<input type="color" bind:value={comp.accent} /></label>

      <p class="group-label">Background still</p>
      <div class="stills">
        {#each ARTWORK_STILLS as still}
          <button class="still" class:on={comp.bg === still} onclick={() => { comp.bg = still; }} aria-label="Use still as background">
            <img src={still} alt="" loading="lazy" />
          </button>
        {/each}
      </div>
      <label>…or image URL<input bind:value={comp.bg} placeholder="https://…/poster.jpg" /></label>

      {#if warnings.length}
        <div class="lint">
          <p><Glyph name="warning" size={13} /> Composition lint</p>
          <ul>{#each warnings as warning}<li>{warning}</li>{/each}</ul>
        </div>
      {:else}
        <p class="lint-clean"><Glyph name="check" size={13} /> Lint clean — the frame is ready to render.</p>
      {/if}
    </div>

    <div class="hf-stage">
      <div class="stage-frame" style={`--ar: ${dims.w}/${dims.h}`}>
        <canvas bind:this={canvas} width={dims.w} height={dims.h}></canvas>
      </div>
      <div class="transport">
        {#if playing || exporting}
          <button class="btn ghost" onclick={() => { stopPlayback(); if (exporting) { exporting = false; recorder?.stop(); } }}><Glyph name="pause" size={14} /> Stop</button>
        {:else}
          <button class="btn ghost" onclick={play}><Glyph name="play" size={14} /> Play</button>
        {/if}
        <input type="range" min="0" max={comp.duration} step="0.01" value={t} oninput={(e) => { stopPlayback(); t = Number((e.target as HTMLInputElement).value); draw(); }} aria-label="Scrub timeline" />
        <span class="mono">{t.toFixed(1)}s / {comp.duration.toFixed(0)}s</span>
      </div>
      <div class="stage-actions">
        <button class="btn primary" disabled={exporting} onclick={exportVideo}><Glyph name="cinema" size={15} /> {exporting ? 'Rendering…' : 'Export video · free'}</button>
        <button class="btn ghost" onclick={downloadHtml}><Glyph name="download" size={14} /> HTML scene</button>
        <button class="btn ghost" onclick={saveComposition}><Glyph name="plus" size={14} /> Save to gallery</button>
      </div>
      {#if exportUrl}
        <p class="export-note">Last export ready — <a href={exportUrl} download>open / download the video file</a>. It lives in this browser session; save the file to keep it.</p>
      {/if}
      <div class="stage-notes">
        <span><Glyph name="check" size={12} /> Engine renders locally</span>
        <span><Glyph name="check" size={12} /> No credits for rendering</span>
        <span><Glyph name="check" size={12} /> HTML export is portable</span>
      </div>
    </div>
  </div>
</section>

<style>
  .hf-panel { display: flex; flex-direction: column; gap: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: end; }
  .panel-head > div p:last-child, .panel-head > p { color: var(--text-muted); font-size: var(--fs-sm); line-height: 1.6; max-width: 46ch; }
  .hf-grid { display: grid; grid-template-columns: minmax(320px, 430px) 1fr; gap: 1rem; align-items: start; }
  .hf-controls { display: flex; flex-direction: column; gap: .7rem; padding: 1rem; background: rgba(255,255,255,.02); border: 1px solid var(--line, rgba(148,163,184,.18)); border-radius: var(--r-lg, 16px); }
  .group-label { font-size: var(--fs-2xs); letter-spacing: .14em; text-transform: uppercase; color: var(--text-faint); margin: 0; }
  .templates { display: grid; grid-template-columns: 1fr 1fr; gap: .45rem; }
  .template { text-align: left; border: 1px solid var(--line, rgba(148,163,184,.2)); background: rgba(255,255,255,.03); border-radius: var(--r-lg, 14px); padding: .55rem .7rem; cursor: pointer; color: var(--text-primary, #f4f6f2); display: flex; flex-direction: column; gap: .2rem; }
  .template strong { font-size: var(--fs-sm); }
  .template span { font-size: var(--fs-2xs); color: var(--text-muted); line-height: 1.45; }
  .template.on { border-color: rgba(34,211,238,.55); background: rgba(34,211,238,.08); }
  .hf-controls label { display: flex; flex-direction: column; gap: .3rem; font-size: var(--fs-xs); color: var(--text-secondary); }
  .hf-controls input, .hf-controls textarea, .hf-controls select {
    background: rgba(7,9,11,.55); border: 1px solid var(--line, rgba(148,163,184,.2)); border-radius: var(--r-md, 10px);
    color: var(--text-primary, #f4f6f2); padding: .5rem .65rem; font-size: var(--fs-sm); font-family: inherit; width: 100%;
  }
  .hf-controls input:focus, .hf-controls textarea:focus, .hf-controls select:focus { outline: none; border-color: rgba(34,211,238,.4); }
  .hf-controls input[type='color'] { padding: .15rem; height: 2.2rem; }
  .hf-controls input[type='range'] { padding: 0; }
  .hf-controls .check { flex-direction: row; align-items: center; gap: .5rem; }
  .hf-controls .check input { width: auto; }
  .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; }
  .stills { display: grid; grid-template-columns: repeat(5, 1fr); gap: .4rem; }
  .still { border: 2px solid transparent; border-radius: 8px; overflow: hidden; padding: 0; background: none; cursor: pointer; aspect-ratio: 1; }
  .still img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .still.on { border-color: rgba(34,211,238,.7); }
  .lint { border: 1px solid rgba(251,191,36,.35); background: rgba(251,191,36,.07); border-radius: var(--r-md, 10px); padding: .6rem .8rem; }
  .lint p { margin: 0 0 .3rem; font-size: var(--fs-xs); font-weight: 700; color: #fbbf24; display: flex; gap: .35rem; align-items: center; }
  .lint ul { margin: 0; padding-left: 1.1rem; color: var(--text-secondary); font-size: var(--fs-xs); line-height: 1.55; }
  .lint-clean { display: flex; gap: .4rem; align-items: center; font-size: var(--fs-xs); color: #34d399; margin: 0; }
  .hf-stage { display: flex; flex-direction: column; gap: .7rem; align-items: center; }
  .stage-frame { width: min(100%, 420px); aspect-ratio: var(--ar); border-radius: 18px; overflow: hidden; border: 1px solid var(--line, rgba(148,163,184,.2)); background: #07090b; }
  .stage-frame canvas { width: 100%; height: 100%; display: block; }
  .transport { display: flex; align-items: center; gap: .6rem; width: min(100%, 520px); }
  .transport input[type='range'] { flex: 1; accent-color: #22d3ee; }
  .transport .mono { font-size: var(--fs-xs); color: var(--text-muted); white-space: nowrap; }
  .stage-actions { display: flex; gap: .5rem; flex-wrap: wrap; justify-content: center; }
  .btn { display: inline-flex; align-items: center; gap: .45rem; border-radius: 999px; padding: .55rem 1rem; font-size: var(--fs-sm); font-weight: 700; cursor: pointer; border: 1px solid transparent; }
  .btn.primary { background: #b7f04a; color: #10140c; }
  .btn.primary:disabled { opacity: .55; cursor: wait; }
  .btn.ghost { background: rgba(255,255,255,.04); color: var(--text-primary, #f4f6f2); border-color: var(--line, rgba(148,163,184,.2)); }
  .export-note { font-size: var(--fs-xs); color: var(--text-muted); text-align: center; margin: 0; }
  .export-note a { color: #22d3ee; }
  .stage-notes { display: flex; gap: .55rem; flex-wrap: wrap; justify-content: center; font-size: var(--fs-2xs); color: var(--text-faint); }
  .stage-notes span { display: inline-flex; align-items: center; gap: .2rem; }
  @media (max-width: 880px) { .panel-head, .hf-grid { grid-template-columns: 1fr; } }
</style>
