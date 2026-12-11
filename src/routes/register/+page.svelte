<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import AuthLayout from '$lib/components/AuthLayout.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import { session, captureReferral } from '$lib/stores/session.svelte';
  import type { ReferralVerification } from '$lib/auth/account';

  let name = $state('');
  let email = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let accepted = $state(false);
  let busy = $state(false);
  let error = $state('');
  let referral = $state<ReferralVerification | null>(null);
  let refCode = $state<string | null>(null);

  const strength = $derived(password.length >= 12 ? 3 : password.length >= 8 ? 2 : password.length > 0 ? 1 : 0);
  const strengthLabel = $derived(['', 'Too short', 'Good', 'Strong'][strength]);

  onMount(() => {
    const code = page.url.searchParams.get('ref') ?? captureReferral();
    if (!code) return;
    refCode = code.trim().toUpperCase();
    void fetch(`/api/referrals/verify?ref=${encodeURIComponent(refCode)}`)
      .then(async (response) => (await response.json()) as ReferralVerification)
      .then((payload) => { referral = payload; })
      .catch(() => { referral = { ok: false, valid: false, error: 'Could not verify that referral code.' }; });
  });

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    error = '';
    if (name.trim().length < 2) { error = 'Tell us your full name.'; return; }
    if (!email.includes('@')) { error = 'Enter a valid email address.'; return; }
    if (password.length < 8) { error = 'Use at least 8 characters for your password.'; return; }
    if (!accepted) { error = 'Please accept the terms to continue.'; return; }
    busy = true;
    const result = await session.register({ name: name.trim(), email: email.trim(), password, ref: refCode });
    busy = false;
    if (!result.ok) { error = result.error ?? 'Could not create your account.'; return; }
    await goto(result.next ?? '/app');
  }

  function oauth(provider: 'google' | 'github'): void {
    const query = new URLSearchParams({ next: '/app' });
    if (refCode) query.set('ref', refCode);
    window.location.href = `/api/auth/${provider}?${query.toString()}`;
  }
</script>

<svelte:head><title>Create your studio — GuruStudio</title><meta name="robots" content="noindex" /></svelte:head>

