import { redirect, error, type RequestHandler } from '@sveltejs/kit';
import { callbackUrl, pkcePair, providerConfig, randomState, rememberState, safeNext } from '$lib/server/oauth';
import type { Provider } from '$lib/server/oauth';
import { ensureSuperAdmin } from '$lib/server/auth';
import { normaliseReferralCode } from '$lib/identity/codes';

export const GET: RequestHandler = async ({ params, url, platform }) => {
  const provider = params.provider as Provider;
  if (provider !== 'google' && provider !== 'github') throw error(404, 'Unknown provider');
  const env = (platform?.env ?? {}) as Record<string, string | undefined> & { DB?: App.Platform['env']['DB'] };
  const config = providerConfig(env, provider);
  if (!config || !env.DB) {
    throw redirect(303, `/login?error=${provider}_not_configured`);
  }
  await ensureSuperAdmin(env).catch(() => undefined);

  const state = randomState();
  const next = safeNext(url.searchParams.get('next'));
  const referral = normaliseReferralCode(url.searchParams.get('ref'));
  const pkce = config.pkce ? await pkcePair() : { verifier: null, challenge: null };
  await rememberState(env.DB, state, provider, next, referral, pkce.verifier);

  const origin = env.APP_ORIGIN?.replace(/\/$/, '') || url.origin;
  const authorize = new URL(config.authorizeUrl);
  authorize.searchParams.set('client_id', config.clientId);
  authorize.searchParams.set('redirect_uri', callbackUrl(origin, provider));
  authorize.searchParams.set('scope', config.scope);
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('response_type', 'code');
  if (config.pkce && pkce.challenge) {
    authorize.searchParams.set('code_challenge', pkce.challenge);
    authorize.searchParams.set('code_challenge_method', 'S256');
  }
  if (provider === 'google') {
    authorize.searchParams.set('access_type', 'online');
    authorize.searchParams.set('prompt', 'select_account');
  }
  throw redirect(303, authorize.toString());
};
