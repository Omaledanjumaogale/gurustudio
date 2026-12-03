import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { planStoryboard } from '$lib/engine/planner';
import { STUDIOS } from '$lib/data/studios';
import { llmComplete, llmConfigured } from '$lib/server/llm';
import type { AppEnv } from '$lib/server/env';
import type { StudioSlug } from '$lib/types';

export const prerender = false;

const SLUGS = new Set(STUDIOS.map((studio) => studio.slug));

/**
 * The director agent. The local planner builds the structural plan in
 * microseconds; the LLM (Agnes AI, OpenAI-compatible) enriches logline,
 * director notes and shot descriptions when configured. If the LLM is slow or
 * unavailable, the local plan ships — planning never blocks on the network.
 */
export const POST: RequestHandler = async ({ request, platform }) => {
  let body: { prompt?: unknown; studio?: unknown; shots?: unknown };
  try { body = await request.json() as typeof body; } catch { return json({ error: 'Expected a JSON body.' }, { status: 400 }); }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1600) : '';
  if (prompt.length < 6) return json({ error: 'Describe the idea in at least a few words.' }, { status: 400 });
  const studio = typeof body.studio === 'string' && SLUGS.has(body.studio as StudioSlug) ? body.studio as StudioSlug : 'cinema';
  const shots = typeof body.shots === 'number' && Number.isFinite(body.shots) ? Math.min(30, Math.max(1, Math.round(body.shots))) : 6;

  const plan = planStoryboard(prompt, studio, shots);
  const env = (platform?.env ?? {}) as AppEnv;
  if (!llmConfigured(env)) {
    return json({ plan, engine: 'local' }, { headers: { 'cache-control': 'no-store' } });
  }

  const started = Date.now();
  try {
    const result = await Promise.race([
      llmComplete(env, [
        {
          role: 'system',
          content: 'You are GuruStudio\'s director agent. Given a creative brief, return ONLY compact JSON (no markdown, no commentary) shaped exactly as {"logline": string, "directorNotes": string, "shotDescriptions": string[]}. Write logline as one gripping sentence. directorNotes: 2-3 sentences of craft guidance (light, lens, grade, pacing). shotDescriptions: one line per shot, concrete and visual.'
        },
        { role: 'user', content: `Studio: ${studio}. Shots: ${shots}. Brief: ${prompt}` }
      ], { maxTokens: 900, temperature: 0.7 }),
      new Promise<{ ok: false }>((resolve) => setTimeout(() => resolve({ ok: false }), 12_000))
    ]);
    if (!result.ok) {
      return json({ plan, engine: 'local' }, { headers: { 'cache-control': 'no-store' } });
    }
    const parsed = JSON.parse(result.content.replace(/^```json\s*|```\s*$/g, '')) as {
      logline?: string; directorNotes?: string; shotDescriptions?: string[];
    };
    if (parsed.logline) plan.logline = parsed.logline.slice(0, 240);
    if (parsed.directorNotes) plan.directorNotes = parsed.directorNotes.slice(0, 700);
    if (Array.isArray(parsed.shotDescriptions)) {
      plan.shots = plan.shots.map((shot, index) => ({
        ...shot,
        description: (parsed.shotDescriptions?.[index] ?? shot.description).slice(0, 300)
      }));
    }
    return json({ plan, engine: 'agnes', model: result.model, llmMs: Date.now() - started }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    // Structured plan stands on its own when the LLM output is unusable.
    return json({ plan, engine: 'local' }, { headers: { 'cache-control': 'no-store' } });
  }
};
