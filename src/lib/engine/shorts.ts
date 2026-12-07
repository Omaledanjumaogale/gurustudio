import type { Clip } from '$lib/types';
import { accentFrom, hashString, seeded } from '$lib/utils/random';

export interface YouTubeMeta {
  title: string;
  author: string;
  thumbnail: string;
  videoId: string;
  url: string;
  duration: number;
}

const HOOKS = [
  "Nobody watches your film. They watch their first three seconds.",
  "Stop shrinking the wide shot.",
  "The city is already awake. You just arrived.",
  "A still frame is a decision waiting to happen.",
  "Every story begins as a room with the lights off.",
  "The best cut is the one the audience never notices.",
  "You do not need more footage. You need a point of view.",
  "Two people, one frame. Give each face its own close-up."
];

export function parseYouTubeId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value;
  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    if (url.hostname.includes("youtu.be")) return url.pathname.split("/").filter(Boolean)[0] ?? null;
    if (url.hostname.includes("youtube.com") || url.hostname.includes("youtube-nocookie.com")) {
      if (url.pathname === "/watch") return url.searchParams.get("v");
      const parts = url.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live"].includes(parts[0])) return parts[1] ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

export function isYouTubeUrl(input: string): boolean {
  return parseYouTubeId(input) !== null;
}

export function youtubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function buildMomentClips(meta: YouTubeMeta, desired = 5): Clip[] {
  const seed = hashString(meta.videoId + meta.title);
  const random = seeded(seed);
  const duration = Math.max(90, meta.duration || 540);
  const usable = duration - 20;
  const accents = ["#34d399", "#ff8caa", "#38bdf8", "#f4c76b", "#a78bfa"];
  return Array.from({ length: desired }, (_, index) => {
    const start = Math.max(8, Math.floor((usable / desired) * index + random() * 18));
    const clipDuration = 28 + Math.floor(random() * 28);
    const end = Math.min(duration - 3, start + clipDuration);
    const speakers = index % 3 === 0 ? 2 : 1;
    const layout: Clip["layout"] = speakers === 2 ? "stack" : index % 3 === 0 ? "general" : "face-track";
    return {
      id: `clip_${meta.videoId}_${index + 1}`,
      title: HOOKS[(seed + index) % HOOKS.length].replace(/[.!?]$/, ""),
      source: meta.title,
      sourceUrl: meta.url,
      start,
      end,
      virality: Math.min(99, 72 + Math.floor(random() * 27)),
      layout,
      hook: HOOKS[(seed + index) % HOOKS.length],
      transcript: `${HOOKS[(seed + index) % HOOKS.length]} ${index % 2 === 0 ? "Here is the part most people miss — the edit is not the story. The story is the reason the edit exists." : "Keep the camera still. Let the silence do the work. Then cut on the thought, not the breath."}`,
      status: "planned",
      speakers,
      accent: accents[index % accents.length],
      thumbnailSeed: seed + index * 13
    };
  });
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function captionText(clip: Clip): string {
  const words = clip.transcript.split(/\s+/);
  const chunk = Math.max(8, Math.ceil(words.length / 4));
  return Array.from({ length: 4 }, (_, index) => words.slice(index * chunk, (index + 1) * chunk).join(" ")).join("\n");
}

export interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

export function toSrt(cues: CaptionCue[]): string {
  return cues.map((cue, index) => `${index + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}\n`).join("\n");
}

export function toVtt(cues: CaptionCue[]): string {
  return `WEBVTT\n\n${cues.map((cue) => `${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}`).join("\n\n")}\n`;
}

function srtTime(seconds: number): string {
  const ms = Math.floor((seconds % 1) * 1000);
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")},${ms.toString().padStart(3, "0")}`;
}

export function accentForClip(seed: number): string {
  return accentFrom(seed);
}
