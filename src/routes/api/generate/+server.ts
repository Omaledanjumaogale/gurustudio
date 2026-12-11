import { json, type RequestHandler } from '@sveltejs/kit';
import { generateImage, generateSpeech } from '$lib/server/generate';
import { archiveItem, engineFor, serviceStatus, signMediaId } from '$lib/server/media';
import type { MediaEnv } from '$lib/server/media';
import { routeImageModel } from '$lib/server/router';
import { MODEL_BINDINGS, DEFAULT_IMAGE_FAMILY, DEFAULT_SPEECH_MODEL, dimensionsFor, extensionFor } from '$lib/media/catalog';
import { estimateCredits } from '$lib/data/plans';

/** Studios whose output is a spoken track; everything visual falls through to images. */
const SPEECH_STUDIOS = new Set(['voice', 'podcast']);

/** Server-side credit meter: the wallet is the only meter and the server is the ledger. */
function costFor(studio: string, family: string): number {
  const base = SPEECH_STUDIOS.has(studio) ? 12 : family === 'flux-schnell' ? 14 : family === 'flux-2-klein-pro' ? 34 : 22;
  return estimateCredits({ baseCost: base, duration: 5, resolution: '1080p', audio: false });
}

export const prerender = false;

const VERSION = '1.0.0';

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Provider-side exhaustion (daily neuron quota / rate limit) — nothing is charged on these. */
const QUOTA_HINT = /quota|neurons?\b|rate.?limit|too many|429|capacity/i;

export const GET: RequestHandler = async ({ platform }) => {
  const env = (platform?.env ?? {}) as MediaEnv;
  return json(serviceStatus(env, VERSION), { headers: { 'cache-control': 'no-store' } });
};

