import type { MusicTrack, Run } from '$lib/types';
import { mulberry32, seedFrom } from '$lib/utils/random';
import { downloadBlob, slugify } from '$lib/utils/format';

const SAMPLE_RATE = 22050;

export function pcmToWav(samples: Float32Array, sampleRate = SAMPLE_RATE): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([view], { type: "audio/wav" });
}

function note(name: string): number {
  const table: Record<string, number> = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0
  };
  return table[name] ?? 220;
}

export interface ScoreOptions {
  seed: number | string;
  duration: number;
  bpm?: number;
  mood?: string;
  sparse?: boolean;
}

export function composeScore(options: ScoreOptions): Float32Array {
  const random = mulberry32(typeof options.seed === "number" ? options.seed : seedFrom(options.seed));
  const duration = Math.max(3, Math.min(options.duration, 120));
  const total = Math.floor(duration * SAMPLE_RATE);
  const samples = new Float32Array(total);
  const bpm = options.bpm ?? (options.mood === "Unsettling" ? 52 : 76);
  const beat = 60 / bpm;
  const progression = options.mood === "Unsettling"
    ? [["A3", "C4", "E4"], ["A3", "C4", "F4"], ["G3", "B3", "D4"], ["A3", "C4", "E4"]]
    : [["A3", "C4", "E4"], ["F3", "A3", "C4"], ["C4", "E4", "G4"], ["G3", "B3", "D4"]];
  const melody = ["E5", "D5", "C5", "G4", "A4", "C5", "B4", "G4", "E5", "G5", "E5", "D5", "C5", "A4", "G4", "E4"];
  const chordLength = beat * 4;
  for (let i = 0; i < total; i += 1) {
    const t = i / SAMPLE_RATE;
    const chord = progression[Math.floor(t / chordLength) % progression.length];
    const attack = Math.min(1, t / 1.8);
    const release = Math.min(1, (duration - t) / 2.4);
    let value = 0;
    for (const name of chord) {
      const f = note(name);
      value += Math.sin(2 * Math.PI * f * t) * 0.075;
      value += Math.sin(2 * Math.PI * f * 2.003 * t) * 0.02;
    }
    const step = Math.floor(t / (beat / 2));
    const mf = note(melody[step % melody.length]);
    const env = Math.exp(-((t % (beat / 2)) * 5.5)) * 0.16;
    value += Math.sin(2 * Math.PI * mf * t) * env;
    value += Math.sin(2 * Math.PI * mf * 0.5 * t) * env * 0.35;
    const kickPhase = t % beat;
    if (kickPhase < 0.12) {
      const kick = Math.sin(2 * Math.PI * (55 + 40 * (1 - kickPhase / 0.12)) * kickPhase) * Math.exp(-kickPhase * 30) * 0.16;
      value += kick;
    }
    const noise = (random() * 2 - 1) * 0.006;
    samples[i] = Math.max(-1, Math.min(1, (value + noise) * attack * release));
  }
  return samples;
}

export function scoreBlob(options: ScoreOptions): Blob {
  return pcmToWav(composeScore(options), SAMPLE_RATE);
}

export function downloadMusic(track: Pick<MusicTrack, "title" | "seed" | "duration" | "bpm" | "mood">): void {
  const blob = scoreBlob({ seed: track.seed, duration: Math.min(track.duration, 60), bpm: track.bpm, mood: track.mood });
  downloadBlob(blob, `${slugify(track.title) || "gurustudio-track"}.wav`);
}

export function downloadRunAudio(run: Pick<Run, "title" | "seed" | "duration" | "settings">): void {
  const blob = scoreBlob({ seed: run.seed, duration: Math.min(run.duration || 8, 30), bpm: run.settings.bpm ?? 72 });
  downloadBlob(blob, `${slugify(run.title) || "gurustudio-audio"}.wav`);
}

export function speak(text: string, options: { rate?: number; pitch?: number; voice?: string } = {}): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 4000));
  utterance.rate = options.rate ?? 0.95;
  utterance.pitch = options.pitch ?? 1;
  const voices = window.speechSynthesis.getVoices();
  if (options.voice) {
    const match = voices.find((voice) => voice.name.toLowerCase().includes(options.voice!.toLowerCase()));
    if (match) utterance.voice = match;
  }
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function playPreview(samples: Float32Array, sampleRate = SAMPLE_RATE): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  const context = new AudioContextClass();
  const buffer = context.createBuffer(1, samples.length, sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return context;
}
