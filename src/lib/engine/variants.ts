/**
 * Variant Lab engine (clean-room).
 *
 * From one source (topic, URL or rough transcript) generates many scored
 * short-form variants — hooks, three-beat scripts, captions and CTAs —
 * in the spirit of "clone the format, vary the angle" viral tooling.
 * Implemented from scratch with local templates (free engine); no
 * upstream code is used. See docs/UPSTREAM.md. Optional Agnes rewrite
 * happens in the panel via the existing agent endpoint.
 */

export type VariantAngle = 'hot-take' | 'story' | 'tutorial' | 'contrarian' | 'checklist' | 'myth';

export const VARIANT_ANGLES: Record<VariantAngle, { label: string; blurb: string }> = {
  'hot-take': { label: 'Hot take', blurb: 'Direct claim, zero preamble.' },
  story: { label: 'Story cold-open', blurb: 'Drop into the moment, explain after.' },
  tutorial: { label: 'Tutorial', blurb: 'Numbered payoff, screen-friendly.' },
  contrarian: { label: 'Contrarian', blurb: 'Challenge the standard advice.' },
  checklist: { label: 'Checklist', blurb: 'List energy, save-worthy.' },
  myth: { label: 'Myth-bust', blurb: 'Name the myth, replace it.' }
};

export interface Variant {
  id: string;
  angle: VariantAngle;
  hook: string;
  beats: string[];
  caption: string;
  cta: string;
  score: number;
  scoreWhy: string[];
}

const HOOKS: Record<VariantAngle, string[]> = {
  'hot-take': [
    'Unpopular opinion: {topic} is easier than everyone says.',
    'I will say it plainly — {topic} changes everything.',
    'Nobody wants to admit this about {topic}.',
    'The fastest way to win at {topic} is embarrassingly simple.'
  ],
  story: [
    'Three months ago I was stuck on {topic}. Then one call changed it.',
    'I almost quit {topic} yesterday. Then this happened.',
    'It was 2am, I was staring at {topic}, and I finally got it.',
    'My worst {topic} mistake cost me a month. Here is the fix.'
  ],
  tutorial: [
    'How to think about {topic} in the next 20 seconds.',
    '{topic}, explained like you are five — then like a pro.',
    'Three steps to {topic} that actually hold up.',
    'Watch me do {topic} wrong, then right.'
  ],
  contrarian: [
    'Everyone is wrong about {topic}.',
    'Stop doing {topic} the way the gurus taught you.',
    'The standard advice on {topic} is outdated.',
    'If {topic} feels hard, you were taught it backwards.'
  ],
  checklist: [
    'Save this: the {topic} checklist I use every week.',
    'Five {topic} checks before you post anything.',
    'The {topic} starter kit — no fluff, just the list.',
    'Steal my {topic} routine (it fits in 60 seconds).'
  ],
  myth: [
    'Myth: you need talent for {topic}. Truth: you need a system.',
    '“Just be consistent” is the worst advice in {topic}.',
    'The {topic} lie holding you back sounds motivating.',
    'You do not have a {topic} problem. You have a feedback problem.'
  ]
};

const BEATS: Record<VariantAngle, string[]> = {
  'hot-take': ['State the claim in one breath.', 'Give the one proof everyone can picture.', 'Land the CTA before they scroll.'],
  story: ['Cold-open on the worst moment.', 'One concrete detail that proves it was real.', 'Reveal the turning point, then the lesson.'],
  tutorial: ['Show the before state on screen.', 'Walk the steps, one per cut.', 'End on the after state + save CTA.'],
  contrarian: ['Name the popular advice, show it failing.', 'Replace it with your rule.', 'Invite disagreement in the comments.'],
  checklist: ['Number each item on screen as you say it.', 'Group into setup / do / check.', 'Close with “screenshot this”.'],
  myth: ['Say the myth out loud, on screen.', 'Show the receipt that breaks it.', 'Give the replacement belief + first step.']
};

