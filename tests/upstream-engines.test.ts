import { describe, expect, it } from 'vitest';
import { applyTemplate, compToHtml, lintHyper, sampleHyper, type HyperComp } from '../src/lib/engine/hyperframes';
import {
  buildTimeline, captionAt, clipAtTime, exportSrt, parseSrt, pacingReport, type MontageClip
} from '../src/lib/engine/montage';
import { parseCapture, toBindingDraft, toCurl, toTypeScriptClient } from '../src/lib/engine/connectors';
import { generateVariants, scoreHook } from '../src/lib/engine/variants';

const baseComp: HyperComp = {
  title: 'Test', templateId: 'hook-frame', aspect: '9:16', duration: 8,
  headline: 'Stop scrolling. Watch this.', subhead: 'Proof included.',
  caption: 'Sound-off friendly caption.', cta: 'Follow for part two',
  brand: 'GuruStudio', accent: '#b7f04a', bg: '/renders/still-1.png',
  animation: 'rise', captionStyle: 'lower', showBrand: true
};

describe('hyperframes engine', () => {
  it('staggers entrances over time', () => {
    const early = sampleHyper(baseComp, 0);
    const late = sampleHyper(baseComp, 8);
    expect(early.headline.alpha).toBeLessThan(0.3);
    expect(late.headline.alpha).toBe(1);
    expect(late.cta.alpha).toBe(1);
    expect(early.progress).toBe(0);
    expect(late.progress).toBe(1);
  });

  it('applies templates and exports timed HTML layers', () => {
    const comp = applyTemplate(baseComp, 'quote-card');
    expect(comp.templateId).toBe('quote-card');
    expect(comp.captionStyle).toBe('center');
    const html = compToHtml(comp);
    expect(html).toContain('data-composition-id="quote-card"');
    expect(html).toContain('data-track-index="2"');
    expect(html).toContain('data-duration="8.00"');
  });

  it('lints weak compositions', () => {
    const warnings = lintHyper({ ...baseComp, headline: '', caption: '', cta: '', duration: 1 });
    expect(warnings.length).toBeGreaterThanOrEqual(3);
    expect(lintHyper(baseComp)).toEqual([]);
  });
});

const clip = (over: Partial<MontageClip>): MontageClip => ({
  id: 'c1', source: 'url', url: 'https://cdn.example.com/a.mp4', poster: '',
  title: 'A', start: 0, end: 5, caption: 'First line', transition: 'fade', ...over
});

describe('montage engine', () => {
  it('parses SRT and round-trips it', () => {
    const cues = parseSrt('1\n00:00:01,500 --> 00:00:04,000\nHello world\n\n2\n00:00:05,000 --> 00:00:06,250\nSecond line');
    expect(cues).toHaveLength(2);
    expect(cues[0].start).toBeCloseTo(1.5);
    expect(exportSrt(cues)).toContain('00:00:01,500 --> 00:00:04,000');
  });

  it('samples clips and captions on the timeline', () => {
    const timeline = buildTimeline([clip({}), clip({ id: 'c2', start: 10, end: 16, caption: 'Later' })]);
    expect(timeline[1].offsetStart).toBe(5);
    const mid = clipAtTime(timeline, 6);
    expect(mid?.clip.id).toBe('c2');
    expect(mid?.localT).toBeCloseTo(1);
    expect(captionAt([], timeline[0], 1)).toBe('First line');
    expect(captionAt([{ start: 0, end: 2, text: 'SRT wins' }], timeline[0], 1)).toBe('SRT wins');
  });

  it('flags pacing problems', () => {
    const warnings = pacingReport([clip({ start: 0, end: 0.4, caption: '' })], []);
    expect(warnings.some((w) => w.includes('flash frame'))).toBe(true);
  });
});

describe('connector lab engine', () => {
  it('parses HAR captures with auth detection', () => {
    const har = {
      log: {
        entries: [{
          request: {
            method: 'POST',
            url: 'https://api.example.com/v1/images?size=1024',
            headers: [{ name: 'Authorization', value: 'Bearer SECRET' }]
          }
        }]
      }
    };
    const endpoints = parseCapture(har);
    expect(endpoints).toHaveLength(1);
    expect(endpoints[0].method).toBe('POST');
    expect(endpoints[0].authHeader).toBe('Authorization');
    expect(endpoints[0].queryParams).toContain('size');
  });

  it('parses OpenAPI and never embeds secrets in generated code', () => {
    const spec = {
      openapi: '3.0.0',
      servers: [{ url: 'https://api.acme.test' }],
      paths: { '/v1/render': { post: { summary: 'Render a video', parameters: [{ name: 'wait', in: 'query' }] } } }
    };
    const endpoints = parseCapture(spec);
    expect(endpoints).toHaveLength(1);
    expect(endpoints[0].url).toBe('https://api.acme.test/v1/render');
    const client = toTypeScriptClient(endpoints);
    expect(client).toContain('CONNECTOR_API_KEY');
    expect(client).not.toContain('SECRET');
    const binding = toBindingDraft(endpoints[0]);
    expect(binding.provider).toBe('remote');
    expect(binding.auth.env).toBe('CONNECTOR_API_KEY');
    expect(toCurl(endpoints[0])).toContain('$CONNECTOR_API_KEY');
  });
});

describe('variant lab engine', () => {
  it('generates the requested count, scored and sorted', () => {
    const variants = generateVariants('filming vertical shorts', 25, ['hot-take', 'myth']);
    expect(variants).toHaveLength(25);
    for (let i = 1; i < variants.length; i += 1) expect(variants[i - 1].score).toBeGreaterThanOrEqual(variants[i].score);
    expect(variants.every((v) => v.score >= 5 && v.score <= 98)).toBe(true);
    expect(variants.every((v) => v.hook.includes('filming vertical shorts'))).toBe(true);
  });

  it('scores curiosity language higher than flat hooks', () => {
    const flat = scoreHook('A video about filming.', true).score;
    const spicy = scoreHook('Nobody tells you this filming myth — the truth in 20 seconds?', true).score;
    expect(spicy).toBeGreaterThan(flat);
  });
});
