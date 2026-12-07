import { zipSync, strToU8 } from 'fflate';
import type { ArtworkSpec } from '$lib/engine/artwork';
import { artDimensions, artworkDataUri, buildArtwork } from '$lib/engine/artwork';
import { composeScore, pcmToWav } from '$lib/engine/audio';
import type { Run, StoryboardPlan } from '$lib/types';
import { downloadBlob, slugify } from '$lib/utils/format';

export function specFromRun(run: Run): ArtworkSpec {
  return {
    seed: run.seed,
    studio: run.studio,
    title: run.title,
    prompt: run.prompt,
    accent: run.accent,
    aspect: run.aspect,
    kind: run.mode,
    label: `${run.studio.toUpperCase()} / ${run.modelLabel.toUpperCase()}`
  };
}

export function artworkSrc(run: Run): string {
  return artworkDataUri(specFromRun(run));
}

async function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = "async";
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  if (image.decode) {
    try {
      await image.decode();
      return image;
    } catch {
      // Fall through to the load event for browsers that reject data URI decode.
    }
  }
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Could not rasterize artwork."));
  });
  return image;
}

export async function renderArtworkPng(run: Run, maxEdge = 2000): Promise<Blob> {
  const spec = specFromRun(run);
  const dims = artDimensions(run.aspect, maxEdge);
  const image = await loadSvgImage(buildArtwork(spec));
  const canvas = document.createElement("canvas");
  canvas.width = dims.width;
  canvas.height = dims.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable in this browser.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png", 0.96));
  if (!blob) throw new Error("PNG encoding failed.");
  return blob;
}

export async function downloadRunArtwork(run: Run): Promise<void> {
  const blob = await renderArtworkPng(run);
  downloadBlob(blob, `${slugify(run.title) || "gurustudio"}-${run.seed}.png`);
}

export interface VideoRenderOptions {
  duration?: number;
  width?: number;
  height?: number;
  onProgress?: (progress: number) => void;
}

function pickMime(): string {
  const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  if (typeof MediaRecorder === "undefined") return "video/webm";
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "video/webm";
}

export async function renderRunVideo(run: Run, options: VideoRenderOptions = {}): Promise<Blob> {
  if (typeof MediaRecorder === "undefined") throw new Error("This browser cannot record video. Try Safari, Chrome or Edge.");
  const duration = Math.max(2, Math.min(options.duration ?? run.duration ?? 6, 12));
  const dims = artDimensions(run.aspect, 960);
  const width = options.width ?? dims.width;
  const height = options.height ?? dims.height;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable in this browser.");
  const image = await loadSvgImage(buildArtwork(specFromRun(run)));
  const stream = canvas.captureStream(30);
  let audioContext: AudioContext | null = null;
  let destination: MediaStreamAudioDestinationNode | null = null;
  if (run.settings.audio) {
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        audioContext = new AudioContextClass();
        destination = audioContext.createMediaStreamDestination();
        const gain = audioContext.createGain();
        gain.gain.value = 0.045;
        gain.connect(destination);
        const bass = audioContext.createOscillator();
        bass.type = "sine";
        bass.frequency.value = 55;
        bass.connect(gain);
        bass.start();
        const fifth = audioContext.createOscillator();
        fifth.type = "triangle";
        fifth.frequency.value = 110;
        fifth.connect(gain);
        fifth.start();
        destination.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
    } catch {
      audioContext = null;
    }
  }
  const mimeType = pickMime();
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });
  recorder.start(200);
  const words = run.prompt.replace(/\s+/g, " ").split(" ").filter(Boolean);
  const caption = words.slice(0, 12).join(" ");
  const started = performance.now();
  let frame = 0;
  const paint = () => {
    const elapsed = (performance.now() - started) / 1000;
    const t = Math.min(elapsed / duration, 1);
    const zoom = 1.02 + t * 0.06;
    context.fillStyle = "#08080a";
    context.fillRect(0, 0, width, height);
    context.save();
    context.translate(width / 2 - (width * zoom) / 2, height / 2 - (height * zoom) / 2);
    context.drawImage(image, 0, 0, width * zoom, height * zoom);
    context.restore();
    const gradient = context.createLinearGradient(0, height * 0.55, 0, height);
    gradient.addColorStop(0, "rgba(4,4,6,0)");
    gradient.addColorStop(1, "rgba(4,4,6,0.88)");
    context.fillStyle = gradient;
    context.fillRect(0, height * 0.5, width, height * 0.5);
    context.fillStyle = "rgba(247,244,236,0.68)";
    context.font = `600 ${Math.round(width * 0.018)}px Inter, sans-serif`;
    context.fillText("GURUSTUDIO / LOCAL PREVIEW RENDER", width * 0.06, height * 0.07);
    context.fillStyle = "#f7f4ec";
    context.font = `600 ${Math.round(width * 0.033)}px Inter, sans-serif`;
    const maxWidth = width * 0.86;
    const lineWords = caption.split(" ");
    let line = "";
    let lineY = height * 0.84;
    for (const word of lineWords) {
      const test = (line + " " + word).trim();
      if (context.measureText(test).width > maxWidth && line) {
        context.fillText(line, width * 0.06, lineY);
        lineY += width * 0.045;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) context.fillText(line, width * 0.06, lineY);
    context.fillStyle = "rgba(247,244,236,0.35)";
    context.fillRect(width * 0.06, height * 0.925, width * 0.88, 2);
    context.fillStyle = "#34d399";
    context.fillRect(width * 0.06, height * 0.925, width * 0.88 * t, 2);
    options.onProgress?.(t);
    if (t < 1) {
      frame = requestAnimationFrame(paint);
    } else {
      if (recorder.state !== "inactive") recorder.stop();
    }
  };
  frame = requestAnimationFrame(paint);
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, (duration + 1.5) * 1000));
  await Promise.race([stopped, timeout]);
  cancelAnimationFrame(frame);
  if (recorder.state !== "inactive") recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());
  if (audioContext) await audioContext.close().catch(() => undefined);
  return new Blob(chunks, { type: mimeType.split(";")[0] });
}

