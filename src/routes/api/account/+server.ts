import { json, type RequestHandler } from '@sveltejs/kit';
import { toPublicAccount } from '$lib/server/crypto';

export const PATCH: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB;
  if (!database) return json({ ok: false, error: 'Accounts are not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { name?: string; theme?: string; onboardingSeen?: boolean; handle?: string; flags?: Record<string, unknown> };
  const name = typeof body.name === 'string' && body.name.trim().length >= 2 ? body.name.trim().slice(0, 80) : null;
  const theme = body.theme === 'light' || body.theme === 'dark' ? body.theme : null;
  const handle = typeof body.handle === 'string' ? body.handle.toLowerCase().replace(/[^a-z0-9_]+/g, '').slice(0, 24) || null : null;
  // Feature flags persist on the account: boolean values only, merged over
  // the existing set so partial updates stay safe.
  let flagsJson: string | null = null;
  if (body.flags && typeof body.flags === 'object') {
    const clean: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(body.flags)) if (typeof value === 'boolean') clean[key] = value;
    const existing = locals.account.flags ? (JSON.parse(locals.account.flags) as Record<string, unknown>) : {};
    const merged = { ...(typeof existing === 'object' && existing !== null ? existing : {}), ...clean };
    flagsJson = JSON.stringify(merged);
  }
  await database
    .prepare('UPDATE accounts SET name = COALESCE(?, name), theme = COALESCE(?, theme), handle = COALESCE(?, handle), flags = COALESCE(?, flags), onboarding_seen = ?, updated_at = ? WHERE id = ?')
    .bind(name, theme, handle, flagsJson, body.onboardingSeen ? 1 : locals.account.onboarding_seen, Date.now(), locals.account.id)
    .run();
  const row = await database.prepare('SELECT * FROM accounts WHERE id = ?').bind(locals.account.id).first<typeof locals.account>();
  return json({ ok: true, account: row ? toPublicAccount(row) : null });
};
