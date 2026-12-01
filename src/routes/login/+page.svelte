<script lang="ts">
  import { goto } from '$app/navigation';
  import Logo from '$lib/components/Logo.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import Artwork from '$lib/components/Artwork.svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import type { ArtworkSpec } from '$lib/engine/artwork';

  let email = $state('ava@northstar.pictures');
  let password = $state('');
  let name = $state('Ava Morgan');
  let mode = $state<'password' | 'magic'>('password');
  let sent = $state(false);
  let busy = $state(false);
  let error = $state('');

  const spec: ArtworkSpec = { seed: 48120, studio: 'cinema', title: 'Field Notes', prompt: 'A director reviews the first cut at dawn.', accent: '#d7ff48', aspect: '4:5', kind: 'studio / access', label: 'NORTHSTAR / GURUSTUDIO' };

  function enter(): void {
    if (!email.includes('@')) { error = 'Enter a valid email address.'; return; }
    if (mode === 'password' && password.length < 4) { error = 'Use at least 4 characters — or choose a magic link.'; return; }
    busy = true;
    error = '';
    studio.hydrate();
    studio.updateProfile({ email, name: name || 'Ava Morgan' });
    studio.toast('Welcome back to the studio.', 'success');
    setTimeout(() => void goto('/app'), 420);
  }

  function sendMagic(): void {
    if (!email.includes('@')) { error = 'Enter a valid email address.'; return; }
    sent = true;
    error = '';
  }

  function demo(): void {
    studio.hydrate();
    void goto('/app');
  }
</script>

<svelte:head><title>Sign in — GuruStudio</title></svelte:head>

