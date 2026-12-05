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
  const isLight = $derived(session.account?.theme === 'light');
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
        <button class="icon-btn theme-btn" aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'} title={isLight ? 'Dark mode' : 'Light mode'} onclick={() => session.toggleTheme()}>
          <Glyph name={isLight ? 'moon' : 'sun'} size={16} />
        </button>
        <a class="home-link" href="/" title="Back to the homepage">
          <Glyph name="home" size={15} /><span>Home</span>
        </a>
        <button class="signout-btn" onclick={() => void session.logout()} title="Sign out and return to the homepage">
          <Glyph name="logout" size={15} /><span>Sign out</span>
        </button>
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
        <p class="micro drawer-label">Site</p>
        <div class="drawer-links">
          <button onclick={() => go('/')}><Glyph name="home" size={17} />Homepage</button>
          <button onclick={() => session.toggleTheme()}><Glyph name={isLight ? 'moon' : 'sun'} size={17} />{isLight ? 'Dark mode' : 'Light mode'}</button>
          <button class="drawer-signout" onclick={() => void session.logout()}><Glyph name="logout" size={17} />Sign out</button>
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
  .shell { display: flex; min-height: 100dvh; background: var(--color-ink); }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .topbar { position: sticky; top: 0; z-index: 25; height: 62px; padding: 0 clamp(1rem, 2.6vw, 1.8rem); display: flex; align-items: center; justify-content: space-between; gap: 1rem; border-bottom: 1px solid var(--border); background: var(--glass); backdrop-filter: blur(20px) saturate(130%); }
  .topbar-left { display: flex; align-items: center; gap: .75rem; min-width: 0; }
  .menu-btn, .mobile-logo { display: none; }
  .crumb { display: flex; align-items: center; gap: .4rem; font-size: .7rem; color: var(--text-faint); min-width: 0; }
  .crumb strong { color: var(--text-primary); font-weight: 580; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .topbar-right { display: flex; align-items: center; gap: .55rem; }
  .search-trigger { display: flex; align-items: center; gap: .45rem; height: 33px; padding: 0 .65rem; border: 1px solid var(--border); border-radius: 7px; background: var(--surface); color: var(--text-muted); font-size: .9rem; }
  .search-trigger:hover { background: var(--surface); color: var(--text-secondary); }
  .search-trigger kbd { margin-left: .9rem; font-size: .8rem; border: 1px solid var(--border); border-radius: 3px; padding: .1rem .25rem; }
  .sync { display: inline-flex; align-items: center; gap: .3rem; font-size: .6rem; color: var(--text-muted); padding: 0 .35rem; }
  .sync.live { color: var(--acid-text); }
  .credits { display: inline-flex; align-items: center; gap: .3rem; height: 31px; padding: 0 .6rem; border-radius: 999px; border: 1px solid rgba(215,255,72,.18); background: rgba(215,255,72,.055); color: var(--acid-text); font-size: .9rem; }
  .credits em { font-style: normal; font-size: .8rem; color: var(--text-faint); }
  .console-toggle { display: inline-flex; align-items: center; gap: .32rem; height: 31px; padding: 0 .65rem; border-radius: 999px; border: 1px solid rgba(140,120,255,.35); background: linear-gradient(135deg, rgba(140,120,255,.14), rgba(80,60,200,.08)); color: #9a7fff; font-size: .88rem; font-weight: 640; letter-spacing: .02em; transition: box-shadow .18s ease, transform .12s ease; }
  .console-toggle:hover { box-shadow: 0 0 16px rgba(140,120,255,.4); }
  .console-toggle:active { transform: scale(.96); }
  .bell { position: relative; width: 33px; height: 33px; }
  .bell i { position: absolute; top: 8px; right: 8px; width: 5px; height: 5px; border-radius: 50%; background: #ff6a3d; }
  .theme-btn { width: 33px; height: 33px; }
  .home-link, .signout-btn { display: inline-flex; align-items: center; gap: .35rem; height: 31px; padding: 0 .6rem; border-radius: 999px; border: 1px solid var(--border); background: none; color: var(--text-secondary); font-size: .88rem; font-weight: 610; cursor: pointer; white-space: nowrap; }
  .home-link:hover, .signout-btn:hover { color: var(--text-primary); border-color: var(--border-strong); background: var(--surface); }
  .signout-btn { color: #d0938a; border-color: rgba(255,106,61,.25); }
  .signout-btn:hover { color: #ff8471; border-color: rgba(255,106,61,.5); background: rgba(255,106,61,.08); }
  .drawer-signout { color: #d0938a !important; }
  .drawer-signout:hover { color: #ff8471 !important; background: rgba(255,106,61,.08) !important; }
  .avatar-btn { border: 0; background: none; padding: 0; border-radius: 50%; }
  .content { flex: 1; min-width: 0; padding-bottom: 2rem; }
  .drawer-backdrop { position: fixed; inset: 0; z-index: 80; background: var(--backdrop); backdrop-filter: blur(5px); display: flex; justify-content: flex-start; }
  .drawer { width: min(340px, 88vw); height: 100dvh; background: var(--color-ink-2); border-right: 1px solid var(--border); display: flex; flex-direction: column; animation: slide-in .22s ease both; }
  @keyframes slide-in { from { transform: translateX(-100%); } to { transform: translateX(0); } }
  .drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 1.1rem 1rem .8rem; }
  .drawer-user { display: flex; align-items: center; gap: .6rem; margin: 0 1rem 1rem; padding: .7rem; border: 1px solid var(--border); border-radius: 10px; }
  .drawer-user div { display: flex; flex-direction: column; gap: .15rem; flex: 1; min-width: 0; }
  .drawer-user strong { font-size: .76rem; }
  .drawer-user span { font-size: .86rem; color: var(--text-muted); }
  .drawer-user a { text-transform: uppercase; font-size: .79rem; }
  .drawer-scroll { flex: 1; overflow-y: auto; padding: 0 1rem; }
  .drawer-scroll .micro { margin: .4rem .4rem .5rem; }
  .drawer-links { display: flex; flex-direction: column; gap: 1px; }
  .drawer-links button { display: flex; align-items: center; gap: .6rem; min-height: 38px; padding: 0 .55rem; border: 0; border-radius: 7px; background: none; color: var(--text-secondary); font-size: .78rem; text-align: left; }
  .drawer-links button.active, .drawer-links button:hover { background: var(--surface); color: var(--text-primary); }
  .drawer-label { margin-top: 1.2rem !important; }
  .drawer-studios { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; }
  .drawer-studios button { display: flex; align-items: center; gap: .4rem; padding: .4rem; border: 0; border-radius: 6px; background: none; color: var(--text-muted); font-size: .9rem; text-align: left; }
  .drawer-studios button:hover { background: var(--surface); color: var(--text-primary); }
  .drawer-studios span { color: var(--accent); display: grid; place-items: center; width: 20px; }
  .drawer-foot { padding: .8rem 1rem calc(1rem + var(--safe-bottom)); border-top: 1px solid var(--border); }
  .drawer-foot .btn { width: 100%; }
  @media (max-width: 900px) {
    .topbar { height: 56px; }
    .menu-btn, .mobile-logo { display: grid; place-items: center; }
    .menu-btn { width: 32px; height: 32px; border: 0; background: none; color: var(--text-secondary); padding: 0; }
    .mobile-logo { display: block; }
    .crumb { display: none; }
    .search-trigger { width: 33px; padding: 0; justify-content: center; }
    .search-trigger span, .search-trigger kbd, .sync span { display: none; }
    .credits em { display: none; }
    .credits { padding: 0 .45rem; }
    .bell { display: none; }
    .home-link span, .signout-btn span { display: none; }
    .home-link, .signout-btn { width: 33px; padding: 0; justify-content: center; }
    .content { padding-bottom: calc(80px + var(--safe-bottom)); }
  }
  @media (max-width: 420px) { .avatar-btn { display: none; } .search-trigger { border-color: transparent; background: none; } }
</style>
