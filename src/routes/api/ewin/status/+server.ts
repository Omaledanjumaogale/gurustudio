import { json, type RequestHandler } from '@sveltejs/kit';
import { ecosystemStatus, GURUBOT, EWIN_PORTAL } from '$lib/server/ewin';
import type { AppEnv } from '$lib/server/env';

export const prerender = false;

export const GET: RequestHandler = async ({ platform }) => {
  const env = (platform?.env ?? {}) as AppEnv;
  const portal = typeof env.EWIN_PORTAL_URL === 'string' && env.EWIN_PORTAL_URL ? env.EWIN_PORTAL_URL : EWIN_PORTAL;
  const gurubot = typeof env.GURUBOT_URL === 'string' && env.GURUBOT_URL ? env.GURUBOT_URL : GURUBOT;
  const status = await ecosystemStatus(portal, gurubot);
  return json({
    ok: status.portal.ok && status.gurubot.ok,
    portal: status.portal,
    gurubot: { ...status.gurubot, service: status.gurubotService },
    apps: status.apps,
    checkedAt: status.checkedAt
  }, { headers: { 'cache-control': 'no-store' } });
};
