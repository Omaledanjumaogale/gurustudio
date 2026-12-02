import { json, type RequestHandler } from '@sveltejs/kit';
import { toPublicAccount } from '$lib/server/crypto';

export const GET: RequestHandler = async ({ locals }) => {
  if (!locals.account) return json({ ok: true, account: null }, { headers: { 'cache-control': 'private, no-store' } });
  return json({ ok: true, account: toPublicAccount(locals.account) }, { headers: { 'cache-control': 'private, no-store' } });
};