export const POST: RequestHandler = async ({ request, platform, locals }) => {
  const env = (platform?.env ?? {}) as MediaEnv & { DB?: App.Platform['env']['DB'] };
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    prompt?: string;
    studio?: string;
    model?: string;
    aspect?: string;
    seed?: number;
    title?: string;
  };
  const prompt = (body.prompt ?? '').trim();
  if (prompt.length < 3) return json({ ok: false, error: 'Describe what you want to create.' }, { status: 400 });
  if (prompt.length > 1800) return json({ ok: false, error: 'Keep the prompt under 1800 characters.' }, { status: 400 });

  const studio = body.studio ?? 'image';
  const isSpeech = SPEECH_STUDIOS.has(studio);
  // 'auto' hands the brief to the routing agent; a known family wins; unknown
  // ids fall through to the studio default.
  const routing = body.model === 'auto' && !isSpeech ? routeImageModel(prompt, studio) : null;
  const family = routing?.family
    ?? (body.model && MODEL_BINDINGS[body.model] ? body.model : null)
    ?? (isSpeech ? DEFAULT_SPEECH_MODEL : DEFAULT_IMAGE_FAMILY);
  const binding = MODEL_BINDINGS[family];
  const { width, height } = dimensionsFor(body.aspect ?? '16:9');
  const seed = Number.isFinite(body.seed) ? Math.floor(Number(body.seed)) : Math.floor(Math.random() * 2_147_483_647);

  if (engineFor(env) === 'none') {
    return json({ ok: true, engine: 'local', media: null, reason: 'no-provider' });
  }

  // Strict credits: the wallet on the account is the source of truth. The
  // server estimates the cost before a single neuron is spent and refuses
  // overdrawn wallets — the client's local count is never trusted.
  const cost = costFor(studio, family);
  let cacheKey: string | null = null;
  let cached: { bytes: Uint8Array; contentType: string; model: string; neurons: number } | null = null;
  if (!isSpeech && env.MEDIA_KV) {
    try {
      cacheKey = `imgcache:${await sha256Hex(`${family}|${width}x${height}|${seed}|${prompt}`)}`;
      const hit = await env.MEDIA_KV.get(cacheKey, 'arrayBuffer').catch(() => null);
      if (hit instanceof ArrayBuffer && hit.byteLength > 0) {
        const meta = (await env.MEDIA_KV.get(`${cacheKey}:meta`, 'json').catch(() => null)) as { contentType?: string; model?: string } | null;
        cached = { bytes: new Uint8Array(hit), contentType: meta?.contentType ?? 'image/jpeg', model: meta?.model ?? binding.id, neurons: 0 };
      }
    } catch {
      cached = null;
    }
  }
  if (!cached && env.DB) {
    const wallet = await env.DB.prepare('SELECT credits FROM accounts WHERE id = ?').bind(locals.account.id)
      .first<{ credits: number }>().catch(() => null);
    const balance = wallet ? Number(wallet.credits) : null;
    if (balance !== null && balance < cost) {
      return json({ ok: false, error: `Not enough credits — this output costs ${cost} and your wallet holds ${Math.max(0, balance)}. Load credits to keep creating.`, reason: 'insufficient-credits' }, { status: 402 });
    }
  }

  const started = Date.now();
  let result;
  if (cached) {
    result = cached;
  } else {
    try {
      result = isSpeech
        ? await generateSpeech(env, binding, prompt)
        : await generateImage(env, { prompt, binding, width, height, steps: 4, seed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Generation failed';
      if (QUOTA_HINT.test(message)) {
        return json({ ok: false, engine: 'local', error: 'Generation capacity is busy right now (provider rate limit or daily quota). Nothing was charged — please retry in a few minutes.', media: null, reason: 'provider-quota' }, { status: 429 });
      }
      return json({ ok: false, engine: 'local', error: message, media: null }, { status: 502 });
    }
    if (!isSpeech && env.MEDIA_KV && cacheKey) {
      try {
        await env.MEDIA_KV.put(cacheKey, result.bytes.slice().buffer as ArrayBuffer, { expirationTtl: 60 * 60 * 24 * 30 });
        await env.MEDIA_KV.put(`${cacheKey}:meta`, JSON.stringify({ contentType: result.contentType, model: result.model, neurons: result.neurons ?? 0 }), { expirationTtl: 60 * 60 * 24 * 30 });
      } catch {
        // The prompt cache is best-effort; the render itself already succeeded.
      }
    }
  }

  const id = crypto.randomUUID();
  const extension = extensionFor(result.contentType);
  const token = await signMediaId(env, id);
  const item = {
    id,
    accountId: locals.account.id,
    studio,
    prompt,
    title: body.title?.slice(0, 120) || prompt.slice(0, 80),
    model: result.model,
    engine: 'workers-ai' as const,
    kind: isSpeech ? 'audio' : 'image',
    contentType: result.contentType,
    bytes: result.bytes.byteLength,
    aspect: body.aspect ?? '16:9',
    seed,
    createdAt: Date.now()
  };

  if (env.MEDIA_KV) {
    try {
      await env.MEDIA_KV.put(`media:${id}`, result.bytes.slice().buffer, { expirationTtl: 60 * 60 * 24 * 30 });
    } catch {
      // The signed URL still serves the image from KV/R2 when one succeeds.
    }
  }

  const archived = await archiveItem(env, { ...item, contentType: result.contentType }, result.bytes, extension);
  const media = {
    ...item,
    url: `/api/media/${token}`,
    r2Key: archived.r2Key ?? null,
    r2Url: archived.r2Url ?? null,
    durationMs: Date.now() - started,
    neurons: result.neurons ?? 0
  };

  if (env.DB) {
    const day = new Date().toISOString().slice(0, 10);
    await env.DB.batch([
      env.DB.prepare('INSERT OR REPLACE INTO media_items (id, account_id, studio, prompt, title, model, engine, content_type, bytes, aspect, seed, r2_key, favorite, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)').bind(
        id, item.accountId, studio, prompt, item.title, item.model, item.engine, item.contentType, item.bytes, item.aspect, seed, archived.r2Key ?? null, item.createdAt
      ),
      env.DB.prepare('INSERT OR IGNORE INTO usage_daily (account_id, day, outputs, credits, neurons) VALUES (?, ?, 0, 0, 0)').bind(item.accountId, day),
      env.DB.prepare('UPDATE usage_daily SET outputs = outputs + 1, credits = credits + ?, neurons = neurons + ? WHERE account_id = ? AND day = ?').bind(cached ? 0 : cost, cached ? 0 : (result.neurons ?? 0), item.accountId, day),
      // Debit the wallet only after a successful render — never before.
      env.DB.prepare('UPDATE accounts SET credits = MAX(0, credits - ?) WHERE id = ?').bind(cached ? 0 : cost, item.accountId)
    ]).catch(() => undefined);
  }

  return json({
    ok: true,
    engine: 'workers-ai',
    media,
    creditsSpent: cached ? 0 : cost,
    routing: routing ? { family: routing.family, label: routing.label, complexity: routing.complexity, reason: routing.reason } : undefined
  });
};
