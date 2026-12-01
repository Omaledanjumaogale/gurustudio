<script lang="ts">
  import { studio } from '$lib/stores/studio.svelte';
  import { getStudio } from '$lib/data/studios';
  import { timeAgo } from '$lib/utils/format';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import type { QueueJob, Run } from '$lib/types';
  import Artwork from '$lib/components/Artwork.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import RunViewer from '$lib/components/RunViewer.svelte';

  let selected = $state<Run | null>(null);
  let tab = $state<'active' | 'done'>('active');

  const activeJobs = $derived(studio.queue.filter((job) => job.status === 'running' || job.status === 'waiting'));
  const doneJobs = $derived(studio.queue.filter((job) => job.status === 'done' || job.status === 'failed'));
  const running = $derived(studio.queue.filter((job) => job.status === 'running').length);
  const waiting = $derived(studio.queue.filter((job) => job.status === 'waiting').length);
  const visible = $derived(tab === 'active' ? activeJobs : doneJobs);

  function runFor(job: QueueJob): Run | undefined {
    return studio.runs.find((run) => run.id === job.runId);
  }

  function specFor(job: QueueJob): ArtworkSpec {
    const run = runFor(job);
    return { seed: run?.seed ?? 9911, studio: job.studio, title: job.title, prompt: run?.prompt ?? job.title, accent: run?.accent ?? '#d7ff48', aspect: run?.aspect ?? '16:9', kind: run?.modelLabel ?? 'render', label: 'QUEUE' } as ArtworkSpec;
  }

  function openJob(job: QueueJob): void {
    const run = runFor(job);
    if (run) selected = run;
    else studio.toast('The render record is no longer available.', 'error');
  }

  function cancel(job: QueueJob): void {
    studio.cancelRun(job.runId);
  }

  function retry(job: QueueJob): void {
    studio.retryRun(job.runId);
  }
</script>

<svelte:head><title>Render queue — GuruStudio</title></svelte:head>

