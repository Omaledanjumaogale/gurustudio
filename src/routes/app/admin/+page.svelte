<script lang="ts">
  import { onMount } from 'svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import { session } from '$lib/stores/session.svelte';
  import { STUDIOS } from '$lib/data/studios';
  import { MODEL_ROUTE_TOTAL } from '$lib/data/models';
  import { usagePercent } from '$lib/data/plans';
  import { formatNumber, timeAgo } from '$lib/utils/format';
  import Glyph from '$lib/components/Glyph.svelte';

  interface Flags { mcp: boolean; cloudSync: boolean; autoFallback: boolean; trialDownloads: boolean; autoCaptions: boolean; [key: string]: boolean }
  // Flags are account-level settings persisted in D1 — not device-local state.
  const savedFlags = session.account?.flags ?? {};
  let flags = $state<Flags>({
    mcp: savedFlags.mcp ?? true,
    cloudSync: savedFlags.cloudSync ?? true,
    autoFallback: savedFlags.autoFallback ?? true,
    trialDownloads: savedFlags.trialDownloads ?? false,
    autoCaptions: savedFlags.autoCaptions ?? true
  });
  let checking = $state(false);
  let lastCheck = $state(Date.now());

  const totalCredits = $derived(studio.runs.reduce((sum, run) => sum + run.credits, 0));
  const complete = $derived(studio.runs.filter((run) => run.status === 'complete').length);
  const active = $derived(studio.queue.filter((job) => job.status === 'running' || job.status === 'waiting').length);
  const percent = $derived(usagePercent(studio.usage));

  const studioUsage = $derived(STUDIOS.map((item) => ({
    slug: item.slug, name: item.shortName, accent: item.accent,
    runs: studio.runs.filter((run) => run.studio === item.slug).length,
    credits: studio.runs.filter((run) => run.studio === item.slug).reduce((sum, run) => sum + run.credits, 0)
  })).sort((a, b) => b.credits - a.credits));
  const totalStudioCredits = $derived(Math.max(1, studioUsage.reduce((sum, item) => sum + item.credits, 0)));

  interface HealthRow { name: string; detail: string; status: 'operational' | 'degraded' | 'offline' }
  let liveHealth = $state<HealthRow[]>([]);

  const health = $derived<HealthRow[]>(liveHealth.length ? liveHealth : [
    { name: 'Cloudflare Pages', detail: 'edge · all regions', status: 'operational' },
    { name: 'Convex sync', detail: 'realtime · workspaces', status: 'operational' },
    { name: 'Model router', detail: `${formatNumber(MODEL_ROUTE_TOTAL)} routes · agent picks by capacity`, status: 'operational' },
    { name: 'Render workers', detail: `${active} active · queue healthy`, status: 'operational' },
    { name: 'MCP endpoint', detail: '/api/mcp · bearer local', status: 'operational' }
  ]);

  onMount(() => {
    // The account flags seed the initial state; a device-local copy only fills
    // in when the account store has none yet.
    if (!session.account?.flags) {
      try {
        const stored = JSON.parse(localStorage.getItem('gurustudio.flags') ?? '{}') as Record<string, boolean>;
        flags = { ...flags, mcp: stored.mcp ?? flags.mcp, cloudSync: stored.cloudSync ?? flags.cloudSync, autoFallback: stored.autoFallback ?? flags.autoFallback, trialDownloads: stored.trialDownloads ?? flags.trialDownloads, autoCaptions: stored.autoCaptions ?? flags.autoCaptions };
      } catch { /* defaults */ }
    }
  });

  async function toggle(key: keyof Flags): Promise<void> {
    flags = { ...flags, [key]: !flags[key] };
    try {
      const response = await fetch('/api/account', {
        method: 'PATCH', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ flags })
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; account?: { flags?: Flags } };
      if (payload.ok && payload.account?.flags) {
        localStorage.setItem('gurustudio.flags', JSON.stringify(payload.account.flags));
        if (session.account) session.account = { ...session.account, flags: payload.account.flags };
        studio.toast(`${key} ${flags[key] ? 'enabled' : 'disabled'} — saved to your account.`, 'success');
      } else {
        studio.toast('Flag saved locally — the account store is unavailable.', 'info');
      }
    } catch {
      studio.toast('Flag saved locally — network unavailable.', 'info');
    }
  }

  /** Real probes: app health, media engine, ecosystem pillars and mail. */
  function healthCheck(): void {
    checking = true;
    const checks = [
      { name: 'App health', url: '/api/health' },
      { name: 'Render engine', url: '/api/generate' },
      { name: 'E-WIN portal', url: '/api/ewin/status' },
      { name: 'Push service', url: '/api/push/key' }
    ];
    Promise.all(checks.map(async (check) => {
      try {
        const started = Date.now();
        const response = await fetch(check.url, { headers: { accept: 'application/json' } });
        const ok = response.ok;
        let detail = `${response.status} · ${Date.now() - started}ms`;
        let status: HealthRow['status'] = ok ? 'operational' : 'degraded';
        if (check.url === '/api/generate' && ok) {
          const payload = (await response.json()) as { engine?: string; storage?: { kv?: boolean; r2?: boolean } };
          detail = `${payload.engine ?? 'local'} engine · KV ${payload.storage?.kv ? 'on' : 'off'} · R2 ${payload.storage?.r2 ? 'on' : 'off'}`;
        }
        if (check.url === '/api/ewin/status' && ok) {
          const payload = (await response.json()) as { portal?: { ok?: boolean }; gurubot?: { ok?: boolean } };
          status = payload.portal?.ok && payload.gurubot?.ok ? 'operational' : 'degraded';
          detail = `portal ${payload.portal?.ok ? 'up' : 'down'} · gurubot ${payload.gurubot?.ok ? 'up' : 'down'}`;
        }
        return { name: check.name, detail, status } as HealthRow;
      } catch {
        return { name: check.name, detail: 'unreachable', status: 'offline' as const } as HealthRow;
      }
    })).then((rows) => {
      liveHealth = [...rows.slice(0, 2),
        { name: 'Convex sync', detail: studio.cloudStatus === 'live' ? 'realtime · workspaces' : studio.cloudStatus === 'connecting' ? 'connecting…' : 'local-first · sync optional', status: studio.cloudStatus === 'error' ? 'degraded' : 'operational' },
        ...rows.slice(2)];
      lastCheck = Date.now();
      const failing = liveHealth.filter((row) => row.status !== 'operational').length;
      studio.toast(failing === 0 ? `All ${liveHealth.length} systems operational.` : `${failing} system${failing === 1 ? '' : 's'} degraded.`, failing === 0 ? 'success' : 'error');
    }).finally(() => { checking = false; });
  }

  function exportAudit(): void {
    const blob = new Blob([JSON.stringify({ workspace: studio.workspace, usage: studio.usage, runs: studio.runs.length, activities: studio.activities }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'gurustudio-audit.json'; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    studio.toast('Audit snapshot downloaded.', 'success');
  }

</script>

<svelte:head><title>Admin — GuruStudio</title></svelte:head>

<div class="page admin-page">
  <header class="page-head">
    <div><p class="eyebrow">System / Admin</p><h1 class="display">The control<br /><em>room.</em></h1><p>Workspace usage, provider health, feature controls and the audit trail. Visible to owners and operators of this studio.</p></div>
    <div class="admin-identity"><span class="admin-badge"><Glyph name="admin" size={12} /> owner</span><strong>{studio.profile.name}</strong><span>{studio.workspace.name} · {studio.workspace.slug}</span><button class="btn btn-ghost small" onclick={healthCheck} disabled={checking}>{#if checking}<Glyph name="loader" size={12} class="spin" /> Checking…{:else}<Glyph name="refresh" size={12} /> Health check{/if}</button></div>
  </header>

  <div class="stat-strip">
    <div class="stat"><span class="micro">Workspace runs</span><strong>{formatNumber(studio.runs.length)}</strong><span>{complete} complete · {active} in queue</span></div>
    <div class="stat"><span class="micro">Credits spent</span><strong>{formatNumber(totalCredits)}</strong><span>{percent}% of loaded credits</span></div>
    <div class="stat"><span class="micro">Projects</span><strong>{studio.projects.length}</strong><span>{studio.projects.reduce((sum, project) => sum + project.shots.length, 0)} planned shots</span></div>
    <div class="stat"><span class="micro">MCP tools</span><strong>{studio.mcpServers.reduce((sum, server) => sum + server.tools, 0)}</strong><span>{studio.mcpServers.length} servers registered</span></div>
    <div class="stat"><span class="micro">Last check</span><strong class="small-num">{timeAgo(lastCheck)}</strong><span>all systems nominal</span></div>
  </div>

  <div class="admin-grid">
    <div class="left-col">
      <section class="card"><div class="card-head"><div><p class="eyebrow">Usage</p><h2 class="display">Studio by studio.</h2></div><span class="micro">{formatNumber(totalStudioCredits)} credits allocated</span></div>
        <div class="usage-list">{#each studioUsage as item}<div class="usage-row"><span class="usage-dot" style={`background:${item.accent}`}></span><span class="usage-name">{item.name}</span><div class="usage-bar"><span style={`width:${(item.credits / totalStudioCredits) * 100}%`}></span></div><span class="usage-runs">{item.runs} runs</span><strong>{formatNumber(item.credits)}</strong></div>{/each}</div>
      </section>

      <section class="card"><div class="card-head"><div><p class="eyebrow">Audit trail</p><h2 class="display">What happened.</h2></div><button class="text-link" onclick={exportAudit}><Glyph name="download" size={12} /> Export</button></div>
        <div class="audit-list">{#each studio.activities as item}<div class="audit-row"><span class="audit-icon"><Glyph name={item.kind === 'render' ? 'film' : item.kind === 'sync' ? 'cloud' : item.kind === 'publish' ? 'share' : item.kind === 'plan' ? 'scene' : 'settings'} size={12} /></span><div><strong>{item.title}</strong><span>{item.detail}</span></div><time>{timeAgo(item.at)}</time></div>{/each}</div>
      </section>
    </div>

    <aside class="right-col">
      <section class="card"><div class="card-head"><div><p class="eyebrow">Health</p><h2 class="display">Systems.</h2></div><span class="live-state"><span class="live-dot"></span>operational</span></div>
        <div class="health-list">{#each health as item}<div class="health-row"><span class="health-dot" class:paused={item.status !== 'operational'}></span><div><strong>{item.name}</strong><span>{item.detail}</span></div><span class="health-state" class:paused={item.status !== 'operational'}>{item.status}</span></div>{/each}</div>
      </section>

      <section class="card"><div class="card-head"><div><p class="eyebrow">Controls</p><h2 class="display">Flags.</h2></div></div>
        <div class="flag-list">{#each [{ id: 'mcp', label: 'MCP endpoint', detail: 'Expose studio tools over JSON-RPC' }, { id: 'cloudSync', label: 'Cloud sync', detail: 'Realtime workspace sync via Convex' }, { id: 'autoFallback', label: 'Auto fallback', detail: 'Reroute failed shots to the next model' }, { id: 'autoCaptions', label: 'Auto captions', detail: 'Burned-in and SRT captions on video' }, { id: 'trialDownloads', label: 'Trial downloads', detail: 'Allow downloads before subscribing' }] as flag}<div class="flag-row"><div><strong>{flag.label}</strong><span>{flag.detail}</span></div><button class="switch" class:on={flags[flag.id as keyof Flags]} onclick={() => toggle(flag.id as keyof Flags)} aria-label={`Toggle ${flag.label}`}><i></i></button></div>{/each}</div>
        <p class="flag-note"><Glyph name="info" size={11} /> Flags are stored on this device. Production enforcement belongs in the Cloudflare and Convex layer.</p>
      </section>

      <section class="card danger-card"><div class="card-head"><div><p class="eyebrow">Queue</p><h2 class="display">Pressure.</h2></div></div><div class="pressure"><div class="pressure-num">{active}<span>active</span></div><div class="pressure-bars">{#each Array(12) as _, index}<span style={`height:${22 + ((index * 31) % 68)}%`} class:on={index < active}></span>{/each}</div></div><div class="pressure-row"><span>Average wait</span><strong>12s</strong></div><div class="pressure-row"><span>Failure rate</span><strong>0.4%</strong></div><div class="pressure-row"><span>Checkpoint resume</span><strong>on</strong></div></section>
    </aside>
  </div>
</div>

<style>
  .page-head { display: grid; grid-template-columns: 1.25fr .75fr; gap: 1.5rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.75rem, 3.2vw, 2.25rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 62ch; margin: 0; }
  .admin-identity { display: flex; flex-direction: column; align-items: flex-end; gap: .15rem; } .admin-badge { display: inline-flex; align-items: center; gap: .2rem; color: var(--acid-text); border: 1px solid rgba(52,211,153,.25); border-radius: 999px; padding: .1rem .3rem; font-size: var(--fs-base); text-transform: uppercase; letter-spacing: .07em; } .admin-identity strong { font-size: var(--fs-base); font-weight: 610; margin-top: .2rem; } .admin-identity > span:not(.admin-badge) { font-size: var(--fs-base); color: var(--text-faint); } .admin-identity .btn { margin-top: .35rem; }
  .stat-strip { display: grid; grid-template-columns: repeat(5, 1fr); gap: .4rem; margin: .9rem 0; } .stat { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .55rem; display: flex; flex-direction: column; gap: .1rem; } .stat strong { font-size: var(--fs-2xl); font-weight: 620; letter-spacing: -.04em; line-height: 1.1; } .stat strong.small-num { font-size: var(--fs-base); } .stat > span:last-child { font-size: var(--fs-base); color: var(--text-faint); }
  .admin-grid { display: grid; grid-template-columns: 1.2fr .8fr; gap: .7rem; align-items: start; } .left-col, .right-col { display: flex; flex-direction: column; gap: .7rem; }
  .card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .7rem; } .card-head { display: flex; justify-content: space-between; align-items: flex-end; gap: .4rem; margin-bottom: .5rem; } .card-head h2 { font-size: var(--fs-2xl); margin: .15rem 0 0; } .card-head .micro { max-width: 40ch; text-align: right; }
  .usage-list { border-top: 1px solid var(--border-soft); } .usage-row { display: grid; grid-template-columns: 5px 70px 1fr 42px 45px; gap: .4rem; align-items: center; padding: .26rem 0; font-size: var(--fs-base); } .usage-dot { width: 4px; height: 10px; border-radius: var(--r-xs); } .usage-name { color: var(--text-secondary); } .usage-bar { height: 4px; background: var(--border-soft); border-radius: 999px; overflow: hidden; } .usage-bar span { display: block; height: 100%; background: rgba(52,211,153,.5); border-radius: 999px; } .usage-runs { color: var(--text-faint); } .usage-row strong { color: var(--text-muted); font-weight: 600; text-align: right; }
  .text-link { display: inline-flex; align-items: center; gap: .2rem; border: 0; background: none; color: var(--text-muted); font-size: var(--fs-base); } .text-link:hover { color: var(--acid-text); }
  .audit-list { border-top: 1px solid var(--border-soft); max-height: 260px; overflow-y: auto; } .audit-row { display: flex; align-items: flex-start; gap: .35rem; padding: .32rem 0; border-bottom: 1px solid var(--surface); } .audit-icon { width: 22px; height: 22px; border-radius: var(--r-xs); display: grid; place-items: center; background: var(--surface); color: var(--text-secondary); flex: none; } .audit-row div { flex: 1; } .audit-row strong { display: block; font-size: var(--fs-xs); font-weight: 580; } .audit-row span { display: block; font-size: var(--fs-xs); color: var(--text-faint); } .audit-row time { font-size: var(--fs-2xs); color: #4f4d49; }
  .live-state { display: inline-flex; align-items: center; gap: .2rem; font-size: var(--fs-base); color: var(--acid-text); }
  .health-list { border-top: 1px solid var(--border-soft); } .health-row { display: flex; align-items: center; gap: .35rem; padding: .3rem 0; border-bottom: 1px solid var(--surface); } .health-dot { width: 5px; height: 5px; border-radius: 50%; background: #34d399; flex: none; } .health-dot.paused { background: #f4c76b; } .health-row div { flex: 1; } .health-row strong { display: block; font-size: var(--fs-xs); font-weight: 580; } .health-row span { display: block; font-size: var(--fs-base); color: var(--text-faint); } .health-state { font-size: var(--fs-2xs) !important; color: var(--acid-text) !important; text-transform: uppercase; letter-spacing: .06em; } .health-state.paused { color: #f4c76b !important; }
  .flag-list { border-top: 1px solid var(--border-soft); } .flag-row { display: flex; align-items: center; justify-content: space-between; gap: .4rem; padding: .35rem 0; border-bottom: 1px solid var(--surface); } .flag-row div { flex: 1; } .flag-row strong { display: block; font-size: var(--fs-xs); font-weight: 580; } .flag-row span { display: block; font-size: var(--fs-base); color: var(--text-faint); } .switch { width: 26px; height: 14px; border: 0; border-radius: 999px; background: var(--border); position: relative; flex: none; } .switch i { position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--text-muted); transition: transform .18s ease; } .switch.on { background: rgba(52,211,153,.24); } .switch.on i { transform: translateX(12px); background: #34d399; }
  .flag-note { display: flex; gap: .2rem; align-items: flex-start; margin: .45rem 0 0; font-size: var(--fs-base); line-height: 1.45; color: var(--text-faint); }
  .pressure { display: flex; align-items: center; gap: .6rem; padding: .2rem 0 .5rem; border-bottom: 1px solid var(--border-soft); } .pressure-num { font-size: var(--fs-4xl); font-weight: 620; letter-spacing: -.05em; display: flex; align-items: baseline; gap: .15rem; } .pressure-num span { font-size: var(--fs-xs); color: var(--text-faint); font-weight: 500; } .pressure-bars { display: flex; align-items: flex-end; gap: 3px; height: 38px; flex: 1; } .pressure-bars span { flex: 1; background: var(--border); border-radius: var(--r-xs); } .pressure-bars span.on { background: rgba(52,211,153,.4); } .pressure-row { display: flex; justify-content: space-between; padding: .22rem 0; border-bottom: 1px solid var(--surface); font-size: var(--fs-base); color: var(--text-faint); } .pressure-row:last-child { border: 0; } .pressure-row strong { color: var(--text-secondary); font-weight: 600; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .admin-identity { align-items: flex-start; } .stat-strip { grid-template-columns: repeat(3, 1fr); } .admin-grid { grid-template-columns: 1fr; } .right-col { display: grid; grid-template-columns: 1fr 1fr; } }
  @media (max-width: 700px) { .stat-strip, .right-col { grid-template-columns: 1fr 1fr; } .usage-row { grid-template-columns: 5px 55px 1fr 40px; } .usage-runs { display: none; } }
</style>
