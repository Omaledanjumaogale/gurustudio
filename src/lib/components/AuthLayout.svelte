<script lang="ts">
  import Logo from './Logo.svelte';
  import Glyph from './Glyph.svelte';
  import type { Snippet } from 'svelte';

  let {
    eyebrow = 'E-WIN ecosystem',
    title,
    subtitle,
    children
  }: { eyebrow?: string; title: string; subtitle: string; children: Snippet } = $props();
</script>

<div class="auth">
  <section class="auth-art" aria-hidden="true">
    <div class="orb orb-a"></div>
    <div class="orb orb-b"></div>
    <div class="grid"></div>
    <div class="art-top"><Logo href="/" /><a href="/" class="back"><Glyph name="arrowLeft" size={14} /> Back to site</a></div>
    <div class="art-copy">
      <p class="mark">GURUSTUDIO / AGENTIC PRODUCTION OS</p>
      <blockquote>One concept.<br /><em>Every frame, voice and cut.</em></blockquote>
      <p class="lede">A production system for directors, brands and studios — wired to the E-WIN identity, wallet and referral network.</p>
      <ul class="proof">
        <li><strong>14</strong><span>studios in one console</span></li>
        <li><strong>800+</strong><span>model routes</span></li>
        <li><strong>25%</strong><span>continuous partner earnings</span></li>
      </ul>
    </div>
    <div class="art-foot"><span>E-WIN Project ecosystem</span><span>Built in Nigeria</span><span>Workers AI</span></div>
  </section>

  <section class="auth-panel">
    <div class="panel-inner">
      <div class="mobile-brand"><Logo href="/" /></div>
      <p class="eyebrow">{eyebrow}</p>
      <h1 class="display">{@html title}</h1>
      <p class="sub">{subtitle}</p>
      {@render children()}
      <div class="panel-foot"><span>© 2026 GuruStudio</span><a href="/#pricing">Pricing</a><a href="https://ewinproject.org" target="_blank" rel="noreferrer">E-WIN Project</a><span class="secure"><Glyph name="lock" size={11} /> Encrypted sessions</span></div>
    </div>
  </section>
</div>

<style>
.auth { display: grid; grid-template-columns: 1.02fr .98fr; min-height: 100dvh; background: var(--bg, #08080a); color: var(--fg, var(--text-primary)); }
.auth-art { position: relative; min-height: 100dvh; overflow: hidden; border-right: 1px solid var(--line, var(--border)); background: radial-gradient(120% 90% at 20% 10%, #142018 0%, var(--color-ink-2) 45%, var(--color-ink) 100%); }
.orb { position: absolute; border-radius: 50%; filter: blur(10px); opacity: .85; }
.orb-a { width: 440px; height: 440px; right: -120px; top: -80px; background: radial-gradient(circle at 35% 30%, rgba(52,211,153,.35), rgba(53,233,173,.08) 55%, transparent 70%); }
.orb-b { width: 520px; height: 520px; left: -200px; bottom: -220px; background: radial-gradient(circle at 50% 50%, rgba(184,161,255,.24), transparent 70%); }
.grid { position: absolute; inset: 0; background-image: linear-gradient(var(--surface) 1px, transparent 1px), linear-gradient(90deg, var(--surface) 1px, transparent 1px); background-size: 64px 64px; mask-image: radial-gradient(70% 60% at 50% 50%, #000 20%, transparent 85%); }
.art-top { position: relative; z-index: 2; display: flex; justify-content: space-between; align-items: center; padding: 1.3rem 1.5rem; gap: .8rem; }
.back { display: inline-flex; align-items: center; gap: .35rem; font-size: var(--fs-base); color: rgba(244,240,231,.7); border: 1px solid var(--border-strong); border-radius: 999px; padding: .4rem .7rem; backdrop-filter: blur(8px); min-height: 36px; }
.back:hover { color: var(--text-primary); border-color: rgba(52,211,153,.45); }
.art-copy { position: absolute; z-index: 2; left: clamp(1.4rem, 4vw, 2.2rem); right: clamp(1.4rem, 4vw, 2.2rem); bottom: 5.5rem; }
.mark { font-size: var(--fs-xs); letter-spacing: .22em; color: var(--acid-text); margin: 0 0 .9rem; font-weight: 650; }
blockquote { font-family: var(--font-display, Georgia, serif); font-size: clamp(1.5rem, 3.7vw, 2.3rem); line-height: 1.03; letter-spacing: -.035em; margin: 0 0 1rem; color: #fff; }
blockquote em { color: var(--acid-text); font-style: italic; }
.lede { max-width: 34ch; color: rgba(244,240,231,.62); font-size: var(--fs-xs); line-height: 1.65; margin: 0 0 1.4rem; }
.proof { list-style: none; display: flex; gap: 1.4rem; padding: 1rem 0 0; margin: 0; border-top: 1px solid var(--border); flex-wrap: wrap; }
.proof li { display: flex; flex-direction: column; gap: .15rem; }
.proof strong { font-family: var(--font-display, Georgia, serif); font-size: var(--fs-2xl); color: var(--text-primary); font-weight: 500; }
.proof span { font-size: var(--fs-xs); letter-spacing: .08em; text-transform: uppercase; color: rgba(244,240,231,.45); }
.art-foot { position: absolute; z-index: 2; left: clamp(1.4rem, 4vw, 2.2rem); right: clamp(1.4rem, 4vw, 2.2rem); bottom: 1.3rem; display: flex; gap: 1rem; flex-wrap: wrap; font-size: var(--fs-xs); letter-spacing: .1em; text-transform: uppercase; color: rgba(244,240,231,.38); border-top: 1px solid var(--border); padding-top: .75rem; }
.auth-panel { display: flex; align-items: center; justify-content: center; padding: 2rem clamp(1.4rem, 5vw, 2.7rem); min-height: 100dvh; }
.panel-inner { width: min(400px, 100%); }
.mobile-brand { display: none; margin-bottom: 1.8rem; }
.eyebrow { font-size: var(--fs-xs); letter-spacing: .16em; text-transform: uppercase; color: var(--acid-text); font-weight: 650; margin: 0; }
h1 { font-family: var(--font-display, Georgia, serif); font-size: clamp(1.7rem, 4vw, 2.2rem); line-height: 1.02; letter-spacing: -.035em; margin: .7rem 0 .65rem; color: var(--text-primary); font-weight: 500; }
h1 :global(em) { color: var(--acid-text); font-style: italic; }
.sub { color: var(--muted-text, var(--text-secondary)); font-size: var(--fs-xs); line-height: 1.65; margin: 0 0 1.4rem; }
.panel-foot { display: flex; gap: .8rem; align-items: center; margin-top: 2rem; padding-top: .8rem; border-top: 1px solid var(--line, var(--border)); font-size: var(--fs-xs); color: var(--muted-text, #6b6860); flex-wrap: wrap; }
.panel-foot a:hover { color: var(--acid-text); }
.secure { margin-left: auto; display: inline-flex; align-items: center; gap: .25rem; }
@media (max-width: 900px) { .auth { grid-template-columns: 1fr; } .auth-art { display: none; } .auth-panel { min-height: 100dvh; align-items: flex-start; padding-top: max(2rem, env(safe-area-inset-top)); } .mobile-brand { display: block; } }
@media (max-width: 380px) { .panel-foot { gap: .5rem; } .secure { margin-left: 0; } }
</style>
