import { describe, expect, it } from 'vitest';
import { planStoryboard } from '$lib/engine/planner';
import { chooseShortLayout, planShortLayouts } from '$lib/engine/layout';
import { buildMomentClips, parseYouTubeId, toSrt, toVtt, captionText } from '$lib/engine/shorts';
import { MODEL_CATALOG, MODEL_COUNT, MODEL_ROUTE_TOTAL, expandRoutes } from '$lib/data/models';
import { canDownload, canGenerate, estimateCredits } from '$lib/data/plans';
import type { YouTubeMeta } from '$lib/engine/shorts';
import type { Usage } from '$lib/types';

const meta: YouTubeMeta = {
  title: 'A long conversation about craft', author: 'Studio', thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  videoId: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 720
};

const usage: Usage = {
  plan: 'trial', weeklyCredits: 0, creditsUsed: 0, dailyCap: 3, dailyOutputs: 0,
  trialCap: 3, trialUsed: 0, renewsAt: Date.UTC(2026, 11, 7)
};

describe('planner', () => {
  it('returns a deterministic storyboard with the requested shots', () => {
    const a = planStoryboard('A perfume campaign at dusk in Lagos', 'marketing', 6);
    const b = planStoryboard('A perfume campaign at dusk in Lagos', 'marketing', 6);
    expect(a).toEqual(b);
    expect(a.shots).toHaveLength(6);
    expect(a.shots[0].index).toBe(1);
    expect(a.estimatedCredits).toBeGreaterThan(0);
    expect(a.characters.length).toBeGreaterThan(0);
    expect(a.title.length).toBeGreaterThan(2);
  });

  it('clamps the shot count', () => {
    expect(planStoryboard('A quiet documentary in the city', 'cinema', 99).shots).toHaveLength(30);
    expect(planStoryboard('A quiet documentary in the city', 'cinema', 0).shots).toHaveLength(1);
  });
});

describe('shorts layouts', () => {
  it('stacks two speakers and keeps captions on the seam', () => {
    const layout = chooseShortLayout({ id: 'a', start: 0, end: 30, speakers: 2, facesDetected: 2, framing: 'medium', captionText: 'hello' });
    expect(layout.type).toBe('stack');
    expect(layout.captionY).toBeGreaterThan(40);
  });

  it('face-tracks a single speaker instead of shrinking the wide shot', () => {
    const layout = chooseShortLayout({ id: 'b', start: 0, end: 30, speakers: 1, facesDetected: 1, framing: 'wide', captionText: 'hello' });
    expect(layout.type).toBe('face-track');
  });

  it('splits presenter and product beats', () => {
    const layout = chooseShortLayout({ id: 'c', start: 0, end: 30, speakers: 1, facesDetected: 1, framing: 'medium', hasProduct: true, captionText: 'object' });
    expect(layout.type).toBe('split');
  });

  it('plans a layout for every scene', () => {
    expect(planShortLayouts([
      { id: '1', start: 0, end: 10, speakers: 2, facesDetected: 2, framing: 'wide', captionText: '' },
      { id: '2', start: 10, end: 20, speakers: 1, facesDetected: 1, framing: 'close', captionText: '' }
    ])).toHaveLength(2);
  });
});

describe('youtube parsing and clips', () => {
  it('parses every common YouTube link shape', () => {
    expect(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=4')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://www.youtube.com/live/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://vimeo.com/123')).toBeNull();
  });

  it('builds ordered, non-overlapping moments with captions', () => {
    const clips = buildMomentClips(meta, 5);
    expect(clips).toHaveLength(5);
    for (let index = 1; index < clips.length; index++) expect(clips[index].start).toBeGreaterThanOrEqual(clips[index - 1].end);
    expect(clips.every((clip) => clip.end > clip.start)).toBe(true);
    expect(captionText(clips[0]).length).toBeGreaterThan(4);
  });

  it('exports valid SRT and WebVTT', () => {
    const clips = buildMomentClips(meta, 2);
    const cues = clips.map((clip) => ({ start: clip.start, end: clip.end, text: captionText(clip) }));
    expect(toSrt(cues)).toContain('-->');
    expect(toSrt(cues).startsWith('1')).toBe(true);
    expect(toVtt(cues).startsWith('WEBVTT')).toBe(true);
  });
});

describe('model catalog', () => {
  it('contains the advertised inventory', () => {
    expect(MODEL_COUNT).toBe(80);
    expect(MODEL_ROUTE_TOTAL).toBe(960);
    expect(MODEL_CATALOG).toHaveLength(80);
  });

  it('expands twelve unique routes per model', () => {
    for (const model of MODEL_CATALOG.slice(0, 10)) {
      const routes = expandRoutes(model);
      expect(routes).toHaveLength(12);
      expect(new Set(routes.map((route) => route.id)).size).toBe(12);
      expect(routes.every((route) => route.credits > 0)).toBe(true);
    }
  });
});

describe('entitlements', () => {
  it('locks downloads on trial and unlocks on paid plans', () => {
    expect(canDownload({ plan: 'trial' })).toBe(false);
    expect(canDownload({ plan: 'basic' })).toBe(true);
    expect(canDownload({ plan: 'enterprise' })).toBe(true);
  });

  it('stops the trial after three outputs', () => {
    expect(canGenerate(usage).ok).toBe(true);
    expect(canGenerate({ ...usage, trialUsed: 3 }).ok).toBe(false);
  });

  it('meters by credits only — no daily cap', () => {
    // Generation stays open on a paid plan; the credits wallet is the only meter.
    expect(canGenerate({ ...usage, plan: 'basic', dailyOutputs: 3, weeklyCredits: 5000, creditsUsed: 100 }).ok).toBe(true);
    expect(canGenerate({ ...usage, plan: 'basic', dailyOutputs: 999, weeklyCredits: 5000, creditsUsed: 100 }).ok).toBe(true);
    expect(canGenerate({ ...usage, plan: 'basic', weeklyCredits: 5000, creditsUsed: 5000 }).ok).toBe(false);
  });

  it('prices higher resolution and longer duration', () => {
    const base = estimateCredits({ baseCost: 20, duration: 5, resolution: '720p', audio: false });
    const premium = estimateCredits({ baseCost: 20, duration: 10, resolution: '4K', audio: true });
    expect(premium).toBeGreaterThan(base);
    expect(base).toBeGreaterThan(0);
  });
});
