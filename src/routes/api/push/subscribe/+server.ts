import { json, type RequestHandler } from '@sveltejs/kit';

interface SubscriptionBody {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
}

/**
 * Stores a push subscription for the signed-in account. One row per endpoint;
 * re-subscribing refreshes the keys instead of duplicating the row.
 */
export const POST: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as SubscriptionBody;
  const endpoint = (body.endpoint ?? '').slice(0, 800);
  const p256dh = (body.keys?.p256dh ?? '').slice(0, 400);
  const auth = (body.keys?.auth ?? '').slice(0, 400);
  if (!endpoint.startsWith('https://') || !p256dh || !auth) {
    return json({ ok: false, error: 'That subscription payload is incomplete.' }, { status: 400 });
  }
  const id = crypto.randomUUID();
  await database
    .prepare(
      `INSERT INTO push_subscriptions (id, account_id, endpoint, p256dh, auth, user_agent, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET account_id = excluded.account_id, p256dh = excluded.p256dh,
         auth = excluded.auth, user_agent = excluded.user_agent, last_used_at = excluded.last_used_at`
    )
    .bind(id, locals.account.id, endpoint, p256dh, auth, (request.headers.get('user-agent') ?? '').slice(0, 240), Date.now(), Date.now())
    .run();
  return json({ ok: true });
};

export const DELETE: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as SubscriptionBody;
  const endpoint = (body.endpoint ?? '').slice(0, 800);
  if (!endpoint) return json({ ok: false, error: 'No subscription to remove.' }, { status: 400 });
  await database.prepare('DELETE FROM push_subscriptions WHERE account_id = ? AND endpoint = ?').bind(locals.account.id, endpoint).run();
  return json({ ok: true });
};
