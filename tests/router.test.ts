import { describe, it, expect } from 'vitest';
import { scoreBrief, routeImageModel } from '../src/lib/server/router';

describe('routing agent', () => {
  it('scores a one-line sketch far below an art-directed brief', () => {
    const sketch = scoreBrief('a dog');
    const directed = scoreBrief('Cinematic film still, editorial portrait at blue hour, 85mm macro, volumetric rim light, shallow depth of field, moody atmospheric grade', 'cinema');
    expect(sketch).toBeLessThan(0.35);
    expect(directed).toBeGreaterThan(0.72);
    expect(directed).toBeLessThanOrEqual(1);
  });

  it('routes light briefs to the fast tier and hero briefs to the premium tier', () => {
    const fast = routeImageModel('a dog', 'image');
    expect(fast.family).toBe('flux-schnell');
    expect(fast.reason).toMatch(/fast tier/i);

    const premium = routeImageModel(
      'Cinematic anamorphic film still, editorial hero portrait at golden hour, 85mm bokeh, volumetric rim light, shallow depth of field, intricate texture, moody atmospheric campaign grade',
      'cinema'
    );
    expect(premium.family).toBe('flux-2-klein-pro');
  });

  it('never regresses on cost: a moderate brief stays below the premium tier', () => {
    const moderate = routeImageModel('Portrait of a singer, warm stage light, 50mm', 'lipsync');
    expect(['flux-schnell', 'flux-2-klein']).toContain(moderate.family);
    expect(moderate.complexity).toBeGreaterThan(0);
    expect(moderate.estimatedNeurons).toBeGreaterThan(0);
  });

  it('studio tier nudges hero-output studios upward', () => {
    const plain = scoreBrief('portrait of a woman');
    const hero = scoreBrief('portrait of a woman', 'marketing');
    expect(hero).toBeGreaterThanOrEqual(plain);
  });
});
