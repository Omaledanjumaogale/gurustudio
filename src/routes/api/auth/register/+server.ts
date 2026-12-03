import { json, type RequestHandler } from '@sveltejs/kit';
import { createAccount, createSession, normaliseEmail } from '$lib/server/auth';
import { sendMail, welcomeEmail } from '$lib/server/mail';
import { isEmailValid, normaliseReferralCode } from '$lib/identity/codes';
import type { AppEnv } from '$lib/server/env';

export const POST: RequestHandler = async ({ request, platform, cookies, url }) => {
  const env = platform?.env ?? {};
  if (!env.DB) return json({ ok: false, error: 'Accounts are not configured on this deployment.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string; name?: string; ref?: string };
  const email = normaliseEmail(body.email ?? '');
  const password = body.password ?? '';
  const name = (body.name ?? '').trim();
  if (!isEmailValid(email)) return json({ ok: false, error: 'Enter a valid email address.' }, { status: 400 });
  if (password.length < 8) return json({ ok: false, error: 'Use at least 8 characters for your password.' }, { status: 400 });
  if (name.length < 2) return json({ ok: false, error: 'Tell us your name so we can personalise the studio.' }, { status: 400 });
  const referral = normaliseReferralCode(body.ref);
  const account = await createAccount(env, { email, name, password, referralCode: referral });
  if (!account) return json({ ok: false, error: 'An account already exists for that email. Try signing in.' }, { status: 409 });
  const token = await createSession(env.DB, account.id, { ua: request.headers.get('user-agent') ?? undefined });
  cookies.set('gs_session', token, { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 60 * 60 * 24 * 30 });

  // Welcome mail fails soft — a mail outage must never block signup.
  void sendMail(env as AppEnv, {
    to: account.email,
    subject: 'Welcome to GuruStudio — your studio is open',
    html: welcomeEmail(account.name, account.referral_code, account.ewin_id)
  }).catch(() => undefined);

  return json({ ok: true, next: account.role === 'superadmin' ? '/app/admin' : '/app', referralCode: account.referral_code });
};
