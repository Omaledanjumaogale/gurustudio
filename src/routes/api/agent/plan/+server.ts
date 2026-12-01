import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { planStoryboard } from '$lib/engine/planner';
import { STUDIOS } from '$lib/data/studios';
import type { StudioSlug } from '$lib/types';

const SLUGS = new Set(STUDIOS.map((studio) => studio.slug));

export const POST: RequestHandler = async ({ request }) => {
  let body: { prompt?: unknown; studio?: unknown; shots?: unknown };
  try { body = await request.json() as typeof body; } catch { return json({ error: 'Expected a JSON body.' }, { status: 400 }); }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1600) : '';
  if (prompt.length < 6) return json({ error: 'Describe the idea in at least a few words.' }, { status: 400 });
  const studio = typeof body.studio === 'string' && SLUGS.has(body.studio as StudioSlug) ? body.studio as StudioSlug : 'cinema';
  const shots = typeof body.shots === 'number' && Number.isFinite(body.shots) ? Math.min(30, Math.max(1, Math.round(body.shots))) : 6;
  const plan = planStoryboard(prompt, studio, shots);
  return json({ plan }, { headers: { 'cache-control': 'no-store' } });
};
