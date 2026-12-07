<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import { buildAvatarPack, downloadAvatarPack, type AvatarPack } from '$lib/engine/render';
  import { artworkDataUri } from '$lib/engine/artwork';
  import Glyph from '../Glyph.svelte';

  let file = $state<File | null>(null);
  let source = $state('');
  let name = $state('');
  let progress = $state(0);
  let busy = $state(false);
  let error = $state('');
  let pack = $state<AvatarPack | null>(null);
  let saved = $state(false);

  function accept(next: File | null): void {
    if (!next) return;
    if (!next.type.startsWith('image/')) { error = 'Upload a PNG, JPEG, WebP or SVG portrait.'; return; }
    file = next;
    source = URL.createObjectURL(next);
    name = next.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ') || 'New character';
    pack = null;
    saved = false;
    error = '';
  }

  async function build(): Promise<void> {
    if (!file) { error = 'Choose a portrait first.'; return; }
    busy = true;
    error = '';
    progress = 0;
    try {
      pack = await buildAvatarPack(file, name, (value) => progress = value);
      if (!saved) { studio.addAvatarSet({ name, sourceName: file.name, angleCount: pack.count }); saved = true; }
    } catch {
      error = 'That image could not be read. Try a PNG or JPEG under 10 MB.';
    } finally {
      busy = false;
    }
  }

  /** Loads a real reference stand-in rendered by the platform's own art engine,
      so the panel is usable before the first upload. Not pre-seeded content. */
  async function referencePortrait(): Promise<void> {
    const uri = artworkDataUri({ seed: 8841, studio: 'avatars', title: 'Reference portrait', prompt: 'Studio portrait, soft key, dark background.', accent: '#ff8caa', aspect: '3:4', kind: 'source', label: 'REFERENCE / PORTRAIT' });
    const blob = await fetch(uri).then((response) => response.blob());
    accept(new File([blob], 'reference-portrait.svg', { type: 'image/svg+xml' }));
  }

  function download(): void {
    if (!pack) return;
    if (!studio.gateDownload()) return;
    downloadAvatarPack(pack, name);
    studio.toast('Avatar pack downloaded — 14 angles, contact sheet and README.', 'success');
  }
</script>

