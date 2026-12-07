<script lang="ts">
  import { page } from '$app/stores';
  import { studio } from '$lib/stores/studio.svelte';
  import { WORKSPACE_NAV, SYSTEM_NAV, STUDIO_NAV } from '$lib/data/nav';
  import { formatNumber } from '$lib/utils/format';
  import Glyph from './Glyph.svelte';
  import Logo from './Logo.svelte';
  import Avatar from './Avatar.svelte';

  const path = $derived($page.url.pathname);
  const plan = $derived(studio.usage.plan);
  const percent = $derived(studio.usage.weeklyCredits ? Math.min(100, Math.round((studio.usage.creditsUsed / studio.usage.weeklyCredits) * 100)) : 0);
  const remaining = $derived(Math.max(0, studio.usage.weeklyCredits - studio.usage.creditsUsed));
</script>

<aside class="rail" aria-label="Workspace navigation">
  <div class="rail-head">
    <Logo href="/app" />
    <button class="workspace" onclick={() => studio.commandOpen = true} aria-label="Switch workspace or search">
      <span class="ws-mark">{studio.workspace.name.slice(0, 2).toUpperCase()}</span>
      <span class="ws-copy"><strong>{studio.workspace.name}</strong><span>{plan === 'enterprise' ? 'Enterprise' : plan === 'basic' ? 'Studio' : 'Trial'} · {studio.workspace.timezone.split('/')[1]?.replace('_', ' ')}</span></span>
      <Glyph name="chevronDown" size={14} />
    </button>
  </div>

  <div class="rail-actions">
    <a class="new-btn" href="/app/studio/cinema"><Glyph name="plus" size={16} /> New film</a>
    <button class="search-btn" onclick={() => studio.commandOpen = true} aria-label="Search everything">
      <Glyph name="search" size={15} /><span>Search</span><kbd>⌘K</kbd>
    </button>
  </div>

  <nav class="rail-scroll" aria-label="Primary">
    <p class="nav-label">Workspace</p>
    {#each WORKSPACE_NAV as item}
      <a href={item.href} class="nav-item" class:active={path === item.href || (item.href !== '/app' && path.startsWith(item.href))} aria-current={path === item.href ? 'page' : undefined}>
        <Glyph name={item.glyph} size={17} /><span>{item.label}</span>
        {#if item.label === 'Queue' && studio.queue.some((job) => job.status === 'running')}<span class="nav-live">{studio.queue.filter((job) => job.status === 'running').length}</span>{/if}
      </a>
    {/each}

    <p class="nav-label studio-label">Studios <span>{STUDIO_NAV.length}</span></p>
    <div class="studios">
      {#each STUDIO_NAV as item}
        <a href={item.href} class="studio-item" class:active={path === item.href} style={`--accent:${item.accent}`}>
          <span class="studio-glyph"><Glyph name={item.glyph} size={15} /></span>
          <span>{item.label}</span>
        </a>
      {/each}
    </div>

    <p class="nav-label studio-label">System</p>
    {#each SYSTEM_NAV as item}
      <a href={item.href} class="nav-item" class:active={path === item.href}>
        <Glyph name={item.glyph} size={17} /><span>{item.label}</span>
      </a>
    {/each}
  </nav>

  <div class="rail-foot">
    <div class="usage-card">
      <div class="usage-top">
        <span class="micro">Wallet</span>
        <span class="usage-plan">{plan === 'trial' ? 'Trial' : plan === 'basic' ? 'Studio' : 'Enterprise'}</span>
      </div>
      <p class="usage-number tabular">{formatNumber(remaining)} <span>credits left</span></p>
      <div class="progress-track"><span class="progress-fill" style={`width:${percent}%`}></span></div>
      <div class="usage-meta"><span>{studio.usage.dailyOutputs} outputs today</span><a href="/app/billing">{plan === 'trial' ? 'Load credits' : 'Top up'}</a></div>
    </div>
    <a class="profile" href="/app/settings">
      <Avatar name={studio.profile.name} seed={studio.profile.avatarSeed} size={34} />
      <span><strong>{studio.profile.name}</strong><span>{studio.profile.role}</span></span>
      <Glyph name="chevronRight" size={14} />
    </a>
  </div>
</aside>

<style>
  .rail { position: sticky; top: 0; height: 100dvh; width: 264px; flex: none; display: flex; flex-direction: column; border-right: 1px solid var(--border); background: var(--glass); z-index: 30; }
  .rail-head { padding: 1.35rem 1.15rem .9rem; }
  .workspace { margin-top: 1.15rem; display: flex; align-items: center; gap: .6rem; width: 100%; padding: .5rem; border-radius: var(--r-md); border: 1px solid var(--border); background: var(--surface); color: var(--text-primary); text-align: left; }
  .workspace:hover { background: var(--surface); border-color: var(--border); }
  .ws-mark { width: 30px; height: 30px; border-radius: var(--r-sm); background: linear-gradient(140deg, #34d399, #047857); color: #04120c; display: grid; place-items: center; font-size: var(--fs-base); font-weight: 760; flex: none; }
  .ws-copy { display: flex; flex-direction: column; gap: .18rem; min-width: 0; flex: 1; }
  .ws-copy strong { font-size: var(--fs-xs); font-weight: 640; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ws-copy span { font-size: var(--fs-sm); color: var(--text-secondary); text-transform: capitalize; }
  .rail-actions { padding: .3rem 1.15rem 1rem; display: flex; flex-direction: column; gap: .4rem; }
  .new-btn { display: flex; align-items: center; justify-content: center; gap: .45rem; min-height: 38px; border-radius: var(--r-sm); background: linear-gradient(135deg, #34d399, #059669); color: #04120c; font-size: var(--fs-xs); font-weight: 680; box-shadow: 0 6px 22px -8px rgba(16,185,129,.55); }
  .new-btn:hover { background: #5eead4; }
  .search-btn { display: flex; align-items: center; gap: .5rem; min-height: 34px; padding: 0 .6rem; border-radius: var(--r-sm); border: 1px solid transparent; background: transparent; color: var(--text-secondary); font-size: var(--fs-base); }
  .search-btn:hover { border-color: var(--border); background: var(--surface); color: var(--text-primary); }
  .search-btn span { flex: 1; text-align: left; }
  .search-btn kbd { font-size: var(--fs-xs); color: var(--text-faint); border: 1px solid var(--border); border-radius: var(--r-xs); padding: .15rem .25rem; }
  .rail-scroll { flex: 1; overflow-y: auto; padding: 0 1rem 1rem; }
  .nav-label { margin: .85rem .35rem .45rem; font-size: var(--fs-xs); letter-spacing: .16em; text-transform: uppercase; color: var(--text-faint); font-weight: 640; }
  .nav-label.studio-label { display: flex; gap: .35rem; align-items: center; margin-top: 1.2rem; }
  .nav-label.studio-label span { color: var(--text-secondary); font-weight: 500; letter-spacing: 0; }
  .nav-item { display: flex; align-items: center; gap: .65rem; min-height: 35px; padding: 0 .55rem; border-radius: var(--r-sm); color: var(--text-secondary); font-size: var(--fs-xs); font-weight: 600; }
  .nav-item:hover { color: var(--text-primary); background: var(--surface); }
  .nav-item.active { color: var(--text-primary); background: var(--border); box-shadow: inset 2px 0 #34d399; }
  .nav-item.active :global(svg) { color: var(--acid-text); }
  .nav-live { margin-left: auto; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px; background: rgba(52,211,153,.14); color: var(--acid-text); display: grid; place-items: center; font-size: var(--fs-xs); font-weight: 700; }
  .studios { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; }
  .studio-item { display: flex; align-items: center; gap: .42rem; padding: .38rem .4rem; border-radius: var(--r-sm); color: var(--text-muted); font-size: var(--fs-base); white-space: nowrap; }
  .studio-item:hover { background: var(--surface); color: var(--text-primary); }
  .studio-item.active { background: var(--border-soft); color: var(--text-primary); }
  .studio-item.active .studio-glyph, .studio-item:hover .studio-glyph { color: var(--accent); }
  .studio-glyph { display: grid; place-items: center; width: 19px; height: 19px; color: var(--text-muted); flex: none; }
  .rail-foot { padding: .8rem 1rem calc(.9rem + var(--safe-bottom)); border-top: 1px solid var(--border); }
  .usage-card { border: 1px solid var(--border); border-radius: var(--r-md); padding: .7rem .75rem; background: linear-gradient(140deg, rgba(52,211,153,.055), var(--surface-soft)); }
  .usage-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: .4rem; }
  .usage-plan { font-size: var(--fs-xs); letter-spacing: .1em; text-transform: uppercase; color: var(--acid-text); }
  .usage-number { font-size: var(--fs-md); font-weight: 660; margin: 0 0 .45rem; letter-spacing: -.03em; }
  .usage-number span { font-size: var(--fs-sm); font-weight: 500; color: var(--text-muted); letter-spacing: 0; }
  .usage-meta { display: flex; justify-content: space-between; margin-top: .45rem; font-size: var(--fs-sm); color: var(--text-faint); }
  .usage-meta a { color: var(--acid-text); }
  .profile { display: flex; align-items: center; gap: .55rem; margin-top: .7rem; padding: .4rem .2rem 0; }
  .profile > span:nth-child(2) { display: flex; flex-direction: column; gap: .1rem; flex: 1; min-width: 0; }
  .profile strong { font-size: var(--fs-base); font-weight: 620; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .profile span span { font-size: var(--fs-2xs); color: var(--text-muted); }
  .profile :global(svg) { color: var(--text-faint); }
  @media (max-width: 1100px) { .rail { width: 236px; } }
  @media (max-width: 900px) { .rail { display: none; } }
</style>
