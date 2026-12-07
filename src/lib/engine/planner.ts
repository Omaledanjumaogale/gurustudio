import type { Character, Shot, StoryboardPlan, StudioSlug } from '$lib/types';
import { accentFrom, palette, seedFrom } from '$lib/utils/random';

const GENRES: Array<{ keywords: string[]; genre: string; accent: string }> = [
  { keywords: ["space", "star", "signal", "robot", "future", "orbit", "alien", "sci-fi"], genre: "Sci-fi", accent: "#38bdf8" },
  { keywords: ["fashion", "perfume", "campaign", "luxury", "brand", "product"], genre: "Fashion / Campaign", accent: "#ff8caa" },
  { keywords: ["documentary", "city", "portrait", "real", "maker", "field"], genre: "Documentary", accent: "#f4c76b" },
  { keywords: ["music", "song", "dance", "concert", "album", "dusk"], genre: "Music film", accent: "#a78bfa" },
  { keywords: ["horror", "dark", "night", "ghost", "fear", "blood"], genre: "Horror", accent: "#f97316" },
  { keywords: ["kids", "family", "animation", "cute", "adventure"], genre: "Animation / Family", accent: "#34d399" },
  { keywords: ["comedy", "funny", "satire", "warm"], genre: "Comedy", accent: "#f4c76b" }
];

const CAMERA_MOVES = [
  "24mm · slow dolly in", "35mm · handheld follow", "50mm · static portrait", "85mm · macro push",
  "14mm · crane reveal", "40mm · orbit", "65mm · slow pan", "28mm · steadicam walk"
];

const SHOT_TITLES: Record<string, string[]> = {
  "Sci-fi": ["The quiet before", "The signal", "The answer", "The threshold", "The impossible room", "The last light"],
  "Fashion / Campaign": ["Arrival", "The object", "The portrait", "Heat", "The mark", "After dark"],
  "Documentary": ["First light", "The hands", "The room", "The city", "The craft", "Last word"],
  "Music film": ["Dusk", "The drive", "The shore", "The memory", "The chorus", "Low tide"],
  "Horror": ["The house", "The sound", "The face", "The basement", "The escape", "The turn"],
  "Animation / Family": ["The backyard", "The map", "Liftoff", "The strange planet", "The way home", "The new star"],
  "Comedy": ["The setup", "The wrong room", "The escalation", "The confession", "The chase", "The button"]
};

const SHOT_BEATS: Record<string, string[]> = {
  "Sci-fi": ["A lone figure at the edge of something vast. Negative space holds the tension.", "The discovery lands in close-up: a waveform, a photograph, a door where no door should be.", "The character responds. The camera refuses to blink.", "The world opens. Scale shifts from intimate to cosmic in one move.", "A threshold is crossed. The rules of the story change.", "A final image that answers the opening question — or deepens it."],
  "Fashion / Campaign": ["An empty environment, charged with anticipation. The product is implied before it appears.", "Macro detail. Texture, chrome, glass, heat. The object is the protagonist.", "A face in perfect light. Stillness, confidence, a secret.", "Movement breaks the stillness. Fabric, wind, a turn toward camera.", "A graphic beat: the mark, the name, the feeling compressed into a frame.", "Exit on an image that lingers longer than the edit."],
  "Documentary": ["The city before it notices the camera. Ambient sound leads.", "Hands at work. The story is in the routine, not the interview.", "A direct address. The subject owns the frame and the silence.", "The environment responds: light shifts, a machine starts, someone laughs.", "A detail that carries the whole theme without explaining it.", "A closing gesture. Not a conclusion — an invitation."],
  "Music film": ["The last light. A figure waits by a car that is not going anywhere yet.", "Motion begins. The road, the wind, a hand out the window.", "A memory inserts itself. Warmer grade, softer focus.", "The chorus arrives and the landscape opens with it.", "The two figures share a frame without touching. The song does the work.", "Cut to black on the downbeat. Hold the silence."],
  "Horror": ["An ordinary room, framed a little too wide. Something is missing.", "A sound off-screen. The camera turns too slowly.", "A face in the doorway. We cannot tell whether it is relief or dread.", "The space below the house. The light does not reach the far wall.", "The escape is possible. That is the worst part.", "The final image repeats the first, changed by one detail."],
  "Animation / Family": ["A warm, cluttered world. Every object looks touchable.", "A discovery bigger than the room. The rules bend, playfully.", "Liftoff. Joy, speed, a little fear.", "A strange new place. Bold shapes, impossible colors.", "The way home is not the way they came.", "A new star appears. The world is larger than it was."],
  "Comedy": ["A perfectly normal setup. Hold it one beat too long.", "The wrong person enters the right room.", "The lie grows. The camera keeps up.", "The confession lands. Nobody reacts the way they should.", "A chase, but everyone is politely walking.", "The button: one last look, one last mistake."]
};

function detectGenre(prompt: string): { genre: string; accent: string } {
  const lower = prompt.toLowerCase();
  const match = GENRES.find((entry) => entry.keywords.some((keyword) => lower.includes(keyword)));
  return match ?? { genre: "Cinematic drama", accent: accentFrom(prompt) };
}

