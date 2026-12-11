import type { StudioSlug } from '$lib/types';
import { escapeXml, truncate } from '$lib/utils/format';
import { mulberry32, palette, seedFrom } from '$lib/utils/random';

export interface ArtworkSpec {
  seed: number;
  studio: StudioSlug;
  title: string;
  prompt: string;
  accent: string;
  aspect: string;
  kind?: string;
  label?: string;
  /** Suppress the drawn title/label/kind text (caption is overlaid by the caller). */
  bare?: boolean;
}

/** Real generated stills shipped with the app, used in place of procedural cover art. */
export const ARTWORK_STILLS = [
  '/renders/signal-dish.jpg',
  '/renders/signal-face.jpg',
  '/renders/signal-dish-dawn.jpg',
  '/renders/lagos-rooftop.jpg',
  '/renders/sahara-bottle.jpg',
  '/renders/sahara-car.jpg',
  '/renders/orbit-kids.jpg',
  '/renders/orbit-cockpit.jpg',
  '/renders/lowtide-vinyl.jpg',
  '/renders/lowtide-keyboard.jpg'
] as const;

/** Deterministic real-still pick for a seed, so covers/moments/shots show real frames. */
export function stillForSeed(seed: number): string {
  return ARTWORK_STILLS[Math.abs(Math.floor(seed)) % ARTWORK_STILLS.length];
}

export function artDimensions(aspect: string, longEdge = 1440) {
  switch (aspect) {
    case "9:16": return { width: Math.round(longEdge * 0.5625), height: longEdge };
    case "4:5": return { width: Math.round(longEdge * 0.8), height: longEdge };
    case "3:4": return { width: Math.round(longEdge * 0.75), height: longEdge };
    case "1:1": return { width: longEdge, height: longEdge };
    case "4:3": return { width: longEdge, height: Math.round(longEdge * 0.75) };
    default: return { width: longEdge, height: Math.round(longEdge * 0.5625) };
  }
}