<div class="auth">
  <section class="auth-art">
    <div class="art-layer"><Artwork spec={spec} loading="eager" alt="GuruStudio still" /></div>
    <div class="art-top"><Logo href="/" /><a href="/" class="back"><Glyph name="arrowLeft" size={14} /> Back to site</a></div>
    <div class="art-quote">
      <p class="eyebrow">Northstar Pictures / Lagos</p>
      <blockquote class="display">“The first cut used to take a week.<br /><em>Now it takes a sentence.</em>”</blockquote>
      <div class="quote-person"><span class="avatar-dot">AM</span><div><strong>Ava Morgan</strong><span>Director · The Last Signal</span></div></div>
    </div>
    <div class="art-foot"><span>14 studios</span><span>960 routes</span><span>1 prompt bar</span></div>
  </section>

  <section class="auth-panel">
    <div class="panel-inner">
      <div class="mobile-brand"><Logo href="/" /></div>
      <p class="eyebrow">Enter the studio</p>
      <h1 class="display">Welcome <em>back.</em></h1>
      <p class="sub">Your projects, characters and renders are waiting. Sign in to sync across web, desktop and mobile.</p>

      {#if sent}
        <div class="sent">
          <span class="sent-icon"><Glyph name="send" size={20} /></span>
          <h2>Check your inbox</h2>
          <p>We sent a one-time sign-in link to <strong>{email}</strong>. It expires in 15 minutes.</p>
          <button class="text-btn" onclick={() => sent = false}>Use another address</button>
        </div>
      {:else}
        <div class="tabs">
          <button class:active={mode === 'password'} onclick={() => { mode = 'password'; error = ''; }}>Password</button>
          <button class:active={mode === 'magic'} onclick={() => { mode = 'magic'; error = ''; }}>Magic link</button>
        </div>

        <form onsubmit={(event) => { event.preventDefault(); mode === 'magic' ? sendMagic() : enter(); }}>
          {#if mode === 'password'}
            <label class="label" for="name">Your name</label>
            <input class="field" id="name" bind:value={name} autocomplete="name" placeholder="Ava Morgan" />
          {/if}
          <label class="label" for="email">Email</label>
          <input class="field" id="email" type="email" bind:value={email} autocomplete="email" placeholder="you@studio.com" />
          {#if mode === 'password'}
            <div class="label-row"><label class="label" for="password">Password</label><button type="button" class="text-btn small" onclick={() => studio.toast('Password resets are handled by your workspace admin in this demo.', 'info')}>Forgot?</button></div>
            <input class="field" id="password" type="password" bind:value={password} autocomplete="current-password" placeholder="••••••••" />
          {/if}
          {#if error}<p class="error"><Glyph name="warning" size={13} /> {error}</p>{/if}
          <button class="btn btn-acid submit" type="submit" disabled={busy}>
            {#if busy}<Glyph name="loader" size={15} class="spin" /> Opening studio{:else}{mode === 'magic' ? 'Send magic link' : 'Sign in to GuruStudio'}<Glyph name="arrowRight" size={15} />{/if}
          </button>
        </form>

        <div class="or"><span></span><p>or</p><span></span></div>
        <button class="btn btn-ghost demo" onclick={demo}><Glyph name="sparkles" size={15} /> Explore the demo workspace</button>
        <p class="fine">No card required. Three free outputs. Watch and listen on the trial; download when you choose a plan.</p>
      {/if}

      <div class="panel-foot"><span>© 2026 GuruStudio</span><a href="/#pricing">Pricing</a><a href="mailto:studio@guru.studio">Support</a><span class="secure"><Glyph name="lock" size={11} /> Local-first</span></div>
    </div>
  </section>
</div>

<style>
  .auth { display: grid; grid-template-columns: 1.02fr .98fr; min-height: 100dvh; background: #08080a; }
  .auth-art { position: relative; min-height: 100dvh; overflow: hidden; border-right: 1px solid rgba(255,255,255,.09); }
  .art-layer { position: absolute; inset: 0; }
  .art-layer :global(img) { width: 100%; height: 100%; object-fit: cover; opacity: .66; }
  .art-layer::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(5,5,7,.5), rgba(5,5,7,.12) 40%, rgba(5,5,7,.93)); }
  .art-top { position: relative; z-index: 2; display: flex; justify-content: space-between; align-items: center; padding: 1.4rem 1.6rem; }
  .back { display: inline-flex; align-items: center; gap: .35rem; font-size: .66rem; color: rgba(255,255,255,.65); border: 1px solid rgba(255,255,255,.16); border-radius: 999px; padding: .35rem .6rem; backdrop-filter: blur(8px); }
  .back:hover { color: #f4f0e7; }
  .art-quote { position: absolute; z-index: 2; left: clamp(1.4rem, 4vw, 3.4rem); right: clamp(1.4rem, 4vw, 3.4rem); bottom: 6rem; }
  blockquote { font-size: clamp(2rem, 3.6vw, 3.2rem); margin: 1rem 0 1.6rem; max-width: 20ch; }
  blockquote em { color: #d7ff48; font-style: italic; }
  .quote-person { display: flex; align-items: center; gap: .6rem; }
  .avatar-dot { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(135deg, #c9b8a1, #4a3d35); font-size: .58rem; font-weight: 650; color: #17120e; }
  .quote-person div { display: flex; flex-direction: column; gap: .15rem; }
  .quote-person strong { font-size: .7rem; font-weight: 560; }
  .quote-person span { font-size: .6rem; color: rgba(255,255,255,.55); }
  .art-foot { position: absolute; z-index: 2; left: clamp(1.4rem, 4vw, 3.4rem); right: clamp(1.4rem, 4vw, 3.4rem); bottom: 1.5rem; display: flex; gap: 1.5rem; font-size: .55rem; letter-spacing: .1em; text-transform: uppercase; color: rgba(255,255,255,.42); border-top: 1px solid rgba(255,255,255,.12); padding-top: .8rem; }
  .auth-panel { display: flex; align-items: center; justify-content: center; padding: 2rem clamp(1.2rem, 5vw, 4rem); }
  .panel-inner { width: min(390px, 100%); }
  .mobile-brand { display: none; margin-bottom: 2rem; }
  h1 { font-size: clamp(2.7rem, 4vw, 3.6rem); margin: .8rem 0 .7rem; }
  h1 em { color: #d7ff48; font-style: italic; }
  .sub { color: #8f8d86; font-size: .76rem; line-height: 1.6; margin: 0 0 1.5rem; }
  .tabs { display: flex; gap: .2rem; padding: .18rem; border: 1px solid rgba(255,255,255,.09); background: rgba(255,255,255,.02); border-radius: 7px; margin-bottom: 1.1rem; }
  .tabs button { flex: 1; border: 0; background: none; color: #85837c; font-size: .68rem; padding: .42rem; border-radius: 5px; }
  .tabs button.active { background: rgba(255,255,255,.07); color: #f4f0e7; }
  form { display: flex; flex-direction: column; }
  .field { margin-bottom: .8rem; }
  .label-row { display: flex; justify-content: space-between; align-items: baseline; }
  .text-btn { border: 0; background: none; color: #d7ff48; font-size: .66rem; padding: 0; text-align: left; }
  .text-btn.small { font-size: .6rem; color: #85837c; margin-bottom: .45rem; }
  .text-btn.small:hover { color: #d7ff48; }
  .error { display: flex; gap: .3rem; align-items: center; color: #ff9b7f; font-size: .64rem; margin: .1rem 0 .5rem; }
  .submit { width: 100%; margin-top: .3rem; height: 42px; }
  .or { display: flex; align-items: center; gap: .6rem; margin: 1rem 0; }
  .or span { height: 1px; flex: 1; background: rgba(255,255,255,.09); }
  .or p { margin: 0; color: #5f5d58; font-size: .56rem; text-transform: uppercase; letter-spacing: .1em; }
  .demo { width: 100%; }
  .fine { color: #5f5d58; font-size: .59rem; line-height: 1.55; text-align: center; margin: 1rem 0 0; }
  .panel-foot { display: flex; gap: .8rem; align-items: center; margin-top: 2.2rem; padding-top: .8rem; border-top: 1px solid rgba(255,255,255,.08); font-size: .57rem; color: #5f5d58; flex-wrap: wrap; }
  .panel-foot a:hover { color: #d7ff48; }
  .secure { margin-left: auto; display: inline-flex; align-items: center; gap: .25rem; }
  .sent { padding: 1.2rem; border: 1px solid rgba(215,255,72,.22); border-radius: 9px; background: rgba(215,255,72,.035); }
  .sent-icon { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: rgba(215,255,72,.1); color: #d7ff48; margin-bottom: .8rem; }
  .sent h2 { font-family: var(--font-display); font-size: 1.7rem; font-weight: 400; margin: 0 0 .5rem; }
  .sent p { color: #8f8d86; font-size: .72rem; line-height: 1.6; margin: 0 0 .8rem; }
  .sent strong { color: #dedbd3; }
  @media (max-width: 880px) { .auth { grid-template-columns: 1fr; } .auth-art { display: none; } .auth-panel { min-height: 100dvh; align-items: flex-start; padding-top: 3rem; } .mobile-brand { display: block; } }
</style>
