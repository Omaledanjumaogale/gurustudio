<script lang="ts">
  import type { ShortLayout } from '$lib/engine/layout';
  import { captionZone, describeLayout } from '$lib/engine/layout';
  import Artwork from '../Artwork.svelte';
  import type { ArtworkSpec } from '$lib/engine/artwork';

  let { layout, seed = 7001, accent = '#ff8caa' }: { layout: ShortLayout; seed?: number; accent?: string } = $props();
  const zone = $derived(captionZone(layout));
  const topSpec = $derived({ seed, studio: 'shorts', title: 'Speaker one', prompt: 'Close portrait, soft key light, night market background.', accent, aspect: '9:16', kind: 'A', label: 'SUBJECT 01' } as ArtworkSpec);
  const bottomSpec = $derived({ seed: seed + 41, studio: 'shorts', title: 'Speaker two', prompt: 'Close portrait, warm practical light, laughing.', accent, aspect: '9:16', kind: 'B', label: 'SUBJECT 02' } as ArtworkSpec);
  const singleSpec = $derived({ seed, studio: 'shorts', title: 'Face track', prompt: 'A single speaker framed for a vertical crop.', accent, aspect: '9:16', kind: 'A', label: 'SUBJECT 01' } as ArtworkSpec);
</script>

<div class="phone">
  <div class="phone-bar"><span>9:41</span><span class="island"></span><span>5G</span></div>
  <div class="screen" class:stack={layout.type === 'stack'} class:split={layout.type === 'split'}>
    {#if layout.type === 'stack'}
      <div class="panel"><Artwork spec={topSpec} alt="Speaker one" /></div>
      <div class="seam"></div>
      <div class="panel"><Artwork spec={bottomSpec} alt="Speaker two" /></div>
    {:else if layout.type === 'split'}
      <div class="split-main"><Artwork spec={singleSpec} alt="Speaker" /><div class="product-box"><Artwork spec={{ ...singleSpec, seed: seed + 9, title: 'Product', studio: 'marketing' }} alt="Product" /></div></div>
    {:else}
      <div class="panel single" class:tracked={layout.type === 'face-track'}><Artwork spec={singleSpec} alt="Speaker" /></div>
    {/if}
    <div class="caption" style={`top:${zone.top}%; height:${zone.bottom - zone.top}%`} class:on-seam={zone.onSeam}><span>and that’s the part<br />nobody tells you.</span></div>
    <div class="safe-top"></div><div class="safe-bottom"></div>
  </div>
  <div class="phone-foot"><span class="micro">{describeLayout(layout)}</span><span class="badge">{layout.type.replace('-', ' ')}</span></div>
</div>

<style>
  .phone { width: 100%; max-width: 290px; margin-inline: auto; border: 1px solid var(--border-strong); border-radius: var(--r-xl); padding: 7px; background: #111115; box-shadow: 0 24px 70px rgba(0,0,0,.45); }
  .phone-bar { display: flex; justify-content: space-between; align-items: center; padding: 2px 10px 5px; color: var(--text-secondary); font-size: var(--fs-xs); }
  .island { width: 42px; height: 9px; border-radius: 999px; background: var(--color-ink-2); display: block; }
  .screen { position: relative; aspect-ratio: 9/16; border-radius: var(--r-xl); overflow: hidden; background: var(--color-ink-2); display: grid; }
  .screen.stack { grid-template-rows: 49fr 2fr 49fr; }
  .screen.split { grid-template-columns: 1fr; }
  .panel { overflow: hidden; position: relative; }
  .panel :global(img) { width: 100%; height: 100%; object-fit: cover; display: block; }
  .panel.single { grid-row: 1 / -1; }
  .panel.single.tracked :global(img) { transform: scale(1.18); object-position: 50% 35%; }
  .seam { background: rgba(52,211,153,.28); box-shadow: 0 0 12px rgba(52,211,153,.15); }
  .split-main { position: relative; overflow: hidden; }
  .split-main > :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .product-box { position: absolute; right: 6%; top: 18%; width: 34%; height: 64%; border-radius: var(--r-xs); overflow: hidden; border: 1px solid var(--border-strong); }
  .product-box :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .caption { position: absolute; left: 7%; right: 7%; display: flex; align-items: center; justify-content: center; z-index: 4; pointer-events: none; }
  .caption span { font-size: clamp(.62rem, 2vw, .78rem); font-weight: 700; line-height: 1.18; text-align: center; text-transform: uppercase; letter-spacing: -.01em; color: #fff; background: rgba(5,5,7,.55); padding: .16rem .3rem; border-radius: var(--r-xs); text-shadow: 0 1px 8px rgba(0,0,0,.7); }
  .caption.on-seam span { background: #08080a; border: 1px solid rgba(52,211,153,.55); color: var(--acid-text); }
  .safe-top, .safe-bottom { position: absolute; left: 0; right: 0; height: 8%; pointer-events: none; border: 1px dashed rgba(138,199,255,.2); z-index: 3; }
  .safe-top { top: 0; border-top: 0; } .safe-bottom { bottom: 0; border-bottom: 0; }
  .phone-foot { display: flex; justify-content: space-between; align-items: center; gap: .3rem; padding: 6px 4px 1px; }
  .phone-foot .micro { font-size: var(--fs-base); letter-spacing: .05em; color: var(--text-faint); text-transform: none; }
  .badge { font-size: var(--fs-base); letter-spacing: .08em; text-transform: uppercase; color: var(--acid-text); border: 1px solid rgba(52,211,153,.25); padding: .15rem .25rem; border-radius: var(--r-xs); white-space: nowrap; }
</style>
