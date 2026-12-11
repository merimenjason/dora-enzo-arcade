// House-style check for menu icons. Games 1 to 120 are the house style; every icon from game 123 on must measure
// like them, so a new icon that drifts (thin outlines, a tall busy scene, a different painter's finish) fails here
// instead of being spotted in the menu. Games 121 and 122 are deliberately different and are not checked.
// The limits are worked out from the house icons on every run, so repainting an old icon moves them with it.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

/** decode an 8-bit, non-interlaced RGB or RGBA PNG to { w, h, px: Uint8Array RGBA } */
function png(file) {
  const b = readFileSync(file); let o = 8, w = 0, h = 0, type = 0; const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9]; if (d[8] !== 8 || d[12] !== 0 || (type !== 6 && type !== 2)) throw new Error(`${file}: only 8-bit non-interlaced RGB/RGBA PNGs are read`); }
    if (t === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  const bpp = type === 6 ? 4 : 3, stride = w * bpp, raw = inflateSync(Buffer.concat(idat)), out = new Uint8Array(w * h * bpp);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[row + x - bpp] : 0, up = y ? out[row - stride + x] : 0, c = y && x >= bpp ? out[row - stride + x - bpp] : 0;
      let p = src[x];
      if (f === 1) p += a; else if (f === 2) p += up; else if (f === 3) p += (a + up) >> 1;
      else if (f === 4) { const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c); p += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      out[row + x] = p & 255;
    }
  }
  if (bpp === 4) return { w, h, px: out };
  const px = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { px.set(out.subarray(i * 3, i * 3 + 3), i * 4); px[i * 4 + 3] = 255; } return { w, h, px };
}

/** outline: the share of solid pixels that are dark (the thick dark-brown outline); fill: solid share of the square; aspect: painted width / height */
function measure(file) {
  const { w, h, px } = png(file); let solid = 0, dark = 0, x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, a = px[i + 3];
    if (a > 25) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (a > 204) { solid++; if (.299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2] < 56) dark++; }
  }
  return { outline: dark / solid, fill: solid / (w * h), aspect: (x1 - x0 + 1) / (y1 - y0 + 1) };
}

const rows = [...readFileSync(new URL('../README.md', import.meta.url), 'utf8').matchAll(/^\| (\d+) \| [^|]+ \| `\/([a-z0-9-]+)` \|/gm)].map((m) => [+m[1], m[2]]);
const icons = new Set([...readFileSync(new URL('../app/arcade-icons.ts', import.meta.url), 'utf8').matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]));
const at = (n, slug) => icons.has(slug) ? { n, slug, ...measure(new URL(`../public/arcade/icons/${slug}.png`, import.meta.url)) } : null;
const house = rows.filter(([n]) => n <= 120).map(([n, s]) => at(n, s)).filter(Boolean);
const pct = (k, p) => { const v = house.map((r) => r[k]).sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))]; };
const median = (k) => pct(k, .5);
// the outline floor is a share of the house median, not a percentile, so one or two outline-free house icons do not lower it
const lim = { outline: [median('outline') * .3, Infinity], fill: [pct('fill', .025) * .95, pct('fill', .975) * 1.05], aspect: [pct('aspect', .025) * .95, pct('aspect', .975) * 1.05] };   // 5% slack at the edges
const why = { outline: 'the thick dark outline is missing or too thin', fill: 'it fills the square more or less than the house icons do', aspect: 'the vignette is a different shape (house icons are wide and compact)' };

let fails = 0, n = 0;
for (const [num, slug] of rows.filter(([n]) => n >= 123)) {
  const r = at(num, slug); if (!r) continue; n++;
  for (const k of Object.keys(lim)) {
    const [lo, hi] = lim[k];
    if (r[k] < lo || r[k] > hi) { fails++; console.error(`icon style: game ${num} ${slug}: ${k} ${r[k].toFixed(3)} outside ${lo.toFixed(3)}–${hi === Infinity ? '∞' : hi.toFixed(3)}: ${why[k]}`); }
  }
}
if (fails) { console.error(`icon style: ${fails} failure(s). Repaint with the house-style prompt in art/arcade-icons/high-resolution-icons.md and the pips/market references (AGENTS.md "Icon style").`); process.exit(1); }
console.log(`icon style: ${n} icons from game 123 on match the house style of games 1–120 (outline ≥ ${lim.outline[0].toFixed(3)}, fill ${lim.fill.map((v) => v.toFixed(2)).join('–')}, aspect ${lim.aspect.map((v) => v.toFixed(2)).join('–')})`);
