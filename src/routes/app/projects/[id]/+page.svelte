<script lang="ts">
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { studio } from '$lib/stores/studio.svelte';
  import { getStudio } from '$lib/data/studios';
  import { storyboardToSrt } from '$lib/engine/render';
  import { downloadBlob, formatNumber, timeAgo } from '$lib/utils/format';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import type { Project, Run, Shot, StoryboardPlan } from '$lib/types';
  import Artwork from '$lib/components/Artwork.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import RunCard from '$lib/components/RunCard.svelte';
  import RunViewer from '$lib/components/RunViewer.svelte';

  const project = $derived(studio.projects.find((item) => item.id === $page.params.id));
  const projectRuns = $derived(studio.runs.filter((run) => run.projectId === project?.id));
  const generated = $derived(project?.shots.filter((shot) => shot.status === 'generated').length ?? 0);
  const totalDuration = $derived(project?.shots.reduce((sum, shot) => sum + shot.duration, 0) ?? 0);
  const openRuns = $derived(projectRuns.filter((run) => run.status === 'queued' || run.status === 'rendering').length);
  let selectedRun = $state<Run | null>(null);
  let busy = $state(false);

  const statusOptions: Array<{ value: Project['status']; label: string }> = [
    { value: 'development', label: 'Development' }, { value: 'storyboard', label: 'Storyboard' },
    { value: 'rendering', label: 'Rendering' }, { value: 'review', label: 'In review' }, { value: 'delivered', label: 'Delivered' }
  ];

  const plan = $derived(project ? {
    title: project.title, logline: project.logline, genre: project.genre,
    characters: project.characters, shots: project.shots,
    directorNotes: `Keep ${project.characters[0]?.name ?? 'the lead'} visually consistent across every cut. Preserve the tone of the logline and protect the final line.`,
    estimatedCredits: Math.round(totalDuration * 18), accent: project.accent, seed: project.seed
  } as StoryboardPlan : null);

  function coverSpec(item: Project): ArtworkSpec {
    return { seed: item.seed, studio: item.studio, title: item.title, prompt: item.logline, accent: item.accent, aspect: '16:9', kind: item.genre, label: `GURU / ${getStudio(item.studio)?.shortName.toUpperCase() ?? 'FILM'}` } as ArtworkSpec;
  }

  function shotSpec(item: Shot): ArtworkSpec {
    return { seed: item.seed, studio: project?.studio ?? 'cinema', title: `${String(item.index + 1).padStart(2, '0')} / ${item.title}`, prompt: item.description, accent: item.accent, aspect: '16:9', kind: item.camera, label: 'SHOT' } as ArtworkSpec;
  }

  /** The rendered run for a shot, when it exists — gives the board real frames. */
  function shotRun(item: Shot): Run | undefined {
    if (!project) return undefined;
    return studio.runs.find((run) => run.projectId === project.id && run.title.endsWith(`Shot ${String(item.index + 1).padStart(2, '0')}`) && run.media?.url);
  }

  function setStatus(value: string): void {
    if (!project) return;
    studio.updateProject(project.id, { status: value as Project['status'] });
    studio.toast(`Project moved to ${statusOptions.find((option) => option.value === value)?.label ?? value}.`, 'success');
  }

  function toggleLock(characterId: string): void {
    if (!project) return;
    studio.updateProject(project.id, { characters: project.characters.map((person) => person.id === characterId ? { ...person, locked: !person.locked } : person) });
  }

  function renderSequence(): void {
    if (!project) return;
    const run = studio.createRun({
      studio: project.studio,
      prompt: `${project.logline} Render the full ${project.shots.length}-shot sequence, preserving character identity and the established grade.`,
      mode: 'Multi-shot film',
      aspect: '16:9',
      duration: Math.max(6, Math.min(30, Math.round(totalDuration / Math.max(1, project.shots.length)))),
      audio: true,
      projectId: project.id,
      title: `${project.title} — Sequence`
    });
    if (run) selectedRun = run;
  }

  function renderShot(shot: Shot): void {
    if (!project) return;
    const run = studio.createRun({
      studio: project.studio,
      prompt: `${project.logline} Shot ${shot.index + 1}: ${shot.description} Camera: ${shot.camera}. Keep continuity with the project cast and grade.`,
      mode: 'Image to video',
      aspect: '16:9',
      duration: Math.max(4, Math.min(10, shot.duration)),
      audio: true,
      projectId: project.id,
      title: `${project.title} — Shot ${String(shot.index + 1).padStart(2, '0')}`
    });
    if (run) selectedRun = run;
  }

  function downloadSrt(): void {
    if (!plan || !project) return;
    if (!studio.gateDownload()) return;
    downloadBlob(new Blob([storyboardToSrt(plan)], { type: 'application/x-subrip' }), `${project.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.srt`);
  }

  function remove(): void {
    if (!project) return;
    if (!confirm(`Delete “${project.title}”?`)) return;
    studio.deleteProject(project.id);
    void goto('/app/projects');
  }
