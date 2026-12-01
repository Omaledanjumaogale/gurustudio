import type { Project, Run, StudioStateSnapshot } from '$lib/types';

const NOW = Date.UTC(2026, 11, 1, 19, 42);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const projectRuns = {
  lastSignal: ["run_cinema_signal", "run_art_signal"],
  sahara: ["run_cinema_sahara", "run_image_sahara", "run_lipsync_sahara"],
  fieldNotes: ["run_clip_lagos"],
  orbitKids: ["run_cinema_orbit", "run_marketing_orbit"],
  lowTide: ["run_music_lowtide", "run_art_lowtide"]
};

const projects: Project[] = [
  {
    id: "prj_last_signal", title: "The Last Signal", logline: "A radio astronomer hears a voice from a star that went dark forty years ago — and it knows her name.",
    genre: "Sci-fi / Mystery", status: "rendering", createdAt: NOW - 18 * DAY, updatedAt: NOW - 36 * MINUTE, seed: 1482, accent: "#d7ff48", studio: "cinema",
    shots: [
      { id: "shot_signal_1", index: 1, title: "The dish at blue hour", description: "A lone radio telescope turns against a bruised sky. Slow push in.", camera: "35mm · slow dolly", duration: 6, status: "generated", seed: 811, accent: "#8ac7ff" },
      { id: "shot_signal_2", index: 2, title: "The signal arrives", description: "Headphones. A waveform blooms across an oscilloscope. Her breath stops.", camera: "50mm · macro", duration: 4, status: "generated", seed: 812, accent: "#d7ff48" },
      { id: "shot_signal_3", index: 3, title: "She answers", description: "Close on her face, lit by the monitor. She says a name she has never spoken.", camera: "85mm · static", duration: 5, status: "generated", seed: 813, accent: "#ff8caa" },
      { id: "shot_signal_4", index: 4, title: "The corridor", description: "Fluorescent corridor stretches impossibly. She walks toward a door that should not exist.", camera: "24mm · steadicam", duration: 6, status: "generated", seed: 814, accent: "#b8a1ff" },
      { id: "shot_signal_5", index: 5, title: "Star field", description: "The dish silhouetted against a turning galaxy. A single point pulses in rhythm with her pulse.", camera: "14mm · time-lapse", duration: 5, status: "planned", seed: 815, accent: "#8ac7ff" },
      { id: "shot_signal_6", index: 6, title: "Title", description: "The Last Signal. Type emerges from static.", camera: "graphics", duration: 3, status: "planned", seed: 816, accent: "#d7ff48" }
    ],
    characters: [
      { id: "char_ada", name: "Dr. Ada Ilesanmi", role: "Lead", description: "Astronomer. 38. Stillness before she speaks. Wears her father’s field watch.", seed: 401, locked: true },
      { id: "char_voice", name: "The Voice", role: "Antagonist / signal", description: "Never seen. Speaks in her own cadence, one breath behind.", seed: 402, locked: true }
    ],
    runIds: projectRuns.lastSignal, coverRunId: "run_cinema_signal"
  },
  {
    id: "prj_sahara", title: "Sahara / After Dark", logline: "A night-drive campaign for a fragrance that smells like heat, chrome and the moment before rain.",
    genre: "Fashion / Campaign", status: "review", createdAt: NOW - 11 * DAY, updatedAt: NOW - 2 * HOUR, seed: 2917, accent: "#ff8caa", studio: "marketing",
    shots: [
      { id: "shot_sahara_1", index: 1, title: "Car exterior", description: "Black coupe on an empty desert road. Headlights carve the dark.", camera: "24mm · tracking", duration: 5, status: "generated", seed: 901, accent: "#ff8caa" },
      { id: "shot_sahara_2", index: 2, title: "The bottle", description: "Amber glass in a chrome reflection. Heat shimmer.", camera: "85mm · macro", duration: 4, status: "generated", seed: 902, accent: "#f4c76b" },
      { id: "shot_sahara_3", index: 3, title: "Portrait", description: "Woman in the passenger seat, wind in her hair, eyes closed.", camera: "50mm · handheld", duration: 5, status: "generated", seed: 903, accent: "#ff8caa" },
      { id: "shot_sahara_4", index: 4, title: "Logo", description: "Sahara / After Dark. Chrome type dissolves into sand.", camera: "graphics", duration: 3, status: "planned", seed: 904, accent: "#f4c76b" }
    ],
    characters: [{ id: "char_sahara", name: "Nadia", role: "Lead", description: "Quiet confidence. Sun-warmed skin, sleek bob, silver rings.", seed: 501, locked: true }],
    runIds: projectRuns.sahara, coverRunId: "run_cinema_sahara"
  },
  {
    id: "prj_field_notes", title: "Field Notes: Lagos", logline: "Five makers, one city, and the small hours that make the work possible.",
    genre: "Documentary", status: "storyboard", createdAt: NOW - 7 * DAY, updatedAt: NOW - 6 * HOUR, seed: 7731, accent: "#f4c76b", studio: "clipping",
    shots: [
      { id: "shot_lagos_1", index: 1, title: "Yaba at 5:40", description: "Rain on a studio window. A producer rewires a synth.", camera: "35mm · handheld", duration: 5, status: "planned", seed: 601, accent: "#f4c76b" },
      { id: "shot_lagos_2", index: 2, title: "The market", description: "Fabric stalls in morning light. Hands, color, motion.", camera: "24mm · observational", duration: 6, status: "planned", seed: 602, accent: "#ff6a3d" },
      { id: "shot_lagos_3", index: 3, title: "Interview", description: "Ceramicist speaks directly to camera. Quiet room, hard light.", camera: "50mm · static", duration: 8, status: "planned", seed: 603, accent: "#8ac7ff" }
    ],
    characters: [{ id: "char_lagos", name: "The Makers", role: "Ensemble", description: "Five creative practitioners across music, ceramics, fashion, food and film.", seed: 701, locked: false }],
    runIds: projectRuns.fieldNotes, coverRunId: "run_clip_lagos"
  },
  {
    id: "prj_orbit_kids", title: "Orbit Kids", logline: "Three kids, one borrowed rocket, and a galaxy that keeps rearranging itself.",
    genre: "Animation / Family", status: "development", createdAt: NOW - 3 * DAY, updatedAt: NOW - 9 * HOUR, seed: 4040, accent: "#8ac7ff", studio: "cinema",
    shots: [
      { id: "shot_orbit_1", index: 1, title: "Launch", description: "Cardboard rocket in a backyard. It hums. It should not hum.", camera: "wide · crane", duration: 5, status: "planned", seed: 301, accent: "#d7ff48" },
      { id: "shot_orbit_2", index: 2, title: "The map", description: "A star map unfolds across the kitchen table, bigger than the room.", camera: "top-down", duration: 4, status: "planned", seed: 302, accent: "#b8a1ff" }
    ],
    characters: [{ id: "char_orbit", name: "The Orbit Kids", role: "Trio", description: "Mina (11), Tunde (9), and Bebe the cat. Bold shapes, warm colors.", seed: 801, locked: true }],
    runIds: projectRuns.orbitKids, coverRunId: "run_cinema_orbit"
  },
  {
    id: "prj_low_tide", title: "Low Tide", logline: "A music film shot in one continuous dusk. Two people, one car, no destination.",
    genre: "Music film", status: "delivered", createdAt: NOW - 30 * DAY, updatedAt: NOW - 4 * DAY, seed: 9091, accent: "#b8a1ff", studio: "music",
    shots: [
      { id: "shot_tide_1", index: 1, title: "Dusk drive", description: "Coastal road, windows down, sky turning violet.", camera: "35mm · process", duration: 6, status: "generated", seed: 201, accent: "#b8a1ff" },
      { id: "shot_tide_2", index: 2, title: "The shore", description: "Feet in wet sand. The tide pulls back further than it should.", camera: "50mm · slow pan", duration: 5, status: "generated", seed: 202, accent: "#8ac7ff" },
      { id: "shot_tide_3", index: 3, title: "Final chorus", description: "Wide silhouette against the last light. Cut to black on the downbeat.", camera: "24mm · static", duration: 7, status: "generated", seed: 203, accent: "#ff8caa" }
    ],
    characters: [{ id: "char_tide", name: "The Couple", role: "Duet", description: "Two silhouettes, one shared jacket, no names.", seed: 211, locked: true }],
    runIds: projectRuns.lowTide, coverRunId: "run_music_lowtide"
  }
];

