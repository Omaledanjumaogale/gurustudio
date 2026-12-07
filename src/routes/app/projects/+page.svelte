<script lang="ts">
  import { goto } from '$app/navigation';
  import { studio } from '$lib/stores/studio.svelte';
  import { STUDIOS, getStudio } from '$lib/data/studios';
  import { planStoryboard } from '$lib/engine/planner';
  import { timeAgo } from '$lib/utils/format';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import type { Project, StudioSlug } from '$lib/types';
  import Artwork from '$lib/components/Artwork.svelte';
  import Glyph from '$lib/components/Glyph.svelte';

  type Filter = 'all' | Project['status'];
  let filter = $state<Filter>('all');
  let search = $state('');
  let creating = $state(false);
  let draftTitle = $state('');
  let draftLogline = $state('');
  let draftStudio = $state<StudioSlug>('cinema');

  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'all', label: 'All' }, { id: 'development', label: 'Development' }, { id: 'storyboard', label: 'Storyboard' },
    { id: 'rendering', label: 'Rendering' }, { id: 'review', label: 'Review' }, { id: 'delivered', label: 'Delivered' }
  ];
  const statusLabel: Record<Project['status'], string> = { development: 'Development', storyboard: 'Storyboard', rendering: 'Rendering', review: 'In review', delivered: 'Delivered' };

  const visible = $derived(studio.projects.filter((project) => {
    if (filter !== 'all' && project.status !== filter) return false;
    const query = search.trim().toLowerCase();
    return !query || `${project.title} ${project.logline} ${project.genre}`.toLowerCase().includes(query);
  }));

  function projectSpec(project: Project): ArtworkSpec {
    return { seed: project.seed, studio: project.studio, title: project.title, prompt: project.logline, accent: project.accent, aspect: '16:9', kind: `${project.shots.length} shots / ${project.characters.length} cast`, label: `GURU / ${getStudio(project.studio)?.shortName.toUpperCase() ?? 'FILM'}` } as ArtworkSpec;
  }

  function openCreate(): void {
    draftTitle = ''; draftLogline = ''; draftStudio = 'cinema'; creating = true;
  }

  function createProject(): void {
    if (!draftTitle.trim() || !draftLogline.trim()) { studio.toast('Give the project a title and a logline.', 'error'); return; }
    const plan = planStoryboard(draftLogline, draftStudio, 6);
    const project = studio.createProjectFromPlan({
      title: draftTitle.trim(), logline: draftLogline.trim(), genre: plan.genre,
      shots: plan.shots, characters: plan.characters, accent: getStudio(draftStudio)?.accent ?? plan.accent, seed: plan.seed
    }, draftStudio);
    creating = false;
    void goto(`/app/projects/${project.id}`);
  }

  function remove(project: Project): void {
    if (!confirm(`Delete “${project.title}”? This removes the storyboard from this browser.`)) return;
    studio.deleteProject(project.id);
  }
</script>

<svelte:head><title>Projects — GuruStudio</title></svelte:head>

