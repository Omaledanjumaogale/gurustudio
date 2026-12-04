import { json, type RequestHandler } from '@sveltejs/kit';
import { toPublicAccount } from '$lib/server/crypto';
import type { AppEnv } from '$lib/server/env';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const GET: RequestHandler = async ({ locals, platform }) => {
  if (!locals.account) return json({ ok: true, account: null }, { headers: { 'cache-control': 'private, no-store' } });
  const database = (platform?.env ?? {}) as AppEnv & { DB?: NonNullable<AppEnv['DB']> };
  const db = database.DB;

  // Weekly plans are only as good as their latest payment. A paid plan older
  // than seven days downgrades back to the trial on read, so every device
  // agrees on what the account is entitled to.
  if (db && locals.account.plan !== 'trial') {
    const latest = await db
      .prepare('SELECT MAX(created_at) AS paid_at FROM subscription_events WHERE account_id = ?')
      .bind(locals.account.id)
      .first<{ paid_at: number | null }>();
    const paidAt = latest?.paid_at ? Number(latest.paid_at) : 0;
    if (!paidAt || Date.now() - paidAt > WEEK_MS) {
      await db.prepare("UPDATE accounts SET plan = 'trial', updated_at = ? WHERE id = ?").bind(Date.now(), locals.account.id).run();
      locals.account.plan = 'trial';
      const account = toPublicAccount(locals.account);
      return json({ ok: true, account, planExpired: true, renewsAt: null }, { headers: { 'cache-control': 'private, no-store' } });
    }
    const account = toPublicAccount(locals.account);
    return json({ ok: true, account, renewsAt: paidAt + WEEK_MS }, { headers: { 'cache-control': 'private, no-store' } });
  }

  return json({ ok: true, account: toPublicAccount(locals.account), renewsAt: null }, { headers: { 'cache-control': 'private, no-store' } });
};
