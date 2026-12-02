import { randomToken, sha256Hex } from '$lib/server/crypto';
import type { D1Database } from '$lib/server/env';

export type Provider = 'google' | 'github';

interface ProviderConfig {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  pkce: boolean;
  clientId: string;
  clientSecret: string;
}

export function providerConfig(env: Record<string, string | undefined>, provider: Provider): ProviderConfig | null {
  if (provider === 'google') {
    const clientId = env.GOOGLE_CLIENT_ID ?? '';
    const clientSecret = env.GOOGLE_CLIENT_SECRET ?? '';
    if (!clientId || !clientSecret) return null;
    return {
      authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      scope: 'openid email profile',
      pkce: true,
      clientId,
      clientSecret
    };
  }
  const clientId = env.GITHUB_CLIENT_ID ?? '';
  const clientSecret = env.GITHUB_CLIENT_SECRET ?? '';
  if (!clientId || !clientSecret) return null;
  return {
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
    pkce: false,
    clientId,
    clientSecret
  };
}

export function callbackUrl(origin: string, provider: Provider): string {
  return `${origin.replace(/\/$/, '')}/api/auth/${provider}/callback`;
}

/**
 * Only same-origin relative paths survive a redirect, so a crafted `next` value
 * can never bounce a freshly authenticated user to another host.
 */
export function safeNext(value: string | null | undefined): string {
  if (!value) return '/app';
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/app';
  return value;
}

export function randomState(): string {
  return randomToken(24);
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function pkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = randomToken(32);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

export async function rememberState(
  database: D1Database,
  state: string,
  provider: Provider,
  redirectTo: string,
  referralCode: string | null,
  verifier: string | null
): Promise<void> {
  await database
    .prepare('INSERT INTO oauth_states (state, provider, redirect_to, referral_code, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(state, provider, redirectTo, referralCode, Date.now())
    .run();
  await database.prepare('DELETE FROM oauth_states WHERE created_at < ?').bind(Date.now() - 15 * 60 * 1000).run();
  if (verifier) {
    await database
      .prepare('INSERT INTO oauth_states (state, provider, redirect_to, referral_code, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(`${state}:pkce`, provider, verifier, null, Date.now())
      .run();
  }
}

export async function consumeState(
  database: D1Database,
  state: string
): Promise<{ redirectTo: string; referralCode: string | null; verifier: string | null } | null> {
  const row = await database.prepare('SELECT * FROM oauth_states WHERE state = ?').bind(state).first<{
    redirect_to: string | null;
    referral_code: string | null;
    created_at: number;
  }>();
  if (!row) return null;
  if (Date.now() - row.created_at > 15 * 60 * 1000) return null;
  const pkce = await database.prepare('SELECT redirect_to FROM oauth_states WHERE state = ?').bind(`${state}:pkce`).first<{ redirect_to: string }>();
  await database.prepare('DELETE FROM oauth_states WHERE state IN (?, ?)').bind(state, `${state}:pkce`).run();
  return { redirectTo: safeNext(row.redirect_to), referralCode: row.referral_code, verifier: pkce?.redirect_to ?? null };
}

export interface ProviderProfile {
  providerId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatarUrl: string | null;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((part.length + 3) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function exchangeCode(
  config: ProviderConfig,
  code: string,
  redirectUri: string,
  verifier: string | null
): Promise<ProviderProfile | null> {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code'
  });
  if (verifier) {
    body.set('code_verifier', verifier);
  }
  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as Record<string, unknown>;
  const accessToken = typeof payload.access_token === 'string' ? payload.access_token : '';
  if (!accessToken) return null;

  if (config.authorizeUrl.includes('google')) {
    const claims = typeof payload.id_token === 'string' ? decodeJwtPayload(payload.id_token) : null;
    if (!claims) return null;
    const email = String(claims.email ?? '').toLowerCase();
    if (claims.email_verified === false) return null;
    return {
      providerId: String(claims.sub ?? ''),
      email,
      emailVerified: true,
      name: String(claims.name ?? email.split('@')[0]),
      avatarUrl: typeof claims.picture === 'string' ? claims.picture : null
    };
  }

  const headers = { authorization: `Bearer ${accessToken}`, accept: 'application/vnd.github+json', 'user-agent': 'GuruStudio' };
  const userResponse = await fetch('https://api.github.com/user', { headers });
  if (!userResponse.ok) return null;
  const user = (await userResponse.json()) as { id?: number; login?: string; name?: string | null; email?: string | null; avatar_url?: string };
  let email = (user.email ?? '').toLowerCase();
  if (!email) {
    const emails = await fetch('https://api.github.com/user/emails', { headers });
    if (emails.ok) {
      const list = (await emails.json()) as Array<{ email: string; primary: boolean; verified: boolean }>;
      email = (list.find((entry) => entry.primary && entry.verified) ?? list.find((entry) => entry.verified))?.email?.toLowerCase() ?? '';
    }
  }
  if (!email) return null;
  return {
    providerId: String(user.id ?? ''),
    email,
    emailVerified: true,
    name: user.name || user.login || email.split('@')[0],
    avatarUrl: user.avatar_url ?? null
  };
}

export { sha256Hex };
