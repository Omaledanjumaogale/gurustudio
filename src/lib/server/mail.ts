/**
 * Transactional email through Resend. Every send fails soft: a mail outage
 * must never break signup, checkout or rendering.
 */

export interface MailInput {
  to: string;
  subject: string;
  html: string;
}

export interface MailResult {
  ok: boolean;
  id?: string;
  error?: string;
}

// ewinproject.org is verified in Resend. onboarding@resend.dev only reaches the
// Resend account owner, so never use it as a production default.
const DEFAULT_FROM = 'GuruStudio <noreply@ewinproject.org>';

function shell(title: string, bodyHtml: string): string {
  return `<div style="font-family:Georgia,serif;background:#04120c;padding:24px 12px">
  <div style="max-width:560px;margin:0 auto;background:#0f1417;border:1px solid #232a2b;border-radius:12px;overflow:hidden">
    <div style="background:#34d399;padding:18px 28px"><strong style="font-size:19px;color:#04120c">GuruStudio</strong></div>
    <div style="padding:28px"><h2 style="color:#f4f0e7;margin:0 0 10px;font-size:20px">${title}</h2>${bodyHtml}</div>
    <div style="padding:16px 28px;border-top:1px solid #232a2b"><span style="color:#8f8d86;font-size:11px">E-WIN Project Ecosystem · Lagos / Worldwide</span></div>
  </div>
</div>`;
}

export async function sendMail(env: Record<string, unknown>, input: MailInput): Promise<MailResult> {
  const key = env.RESEND_API_KEY;
  const from = (env.MAIL_FROM as string | undefined) ?? DEFAULT_FROM;
  if (typeof key !== 'string' || !key) return { ok: false, error: 'mail_not_configured' };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [input.to.toLowerCase()], subject: input.subject, html: input.html })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return { ok: false, error: `HTTP ${response.status}${detail ? `: ${detail.slice(0, 140)}` : ''}` };
    }
    const payload = await response.json() as { id?: string };
    return { ok: true, id: payload.id };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'mail_failed' };
  }
}

export function welcomeEmail(name: string, referralCode: string, ewinId: string): string {
  return shell(
    'Your studio is open.',
    `<p style="color:#b8b5ad;font-size:14px;line-height:1.6">Welcome, ${name}. Direct films, cut shorts, paint frames and publish voices — every render plans itself before it costs you a credit.</p>
     <p style="color:#b8b5ad;font-size:14px;line-height:1.6">Your referral code is <strong style="color:#34d399">${referralCode}</strong> and your E-WIN identity is <strong style="color:#34d399">${ewinId}</strong>. Share your invite link and earn 25% of every payment your downline makes, renewals included.</p>
     <p style="margin:18px 0 0"><a href="https://gurustudio.ewinproject.org/app" style="background:#34d399;color:#04120c;text-decoration:none;font-weight:700;font-size:14px;padding:10px 18px;border-radius:8px">Open the studio</a></p>`
  );
}

export function referralEarnedEmail(amount: string, payer: string): string {
  return shell(
    'You just earned.',
    `<p style="color:#b8b5ad;font-size:14px;line-height:1.6"><strong style="color:#34d399">${amount}</strong> landed in your wallet from ${payer}'s payment. It is available now — pay out to your E-WIN central wallet any time.</p>
     <p style="margin:18px 0 0"><a href="https://gurustudio.ewinproject.org/app/wallet" style="background:#34d399;color:#04120c;text-decoration:none;font-weight:700;font-size:14px;padding:10px 18px;border-radius:8px">Open the wallet</a></p>`
  );
}
