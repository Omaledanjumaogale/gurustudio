import { json, type RequestHandler } from '@sveltejs/kit';
import { findAccountByReferral } from '$lib/server/auth';
import { normaliseReferralCode } from '$lib/identity/codes';

/** Powers the "Referred by CB-…" banner on the register page. */
export const GET: RequestHandler = async ({ url, platform }) => {
  const raw = url.searchParams.get('ref');
  const code = normaliseReferralCode(raw);
  if (!code) return json({ ok: false, valid: false, error: 'That referral code is not valid.' }, { status: 400 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, valid: false, error: 'Referrals are unavailable.' }, { status: 503 });
  const sponsor = await findAccountByReferral(database, code);
  if (!sponsor) return json({ ok: false, valid: false, code, error: 'That referral code does not belong to an account.' }, { status: 404 });
  return json({
    ok: true,
    valid: true,
    code,
    sponsorName: sponsor.name.split(' ')[0],
    rate: 25,
    message: `Referred by ${code} — they earn 25% of every payment you make here`
  });
};
