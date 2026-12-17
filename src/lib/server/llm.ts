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
  return Boolean(
    (typeof env.OPENCODE_API_KEY === 'string' && env.OPENCODE_API_KEY) ||
    (typeof env.GOOGLE_API_KEY === 'string' && env.GOOGLE_API_KEY) ||
    (env.AGNES_AI_KEY && env.AGNES_AI_BASE_URL)
  );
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
  // Free-first routing: OpenCode Zen free models ($0, one attempt each), then
  // Google Gemini (free tier), then Agnes with retry/backoff. Workers AI is
  // not used here — no Workers AI Paid plan is required for GuruStudio LLM.
  interface Candidate { key: string; base: string; model: string; attempts: number }
  const candidates: Candidate[] = [];
  const zenKey = env.OPENCODE_API_KEY;
  if (typeof zenKey === 'string' && zenKey) {
    const zenBase = (typeof env.OPENCODE_ZEN_BASE_URL === 'string' && env.OPENCODE_ZEN_BASE_URL) || 'https://opencode.ai/zen/v1';
    for (const zenModel of (typeof env.OPENCODE_ZEN_MODEL === 'string' && env.OPENCODE_ZEN_MODEL ? env.OPENCODE_ZEN_MODEL.split(',') : ['big-pickle', 'deepseek-v4.1-flash-free', 'mimo-v2.6-flash-free'])) {
      candidates.push({ key: zenKey, base: zenBase, model: zenModel.trim(), attempts: 1 });
    }
  }
  const googleKey = env.GOOGLE_API_KEY;
  if (typeof googleKey === 'string' && googleKey) {
    candidates.push({ key: googleKey, base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: (typeof env.GOOGLE_MODEL === 'string' && env.GOOGLE_MODEL) || 'gemini-2.5-flash', attempts: MAX_ATTEMPTS });
  }
  const agnesKey = env.AGNES_AI_KEY;
  const agnesBase = env.AGNES_AI_BASE_URL;
  const agnesModel = (options.model ?? env.AGNES_MODEL ?? 'agnes-2.5-flash') as string;
  if (typeof agnesKey === 'string' && agnesKey && typeof agnesBase === 'string' && agnesBase) {
    candidates.push({ key: agnesKey, base: agnesBase, model: agnesModel, attempts: MAX_ATTEMPTS });
  }
  if (!candidates.length) {
    return { ok: false, content: '', model: agnesModel, error: 'not_configured' };
  }

  let lastError = 'llm_failed';
  for (const candidate of candidates) {
    for (let attempt = 0; attempt < candidate.attempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
      try {
        const response = await fetch(`${candidate.base.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers: { authorization: `Bearer ${candidate.key}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            model: candidate.model,
            messages,
            max_tokens: options.maxTokens ?? 700,
            temperature: options.temperature ?? 0.7
          }),
          signal: controller.signal
        });
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          lastError = `HTTP ${response.status}${detail ? `: ${detail.slice(0, 140)}` : ''}`;
          if (RETRYABLE_STATUS.has(response.status) && attempt < candidate.attempts - 1) {
            await sleep(retryDelayMs(response, attempt));
            continue;
          }
          break;
        }
        const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
        const content = payload.choices?.[0]?.message?.content?.trim() ?? '';
        if (!content) { lastError = 'empty_response'; break; }
        return { ok: true, content, model: candidate.model };
      } catch (error) {
        lastError = error instanceof Error && error.name === 'AbortError' ? 'timeout' : error instanceof Error ? error.message : 'llm_failed';
        if (attempt < candidate.attempts - 1) {
          await sleep(retryDelayMs(null, attempt));
          continue;
        }
        break;
      } finally {
        clearTimeout(timer);
      }
    }
  }
  return { ok: false, content: '', model: candidates[candidates.length - 1].model, error: lastError };
}
