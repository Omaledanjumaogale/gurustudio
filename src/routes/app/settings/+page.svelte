<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { studio } from '$lib/stores/studio.svelte';
  import { pushState, pushSupported, enablePush, disablePush, resubscribeIfStored } from '$lib/push/push';
  import { formatDate, timeAgo } from '$lib/utils/format';
  import Avatar from '$lib/components/Avatar.svelte';
  import Glyph from '$lib/components/Glyph.svelte';

  type Tab = 'profile' | 'workspace' | 'sync' | 'providers' | 'privacy';
  interface Keys { openai: string; replicate: string; fal: string; ltx: string; elevenlabs: string; }

  const tabs: Array<{ id: Tab; label: string; glyph: string }> = [
    { id: 'profile', label: 'Profile', glyph: 'user' }, { id: 'workspace', label: 'Workspace', glyph: 'grid' },
    { id: 'sync', label: 'Sync & devices', glyph: 'cloud' }, { id: 'providers', label: 'Providers', glyph: 'key' },
    { id: 'privacy', label: 'Data & privacy', glyph: 'admin' }
  ];
  let tab = $state<Tab>('profile');
  let profileName = $state('');
  let email = $state('');
  let handle = $state('');
  let role = $state('');
  let workspaceName = $state('');
  let workspaceSlug = $state('');
  let timezone = $state('Africa/Lagos');
  let convexUrl = $state('');
  let syncing = $state(false);
  let keys = $state<Keys>({ openai: '', replicate: '', fal: '', ltx: '', elevenlabs: '' });
  let showKeys = $state<Record<keyof Keys, boolean>>({ openai: false, replicate: false, fal: false, ltx: false, elevenlabs: false });
  let pushEnabled = $state(false);
  let pushBusy = $state(false);

  async function togglePush(): Promise<void> {
    pushBusy = true;
    try {
      if (pushEnabled) {
        await disablePush();
        pushEnabled = false;
        studio.toast('Notifications are off on this device.', 'info');
      } else {
        const result = await enablePush();
        if (result.ok) { pushEnabled = true; studio.toast('Alerts will now reach every device.', 'success'); }
        else studio.toast(result.error ?? 'Could not enable notifications.', 'error');
      }
    } finally { pushBusy = false; }
  }

  const cloudStatus = $derived(studio.cloudStatus);
  const syncLive = $derived(studio.workspace.cloudSync && cloudStatus === 'live');

  const providers: Array<{ id: keyof Keys; name: string; kind: string; hint: string }> = [
    { id: 'openai', name: 'OpenAI', kind: 'LLM + image', hint: 'Scripts, agents, GPT Image' },
    { id: 'replicate', name: 'Replicate', kind: 'Video + image', hint: 'Open model routing' },
    { id: 'fal', name: 'fal.ai', kind: 'Fast inference', hint: 'Turbo video and image' },
    { id: 'ltx', name: 'Lightricks LTX', kind: 'Video + audio', hint: 'LTX-2 synchronized output' },
    { id: 'elevenlabs', name: 'ElevenLabs', kind: 'Voice', hint: 'Voice cloning and TTS' }
  ];

  onMount(() => {
    studio.hydrate();
    profileName = studio.profile.name; email = studio.profile.email; handle = studio.profile.handle; role = studio.profile.role;
    workspaceName = studio.workspace.name; workspaceSlug = studio.workspace.slug; timezone = studio.workspace.timezone; convexUrl = studio.workspace.convexUrl;
    try { const stored = localStorage.getItem('gurustudio.providerKeys'); if (stored) keys = { ...keys, ...JSON.parse(stored) as Partial<Keys> }; } catch { /* local only */ }
    pushEnabled = pushState() === 'granted';
    void resubscribeIfStored();
  });

  function saveProfile(): void {
    if (!profileName.trim() || !email.trim()) { studio.toast('A name and email are required.', 'error'); return; }
    studio.updateProfile({ name: profileName.trim(), email: email.trim(), handle: handle.trim(), role: role.trim() });
    studio.toast('Profile saved.', 'success');
  }

  function saveWorkspace(): void {
    if (!workspaceName.trim()) { studio.toast('The workspace needs a name.', 'error'); return; }
    studio.updateWorkspace({ name: workspaceName.trim(), slug: workspaceSlug.trim(), timezone, convexUrl: convexUrl.trim() });
    studio.toast('Workspace settings saved.', 'success');
  }

  async function connect(): Promise<void> {
    syncing = true;
    studio.updateWorkspace({ convexUrl: convexUrl.trim() });
    await studio.connectCloud();
    syncing = false;
  }

  function copy(value: string, message: string): void {
    void navigator.clipboard?.writeText(value);
    studio.toast(message, 'success');
  }

  function saveKeys(): void {
    localStorage.setItem('gurustudio.providerKeys', JSON.stringify(keys));
    studio.toast('Provider keys saved to this browser only.', 'success');
  }

  function exportData(): void {
    const blob = new Blob([JSON.stringify(studio.snapshot(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `gurustudio-${studio.workspace.slug || 'workspace'}.json`; document.body.appendChild(anchor); anchor.click(); anchor.remove();
    URL.revokeObjectURL(url);
    studio.toast('Workspace export downloaded.', 'success');
  }

  function reset(): void {
    if (!confirm('Reset this workspace? Projects, renders and settings on this device will be permanently cleared. Cloud-synced data is not affected.')) return;
    studio.resetWorkspace();
    studio.toast('Workspace cleared. You start from an empty studio.', 'success');
    void goto('/app');
  }
</script>

<svelte:head><title>Settings — GuruStudio</title></svelte:head>

<div class="page settings-page">
  <header class="page-head">
    <div><p class="eyebrow">Workspace / Settings</p><h1 class="display">Make it<br /><em>yours.</em></h1><p>Identity, workspace, devices and provider keys. Everything is local-first; cloud sync is optional and encrypted by your sync code.</p></div>
    <div class="identity-card"><Avatar name={studio.profile.name} seed={studio.profile.avatarSeed} size={48} ring /><div><strong>{studio.profile.name}</strong><span>{studio.profile.email}</span><span class="plan-tag">{studio.profile.plan} plan</span></div></div>
  </header>

  <div class="settings-layout">
    <nav class="settings-nav">{#each tabs as item}<button class:on={tab === item.id} onclick={() => tab = item.id}><Glyph name={item.glyph} size={14} /> {item.label}<Glyph name="chevronRight" size={11} /></button>{/each}</nav>

    <div class="settings-body">
      {#if tab === 'profile'}
        <section class="panel"><div class="panel-head"><div><p class="eyebrow">Identity</p><h2 class="display">The director.</h2></div><span class="member-since">Member since {formatDate(studio.profile.joinedAt)}</span></div>
          <div class="avatar-row"><Avatar name={profileName || studio.profile.name} seed={studio.profile.avatarSeed} size={64} /><div><strong>{profileName || 'Your name'}</strong><span>{email || 'you@studio.com'}</span><button class="text-btn" onclick={() => studio.updateProfile({ avatarSeed: Math.floor(Math.random() * 10000) })}><Glyph name="refresh" size={11} /> Regenerate avatar</button></div></div>
          <div class="form-grid"><label class="setting"><span class="micro">Full name</span><input class="field" bind:value={profileName} /></label><label class="setting"><span class="micro">Email</span><input class="field" type="email" bind:value={email} /></label><label class="setting"><span class="micro">Handle</span><input class="field" bind:value={handle} placeholder="@director" /></label><label class="setting"><span class="micro">Role</span><input class="field" bind:value={role} placeholder="Director" /></label></div>
          <div class="panel-foot"><span class="micro">This identity is used across web, macOS, iOS, Android and desktop.</span><button class="btn btn-acid" onclick={saveProfile}><Glyph name="check" size={14} /> Save profile</button></div>
        </section>
      {:else if tab === 'workspace'}
        <section class="panel"><div class="panel-head"><div><p class="eyebrow">Workspace</p><h2 class="display">The studio.</h2></div><span class="micro">Shared across every device</span></div>
          <div class="form-grid"><label class="setting"><span class="micro">Workspace name</span><input class="field" bind:value={workspaceName} /></label><label class="setting"><span class="micro">Slug</span><input class="field" bind:value={workspaceSlug} /></label><label class="setting"><span class="micro">Timezone</span><select class="field" bind:value={timezone}><option>Africa/Lagos</option><option>Europe/London</option><option>America/New_York</option><option>America/Los_Angeles</option><option>Asia/Tokyo</option></select></label><label class="setting"><span class="micro">Workspace ID</span><input class="field mono" value={studio.workspace.id} readonly /></label></div>
          <div class="panel-foot"><span class="micro">Changes are saved to this browser and pushed on the next cloud sync.</span><button class="btn btn-acid" onclick={saveWorkspace}><Glyph name="check" size={14} /> Save workspace</button></div>
        </section>
      {:else if tab === 'sync'}
        <section class="panel"><div class="panel-head"><div><p class="eyebrow">Sync & devices</p><h2 class="display">One identity everywhere.</h2></div><span class="sync-state" class:on={syncLive}><span class="live-dot"></span>{syncLive ? 'live' : cloudStatus}</span></div>
          <p class="panel-copy">Your workspace is keyed by a sync code. The same code on your phone, laptop or desktop pulls the same projects, renders and settings. The code is hashed before it leaves this device.</p>
          <label class="setting"><span class="micro">Sync code</span><div class="code-row"><input class="field mono" value={studio.workspace.syncCode} readonly /><button class="btn btn-ghost" onclick={() => copy(studio.workspace.syncCode, 'Sync code copied.')}><Glyph name="copy" size={13} /> Copy</button><button class="btn btn-ghost" onclick={() => studio.rotateSyncCode()}><Glyph name="refresh" size={13} /> Rotate</button></div></label>
          <label class="setting"><span class="micro">Convex deployment URL</span><input class="field mono" bind:value={convexUrl} placeholder="https://your-deployment.convex.cloud" /></label>
          <div class="sync-actions"><button class="btn btn-acid" onclick={connect} disabled={syncing}>{#if syncing}<Glyph name="loader" size={14} class="spin" /> Connecting…{:else}<Glyph name="cloud" size={14} /> {studio.workspace.cloudSync ? 'Reconnect cloud' : 'Connect cloud sync'}{/if}</button>{#if studio.workspace.cloudSync}<button class="btn btn-ghost" onclick={() => studio.disconnectCloud()}>Pause sync</button>{/if}</div>
          {#if studio.cloudError}<p class="cloud-error"><Glyph name="warning" size={12} /> {studio.cloudError}</p>{/if}
          <div class="device-list"><p class="micro">Devices</p><div class="device-row"><span class="device-icon"><Glyph name="globe" size={15} /></span><div><strong>This browser</strong><span>{syncLive ? 'Synced just now' : 'Local workspace'}</span></div><span class="current-device">current</span></div><div class="device-row"><span class="device-icon"><Glyph name="shorts" size={15} /></span><div><strong>GuruStudio for iPhone</strong><span>Pair with the sync code</span></div><span class="muted">not linked</span></div><div class="device-row"><span class="device-icon"><Glyph name="drive" size={15} /></span><div><strong>Desktop app</strong><span>Pair with the sync code</span></div><span class="muted">not linked</span></div></div>
        </section>
      {:else if tab === 'providers'}
        <section class="panel"><div class="panel-head"><div><p class="eyebrow">Providers</p><h2 class="display">Bring your own keys.</h2></div><span class="micro">Stored in this browser only</span></div>
          <p class="panel-copy">The studio works without keys using its built-in local engines. Add a provider key to route renders to that service. Keys never appear in the workspace snapshot or cloud sync.</p>
          <div class="provider-list">{#each providers as provider}<div class="provider-row"><span class="provider-mark">{provider.name.slice(0, 2).toUpperCase()}</span><div class="provider-copy"><strong>{provider.name}</strong><span>{provider.kind} · {provider.hint}</span></div><div class="key-input"><input class="field mono" type={showKeys[provider.id] ? 'text' : 'password'} bind:value={keys[provider.id]} placeholder="Paste key" /><button class="eye" onclick={() => showKeys[provider.id] = !showKeys[provider.id]} aria-label="Toggle key visibility"><Glyph name={showKeys[provider.id] ? 'eyeOff' : 'eye'} size={13} /></button></div><span class="key-state" class:on={keys[provider.id].length > 4}>{keys[provider.id].length > 4 ? 'configured' : 'optional'}</span></div>{/each}</div>
          <div class="panel-foot"><span class="micro"><Glyph name="lock" size={11} /> Local storage only. Use Cloudflare secrets for a deployment.</span><button class="btn btn-acid" onclick={saveKeys}><Glyph name="check" size={14} /> Save keys</button></div>
        </section>
      {:else}
        <section class="panel"><div class="panel-head"><div><p class="eyebrow">Data & privacy</p><h2 class="display">Your work stays yours.</h2></div></div>
          <p class="panel-copy">Projects, prompts and renders live in this browser unless you connect sync. Nothing is used to train a model. Exports are always available, even on the free trial.</p>
          <div class="privacy-list"><div class="privacy-row"><div><strong>Push notifications</strong><span>{pushSupported() ? (pushEnabled ? 'Alerts are on for this device — renders, queue events and referrals.' : 'Get render and earnings alerts on this device and your phone.') : 'This browser does not support push notifications.'}</span></div><button class="btn btn-ghost" disabled={pushBusy || !pushSupported()} onclick={() => void togglePush()}>{pushBusy ? 'Working…' : pushEnabled ? 'Turn off' : 'Enable'}</button></div><div class="privacy-row"><div><strong>Export workspace</strong><span>Download every project, run and setting as JSON.</span></div><button class="btn btn-ghost" onclick={exportData}><Glyph name="download" size={13} /> Export</button></div><div class="privacy-row"><div><strong>Local storage</strong><span>{studio.projects.length} projects · {studio.runs.length} runs stored on this device.</span></div><span class="ok-pill">active</span></div><div class="privacy-row"><div><strong>Training</strong><span>Your prompts and media are never used for model training.</span></div><span class="ok-pill">off</span></div></div>
          <div class="danger-zone"><p class="micro">Danger zone</p><div><div><strong>Clear this workspace</strong><span>Removes local projects, renders and settings from this device. Cloud-synced data is not affected.</span></div><button class="btn danger-btn" onclick={reset}><Glyph name="trash" size={13} /> Clear workspace</button></div></div>
          <div class="audit"><p class="micro">Recent activity</p>{#each studio.activities.slice(0, 4) as item}<div class="audit-row"><span class="audit-dot"></span><div><strong>{item.title}</strong><span>{item.detail}</span></div><time>{timeAgo(item.at)}</time></div>{/each}</div>
        </section>
      {/if}
    </div>
  </div>
</div>

<style>
  .page-head { display: grid; grid-template-columns: 1.25fr .75fr; gap: 1.4rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.75rem, 3.2vw, 2.25rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 60ch; margin: 0; }
  .identity-card { display: flex; align-items: center; gap: .6rem; justify-content: flex-end; } .identity-card > div { display: flex; flex-direction: column; } .identity-card strong { font-size: var(--fs-base); font-weight: 610; } .identity-card span { font-size: var(--fs-2xs); color: var(--text-muted); } .plan-tag { color: var(--acid-text) !important; text-transform: capitalize; margin-top: .1rem; }
  .settings-layout { display: grid; grid-template-columns: 190px 1fr; gap: .9rem; margin-top: .9rem; align-items: start; }
  .settings-nav { display: flex; flex-direction: column; gap: .12rem; position: sticky; top: 1rem; } .settings-nav button { display: flex; align-items: center; gap: .35rem; border: 1px solid transparent; background: none; border-radius: var(--r-xs); padding: .38rem .45rem; color: var(--text-muted); font-size: var(--fs-xs); text-align: left; } .settings-nav button :global(svg:last-child) { margin-left: auto; opacity: .4; } .settings-nav button:hover { background: var(--surface); color: var(--text-secondary); } .settings-nav button.on { background: rgba(52,211,153,.05); border-color: rgba(52,211,153,.18); color: var(--acid-text); }
  .panel { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .8rem; }
  .panel-head { display: flex; justify-content: space-between; align-items: flex-end; gap: .5rem; margin-bottom: .55rem; } .panel-head h2 { font-size: clamp(1.6rem, 2.6vw, 2.1rem); margin: .2rem 0 0; } .panel-head > span { font-size: var(--fs-base); color: var(--text-faint); }
  .panel-copy { color: var(--text-muted); font-size: var(--fs-sm); line-height: 1.6; max-width: 72ch; margin: 0 0 .7rem; }
  .avatar-row { display: flex; align-items: center; gap: .6rem; border-top: 1px solid var(--border-soft); border-bottom: 1px solid var(--border-soft); padding: .55rem 0; margin-bottom: .55rem; } .avatar-row > div { display: flex; flex-direction: column; gap: .08rem; } .avatar-row strong { font-size: var(--fs-xs); font-weight: 610; } .avatar-row span { font-size: var(--fs-2xs); color: var(--text-faint); } .text-btn { display: inline-flex; align-items: center; gap: .15rem; border: 0; background: none; color: var(--acid-text); font-size: var(--fs-base); padding: 0; margin-top: .15rem; align-self: flex-start; }
  .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem; } .setting { display: flex; flex-direction: column; gap: .15rem; margin-bottom: .4rem; } .setting .field { margin: 0; }
  .panel-foot { display: flex; justify-content: space-between; align-items: center; gap: .6rem; border-top: 1px solid var(--border-soft); padding-top: .55rem; margin-top: .35rem; } .panel-foot .micro { display: inline-flex; align-items: center; gap: .2rem; max-width: 58ch; line-height: 1.4; }
  .sync-state { display: inline-flex; align-items: center; gap: .25rem; text-transform: capitalize; color: var(--text-muted) !important; } .sync-state.on { color: var(--acid-text) !important; }
  .code-row { display: flex; gap: .3rem; align-items: center; } .code-row .field { flex: 1; } .btn { white-space: nowrap; }
  .sync-actions { display: flex; gap: .3rem; margin-top: .35rem; } .cloud-error { display: flex; align-items: center; gap: .25rem; color: #ff8caa; font-size: var(--fs-2xs); margin: .4rem 0 0; }
  .device-list { border-top: 1px solid var(--border-soft); margin-top: .7rem; padding-top: .45rem; } .device-row { display: flex; align-items: center; gap: .4rem; padding: .35rem 0; border-bottom: 1px solid var(--surface); } .device-row:last-child { border: 0; } .device-icon { width: 28px; height: 28px; border-radius: var(--r-xs); display: grid; place-items: center; background: var(--surface); color: var(--text-secondary); } .device-row > div { flex: 1; } .device-row strong { display: block; font-size: var(--fs-xs); font-weight: 610; } .device-row span { font-size: var(--fs-base); color: var(--text-faint); } .current-device { color: var(--acid-text) !important; font-size: var(--fs-xs) !important; } .muted { color: var(--text-faint) !important; font-size: var(--fs-xs) !important; }
  .provider-list { border-top: 1px solid var(--border-soft); } .provider-row { display: grid; grid-template-columns: 28px 1fr 220px 60px; gap: .4rem; align-items: center; padding: .4rem 0; border-bottom: 1px solid var(--surface); } .provider-mark { width: 26px; height: 26px; border-radius: var(--r-xs); display: grid; place-items: center; background: var(--surface); color: var(--text-secondary); font-size: var(--fs-base); } .provider-copy strong { display: block; font-size: var(--fs-xs); font-weight: 610; } .provider-copy span { font-size: var(--fs-xs); color: var(--text-faint); } .key-input { position: relative; display: flex; } .key-input .field { margin: 0; height: 29px; font-size: var(--fs-2xs); padding-right: 24px; } .eye { position: absolute; right: .25rem; top: 50%; transform: translateY(-50%); border: 0; background: none; color: var(--text-faint); } .key-state { font-size: var(--fs-base); color: var(--text-faint); text-align: right; } .key-state.on { color: var(--acid-text); }
  .privacy-list { border-top: 1px solid var(--border-soft); } .privacy-row { display: flex; justify-content: space-between; align-items: center; gap: .5rem; padding: .5rem 0; border-bottom: 1px solid var(--surface); } .privacy-row strong { display: block; font-size: var(--fs-xs); font-weight: 610; } .privacy-row span { display: block; font-size: var(--fs-base); color: var(--text-faint); margin-top: .08rem; } .ok-pill { color: var(--acid-text) !important; font-size: var(--fs-xs) !important; border: 1px solid rgba(52,211,153,.22); border-radius: 999px; padding: .08rem .25rem; }
  .danger-zone { border: 1px solid rgba(255,140,170,.18); border-radius: var(--r-sm); background: rgba(255,140,170,.025); padding: .5rem; margin-top: .7rem; } .danger-zone > div { display: flex; justify-content: space-between; align-items: center; gap: .5rem; } .danger-zone strong { display: block; font-size: var(--fs-xs); font-weight: 610; } .danger-zone span { font-size: var(--fs-base); color: var(--text-muted); } .danger-btn { border: 1px solid rgba(255,140,170,.3); background: none; color: #ff8caa; }
  .audit { margin-top: .8rem; } .audit-row { display: flex; gap: .35rem; align-items: flex-start; padding: .3rem 0; border-bottom: 1px solid var(--surface); } .audit-dot { width: 4px; height: 4px; border-radius: 50%; background: var(--text-faint); margin-top: .28rem; } .audit-row div { flex: 1; } .audit-row strong { display: block; font-size: var(--fs-2xs); font-weight: 580; } .audit-row span { display: block; font-size: var(--fs-xs); color: var(--text-faint); } .audit-row time { font-size: var(--fs-base); color: #4f4d49; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .identity-card { justify-content: flex-start; } .settings-layout { grid-template-columns: 150px 1fr; } .provider-row { grid-template-columns: 28px 1fr 160px 55px; } }
  @media (max-width: 760px) { .settings-layout { grid-template-columns: 1fr; } .settings-nav { flex-direction: row; overflow-x: auto; position: static; padding-bottom: .2rem; } .settings-nav button { white-space: nowrap; } .settings-nav button :global(svg:last-child) { display: none; } .form-grid { grid-template-columns: 1fr; } .provider-row { grid-template-columns: 28px 1fr; } .key-input, .key-state { grid-column: span 2; } .panel-foot { flex-direction: column; align-items: stretch; } }
</style>
