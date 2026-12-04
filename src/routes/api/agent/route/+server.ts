import { json, type RequestHandler } from '@sveltejs/kit';
import { routeImageModel } from '$lib/server/router';
import { MODEL_BINDINGS } from '$lib/media/catalog';
import { engineFor, serviceStatus } from '$lib/server/media';
import type { MediaEnv } from '$lib/server/media';

export const prerender = false;

const VERSION = '1.0.0';

export const GET: RequestHandler = async ({ platform }) => {
  const env = (platform?.env ?? {}) as MediaEnv;
  return json({ ...serviceStatus(env, VERSION), policy: ROUTE_POLICY }, { headers: { 'cache-control': 'no-store' } });
};

const ROUTE_POLICY = {
  tiers: ['flux-schnell', 'flux-2-klein', 'flux-2-klein-pro'],
  signals: ['brief length', 'craft vocabulary', 'camera language', 'clause density', 'studio tier'],
  note: 'The agent always picks the cheapest tier that meets the brief.'
};

/** Previews the agent's routing decision for a brief without generating. */
export const POST: RequestHandler = async ({ request, platform, locals }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const env = (platform?.env ?? {}) as MediaEnv;
  const body = (await request.json().catch(() => ({}))) as { prompt?: string; studio?: string };
  const prompt = (body.prompt ?? '').trim();
  if (prompt.length < 3) return json({ ok: false, error: 'Describe the idea first.' }, { status: 400 });
  const decision = routeImageModel(prompt, body.studio ?? '');
  const binding = MODEL_BINDINGS[decision.family];
  return json({
    ok: true,
    engine: engineFor(env),
    decision: {
      ...decision,
      modelId: binding?.id ?? decision.family,
      supported: Boolean(binding)
    }
  }, { headers: { 'cache-control': 'no-store' } });
};
