import type { Studio, StudioSlug } from '$lib/types';

export const STUDIOS: Studio[] = [
  {
    slug: 'cinema', name: 'Cinema Studio', shortName: 'Cinema', category: 'Film',
    description: 'Direct a complete film from a single idea — script, storyboard, cast, shots, sound and final cut.',
    pitch: 'One prompt. A finished film.', accent: '#34d399', glyph: 'CIN',
    outputs: ['video', 'audio', 'text'],
    capabilities: ['Text to video', 'Image to video', 'Multi-shot story', 'Keyframes', 'Extend', 'Synchronized audio'],
    modes: ['Text to video', 'Image to video', 'Multi-shot film', 'Extend', 'Keyframes'],
    models: ['ltx-2', 'wan-2-2', 'seedance-2', 'kling-3', 'veo-3-1', 'sora-2'],
    featured: true, route: '/app/studio/cinema'
  },
  {
    slug: 'shorts', name: 'AI Shorts', shortName: 'Shorts', category: 'Social',
    description: 'Generate scroll-stopping 9:16 shorts with AI actors, hooks, voice, captions and auto-layout.',
    pitch: 'Built for the first three seconds.', accent: '#ff8caa', glyph: 'SHT',
    outputs: ['video'],
    capabilities: ['UGC actors', 'Hook writer', 'Auto captions', 'Face tracking', 'Two-person stack', 'Auto publish'],
    modes: ['Faceless short', 'UGC actor', 'Talking head', 'Product demo', 'Two-person stack'],
    models: ['seedance-2', 'kling-3', 'hailuo-2-3', 'flux-2', 'chatterbox'],
    featured: true, route: '/app/studio/shorts'
  },
  {
    slug: 'image', name: 'Image Studio', shortName: 'Image', category: 'Visual',
    description: 'A single prompt bar for every image model, with consistent characters and production-ready upscales.',
    pitch: 'Every model. One canvas.', accent: '#38bdf8', glyph: 'IMG',
    outputs: ['image'],
    capabilities: ['Text to image', 'Image edit', 'Consistent character', 'Upscale', 'Background remove', 'Batch'],
    modes: ['Text to image', 'Image to image', 'Character lock', 'Upscale', 'Batch'],
    models: ['flux-2', 'nano-banana-2', 'gpt-image-2', 'ideogram-3', 'midjourney-7', 'qwen-image', 'sdxl'],
    featured: true, route: '/app/studio/image'
  },
  {
    slug: 'art', name: 'AI Art Studio', shortName: 'Art', category: 'Visual',
    description: 'Art direction, concept sheets, poster systems and gallery-grade prints with a coherent visual language.',
    pitch: 'Taste, at scale.', accent: '#f4c76b', glyph: 'ART',
    outputs: ['image'],
    capabilities: ['Art direction', 'Style references', 'Character sheets', 'Poster systems', 'Print export'],
    modes: ['Concept art', 'Poster', 'Character sheet', 'Editorial', 'Print'],
    models: ['flux-2', 'midjourney-7', 'ideogram-3', 'recraft-3', 'sdxl'],
    route: '/app/studio/art'
  },
  {
    slug: 'marketing', name: 'Marketing Studio', shortName: 'Marketing', category: 'Brand',
    description: 'Turn one product truth into a campaign: angles, ads, variants, voiceover and platform-ready cuts.',
    pitch: 'One brief. Every placement.', accent: '#f97316', glyph: 'MKT',
    outputs: ['video', 'image', 'text'],
    capabilities: ['Campaign angles', 'Ad variants', 'UGC scripts', 'Product shots', 'Brand kit', 'A/B hooks'],
    modes: ['Product film', 'UGC ad', 'Static pack', 'Campaign system'],
    models: ['veo-3-1', 'seedance-2', 'flux-2', 'gpt-image-2', 'chatterbox'],
    featured: true, route: '/app/studio/marketing'
  },
  {
    slug: 'vibe-motion', name: 'Vibe Motion', shortName: 'Vibe', category: 'Motion',
    description: 'Animate stills into tactile, looping motion for title cards, album art, product loops and social.',
    pitch: 'Make the still move.', accent: '#a78bfa', glyph: 'VIB',
    outputs: ['video'],
    capabilities: ['Image to motion', 'Camera loops', 'Motion brush', 'Seamless loop', 'Style transfer'],
    modes: ['Cinematic loop', 'Camera move', 'Motion brush', 'Seamless loop'],
    models: ['wan-2-2', 'ltx-2', 'stable-video', 'kling-3'],
    route: '/app/studio/vibe-motion'
  },
  {
    slug: 'lipsync', name: 'Lip Sync Studio', shortName: 'Lip Sync', category: 'Performance',
    description: 'Bring portraits and performances to life with audio-driven lip sync in 30+ languages.',
    pitch: 'Every face, in every language.', accent: '#34d399', glyph: 'LIP',
    outputs: ['video', 'audio'],
    capabilities: ['Portrait to talking video', 'Video lip sync', 'Voice cloning', '30+ languages', 'Emotion control'],
    modes: ['Portrait + audio', 'Video + audio', 'Dub + sync'],
    models: ['infinite-talk', 'latent-sync', 'wan-2-2', 'ltx-2'],
    route: '/app/studio/lipsync'
  },
  {
    slug: 'body-swap', name: 'Recast / Body Swap', shortName: 'Recast', category: 'Performance',
    description: 'Recast a subject or swap a body across image and video while preserving identity, light and motion.',
    pitch: 'Change the body, keep the soul.', accent: '#ff8caa', glyph: 'RCS',
    outputs: ['image', 'video'],
    capabilities: ['Identity preserve', 'Body recast', 'Wardrobe', 'Scene relight', 'Video consistency'],
    modes: ['Image recast', 'Video recast', 'Wardrobe swap'],
    models: ['instant-id', 'sam-3', 'flux-2', 'wan-2-2'],
    route: '/app/studio/body-swap'
  },
  {
    slug: 'clipping', name: 'AI Clipping', shortName: 'Clipping', category: 'Repurpose',
    description: 'Turn long videos into viral 9:16 clips with moment detection, face-tracked crops, captions and dubbing.',
    pitch: 'Find the moment. Cut the noise.', accent: '#38bdf8', glyph: 'CLP',
    outputs: ['video', 'text'],
    capabilities: ['YouTube ingest', 'Viral moment detection', 'Face tracking', 'Two-person stack', 'Captions', 'Dubbing'],
    modes: ['YouTube to shorts', 'Upload to shorts', 'Podcast clips', 'Batch repurpose'],
    models: ['whisper-turbo', 'latent-sync', 'chatterbox', 'ltx-2'],
    featured: true, route: '/app/studio/clipping'
  },
  {
    slug: 'podcast', name: 'Podcast Studio', shortName: 'Podcast', category: 'Audio',
    description: 'Clip several videos into one original storyline, write the through-line and produce a podcast episode.',
    pitch: 'Many sources. One story.', accent: '#f4c76b', glyph: 'POD',
    outputs: ['audio', 'video', 'text'],
    capabilities: ['Multi-source ingest', 'Storyline agent', 'Cold open', 'Chaptering', 'Show notes', 'Audiogram'],
    modes: ['Clip podcast', 'Interview edit', 'Solo explainer', 'Audiogram'],
    models: ['qwen3-tts', 'kokoro', 'chatterbox', 'whisper-turbo'],
    route: '/app/studio/podcast'
  },
  {
    slug: 'music', name: 'AI Music Studio', shortName: 'Music', category: 'Audio',
    description: 'Type a mood, a scene or lyrics. Get a finished track with stems, vocals and a cover.',
    pitch: 'From feeling to full track.', accent: '#f97316', glyph: 'MUS',
    outputs: ['audio', 'image'],
    capabilities: ['Lyrics to song', 'Instrumental', 'Stems', 'Cover art', 'BPM + key', 'Loop export'],
    modes: ['Full song', 'Instrumental', 'Score / cue', 'Loop kit'],
    models: ['yue-2', 'musicgen-3', 'stable-audio-2-5'],
    route: '/app/studio/music'
  },
  {
    slug: 'voice', name: 'AI Voice Studio', shortName: 'Voice', category: 'Audio',
    description: 'Clone any voice, generate speech, dictate into any app and give every agent a voice you own.',
    pitch: 'Your voice, everywhere.', accent: '#a78bfa', glyph: 'VOX',
    outputs: ['audio', 'text'],
    capabilities: ['Voice cloning', 'Preset voices', 'Emotion tags', 'Dictation', 'STT', 'Agent voice'],
    modes: ['Text to speech', 'Clone voice', 'Dictate', 'Transcribe', 'Agent speak'],
    models: ['qwen3-tts', 'chatterbox', 'kokoro', 'omnivoice', 'whisper-turbo'],
    featured: true, route: '/app/studio/voice'
  },
  {
    slug: 'avatars', name: 'Avatar Studio', shortName: 'Avatars', category: 'Identity',
    description: 'Turn one photo into a full-body, multi-angle avatar library — downloadable as a clean image pack.',
    pitch: 'One photo. Every angle.', accent: '#34d399', glyph: 'AVT',
    outputs: ['image', 'bundle'],
    capabilities: ['Full body', '12 camera angles', 'Expression pack', 'Transparent PNG', 'ZIP export'],
    modes: ['Full-body sheet', 'Camera angles', 'Expression pack', 'Transparent cutout'],
    models: ['instant-id', 'flux-2', 'nano-banana-2'],
    route: '/app/studio/avatars'
  },
  {
    slug: 'workflows', name: 'Workflow Studio', shortName: 'Workflows', category: 'Agents',
    description: 'Compose models, agents and MCP tools into repeatable pipelines that run on a schedule or a prompt.',
    pitch: 'Your studio, automated.', accent: '#ff8caa', glyph: 'FLW',
    outputs: ['text', 'image', 'video', 'audio'],
    capabilities: ['Node graph', 'Agent loops', 'MCP tools', 'Webhooks', 'Schedules', 'Checkpoint resume'],
    modes: ['Agent run', 'Visual workflow', 'Scheduled pipeline', 'MCP tool'],
    models: ['ltx-2', 'wan-2-2', 'flux-2', 'qwen3-tts'],
    route: '/app/workflows'
  },
  {
    slug: 'hyperframes', name: 'HyperFrames Studio', shortName: 'Frames', category: 'Motion',
    description: 'Write scenes like HTML — timed layers, templates and captions — then render the composition to video in your browser. The engine is free; model generation still spends credits.',
    pitch: 'Write HTML. Render video.', accent: '#22d3ee', glyph: 'HFR',
    outputs: ['video', 'text'],
    capabilities: ['Scene templates', 'Timed layers', 'Animated captions', 'Brand overlays', 'HTML export', 'Local render'],
    modes: ['Hook frame', 'Quote card', 'Product reveal', 'Caption banner'],
    models: ['ltx-2', 'wan-2-2'],
    route: '/app/studio/hyperframes'
  },
  {
    slug: 'montage', name: 'Montage Studio', shortName: 'Montage', category: 'Film',
    description: 'Assemble clips, B-roll and reference cuts into one governed timeline — pacing checks, captions, transitions and a delivery manifest. Assembly is free; source generation spends credits.',
    pitch: 'Many clips. One cut.', accent: '#fbbf24', glyph: 'MNT',
    outputs: ['video', 'text'],
    capabilities: ['Clip assembly', 'Reference remake', 'SRT captions', 'Pacing gates', 'Transitions', 'Delivery manifest'],
    modes: ['Timeline assembly', 'Reference remake', 'Caption pass', 'Platform cut'],
    models: ['wan-2-2', 'ltx-2'],
    route: '/app/studio/montage'
  }
];

export const STUDIO_MAP: Record<StudioSlug, Studio> = Object.fromEntries(
  STUDIOS.map((studio) => [studio.slug, studio])
) as Record<StudioSlug, Studio>;

export function getStudio(slug: string): Studio | undefined {
  return STUDIO_MAP[slug as StudioSlug];
}

export const STUDIO_CATEGORIES = [...new Set(STUDIOS.map((s) => s.category))];
