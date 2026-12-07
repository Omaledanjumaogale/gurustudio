<script lang="ts">
  import { onMount } from 'svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import { session } from '$lib/stores/session.svelte';
  import { timeAgo } from '$lib/utils/format';
  import { naira } from '$lib/identity/codes';
  import Glyph from '$lib/components/Glyph.svelte';

  interface Earnings {
    balanceKobo: number;
    lifetimeKobo: number;
    pendingPayoutKobo: number;
    paidOutKobo: number;
    downlineCount: number;
    referralRate: number;
    payoutMinimumKobo: number;
    ledger: Array<{ id: string; kind: string; amountKobo: number; detail: string | null; createdAt: number }>;
    downline: Array<{ id: string; name: string; ewinId: string; plan: string; createdAt: number; contributedKobo: number }>;
    payouts: Array<{ id: string; amountKobo: number; status: string; createdAt: number }>;
  }

  let earnings = $state<Earnings | null>(null);
  let loading = $state(true);
  let busy = $state(false);
  let copied = $state('');
  let error = $state('');

  const account = $derived(session.account);
  const referralLink = $derived(account ? `https://gurustudio.ewinproject.org/register?ref=${account.referralCode}` : '');

  async function load(): Promise<void> {
    loading = true;
    try {
      const response = await fetch('/api/wallet', { headers: { accept: 'application/json' } });
      const payload = (await response.json()) as { ok?: boolean; earnings?: Earnings; error?: string };
      if (payload.ok && payload.earnings) earnings = payload.earnings;
      else error = payload.error ?? 'Could not load your wallet.';
    } catch {
      error = 'Could not reach the wallet service.';
    } finally {
      loading = false;
    }
  }

  onMount(() => { void load(); });

  async function copy(value: string, label: string): Promise<void> {
    try { await navigator.clipboard.writeText(value); copied = label; setTimeout(() => (copied = ''), 1800); } catch { /* clipboard blocked */ }
  }

  async function share(): Promise<void> {
    if (!account) return;
    const text = `Create with GuruStudio — agentic AI film, image and voice. Use my code ${account.referralCode}: ${referralLink}`;
    if (navigator.share) { try { await navigator.share({ title: 'GuruStudio', text, url: referralLink }); return; } catch { /* dismissed */ } }
    await copy(referralLink, 'link');
  }

  async function payout(): Promise<void> {
    if (!earnings) return;
    busy = true;
    error = '';
    try {
      const response = await fetch('/api/wallet', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'payout', amountKobo: earnings.balanceKobo })
      });
      const payload = (await response.json()) as { ok?: boolean; error?: string; message?: string; earnings?: Earnings };
      if (payload.ok && payload.earnings) { earnings = payload.earnings; studio.toast(payload.message ?? 'Payout requested.', 'success'); }
      else error = payload.error ?? 'Payout failed.';
    } catch {
      error = 'Payout failed — try again.';
    } finally { busy = false; }
  }

  const canPayout = $derived(Boolean(earnings && earnings.balanceKobo >= earnings.payoutMinimumKobo));
</script>

<svelte:head><title>Wallet & referrals — GuruStudio</title></svelte:head>

