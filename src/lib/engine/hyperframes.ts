/**
 * HyperFrames composition engine (clean-room, browser-native).
 *
 * Modelled on the open-source HyperFrames idea — a composition is timed
 * HTML-like layers (background, brand, headline, subhead, caption, CTA)
 * rendered frame-by-frame — but implemented from scratch for the browser:
 * pure sampling math here, canvas drawing + MediaRecorder in the panel.
 * No upstream code is used; see docs/UPSTREAM.md.
 */

export type HyperAspect = '9:16' | '1:1' | '16:9';
export type HyperAnimation = 'rise' | 'fade' | 'scale' | 'kenburns';
export type CaptionStyle = 'lower' | 'center' | 'banner';

export const HYPER_DIMENSIONS: Record<HyperAspect, { w: number; h: number }> = {
  '9:16': { w: 540, h: 960 },
  '1:1': { w: 720, h: 720 },
  '16:9': { w: 960, h: 540 }
};

export interface HyperComp {
  title: string;
  templateId: string;
  aspect: HyperAspect;
  duration: number;
  headline: string;
  subhead: string;
  caption: string;
  cta: string;
  brand: string;
  accent: string;
  bg: string;
  animation: HyperAnimation;
  captionStyle: CaptionStyle;
  showBrand: boolean;
}

export interface HyperTemplate {
  id: string;
  name: string;
  blurb: string;
  patch: Partial<HyperComp>;
}

export const HYPER_TEMPLATES: HyperTemplate[] = [
  {
    id: 'hook-frame',
    name: 'Hook Frame',
    blurb: 'Big claim first, caption underneath — built for the first three seconds.',
    patch: { animation: 'rise', captionStyle: 'lower', headline: 'Stop scrolling. Watch this.', subhead: 'The 20-second version, with proof.' }
  },
  {
    id: 'quote-card',
    name: 'Quote Card',
    blurb: 'One line, centred, lots of air. Podcast quotes and founder thoughts.',
    patch: { animation: 'fade', captionStyle: 'center', headline: '“The cut is the story.”', subhead: '— from the latest episode' }
  },
  {
    id: 'product-reveal',
    name: 'Product Reveal',
    blurb: 'Slow push-in on the still, name and CTA land last.',
    patch: { animation: 'kenburns', captionStyle: 'banner', headline: 'Meet the new drop.', subhead: 'Shot on location. Ready to ship.' }
  },
  {
    id: 'caption-banner',
    name: 'Caption Banner',
    blurb: 'Word-by-word caption energy with a persistent brand bar.',
    patch: { animation: 'scale', captionStyle: 'lower', showBrand: true, headline: 'Nobody tells you this part.', subhead: 'Turn sound on — captions carry it.' }
  }
];

export function applyTemplate(comp: HyperComp, templateId: string): HyperComp {
  const template = HYPER_TEMPLATES.find((item) => item.id === templateId);
  if (!template) return comp;
  return { ...comp, ...template.patch, templateId };
}

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
export const easeOutCubic = (x: number): number => 1 - Math.pow(1 - clamp01(x), 3);
export const easeInOut = (x: number): number => {
  const t = clamp01(x);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
};

/** Staggered entrance stage: 0 before `start`, eased to 1 over `dur` seconds. */
function stage(t: number, start: number, dur: number, ease: (x: number) => number): number {
  return ease((t - start) / Math.max(0.01, dur));
}

export interface HyperSample {
  progress: number;
  headline: { alpha: number; dy: number; scale: number };
  subhead: { alpha: number; dy: number };
  brand: { alpha: number };
  caption: { alpha: number };
  cta: { alpha: number; dy: number };
  bgScale: number;
}

export function sampleHyper(comp: HyperComp, tRaw: number): HyperSample {
  const duration = Math.max(0.5, comp.duration);
  const t = Math.min(duration, Math.max(0, tRaw));
  const headlineIn = stage(t, 0.05, 0.55, easeOutCubic);
  const subIn = stage(t, 0.25, 0.5, easeOutCubic);
  const captionIn = stage(t, 0.4, 0.45, easeOutCubic);
  const ctaIn = stage(t, Math.max(0.55, duration * 0.55), 0.4, easeOutCubic);
  const move = comp.animation === 'rise' ? (1 - headlineIn) * 36 : 0;
  const scale = comp.animation === 'scale' ? 0.92 + 0.08 * headlineIn : 1;
  const bgScale = comp.animation === 'kenburns' ? 1 + 0.14 * (t / duration) : 1;
  return {
    progress: t / duration,
    headline: { alpha: comp.animation === 'fade' ? headlineIn : Math.min(1, headlineIn + 0.15), dy: move, scale },
    subhead: { alpha: subIn, dy: comp.animation === 'rise' ? (1 - subIn) * 22 : 0 },
    brand: { alpha: stage(t, 0, 0.35, easeOutCubic) },
    caption: { alpha: captionIn },
    cta: { alpha: ctaIn, dy: (1 - ctaIn) * 14 },
    bgScale
  };
}

