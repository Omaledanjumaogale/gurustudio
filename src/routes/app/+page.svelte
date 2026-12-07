<script lang="ts">
  import { goto } from '$app/navigation';
  import { studio } from '$lib/stores/studio.svelte';
  import { STUDIOS, getStudio } from '$lib/data/studios';
  import { getDefaultModel } from '$lib/data/models';
  import { formatNumber, greeting, timeAgo } from '$lib/utils/format';
  import type { Run, StudioSlug } from '$lib/types';
  import Artwork from '$lib/components/Artwork.svelte';
  import RunCard from '$lib/components/RunCard.svelte';
  import RunViewer from '$lib/components/RunViewer.svelte';
  import Glyph from '$lib/components/Glyph.svelte';

  const quickStudios: StudioSlug[] = ['cinema', 'shorts', 'clipping', 'podcast', 'avatars', 'music'];
  let prompt = $state('');
  let activeStudio = $state<StudioSlug>('cinema');
  let selected = $state<Run | null>(null);
  let busy = $state(false);
  let enhancing = $state(false);

  const featured = $derived(studio.runs.filter((run) => run.status === 'complete').slice(0, 6));
  const liveRuns = $derived(studio.runs.filter((run) => run.status === 'rendering' || run.status === 'queued').slice(0, 3));
  const recentProjects = $derived([...studio.projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4));
  const plan = $derived(studio.usage.plan);
  const creditsLeft = $derived(Math.max(0, studio.usage.weeklyCredits - studio.usage.creditsUsed));
const trialLeft = $derived(Math.max(0, studio.usage.trialCap - studio.usage.trialUsed));
  const activeStudioData = $derived(getStudio(activeStudio));
  const defaultModel = $derived(getDefaultModel(activeStudio));

  const suggestions = [
    'A slow-burn Lagos thriller about a radio host who receives tomorrow’s news.',
    'A 20-second product film for a solar lantern, golden hour, no voiceover.',
    'Turn a 42-minute podcast into six vertical clips with one clear storyline.',
    'A full-body avatar pack from one portrait, studio light, 14 angles.'
  ];

  async function enhancePrompt(): Promise<void> {
    if (!prompt.trim() || enhancing) return;
    enhancing = true;
    try {
      const response = await fetch('/api/agent/enhance', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt, studio: activeStudioData?.slug ?? 'image' })
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; prompt?: string; error?: string };
      if (!payload.ok || !payload.prompt) {
        studio.toast(payload.error ?? 'Enhance is unavailable — your draft is unchanged.', 'info');
        return;
      }
      prompt = payload.prompt;
      studio.toast('Draft enhanced with production detail — your idea, sharper.', 'success');
    } catch {
      studio.toast('Enhance is unavailable — your draft is unchanged.', 'info');
    } finally {
      enhancing = false;
    }
  }

  function quickCreate(): void {
    if (!prompt.trim()) { studio.toast('Type a concept first — one line is enough.', 'error'); return; }
    busy = true;
    const run = studio.createRun({ studio: activeStudio, prompt, mode: defaultModel.modes[0], aspect: activeStudio === 'shorts' ? '9:16' : '16:9', duration: 6 });
    busy = false;
    if (run) {
      prompt = '';
      void goto('/app/queue');
    }
  }

  function useSuggestion(text: string): void {
    prompt = text;
  }

  function coverFor(projectId: string, fallback: string): Run | undefined {
    const project = studio.projects.find((item) => item.id === projectId);
    return studio.runs.find((run) => run.id === project?.coverRunId) ?? studio.runs.find((run) => run.projectId === projectId && run.status === 'complete') ?? undefined;
  }
</script>

<svelte:head><title>Overview — GuruStudio</title></svelte:head>

