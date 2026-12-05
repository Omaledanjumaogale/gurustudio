<script lang="ts">
  import Logo from './Logo.svelte';
  import Glyph from './Glyph.svelte';
  const year = new Date().getFullYear();
</script>

<footer class="footer">
  <div class="page">
    <div class="foot-top">
      <div class="brand-col">
        <Logo href="/" />
        <p>The agentic production system for directors, writers and brands. One concept in. A finished production out.</p>
        <div class="status-chip"><span class="live-dot"></span> All systems operational</div>
      </div>
      <div class="foot-links">
        <div><p class="micro">Studio</p><a href="/app">Overview</a><a href="/app/studio/cinema">Cinema</a><a href="/app/studio/shorts">Shorts</a><a href="/app/studio/clipping">Clipping</a><a href="/app/studio/music">Music</a></div>
        <div><p class="micro">Platform</p><a href="/#agents">Agent engine</a><a href="/#models">Model routes</a><a href="/app/mcp">MCP</a><a href="/api/health">API status</a><a href="/app/billing">Pricing</a></div>
        <div><p class="micro">Company</p><a href="/#studios">About</a><a href="mailto:studio@guru.studio">Contact</a><a href="/login">Sign in</a><a href="/#pricing">Plans</a></div>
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
  .foot-top { display: grid; grid-template-columns: 1.1fr 1.4fr; gap: 3rem; padding-bottom: 2.5rem; }
  .brand-col p { max-width: 38ch; color: var(--text-muted); font-size: .78rem; line-height: 1.6; margin: 1rem 0 1.1rem; }
  .status-chip { display: inline-flex; align-items: center; gap: .4rem; font-size: .85rem; color: var(--text-secondary); border: 1px solid var(--border); border-radius: 999px; padding: .3rem .55rem; }
  .foot-links { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
  .foot-links > div { display: flex; flex-direction: column; gap: .55rem; }
  .foot-links .micro { margin: 0 0 .3rem; }
  .foot-links a { font-size: .94rem; color: var(--text-secondary); }
  .foot-links a:hover { color: var(--acid-text); }
  .foot-bottom { display: flex; justify-content: space-between; gap: 1rem; padding: 1.1rem 0; border-top: 1px solid var(--border); font-size: .85rem; color: var(--text-faint); flex-wrap: wrap; }
  .foot-bottom div { display: flex; gap: 1.2rem; }
  .big-word { display: flex; align-items: flex-start; gap: .3rem; font-family: var(--font-display); font-size: clamp(2.9rem, 14vw, 8.8rem); line-height: .72; letter-spacing: -.05em; color: var(--surface); margin: 1rem 0 -.1em; white-space: nowrap; }
  .big-word span { color: rgba(52,211,153,.07); }
  .big-word :global(svg) { color: var(--acid-text); opacity: .4; margin-top: .5rem; }
  @media (max-width: 760px) { .foot-top { grid-template-columns: 1fr; gap: 2rem; } .foot-links { gap: 1rem; } .big-word { font-size: 22vw; } }
</style>
