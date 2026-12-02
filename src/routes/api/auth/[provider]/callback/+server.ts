import { redirect, error, type RequestHandler } from '@sveltejs/kit';
import { callbackUrl, consumeState, exchangeCode, providerConfig } from '$lib/server/oauth';
import type { Provider } from '$lib/server/oauth';
import { attachProvider, createAccount, createSession, findAccountById, findAccountByEmail } from '$lib/server/auth';

export const GET: RequestHandler = async ({ params, url, platform, cookies }) => {
  const provider = params.provider as Provider;
  if (provider !== 'google' && provider !== 'github') throw error(404, 'Unknown provider');
  const env = (platform?.env ?? {}) as Record<string, string | undefined> & { DB?: App.Platform['env']['DB'] };
  const config = providerConfig(env, provider);
  if (!config || !env.DB) throw redirect(303, '/login?error=provider_unavailable');

  const state = url.searchParams.get('state') ?? '';
  const code = url.searchParams.get('code') ?? '';
  if (url.searchParams.get('error')) throw redirect(303, `/login?error=${encodeURIComponent(provider + '_denied')}`);
  if (!state || !code) throw redirect(303, '/login?error=missing_code');

  const remembered = await consumeState(env.DB, state);
  if (!remembered) throw redirect(303, '/login?error=state_expired');

  const origin = env.APP_ORIGIN?.replace(/\/$/, '') || url.origin;
  const profile = await exchangeCode(config, code, callbackUrl(origin, provider), remembered.verifier);
  if (!profile) throw redirect(303, `/login?error=${encodeURIComponent(provider + '_failed')}`);

  let account = await findAccountByEmail(env.DB, profile.email);
  if (!account) {
    account = await createAccount(env, {
      email: profile.email,
      name: profile.name,
      googleId: provider === 'google' ? profile.providerId : undefined,
      githubId: provider === 'github' ? profile.providerId : undefined,
      avatarUrl: profile.avatarUrl,
      referralCode: remembered.referralCode
    });
  } else {
    await attachProvider(env.DB, account.id, provider, profile.providerId, profile.avatarUrl);
    account = await findAccountById(env.DB, account.id);
  }
  if (!account) throw redirect(303, '/login?error=account_failed');

  const token = await createSession(env.DB, account.id, { ua: undefined });
  cookies.set('gs_session', token, { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 60 * 60 * 24 * 30 });
  throw redirect(303, remembered.redirectTo || '/app');
};
