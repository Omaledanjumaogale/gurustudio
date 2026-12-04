import { json, type RequestHandler } from '@sveltejs/kit';
import { toPublicAccount } from '$lib/server/crypto';

export const GET: RequestHandler = async ({ locals, platform }) => {
  if (!locals.account) return json({ ok: true, account: null }, { headers: { 'cache-control': 'private, no-store' } });
  const database = platform?.env?.DB;

  // Studio credits are wallet money with no expiry — read the live balance so
  // every device agrees on what the wallet holds.
  let credits: number | null = null;
  if (database) {
    const row = await database
      .prepare('SELECT credits FROM accounts WHERE id = ?')
      .bind(locals.account.id)
      .first<{ credits: number }>()
      .catch(() => null);
    credits = row ? Number(row.credits) : null;
  }

  const account = toPublicAccount(locals.account);
  if (credits !== null) account.credits = credits;
  return json({ ok: true, account, renewsAt: null }, { headers: { 'cache-control': 'private, no-store' } });
};