<div class="dash page">
  <header class="dash-head">
    <div>
      <p class="eyebrow">{greeting()}, {studio.profile.name.split(' ')[0]} · {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <h1 class="display">What are we<br /><em>making today?</em></h1>
    </div>
    <div class="head-right">
      <div class="plan-pill"><span class="live-dot"></span>{plan === 'trial' ? 'Free trial' : plan === 'basic' ? 'Studio plan' : 'Enterprise'} <a href="/app/billing">{plan === 'trial' ? 'Load credits' : 'Top up'}</a></div>
      <button class="btn btn-acid" onclick={() => void goto('/app/studio/cinema')}><Glyph name="plus" size={16} /> New project</button>
    </div>
  </header>

  {#if plan === 'trial'}
    <div class="trial-banner">
      <span class="trial-icon"><Glyph name="sparkles" size={16} /></span>
      <p><strong>{Math.max(0, studio.usage.trialCap - studio.usage.trialUsed)} of {studio.usage.trialCap} free outputs left.</strong> Watch and listen as much as you like. Downloads unlock when you subscribe.</p>
      <button onclick={() => studio.upgradeOpen = true}>Choose a plan <Glyph name="arrowRight" size={13} /></button>
    </div>
  {/if}

  <section class="composer">
    <div class="composer-top">
      <div class="studio-tabs scroll-x">
        {#each quickStudios as slug}
          {@const item = getStudio(slug)}
          <button class:active={activeStudio === slug} onclick={() => activeStudio = slug} style={`--accent:${item?.accent}`}>
            <Glyph name={slug} size={14} /> {item?.shortName}
          </button>
        {/each}
        <a href="/app/studio/cinema" class="all-studios">All 14 <Glyph name="arrowRight" size={12} /></a>
      </div>
      <span class="model-badge"><span class="live-dot"></span>{defaultModel.name}</span>
    </div>
    <textarea bind:value={prompt} onkeydown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') quickCreate(); }} rows="3" placeholder={`Describe the ${activeStudioData?.shortName.toLowerCase()} you want to make…`} aria-label="Describe your next production"></textarea>
    <div class="composer-foot">
      <div class="suggestions scroll-x">
        {#each suggestions.slice(0, 3) as suggestion}<button onclick={() => useSuggestion(suggestion)}>{suggestion}</button>{/each}
      </div>
      <div class="composer-actions">
        <button class="enhance-btn" onclick={() => void enhancePrompt()} disabled={enhancing || busy} title="AI enhance — sharpen your draft without changing your idea">
          <Glyph name="sparkle" size={14} />{enhancing ? 'Enhancing…' : 'Enhance'}
        </button>
        <span class="shortcut"><kbd>⌘</kbd><kbd>↵</kbd></span>
        <button class="btn btn-acid" onclick={quickCreate} disabled={busy}>{busy ? 'Directing…' : 'Direct this'} <Glyph name="arrowUpRight" size={15} /></button>
      </div>
    </div>
  </section>

  <section class="metrics">
    <div><span class="micro">{plan === 'trial' ? 'Free outputs' : 'Credits left'}</span><strong class="tabular">{formatNumber(plan === 'trial' ? trialLeft : creditsLeft)}</strong><span class="metric-sub">{plan === 'trial' ? `of ${studio.usage.trialCap} on the trial` : `of ${formatNumber(studio.usage.weeklyCredits)} in your wallet`}</span></div>
    <div><span class="micro">Outputs today</span><strong class="tabular">{studio.usage.dailyOutputs}</strong><span class="metric-sub">unlimited — credits are the meter</span></div>
    <div><span class="micro">Rendering now</span><strong class="tabular">{liveRuns.length.toString().padStart(2, '0')}</strong><span class="metric-sub">{studio.queue.filter((job) => job.status === 'running').length} on the local engine</span></div>
    <div><span class="micro">Projects</span><strong class="tabular">{studio.projects.length.toString().padStart(2, '0')}</strong><span class="metric-sub">{studio.runs.length} runs in the library</span></div>
  </section>

  <div class="dash-grid">
    <div class="dash-main">
      <section class="block">
        <div class="block-head"><div><p class="eyebrow">In production</p><h2 class="display">Continue the story</h2></div><a href="/app/projects" class="text-link">All projects <Glyph name="arrowRight" size={13} /></a></div>
        <div class="project-row">
          {#each recentProjects as project}
            {@const cover = coverFor(project.id, project.title)}
            <a href={`/app/projects/${project.id}`} class="project-card">
              <div class="project-art art-frame">
                {#if cover}<Artwork run={cover} alt={project.title} />{:else}<div class="empty-art" style={`--accent:${project.accent}`}><Glyph name="film" size={24} /></div>{/if}
                <span class="project-status">{project.status}</span>
                <span class="project-shots">{project.shots.length} shots</span>
              </div>
              <h3>{project.title}</h3>
              <p>{project.logline}</p>
              <div class="project-meta"><span>{project.genre}</span><span>{timeAgo(project.updatedAt)}</span></div>
            </a>
          {/each}
        </div>
      </section>

      <section class="block">
        <div class="block-head"><div><p class="eyebrow">Latest renders</p><h2 class="display">Fresh from the studio</h2></div><a href="/app/gallery" class="text-link">Open gallery <Glyph name="arrowRight" size={13} /></a></div>
        {#if featured.length}
          <div class="run-grid">
            {#each featured as run (run.id)}<RunCard {run} onopen={(item) => selected = item} />{/each}
          </div>
        {:else}
          <div class="empty-state"><Glyph name="film" size={26} /><p>No finished renders yet. Direct your first frame above.</p></div>
        {/if}
      </section>
    </div>

    <aside class="dash-side">
      <section class="side-card queue-card">
        <div class="side-head"><div><p class="micro">Live queue</p><h3>On the engine</h3></div><span class="queue-count">{studio.queue.filter((job) => job.status === 'running').length}</span></div>
        {#if liveRuns.length}
          {#each liveRuns as run}
            <button class="queue-row" onclick={() => selected = run}>
              <div class="queue-art"><Artwork {run} alt={run.title} /></div>
              <div class="queue-copy"><strong>{run.title}</strong><span>{run.modelLabel} · {run.progress}%</span><div class="progress-track"><i class="progress-fill" style={`width:${run.progress}%`}></i></div></div>
              <Glyph name="chevronRight" size={14} />
            </button>
          {/each}
        {:else}
          <div class="queue-empty"><span class="status-dot complete"></span><p>Engine idle. Every render is delivered.</p></div>
        {/if}
        <a href="/app/queue" class="side-link">Open render queue <Glyph name="arrowRight" size={13} /></a>
      </section>

      <section class="side-card">
        <div class="side-head"><div><p class="micro">Studio pulse</p><h3>Recent activity</h3></div></div>
        <div class="activity">
          {#each studio.activities.slice(0, 5) as item}
            <div class="activity-row"><span class="activity-dot" class:render={item.kind === 'render'} class:sync={item.kind === 'sync'}></span><div><p>{item.title}</p><span>{item.detail}</span><time>{timeAgo(item.at)}</time></div></div>
          {/each}
        </div>
      </section>

      <section class="side-card quick-actions">
        <div class="side-head"><div><p class="micro">Shortcuts</p><h3>Start somewhere</h3></div></div>
        <a href="/app/studio/clipping"><span><Glyph name="clipping" size={16} /></span><div><strong>Long video → shorts</strong><p>Paste a YouTube URL, find the moment.</p></div><Glyph name="arrowUpRight" size={14} /></a>
        <a href="/app/studio/avatars"><span><Glyph name="avatars" size={16} /></span><div><strong>Photo → avatar pack</strong><p>14 angles, contact sheet, ZIP.</p></div><Glyph name="arrowUpRight" size={14} /></a>
        <a href="/app/studio/podcast"><span><Glyph name="podcast" size={16} /></span><div><strong>Clips → podcast</strong><p>Many sources, one original story.</p></div><Glyph name="arrowUpRight" size={14} /></a>
      </section>
    </aside>
  </div>
</div>

{#if selected}<RunViewer run={selected} onclose={() => selected = null} />{/if}

<style>
  .dash { padding-top: clamp(1.4rem, 3vw, 2rem); }
  .dash-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 1.5rem; margin-bottom: 1.6rem; }
  .dash-head h1 { font-size: clamp(1.9rem, 5vw, 2.9rem); margin: .7rem 0 0; }
  .dash-head h1 em { color: var(--acid-text); font-style: italic; }
  .head-right { display: flex; align-items: center; gap: .6rem; flex-wrap: wrap; justify-content: flex-end; }
  .plan-pill { display: flex; align-items: center; gap: .4rem; height: 34px; padding: 0 .7rem; border: 1px solid var(--border); border-radius: 999px; font-size: var(--fs-sm); color: var(--text-secondary); }
  .plan-pill a { color: var(--acid-text); }
  .trial-banner { display: flex; align-items: center; gap: .7rem; padding: .65rem .8rem; border: 1px solid rgba(52,211,153,.18); background: rgba(52,211,153,.035); border-radius: var(--r-sm); margin-bottom: .7rem; }
  .trial-icon { color: var(--acid-text); display: grid; place-items: center; flex: none; }
  .trial-banner p { margin: 0; flex: 1; font-size: var(--fs-base); line-height: 1.45; color: var(--text-secondary); }
  .trial-banner p strong { color: var(--text-primary); font-weight: 620; }
  .trial-banner button { display: inline-flex; align-items: center; gap: .3rem; border: 0; background: none; color: var(--acid-text); font-size: var(--fs-base); white-space: nowrap; }
  .composer { border: 1px solid var(--border); border-radius: var(--r-md); background: linear-gradient(160deg, var(--surface), var(--surface-soft)); padding: .7rem; margin-bottom: .7rem; }
  .composer-top { display: flex; align-items: center; justify-content: space-between; gap: .7rem; margin-bottom: .55rem; }
  .studio-tabs { display: flex; gap: .2rem; align-items: center; }
  .studio-tabs button { display: inline-flex; align-items: center; gap: .35rem; border: 0; border-radius: var(--r-sm); background: none; color: var(--text-muted); font-size: var(--fs-base); padding: .32rem .48rem; white-space: nowrap; }
  .studio-tabs button:hover { color: var(--text-primary); background: var(--surface); }
  .studio-tabs button.active { color: #04120c; background: var(--accent, #34d399); }
  .studio-tabs button.active :global(svg) { color: currentColor; }
  .all-studios { display: inline-flex; gap: .25rem; align-items: center; font-size: var(--fs-xs); color: var(--text-faint); padding-left: .5rem; border-left: 1px solid var(--border); margin-left: .2rem; white-space: nowrap; }
  .model-badge { display: inline-flex; align-items: center; gap: .35rem; font-size: var(--fs-xs); color: var(--text-muted); background: var(--surface); border: 1px solid var(--border); border-radius: 999px; padding: .25rem .5rem; white-space: nowrap; }
  .composer textarea { width: 100%; border: 0; background: none; resize: none; outline: none; color: var(--text-primary); font-size: clamp(.86rem, 1.2vw, 1rem); line-height: 1.55; padding: .5rem .4rem .2rem; font-family: inherit; }
  .composer textarea::placeholder { color: var(--text-faint); }
  .composer-foot { display: flex; align-items: flex-end; justify-content: space-between; gap: .7rem; padding-top: .5rem; border-top: 1px solid var(--border); }
  .suggestions { display: flex; gap: .3rem; }
  .suggestions button { border: 1px solid var(--border); background: var(--surface-soft); border-radius: 999px; color: var(--text-muted); font-size: var(--fs-xs); padding: .3rem .5rem; white-space: nowrap; max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
  .suggestions button:hover { color: var(--text-primary); border-color: var(--border-strong); }
  .composer-actions { display: flex; align-items: center; gap: .5rem; flex: none; }
  .enhance-btn { display: inline-flex; align-items: center; gap: .35rem; height: 34px; padding: 0 .7rem; border-radius: 999px; border: 1px solid rgba(52,211,153,.4); background: rgba(52,211,153,.08); color: var(--acid-text); font-size: var(--fs-xs); font-weight: 640; cursor: pointer; }
  .enhance-btn:hover { background: rgba(52,211,153,.16); }
  .enhance-btn:disabled { opacity: .55; cursor: wait; }
  .shortcut { display: flex; gap: .15rem; }
  .shortcut kbd { font-size: var(--fs-xs); color: var(--text-faint); border: 1px solid var(--border); border-radius: var(--r-xs); padding: .08rem .2rem; }
  .metrics { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); margin-bottom: 1.5rem; }
  .metrics > div { padding: .8rem 1rem; border-right: 1px solid var(--border); display: flex; flex-direction: column; gap: .2rem; }
  .metrics > div:last-child { border-right: 0; }
  .metrics strong { font-size: var(--fs-2xl); font-weight: 620; letter-spacing: -.035em; line-height: 1.1; }
  .metric-sub { font-size: var(--fs-xs); color: var(--text-faint); }
  .dash-grid { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(270px, .72fr); gap: 1.8rem; align-items: start; }
  .dash-main { min-width: 0; display: flex; flex-direction: column; gap: 2rem; }
  .block-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; margin-bottom: .8rem; }
  .block-head h2 { font-size: clamp(1.4rem, 2.6vw, 2rem); margin: .3rem 0 0; }
  .text-link { display: inline-flex; align-items: center; gap: .3rem; color: var(--text-muted); font-size: var(--fs-base); white-space: nowrap; }
  .text-link:hover { color: var(--acid-text); }
  .project-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: .55rem; }
  .project-card { min-width: 0; }
  .project-art { position: relative; aspect-ratio: 4/3; border-radius: var(--r-sm); border: 1px solid var(--border); }
  .project-art :global(img) { width: 100%; height: 100%; object-fit: cover; transition: transform .5s ease; }
  .project-card:hover .project-art :global(img) { transform: scale(1.04); }
  .empty-art { height: 100%; display: grid; place-items: center; color: var(--accent); background: radial-gradient(circle at 60% 30%, color-mix(in srgb, var(--accent) 14%, transparent), var(--color-panel) 65%); }
  .project-status { position: absolute; z-index: 2; top: .4rem; left: .4rem; background: rgba(5,5,7,.62); border: 1px solid var(--border); border-radius: var(--r-xs); padding: .18rem .28rem; font-size: var(--fs-base); letter-spacing: .08em; text-transform: uppercase; color: var(--text-primary); backdrop-filter: blur(6px); }
  .project-shots { position: absolute; z-index: 2; right: .4rem; bottom: .4rem; font-size: var(--fs-base); color: var(--text-secondary); background: rgba(5,5,7,.55); padding: .18rem .28rem; border-radius: var(--r-xs); }
  .project-card h3 { margin: .55rem 0 .25rem; font-size: var(--fs-xs); font-weight: 620; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .project-card p { margin: 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--text-muted); display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.8em; }
  .project-meta { display: flex; justify-content: space-between; margin-top: .35rem; font-size: var(--fs-xs); color: var(--text-faint); text-transform: uppercase; letter-spacing: .06em; }
  .run-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .7rem; }
  .empty-state { border: 1px dashed var(--border); border-radius: var(--r-sm); padding: 2.4rem 1rem; text-align: center; color: var(--text-muted); }
  .empty-state p { margin: .6rem 0 0; font-size: var(--fs-xs); }
  .dash-side { display: flex; flex-direction: column; gap: .7rem; }
  .side-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .85rem; }
  .side-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: .65rem; }
  .side-head h3 { font-family: var(--font-display); font-size: var(--fs-xl); font-weight: 500; margin: .2rem 0 0; }
  .queue-count { min-width: 22px; height: 22px; border-radius: 50%; background: rgba(52,211,153,.1); color: var(--acid-text); display: grid; place-items: center; font-size: var(--fs-2xs); }
  .queue-row { display: flex; align-items: center; gap: .5rem; width: 100%; border: 0; border-top: 1px solid var(--border-soft); background: none; padding: .5rem 0; text-align: left; color: var(--text-secondary); }
  .queue-art { width: 42px; height: 32px; border-radius: var(--r-xs); overflow: hidden; flex: none; }
  .queue-art :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .queue-copy { display: flex; flex-direction: column; gap: .18rem; flex: 1; min-width: 0; }
  .queue-copy strong { font-size: var(--fs-base); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .queue-copy span { font-size: var(--fs-xs); color: var(--text-muted); }
  .progress-track { height: 2px; margin-top: .22rem; }
  .queue-row > :global(svg) { color: var(--text-faint); }
  .queue-empty { display: flex; gap: .4rem; align-items: center; border-top: 1px solid var(--border-soft); padding: .6rem 0; }
  .queue-empty p { margin: 0; font-size: var(--fs-sm); color: var(--text-muted); }
  .side-link { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-soft); padding-top: .55rem; margin-top: .1rem; font-size: var(--fs-2xs); color: var(--text-muted); }
  .side-link:hover { color: var(--acid-text); }
  .activity { display: flex; flex-direction: column; }
  .activity-row { display: flex; gap: .5rem; padding: .48rem 0; border-top: 1px solid var(--surface); }
  .activity-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--color-sky); margin-top: .35rem; flex: none; }
  .activity-dot.render { background: #34d399; }
  .activity-dot.sync { background: var(--color-violet); }
  .activity-row > div { min-width: 0; }
  .activity-row p { margin: 0; font-size: var(--fs-base); color: var(--text-secondary); }
  .activity-row span { display: block; font-size: var(--fs-xs); color: var(--text-faint); margin-top: .12rem; line-height: 1.4; }
  .activity-row time { display: block; font-size: var(--fs-2xs); color: #55534e; margin-top: .15rem; }
  .quick-actions > a { display: flex; align-items: center; gap: .5rem; padding: .5rem 0; border-top: 1px solid var(--surface); }
  .quick-actions > a > span { width: 28px; height: 28px; border-radius: var(--r-sm); display: grid; place-items: center; background: rgba(52,211,153,.07); color: var(--acid-text); flex: none; }
  .quick-actions > a > div { flex: 1; min-width: 0; }
  .quick-actions strong { display: block; font-size: var(--fs-sm); font-weight: 600; color: var(--text-secondary); }
  .quick-actions p { margin: .1rem 0 0; font-size: var(--fs-xs); color: var(--text-faint); }
  .quick-actions > a > :global(svg) { color: var(--text-faint); }
  .quick-actions > a:hover > :global(svg) { color: var(--acid-text); }
  @media (max-width: 1180px) { .project-row { grid-template-columns: repeat(3, 1fr); } .project-card:nth-child(4) { display: none; } .run-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 1000px) { .dash-grid { grid-template-columns: 1fr; } .dash-side { display: grid; grid-template-columns: 1fr 1fr; align-items: start; } .quick-actions { grid-column: span 2; } }
  @media (max-width: 760px) {
    .dash-head { flex-direction: column; align-items: flex-start; }
    .head-right { width: 100%; justify-content: space-between; }
    .metrics { grid-template-columns: 1fr 1fr; } .metrics > div:nth-child(2) { border-right: 0; } .metrics > div:nth-child(-n+2) { border-bottom: 1px solid var(--border); }
    .project-row { grid-template-columns: 1fr 1fr; } .project-card:nth-child(4) { display: block; } .project-card:nth-child(3) { display: none; }
    .run-grid { grid-template-columns: 1fr 1fr; }
    .composer-foot { flex-direction: column; align-items: stretch; } .suggestions { overflow-x: auto; } .composer-actions { justify-content: flex-end; }
    .studio-tabs { padding-bottom: .2rem; } .model-badge { display: none; }
    .dash-side { grid-template-columns: 1fr; } .quick-actions { grid-column: auto; }
  }
  @media (max-width: 480px) {
    .run-grid { grid-template-columns: 1fr; } .project-row { grid-template-columns: 1fr 1fr; } .project-card:nth-child(3) { display: block; } .project-card:nth-child(4) { display: none; }
    .trial-banner { align-items: flex-start; flex-wrap: wrap; } .trial-banner button { margin-left: 1.4rem; }
  }
</style>
