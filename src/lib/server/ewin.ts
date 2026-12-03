/**
 * E-WIN Project ecosystem integration. GuruStudio runs as a product of the
 * central platform — one identity (EWIN-XXXX-XXXX), one referral book, one
 * wallet — alongside GuruBot and the other ecosystem apps.
 */

export const EWIN_PORTAL = 'https://ewinproject.org';
export const GURUBOT = 'https://gurubot.ewinproject.org';

export interface EcosystemApp {
  slug: string;
  name: string;
  url: string;
  role: string;
}

/** Curated registry mirroring the central platform's app grid. */
export const ECOSYSTEM_APPS: EcosystemApp[] = [
  { slug: 'ewin', name: 'E-WIN Project', url: EWIN_PORTAL, role: 'Central platform — identity, wallet, referrals' },
  { slug: 'gurubot', name: 'GuruBot', url: GURUBOT, role: 'AI Workforce OS — agents, channels, automations' },
  { slug: 'gurustudio', name: 'GuruStudio', url: 'https://gurustudio.ewinproject.org', role: 'Agentic AI film, image, audio and voice studio' },
  { slug: 'guruai', name: 'GuruAI', url: 'https://guruai.ewinproject.org', role: 'Assistant surfaces' },
  { slug: 'sabify', name: 'Sabify', url: 'https://sabify.ewinproject.org', role: 'Commerce' },
  { slug: 'paycircle', name: 'PayCircle', url: 'https://paycircle.ewinproject.org', role: 'Payments' },
  { slug: 'scriptora', name: 'Scriptora', url: 'https://scriptora.ewinproject.org', role: 'Writing' },
  { slug: 'podworkx', name: 'PodWorkX', url: 'https://podworkx.ewinproject.org', role: 'Podcasting' }
];

export interface PlatformHealth {
  name: string;
  url: string;
  ok: boolean;
  status?: number;
  latencyMs: number;
  detail?: string;
}

export async function probe(url: string): Promise<PlatformHealth> {
  const started = Date.now();
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': 'GuruStudio-ECO/1.0 (+https://gurustudio.ewinproject.org)' },
      signal: AbortSignal.timeout(8000)
    });
    return { name: url, url, ok: response.ok, status: response.status, latencyMs: Date.now() - started };
  } catch (error) {
    return { name: url, url, ok: false, latencyMs: Date.now() - started, detail: error instanceof Error ? error.message : 'unreachable' };
  }
}

export interface EcosystemStatus {
  portal: PlatformHealth;
  gurubot: PlatformHealth;
  gurubotService?: { status?: string; providers?: { configured: number; total: number } };
  apps: EcosystemApp[];
  checkedAt: number;
}

/**
 * Liveness of the two pillars GuruStudio depends on, plus the GuruBot service
 * detail (its health endpoint is public JSON).
 */
export async function ecosystemStatus(portalUrl = EWIN_PORTAL, gurubotUrl = GURUBOT): Promise<EcosystemStatus> {
  const [portal, gurubot] = await Promise.all([
    probe(portalUrl),
    probe(`${gurubotUrl.replace(/\/$/, '')}/api/health`)
  ]);
  let gurubotService: EcosystemStatus['gurubotService'] | undefined;
  if (gurubot.ok) {
    try {
      const payload = await (await fetch(`${gurubotUrl.replace(/\/$/, '')}/api/health`, { signal: AbortSignal.timeout(8000) })).json() as {
        data?: { status?: string; providers?: Array<{ configured?: boolean }> };
      };
      const providers = payload.data?.providers ?? [];
      gurubotService = {
        status: payload.data?.status,
        providers: { configured: providers.filter((p) => p.configured).length, total: providers.length }
      };
    } catch {
      // Health page reachable but detail unavailable — fine.
    }
  }
  return { portal, gurubot, gurubotService, apps: ECOSYSTEM_APPS, checkedAt: Date.now() };
}
