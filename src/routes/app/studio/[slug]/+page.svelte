<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { studio } from '$lib/stores/studio.svelte';
  import { STUDIOS, getStudio } from '$lib/data/studios';
  import { getDefaultModel, getModel, modelsForStudio } from '$lib/data/models';
  import { planStoryboard, PROMPT_SUGGESTIONS, titleFromPrompt } from '$lib/engine/planner';
  import { downloadStoryboardSrt } from '$lib/engine/render';
  import { seedFrom } from '$lib/utils/random';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import type { Model, Run, StoryboardPlan, StudioSlug } from '$lib/types';
  import Artwork from '$lib/components/Artwork.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import RunCard from '$lib/components/RunCard.svelte';
  import RunViewer from '$lib/components/RunViewer.svelte';
  import StoryboardPanel from '$lib/components/studio/StoryboardPanel.svelte';
  import ClippingPanel from '$lib/components/studio/ClippingPanel.svelte';
  import ShortsPanel from '$lib/components/studio/ShortsPanel.svelte';
  import PodcastPanel from '$lib/components/studio/PodcastPanel.svelte';
  import AvatarPanel from '$lib/components/studio/AvatarPanel.svelte';
  import VoicePanel from '$lib/components/studio/VoicePanel.svelte';
  import MusicPanel from '$lib/components/studio/MusicPanel.svelte';
  import WorkflowPanel from '$lib/components/studio/WorkflowPanel.svelte';
  import HyperframesPanel from '$lib/components/studio/HyperframesPanel.svelte';
  import MontagePanel from '$lib/components/studio/MontagePanel.svelte';
  import ConnectorLab from '$lib/components/studio/ConnectorLab.svelte';

  const STARTERS: Record<string, string> = {
    cinema: 'A radio host in Lagos receives tomorrow’s news a day early. She has one broadcast to decide whether to read it. Slow-burn, warm grain, 35mm.',
    shorts: 'Two founders disagree about the future of the company — polite, tense, then funny. Night office, practical lights.',
    image: 'Editorial portrait of a sculptor in her studio, dust in the light, medium format, quiet confidence.',
    art: 'A poster system for a fictional West African space program, 1970s screen-print texture, acid and bone.',
    marketing: 'A 20-second product film for a solar lantern. No voiceover. Golden hour, one continuous move, the light does the talking.',
    'vibe-motion': 'A still life of citrus and glass on a wet table. Slow orbital camera, refracted light, seamless six-second loop.',
    lipsync: 'A portrait of a grandmother telling a story in Yoruba. Subtle head movement, intimate framing, natural room tone.',
    'body-swap': 'Recast the performer in the red jacket into a 1970s archival news segment, same face, different world.',
    clipping: 'Paste a long interview and find the three moments that argue with each other.',
    podcast: 'Turn three scattered interviews into one story about what a city owes its artists.',
    music: 'Slow Afrobeat strings under a lone trumpet, dusk on a rooftop, warm tape hiss, no drums for the first eight bars.',
    voice: 'The first three seconds are not a trailer. They are a promise.',
    avatars: 'A full-body reference pack from a single portrait, studio light, neutral wardrobe.',
    workflows: 'Turn the Northstar interview tapes into a 90-second brand film with a consistent narrator and a quiet, human score.'
  };

  const slug = $derived(($page.params.slug ?? 'cinema') as StudioSlug);
  const studioData = $derived(getStudio(slug) ?? STUDIOS[0]);
  const modelChoices = $derived(modelsForStudio(slug));
  // Agent routing: 'auto' lets the platform pick the cheapest capable model.
  const AUTO = 'auto';
  let routingPreview = $state<{ label: string; complexity: number; reason: string } | null>(null);
  let routingBusy = $state(false);
  let routingTimer: ReturnType<typeof setTimeout> | undefined;
  const titleWords = $derived(studioData.name.split(' '));
  const titleTail = $derived(titleWords[titleWords.length - 1]);
  const titleLead = $derived(titleWords.slice(0, -1).join(' '));

  let prompt = $state(STARTERS.cinema);
  let modelId = $state(getDefaultModel('cinema').id);
  let mode = $state(getDefaultModel('cinema').modes[0] ?? 'Text to video');
  let aspect = $state(getDefaultModel('cinema').aspects[0] ?? '16:9');
  let resolution = $state(getDefaultModel('cinema').resolutions[0] ?? '1080p');
  let duration = $state(getDefaultModel('cinema').durations[1] ?? getDefaultModel('cinema').durations[0] ?? 6);
  let audio = $state(getDefaultModel('cinema').audio);
  let shotCount = $state(6);
  let planning = $state(false);
  let enhancing = $state(false);
  let plan = $state<StoryboardPlan | null>(null);
  let selectedRun = $state<Run | null>(null);
  let advanced = $state(false);
  let lastSlug = '';

  const currentModel = $derived(getModel(modelId) ?? getDefaultModel(slug));
  const quote = $derived(studio.quote({ studio: slug, prompt, model: modelId, mode, aspect, resolution, duration, audio }));
  const recentRuns = $derived(studio.runs.filter((run) => run.studio === slug).slice(0, 4));
  const previewSpec = $derived({ seed: seedFrom(prompt + slug), studio: slug, title: plan?.title ?? titleFromPrompt(prompt, studioData.shortName), prompt, accent: studioData.accent, aspect: aspect === '9:16' ? '9:16' : aspect === '1:1' ? '1:1' : '16:9', kind: `${currentModel.name} / ${mode}`, label: `GURU / ${studioData.shortName.toUpperCase()}`, bare: true } as ArtworkSpec);
  const suggestions = $derived(PROMPT_SUGGESTIONS[slug as string] ?? [STARTERS[slug] ?? studioData.pitch]);

  function applyModel(model: Model): void {
    modelId = model.id;
    mode = model.modes[0] ?? mode;
    aspect = model.aspects.includes(aspect) ? aspect : model.aspects[0] ?? aspect;
    resolution = model.resolutions[0] ?? resolution;
    duration = model.durations[1] ?? model.durations[0] ?? 0;
    audio = model.audio;
  }

  $effect(() => {
    if (slug === lastSlug) return;
    lastSlug = slug;
    prompt = STARTERS[slug] ?? studioData.pitch;
    plan = null;
    applyModel(getDefaultModel(slug));
    advanced = false;
  });

  function pickModel(id: string): void {
    if (id === AUTO) {
      modelId = AUTO;
      routingPreview = null;
      scheduleRoutingPreview();
      return;
    }
    routingPreview = null;
    const model = getModel(id);
    if (model) applyModel(model);
  }

  /** Previews which tier the agent will pick for the current brief. */
  function scheduleRoutingPreview(): void {
    if (routingTimer) clearTimeout(routingTimer);
    if (modelId !== AUTO || prompt.trim().length < 3) { routingPreview = null; return; }
    routingBusy = true;
    routingTimer = setTimeout(() => {
      void fetch('/api/agent/route', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt, studio: slug })
      })
        .then(async (response) => (await response.json()) as { ok?: boolean; decision?: { label: string; complexity: number; reason: string } })
        .then((payload) => {
          routingPreview = payload.ok && payload.decision ? { label: payload.decision.label, complexity: payload.decision.complexity, reason: payload.decision.reason } : null;
        })
        .catch(() => { routingPreview = null; })
        .finally(() => { routingBusy = false; });
    }, 600);
  }

  $effect(() => { if (modelId === AUTO) scheduleRoutingPreview(); });

  function makePlan(): void {
    if (!prompt.trim()) { studio.toast('Give the agent a brief first.', 'error'); return; }
    planning = true;
    plan = planStoryboard(prompt, slug, shotCount);
    planning = false;
    studio.toast(`${plan.title} — ${plan.shots.length} shots planned.`, 'success');
  }

  function generate(): void {
    if (!plan) makePlan();
    const run = studio.createRun({
      studio: slug, prompt, model: modelId, mode, aspect, resolution,
      duration: duration || 5, audio, title: plan?.title
    });
    if (run) selectedRun = run;
  }

  function saveProject(): void {
    if (!plan) makePlan();
    if (!plan) return;
    const project = studio.createProjectFromPlan({ title: plan.title, logline: plan.logline, genre: plan.genre, shots: plan.shots, characters: plan.characters, accent: plan.accent, seed: plan.seed }, slug);
    void goto(`/app/projects/${project.id}`);
  }

  function saveSrt(): void {
    if (!plan) return;
    if (!studio.gateDownload()) return;
    downloadStoryboardSrt(plan);
  }

  async function enhancePrompt(): Promise<void> {
    if (!prompt.trim() || enhancing) return;
    enhancing = true;
    try {
      const response = await fetch('/api/agent/enhance', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt, studio: slug })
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

  function quickGenerateFromCard(text: string): void {
    prompt = text;
    plan = null;
  }
</script>

<svelte:head><title>{studioData.name} — GuruStudio</title></svelte:head>

<div class="studio-page page" style={`--accent:${studioData.accent}`}>
  <nav class="crumbs"><a href="/app">Studio</a><Glyph name="chevronRight" size={11} /><span>{studioData.category}</span><Glyph name="chevronRight" size={11} /><span class="current">{studioData.shortName}</span></nav>

  <header class="studio-head">
    <div class="head-copy">
      <div class="studio-mark" style={`background:${studioData.accent}`}><Glyph name={slug} size={18} /></div>
      <p class="eyebrow">{studioData.category} / {studioData.glyph}</p>
      <h1 class="display">{titleLead} <em>{titleTail}</em></h1>
      <p class="pitch">{studioData.pitch}</p>
      <p class="desc">{studioData.description}</p>
      <div class="cap-chips">{#each studioData.capabilities.slice(0, 6) as capability}<span>{capability}</span>{/each}</div>
    </div>
    <aside class="studio-spec">
      <div class="spec-row"><span class="micro">Default route</span><strong>{currentModel.name}</strong></div>
      <div class="spec-row"><span class="micro">Output</span><strong>{studioData.outputs.join(' · ')}</strong></div>
      <div class="spec-row"><span class="micro">Max resolution</span><strong>{currentModel.resolutions[currentModel.resolutions.length - 1]}</strong></div>
      <div class="spec-row"><span class="micro">Audio</span><strong>{currentModel.audio ? 'Synchronized' : 'Add in sound'}</strong></div>
      <div class="spec-row"><span class="micro">Planned run</span><strong>{quote.credits} credits</strong></div>
      <div class="spec-foot"><span class="live-dot"></span> engine ready <span class="mono">local / cloud</span></div>
    </aside>
  </header>

  {#if slug === 'clipping'}
    <div class="special"><ClippingPanel onopen={(run) => selectedRun = run} /></div>
  {:else if slug === 'shorts'}
    <div class="special"><ShortsPanel onopen={(run) => selectedRun = run} /></div>
  {:else if slug === 'podcast'}
    <div class="special"><PodcastPanel onopen={(run) => selectedRun = run} /></div>
  {:else if slug === 'avatars'}
    <div class="special"><AvatarPanel /></div>
  {:else if slug === 'voice'}
    <div class="special"><VoicePanel onopen={(run) => selectedRun = run} /></div>
  {:else if slug === 'music'}
    <div class="special"><MusicPanel onopen={(run) => selectedRun = run} /></div>
  {:else if slug === 'workflows'}
    <div class="special"><WorkflowPanel onopen={(run) => selectedRun = run} /><ConnectorLab /></div>
  {:else if slug === 'hyperframes'}
    <div class="special"><HyperframesPanel onopen={(run) => selectedRun = run} /></div>
  {:else if slug === 'montage'}
    <div class="special"><MontagePanel onopen={(run) => selectedRun = run} /></div>
  {/if}

  <section class="composer-block">
    <div class="block-bar"><div><p class="eyebrow">{['clipping', 'shorts', 'podcast', 'avatars', 'voice', 'music', 'workflows', 'hyperframes', 'montage'].includes(slug) ? 'Or direct it yourself' : 'The brief'}</p><h2 class="display">{['image', 'art', 'avatars'].includes(slug) ? 'Describe the frame.' : 'Describe the film.'}</h2></div><button class="advanced-toggle" onclick={() => advanced = !advanced}><Glyph name="sliders" size={13} /> {advanced ? 'Hide settings' : 'Model settings'}</button></div>

    <div class="composer-grid">
      <div class="brief-card">
        <div class="mode-row">{#each currentModel.modes.slice(0, 5) as option}<button class:on={mode === option} onclick={() => mode = option}>{option}</button>{/each}</div>
        <textarea bind:value={prompt} rows="4" placeholder={STARTERS[slug] ?? 'Describe what you want to make…'} aria-label="Studio brief"></textarea>
        <div class="brief-tools">
          <button class="enhance-btn" onclick={() => void enhancePrompt()} disabled={enhancing || planning} title="AI enhance — sharpen your draft without changing your idea">
            {#if enhancing}<Glyph name="loader" size={13} class="spin" /> Enhancing…{:else}<Glyph name="sparkle" size={13} /> AI enhance{/if}
          </button>
        </div>
        <div class="prompt-suggest">{#each suggestions.slice(0, 2) as suggestion}<button onclick={() => quickGenerateFromCard(suggestion)}>{suggestion}</button>{/each}</div>

        {#if advanced}
          <div class="settings">
            <label class="setting"><span class="micro">Model</span><select value={modelId} onchange={(event) => pickModel((event.currentTarget as HTMLSelectElement).value)}><option value="auto">Auto — agent picks by capacity &amp; performance</option>{#each modelChoices as model}<option value={model.id}>{model.name}{model.open ? ' · open' : ''}</option>{/each}</select></label>
              {#if modelId === AUTO && routingPreview}
                <p class="routing-note"><Glyph name="sparkles" size={11} /> Agent → <strong>{routingPreview.label}</strong> (complexity {routingPreview.complexity}). {routingPreview.reason}</p>
              {:else if modelId === AUTO && routingBusy}
                <p class="routing-note"><Glyph name="loader" size={11} class="spin" /> Reading the brief…</p>
              {/if}
            <label class="setting"><span class="micro">Aspect</span><select bind:value={aspect}>{#each currentModel.aspects as option}<option>{option}</option>{/each}</select></label>
            <label class="setting"><span class="micro">Resolution</span><select bind:value={resolution}>{#each currentModel.resolutions as option}<option>{option}</option>{/each}</select></label>
            {#if duration}<label class="setting"><span class="micro">Duration</span><select bind:value={duration}>{#each currentModel.durations.filter((value) => value > 0) as option}<option value={option}>{option}s</option>{/each}</select></label>{/if}
            <label class="setting"><span class="micro">Shots</span><select bind:value={shotCount}>{#each [3, 5, 6, 9, 12] as option}<option value={option}>{option}</option>{/each}</select></label>
            <label class="setting switch-setting"><span class="micro">Sound</span><button class="switch" class:on={audio} onclick={() => audio = !audio} aria-label="Toggle synchronized audio"><i></i></button></label>
          </div>
        {/if}

        <div class="brief-foot">
          <div class="quote"><span class="quote-num">{quote.credits}</span><span class="micro">credits<br />{currentModel.name}</span></div>
          <div class="brief-actions">
            <button class="btn btn-ghost" onclick={makePlan} disabled={planning}>{#if planning}<Glyph name="loader" size={14} class="spin" /> Planning…{:else}<Glyph name="scene" size={14} /> {plan ? 'Re-plan' : 'Plan storyboard'}{/if}</button>
            <button class="btn btn-acid" onclick={generate}><Glyph name="sparkles" size={15} /> Generate</button>
          </div>
        </div>
      </div>

      <aside class="monitor-card">
        <div class="monitor-head"><span class="micro">Director’s monitor</span><span class="live-tag"><span class="live-dot"></span>live preview</span></div>
        <div class="monitor-art art-frame"><Artwork spec={previewSpec} alt="Studio preview" /><div class="monitor-overlay"><span>{aspect}</span><span>{resolution}</span><span>{currentModel.name}</span></div><div class="monitor-caption"><p>{titleFromPrompt(prompt || studioData.pitch, 'Untitled')}</p><span>{mode}</span></div></div>
        <div class="monitor-notes">
          <div><Glyph name="users" size={12} /><span>Character lock</span><strong>on</strong></div>
          <div><Glyph name="layers" size={12} /><span>Continuity</span><strong>auto</strong></div>
          <div><Glyph name="audioWave" size={12} /><span>Sound</span><strong>{audio ? 'native' : 'post'}</strong></div>
        </div>
      </aside>
    </div>

    {#if plan}
      <StoryboardPanel {plan} onCreateProject={saveProject} onGenerate={generate} onDownloadSrt={saveSrt} />
    {:else}
      <div class="plan-cta">
        <div class="plan-step"><span class="step-num">01</span><Glyph name="wandSparkles" size={18} /><h3>Agent reads the brief</h3><p>{studioData.shortName} extracts genre, tone, cast and the shape of the story.</p></div>
        <div class="plan-step"><span class="step-num">02</span><Glyph name="scene" size={18} /><h3>Storyboard is locked</h3><p>{shotCount} shots, camera moves, durations and one consistent character.</p></div>
        <div class="plan-step"><span class="step-num">03</span><Glyph name="film" size={18} /><h3>Every shot is routed</h3><p>The best available model per shot, with fallback and continuity checks.</p></div>
        <button class="btn btn-ghost plan-btn" onclick={makePlan}><Glyph name="arrowRight" size={14} /> Build the plan</button>
      </div>
    {/if}
  </section>

  {#if recentRuns.length}
    <section class="recent-block">
      <div class="block-bar"><div><p class="eyebrow">In this studio</p><h2 class="display">Recent work</h2></div><a href="/app/gallery" class="text-link">Gallery <Glyph name="arrowRight" size={13} /></a></div>
      <div class="recent-grid">{#each recentRuns as run (run.id)}<RunCard {run} onopen={(item) => selectedRun = item} />{/each}</div>
    </section>
  {/if}
</div>

{#if selectedRun}<RunViewer run={selectedRun} onclose={() => selectedRun = null} />{/if}

<style>
  .studio-page { padding-top: 1.1rem; }
  .crumbs { display: flex; align-items: center; gap: .3rem; font-size: var(--fs-xs); color: var(--text-faint); margin-bottom: .9rem; }
  .crumbs a:hover { color: var(--acid-text); }
  .crumbs .current { color: var(--text-secondary); }
  .studio-head { display: grid; grid-template-columns: 1.25fr .75fr; gap: 1.6rem; align-items: end; padding-bottom: 1.4rem; border-bottom: 1px solid var(--border); }
  .studio-mark { width: 34px; height: 34px; border-radius: var(--r-sm); display: grid; place-items: center; color: #04120c; margin-bottom: .8rem; }
  .studio-head h1 { font-size: clamp(2rem, 5.6vw, 3.5rem); margin: .5rem 0 .4rem; line-height: .94; }
  .studio-head h1 em { color: var(--accent); font-style: italic; }
  .pitch { font-family: var(--font-display); font-size: clamp(1.1rem, 1.8vw, 1.5rem); color: var(--text-primary); margin: 0 0 .45rem; }
  .desc { color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.65; max-width: 66ch; margin: 0 0 .8rem; }
  .cap-chips { display: flex; flex-wrap: wrap; gap: .25rem; }
  .cap-chips span { font-size: var(--fs-xs); color: var(--text-secondary); border: 1px solid var(--border); border-radius: 999px; padding: .2rem .45rem; }
  .studio-spec { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .7rem .8rem; }
  .spec-row { display: flex; justify-content: space-between; gap: .5rem; padding: .3rem 0; border-bottom: 1px solid var(--surface); font-size: var(--fs-xs); }
  .spec-row strong { color: var(--text-secondary); font-weight: 600; text-align: right; }
  .spec-foot { display: flex; align-items: center; gap: .35rem; margin-top: .5rem; font-size: var(--fs-2xs); color: var(--text-muted); }
  .spec-foot .mono { margin-left: auto; color: var(--text-faint); }
  .special { margin-top: .9rem; }
  .composer-block, .recent-block { margin-top: 1.6rem; }
  .block-bar { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; margin-bottom: .7rem; }
  .block-bar h2 { font-size: clamp(1.4rem, 2.7vw, 2rem); margin: .25rem 0 0; }
  .advanced-toggle { display: inline-flex; align-items: center; gap: .28rem; border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-muted); font-size: var(--fs-xs); padding: .28rem .5rem; }
  .advanced-toggle:hover { color: var(--acid-text); border-color: rgba(52,211,153,.3); }
  .composer-grid { display: grid; grid-template-columns: 1.25fr .75fr; gap: .7rem; align-items: stretch; }
  .brief-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: linear-gradient(160deg, var(--surface), var(--surface-soft)); padding: .75rem; display: flex; flex-direction: column; }
  .mode-row { display: flex; gap: .2rem; flex-wrap: wrap; margin-bottom: .4rem; }
  .mode-row button { border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-muted); font-size: var(--fs-xs); padding: .2rem .45rem; }
  .mode-row button.on { background: color-mix(in srgb, var(--accent) 11%, transparent); border-color: color-mix(in srgb, var(--accent) 32%, transparent); color: var(--accent); }
  textarea { width: 100%; border: 0; background: none; resize: vertical; outline: none; color: var(--text-primary); font-size: clamp(.8rem, 1.1vw, .94rem); line-height: 1.55; padding: .35rem .1rem; font-family: inherit; min-height: 5.5em; }
  .brief-tools { display: flex; justify-content: flex-end; margin: .1rem 0 .35rem; }
  .enhance-btn { display: inline-flex; align-items: center; gap: .35rem; height: 32px; padding: 0 .65rem; border-radius: 999px; border: 1px solid rgba(52,211,153,.4); background: rgba(52,211,153,.08); color: var(--acid-text); font-size: var(--fs-xs); font-weight: 640; cursor: pointer; }
  .enhance-btn:hover { background: rgba(52,211,153,.16); }
  .enhance-btn:disabled { opacity: .55; cursor: wait; }
  .prompt-suggest { display: flex; gap: .25rem; margin-bottom: .5rem; overflow-x: auto; }
  .prompt-suggest button { border: 1px solid var(--border); background: none; border-radius: 999px; color: var(--text-faint); font-size: var(--fs-2xs); padding: .2rem .4rem; max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .prompt-suggest button:hover { color: var(--text-secondary); border-color: var(--border-strong); }
  .settings { display: grid; grid-template-columns: repeat(3, 1fr); gap: .35rem; border-top: 1px solid var(--border); padding-top: .55rem; margin-bottom: .5rem; }
  .setting { display: flex; flex-direction: column; gap: .15rem; }
  .routing-note { display: flex; align-items: flex-start; gap: .25rem; font-size: var(--fs-base); line-height: 1.5; color: var(--text-secondary); margin: .1rem 0 0; }
  .routing-note strong { color: var(--acid-text); }
  .routing-note :global(.spin) { animation: route-spin 1s linear infinite; }
  @keyframes route-spin { to { transform: rotate(360deg); } }
  .setting select { border: 1px solid var(--border); background: var(--color-panel); color: var(--text-secondary); border-radius: var(--r-xs); font-size: var(--fs-xs); padding: .25rem; width: 100%; }
  .switch-setting { flex-direction: row; align-items: center; justify-content: space-between; }
  .switch { width: 27px; height: 15px; border: 0; border-radius: 999px; background: var(--border); position: relative; }
  .switch i { position: absolute; top: 2px; left: 2px; width: 11px; height: 11px; border-radius: 50%; background: var(--text-muted); transition: transform .18s ease; }
  .switch.on { background: color-mix(in srgb, var(--accent) 25%, transparent); }
  .switch.on i { transform: translateX(12px); background: var(--accent); }
  .brief-foot { display: flex; justify-content: space-between; align-items: center; gap: .5rem; border-top: 1px solid var(--border); padding-top: .5rem; margin-top: auto; }
  .quote { display: flex; align-items: center; gap: .35rem; }
  .quote-num { font-size: var(--fs-xl); font-weight: 620; color: var(--accent); letter-spacing: -.03em; }
  .quote .micro { line-height: 1.2; font-size: var(--fs-base); }
  .brief-actions { display: flex; gap: .3rem; }
  .monitor-card { border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--surface-soft); padding: .55rem; display: flex; flex-direction: column; }
  .monitor-head { display: flex; justify-content: space-between; align-items: center; padding: .1rem .15rem .4rem; }
  .live-tag { display: inline-flex; align-items: center; gap: .25rem; font-size: var(--fs-base); color: var(--text-muted); }
  .monitor-art { position: relative; flex: 1; min-height: 220px; border-radius: var(--r-sm); border: 1px solid var(--border); }
  .monitor-art :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .monitor-art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 42%, rgba(4,4,6,.92)); pointer-events: none; }
  .monitor-overlay { position: absolute; z-index: 2; top: .4rem; right: .4rem; left: .4rem; display: flex; gap: .2rem; justify-content: flex-end; }
  .monitor-overlay span { background: rgba(5,5,7,.62); border: 1px solid var(--border); border-radius: var(--r-xs); font-size: var(--fs-base); color: var(--text-primary); padding: .12rem .22rem; backdrop-filter: blur(6px); }
  .monitor-caption { position: absolute; z-index: 2; left: .55rem; right: .55rem; bottom: .5rem; }
  .monitor-caption p { margin: 0; font-family: var(--font-display); font-size: var(--fs-md); line-height: 1.05; text-shadow: 0 1px 12px rgba(0,0,0,.8); }
  .monitor-caption span { font-size: var(--fs-base); color: var(--text-secondary); }
  .monitor-notes { display: flex; gap: .3rem; flex-wrap: wrap; padding: .45rem .15rem .1rem; }
  .monitor-notes > div { display: inline-flex; align-items: center; gap: .18rem; font-size: var(--fs-xs); color: var(--text-faint); }
  .monitor-notes strong { font-weight: 600; color: var(--text-muted); }
  .plan-cta { display: grid; grid-template-columns: repeat(3, 1fr) auto; gap: .7rem; align-items: center; margin-top: .8rem; border: 1px dashed var(--border); border-radius: var(--r-sm); padding: .9rem; }
  .plan-step { position: relative; display: flex; flex-direction: column; gap: .25rem; }
  .plan-step :global(svg) { color: var(--accent); margin-bottom: .1rem; }
  .step-num { position: absolute; top: 0; right: 0; font-size: var(--fs-base); color: var(--text-faint); }
  .plan-step h3 { font-size: var(--fs-base); font-weight: 610; margin: 0; }
  .plan-step p { margin: 0; font-size: var(--fs-xs); line-height: 1.45; color: var(--text-muted); }
  .plan-btn { white-space: nowrap; }
  .recent-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: .6rem; }
  .text-link { display: inline-flex; align-items: center; gap: .25rem; color: var(--text-muted); font-size: var(--fs-2xs); }
  .text-link:hover { color: var(--acid-text); }
  @media (max-width: 1080px) { .studio-head { grid-template-columns: 1fr; align-items: start; } .studio-spec { max-width: 420px; } }
  @media (max-width: 900px) { .composer-grid { grid-template-columns: 1fr; } .monitor-card { order: -1; } .monitor-art { min-height: 240px; aspect-ratio: 16/9; flex: none; } .plan-cta { grid-template-columns: 1fr 1fr; } .plan-btn { grid-column: span 2; } .recent-grid { grid-template-columns: 1fr 1fr; } }
  @media (max-width: 620px) { .settings { grid-template-columns: 1fr 1fr; } .brief-foot { flex-direction: column; align-items: stretch; } .brief-actions { justify-content: flex-end; } .plan-cta { grid-template-columns: 1fr; } .plan-btn { grid-column: auto; } .recent-grid { grid-template-columns: 1fr 1fr; } }
</style>
