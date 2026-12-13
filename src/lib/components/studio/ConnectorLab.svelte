<script lang="ts">
  import {
    parseCapture, toBindingDraft, toCurl, toTypeScriptClient,
    type ConnectorEndpoint
  } from '$lib/engine/connectors';
  import { studio } from '$lib/stores/studio.svelte';
  import Glyph from '../Glyph.svelte';

  interface SavedConnector {
    name: string;
    savedAt: number;
    endpoints: ConnectorEndpoint[];
  }

  const STORAGE_KEY = 'gs-connectors-v1';

  let raw = $state('');
  let baseUrl = $state('');
  let endpoints = $state<ConnectorEndpoint[]>([]);
  let selectedId = $state<string | null>(null);
  let tab = $state<'client' | 'binding' | 'curl' | 'test'>('client');
  let connectorName = $state('');
  let saved = $state<SavedConnector[]>(loadSaved());
  let fileInput: HTMLInputElement | null = null;

  let testMethod = $state('GET');
  let testUrl = $state('');
  let testHeaders = $state('Authorization: Bearer …\nContent-Type: application/json');
  let testBody = $state('');
  let testing = $state(false);
  let testResult = $state<{ status: number; url: string; body: string; truncated: boolean } | null>(null);
  let testError = $state('');

  const selected = $derived(endpoints.find((ep) => ep.id === selectedId) ?? endpoints[0] ?? null);
  const clientCode = $derived(endpoints.length ? toTypeScriptClient(endpoints, connectorName || 'api') : '');
  const bindingJson = $derived(selected ? JSON.stringify(toBindingDraft(selected, connectorName || undefined), null, 2) : '');
  const curl = $derived(selected ? toCurl(selected) : '');

  function loadSaved(): SavedConnector[] {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as SavedConnector[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistSaved() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Private mode: connectors simply do not persist.
    }
  }

  function parse() {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      studio.toast('That is not valid JSON — paste a HAR file or an OpenAPI spec.', 'error');
      return;
    }
    const found = parseCapture(json, baseUrl);
    if (!found.length) {
      studio.toast('No endpoints found. Expected a HAR log (log.entries) or OpenAPI paths.', 'error');
      endpoints = [];
      return;
    }
    endpoints = found;
    selectedId = found[0].id;
    testUrl = found[0].url;
    testMethod = found[0].method;
    const kind = found[0].from === 'har' ? 'HAR capture' : 'OpenAPI spec';
    studio.toast(`Parsed ${found.length} endpoints from ${kind}.`, 'success');
  }

  function onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      raw = text;
      if (!connectorName) connectorName = file.name.replace(/\.[^.]+$/, '');
      parse();
    });
    input.value = '';
  }

  function selectEndpoint(endpoint: ConnectorEndpoint) {
    selectedId = endpoint.id;
    testUrl = endpoint.url;
    testMethod = endpoint.method;
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      studio.toast(`${label} copied.`, 'success');
    } catch {
      studio.toast('Clipboard blocked — select the text and copy manually.', 'error');
    }
  }

  function download(name: string, content: string, type: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function saveConnector() {
    if (!endpoints.length) { studio.toast('Parse a capture first, then save the connector.', 'error'); return; }
    const name = connectorName.trim() || 'Untitled connector';
    saved = [{ name, savedAt: Date.now(), endpoints }, ...saved].slice(0, 12);
    persistSaved();
    studio.toast(`“${name}” saved on this device (no keys stored).`, 'success');
  }

  function applySaved(item: SavedConnector) {
    connectorName = item.name;
    endpoints = item.endpoints;
    selectedId = item.endpoints[0]?.id ?? null;
    if (item.endpoints[0]) { testUrl = item.endpoints[0].url; testMethod = item.endpoints[0].method; }
    studio.toast(`Loaded “${item.name}” — ${item.endpoints.length} endpoints.`, 'success');
  }

  function removeSaved(index: number) {
    saved = saved.filter((_, i) => i !== index);
    persistSaved();
  }

  async function runTest() {
    if (testing) return;
    testing = true;
    testResult = null;
    testError = '';
    const headers: Record<string, string> = {};
    for (const line of testHeaders.split('\n')) {
      const idx = line.indexOf(':');
      if (idx > 0) headers[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
    try {
      const response = await fetch('/api/connectors/probe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: testUrl, method: testMethod, headers, body: testBody || undefined })
      });
      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean; error?: string; status?: number; url?: string; body?: string; truncated?: boolean;
      };
      if (!payload.ok) {
        testError = payload.error ?? 'Probe failed.';
        return;
      }
      testResult = { status: payload.status ?? 0, url: payload.url ?? testUrl, body: payload.body ?? '', truncated: !!payload.truncated };
    } catch {
      testError = 'Probe request failed — check your connection.';
    } finally {
      testing = false;
    }
  }
</script>

<div class="connector-lab">
  <div class="cl-head">
    <div><p class="eyebrow">Connector Lab</p><h3 class="display">Websites in.<br /><em>APIs out.</em></h3></div>
    <p>Turn any site’s real traffic into a working connector. Paste a HAR capture (DevTools → Network → Save all as HAR) or an OpenAPI spec: the lab deduplicates endpoints, flags auth headers, and generates a typed TypeScript client plus a GuruStudio model-binding draft. Keys are never generated, stored, or embedded — only env-var placeholders. Inspired by reverse-api-engineer (MIT).</p>
  </div>

  <div class="cl-grid">
    <div class="cl-input">
      <label>Connector name<input bind:value={connectorName} placeholder="e.g. Acme Images API" /></label>
      <label>Base URL override (optional)<input bind:value={baseUrl} placeholder="https://api.acme.com" /></label>
      <input bind:this={fileInput} type="file" accept=".har,.json,application/json" hidden onchange={onFile} />
      <div class="row-btns">
        <button class="btn small ghost" onclick={() => fileInput?.click()}><Glyph name="upload" size={13} /> Import .har / .json</button>
        <button class="btn small acid" onclick={parse}><Glyph name="layers" size={13} /> Parse capture</button>
      </div>
      <textarea rows="7" bind:value={raw} placeholder="Paste HAR JSON or OpenAPI JSON…" spellcheck="false"></textarea>
      <p class="hint">Captures can contain secrets in request headers. Parsing happens locally in your browser; only endpoint URLs and shapes are kept. Test calls go through the guarded probe, and values you type there are used once and never stored.</p>

      {#if saved.length}
        <p class="group-label">Saved on this device</p>
        <div class="saved-list">
          {#each saved as item, i}
            <div class="saved-item">
              <button class="saved-name" onclick={() => applySaved(item)}>{item.name} <span>· {item.endpoints.length} eps</span></button>
              <button class="icon-btn" onclick={() => removeSaved(i)} aria-label="Remove connector"><Glyph name="close" size={12} /></button>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <div class="cl-output">
      {#if endpoints.length}
        <div class="ep-table" role="table" aria-label="Endpoints">
          {#each endpoints as ep}
            <button class="ep-row" class:on={selected?.id === ep.id} onclick={() => selectEndpoint(ep)}>
              <span class="method m-{ep.method.toLowerCase()}">{ep.method}</span>
              <span class="ep-path">{ep.path}</span>
              {#if ep.authHeader}<span class="auth-tag"><Glyph name="key" size={11} /> auth</span>{/if}
              <span class="ep-from">{ep.from}</span>
            </button>
          {/each}
        </div>

        <div class="tabs">
          <button class:on={tab === 'client'} onclick={() => (tab = 'client')}>TypeScript client</button>
          <button class:on={tab === 'binding'} onclick={() => (tab = 'binding')}>Model binding</button>
          <button class:on={tab === 'curl'} onclick={() => (tab = 'curl')}>cURL</button>
          <button class:on={tab === 'test'} onclick={() => (tab = 'test')}>Test call</button>
        </div>

        {#if tab === 'client'}
          <pre class="code">{clientCode}</pre>
          <div class="code-actions">
            <button class="btn small ghost" onclick={() => copy(clientCode, 'Client')}><Glyph name="copy" size={13} /> Copy</button>
            <button class="btn small ghost" onclick={() => download('connector-client.ts', clientCode, 'text/plain')}><Glyph name="download" size={13} /> .ts</button>
          </div>
        {:else if tab === 'binding'}
          <pre class="code">{bindingJson}</pre>
          <div class="code-actions">
            <button class="btn small ghost" onclick={() => copy(bindingJson, 'Binding draft')}><Glyph name="copy" size={13} /> Copy</button>
            <button class="btn small ghost" onclick={() => download('model-binding.json', bindingJson, 'application/json')}><Glyph name="download" size={13} /> JSON</button>
          </div>
          <p class="hint">Draft only: a maintainer wires the binding + server secret (`CONNECTOR_API_KEY`) before it can spend credits. The lab never calls a paid endpoint on its own.</p>
        {:else if tab === 'curl'}
          <pre class="code">{curl}</pre>
          <div class="code-actions">
            <button class="btn small ghost" onclick={() => copy(curl, 'cURL')}><Glyph name="copy" size={13} /> Copy</button>
          </div>
        {:else}
          <div class="test-form">
            <div class="row-btns">
              <select bind:value={testMethod} aria-label="Method">
                <option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option>
              </select>
              <input bind:value={testUrl} aria-label="URL" />
            </div>
            <label>Headers (one per line)<textarea rows="3" bind:value={testHeaders} spellcheck="false"></textarea></label>
            <label>Body (optional)<textarea rows="3" bind:value={testBody} spellcheck="false" placeholder={'{"prompt":"…"}'}></textarea></label>
            <button class="btn small acid" disabled={testing} onclick={runTest}><Glyph name="send" size={13} /> {testing ? 'Probing…' : 'Send via guarded probe'}</button>
            <p class="hint">HTTPS public URLs on port 443 only; private/local hosts and redirect escapes are blocked. Response capped at 32 KB.</p>
            {#if testError}<p class="error-note">{testError}</p>{/if}
            {#if testResult}
              <div class="result">
                <p><span class="status">{testResult.status}</span> {testResult.url}{testResult.truncated ? ' · truncated at 32 KB' : ''}</p>
                <pre class="code">{testResult.body || '(empty body)'}</pre>
              </div>
            {/if}
          </div>
        {/if}

        <div class="code-actions">
          <button class="btn small ghost" onclick={saveConnector}><Glyph name="plus" size={13} /> Save connector (no keys)</button>
        </div>
      {:else}
        <p class="hint empty">Parse a HAR or OpenAPI capture to see endpoints, generated clients and the test probe here.</p>
      {/if}
    </div>
  </div>
</div>

<style>
  .connector-lab { margin-top: 1.4rem; border-top: 1px solid var(--line, rgba(148,163,184,.18)); padding-top: 1.2rem; display: flex; flex-direction: column; gap: .9rem; }
  .cl-head { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: end; }
  .cl-head > p { color: var(--text-muted); font-size: var(--fs-sm); line-height: 1.6; margin: 0; }
  .cl-grid { display: grid; grid-template-columns: minmax(300px, 420px) 1fr; gap: 1rem; align-items: start; }
  .cl-input { display: flex; flex-direction: column; gap: .55rem; }
  .cl-input label, .test-form label { display: flex; flex-direction: column; gap: .3rem; font-size: var(--fs-xs); color: var(--text-secondary); }
  .cl-input input, .cl-input textarea, .test-form input, .test-form textarea, .test-form select {
    background: rgba(7,9,11,.55); border: 1px solid var(--line, rgba(148,163,184,.2)); border-radius: 10px;
    color: #f4f6f2; padding: .5rem .65rem; font-size: var(--fs-sm); font-family: inherit; width: 100%;
  }
  .cl-input textarea, .test-form textarea { font-family: ui-monospace, monospace; font-size: var(--fs-xs); resize: vertical; }
  .cl-input input:focus, .cl-input textarea:focus, .test-form input:focus, .test-form textarea:focus, .test-form select:focus { outline: none; border-color: rgba(255,140,170,.45); }
  .row-btns { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; }
  .row-btns select { width: 110px; }
  .row-btns input { flex: 1; min-width: 160px; }
  .btn { display: inline-flex; align-items: center; gap: .45rem; border-radius: 999px; padding: .55rem 1rem; font-size: var(--fs-sm); font-weight: 700; cursor: pointer; border: 1px solid transparent; }
  .btn.small { padding: .42rem .8rem; font-size: var(--fs-xs); }
  .btn.acid { background: #b7f04a; color: #10140c; }
  .btn.acid:disabled { opacity: .5; cursor: wait; }
  .btn.ghost { background: rgba(255,255,255,.04); color: #f4f6f2; border-color: var(--line, rgba(148,163,184,.2)); }
  .hint { font-size: var(--fs-2xs); color: var(--text-faint); line-height: 1.55; margin: 0; }
  .hint.empty { border: 1px dashed var(--line, rgba(148,163,184,.25)); border-radius: 14px; padding: 1.2rem; text-align: center; }
  .group-label { font-size: var(--fs-2xs); letter-spacing: .14em; text-transform: uppercase; color: var(--text-faint); margin: .4rem 0 0; }
  .saved-list { display: flex; flex-direction: column; gap: .35rem; }
  .saved-item { display: flex; align-items: center; gap: .4rem; }
  .saved-name { flex: 1; text-align: left; background: rgba(255,255,255,.04); border: 1px solid var(--line, rgba(148,163,184,.2)); color: #f4f6f2; border-radius: 10px; padding: .45rem .7rem; font-size: var(--fs-xs); cursor: pointer; }
  .saved-name span { color: var(--text-faint); font-family: ui-monospace, monospace; }
  .icon-btn { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 8px; border: 1px solid var(--line, rgba(148,163,184,.2)); background: none; color: var(--text-muted); cursor: pointer; }
  .cl-output { display: flex; flex-direction: column; gap: .7rem; min-width: 0; }
  .ep-table { display: flex; flex-direction: column; gap: .35rem; max-height: 300px; overflow: auto; }
  .ep-row { display: flex; align-items: center; gap: .55rem; text-align: left; background: rgba(255,255,255,.03); border: 1px solid var(--line, rgba(148,163,184,.16)); border-radius: 10px; padding: .45rem .65rem; cursor: pointer; color: #f4f6f2; font-size: var(--fs-xs); font-family: ui-monospace, monospace; width: 100%; }
  .ep-row.on { border-color: rgba(255,140,170,.55); background: rgba(255,140,170,.07); }
  .method { font-weight: 800; font-size: var(--fs-2xs); border-radius: 6px; padding: .15rem .4rem; background: rgba(52,211,153,.18); color: #34d399; flex: none; }
  .m-post { background: rgba(251,191,36,.18); color: #fbbf24; }
  .m-put, .m-patch { background: rgba(56,189,248,.18); color: #38bdf8; }
  .m-delete { background: rgba(248,113,113,.18); color: #f87171; }
  .ep-path { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .auth-tag { display: inline-flex; gap: .25rem; align-items: center; color: #fbbf24; font-size: var(--fs-2xs); flex: none; }
  .ep-from { color: var(--text-faint); flex: none; }
  .tabs { display: flex; gap: .35rem; flex-wrap: wrap; }
  .tabs button { border: 1px solid var(--line, rgba(148,163,184,.2)); background: rgba(255,255,255,.03); color: var(--text-secondary); border-radius: 999px; padding: .4rem .85rem; font-size: var(--fs-xs); font-weight: 700; cursor: pointer; }
  .tabs button.on { background: #b7f04a; color: #10140c; border-color: transparent; }
  .code { background: #05070a; border: 1px solid var(--line, rgba(148,163,184,.18)); border-radius: 12px; padding: .8rem; font-size: var(--fs-2xs); line-height: 1.55; color: #c9d6ce; overflow: auto; max-height: 340px; margin: 0; white-space: pre-wrap; word-break: break-word; }
  .code-actions { display: flex; gap: .5rem; flex-wrap: wrap; }
  .test-form { display: flex; flex-direction: column; gap: .55rem; }
  .error-note { color: #f87171; font-size: var(--fs-xs); margin: 0; }
  .result p { font-size: var(--fs-xs); color: var(--text-secondary); font-family: ui-monospace, monospace; margin: 0 0 .4rem; }
  .status { color: #34d399; font-weight: 800; }
  @media (max-width: 880px) { .cl-head, .cl-grid { grid-template-columns: 1fr; } }
</style>
