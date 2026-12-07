<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import { PLANS } from '$lib/data/plans';
  import { formatNaira } from '$lib/utils/format';
  import Glyph from './Glyph.svelte';

  function close(): void {
    studio.upgradeOpen = false;
  }

  function choose(plan: 'basic' | 'enterprise' | 'trial'): void {
    studio.setPlan(plan);
    close();
  }
</script>

{#if studio.upgradeOpen}
  <div class="backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
      <button class="close" onclick={close} aria-label="Close"><Glyph name="close" size={18} /></button>
      <p class="eyebrow">Keep directing</p>
      <h2 id="upgrade-title" class="display">Your next frame is<br /><em>already waiting.</em></h2>
      <p class="lead">Previews stay free to watch. Pick a plan to download, publish and keep the studio running every day.</p>
      <div class="plans">
        {#each PLANS.filter((plan) => plan.id !== 'trial') as plan}
          <div class="plan" class:featured={plan.id === 'basic'}>
            {#if plan.id === 'basic'}<span class="badge">Most directors</span>{/if}
            <p class="plan-name">{plan.name}</p>
            <p class="plan-price">{formatNaira(plan.price)}<span>/{plan.interval}</span></p>
            <p class="plan-desc">{plan.description}</p>
            <ul>
              {#each plan.features.slice(0, 5) as feature}
                <li><Glyph name="check" size={13} />{feature}</li>
              {/each}
            </ul>
            <button class="btn" class:btn-acid={plan.id === 'basic'} onclick={() => choose(plan.id as 'basic' | 'enterprise')}>{plan.cta}</button>
          </div>
        {/each}
      </div>
      <div class="trial-row">
        <span>Still deciding?</span>
        <button onclick={() => choose('trial')}>Use the 3-output trial <Glyph name="arrowRight" size={13} /></button>
      </div>
      <p class="fine">Billing is simulated in this workspace. Connect Paystack or Stripe in Settings → Billing to charge live cards. Prices are in Nigerian naira.</p>
    </div>
  </div>
{/if}

<style>
  .backdrop { position: fixed; inset: 0; z-index: 105; background: rgba(4,4,6,.78); backdrop-filter: blur(10px); overflow-y: auto; padding: 5vh 1rem; display: flex; justify-content: center; }
  .modal { position: relative; width: min(880px, 100%); height: fit-content; border: 1px solid var(--border); border-radius: var(--r-lg); background: radial-gradient(120% 80% at 70% 0%, rgba(52,211,153,.09), transparent 60%), #0d0d11; padding: clamp(1.4rem, 4vw, 2rem); box-shadow: 0 40px 120px rgba(0,0,0,.65); }
  .close { position: absolute; top: 1rem; right: 1rem; width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--border); background: var(--surface); color: var(--text-secondary); display: grid; place-items: center; }
  h2 { margin: .7rem 0 .8rem; font-size: clamp(1.6rem, 5vw, 2.4rem); }
  h2 em { color: var(--acid-text); font-style: italic; }
  .lead { max-width: 54ch; color: var(--text-secondary); font-size: var(--fs-base); line-height: 1.6; margin: 0 0 1.5rem; }
  .plans { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; }
  .plan { position: relative; border: 1px solid var(--border); border-radius: var(--r-md); padding: 1.1rem; background: var(--surface); }
  .plan.featured { border-color: rgba(52,211,153,.35); background: linear-gradient(160deg, rgba(52,211,153,.07), var(--surface)); }
  .badge { position: absolute; top: -.55rem; left: 1rem; background: #34d399; color: #04120c; font-size: var(--fs-xs); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: .25rem .45rem; border-radius: var(--r-xs); }
  .plan-name { font-size: var(--fs-xs); letter-spacing: .13em; text-transform: uppercase; color: var(--text-secondary); margin: 0 0 .5rem; }
  .plan-price { font-size: var(--fs-3xl); letter-spacing: -.04em; font-weight: 660; margin: 0; }
  .plan-price span { font-size: var(--fs-xs); font-weight: 500; color: var(--text-muted); letter-spacing: 0; }
  .plan-desc { color: var(--text-muted); font-size: var(--fs-base); line-height: 1.5; min-height: 3.4em; margin: .55rem 0 .8rem; }
  ul { list-style: none; margin: 0 0 1rem; padding: 0; display: flex; flex-direction: column; gap: .35rem; min-height: 8rem; }
  li { display: flex; gap: .45rem; align-items: flex-start; color: var(--text-secondary); font-size: var(--fs-base); line-height: 1.35; }
  li :global(svg) { color: var(--acid-text); flex: none; margin-top: .1rem; }
  .plan .btn { width: 100%; }
  .trial-row { display: flex; justify-content: center; gap: .5rem; align-items: center; margin-top: 1.2rem; font-size: var(--fs-base); color: #7f7d76; flex-wrap: wrap; }
  .trial-row button { display: inline-flex; align-items: center; gap: .3rem; background: none; border: 0; color: var(--acid-text); font-size: var(--fs-base); }
  .fine { margin: 1.1rem 0 0; color: var(--text-faint); font-size: var(--fs-sm); line-height: 1.5; text-align: center; }
  @media (max-width: 700px) { .plans { grid-template-columns: 1fr; } ul { min-height: 0; } .modal { border-radius: var(--r-lg); } }
</style>
