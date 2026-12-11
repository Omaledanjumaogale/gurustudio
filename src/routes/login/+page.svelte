<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import AuthLayout from '$lib/components/AuthLayout.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import { session, captureReferral } from '$lib/stores/session.svelte';

  let email = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let busy = $state(false);
  let error = $state('');
  let ref = $state<string | null>(null);

  const next = $derived(page.url.searchParams.get('next') || '/app');
  const ERROR_COPY: Record<string, string> = {
    google_not_configured: 'Google sign-in is not configured on this deployment yet.',
    github_not_configured: 'GitHub sign-in is not configured on this deployment yet.',
    provider_unavailable: 'That provider is unavailable right now. Use your email and password.',
    google_denied: 'Google sign-in was cancelled.',
    github_denied: 'GitHub sign-in was cancelled.',
    google_failed: 'Google could not verify that account. Try another method.',
    github_failed: 'GitHub could not verify that account. Try another method.',
    state_expired: 'That sign-in link expired. Please start again.',
    missing_code: 'The sign-in response was incomplete. Please start again.',
    account_failed: 'We could not create your account. Please try again.',
    database: 'Accounts are temporarily unavailable. Please try again.'
  };

  onMount(() => {
    ref = captureReferral();
    const code = page.url.searchParams.get('error');
    if (code) error = ERROR_COPY[code] ?? 'Sign-in failed. Please try again.';
  });

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    error = '';
    if (!email.includes('@')) { error = 'Enter the email address on your account.'; return; }
    if (!password) { error = 'Enter your password.'; return; }
    busy = true;
    const result = await session.login(email.trim(), password);
    busy = false;
    if (!result.ok) { error = result.error ?? 'Those details do not match an account.'; return; }
    await goto(result.next && result.next !== '/app' && next === '/app' ? result.next : next);
  }

  function oauth(provider: 'google' | 'github'): void {
    const query = new URLSearchParams({ next });
    if (ref) query.set('ref', ref);
    window.location.href = `/api/auth/${provider}?${query.toString()}`;
  }
</script>

<svelte:head><title>Sign in — GuruStudio</title><meta name="robots" content="noindex" /></svelte:head>

<AuthLayout eyebrow="E-WIN ecosystem" title="Welcome <em>back.</em>" subtitle="Sign in to your studio. Your projects and renders sync across every device you own.">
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

  <div class="or"><span></span><p>or use email</p><span></span></div>

  <form onsubmit={submit} novalidate>
    <label class="label" for="email">Work email</label>
    <input class="field" id="email" type="email" bind:value={email} autocomplete="email" inputmode="email" placeholder="you@studio.com" required />
    <div class="label-row"><label class="label" for="password">Password</label><a class="text-btn small" href="mailto:support@ewinproject.org?subject=GuruStudio%20password%20reset">Forgot?</a></div>
    <div class="password">
      <input class="field" id="password" type={showPassword ? 'text' : 'password'} bind:value={password} autocomplete="current-password" placeholder="Your password" required />
      <button type="button" class="peek" onclick={() => showPassword = !showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
    </div>
    {#if error}<p class="error" role="alert"><Glyph name="warning" size={13} /> {error}</p>{/if}
    <button class="btn btn-acid submit" type="submit" disabled={busy}>
      {#if busy}<Glyph name="loader" size={15} class="spin" /> Signing in{:else}Sign in to GuruStudio <Glyph name="arrowRight" size={15} />{/if}
    </button>
  </form>

  <p class="auth-switch">New to GuruStudio? <a href={`/register${ref ? `?ref=${ref}` : ''}`}>Create your studio</a></p>
  {#if ref}<p class="referral"><Glyph name="gift" size={13} /> Referred by <strong>{ref}</strong> — they earn 25% of every payment you make here.</p>{/if}
</AuthLayout>

<style>
.sso { display: grid; gap: .5rem; }
.sso-btn { display: flex; align-items: center; justify-content: center; gap: .55rem; width: 100%; min-height: 44px; padding: .65rem; border-radius: var(--r-sm); border: 1px solid var(--line, var(--border)); background: var(--surface, var(--surface)); color: var(--fg, #fff); font-size: var(--fs-base); font-weight: 580; transition: transform .15s ease, border-color .2s ease, box-shadow .2s ease; }
.sso-btn:hover { border-color: rgba(52,211,153,.45); box-shadow: 0 0 0 3px rgba(52,211,153,.08); transform: translateY(-1px); }
.sso-btn:active { transform: translateY(1px) scale(.99); }
.or { display: flex; align-items: center; gap: .6rem; margin: 1.1rem 0; }
.or span { height: 1px; flex: 1; background: var(--line, var(--border)); }
.or p { margin: 0; color: var(--muted-text, #6b6860); font-size: var(--fs-xs); text-transform: uppercase; letter-spacing: .11em; }
form { display: flex; flex-direction: column; }
.label-row { display: flex; justify-content: space-between; align-items: baseline; }
.text-btn { border: 0; background: none; color: var(--acid-text); font-size: var(--fs-base); padding: 0; text-align: left; }
.text-btn.small { font-size: var(--fs-sm); color: var(--muted-text, #8a877f); margin-bottom: .4rem; }
.text-btn.small:hover { color: var(--acid-text); }
.password { position: relative; }
.password .field { padding-right: 3.6rem; }
.peek { position: absolute; right: .45rem; top: 50%; transform: translateY(-50%); border: 0; background: transparent; color: var(--text-secondary); font-size: var(--fs-2xs); letter-spacing: .04em; min-height: 32px; padding: 0 .4rem; }
.peek:hover { color: var(--text-primary); }
.error { display: flex; gap: .35rem; align-items: flex-start; color: #fb923c; font-size: var(--fs-base); line-height: 1.45; margin: .1rem 0 .55rem; }
.submit { width: 100%; margin-top: .2rem; min-height: 44px; }
.auth-switch { width: 100%; color: var(--muted-text, var(--text-secondary)); font-size: var(--fs-base); margin: 1.15rem 0 0; text-align: center; }
.auth-switch a { color: var(--acid-text); font-weight: 610; }
.referral { display: flex; align-items: flex-start; gap: .4rem; margin: .85rem 0 0; padding: .6rem .7rem; border: 1px solid rgba(52,211,153,.22); background: rgba(52,211,153,.04); border-radius: var(--r-sm); font-size: var(--fs-sm); line-height: 1.5; color: var(--muted-text, #a8a59d); }
.referral strong { color: var(--acid-text); }
</style>
