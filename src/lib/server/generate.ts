import type { MediaEnv } from '$lib/server/media';
import { credentials } from '$lib/server/media';
import type { ModelBinding } from '$lib/media/catalog';

export interface ImageRequest {
  prompt: string;
  binding: ModelBinding;
  width: number;
  height: number;
  steps: number;
  seed: number;
}

export interface ImageResult {
  bytes: Uint8Array;
  contentType: string;
  model: string;
  neurons: number;
}

function base64ToBytes(data: string): Uint8Array {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function sniffContentType(bytes: Uint8Array): string {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes[0] === 0x52 && bytes[8] === 0x57) return 'image/webp';
  return 'image/jpeg';
}

const NEURONS_PER_IMAGE = 104;

async function generateViaRestForm(binding: ModelBinding, prompt: string, accountId: string, token: string, request: ImageRequest): Promise<ImageResult> {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${binding.id}`;
  const form = new FormData();
  form.append('prompt', prompt);
  form.append('width', String(request.width));
  form.append('height', String(request.height));
  form.append('steps', String(request.steps));
  form.append('seed', String(request.seed));
  const response = await fetch(endpoint, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: form });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Cloudflare returned ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`);
  }
  const payload = await response.json() as { result?: { image?: string; usage?: { neurons?: number } } };
  const encoded = payload?.result?.image;
  if (!encoded) throw new Error('The model returned no image data.');
  const bytes = responseBytes(encoded);
  return { bytes, contentType: sniffContentType(bytes), model: binding.id, neurons: payload?.result?.usage?.neurons ?? NEURONS_PER_IMAGE };
}

/**
 * Runs a text-to-image model through the Worker's AI binding when present,
 * otherwise through the REST API with the configured bearer token.
 */
export async function generateImage(env: MediaEnv, request: ImageRequest): Promise<ImageResult> {
  const { binding } = request;
  const prompt = request.prompt.slice(0, 2000);
  const useForm = binding.sized;
  const { accountId, token, remote } = credentials(env);

  // FLUX 2 Klein rejects plain-JSON input on both the AI binding and the REST
  // API ('required properties ... are multipart'), so sized models always go
  // through the REST FormData path when credentials are available.
  if (useForm && accountId && token) {
    return generateViaRestForm(binding, prompt, accountId, token, request);
  }

  if (env.AI) {
    const input = useForm
      ? { prompt, width: request.width, height: request.height, steps: request.steps, seed: request.seed }
      : { prompt, steps: Math.min(8, request.steps) };
    const raw = await env.AI.run(binding.id, input) as { image?: string; usage?: { neurons?: number } };
    if (!raw?.image) throw new Error('The model returned no image data.');
    const bytes = responseBytes(raw.image);
    return { bytes, contentType: sniffContentType(bytes), model: binding.id, neurons: raw.usage?.neurons ?? NEURONS_PER_IMAGE };
  }

  if (accountId && token) {
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${binding.id}`;
    const init: RequestInit = useForm
      ? {
          method: 'POST',
          headers: { authorization: `Bearer ${token}` },
          body: (() => {
            const form = new FormData();
            form.append('prompt', prompt);
            form.append('width', String(request.width));
            form.append('height', String(request.height));
            form.append('steps', String(request.steps));
            form.append('seed', String(request.seed));
            return form;
          })()
        }
      : {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ prompt, steps: Math.min(8, request.steps) })
        };
    const response = await fetch(endpoint, init);
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Cloudflare returned ${response.status}${detail ? `: ${detail.slice(0, 160)}` : ''}`);
    }
    const payload = await response.json() as { result?: { image?: string; usage?: { neurons?: number } } };
    const encoded = payload?.result?.image;
    if (!encoded) throw new Error('The model returned no image data.');
    const bytes = responseBytes(encoded);
    return { bytes, contentType: sniffContentType(bytes), model: binding.id, neurons: payload?.result?.usage?.neurons ?? NEURONS_PER_IMAGE };
  }

  if (remote) {
    const endpoint = (env.REMOTE_IMAGE_ENDPOINT ?? '').trim();
    const tokenValue = (env.REMOTE_IMAGE_TOKEN ?? '').trim();
    if (!endpoint) throw new Error('REMOTE_IMAGE_ENDPOINT is empty.');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(tokenValue ? { authorization: `Bearer ${tokenValue}` } : {}) },
      body: JSON.stringify({ prompt, width: request.width, height: request.height, steps: request.steps, seed: request.seed })
    });
    if (!response.ok) throw new Error(`Remote provider returned ${response.status}.`);
    const type = response.headers.get('content-type') ?? '';
    if (type.includes('json')) {
      const payload = await response.json() as { image?: string; url?: string };
      if (payload.image) {
        const bytes = responseBytes(payload.image);
        return { bytes, contentType: sniffContentType(bytes), model: 'remote', neurons: 0 };
      }
      if (payload.url) {
        const image = await fetch(payload.url);
        const bytes = new Uint8Array(await image.arrayBuffer());
        return { bytes, contentType: sniffContentType(bytes), model: 'remote', neurons: 0 };
      }
      throw new Error('The remote provider returned no image.');
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    return { bytes, contentType: sniffContentType(bytes), model: 'remote', neurons: 0 };
  }

  throw new Error('No image provider is configured.');
}

function responseBytes(value: string): Uint8Array {
  const comma = value.indexOf(',');
  const data = value.startsWith('data:') && comma > 0 ? value.slice(comma + 1) : value;
  return base64ToBytes(data);
}

export interface SpeechResult { bytes: Uint8Array; contentType: string; model: string; neurons: number }

export async function generateSpeech(env: MediaEnv, binding: ModelBinding, text: string, voice = 'asteria'): Promise<SpeechResult> {
  const input = { text: text.slice(0, 4000), speaker: voice };
  const { accountId, token } = credentials(env);
  if (env.AI) {
    const raw = await env.AI.run(binding.id, input) as ArrayBuffer | ReadableStream;
    const bytes = raw instanceof ArrayBuffer ? new Uint8Array(raw) : new Uint8Array(await new Response(raw).arrayBuffer());
    return { bytes, contentType: 'audio/mpeg', model: binding.id, neurons: 0 };
  }
  if (!accountId || !token) throw new Error('No speech provider is configured.');
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${binding.id}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(input)
  });
  if (!response.ok) throw new Error(`Cloudflare returned ${response.status} for speech.`);
  const type = response.headers.get('content-type') ?? '';
  if (type.includes('application/json')) {
    const payload = await response.json() as { result?: { audio?: string } };
    const encoded = payload?.result?.audio;
    if (!encoded) throw new Error('The speech model returned no audio.');
    return { bytes: responseBytes(encoded), contentType: 'audio/mpeg', model: binding.id, neurons: 0 };
  }
  return { bytes: new Uint8Array(await response.arrayBuffer()), contentType: type || 'audio/mpeg', model: binding.id, neurons: 0 };
}
