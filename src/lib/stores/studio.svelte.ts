import { browser } from '$app/environment';
import { freshState } from '$lib/data/seed';
import { getDefaultModel, getModel, modelLabel } from '$lib/data/models';
import { canDownload, canGenerate, estimateCredits, planFor } from '$lib/data/plans';
import { titleFromPrompt } from '$lib/engine/planner';
import type {
  Activity, AvatarSet, Clip, McpServer, MusicTrack, PlanId, Profile, Project, QueueJob, Run,
  RunSettings, StudioSlug, StudioStateSnapshot, Usage, Voice, Workspace
} from '$lib/types';
import { hashString, uid } from '$lib/utils/random';
import { seedFrom } from '$lib/utils/random';

import type { Account } from '$lib/auth/account';

const STORAGE_KEY = "gurustudio.workspace.v2";

export interface GenerateInput {
  studio: StudioSlug;
  prompt: string;
  model?: string;
  mode?: string;
  aspect?: string;
  resolution?: string;
  duration?: number;
  audio?: boolean;
  projectId?: string;
  title?: string;
  voice?: string;
  bpm?: number;
  seed?: number;
}

export interface Toast {
  id: string;
  message: string;
  tone: "info" | "success" | "error";
}

export type CloudStatus = "off" | "connecting" | "live" | "error";

function initial(): StudioStateSnapshot {
  return freshState();
}

/** Studios whose primary output the server can really generate today. */
const AI_STUDIOS: ReadonlySet<string> = new Set(["image", "art", "voice", "podcast", "cinema", "marketing", "shorts", "vibe-motion", "lipsync", "body-swap", "avatars"]);

const base = initial();

