import type { D1Database } from '$lib/server/env';

const encoder = new TextEncoder();
const PBKDF2_ITERATIONS = 100_000; // Workers AI sandbox caps PBKDF2 at 100k iterations.

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function randomToken(bytes = 32): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (value) => value.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [scheme, rounds, salt, digest] = stored.split('$');
  if (scheme !== 'pbkdf2' || !rounds || !salt || !digest) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromBase64(salt) as unknown as BufferSource, iterations: Number(rounds), hash: 'SHA-256' },
    key,
    256
  );
  const candidate = toBase64(new Uint8Array(bits));
  if (candidate.length !== digest.length) return false;
  let drift = 0;
  for (let index = 0; index < candidate.length; index += 1) drift |= candidate.charCodeAt(index) ^ digest.charCodeAt(index);
  return drift === 0;
}

export interface AccountRow {
  id: string;
  ewin_id: string;
  email: string;
  name: string;
  handle: string | null;
  role: 'member' | 'admin' | 'superadmin';
  plan: 'trial' | 'basic' | 'enterprise';
  avatar_url: string | null;
  password_hash: string | null;
  google_id: string | null;
  github_id: string | null;
  referral_code: string;
  referred_by: string | null;
  onboarding_seen: number;
  theme: string;
  flags: string | null;
  created_at: number;
  updated_at: number;
  last_seen_at: number | null;
}

import type { Account as PublicAccount } from '$lib/auth/account';

export type { PublicAccount };

export function toPublicAccount(row: AccountRow): PublicAccount {
  return {
    id: row.id,
    ewinId: row.ewin_id,
    email: row.email,
    name: row.name,
    handle: row.handle,
    role: row.role,
    plan: row.plan,
    avatarUrl: row.avatar_url,
    referralCode: row.referral_code,
    referredBy: row.referred_by,
    theme: row.theme,
    createdAt: row.created_at,
    onboardingSeen: Boolean(row.onboarding_seen),
    hasPassword: Boolean(row.password_hash),
    providers: [row.google_id ? 'google' : '', row.github_id ? 'github' : '', row.password_hash ? 'password' : ''].filter(Boolean),
    flags: parseFlags(row.flags)
  };
}

function parseFlags(raw: string | null): Record<string, boolean> {
  try {
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    return typeof parsed === 'object' && parsed !== null ? parsed as Record<string, boolean> : {};
  } catch {
    return {};
  }
}

export interface SessionRow {
  id: string;
  account_id: string;
  token_hash: string;
  user_agent: string | null;
  ip: string | null;
  created_at: number;
  expires_at: number;
  revoked_at: number | null;
}

export const SESSION_COOKIE = 'gs_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export function db(env: { DB?: D1Database }): D1Database | null {
  return env.DB ?? null;
}
