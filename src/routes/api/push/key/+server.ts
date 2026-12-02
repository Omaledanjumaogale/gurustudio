import { json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ platform }) => {
  const key = platform?.env?.VAPID_PUBLIC_KEY;
  if (!key) return json({ ok: false, error: 'Push is not configured on this deployment.' }, { status: 503 });
  return json({ ok: true, publicKey: key }, { headers: { 'cache-control': 'private, no-store' } });
};