class StudioStore {
  profile = $state<Profile>(base.profile);
  workspace = $state<Workspace>(base.workspace);
  usage = $state<Usage>(base.usage);
  projects = $state<Project[]>(base.projects);
  runs = $state<Run[]>(base.runs);
  clips = $state<Clip[]>(base.clips);
  voices = $state<Voice[]>(base.voices);
  avatarSets = $state<AvatarSet[]>(base.avatarSets);
  tracks = $state<MusicTrack[]>(base.tracks);
  queue = $state<QueueJob[]>(base.queue);
  activities = $state<Activity[]>(base.activities);
  mcpServers = $state<McpServer[]>(base.mcpServers);
  ready = $state(false);
  toasts = $state<Toast[]>([]);
  upgradeOpen = $state(false);
  commandOpen = $state(false);
  cloudStatus = $state<CloudStatus>("off");
  cloudError = $state("");

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private progressTimers = new Map<string, ReturnType<typeof setInterval>>();
  private lastSyncedAt = 0;
private activeAccountId = '';

private storageKey(): string {
return this.activeAccountId ? `${STORAGE_KEY}.${this.activeAccountId}` : STORAGE_KEY;
}

/** Binds the local-first workspace to the authenticated E-WIN account. */
bindAccount(account: Account): void {
if (!browser) return;
if (this.activeAccountId === account.id && this.ready) return;
for (const timer of this.progressTimers.values()) clearInterval(timer);
this.progressTimers.clear();
this.activeAccountId = account.id;
this.ready = false;
let snapshot = freshState();
try {
const raw = localStorage.getItem(this.storageKey());
if (raw) {
const parsed = JSON.parse(raw) as StudioStateSnapshot;
if (parsed && parsed.version === 1 && parsed.profile && parsed.runs) snapshot = parsed;
}
} catch {
// A corrupt local snapshot is replaced by a clean studio.
}
this.apply(snapshot);
this.profile = {
...this.profile,
id: account.id,
name: account.name,
email: account.email,
handle: account.handle ?? '',
role: account.role === 'superadmin' ? 'Founder / Super admin' : 'Member',
plan: account.plan,
joinedAt: account.createdAt,
onboarded: account.onboardingSeen
};
this.workspace = {
...this.workspace,
id: this.workspace.id || `wsp_${account.id.slice(0, 8)}`,
name: this.workspace.name || `${account.name.split(' ')[0]}'s studio`,
slug: this.workspace.slug || (account.handle ?? account.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)),
syncCode: account.ewinId,
// The production Convex deployment is the default target; a user override
// in Settings still wins when present.
convexUrl: this.workspace.convexUrl || 'https://bold-heron-387.eu-west-1.convex.cloud'
};
this.usage = {
...this.usage,
plan: account.plan,
weeklyCredits: planFor(account.plan).credits,
dailyCap: planFor(account.plan).dailyCap,
trialCap: 3
};
this.ready = true;
this.persist();
// Real-time cloud sync connects automatically: local (mock) data stays
// authoritative until a cloud snapshot is newer, then it takes over.
if (!this.workspace.cloudSync) void this.connectCloud().catch(() => undefined);
}

  hydrate(): void {
    if (!browser || this.ready || !this.activeAccountId) return;
    try {
      const raw = localStorage.getItem(this.storageKey());
      if (raw) {
        const parsed = JSON.parse(raw) as StudioStateSnapshot;
        if (parsed && parsed.version === 1 && parsed.profile && parsed.runs) this.apply(parsed);
      }
    } catch {
      // A corrupt local snapshot falls back to the seeded workspace.
    }
    this.ready = true;
    if (this.workspace.cloudSync && this.workspace.convexUrl) void this.connectCloud();
  }

  snapshot(): StudioStateSnapshot {
    return {
      version: 1,
      profile: JSON.parse(JSON.stringify(this.profile)) as Profile,
      workspace: JSON.parse(JSON.stringify(this.workspace)) as Workspace,
      usage: JSON.parse(JSON.stringify(this.usage)) as Usage,
      projects: JSON.parse(JSON.stringify(this.projects)) as Project[],
      runs: JSON.parse(JSON.stringify(this.runs)) as Run[],
      clips: JSON.parse(JSON.stringify(this.clips)) as Clip[],
      voices: JSON.parse(JSON.stringify(this.voices)) as Voice[],
      avatarSets: JSON.parse(JSON.stringify(this.avatarSets)) as AvatarSet[],
      tracks: JSON.parse(JSON.stringify(this.tracks)) as MusicTrack[],
      queue: JSON.parse(JSON.stringify(this.queue)) as QueueJob[],
      activities: JSON.parse(JSON.stringify(this.activities)) as Activity[],
      mcpServers: JSON.parse(JSON.stringify(this.mcpServers)) as McpServer[],
      savedAt: Date.now()
    };
  }

  apply(snapshot: StudioStateSnapshot): void {
    if (snapshot.profile) this.profile = snapshot.profile;
    if (snapshot.workspace) this.workspace = snapshot.workspace;
    if (snapshot.usage) this.usage = snapshot.usage;
    if (snapshot.projects) this.projects = snapshot.projects;
    // An empty run list falls back to the seeded studio samples so a workspace
    // is never a bare shell; deletions persist once real runs exist.
    if (snapshot.runs && snapshot.runs.length) this.runs = snapshot.runs;
    if (snapshot.clips) this.clips = snapshot.clips;
    if (snapshot.voices) this.voices = snapshot.voices;
    if (snapshot.avatarSets) this.avatarSets = snapshot.avatarSets;
    if (snapshot.tracks) this.tracks = snapshot.tracks;
    if (snapshot.queue) this.queue = snapshot.queue;
    if (snapshot.activities) this.activities = snapshot.activities;
    if (snapshot.mcpServers) this.mcpServers = snapshot.mcpServers;
    this.lastSyncedAt = snapshot.savedAt || 0;
  }

  persist(): void {
    if (!browser) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(this.storageKey(), JSON.stringify(this.snapshot()));
      } catch {
        // Storage can be unavailable in private mode. The session keeps working.
      }
      if (this.cloudStatus === "live") {
        void import("$lib/sync/cloud").then(({ pushCloud }) => pushCloud(this)).catch((error) => {
          this.cloudError = error instanceof Error ? error.message : "Cloud sync failed.";
        });
      }
    }, 240);
  }

  toast(message: string, tone: Toast["tone"] = "info"): void {
    const id = uid("toast");
    this.toasts = [...this.toasts, { id, message, tone }];
    if (browser) {
      setTimeout(() => {
        this.toasts = this.toasts.filter((toast) => toast.id !== id);
      }, 3600);
    }
  }

  dismissToast(id: string): void {
    this.toasts = this.toasts.filter((toast) => toast.id !== id);
  }

  activity(kind: Activity["kind"], title: string, detail: string): void {
    this.activities = [{ id: uid("act"), kind, title, detail, at: Date.now() }, ...this.activities].slice(0, 60);
  }

  outputKind(studio: StudioSlug, mode = ""): Run["kind"] {
    if (studio === "music" || studio === "voice" || studio === "podcast") return "audio";
    if (studio === "image" || studio === "art") return "image";
    if (studio === "avatars") return "bundle";
    if (studio === "workflows") return "text";
    if (studio === "marketing" && mode.toLowerCase().includes("static")) return "image";
    return "video";
  }

  quote(input: GenerateInput): { credits: number; modelLabel: string; kind: Run["kind"] } {
    const model = (input.model ? getModel(input.model) : undefined) ?? getDefaultModel(input.studio);
    const credits = estimateCredits({
      baseCost: model.cost,
      duration: input.duration && input.duration > 0 ? input.duration : 5,
      resolution: input.resolution ?? model.resolutions[0] ?? "1080p",
      audio: input.audio ?? model.audio
    });
    return { credits, modelLabel: model.name, kind: this.outputKind(input.studio, input.mode ?? model.modes[0]) };
  }

  createRun(input: GenerateInput, options: { simulate?: boolean } = {}): Run | null {
    const prompt = input.prompt.trim();
    if (!prompt) {
      this.toast("Give the director a brief first.", "error");
      return null;
    }
    const gate = canGenerate(this.usage);
    if (!gate.ok) {
      this.upgradeOpen = true;
      this.toast(gate.reason ?? "This run is not available on your plan.", "error");
      return null;
    }
    const model = (input.model ? getModel(input.model) : undefined) ?? getDefaultModel(input.studio);
    const mode = input.mode ?? model.modes[0] ?? "Text to video";
    const aspect = input.aspect ?? model.aspects[0] ?? "16:9";
    const resolution = input.resolution ?? model.resolutions[0] ?? "1080p";
    const duration = input.duration ?? model.durations[1] ?? model.durations[0] ?? 5;
    const audio = input.audio ?? model.audio;
    const quote = this.quote({ ...input, model: model.id, mode, aspect, resolution, duration, audio });
    const seed = input.seed ?? seedFrom(prompt + Date.now().toString(36));
    const title = input.title?.trim() || titleFromPrompt(prompt, "Untitled frame");
    const settings: RunSettings = {
      aspect, resolution, duration, mode, audio, seed, creativity: 62,
      camera: mode.toLowerCase().includes("image") ? undefined : "35mm · slow dolly in",
      lens: "35mm", aperture: "f/2.0", voice: input.voice, language: "English",
      captions: true, bpm: input.bpm ?? 76, key: "A minor"
    };
    const run: Run = {
      id: uid("run"), studio: input.studio, projectId: input.projectId, title, prompt,
      model: model.id, modelLabel: input.model === "auto" ? "Auto agent" : model.name, status: "queued", progress: 0, kind: quote.kind,
      accent: model.studios.includes(input.studio) ? model.cost > 150 ? "#ff8caa" : "#d7ff48" : "#8ac7ff",
      seed, aspect, resolution, duration, mode, createdAt: Date.now(), credits: quote.credits,
      favorite: false, settings, projectTitle: this.projects.find((project) => project.id === input.projectId)?.title
    };
    this.runs = [run, ...this.runs];
    this.usage = {
      ...this.usage,
      plan: this.usage.plan,
      dailyOutputs: this.usage.dailyOutputs + 1,
      // Credit debits happen on the server after a successful render — the
      // client only tracks the trial's three free outputs locally.
      trialUsed: this.usage.plan === "trial" ? Math.min(this.usage.trialCap, this.usage.trialUsed + 1) : this.usage.trialUsed
    };
    const job: QueueJob = {
      id: uid("job"), runId: run.id, title: `${run.title}${input.studio === "cinema" ? " — Film" : ""}`,
      studio: input.studio, progress: 0, status: "waiting", startedAt: Date.now(), eta: `${Math.max(18, duration * 7)}s`
    };
    this.queue = [job, ...this.queue];
    if (input.projectId) {
      this.projects = this.projects.map((project) => project.id === input.projectId
        ? { ...project, runIds: [run.id, ...project.runIds], updatedAt: Date.now(), status: project.status === "development" ? "storyboard" : project.status }
        : project);
    }
    this.activity("render", `${run.title} queued`, `${model.name} · ${resolution} · ${duration}s · ${quote.credits} credits`);
    this.persist();
    if (options.simulate !== false) {
      // Studios with a live Workers AI provider go straight to real generation;
      // everything else follows the local simulation pipeline.
      if (AI_STUDIOS.has(input.studio)) void this.beginAiRender(run.id);
      else this.beginSimulation(run.id);
    }
    this.toast(`${run.title} is in the render queue.`, "success");
    return run;
  }

  /**
 * Real Workers AI generation. The signed media URL is persisted on the run, so
 * downloads and the gallery survive a browser cache clear.
 */
