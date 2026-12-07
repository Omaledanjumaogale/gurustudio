<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import type { Run } from '$lib/types';
  import Glyph from '../Glyph.svelte';

  interface Node { id: string; name: string; role: string; tools: string; accent: string; on: boolean; }
  let { onopen } : { onopen: (run: Run) => void } = $props();
  let brief = $state('Turn the Northstar interview tapes into a 90-second brand film with a consistent narrator and a quiet, human score.');
  let nodes = $state<Node[]>([
    { id: 'research', name: 'Research', role: 'Read sources, extract themes', tools: 'web · transcripts', accent: 'var(--color-sky)', on: true },
    { id: 'director', name: 'Director', role: 'Lock the treatment and tone', tools: 'ViMax planner', accent: '#34d399', on: true },
    { id: 'writer', name: 'Screenwriter', role: 'Write narration and shot beats', tools: 'agent · script', accent: '#f4c76b', on: true },
    { id: 'cast', name: 'Casting', role: 'Lock character and voice identity', tools: 'character lock', accent: '#ff8caa', on: true },
    { id: 'render', name: 'Render', role: 'Route every shot to the best model', tools: '960 routes', accent: 'var(--color-violet)', on: true },
    { id: 'sound', name: 'Sound', role: 'Score, dub and mix', tools: 'voice · music', accent: '#6fe3c1', on: true },
    { id: 'qc', name: 'Continuity QC', role: 'Check faces, wardrobe and captions', tools: 'vision pass', accent: '#f4a26b', on: true },
    { id: 'deliver', name: 'Delivery', role: 'Cut masters and verticals', tools: 'export · ZIP', accent: 'var(--text-primary)', on: true }
  ]);
  let running = $state(false);
  let lastRun = $state<Run | null>(null);

  const active = $derived(nodes.filter((node) => node.on));
  const credits = $derived(active.length * 6);

  function toggle(id: string): void {
    nodes = nodes.map((node) => node.id === id ? { ...node, on: !node.on } : node);
  }

  function runWorkflow(): void {
    if (!brief.trim()) { studio.toast('Give the workflow a brief.', 'error'); return; }
    if (!active.length) { studio.toast('Enable at least one node.', 'error'); return; }
    running = true;
    const run = studio.createRun({
      studio: 'workflows',
      prompt: `${brief} Run the ${active.length}-node pipeline: ${active.map((node) => node.name).join(' → ')}. Each node hands structured output to the next; stop and ask if continuity cannot be resolved.`,
      mode: 'Agent pipeline',
      aspect: '16:9',
      duration: 6,
      title: 'Northstar pipeline',
    });
    running = false;
    if (run) { lastRun = run; onopen(run); }
  }
</script>

