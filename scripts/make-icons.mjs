import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd(), 'static/icons');
mkdirSync(root, { recursive: true });

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
function crc32(buffer) { let c = 0xffffffff; for (let i = 0; i < buffer.length; i++) c = crcTable[(c ^ buffer[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const length = Buffer.alloc(4); length.writeUInt32BE(data.length, 0); const body = Buffer.concat([Buffer.from(type, 'ascii'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0); return Buffer.concat([length, body, crc]); }
function png(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6; header[10] = 0; header[11] = 0; header[12] = 0;
  const stride = size * 4 + 1; const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) { raw[y * stride] = 0; rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4); }
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function mix(a, b, t) { return a + (b - a) * t; }
function glyph(x, y) {
  const dx = x - 0.5, dy = y - 0.475;
  const radius = Math.hypot(dx, dy);
  const ring = Math.abs(radius - 0.228) < 0.041;
  if (ring) { const angle = Math.atan2(dy, dx); if (!(angle > -0.62 && angle < 0.43)) return true; }
  if (x >= 0.49 && x <= 0.72 && Math.abs(y - 0.475) < 0.041) return true;
  return false;
}
function render(size, maskable) {
  const ss = 3, big = size * ss;
  const out = Buffer.alloc(size * size * 4);
  const radius = maskable ? 0 : 0.225;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = (px + (sx + 0.5) / ss) / size;
          const y = (py + (sy + 0.5) / ss) / size;
          let inside = true;
          if (radius > 0) {
            const cx = Math.min(Math.max(x, radius), 1 - radius);
            const cy = Math.min(Math.max(y, radius), 1 - radius);
            inside = Math.hypot(x - cx, y - cy) <= radius;
          }
          if (!inside) continue;
          const glow = Math.max(0, 1 - Math.hypot(x - 0.32, y - 0.18) / 0.78);
          let pr = mix(8, 19, y * 0.5), pg = mix(8, 20, y * 0.5), pb = mix(10, 13, y * 0.5);
          pr += 18 * glow * glow; pg += 26 * glow * glow; pb += 3 * glow * glow;
          const edge = radius > 0 ? Math.min(x, y, 1 - x, 1 - y) : 1;
          if (radius > 0 && edge < 0.006) { pr = 33; pg = 38; pb = 12; }
          if (glyph(x, y)) { pr = 215; pg = 255; pb = 72; }
          const halo = Math.abs(Math.hypot(x - 0.5, y - 0.475) - 0.228) < 0.075 && !glyph(x, y);
          if (halo) { pr += 8; pg += 12; pb += 2; }
          r += pr; g += pg; b += pb; a += 255;
        }
      }
      const count = ss * ss;
      const index = (py * size + px) * 4;
      out[index] = Math.round(r / count); out[index + 1] = Math.round(g / count); out[index + 2] = Math.round(b / count); out[index + 3] = Math.round(a / count);
    }
  }
  return out;
}

for (const size of [192, 512]) writeFileSync(resolve(root, `icon-${size}.png`), png(size, render(size, false)));
writeFileSync(resolve(root, 'icon-maskable-512.png'), png(512, render(512, true)));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><radialGradient id="g" cx=".3" cy=".15" r=".9"><stop offset="0" stop-color="#d7ff48" stop-opacity=".16"/><stop offset=".7" stop-color="#d7ff48" stop-opacity="0"/></radialGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0b0b0e"/><stop offset="1" stop-color="#141510"/></linearGradient></defs>
<rect width="512" height="512" rx="115" fill="url(#b)"/><rect width="512" height="512" rx="115" fill="url(#g)"/>
<path d="M366 305 A122 122 0 1 0 350 158" fill="none" stroke="#d7ff48" stroke-width="42" stroke-linecap="round"/>
<rect x="256" y="214" width="120" height="42" rx="21" fill="#d7ff48"/>
<circle cx="388" cy="366" r="9" fill="#d7ff48" opacity=".55"/><circle cx="410" cy="390" r="5" fill="#d7ff48" opacity=".3"/>
</svg>`;
writeFileSync(resolve(root, 'icon.svg'), svg);
console.log('icons written');
