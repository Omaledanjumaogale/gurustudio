import { redirect, type Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { sessionFromToken, readSessionCookie } from '$lib/server/auth';
import type { AccountRow } from '$lib/server/crypto';

const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'x-dns-prefetch-control': 'off'
};

function applyHeaders(response: Response, url: URL): Response {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(key, value);
  if (url.protocol === 'https:') response.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  if (url.pathname.startsWith('/app') || url.pathname.startsWith('/api/auth')) {
    response.headers.set('cache-control', 'private, no-store');
  }
  return response;
}

const identity: Handle = async ({ event, resolve }) => {
  event.locals.requestId = crypto.randomUUID();
  event.locals.account = null;

  const token = readSessionCookie(event.cookies);
  if (token && event.platform?.env) {
    try {
      const session = await sessionFromToken(event.platform.env, token);
      if (session) {
        event.locals.account = session.account;
      } else {
        event.cookies.delete('gs_session', { path: '/' });
      }
    } catch {
      // A database outage must not take down the marketing site.
    }
  }

  const path = event.url.pathname;
  const isApp = path === '/app' || path.startsWith('/app/');
  if (isApp && !event.locals.account) {
    const next = encodeURIComponent(path + event.url.search);
    throw redirect(303, `/login?next=${next}`);
  }
  if (path === '/app/admin' && event.locals.account?.role !== 'superadmin') {
    throw redirect(303, '/app');
  }
  if ((path === '/login' || path === '/register') && event.locals.account) {
    throw redirect(303, '/app');
  }

  return resolve(event);
};

const headers: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  return applyHeaders(response, event.url);
};

export const handle = sequence(identity, headers);

export const handleError = ({ error, event, status, message }: { error: unknown; event: { url: URL }; status: number; message: string }) => {
  if (status >= 500) {
    console.error('GuruStudio error', { path: event.url.pathname, status, message, error });
  }
  return { message: status >= 500 ? 'Something went wrong on our side. Please try again.' : message };
};

export type { AccountRow };
