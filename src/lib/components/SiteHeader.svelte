<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import Logo from './Logo.svelte';
  import Glyph from './Glyph.svelte';

  let open = $state(false);
  let scrolled = $state(false);
  const path = $derived($page.url.pathname);
  const links = [
    { label: 'Studios', href: '/#studios' },
    { label: 'How it works', href: '/#agents' },
    { label: 'Models', href: '/#models' },
    { label: 'Pricing', href: '/#pricing' }
  ];

  onMount(() => {
    const onScroll = () => { scrolled = window.scrollY > 12; };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  });
</script>

<header class="site-nav" class:scrolled class:open>
  <div class="nav-inner">
    <Logo href="/" />
    <nav class="links" aria-label="Main">
      {#each links as link}<a href={link.href} class:active={path === link.href}>{link.label}</a>{/each}
    </nav>
    <div class="nav-right">
      <a class="signin" href="/login">Sign in</a>
      <a class="nav-cta" href="/app">Open the studio <Glyph name="arrowUpRight" size={14} /></a>
      <button class="burger" onclick={() => open = !open} aria-label="Toggle menu" aria-expanded={open}><Glyph name={open ? 'close' : 'menu'} size={20} /></button>
    </div>
  </div>
  {#if open}
    <div class="mobile-menu">
      {#each links as link}<a href={link.href} onclick={() => open = false}>{link.label}<Glyph name="arrowUpRight" size={15} /></a>{/each}
      <div class="mm-actions"><a href="/login" class="btn btn-ghost">Sign in</a><a href="/app" class="btn btn-acid">Open the studio</a></div>
    </div>
  {/if}
</header>

<style>
  .site-nav {
    position: fixed;
    top: 0; left: 0; right: 0;
    z-index: 60;
    border-bottom: 1px solid transparent;
    background: transparent;
    transition: background .25s ease, border-color .25s ease, backdrop-filter .25s ease;
  }
  /* The marketing hero is dark, so the bar starts transparent and only
     materialises once the page scrolls — no white wash, no content bleed. */
  .site-nav.scrolled {
    background: var(--glass);
    border-bottom-color: var(--border);
    backdrop-filter: blur(20px) saturate(150%);
    -webkit-backdrop-filter: blur(20px) saturate(150%);
  }
  .site-nav.open { background: var(--glass); backdrop-filter: blur(20px) saturate(150%); }
  .nav-inner {
    width: min(100%, 1320px);
    margin: 0 auto;
    padding: .88rem clamp(1.25rem, 4vw, 2rem);
    display: flex;
    align-items: center;
    gap: 2rem;
  }
  .links { display: flex; align-items: center; gap: 1.6rem; flex: 1; }
  .links a {
    font-size: var(--fs-sm);
    color: var(--text-secondary);
    letter-spacing: .005em;
    transition: color .2s ease;
  }
  .links a:hover, .links a.active { color: var(--text-primary); }
  .nav-right { display: flex; align-items: center; gap: .55rem; }
  .signin {
    font-size: var(--fs-sm);
    color: var(--text-secondary);
    padding: 0 .5rem;
    transition: color .2s ease;
  }
  .signin:hover { color: var(--text-primary); }
  /* One CTA geometry across the product: pill, 34px tall, 13px label. */
  .nav-cta {
    display: inline-flex;
    align-items: center;
    gap: .4rem;
    height: 36px;
    padding: 0 .95rem;
    border-radius: var(--r-pill);
    background: var(--color-acid);
    color: #04120c;
    font-size: var(--fs-sm);
    font-weight: 640;
    letter-spacing: -.005em;
    box-shadow: 0 6px 22px -10px rgba(16, 185, 129, .8);
    transition: background .2s ease, transform .2s ease;
  }
  .nav-cta:hover { background: #4ade80; transform: translateY(-1px); }
  .burger {
    display: none;
    border: 1px solid var(--border);
    background: var(--surface);
    border-radius: var(--r-sm);
    width: 36px; height: 36px;
    color: var(--text-primary);
  }
  .mobile-menu { display: none; }
  @media (max-width: 860px) {
    .links, .signin { display: none; }
    .burger { display: grid; place-items: center; }
    .nav-inner { justify-content: space-between; gap: 1rem; }
    .mobile-menu {
      display: flex;
      flex-direction: column;
      padding: .5rem 1rem 1.2rem;
      margin: 0 1rem 1rem;
      background: var(--surface-strong);
      border: 1px solid var(--border);
      border-radius: var(--r-md);
      box-shadow: var(--shadow-3);
    }
    .mobile-menu > a { display: flex; align-items: center; justify-content: space-between; padding: .8rem .35rem; border-bottom: 1px solid var(--border-soft); font-size: var(--fs-base); }
    .mm-actions { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; margin-top: .8rem; }
    .mm-actions .btn { width: 100%; }
  }
  @media (max-width: 480px) { .nav-cta { display: none; } }
</style>
