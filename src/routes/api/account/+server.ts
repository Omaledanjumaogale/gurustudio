import { json, type RequestHandler } from '@sveltejs/kit';
import { toPublicAccount } from '$lib/server/crypto';

export const PATCH: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { name?: string; theme?: string; onboardingSeen?: boolean; handle?: string };
  const name = typeof body.name === 'string' && body.name.trim().length >= 2 ? body.name.trim().slice(0, 80) : null;
  const theme = body.theme === 'light' || body.theme === 'dark' ? body.theme : null;
  const handle = typeof body.handle === 'string' ? body.handle.toLowerCase().replace(/[^a-z0-9_]+/g, '').slice(0, 24) || null : null;
  await database
    .prepare('UPDATE accounts SET name = COALESCE(?, name), theme = COALESCE(?, theme), handle = COALESCE(?, handle), onboarding_seen = ?, updated_at = ? WHERE id = ?')
    .bind(name, theme, handle, body.onboardingSeen ? 1 : locals.account.onboarding_seen, Date.now(), locals.account.id)
    .run();
  const row = await database.prepare('SELECT * FROM accounts WHERE id = ?').bind(locals.account.id).first<typeof locals.account>();
  return json({ ok: true, account: row ? toPublicAccount(row) : null });
};
