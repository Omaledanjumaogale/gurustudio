<script lang="ts">
  import { onMount } from 'svelte';
  import Glyph from '$lib/components/Glyph.svelte';

  /**
   * iOS Add-to-Home-Screen guidance. Safari exposes no install prompt, so the
   * flow teaches the Share > Add to Home Screen gesture. Shows once per device
   * until the user dismisses it, and never on devices with native install.
   */
  const KEY = 'gurustudio.a2hs.v1';
  let show = $state(false);
  let standalone = $state(false);
  let isIos = $state(false);

  onMount(() => {
    standalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const ua = window.navigator.userAgent;
    isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
    if (standalone || !isIos) return;
    if (localStorage.getItem(KEY) === 'dismissed') return;
    // Wait until the session is warm — the prompt never competes with the first paint.
    setTimeout(() => (show = true), 2600);
  });

  function dismiss(): void {
    show = false;
    try { localStorage.setItem(KEY, 'dismissed'); } catch { /* private mode */ }
  }
</script>

{#if show}
  <div class="a2hs-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) dismiss(); }}>
    <aside class="a2hs" aria-label="Install GuruStudio">
      <button class="close" onclick={dismiss} aria-label="Dismiss"><Glyph name="close" size={15} /></button>
      <div class="mark"><Glyph name="zap" size={22} /></div>
      <h2>Install GuruStudio</h2>
      <p>Full screen, offline-ready, with your renders a tap away.</p>
      <ol>
        <li><span class="glyph-inline"><Glyph name="share" size={13} /></span> Tap <strong>Share</strong> in Safari's toolbar</li>
        <li><span class="glyph-inline"><Glyph name="plus" size={13} /></span> Choose <strong>Add to Home&nbsp;Screen</strong></li>
        <li><span class="glyph-inline"><Glyph name="check" size={13} /></span> Tap <strong>Add</strong> — the studio installs like an app</li>
      </ol>
      <button class="done" onclick={dismiss}>Got it</button>
    </aside>
  </div>
{/if}

<style>
  .a2hs-backdrop { position: fixed; inset: 0; z-index: 90; background: rgba(4,5,4,.62); backdrop-filter: blur(6px); display: grid; place-items: center; padding: 1.2rem; }
  .a2hs { position: relative; width: min(360px, 100%); background: var(--color-panel); border: 1px solid rgba(52,211,153,.22); border-radius: var(--r-lg); padding: 1.5rem 1.3rem 1.2rem; text-align: center; box-shadow: 0 30px 70px -30px rgba(0,0,0,.8), 0 0 40px rgba(52,211,153,.08); }
  .close { position: absolute; top: .6rem; right: .6rem; background: transparent; border: 0; color: var(--text-faint); cursor: pointer; padding: .3rem; }
  .mark { width: 52px; height: 52px; margin: 0 auto .8rem; border-radius: var(--r-md); background: rgba(52,211,153,.1); border: 1px solid rgba(52,211,153,.3); display: grid; place-items: center; color: var(--acid-text); }
  h2 { font-size: var(--fs-md); margin: 0 0 .3rem; color: var(--text-primary); }
  p { font-size: var(--fs-base); color: var(--text-muted); margin: 0 0 1rem; line-height: 1.5; }
  ol { list-style: none; margin: 0 0 1.1rem; padding: 0; text-align: left; display: flex; flex-direction: column; gap: .55rem; }
  li { display: flex; align-items: center; gap: .55rem; font-size: var(--fs-base); color: #d8d5cc; background: var(--surface); border: 1px solid var(--border-soft); border-radius: var(--r-sm); padding: .55rem .7rem; }
  .glyph-inline { color: var(--acid-text); display: grid; place-items: center; flex-shrink: 0; }
  .done { width: 100%; background: #34d399; border: 0; border-radius: var(--r-sm); padding: .6rem; font-weight: 700; font-size: var(--fs-xs); color: #0a0c08; cursor: pointer; }
</style>
