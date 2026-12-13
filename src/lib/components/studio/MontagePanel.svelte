<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    buildManifest, buildTimeline, captionAt, clipAtTime, estimateGenerationCredits, exportSrt,
    pacingReport, parseSrt, timelineDuration,
    type MontageClip
  } from '$lib/engine/montage';
  import { HYPER_DIMENSIONS, type HyperAspect } from '$lib/engine/hyperframes';
  import { parseYouTubeId, youtubeThumbnail } from '$lib/engine/shorts';
  import { ARTWORK_STILLS, stillForSeed } from '$lib/engine/artwork';
  import { studio } from '$lib/stores/studio.svelte';
  import type { Run } from '$lib/types';
  import Glyph from '../Glyph.svelte';

  let { onopen }: { onopen: (run: Run) => void } = $props();

  let uid = 100;
  const nextId = () => `clip-${(uid += 1)}`;

  let title = $state('Launch montage');
  let aspect = $state<HyperAspect>('16:9');
  let clips = $state<MontageClip[]>([
    { id: nextId(), source: 'url', url: ARTWORK_STILLS[2], poster: ARTWORK_STILLS[2], title: 'Opening still — hero frame', start: 0, end: 5, caption: 'Start with the strongest frame.', transition: 'fade' },
    { id: nextId(), source: 'url', url: ARTWORK_STILLS[5], poster: ARTWORK_STILLS[5], title: 'Second beat — the proof', start: 0, end: 6, caption: 'Then show the evidence.', transition: 'fade' }
  ]);
  let ytUrl = $state('');
  let directUrl = $state('');
  let srtText = $state('');
  let t = $state(0);
  let playing = $state(false);
  let exporting = $state(false);
  let exportUrl = $state<string | null>(null);
  let fileInput: HTMLInputElement | null = null;
  let srtInput: HTMLInputElement | null = null;

  const cues = $derived(parseSrt(srtText));
  const timeline = $derived(buildTimeline(clips));
  const total = $derived(timelineDuration(clips));
  const warnings = $derived(pacingReport(clips, cues));
  const dims = $derived(HYPER_DIMENSIONS[aspect]);
  const galleryRuns = $derived(studio.runs.filter((run) => run.media?.url));

  let canvas: HTMLCanvasElement | null = null;
  let raf = 0;
  let startedAt = 0;
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  const posterCache = new Map<string, HTMLImageElement>();
  const videoCache = new Map<string, HTMLVideoElement>();
  const failedVideos = new Set<string>();
  let mediaVersion = $state(0);

  $effect(() => {
    for (const clip of clips) {
      if (clip.poster && !posterCache.has(clip.poster)) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => { mediaVersion += 1; draw(); };
        img.onerror = () => { posterCache.set(clip.poster, img); };
        img.src = clip.poster;
        posterCache.set(clip.poster, img);
      }
    }
    draw();
  });

  function videoFor(clip: MontageClip): HTMLVideoElement | null {
    if (!clip.url || clip.source === 'youtube' || failedVideos.has(clip.id)) return null;
    let video = videoCache.get(clip.id);
    if (!video) {
      video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.loop = true;
      video.preload = 'auto';
      video.crossOrigin = 'anonymous';
      video.onerror = () => { failedVideos.add(clip.id); draw(); };
      video.src = clip.url;
      videoCache.set(clip.id, video);
    }
    return video;
  }

  function drawCoverImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLVideoElement, w: number, h: number, iw: number, ih: number) {
    if (!iw || !ih) return;
    const ratio = Math.max(w / iw, h / ih);
    const dw = iw * ratio;
    const dh = ih * ratio;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function draw() {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    void mediaVersion;
    const { w, h } = dims;
    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, w, h);
    const sample = clipAtTime(timeline, t);
    if (!sample) {
      ctx.fillStyle = 'rgba(244,246,242,.7)';
      ctx.font = `600 ${Math.round(w * 0.03)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Add a clip to start the cut.', w / 2, h / 2);
      return;
    }
    const { clip, localT, alpha } = sample;
    ctx.save();
    ctx.globalAlpha = alpha;
    const video = videoFor(clip);
    let drew = false;
    if (video && video.readyState >= 2 && video.videoWidth) {
      if (playing || exporting) {
        const target = clip.start + localT;
        if (Math.abs(video.currentTime - target) > 0.35) video.currentTime = target;
        if (video.paused) void video.play().catch(() => undefined);
      }
      drawCoverImage(ctx, video, w, h, video.videoWidth, video.videoHeight);
      drew = true;
    }
    if (!drew) {
      const poster = clip.poster ? posterCache.get(clip.poster) : undefined;
      if (poster && poster.naturalWidth) drawCoverImage(ctx, poster, w, h, poster.naturalWidth, poster.naturalHeight);
      else {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#1c2420');
        grad.addColorStop(1, '#07090b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
    }
    ctx.restore();
    // Fade through black at the joins.
    if (alpha < 1) {
      ctx.fillStyle = `rgba(0,0,0,${(1 - alpha).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    // Scrim + caption pill.
    const scrim = ctx.createLinearGradient(0, h * 0.62, 0, h);
    scrim.addColorStop(0, 'rgba(4,6,5,0)');
    scrim.addColorStop(1, 'rgba(4,6,5,0.78)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    const line = captionAt(cues, clip, t);
    if (line) {
      ctx.save();
      const fontPx = Math.round(w * 0.042);
      ctx.font = `700 ${fontPx}px system-ui, sans-serif`;
      const maxW = w * 0.86;
      const words = line.split(/\s+/);
      const lines: string[] = [];
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width > maxW && current) { lines.push(current); current = word; } else current = test;
      }
      if (current) lines.push(current);
      const shown = lines.slice(0, 2);
      const lineH = fontPx * 1.3;
      const boxW = Math.min(w * 0.92, Math.max(...shown.map((l) => ctx.measureText(l).width)) + w * 0.06);
      const boxH = shown.length * lineH + h * 0.028;
      const bx = (w - boxW) / 2;
      const by = h - boxH - h * 0.04;
      ctx.fillStyle = 'rgba(5,8,7,0.74)';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, boxW, boxH, boxH / 2);
      else ctx.rect(bx, by, boxW, boxH);
      ctx.fill();
      ctx.fillStyle = '#f4f6f2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      shown.forEach((l, i) => ctx.fillText(l, w / 2, by + h * 0.014 + i * lineH));
      ctx.restore();
    }
    // Clip title tag.
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = 'rgba(244,246,242,.92)';
    ctx.font = `600 ${Math.round(w * 0.026)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${sample.index + 1}. ${clip.title}`, w * 0.04, h * 0.035);
    ctx.restore();
  }

  $effect(() => { draw(); });

  function stopPlayback() {
    playing = false;
    exporting = false;
    cancelAnimationFrame(raf);
    for (const video of videoCache.values()) video.pause();
  }

  function tick(now: number) {
    const elapsed = (now - startedAt) / 1000;
    t = exporting ? Math.min(total, elapsed) : elapsed;
    draw();
    if (exporting) {
      if (elapsed >= total) { finishExport(); return; }
    } else if (elapsed >= total) {
      startedAt = now;
      t = 0;
    }
    raf = requestAnimationFrame(tick);
  }

  function play() {
    stopPlayback();
    playing = true;
    startedAt = performance.now() - t * 1000;
    raf = requestAnimationFrame(tick);
  }

  function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= clips.length) return;
    const next = [...clips];
    [next[index], next[target]] = [next[target], next[index]];
    clips = next;
  }

  function removeClip(id: string) {
    clips = clips.filter((clip) => clip.id !== id);
    videoCache.delete(id);
  }

  function addYoutube() {
    const id = parseYouTubeId(ytUrl);
    if (!id) { studio.toast('Paste a valid YouTube URL first.', 'error'); return; }
    clips = [...clips, { id: nextId(), source: 'youtube', url: '', poster: youtubeThumbnail(id), youtubeId: id, title: `Reference — ${id}`, start: 0, end: 12, caption: '', transition: 'fade' }];
    ytUrl = '';
    studio.toast('Reference added. Upload the file for motion, or keep it as a poster cut in the remake.', 'success');
  }

  function addDirect() {
    const url = directUrl.trim();
    if (!url) { studio.toast('Paste a direct media URL first.', 'error'); return; }
    const isImage = /\.(png|jpe?g|webp|gif)(\?|#|$)/i.test(url);
    clips = [...clips, { id: nextId(), source: 'url', url, poster: isImage ? url : stillForSeed(3), title: 'Remote clip', start: 0, end: isImage ? 5 : 10, caption: '', transition: 'fade' }];
    directUrl = '';
  }

  function addRunClip(runId: string) {
    const run = studio.runs.find((item) => item.id === runId);
    if (!run?.media?.url) return;
    const isVideo = run.media.contentType.startsWith('video');
    clips = [...clips, {
      id: nextId(), source: 'run', url: isVideo ? run.media.url : '', poster: stillForSeed(run.seed),
      title: run.title, start: 0, end: Math.max(3, run.duration), caption: '', transition: 'fade'
    }];
  }

  function onFiles(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      clips = [...clips, { id: nextId(), source: 'file', url, poster: stillForSeed(5), title: file.name.replace(/\.[^.]+$/, ''), start: 0, end: Math.max(2, probe.duration || 10), caption: '', transition: 'cut' }];
      studio.toast('File added to the timeline.', 'success');
    };
    probe.onerror = () => {
      clips = [...clips, { id: nextId(), source: 'file', url, poster: stillForSeed(5), title: file.name.replace(/\.[^.]+$/, ''), start: 0, end: 10, caption: '', transition: 'cut' }];
    };
    probe.src = url;
    input.value = '';
  }

  function onSrt(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      srtText = text;
      studio.toast(`Loaded ${parseSrt(text).length} caption cues.`, 'success');
    });
    input.value = '';
  }

  function pickMime(): string | undefined {
    const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    return candidates.find((type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type));
  }

  function registerRun(blob: Blob | null): Run | null {
    const run = studio.createRun({
      studio: 'montage',
      prompt: `${title} — ${clips.length} clips, ${Math.round(total)}s cut. ${clips.map((c) => c.title).join(' → ')}`,
      mode: 'Timeline assembly',
      aspect,
      duration: Math.max(3, Math.round(total)),
      title
    }, { simulate: false });
    if (!run) return null;
    studio.runs = studio.runs.map((item) => item.id === run.id ? {
      ...item, status: 'complete' as const, progress: 100,
      media: { id: run.id, url: stillForSeed(run.seed), model: 'Browser engine (free)', engine: 'local' as const, contentType: 'image/png', bytes: blob?.size ?? 0, createdAt: Date.now() },
      note: 'Assembled locally — the montage engine is free; only generated source clips spend credits.'
    } : item);
    studio.queue = studio.queue.map((job) => job.runId === run.id ? { ...job, status: 'done' as const, progress: 100, eta: 'Ready' } : job);
    studio.persist();
    return run;
  }

  function finishExport() {
    const rec = recorder;
    recorder = null;
    exporting = false;
    cancelAnimationFrame(raf);
    for (const video of videoCache.values()) video.pause();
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
      a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
      a.click();
      const run = registerRun(blob);
      studio.toast(`“${title}” exported — assembly was free, no credits spent.`, 'success');
      if (run) onopen(run);
    } else {
      studio.toast('Export was empty — try again in a browser with MediaRecorder support.', 'error');
    }
  }

  function exportVideo() {
    if (!canvas || exporting || !clips.length) return;
    const mime = pickMime();
    if (!mime || typeof MediaRecorder === 'undefined') {
      studio.toast('Video recording is not supported in this browser yet.', 'error');
      return;
    }
    chunks = [];
    recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8_000_000 });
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

  function download(name: string, content: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function downloadManifest() {
    download(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-manifest.json`, JSON.stringify(buildManifest(title, aspect, clips, cues), null, 2), 'application/json');
    studio.toast('Delivery manifest downloaded.', 'success');
  }

  function downloadSrt() {
    const generated = cues.length ? cues : clips.map((clip, i) => {
      const tl = timeline[i];
      return { start: tl?.offsetStart ?? 0, end: tl?.offsetEnd ?? 0, text: clip.caption };
    }).filter((cue) => cue.text.trim());
    download(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.srt`, exportSrt(generated), 'text/plain');
    studio.toast('Subtitles downloaded.', 'success');
  }

  function saveToGallery() {
    const run = registerRun(null);
    if (run) { studio.toast(`“${run.title}” saved to your gallery.`, 'success'); onopen(run); }
  }

  onDestroy(() => {
    cancelAnimationFrame(raf);
    if (exportUrl) URL.revokeObjectURL(exportUrl);
  });
</script>

<section class="mt-panel">
  <div class="panel-head">
    <div><p class="eyebrow">Assembly · Governance · Delivery</p><h2 class="display">Many clips.<br /><em>One governed cut.</em></h2></div>
    <p>Stack gallery renders, uploads, remote media and YouTube references into one timeline. Pacing gates flag flash frames and over-long holds before export; captions can come from an SRT track or per-clip lines. Assembly and rendering run locally and are free — credits only apply when models generate the source clips.</p>
  </div>

  <div class="mt-grid">
    <div class="mt-side">
      <div class="card-block">
        <p class="group-label">Add media</p>
        <label>Cut title<input bind:value={title} /></label>
        <label>From my gallery
          <select onchange={(e) => addRunClip((e.target as HTMLSelectElement).value)} value="">
            <option value="" disabled>Choose a finished run…</option>
            {#each galleryRuns as run}<option value={run.id}>{run.title}</option>{/each}
          </select>
        </label>
        <label>YouTube reference (remake seed)<input bind:value={ytUrl} placeholder="https://youtube.com/watch?v=…" /></label>
        <button class="btn small" onclick={addYoutube}><Glyph name="link" size={13} /> Add reference</button>
        <label>Direct media URL<input bind:value={directUrl} placeholder="https://…/clip.mp4" /></label>
        <button class="btn small" onclick={addDirect}><Glyph name="plus" size={13} /> Add remote clip</button>
        <input bind:this={fileInput} type="file" accept="video/*" hidden onchange={onFiles} />
        <button class="btn small" onclick={() => fileInput?.click()}><Glyph name="upload" size={13} /> Upload video file</button>
        <p class="hint">Browser note: YouTube and cross-origin clips render as poster + caption cuts. Uploaded files and same-origin renders play in motion.</p>
      </div>

      <div class="card-block">
        <p class="group-label">Captions · SRT</p>
        <input bind:this={srtInput} type="file" accept=".srt,text/plain" hidden onchange={onSrt} />
        <button class="btn small" onclick={() => srtInput?.click()}><Glyph name="captions" size={13} /> Import .srt</button>
        <span class="mono-note">{cues.length} cues loaded{cues.length ? '' : ' — per-clip captions apply'}</span>
        <textarea rows="4" bind:value={srtText} placeholder="Paste SRT here — 1&#10;00:00:00,000 --> 00:00:04,000&#10;Your line…"></textarea>
      </div>

      <div class="card-block">
        <p class="group-label">Output</p>
        <label>Aspect
          <select bind:value={aspect}>
            <option value="16:9">16:9 · Wide</option>
            <option value="9:16">9:16 · Vertical</option>
            <option value="1:1">1:1 · Square</option>
          </select>
        </label>
        <p class="estimate">Timeline {total.toFixed(1)}s · {clips.length} clips · source generation ≈ {estimateGenerationCredits(clips)} credits (assembly free)</p>
      </div>

      {#if warnings.length}
        <div class="lint">
          <p><Glyph name="warning" size={13} /> Quality gates</p>
          <ul>{#each warnings as warning}<li>{warning}</li>{/each}</ul>
        </div>
      {:else}
        <p class="lint-clean"><Glyph name="check" size={13} /> All pacing gates passed.</p>
      {/if}
    </div>

    <div class="mt-main">
      <div class="stage-frame" style={`--ar: ${dims.w}/${dims.h}`}>
        <canvas bind:this={canvas} width={dims.w} height={dims.h}></canvas>
      </div>
      <div class="transport">
        {#if playing || exporting}
          <button class="btn ghost" onclick={stopPlayback}><Glyph name="pause" size={14} /> Stop</button>
        {:else}
          <button class="btn ghost" onclick={play}><Glyph name="play" size={14} /> Play cut</button>
        {/if}
        <input type="range" min="0" max={total || 0.1} step="0.01" value={t} oninput={(e) => { stopPlayback(); t = Number((e.target as HTMLInputElement).value); draw(); }} aria-label="Scrub timeline" />
        <span class="mono">{t.toFixed(1)}s / {total.toFixed(1)}s</span>
      </div>
      <div class="stage-actions">
        <button class="btn primary" disabled={exporting || !clips.length} onclick={exportVideo}><Glyph name="cinema" size={15} /> {exporting ? 'Rendering…' : 'Export cut · free'}</button>
        <button class="btn ghost" onclick={downloadManifest}><Glyph name="download" size={14} /> Manifest</button>
        <button class="btn ghost" onclick={downloadSrt}><Glyph name="captions" size={14} /> Subtitles</button>
        <button class="btn ghost" onclick={saveToGallery}><Glyph name="plus" size={14} /> Save to gallery</button>
      </div>
      {#if exportUrl}
        <p class="export-note">Last export ready — <a href={exportUrl} download>open / download the video</a>. It lives in this browser session; save the file to keep it.</p>
      {/if}

      <p class="group-label">Timeline · {clips.length} clips</p>
      <div class="clip-list">
        {#each clips as clip, i (clip.id)}
          <div class="clip-row">
            <img class="thumb" src={clip.poster || stillForSeed(1)} alt="" />
            <div class="clip-fields">
              <input class="clip-title" bind:value={clip.title} aria-label="Clip title" />
              <input class="clip-cap" bind:value={clip.caption} placeholder="Caption line for this clip…" aria-label="Clip caption" />
              <div class="clip-meta">
                <span class="badge">{clip.source}{clip.youtubeId ? ' · ' + clip.youtubeId : ''}</span>
                <label>from <input type="number" min="0" step="0.5" bind:value={clip.start} />s</label>
                <label>to <input type="number" min="0" step="0.5" bind:value={clip.end} />s</label>
                <select bind:value={clip.transition} aria-label="Transition">
                  <option value="cut">Cut</option>
                  <option value="fade">Fade</option>
                </select>
              </div>
            </div>
            <div class="clip-tools">
              <button onclick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">↑</button>
              <button onclick={() => move(i, 1)} disabled={i === clips.length - 1} aria-label="Move later">↓</button>
              <button onclick={() => removeClip(clip.id)} aria-label="Remove clip"><Glyph name="close" size={13} /></button>
            </div>
          </div>
        {:else}
          <p class="hint">No clips yet — add a gallery run, a reference, a URL or an upload.</p>
        {/each}
      </div>
    </div>
  </div>
</section>

<style>
  .mt-panel { display: flex; flex-direction: column; gap: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: end; }
  .panel-head > p { color: var(--text-muted); font-size: var(--fs-sm); line-height: 1.6; max-width: 48ch; }
  .mt-grid { display: grid; grid-template-columns: 320px 1fr; gap: 1rem; align-items: start; }
  .mt-side { display: flex; flex-direction: column; gap: .8rem; }
  .card-block { display: flex; flex-direction: column; gap: .55rem; padding: .9rem; background: rgba(255,255,255,.02); border: 1px solid var(--line, rgba(148,163,184,.18)); border-radius: var(--r-lg, 16px); }
  .group-label { font-size: var(--fs-2xs); letter-spacing: .14em; text-transform: uppercase; color: var(--text-faint); margin: 0; }
  .card-block label { display: flex; flex-direction: column; gap: .3rem; font-size: var(--fs-xs); color: var(--text-secondary); }
  .card-block input:not([type='file']), .card-block textarea, .card-block select, .clip-row input, .clip-row select {
    background: rgba(7,9,11,.55); border: 1px solid var(--line, rgba(148,163,184,.2)); border-radius: var(--r-md, 10px);
    color: var(--text-primary, #f4f6f2); padding: .48rem .6rem; font-size: var(--fs-sm); font-family: inherit; width: 100%;
  }
  .card-block textarea { resize: vertical; font-family: ui-monospace, monospace; font-size: var(--fs-xs); }
  .card-block input:focus, .card-block textarea:focus, .card-block select:focus, .clip-row input:focus, .clip-row select:focus { outline: none; border-color: rgba(251,191,36,.45); }
  .btn { display: inline-flex; align-items: center; gap: .45rem; border-radius: 999px; padding: .55rem 1rem; font-size: var(--fs-sm); font-weight: 700; cursor: pointer; border: 1px solid transparent; }
  .btn.small { padding: .42rem .8rem; font-size: var(--fs-xs); align-self: flex-start; background: rgba(255,255,255,.05); color: var(--text-primary, #f4f6f2); border-color: var(--line, rgba(148,163,184,.2)); }
  .btn.primary { background: #b7f04a; color: #10140c; }
  .btn.primary:disabled { opacity: .5; cursor: not-allowed; }
  .btn.ghost { background: rgba(255,255,255,.04); color: var(--text-primary, #f4f6f2); border-color: var(--line, rgba(148,163,184,.2)); }
  .hint { font-size: var(--fs-2xs); color: var(--text-faint); line-height: 1.55; margin: 0; }
  .mono-note { font-size: var(--fs-2xs); color: var(--text-muted); font-family: ui-monospace, monospace; }
  .estimate { font-size: var(--fs-xs); color: var(--text-secondary); margin: 0; line-height: 1.5; }
  .lint { border: 1px solid rgba(251,191,36,.35); background: rgba(251,191,36,.07); border-radius: var(--r-md, 10px); padding: .6rem .8rem; }
  .lint p { margin: 0 0 .3rem; font-size: var(--fs-xs); font-weight: 700; color: #fbbf24; display: flex; gap: .35rem; align-items: center; }
  .lint ul { margin: 0; padding-left: 1.1rem; color: var(--text-secondary); font-size: var(--fs-xs); line-height: 1.55; }
  .lint-clean { display: flex; gap: .4rem; align-items: center; font-size: var(--fs-xs); color: #34d399; margin: 0; }
  .mt-main { display: flex; flex-direction: column; gap: .7rem; }
  .stage-frame { width: min(100%, 640px); aspect-ratio: var(--ar); border-radius: 18px; overflow: hidden; border: 1px solid var(--line, rgba(148,163,184,.2)); background: #07090b; align-self: center; width: min(100%, 640px); }
  .stage-frame canvas { width: 100%; height: 100%; display: block; }
  .transport { display: flex; align-items: center; gap: .6rem; width: min(100%, 640px); align-self: center; }
  .transport input[type='range'] { flex: 1; accent-color: #fbbf24; }
  .transport .mono { font-size: var(--fs-xs); color: var(--text-muted); white-space: nowrap; font-family: ui-monospace, monospace; }
  .stage-actions { display: flex; gap: .5rem; flex-wrap: wrap; justify-content: center; }
  .export-note { font-size: var(--fs-xs); color: var(--text-muted); text-align: center; margin: 0; }
  .export-note a { color: #fbbf24; }
  .clip-list { display: flex; flex-direction: column; gap: .55rem; }
  .clip-row { display: flex; gap: .7rem; padding: .6rem; border: 1px solid var(--line, rgba(148,163,184,.16)); border-radius: 14px; background: rgba(255,255,255,.02); align-items: flex-start; }
  .thumb { width: 84px; height: 56px; object-fit: cover; border-radius: 8px; flex: none; background: #0b0f0c; }
  .clip-fields { flex: 1; display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
  .clip-title { font-weight: 700; }
  .clip-cap { font-size: var(--fs-xs) !important; }
  .clip-meta { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; font-size: var(--fs-2xs); color: var(--text-muted); }
  .clip-meta input[type='number'] { width: 64px !important; padding: .25rem .4rem !important; font-size: var(--fs-xs) !important; }
  .clip-meta select { width: auto !important; padding: .25rem .4rem !important; font-size: var(--fs-xs) !important; }
  .clip-meta label { display: inline-flex; gap: .25rem; align-items: center; }
  .badge { font-family: ui-monospace, monospace; color: #fbbf24; border: 1px solid rgba(251,191,36,.35); border-radius: 999px; padding: .1rem .45rem; }
  .clip-tools { display: flex; flex-direction: column; gap: .25rem; }
  .clip-tools button { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 8px; border: 1px solid var(--line, rgba(148,163,184,.2)); background: rgba(255,255,255,.04); color: var(--text-secondary); cursor: pointer; font-size: var(--fs-xs); }
  .clip-tools button:disabled { opacity: .35; cursor: not-allowed; }
  @media (max-width: 880px) { .panel-head, .mt-grid { grid-template-columns: 1fr; } }
</style>