<section class="workflow-panel">
  <div class="panel-head"><div><p class="eyebrow">Agent workflows</p><h2 class="display">A crew of agents,<br /><em>one call sheet.</em></h2></div><p>Chain the director, writer, casting, render and QC agents into one pipeline. Every node can call a model, an MCP tool or a human approval gate.</p></div>

  <div class="flow-grid">
    <div class="flow-canvas">
      <div class="canvas-head"><span class="micro">Pipeline / Northstar</span><span class="flow-state"><span class="live-dot"></span>{active.length} nodes live</span></div>
      <div class="flow-line">
        {#each nodes as node, index}
          <div class="node-wrap">
            <button class="flow-node" class:off={!node.on} onclick={() => toggle(node.id)} style={`--accent:${node.accent}`}>
              <span class="node-glyph"><Glyph name={node.id === 'research' ? 'search' : node.id === 'director' ? 'cinema' : node.id === 'writer' ? 'film' : node.id === 'cast' ? 'users' : node.id === 'render' ? 'layers' : node.id === 'sound' ? 'audioWave' : node.id === 'qc' ? 'scanFace' : 'archive'} size={14} /></span>
              <div><strong>{node.name}</strong><span>{node.role}</span></div>
              <span class="node-switch" class:on={node.on}></span>
            </button>
            {#if index < nodes.length - 1}<span class="connector"><i></i><Glyph name="chevronRight" size={10} /></span>{/if}
          </div>
        {/each}
      </div>
      <div class="flow-foot"><span><Glyph name="plug" size={11} /> {active.length} tools attached</span><span><Glyph name="zap" size={11} /> {credits} credits / run</span><span><Glyph name="admin" size={11} /> approval gate on delivery</span></div>
    </div>

    <div class="flow-config">
      <label class="label" for="flow-brief">Workflow brief</label>
      <textarea id="flow-brief" bind:value={brief} rows="4"></textarea>
      <div class="flow-summary">
        <p class="micro">This run</p>
        <div><span>Nodes</span><strong>{active.length}</strong></div>
        <div><span>Estimated credits</span><strong>{credits}</strong></div>
        <div><span>Delivery</span><strong>Master + 9:16</strong></div>
        <div><span>Continuity</span><strong>Character lock</strong></div>
      </div>
      <button class="btn btn-acid run" onclick={runWorkflow} disabled={running}>{#if running}<Glyph name="loader" size={14} class="spin" /> Starting pipeline…{:else}<Glyph name="workflow" size={15} /> Run workflow{/if}</button>
      <p class="flow-note"><Glyph name="info" size={11} /> The pipeline pauses at any node that cannot resolve a continuity or licensing check. You can approve, edit, or reroute that node.</p>
      {#if lastRun}<button class="last-run" onclick={() => lastRun && onopen(lastRun)}><span class="live-dot"></span> Last run: {lastRun.title} <Glyph name="arrowRight" size={12} /></button>{/if}
    </div>
  </div>
</section>

<style>
  .workflow-panel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: clamp(.9rem, 2vw, 1.25rem); margin-top: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1.5rem; align-items: end; margin-bottom: 1rem; }
  .panel-head h2 { font-size: clamp(1.4rem, 3.4vw, 2rem); margin: .35rem 0 0; }
  .panel-head h2 em { color: var(--acid-text); font-style: italic; }
  .panel-head > p { margin: 0 0 .2rem; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; max-width: 48ch; }
  .flow-grid { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1rem; align-items: start; }
  .flow-canvas { border: 1px solid var(--border); border-radius: var(--r-sm); background: radial-gradient(circle at 30% 30%, rgba(52,211,153,.045), transparent 45%), rgba(0,0,0,.16); padding: .7rem; }
  .canvas-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: .6rem; }
  .flow-state { display: inline-flex; align-items: center; gap: .3rem; font-size: var(--fs-2xs); color: var(--text-muted); }
  .flow-line { display: flex; flex-direction: column; }
  .node-wrap { display: flex; flex-direction: column; }
  .flow-node { display: flex; align-items: center; gap: .45rem; text-align: left; border: 1px solid var(--border); border-left: 2px solid var(--accent); border-radius: var(--r-xs); background: var(--surface); padding: .4rem .45rem; color: var(--text-secondary); }
  .flow-node:hover { background: var(--surface); }
  .flow-node.off { opacity: .38; border-left-color: #444; }
  .node-glyph { width: 26px; height: 26px; border-radius: var(--r-xs); display: grid; place-items: center; background: var(--surface); color: var(--accent); flex: none; }
  .flow-node > div { flex: 1; min-width: 0; }
  .flow-node strong { display: block; font-size: var(--fs-sm); font-weight: 610; }
  .flow-node span { display: block; font-size: var(--fs-base); color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .node-switch { width: 20px; height: 11px; border-radius: 999px; background: var(--border); position: relative; flex: none; }
  .node-switch::after { content: ''; position: absolute; top: 2px; left: 2px; width: 7px; height: 7px; border-radius: 50%; background: var(--text-muted); transition: transform .18s ease, background .18s ease; }
  .node-switch.on { background: rgba(52,211,153,.18); }
  .node-switch.on::after { transform: translateX(9px); background: #34d399; }
  .connector { display: flex; align-items: center; gap: .3rem; padding-left: 13px; height: 13px; color: #444; }
  .connector i { width: 1px; height: 100%; background: var(--border); }
  .flow-foot { display: flex; gap: .7rem; flex-wrap: wrap; border-top: 1px solid var(--border); margin-top: .5rem; padding-top: .5rem; font-size: var(--fs-base); color: var(--text-faint); }
  .flow-foot span { display: inline-flex; align-items: center; gap: .2rem; }
  .flow-config { border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.14); padding: .8rem; }
  textarea { width: 100%; border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.2); color: var(--text-primary); font-size: var(--fs-base); line-height: 1.55; padding: .5rem; resize: vertical; font-family: inherit; outline: 0; }
  textarea:focus { border-color: rgba(52,211,153,.35); }
  .flow-summary { border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); margin: .6rem 0; padding: .45rem 0; }
  .flow-summary > div { display: flex; justify-content: space-between; padding: .18rem 0; font-size: var(--fs-xs); color: var(--text-muted); }
  .flow-summary strong { color: var(--text-primary); font-weight: 600; font-size: var(--fs-xs); }
  .run { width: 100%; }
  .flow-note { display: flex; gap: .25rem; align-items: flex-start; margin: .5rem 0 0; font-size: var(--fs-base); line-height: 1.5; color: var(--text-faint); }
  .last-run { display: flex; align-items: center; gap: .3rem; width: 100%; border: 1px solid rgba(52,211,153,.16); border-radius: var(--r-xs); background: rgba(52,211,153,.025); padding: .35rem .45rem; color: var(--text-secondary); font-size: var(--fs-xs); margin-top: .4rem; }
  .last-run :global(svg) { margin-left: auto; color: var(--acid-text); }
  @media (max-width: 880px) { .panel-head, .flow-grid { grid-template-columns: 1fr; gap: .8rem; } }
</style>
