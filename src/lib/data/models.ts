import type { Model, ModelRoute, StudioSlug } from '$lib/types';

interface FamilySpec {
  baseId: string;
  name: string;
  family: string;
  provider: string;
  license: string;
  modalities: Model["modalities"];
  studios: StudioSlug[];
  modes: string[];
  aspects: string[];
  resolutions: string[];
  durations: number[];
  audio: boolean;
  cost: number;
  open: boolean;
  description: string;
  badge?: string;
}

const VIDEO_ASPECTS = ["16:9", "9:16", "1:1", "4:3"];
const VIDEO_RES = ["720p", "1080p", "4K"];
const IMAGE_ASPECTS = ["1:1", "4:5", "16:9", "9:16"];
const IMAGE_RES = ["1K", "2K", "4K"];

const FAMILIES: FamilySpec[] = [
  { baseId: "ltx-2", name: "LTX-2", family: "LTX", provider: "Lightricks", license: "Apache-2.0 (code) / LTX model licence", modalities: ["video", "audio"], studios: ["cinema", "vibe-motion", "lipsync", "hyperframes", "montage"], modes: ["Text to video", "Image to video", "Multi-keyframe", "Extend", "Keyframes"], aspects: VIDEO_ASPECTS, resolutions: ["1080p", "4K"], durations: [6, 10], audio: true, cost: 120, open: true, description: "DiT video generation with synchronized audio, 4K, 50fps, keyframes and extension.", badge: "AUDIO + VIDEO" },
  { baseId: "wan-2-2", name: "Wan 2.2", family: "Wan", provider: "Alibaba", license: "Apache-2.0", modalities: ["video"], studios: ["cinema", "vibe-motion", "body-swap", "lipsync", "montage", "hyperframes"], modes: ["Text to video", "Image to video", "Multi-shot", "Speech to video"], aspects: VIDEO_ASPECTS, resolutions: VIDEO_RES, durations: [5, 8], audio: false, cost: 90, open: true, description: "MoE video model with strong motion, 720p speed and cinematic multi-shot control.", badge: "OPEN" },
  { baseId: "open-sora-2", name: "Open-Sora 2.0", family: "Open-Sora", provider: "HPC-AI", license: "Apache-2.0", modalities: ["video"], studios: ["cinema", "workflows"], modes: ["Text to video", "Image to video", "Motion score", "Prompt refine"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [4, 8], audio: false, cost: 70, open: true, description: "Efficient open video production with prompt refinement and motion control." },
  { baseId: "mochi-1", name: "Mochi 1", family: "Mochi", provider: "Genmo", license: "Apache-2.0", modalities: ["video"], studios: ["cinema", "vibe-motion"], modes: ["Text to video", "Image to video"], aspects: VIDEO_ASPECTS, resolutions: ["480p", "720p"], durations: [5], audio: false, cost: 60, open: true, description: "High-fidelity open model with strong prompt adherence and natural motion." },
  { baseId: "agnes-2", name: "Agnes Video 2", family: "Agnes", provider: "Agnes AI", license: "Free API terms", modalities: ["video"], studios: ["cinema", "shorts"], modes: ["Text to video", "Image to video", "Multi-shot story", "Keyframes"], aspects: VIDEO_ASPECTS, resolutions: ["720p"], durations: [4, 8, 12], audio: true, cost: 40, open: false, description: "Free-tier 4–12s 720p generation with multi-shot stories and TTS narration.", badge: "FREE TIER" },
  { baseId: "seedance-2", name: "Seedance 2.0", family: "Seedance", provider: "ByteDance", license: "Commercial API", modalities: ["video"], studios: ["cinema", "shorts", "marketing"], modes: ["Text to video", "Image to video", "Extend", "Reference to video"], aspects: ["16:9", "9:16", "4:3", "3:4"], resolutions: ["720p", "1080p"], durations: [5, 10], audio: true, cost: 150, open: false, description: "Expressive multi-shot generation with references, extension and native audio.", badge: "NEW" },
  { baseId: "kling-3", name: "Kling 3", family: "Kling", provider: "Kuaishou", license: "Commercial API", modalities: ["video"], studios: ["cinema", "shorts", "vibe-motion"], modes: ["Text to video", "Image to video", "Motion control", "4K"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p", "4K"], durations: [5, 10], audio: true, cost: 160, open: false, description: "Cinematic motion, strong character consistency and 4K output." },
  { baseId: "veo-3-1", name: "Veo 3.1", family: "Veo", provider: "Google", license: "Commercial API", modalities: ["video", "audio"], studios: ["cinema", "marketing", "shorts"], modes: ["Text to video", "Image to video", "Reference to video", "Extend"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p", "4K"], durations: [4, 8], audio: true, cost: 180, open: false, description: "Native audio, reference conditioning and precise camera direction.", badge: "AUDIO" },
  { baseId: "sora-2", name: "Sora 2", family: "Sora", provider: "OpenAI", license: "Commercial API", modalities: ["video", "audio"], studios: ["cinema", "marketing"], modes: ["Text to video", "Image to video", "Remix", "Extend"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [5, 10], audio: true, cost: 190, open: false, description: "Long-form world simulation with synchronized dialogue and sound." },
  { baseId: "hailuo-2-3", name: "Hailuo 2.3", family: "Hailuo", provider: "MiniMax", license: "Commercial API", modalities: ["video"], studios: ["shorts", "cinema"], modes: ["Text to video", "Image to video", "Talking head"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [6, 10], audio: false, cost: 95, open: false, description: "Fast, characterful motion for social and performance-led shorts." },
  { baseId: "runway-gen-4", name: "Runway Gen-4", family: "Runway", provider: "Runway", license: "Commercial API", modalities: ["video"], studios: ["cinema", "lipsync"], modes: ["Text to video", "Image to video", "Camera control"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [5, 10], audio: false, cost: 140, open: false, description: "Directable camera motion and consistent characters across shots." },
  { baseId: "pika-2-2", name: "Pika 2.2", family: "Pika", provider: "Pika Labs", license: "Commercial API", modalities: ["video"], studios: ["shorts", "vibe-motion"], modes: ["Text to video", "Image to video", "Pikaffect", "Loop"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [3, 5], audio: false, cost: 65, open: false, description: "Playful motion effects and loopable social-first generations." },
  { baseId: "luma-ray-3", name: "Luma Ray3", family: "Ray", provider: "Luma", license: "Commercial API", modalities: ["video"], studios: ["cinema", "marketing"], modes: ["Text to video", "Image to video", "Keyframes"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p", "4K"], durations: [5, 10], audio: false, cost: 130, open: false, description: "High dynamic range cinematography and reliable keyframe control." },
  { baseId: "higgsfield-soul-2", name: "Soul 2", family: "Soul", provider: "Higgsfield", license: "Commercial API", modalities: ["image"], studios: ["image", "marketing", "art"], modes: ["Text to image", "Image edit", "Reference"], aspects: IMAGE_ASPECTS, resolutions: IMAGE_RES, durations: [0], audio: false, cost: 20, open: false, description: "Editorial-grade character and product photography with a distinctive point of view." },
  { baseId: "flux-2", name: "FLUX.2", family: "FLUX", provider: "Black Forest Labs", license: "Commercial API / open weights", modalities: ["image", "editing"], studios: ["image", "art", "marketing", "body-swap", "avatars"], modes: ["Text to image", "Image edit", "Multi-reference", "Upscale"], aspects: IMAGE_ASPECTS, resolutions: IMAGE_RES, durations: [0], audio: false, cost: 18, open: true, description: "Versatile image model with strong text rendering and multi-reference consistency.", badge: "OPEN WEIGHTS" },
  { baseId: "nano-banana-2", name: "Nano Banana 2", family: "Nano Banana", provider: "Google", license: "Commercial API", modalities: ["image", "editing"], studios: ["image", "art", "avatars"], modes: ["Text to image", "Image edit", "Character lock", "Search grounding"], aspects: IMAGE_ASPECTS, resolutions: IMAGE_RES, durations: [0], audio: false, cost: 22, open: false, description: "Fast, high-fidelity generation and editing with up to 14 reference images." },
  { baseId: "gpt-image-2", name: "GPT Image 2", family: "GPT Image", provider: "OpenAI", license: "Commercial API", modalities: ["image", "editing"], studios: ["image", "marketing", "art"], modes: ["Text to image", "Image edit", "Transparent"], aspects: IMAGE_ASPECTS, resolutions: ["1K", "2K"], durations: [0], audio: false, cost: 25, open: false, description: "Prompt-accurate images, layout control and clean transparent exports." },
  { baseId: "ideogram-3", name: "Ideogram 3", family: "Ideogram", provider: "Ideogram", license: "Commercial API", modalities: ["image"], studios: ["image", "art", "marketing"], modes: ["Text to image", "Style reference", "Typography"], aspects: IMAGE_ASPECTS, resolutions: IMAGE_RES, durations: [0], audio: false, cost: 16, open: false, description: "Best-in-class typography, poster design and graphic composition." },
  { baseId: "midjourney-7", name: "Midjourney v7", family: "Midjourney", provider: "Midjourney", license: "Commercial API", modalities: ["image"], studios: ["art", "image"], modes: ["Text to image", "Style reference", "Character reference"], aspects: IMAGE_ASPECTS, resolutions: ["1K", "2K"], durations: [0], audio: false, cost: 24, open: false, description: "Aesthetic-first image generation with rich art direction." },
  { baseId: "sdxl", name: "SDXL Lightning", family: "Stable Diffusion", provider: "Stability AI", license: "OpenRAIL++-M", modalities: ["image", "editing"], studios: ["image", "art", "avatars"], modes: ["Text to image", "Image to image", "Inpaint"], aspects: IMAGE_ASPECTS, resolutions: ["1K", "2K"], durations: [0], audio: false, cost: 8, open: true, description: "Fast local image generation for iteration, batches and LoRA styles." },
  { baseId: "qwen-image", name: "Qwen-Image", family: "Qwen", provider: "Alibaba", license: "Apache-2.0", modalities: ["image", "editing"], studios: ["image", "art"], modes: ["Text to image", "Image edit", "Typography"], aspects: IMAGE_ASPECTS, resolutions: ["1K", "2K"], durations: [0], audio: false, cost: 10, open: true, description: "Strong multilingual typography and instruction-based editing." },
  { baseId: "recraft-3", name: "Recraft V3", family: "Recraft", provider: "Recraft", license: "Commercial API", modalities: ["image"], studios: ["art", "marketing"], modes: ["Text to image", "Vector art", "Brand style"], aspects: IMAGE_ASPECTS, resolutions: IMAGE_RES, durations: [0], audio: false, cost: 15, open: false, description: "Brand-consistent illustration, vector output and art direction." },
  { baseId: "vidu-q2", name: "Vidu Q2", family: "Vidu", provider: "Shengshu", license: "Commercial API", modalities: ["video"], studios: ["cinema", "shorts"], modes: ["Text to video", "Image to video", "Reference to video"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [4, 8], audio: false, cost: 85, open: false, description: "Multi-reference consistency and fast anime or stylized motion." },
  { baseId: "pixverse-v5", name: "PixVerse V5", family: "PixVerse", provider: "AIsphere", license: "Commercial API", modalities: ["video"], studios: ["shorts", "vibe-motion"], modes: ["Text to video", "Image to video", "Effect template"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [4, 8], audio: false, cost: 55, open: false, description: "Trend-first effects and fast social generation." },
  { baseId: "hunyuan-video", name: "HunyuanVideo", family: "Hunyuan", provider: "Tencent", license: "Tencent licence", modalities: ["video"], studios: ["cinema", "workflows"], modes: ["Text to video", "Image to video", "LoRA style"], aspects: VIDEO_ASPECTS, resolutions: ["720p", "1080p"], durations: [5, 8], audio: false, cost: 75, open: true, description: "Large open video model with a strong ecosystem of styles and LoRAs." },
  { baseId: "cogvideo-x", name: "CogVideoX", family: "CogVideo", provider: "Zhipu AI", license: "Apache-2.0", modalities: ["video"], studios: ["cinema", "workflows"], modes: ["Text to video", "Image to video"], aspects: VIDEO_ASPECTS, resolutions: ["480p", "720p"], durations: [4, 6], audio: false, cost: 45, open: true, description: "Efficient open text and image to video generation for local workflows." },
  { baseId: "stable-video", name: "Stable Video Diffusion", family: "SVD", provider: "Stability AI", license: "Stability Community", modalities: ["video"], studios: ["vibe-motion", "cinema"], modes: ["Image to video", "Camera motion", "Loop"], aspects: VIDEO_ASPECTS, resolutions: ["576p", "720p"], durations: [4], audio: false, cost: 30, open: true, description: "Reliable image-to-motion with camera moves and seamless loops." },
  { baseId: "kokoro", name: "Kokoro 82M", family: "Kokoro", provider: "hexgrad", license: "Apache-2.0", modalities: ["voice", "audio"], studios: ["voice", "podcast"], modes: ["Text to speech", "Preset voices", "Multi-language"], aspects: ["1:1"], resolutions: ["48kHz"], durations: [30, 60], audio: true, cost: 2, open: true, description: "Tiny, fast, free TTS with 54 curated voices across 8 languages.", badge: "FREE" },
  { baseId: "chatterbox", name: "Chatterbox Turbo", family: "Chatterbox", provider: "Resemble AI", license: "MIT", modalities: ["voice", "audio"], studios: ["voice", "shorts", "lipsync", "podcast"], modes: ["Text to speech", "Voice clone", "Emotion tags"], aspects: ["1:1"], resolutions: ["44.1kHz"], durations: [30, 60], audio: true, cost: 4, open: true, description: "350M expressive TTS with paralinguistic tags and zero-shot cloning.", badge: "CLONE" },
  { baseId: "qwen3-tts", name: "Qwen3-TTS", family: "Qwen TTS", provider: "Alibaba", license: "Apache-2.0", modalities: ["voice", "audio"], studios: ["voice", "podcast", "lipsync"], modes: ["Text to speech", "Voice clone", "Voice design", "Delivery control"], aspects: ["1:1"], resolutions: ["48kHz"], durations: [30, 60], audio: true, cost: 5, open: true, description: "Multilingual cloning and natural-language delivery control in 10 languages." },
  { baseId: "yue-2", name: "YuE2", family: "YuE", provider: "YuE / open", license: "Apache-2.0", modalities: ["audio"], studios: ["music"], modes: ["Lyrics to song", "Full song", "Instrumental", "Stems"], aspects: ["1:1"], resolutions: ["44.1kHz"], durations: [45, 90], audio: true, cost: 12, open: true, description: "Turns lyrics and a mood into a complete song with vocals and arrangement.", badge: "FREE" },
  { baseId: "musicgen-3", name: "MusicGen 3", family: "MusicGen", provider: "Meta", license: "MIT (code) / CC-BY-NC (weights)", modalities: ["audio"], studios: ["music"], modes: ["Text to music", "Melody conditioning", "Loop"], aspects: ["1:1"], resolutions: ["32kHz"], durations: [30, 60], audio: true, cost: 8, open: true, description: "Controllable instrumental generation with melody and rhythm conditioning." },
  { baseId: "stable-audio-2-5", name: "Stable Audio 2.5", family: "Stable Audio", provider: "Stability AI", license: "Commercial API", modalities: ["audio"], studios: ["music"], modes: ["Text to audio", "Sound design", "Loop"], aspects: ["1:1"], resolutions: ["44.1kHz"], durations: [30, 90], audio: true, cost: 10, open: false, description: "Production-ready music and sound design with clean loop exports." },
  { baseId: "whisper-turbo", name: "Whisper Turbo", family: "Whisper", provider: "OpenAI", license: "MIT", modalities: ["audio"], studios: ["voice", "clipping", "podcast"], modes: ["Transcribe", "Word timestamps", "Translate"], aspects: ["1:1"], resolutions: ["16kHz"], durations: [60], audio: true, cost: 1, open: true, description: "Fast multilingual transcription with word-level timestamps." },
  { baseId: "omnivoice", name: "OmniVoice", family: "OmniVoice", provider: "Open source", license: "CC-BY-NC weights", modalities: ["voice"], studios: ["voice", "podcast"], modes: ["Voice clone", "Voice design", "23 languages"], aspects: ["1:1"], resolutions: ["48kHz"], durations: [30, 60], audio: true, cost: 3, open: true, description: "Zero-shot cloning and attribute-based voice design across 23 languages." },
  { baseId: "infinite-talk", name: "InfiniteTalk", family: "InfiniteTalk", provider: "MeiGen", license: "Apache-2.0", modalities: ["video", "audio"], studios: ["lipsync", "cinema"], modes: ["Portrait to video", "Video to video", "Long-form sync"], aspects: ["9:16", "16:9", "1:1"], resolutions: ["480p", "720p"], durations: [10, 30], audio: true, cost: 80, open: true, description: "Audio-driven talking video with stable identity over long generations." },
  { baseId: "latent-sync", name: "LatentSync", family: "LatentSync", provider: "ByteDance", license: "Apache-2.0", modalities: ["video", "audio"], studios: ["lipsync", "clipping"], modes: ["Video lip sync", "Dub", "Translate"], aspects: ["9:16", "16:9"], resolutions: ["720p", "1080p"], durations: [15, 30], audio: true, cost: 55, open: true, description: "Frame-accurate lip sync for existing video with multilingual dubbing." },
  { baseId: "instant-id", name: "InstantID", family: "InstantID", provider: "InstantID", license: "Apache-2.0", modalities: ["image", "editing"], studios: ["avatars", "body-swap", "image"], modes: ["Identity preserve", "Full-body sheet", "Camera angles"], aspects: ["1:1", "4:5", "9:16"], resolutions: ["1K", "2K"], durations: [0], audio: false, cost: 9, open: true, description: "Identity-preserving portrait generation from a single reference." },
  { baseId: "sam-3", name: "SAM 3", family: "SAM", provider: "Meta", license: "Apache-2.0", modalities: ["editing"], studios: ["body-swap", "workflows"], modes: ["Segment", "Matte", "Body mask", "Wardrobe"], aspects: ["1:1"], resolutions: ["4K"], durations: [0], audio: false, cost: 5, open: true, description: "Promptable segmentation and clean mattes for recast and compositing." },
  { baseId: "liveportrait", name: "LivePortrait", family: "LivePortrait", provider: "Kuaishou", license: "MIT", modalities: ["video"], studios: ["lipsync", "avatars"], modes: ["Portrait animation", "Expression transfer", "Talking head"], aspects: ["9:16", "1:1"], resolutions: ["720p", "1080p"], durations: [10, 30], audio: true, cost: 35, open: true, description: "Expressive portrait animation and real-time performance transfer." }
];

const BASE_ROUTES = 12;

function makeVariants(spec: FamilySpec): Model[] {
  const variants: Array<{ suffix: string; label: string; speed: Model["speed"]; cost: number; badge?: string }> = [
    { suffix: "", label: spec.name, speed: "balanced", cost: spec.cost, badge: spec.badge },
    { suffix: "-turbo", label: `${spec.name} Turbo`, speed: "turbo", cost: Math.max(2, Math.round(spec.cost * 0.55)), badge: "FAST" }
  ];
  return variants.map((variant) => ({
    id: `${spec.baseId}${variant.suffix}`,
    name: variant.label,
    family: spec.family,
    provider: spec.provider,
    license: spec.license,
    modalities: spec.modalities,
    studios: spec.studios,
    modes: spec.modes,
    aspects: spec.aspects,
    resolutions: spec.resolutions,
    durations: spec.durations,
    audio: spec.audio,
    speed: variant.speed,
    cost: variant.cost,
    open: spec.open,
    description: spec.description,
    routeCount: BASE_ROUTES,
    badge: variant.badge
  }));
}

export const MODEL_CATALOG: Model[] = FAMILIES.flatMap(makeVariants);
export const MODEL_FAMILY_COUNT = FAMILIES.length;
export const MODEL_COUNT = MODEL_CATALOG.length;
export const MODEL_ROUTE_TOTAL = MODEL_CATALOG.reduce((sum, model) => sum + model.routeCount, 0);

export function getModel(id: string): Model | undefined {
  return MODEL_CATALOG.find((model) => model.id === id);
}

export function modelLabel(id: string): string {
  return getModel(id)?.name ?? id;
}

export function modelsForStudio(studio: StudioSlug): Model[] {
  return MODEL_CATALOG.filter((model) => model.studios.includes(studio));
}

export function getDefaultModel(studio: StudioSlug): Model {
  const models = modelsForStudio(studio);
  return models.find((model) => model.speed === "balanced") ?? models[0] ?? MODEL_CATALOG[0];
}

export function searchModels(
  query: string,
  studio?: StudioSlug,
  filters: { modality?: string; open?: boolean } = {}
): Model[] {
  const q = query.trim().toLowerCase();
  return MODEL_CATALOG.filter((model) => {
    if (studio && !model.studios.includes(studio)) return false;
    if (filters.modality && !model.modalities.includes(filters.modality as Model["modalities"][number])) return false;
    if (filters.open !== undefined && model.open !== filters.open) return false;
    if (!q) return true;
    return [model.name, model.family, model.provider, model.description, ...model.modes]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

export function expandRoutes(model: Model, limit = 12): ModelRoute[] {
  const routes: ModelRoute[] = [];
  const modes = model.modes.slice(0, 4);
  const aspects = model.aspects.slice(0, 3);
  const resolutions = model.resolutions.slice(0, 2);
  const durations = model.durations.length ? model.durations.slice(0, 2) : [0];
  for (const mode of modes) {
    for (const aspect of aspects) {
      for (const resolution of resolutions) {
        for (const duration of durations) {
          if (routes.length >= limit) return routes;
          routes.push({
            id: `${model.id}:${mode}:${aspect}:${resolution}:${duration}`,
            modelId: model.id,
            label: `${mode} · ${aspect} · ${resolution}${duration ? ` · ${duration}s` : ""}`,
            mode, aspect, resolution, duration,
            audio: model.audio,
            credits: Math.round(model.cost * (resolution.includes("4K") ? 1.6 : 1) * (duration > 8 ? 1.25 : 1))
          });
        }
      }
    }
  }
  return routes;
}

export const MODEL_BADGES = ["OPEN", "FREE", "AUDIO", "4K", "CLONE", "NEW"];
