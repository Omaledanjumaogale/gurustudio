<script lang="ts">
  import { onDestroy } from 'svelte';
  import { studio } from '$lib/stores/studio.svelte';
  import { speak } from '$lib/engine/audio';
  import type { Run } from '$lib/types';

  interface RecognitionLike {
    start: () => void;
    stop: () => void;
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onend: (() => void) | null;
  }
  import Glyph from '../Glyph.svelte';

  let { onopen }: { onopen: (run: Run) => void } = $props();
  let selected = $state(studio.voices[0]?.id ?? '');
  let script = $state('The first three seconds are not a trailer. They are a promise. If the promise is vague, the audience leaves before you have said anything at all.');
  let rate = $state(0.95);
  let language = $state('English (US)');
  let generating = $state(false);
  let cloning = $state(false);
  let cloneName = $state('');
  let cloneSample = $state<File | null>(null);
  let dictating = $state(false);
  let dictation = $state('');
  let recognition: RecognitionLike | null = null;

  const activeVoice = $derived(studio.voices.find((voice) => voice.id === selected) ?? studio.voices[0]);
  const words = $derived(script.trim() ? script.trim().split(/\s+/).length : 0);
  const duration = $derived(Math.max(1, Math.round((words / 150) * 60)));
  const wave = Array.from({ length: 44 }, (_, index) => 14 + Math.round((Math.sin(index * 0.7) + Math.sin(index * 1.9) + 2) * 13));

  function preview(): void {
    const ok = speak(script.slice(0, 1200), { rate, voice: activeVoice?.name });
    studio.toast(ok ? `Previewing ${activeVoice?.name ?? 'the voice'} in this browser.` : 'This browser has no speech engine — the WAV render still works.', ok ? 'info' : 'error');
  }

  function generate(): void {
    if (!script.trim()) { studio.toast('Write a line for the voice first.', 'error'); return; }
    generating = true;
    const run = studio.createRun({
      studio: 'voice',
      prompt: `${activeVoice?.name ?? 'Studio voice'} performs: ${script.slice(0, 500)}`,
      mode: 'Voice generation',
      aspect: '1:1',
      duration: Math.min(30, duration),
      audio: true,
      title: script.split(/[.!?]/)[0]?.slice(0, 54) || 'Voice take',
      voice: activeVoice?.name
    });
    generating = false;
    if (run) onopen(run);
  }

  function clone(): void {
    if (!cloneName.trim()) { studio.toast('Name the voice before cloning.', 'error'); return; }
    cloning = true;
    studio.addVoice({ name: cloneName.trim(), cloned: true, engine: 'Chatterbox Turbo', language: 'English (US)', description: cloneSample ? `Cloned from ${cloneSample.name}` : 'Cloned from microphone sample.' });
    cloneName = '';
    cloneSample = null;
    cloning = false;
  }

  function toggleDictation(): void {
    if (dictating) { recognition?.stop(); dictating = false; return; }
    const win = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) { studio.toast('Dictation needs Chrome or Edge. The script editor still works everywhere.', 'info'); return; }
    const instance = new Ctor();
    instance.continuous = true;
    instance.interimResults = true;
    instance.lang = 'en-US';
    instance.onresult = (event) => {
      let text = '';
      for (let index = 0; index < event.results.length; index += 1) text += event.results[index][0]?.transcript ?? '';
      dictation = text;
    };
    instance.onend = () => { dictating = false; };
    instance.start();
    recognition = instance;
    dictating = true;
  }

  function applyDictation(): void {
    if (!dictation.trim()) return;
    script = `${script.trim()} ${dictation.trim()}`.trim();
    dictation = '';
    studio.toast('Dictation appended to the script.', 'success');
  }

  onDestroy(() => recognition?.stop());
</script>

