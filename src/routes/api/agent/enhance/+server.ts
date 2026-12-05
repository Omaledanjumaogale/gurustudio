import { json, type RequestHandler } from '@sveltejs/kit';
import { llmComplete, llmConfigured } from '$lib/server/llm';

/**
 * AI prompt enhancement. Takes the user's draft and returns a richer, more
 * art-directed brief for the same idea — never a different idea. The local
 * draft stays untouched when the model is unavailable or slow; the user's
 * words are the source of truth.
 */

const STUDIO_HINTS: Record<string, string> = {
  cinema: 'a film shot — describe camera movement, lens, lighting, grade and the emotional beat',
  shorts: 'a vertical short — hook in the first second, fast cuts, punchy on-screen energy',
  clipping: 'a clip treatment — the moment to cut, speaker framing, caption rhythm',
  image: 'a still image — subject, composition, lighting, lens, palette, mood',
  art: 'an artwork — medium, technique, palette, texture and visual metaphor',
  marketing: 'an ad creative — product hero angle, set design, campaign mood, brand feel',
  vibe: 'an atmospheric motion piece — ambient motion, color grade, tempo',
  lipsync: 'a talking performance — framing, expression direction, delivery tone',
  recast: 'a recast transform — identity to preserve, wardrobe, setting continuity',
  avatar: 'an avatar session — angles, expressions, wardrobe and consistency notes',
  voice: 'a voice track — delivery style, pacing, emotional register',
  podcast: 'a podcast episode — episode shape, tone, structure of the discussion',
  music: 'a music piece — genre, instruments, tempo, mood and structure',
  workflow: 'an automated pipeline — the inputs, the steps and the deliverables'
};

export const POST: RequestHandler = async ({ request, platform, locals }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const env = (platform?.env ?? {}) as Record<string, unknown>;
  const body = (await request.json().catch(() => ({}))) as { prompt?: string; studio?: string };
  const draft = (body.prompt ?? '').trim();
  const studio = (body.studio ?? 'image').toLowerCase();

  if (draft.length < 4) return json({ ok: false, error: 'Write a few words first — enhance builds on your draft.' }, { status: 400 });
  if (draft.length > 1800) return json({ ok: false, error: 'Draft is too long to enhance.' }, { status: 400 });
  if (!llmConfigured(env)) return json({ ok: false, error: 'The enhance model is not connected yet.' }, { status: 503 });

  const hint = STUDIO_HINTS[studio] ?? 'a creative production brief';
  type EnhanceResult = ReturnType<typeof llmComplete> extends Promise<infer T> ? T : never;
  const result = await Promise.race<EnhanceResult>([
    llmComplete(env, [
      {
        role: 'system',
        content:
          'You are GuruStudio\'s prompt enhancer. You rewrite a user\'s draft into a single, richer creative brief for AI generation.\n' +
          'Rules you must never break:\n' +
          '1. Keep the user\'s subject and intent EXACTLY — same idea, same story, same meaning. Never replace their concept with a different one.\n' +
          '2. Fix grammar and awkward phrasing naturally.\n' +
          '3. Add concrete, useful production detail that serves their idea: ' + hint + '.\n' +
          '4. Do not ask questions. Do not add commentary, options, quotes around the text, or headings. Output ONLY the enhanced prompt as plain prose.\n' +
          '5. Keep it under 120 words.'
      },
      { role: 'user', content: `Draft for the ${studio} studio:\n${draft}` }
    ], { maxTokens: 400, temperature: 0.5 }),
    new Promise<EnhanceResult>((_, reject) => setTimeout(() => reject(new Error('timeout')), 14_000))
  ]).catch((error): EnhanceResult => ({ ok: false, content: '', model: 'agnes-2.5-flash', error: error instanceof Error ? error.message : 'failed' }));

  if (!result.ok || !result.content) {
    return json({ ok: false, error: 'The enhance model is busy — your draft is unchanged. Try again in a moment.', detail: result.error ?? 'unknown' }, { status: 502 });
  }

  // Strip any wrapping quotes the model may have added.
  const enhanced = result.content.replace(/^["“”']+|["“”']+$/g, '').trim();
  if (!enhanced || enhanced.length < 8) {
    return json({ ok: false, error: 'The enhance model returned nothing useful — your draft is unchanged.' }, { status: 502 });
  }

  return json({ ok: true, prompt: enhanced, model: result.model });
};