async beginAiRender(runId: string): Promise<void> {
if (!browser) return;
const run = this.runs.find((item) => item.id === runId);
if (!run) return;
this.runs = this.runs.map((item) => item.id === runId ? { ...item, status: "rendering", progress: 12 } : item);
this.queue = this.queue.map((job) => job.runId === runId ? { ...job, status: "running", progress: 12, eta: "Generating" } : job);
try {
const response = await fetch('/api/generate', {
method: 'POST',
headers: { 'content-type': 'application/json', accept: 'application/json' },
body: JSON.stringify({
prompt: run.prompt,
studio: run.studio,
model: run.model,
aspect: run.aspect,
seed: run.seed,
title: run.title
})
});
const payload = await response.json().catch(() => ({})) as {
ok?: boolean;
error?: string;
reason?: string;
routing?: { family: string; label: string; complexity: number; reason: string };
media?: { id: string; url: string; r2Url?: string | null; model: string; engine: 'workers-ai' | 'remote' | 'local'; contentType: string; bytes: number; neurons?: number; durationMs?: number; createdAt: number };
};
// A 402 is the wallet refusing the job: fail the run outright — the free
// offline preview must never bypass the credit meter.
if (response.status === 402 || payload.reason === 'insufficient-credits') {
this.runs = this.runs.map((item) => item.id === runId ? { ...item, status: "failed", note: payload.error ?? 'Not enough credits.' } : item);
this.queue = this.queue.map((job) => job.runId === runId ? { ...job, status: "failed", eta: 'Blocked' } : job);
this.toast(payload.error ?? 'Not enough credits — load the wallet to keep creating.', 'error');
this.persist();
return;
}
if (!payload.ok || !payload.media) {
this.toast(payload.error ? 'Live model unavailable — rendering the offline preview.' : 'Rendering the offline preview.', 'info');
this.beginSimulation(runId);
return;
}
const media = { ...payload.media, model: payload.routing ? payload.routing.label : run.modelLabel, createdAt: payload.media.createdAt ?? Date.now() };
this.runs = this.runs.map((item) => item.id === runId ? { ...item, status: "complete", progress: 100, media, note: payload.routing ? `Routed by the agent → ${payload.routing.label}. ${payload.routing.reason}` : item.note } : item);
this.queue = this.queue.map((job) => job.runId === runId ? { ...job, status: "done", progress: 100, eta: "Ready" } : job);
if (run.projectId) {
this.projects = this.projects.map((project) => project.id === run.projectId ? { ...project, status: "review", updatedAt: Date.now(), coverRunId: project.coverRunId ?? run.id } : project);
}
this.activity("render", `${run.title} rendered`, `${run.modelLabel} · ${run.aspect} · Workers AI`);
this.toast(`${run.title} is ready.`, "success");
this.persist();
} catch {
this.toast('Live render failed — falling back to the offline preview.', 'error');
this.beginSimulation(runId);
}
}

