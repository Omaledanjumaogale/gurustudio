<script lang="ts">
  import { onMount } from 'svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import { PLANS, planFor, remainingCredits, usagePercent } from '$lib/data/plans';
  import { formatDate, formatNaira, formatNumber } from '$lib/utils/format';
  import type { Plan } from '$lib/data/plans';
  import type { PlanId } from '$lib/types';
  import Glyph from '$lib/components/Glyph.svelte';

  const current = $derived(planFor(studio.usage.plan));
  const remaining = $derived(remainingCredits(studio.usage));
  const percent = $derived(usagePercent(studio.usage));
  const trialLeft = $derived(Math.max(0, studio.usage.trialCap - studio.usage.trialUsed));
  const outputsLeft = $derived(Math.max(0, studio.usage.dailyCap - studio.usage.dailyOutputs));

  interface Invoice { id: string; receiptId: string; plan: string; amount: number; amountLabel: string; createdAt: number }
  let invoices = $state<Invoice[]>([]);
  let invoicesLoaded = $state(false);

  onMount(() => {
    void fetch('/api/invoices', { headers: { accept: 'application/json' } })
      .then(async (response) => (await response.json()) as { ok?: boolean; invoices?: Invoice[] })
      .then((payload) => { if (payload.ok && payload.invoices) invoices = payload.invoices; })
      .catch(() => undefined)
      .finally(() => { invoicesLoaded = true; });
  });

  function price(plan: Plan): string {
    if (!plan.price) return 'Free';
    return `${formatNaira(plan.price)}`;
  }

  async function choose(plan: Plan): Promise<void> {
    if (plan.id === 'trial' && studio.usage.plan === 'trial') { studio.toast('You are already on the free trial.', 'info'); return; }
    if (plan.id === 'enterprise') {
      window.location.href = 'mailto:studio@gurustudio.ai?subject=GuruStudio%20Enterprise&body=Tell%20us%20about%20your%20production%20volume%20and%20team.';
      return;
    }
    if (plan.id === 'trial') {
      if (!confirm('Spend your remaining credits and return to the free trial? Paid downloads will lock until you load credits again.')) return;
    }
    if (plan.price) {
      // Real checkout — writes the receipt, loads credits and credits the referrer 25%.
      const response = await fetch('/api/wallet/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan: plan.id })
      }).catch(() => null);
      const payload = response ? (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string; amountLabel?: string; creditedLabel?: string } : {};
      if (!response?.ok || !payload.ok) { studio.toast(payload.error ?? 'Checkout failed — try again.', 'error'); return; }
      // Top up the local wallet: credits stack, the plan unlocks downloads.
      studio.topUpCredits(plan.id as PlanId, plan.credits);
      studio.toast(payload.message ?? `${formatNumber(plan.credits)} credits loaded.`, 'success');
      invoicesLoaded = false;
      void fetch('/api/invoices', { headers: { accept: 'application/json' } }).then(async (r) => (await r.json()) as { ok?: boolean; invoices?: Invoice[] }).then((p) => { if (p.ok && p.invoices) invoices = p.invoices; invoicesLoaded = true; }).catch(() => undefined);
      return;
    }
    studio.setPlan(plan.id as PlanId);
    studio.toast('Workspace is back on the free trial.', 'success');
  }

  function downloadInvoice(invoice: Invoice): void {
    const blob = new Blob([
      `GURUSTUDIO — RECEIPT\n================================\nInvoice ${invoice.id}\nReceipt ${invoice.receiptId}\nPlan: ${invoice.plan}\nAmount: ${invoice.amountLabel}\nPaid: ${new Date(invoice.createdAt).toUTCString()}\nE-WIN Project Ecosystem · Lagos / Worldwide\nThank you for building with GuruStudio.`
    ], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `${invoice.id}.txt`; document.body.appendChild(anchor); anchor.click(); anchor.remove();
    URL.revokeObjectURL(url);
  }
</script>

<svelte:head><title>Billing — GuruStudio</title></svelte:head>

<div class="page billing-page">
  <header class="page-head">
    <div><p class="eyebrow">Workspace / Billing</p><h1 class="display">Load credits.<br /><em>Own the output.</em></h1><p>Load credits once — they never expire and stay in your wallet until you spend them. Every load credits your referrer 25%.</p></div>
    <div class="current-plan"><p class="micro">Credits wallet</p><div class="plan-name">{current.name}</div><div class="plan-price">{formatNumber(remaining)}<span>credits left</span></div><span class="renew">{formatNumber(studio.usage.creditsUsed)} spent · credits never expire</span></div>
  </header>

  <div class="usage-strip">
    <div class="usage-card"><div class="usage-head"><span class="micro">Studio credits</span><span>{percent}% used</span></div><div class="usage-num">{formatNumber(remaining)}<span>left</span></div><div class="progress-track"><div class="progress-fill" style={`width:${percent}%`}></div></div><span class="usage-foot">{formatNumber(studio.usage.creditsUsed)} of {formatNumber(studio.usage.weeklyCredits || 0)} used · never expires</span></div>
    <div class="usage-card"><div class="usage-head"><span class="micro">Today’s outputs</span><span>resets midnight</span></div><div class="usage-num">{outputsLeft}<span>left</span></div><div class="progress-track"><div class="progress-fill" style={`width:${studio.usage.dailyCap ? (studio.usage.dailyOutputs / studio.usage.dailyCap) * 100 : 0}%`}></div></div><span class="usage-foot">{studio.usage.dailyOutputs} of {studio.usage.dailyCap} used</span></div>
    <div class="usage-card"><div class="usage-head"><span class="micro">Downloads</span><span>credits only</span></div><div class="usage-num download-state" class:on={studio.canDownload()}>{studio.canDownload() ? 'Unlocked' : 'Locked'}</div><div class="download-note">{studio.canDownload() ? 'Full-resolution files, no watermark.' : 'Preview everything. Load credits to download.'}</div>{#if !studio.canDownload()}<a class="upgrade-link" href="#plans">Unlock downloads <Glyph name="arrowRight" size={12} /></a>{/if}</div>
  </div>

  <section id="plans" class="plans-section">
    <div class="section-head"><div><p class="eyebrow">Credit packs</p><h2 class="display">Top up the wallet.</h2></div></div>
    <div class="plan-grid">
      {#each PLANS as plan (plan.id)}
        <article class="plan-card" class:featured={plan.id === 'basic'} class:active={plan.id === studio.usage.plan}>
          {#if plan.id === 'basic'}<span class="ribbon">Most popular</span>{/if}
          <div class="plan-top"><div><h3>{plan.name}</h3><p>{plan.description}</p></div>{#if plan.id === studio.usage.plan}<span class="current-pill">Current</span>{/if}</div>
          <div class="price"><strong>{price(plan)}</strong>{#if plan.price}<span>· {formatNumber(plan.credits)} credits</span>{/if}</div>
          <div class="plan-spec"><span>{plan.seats}</span><span>{formatNumber(plan.credits)} credits</span></div>
          <ul>{#each plan.features as feature}<li><Glyph name="check" size={12} /> {feature}</li>{/each}</ul>
          <button class="btn" class:btn-acid={plan.id === 'basic'} class:btn-ghost={plan.id !== 'basic'} onclick={() => choose(plan)} disabled={plan.id === 'trial' && studio.usage.plan === 'trial'}>{plan.id === studio.usage.plan ? 'Loaded — top up again' : plan.cta}</button>
        </article>
      {/each}
    </div>
    <p class="pricing-note"><Glyph name="admin" size={12} /> Prices in Nigerian naira. Credits are wallet money — they stay until spent, and every purchase credits your referrer 25% automatically. Commercial rights included on every paid pack.</p>
  </section>

  <div class="billing-lower">
    <section class="payment-card">
      <div class="section-mini"><p class="eyebrow">Payment method</p><h2 class="display">Secure checkout.</h2></div>
      <div class="payment-row"><span class="card-icon"><Glyph name="billing" size={16} /></span><div><strong>{studio.canDownload() ? 'Wallet checkout · E-WIN' : 'No payment method'}</strong><span>{studio.canDownload() ? 'Credits stay in your wallet until spent' : 'Pay from your E-WIN wallet — every purchase credits your referrer 25%'}</span></div><button class="btn btn-ghost small" onclick={() => void choose(planFor('basic'))}>{studio.canDownload() ? 'Load more credits' : 'Choose a pack'}</button></div>
      <div class="secure-row"><span><Glyph name="lock" size={11} /> PCI-DSS checkout</span><span><Glyph name="globe" size={11} /> NGN · USD</span><span><Glyph name="zap" size={11} /> Credits never expire</span></div>
    </section>

    <section class="invoice-card">
      <div class="section-mini"><p class="eyebrow">Invoices</p><h2 class="display">Paper trail.</h2></div>
      <div class="invoice-list">
        {#if !invoicesLoaded}<span class="micro">Loading your receipts…</span>
        {:else if invoices.length === 0}<span class="micro">No receipts yet — activate a plan and your receipts appear here.</span>
        {:else}{#each invoices as invoice (invoice.receiptId)}<div class="invoice-row"><span class="mono">{invoice.id}</span><span>{formatDate(invoice.createdAt)}</span><strong>{invoice.amountLabel}</strong><span class="paid">Paid</span><button onclick={() => downloadInvoice(invoice)} aria-label={`Download ${invoice.id}`}><Glyph name="download" size={12} /></button></div>{/each}{/if}
      </div>
    </section>
  </div>

  <section class="compare">
    <div class="section-head"><div><p class="eyebrow">The fine print</p><h2 class="display">What every plan includes.</h2></div></div>
    <div class="compare-grid">{#each [{ title: 'All 16 studios', detail: 'Cinema, shorts, image, art, marketing, voice, music, avatars, hyperframes, montage and more.' }, { title: '800+ model routes', detail: 'Automatic model choice and fallback routing on every render.' }, { title: 'Local-first library', detail: 'Projects and assets live in your browser, with optional cloud sync.' }, { title: 'Commercial rights', detail: 'Paid plans include full commercial use of everything you generate.' }] as item}<div class="compare-item"><Glyph name="checkCircle" size={15} /><div><strong>{item.title}</strong><p>{item.detail}</p></div></div>{/each}</div>
  </section>
</div>

<style>
  .page-head { display: grid; grid-template-columns: 1.2fr .8fr; gap: 1.5rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.75rem, 3.2vw, 2.25rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 60ch; margin: 0; }
  .current-plan { border: 1px solid rgba(52,211,153,.2); border-radius: var(--r-sm); background: linear-gradient(150deg, rgba(52,211,153,.05), var(--surface-soft)); padding: .65rem .75rem; } .plan-name { font-size: var(--fs-base); font-weight: 610; margin-top: .15rem; } .plan-price { font-size: var(--fs-3xl); font-weight: 620; letter-spacing: -.04em; line-height: 1.1; } .plan-price span { font-size: var(--fs-xs); color: var(--text-muted); font-weight: 500; } .renew { font-size: var(--fs-base); color: var(--text-faint); }
  .usage-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; margin: .9rem 0; } .usage-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .6rem; } .usage-head { display: flex; justify-content: space-between; align-items: center; } .usage-head > span:last-child { font-size: var(--fs-base); color: var(--text-faint); } .usage-num { font-size: var(--fs-2xl); font-weight: 620; letter-spacing: -.04em; margin: .15rem 0 .3rem; } .usage-num span { font-size: var(--fs-2xs); color: var(--text-faint); font-weight: 500; margin-left: .15rem; } .usage-foot { font-size: var(--fs-xs); color: var(--text-faint); display: block; margin-top: .25rem; } .download-state { font-size: var(--fs-xl); } .download-state.on { color: var(--acid-text); } .download-note { font-size: var(--fs-xs); color: var(--text-faint); } .upgrade-link { display: inline-flex; align-items: center; gap: .15rem; font-size: var(--fs-base); color: var(--acid-text); margin-top: .2rem; }
  .section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: .7rem; margin-bottom: .6rem; } .section-head h2 { font-size: clamp(1.4rem, 2.7vw, 2rem); margin: .2rem 0 0; }
  .plans-section { margin-top: 1.3rem; } .plan-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; align-items: stretch; }
  .plan-card { position: relative; border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .7rem; display: flex; flex-direction: column; } .plan-card.featured { border-color: rgba(52,211,153,.35); background: linear-gradient(160deg, rgba(52,211,153,.055), var(--surface-soft)); } .plan-card.active { box-shadow: inset 0 0 0 1px rgba(52,211,153,.2); }
  .ribbon { position: absolute; top: -.45rem; left: .7rem; background: #34d399; color: #04120c; font-size: var(--fs-base); letter-spacing: .06em; text-transform: uppercase; padding: .12rem .35rem; border-radius: var(--r-xs); }
  .plan-top { display: flex; justify-content: space-between; gap: .35rem; align-items: flex-start; } .plan-top h3 { font-size: var(--fs-xs); font-weight: 620; margin: 0; } .plan-top p { font-size: var(--fs-2xs); line-height: 1.45; color: var(--text-muted); margin: .15rem 0 0; min-height: 3.6em; } .current-pill { font-size: var(--fs-2xs); color: var(--acid-text); border: 1px solid rgba(52,211,153,.25); border-radius: 999px; padding: .08rem .22rem; white-space: nowrap; }
  .price { display: flex; align-items: baseline; gap: .15rem; margin: .45rem 0 .15rem; } .price strong { font-size: var(--fs-3xl); font-weight: 620; letter-spacing: -.05em; } .price span { font-size: var(--fs-base); color: var(--text-faint); } .plan-spec { display: flex; gap: .45rem; font-size: var(--fs-xs); color: var(--text-faint); margin-bottom: .4rem; }
  .plan-card ul { list-style: none; padding: .45rem 0 0; margin: 0 0 .6rem; border-top: 1px solid var(--border-soft); display: flex; flex-direction: column; gap: .25rem; flex: 1; } .plan-card li { display: flex; align-items: flex-start; gap: .25rem; font-size: var(--fs-base); color: var(--text-secondary); line-height: 1.4; } .plan-card li :global(svg) { color: var(--acid-text); flex: none; margin-top: .04rem; }
  .plan-card .btn { width: 100%; } .pricing-note { display: flex; align-items: flex-start; gap: .25rem; margin: .55rem 0 0; font-size: var(--fs-xs); line-height: 1.5; color: var(--text-faint); }
  .billing-lower { display: grid; grid-template-columns: 1fr 1fr; gap: .55rem; margin-top: 1.2rem; } .payment-card, .invoice-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .7rem; } .section-mini h2 { font-size: var(--fs-2xl); margin: .2rem 0 .5rem; }
  .payment-row { display: flex; align-items: center; gap: .45rem; border-top: 1px solid var(--border-soft); border-bottom: 1px solid var(--border-soft); padding: .5rem 0; } .card-icon { width: 32px; height: 24px; border-radius: var(--r-xs); display: grid; place-items: center; background: rgba(52,211,153,.1); color: var(--acid-text); } .payment-row > div { flex: 1; } .payment-row strong { display: block; font-size: var(--fs-xs); font-weight: 610; } .payment-row span { display: block; font-size: var(--fs-xs); color: var(--text-faint); } .btn.small { font-size: var(--fs-base); padding: .25rem .4rem; }
  .secure-row { display: flex; gap: .55rem; flex-wrap: wrap; margin-top: .45rem; font-size: var(--fs-base); color: var(--text-faint); } .secure-row span { display: inline-flex; align-items: center; gap: .15rem; }
  .invoice-list { border-top: 1px solid var(--border-soft); } .invoice-row { display: grid; grid-template-columns: 1fr auto auto auto auto; gap: .4rem; align-items: center; padding: .35rem 0; border-bottom: 1px solid var(--surface); font-size: var(--fs-base); color: var(--text-muted); } .invoice-row strong { color: var(--text-secondary); font-weight: 600; } .paid { color: var(--acid-text); font-size: var(--fs-base); } .invoice-row button { border: 0; background: none; color: var(--text-faint); } .invoice-row button:hover { color: var(--acid-text); }
  .compare { margin-top: 1.2rem; } .compare-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .45rem; } .compare-item { display: flex; gap: .35rem; border: 1px solid var(--border); border-radius: var(--r-sm); padding: .45rem; } .compare-item :global(svg) { color: var(--acid-text); flex: none; } .compare-item strong { display: block; font-size: var(--fs-xs); font-weight: 610; } .compare-item p { margin: .1rem 0 0; font-size: var(--fs-base); line-height: 1.45; color: var(--text-faint); }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .plan-grid { grid-template-columns: 1fr; } .usage-strip { grid-template-columns: 1fr 1fr; } .billing-lower { grid-template-columns: 1fr; } }
  @media (max-width: 620px) { .usage-strip, .compare-grid { grid-template-columns: 1fr; } }
</style>
