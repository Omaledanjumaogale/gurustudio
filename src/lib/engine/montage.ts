/**
 * Montage assembly engine (clean-room).
 *
 * Timeline math for assembling clips/B-roll/reference cuts into one
 * governed cut: SRT caption parsing, clip-at-time sampling with fades,
 * pacing quality gates and a delivery manifest. Concepts are informed by
 * open-source agentic video tooling; no upstream code is used — see
 * docs/UPSTREAM.md. Assembly itself is free; generating the source clips
 * is what spends credits.
 */

export type ClipSource = 'youtube' | 'url' | 'file' | 'run';
export type ClipTransition = 'cut' | 'fade';

export interface MontageClip {
  id: string;
  source: ClipSource;
  /** Playable URL (video file, direct media, or run media). Empty for YouTube references. */
  url: string;
  /** Poster/thumbnail URL used when the clip cannot be drawn to canvas. */
  poster: string;
  youtubeId?: string;
  title: string;
  /** Trim window in source seconds. */
  start: number;
  end: number;
  caption: string;
  transition: ClipTransition;
}

export interface TimelineClip extends MontageClip {
  offsetStart: number;
  offsetEnd: number;
  duration: number;
}

export interface CaptionCue {
  start: number;
  end: number;
  text: string;
}

export function buildTimeline(clips: MontageClip[]): TimelineClip[] {
  let cursor = 0;
  return clips.map((clip) => {
    const duration = Math.max(0.1, clip.end - clip.start);
    const item: TimelineClip = { ...clip, offsetStart: cursor, offsetEnd: cursor + duration, duration };
    cursor += duration;
    return item;
  });
}

export function timelineDuration(clips: MontageClip[]): number {
  return clips.reduce((sum, clip) => sum + Math.max(0.1, clip.end - clip.start), 0);
}

export interface ClipSample {
  clip: TimelineClip;
  index: number;
  localT: number;
  /** 0..1 global fade for this clip (1 = fully visible). */
  alpha: number;
}

/** Which clip is on screen at time t, with fade in/out over the joins. */
export function clipAtTime(timeline: TimelineClip[], tRaw: number): ClipSample | null {
  if (!timeline.length) return null;
  const total = timeline[timeline.length - 1].offsetEnd;
  const t = Math.min(total - 0.001, Math.max(0, tRaw));
  for (let index = 0; index < timeline.length; index += 1) {
    const clip = timeline[index];
    if (t < clip.offsetStart || t >= clip.offsetEnd) continue;
    const localT = t - clip.offsetStart;
    let alpha = 1;
    if (clip.transition === 'fade') {
      const fade = 0.4;
      alpha = Math.min(alpha, localT / fade);
      alpha = Math.min(alpha, (clip.duration - localT) / fade);
      alpha = Math.max(0, Math.min(1, alpha));
    }
    return { clip, index, localT, alpha };
  }
  return null;
}

const SRT_TIME = /(\d+):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d+):(\d{2}):(\d{2})[,.](\d{3})/;

function srtTimestamp(hours: string, minutes: string, seconds: string, ms: string): number {
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(ms) / 1000;
}

export function parseSrt(text: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  for (const block of text.replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    const timeLine = lines.find((line) => SRT_TIME.test(line));
    if (!timeLine) continue;
    const match = timeLine.match(SRT_TIME);
    if (!match) continue;
    const textLines = lines.filter((line) => line !== timeLine && !/^\d+$/.test(line));
    cues.push({
      start: srtTimestamp(match[1], match[2], match[3], match[4]),
      end: srtTimestamp(match[5], match[6], match[7], match[8]),
      text: textLines.join(' ')
    });
  }
  return cues.sort((a, b) => a.start - b.start);
}

export function formatSrtTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)},${pad(ms, 3)}`;
}

export function exportSrt(cues: CaptionCue[]): string {
  return cues
    .map((cue, index) => `${index + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}\n${cue.text}`)
    .join('\n\n');
}

/** Caption line active at time t (SRT lead, then the clip's own caption). */
export function captionAt(cues: CaptionCue[], clip: MontageClip | null, t: number): string {
  const hit = cues.find((cue) => t >= cue.start && t < cue.end);
  if (hit?.text.trim()) return hit.text.trim();
  return clip?.caption.trim() ?? '';
}

/** Pacing/quality gates in the spirit of production-governance checklists. */
export function pacingReport(clips: MontageClip[], cues: CaptionCue[]): string[] {
  const warnings: string[] = [];
  if (!clips.length) return ['Timeline is empty — add at least one clip.'];
  clips.forEach((clip, index) => {
    const duration = clip.end - clip.start;
    const label = clip.title.trim() || `Clip ${index + 1}`;
    if (duration < 0.8) warnings.push(`“${label}” is under a second — it will read as a flash frame.`);
    if (duration > 30) warnings.push(`“${label}” runs ${duration.toFixed(1)}s — long holds usually lose retention past 30s.`);
    if (clip.end <= clip.start) warnings.push(`“${label}” has an invalid trim (end before start).`);
    if (!clip.caption.trim() && !cues.length) warnings.push(`“${label}” has no caption and no SRT track is loaded.`);
  });
  const total = timelineDuration(clips);
  if (total > 180) warnings.push(`Total cut is ${Math.round(total)}s — consider a tighter platform cut.`);
  if (cues.length) {
    const voiced = cues.reduce((sum, cue) => sum + Math.max(0, cue.end - cue.start), 0);
    if (total > 0 && voiced / total < 0.5) warnings.push(`Captions cover only ${Math.round((voiced / total) * 100)}% of the runtime — sound-off viewers lose half the story.`);
  }
  return warnings;
}

/** Rough credit estimate for generating the source clips (assembly is free). */
export function estimateGenerationCredits(clips: MontageClip[]): number {
  return clips.reduce((sum, clip) => {
    if (clip.source === 'file' || clip.source === 'url' || clip.source === 'youtube') return sum;
    return sum + Math.max(5, Math.round((clip.end - clip.start) * 6));
  }, 0);
}

export interface DeliveryManifest {
  title: string;
  generatedAt: string;
  duration: number;
  aspect: string;
  clips: { title: string; source: ClipSource; start: number; end: number; duration: number; transition: ClipTransition; caption: string; youtubeId?: string }[];
  captions: CaptionCue[];
  warnings: string[];
}

export function buildManifest(title: string, aspect: string, clips: MontageClip[], cues: CaptionCue[]): DeliveryManifest {
  const timeline = buildTimeline(clips);
  return {
    title,
    generatedAt: new Date().toISOString(),
    duration: timelineDuration(clips),
    aspect,
    clips: timeline.map((clip) => ({
      title: clip.title,
      source: clip.source,
      start: Number(clip.start.toFixed(3)),
      end: Number(clip.end.toFixed(3)),
      duration: Number(clip.duration.toFixed(3)),
      transition: clip.transition,
      caption: clip.caption,
      youtubeId: clip.youtubeId
    })),
    captions: cues,
    warnings: pacingReport(clips, cues)
  };
}
