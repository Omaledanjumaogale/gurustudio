import type { PlanId, Usage } from '$lib/types';

export interface Plan {
  id: PlanId;
  name: string;
  price: number;
  interval: string;
  credits: number;
  dailyCap: number;
  downloads: boolean;
  commercial: boolean;
  seats: string;
  description: string;
  features: string[];
  cta: string;
}

export const PLANS: Plan[] = [
  {
    id: "trial", name: "Free trial", price: 0, interval: "once", credits: 0, dailyCap: 3, downloads: false, commercial: false,
    seats: "1 seat", description: "Try any studio with three finished outputs. Watch, listen and explore before you subscribe.",
    features: ["3 outputs across any studio", "Full-quality previews", "No watermark on previews", "Download unlocks on a paid plan", "Local-first project library"],
    cta: "Start free"
  },
  {
    id: "basic", name: "Studio", price: 5000, interval: "week", credits: 5000, dailyCap: 3, downloads: true, commercial: true,
    seats: "1 seat · 3 devices", description: "The full studio for independent directors and small teams. Flat weekly rate, no surprise credit packs.",
    features: ["5,000 studio credits every week", "Up to 3 outputs per day", "Downloads and commercial rights", "All 14 studios and 800+ routes", "Cloud sync across web, desktop and mobile", "Free TTS, captions and auto-edit"],
    cta: "Start Studio"
  },
  {
    id: "enterprise", name: "Enterprise", price: 20000, interval: "week", credits: 20000, dailyCap: 20, downloads: true, commercial: true,
    seats: "5 seats · unlimited devices", description: "For studios, agencies and brands producing every day with shared workspaces and priority routing.",
    features: ["20,000 studio credits every week", "4–20 outputs per day", "Priority model routing and queue", "Shared team workspace and brand kits", "MCP + REST automation", "Audit log, SSO-ready access model", "Dedicated support and onboarding"],
    cta: "Talk to us"
  }
];

export const PLAN_MAP: Record<PlanId, Plan> = Object.fromEntries(PLANS.map((plan) => [plan.id, plan])) as Record<PlanId, Plan>;

export function planFor(id: PlanId): Plan {
  return PLAN_MAP[id];
}

export function canDownload(usage: Pick<Usage, "plan">): boolean {
  return planFor(usage.plan).downloads;
}

export function canGenerate(usage: Pick<Usage, "plan" | "dailyOutputs" | "dailyCap" | "trialUsed" | "trialCap" | "creditsUsed" | "weeklyCredits">): { ok: boolean; reason?: string } {
  if (usage.plan === "trial" && usage.trialUsed >= usage.trialCap) {
    return { ok: false, reason: "Your three free outputs are used. Choose a plan to keep directing." };
  }
  if (usage.dailyOutputs >= usage.dailyCap) {
    return { ok: false, reason: `You have reached today’s ${usage.dailyCap}-output limit. It resets at midnight.` };
  }
  if (usage.weeklyCredits > 0 && usage.creditsUsed >= usage.weeklyCredits) {
    return { ok: false, reason: "This week’s studio credits are spent. They renew every Monday." };
  }
  return { ok: true };
}

export function estimateCredits(input: { baseCost: number; duration: number; resolution: string; audio: boolean; batch?: number }): number {
  const durationFactor = Math.max(0.6, input.duration / 5);
  const resolutionFactor = input.resolution.includes("4K") ? 1.8 : input.resolution.includes("1080") ? 1.25 : 1;
  const audioFactor = input.audio ? 1.15 : 1;
  const batch = input.batch ?? 1;
  return Math.max(1, Math.round(input.baseCost * durationFactor * resolutionFactor * audioFactor * batch));
}

export function remainingCredits(usage: Usage): number {
  return Math.max(0, usage.weeklyCredits - usage.creditsUsed);
}

export function usagePercent(usage: Usage): number {
  if (usage.weeklyCredits === 0) return 0;
  return Math.min(100, Math.round((usage.creditsUsed / usage.weeklyCredits) * 100));
}
