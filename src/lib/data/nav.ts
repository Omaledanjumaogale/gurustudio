import { STUDIOS } from '$lib/data/studios';
import type { StudioSlug } from '$lib/types';

export interface NavItem {
  label: string;
  href: string;
  glyph: string;
  description?: string;
}

export const WORKSPACE_NAV: NavItem[] = [
  { label: "Overview", href: "/app", glyph: "dashboard", description: "Today in the studio" },
  { label: "Projects", href: "/app/projects", glyph: "projects", description: "Films, campaigns and storyboards" },
  { label: "Gallery", href: "/app/gallery", glyph: "gallery", description: "Every frame and render" },
  { label: "Queue", href: "/app/queue", glyph: "queue", description: "Live renders and checkpoints" },
  { label: "Models", href: "/app/models", glyph: "models", description: "800+ routes in one catalog" },
  { label: "MCP", href: "/app/mcp", glyph: "mcp", description: "Tools, servers and sync" }
];

export const SYSTEM_NAV: NavItem[] = [
  { label: "Billing", href: "/app/billing", glyph: "billing", description: "Plan, credits and invoices" },
  { label: "Wallet", href: "/app/wallet", glyph: "billing", description: "Referrals, earnings and payouts" },
  { label: "Settings", href: "/app/settings", glyph: "settings", description: "Workspace, sync and providers" },
  { label: "Admin", href: "/app/admin", glyph: "admin", description: "Usage, audit and controls" }
];

export const STUDIO_NAV = STUDIOS.map((studio) => ({
  label: studio.shortName,
  href: `/app/studio/${studio.slug}`,
  glyph: studio.slug,
  accent: studio.accent,
  description: studio.pitch
}));

export const ALL_NAV = [...WORKSPACE_NAV, ...SYSTEM_NAV, ...STUDIO_NAV];

export function studioBySlug(slug: string): StudioSlug | null {
  return STUDIOS.find((studio) => studio.slug === slug)?.slug ?? null;
}
