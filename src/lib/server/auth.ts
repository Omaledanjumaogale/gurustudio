import type { D1Database } from '$lib/server/env';
import {
  db,
  hashPassword,
  randomToken,
  sha256Hex,
  toPublicAccount,
  verifyPassword,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS
} from '$lib/server/crypto';
import type { AccountRow, PublicAccount } from '$lib/server/crypto';
import { ewinIdFrom, referralCodeFrom, normaliseReferralCode } from '$lib/identity/codes';

export interface AuthEnv {
  DB?: D1Database;
  SUPER_ADMIN_EMAIL?: string;
  SUPER_ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  SESSION_SECRET?: string;
}

const NOW = () => Date.now();

export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function superAdminEmail(env: AuthEnv): string {
  return normaliseEmail(env.SUPER_ADMIN_EMAIL ?? 'omaledanjumaogale@gmail.com');
}

export async function hashSessionToken(token: string): Promise<string> {
  return sha256Hex(token);
}

export function cookieOptions(url: URL): { secure: boolean; sameSite: 'lax'; path: string; maxAge: number } {
  return { secure: url.protocol === 'https:', sameSite: 'lax', path: '/', maxAge: SESSION_TTL_SECONDS };
}

export function sessionCookie(token: string, url: URL, maxAge = SESSION_TTL_SECONDS): string {
  const parts = [`${SESSION_COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (url.protocol === 'https:') parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(url: URL): string {
  return sessionCookie('', url, 0);
}

export interface CreateAccountInput {
  email: string;
  name: string;
  password?: string;
  googleId?: string;
  githubId?: string;
  avatarUrl?: string | null;
  referralCode?: string | null;
}

export async function findAccountByEmail(database: D1Database, email: string): Promise<AccountRow | null> {
  return database.prepare('SELECT * FROM accounts WHERE email = ?').bind(normaliseEmail(email)).first<AccountRow>();
}

export async function findAccountById(database: D1Database, id: string): Promise<AccountRow | null> {
  return database.prepare('SELECT * FROM accounts WHERE id = ?').bind(id).first<AccountRow>();
}

export async function findAccountByReferral(database: D1Database, code: string): Promise<AccountRow | null> {
  const normalised = normaliseReferralCode(code);
  if (!normalised) return null;
  return database.prepare('SELECT * FROM accounts WHERE referral_code = ?').bind(normalised).first<AccountRow>();
}

/**
 * Creates an account and locks its sponsor before anything else is written, so
 * a payment made seconds after signup still credits the referrer.
 */
export async function createAccount(env: AuthEnv, input: CreateAccountInput): Promise<AccountRow | null> {
  const database = db(env);
  if (!database) return null;
  const email = normaliseEmail(input.email);
  const existing = await findAccountByEmail(database, email);
  if (existing) return null;

  let id = '';
  let ewinId = '';
  let referralCode = '';
  for (let attempt = 0; attempt < 6; attempt += 1) {
    id = crypto.randomUUID();
    ewinId = ewinIdFrom(id);
    referralCode = referralCodeFrom(id);
    const clash = await database
      .prepare('SELECT id FROM accounts WHERE ewin_id = ? OR referral_code = ?')
      .bind(ewinId, referralCode)
      .first<{ id: string }>();
    if (!clash) break;
  }

  const sponsor = input.referralCode ? await findAccountByReferral(database, input.referralCode) : null;
  const role = email === superAdminEmail(env) ? 'superadmin' : 'member';
  const passwordHash = input.password ? await hashPassword(input.password) : null;
  const timestamp = NOW();
  const name = input.name.trim() || email.split('@')[0];

  await database
    .prepare(
      `INSERT INTO accounts (id, ewin_id, email, name, handle, role, plan, avatar_url, password_hash, google_id, github_id,
        referral_code, referred_by, onboarding_seen, theme, created_at, updated_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, 'trial', ?, ?, ?, ?, ?, ?, 0, 'dark', ?, ?, ?)`
    )
    .bind(
      id,
      ewinId,
      email,
      name,
      name.toLowerCase().replace(/[^a-z0-9_]+/g, '').slice(0, 24) || 'director',
      role,
      input.avatarUrl ?? null,
      passwordHash,
      input.googleId ?? null,
      input.githubId ?? null,
      referralCode,
      sponsor?.id ?? null,
      timestamp,
      timestamp,
      timestamp
    )
    .run();

  if (sponsor) {
    await database
      .prepare('INSERT INTO audiences (id, kind, value, source, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), 'referral_link', referralCode, `sponsor:${sponsor.id}`, timestamp)
      .run()
      .catch(() => undefined);
  }

  return findAccountById(database, id);
}

export async function attachProvider(
  database: D1Database,
  id: string,
  provider: 'google' | 'github',
  providerId: string,
  avatarUrl?: string | null
): Promise<void> {
  const column = provider === 'google' ? 'google_id' : 'github_id';
  await database
    .prepare(`UPDATE accounts SET ${column} = ?, avatar_url = COALESCE(avatar_url, ?), updated_at = ? WHERE id = ?`)
    .bind(providerId, avatarUrl ?? null, NOW(), id)
    .run();
}

export async function createSession(database: D1Database, accountId: string, meta: { ua?: string; ip?: string }): Promise<string> {
  const token = randomToken(32);
  const timestamp = NOW();
  await database
    .prepare('INSERT INTO sessions (id, account_id, token_hash, user_agent, ip, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), accountId, await hashSessionToken(token), meta.ua?.slice(0, 240) ?? null, meta.ip?.slice(0, 60) ?? null, timestamp, timestamp + SESSION_TTL_SECONDS * 1000)
    .run();
  return token;
}

export async function sessionFromToken(env: AuthEnv, token: string | undefined): Promise<{ account: AccountRow; sessionId: string } | null> {
  const database = db(env);
  if (!database || !token) return null;
  const session = await database
    .prepare('SELECT * FROM sessions WHERE token_hash = ? AND revoked_at IS NULL')
    .bind(await hashSessionToken(token))
    .first<{ id: string; account_id: string; expires_at: number }>();
  if (!session || session.expires_at < NOW()) return null;
  const account = await findAccountById(database, session.account_id);
  if (!account) return null;
  return { account, sessionId: session.id };
}

export async function revokeSession(database: D1Database, token: string): Promise<void> {
  await database
    .prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?')
    .bind(NOW(), await hashSessionToken(token))
    .run();
}

export async function authenticatePassword(env: AuthEnv, email: string, password: string): Promise<AccountRow | null> {
  const database = db(env);
  if (!database) return null;
  const account = await findAccountByEmail(database, email);
  if (!account) return null;
  if (await verifyPassword(password, account.password_hash)) {
    await database.prepare('UPDATE accounts SET last_seen_at = ? WHERE id = ?').bind(NOW(), account.id).run();
    return account;
  }
  // The founder account is seeded from configuration the first time it signs in.
  if (account.role === 'superadmin' && env.SUPER_ADMIN_PASSWORD && password === env.SUPER_ADMIN_PASSWORD) {
    const hash = await hashPassword(password);
    await database.prepare('UPDATE accounts SET password_hash = ?, last_seen_at = ? WHERE id = ?').bind(hash, NOW(), account.id).run();
    return { ...account, password_hash: hash };
  }
  return null;
}

/**
 * Guarantees the founder account exists before the first sign-in so the admin
 * console is reachable on a freshly provisioned environment.
 */
export async function ensureSuperAdmin(env: AuthEnv): Promise<AccountRow | null> {
  const database = db(env);
  if (!database) return null;
  const email = superAdminEmail(env);
  const existing = await findAccountByEmail(database, email);
  if (existing) {
    if (existing.role !== 'superadmin') {
      await database.prepare("UPDATE accounts SET role = 'superadmin' WHERE id = ?").bind(existing.id).run();
    }
    return existing;
  }
  return createAccount(env, {
    email,
    name: 'Omale Danjuma Ogale',
    password: env.SUPER_ADMIN_PASSWORD,
    referralCode: null
  });
}

export async function publicAccount(env: AuthEnv, token: string | undefined): Promise<PublicAccount | null> {
  const session = await sessionFromToken(env, token);
  return session ? toPublicAccount(session.account) : null;
}

export function readSessionCookie(cookies: { get(name: string): string | undefined }): string | undefined {
  return cookies.get(SESSION_COOKIE);
}
