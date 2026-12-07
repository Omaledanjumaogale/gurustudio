<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import type { McpServer } from '$lib/types';
  import Glyph from '$lib/components/Glyph.svelte';

  let name = $state('');
  let url = $state('');
  let transport = $state<McpServer['transport']>('http');
  let scope = $state('workspace');
  let openAdd = $state(false);

  const connected = $derived(studio.mcpServers.filter((server) => server.status === 'connected').length);
  const tools = $derived(studio.mcpServers.reduce((sum, server) => sum + server.tools, 0));
  const endpoint = '/api/mcp';
  const sample = `{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list"
}`;

  function add(): void {
    if (!name.trim() || !url.trim()) { studio.toast('Give the server a name and an endpoint.', 'error'); return; }
    studio.addMcpServer({ name: name.trim(), url: url.trim(), transport, scope });
    name = ''; url = ''; openAdd = false;
  }

  function copy(value: string, message: string): void {
    void navigator.clipboard?.writeText(value);
    studio.toast(message, 'success');
  }

  function copyEndpoint(): void {
    copy(`${window.location.origin}${endpoint}`, 'MCP endpoint copied.');
  }

  function remove(server: McpServer): void {
    if (!confirm(`Disconnect ${server.name}?`)) return;
    studio.removeMcpServer(server.id);
  }
</script>

<svelte:head><title>MCP — GuruStudio</title></svelte:head>

