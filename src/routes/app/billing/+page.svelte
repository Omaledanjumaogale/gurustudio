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
  let cycle = $state<'week' | 'month'>('week');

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
    return cycle === 'month' ? `${formatNaira(plan.price * 4)}` : `${formatNaira(plan.price)}`;
  }

  async function choose(plan: Plan): Promise<void> {
    if (plan.id === studio.usage.plan) { studio.toast('This is already your current plan.', 'info'); return; }
    if (plan.id === 'enterprise') {
      window.location.href = 'mailto:studio@gurustudio.ai?subject=GuruStudio%20Enterprise&body=Tell%20us%20about%20your%20production%20volume%20and%20team.';
      return;
    }
    if (plan.id === 'trial') {
      if (!confirm('Move this workspace back to the three-output trial? Paid downloads will lock.')) return;
    }
    if (plan.price) {
      // Real checkout — writes the receipt, activates the plan and credits the referrer.
      const response = await fetch('/api/wallet/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan: plan.id === 'basic' ? 'basic' : 'studio' })
      }).catch(() => null);
      const payload = response ? (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string } : {};
      if (!response?.ok || !payload.ok) { studio.toast(payload.error ?? 'Checkout failed — try again.', 'error'); return; }
      studio.setPlan(plan.id as PlanId);
      studio.toast(payload.message ?? `${plan.name} activated.`, 'success');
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
    <div><p class="eyebrow">Workspace / Billing</p><h1 class="display">Simple pricing.<br /><em>Serious output.</em></h1><p>One weekly plan for the whole studio. No credit packs, no per-seat surprises. Cancel whenever the production wraps.</p></div>
    <div class="current-plan"><p class="micro">Current plan</p><div class="plan-name">{current.name}</div><div class="plan-price">{current.price ? formatNaira(current.price) : 'Free trial'}{#if current.price}<span>/week</span>{/if}</div><span class="renew">{current.price ? `Renews ${formatDate(studio.usage.renewsAt)}` : `${trialLeft} of ${studio.usage.trialCap} free outputs left`}</span></div>
  </header>

  <div class="usage-strip">
    <div class="usage-card"><div class="usage-head"><span class="micro">Studio credits</span><span>{percent}% used</span></div><div class="usage-num">{formatNumber(remaining)}<span>left</span></div><div class="progress-track"><div class="progress-fill" style={`width:${percent}%`}></div></div><span class="usage-foot">{formatNumber(studio.usage.creditsUsed)} of {formatNumber(studio.usage.weeklyCredits || 0)} used</span></div>
    <div class="usage-card"><div class="usage-head"><span class="micro">Today’s outputs</span><span>resets midnight</span></div><div class="usage-num">{outputsLeft}<span>left</span></div><div class="progress-track"><div class="progress-fill" style={`width:${studio.usage.dailyCap ? (studio.usage.dailyOutputs / studio.usage.dailyCap) * 100 : 0}%`}></div></div><span class="usage-foot">{studio.usage.dailyOutputs} of {studio.usage.dailyCap} used</span></div>
    <div class="usage-card"><div class="usage-head"><span class="micro">Downloads</span><span>paid only</span></div><div class="usage-num download-state" class:on={studio.canDownload()}>{studio.canDownload() ? 'Unlocked' : 'Locked'}</div><div class="download-note">{studio.canDownload() ? 'Full-resolution files, no watermark.' : 'Preview everything. Subscribe to download.'}</div>{#if !studio.canDownload()}<a class="upgrade-link" href="#plans">Unlock downloads <Glyph name="arrowRight" size={12} /></a>{/if}</div>
  </div>

  <section id="plans" class="plans-section">
    <div class="section-head"><div><p class="eyebrow">Plans</p><h2 class="display">Pick your cadence.</h2></div><div class="cycle"><button class:on={cycle === 'week'} onclick={() => cycle = 'week'}>Weekly</button><button class:on={cycle === 'month'} onclick={() => cycle = 'month'}>Monthly <span>save 0%</span></button></div></div>
    <div class="plan-grid">
      {#each PLANS as plan (plan.id)}
        <article class="plan-card" class:featured={plan.id === 'basic'} class:active={plan.id === studio.usage.plan}>
          {#if plan.id === 'basic'}<span class="ribbon">Most popular</span>{/if}
          <div class="plan-top"><div><h3>{plan.name}</h3><p>{plan.description}</p></div>{#if plan.id === studio.usage.plan}<span class="current-pill">Current</span>{/if}</div>
          <div class="price"><strong>{price(plan)}</strong>{#if plan.price}<span>/{cycle}</span>{/if}</div>
          <div class="plan-spec"><span>{plan.seats}</span><span>{plan.dailyCap} outputs / day</span></div>
          <ul>{#each plan.features as feature}<li><Glyph name="check" size={12} /> {feature}</li>{/each}</ul>
          <button class="btn" class:btn-acid={plan.id === 'basic'} class:btn-ghost={plan.id !== 'basic'} onclick={() => choose(plan)} disabled={plan.id === studio.usage.plan}>{plan.id === studio.usage.plan ? 'Your plan' : plan.cta}</button>
        </article>
      {/each}
    </div>
    <p class="pricing-note"><Glyph name="admin" size={12} /> Prices in Nigerian naira. Weekly plans renew automatically; cancel any time before renewal. Commercial rights are included on every paid plan.</p>
  </section>

  <div class="billing-lower">
    <section class="payment-card">
      <div class="section-mini"><p class="eyebrow">Payment method</p><h2 class="display">Secure checkout.</h2></div>
      <div class="payment-row"><span class="card-icon"><Glyph name="billing" size={16} /></span><div><strong>{studio.canDownload() ? 'Wallet checkout · E-WIN' : 'No payment method'}</strong><span>{studio.canDownload() ? 'Renews automatically every week' : 'Pay from your E-WIN wallet — every renewal credits your referrer 25%'}</span></div><button class="btn btn-ghost small" onclick={() => void choose(planFor('basic'))}>{studio.canDownload() ? 'Renew now' : 'Choose a plan'}</button></div>
      <div class="secure-row"><span><Glyph name="lock" size={11} /> PCI-DSS checkout</span><span><Glyph name="globe" size={11} /> NGN · USD</span><span><Glyph name="refresh" size={11} /> Cancel anytime</span></div>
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
    <div class="compare-grid">{#each [{ title: 'All 14 studios', detail: 'Cinema, shorts, image, art, marketing, voice, music, avatars and more.' }, { title: '800+ model routes', detail: 'Automatic model choice and fallback routing on every render.' }, { title: 'Local-first library', detail: 'Projects and assets live in your browser, with optional cloud sync.' }, { title: 'Commercial rights', detail: 'Paid plans include full commercial use of everything you generate.' }] as item}<div class="compare-item"><Glyph name="checkCircle" size={15} /><div><strong>{item.title}</strong><p>{item.detail}</p></div></div>{/each}</div>
  </section>
</div>

<style>
  .page-head { display: grid; grid-template-columns: 1.2fr .8fr; gap: 1.5rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid rgba(255,255,255,.09); }
  .page-head h1 { font-size: clamp(2.8rem, 5.4vw, 5rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: #d7ff48; font-style: italic; }
  .page-head p:not(.eyebrow) { color: #85837c; font-size: .7rem; line-height: 1.65; max-width: 60ch; margin: 0; }
  .current-plan { border: 1px solid rgba(215,255,72,.2); border-radius: 8px; background: linear-gradient(150deg, rgba(215,255,72,.05), rgba(255,255,255,.012)); padding: .65rem .75rem; } .plan-name { font-size: .65rem; font-weight: 550; margin-top: .15rem; } .plan-price { font-size: 1.6rem; font-weight: 560; letter-spacing: -.04em; line-height: 1.1; } .plan-price span { font-size: .55rem; color: #77756f; font-weight: 400; } .renew { font-size: .48rem; color: #6f6d67; }
  .usage-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; margin: .9rem 0; } .usage-card { border: 1px solid rgba(255,255,255,.085); border-radius: 7px; background: rgba(255,255,255,.012); padding: .6rem; } .usage-head { display: flex; justify-content: space-between; align-items: center; } .usage-head > span:last-child { font-size: .43rem; color: #5f5d58; } .usage-num { font-size: 1.55rem; font-weight: 560; letter-spacing: -.04em; margin: .15rem 0 .3rem; } .usage-num span { font-size: .5rem; color: #6f6d67; font-weight: 400; margin-left: .15rem; } .usage-foot { font-size: .44rem; color: #5f5d58; display: block; margin-top: .25rem; } .download-state { font-size: 1.2rem; } .download-state.on { color: #d7ff48; } .download-note { font-size: .45rem; color: #5f5d58; } .upgrade-link { display: inline-flex; align-items: center; gap: .15rem; font-size: .47rem; color: #d7ff48; margin-top: .2rem; }
  .section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: .7rem; margin-bottom: .6rem; } .section-head h2 { font-size: clamp(1.7rem, 2.7vw, 2.2rem); margin: .2rem 0 0; }
  .cycle { display: flex; border: 1px solid rgba(255,255,255,.09); border-radius: 999px; padding: 2px; } .cycle button { border: 0; background: none; border-radius: 999px; padding: .18rem .45rem; font-size: .5rem; color: #77756f; } .cycle button.on { background: rgba(215,255,72,.12); color: #d7ff48; } .cycle button span { font-size: .4rem; color: #5f5d58; margin-left: .1rem; }
  .plans-section { margin-top: 1.3rem; } .plan-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .55rem; align-items: stretch; }
  .plan-card { position: relative; border: 1px solid rgba(255,255,255,.09); border-radius: 8px; background: rgba(255,255,255,.012); padding: .7rem; display: flex; flex-direction: column; } .plan-card.featured { border-color: rgba(215,255,72,.35); background: linear-gradient(160deg, rgba(215,255,72,.055), rgba(255,255,255,.012)); } .plan-card.active { box-shadow: inset 0 0 0 1px rgba(215,255,72,.2); }
  .ribbon { position: absolute; top: -.45rem; left: .7rem; background: #d7ff48; color: #0b0d05; font-size: .42rem; letter-spacing: .06em; text-transform: uppercase; padding: .12rem .35rem; border-radius: 2px; }
  .plan-top { display: flex; justify-content: space-between; gap: .35rem; align-items: flex-start; } .plan-top h3 { font-size: .8rem; font-weight: 560; margin: 0; } .plan-top p { font-size: .5rem; line-height: 1.45; color: #77756f; margin: .15rem 0 0; min-height: 3.6em; } .current-pill { font-size: .4rem; color: #d7ff48; border: 1px solid rgba(215,255,72,.25); border-radius: 999px; padding: .08rem .22rem; white-space: nowrap; }
  .price { display: flex; align-items: baseline; gap: .15rem; margin: .45rem 0 .15rem; } .price strong { font-size: 1.8rem; font-weight: 560; letter-spacing: -.05em; } .price span { font-size: .48rem; color: #6f6d67; } .plan-spec { display: flex; gap: .45rem; font-size: .44rem; color: #5f5d58; margin-bottom: .4rem; }
  .plan-card ul { list-style: none; padding: .45rem 0 0; margin: 0 0 .6rem; border-top: 1px solid rgba(255,255,255,.06); display: flex; flex-direction: column; gap: .25rem; flex: 1; } .plan-card li { display: flex; align-items: flex-start; gap: .25rem; font-size: .49rem; color: #93918a; line-height: 1.4; } .plan-card li :global(svg) { color: #d7ff48; flex: none; margin-top: .04rem; }
  .plan-card .btn { width: 100%; } .pricing-note { display: flex; align-items: flex-start; gap: .25rem; margin: .55rem 0 0; font-size: .45rem; line-height: 1.5; color: #5f5d58; }
  .billing-lower { display: grid; grid-template-columns: 1fr 1fr; gap: .55rem; margin-top: 1.2rem; } .payment-card, .invoice-card { border: 1px solid rgba(255,255,255,.085); border-radius: 8px; background: rgba(255,255,255,.012); padding: .7rem; } .section-mini h2 { font-size: 1.5rem; margin: .2rem 0 .5rem; }
  .payment-row { display: flex; align-items: center; gap: .45rem; border-top: 1px solid rgba(255,255,255,.06); border-bottom: 1px solid rgba(255,255,255,.06); padding: .5rem 0; } .card-icon { width: 32px; height: 24px; border-radius: 4px; display: grid; place-items: center; background: rgba(215,255,72,.1); color: #d7ff48; } .payment-row > div { flex: 1; } .payment-row strong { display: block; font-size: .55rem; font-weight: 550; } .payment-row span { display: block; font-size: .45rem; color: #6f6d67; } .btn.small { font-size: .48rem; padding: .25rem .4rem; }
  .secure-row { display: flex; gap: .55rem; flex-wrap: wrap; margin-top: .45rem; font-size: .43rem; color: #5f5d58; } .secure-row span { display: inline-flex; align-items: center; gap: .15rem; }
  .invoice-list { border-top: 1px solid rgba(255,255,255,.06); } .invoice-row { display: grid; grid-template-columns: 1fr auto auto auto auto; gap: .4rem; align-items: center; padding: .35rem 0; border-bottom: 1px solid rgba(255,255,255,.045); font-size: .47rem; color: #77756f; } .invoice-row strong { color: #a19f98; font-weight: 500; } .paid { color: #d7ff48; font-size: .42rem; } .invoice-row button { border: 0; background: none; color: #6f6d67; } .invoice-row button:hover { color: #d7ff48; }
  .compare { margin-top: 1.2rem; } .compare-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .45rem; } .compare-item { display: flex; gap: .35rem; border: 1px solid rgba(255,255,255,.07); border-radius: 6px; padding: .45rem; } .compare-item :global(svg) { color: #d7ff48; flex: none; } .compare-item strong { display: block; font-size: .55rem; font-weight: 550; } .compare-item p { margin: .1rem 0 0; font-size: .47rem; line-height: 1.45; color: #6f6d67; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .plan-grid { grid-template-columns: 1fr; } .usage-strip { grid-template-columns: 1fr 1fr; } .billing-lower { grid-template-columns: 1fr; } }
  @media (max-width: 620px) { .usage-strip, .compare-grid { grid-template-columns: 1fr; } }
</style>
