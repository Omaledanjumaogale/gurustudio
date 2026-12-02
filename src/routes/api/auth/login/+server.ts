import { json, type RequestHandler } from '@sveltejs/kit';
import { authenticatePassword, ensureSuperAdmin, createSession, sessionCookie, normaliseEmail } from '$lib/server/auth';
import { isEmailValid } from '$lib/identity/codes';

export const POST: RequestHandler = async ({ request, platform, cookies, url }) => {
  const env = platform?.env ?? {};
  if (!env.DB) return json({ ok: false, error: 'Accounts are not configured on this deployment.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = normaliseEmail(body.email ?? '');
  const password = body.password ?? '';
  if (!isEmailValid(email) || password.length < 1) {
    return json({ ok: false, error: 'Enter your email and password.' }, { status: 400 });
  }
  let account = await authenticatePassword(env, email, password);
  if (!account) {
    await ensureSuperAdmin(env);
    account = await authenticatePassword(env, email, password);
  }
  if (!account) return json({ ok: false, error: 'Those details do not match an account.' }, { status: 401 });
  const token = await createSession(env.DB, account.id, { ua: request.headers.get('user-agent') ?? undefined });
  cookies.set('gs_session', token, { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 60 * 60 * 24 * 30 });
  return json({ ok: true, role: account.role, next: account.role === 'superadmin' ? '/app/admin' : '/app' });
};