</script>

<svelte:head><title>{project?.title ?? 'Project'} — GuruStudio</title></svelte:head>

{#if project}
  <div class="page project-page">
    <nav class="crumbs"><a href="/app/projects">Projects</a><Glyph name="chevronRight" size={11} /><span class="current">{project.title}</span></nav>

    <header class="project-head">
      <div class="cover"><Artwork run={studio.runs.find((item) => item.id === project.coverRunId)} spec={coverSpec(project)} alt={project.title} /><span class="cover-label">{getStudio(project.studio)?.shortName} / {project.genre}</span></div>
      <div class="head-copy">
        <p class="eyebrow">Project / {project.id.toUpperCase()}</p>
        <h1 class="display">{project.title}</h1>
        <p class="logline">{project.logline}</p>
        <div class="meta-row">
          <label class="status-select"><span class="live-dot"></span><select value={project.status} onchange={(event) => setStatus((event.currentTarget as HTMLSelectElement).value)} aria-label="Project status">{#each statusOptions as option}<option value={option.value}>{option.label}</option>{/each}</select></label>
          <span><Glyph name="scene" size={12} /> {project.shots.length} shots</span>
          <span><Glyph name="clock" size={12} /> {totalDuration}s runtime</span>
          <span><Glyph name="users" size={12} /> {project.characters.length} cast</span>
          <span><Glyph name="refresh" size={12} /> {timeAgo(project.updatedAt)}</span>
        </div>
        <div class="head-actions">
          <button class="btn btn-acid" onclick={renderSequence}><Glyph name="sparkles" size={15} /> Render sequence</button>
          <button class="btn btn-ghost" onclick={() => goto(`/app/studio/${project.studio}`)}><Glyph name="filmStrip" size={14} /> Open studio</button>
          <button class="btn btn-ghost" onclick={downloadSrt}><Glyph name={studio.canDownload() ? 'captions' : 'lock'} size={14} /> SRT</button>
          <button class="icon-btn danger" title="Delete project" onclick={remove}><Glyph name="trash" size={14} /></button>
        </div>
      </div>
    </header>

    <section class="progress-band">
      <div class="progress-copy"><p class="micro">Sequence progress</p><strong>{generated} of {project.shots.length} shots generated</strong></div>
      <div class="progress-track"><div class="progress-fill" style={`width:${project.shots.length ? (generated / project.shots.length) * 100 : 0}%`}></div></div>
      <div class="band-stats"><div><span>Open renders</span><strong>{openRuns}</strong></div><div><span>Estimated credits</span><strong>{formatNumber(plan?.estimatedCredits ?? 0)}</strong></div><div><span>Seed</span><strong class="mono">{project.seed.toString(36).toUpperCase()}</strong></div></div>
    </section>

    <div class="project-body">
      <div class="main-col">
        <section class="section">
          <div class="section-head"><div><p class="eyebrow">Shot plan</p><h2 class="display">The sequence</h2></div><span class="micro">Click a shot to render it on its own</span></div>
          <div class="shot-grid">
            {#each project.shots as shot (shot.id)}
              <article class="shot-card" class:generated={shot.status === 'generated'}>
                <button class="shot-art" onclick={() => renderShot(shot)} title={`Render shot ${shot.index + 1}`}><Artwork run={shotRun(shot)} spec={shotSpec(shot)} alt={shot.title} /><span class="shot-index">{String(shot.index + 1).padStart(2, '0')}</span><span class="shot-play"><Glyph name="play" size={14} /></span></button>
                <div class="shot-body"><div class="shot-top"><h3>{shot.title}</h3><span class:ready={shot.status === 'generated'}>{shot.status}</span></div><p>{shot.description}</p><div class="shot-meta"><span>{shot.camera}</span><span>{shot.duration}s</span></div></div>
              </article>
            {/each}
          </div>
        </section>

        {#if project.characters.length}
          <section class="section">
            <div class="section-head"><div><p class="eyebrow">Casting</p><h2 class="display">The faces</h2></div><span class="micro">Locked characters carry into every shot</span></div>
            <div class="cast-grid">
              {#each project.characters as person (person.id)}
                <article class="cast-card">
                  <div class="cast-art" style={`--seed:${person.seed}`}>{person.name.slice(0, 1)}</div>
                  <div><strong>{person.name}</strong><span>{person.role}</span><p>{person.description}</p></div>
                  <button class="lock" class:locked={person.locked} onclick={() => toggleLock(person.id)}>{#if person.locked}<Glyph name="lock" size={11} /> locked{:else}<Glyph name="user" size={11} /> lock{/if}</button>
                </article>
              {/each}
            </div>
          </section>
        {/if}

        {#if projectRuns.length}
          <section class="section">
            <div class="section-head"><div><p class="eyebrow">Renders</p><h2 class="display">Cut from this project</h2></div></div>
            <div class="run-grid">{#each projectRuns as run (run.id)}<RunCard {run} onopen={(item) => selectedRun = item} />{/each}</div>
          </section>
        {/if}
      </div>

      <aside class="side-col">
        <div class="side-card"><p class="micro">Director notes</p><p class="notes">{plan?.directorNotes}</p></div>
        <div class="side-card"><p class="micro">Continuity</p><div class="check-row"><span>Character lock</span><Glyph name="checkCircle" size={13} /></div><div class="check-row"><span>Wardrobe</span><Glyph name="checkCircle" size={13} /></div><div class="check-row"><span>Colour grade</span><Glyph name="checkCircle" size={13} /></div><div class="check-row"><span>Caption safe area</span><Glyph name="checkCircle" size={13} /></div></div>
        <div class="side-card"><p class="micro">Agent</p><div class="agent-row"><span class="agent-orb"><Glyph name="sparkles" size={13} /></span><div><strong>ViMax director</strong><span>Watching continuity, cost and shot coverage.</span></div></div><button class="btn btn-ghost small" onclick={renderSequence}><Glyph name="workflow" size={13} /> Ask for a coverage pass</button></div>
      </aside>
    </div>
  </div>
  {#if selectedRun}<RunViewer run={selectedRun} onclose={() => selectedRun = null} />{/if}
{:else}
  <div class="page missing"><Glyph name="warning" size={24} /><h1 class="display">Project not found.</h1><p>It may have been deleted from this browser. Start a new one from the projects board.</p><a class="btn btn-acid" href="/app/projects">Back to projects</a></div>
{/if}

<style>
  .crumbs { display: flex; align-items: center; gap: .3rem; font-size: var(--fs-xs); color: var(--text-faint); margin-bottom: .9rem; }
  .crumbs a:hover { color: var(--acid-text); } .crumbs .current { color: var(--text-secondary); max-width: 40ch; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .project-head { display: grid; grid-template-columns: .9fr 1.1fr; gap: 1.4rem; align-items: stretch; }
  .cover { position: relative; border: 1px solid var(--border); border-radius: var(--r-sm); overflow: hidden; min-height: 270px; }
  .cover :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .cover-label { position: absolute; left: .5rem; bottom: .5rem; font-size: var(--fs-xs); letter-spacing: .07em; text-transform: uppercase; padding: .18rem .3rem; border-radius: var(--r-xs); background: rgba(5,5,7,.64); color: var(--text-primary); backdrop-filter: blur(6px); }
  .head-copy { display: flex; flex-direction: column; justify-content: center; }
  .head-copy h1 { font-size: clamp(1.7rem, 4.4vw, 2.9rem); line-height: .95; margin: .4rem 0 .5rem; }
  .logline { color: var(--text-secondary); font-size: var(--fs-base); line-height: 1.6; max-width: 64ch; margin: 0 0 .7rem; }
  .meta-row { display: flex; gap: .7rem; flex-wrap: wrap; align-items: center; margin-bottom: .7rem; }
  .meta-row > span { display: inline-flex; align-items: center; gap: .2rem; font-size: var(--fs-xs); color: var(--text-muted); }
  .status-select { display: inline-flex; align-items: center; gap: .25rem; border: 1px solid var(--border); border-radius: 999px; padding: .18rem .4rem; }
  .status-select select { background: none; border: 0; color: var(--acid-text); font-size: var(--fs-xs); outline: 0; }
  .status-select option { background: var(--color-panel); color: var(--text-primary); }
  .head-actions { display: flex; gap: .3rem; flex-wrap: wrap; align-items: center; }
  .icon-btn.danger { border: 1px solid var(--border); border-radius: var(--r-xs); padding: .35rem; color: var(--text-faint); } .icon-btn.danger:hover { color: #ff8caa; border-color: rgba(255,140,170,.3); }
  .progress-band { display: grid; grid-template-columns: auto 1fr auto; gap: 1rem; align-items: center; border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .55rem .7rem; margin: 1rem 0; }
  .progress-copy { display: flex; flex-direction: column; gap: .1rem; } .progress-copy strong { font-size: var(--fs-base); font-weight: 600; }
  .band-stats { display: flex; gap: 1rem; } .band-stats div { display: flex; flex-direction: column; } .band-stats span { font-size: var(--fs-xs); color: var(--text-faint); } .band-stats strong { font-size: var(--fs-base); font-weight: 600; }
  .project-body { display: grid; grid-template-columns: 1fr 280px; gap: 1rem; align-items: start; }
  .section { margin-bottom: 1.2rem; } .section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: .7rem; margin-bottom: .55rem; } .section-head h2 { font-size: clamp(1.5rem, 2.4vw, 2rem); margin: .2rem 0 0; }
  .shot-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .55rem; }
  .shot-card { border: 1px solid var(--border); border-radius: var(--r-sm); overflow: hidden; background: var(--surface-soft); }
  .shot-art { display: block; position: relative; width: 100%; aspect-ratio: 16/9; border: 0; padding: 0; overflow: hidden; background: var(--color-panel); }
  .shot-art :global(img) { width: 100%; height: 100%; object-fit: cover; transition: transform .4s ease; } .shot-card:hover .shot-art :global(img) { transform: scale(1.04); }
  .shot-index { position: absolute; top: .35rem; left: .35rem; font-family: var(--font-mono); font-size: var(--fs-base); color: var(--text-primary); background: rgba(4,4,6,.6); padding: .1rem .2rem; border-radius: var(--r-xs); }
  .shot-play { position: absolute; inset: 0; display: grid; place-items: center; opacity: 0; background: rgba(4,4,6,.3); color: var(--acid-text); transition: opacity .2s ease; } .shot-card:hover .shot-play { opacity: 1; }
  .shot-body { padding: .45rem .5rem .5rem; }
  .shot-top { display: flex; justify-content: space-between; align-items: center; gap: .3rem; } .shot-top h3 { font-size: var(--fs-sm); font-weight: 620; margin: 0; }
  .shot-top span { font-size: var(--fs-base); text-transform: uppercase; letter-spacing: .07em; color: var(--text-faint); } .shot-top span.ready { color: var(--acid-text); }
  .shot-body p { margin: .15rem 0 .3rem; font-size: var(--fs-xs); line-height: 1.45; color: var(--text-muted); display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .shot-meta { display: flex; justify-content: space-between; font-size: var(--fs-xs); color: var(--text-faint); }
  .cast-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .45rem; }
  .cast-card { display: flex; align-items: center; gap: .45rem; border: 1px solid var(--border); border-radius: var(--r-sm); padding: .45rem; }
  .cast-art { width: 38px; height: 38px; flex: none; border-radius: 50%; display: grid; place-items: center; font-family: var(--font-display); font-size: var(--fs-xl); background: hsl(calc(var(--seed) * 1deg) 30% 26%); color: var(--text-primary); }
  .cast-card > div:nth-child(2) { flex: 1; min-width: 0; } .cast-card strong { display: block; font-size: var(--fs-2xs); font-weight: 610; } .cast-card span { font-size: var(--fs-base); color: var(--text-muted); } .cast-card p { margin: .1rem 0 0; font-size: var(--fs-base); color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lock { border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-faint); font-size: var(--fs-xs); padding: .15rem .3rem; display: inline-flex; align-items: center; gap: .12rem; white-space: nowrap; } .lock.locked { color: var(--acid-text); border-color: rgba(52,211,153,.28); }
  .run-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .55rem; }
  .side-col { display: flex; flex-direction: column; gap: .55rem; }
  .side-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .6rem; }
  .notes { margin: .3rem 0 0; font-size: var(--fs-xs); line-height: 1.6; color: var(--text-secondary); }
  .check-row { display: flex; justify-content: space-between; align-items: center; padding: .24rem 0; border-bottom: 1px solid var(--surface); font-size: var(--fs-xs); color: var(--text-secondary); } .check-row:last-child { border: 0; } .check-row :global(svg) { color: var(--acid-text); }
  .agent-row { display: flex; gap: .4rem; margin-top: .3rem; } .agent-orb { width: 26px; height: 26px; flex: none; border-radius: 50%; display: grid; place-items: center; background: rgba(52,211,153,.12); color: var(--acid-text); } .agent-row strong { display: block; font-size: var(--fs-xs); font-weight: 610; } .agent-row span { display: block; font-size: var(--fs-base); color: var(--text-faint); line-height: 1.4; }
  .btn.small { margin-top: .45rem; width: 100%; font-size: var(--fs-xs); }
  .missing { min-height: 60vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; } .missing :global(svg) { color: #f4c76b; } .missing h1 { font-size: var(--fs-4xl); margin: .5rem 0 .2rem; } .missing p { color: var(--text-muted); font-size: var(--fs-base); max-width: 40ch; }
  @media (max-width: 1080px) { .project-head { grid-template-columns: 1fr; } .cover { min-height: 240px; aspect-ratio: 16/9; } .project-body { grid-template-columns: 1fr; } .side-col { display: grid; grid-template-columns: 1fr 1fr; } .progress-band { grid-template-columns: 1fr; } }
  @media (max-width: 680px) { .shot-grid, .cast-grid, .run-grid, .side-col { grid-template-columns: 1fr; } .band-stats { flex-wrap: wrap; } }
</style>
