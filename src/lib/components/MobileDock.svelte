<script lang="ts">
  import { page } from '$app/stores';
  import Glyph from './Glyph.svelte';
  let { onmenu }: { onmenu: () => void } = $props();
  const path = $derived($page.url.pathname);
  const items = [
    { href: '/app', glyph: 'home', label: 'Home' },
    { href: '/app/projects', glyph: 'projects', label: 'Projects' },
    { href: '/app/studio/cinema', glyph: 'plus', label: 'Create', primary: true },
    { href: '/app/gallery', glyph: 'gallery', label: 'Gallery' }
  ];
</script>

<nav class="dock" aria-label="Mobile navigation">
  {#each items as item}
    <a href={item.href} class="dock-item" class:active={path === item.href || (item.href !== '/app' && path.startsWith(item.href))} class:primary={item.primary}>
      <span class="dock-icon"><Glyph name={item.glyph} size={item.primary ? 22 : 19} /></span>
      <span>{item.label}</span>
    </a>
  {/each}
  <button class="dock-item" onclick={onmenu} aria-label="Open menu">
    <span class="dock-icon"><Glyph name="menu" size={19} /></span><span>Menu</span>
  </button>
</nav>

<style>
  .dock { display: none; }
  @media (max-width: 900px) {
    .dock { display: grid; grid-template-columns: repeat(5, 1fr); position: fixed; bottom: 0; left: 0; right: 0; z-index: 45; padding: .45rem .4rem calc(.45rem + var(--safe-bottom)); background: var(--surface-strong); border-top: 1px solid var(--border); backdrop-filter: blur(20px); }
    .dock-item { display: flex; flex-direction: column; align-items: center; gap: .22rem; padding: .3rem .1rem; color: var(--text-muted); font-size: var(--fs-xs); letter-spacing: .02em; background: none; border: 0; }
    .dock-item.active { color: var(--text-primary); }
    .dock-icon { display: grid; place-items: center; width: 34px; height: 30px; border-radius: var(--r-sm); }
    .dock-item.active .dock-icon { background: var(--border-soft); color: var(--acid-text); }
    .dock-item.primary .dock-icon { background: #34d399; color: #04120c; width: 40px; height: 40px; margin-top: -17px; box-shadow: 0 8px 22px rgba(52,211,153,.18); }
    .dock-item.primary { color: var(--acid-text); }
    .dock-item.primary span:last-child { margin-top: .15rem; }
  }
</style>
