<script lang="ts">
  import type { StoryboardPlan } from '$lib/types';
  import Artwork from '../Artwork.svelte';
  import Glyph from '../Glyph.svelte';
  import { stillForSeed, type ArtworkSpec } from '$lib/engine/artwork';

  let { plan, onCreateProject, onGenerate, onDownloadSrt }: {
    plan: StoryboardPlan;
    onCreateProject: () => void;
    onGenerate: () => void;
    onDownloadSrt: () => void;
  } = $props();

  function specFor(index: number): ArtworkSpec {
    const shot = plan.shots[index];
    return { seed: shot.seed, studio: 'cinema', title: shot.title, prompt: shot.description, accent: shot.accent, aspect: '16:9', kind: `shot ${String(index + 1).padStart(2, '0')} / ${shot.duration}s`, label: `STORYBOARD / ${plan.genre.toUpperCase()}` };
  }
</script>

<section class="storyboard">
  <div class="plan-head">
    <div><p class="eyebrow">Director’s plan</p><h2 class="display">{plan.title}</h2><p class="logline">{plan.logline}</p></div>
    <div class="plan-actions"><button class="btn btn-ghost" onclick={onDownloadSrt}><Glyph name="captions" size={14} /> SRT</button><button class="btn btn-ghost" onclick={onCreateProject}><Glyph name="projects" size={14} /> Save project</button><button class="btn btn-acid" onclick={onGenerate}><Glyph name="sparkles" size={14} /> Generate film</button></div>
  </div>
  <div class="plan-meta">
    <span><Glyph name="film" size={13} /> {plan.shots.length} shots</span>
    <span><Glyph name="timer" size={13} /> {plan.shots.reduce((sum, shot) => sum + shot.duration, 0)}s</span>
    <span><Glyph name="users" size={13} /> {plan.characters.length} locked character{plan.characters.length === 1 ? '' : 's'}</span>
    <span><Glyph name="zap" size={13} /> est. {plan.estimatedCredits} credits</span>
    <span class="genre">{plan.genre}</span>
  </div>
  <div class="shot-strip scroll-x">
    {#each plan.shots as shot, index}
      <div class="shot">
        <div class="shot-art art-frame"><Artwork spec={specFor(index)} src={stillForSeed(shot.seed)} alt={shot.title} /><span class="shot-num mono">{String(shot.index).padStart(2, '0')}</span><span class="shot-dur">{shot.duration}s</span></div>
        <h3>{shot.title}</h3>
        <p>{shot.description}</p>
        <span class="camera"><Glyph name="aperture" size={11} /> {shot.camera}</span>
      </div>
    {/each}
  </div>
  <div class="notes">
    <div><p class="micro">Director notes</p><p>{plan.directorNotes}</p></div>
    <div><p class="micro">Character lock</p>{#each plan.characters as character}<div class="character"><span class="char-dot" style={`background:${plan.accent}`}></span><p><strong>{character.name}</strong> · {character.role}<br /><span>{character.description}</span></p></div>{/each}</div>
  </div>
</section>

<style>
  .storyboard { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: 1.1rem; margin-top: 1rem; }
  .plan-head { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-end; }
  .plan-head h2 { font-size: clamp(1.4rem, 3vw, 2rem); margin: .4rem 0 .35rem; }
  .logline { color: var(--text-secondary); font-size: var(--fs-base); line-height: 1.5; margin: 0; max-width: 62ch; }
  .plan-actions { display: flex; gap: .35rem; flex-wrap: wrap; justify-content: flex-end; }
  .plan-meta { display: flex; gap: .9rem; align-items: center; flex-wrap: wrap; padding: .65rem 0; margin: .8rem 0 .2rem; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); font-size: var(--fs-xs); color: var(--text-muted); }
  .plan-meta span { display: inline-flex; align-items: center; gap: .25rem; }
  .plan-meta .genre { margin-left: auto; color: var(--acid-text); text-transform: uppercase; letter-spacing: .08em; font-size: var(--fs-xs); }
  .shot-strip { display: flex; gap: .6rem; padding: .85rem 0; }
  .shot { width: 190px; flex: none; }
  .shot-art { position: relative; aspect-ratio: 16/9; border-radius: var(--r-xs); border: 1px solid var(--border); }
  .shot-art :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .shot-num { position: absolute; top: .3rem; left: .35rem; font-size: var(--fs-base); color: var(--text-primary); background: rgba(5,5,7,.5); padding: .1rem .22rem; border-radius: var(--r-xs); }
  .shot-dur { position: absolute; bottom: .3rem; right: .35rem; font-size: var(--fs-base); color: var(--text-secondary); background: rgba(5,5,7,.5); padding: .1rem .2rem; border-radius: var(--r-xs); }
  .shot h3 { margin: .4rem 0 .2rem; font-size: var(--fs-base); font-weight: 610; }
  .shot p { margin: 0; color: var(--text-muted); font-size: var(--fs-xs); line-height: 1.4; display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .camera { display: inline-flex; align-items: center; gap: .22rem; margin-top: .35rem; color: var(--text-faint); font-size: var(--fs-base); }
  .notes { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; border-top: 1px solid var(--border); padding-top: .8rem; }
  .notes > div > p:last-child { margin: .3rem 0 0; color: var(--text-muted); font-size: var(--fs-2xs); line-height: 1.55; }
  .character { display: flex; gap: .4rem; align-items: flex-start; margin-top: .4rem; }
  .char-dot { width: 5px; height: 5px; border-radius: 50%; margin-top: .28rem; flex: none; }
  .character p { margin: 0; font-size: var(--fs-xs); line-height: 1.5; color: var(--text-muted); }
  .character strong { color: var(--text-secondary); font-weight: 610; }
  .character p span { font-size: var(--fs-xs); color: var(--text-faint); }
  @media (max-width: 760px) { .plan-head { flex-direction: column; align-items: flex-start; } .plan-actions { justify-content: flex-start; } .notes { grid-template-columns: 1fr; } }
</style>