<div class="page projects-page">
  <header class="page-head">
    <div><p class="eyebrow">Workspace / Projects</p><h1 class="display">Every story<br /><em>in one place.</em></h1><p>Films, campaigns and storyboards live here with their cast, shot plan and renders. The agent keeps continuity across each project.</p></div>
    <div class="head-side"><div class="project-stat"><strong>{studio.projects.length}</strong><span>projects</span></div><div class="project-stat"><strong>{studio.projects.reduce((sum, project) => sum + project.shots.length, 0)}</strong><span>planned shots</span></div><button class="btn btn-acid" onclick={openCreate}><Glyph name="plus" size={15} /> New project</button></div>
  </header>

  <div class="toolbar">
    <div class="filter-row">{#each filters as item}<button class:on={filter === item.id} onclick={() => filter = item.id}>{item.label}{#if item.id !== 'all'}<span>{studio.projects.filter((project) => project.status === item.id).length}</span>{/if}</button>{/each}</div>
    <label class="search"><Glyph name="search" size={14} /><input bind:value={search} placeholder="Search projects" /></label>
  </div>

  {#if visible.length}
    <div class="project-grid">
      {#each visible as project (project.id)}
        <article class="project-card">
          <a class="cover" href={`/app/projects/${project.id}`}>
            <Artwork run={studio.runs.find((item) => item.id === project.coverRunId)} spec={projectSpec(project)} alt={project.title} />
            <span class="status" class:delivered={project.status === 'delivered'}>{statusLabel[project.status]}</span>
            <span class="shot-count"><Glyph name="scene" size={11} /> {project.shots.length} shots</span>
          </a>
          <div class="card-body">
            <div class="card-top"><span class="micro">{getStudio(project.studio)?.shortName} / {project.genre}</span><button class="icon-btn" title="Delete project" onclick={() => remove(project)}><Glyph name="trash" size={13} /></button></div>
            <a href={`/app/projects/${project.id}`}><h2>{project.title}</h2></a>
            <p>{project.logline}</p>
            <div class="card-foot">
              <div class="cast-stack">{#each project.characters.slice(0, 3) as person}<span class="cast-dot" style={`--seed:${person.seed}`} title={person.name}>{person.name.slice(0, 1)}</span>{/each}</div>
              <span>{timeAgo(project.updatedAt)}</span>
              <a class="open-link" href={`/app/projects/${project.id}`}>Open <Glyph name="arrowRight" size={12} /></a>
            </div>
          </div>
        </article>
      {/each}
    </div>
  {:else}
    <div class="empty"><Glyph name="projects" size={26} /><h2>No projects here yet</h2><p>{search ? 'Try a different search.' : 'Start with a logline. The agent will build the storyboard and cast around it.'}</p><button class="btn btn-acid" onclick={openCreate}><Glyph name="plus" size={14} /> Start a project</button></div>
  {/if}
</div>

{#if creating}
  <div class="modal-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) creating = false; }}>
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
      <div class="modal-head"><div><p class="eyebrow">New project</p><h2 id="new-project-title" class="display">Give it a name.</h2></div><button class="icon-btn" onclick={() => creating = false} aria-label="Close"><Glyph name="close" size={15} /></button></div>
      <label class="label" for="project-title">Title</label>
      <input class="field" id="project-title" bind:value={draftTitle} placeholder="The Last Broadcast" />
      <label class="label" for="project-logline">Logline</label>
      <textarea id="project-logline" bind:value={draftLogline} rows="3" placeholder="A radio host receives tomorrow's news a day early."></textarea>
      <label class="label" for="project-studio">Studio</label>
      <select class="field" id="project-studio" bind:value={draftStudio}>{#each STUDIOS as item}<option value={item.slug}>{item.name}</option>{/each}</select>
      <div class="modal-foot"><span class="micro">6 shots · storyboard · character lock</span><div><button class="btn btn-ghost" onclick={() => creating = false}>Cancel</button><button class="btn btn-acid" onclick={createProject}><Glyph name="sparkles" size={14} /> Create project</button></div></div>
    </div>
  </div>
{/if}

<style>
  .page-head { display: grid; grid-template-columns: 1.2fr .8fr; gap: 1.5rem; align-items: end; padding-bottom: 1.3rem; border-bottom: 1px solid var(--border); }
  .page-head h1 { font-size: clamp(1.75rem, 3.2vw, 2.25rem); margin: .45rem 0; line-height: .94; }
  .page-head h1 em { color: var(--acid-text); font-style: italic; }
  .page-head p:not(.eyebrow) { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 62ch; margin: 0; }
  .head-side { display: flex; align-items: flex-end; gap: 1rem; justify-content: flex-end; flex-wrap: wrap; }
  .project-stat { display: flex; flex-direction: column; }
  .project-stat strong { font-size: var(--fs-2xl); font-weight: 620; letter-spacing: -.04em; }
  .project-stat span { font-size: var(--fs-2xs); color: var(--text-faint); }
  .toolbar { display: flex; justify-content: space-between; align-items: center; gap: .7rem; margin: 1rem 0 .8rem; flex-wrap: wrap; }
  .filter-row { display: flex; gap: .2rem; flex-wrap: wrap; }
  .filter-row button { display: inline-flex; align-items: center; gap: .25rem; border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-muted); font-size: var(--fs-xs); padding: .25rem .5rem; }
  .filter-row button.on { color: var(--acid-text); border-color: rgba(52,211,153,.3); background: rgba(52,211,153,.04); }
  .filter-row button span { font-size: var(--fs-xs); color: var(--text-faint); }
  .search { display: flex; align-items: center; gap: .3rem; border: 1px solid var(--border); border-radius: 999px; padding: .22rem .5rem; color: var(--text-faint); }
  .search input { background: none; border: 0; outline: 0; color: var(--text-secondary); font-size: var(--fs-xs); width: 150px; }
  .project-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .9rem; }
  .project-card { border: 1px solid var(--border); border-radius: var(--r-sm); overflow: hidden; background: var(--surface-soft); }
  .cover { display: block; position: relative; aspect-ratio: 16/10; overflow: hidden; }
  .cover :global(img) { width: 100%; height: 100%; object-fit: cover; transition: transform .5s ease; }
  .project-card:hover .cover :global(img) { transform: scale(1.035); }
  .status { position: absolute; top: .45rem; left: .45rem; font-size: var(--fs-xs); letter-spacing: .08em; text-transform: uppercase; background: rgba(5,5,7,.65); border: 1px solid var(--border); border-radius: var(--r-xs); color: var(--text-primary); padding: .14rem .28rem; backdrop-filter: blur(6px); }
  .status.delivered { color: var(--acid-text); border-color: rgba(52,211,153,.3); }
  .shot-count { position: absolute; right: .45rem; bottom: .4rem; display: inline-flex; align-items: center; gap: .2rem; font-size: var(--fs-xs); color: var(--text-primary); background: rgba(5,5,7,.6); border-radius: var(--r-xs); padding: .13rem .25rem; }
  .card-body { padding: .55rem .6rem .6rem; }
  .card-top { display: flex; justify-content: space-between; align-items: center; }
  .icon-btn { border: 0; background: none; color: var(--text-faint); padding: .1rem; }
  .icon-btn:hover { color: #ff8caa; }
  .card-body h2 { font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; margin: .25rem 0 .15rem; line-height: 1.08; }
  .card-body > a:hover h2 { color: var(--acid-text); }
  .card-body p { margin: 0; color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.5; min-height: 2.6em; display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .card-foot { display: flex; align-items: center; gap: .4rem; margin-top: .55rem; padding-top: .45rem; border-top: 1px solid var(--border-soft); }
  .card-foot > span { font-size: var(--fs-base); color: var(--text-faint); }
  .cast-stack { display: flex; }
  .cast-dot { width: 17px; height: 17px; border-radius: 50%; display: grid; place-items: center; background: hsl(calc(var(--seed) * 1deg) 35% 30%); color: var(--text-primary); font-size: var(--fs-base); border: 1px solid var(--color-ink); margin-left: -4px; }
  .cast-dot:first-child { margin-left: 0; }
  .open-link { margin-left: auto; display: inline-flex; align-items: center; gap: .15rem; font-size: var(--fs-2xs); color: var(--text-muted); }
  .open-link:hover { color: var(--acid-text); }
  .empty { display: flex; flex-direction: column; align-items: center; text-align: center; border: 1px dashed var(--border); border-radius: var(--r-sm); padding: 3rem 1rem; }
  .empty :global(svg) { color: var(--acid-text); }
  .empty h2 { font-family: var(--font-display); font-weight: 500; font-size: var(--fs-3xl); margin: .5rem 0 .2rem; }
  .empty p { color: var(--text-muted); font-size: var(--fs-2xs); margin: 0 0 .8rem; }
  .modal-backdrop { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: 1rem; background: rgba(0,0,0,.7); backdrop-filter: blur(6px); }
  .modal { width: 100%; max-width: 460px; border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--color-panel); padding: 1rem; box-shadow: 0 30px 80px rgba(0,0,0,.6); }
  .modal-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: .5rem; }
  .modal-head h2 { font-size: var(--fs-3xl); margin: .2rem 0 0; }
  .modal textarea { width: 100%; border: 1px solid var(--border); border-radius: var(--r-xs); background: rgba(0,0,0,.2); color: var(--text-primary); font-size: var(--fs-base); line-height: 1.55; padding: .45rem; resize: vertical; font-family: inherit; }
  .modal-foot { display: flex; justify-content: space-between; align-items: center; gap: .5rem; margin-top: .8rem; padding-top: .6rem; border-top: 1px solid var(--border); }
  .modal-foot > div { display: flex; gap: .3rem; }
  @media (max-width: 1080px) { .page-head { grid-template-columns: 1fr; align-items: start; } .head-side { justify-content: flex-start; } .project-grid { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 680px) { .project-grid { grid-template-columns: 1fr; } .head-side { width: 100%; justify-content: space-between; } }
</style>
