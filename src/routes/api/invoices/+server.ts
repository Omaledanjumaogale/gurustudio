import { json, type RequestHandler } from '@sveltejs/kit';
import { naira } from '$lib/identity/codes';

export const prerender = false;

/**
 * Real billing history — one row per processed wallet checkout receipt, read
 * from the subscription_events ledger in D1.
 */
export const GET: RequestHandler = async ({ locals, platform }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const rows = await database
    .prepare('SELECT id, receipt_id, plan, amount_kobo, currency, created_at FROM subscription_events WHERE account_id = ? ORDER BY created_at DESC LIMIT 24')
    .bind(locals.account.id)
    .all<{ id: string; receipt_id: string; plan: string; amount_kobo: number; currency: string; created_at: number }>();
  return json({
    ok: true,
    invoices: rows.results.map((row) => ({
      id: `INV-${row.receipt_id.replace(/^RC-/, '').slice(0, 10).toUpperCase()}`,
      receiptId: row.receipt_id,
      plan: row.plan,
      amount: Number(row.amount_kobo),
      amountLabel: naira(Number(row.amount_kobo)),
      currency: row.currency,
      createdAt: Number(row.created_at)
    }))
  }, { headers: { 'cache-control': 'private, no-store' } });
};
