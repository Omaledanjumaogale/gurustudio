<script lang="ts">
  import { page } from '$app/stores';
  import Logo from './Logo.svelte';
  import Glyph from './Glyph.svelte';

  let open = $state(false);
  const path = $derived($page.url.pathname);
  const links = [
    { label: 'Studios', href: '/#studios' },
    { label: 'How it works', href: '/#agents' },
    { label: 'Models', href: '/#models' },
    { label: 'Pricing', href: '/#pricing' }
  ];
</script>

<header class="site-nav" class:scrolled={false}>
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
  .site-nav { position: fixed; top: 0; left: 0; right: 0; z-index: 60; border-bottom: 1px solid transparent; transition: background .25s ease, border-color .25s ease; }
  .site-nav::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, var(--surface-strong), var(--scrim-soft) 70%, transparent); pointer-events: none; }
  .nav-inner { width: min(100%, 1320px); margin: 0 auto; padding: 1rem clamp(1rem, 4vw, 2.5rem); display: flex; align-items: center; gap: 2rem; }
  .links { display: flex; align-items: center; gap: 1.45rem; flex: 1; }
  .links a { font-size: .94rem; color: var(--text-secondary); letter-spacing: .01em; }
  .links a:hover, .links a.active { color: var(--text-primary); }
  .nav-right { display: flex; align-items: center; gap: .9rem; }
  .signin { font-size: .94rem; color: var(--text-secondary); }
  .signin:hover { color: var(--text-primary); }
  .nav-cta { display: inline-flex; align-items: center; gap: .35rem; height: 34px; padding: 0 .8rem; border-radius: 6px; background: var(--color-acid); color: #0b0d05; font-size: .7rem; font-weight: 640; }
  .nav-cta:hover { background: #d7ff48; }
  .burger { display: none; border: 1px solid var(--border); background: var(--surface); border-radius: 6px; width: 36px; height: 36px; color: var(--text-primary); }
  .mobile-menu { display: none; }
  @media (max-width: 860px) {
    .links, .signin { display: none; }
    .burger { display: grid; place-items: center; }
    .nav-inner { justify-content: space-between; gap: 1rem; }
    .nav-right { gap: .5rem; }
    .nav-cta { height: 33px; }
    .mobile-menu { display: flex; flex-direction: column; padding: .5rem 1rem 1.2rem; margin: 0 1rem; background: var(--surface-strong); border: 1px solid var(--border); border-radius: 12px; box-shadow: 0 20px 50px rgba(0,0,0,.5); }
    .mobile-menu > a { display: flex; align-items: center; justify-content: space-between; padding: .8rem .35rem; border-bottom: 1px solid var(--border-soft); font-size: .9rem; }
    .mm-actions { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; margin-top: .8rem; }
    .mm-actions .btn { width: 100%; }
  }
  @media (max-width: 480px) { .nav-cta { display: none; } }
</style>
