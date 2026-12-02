import { json, type RequestHandler } from '@sveltejs/kit';
import { earningsFor, requestPayout } from '$lib/server/referrals';
import { naira } from '$lib/identity/codes';

export const GET: RequestHandler = async ({ locals, platform }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const summary = await earningsFor(database, locals.account);
  return json({
    ok: true,
    earnings: summary,
    referralCode: locals.account.referral_code,
    ewinId: locals.account.ewin_id,
    balanceLabel: naira(summary.balanceKobo),
    lifetimeLabel: naira(summary.lifetimeKobo)
  }, { headers: { 'cache-control': 'private, no-store' } });
};

export const POST: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { amountKobo?: number; action?: string };
  if (body.action !== 'payout') return json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  const result = await requestPayout(database, locals.account.id, Number(body.amountKobo ?? 0), locals.account.ewin_id);
  if (!result.ok) return json({ ok: false, error: result.error }, { status: 400 });
  const summary = await earningsFor(database, locals.account);
  return json({ ok: true, id: result.id, earnings: summary, message: 'Payout requested — it lands in your E-WIN central wallet.' });
};