<div class="page queue-page">
  <header class="page-head">
    <div><p class="eyebrow">Workspace / Queue</p><h1 class="display">The render<br /><em>engine.</em></h1><p>Every shot is checkpointed as it renders. If a provider stalls, the agent reroutes the job and continues from the last good frame.</p></div>
    <div class="engine-card"><div class="engine-top"><span class="live-dot"></span><strong>Engine online</strong><span class="mono">v2.4</span></div><div class="engine-stats"><div><strong>{running}</strong><span>running</span></div><div><strong>{waiting}</strong><span>queued</span></div><div><strong>6</strong><span>cloud workers</span></div></div><div class="engine-foot"><Glyph name="cloud" size={11} /> auto-fallback across 12 routes</div></div>
  </header>

  <div class="queue-tabs"><button class:on={tab === 'active'} onclick={() => tab = 'active'}>Active <span>{activeJobs.length}</span></button><button class:on={tab === 'done'} onclick={() => tab = 'done'}>Completed <span>{doneJobs.length}</span></button></div>

  <div class="queue-body">
    <div class="queue-list">
      {#if visible.length}
        {#each visible as job (job.id)}
          <article class="job" class:done={job.status === 'done'} class:failed={job.status === 'failed'}>
            <button class="job-art" onclick={() => openJob(job)} aria-label={`Open ${job.title}`}><Artwork spec={specFor(job)} alt={job.title} />{#if job.status === 'running'}<span class="job-live"><span class="live-dot"></span>{job.progress}%</span>{/if}</button>
            <div class="job-body">
              <div class="job-head"><div><p class="micro">{getStudio(job.studio)?.name} · {job.status}</p><h2>{job.title}</h2></div><span class="eta">{job.status === 'running' ? `ETA ${job.eta}` : job.status === 'waiting' ? 'Waiting for a worker' : job.status === 'done' ? 'Ready' : 'Failed'}</span></div>
              <div class="job-progress"><div class="progress-track"><div class="progress-fill" style={`width:${job.progress}%`}></div></div><span class="mono">{job.progress}%</span></div>
              <div class="job-meta"><span><Glyph name="clock" size={11} /> started {timeAgo(job.startedAt)}</span>{#if runFor(job)}<span><Glyph name="layers" size={11} /> {runFor(job)?.modelLabel}</span><span><Glyph name="timer" size={11} /> {runFor(job)?.duration}s</span>{/if}<div class="job-actions">{#if job.status === 'done' || job.status === 'failed'}<button onclick={() => retry(job)}><Glyph name="refresh" size={11} /> {job.status === 'done' ? 'Render again' : 'Retry'}</button>{:else}<button onclick={() => cancel(job)}><Glyph name="close" size={11} /> Cancel</button>{/if}<button onclick={() => openJob(job)}>Open <Glyph name="arrowRight" size={11} /></button></div></div>
            </div>
          </article>
        {/each}
      {:else}
        <div class="empty"><Glyph name="queue" size={24} /><h2>{tab === 'active' ? 'The queue is clear' : 'Nothing finished yet'}</h2><p>{tab === 'active' ? 'Start a render in any studio and it will appear here with live progress.' : 'Completed renders will collect here.'}</p><a class="btn btn-acid" href="/app/studio/cinema"><Glyph name="sparkles" size={14} /> Start a render</a></div>
      {/if}
    </div>

    <aside class="queue-side">
      <div class="side-card"><p class="micro">Throughput</p><div class="mini-bars">{#each Array(24) as _, index}<span style={`height:${18 + ((index * 37) % 70)}%`} class:on={index > 18}></span>{/each}</div><div class="side-row"><span>Last hour</span><strong>{doneJobs.length} finished</strong></div><div class="side-row"><span>Providers</span><strong>healthy</strong></div><div class="side-row"><span>Auto-retry</span><strong>on</strong></div></div>
      <div class="side-card"><p class="micro">Checkpoints</p><p class="side-copy">Each shot is written to this browser as it completes. Closing the tab will not lose a finished frame.</p><div class="checkpoint"><Glyph name="checkCircle" size={12} /><span>Last checkpoint</span><strong>{doneJobs[0] ? timeAgo(doneJobs[0].startedAt) : '—'}</strong></div></div>
      <div class="side-card"><p class="micro">Routing</p><div class="route-row"><span class="route-orb">LTX</span><span>LTX-2 · primary</span><strong>ready</strong></div><div class="route-row"><span class="route-orb">WAN</span><span>Wan 2.2 · fallback</span><strong>ready</strong></div><div class="route-row"><span class="route-orb">K90</span><span>Kling 3 · overflow</span><strong>ready</strong></div></div>
    </aside>
  </div>
</div>

{#if selected}<RunViewer run={selected} onclose={() => selected = null} />{/if}

<style>
  .page-head { display: grid; grid-template-columns: 1.2fr .8fr; gap: 1.4rem; align-items: end; padding-bottom: 1.2rem; border-bottom: 1px solid rgba(255,255,255,.09); }
  .page-head h1 { font-size: clamp(2.8rem, 5.4vw, 5rem); margin: .45rem 0; line-height: .94; } .page-head h1 em { color: #d7ff48; font-style: italic; }
  .page-head p:not(.eyebrow) { color: #85837c; font-size: .7rem; line-height: 1.65; max-width: 60ch; margin: 0; }
  .engine-card { border: 1px solid rgba(215,255,72,.18); border-radius: 8px; background: linear-gradient(150deg, rgba(215,255,72,.05), rgba(255,255,255,.012)); padding: .65rem .75rem; }
  .engine-top { display: flex; align-items: center; gap: .35rem; font-size: .6rem; } .engine-top strong { font-weight: 550; } .engine-top .mono { margin-left: auto; color: #5f5d58; font-size: .48rem; }
  .engine-stats { display: flex; gap: 1.2rem; padding: .55rem 0; } .engine-stats div { display: flex; flex-direction: column; } .engine-stats strong { font-size: 1.2rem; font-weight: 560; line-height: 1; } .engine-stats span { font-size: .45rem; color: #6f6d67; }
  .engine-foot { display: flex; align-items: center; gap: .25rem; border-top: 1px solid rgba(215,255,72,.13); padding-top: .4rem; font-size: .48rem; color: #77756f; }
  .queue-tabs { display: flex; gap: .3rem; margin: .8rem 0 .6rem; }
  .queue-tabs button { border: 1px solid rgba(255,255,255,.08); background: none; border-radius: 999px; padding: .22rem .5rem; color: #77756f; font-size: .55rem; }
  .queue-tabs button.on { color: #d7ff48; border-color: rgba(215,255,72,.3); background: rgba(215,255,72,.04); } .queue-tabs button span { color: #5f5d58; margin-left: .15rem; }
  .queue-body { display: grid; grid-template-columns: 1fr 280px; gap: .9rem; align-items: start; }
  .queue-list { display: flex; flex-direction: column; gap: .5rem; }
  .job { display: grid; grid-template-columns: 150px 1fr; gap: .55rem; border: 1px solid rgba(255,255,255,.085); border-radius: 7px; background: rgba(255,255,255,.012); overflow: hidden; }
  .job-art { position: relative; border: 0; padding: 0; background: #0b0b0e; min-height: 110px; } .job-art :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .job-live { position: absolute; left: .35rem; bottom: .35rem; display: inline-flex; align-items: center; gap: .2rem; background: rgba(4,4,6,.66); border-radius: 2px; padding: .12rem .22rem; font-size: .47rem; color: #d7ff48; }
  .job-body { padding: .5rem .55rem .5rem .1rem; min-width: 0; } .job-head { display: flex; justify-content: space-between; gap: .4rem; align-items: flex-start; }
  .job-head h2 { font-size: .72rem; font-weight: 560; margin: .12rem 0 0; } .eta { font-size: .47rem; color: #6f6d67; white-space: nowrap; }
  .job.done .eta { color: #d7ff48; } .job.failed .eta { color: #ff8caa; }
  .job-progress { display: flex; align-items: center; gap: .35rem; margin: .45rem 0; } .job-progress .progress-track { flex: 1; } .job-progress > span { font-size: .45rem; color: #77756f; min-width: 28px; text-align: right; }
  .job-meta { display: flex; align-items: center; gap: .55rem; flex-wrap: wrap; font-size: .45rem; color: #5f5d58; } .job-meta > span { display: inline-flex; align-items: center; gap: .15rem; }
  .job-actions { display: flex; gap: .35rem; margin-left: auto; } .job-actions button { border: 0; background: none; color: #85837c; font-size: .47rem; display: inline-flex; align-items: center; gap: .15rem; } .job-actions button:hover { color: #d7ff48; }
  .queue-side { display: flex; flex-direction: column; gap: .55rem; } .side-card { border: 1px solid rgba(255,255,255,.085); border-radius: 7px; background: rgba(255,255,255,.012); padding: .6rem; }
  .mini-bars { display: flex; align-items: flex-end; gap: 3px; height: 58px; margin: .3rem 0 .5rem; } .mini-bars span { flex: 1; background: rgba(255,255,255,.09); border-radius: 1px; } .mini-bars span.on { background: rgba(215,255,72,.42); }
  .side-row { display: flex; justify-content: space-between; padding: .22rem 0; border-bottom: 1px solid rgba(255,255,255,.045); font-size: .5rem; color: #6f6d67; } .side-row:last-child { border: 0; } .side-row strong { color: #a19f98; font-weight: 500; }
  .side-copy { font-size: .53rem; line-height: 1.55; color: #77756f; margin: .25rem 0 .45rem; }
  .checkpoint { display: flex; align-items: center; gap: .25rem; font-size: .48rem; color: #5f5d58; } .checkpoint :global(svg) { color: #d7ff48; } .checkpoint strong { margin-left: auto; color: #93918a; font-weight: 500; }
  .route-row { display: flex; align-items: center; gap: .35rem; padding: .28rem 0; border-bottom: 1px solid rgba(255,255,255,.045); font-size: .5rem; color: #93918a; } .route-row:last-child { border: 0; } .route-row strong { margin-left: auto; color: #d7ff48; font-size: .45rem; font-weight: 500; }
  .route-orb { width: 23px; height: 23px; border-radius: 4px; display: grid; place-items: center; background: rgba(255,255,255,.05); font-size: .42rem; color: #a19f98; }
  .empty { display: flex; flex-direction: column; align-items: center; text-align: center; border: 1px dashed rgba(255,255,255,.12); border-radius: 9px; padding: 2.6rem 1rem; } .empty :global(svg) { color: #d7ff48; } .empty h2 { font-family: var(--font-display); font-weight: 400; font-size: 1.7rem; margin: .5rem 0 .2rem; } .empty p { color: #77756f; font-size: .6rem; margin: 0 0 .8rem; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .queue-body { grid-template-columns: 1fr; } .queue-side { display: grid; grid-template-columns: 1fr 1fr; } }
  @media (max-width: 640px) { .job { grid-template-columns: 100px 1fr; } .queue-side { grid-template-columns: 1fr; } .job-meta { gap: .35rem; } .job-actions { width: 100%; margin-left: 0; } }
</style>
