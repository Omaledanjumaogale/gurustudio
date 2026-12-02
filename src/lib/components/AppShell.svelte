<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { studio } from '$lib/stores/studio.svelte';
  import { session } from '$lib/stores/session.svelte';
  import { WORKSPACE_NAV, SYSTEM_NAV, STUDIO_NAV } from '$lib/data/nav';
  import { STUDIOS } from '$lib/data/studios';
  import { formatNumber } from '$lib/utils/format';
  import AppRail from './AppRail.svelte';
  import MobileDock from './MobileDock.svelte';
  import CommandPalette from './CommandPalette.svelte';
  import UpgradeModal from './UpgradeModal.svelte';
  import Toasts from './Toasts.svelte';
  import InstallPrompt from './InstallPrompt.svelte';
  import Glyph from './Glyph.svelte';
  import Logo from './Logo.svelte';
  import Avatar from './Avatar.svelte';

  let { children } = $props();
  let menuOpen = $state(false);

  const path = $derived($page.url.pathname);
  const isAdminArea = $derived(path === '/app/admin');
  const isSuperAdmin = $derived(session.account?.role === 'superadmin');
  const currentStudio = $derived(STUDIOS.find((item) => path === `/app/studio/${item.slug}`));
  const title = $derived(
    currentStudio ? currentStudio.name :
    path === '/app' ? 'Overview' :
    path.startsWith('/app/projects/') ? 'Project' :
    path === '/app/projects' ? 'Projects' :
    path === '/app/gallery' ? 'Gallery' :
    path === '/app/queue' ? 'Render queue' :
    path === '/app/models' ? 'Model catalog' :
    path === '/app/mcp' ? 'MCP control room' :
    path === '/app/billing' ? 'Plan & billing' :
    path === '/app/settings' ? 'Settings' :
    path === '/app/admin' ? 'Admin' : 'Studio'
  );

  onMount(() => {
    studio.hydrate();
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        studio.commandOpen = !studio.commandOpen;
      }
      if (event.key === 'Escape') menuOpen = false;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function go(href: string): void {
    menuOpen = false;
    void goto(href);
  }
</script>

<div class="shell">
  <AppRail />
  <div class="main">
    <header class="topbar">
      <div class="topbar-left">
        <button class="menu-btn" onclick={() => menuOpen = true} aria-label="Open menu"><Glyph name="menu" size={19} /></button>
        <div class="mobile-logo"><Logo href="/app" compact /></div>
        <div class="crumb"><span>Workspace</span><Glyph name="chevronRight" size={12} /><strong>{title}</strong></div>
      </div>
      <div class="topbar-right">
        <button class="search-trigger" onclick={() => studio.commandOpen = true}>
          <Glyph name="search" size={15} /><span>Search or jump to…</span><kbd>⌘K</kbd>
        </button>
        <span class="sync" class:live={studio.cloudStatus === 'live'} title={studio.cloudStatus === 'live' ? 'Cloud sync live' : 'Local-first workspace'}>
          <Glyph name={studio.cloudStatus === 'live' ? 'cloud' : studio.cloudStatus === 'error' ? 'cloudOff' : 'drive'} size={14} />
          <span>{studio.cloudStatus === 'live' ? 'Synced' : 'Local'}</span>
        </span>
        <a class="credits" href="/app/billing"><Glyph name="zap" size={13} /><span class="tabular">{formatNumber(Math.max(0, studio.usage.weeklyCredits - studio.usage.creditsUsed))}</span><em>credits</em></a>
        {#if isSuperAdmin}
          <a class="console-toggle" href={isAdminArea ? '/app' : '/app/admin'} title={isAdminArea ? 'Switch to the user dashboard' : 'Switch to the admin console'}>
            <Glyph name={isAdminArea ? 'dashboard' : 'admin'} size={14} />
            <span>{isAdminArea ? 'Dashboard' : 'Admin'}</span>
          </a>
        {/if}
        <button class="icon-btn bell" aria-label="Notifications" onclick={() => studio.toast('No new alerts. The queue is healthy.', 'info')}><Glyph name="bell" size={16} /><i></i></button>
        <button class="avatar-btn" onclick={() => void goto('/app/settings')} aria-label="Open profile settings"><Avatar name={studio.profile.name} seed={studio.profile.avatarSeed} size={32} ring /></button>
      </div>
    </header>

    <main class="content">
      {@render children()}
    </main>
  </div>
  <MobileDock onmenu={() => menuOpen = true} />
</div>

{#if menuOpen}
  <div class="drawer-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) menuOpen = false; }}>
    <aside class="drawer" aria-label="Mobile menu">
      <div class="drawer-head"><Logo href="/app" /><button class="icon-btn" onclick={() => menuOpen = false} aria-label="Close menu"><Glyph name="close" size={18} /></button></div>
      <div class="drawer-user"><Avatar name={studio.profile.name} seed={studio.profile.avatarSeed} size={40} /><div><strong>{studio.profile.name}</strong><span>{studio.workspace.name}</span></div><a href="/app/billing" class="chip chip-acid">{studio.usage.plan}</a></div>
      <div class="drawer-scroll">
        <p class="micro">Workspace</p>
        <div class="drawer-links">
          {#each [...WORKSPACE_NAV, ...SYSTEM_NAV] as item}
            <button onclick={() => go(item.href)} class:active={path === item.href}><Glyph name={item.glyph} size={17} />{item.label}</button>
          {/each}
        </div>
        <p class="micro drawer-label">Studios</p>
        <div class="drawer-studios">
          {#each STUDIO_NAV as item}
            <button onclick={() => go(item.href)} style={`--accent:${item.accent}`}><span><Glyph name={item.glyph} size={16} /></span>{item.label}</button>
          {/each}
        </div>
      </div>
      <div class="drawer-foot"><a href="/app/studio/cinema" class="btn btn-acid"><Glyph name="plus" size={16} /> New film</a></div>
    </aside>
  </div>
{/if}

<CommandPalette />
<UpgradeModal />
<Toasts />
<InstallPrompt />

<style>
  .shell { display: flex; min-height: 100dvh; background: #08080a; }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .topbar { position: sticky; top: 0; z-index: 25; height: 62px; padding: 0 clamp(1rem, 2.6vw, 1.8rem); display: flex; align-items: center; justify-content: space-between; gap: 1rem; border-bottom: 1px solid rgba(255,255,255,.075); background: rgba(8,8,10,.78); backdrop-filter: blur(20px) saturate(130%); }
  .topbar-left { display: flex; align-items: center; gap: .75rem; min-width: 0; }
  .menu-btn, .mobile-logo { display: none; }
  .crumb { display: flex; align-items: center; gap: .4rem; font-size: .7rem; color: #6f6d67; min-width: 0; }
  .crumb strong { color: #dedbd3; font-weight: 520; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .topbar-right { display: flex; align-items: center; gap: .55rem; }
  .search-trigger { display: flex; align-items: center; gap: .45rem; height: 33px; padding: 0 .65rem; border: 1px solid rgba(255,255,255,.08); border-radius: 7px; background: rgba(255,255,255,.025); color: #77756f; font-size: .68rem; }
  .search-trigger:hover { background: rgba(255,255,255,.045); color: #b8b5ad; }
  .search-trigger kbd { margin-left: .9rem; font-size: .56rem; border: 1px solid rgba(255,255,255,.1); border-radius: 3px; padding: .1rem .25rem; }
  .sync { display: inline-flex; align-items: center; gap: .3rem; font-size: .6rem; color: #77756f; padding: 0 .35rem; }
  .sync.live { color: #d7ff48; }
  .credits { display: inline-flex; align-items: center; gap: .3rem; height: 31px; padding: 0 .6rem; border-radius: 999px; border: 1px solid rgba(215,255,72,.18); background: rgba(215,255,72,.055); color: #d7ff48; font-size: .68rem; }
  .credits em { font-style: normal; font-size: .56rem; color: #8d9a5a; }
  .console-toggle { display: inline-flex; align-items: center; gap: .32rem; height: 31px; padding: 0 .65rem; border-radius: 999px; border: 1px solid rgba(140,120,255,.35); background: linear-gradient(135deg, rgba(140,120,255,.14), rgba(80,60,200,.08)); color: #b8a1ff; font-size: .66rem; font-weight: 600; letter-spacing: .02em; transition: box-shadow .18s ease, transform .12s ease; }
  .console-toggle:hover { box-shadow: 0 0 16px rgba(140,120,255,.4); }
  .console-toggle:active { transform: scale(.96); }
  .bell { position: relative; width: 33px; height: 33px; }
  .bell i { position: absolute; top: 8px; right: 8px; width: 5px; height: 5px; border-radius: 50%; background: #ff6a3d; }
  .avatar-btn { border: 0; background: none; padding: 0; border-radius: 50%; }
  .content { flex: 1; min-width: 0; padding-bottom: 2rem; }
  .drawer-backdrop { position: fixed; inset: 0; z-index: 80; background: rgba(3,3,5,.66); backdrop-filter: blur(5px); display: flex; justify-content: flex-start; }
  .drawer { width: min(340px, 88vw); height: 100dvh; background: #0c0c0f; border-right: 1px solid rgba(255,255,255,.1); display: flex; flex-direction: column; animation: slide-in .22s ease both; }
  @keyframes slide-in { from { transform: translateX(-100%); } to { transform: translateX(0); } }
  .drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 1.1rem 1rem .8rem; }
  .drawer-user { display: flex; align-items: center; gap: .6rem; margin: 0 1rem 1rem; padding: .7rem; border: 1px solid rgba(255,255,255,.08); border-radius: 10px; }
  .drawer-user div { display: flex; flex-direction: column; gap: .15rem; flex: 1; min-width: 0; }
  .drawer-user strong { font-size: .76rem; }
  .drawer-user span { font-size: .63rem; color: #7d7b74; }
  .drawer-user a { text-transform: uppercase; font-size: .55rem; }
  .drawer-scroll { flex: 1; overflow-y: auto; padding: 0 1rem; }
  .drawer-scroll .micro { margin: .4rem .4rem .5rem; }
  .drawer-links { display: flex; flex-direction: column; gap: 1px; }
  .drawer-links button { display: flex; align-items: center; gap: .6rem; min-height: 38px; padding: 0 .55rem; border: 0; border-radius: 7px; background: none; color: #a19f98; font-size: .78rem; text-align: left; }
  .drawer-links button.active, .drawer-links button:hover { background: rgba(255,255,255,.05); color: #f4f0e7; }
  .drawer-label { margin-top: 1.2rem !important; }
  .drawer-studios { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; }
  .drawer-studios button { display: flex; align-items: center; gap: .4rem; padding: .4rem; border: 0; border-radius: 6px; background: none; color: #8f8d86; font-size: .68rem; text-align: left; }
  .drawer-studios button:hover { background: rgba(255,255,255,.05); color: #f4f0e7; }
  .drawer-studios span { color: var(--accent); display: grid; place-items: center; width: 20px; }
  .drawer-foot { padding: .8rem 1rem calc(1rem + var(--safe-bottom)); border-top: 1px solid rgba(255,255,255,.07); }
  .drawer-foot .btn { width: 100%; }
  @media (max-width: 900px) {
    .topbar { height: 56px; }
    .menu-btn, .mobile-logo { display: grid; place-items: center; }
    .menu-btn { width: 32px; height: 32px; border: 0; background: none; color: #b5b2aa; padding: 0; }
    .mobile-logo { display: block; }
    .crumb { display: none; }
    .search-trigger { width: 33px; padding: 0; justify-content: center; }
    .search-trigger span, .search-trigger kbd, .sync span { display: none; }
    .credits em { display: none; }
    .credits { padding: 0 .45rem; }
    .bell { display: none; }
    .content { padding-bottom: calc(80px + var(--safe-bottom)); }
  }
  @media (max-width: 420px) { .avatar-btn { display: none; } .search-trigger { border-color: transparent; background: none; } }
</style>