const runs: Run[] = [
  {
    id: "run_cinema_signal", studio: "cinema", projectId: "prj_last_signal", projectTitle: "The Last Signal", title: "The Last Signal — Teaser",
    prompt: "A radio astronomer in a remote desert observatory receives a transmission from a star that died forty years ago. Anamorphic, blue-hour, slow cinema, grain, 4K.",
    model: "ltx-2", modelLabel: "LTX-2", status: "complete", progress: 100, kind: "video", accent: "#d7ff48", seed: 1482,
    aspect: "16:9", resolution: "4K", duration: 10, mode: "Multi-shot film", createdAt: NOW - 36 * MINUTE, credits: 240, favorite: true,
    settings: { aspect: "16:9", resolution: "4K", duration: 10, mode: "Multi-shot film", audio: true, seed: 1482, creativity: 64, camera: "ARRI Alexa 35", lens: "35mm anamorphic", aperture: "f/2.8", captions: false }
  },
  {
    id: "run_cinema_sahara", studio: "cinema", projectId: "prj_sahara", projectTitle: "Sahara / After Dark", title: "Sahara — Night Drive",
    prompt: "A black coupe tears across a moonlit desert road, heat shimmer rising. Amber fragrance bottle catches the headlights. Luxury fragrance campaign, cinematic, 35mm grain.",
    model: "seedance-2", modelLabel: "Seedance 2.0", status: "rendering", progress: 68, kind: "video", accent: "#ff8caa", seed: 2917,
    aspect: "16:9", resolution: "1080p", duration: 8, mode: "Text to video", createdAt: NOW - 2 * HOUR, credits: 160, favorite: false,
    settings: { aspect: "16:9", resolution: "1080p", duration: 8, mode: "Text to video", audio: true, seed: 2917, creativity: 72, camera: "RED V-Raptor", lens: "50mm", aperture: "f/1.8", captions: false }
  },
  {
    id: "run_cinema_orbit", studio: "cinema", projectId: "prj_orbit_kids", projectTitle: "Orbit Kids", title: "Orbit Kids — Title Sequence",
    prompt: "Three kids launch a cardboard rocket from a suburban backyard. The rocket hums, lifts, and the sky folds open like paper. Hand-painted animation, warm palette.",
    model: "kling-3", modelLabel: "Kling 3", status: "queued", progress: 0, kind: "video", accent: "#8ac7ff", seed: 4040,
    aspect: "16:9", resolution: "1080p", duration: 6, mode: "Text to video", createdAt: NOW - 7 * HOUR, credits: 120, favorite: false,
    settings: { aspect: "16:9", resolution: "1080p", duration: 6, mode: "Text to video", audio: false, seed: 4040, creativity: 80, captions: false }
  },
  {
    id: "run_image_sahara", studio: "image", projectId: "prj_sahara", projectTitle: "Sahara / After Dark", title: "Sahara — Campaign Key Art",
    prompt: "Editorial key art: fragrance bottle on chrome plinth, desert heat haze, single hard light, deep shadow, luxury campaign, 4K.",
    model: "flux-2", modelLabel: "FLUX.2", status: "complete", progress: 100, kind: "image", accent: "#f4c76b", seed: 3128,
    aspect: "4:5", resolution: "4K", duration: 0, mode: "Text to image", createdAt: NOW - 5 * HOUR, credits: 32, favorite: true,
    settings: { aspect: "4:5", resolution: "4K", duration: 0, mode: "Text to image", audio: false, seed: 3128, creativity: 55 }
  },
  {
    id: "run_art_lowtide", studio: "art", projectId: "prj_low_tide", projectTitle: "Low Tide", title: "Low Tide — Poster Study",
    prompt: "Italian film poster for a dusk-lit music film. Two silhouettes, torn paper texture, hand-set serif, violet and sea-glass palette.",
    model: "midjourney-7", modelLabel: "Midjourney v7", status: "complete", progress: 100, kind: "image", accent: "#b8a1ff", seed: 9091,
    aspect: "4:5", resolution: "2K", duration: 0, mode: "Poster", createdAt: NOW - 8 * HOUR, credits: 24, favorite: true,
    settings: { aspect: "4:5", resolution: "2K", duration: 0, mode: "Poster", audio: false, seed: 9091, creativity: 70 }
  },
  {
    id: "run_shorts_rule", studio: "shorts", title: "The 3-second rule",
    prompt: "A creator explains why the first three seconds decide everything. Fast cuts, direct-to-camera, captions on the seam, acid-green studio.",
    model: "seedance-2-turbo", modelLabel: "Seedance 2.0 Turbo", status: "complete", progress: 100, kind: "video", accent: "#ff8caa", seed: 5512,
    aspect: "9:16", resolution: "1080p", duration: 5, mode: "UGC actor", createdAt: NOW - 14 * HOUR, credits: 75, favorite: false,
    settings: { aspect: "9:16", resolution: "1080p", duration: 5, mode: "UGC actor", audio: true, seed: 5512, creativity: 66, voice: "Morgan", captions: true }
  },
  {
    id: "run_music_lowtide", studio: "music", projectId: "prj_low_tide", projectTitle: "Low Tide", title: "Low Tide (Main Theme)",
    prompt: "Slow-burn synth score for a dusk coastal drive. Analog pads, brushed drums, a vocal hum that arrives at 0:40. 78 BPM, A minor.",
    model: "yue-2", modelLabel: "YuE2", status: "complete", progress: 100, kind: "audio", accent: "#b8a1ff", seed: 2201,
    aspect: "1:1", resolution: "44.1kHz", duration: 78, mode: "Full song", createdAt: NOW - 2 * DAY, credits: 18, favorite: true,
    settings: { aspect: "1:1", resolution: "44.1kHz", duration: 78, mode: "Full song", audio: true, seed: 2201, creativity: 62, bpm: 78, key: "A minor" }
  },
  {
    id: "run_voice_morgan", studio: "voice", title: "Morgan — Narration test",
    prompt: "Read: Every story begins as a room with the lights off. Then someone opens a door.",
    model: "chatterbox", modelLabel: "Chatterbox Turbo", status: "complete", progress: 100, kind: "audio", accent: "#d7ff48", seed: 1120,
    aspect: "1:1", resolution: "44.1kHz", duration: 12, mode: "Text to speech", createdAt: NOW - 22 * HOUR, credits: 4, favorite: false,
    settings: { aspect: "1:1", resolution: "44.1kHz", duration: 12, mode: "Text to speech", audio: true, seed: 1120, creativity: 45, voice: "Morgan", language: "English" }
  },
  {
    id: "run_marketing_orbit", studio: "marketing", projectId: "prj_orbit_kids", projectTitle: "Orbit Kids", title: "Orbit Kids — Launch Film",
    prompt: "30-second family streaming launch film. A cardboard rocket becomes real. Warm, funny, cinematic. End card with the Orbit Kids logotype.",
    model: "veo-3-1", modelLabel: "Veo 3.1", status: "complete", progress: 100, kind: "video", accent: "#ff6a3d", seed: 8801,
    aspect: "16:9", resolution: "1080p", duration: 8, mode: "Product film", createdAt: NOW - 1 * DAY, credits: 180, favorite: false,
    settings: { aspect: "16:9", resolution: "1080p", duration: 8, mode: "Product film", audio: true, seed: 8801, creativity: 75 }
  },
  {
    id: "run_vibe_chrome", studio: "vibe-motion", title: "Chrome Flowers",
    prompt: "Macro chrome flowers opening in zero gravity, liquid metal petals, slow orbital camera, seamless loop, black void.",
    model: "wan-2-2-turbo", modelLabel: "Wan 2.2 Turbo", status: "complete", progress: 100, kind: "video", accent: "#8ac7ff", seed: 6631,
    aspect: "1:1", resolution: "1080p", duration: 5, mode: "Seamless loop", createdAt: NOW - 3 * DAY, credits: 70, favorite: true,
    settings: { aspect: "1:1", resolution: "1080p", duration: 5, mode: "Seamless loop", audio: false, seed: 6631, creativity: 58 }
  },
  {
    id: "run_lipsync_sahara", studio: "lipsync", projectId: "prj_sahara", projectTitle: "Sahara / After Dark", title: "Sahara — Talking Portrait",
    prompt: "Nadia looks into the lens and says: You can smell the rain before it arrives. Subtle head movement, desert dusk, 85mm.",
    model: "infinite-talk", modelLabel: "InfiniteTalk", status: "complete", progress: 100, kind: "video", accent: "#ff8caa", seed: 9101,
    aspect: "9:16", resolution: "720p", duration: 10, mode: "Portrait + audio", createdAt: NOW - 2 * DAY, credits: 80, favorite: false,
    settings: { aspect: "9:16", resolution: "720p", duration: 10, mode: "Portrait + audio", audio: true, seed: 9101, creativity: 50, voice: "Nadia" }
  },
  {
    id: "run_clip_lagos", studio: "clipping", projectId: "prj_field_notes", projectTitle: "Field Notes: Lagos", title: "Why every director needs a second brain",
    prompt: "Clip the strongest 42 seconds from Field Notes: Lagos. Face-tracked 9:16, captions on the seam, opening hook.",
    model: "whisper-turbo", modelLabel: "Whisper Turbo", status: "complete", progress: 100, kind: "video", accent: "#f4c76b", seed: 3311,
    aspect: "9:16", resolution: "1080p", duration: 42, mode: "YouTube to shorts", createdAt: NOW - 6 * HOUR, credits: 28, favorite: true,
    settings: { aspect: "9:16", resolution: "1080p", duration: 42, mode: "YouTube to shorts", audio: true, seed: 3311, creativity: 40, captions: true }
  }
];