const CTAS = ['Follow for part two tomorrow.', 'Save this for your next shoot.', 'Comment “cut” and I will send the template.', 'Watch the full breakdown — link in bio.', 'Try it today and tag the result.'];

function fill(template: string, topic: string): string {
  return template.replaceAll('{topic}', topic);
}

const CURIOSITY = ['nobody', 'stop', 'wrong', 'myth', 'finally', 'secretly', 'admit', 'embarrassing', 'worst', 'truth'];
const SPECIFIC = [/\d/, /second|minute|step|three|five/i, /tomorrow|today|daily|weekly/i];

/** Transparent hook scoring: length, curiosity, specificity, claim strength. */
export function scoreHook(hook: string, hasCTA: boolean): { score: number; why: string[] } {
  const why: string[] = [];
  let score = 50;
  const words = hook.trim().split(/\s+/).filter(Boolean).length;
  if (words >= 6 && words <= 14) { score += 14; why.push('Hook length sits in the spoken sweet spot (6–14 words)'); }
  else if (words < 6) { score -= 8; why.push('Very short hook — punchier if you add one concrete detail'); }
  else { score -= 8; why.push('Long hook — trim toward 14 words for the first cut'); }
  const lower = hook.toLowerCase();
  const curiosityHits = CURIOSITY.filter((word) => lower.includes(word)).length;
  if (curiosityHits > 0) { score += Math.min(18, curiosityHits * 7); why.push('Curiosity language opens a loop the viewer wants closed'); }
  else why.push('No curiosity trigger — consider a claim the viewer must verify');
  const specificityHits = SPECIFIC.filter((pattern) => pattern.test(hook)).length;
  if (specificityHits > 0) { score += Math.min(12, specificityHits * 5); why.push('Specifics (numbers/time) beat generic claims'); }
  if (hook.endsWith('?')) { score += 6; why.push('Question hooks earn a comment-shaped reply in the brain'); }
  if (hasCTA) { score += 6; why.push('CTA locked before the scroll point'); }
  return { score: Math.max(5, Math.min(98, score)), why };
}

/** Deterministic variant generation (seeded by topic + index) — free engine. */
export function generateVariants(topicRaw: string, count: number, angles: VariantAngle[]): Variant[] {
  const topic = topicRaw.trim().replace(/\s+/g, ' ') || 'your next short';
  const pool = angles.length ? angles : (Object.keys(VARIANT_ANGLES) as VariantAngle[]);
  const total = Math.max(1, Math.min(100, Math.round(count)));
  const variants: Variant[] = [];
  for (let i = 0; i < total; i += 1) {
    const angle = pool[i % pool.length];
    const hooks = HOOKS[angle];
    const hook = fill(hooks[Math.floor(i / pool.length) % hooks.length], topic);
    const cta = CTAS[i % CTAS.length];
    const { score, why } = scoreHook(hook, true);
    variants.push({
      id: `variant-${i + 1}`,
      angle,
      hook,
      beats: [...BEATS[angle]],
      caption: `${hook} ${cta}`,
      cta,
      score,
      scoreWhy: why
    });
  }
  return variants.sort((a, b) => b.score - a.score);
}

export function variantsToText(topic: string, variants: Variant[]): string {
  const lines = [`GuruStudio Variant Lab pack — "${topic}"`, `Generated ${new Date().toISOString()} · ${variants.length} variants`, ''];
  variants.forEach((variant, index) => {
    lines.push(`${index + 1}. [${VARIANT_ANGLES[variant.angle].label} · score ${variant.score}/100] ${variant.hook}`);
    variant.beats.forEach((beat, beatIndex) => lines.push(`   Beat ${beatIndex + 1}: ${beat}`));
    lines.push(`   CTA: ${variant.cta}`);
    lines.push('');
  });
  return lines.join('\n');
}
