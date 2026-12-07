<script lang="ts">
  import SiteHeader from '$lib/components/SiteHeader.svelte';
  import SiteFooter from '$lib/components/SiteFooter.svelte';
  import Artwork from '$lib/components/Artwork.svelte';
  import Glyph from '$lib/components/Glyph.svelte';
  import { STUDIOS } from '$lib/data/studios';
  import { MODEL_COUNT, MODEL_ROUTE_TOTAL } from '$lib/data/models';
  import { PLANS } from '$lib/data/plans';
  import { formatNaira } from '$lib/utils/format';
  import type { ArtworkSpec } from '$lib/engine/artwork';
  import './landing.css';

  // Hero showcase frames are real renders produced with the production Workers AI
  // pipeline; the procedural spec stays as the instant offline fallback.
  const heroSpec: ArtworkSpec = {
    seed: 92041, studio: 'cinema', title: 'The Last Signal',
    prompt: 'A radio astronomer alone at the edge of the Atacama desert hears a voice she recognises.',
    accent: '#34d399', aspect: '4:5', kind: 'feature / 01', label: 'CINEMA / LTX-2'
  };
  const heroSrc = '/renders/signal-dish.jpg';

  const secondSpec: ArtworkSpec = {
    seed: 64012, studio: 'shorts', title: 'After Dark',
    prompt: 'Two friends on camera, stacked, laughing in a neon Lagos night market.',
    accent: '#ff8caa', aspect: '9:16', kind: 'short / 02', label: 'SHORTS / SEEDANCE-2'
  };
  const secondSrc = '/renders/lagos-rooftop.jpg';

  const thirdSpec: ArtworkSpec = {
    seed: 31772, studio: 'art', title: 'Sahara Study 04',
    prompt: 'Editorial portrait study, sun-bleached linen and gold dust.',
    accent: '#f4c76b', aspect: '1:1', kind: 'still / 03', label: 'ART / FLUX-2'
  };
  const thirdSrc = '/renders/sahara-bottle.jpg';

  const presets = [
    { label: 'Thriller feature', studio: 'cinema' as const, accent: '#34d399', prompt: 'A radio astronomer alone at the edge of the Atacama desert hears a voice she recognises. Slow-burn, 35mm, practical light.', title: 'The Last Signal', seed: 92041, src: '/renders/signal-face.jpg' },
    { label: 'Two-person short', studio: 'shorts' as const, accent: '#ff8caa', prompt: 'Two friends in a neon Lagos night market. Keep both faces in frame, stack the wide shot, captions on the seam.', title: 'After Dark', seed: 64012, src: '/renders/lagos-rooftop.jpg' },
    { label: 'Brand film', studio: 'marketing' as const, accent: '#f97316', prompt: 'A perfume made from harmattan dust and orange blossom. One product truth, five placements, no voiceover.', title: 'Harmattan No. 1', seed: 28014, src: '/renders/sahara-car.jpg' },
    { label: 'Music cue', studio: 'music' as const, accent: 'var(--color-violet)', prompt: 'A slow, dusty afrobeat cue. 72 BPM, talking drum, warm analog bass, for the moment before a confession.', title: 'Before the Rain', seed: 77103, src: '/renders/lowtide-vinyl.jpg' }
  ];

  let presetIndex = $state(0);
  const preset = $derived(presets[presetIndex]);
  const previewSpec = $derived({ seed: preset.seed, studio: preset.studio, title: preset.title, prompt: preset.prompt, accent: preset.accent, aspect: preset.studio === 'shorts' ? '9:16' : preset.studio === 'music' ? '1:1' : '16:9', kind: 'preview', label: `${preset.studio.toUpperCase()} / AGENT PREVIEW` } as ArtworkSpec);
  const previewSrc = $derived('src' in preset ? preset.src : undefined);

  const steps = [
    { n: '01', name: 'Idea', copy: 'Drop a concept, a script, a novel chapter or a reference. The director agent reads intent, not just keywords.' },
    { n: '02', name: 'Pre-production', copy: 'Script, beats, shot list, cast, keyframes, camera logic and a costed plan arrive before a single frame renders.' },
    { n: '03', name: 'Production', copy: 'The scheduler routes every shot to the right model, keeps characters consistent and checkpoints as it goes.' },
    { n: '04', name: 'Post', copy: 'Edit, sound, captions, dub, reframe and grade. Export to 9:16, 1:1, 16:9 or 4K — downloadable on any paid plan.' }
  ];

  const capabilities = [
    { icon: 'smartphone', title: 'Shorts that cut themselves', copy: 'Long video in. The agent finds the moment, face-tracks the crop, stacks two speakers instead of shrinking them, and puts captions on the seam.', tag: 'AI CLIPPING' },
    { icon: 'podcast', title: 'Many sources, one storyline', copy: 'Paste YouTube URLs. GuruStudio transcribes, finds the through-line, writes a cold open and assembles an original episode.', tag: 'PODCAST' },
    { icon: 'avatars', title: 'One photo, every angle', copy: 'A full-body, multi-angle identity pack — 14 camera positions, a contact sheet and a ZIP your pipeline can ingest.', tag: 'AVATARS' },
    { icon: 'music', title: 'Score, song and stems', copy: 'Lyrics to a finished track, or a cue that hits the edit. Cover art, BPM, key and downloadable stems included.', tag: 'MUSIC' }
  ];

  const marquee = ['LTX-2', 'WAN 2.2', 'SEEDANCE 2', 'VEO 3.1', 'SORA 2', 'FLUX 2', 'MIDJOURNEY 7', 'KLING 3', 'MOCHI 1', 'OPEN-SORA 2', 'HUNYUAN 3', 'CHATTERBOX', 'KOKORO', 'QWEN3-TTS', 'YUE 2', 'MUSICGEN 3', 'NANO BANANA 2', 'GPT IMAGE 2', 'RECRAFT 3', 'STABLE AUDIO 2.5'];
