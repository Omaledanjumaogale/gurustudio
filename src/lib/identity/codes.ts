/**
 * Codes are derived from account identity, never random-per-session, so they
 * survive device changes and can be recomputed from the E-WIN ID alone.
 */
export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export const REFERRAL_PREFIX = 'CB-';
export const EWIN_PREFIX = 'EWIN-';

function fnv1a(input: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Deterministic, uniform index stream driven by a string seed. */
function* symbols(seed: string): Generator<number> {
  let state = fnv1a(seed) || 1;
  while (true) {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    yield state;
  }
}

function encode(source: string, length: number): string {
  const stream = symbols(source);
  let out = '';
  for (let index = 0; index < length; index += 1) {
    const value = stream.next().value as number;
    out += CODE_ALPHABET[value % CODE_ALPHABET.length];
  }
  return out;
}

/** `CB-XXXXXXXX` — permanent, case-insensitive, non-PII referral code. */
export function referralCodeFrom(accountId: string): string {
  return `${REFERRAL_PREFIX}${encode(`referral:${accountId}`, 8)}`;
}

/** `EWIN-XXXX-XXXX` — the identity that links this account into E-WIN. */
export function ewinIdFrom(accountId: string): string {
  const body = encode(`ewin:${accountId}`, 8);
  return `${EWIN_PREFIX}${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

export function normaliseReferralCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toUpperCase();
  const match = /^CB-([0-9A-Z]{8})$/.exec(trimmed);
  if (!match) return null;
  for (const char of match[1]) if (!CODE_ALPHABET.includes(char)) return null;
  return trimmed;
}

export function normaliseEwinId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toUpperCase();
  const match = /^EWIN-([0-9A-Z]{4})-([0-9A-Z]{4})$/.exec(trimmed);
  if (!match) return null;
  const body = match[1] + match[2];
  for (const char of body) if (!CODE_ALPHABET.includes(char)) return null;
  return `EWIN-${match[1]}-${match[2]}`;
}

export function isEmailValid(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Naira formatting shared by the wallet, landing page and admin console. */
export function naira(kobo: number): string {
  const whole = Math.round(kobo / 100);
  return `₦${whole.toLocaleString('en-NG')}`;
}

export const PAYOUT_MINIMUM_KOBO = 100_000;
export const REFERRAL_RATE = 0.25;

export const PLAN_PRICES_KOBO: Record<string, number> = {
  basic: 500_000,
  enterprise: 2_000_000
};