<AuthLayout eyebrow="Start free" title="Build your <em>studio.</em>" subtitle="One account for every E-WIN product. Three free outputs, no card required.">
  {#if referral?.valid}
    <div class="referred">
      <Glyph name="sparkles" size={15} />
      <span>Referred by <strong>{referral.code}</strong> — they earn <strong>25%</strong> of every payment you make here.</span>
    </div>
  {:else if refCode && referral && !referral.valid}
    <div class="referred invalid"><Glyph name="warning" size={15} /><span>{referral.error ?? 'That referral code is not valid.'}</span></div>
  {/if}

  <div class="sso">
    <button class="sso-btn" type="button" onclick={() => oauth('google')}>
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.3C.5 8.2 0 10 0 12s.5 3.8 1.3 5.4l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
      Continue with Google
    </button>
    <button class="sso-btn" type="button" onclick={() => oauth('github')}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3z"/></svg>
      Continue with GitHub
    </button>
  </div>

  <div class="or"><span></span><p>or with email</p><span></span></div>

  <form onsubmit={submit} novalidate>
    <label class="label" for="name">Full name</label>
    <input class="field" id="name" bind:value={name} autocomplete="name" placeholder="Your full name" required />
    <label class="label" for="email">Work email</label>
    <input class="field" id="email" type="email" bind:value={email} autocomplete="email" inputmode="email" placeholder="you@studio.com" required />
    <label class="label" for="password">Password</label>
    <div class="password">
      <input class="field" id="password" type={showPassword ? 'text' : 'password'} bind:value={password} autocomplete="new-password" placeholder="At least 8 characters" required />
      <button type="button" class="peek" onclick={() => showPassword = !showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
    </div>
    {#if password}
      <div class="strength"><span class="bars"><i class:on={strength >= 1} class:warn={strength < 2}></i><i class:on={strength >= 2}></i><i class:on={strength >= 3}></i></span><span>{strengthLabel}</span></div>
    {/if}
    <label class="terms"><input type="checkbox" bind:checked={accepted} /> <span>I agree to the <a href="/legal/terms">terms</a> and <a href="/legal/privacy">privacy policy</a>.</span></label>
    {#if error}<p class="error" role="alert"><Glyph name="warning" size={13} /> {error}</p>{/if}
    <button class="btn btn-acid submit" type="submit" disabled={busy}>
      {#if busy}<Glyph name="loader" size={15} class="spin" /> Creating your studio{:else}Create my studio <Glyph name="arrowRight" size={15} />{/if}
    </button>
  </form>

  <p class="auth-switch">Already have an account? <a href="/login">Sign in</a></p>
  <p class="fine">Your account is linked to the E-WIN Project ecosystem with a permanent E-WIN ID and referral code.</p>
</AuthLayout>

<style>
.referred { display: flex; align-items: flex-start; gap: .5rem; padding: .7rem .8rem; border: 1px solid rgba(52,211,153,.25); border-radius: var(--r-sm); background: rgba(52,211,153,.05); color: var(--muted-text, #b9b6ad); font-size: var(--fs-base); line-height: 1.5; margin-bottom: 1rem; }
.referred strong { color: var(--acid-text); }
.referred.invalid { border-color: rgba(255,155,127,.35); background: rgba(255,155,127,.06); }
.sso { display: grid; gap: .5rem; }
.sso-btn { display: flex; align-items: center; justify-content: center; gap: .55rem; width: 100%; min-height: 44px; padding: .65rem; border-radius: var(--r-sm); border: 1px solid var(--line, var(--border)); background: var(--surface, var(--surface)); color: var(--text-primary); font-size: var(--fs-base); font-weight: 580; }
.sso-btn:hover { border-color: rgba(52,211,153,.45); }
.or { display: flex; align-items: center; gap: .6rem; margin: .95rem 0; }
.or span { height: 1px; flex: 1; background: var(--line, var(--border)); }
.or p { margin: 0; color: var(--muted-text, #6b6860); font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: .11em; }
form { display: flex; flex-direction: column; }
.password { position: relative; }
.password .field { padding-right: 3.6rem; }
.peek { position: absolute; right: .45rem; top: 50%; transform: translateY(-50%); border: 0; background: transparent; color: var(--text-secondary); font-size: var(--fs-2xs); min-height: 32px; padding: 0 .4rem; }
.strength { display: flex; align-items: center; gap: .5rem; margin: -.35rem 0 .6rem; font-size: var(--fs-xs); color: var(--muted-text, #8a877f); }
.bars { display: flex; gap: .2rem; }
.bars i { display: block; width: 26px; height: 3px; border-radius: 999px; background: var(--border); }
.bars i.on { background: #34d399; }
.bars i.warn { background: #fb923c; }
.terms { display: flex; gap: .5rem; align-items: flex-start; font-size: var(--fs-base); line-height: 1.5; color: var(--muted-text, var(--text-secondary)); margin: .2rem 0 .75rem; }
.terms input { margin-top: .15rem; accent-color: var(--acid-text); width: 15px; height: 15px; flex: none; }
.terms a { color: var(--acid-text); text-decoration: underline; text-underline-offset: 2px; }
.error { display: flex; gap: .35rem; align-items: flex-start; color: #fb923c; font-size: var(--fs-base); line-height: 1.45; margin: 0 0 .55rem; }
.submit { width: 100%; min-height: 44px; }
.auth-switch { width: 100%; color: var(--muted-text, var(--text-secondary)); font-size: var(--fs-base); margin: 1.1rem 0 0; text-align: center; }
.auth-switch a { color: var(--acid-text); font-weight: 610; }
.fine { color: var(--muted-text, #6b6860); font-size: var(--fs-xs); line-height: 1.55; text-align: center; margin: .75rem 0 0; }
</style>
