import { json, type RequestHandler } from '@sveltejs/kit';
import { clearSessionCookie, revokeSession, sessionCookie } from '$lib/server/auth';

/** Accepts POST for forms and `?redirect=` for plain link logouts. */
export const POST: RequestHandler = async ({ cookies, url, platform }) => {
  const token = cookies.get('gs_session');
  if (token && platform?.env?.DB) await revokeSession(platform.env.DB, token).catch(() => undefined);
  cookies.set('gs_session', '', { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 0 });
  return json({ ok: true });
};

export const GET: RequestHandler = async ({ cookies, url, platform }) => {
  const token = cookies.get('gs_session');
  if (token && platform?.env?.DB) await revokeSession(platform.env.DB, token).catch(() => undefined);
  cookies.set('gs_session', '', { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 0 });
  return new Response(null, { status: 303, headers: { location: '/' } });
};

