<script lang="ts">
  import type { StoryboardPlan } from '$lib/types';
  import Artwork from '../Artwork.svelte';
  import Glyph from '../Glyph.svelte';
  import type { ArtworkSpec } from '$lib/engine/artwork';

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
        <div class="shot-art art-frame"><Artwork spec={specFor(index)} alt={shot.title} /><span class="shot-num mono">{String(shot.index).padStart(2, '0')}</span><span class="shot-dur">{shot.duration}s</span></div>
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
  .storyboard { border: 1px solid rgba(255,255,255,.1); border-radius: 10px; background: rgba(255,255,255,.018); padding: 1.1rem; margin-top: 1rem; }
  .plan-head { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-end; }
  .plan-head h2 { font-size: clamp(1.7rem, 3vw, 2.4rem); margin: .4rem 0 .35rem; }
  .logline { color: #93918a; font-size: .72rem; line-height: 1.5; margin: 0; max-width: 62ch; }
  .plan-actions { display: flex; gap: .35rem; flex-wrap: wrap; justify-content: flex-end; }
  .plan-meta { display: flex; gap: .9rem; align-items: center; flex-wrap: wrap; padding: .65rem 0; margin: .8rem 0 .2rem; border-top: 1px solid rgba(255,255,255,.07); border-bottom: 1px solid rgba(255,255,255,.07); font-size: .58rem; color: #85837c; }
  .plan-meta span { display: inline-flex; align-items: center; gap: .25rem; }
  .plan-meta .genre { margin-left: auto; color: #d7ff48; text-transform: uppercase; letter-spacing: .08em; font-size: .52rem; }
  .shot-strip { display: flex; gap: .6rem; padding: .85rem 0; }
  .shot { width: 190px; flex: none; }
  .shot-art { position: relative; aspect-ratio: 16/9; border-radius: 5px; border: 1px solid rgba(255,255,255,.1); }
  .shot-art :global(img) { width: 100%; height: 100%; object-fit: cover; }
  .shot-num { position: absolute; top: .3rem; left: .35rem; font-size: .48rem; color: rgba(255,255,255,.8); background: rgba(5,5,7,.5); padding: .1rem .22rem; border-radius: 2px; }
  .shot-dur { position: absolute; bottom: .3rem; right: .35rem; font-size: .46rem; color: rgba(255,255,255,.65); background: rgba(5,5,7,.5); padding: .1rem .2rem; border-radius: 2px; }
  .shot h3 { margin: .4rem 0 .2rem; font-size: .66rem; font-weight: 550; }
  .shot p { margin: 0; color: #85837c; font-size: .56rem; line-height: 1.4; display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .camera { display: inline-flex; align-items: center; gap: .22rem; margin-top: .35rem; color: #5f5d58; font-size: .48rem; }
  .notes { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; border-top: 1px solid rgba(255,255,255,.07); padding-top: .8rem; }
  .notes > div > p:last-child { margin: .3rem 0 0; color: #85837c; font-size: .6rem; line-height: 1.55; }
  .character { display: flex; gap: .4rem; align-items: flex-start; margin-top: .4rem; }
  .char-dot { width: 5px; height: 5px; border-radius: 50%; margin-top: .28rem; flex: none; }
  .character p { margin: 0; font-size: .58rem; line-height: 1.5; color: #85837c; }
  .character strong { color: #d6d3cb; font-weight: 550; }
  .character p span { font-size: .53rem; color: #6f6d67; }
  @media (max-width: 760px) { .plan-head { flex-direction: column; align-items: flex-start; } .plan-actions { justify-content: flex-start; } .notes { grid-template-columns: 1fr; } }
</style>
