import { json, type RequestHandler } from '@sveltejs/kit';
import { earningsFor, requestPayout } from '$lib/server/referrals';

export const GET: RequestHandler = async ({ locals, platform }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const summary = await earningsFor(database, locals.account);
  return json({ ok: true, ...summary, code: locals.account.referral_code, ewinId: locals.account.ewin_id }, {
    headers: { 'cache-control': 'private, no-store' }
  });
};

export const POST: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { amountKobo?: number; ewinWallet?: string };
  const result = await requestPayout(database, locals.account.id, Number(body.amountKobo ?? 0), body.ewinWallet ?? null);
  return json(result, { status: result.ok ? 200 : 400 });
};
