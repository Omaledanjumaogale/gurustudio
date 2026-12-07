<script lang="ts">
  import { onMount } from 'svelte';
  import Logo from './Logo.svelte';
  import Glyph from './Glyph.svelte';
  const year = new Date().getFullYear();

  /** Real probe of the two E-WIN pillars — never a decorative "operational". */
  let portalOk = $state<boolean | null>(null);
  let gurubotOk = $state<boolean | null>(null);
  const degraded = $derived(portalOk === false || gurubotOk === false);
  const healthy = $derived(portalOk === true && gurubotOk === true);
  const label = $derived(
    portalOk === null ? 'Checking platform status…'
    : healthy ? 'E-WIN platform operational'
    : 'E-WIN platform degraded'
  );

  interface AppEntry { slug: string; name: string; url: string; role: string }
  const FALLBACK: AppEntry[] = [
    { slug: 'ewin', name: 'E-WIN Project', url: 'https://ewinproject.org', role: 'Identity, wallet and referrals' },
    { slug: 'gurubot', name: 'GuruBot', url: 'https://gurubot.ewinproject.org', role: 'AI workforce and automations' }
  ];
  let apps = $state<AppEntry[]>([]);

  onMount(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch('/api/ewin/status', { headers: { accept: 'application/json' } });
        const payload = await response.json() as { portal?: { ok?: boolean }; gurubot?: { ok?: boolean }; apps?: AppEntry[] };
        if (!alive) return;
        portalOk = Boolean(payload.portal?.ok);
        gurubotOk = Boolean(payload.gurubot?.ok);
        apps = (payload.apps ?? []).filter((app) => app.slug !== 'gurustudio');
      } catch {
        if (!alive) return;
        portalOk = false;
        gurubotOk = false;
      }
    })();
    return () => { alive = false; };
  });

  /** Live app list from the E-WIN status probe; static fallback only while it loads. */
  const ecosystem = $derived(apps.length ? apps : FALLBACK);
</script>

<footer class="footer">
  <div class="page">
    <div class="foot-top">
      <div class="brand-col">
        <Logo href="/" />
        <p>The agentic production system for directors, writers and brands. One concept in. A finished production out.</p>
        <div class="status-chip" class:ok={healthy} class:bad={degraded}>
          <span class="live-dot" class:idle={portalOk === null} class:down={degraded}></span>
          {label}
        </div>
      </div>
      <div class="foot-links">
        <div><p class="micro">Studio</p><a href="/app">Overview</a><a href="/app/studio/cinema">Cinema</a><a href="/app/studio/shorts">Shorts</a><a href="/app/studio/clipping">Clipping</a><a href="/app/studio/music">Music</a></div>
        <div><p class="micro">Platform</p><a href="/#agents">Agent engine</a><a href="/#models">Model routes</a><a href="/app/mcp">MCP</a><a href="/api/health">API status</a><a href="/app/billing">Pricing</a></div>
        <div><p class="micro">Company</p><a href="/#studios">About</a><a href="mailto:studio@guru.studio">Contact</a><a href="/login">Sign in</a><a href="/#pricing">Plans</a></div>
      </div>
    </div>
    <div class="eco-strip">
      <div class="eco-strip-head">
        <p class="micro">E-WIN Project ecosystem</p>
        <span>One identity · one wallet · one referral book</span>
      </div>
      <div class="eco-strip-grid">
        {#each ecosystem as app (app.url)}
          <a href={app.url} target="_blank" rel="noopener" title={app.role}>
            <strong>{app.name}</strong>
            <Glyph name="arrowUpRight" size={13} />
          </a>
        {/each}
      </div>
    </div>

    <div class="foot-bottom">
      <p>© {year} GuruStudio. Built in Lagos for the world.</p>
      <div><span>Privacy</span><span>Terms</span><span>Content policy</span><span class="mono">v1.0.0</span></div>
    </div>
    <div class="big-word" aria-hidden="true">GURU<span>STUDIO</span><Glyph name="sparkles" size={20} /></div>
  </div>
</footer>

<style>
  .footer { border-top: 1px solid var(--border); background: linear-gradient(180deg, var(--color-ink), var(--color-ink-2)); padding-top: 3.5rem; overflow: hidden; }
  .foot-top { display: grid; grid-template-columns: 1.1fr 1.4fr; gap: 3rem; padding-bottom: 2.4rem; }
  .brand-col p { max-width: 40ch; color: var(--text-muted); font-size: var(--fs-sm); line-height: 1.65; margin: 1rem 0 1.1rem; }
  .status-chip { display: inline-flex; align-items: center; gap: .45rem; font-size: var(--fs-xs); color: var(--text-secondary); border: 1px solid var(--border); border-radius: var(--r-pill); padding: .3rem .65rem; }
  .status-chip.ok { border-color: rgba(52,211,153,.32); color: var(--acid-text); }
  .status-chip.bad { border-color: rgba(249,115,22,.35); color: var(--color-ember); }
  .live-dot.idle { background: var(--text-faint); animation: none; }
  .live-dot.down { background: var(--color-ember); animation: none; }
  .foot-links { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
  .foot-links > div { display: flex; flex-direction: column; gap: .55rem; }
  .foot-links .micro { margin: 0 0 .3rem; }
  .foot-links a { font-size: var(--fs-sm); color: var(--text-secondary); transition: color .18s ease; }
  .foot-links a:hover { color: var(--acid-text); }

  .eco-strip { border-top: 1px solid var(--border); padding: 1.3rem 0 1.5rem; }
  .eco-strip-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin-bottom: .8rem; }
  .eco-strip-head .micro { margin: 0; }
  .eco-strip-head span { font-size: var(--fs-2xs); color: var(--text-faint); letter-spacing: .04em; }
  .eco-strip-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: .4rem; }
  .eco-strip-grid a {
    display: flex; align-items: center; justify-content: space-between; gap: .35rem;
    padding: .55rem .65rem;
    border: 1px solid var(--border);
    border-radius: var(--r-sm);
    background: var(--surface-soft);
    font-size: var(--fs-xs);
    color: var(--text-secondary);
    transition: border-color .18s ease, color .18s ease, background .18s ease;
  }
  .eco-strip-grid a strong { font-weight: 560; }
  .eco-strip-grid a:hover { color: var(--text-primary); border-color: var(--border-strong); background: var(--surface); }

  .foot-bottom { display: flex; justify-content: space-between; gap: 1rem; padding: 1.1rem 0; border-top: 1px solid var(--border); font-size: var(--fs-xs); color: var(--text-faint); flex-wrap: wrap; }
  .foot-bottom div { display: flex; gap: 1.2rem; }
  .big-word { display: flex; align-items: flex-start; gap: .3rem; font-family: var(--font-display); font-size: clamp(2.9rem, 14vw, 8.8rem); line-height: .72; letter-spacing: -.05em; color: var(--surface); margin: 1rem 0 -.1em; white-space: nowrap; }
  .big-word span { color: rgba(52,211,153,.07); }
  .big-word :global(svg) { color: var(--acid-text); opacity: .4; margin-top: .5rem; }
  @media (max-width: 980px) { .eco-strip-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 760px) {
    .foot-top { grid-template-columns: 1fr; gap: 2rem; }
    .foot-links { gap: 1rem; }
    .eco-strip-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .big-word { font-size: 22vw; }
  }
</style>
