import { json, type RequestHandler } from '@sveltejs/kit';
import { deliverPush } from '$lib/server/webpush';
import type { AppEnv } from '$lib/server/env';

/**
 * Sends an encrypted Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID) to every
 * device registered on the caller's account. Gone endpoints (404/410) are
 * pruned immediately so the roster stays clean.
 */
export const POST: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const env = (platform?.env ?? {}) as AppEnv;
  const database = env.DB;
  if (!database || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    return json({ ok: false, error: 'Push is not configured on this deployment.' }, { status: 503 });
  }
  const body = (await request.json().catch(() => ({}))) as { title?: string; message?: string; url?: string };
  const message = {
    title: (body.title ?? 'GuruStudio').slice(0, 80),
    message: (body.message ?? '').slice(0, 200),
    url: (body.url ?? '/app').slice(0, 200)
  };

  const subs = await database
    .prepare('SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE account_id = ?')
    .bind(locals.account.id)
    .all<{ id: string; endpoint: string; p256dh: string; auth: string }>();

  let delivered = 0;
  let pruned = 0;
  for (const sub of subs.results) {
    const result = await deliverPush(env, { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, message);
    if (result.ok) {
      delivered += 1;
      await database.prepare('UPDATE push_subscriptions SET last_used_at = ? WHERE id = ?').bind(Date.now(), sub.id).run().catch(() => undefined);
    } else if (result.expired) {
      pruned += 1;
      await database.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(sub.id).run().catch(() => undefined);
    }
  }
  return json({ ok: true, delivered, pruned, registered: subs.results.length });
};
