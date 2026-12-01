export function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seeded(seed: number | string): () => number {
  return mulberry32(typeof seed === "number" ? seed : hashString(seed));
}

export function pick<T>(list: T[], random: () => number): T {
  return list[Math.floor(random() * list.length) % list.length];
}

export function seedFrom(value: string): number {
  return hashString(value) || 1;
}

export const PALETTES: Array<[string, string, string]> = [
  ["#2b1b0f", "#e1a052", "#ffdf9e"],
  ["#081726", "#1f8aa6", "#b8fff0"],
  ["#1b0c19", "#8d3c62", "#ffb3cd"],
  ["#141508", "#70851e", "#e8ff8a"],
  ["#160e2a", "#6546b8", "#d8c8ff"],
  ["#1d1110", "#b84e2d", "#ffc6a8"],
  ["#081b19", "#22776b", "#a8ffe9"],
  ["#1f1a12", "#b49a63", "#f7e7bd"],
  ["#121212", "#5a5a5a", "#ededed"],
  ["#0b0917", "#4455c9", "#b7c4ff"]
];

export function palette(seed: number): [string, string, string] {
  const random = mulberry32(seed);
  return PALETTES[Math.floor(random() * PALETTES.length)];
}

export function accentFrom(seed: string | number): string {
  const colors = ["#d7ff48", "#8ac7ff", "#ff8caa", "#f4c76b", "#b8a1ff", "#ff6a3d"];
  const n = typeof seed === "number" ? seed : hashString(seed);
  return colors[n % colors.length];
}

export function uid(prefix = "id"): string {
  const random = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}