</script>

<svelte:head>
  <title>GuruStudio — a studio that thinks in scenes</title>
  <meta name="description" content="One concept in. GuruStudio's agentic studio handles the script, storyboard, cast, shots, sound and final cut. 14 studios, 800+ model routes, built for the browser and your pocket." />
</svelte:head>

<div class="landing">
  <SiteHeader />

  <main>
    <section class="hero page">
      <div class="hero-copy">
        <p class="eyebrow animate-rise">Agentic production system · Lagos / worldwide</p>
        <h1 class="display animate-rise" style="animation-delay:.05s">A studio that<br />thinks in <em>scenes.</em></h1>
        <p class="lede animate-rise" style="animation-delay:.12s">Type a concept. The director, writer, producer, camera and sound agents handle the rest. Not a toy generator — a production system that plans, renders, cuts and delivers.</p>
        <div class="hero-actions animate-rise" style="animation-delay:.18s">
          <a href="/app" class="btn btn-acid btn-lg">Start directing <Glyph name="arrowUpRight" size={16} /></a>
          <a href="#prompt" class="btn btn-ghost btn-lg"><Glyph name="play" size={14} /> Try a live prompt</a>
        </div>
        <div class="hero-proof animate-rise" style="animation-delay:.24s">
          <div><strong>{STUDIOS.length}</strong><span>production studios</span></div>
          <div><strong>{MODEL_COUNT}</strong><span>model families</span></div>
          <div><strong>{MODEL_ROUTE_TOTAL}</strong><span>routes, one prompt bar</span></div>
          <div><strong>4K</strong><span>synchronized output</span></div>
        </div>
      </div>

      <div class="hero-stage animate-rise" style="animation-delay:.1s">
        <div class="stage-main art-frame grain">
          <Artwork spec={heroSpec} src={heroSrc} loading="eager" alt="The Last Signal — cinematic still" />
          <div class="stage-ui">
            <span class="ui-chip"><span class="live-dot"></span> shot 04 / 18</span>
            <span class="ui-chip mono">00:00:14:08</span>
          </div>
          <div class="stage-scrim" aria-hidden="true"></div>
          <div class="stage-caption"><span>An astronomer listens.</span><span>35mm · 2.39:1 · Dolby</span></div>
        </div>
        <div class="stage-side">
          <div class="mini-card art-frame"><Artwork spec={secondSpec} src={secondSrc} alt="After Dark short" /><span>SHORT / 9:16</span></div>
          <div class="mini-card square art-frame"><Artwork spec={thirdSpec} src={thirdSrc} alt="Sahara Study" /><span>ART / 1:1</span></div>
        </div>
        <div class="float-card float-a"><span class="glyph-box"><Glyph name="sparkles" size={15} /></span><div><strong>Agent plan ready</strong><span>18 shots · 6 locations · ₦0 render spend</span></div></div>
        <div class="float-card float-b"><span class="glyph-box acid"><Glyph name="audioWave" size={15} /></span><div><strong>Sound synced</strong><span>Dialogue + score + ambience</span></div></div>
      </div>
    </section>

    <div class="ticker" aria-hidden="true">
      <div class="ticker-track">
        {#each [...marquee, ...marquee] as model}<span>{model}<i></i></span>{/each}
      </div>
    </div>

    <section class="prompt-lab page" id="prompt">
      <div class="lab-head">
        <div><p class="eyebrow">One prompt bar</p><h2 class="display">Say it like a director.<br /><em>We’ll handle the rest.</em></h2></div>
        <p>Every studio, every model, every setting — behind one prompt. The router reads the brief, picks the model, and shows you the plan before it spends a credit.</p>
      </div>
      <div class="lab-grid">
        <div class="lab-console">
          <div class="console-top"><span class="micro">GURUSTUDIO / DIRECTOR</span><span class="console-mode"><span class="live-dot"></span> agent online</span></div>
          <div class="preset-row">
            {#each presets as item, index}
              <button class:active={index === presetIndex} onclick={() => presetIndex = index}>{item.label}</button>
            {/each}
          </div>
          <div class="prompt-field">
            <p>{preset.prompt}</p>
            <div class="prompt-foot"><span class="mono">⌘ ↵ to direct</span><a href="/app" class="go-btn"><Glyph name="arrowUpRight" size={15} /> Direct this</a></div>
          </div>
          <div class="agent-lines">
            <div><span class="line-dot"></span><p><strong>Director</strong> reads the brief — slow-burn character piece, not a trailer.</p><span class="done">done</span></div>
            <div><span class="line-dot"></span><p><strong>Writer</strong> drafts 18 beats and a 94-second cut.</p><span class="done">done</span></div>
            <div><span class="line-dot working"></span><p><strong>Router</strong> matches LTX-2 for sync sound, Wan for the crowd shots.</p><span class="working-label">planning</span></div>
          </div>
        </div>
        <div class="lab-preview art-frame grain">
          <Artwork spec={previewSpec} src={previewSrc} alt={`${preset.title} preview`} />
          <div class="preview-meta"><div><span class="micro">Preview</span><strong>{preset.title}</strong></div><span class="preview-cost">est. 284 credits</span></div>
          <div class="preview-badge"><Glyph name="sparkles" size={13} /> {preset.label}</div>
        </div>
      </div>
    </section>

    <section class="agents-section page" id="agents">
      <div class="section-intro">
        <p class="eyebrow">The agent loop</p>
        <h2 class="display">Not a slot machine.<br />A <em>crew.</em></h2>
        <p>Most tools hand you a dice roll. GuruStudio runs a production: it reasons about story, plans the work, chooses models per shot, checks consistency, and keeps going through checkpoints.</p>
      </div>
      <div class="steps">
        {#each steps as step, index}
          <div class="step">
            <div class="step-top"><span class="step-n mono">{step.n}</span>{#if index < steps.length - 1}<span class="step-line"></span>{/if}</div>
            <h3>{step.name}</h3>
            <p>{step.copy}</p>
          </div>
        {/each}
      </div>
      <div class="agent-note"><Glyph name="info" size={16} /><p><strong>Built to recover, not restart.</strong> Long jobs checkpoint at every shot. If a provider stalls, the router falls back to a compatible model and continues from the last good frame.</p><a href="/app/queue">See the queue <Glyph name="arrowRight" size={13} /></a></div>
    </section>

    <section class="studios-section page" id="studios">
      <div class="section-intro split">
        <div><p class="eyebrow">Fourteen studios</p><h2 class="display">The whole lot,<br /><em>in one room.</em></h2></div>
        <p>Feature films, shorts, stills, campaigns, music, voices, avatars, podcasts, recasts and automated workflows. The agents move between them without losing the thread.</p>
      </div>
      <div class="studio-grid">
        {#each STUDIOS as studio, index}
          <a href={studio.route} class="studio-tile" style={`--accent:${studio.accent}`}>
            <div class="tile-top"><span class="tile-glyph"><Glyph name={studio.slug} size={18} /></span><span class="tile-num mono">{String(index + 1).padStart(2, '0')}</span></div>
            <h3>{studio.shortName}</h3>
            <p>{studio.pitch}</p>
            <div class="tile-foot"><span>{studio.models.length} models</span><Glyph name="arrowUpRight" size={14} /></div>
          </a>
        {/each}
      </div>
    </section>

    <section class="capabilities page">
      <div class="section-intro"><p class="eyebrow">Made for the hard parts</p><h2 class="display">The details other<br />studios <em>skip.</em></h2></div>
      <div class="cap-grid">
        {#each capabilities as cap}
          <article class="cap-card"><span class="cap-icon"><Glyph name={cap.icon} size={20} /></span><span class="micro">{cap.tag}</span><h3>{cap.title}</h3><p>{cap.copy}</p><a href="/app">Open studio <Glyph name="arrowRight" size={13} /></a></article>
        {/each}
      </div>
      <div class="tech-band">
        <div><span class="micro">Synchronized AV</span><strong>10s</strong><p>continuous clips with dialogue, score and ambience generated together — not glued on after.</p></div>
        <div><span class="micro">Resolution</span><strong>4K</strong><p>up to 50fps, multi-keyframe conditioning, 3D camera logic and extension beyond the first shot.</p></div>
        <div><span class="micro">Continuity</span><strong>1 face</strong><p>character locks, multi-reference images and wardrobe memory across every shot in the story.</p></div>
        <div><span class="micro">Cost</span><strong>−64%</strong><p>route-aware scheduling picks turbo models for drafts, quality models for hero frames.</p></div>
      </div>
    </section>

    <section class="models-section" id="models">
      <div class="page models-inner">
        <div class="models-copy"><p class="eyebrow">Model federation</p><h2 class="display">{MODEL_ROUTE_TOTAL} routes.<br /><em>One decision.</em></h2><p>LTX-2, Wan 2.2, Seedance, Veo, Sora, Mochi, Open-Sora, Flux, Midjourney, Qwen, Voicebox engines and your own ComfyUI — synchronized through MCP, with automatic fallback when a provider is down.</p><div class="model-pills"><span>Text → video</span><span>Image → video</span><span>Lip sync</span><span>Voice clone</span><span>Music</span><span>LoRA</span><span>Extend</span><span>Upscale</span></div><a href="/app/models" class="btn btn-ghost">Explore the catalog <Glyph name="arrowUpRight" size={14} /></a></div>
        <div class="model-stack">
          {#each [['LTX-2', 'Synchronized AV · 4K · 50fps', '94'], ['WAN 2.2', '4–12s · 720p · multi-shot', '86'], ['SEEDANCE 2', 'Cinematic motion · 2K', '91'], ['FLUX 2', 'Stills · character lock', '97']] as item}
            <div class="model-row"><span class="model-name">{item[0]}</span><span class="model-desc">{item[1]}</span><span class="model-score mono">{item[2]}</span></div>
          {/each}
          <div class="stack-foot"><span class="live-dot"></span> Routing live · 38 providers healthy</div>
        </div>
      </div>
    </section>

    <section class="pricing-section page" id="pricing">
      <div class="section-intro split"><div><p class="eyebrow">Pay once, create forever</p><h2 class="display">Pay for credits.<br /><em>Not subscriptions.</em></h2></div><p>Three creations on the house. When you're ready, load credits once — they never expire and stay in your wallet until you spend them. Every load pays 25% to the friend who invited you.</p></div>
      <div class="pricing-grid">
        {#each PLANS as plan}
          <div class="price-card" class:featured={plan.id === 'basic'}>
            {#if plan.id === 'basic'}<span class="price-badge">Most popular</span>{/if}
            <div class="price-head"><p class="plan-name">{plan.name}</p><p class="plan-price">{plan.price === 0 ? 'Free' : formatNaira(plan.price)}<span>{plan.price === 0 ? ' · 3 outputs' : ` · ${plan.credits.toLocaleString()} credits`}</span></p><p class="plan-desc">{plan.description}</p></div>
            <ul>{#each plan.features as feature}<li><Glyph name="check" size={13} />{feature}</li>{/each}</ul>
            <a href={plan.id === 'trial' ? '/app' : '/login'} class="btn" class:btn-acid={plan.id === 'basic'} class:btn-ghost={plan.id !== 'basic'}>{plan.cta}<Glyph name="arrowUpRight" size={14} /></a>
          </div>
        {/each}
      </div>
      <p class="pricing-note"><Glyph name="lock" size={13} /> Naira pricing · credits never expire · every purchase pays your referrer 25% · no hidden render fees.</p>
      <a class="referral-banner" href="/register" rel="noopener">
        <span class="referral-banner-glyph"><Glyph name="sparkles" size={16} /></span>
        <span class="referral-banner-text"><strong>Earn 25% every time someone you invite loads credits.</strong> Share your code after signing up — every purchase pays you, automatically, across every E-WIN platform.</span>
        <span class="referral-banner-cta">See how it works <Glyph name="arrowRight" size={13} /></span>
      </a>
    </section>

    <section class="final-cta page">
      <div class="cta-art art-frame"><Artwork spec={{ ...heroSpec, seed: 55188, title: 'Northstar', prompt: 'A studio at the edge of the world.', aspect: '16:9' }} src="/renders/signal-dish-dawn.jpg" alt="Northstar studio" /></div>
      <div class="cta-copy"><p class="eyebrow">The next production</p><h2 class="display">Your idea is already<br /><em>in pre-production.</em></h2><p>Open the studio, type the first line, and watch a plan assemble itself. Three outputs free — no card, no watermark on previews.</p><div class="cta-actions"><a href="/app" class="btn btn-acid btn-lg">Enter GuruStudio <Glyph name="arrowUpRight" size={16} /></a><a href="/login" class="btn btn-ghost btn-lg">Sign in</a></div></div>
    </section>
  </main>

  <SiteFooter />
</div>
