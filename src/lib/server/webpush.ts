/**
 * Web Push (RFC 8291 + RFC 8292) implemented on the raw Web Crypto API so it
 * runs inside the Pages Worker without native modules.
 *
 * Delivery flow:
 *  1. VAPID: an ES256 JWT over {aud, exp, sub}, signed with the account's P-256
 *     private key, plus the public key in the Authorization header.
 *  2. Payload: aes128gcm — ECDH between an ephemeral P-256 key and the user
 *     agent's subscription key, HKDF-SHA-256 with the RFC 8291 info strings,
 *     AES-128-GCM over the padded plaintext, framed with the salt/rs/asPub header.
 */

import type { AppEnv } from '$lib/server/env';

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(value: string): Uint8Array {
  let padded = value.replace(/-/g, '+').replace(/_/g, '/');
  while (padded.length % 4 !== 0) padded += '=';
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function concatBytes(...chunks: Array<Uint8Array>): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
  return out;
}

const encoder = new TextEncoder();

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

export interface PushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface PushMessage {
  title: string;
  message: string;
  url?: string;
}

async function importVapidKeys(env: AppEnv): Promise<{ private: CryptoKey; public: Uint8Array } | null> {
  const privateKeyB64 = env.VAPID_PRIVATE_KEY ?? '';
  const publicKeyB64 = env.VAPID_PUBLIC_KEY ?? '';
  if (!privateKeyB64 || !publicKeyB64) return null;
  const der = base64UrlDecode(privateKeyB64);
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der as unknown as BufferSource,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  return { private: key, public: base64UrlDecode(publicKeyB64) };
}

/**
 * Signs an ES256 VAPID token whose audience is the endpoint's origin, valid
 * for 12 hours. Output is the compact JWS used in `Authorization: vapid t=…`.
 */
async function vapidToken(keys: { private: CryptoKey; public: Uint8Array }, endpoint: string, subject: string): Promise<string> {
  const audience = new URL(endpoint).origin;
  const header = base64UrlEncodeBytes(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64UrlEncodeBytes(encoder.encode(JSON.stringify({
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: subject
  })));
  const signingInput = encoder.encode(`${header}.${claims}`);
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.private, signingInput as unknown as BufferSource)
  );
  return `${header}.${claims}.${base64UrlEncodeBytes(signature)}`;
}

/**
 * Encrypts `payload` for one subscription using aes128gcm (RFC 8291 §4) and
 * returns the request body ready to POST to the push service.
 */
export async function encryptPayload(
  subscription: PushSubscription,
  payload: string
): Promise<Uint8Array> {
  const uaPublic = base64UrlDecode(subscription.keys.p256dh);
  const authSecret = base64UrlDecode(subscription.keys.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('The subscription key is not an uncompressed P-256 point.');
  }

  // 1. Ephemeral server key pair for this one message.
  const ephemeral = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));

  // 2. ECDH shared secret with the user agent's public key.
  const uaKey = await crypto.subtle.importKey(
    'raw',
    uaPublic as unknown as BufferSource,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, ephemeral.privateKey, 256)
  );

  // 3. HKDF-SHA-256. Salt is fresh per message; the RFC 8291 IKM is the shared
  //    secret followed by the auth secret; the info strings distinguish CEK and nonce.
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ikm = concatBytes(sharedSecret, authSecret);
  const ikmKey = await crypto.subtle.importKey('raw', ikm as unknown as BufferSource, 'HKDF', false, ['deriveBits']);

  const cekInfo = concatBytes(encoder.encode('Content-Encoding: aes128gcm'), new Uint8Array(1));
  const nonceInfo = concatBytes(encoder.encode('Content-Encoding: nonce'), new Uint8Array(1));
  const cek = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt as unknown as BufferSource, info: cekInfo as unknown as BufferSource }, ikmKey, 128));
  const nonce = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt as unknown as BufferSource, info: nonceInfo as unknown as BufferSource }, ikmKey, 96));

  // 4. Frame: salt(16) + rs(4) + idlen(1) + asPub(65) header, then ciphertext.
  const RS = 4096;
  const maxPlaintext = RS - 17; // 1 padding delimiter + 16 byte GCM tag
  const plaintext = encoder.encode(payload);
  if (plaintext.length > maxPlaintext) {
    throw new Error('Push payload is too large for a single aes128gcm record.');
  }
  const padded = new Uint8Array(maxPlaintext);
  padded.set(plaintext, 0);
  padded[plaintext.length] = 0x02; // last-record delimiter, zero padding after

  const aesKey = await crypto.subtle.importKey('raw', cek as unknown as BufferSource, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as unknown as BufferSource }, aesKey, padded as unknown as BufferSource)
  );

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RS, false);
  header[20] = asPublic.length;
  header.set(asPublic, 21);

  return concatBytes(header, ciphertext);
}

export interface DeliveryResult {
  ok: boolean;
  status: number;
  /** True when the endpoint is gone and the subscription row must be deleted. */
  expired: boolean;
  detail?: string;
}

interface SubscriptionRow { id: string; endpoint: string; p256dh: string; auth: string }

/**
 * Server-initiated delivery to one account's devices — referral credits, render
 * events, payouts. Failures never throw into the caller's flow; gone endpoints
 * are pruned on the way through.
 */
export async function notifyAccount(
  env: AppEnv,
  database: NonNullable<AppEnv['DB']>,
  accountId: string,
  message: PushMessage
): Promise<{ delivered: number; pruned: number }> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return { delivered: 0, pruned: 0 };
  let delivered = 0;
  let pruned = 0;
  const subs = await database
    .prepare('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE account_id = ?')
    .bind(accountId)
    .all<SubscriptionRow>()
    .catch(() => ({ results: [] as SubscriptionRow[] }));
  for (const sub of subs.results) {
    const result = await deliverPush(env, { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, message);
    if (result.ok) {
      delivered += 1;
      await database.prepare('UPDATE push_subscriptions SET last_used_at = ? WHERE id = ?').bind(Date.now(), sub.id).run().catch(() => undefined);
    } else if (result.expired) {
      pruned += 1;
      await database.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(sub.id).run().catch(() => undefined);
    }
  }
  return { delivered, pruned };
}

/**
 * Delivers one encrypted push. A 201/200 is success; 404/410 means the device
 * uninstalled or the subscription rotated — callers should prune the row.
 */
export async function deliverPush(
  env: AppEnv,
  subscription: PushSubscription,
  message: PushMessage
): Promise<DeliveryResult> {
  const keys = await importVapidKeys(env);
  if (!keys) return { ok: false, status: 0, expired: false, detail: 'VAPID keys are not configured.' };
  const subject = env.VAPID_SUBJECT || 'mailto:gurustudio@ewinproject.org';

  try {
    const token = await vapidToken(keys, subscription.endpoint, subject);
    const body = await encryptPayload(subscription, JSON.stringify(message));
    const response = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${token}, k=${base64UrlEncodeBytes(keys.public)}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'normal'
      },
      body: body as unknown as BodyInit
    });
    if (response.status === 404 || response.status === 410) {
      return { ok: false, status: response.status, expired: true };
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return { ok: false, status: response.status, expired: false, detail: detail.slice(0, 200) };
    }
    return { ok: true, status: response.status, expired: false };
  } catch (error) {
    return { ok: false, status: 0, expired: false, detail: error instanceof Error ? error.message : 'Delivery failed.' };
  }
}
