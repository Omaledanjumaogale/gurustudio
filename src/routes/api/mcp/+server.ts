import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { planStoryboard, enhancePrompt } from '$lib/engine/planner';
import { buildMomentClips, parseYouTubeId, youtubeThumbnail, youtubeWatchUrl } from '$lib/engine/shorts';
import { STUDIOS } from '$lib/data/studios';
import { MODEL_COUNT, MODEL_ROUTE_TOTAL } from '$lib/data/models';
import type { StudioSlug } from '$lib/types';

const VERSION = '2025-06-18';
const SLUGS = new Set(STUDIOS.map((studio) => studio.slug));
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS' };

const TOOLS = [
  { name: 'guru_status', description: 'Read studio capabilities, model inventory and endpoint health.', inputSchema: { type: 'object', properties: {} } },
  { name: 'guru_storyboard', description: 'Turn a concept into a shot-by-shot storyboard with camera, lighting, cast and sound direction.', inputSchema: { type: 'object', properties: { prompt: { type: 'string' }, studio: { type: 'string' }, shots: { type: 'number', minimum: 1, maximum: 12 } }, required: ['prompt'] } },
  { name: 'guru_generate', description: 'Prepare a render request for any GuruStudio studio. Returns the job envelope for the local queue.', inputSchema: { type: 'object', properties: { prompt: { type: 'string' }, studio: { type: 'string' }, mode: { type: 'string' }, aspect: { type: 'string' }, duration: { type: 'number' }, audio: { type: 'boolean' } }, required: ['prompt'] } },
  { name: 'guru_clip', description: 'Detect strong moments in a YouTube source and plan 9:16 shorts with automatic layouts.', inputSchema: { type: 'object', properties: { url: { type: 'string' }, moments: { type: 'number', minimum: 1, maximum: 10 } }, required: ['url'] } },
  { name: 'guru_voice', description: 'Prepare a voice generation or dictation brief, returning delivery direction and a render envelope.', inputSchema: { type: 'object', properties: { text: { type: 'string' }, voice: { type: 'string' }, language: { type: 'string' } }, required: ['text'] } }
];

function text(value: unknown, max = 1600): string { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
function num(value: unknown, fallback: number): number { return typeof value === 'number' && Number.isFinite(value) ? value : fallback; }
function content(value: unknown) { return [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }]; }
function result(value: unknown) { return { content: content(value), isError: false }; }
function failure(message: string) { return { content: content(message), isError: true }; }

function callTool(name: string, args: Record<string, unknown>): unknown {
  if (name === 'guru_status') return result({ ok: true, version: VERSION, studios: STUDIOS.map((studio) => ({ slug: studio.slug, name: studio.name, capabilities: studio.capabilities })), models: MODEL_COUNT, routes: MODEL_ROUTE_TOTAL, localFirst: true });
  if (name === 'guru_storyboard') {
    const prompt = text(args.prompt);
    if (!prompt) return failure('A prompt is required.');
    const studio = typeof args.studio === 'string' && SLUGS.has(args.studio as StudioSlug) ? args.studio as StudioSlug : 'cinema';
    return result(planStoryboard(prompt, studio, Math.min(12, Math.max(1, Math.round(num(args.shots, 6))))));
  }
  if (name === 'guru_generate') {
    const prompt = text(args.prompt);
    if (!prompt) return failure('A prompt is required.');
    const studio = typeof args.studio === 'string' && SLUGS.has(args.studio as StudioSlug) ? args.studio as StudioSlug : 'cinema';
    return result({ accepted: true, studio, prompt: enhancePrompt(prompt, studio), mode: text(args.mode, 60) || 'Text to video', aspect: text(args.aspect, 12) || '16:9', duration: Math.min(60, Math.max(0, num(args.duration, 5))), audio: Boolean(args.audio), note: 'Open GuruStudio to render. This endpoint prepares the request and never spends credits on its own.' });
  }
  if (name === 'guru_clip') {
    const id = parseYouTubeId(text(args.url, 500));
    if (!id) return failure('Paste a valid YouTube link.');
    const meta = { title: 'MCP source', author: 'YouTube creator', thumbnail: youtubeThumbnail(id), videoId: id, url: youtubeWatchUrl(id), duration: Math.min(14400, Math.max(60, num(args.duration, 540))) };
    return result({ source: meta, clips: buildMomentClips(meta, Math.min(10, Math.max(1, Math.round(num(args.moments, 5))))) });
  }
  if (name === 'guru_voice') {
    const value = text(args.text, 5000);
    if (!value) return failure('Text is required.');
    return result({ accepted: true, voice: text(args.voice, 80) || 'Ava · warm editorial', language: text(args.language, 40) || 'English (US)', characters: value.length, words: value.split(/\s+/).filter(Boolean).length, direction: 'Warm, unhurried, close-mic delivery. Breathe before the final sentence.' });
  }
  return failure(`Unknown tool: ${name}`);
}

export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });

export const GET: RequestHandler = () => json({
  name: 'gurustudio',
  version: '1.2.0',
  protocolVersion: VERSION,
  description: 'Agentic AI production studio. Direct, storyboard, render and publish from one workspace.',
  capabilities: { tools: {} },
  tools: TOOLS
}, { headers: { ...CORS, 'cache-control': 'no-store' } });

export const POST: RequestHandler = async ({ request }) => {
  let payload: { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
  try { payload = await request.json() as typeof payload; } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: CORS }); }
  const id = payload.id ?? null;
  if (!payload.method) return json({ jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid request' } }, { status: 400, headers: CORS });
  if (payload.id === undefined) return new Response(null, { status: 204, headers: CORS });
  const ok = (value: unknown) => json({ jsonrpc: '2.0', id, result: value }, { headers: { ...CORS, 'cache-control': 'no-store' } });
  const fail = (code: number, message: string) => json({ jsonrpc: '2.0', id, error: { code, message } }, { status: 200, headers: { ...CORS, 'cache-control': 'no-store' } });
  if (payload.method === 'initialize') return ok({ protocolVersion: VERSION, capabilities: { tools: {} }, serverInfo: { name: 'gurustudio', version: '1.2.0' } });
  if (payload.method === 'ping') return ok({});
  if (payload.method === 'tools/list') return ok({ tools: TOOLS });
  if (payload.method === 'tools/call') {
    const name = typeof payload.params?.name === 'string' ? payload.params.name : '';
    const args = payload.params?.arguments && typeof payload.params.arguments === 'object' ? payload.params.arguments as Record<string, unknown> : {};
    return ok(callTool(name, args));
  }
  return fail(-32601, `Method not found: ${payload.method}`);
};
