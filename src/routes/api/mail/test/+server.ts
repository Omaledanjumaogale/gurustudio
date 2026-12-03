import { json, type RequestHandler } from '@sveltejs/kit';
import { sendMail, welcomeEmail, referralEarnedEmail } from '$lib/server/mail';
import type { AppEnv } from '$lib/server/env';

export const prerender = false;

/** Admin-only mail verification. Sends a live branded test through Resend. */
export const POST: RequestHandler = async ({ locals, platform }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  if (locals.account.role !== 'superadmin') return json({ ok: false, error: 'Only the super admin can send test mail.' }, { status: 403 });
  const env = (platform?.env ?? {}) as AppEnv;
  if (!env.RESEND_API_KEY) return json({ ok: false, error: 'RESEND_API_KEY is not configured.' }, { status: 503 });
  const to = locals.account.email;
  const [welcome, referral] = await Promise.all([
    sendMail(env, {
      to,
      subject: 'GuruStudio — welcome template preview',
      html: welcomeEmail(locals.account.name, locals.account.referral_code, locals.account.ewin_id)
    }),
    sendMail(env, {
      to,
      subject: 'GuruStudio — referral earnings template preview',
      html: referralEarnedEmail('₦1,250', 'Ada Ilesanmi')
    })
  ]);
  return json({
    ok: welcome.ok || referral.ok,
    to,
    welcome,
    referral,
    note: 'Resend test mode delivers to the account owner until a sending domain is verified at resend.com/domains.'
  }, { headers: { 'cache-control': 'no-store' } });
};
