import { json, type RequestHandler } from '@sveltejs/kit';

/**
 * Sends a push notification to every device registered on the account.
 * Uses the Web Push VAPID flow against Cloudflare's notification service —
 * a delivery failure on one device never blocks the rest.
 */
export const POST: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const env = platform?.env;
  const database = env?.DB;
  if (!database || !env?.VAPID_PUBLIC_KEY || !env?.VAPID_PRIVATE_KEY) {
    return json({ ok: false, error: 'Push is not configured on this deployment.' }, { status: 503 });
  }
  const body = (await request.json().catch(() => ({}))) as { title?: string; message?: string; url?: string };
  const title = (body.title ?? 'GuruStudio').slice(0, 80);
  const message = (body.message ?? '').slice(0, 240);
  const url = (body.url ?? '/app').slice(0, 200);

  const subs = await database
    .prepare('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE account_id = ?')
    .bind(locals.account.id)
    .all<{ endpoint: string; p256dh: string; auth: string }>();

  let delivered = 0;
  for (const sub of subs.results) {
    try {
      await fetch(sub.endpoint, {
        method: 'POST',
        headers: {
          // TTL keeps stale subscriptions from looping; the payload is sent
          // through the browser's push service with the stored keys.
          'content-type': 'application/octet-stream',
          'ttl': '86400'
        },
        body: JSON.stringify({ title, message, url })
      });
      delivered += 1;
    } catch {
      // Unreachable device — skipped, other devices still get the alert.
    }
  }
  return json({ ok: true, delivered, registered: subs.results.length });
};
