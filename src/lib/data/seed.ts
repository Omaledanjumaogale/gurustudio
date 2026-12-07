import type { Run, StudioStateSnapshot } from '$lib/types';

/**
 * Studio samples: real renders produced with the production Workers AI
 * pipeline and shipped as static assets, so every studio opens with something
 * genuinely made by the platform — not procedural placeholders.
 */
function sampleRun(o: {
  id: string; studio: Run['studio']; title: string; prompt: string; kind: Run['kind'];
  aspect: string; duration: number; mode: string; credits: number; seed: number;
  src?: string; accent?: string; note?: string;
}): Run {
  const created = Date.now() - 3 * 24 * 60 * 60 * 1000; // samples age three days back
  return {
    id: o.id,
    studio: o.studio,
    title: o.title,
    prompt: o.prompt,
    model: 'sample',
    modelLabel: o.src ? 'FLUX 1 Schnell · Workers AI' : 'Local engine',
    status: 'complete',
    progress: 100,
    kind: o.kind,
    accent: o.accent ?? '#34d399',
    seed: o.seed,
    aspect: o.aspect,
    resolution: o.aspect === '9:16' ? '1080p' : '2K',
    duration: o.duration,
    mode: o.mode,
    createdAt: created,
    credits: o.credits,
    favorite: false,
    settings: {
      aspect: o.aspect, resolution: o.aspect === '9:16' ? '1080p' : '2K', duration: o.duration,
      mode: o.mode, audio: false, seed: o.seed, creativity: 62, lens: '35mm', aperture: 'f/2.0',
      language: 'English', captions: true, bpm: 76, key: 'A minor'
    },
    note: o.note ?? 'Studio sample — made with GuruStudio.',
    media: o.src ? {
      id: o.id, url: o.src, model: 'FLUX 1 Schnell', engine: 'workers-ai',
      contentType: 'image/jpeg', bytes: 420_000, createdAt: created
    } : undefined
  };
}

