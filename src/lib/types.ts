export type StudioSlug =
  | 'cinema'
  | 'shorts'
  | 'image'
  | 'art'
  | 'marketing'
  | 'vibe-motion'
  | 'lipsync'
  | 'body-swap'
  | 'clipping'
  | 'podcast'
  | 'music'
  | 'voice'
  | 'avatars'
  | 'workflows'
  | 'hyperframes'
  | 'montage';

export type OutputKind = 'image' | 'video' | 'audio' | 'text' | 'bundle';
export type RunStatus = 'draft' | 'queued' | 'rendering' | 'complete' | 'failed' | 'blocked';
export type PlanId = 'trial' | 'basic' | 'enterprise';

export interface Studio {
  slug: StudioSlug;
  name: string;
  shortName: string;
  category: string;
  description: string;
  pitch: string;
  accent: string;
  glyph: string;
  outputs: OutputKind[];
  capabilities: string[];
  modes: string[];
  models: string[];
  featured?: boolean;
  route: string;
}

export interface ModelRoute {
  id: string;
  modelId: string;
  label: string;
  mode: string;
  aspect: string;
  resolution: string;
  duration: number | null;
  audio: boolean;
  credits: number;
}

export interface Model {
  id: string;
  name: string;
  family: string;
  provider: string;
  license: string;
  modalities: Array<"text" | "image" | "video" | "audio" | "voice" | "editing">;
  studios: StudioSlug[];
  modes: string[];
  aspects: string[];
  resolutions: string[];
  durations: number[];
  audio: boolean;
  speed: "turbo" | "balanced" | "quality";
  cost: number;
  open: boolean;
  description: string;
  routeCount: number;
  badge?: string;
}

export interface RunSettings {
  aspect: string;
  resolution: string;
  duration: number;
  mode: string;
  audio: boolean;
  seed: number;
  creativity: number;
  camera?: string;
  lens?: string;
  aperture?: string;
  voice?: string;
  language?: string;
  captions?: boolean;
  bpm?: number;
  key?: string;
}

export interface RunMedia {
  id: string;
  url: string;
  r2Url?: string | null;
  model: string;
  engine: 'workers-ai' | 'remote' | 'local';
  contentType: string;
  bytes: number;
  neurons?: number;
  durationMs?: number;
  createdAt: number;
}

export interface Run {
  id: string;
  studio: StudioSlug;
  projectId?: string;
  title: string;
  prompt: string;
  model: string;
  modelLabel: string;
  status: RunStatus;
  progress: number;
  kind: OutputKind;
  accent: string;
  seed: number;
  aspect: string;
  resolution: string;
  duration: number;
  mode: string;
  createdAt: number;
  credits: number;
  favorite: boolean;
  settings: RunSettings;
  error?: string;
  note?: string;
  projectTitle?: string;
  media?: RunMedia;
}

export interface Shot {
  id: string;
  index: number;
  title: string;
  description: string;
  camera: string;
  duration: number;
  status: "planned" | "generated";
  seed: number;
  accent: string;
}

export interface Character {
  id: string;
  name: string;
  role: string;
  description: string;
  seed: number;
  locked: boolean;
}

export interface Project {
  id: string;
  title: string;
  logline: string;
  genre: string;
  status: "development" | "storyboard" | "rendering" | "review" | "delivered";
  createdAt: number;
  updatedAt: number;
  seed: number;
  accent: string;
  studio: StudioSlug;
  shots: Shot[];
  characters: Character[];
  runIds: string[];
  coverRunId?: string;
}

export interface Clip {
  id: string;
  title: string;
  source: string;
  sourceUrl: string;
  start: number;
  end: number;
  virality: number;
  layout: "track" | "split" | "general" | "screencast" | "stack" | "face-track";
  hook: string;
  transcript: string;
  status: "planned" | "ready" | "rendered";
  speakers: number;
  accent: string;
  thumbnailSeed: number;
}

export interface ShortPlan {
  id: string;
  sourceUrl: string;
  title: string;
  author: string;
  duration: number;
  createdAt: number;
  clips: Clip[];
}

export interface Voice {
  id: string;
  name: string;
  engine: string;
  language: string;
  description: string;
  seed: number;
  samples: number;
  cloned: boolean;
  favorite: boolean;
  accent: string;
}

export interface AvatarSet {
  id: string;
  name: string;
  createdAt: number;
  angleCount: number;
  sourceName: string;
  accent: string;
  seed: number;
  status: "draft" | "ready";
}

export interface MusicTrack {
  id: string;
  title: string;
  prompt: string;
  genre: string;
  mood: string;
  duration: number;
  bpm: number;
  seed: number;
  accent: string;
  createdAt: number;
}

export interface QueueJob {
  id: string;
  runId: string;
  title: string;
  studio: StudioSlug;
  progress: number;
  status: "waiting" | "running" | "done" | "failed";
  startedAt: number;
  eta: string;
}

export interface Usage {
  plan: PlanId;
  weeklyCredits: number;
  creditsUsed: number;
  dailyOutputs: number;
  dailyCap: number;
  trialUsed: number;
  trialCap: number;
  renewsAt: number;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  handle: string;
  role: string;
  avatarSeed: number;
  plan: PlanId;
  joinedAt: number;
  onboarded: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  syncCode: string;
  cloudSync: boolean;
  convexUrl: string;
  timezone: string;
}

export interface ProviderConfig {
  id: string;
  name: string;
  kind: "llm" | "image" | "video" | "audio" | "voice" | "mcp" | "storage";
  configured: boolean;
  baseUrl: string;
  note: string;
}

export interface McpServer {
  id: string;
  name: string;
  url: string;
  transport: "http" | "stdio" | "sse";
  status: "connected" | "disconnected" | "error";
  tools: number;
  scope: string;
}

export interface Activity {
  id: string;
  kind: "render" | "plan" | "publish" | "sync" | "system";
  title: string;
  detail: string;
  at: number;
}

export interface StudioStateSnapshot {
  version: number;
  profile: Profile;
  workspace: Workspace;
  usage: Usage;
  projects: Project[];
  runs: Run[];
  clips: Clip[];
  voices: Voice[];
  avatarSets: AvatarSet[];
  tracks: MusicTrack[];
  queue: QueueJob[];
  activities: Activity[];
  mcpServers: McpServer[];
  savedAt: number;
}

export interface StoryboardPlan {
  title: string;
  logline: string;
  genre: string;
  characters: Character[];
  shots: Shot[];
  directorNotes: string;
  estimatedCredits: number;
  accent: string;
  seed: number;
}