/**
 * LLM provider — Agnes AI (OpenAI-compatible) with graceful degradation.
 * The studio's local planning engine always works; the LLM enriches it when
 * credentials are configured. Transient provider failures (429 rate limits,
 * 5xx) are retried with capped exponential backoff before giving up.
 */

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmResult {
  ok: boolean;
  content: string;
  model: string;
  error?: string;
}

export function llmConfigured(env: Record<string, unknown>): boolean {
  return Boolean(env.AGNES_AI_KEY && env.AGNES_AI_BASE_URL);
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_ATTEMPTS = 3;
const ATTEMPT_TIMEOUT_MS = 25_000;
const MAX_RETRY_AFTER_MS = 4_000;

function retryDelayMs(response: Response | null, attempt: number): number {
  const retryAfter = response?.headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
    const at = Date.parse(retryAfter);
    if (!Number.isNaN(at)) return Math.min(Math.max(0, at - Date.now()), MAX_RETRY_AFTER_MS);
  }
  return Math.min(400 * 2 ** attempt, 2000) + Math.floor(Math.random() * 250);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function llmComplete(env: Record<string, unknown>, messages: LlmMessage[], options: { model?: string; maxTokens?: number; temperature?: number } = {}): Promise<LlmResult> {
  const key = env.AGNES_AI_KEY;
  const base = env.AGNES_AI_BASE_URL;
  const model = (options.model ?? env.AGNES_MODEL ?? 'agnes-2.5-flash') as string;
  if (typeof key !== 'string' || typeof base !== 'string') {
    return { ok: false, content: '', model, error: 'not_configured' };
  }

  let lastError = 'llm_failed';
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
    try {
      const response = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: options.maxTokens ?? 700,
          temperature: options.temperature ?? 0.7
        }),
        signal: controller.signal
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        lastError = `HTTP ${response.status}${detail ? `: ${detail.slice(0, 140)}` : ''}`;
        if (RETRYABLE_STATUS.has(response.status) && attempt < MAX_ATTEMPTS - 1) {
          await sleep(retryDelayMs(response, attempt));
          continue;
        }
        return { ok: false, content: '', model, error: lastError };
      }
      const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = payload.choices?.[0]?.message?.content?.trim() ?? '';
      if (!content) return { ok: false, content: '', model, error: 'empty_response' };
      return { ok: true, content, model };
    } catch (error) {
      lastError = error instanceof Error && error.name === 'AbortError' ? 'timeout' : error instanceof Error ? error.message : 'llm_failed';
      if (attempt < MAX_ATTEMPTS - 1) {
        await sleep(retryDelayMs(null, attempt));
        continue;
      }
      return { ok: false, content: '', model, error: lastError };
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, content: '', model, error: lastError };
}
