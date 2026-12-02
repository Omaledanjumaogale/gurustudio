import type { StudioStateSnapshot } from '$lib/types';

/**
 * A brand-new account starts with an empty studio. Catalogue, plans and the
 * marketing showcase are real, but nothing here pretends to be a user project.
 */
export function freshState(): StudioStateSnapshot {
  const now = Date.now();
  return {
    version: 1,
    profile: {
      id: '',
      name: '',
      email: '',
      handle: '',
      role: 'Director',
      avatarSeed: Math.floor(Math.random() * 9000) + 1000,
      plan: 'trial',
      joinedAt: now,
      onboarded: false
    },
    workspace: {
      id: '',
      name: 'My studio',
      slug: 'my-studio',
      syncCode: '',
      cloudSync: false,
      convexUrl: '',
      timezone: 'Africa/Lagos'
    },
    usage: {
      plan: 'trial',
      weeklyCredits: 0,
      creditsUsed: 0,
      dailyOutputs: 0,
      dailyCap: 3,
      trialUsed: 0,
      trialCap: 3,
      renewsAt: now + 7 * 24 * 60 * 60 * 1000
    },
    projects: [],
    runs: [],
    clips: [],
    voices: [],
    avatarSets: [],
    tracks: [],
    queue: [],
    activities: [],
    mcpServers: [
      {
        id: 'mcp_guru',
        name: 'GuruStudio MCP',
        url: '/api/mcp',
        transport: 'http',
        status: 'connected',
        tools: 5,
        scope: 'Catalogue, planning, quotes, generation'
      }
    ],
    savedAt: now
  };
}