<section class="voice-panel">
  <div class="panel-head"><div><p class="eyebrow">Voice studio</p><h2 class="display">Your voice,<br /><em>on every frame.</em></h2></div><p>Clone from a sample, generate narration, dictate a scene, or give every agent in the studio a consistent voice. Everything runs from this browser, with optional provider voices.</p></div>

  <div class="voice-grid">
    <div class="voice-library">
      <div class="lib-head"><p class="micro">Voice library</p><span>{studio.voices.length} voices</span></div>
      <div class="voice-list">
        {#each studio.voices as voice}
          <button class="voice-row" class:active={selected === voice.id} onclick={() => selected = voice.id}>
            <span class="voice-orb" style={`--hue:${voice.seed % 360}`}><Glyph name="audioWave" size={14} /></span>
            <div><strong>{voice.name}</strong><span>{voice.engine} · {voice.language}</span></div>
            {#if voice.cloned}<span class="clone-badge">clone</span>{/if}
            <Glyph name="check" size={12} class="tick" />
          </button>
        {/each}
      </div>
      <div class="clone-box">
        <p class="micro">Clone a new voice</p>
        <div class="clone-row"><input class="field" bind:value={cloneName} placeholder="Voice name" /><label class="sample-btn" title="Upload a clean 10–30 second sample"><Glyph name="upload" size={13} /><input type="file" accept="audio/*" onchange={(event) => cloneSample = (event.currentTarget as HTMLInputElement).files?.[0] ?? null} /></label></div>
        <div class="clone-meta"><span>{cloneSample ? cloneSample.name : 'No sample — uses microphone capture'}</span><button onclick={clone} disabled={cloning}>{cloning ? 'Cloning…' : 'Clone voice'}</button></div>
        <p class="consent"><Glyph name="admin" size={11} /> Only clone voices you have permission to use.</p>
      </div>
    </div>

    <div class="script-studio">
      <div class="script-head"><div><p class="micro">Script</p><h3>{activeVoice?.name ?? 'Studio voice'}</h3></div><div class="script-tools"><button class:on={dictating} onclick={toggleDictation}><Glyph name={dictating ? 'square' : 'voice'} size={13} /> {dictating ? 'Stop dictation' : 'Dictate'}</button><button onclick={preview}><Glyph name="play" size={13} /> Preview</button></div></div>
      <textarea bind:value={script} rows="7" placeholder="Write the line, paste a script, or dictate it…"></textarea>
      {#if dictation}<div class="dictation"><div><Glyph name="voice" size={12} /><span>{dictation}</span></div><button onclick={applyDictation}>Append</button></div>{/if}
      <div class="waveform" aria-hidden="true">{#each wave as height, index}<span style={`height:${height}%`} class:lit={index < 22}></span>{/each}</div>
      <div class="script-meta"><span>{words} words · ~{duration}s</span><span class="mono">{activeVoice?.engine}</span></div>
      <div class="controls">
        <label class="control"><span class="micro">Pace</span><input type="range" min="0.6" max="1.4" step="0.05" bind:value={rate} /><span class="ctrl-value">{rate.toFixed(2)}×</span></label>
        <label class="control"><span class="micro">Language</span><select bind:value={language}><option>English (US)</option><option>English (UK)</option><option>Yoruba</option><option>French</option><option>Arabic</option></select></label>
      </div>
      <button class="btn btn-acid generate" onclick={generate} disabled={generating}>{#if generating}<Glyph name="loader" size={14} class="spin" /> Rendering voice…{:else}<Glyph name="sparkles" size={15} /> Generate voice take{/if}</button>
      <p class="privacy"><Glyph name="lock" size={11} /> Voice samples and scripts stay in this browser unless you connect a provider.</p>
    </div>
  </div>
</section>

<style>
  .voice-panel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-soft); padding: clamp(.9rem, 2vw, 1.25rem); margin-top: 1rem; }
  .panel-head { display: grid; grid-template-columns: 1.15fr .85fr; gap: 1.5rem; align-items: end; margin-bottom: 1rem; }
  .panel-head h2 { font-size: clamp(1.4rem, 3.4vw, 2rem); margin: .35rem 0 0; }
  .panel-head h2 em { color: var(--acid-text); font-style: italic; }
  .panel-head > p { margin: 0 0 .2rem; color: var(--text-muted); font-size: var(--fs-base); line-height: 1.6; max-width: 48ch; }
  .voice-grid { display: grid; grid-template-columns: .85fr 1.15fr; gap: 1rem; align-items: start; }
  .voice-library { border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.14); padding: .7rem; }
  .lib-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: .4rem; }
  .lib-head > span { font-size: var(--fs-2xs); color: var(--text-faint); }
  .voice-list { display: flex; flex-direction: column; gap: .2rem; max-height: 260px; overflow-y: auto; }
  .voice-row { display: flex; align-items: center; gap: .45rem; border: 1px solid transparent; border-radius: var(--r-xs); background: none; padding: .32rem; text-align: left; color: var(--text-secondary); }
  .voice-row:hover { background: var(--surface); }
  .voice-row.active { border-color: rgba(52,211,153,.28); background: rgba(52,211,153,.035); }
  .voice-orb { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; color: #04120c; background: hsl(var(--hue) 55% 70%); flex: none; }
  .voice-row > div { flex: 1; min-width: 0; }
  .voice-row strong { display: block; font-size: var(--fs-sm); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .voice-row span { display: block; font-size: var(--fs-base); color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .clone-badge { font-size: var(--fs-base) !important; color: var(--acid-text) !important; border: 1px solid rgba(52,211,153,.24); border-radius: 999px; padding: .08rem .2rem; flex: none; }
  .clone-box { border-top: 1px solid var(--border); margin-top: .6rem; padding-top: .55rem; }
  .clone-row { display: flex; gap: .3rem; margin-top: .25rem; }
  .clone-row .field { margin-bottom: 0; height: 32px; font-size: var(--fs-2xs); }
  .sample-btn { position: relative; width: 32px; height: 32px; flex: none; display: grid; place-items: center; border: 1px solid var(--border); border-radius: var(--r-xs); color: var(--text-muted); cursor: pointer; }
  .sample-btn:hover { color: var(--acid-text); }
  .sample-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .clone-meta { display: flex; justify-content: space-between; align-items: center; gap: .3rem; margin-top: .3rem; }
  .clone-meta span { font-size: var(--fs-base); color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .clone-meta button { border: 0; background: none; color: var(--acid-text); font-size: var(--fs-xs); white-space: nowrap; }
  .consent { display: flex; gap: .2rem; align-items: center; margin: .4rem 0 0; font-size: var(--fs-base); color: var(--text-faint); }
  .script-studio { border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.14); padding: .8rem; }
  .script-head { display: flex; justify-content: space-between; align-items: flex-start; gap: .5rem; margin-bottom: .5rem; }
  .script-head h3 { font-family: var(--font-display); font-size: var(--fs-2xl); font-weight: 500; margin: .1rem 0 0; }
  .script-tools { display: flex; gap: .25rem; }
  .script-tools button { display: inline-flex; align-items: center; gap: .22rem; border: 1px solid var(--border); background: none; border-radius: var(--r-xs); color: var(--text-muted); font-size: var(--fs-xs); padding: .22rem .35rem; }
  .script-tools button:hover, .script-tools button.on { color: var(--acid-text); border-color: rgba(52,211,153,.28); }
  .script-tools button.on { background: rgba(52,211,153,.07); }
  textarea { width: 100%; border: 1px solid var(--border); border-radius: var(--r-sm); background: rgba(0,0,0,.2); color: var(--text-primary); font-size: var(--fs-base); line-height: 1.6; padding: .55rem; resize: vertical; font-family: inherit; outline: 0; }
  textarea:focus { border-color: rgba(52,211,153,.35); }
  .dictation { display: flex; align-items: center; gap: .4rem; margin-top: .35rem; padding: .35rem .45rem; border: 1px solid rgba(52,211,153,.2); border-radius: var(--r-xs); background: rgba(52,211,153,.03); }
  .dictation > div { display: flex; align-items: center; gap: .3rem; flex: 1; min-width: 0; color: var(--acid-text); }
  .dictation span { color: var(--text-secondary); font-size: var(--fs-xs); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dictation button { border: 0; background: none; color: var(--acid-text); font-size: var(--fs-2xs); white-space: nowrap; }
  .waveform { display: flex; align-items: center; gap: 2px; height: 34px; margin: .55rem 0 .3rem; }
  .waveform span { flex: 1; border-radius: var(--r-xs); background: var(--border); min-height: 2px; }
  .waveform span.lit { background: rgba(52,211,153,.42); }
  .script-meta { display: flex; justify-content: space-between; font-size: var(--fs-2xs); color: var(--text-faint); }
  .controls { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; margin-top: .6rem; padding-top: .55rem; border-top: 1px solid var(--border-soft); }
  .control { display: flex; flex-direction: column; gap: .2rem; }
  .control input[type=range] { accent-color: var(--acid-text); height: 3px; }
  .control select { border: 1px solid var(--border); background: var(--color-panel); color: var(--text-primary); border-radius: var(--r-xs); font-size: var(--fs-xs); padding: .2rem; }
  .ctrl-value { font-size: var(--fs-2xs); color: var(--text-muted); }
  .generate { width: 100%; margin-top: .6rem; }
  .privacy { display: flex; gap: .2rem; align-items: center; margin: .4rem 0 0; font-size: var(--fs-base); color: var(--text-faint); }
  @media (max-width: 880px) { .panel-head, .voice-grid { grid-template-columns: 1fr; gap: .8rem; } }
</style>
