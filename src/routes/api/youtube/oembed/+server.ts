import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'www.youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

function videoId(input: string): string | null {
  const raw = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    if (!YOUTUBE_HOSTS.has(url.hostname.toLowerCase())) return null;
    if (url.hostname.endsWith('youtu.be')) return url.pathname.split('/').filter(Boolean)[0]?.slice(0, 11) ?? null;
    const query = url.searchParams.get('v');
    if (query && /^[a-zA-Z0-9_-]{11}$/.test(query)) return query;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'v') return parts[1]?.slice(0, 11) ?? null;
    return null;
  } catch {
    return null;
  }
}

export const GET: RequestHandler = async ({ url, fetch }) => {
  const id = videoId(url.searchParams.get('url') ?? '');
  if (!id) return json({ error: 'Paste a valid YouTube watch, Shorts, live or youtu.be link.' }, { status: 400 });
  const canonical = `https://www.youtube.com/watch?v=${id}`;
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(canonical)}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(6500)
    });
    if (!response.ok) {
      return json({ error: 'YouTube did not return metadata for this video.', video_id: id, canonical }, { status: 404 });
    }
    const data = await response.json() as { title?: string; author_name?: string; author_url?: string; thumbnail_url?: string };
    return json({
      title: typeof data.title === 'string' ? data.title : 'Untitled source',
      author_name: typeof data.author_name === 'string' ? data.author_name : 'YouTube creator',
      author_url: typeof data.author_url === 'string' ? data.author_url : undefined,
      thumbnail_url: typeof data.thumbnail_url === 'string' ? data.thumbnail_url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      video_id: id,
      canonical
    }, { headers: { 'cache-control': 'public, max-age=3600, s-maxage=3600' } });
  } catch {
    return json({ error: 'Could not reach YouTube. Check the link and try again.', video_id: id, canonical }, { status: 502 });
  }
};