<div class="page wallet-page">
  <header class="page-head">
    <div>
      <p class="eyebrow">Workspace / Wallet</p>
      <h1 class="display">Earn as you<br /><em>bring people.</em></h1>
      <p>Every member earns {earnings ? Math.round(earnings.referralRate * 100) : 25}% of every payment their downline makes — renewals included, credited automatically.</p>
    </div>
    {#if account}
      <div class="id-card">
        <p class="micro">Your E-WIN ID</p>
        <div class="mono">{account.ewinId}</div>
        <p class="micro">Referral code</p>
        <div class="mono accent">{account.referralCode}</div>
        <button class="ghost" onclick={() => copy(referralLink, 'link')}>{copied === 'link' ? 'Copied!' : 'Copy invite link'} <Glyph name="copy" size={12} /></button>
      </div>
    {/if}
  </header>

  {#if loading}
    <p class="loading">Loading your wallet…</p>
  {:else if error}
    <p class="error">{error}</p>
    <button class="ghost" onclick={() => void load()}>Retry</button>
  {:else if earnings}
    <section class="hero">
      <div class="hero-main">
        <p class="micro">Available balance</p>
        <div class="balance">{naira(earnings.balanceKobo)}</div>
        <div class="hero-row">
          <span>Lifetime {naira(earnings.lifetimeKobo)}</span>
          <span>Pending {naira(earnings.pendingPayoutKobo)}</span>
          <span>Paid out {naira(earnings.paidOutKobo)}</span>
        </div>
        <div class="hero-actions">
          <button class="primary" disabled={!canPayout || busy} onclick={() => void payout()}>
            {busy ? 'Requesting…' : canPayout ? 'Pay out to E-WIN wallet' : `Minimum ${naira(earnings.payoutMinimumKobo)}`}
          </button>
          <button class="ghost" onclick={() => void share()}>Share <Glyph name="sparkles" size={12} /></button>
        </div>
      </div>
      <div class="hero-side">
        <div class="stat"><span class="stat-num">{earnings.downlineCount}</span><span class="micro">downline members</span></div>
        <div class="stat"><span class="stat-num">25%</span><span class="micro">continuous compensation</span></div>
      </div>
    </section>

    <section class="how">
      <div class="how-step"><span class="how-num">1</span><p><strong>Share your link.</strong> Every account gets a permanent code that survives devices and sessions.</p></div>
      <div class="how-step"><span class="how-num">2</span><p><strong>They sign up and pay.</strong> The register page shows your code, and it locks to you forever.</p></div>
      <div class="how-step"><span class="how-num">3</span><p><strong>You earn 25%.</strong> Every payment — including renewals — credits your wallet instantly.</p></div>
    </section>

    <section class="lower">
      <div class="panel">
        <h2>Activity</h2>
        {#if earnings.ledger.length === 0}
          <p class="empty">No earnings yet. Share your link to start.</p>
        {:else}
          <ul class="feed">
            {#each earnings.ledger as entry (entry.id)}
              <li>
                <span class="kind kind-{entry.kind}">{entry.kind}</span>
                <span class="detail">{entry.detail ?? 'Referral credit'}</span>
                <span class="amount" class:credit={entry.amountKobo > 0}>{entry.amountKobo > 0 ? '+' : ''}{naira(entry.amountKobo)}</span>
                <span class="when">{timeAgo(entry.createdAt)}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
      <div class="panel">
        <h2>Downline roster</h2>
        {#if earnings.downline.length === 0}
          <p class="empty">No members yet — your roster fills as people sign up with your code.</p>
        {:else}
          <ul class="roster">
            {#each earnings.downline as member (member.id)}
              <li>
                <span class="name">{member.name}</span>
                <span class="mono small">{member.ewinId}</span>
                <span class="micro">{member.plan}</span>
                <span class="amount">{naira(member.contributedKobo)}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </section>

    <section class="central">
      <p class="micro">Central platform</p>
      <p>The same referral book powers every product in the E-WIN ecosystem. Your downline and earnings follow you across the platform — one identity, one wallet.</p>
      <a class="ghost" href="https://ewinproject.org" target="_blank" rel="noopener">Visit the E-WIN Project <Glyph name="arrowRight" size={12} /></a>
    </section>
  {/if}
</div>

<style>
  .wallet-page { display: flex; flex-direction: column; gap: 1rem; padding-bottom: 3rem; }
  .page-head { display: grid; grid-template-columns: 1.2fr .8fr; gap: 1.5rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.65rem, 3.1vw, 2.2rem); margin: .45rem 0; line-height: .94; }
  .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 60ch; margin: 0; }
  .id-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .9rem; display: flex; flex-direction: column; gap: .3rem; align-items: flex-start; }
  .mono { font-family: var(--font-mono, monospace); font-size: var(--fs-base); letter-spacing: .04em; }
  .mono.small { font-size: var(--fs-2xs); opacity: .7; }
  .accent { color: var(--acid-text); }
  .micro { font-size: var(--fs-xs); letter-spacing: .14em; text-transform: uppercase; color: var(--text-faint); }
  .loading, .error { color: var(--text-muted); font-size: var(--fs-xs); padding: 2rem 0; }
  .error { color: #ff8caa; }

  .hero { display: grid; grid-template-columns: 1.4fr .6fr; gap: .8rem; }
  .hero-main, .hero-side { border: 1px solid rgba(52,211,153,.14); border-radius: var(--r-md); background: linear-gradient(160deg, rgba(52,211,153,.06), rgba(8,10,8,.4)); padding: 1.1rem; }
  .balance { font-size: clamp(1.6rem, 4.5vw, 2.3rem); font-weight: 620; letter-spacing: -.04em; color: var(--acid-text); margin: .3rem 0 .5rem; }
  .hero-row { display: flex; gap: 1.1rem; flex-wrap: wrap; font-size: var(--fs-xs); color: var(--text-muted); margin-bottom: .9rem; }
  .hero-actions { display: flex; gap: .5rem; flex-wrap: wrap; }
  .hero-side { display: flex; flex-direction: column; gap: .9rem; justify-content: center; }
  .stat { display: flex; flex-direction: column; }
  .stat-num { font-size: var(--fs-3xl); font-weight: 620; letter-spacing: -.03em; }
  .primary { background: #34d399; color: #0a0c08; border: 0; border-radius: var(--r-sm); padding: .5rem .9rem; font-weight: 640; font-size: var(--fs-base); cursor: pointer; }
  .primary:disabled { opacity: .4; cursor: not-allowed; }
  .primary:not(:disabled):hover { box-shadow: 0 0 18px rgba(52,211,153,.35); }
  .ghost { background: transparent; color: inherit; border: 1px solid var(--border); border-radius: var(--r-sm); padding: .45rem .8rem; font-size: var(--fs-sm); cursor: pointer; display: inline-flex; align-items: center; gap: .3rem; }

  .how { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; }
  .how-step { border: 1px solid var(--border); border-radius: var(--r-sm); padding: .7rem; display: flex; gap: .55rem; align-items: flex-start; }
  .how-num { width: 1.3rem; height: 1.3rem; border-radius: 50%; background: rgba(52,211,153,.12); color: var(--acid-text); display: grid; place-items: center; font-size: var(--fs-2xs); font-weight: 700; flex-shrink: 0; }
  .how-step p { margin: 0; font-size: var(--fs-xs); line-height: 1.55; color: var(--text-secondary); }
  .how-step strong { color: inherit; }

  .lower { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; }
  .panel { border: 1px solid var(--border); border-radius: var(--r-sm); padding: .9rem; }
  .panel h2 { font-size: var(--fs-xs); margin: 0 0 .6rem; }
  .empty { color: var(--text-faint); font-size: var(--fs-2xs); margin: 0; }
  .feed, .roster { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .feed li, .roster li { display: flex; align-items: center; gap: .5rem; padding: .42rem 0; border-bottom: 1px solid var(--surface); font-size: var(--fs-xs); }
  .feed li:last-child, .roster li:last-child { border-bottom: 0; }
  .kind { text-transform: uppercase; letter-spacing: .08em; font-size: var(--fs-xs); padding: .12rem .35rem; border-radius: var(--r-xs); background: var(--border-soft); }
  .kind-referral { background: rgba(52,211,153,.12); color: var(--acid-text); }
  .kind-payout { background: rgba(255,140,170,.12); color: #ff8caa; }
  .detail { flex: 1; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .amount { font-weight: 640; }
  .amount.credit { color: var(--acid-text); }
  .name { flex: 1; }
  .when { color: var(--text-faint); font-size: var(--fs-2xs); }

  .central { border: 1px solid var(--border); border-radius: var(--r-sm); padding: .9rem; }
  .central p { font-size: var(--fs-sm); line-height: 1.6; color: var(--text-muted); max-width: 70ch; }

  @media (max-width: 1080px) {
    .page-head { grid-template-columns: 1fr; }
    .hero { grid-template-columns: 1fr; }
    .lower { grid-template-columns: 1fr; }
    .how { grid-template-columns: 1fr; }
  }
  @media (max-width: 480px) {
    .page-head h1 { font-size: var(--fs-4xl); }
    .balance { font-size: var(--fs-4xl); }
    .hero-actions { flex-direction: column; }
    .primary, .ghost { width: 100%; justify-content: center; }
  }
</style>