/** Lint-style quality gate, inspired by HyperFrames' composition linter. */
export function lintHyper(comp: HyperComp): string[] {
  const warnings: string[] = [];
  const { w } = HYPER_DIMENSIONS[comp.aspect];
  if (!comp.headline.trim()) warnings.push('Headline is empty — viewers need the claim in the first frame.');
  const headlineCharsPerLine = comp.aspect === '9:16' ? 16 : comp.aspect === '1:1' ? 20 : 30;
  if (comp.headline.length > headlineCharsPerLine * 3) warnings.push(`Headline is long for ${comp.aspect} — it will wrap past three lines and shrink the type.`);
  if (comp.caption.length > 90) warnings.push('Caption is over 90 characters — split it or style it as a banner.');
  if (!comp.caption.trim()) warnings.push('No caption set — sound-off viewers will miss the point.');
  if (!comp.cta.trim()) warnings.push('No call to action — add the one thing you want viewers to do next.');
  if (comp.duration < 2) warnings.push('Under 2 seconds — the entrances have no time to land.');
  if (comp.duration > 60) warnings.push('Over 60 seconds — export is fine, but attention is not. Consider a cut.');
  if (comp.showBrand && !comp.brand.trim()) warnings.push('Brand bar is on but the brand name is empty.');
  if (!comp.bg) warnings.push('No background still selected — the frame will render on the accent gradient.');
  void w;
  return warnings;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Export the composition as a standalone HyperFrames-style HTML scene:
 * timed <section>s with data-start / data-duration / data-track-index,
 * the same contract HyperFrames compositions use. Ours renders in-browser;
 * the HTML is a faithful, portable description of the same timeline.
 */
export function compToHtml(comp: HyperComp): string {
  const { w, h } = HYPER_DIMENSIONS[comp.aspect];
  const end = comp.duration.toFixed(2);
  const layer = (track: number, start: string, dur: string, cls: string, inner: string) =>
    `  <section data-start="${start}" data-duration="${dur}" data-track-index="${track}" class="${cls}">${inner}</section>`;
  return [
    '<!doctype html>',
    `<html lang="en"><head><meta charset="utf-8" />`,
    `<title>${escapeHtml(comp.title || 'GuruStudio HyperFrame')}</title>`,
    '<style>',
    `  body{margin:0;background:#07090b;color:#f4f6f2;font-family:system-ui,sans-serif}`,
    `  .stage{position:relative;width:${w}px;height:${h}px;overflow:hidden;background:${escapeHtml(comp.accent)}22}`,
    `  .stage img.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}`,
    `  .headline{position:absolute;left:6%;right:6%;top:16%;font-size:${Math.round(w * 0.085)}px;font-weight:800;line-height:1.08}`,
    `  .subhead{position:absolute;left:6%;right:6%;top:44%;font-size:${Math.round(w * 0.04)}px;opacity:.85}`,
    `  .caption{position:absolute;left:6%;right:6%;bottom:8%;font-size:${Math.round(w * 0.042)}px;font-weight:700}`,
    `  .cta{position:absolute;left:6%;bottom:16%;background:${escapeHtml(comp.accent)};color:#10140c;padding:.5em 1em;border-radius:999px;font-weight:800}`,
    `  .brand{position:absolute;top:4%;left:6%;right:6%;display:flex;justify-content:space-between;font-size:${Math.round(w * 0.032)}px;letter-spacing:.18em;text-transform:uppercase}`,
    '</style></head>',
    '<body>',
    `<main class="stage" data-composition-id="${escapeHtml(comp.templateId)}" data-width="${w}" data-height="${h}">`,
    comp.bg ? layer(0, '0', end, '', `<img class="bg" src="${escapeHtml(comp.bg)}" alt="" />`) : '',
    comp.showBrand ? layer(1, '0', end, 'brand', `<span>${escapeHtml(comp.brand || 'GuruStudio')}</span><span>${escapeHtml(comp.aspect)}</span>`) : '',
    layer(2, '0.05', end, 'headline', escapeHtml(comp.headline)),
    layer(3, '0.25', end, 'subhead', escapeHtml(comp.subhead)),
    layer(4, '0.40', end, 'caption', escapeHtml(comp.caption)),
    comp.cta ? layer(5, Math.max(0.55, comp.duration * 0.55).toFixed(2), (comp.duration - Math.max(0.55, comp.duration * 0.55)).toFixed(2), 'cta', escapeHtml(comp.cta)) : '',
    '</main>',
    '</body></html>'
  ].filter(Boolean).join('\n');
}