<section class="avatar-panel">
  <div class="panel-head"><div><p class="eyebrow">Consistent character</p><h2 class="display">One portrait.<br /><em>Every angle.</em></h2></div><p>Upload a still and the agent frames a full-body reference set: 14 camera angles, a contact sheet and a ZIP folder you can hand to any model or art department.</p></div>

  <div class="avatar-grid">
    <div class="upload-card">
      <label class="dropzone" class:has-image={Boolean(source)}>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onchange={(event) => accept((event.currentTarget as HTMLInputElement).files?.[0] ?? null)} />
        {#if source}
          <img src={source} alt="Uploaded portrait" />
          <span class="change"><Glyph name="refresh" size={13} /> Replace portrait</span>
        {:else}
          <span class="upload-icon"><Glyph name="upload" size={22} /></span>
          <strong>Drop a portrait</strong>
          <span>PNG, JPEG, WebP or SVG · front-facing works best</span>
        {/if}
      </label>
      <button class="demo-btn" onclick={() => void referencePortrait()}><Glyph name="sparkles" size={13} /> Use a reference portrait</button>
      <label class="label" for="character-name">Character name</label>
      <input class="field" id="character-name" bind:value={name} placeholder="Character name" />
      <div class="build-row">
        <button class="btn btn-acid" onclick={() => void build()} disabled={busy || !file}>{#if busy}<Glyph name="loader" size={14} class="spin" /> Building {Math.round(progress * 100)}%{:else}<Glyph name="sparkles" size={14} /> Build 14 angles{/if}</button>
        <span class="cost"><Glyph name="zap" size={11} /> 24 credits</span>
      </div>
      {#if busy}<div class="progress-track build-track"><i class="progress-fill" style={`width:${Math.round(progress * 100)}%`}></i></div>{/if}
      {#if error}<p class="err"><Glyph name="warning" size={13} /> {error}</p>{/if}
      <div class="upload-notes"><span><Glyph name="lock" size={12} /> Images stay in this browser</span><span><Glyph name="archive" size={12} /> ZIP + folder</span></div>
    </div>

    <div class="pack-stage">
      {#if pack}
        <div class="pack-head"><div><p class="micro">Pack ready</p><h3>{name}</h3><span>{pack.count} angles · 768 × 1024 · contact sheet</span></div><span class="pack-check"><Glyph name="checkCircle" size={18} /></span></div>
        <div class="sheet-frame"><img src={pack.contactSheet} alt="Avatar angle contact sheet" /></div>
        <div class="angle-strip">{#each pack.previews as preview, index}<div class="angle"><img src={preview} alt={`Angle ${index + 1}`} /><span>{String(index + 1).padStart(2, '0')}</span></div>{/each}</div>
        <div class="pack-actions"><button class="btn btn-acid" onclick={download}>{#if studio.canDownload()}<Glyph name="download" size={15} /> Download ZIP{:else}<Glyph name="lock" size={15} /> Unlock download{/if}</button><button class="btn btn-ghost" onclick={() => { pack = null; }}>Rebuild</button></div>
        {#if !studio.canDownload()}<p class="gate-note">Your pack is rendered and ready to preview. Downloads unlock on Studio (₦5,000/wk) or Enterprise.</p>{/if}
      {:else}
        <div class="pack-empty">
          <div class="angle-orbit">{#each Array(6) as _, index}<span style={`transform:rotate(${index * 30}deg) translateY(-46px)`}></span>{/each}<Glyph name="users" size={25} /></div>
          <h3>Your angle sheet appears here</h3>
          <p>Front, three-quarter, profile, low angle, high angle, close-up, wide, seated, detail, back of head, mirror and hero — plus a contact sheet.</p>
          <div class="angle-labels">{#each ['front', '3/4 L', '3/4 R', 'profile', 'low', 'high', 'close', 'wide', 'seated', 'detail', 'back', 'mirror'] as label}<span>{label}</span>{/each}</div>
        </div>
      {/if}
    </div>
  </div>
</section>

<style>
  .avatar-panel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: clamp(.9rem, 2vw, 1.25rem); margin-top: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1.5rem; align-items: end; margin-bottom: 1rem; }
  .panel-head h2 { font-size: clamp(1.4rem, 3.4vw, 2rem); margin: .35rem 0 0; }
  .panel-head h2 em { color: var(--acid-text); font-style: italic; }
  .panel-head > p { margin: 0 0 .2rem; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; max-width: 48ch; }
  .avatar-grid { display: grid; grid-template-columns: .85fr 1.15fr; gap: 1.2rem; align-items: start; }
  .dropzone { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .3rem; aspect-ratio: 3/4; max-height: 340px; border: 1px dashed var(--border-strong); border-radius: var(--r-sm); background: rgba(0,0,0,.16); cursor: pointer; overflow: hidden; text-align: center; }
  .dropzone:hover { border-color: rgba(52,211,153,.4); }
  .dropzone input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .dropzone.has-image { border-style: solid; }
  .dropzone img { width: 100%; height: 100%; object-fit: cover; }
  .change { position: absolute; bottom: .5rem; left: 50%; transform: translateX(-50%); display: inline-flex; align-items: center; gap: .25rem; background: rgba(5,5,7,.72); border: 1px solid var(--border-strong); border-radius: 999px; padding: .25rem .5rem; font-size: var(--fs-xs); color: var(--text-primary); backdrop-filter: blur(8px); }
  .upload-icon { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); color: var(--acid-text); margin-bottom: .2rem; }
  .dropzone strong { font-size: var(--fs-xs); font-weight: 610; }
  .dropzone > span:last-child { font-size: var(--fs-xs); color: var(--text-faint); max-width: 26ch; line-height: 1.4; }
  .demo-btn { display: inline-flex; align-items: center; gap: .25rem; border: 0; background: none; color: var(--text-muted); font-size: var(--fs-xs); margin: .4rem 0 .7rem; padding: 0; }
  .demo-btn:hover { color: var(--acid-text); }
  .build-row { display: flex; align-items: center; gap: .5rem; margin-top: .6rem; }
  .build-row .btn { flex: 1; }
  .cost { display: inline-flex; align-items: center; gap: .2rem; font-size: var(--fs-xs); color: var(--text-faint); white-space: nowrap; }
  .build-track { margin-top: .4rem; }
  .err { display: flex; align-items: center; gap: .25rem; color: #fb923c; font-size: var(--fs-xs); margin: .4rem 0 0; }
  .upload-notes { display: flex; justify-content: space-between; gap: .4rem; margin-top: .7rem; padding-top: .5rem; border-top: 1px solid var(--border-soft); font-size: var(--fs-2xs); color: var(--text-faint); }
  .upload-notes span { display: inline-flex; align-items: center; gap: .2rem; }
  .pack-stage { border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.14); padding: .8rem; min-height: 360px; }
  .pack-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: .6rem; }
  .pack-head h3 { font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; margin: .1rem 0 .15rem; text-transform: capitalize; }
  .pack-head span { font-size: var(--fs-xs); color: var(--text-muted); }
  .pack-check { color: var(--acid-text); }
  .sheet-frame { border: 1px solid var(--border); border-radius: var(--r-xs); overflow: hidden; background: #08080a; }
  .sheet-frame img { width: 100%; display: block; }
  .angle-strip { display: flex; gap: .2rem; margin-top: .4rem; overflow-x: auto; }
  .angle { position: relative; flex: none; width: 38px; height: 50px; border-radius: var(--r-xs); overflow: hidden; }
  .angle img { width: 100%; height: 100%; object-fit: cover; }
  .angle span { position: absolute; bottom: 1px; right: 1px; font-size: var(--fs-2xs); color: var(--text-primary); background: rgba(5,5,7,.6); padding: 0 .12rem; }
  .pack-actions { display: flex; gap: .35rem; margin-top: .6rem; }
  .pack-actions .btn:first-child { flex: 1; }
  .gate-note { margin: .5rem 0 0; font-size: var(--fs-xs); line-height: 1.45; color: var(--text-muted); }
  .pack-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; min-height: 320px; padding: 1rem; }
  .angle-orbit { position: relative; width: 90px; height: 90px; display: grid; place-items: center; color: #ff8caa; margin-bottom: .8rem; }
  .angle-orbit span { position: absolute; width: 4px; height: 4px; border-radius: 50%; background: rgba(255,140,170,.55); transform-origin: center 46px; }
  .pack-empty h3 { font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; margin: 0 0 .35rem; }
  .pack-empty p { margin: 0; max-width: 44ch; font-size: var(--fs-2xs); line-height: 1.6; color: var(--text-muted); }
  .angle-labels { display: flex; flex-wrap: wrap; justify-content: center; gap: .2rem; margin-top: .8rem; }
  .angle-labels span { font-size: var(--fs-base); color: var(--text-faint); border: 1px solid var(--border); border-radius: 999px; padding: .15rem .35rem; }
  @media (max-width: 880px) { .panel-head, .avatar-grid { grid-template-columns: 1fr; gap: .8rem; } .dropzone { max-height: 280px; } }
</style>