<div class="page mcp-page">
  <header class="page-head">
    <div><p class="eyebrow">Workspace / MCP</p><h1 class="display">Your studio,<br /><em>as a tool.</em></h1><p>GuruStudio speaks Model Context Protocol in both directions. Agents can call the studio, and the studio can call your tools, models and storage.</p></div>
    <div class="mcp-stats"><div><strong>{connected}</strong><span>servers connected</span></div><div><strong>{tools}</strong><span>tools exposed</span></div><div><strong>v1.2</strong><span>protocol</span></div></div>
  </header>

  <div class="endpoint-card">
    <div class="endpoint-left"><span class="live-dot"></span><div><p class="micro">Server endpoint</p><strong class="mono">{endpoint}</strong></div><span class="auth-pill"><Glyph name="key" size={11} /> bearer · local</span></div>
    <div class="endpoint-actions"><button onclick={copyEndpoint}><Glyph name="copy" size={12} /> Copy URL</button><button onclick={() => copy(sample, 'JSON-RPC request copied.')}><Glyph name="copy" size={12} /> Copy request</button></div>
    <pre>{sample}</pre>
    <div class="endpoint-cap"><Glyph name="info" size={11} /> Supports <span class="mono">tools/list</span> and <span class="mono">tools/call</span>. The route is public in this build; gate it behind your workspace token in production.</div>
  </div>

  <div class="mcp-layout">
    <div class="server-col">
      <div class="col-head"><div><p class="eyebrow">Connections</p><h2 class="display">Servers</h2></div><button class="btn btn-acid" onclick={() => openAdd = !openAdd}><Glyph name={openAdd ? 'close' : 'plus'} size={14} /> {openAdd ? 'Cancel' : 'Add server'}</button></div>

      {#if openAdd}
        <div class="add-card">
          <div class="add-grid"><label class="setting"><span class="micro">Name</span><input class="field" bind:value={name} placeholder="My tools" /></label><label class="setting"><span class="micro">Transport</span><select bind:value={transport}><option value="http">HTTP</option><option value="sse">SSE</option><option value="stdio">stdio</option></select></label></div>
          <label class="setting"><span class="micro">Endpoint URL</span><input class="field" bind:value={url} placeholder="https://tools.example.com/mcp" /></label>
          <div class="add-foot"><label class="setting"><span class="micro">Scope</span><select bind:value={scope}><option value="workspace">Workspace</option><option value="studio">Studio</option><option value="read-only">Read only</option></select></label><button class="btn btn-acid" onclick={add}><Glyph name="link" size={14} /> Connect</button></div>
        </div>
      {/if}

      <div class="server-list">
        {#each studio.mcpServers as server (server.id)}
          <article class="server-card" class:error={server.status === 'error'}>
            <div class="server-top"><span class="server-icon"><Glyph name="mcp" size={16} /></span><div class="server-name"><strong>{server.name}</strong><span class="mono">{server.url}</span></div><span class="status" class:on={server.status === 'connected'}><span class="live-dot"></span>{server.status}</span><button class="remove" onclick={() => remove(server)} title="Disconnect"><Glyph name="trash" size={12} /></button></div>
            <div class="server-meta"><span>{server.transport.toUpperCase()}</span><span>{server.tools} tools</span><span>{server.scope}</span><span class="mono">session {server.id.slice(-6)}</span></div>
            <div class="server-tools">{#each Array(Math.min(3, server.tools)) as _, index}<span><Glyph name="zap" size={10} /> {server.name.split(' ')[0].toLowerCase()}_{['run','status','export'][index] ?? 'tool'}</span>{/each}{#if server.tools > 3}<span class="more">+{server.tools - 3} more</span>{/if}</div>
          </article>
        {/each}
      </div>
    </div>

    <aside class="mcp-side">
      <div class="side-card"><p class="micro">Studio tools</p><p class="side-copy">These are the tools other agents can call on this workspace.</p>{#each [{ name: 'guru_generate', desc: 'Start a render in any studio' }, { name: 'guru_storyboard', desc: 'Plan shots and continuity' }, { name: 'guru_clip', desc: 'Cut a long video into shorts' }, { name: 'guru_voice', desc: 'Generate or clone a voice' }, { name: 'guru_status', desc: 'Read queue and credits' }] as tool}<div class="tool-row"><span class="tool-dot"></span><div><strong class="mono">{tool.name}</strong><span>{tool.desc}</span></div></div>{/each}</div>
      <div class="side-card"><p class="micro">Sync</p><div class="sync-row"><span>Cloud sync</span><strong class={studio.workspace.cloudSync ? 'ok' : ''}>{studio.workspace.cloudSync ? 'connected' : 'local only'}</strong></div><div class="sync-row"><span>Last push</span><strong>{studio.workspace.cloudSync ? 'just now' : '—'}</strong></div><div class="sync-row"><span>Sync code</span><strong class="mono">{studio.workspace.syncCode.slice(0, 10)}…</strong></div><a class="side-link" href="/app/settings">Open sync settings <Glyph name="arrowRight" size={12} /></a></div>
      <div class="side-card accent-card"><Glyph name="sparkles" size={16} /><p>Ask the agent to call a tool</p><span>“Render the Lagos sequence, then send the cut to my review folder.”</span></div>
    </aside>
  </div>
</div>

<style>
  .page-head { display: grid; grid-template-columns: 1.25fr .75fr; gap: 1.5rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.75rem, 3.2vw, 2.25rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 62ch; margin: 0; }
  .mcp-stats { display: flex; gap: 1.1rem; justify-content: flex-end; } .mcp-stats div { display: flex; flex-direction: column; text-align: right; } .mcp-stats strong { font-size: var(--fs-2xl); font-weight: 620; line-height: 1; } .mcp-stats span { font-size: var(--fs-xs); color: var(--text-faint); }
  .endpoint-card { border: 1px solid rgba(52,211,153,.18); border-radius: var(--r-sm); background: linear-gradient(150deg, rgba(52,211,153,.04), var(--surface-soft)); padding: .7rem; margin: .9rem 0; }
  .endpoint-left { display: flex; align-items: center; gap: .45rem; } .endpoint-left strong { display: block; font-size: var(--fs-base); font-weight: 600; color: var(--acid-text); } .auth-pill { margin-left: auto; display: inline-flex; align-items: center; gap: .18rem; border: 1px solid var(--border); border-radius: 999px; padding: .12rem .3rem; font-size: var(--fs-base); color: var(--text-muted); }
  .endpoint-actions { display: flex; gap: .25rem; margin: .45rem 0; } .endpoint-actions button { display: inline-flex; align-items: center; gap: .2rem; border: 1px solid var(--border); background: none; border-radius: var(--r-xs); color: var(--text-secondary); font-size: var(--fs-base); padding: .2rem .35rem; } .endpoint-actions button:hover { color: var(--acid-text); }
  pre { margin: 0; background: rgba(0,0,0,.32); border: 1px solid var(--border); border-radius: var(--r-xs); padding: .4rem .5rem; font-family: var(--font-mono); font-size: var(--fs-base); color: var(--text-secondary); line-height: 1.5; overflow-x: auto; }
  .endpoint-cap { display: flex; align-items: center; gap: .25rem; flex-wrap: wrap; font-size: var(--fs-xs); color: var(--text-faint); margin-top: .35rem; } .endpoint-cap .mono { color: var(--text-secondary); }
  .mcp-layout { display: grid; grid-template-columns: 1fr 290px; gap: .9rem; align-items: start; }
  .col-head { display: flex; justify-content: space-between; align-items: flex-end; gap: .5rem; margin-bottom: .5rem; } .col-head h2 { font-size: var(--fs-3xl); margin: .2rem 0 0; }
  .add-card { border: 1px solid rgba(52,211,153,.2); border-radius: var(--r-sm); background: rgba(52,211,153,.025); padding: .6rem; margin-bottom: .5rem; }
  .add-grid { display: grid; grid-template-columns: 1fr 100px; gap: .35rem; } .setting { display: flex; flex-direction: column; gap: .12rem; } .setting .field { margin: 0; height: 30px; font-size: var(--fs-xs); } .setting select { border: 1px solid var(--border); background: var(--color-panel); color: var(--text-primary); border-radius: var(--r-xs); font-size: var(--fs-xs); padding: .22rem; height: 30px; }
  .add-foot { display: flex; justify-content: space-between; align-items: flex-end; gap: .4rem; margin-top: .35rem; } .add-foot .btn { height: 30px; }
  .server-list { display: flex; flex-direction: column; gap: .4rem; } .server-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .55rem; } .server-card.error { border-color: rgba(255,140,170,.25); }
  .server-top { display: flex; align-items: center; gap: .4rem; } .server-icon { width: 28px; height: 28px; border-radius: var(--r-xs); display: grid; place-items: center; background: rgba(52,211,153,.09); color: var(--acid-text); } .server-name { flex: 1; min-width: 0; } .server-name strong { display: block; font-size: var(--fs-2xs); font-weight: 610; } .server-name span { display: block; font-size: var(--fs-xs); color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .status { display: inline-flex; align-items: center; gap: .2rem; border: 1px solid var(--border); border-radius: 999px; padding: .1rem .28rem; font-size: var(--fs-base); color: var(--text-muted); text-transform: capitalize; } .status.on { color: var(--acid-text); border-color: rgba(52,211,153,.24); }
  .remove { border: 0; background: none; color: #4f4d49; } .remove:hover { color: #ff8caa; }
  .server-meta { display: flex; gap: .45rem; flex-wrap: wrap; margin: .35rem 0; font-size: var(--fs-base); color: var(--text-faint); } .server-meta span { border-right: 1px solid var(--border-soft); padding-right: .45rem; } .server-meta span:last-child { border: 0; }
  .server-tools { display: flex; gap: .18rem; flex-wrap: wrap; } .server-tools span { display: inline-flex; align-items: center; gap: .12rem; font-size: var(--fs-base); color: var(--text-muted); background: var(--surface); border-radius: var(--r-xs); padding: .12rem .25rem; font-family: var(--font-mono); } .server-tools .more { color: var(--text-faint); }
  .mcp-side { display: flex; flex-direction: column; gap: .55rem; } .side-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .6rem; } .side-copy { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.5; margin: .25rem 0 .4rem; }
  .tool-row { display: flex; gap: .3rem; align-items: flex-start; padding: .25rem 0; border-bottom: 1px solid var(--surface); } .tool-row:last-child { border: 0; } .tool-dot { width: 4px; height: 4px; border-radius: 50%; background: #34d399; margin-top: .28rem; flex: none; } .tool-row strong { display: block; font-size: var(--fs-base); color: var(--text-secondary); font-weight: 600; } .tool-row span:not(.tool-dot) { display: block; font-size: var(--fs-xs); color: var(--text-faint); }
  .sync-row { display: flex; justify-content: space-between; padding: .22rem 0; border-bottom: 1px solid var(--surface); font-size: var(--fs-2xs); color: var(--text-faint); } .sync-row strong { color: var(--text-secondary); font-weight: 600; } .sync-row strong.ok { color: var(--acid-text); } .side-link { display: inline-flex; align-items: center; gap: .2rem; margin-top: .4rem; font-size: var(--fs-2xs); color: var(--text-muted); } .side-link:hover { color: var(--acid-text); }
  .accent-card { background: linear-gradient(150deg, rgba(52,211,153,.05), transparent); } .accent-card :global(svg) { color: var(--acid-text); } .accent-card p { font-family: var(--font-display); font-size: var(--fs-md); margin: .3rem 0 .15rem; } .accent-card span { font-size: var(--fs-2xs); color: var(--text-muted); line-height: 1.5; display: block; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .mcp-stats { justify-content: flex-start; } .mcp-stats div { text-align: left; } .mcp-layout { grid-template-columns: 1fr; } .mcp-side { display: grid; grid-template-columns: 1fr 1fr; } }
  @media (max-width: 620px) { .mcp-side { grid-template-columns: 1fr; } .add-grid { grid-template-columns: 1fr; } }
</style>
