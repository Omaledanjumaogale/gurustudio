import type { StudioSlug } from '$lib/types';

export interface ModelBinding {
  /** Worker-side model identifier (Workers AI or a called-out REST model). */
  id: string;
  provider: 'workers-ai' | 'remote';
  /** True when the model accepts width/height conditioning. */
  sized: boolean;
  supports: Array<'text' | 'image' | 'speech'>;
}

export interface RouteCandidate {
  id: string;
  model: string;
  modelLabel: string;
  studio: StudioSlug;
  mode: string;
  aspect: string;
  resolution: string;
  duration: number;
}

/**
 * Families that the Worker can actually serve today. Everything else routes
 * through the procedural studio renderer and says so in the UI.
 */
export const MODEL_BINDINGS: Record<string, ModelBinding> = {
  'flux-2-klein': { id: '@cf/black-forest-labs/flux-2-klein-4b', provider: 'workers-ai', sized: true, supports: ['text', 'image'] },
  'flux-2-klein-pro': { id: '@cf/black-forest-labs/flux-2-klein-9b', provider: 'workers-ai', sized: true, supports: ['text', 'image'] },
  'flux-schnell': { id: '@cf/black-forest-labs/flux-1-schnell', provider: 'workers-ai', sized: false, supports: ['text'] },
  'leonardo-phoenix': { id: '@cf/leonardo/phoenix-1.0', provider: 'workers-ai', sized: false, supports: ['text'] },
  'leonardo-lucid': { id: '@cf/leonardo/lucid-origin', provider: 'workers-ai', sized: false, supports: ['text'] },
  'aura-2-en': { id: '@cf/deepgram/aura-2-en', provider: 'workers-ai', sized: false, supports: ['speech'] },
  'aura-1': { id: '@cf/deepgram/aura-1', provider: 'workers-ai', sized: false, supports: ['speech'] }
};

export const DEFAULT_IMAGE_FAMILY = 'flux-2-klein';
export const DEFAULT_SPEECH_MODEL = 'aura-2-en';

/** Maps a studio UI model id (e.g. `soul-2`) onto a servable family. */
export function handlerFor(modelId: string, studio: StudioSlug, mode: string): ModelBinding | null {
  if (MODEL_BINDINGS[modelId]) return MODEL_BINDINGS[modelId];
  const speechStudio = studio === 'voice' || studio === 'podcast';
  if (speechStudio) return MODEL_BINDINGS[DEFAULT_SPEECH_MODEL];
  const visual = studio === 'image' || studio === 'art' || (studio === 'marketing' && mode.toLowerCase().includes('static'));
  if (visual) return MODEL_BINDINGS[DEFAULT_IMAGE_FAMILY];
  return null;
}

/** Pixel dimensions for a given aspect ratio, rounded to multiples of 16. */
export function dimensionsFor(aspect: string): { width: number; height: number } {
  const [w, h] = aspect.split(':').map((value) => Number.parseFloat(value));
  const ratio = w > 0 && h > 0 ? w / h : 16 / 9;
  const longEdge = ratio >= 1 ? 1280 : 1024;
  const width = ratio >= 1 ? longEdge : Math.round(longEdge * ratio);
  const height = ratio >= 1 ? Math.round(longEdge / ratio) : longEdge;
  const snap = (value: number) => Math.max(256, Math.min(1536, Math.round(value / 16) * 16));
  return { width: snap(width), height: snap(height) };
}

export function extensionFor(contentType: string): string {
  if (contentType.includes('png')) return 'png';
  if (contentType.includes('webp')) return 'webp';
  if (contentType.includes('mpeg') || contentType.includes('mp3')) return 'mp3';
  if (contentType.includes('wav')) return 'wav';
  return 'jpg';
}

export const DATA_URL_LIMIT = 1_400_000;