export async function downloadRunVideo(run: Run, onProgress?: (progress: number) => void): Promise<void> {
  const blob = await renderRunVideo(run, { onProgress });
  downloadBlob(blob, `${slugify(run.title) || "gurustudio"}-${run.seed}.webm`);
}

export function storyboardToSrt(plan: StoryboardPlan): string {
  let cursor = 0;
  let index = 1;
  const blocks: string[] = [];
  const stamp = (value: number) => {
    const h = Math.floor(value / 3600).toString().padStart(2, "0");
    const m = Math.floor((value % 3600) / 60).toString().padStart(2, "0");
    const s = Math.floor(value % 60).toString().padStart(2, "0");
    const ms = Math.floor((value % 1) * 1000).toString().padStart(3, "0");
    return `${h}:${m}:${s},${ms}`;
  };
  for (const shot of plan.shots) {
    const end = cursor + shot.duration;
    blocks.push(`${index}\n${stamp(cursor)} --> ${stamp(end)}\n${shot.title}: ${shot.description}`);
    cursor = end;
    index += 1;
  }
  return `${blocks.join("\n\n")}\n`;
}

export function downloadStoryboardSrt(plan: StoryboardPlan): void {
  downloadBlob(new Blob([storyboardToSrt(plan)], { type: "text/plain;charset=utf-8" }), `${slugify(plan.title) || "storyboard"}.srt`);
}

export interface AvatarPack {
  zip: Blob;
  count: number;
  previews: string[];
  contactSheet: string;
}

const ANGLES = [
  ["front", "Front", 1, 0, 0],
  ["three-quarter-left", "Three quarter left", 1.06, -0.04, 0],
  ["three-quarter-right", "Three quarter right", 1.06, 0.04, 0],
  ["profile-left", "Profile left", 1.12, -0.1, 0],
  ["profile-right", "Profile right", 1.12, 0.1, 0],
  ["low-angle", "Low angle", 1.15, 0, 0.06],
  ["high-angle", "High angle", 1.15, 0, -0.06],
  ["close-up", "Close up", 1.55, 0, -0.14],
  ["wide", "Wide", 0.82, 0, 0.04],
  ["seated", "Seated", 1.08, 0.02, 0.1],
  ["detail", "Detail", 1.8, -0.02, -0.1],
  ["back-of-head", "Back of head", 1.08, 0, 0.03],
  ["mirror", "Mirror", 0.95, 0, 0],
  ["hero", "Hero", 1.25, 0, -0.06]
] as const;

function loadFileImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    image.src = url;
  });
}