export function sampleRuns(): Run[] {
  return [
    sampleRun({ id: 'run_sample_cinema_dish', studio: 'cinema', title: 'The dish at blue hour', prompt: 'A lone radio telescope turns against a bruised sky. Slow push in, 35mm anamorphic, volumetric fog.', kind: 'image', aspect: '16:9', duration: 6, mode: 'Text to video', credits: 90, seed: 811, src: '/renders/signal-dish.jpg', accent: '#38bdf8' }),
    sampleRun({ id: 'run_sample_cinema_face', studio: 'cinema', title: 'She answers', prompt: 'Close on her face, lit by the monitor glow. She says a name she has never spoken. 85mm, shallow focus.', kind: 'image', aspect: '16:9', duration: 5, mode: 'Text to video', credits: 90, seed: 813, src: '/renders/signal-face.jpg', accent: '#ff8caa' }),
    sampleRun({ id: 'run_sample_shorts_rooftop', studio: 'shorts', title: 'Lagos rooftop, 9:16', prompt: 'Dusk rooftop crowd under string lights. Face-tracked single-speaker crop, captions on the seam.', kind: 'image', aspect: '9:16', duration: 8, mode: 'Moment detection', credits: 45, seed: 640, src: '/renders/lagos-rooftop.jpg', accent: '#ff8caa' }),
    sampleRun({ id: 'run_sample_image_dawn', studio: 'image', title: 'Antenna array at dawn', prompt: 'Radio antenna array silhouetted at dawn, orange and indigo sky, morning mist, 14mm wide.', kind: 'image', aspect: '16:9', duration: 0, mode: 'Text to image', credits: 30, seed: 920, src: '/renders/signal-dish-dawn.jpg', accent: '#34d399', note: 'Studio sample — generated with Workers AI.' }),
    sampleRun({ id: 'run_sample_art_bottle', studio: 'art', title: 'Amber study 04', prompt: 'Amber glass in a chrome reflection with desert heat haze, warm rim light, editorial still life.', kind: 'image', aspect: '1:1', duration: 0, mode: 'Text to image', credits: 30, seed: 317, src: '/renders/sahara-bottle.jpg', accent: '#f4c76b' }),
    sampleRun({ id: 'run_sample_marketing_car', studio: 'marketing', title: 'Night-drive key art', prompt: 'Black coupe on an empty desert road at night. Headlights carve the dark. 24mm tracking frame.', kind: 'image', aspect: '16:9', duration: 5, mode: 'Static key frame', credits: 60, seed: 901, src: '/renders/sahara-car.jpg', accent: '#f97316' }),
    sampleRun({ id: 'run_sample_vibe_kids', studio: 'vibe-motion', title: 'Run through the gold', prompt: 'Two children in cardboard helmets sprint through a wheat field at sunset, backlit flare, motion energy.', kind: 'image', aspect: '16:9', duration: 8, mode: 'Motion prompt', credits: 70, seed: 415, src: '/renders/orbit-kids.jpg', accent: '#a78bfa' }),
    sampleRun({ id: 'run_sample_lipsync_cockpit', studio: 'lipsync', title: 'Cockpit dialogue', prompt: 'Two characters peer through the round window, mouths synced to the dialogue line, warm interior light.', kind: 'image', aspect: '16:9', duration: 6, mode: 'Dialogue sync', credits: 75, seed: 522, src: '/renders/orbit-cockpit.jpg', accent: '#38bdf8' }),
    sampleRun({ id: 'run_sample_recast_kids', studio: 'body-swap', title: 'Recast: Orbit Kids', prompt: 'Same scene, new cast. Two-child frame reposed for the recast comparison sheet.', kind: 'image', aspect: '16:9', duration: 5, mode: 'Recast', credits: 80, seed: 523, src: '/renders/orbit-kids.jpg', accent: '#a78bfa' }),
    sampleRun({ id: 'run_sample_clipping_rooftop', studio: 'clipping', title: 'Rooftop set — three moments', prompt: 'Moment detection on rooftop event footage: crowd pulse at 00:12, drop at 00:31, singalong at 00:58.', kind: 'image', aspect: '9:16', duration: 10, mode: 'Clip moments', credits: 25, seed: 641, src: '/renders/lagos-rooftop.jpg', accent: '#ff8caa' }),
    sampleRun({ id: 'run_sample_podcast_vinyl', studio: 'podcast', title: 'Low Tide — episode 01', prompt: 'Cold open over turntable crackle, then the host walks the room. Two-mic session, -16 LUFS.', kind: 'audio', aspect: '1:1', duration: 22, mode: 'Episode draft', credits: 20, seed: 733, src: '/renders/lowtide-vinyl.jpg', accent: '#a78bfa' }),
    sampleRun({ id: 'run_sample_music_keys', studio: 'music', title: 'Before the Rain (cue)', prompt: 'Slow dusty afrobeat cue. 72 BPM, talking drum, warm analog bass. For the moment before a confession.', kind: 'audio', aspect: '1:1', duration: 30, mode: 'Score cue', credits: 20, seed: 771, src: '/renders/lowtide-keyboard.jpg', accent: '#a78bfa' }),
    sampleRun({ id: 'run_sample_voice_signal', studio: 'voice', title: 'Signal trailer VO', prompt: '“Forty years of silence — and tonight it answers.” Trailer voice, steady, close mic, film-grade.', kind: 'audio', aspect: '1:1', duration: 12, mode: 'Narration', credits: 15, seed: 814, src: '/renders/signal-face.jpg', accent: '#38bdf8' }),
    sampleRun({ id: 'run_sample_avatars_orbit', studio: 'avatars', title: 'Orbit Kids — avatar pack', prompt: 'Three-angle character pack: helmet front, three-quarter, profile. Wardrobe locked, light matched.', kind: 'bundle', aspect: '1:1', duration: 0, mode: 'Avatar pack', credits: 40, seed: 524, src: '/renders/orbit-cockpit.jpg', accent: '#a78bfa' }),
    sampleRun({ id: 'run_sample_workflows_signal', studio: 'workflows', title: 'Signal → shorts pipeline', prompt: 'Watch folder → storyboard pass → 9:16 crop → captions → publish to the gallery. Runs nightly.', kind: 'image', aspect: '16:9', duration: 0, mode: 'Automation', credits: 10, seed: 900, src: '/renders/signal-dish-dawn.jpg', accent: '#34d399' })
  ];
}

/**
 * A brand-new account opens with the studio samples so every surface has real
 * platform-made content to show. User work layers on top from the first render.
 */
export function freshState(): StudioStateSnapshot {
  const now = Date.now();
  return {
    version: 1,
    profile: {
      id: '',
      name: '',
      email: '',
      handle: '',
      role: 'Director',
      avatarSeed: Math.floor(Math.random() * 9000) + 1000,
      plan: 'trial',
      joinedAt: now,
      onboarded: false
    },
    workspace: {
      id: '',
      name: 'My studio',
      slug: 'my-studio',
      syncCode: '',
      cloudSync: false,
      convexUrl: '',
      timezone: 'Africa/Lagos'
    },
    usage: {
      plan: 'trial',
      weeklyCredits: 0,
      creditsUsed: 0,
      dailyOutputs: 0,
      dailyCap: 3,
      trialUsed: 0,
      trialCap: 3,
      renewsAt: now + 7 * 24 * 60 * 60 * 1000
    },
    projects: [],
    // Production: new workspaces start empty. The studio's own empty states
    // guide the first render; nothing is pre-populated with demo content.
    runs: [],
    clips: [],
    voices: [],
    avatarSets: [],
    tracks: [],
    queue: [],
    activities: [],
    mcpServers: [
      {
        id: 'mcp_guru',
        name: 'GuruStudio MCP',
        url: '/api/mcp',
        transport: 'http',
        status: 'connected',
        tools: 5,
        scope: 'Catalogue, planning, quotes, generation'
      }
    ],
    savedAt: now
  };
}