function wrap(text: string, max = 26): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > max && current) {
      lines.push(current);
      current = word;
    } else {
      current = (current + " " + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function titleBlock(spec: ArtworkSpec, width: number, height: number, light: string, muted: string, margin: number): string {
  const size = width > height ? Math.round(width * 0.052) : Math.round(width * 0.072);
  const lines = wrap(spec.title.toUpperCase(), width > height ? 28 : 20);
  const lineHeight = size * 0.95;
  const baseY = height - margin - 34;
  const startY = baseY - (lines.length - 1) * lineHeight;
  const title = lines.map((line, index) => `<text x="${margin}" y="${startY + index * lineHeight}" font-family="Inter, Helvetica, Arial, sans-serif" font-weight="600" font-size="${size}" letter-spacing="${-size * 0.03}" fill="${light}" opacity="0.96">${escapeXml(line)}</text>`).join("");
  const label = escapeXml((spec.label ?? `${spec.studio.toUpperCase()} / GURUSTUDIO`).toUpperCase());
  const tiny = Math.round(size * 0.24);
  return `${title}<text x="${margin}" y="${baseY + 28}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="${tiny}" letter-spacing="3" fill="${muted}">${label}</text><text x="${width - margin}" y="${baseY + 28}" text-anchor="end" font-family="Inter, Helvetica, Arial, sans-serif" font-size="${tiny}" letter-spacing="2" fill="${muted}">${escapeXml((spec.kind ?? "STUDY 01").toUpperCase())}</text>`;
}

function silhouette(cx: number, base: number, scale: number, fill: string, opacity = 1): string {
  const head = scale * 0.62;
  return `<g opacity="${opacity}" fill="${fill}"><circle cx="${cx}" cy="${base - scale * 1.9}" r="${head}" /><path d="M ${cx - scale * 1.75} ${base} Q ${cx - scale * 1.4} ${base - scale * 1.35} ${cx - scale * 0.7} ${base - scale * 1.36} L ${cx + scale * 0.7} ${base - scale * 1.36} Q ${cx + scale * 1.4} ${base - scale * 1.35} ${cx + scale * 1.75} ${base} Z" /></g>`;
}

function sceneLayer(studio: StudioSlug, width: number, height: number, colors: [string, string, string], random: () => number, title = "SHORT"): string {
  const [dark, mid, light] = colors;
  const horizon = height * (0.54 + random() * 0.08);
  const orbX = width * (0.55 + random() * 0.18);
  const orbY = horizon - height * (0.1 + random() * 0.06);
  const orbR = width * (0.1 + random() * 0.07);
  const waves = Array.from({ length: 30 }, (_, i) => {
    const x = width * 0.1 + (i / 30) * width * 0.8;
    const h = (0.02 + random() * 0.16) * height;
    return `<rect x="${x}" y="${height * 0.68 - h / 2}" width="${width * 0.008}" height="${h}" rx="2" fill="${light}" opacity="${0.18 + random() * 0.55}"/>`;
  }).join("");
  const rings = Array.from({ length: 6 }, (_, i) => `<circle cx="${width * 0.5}" cy="${height * 0.4}" r="${width * (0.06 + i * 0.05)}" fill="none" stroke="${i % 2 ? light : mid}" stroke-width="1" opacity="${0.46 - i * 0.05}"/>`).join("");
  const grid = Array.from({ length: 9 }, (_, i) => `<line x1="0" y1="${(height / 9) * i}" x2="${width}" y2="${(height / 9) * i}" stroke="${light}" stroke-width="1" opacity="0.045"/>`).join("");
  const cards = Array.from({ length: 9 }, (_, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cw = width * 0.22;
    const ch = height * 0.18;
    const x = width * 0.08 + col * (cw + width * 0.03);
    const y = height * 0.15 + row * (ch + height * 0.03);
    return `<g><rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="url(#tile)" stroke="${light}" stroke-width="1" opacity="0.9"/>${silhouette(x + cw / 2, y + ch * 0.9, cw * 0.17, dark, 0.9)}<text x="${x + 8}" y="${y + ch - 8}" font-family="Inter, Arial, sans-serif" font-size="${width * 0.008}" letter-spacing="2" fill="${light}" opacity="0.55">${String(i + 1).padStart(2, "0")} / ${["FRONT", "3/4", "PROFILE", "BACK", "LOW", "HIGH", "SEATED", "WALK", "DETAIL"][i]}</text></g>`;
  }).join("");
  const nodes = [[0.18, 0.35], [0.4, 0.24], [0.4, 0.55], [0.62, 0.34], [0.62, 0.68], [0.84, 0.47]].map(([x, y], i) => `<g><circle cx="${width * x}" cy="${height * y}" r="${width * 0.043}" fill="#0b0b0e" stroke="${i % 2 ? mid : light}" stroke-width="1.5"/><text x="${width * x}" y="${height * y + width * 0.007}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${width * 0.017}" fill="${light}">${i + 1}</text></g>`).join("");
  const seams = `<rect x="0" y="${height * 0.5 - 3}" width="${width}" height="6" fill="${light}" opacity="0.8"/>`;
  const shortFaces = `${silhouette(width * 0.38, height * 0.47, width * 0.09, dark, 0.9)}${silhouette(width * 0.66, height * 0.97, width * 0.09, dark, 0.9)}`;

  switch (studio) {
    case "cinema":
      return `<rect width="${width}" height="${height}" fill="url(#sky)"/><circle cx="${orbX}" cy="${orbY}" r="${orbR * 2}" fill="${mid}" opacity="0.16" filter="url(#soft)"/><circle cx="${orbX}" cy="${orbY}" r="${orbR}" fill="${light}" opacity="0.78"/><rect y="${horizon}" width="${width}" height="${height - horizon}" fill="url(#haze)" opacity="0.55"/><path d="M 0 ${height} L ${width * 0.16} ${horizon + height * 0.04} L ${width * 0.3} ${horizon + height * 0.13} L ${width * 0.5} ${horizon + height * 0.02} L ${width * 0.72} ${horizon + height * 0.15} L ${width} ${horizon + height * 0.06} L ${width} ${height} Z" fill="#050506"/><path d="M ${orbX} ${orbY} L ${width * 0.2} ${height} L ${width * 0.46} ${height} Z" fill="url(#beam)" opacity="0.22"/>${silhouette(width * 0.22, height * 0.9, width * 0.03, dark, 0.9)}<line x1="0" y1="${height * 0.06}" x2="${width}" y2="${height * 0.06}" stroke="${light}" opacity="0.2"/><line x1="0" y1="${height * 0.94}" x2="${width}" y2="${height * 0.94}" stroke="${light}" opacity="0.2"/>`;
    case "image":
      return `<rect width="${width}" height="${height}" fill="url(#portraitSky)"/><circle cx="${width * 0.72}" cy="${height * 0.25}" r="${width * 0.28}" fill="${mid}" opacity="0.25" filter="url(#soft)"/><path d="M 0 ${height} C ${width * 0.2} ${height * 0.6}, ${width * 0.38} ${height * 0.6}, ${width * 0.52} ${height * 0.64} C ${width * 0.72} ${height * 0.68}, ${width * 0.84} ${height * 0.55}, ${width} ${height * 0.72} L ${width} ${height} Z" fill="#070708"/>${silhouette(width * 0.48, height * 0.92, width * 0.16, "#08080a", 0.92)}<rect x="${width * 0.06}" y="${height * 0.07}" width="${width * 0.88}" height="${height * 0.86}" fill="none" stroke="${light}" opacity="0.14"/>`;
    case "art":
      return `<rect width="${width}" height="${height}" fill="url(#artBg)"/><circle cx="${width * 0.58}" cy="${height * 0.4}" r="${width * 0.24}" fill="${mid}" opacity="0.85"/><circle cx="${width * 0.68}" cy="${height * 0.46}" r="${width * 0.17}" fill="${light}" opacity="0.22"/><rect x="${width * 0.1}" y="${height * 0.18}" width="${width * 0.22}" height="${height * 0.62}" fill="${light}" opacity="0.12" transform="rotate(-7 ${width * 0.2} ${height * 0.4})"/><path d="M ${width * 0.08} ${height * 0.78} Q ${width * 0.5} ${height * 0.5}, ${width * 0.92} ${height * 0.82}" fill="none" stroke="${light}" stroke-width="${width * 0.003}" opacity="0.45"/><line x1="${width * 0.08}" y1="${height * 0.14}" x2="${width * 0.92}" y2="${height * 0.14}" stroke="${light}" opacity="0.18"/>`;
    case "music":
      return `<rect width="${width}" height="${height}" fill="url(#musicBg)"/><circle cx="${width * 0.74}" cy="${height * 0.33}" r="${width * 0.19}" fill="#050506" stroke="${light}" opacity="0.9"/><circle cx="${width * 0.74}" cy="${height * 0.33}" r="${width * 0.13}" fill="none" stroke="${mid}" stroke-width="${width * 0.012}" opacity="0.55"/><circle cx="${width * 0.74}" cy="${height * 0.33}" r="${width * 0.012}" fill="${light}"/>${waves}<text x="${width * 0.08}" y="${height * 0.12}" font-family="Inter, Arial, sans-serif" font-size="${width * 0.015}" letter-spacing="4" fill="${light}" opacity="0.6">GURUSTUDIO RECORDS / 001</text>`;
    case "voice":
      return `<rect width="${width}" height="${height}" fill="url(#voiceBg)"/>${rings}<polyline points="${Array.from({ length: 64 }, (_, i) => `${width * 0.18 + (i / 64) * width * 0.64},${height * 0.4 + Math.sin(i * 0.55) * (0.015 + random() * 0.025) * height}`).join(" ")}" fill="none" stroke="${light}" stroke-width="${width * 0.004}" stroke-linecap="round" opacity="0.9"/><circle cx="${width * 0.5}" cy="${height * 0.4}" r="${width * 0.024}" fill="${light}"/>`;
    case "shorts":
      return `<rect width="${width}" height="${height}" fill="#08080a"/><rect width="${width}" height="${height * 0.5 - 3}" fill="url(#shortTop)"/><rect y="${height * 0.5 + 3}" width="${width}" height="${height * 0.5 - 3}" fill="url(#shortBottom)"/>${seams}${shortFaces}<rect x="${width * 0.07}" y="${height * 0.54}" width="${width * 0.86}" height="${height * 0.07}" fill="#050505" opacity="0.86"/><text x="${width * 0.09}" y="${height * 0.588}" font-family="Inter, Arial, sans-serif" font-size="${width * 0.028}" font-weight="600" fill="#ffffff">${escapeXml(truncate(title, 42).toUpperCase())}</text>`;
    case "marketing":
      return `<rect width="${width}" height="${height}" fill="url(#productBg)"/><ellipse cx="${width * 0.52}" cy="${height * 0.88}" rx="${width * 0.28}" ry="${height * 0.06}" fill="#000" opacity="0.55" filter="url(#soft)"/><rect x="${width * 0.44}" y="${height * 0.36}" width="${width * 0.12}" height="${height * 0.36}" rx="${width * 0.018}" fill="url(#glass)"/><rect x="${width * 0.465}" y="${height * 0.31}" width="${width * 0.07}" height="${height * 0.055}" rx="${width * 0.01}" fill="${light}" opacity="0.55"/><rect x="${width * 0.39}" y="${height * 0.72}" width="${width * 0.22}" height="${height * 0.12}" fill="#0b0b0d" stroke="${light}" opacity="0.9"/><circle cx="${width * 0.76}" cy="${height * 0.24}" r="${width * 0.18}" fill="${mid}" opacity="0.28" filter="url(#soft)"/>`;
    case "avatars":
      return `<rect width="${width}" height="${height}" fill="url(#avatarBg)"/>${cards}`;
    case "clipping":
      return `<rect width="${width}" height="${height}" fill="#08080a"/><rect x="${width * 0.08}" y="${height * 0.12}" width="${width * 0.34}" height="${height * 0.62}" fill="url(#clipWide)"/><rect x="${width * 0.46}" y="${height * 0.12}" width="${width * 0.46}" height="${height * 0.62}" fill="url(#clipTall)"/><rect x="${width * 0.46}" y="${height * 0.12}" width="${width * 0.46}" height="${height * 0.62}" fill="none" stroke="${light}" stroke-width="2"/><rect x="${width * 0.5}" y="${height * 0.6}" width="${width * 0.38}" height="${height * 0.075}" fill="#050505" opacity="0.86"/><text x="${width * 0.52}" y="${height * 0.65}" font-family="Inter, Arial, sans-serif" font-size="${width * 0.022}" font-weight="600" fill="#fff">STOP SHRINKING THE WIDE SHOT</text>`;
    case "workflows":
      return `<rect width="${width}" height="${height}" fill="url(#flowBg)"/>${grid}<path d="M ${width * 0.225} ${height * 0.35} L ${width * 0.355} ${height * 0.26} M ${width * 0.225} ${height * 0.37} L ${width * 0.355} ${height * 0.53} M ${width * 0.445} ${height * 0.26} L ${width * 0.575} ${height * 0.34} M ${width * 0.445} ${height * 0.53} L ${width * 0.575} ${height * 0.65} M ${width * 0.665} ${height * 0.37} L ${width * 0.79} ${height * 0.46} M ${width * 0.665} ${height * 0.66} L ${width * 0.79} ${height * 0.5}" stroke="${light}" stroke-width="1" opacity="0.35" stroke-dasharray="4 6"/>${nodes}`;
    case "podcast":
      return `<rect width="${width}" height="${height}" fill="url(#podBg)"/><circle cx="${width * 0.36}" cy="${height * 0.45}" r="${width * 0.14}" fill="${mid}" opacity="0.45" filter="url(#soft)"/><circle cx="${width * 0.64}" cy="${height * 0.45}" r="${width * 0.14}" fill="${light}" opacity="0.2" filter="url(#soft)"/><rect x="${width * 0.15}" y="${height * 0.56}" width="${width * 0.7}" height="${height * 0.06}" rx="${height * 0.03}" fill="#000" opacity="0.5"/>${Array.from({ length: 34 }, (_, i) => `<rect x="${width * 0.17 + i * width * 0.019}" y="${height * 0.59 - Math.abs(Math.sin(i * 0.7)) * height * 0.05}" width="${width * 0.008}" height="${height * 0.03 + Math.abs(Math.sin(i * 0.7)) * height * 0.06}" rx="2" fill="${light}" opacity="${0.3 + (i % 3) * 0.2}"/>`).join("")}`;
    default:
      return `<rect width="${width}" height="${height}" fill="url(#artBg)"/><circle cx="${width * 0.6}" cy="${height * 0.38}" r="${width * 0.3}" fill="${mid}" opacity="0.4" filter="url(#soft)"/><path d="M 0 ${height * 0.8} Q ${width * 0.5} ${height * 0.4}, ${width} ${height * 0.72} L ${width} ${height} L 0 ${height} Z" fill="#050506" opacity="0.75"/>`;
  }
}

export function buildArtwork(spec: ArtworkSpec): string {
  const { width, height } = artDimensions(spec.aspect);
  const random = mulberry32(spec.seed || seedFrom(spec.title));
  const colors = palette(spec.seed || seedFrom(spec.title));
  const [dark, mid, light] = colors;
  const accent = spec.accent || light;
  const margin = Math.round(width * 0.065);
  const layer = sceneLayer(spec.studio, width, height, colors, random, spec.title);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(spec.title)}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.55" stop-color="${mid}"/><stop offset="1" stop-color="${light}" stop-opacity="0.55"/></linearGradient>
      <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}" stop-opacity="0.38"/><stop offset="1" stop-color="${dark}" stop-opacity="0"/></linearGradient>
      <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}" stop-opacity="0.8"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></linearGradient>
      <linearGradient id="portraitSky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.6" stop-color="${mid}" stop-opacity="0.7"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="artBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.7" stop-color="${mid}" stop-opacity="0.55"/><stop offset="1" stop-color="${light}" stop-opacity="0.28"/></linearGradient>
      <linearGradient id="musicBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.65" stop-color="${mid}" stop-opacity="0.4"/><stop offset="1" stop-color="${light}" stop-opacity="0.3"/></linearGradient>
      <linearGradient id="voiceBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="1" stop-color="${mid}" stop-opacity="0.5"/></linearGradient>
      <linearGradient id="shortTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <linearGradient id="shortBottom" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="productBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.5" stop-color="${mid}" stop-opacity="0.65"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}" stop-opacity="0.8"/><stop offset="0.5" stop-color="${mid}" stop-opacity="0.5"/><stop offset="1" stop-color="${light}" stop-opacity="0.25"/></linearGradient>
      <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mid}" stop-opacity="0.35"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="avatarBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.6" stop-color="${mid}" stop-opacity="0.3"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="clipWide" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mid}" stop-opacity="0.45"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <linearGradient id="clipTall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.7" stop-color="${mid}" stop-opacity="0.7"/><stop offset="1" stop-color="${light}" stop-opacity="0.3"/></linearGradient>
      <linearGradient id="flowBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="1" stop-color="${mid}" stop-opacity="0.28"/></linearGradient>
      <linearGradient id="podBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="0.6" stop-color="${mid}" stop-opacity="0.4"/><stop offset="1" stop-color="${dark}"/></linearGradient>
      <radialGradient id="accentGlow"><stop offset="0" stop-color="${accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
      <filter id="soft"><feGaussianBlur stdDeviation="${Math.round(width * 0.035)}"/></filter>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 0.12"/></feComponentTransfer></filter>
    </defs>
    ${layer}
    <rect width="${width}" height="${height}" fill="url(#accentGlow)" opacity="0.18" style="mix-blend-mode:screen"/>
    <rect width="${width}" height="${height}" filter="url(#grain)" opacity="0.62"/>
    <rect width="${width}" height="${height}" fill="none" stroke="${light}" stroke-opacity="0.1" stroke-width="1"/>
    ${spec.bare ? "" : titleBlock(spec, width, height, "#f7f4ec", "rgba(247,244,236,.55)", margin)}
    <text x="${width - margin}" y="${margin + 8}" text-anchor="end" font-family="Inter, Helvetica, Arial, sans-serif" font-size="${Math.round(width * 0.012)}" letter-spacing="3" fill="${light}" opacity="0.5">GURU / ${escapeXml(spec.studio.toUpperCase())} / ${(spec.seed % 999).toString().padStart(3, "0")}</text>
  </svg>`;
  return svg;
}

export function artworkDataUri(spec: ArtworkSpec): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildArtwork(spec))}`;
}