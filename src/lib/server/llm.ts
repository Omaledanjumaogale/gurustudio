/**
 * LLM provider — Agnes AI (OpenAI-compatible) with graceful degradation.
 * The studio's local planning engine always works; the LLM enriches it when
 * credentials are configured.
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

export async function llmComplete(env: Record<string, unknown>, messages: LlmMessage[], options: { model?: string; maxTokens?: number; temperature?: number } = {}): Promise<LlmResult> {
  const key = env.AGNES_AI_KEY;
  const base = env.AGNES_AI_BASE_URL;
  const model = (options.model ?? env.AGNES_MODEL ?? 'agnes-2.5-flash') as string;
  if (typeof key !== 'string' || typeof base !== 'string') {
    return { ok: false, content: '', model, error: 'not_configured' };
  }
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: options.maxTokens ?? 700,
        temperature: options.temperature ?? 0.7
      })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return { ok: false, content: '', model, error: `HTTP ${response.status}${detail ? `: ${detail.slice(0, 140)}` : ''}` };
    }
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content?.trim() ?? '';
    if (!content) return { ok: false, content: '', model, error: 'empty_response' };
    return { ok: true, content, model };
  } catch (error) {
    return { ok: false, content: '', model, error: error instanceof Error ? error.message : 'llm_failed' };
  }
}
