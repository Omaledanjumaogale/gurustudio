import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { encryptPayload, deliverPush } from '../src/lib/server/webpush';
import type { AppEnv } from '../src/lib/server/env';

/**
 * Simulates the browser side of Web Push: generates the UA key pair, hands the
 * public half to the "server", then decrypts whatever deliverPush produced
 * exactly as a browser would per RFC 8291 §5.
 */
function makeUaKeys() {
  return crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as Promise<CryptoKeyPair>;
}

function b64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(value: string): Uint8Array {
  let padded = value.replace(/-/g, '+').replace(/_/g, '/');
  while (padded.length % 4) padded += '=';
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

async function clientDecrypt(uaPrivate: CryptoKeyPair, body: Uint8Array): Promise<string> {
  // Header: salt(16) rs(4) idlen(1) asPub(idlen)
  const salt = body.slice(0, 16);
  const dv = new DataView(body.buffer, body.byteOffset, body.byteLength);
  const rs = dv.getUint32(16, false);
  const idlen = body[20];
  const asPublic = body.slice(21, 21 + idlen);
  const ciphertext = body.slice(21 + idlen);

  const asKey = await crypto.subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, uaPrivate.privateKey, 256));
  const authSecret = new Uint8Array(16).fill(7); // the test subscription's auth secret

  const enc = new TextEncoder();
  const concat = (...parts: Uint8Array[]) => {
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };
  const ikm = concat(sharedSecret, authSecret);
  const ikmKey = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const cek = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: concat(enc.encode('Content-Encoding: aes128gcm'), new Uint8Array(1)) }, ikmKey, 128));
  const nonce = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: concat(enc.encode('Content-Encoding: nonce'), new Uint8Array(1)) }, ikmKey, 96));

  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const padded = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, aesKey, ciphertext));
  // Padding: plaintext || 0x02 || zeros
  const end = padded.lastIndexOf(0x02);
  return new TextDecoder().decode(padded.slice(0, end));
}

describe('webpush', () => {
  it('aes128gcm round-trips through a conformant client decrypt', async () => {
    const ua = await makeUaKeys();
    const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
    const authSecret = new Uint8Array(16).fill(7);

    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
      keys: { p256dh: b64url(uaPublic), auth: b64url(authSecret) }
    };

    const payload = JSON.stringify({ title: 'Render complete', message: 'The Last Signal — shot 4 is ready.', url: '/app/queue' });
    const body = await encryptPayload(subscription, payload);

    // Framing checks: header (16+4+1+65=86) + padded plaintext (4079) + GCM tag (16)
    expect(body.length).toBe(86 + 4079 + 16);
    const dv = new DataView(body.buffer);
    expect(dv.getUint32(16, false)).toBe(4096); // rs
    expect(body[20]).toBe(65); // idlen
    expect(body[21]).toBe(0x04); // uncompressed EC point

    const decrypted = await clientDecrypt(ua, body);
    expect(decrypted).toBe(payload);
  });

  it('deliverPush signs a verifiable ES256 VAPID JWT and posts correct headers', async () => {
    // Independent VAPID key pair for the test environment.
    const vapid = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const privateKeyPkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', vapid.privateKey));
    const publicKeyRaw = new Uint8Array(await crypto.subtle.exportKey('raw', vapid.publicKey));

    const ua = await makeUaKeys();
    const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/unit-test',
      keys: { p256dh: b64url(uaPublic), auth: b64url(new Uint8Array(16).fill(7)) }
    };

    const env = {
      VAPID_PRIVATE_KEY: b64url(privateKeyPkcs8),
      VAPID_PUBLIC_KEY: b64url(publicKeyRaw),
      VAPID_SUBJECT: 'mailto:test@example.org'
    } as AppEnv;

    const captured: Array<{ url: string; init: RequestInit }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      captured.push({ url: String(url), init: init ?? {} });
      return new Response('', { status: 201 });
    });

    try {
      const result = await deliverPush(env, subscription, { title: 'Hello', message: 'World' });
      expect(result.ok).toBe(true);
      expect(result.status).toBe(201);

      const request = captured[0];
      expect(request.url).toBe(subscription.endpoint);
      const headers = new Headers(request.init.headers as HeadersInit);
      expect(headers.get('Content-Encoding')).toBe('aes128gcm');
      expect(headers.get('TTL')).toBe('86400');

      const auth = headers.get('Authorization') ?? '';
      expect(auth.startsWith('vapid t=')).toBe(true);
      const [, paramsPart] = auth.split('t=');
      const [token, kParam] = paramsPart.split(', k=');
      expect(token.split('.').length).toBe(3);

      // Header claims
      const [h64, c64, s64] = token.split('.');
      const header = JSON.parse(new TextDecoder().decode(b64urlDecode(h64)));
      const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(c64)));
      expect(header).toEqual({ typ: 'JWT', alg: 'ES256' });
      expect(claims.aud).toBe('https://fcm.googleapis.com');
      expect(claims.sub).toBe('mailto:test@example.org');
      expect(claims.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));

      // Independent signature verification with the public key.
      const verifyKey = await crypto.subtle.importKey('raw', b64urlDecode(kParam).slice().buffer, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const signatureOk = await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        verifyKey,
        b64urlDecode(s64).slice().buffer,
        new TextEncoder().encode(`${h64}.${c64}`)
      );
      expect(signatureOk).toBe(true);

      // The k= parameter must match the key that signed the token.
      expect(kParam).toBe(b64url(publicKeyRaw));

      // Payload decrypts to the message JSON.
      const body = new Uint8Array(await (request.init.body as ArrayBuffer));
      const decrypted = await clientDecrypt(ua, body);
      expect(JSON.parse(decrypted)).toEqual({ title: 'Hello', message: 'World' });
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('flags 404/410 endpoints as expired for pruning', async () => {
    const vapid = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const privateKeyPkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', vapid.privateKey));
    const ua = await makeUaKeys();
    const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/gone',
      keys: { p256dh: b64url(uaPublic), auth: b64url(new Uint8Array(16).fill(7)) }
    };
    const publicKeyRaw = new Uint8Array(await crypto.subtle.exportKey('raw', vapid.publicKey));
    const env = { VAPID_PRIVATE_KEY: b64url(privateKeyPkcs8), VAPID_PUBLIC_KEY: b64url(publicKeyRaw), VAPID_SUBJECT: 'mailto:t@e.org' } as AppEnv;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 410 }));
    try {
      const result = await deliverPush(env, subscription, { title: 'x', message: 'y' });
      expect(result.ok).toBe(false);
      expect(result.expired).toBe(true);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
