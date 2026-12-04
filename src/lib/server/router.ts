/**
 * The routing agent. Reads the brief, scores its complexity, and picks the
 * model tier that meets the bar — never paying premium neurons for a poster
 * sketch, never under-serving a hero frame.
 */

export interface RouteDecision {
  family: string;
  label: string;
  complexity: number;
  reason: string;
  estimatedNeurons: number;
}

interface Tier {
  family: string;
  label: string;
  threshold: number;
  neurons: number;
  strengths: string;
}

const TIERS: Tier[] = [
  { family: 'flux-schnell', label: 'FLUX 1 Schnell', threshold: 0.35, neurons: 173, strengths: 'fast drafts, thumbnails, quick iterations' },
  { family: 'flux-2-klein', label: 'FLUX 2 Klein 4B', threshold: 0.72, neurons: 320, strengths: 'balanced cinematic quality with exact aspect control' },
  { family: 'flux-2-klein-pro', label: 'FLUX 2 Klein 9B', threshold: 2, neurons: 540, strengths: 'maximum fidelity for hero frames and campaign art' }
];

const DETAIL_SIGNALS = [
  'cinematic', 'photorealistic', 'editorial', 'portrait', 'macro', '8k', '4k',
  'anamorphic', 'volumetric', 'rim light', 'golden hour', 'blue hour', 'shallow depth',
  'film still', 'campaign', 'brand', 'hero', 'texture', 'detailed', 'intricate',
  'close-up', 'wide shot', 'studio light', 'grade', 'moody', 'atmospheric'
];

const STYLE_SIGNALS = ['85mm', '35mm', '50mm', '24mm', '14mm', 'bokeh', 'grain', 'f/1', 'f/2', 'telephoto', 'anamorphic'];

/**
 * Scores a brief from 0 (one-word sketch) to 1 (a fully art-directed frame).
 * Length, craft vocabulary and camera language all raise the bar.
 */
export function scoreBrief(prompt: string, studio = ''): number {
  const text = prompt.toLowerCase();
  let score = 0.08 + Math.min(0.34, text.length / 900); // length floor and ceiling
  const detailHits = DETAIL_SIGNALS.filter((signal) => text.includes(signal)).length;
  score += Math.min(0.36, detailHits * 0.05);
  const styleHits = STYLE_SIGNALS.filter((signal) => text.includes(signal)).length;
  score += Math.min(0.14, styleHits * 0.05);
  if (text.includes('!') || text.split(/[,;.]/).length > 4) score += 0.05; // multi-clause direction
  if (['art', 'marketing', 'cinema'].includes(studio)) score += 0.05; // hero-output studios
  return Math.min(1, Number(score.toFixed(3)));
}

/**
 * Picks the tier whose threshold the complexity clears, preferring the
 * cheapest tier that still meets the brief.
 */
export function routeImageModel(prompt: string, studio = ''): RouteDecision {
  const complexity = scoreBrief(prompt, studio);
  const tier = TIERS.find((candidate) => complexity < candidate.threshold) ?? TIERS[TIERS.length - 1];
  const reason = complexity < TIERS[0].threshold
    ? `Light brief (complexity ${complexity}) — the fast tier renders in seconds at a fraction of the neuron cost.`
    : complexity < TIERS[1].threshold
      ? `Moderate brief (complexity ${complexity}) — the balanced tier gives ${tier.strengths}.`
      : `Art-directed brief (complexity ${complexity}) — the premium tier maximises detail fidelity.`;
  return { family: tier.family, label: tier.label, complexity, reason, estimatedNeurons: tier.neurons };
}