export const seedState: StudioStateSnapshot = {
  version: 1,
  profile: {
    id: "usr_ava", name: "Ava Morgan", email: "ava@northstarpictures.studio", handle: "avamorgan", role: "Creative director",
    avatarSeed: 4711, plan: "basic", joinedAt: NOW - 76 * DAY, onboarded: true
  },
  workspace: {
    id: "wsp_northstar", name: "Northstar Pictures", slug: "northstar", syncCode: "GS-ORBIT-7K2M", cloudSync: false,
    convexUrl: "", timezone: "Africa/Lagos"
  },
  usage: {
    plan: "basic", weeklyCredits: 5000, creditsUsed: 1580, dailyOutputs: 1, dailyCap: 3, trialUsed: 2, trialCap: 3, renewsAt: NOW + 3 * DAY
  },
  projects,
  runs,
  clips: [
    { id: "clip_1", title: "The first three seconds", source: "Field Notes: Lagos", sourceUrl: "https://youtube.com/watch?v=fieldnotes", start: 342, end: 384, virality: 94, layout: "split", hook: "Nobody watches your film. They watch their first three seconds.", transcript: "The first three seconds are not a trailer. They are a promise. If the promise is vague, the audience leaves before you have said anything at all.", status: "ready", speakers: 2, accent: "#f4c76b", thumbnailSeed: 771 },
    { id: "clip_2", title: "A room with the lights off", source: "Northstar Sessions", sourceUrl: "https://youtube.com/watch?v=sessions", start: 118, end: 166, virality: 88, layout: "face-track", hook: "Every story begins as a room with the lights off.", transcript: "Every story begins as a room with the lights off. Then someone opens a door. Your job is not to decorate the room. It is to find the door.", status: "ready", speakers: 1, accent: "#d7ff48", thumbnailSeed: 772 },
    { id: "clip_3", title: "The city at 5:40", source: "Field Notes: Lagos", sourceUrl: "https://youtube.com/watch?v=fieldnotes", start: 901, end: 948, virality: 81, layout: "general", hook: "The city is already awake. You just arrived.", transcript: "By 5:40 the city has already made three decisions without you. The light is the only thing that waits.", status: "planned", speakers: 1, accent: "#8ac7ff", thumbnailSeed: 773 },
    { id: "clip_4", title: "Two people, one frame", source: "Northstar Sessions", sourceUrl: "https://youtube.com/watch?v=sessions", start: 622, end: 673, virality: 91, layout: "stack", hook: "Stop shrinking the wide shot.", transcript: "When two people are on camera, the temptation is to shrink the whole frame. Don’t. Stack them. Put the captions on the seam. Give each face its own close-up.", status: "rendered", speakers: 2, accent: "#ff8caa", thumbnailSeed: 774 },
    { id: "clip_5", title: "Make the still move", source: "Low Tide — Behind the Film", sourceUrl: "https://youtube.com/watch?v=lowtide", start: 73, end: 119, virality: 76, layout: "face-track", hook: "A still frame is a decision waiting to happen.", transcript: "A still frame is a decision waiting to happen. Motion is not decoration. It is the sentence continuing.", status: "planned", speakers: 1, accent: "#b8a1ff", thumbnailSeed: 775 }
  ],
  voices: [
    { id: "voice_morgan", name: "Morgan", engine: "Chatterbox Turbo", language: "English (US)", description: "Warm, low, unhurried. A narrator who trusts the silence.", seed: 451, samples: 3, cloned: true, favorite: true, accent: "#d7ff48" },
    { id: "voice_nadia", name: "Nadia", engine: "Qwen3-TTS", language: "English (UK)", description: "Close-mic intimacy, slight rasp, dry wit.", seed: 452, samples: 2, cloned: true, favorite: true, accent: "#ff8caa" },
    { id: "voice_kojo", name: "Kojo", engine: "OmniVoice", language: "English (GH)", description: "Documentary warmth. Measured, curious, never grand.", seed: 453, samples: 1, cloned: true, favorite: false, accent: "#f4c76b" },
    { id: "voice_ada", name: "Ada", engine: "Kokoro", language: "English (NG)", description: "Bright, precise, fast. Built for explainers and product films.", seed: 454, samples: 0, cloned: false, favorite: false, accent: "#8ac7ff" },
    { id: "voice_echo", name: "Echo", engine: "Qwen CustomVoice", language: "Multilingual", description: "Neutral studio voice for temp tracks and scratch narration.", seed: 455, samples: 0, cloned: false, favorite: false, accent: "#b8a1ff" }
  ],
  avatarSets: [
    { id: "avt_ava", name: "Ava — Full Body Sheet", createdAt: NOW - 4 * DAY, angleCount: 12, sourceName: "ava-reference.jpg", accent: "#ff8caa", seed: 4711, status: "ready" },
    { id: "avt_nadia", name: "Nadia — Campaign Angles", createdAt: NOW - 9 * HOUR, angleCount: 8, sourceName: "nadia-hero.png", accent: "#f4c76b", seed: 4712, status: "ready" }
  ],
  tracks: [
    { id: "trk_lowtide", title: "Low Tide", prompt: "Slow-burn synth score for a dusk coastal drive. 78 BPM, A minor.", genre: "Cinematic synth", mood: "Wistful", duration: 78, bpm: 78, seed: 2201, accent: "#b8a1ff", createdAt: NOW - 2 * DAY },
    { id: "trk_chrome", title: "Chrome Flowers", prompt: "Liquid metal textures, breathy pads, no drums. 64 BPM.", genre: "Ambient", mood: "Weightless", duration: 64, bpm: 64, seed: 2202, accent: "#8ac7ff", createdAt: NOW - 4 * DAY },
    { id: "trk_signal", title: "Static / Signal", prompt: "Tension cue for a first-contact scene. Analog drone, tape hiss, pulse.", genre: "Score", mood: "Unsettling", duration: 92, bpm: 52, seed: 2203, accent: "#d7ff48", createdAt: NOW - 8 * DAY }
  ],
  queue: [
    { id: "job_sahara", runId: "run_cinema_sahara", title: "Sahara — Night Drive", studio: "cinema", progress: 68, status: "running", startedAt: NOW - 12 * MINUTE, eta: "1m 40s" },
    { id: "job_orbit", runId: "run_cinema_orbit", title: "Orbit Kids — Title Sequence", studio: "cinema", progress: 0, status: "waiting", startedAt: NOW - 7 * HOUR, eta: "3m 10s" }
  ],
  activities: [
    { id: "act_1", kind: "render", title: "Sahara — Night Drive is rendering", detail: "Seedance 2.0 · 1080p · 8s · 68%", at: NOW - 12 * MINUTE },
    { id: "act_2", kind: "plan", title: "Storyboard revised", detail: "The Last Signal · 6 shots · character lock updated", at: NOW - 36 * MINUTE },
    { id: "act_3", kind: "publish", title: "Clip exported", detail: "Why every director needs a second brain · 42s · 9:16", at: NOW - 6 * HOUR },
    { id: "act_4", kind: "sync", title: "Library synced", detail: "2 devices · 12 outputs · 5 projects", at: NOW - 8 * HOUR },
    { id: "act_5", kind: "system", title: "Voicebox connected", detail: "5 voices · local · 48kHz", at: NOW - 1 * DAY }
  ],
  mcpServers: [
    { id: "mcp_guru", name: "GuruStudio Studio MCP", url: "http://localhost:5173/api/mcp", transport: "http", status: "connected", tools: 7, scope: "Catalog, planning, quotes, shorts" },
    { id: "mcp_voicebox", name: "Voicebox", url: "http://127.0.0.1:17493/mcp", transport: "http", status: "connected", tools: 4, scope: "TTS, clone, transcribe" },
    { id: "mcp_comfy", name: "ComfyUI Local", url: "http://127.0.0.1:8188", transport: "http", status: "disconnected", tools: 0, scope: "Local image + video graphs" }
  ],
  savedAt: NOW
};

export function freshState(): StudioStateSnapshot {
  return JSON.parse(JSON.stringify(seedState)) as StudioStateSnapshot;
}