beginSimulation(runId: string): void {
    if (!browser) return;
    const existing = this.progressTimers.get(runId);
    if (existing) clearInterval(existing);
    const run = this.runs.find((item) => item.id === runId);
    if (!run) return;
    const started = Date.now();
    const total = Math.max(2800, Math.min(6200, run.duration * 420));
    this.runs = this.runs.map((item) => item.id === runId ? { ...item, status: "rendering", progress: 4 } : item);
    this.queue = this.queue.map((job) => job.runId === runId ? { ...job, status: "running", progress: 4 } : job);
    const timer = setInterval(() => {
      const elapsed = Date.now() - started;
      const ratio = Math.min(1, elapsed / total);
      const progress = Math.min(100, Math.round(ratio * 100));
      const current = this.runs.find((item) => item.id === runId);
      if (!current) {
        clearInterval(timer);
        this.progressTimers.delete(runId);
        return;
      }
      if (progress >= 100) {
        clearInterval(timer);
        this.progressTimers.delete(runId);
        this.completeRun(runId);
      } else {
        this.runs = this.runs.map((item) => item.id === runId ? { ...item, progress } : item);
        this.queue = this.queue.map((job) => job.runId === runId ? { ...job, progress, eta: `${Math.max(2, Math.ceil((total - elapsed) / 1000))}s` } : job);
      }
    }, 220);
    this.progressTimers.set(runId, timer);
  }

  completeRun(runId: string): void {
    const run = this.runs.find((item) => item.id === runId);
    if (!run) return;
    this.runs = this.runs.map((item) => item.id === runId ? { ...item, status: "complete", progress: 100, note: this.usage.plan === "trial" ? "Trial preview — download unlocks on a paid plan." : undefined } : item);
    this.queue = this.queue.map((job) => job.runId === runId ? { ...job, status: "done", progress: 100, eta: "Ready" } : job);
    if (run.projectId) {
      this.projects = this.projects.map((project) => project.id === run.projectId ? { ...project, status: "review", updatedAt: Date.now(), coverRunId: project.coverRunId ?? run.id } : project);
    }
    this.activity("render", `${run.title} is ready`, `${run.modelLabel} · ${run.resolution} · ${run.credits} credits · local preview`);
    this.toast(`${run.title} is ready to watch.`, "success");
    this.persist();
  }

  cancelRun(runId: string): void {
    const timer = this.progressTimers.get(runId);
    if (timer) clearInterval(timer);
    this.progressTimers.delete(runId);
    this.runs = this.runs.map((run) => run.id === runId ? { ...run, status: "failed", error: "Cancelled by director." } : run);
    this.queue = this.queue.map((job) => job.runId === runId ? { ...job, status: "failed", eta: "Cancelled" } : job);
    this.persist();
    this.toast("Run cancelled.", "info");
  }

  retryRun(runId: string): void {
    const run = this.runs.find((item) => item.id === runId);
    if (!run) return;
    const gate = canGenerate(this.usage);
    if (!gate.ok) {
      this.upgradeOpen = true;
      this.toast(gate.reason ?? "No capacity for another run.", "error");
      return;
    }
    this.runs = this.runs.map((item) => item.id === runId ? { ...item, status: "queued", progress: 0, error: undefined } : item);
    this.queue = this.queue.map((job) => job.runId === runId ? { ...job, status: "waiting", progress: 0, eta: "Queued" } : job);
    this.beginSimulation(runId);
    this.persist();
    this.toast("Run re-queued.", "success");
  }

  deleteRun(runId: string): void {
    this.cancelRun(runId);
    this.runs = this.runs.filter((run) => run.id !== runId);
    this.queue = this.queue.filter((job) => job.runId !== runId);
    this.projects = this.projects.map((project) => ({ ...project, runIds: project.runIds.filter((id) => id !== runId), coverRunId: project.coverRunId === runId ? project.runIds.find((id) => id !== runId) : project.coverRunId }));
    this.persist();
    this.toast("Output removed from the library.", "info");
  }

  toggleFavorite(runId: string): void {
    this.runs = this.runs.map((run) => run.id === runId ? { ...run, favorite: !run.favorite } : run);
    this.persist();
  }

  renameRun(runId: string, title: string): void {
    const next = title.trim();
    if (!next) return;
    this.runs = this.runs.map((run) => run.id === runId ? { ...run, title: next } : run);
    this.queue = this.queue.map((job) => job.runId === runId ? { ...job, title: next } : job);
    this.persist();
  }

  duplicateRun(runId: string): Run | null {
    const run = this.runs.find((item) => item.id === runId);
    if (!run) return null;
    return this.createRun({
      studio: run.studio, prompt: run.prompt, model: run.model, mode: run.mode, aspect: run.aspect,
      resolution: run.resolution, duration: run.duration, audio: run.settings.audio,
      projectId: run.projectId, title: `${run.title} — alt`, seed: run.seed + 13
    });
  }

  createProjectFromPlan(plan: { title: string; logline: string; genre: string; shots: Project["shots"]; characters: Project["characters"]; accent: string; seed: number }, studio: StudioSlug = "cinema"): Project {
    const project: Project = {
      id: uid("prj"), title: plan.title, logline: plan.logline, genre: plan.genre, status: "storyboard",
      createdAt: Date.now(), updatedAt: Date.now(), seed: plan.seed, accent: plan.accent, studio,
      shots: plan.shots, characters: plan.characters, runIds: [], coverRunId: undefined
    };
    this.projects = [project, ...this.projects];
    this.activity("plan", "Storyboard created", `${project.title} · ${project.shots.length} shots · character lock on`);
    this.persist();
    this.toast(`${project.title} added to projects.`, "success");
    return project;
  }

  updateProject(projectId: string, patch: Partial<Project>): void {
    this.projects = this.projects.map((project) => project.id === projectId ? { ...project, ...patch, updatedAt: Date.now() } : project);
    this.persist();
  }

  deleteProject(projectId: string): void {
    this.projects = this.projects.filter((project) => project.id !== projectId);
    this.persist();
    this.toast("Project deleted.", "info");
  }

  updateProfile(patch: Partial<Profile>): void {
    this.profile = { ...this.profile, ...patch };
    this.persist();
  }

  updateWorkspace(patch: Partial<Workspace>): void {
    this.workspace = { ...this.workspace, ...patch };
    this.persist();
  }

  setPlan(planId: PlanId): void {
    const plan = planFor(planId);
    const wasTrial = this.usage.plan === "trial";
    this.profile = { ...this.profile, plan: planId };
    this.usage = {
      ...this.usage, plan: planId, weeklyCredits: plan.credits,
      dailyCap: plan.dailyCap,
      creditsUsed: planId === "trial" ? this.usage.creditsUsed : Math.min(this.usage.creditsUsed, plan.credits),
      trialUsed: wasTrial && planId === "trial" ? this.usage.trialUsed : this.usage.trialUsed
    };
    this.activity("system", `${plan.name} activated`, planId === "trial" ? "Three previews across any studio." : `${plan.credits.toLocaleString()} credits · ${plan.dailyCap} outputs per day`);
    this.persist();
    this.toast(`${plan.name} is now your plan.`, "success");
  }

  /** Wallet top-up: credits stack on the existing balance, never reset it. */
  topUpCredits(planId: PlanId, credits: number): void {
    const plan = planFor(planId);
    this.profile = { ...this.profile, plan: planId };
    this.usage = {
      ...this.usage,
      plan: planId,
      weeklyCredits: planId === "trial" ? this.usage.weeklyCredits : this.usage.weeklyCredits + credits,
      dailyCap: Math.max(this.usage.dailyCap, plan.dailyCap),
      trialUsed: this.usage.plan === "trial" && planId !== "trial" ? this.usage.trialUsed : this.usage.trialUsed
    };
    this.activity("system", `${credits.toLocaleString()} credits loaded`, `${plan.name} pack · credits never expire`);
    this.persist();
  }

  canDownload(): boolean {
    return canDownload(this.usage);
  }

  gateDownload(): boolean {
    if (this.canDownload()) return true;
    this.upgradeOpen = true;
    this.toast("Download unlocks on Studio or Enterprise. Your preview stays available.", "info");
    return false;
  }

  setVoiceFavorite(voiceId: string): void {
    this.voices = this.voices.map((voice) => voice.id === voiceId ? { ...voice, favorite: !voice.favorite } : voice);
    this.persist();
  }

  addVoice(input: { name: string; engine?: string; language?: string; description?: string; cloned?: boolean }): Voice {
    const voice: Voice = {
      id: uid("voice"), name: input.name, engine: input.engine ?? "Chatterbox Turbo",
      language: input.language ?? "English (US)", description: input.description ?? "New studio voice.",
      seed: hashString(input.name + Date.now()), samples: input.cloned ? 1 : 0, cloned: Boolean(input.cloned),
      favorite: false, accent: "#d7ff48"
    };
    this.voices = [voice, ...this.voices];
    this.activity("system", "Voice added", `${voice.name} · ${voice.engine}`);
    this.persist();
    this.toast(`${voice.name} is ready in the voice library.`, "success");
    return voice;
  }

  addTrack(input: { title: string; prompt: string; genre: string; mood: string; duration: number; bpm: number }): MusicTrack {
    const track: MusicTrack = {
      id: uid("trk"), title: input.title, prompt: input.prompt, genre: input.genre, mood: input.mood,
      duration: input.duration, bpm: input.bpm, seed: hashString(input.prompt + Date.now()),
      accent: "#b8a1ff", createdAt: Date.now()
    };
    this.tracks = [track, ...this.tracks];
    this.activity("render", "Score composed", `${track.title} · ${track.bpm} BPM · ${track.duration}s`);
    this.persist();
    return track;
  }

  addAvatarSet(input: { name: string; sourceName: string; angleCount?: number }): AvatarSet {
    const set: AvatarSet = {
      id: uid("avt"), name: input.name, createdAt: Date.now(), angleCount: input.angleCount ?? 14,
      sourceName: input.sourceName, accent: "#ff8caa", seed: hashString(input.name + Date.now()), status: "ready"
    };
    this.avatarSets = [set, ...this.avatarSets];
    this.activity("render", "Avatar sheet built", `${set.name} · ${set.angleCount} angles · ZIP ready`);
    this.persist();
    this.toast("Avatar pack added to the library.", "success");
    return set;
  }

  addClips(clips: Clip[], plan: { sourceUrl: string; title: string; author: string; duration: number }): void {
    this.clips = [...clips, ...this.clips];
    this.activity("plan", "Shorts planned", `${plan.title} · ${clips.length} moments · auto layout`);
    this.persist();
    this.toast(`${clips.length} moments found in ${plan.title}.`, "success");
  }

  updateClip(clipId: string, patch: Partial<Clip>): void {
    this.clips = this.clips.map((clip) => clip.id === clipId ? { ...clip, ...patch } : clip);
    this.persist();
  }

  addMcpServer(input: { name: string; url: string; transport?: McpServer["transport"]; scope?: string }): McpServer {
    const server: McpServer = {
      id: uid("mcp"), name: input.name, url: input.url, transport: input.transport ?? "http",
      status: "connected", tools: 0, scope: input.scope ?? "Custom connection"
    };
    this.mcpServers = [...this.mcpServers, server];
    this.activity("sync", "MCP server connected", `${server.name} · ${server.url}`);
    this.persist();
    this.toast(`${server.name} added to MCP.`, "success");
    return server;
  }

  removeMcpServer(id: string): void {
    this.mcpServers = this.mcpServers.filter((server) => server.id !== id);
    this.persist();
  }

  async connectCloud(): Promise<void> {
    if (!browser) return;
    const url = this.workspace.convexUrl.trim();
    if (!url) {
      this.cloudStatus = "error";
      this.cloudError = "Add a Convex deployment URL first.";
      return;
    }
    this.cloudStatus = "connecting";
    this.cloudError = "";
    try {
      const { connectCloud } = await import("$lib/sync/cloud");
      await connectCloud({
        url, code: this.workspace.syncCode, onSnapshot: (remote) => {
          if (remote.savedAt > this.lastSyncedAt + 800) {
            this.apply(remote);
            this.ready = true;
            this.toast("Pulled the latest workspace from the cloud.", "success");
          }
        }, onStatus: (status, message) => {
          this.cloudStatus = status;
          this.cloudError = message ?? "";
        }
      });
      this.updateWorkspace({ cloudSync: true, convexUrl: url });
      this.cloudStatus = "live";
      this.activity("sync", "Cloud sync connected", `${this.workspace.name} · ${this.workspace.syncCode}`);
      this.toast("Workspace sync is live across your devices.", "success");
      this.persist();
    } catch (error) {
      this.cloudStatus = "error";
      this.cloudError = error instanceof Error ? error.message : "Could not reach Convex.";
      this.toast(this.cloudError, "error");
    }
  }

  disconnectCloud(): void {
    this.updateWorkspace({ cloudSync: false });
    this.cloudStatus = "off";
    void import("$lib/sync/cloud").then(({ disconnectCloud }) => disconnectCloud());
    this.toast("Cloud sync paused. Local work is untouched.", "info");
  }

  rotateSyncCode(): void {
    const code = `GS-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    this.updateWorkspace({ syncCode: code });
    this.toast("Sync code rotated. Reconnect your other devices.", "success");
  }

  resetWorkspace(): void {
    if (browser) localStorage.removeItem(this.storageKey());
    this.progressTimers.forEach((timer) => clearInterval(timer));
    this.progressTimers.clear();
    this.apply(initial());
    this.ready = true;
    this.persist();
    this.toast("Workspace cleared — you start from an empty studio.", "success");
  }
}

export const studio = new StudioStore();
