import { json, type RequestHandler } from '@sveltejs/kit';
import { checkoutWithWallet } from '$lib/server/referrals';
import { notifyAccount } from '$lib/server/webpush';
import { sendMail, referralEarnedEmail } from '$lib/server/mail';
import { PLAN_PRICES_KOBO, naira } from '$lib/identity/codes';
import type { AppEnv } from '$lib/server/env';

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

  // Credits are wallet money: each payment stacks on top of the existing
  // balance instead of resetting a weekly window.
  if (!result.duplicate) {
    const minted = plan === 'enterprise' ? 20_000 : plan === 'basic' ? 5_000 : 0;
    if (minted > 0) {
      await database
        .prepare('UPDATE accounts SET credits = credits + ?, plan = ?, updated_at = ? WHERE id = ?')
        .bind(minted, plan, Date.now(), locals.account.id)
        .run();
    }
  }

  // A referrer earns on every payment their downline makes — let their other
  // devices know the instant it lands. Never blocks or fails the checkout.
  if (!result.duplicate && result.creditedKobo > 0 && result.referrerId) {
    const env = (platform?.env ?? {}) as AppEnv;
    const sponsor = await database.prepare('SELECT email, name FROM accounts WHERE id = ?').bind(result.referrerId).first<{ email: string; name: string }>().catch(() => null);
    void notifyAccount(env, database, result.referrerId, {
      title: 'Referral earnings',
      message: `${naira(result.creditedKobo)} earned from ${locals.account.name}’s ${plan} plan.`,
      url: '/app/wallet'
    }).catch(() => undefined);
    if (sponsor) {
      void sendMail(env, {
        to: sponsor.email,
        subject: `GuruStudio — ${naira(result.creditedKobo)} referral credit`,
        html: referralEarnedEmail(naira(result.creditedKobo), locals.account.name)
      }).catch(() => undefined);
    }
  }

  return json({
    ...result,
    plan,
    amountKobo: amount,
    amountLabel: naira(amount),
    creditedLabel: naira(result.creditedKobo),
    message: result.duplicate
      ? 'This receipt was already processed.'
      : result.creditedKobo > 0
        ? `Payment received. Credits loaded and ${naira(result.creditedKobo)} credited to your referrer.`
        : 'Payment received. Credits loaded to your wallet.'
  });
};
