import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { buildMomentClips, captionText, toSrt, toVtt, youtubeThumbnail, youtubeWatchUrl } from '$lib/engine/shorts';
import { planShortLayouts, describeLayout } from '$lib/engine/layout';
import type { YouTubeMeta } from '$lib/engine/shorts';

export const POST: RequestHandler = async ({ request }) => {
  let body: { videoId?: unknown; title?: unknown; author?: unknown; duration?: unknown; moments?: unknown };
  try { body = await request.json() as typeof body; } catch { return json({ error: 'Expected a JSON body.' }, { status: 400 }); }
  const videoId = typeof body.videoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(body.videoId) ? body.videoId : '';
  if (!videoId) return json({ error: 'A valid 11-character YouTube video id is required.' }, { status: 400 });
  const duration = typeof body.duration === 'number' && Number.isFinite(body.duration) ? Math.min(14400, Math.max(60, Math.round(body.duration))) : 540;
  const count = typeof body.moments === 'number' && Number.isFinite(body.moments) ? Math.min(10, Math.max(1, Math.round(body.moments))) : 5;
  const meta: YouTubeMeta = {
    title: typeof body.title === 'string' ? body.title.slice(0, 180) : 'Untitled source',
    author: typeof body.author === 'string' ? body.author.slice(0, 120) : 'YouTube creator',
    thumbnail: youtubeThumbnail(videoId),
    videoId, url: youtubeWatchUrl(videoId), duration
  };
  const clips = buildMomentClips(meta, count);
  const layouts = planShortLayouts(clips.map((clip) => ({
    id: clip.id, start: clip.start, end: clip.end, speakers: clip.speakers, facesDetected: clip.speakers,
    framing: clip.speakers > 1 ? 'medium' : 'close', captionText: captionText(clip)
  })));
  return json({
    source: meta,
    clips: clips.map((clip, index) => ({
      ...clip, layout: layouts[index]?.type ?? 'face-track', layoutReason: layouts[index] ? describeLayout(layouts[index]) : '', caption: captionText(clip)
    })),
    subtitles: { srt: toSrt(clips.map((clip, index) => ({ start: clip.start, end: clip.end, text: captionText(clip) }))), vtt: toVtt(clips.map((clip, index) => ({ start: clip.start, end: clip.end, text: captionText(clip) }))) }
  }, { headers: { 'cache-control': 'no-store' } });
};
