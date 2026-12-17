import type { MediaItem } from '$lib/media/types';

export interface KvLike {
  get(key: string, type?: 'text' | 'json' | 'arrayBuffer'): Promise<unknown>;
  put(key: string, value: string | ArrayBuffer, options?: { expirationTtl?: number; metadata?: Record<string, unknown> }): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string; limit?: number }): Promise<{ keys: Array<{ name: string; metadata?: Record<string, unknown> }> }>;
}

export interface R2Like {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string; cacheControl?: string }; customMetadata?: Record<string, string> }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string }; size?: number } | null>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string; limit?: number }): Promise<{ objects: Array<{ key: string; size?: number }> }>;
}

export interface AiLike {
  run(model: string, input: unknown): Promise<unknown>;
}

export interface MediaEnv {
  AI?: AiLike;
  MEDIA_KV?: KvLike;
  R2_BUCKET?: R2Like;
  CLOUDFLARE_ACCOUNT_ID?: string;
  WORKERS_AI_TOKEN?: string;
  REMOTE_IMAGE_ENDPOINT?: string;
  REMOTE_IMAGE_TOKEN?: string;
  MEDIA_SIGNING_KEY?: string;
  ELEVENLABS_API_KEY?: string;
  ELEVENLABS_VOICE_ID?: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
export const RETENTION_SECONDS = 60 * 60 * 24 * 30;
export const R2_BUCKET_NAME = 'gurustudio-media';
const OBJECT_PREFIX = 'renders/' as const;

function readString(env: MediaEnv, key: keyof MediaEnv): string {
  const value = env[key];
  return typeof value === 'string' ? value : '';
}

export function credentials(env: MediaEnv): { accountId: string; token: string; remote: boolean } {
  return {
    accountId: readString(env, 'CLOUDFLARE_ACCOUNT_ID'),
    token: readString(env, 'WORKERS_AI_TOKEN'),
    remote: Boolean(readString(env, 'REMOTE_IMAGE_ENDPOINT'))
  };
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signingKey(env: MediaEnv): Promise<CryptoKey> {
  const material = readString(env, 'MEDIA_SIGNING_KEY') || 'gurustudio-development-signing-key';
  return crypto.subtle.importKey('raw', encoder.encode(material), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

export async function signMediaId(env: MediaEnv, id: string): Promise<string> {
  const signature = await crypto.subtle.sign('HMAC', await signingKey(env), encoder.encode(id));
  return `${id}.${base64Url(new Uint8Array(signature))}`;
}

export async function verifyMediaId(env: MediaEnv, token: string): Promise<string | null> {
  if (!token.includes('.')) return null;
  const expected = await signMediaId(env, token.slice(0, token.indexOf('.')));
  if (expected.length !== token.length) return null;
  let drift = 0;
  for (let index = 0; index < token.length; index += 1) drift |= token.charCodeAt(index) ^ expected.charCodeAt(index);
  return drift === 0 ? token.slice(0, token.indexOf('.')) : null;
}

export async function saveMedia(env: MediaEnv, id: string, bytes: Uint8Array, contentType: string, meta: Record<string, unknown>): Promise<void> {
  if (!env.MEDIA_KV) return;
  const buffer = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;
  await env.MEDIA_KV.put(`media:${id}`, buffer as ArrayBuffer, { expirationTtl: RETENTION_SECONDS, metadata: { ...meta, contentType } });
}

export async function loadMedia(env: MediaEnv, id: string): Promise<{ bytes: ArrayBuffer; contentType: string } | null> {
  if (!env.MEDIA_KV) return null;
  const entries = await env.MEDIA_KV.list({ prefix: `media:${id}`, limit: 1 });
  const meta = entries.keys[0]?.metadata as { contentType?: string } | undefined;
  const value = await env.MEDIA_KV.get(`media:${id}`, 'arrayBuffer');
  if (!(value instanceof ArrayBuffer)) return null;
  return { bytes: value, contentType: meta?.contentType ?? 'application/octet-stream' };
}

export async function saveItem(env: MediaEnv, item: MediaItem): Promise<void> {
  if (!env.MEDIA_KV) return;
  await env.MEDIA_KV.put(`item:${item.id}`, JSON.stringify(item), { expirationTtl: RETENTION_SECONDS });
}

export async function listItems(env: MediaEnv, limit = 80): Promise<MediaItem[]> {
  if (!env.MEDIA_KV) return [];
  const listed = await env.MEDIA_KV.list({ prefix: 'item:', limit: 200 });
  const rows = await Promise.all(listed.keys.map(async (key) => {
    const raw = await env.MEDIA_KV!.get(key.name);
    if (typeof raw !== 'string') return null;
    try {
      return JSON.parse(raw) as MediaItem;
    } catch {
      return null;
    }
  }));
  return rows
    .filter((row): row is MediaItem => Boolean(row))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}

export async function removeItem(env: MediaEnv, id: string): Promise<boolean> {
  if (!env.MEDIA_KV) return false;
  const raw = await env.MEDIA_KV.get(`item:${id}`);
  if (typeof raw !== 'string') return false;
  try {
    const item = JSON.parse(raw) as MediaItem;
    if (item.r2Key && env.R2_BUCKET) await env.R2_BUCKET.delete(item.r2Key);
  } catch {
    // Corrupt rows are still deleted below.
  }
  await env.MEDIA_KV.delete(`item:${id}`);
  await env.MEDIA_KV.delete(`media:${id}`);
  return true;
}

export interface ArchiveItem {
  id: string;
  studio: string;
  contentType: string;
  model: string;
  seed: number;
  prompt: string;
}

export async function archiveItem(env: MediaEnv, item: ArchiveItem, bytes: Uint8Array, extension: string): Promise<ArchiveItem & { r2Key?: string; r2Url?: string }> {
  if (!env.R2_BUCKET) return item;
  const key = `${OBJECT_PREFIX}${item.studio}/${item.id}.${extension}`;
  try {
    await env.R2_BUCKET.put(key, bytes, {
      httpMetadata: { contentType: item.contentType, cacheControl: 'public, max-age=31536000, immutable' },
      customMetadata: { model: item.model, studio: item.studio, seed: String(item.seed), prompt: item.prompt.slice(0, 380) }
    });
    return { ...item, r2Key: key, r2Url: `/api/media/object/${key}` };
  } catch {
    return item;
  }
}

export async function loadObject(env: MediaEnv, key: string): Promise<{ body: ReadableStream; contentType: string; size: number } | null> {
  if (!env.R2_BUCKET) return null;
  if (!key.startsWith(OBJECT_PREFIX) || key.includes('..')) return null;
  const object = await env.R2_BUCKET.get(key);
  if (!object) return null;
  return { body: object.body, contentType: object.httpMetadata?.contentType ?? 'application/octet-stream', size: object.size ?? 0 };
}

export function engineFor(env: MediaEnv): 'workers-ai' | 'remote' | 'none' {
  const { accountId, token, remote } = credentials(env);
  if (env.AI) return 'workers-ai';
  if (accountId && token) return 'workers-ai';
  if (remote) return 'remote';
  return 'none';
}

export function serviceStatus(env: MediaEnv, version: string) {
  const engine = engineFor(env);
  const notes: string[] = [];
  if (engine === 'none') notes.push('No image provider is bound; every studio keeps rendering procedurally.');
  if (!env.MEDIA_KV) notes.push('MEDIA_KV is not bound, so generated files stay in the browser only.');
  if (!env.R2_BUCKET) notes.push('R2_BUCKET is not bound, so the archive is unavailable.');
  return {
    ok: true,
    version,
    engine,
    providers: { image: engine === 'none' ? 'none' : engine, speech: engine === 'none' ? 'none' : engine, llm: 'none' as const },
    storage: { kv: Boolean(env.MEDIA_KV), r2: Boolean(env.R2_BUCKET), bucket: env.R2_BUCKET ? R2_BUCKET_NAME : null },
    models: ['@cf/black-forest-labs/flux-2-klein-4b', '@cf/black-forest-labs/flux-2-klein-9b', '@cf/black-forest-labs/flux-1-schnell', '@cf/deepgram/aura-2-en'],
    notes
  };
}

export { decoder };
