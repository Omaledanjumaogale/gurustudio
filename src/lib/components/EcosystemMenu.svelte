<script lang="ts">
  /**
   * E-WIN ecosystem launcher.
   *
   * GuruStudio is one product in the E-WIN Project platform, so the shell has
   * to expose the two pillars it actually depends on — the central hub
   * (identity, wallet, referrals) and GuruBot (the AI workforce OS that picks
   * up the briefs this studio produces). Status comes from the real
   * /api/ewin/status probe, never from a hardcoded "operational" string.
   */
  import { onMount } from 'svelte';
  import Glyph from './Glyph.svelte';

  interface Health { name?: string; url?: string; ok?: boolean; status?: number; latencyMs?: number }
  interface AppEntry { slug: string; name: string; url: string; role: string }
  interface Payload {
    ok?: boolean;
    portal?: Health;
    gurubot?: Health & { service?: { status?: string; providers?: { configured: number; total: number } } };
    apps?: AppEntry[];
  }

  let open = $state(false);
  let root = $state<HTMLDivElement | null>(null);
  let data = $state<Payload | null>(null);
  let loading = $state(true);
  let failed = $state(false);

  const portal = $derived(data?.portal);
  const gurubot = $derived(data?.gurubot);
  // The hub and GuruBot have dedicated pillar rows above; only show the rest.
  const EXCLUDED = new Set(['ewin', 'gurubot', 'gurustudio']);
  const apps = $derived((data?.apps ?? []).filter((app) => !EXCLUDED.has(app.slug)));

  async function load(): Promise<void> {
    loading = true;
    failed = false;
    try {
      const response = await fetch('/api/ewin/status', { headers: { accept: 'application/json' } });
      if (!response.ok) throw new Error(String(response.status));
      data = (await response.json()) as Payload;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    void load();
    const onDown = (event: MouseEvent) => {
      if (open && root && !root.contains(event.target as Node)) open = false;
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') open = false; };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  });

  function toggle(): void {
    open = !open;
    if (open && !data) void load();
  }

  function ms(value?: number): string {
    return typeof value === 'number' ? value + 'ms' : '—';
  }
</script>

<div class="eco" bind:this={root}>
  <button class="eco-btn" onclick={toggle} aria-expanded={open} aria-haspopup="dialog" title="E-WIN ecosystem">
    <span class="dots" aria-hidden="true">
      <i class:up={portal?.ok} class:down={!loading && !portal?.ok}></i>
      <i class:up={gurubot?.ok} class:down={!loading && !gurubot?.ok}></i>
    </span>
    <span class="eco-label">Ecosystem</span>
    <Glyph name="chevronDown" size={13} />
  </button>

  {#if open}
    <div class="eco-panel" role="dialog" aria-label="E-WIN ecosystem">
      <div class="eco-head">
        <div>
          <p class="micro">E-WIN Project</p>
          <strong>{loading ? 'Checking pillars…' : failed ? 'Status unavailable' : portal?.ok && gurubot?.ok ? 'All pillars online' : 'Degraded'}</strong>
        </div>
        <button class="eco-refresh" onclick={() => void load()} aria-label="Refresh ecosystem status">
          <Glyph name={loading ? 'loader' : 'refresh'} size={13} class={loading ? 'spin' : ''} />
        </button>
      </div>

      <a class="eco-pillar" href={portal?.url ?? 'https://ewinproject.org'} target="_blank" rel="noopener">
        <span class="pillar-mark"><Glyph name="globe" size={15} /></span>
        <span class="pillar-copy">
          <strong>E-WIN Hub</strong>
          <em>Identity · wallet · referrals</em>
        </span>
        <span class="pillar-stat">
          <i class:up={portal?.ok} class:down={!portal?.ok}></i>{ms(portal?.latencyMs)}
        </span>
      </a>

      <a class="eco-pillar" href={gurubot?.url?.replace('/api/health', '') ?? 'https://gurubot.ewinproject.org'} target="_blank" rel="noopener">
        <span class="pillar-mark acid"><Glyph name="orbit" size={15} /></span>
        <span class="pillar-copy">
          <strong>GuruBot</strong>
          <em>
            {#if gurubot?.service?.providers}
              {gurubot.service.providers.configured}/{gurubot.service.providers.total} providers · {gurubot.service.status ?? 'unknown'}
            {:else}
              AI workforce OS
            {/if}
          </em>
        </span>
        <span class="pillar-stat">
          <i class:up={gurubot?.ok} class:down={!gurubot?.ok}></i>{ms(gurubot?.latencyMs)}
        </span>
      </a>

      {#if apps.length}
        <div class="eco-grid">
          {#each apps as app (app.slug)}
            <a href={app.url} target="_blank" rel="noopener" title={app.role}>{app.name}</a>
          {/each}
        </div>
      {/if}

      <p class="eco-foot">
        One identity, one wallet, one referral book across every E-WIN product.
      </p>
    </div>
  {/if}
</div>

<style>
  .eco { position: relative; }
  .eco-btn {
    display: inline-flex;
    align-items: center;
    gap: .4rem;
    height: 34px;
    padding: 0 .6rem;
    border: 1px solid var(--border);
    border-radius: var(--r-pill);
    background: var(--surface-soft);
    color: var(--text-secondary);
    font-size: var(--fs-xs);
    font-weight: 560;
    transition: background .2s ease, border-color .2s ease, color .2s ease;
  }
  .eco-btn:hover { background: var(--surface); color: var(--text-primary); border-color: var(--border-strong); }
  .dots { display: inline-flex; gap: 2px; }
  .dots i, .pillar-stat i { width: 6px; height: 6px; border-radius: 50%; background: var(--text-faint); }
  .dots i.up, .pillar-stat i.up { background: var(--color-acid); }
  .dots i.down, .pillar-stat i.down { background: var(--color-ember); }

  .eco-panel {
    position: absolute;
    top: calc(100% + .5rem);
    right: 0;
    width: 322px;
    z-index: 90;
    padding: .7rem;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    background: var(--surface-strong);
    box-shadow: var(--shadow-3);
    animation: eco-in .16s ease both;
  }
  @keyframes eco-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }

  .eco-head { display: flex; align-items: flex-start; justify-content: space-between; gap: .5rem; padding: .15rem .3rem .55rem; }
  .eco-head .micro { margin: 0 0 .18rem; }
  .eco-head strong { font-size: var(--fs-sm); font-weight: 600; color: var(--text-primary); }
  .eco-refresh {
    display: grid; place-items: center;
    width: 26px; height: 26px;
    border: 1px solid var(--border);
    border-radius: var(--r-xs);
    background: transparent;
    color: var(--text-muted);
  }
  .eco-refresh:hover { color: var(--text-primary); }

  .eco-pillar {
    display: flex;
    align-items: center;
    gap: .55rem;
    padding: .55rem .5rem;
    border-radius: var(--r-sm);
    transition: background .18s ease;
  }
  .eco-pillar:hover { background: var(--surface); }
  .pillar-mark {
    display: grid; place-items: center;
    width: 30px; height: 30px;
    flex: none;
    border-radius: var(--r-xs);
    background: var(--surface);
    color: var(--text-primary);
  }
  .pillar-mark.acid { background: rgba(52, 211, 153, .12); color: var(--acid-text); }
  .pillar-copy { display: flex; flex-direction: column; gap: .1rem; flex: 1; min-width: 0; }
  .pillar-copy strong { font-size: var(--fs-sm); font-weight: 600; color: var(--text-primary); }
  .pillar-copy em { font-style: normal; font-size: var(--fs-2xs); color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pillar-stat { display: inline-flex; align-items: center; gap: .3rem; font-size: var(--fs-2xs); color: var(--text-faint); font-variant-numeric: tabular-nums; }

  .eco-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .3rem; margin-top: .45rem; padding-top: .55rem; border-top: 1px solid var(--border-soft); }
  .eco-grid a {
    display: flex; align-items: center; justify-content: space-between;
    padding: .4rem .5rem;
    border: 1px solid var(--border-soft);
    border-radius: var(--r-xs);
    font-size: var(--fs-xs);
    color: var(--text-secondary);
    transition: border-color .18s ease, color .18s ease;
  }
  .eco-grid a:hover { color: var(--text-primary); border-color: var(--border-strong); }

  .eco-foot { margin: .6rem .3rem .1rem; font-size: var(--fs-2xs); line-height: 1.45; color: var(--text-faint); }

  @media (max-width: 1180px) { .eco-label { display: none; } }
  @media (max-width: 720px) { .eco-panel { width: min(88vw, 322px); right: -2.2rem; } }
</style>
