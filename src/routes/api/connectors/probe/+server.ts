import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Connector Lab probe: signed-in users test-call an endpoint they captured
 * (HAR/OpenAPI). SSRF-hardened: HTTPS only, port 443 only, private/localhost
 * hosts blocked (including redirect hops), timeout + size caps, manual
 * redirects. Keys supplied by the user are used for this one request and
 * never stored or echoed.
 */

const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const MAX_BODY = 64 * 1024;
const MAX_RESPONSE = 32 * 1024;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.lan')) return true;
  if (host === '::1' || host === '::') return true;
  const v6 = host.match(/^([0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}$/);
  if (v6 && (/^fe[89ab]/.test(host) || /^f[cd]/.test(host) || host.startsWith('::ffff:'))) {
    // fe80::/10 link-local, fc00::/7 ULA, IPv4-mapped — block by prefix family.
    if (/^fe[89ab]/i.test(host) || /^f[c-f]/i.test(host)) return true;
  }
  const parts = host.split('.');
  if (parts.length === 4 && parts.every((p) => /^\d{1,3}$/.test(p))) {
    const [a, b] = parts.map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  // Integer/hex/octal IPv4 tricks (2130706433, 0x7f000001, 0177.0.0.1).
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true;
  return false;
}

function validateUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== '443') return null;
  if (!url.hostname || isPrivateHost(url.hostname)) return null;
  return url;
}

function redactUrl(url: URL): string {
  const copy = new URL(url.toString());
  for (const key of [...copy.searchParams.keys()]) {
    if (/key|token|secret|auth|password/i.test(key)) copy.searchParams.set(key, '***');
  }
  return copy.toString();
}

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });

  const payload = (await request.json().catch(() => ({}))) as {
    url?: string;
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  };

  const method = String(payload.method ?? 'GET').toUpperCase();
  if (!METHODS.has(method)) return json({ ok: false, error: 'Unsupported method.' }, { status: 400 });
  if (typeof payload.body === 'string' && payload.body.length > MAX_BODY) {
    return json({ ok: false, error: 'Request body too large.' }, { status: 400 });
  }

  const headers = new Headers();
  const incoming = payload.headers ?? {};
  const entries = Object.entries(incoming).slice(0, 20);
  for (const [name, value] of entries) {
    const lower = name.toLowerCase();
    if (lower === 'host' || lower === 'content-length' || lower.startsWith('cf-')) continue;
    if (name.length > 100 || String(value).length > 4096) continue;
    headers.set(name, String(value));
  }

  let current = validateUrl(String(payload.url ?? ''));
  if (!current) {
    return json({ ok: false, error: 'Only public HTTPS URLs on port 443 can be probed. Private or local addresses are blocked.' }, { status: 400 });
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let response: Response;
    try {
      response = await fetch(current, {
        method,
        headers,
        body: method === 'GET' || method === 'HEAD' ? undefined : payload.body || undefined,
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Request failed.';
      return json({ ok: false, error: `Probe failed: ${message}` }, { status: 502 });
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        return json({ ok: true, status: response.status, url: redactUrl(current), body: '', truncated: false, note: 'Redirect not followed further.' });
      }
      const next = validateUrl(new URL(location, current).toString());
      if (!next) return json({ ok: false, error: 'Redirect target is not a public HTTPS URL — blocked.' }, { status: 400 });
      current = next;
      continue;
    }

    const reader = response.body?.getReader();
    let text = '';
    let truncated = false;
    if (reader) {
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        if (text.length > MAX_RESPONSE) {
          text = text.slice(0, MAX_RESPONSE);
          truncated = true;
          await reader.cancel().catch(() => undefined);
          break;
        }
      }
    } else {
      text = (await response.text().catch(() => '')).slice(0, MAX_RESPONSE);
      truncated = text.length >= MAX_RESPONSE;
    }

    return json({
      ok: true,
      status: response.status,
      statusText: response.statusText,
      contentType: response.headers.get('content-type') ?? '',
      url: redactUrl(current),
      body: text,
      truncated
    });
  }

  return json({ ok: false, error: 'Too many redirects.' }, { status: 400 });
};