function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number, zoom: number, offsetX: number, offsetY: number) {
  const scale = Math.max(width / image.width, height / image.height) * zoom;
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  const x = (width - drawWidth) / 2 + offsetX * width;
  const y = (height - drawHeight) / 2 + offsetY * height;
  context.drawImage(image, x, y, drawWidth, drawHeight);
}

export async function buildAvatarPack(file: File, name: string, onProgress?: (p: number) => void): Promise<AvatarPack> {
  const image = await loadFileImage(file);
  const width = 768;
  const height = 1024;
  const files: Record<string, Uint8Array> = {};
  const previews: string[] = [];
  const sheet = document.createElement("canvas");
  sheet.width = 1536;
  sheet.height = 1024;
  const sheetContext = sheet.getContext("2d");
  if (!sheetContext) throw new Error("Canvas is unavailable.");
  sheetContext.fillStyle = "#08080a";
  sheetContext.fillRect(0, 0, sheet.width, sheet.height);
  for (let index = 0; index < ANGLES.length; index += 1) {
    const [id, label, zoom, offsetX, offsetY] = ANGLES[index];
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#101014");
    gradient.addColorStop(1, "#23232a");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    context.save();
    if (id === "mirror") {
      context.translate(width, 0);
      context.scale(-1, 1);
    }
    drawCover(context, image, width, height, zoom, offsetX, offsetY);
    context.restore();
    const shade = context.createLinearGradient(0, height * 0.55, 0, height);
    shade.addColorStop(0, "rgba(8,8,10,0)");
    shade.addColorStop(1, "rgba(8,8,10,0.88)");
    context.fillStyle = shade;
    context.fillRect(0, height * 0.5, width, height * 0.5);
    context.strokeStyle = "rgba(247,244,236,0.16)";
    context.strokeRect(24, 24, width - 48, height - 48);
    context.fillStyle = "#f7f4ec";
    context.font = "600 32px Inter, sans-serif";
    context.fillText(label.toUpperCase(), 48, height - 118);
    context.fillStyle = "rgba(247,244,236,0.55)";
    context.font = "500 19px Inter, sans-serif";
    context.fillText(`GURUSTUDIO / ${name.toUpperCase()} / ANGLE ${String(index + 1).padStart(2, "0")}`, 48, height - 82);
    context.fillStyle = "#34d399";
    context.fillRect(48, height - 54, 72, 3);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not encode an angle.");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const filename = `angles/${String(index + 1).padStart(2, "0")}-${id}.png`;
    files[filename] = bytes;
    if (index < 6) previews.push(URL.createObjectURL(blob));
    const tileWidth = sheet.width / 4;
    const tileHeight = sheet.height / 4;
    const x = (index % 4) * tileWidth;
    const y = Math.floor(index / 4) * tileHeight;
    sheetContext.drawImage(canvas, x, y, tileWidth, tileHeight);
    onProgress?.((index + 1) / (ANGLES.length + 1));
  }
  const sheetBlob = await new Promise<Blob | null>((resolve) => sheet.toBlob(resolve, "image/png"));
  let contactSheet = "";
  if (sheetBlob) {
    files["contact-sheet.png"] = new Uint8Array(await sheetBlob.arrayBuffer());
    contactSheet = URL.createObjectURL(sheetBlob);
  }
  files["README.txt"] = strToU8(`GURUSTUDIO AVATAR PACK\n\nCharacter: ${name}\nAngles: ${ANGLES.length}\n\nThis pack was composed locally from the uploaded source image. Each angle is a camera-framed crop and grade, intended as a reference sheet and storyboard input. For photoreal identity-preserving angles, connect a diffusion provider in Models.\n\nFiles are 768 x 1024 PNG with a transparent-safe 24 px safe margin.\n`);
  const zipped = zipSync(files, { level: 6 });
  onProgress?.(1);
  return {
    zip: new Blob([zipped as BlobPart], { type: "application/zip" }),
    count: ANGLES.length,
    previews,
    contactSheet
  };
}

export function downloadAvatarPack(pack: AvatarPack, name: string): void {
  downloadBlob(pack.zip, `${slugify(name) || "avatar"}-angles.zip`);
}

export function renderVoiceWav(seed: number, duration = 6): Blob {
  const samples = composeScore({ seed, duration, bpm: 64, sparse: true });
  return pcmToWav(samples);
}
