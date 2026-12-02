import { json, type RequestHandler } from '@sveltejs/kit';
import type { D1Database } from '$lib/server/env';

export const GET: RequestHandler = async ({ locals, platform, url }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB as D1Database | undefined;
  if (!database) return json({ ok: true, items: [] });
  const studio = url.searchParams.get('studio');
  const favorite = url.searchParams.get('favorite') === '1';
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 60)));
  const clauses = ['account_id = ?'];
  const values: unknown[] = [locals.account.id];
  if (studio && studio !== 'all') {
    clauses.push('studio = ?');
    values.push(studio);
  }
  if (favorite) clauses.push('favorite = 1');
  values.push(limit);
  const rows = await database
    .prepare(`SELECT * FROM media_items WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC LIMIT ?`)
    .bind(...values)
    .all<Record<string, unknown>>();
  return json({ ok: true, items: rows.results }, { headers: { 'cache-control': 'private, no-store' } });
};

export const PATCH: RequestHandler = async ({ locals, platform, request }) => {
  if (!locals.account) return json({ ok: false, error: 'Sign in first.' }, { status: 401 });
  const database = platform?.env?.DB as D1Database | undefined;
  if (!database) return json({ ok: false, error: 'Storage is not configured.' }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { id?: string; favorite?: boolean };
  if (!body.id) return json({ ok: false, error: 'Missing id.' }, { status: 400 });
  await database
    .prepare('UPDATE media_items SET favorite = ? WHERE id = ? AND account_id = ?')
    .bind(body.favorite ? 1 : 0, body.id, locals.account.id)
    .run();
  return json({ ok: true });
};