export function titleFromPrompt(prompt: string, fallback = "Untitled frame"): string {
  const cleaned = prompt.replace(/[\n\r]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return fallback;
  const first = cleaned.split(/[.!?]/)[0] ?? cleaned;
  const words = first.split(" ").filter(Boolean);
  const keep = words.slice(0, 7).join(" ");
  return keep.charAt(0).toUpperCase() + keep.slice(1);
}

export function planStoryboard(prompt: string, studio: StudioSlug = "cinema", shotCount = 6): StoryboardPlan {
  const seed = seedFrom(prompt + studio);
  const { genre, accent } = detectGenre(prompt);
  const paletteValue = palette(seed);
  const titles = SHOT_TITLES[genre] ?? SHOT_TITLES["Sci-fi"];
  const beats = SHOT_BEATS[genre] ?? SHOT_BEATS["Sci-fi"];
  const count = Math.max(1, Math.min(shotCount, 30));
  const shots: Shot[] = Array.from({ length: count }, (_, index) => ({
    id: `shot_${seed}_${index + 1}`,
    index: index + 1,
    title: titles[index % titles.length],
    description: beats[index % beats.length],
    camera: CAMERA_MOVES[(seed + index) % CAMERA_MOVES.length],
    duration: [4, 5, 6, 8][(seed + index) % 4],
    status: "planned" as const,
    seed: seed + index * 37,
    accent: index % 3 === 0 ? accent : index % 3 === 1 ? paletteValue[1] : paletteValue[2]
  }));
  const character: Character = {
    id: `char_${seed}`,
    name: studio === "marketing" ? "The Protagonist" : "The Lead",
    role: "Lead",
    description: `${genre} lead. Consistent silhouette, wardrobe and light across every shot. Built from the brief: ${prompt.slice(0, 120)}`,
    seed: seed + 7,
    locked: true
  };
  const estimatedCredits = shots.reduce((sum, shot) => sum + Math.round(shot.duration * 18), 0);
  return {
    title: titleFromPrompt(prompt),
    logline: prompt.trim(),
    genre,
    characters: [character],
    shots,
    directorNotes: "Keep the visual language tight: one dominant light source, restrained camera movement, and a consistent grade. Treat each shot as a complete idea, not a fragment.",
    estimatedCredits,
    accent,
    seed
  };
}

export function enhancePrompt(prompt: string, studio: StudioSlug): string {
  const base = prompt.trim();
  if (!base) return base;
  const modifiers: Record<string, string> = {
    cinema: "Cinematic anamorphic frame, motivated practical light, natural motion blur, 35mm film grain, restrained color grade, 4K, synchronized ambience.",
    shorts: "Vertical 9:16, direct-to-camera energy, crisp captions, fast opening hook, natural skin texture, social-first pacing.",
    image: "Editorial composition, tactile detail, intentional negative space, single dominant light source, high dynamic range.",
    art: "Strong graphic composition, layered texture, museum-quality print, restrained palette, deliberate typography.",
    marketing: "Premium campaign image, product-first lighting, brand-safe composition, clean negative space for copy.",
    "vibe-motion": "Subtle continuous camera motion, tactile grain, seamless loop, no cuts, cinematic depth.",
    lipsync: "Natural head movement, precise lip sync, soft key light, shallow depth of field, direct address.",
    "body-swap": "Identity preserved, consistent body proportions, matched light direction, seamless compositing.",
    clipping: "9:16 reframe, face-tracked crop, burned-in captions on the seam, punch-in on the hook.",
    podcast: "Warm conversational mix, clean voice forward, subtle room tone, chaptered structure.",
    music: "Rich arrangement, clear low end, evolving texture, cinematic dynamic arc.",
    voice: "Close-mic presence, natural breath, unhurried pacing, clean studio capture.",
    avatars: "Full-body character reference sheet, neutral studio light, consistent identity, 12 camera angles.",
    workflows: "Repeatable pipeline, checkpointed stages, deterministic outputs, observable steps."
  };
  return `${base.replace(/[.\s]+$/, "")}. ${modifiers[studio] ?? modifiers.cinema}`;
}

export const PROMPT_SUGGESTIONS: Record<string, string[]> = {
  cinema: [
    "A radio astronomer hears a voice from a dead star. Slow cinema, blue hour, anamorphic.",
    "A courier crosses a flooded city to deliver one last letter. Neon, rain, handheld.",
    "Two strangers share a night train and invent a language only they understand."
  ],
  image: [
    "Editorial portrait of a ceramicist in her studio, north light, quiet confidence, 85mm.",
    "A perfume bottle on chrome, desert heat, one hard light, luxury campaign, 4:5.",
    "A family of astronauts at a kitchen table, ordinary Sunday, extraordinary suits."
  ],
  shorts: [
    "Three reasons your first three seconds are failing — direct to camera, acid-green studio.",
    "A founder explains the one decision that changed the company, handheld, natural light.",
    "The product demo that stops the scroll: one problem, one reveal, one proof point."
  ],
  marketing: [
    "Launch film for a family streaming show: a cardboard rocket becomes real, warm and funny.",
    "Fragrance campaign: night drive, chrome, heat shimmer, confident and quiet.",
    "A 15-second product film for a new mechanical keyboard, tactile close-ups, no voiceover."
  ],
  default: [
    "A quiet, cinematic idea with a strong point of view and one unforgettable image.",
    "A story about memory, light and the things we carry without saying.",
    "A bold visual experiment: one subject, one light, one impossible color."
  ]
};
