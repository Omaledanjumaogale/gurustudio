import { json, type RequestHandler } from '@sveltejs/kit';
import { checkoutWithWallet } from '$lib/server/referrals';
import { PLAN_PRICES_KOBO, naira } from '$lib/identity/codes';

/**
 * The wallet checkout. Runs in simulation mode until a treasury key is bound,
 * but the referral engine, ledger and receipts behave identically either way.
 */
export const POST: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { plan?: string; receiptId?: string };
  const plan = body.plan && body.plan in PLAN_PRICES_KOBO ? body.plan : 'basic';
  const receiptId = (body.receiptId ?? `RC-${crypto.randomUUID()}`).slice(0, 80);
  const amount = PLAN_PRICES_KOBO[plan];
  const result = await checkoutWithWallet(database, {
    accountId: locals.account.id,
    plan,
    amountKobo: amount,
    receiptId
  });
  return json({
    ...result,
    plan,
    amountKobo: amount,
    amountLabel: naira(amount),
    creditedLabel: naira(result.creditedKobo),
    message: result.duplicate
      ? 'This receipt was already processed.'
      : result.creditedKobo > 0
        ? `Payment received. ${naira(result.creditedKobo)} credited to your referrer.`
        : 'Payment received. Your plan is now active.'
  });
};
