// Still Warm: the rules. A real heat field on a grid: every body, print and sat-on log adds warmth that cools and spreads;
// the animals walk, hide and move on; Dora coaxes them out and leads them to Enzo's buggy before the ground warms at dawn.
// Deterministic and DOM-free: a seed and the same inputs replay a night exactly. Drawing is in lib/still-warm-scene.ts.
import { STAGES, type Species, type Stage } from './still-warm-stages.js';
export { STAGES };
export const TPS = 60, TILE = 30, COLS = 20, ROWS = 11, W = COLS * TILE, H = ROWS * TILE;
/** heat cells are 2 world pixels; the field steps every 8 ticks */
export const CELL = 2, FW = W / CELL, FH = H / CELL, HEAT_EVERY = 8, TC = TILE / CELL;
/** REACH: how far Dora's feet may be from the side of a hiding place. A place shows its own warmth at exactly this distance, so a glow always means Space works. BODY: the radius of Dora's feet */
export const REACH = 44, BODY = 5, KNOCK_COST = 5, SPEED = 1.2, LEAD = 1.75, SCARE = 140, TOP = 46, RANGE = 135, NIGHT_C = 20, DAWN_C = 33, SKIN_C = 34, BODY_C = 36.5, SAVE_KEY = 'still-warm-v1';
const COOL = 36, RAIN_COOL = 9, WATER_COOL = 0.5, NAV = 10, NW = W / NAV, NH = H / NAV;
export interface Pt { x: number; y: number }
export type SpotKind = 'log' | 'bush' | 'drain' | 'crate' | 'burrow' | 'hut' | 'mound' | 'tree' | 'stone' | 'engine' | 'lamp' | 'compost' | 'generator';
const SPOT: Record<string, SpotKind> = { L: 'log', B: 'bush', D: 'drain', C: 'crate', U: 'burrow', H: 'hut', M: 'mound', Y: 'tree', S: 'stone', Z: 'stone', E: 'engine', P: 'lamp', K: 'compost', G: 'generator' };
const DECOY = 'EPKGZ';
export interface Spot { id: string; kind: SpotKind; x: number; y: number; decoy: boolean; base: number; heat: number; leftT: number; who: Animal | null; spent: boolean; nap: boolean }
export type AState = 'walk' | 'bolt' | 'glide' | 'hide' | 'out' | 'follow' | 'home';
export interface Animal { id: number; x: number; y: number; face: number; state: AState; t: number; path: Pt[]; spot: Spot | null; to: Spot | null; stay: number; stride: number; side: number; wet: number; slips: number; moving: boolean; from: Pt; glideLen: number; scared: boolean }
/** one paw print: where, which way its toes point, and how warm it still is. k: its own foot, or a drip of water */
export interface Print { x: number; y: number; a: number; v: number; s: number; k: 'paw' | 'drip' }
export interface Input { x?: number; y?: number; act?: boolean }
export type Ev =
  | { k: 'found'; a: number; x: number; y: number } | { k: 'slip'; a: number; x: number; y: number } | { k: 'follow'; a: number }
  | { k: 'empty'; why: 'cold' | 'left' | 'decoy' | 'nothing'; cost: number; kind?: SpotKind; x: number; y: number } | { k: 'nospot' } | { k: 'almost'; kind: SpotKind } | { k: 'gathered' } | { k: 'running' } | { k: 'spent' } | { k: 'scare'; a: number; x: number; y: number }
  | { k: 'move'; a: number; x: number; y: number; bolt: boolean } | { k: 'hid'; a: number; x: number; y: number } | { k: 'step' }
  | { k: 'home'; a: number; n: number } | { k: 'drive' } | { k: 'win' } | { k: 'dawn' };
interface Rect { x0: number; y0: number; x1: number; y1: number }
type Dir = 'down' | 'up' | 'left' | 'right';
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hyp = Math.hypot;
export const isSpotChar = (c: string) => c in SPOT;

export class StillWarmGame {
  stage: Stage; map: string[]; t = 0; over: '' | 'win' | 'dawn' = ''; overT = 0;
  x = 0; y = 0; dir: Dir = 'down'; moving = false; pose: '' | 'coax' | 'empty' = ''; poseT = 0; walked = 0;
  spots: Spot[] = []; animals: Animal[] = []; solids: Rect[] = []; gates: Pt[] = []; roadY = 0; buggy = { x: 0, face: 1, moving: false, t: 0 }; gate: Pt = { x: 0, y: 0 };
  /** warmth of the ground, 0 to 1: what a print left; below 0 is a chill */
  heat = new Float32Array(FW * FH); prints: Print[] = []; home = 0; stats = { wrong: 0, moved: 0 };
  private act = new Uint8Array(COLS * ROWS); private cool = new Float32Array(COLS * ROWS); private nav: Uint8Array; private way: Record<string, Pt> = {};
  private rnd: () => number; private tick = 0; private trail: Pt[] = []; private dStride = 0; private slide = 0; private buggyTo: number;
  constructor(o: { stage?: number; seed?: number } = {}) {
    this.stage = STAGES[o.stage ?? 0]; this.map = this.stage.map; this.rnd = rng((o.seed ?? 1) * 7919 + this.stage.id * 131);
    const counts: Record<string, number> = {};
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = this.map[r][c], x = c * TILE + 15, y = r * TILE + 15;
      if (ch === '#') { const h = (dr: number, dc: number) => !this.map[r + dr]?.[c + dc] || '#=_'.includes(this.map[r + dr][c + dc]); this.solids.push({ x0: x - (h(0, -1) ? 15 : 10), y0: y - (h(-1, 0) ? 15 : 6), x1: x + (h(0, 1) ? 15 : 10), y1: y + (h(1, 0) ? 15 : 11) }); }
      else if (ch === 'o' || ch === 'r') this.solids.push({ x0: x - 11, y0: y - 4, x1: x + 11, y1: y + 11 });
      else if (ch === 'T') this.solids.push({ x0: x - 5, y0: y + 4, x1: x + 5, y1: y + 12 });
      else if (ch === '=' || ch === '_') { this.roadY = y; this.solids.push({ x0: x - 15, y0: y - 15, x1: x + 15, y1: y + 15 }); if (ch === '_') this.gates.push({ x, y }); }
      else if (SPOT[ch]) {
        const n = counts[ch] = (counts[ch] ?? -1) + 1, kind = SPOT[ch], decoy = DECOY.includes(ch);
        const base = kind === 'engine' ? 0.9 : kind === 'lamp' ? 0.5 : kind === 'compost' ? 0.8 : kind === 'generator' ? 0.8 : kind === 'stone' ? (ch === 'Z' ? 0.35 : 0.8 + 0.2 * this.rnd()) : kind === 'tree' && this.stage.warmTrees ? 0.6 : 0;
        this.spots.push({ id: ch + n, kind, x, y, decoy, base, heat: base, leftT: -1e9, who: null, spent: false, nap: false });
        this.solids.push(kind === 'engine' ? { x0: x - 32, y0: y - 4, x1: x + 32, y1: y + 12 } : kind === 'tree' || kind === 'lamp' ? { x0: x - 7, y0: y + 2, x1: x + 7, y1: y + 14 } : { x0: x - 12, y0: y - 2, x1: x + 12, y1: y + (kind === 'stone' ? 11 : 14) });
      } else if (ch === '@') { this.x = x; this.y = y; } else if (/[a-k0-9]/.test(ch)) this.way[ch] = { x, y };
      const wet = ch === '~', dry = ch === 's';
      this.cool[r * COLS + c] = Math.exp(-HEAT_EVERY / TPS / (wet ? WATER_COOL : this.stage.rain && !dry ? RAIN_COOL : COOL));
    }
    this.gate = [...this.gates].sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[this.stage.id ? 1 : 0]; /* Enzo waits at the far gate, so nothing covers the trails round the start; he drives over as soon as somebody follows */ this.buggy.x = this.buggyTo = this.parkAt(this.gate);
    this.nav = new Uint8Array(NW * NH); for (let r = 0; r < NH; r++) for (let c = 0; c < NW; c++) this.nav[r * NW + c] = this.hits(c * NAV + 5, r * NAV + 5, BODY + 1) ? 1 : 0;
    this.before();
  }
  // ---- places and paths ----
  hits(x: number, y: number, r: number) { if (x < r || y < TOP || x > W - r || y > H - r) return true; for (const s of this.solids) { const dx = x - Math.max(s.x0, Math.min(s.x1, x)), dy = y - Math.max(s.y0, Math.min(s.y1, y)); if (dx * dx + dy * dy < r * r) return true; } return false; }
  tileAt(x: number, y: number) { return this.map[Math.max(0, Math.min(ROWS - 1, Math.floor(y / TILE)))][Math.max(0, Math.min(COLS - 1, Math.floor(x / TILE)))]; }
  point(n: string): Pt { const m = n.match(/(\d+),(\d+)$/); if (m) return { x: +m[1] * TILE + 15, y: +m[2] * TILE + 15 }; const s = this.spots.find((q) => q.id === n); if (s) return this.door(s); const w = this.way[n]; if (!w) throw new Error(`stage ${this.stage.id + 1}: no point ${n}`); return w; }
  /** the mouth of a hiding place, where an animal comes out and goes in */
  hole(s: Spot): Pt { return { x: s.x + (s.kind === 'log' ? -19 : 0), y: s.y + (s.kind === 'crate' ? -2 : 8) }; }
  /** the open ground in front of a hiding place: below it, or beside or above it when that is blocked */
  door(s: Spot): Pt { for (const [dx, dy] of [[0, 31], [0, 26], [0, 22], [0, -18], [-24, 2], [24, 2]]) if (!this.hits(s.x + dx, s.y + dy, 7)) return { x: s.x + dx, y: s.y + dy }; return { x: s.x, y: s.y + 22 }; }
  private cell(p: Pt) {
    const c = Math.max(0, Math.min(NW - 1, Math.floor(p.x / NAV))), r = Math.max(0, Math.min(NH - 1, Math.floor(p.y / NAV))); if (!this.nav[r * NW + c]) return r * NW + c;
    let best = -1, bd = 1e9; for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { const q = (r + dr) * NW + c + dc; if (r + dr < 0 || r + dr >= NH || c + dc < 0 || c + dc >= NW || this.nav[q]) continue; const d = hyp((c + dc) * NAV + 5 - p.x, (r + dr) * NAV + 5 - p.y); if (d < bd) { bd = d; best = q; } } return best;
  }
  path(a: Pt, b: Pt): Pt[] {
    const s = this.cell(a), e = this.cell(b); if (s < 0 || e < 0) return []; const g = new Float32Array(NW * NH).fill(1e9), from = new Int32Array(NW * NH).fill(-1), done = new Uint8Array(NW * NH); g[s] = 0;
    const ex = e % NW, ey = (e / NW) | 0, h = (q: number) => hyp((q % NW) - ex, ((q / NW) | 0) - ey), heap: [number, number][] = [[h(s), s]];
    while (heap.length) {
      const q = heap[0][1], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let i = 0; ;) { let j = i * 2 + 1; if (j >= heap.length) break; if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++; if (heap[j][0] >= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } }
      if (done[q]) continue; done[q] = 1; if (q === e) break; const c = q % NW, r = (q / NW) | 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue; const nc = c + dc, nr = r + dr; if (nc < 0 || nr < 0 || nc >= NW || nr >= NH || this.nav[nr * NW + nc] || (dr && dc && (this.nav[r * NW + nc] || this.nav[nr * NW + c]))) continue;
        const v = g[q] + (dr && dc ? 1.414 : 1), n = nr * NW + nc; if (v < g[n] - 1e-6) { g[n] = v; from[n] = q; heap.push([v + h(n), n]); for (let i = heap.length - 1; i && heap[(i - 1) >> 1][0] > heap[i][0]; i = (i - 1) >> 1) [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]]; }
      }
    }
    if (s !== e && from[e] < 0) return []; const pts: Pt[] = []; for (let q = e; q >= 0 && q !== s; q = from[q]) pts.push({ x: (q % NW) * NAV + 5, y: ((q / NW) | 0) * NAV + 5 }); pts.reverse();
    // pull the string tight so trails are smooth lines, not stairs
    const out: Pt[] = []; let at: Pt = a, i = 0; while (i < pts.length) { let j = i; for (let k = Math.min(pts.length - 1, i + 14); k > i; k--) if (this.clear(at, pts[k])) { j = k; break; } out.push(pts[j]); at = pts[j]; i = j + 1; } return out;
  }
  private clear(a: Pt, b: Pt) { const n = Math.ceil(hyp(b.x - a.x, b.y - a.y) / 5); for (let i = 1; i <= n; i++) if (this.hits(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, BODY + 0.5)) return false; return true; }
  // ---- the heat field ----
  private stamp(x: number, y: number, r: number, v: number) {
    for (let cy = Math.max(0, Math.floor((y - r - 2) / CELL)); cy <= Math.min(FH - 1, (y + r + 2) / CELL); cy++) for (let cx = Math.max(0, Math.floor((x - r - 2) / CELL)); cx <= Math.min(FW - 1, (x + r + 2) / CELL); cx++) {
      const f = Math.min(1, Math.max(0, (r + 1 - hyp(cx * CELL + 1 - x, cy * CELL + 1 - y)) / 2)), i = cy * FW + cx; if (f > 0) { const q = v * f; if (v > 0 ? q > this.heat[i] : q < this.heat[i]) { this.heat[i] = q; this.act[((cy / TC) | 0) * COLS + ((cx / TC) | 0)] = 1; } }
    }
  }
  /** one paw print, pointing along (dx, dy) */
  private print(x: number, y: number, dx: number, dy: number, size: number, v: number) {
    this.prints.push({ x, y, a: Math.atan2(dx, -dy), v, s: size, k: 'paw' }); this.stamp(x, y, 3.2 * size, v); for (const a of [-0.66, 0, 0.66]) { const c = Math.cos(a), s = Math.sin(a); this.stamp(x + (dx * c - dy * s) * 7.4 * size, y + (dx * s + dy * c) * 7.4 * size, 1.5 * size, v); }
  }
  private cooling() {
    const h = this.heat, live: number[] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = r * COLS + c; if (this.act[i] || (c && this.act[i - 1]) || (c < COLS - 1 && this.act[i + 1]) || (r && this.act[i - COLS]) || (r < ROWS - 1 && this.act[i + COLS])) live.push(i); }
    for (const i of live) {
      const r = (i / COLS) | 0, c = i % COLS, k = this.cool[i], d = 0.004, x0 = c * TC, y0 = r * TC, cold = !this.act[i], inner = r > 0 && c > 0 && r < ROWS - 1 && c < COLS - 1; let big = 0;
      // a tile with no heat in it can only be warmed along its edge, so its inside is skipped
      for (let y = y0; y < y0 + TC; y++) for (let x = x0, step = cold && y > y0 && y < y0 + TC - 1 ? TC - 1 : 1; x < x0 + TC; x += step) {
        const q = y * FW + x, v = h[q], n = inner ? h[q - 1] + h[q + 1] + h[q - FW] + h[q + FW] : ((x ? h[q - 1] : v) + (x < FW - 1 ? h[q + 1] : v) + (y ? h[q - FW] : v) + (y < FH - 1 ? h[q + FW] : v)); let o = (v + d * (n - 4 * v)) * k; const ab = o < 0 ? -o : o; if (ab < 0.0015) o = 0; else if (ab > big) big = ab; h[q] = o;
      }
      this.act[i] = big > 0 ? 1 : 0;
    }
    for (const p of this.prints) p.v *= this.cool[((p.y / TILE) | 0) * COLS + ((p.x / TILE) | 0)] ?? 0.9; if (this.prints.some((p) => p.v < 0.02)) this.prints = this.prints.filter((p) => p.v >= 0.02);
    for (const s of this.spots) {
      const cold = this.stage.cold && s.who, quiet = s.kind === 'tree' && this.stage.warmTrees, to = s.who && !quiet ? (cold ? -0.1 : 0.9) : s.nap && !this.stage.warmTrees ? 0.9 : s.base; s.heat += (to - s.heat) * (s.who ? 0.03 : s.spent ? 0.07 : 0.012);
      const glow = s.decoy ? (s.kind === 'stone' ? 0 : 0.4 * s.base) : s.who && !quiet ? (cold ? -0.55 : 0) : 0; if (!glow) continue;
      for (let cy = Math.max(0, ((s.y - 22) / CELL) | 0); cy <= Math.min(FH - 1, (s.y + 30) / CELL); cy++) for (let cx = Math.max(0, ((s.x - 28) / CELL) | 0); cx <= Math.min(FW - 1, (s.x + 28) / CELL); cx++) {
        const f = 1 - hyp(cx * CELL + 1 - s.x, (cy * CELL + 1 - s.y - 4) * 1.1) / 27; if (f <= 0) continue; const i = cy * FW + cx, v = glow * Math.min(1, f * 1.4); if (glow > 0 ? h[i] < v : h[i] > v) { h[i] += (v - h[i]) * 0.08; this.act[((cy / TC) | 0) * COLS + ((cx / TC) | 0)] = 1; }
      }
    }
  }
  /** 0 at four in the morning, 1 when the sun is up */
  get dawn() { return Math.min(1, this.t / TPS / this.stage.dawn); }
  get seconds() { return this.t / TPS; }
  /** the ground's own temperature in degrees, which climbs to a print's as the sun comes up: that is what hides the trails */
  groundAt(x: number, y: number) { return this.ambient(this.tileAt(x, y)); }
  ambient(ch: string) { const g = NIGHT_C + (DAWN_C - NIGHT_C) * this.dawn ** 1.8; return ch === '~' ? g - 5 : 'wSZ'.includes(ch) ? Math.max(g, 29.5) : g; }
  /** how warm the picture shows a hiding place right now: the bracket's reading, the line and the bots all use this one number */
  glow(s: Spot) { if (this.over || s.decoy || (s.kind === 'tree' && this.stage.warmTrees)) return s.heat; return this.close(s) ? s.heat : s.base; }
  /** can the camera see into a place? Only when Space would reach it. */
  close(s: Spot) { return this.gap(s) <= REACH && !this.gathered ? 1 : 0; }
  /** does it look as if somebody is in there: a glow, bark that has been climbed, or a stone gone cold. A place something slept in and left looks the same: only the prints tell. */
  shows(s: Spot) { return !s.spent && this.close(s) === 1 && (this.stage.cold && s.kind === 'stone' ? s.heat < 0.6 : !!s.who || s.nap); }
  /** has Dora an animal in tow and is she (or it) inside Enzo's box? */
/** the buggy as it is painted, wherever it stands */
  get box() { const b = this.buggy; return { x0: b.x - 40, x1: b.x + 40, y0: this.roadY - 52, y1: this.roadY + 13 }; }
  /** does any part of something standing here touch the buggy? */
  touches(p: Pt, w = 13) { const b = this.box; return p.x + w > b.x0 && p.x - w < b.x1 && p.y + 8 > b.y0; }
  gap(s: Spot) { const w = s.kind === 'engine' ? 36 : 17, dx = Math.max(0, Math.abs(s.x - this.x) - w), y0 = s.y - 10, y1 = s.y + 15, dy = this.y < y0 ? y0 - this.y : this.y > y1 ? this.y - y1 : 0; return hyp(dx, dy); }
  /** what Space acts on: a place that shows somebody first, then the nearest place in reach with those ahead of her before the rest, and a warm machine only when there is nothing else */
  /** what is in front of her first, then the nearer; machines last; never which one is warm */
  near(spent = false): Spot | null {
    if (!spent && this.gathered) return null;
    if (this.following.length && (this.touches(this) || this.following.some((a) => this.touches(a, 8)))) return null; let b: Spot | null = null, bd = 1e9;
    for (const s of this.spots) { if (s.spent !== spent) continue; const r = this.gap(s); if (r > REACH) continue; const dx = s.x - this.x, dy = s.y + 2 - this.y, f = this.dir, ahead = f === 'up' ? dy < -6 : f === 'down' ? dy > 6 : f === 'left' ? dx < -6 : dx > 6, d = r + (ahead ? 0 : 200) + hyp(dx, dy) * 0.2 + (s.decoy && s.kind !== 'stone' ? 500 : 0) - (s === this.aim ? 14 : 0); if (d < bd) { bd = d; b = s; } } return !spent && b && b.decoy && this.spots.some((s) => s.spent && this.gap(s) <= REACH) ? null : b;
  }
  /** nobody is left to find: everyone is at her heels or home, so there is nothing to coax and no bed to mistake for one */
  get gathered() { return this.animals.every((a) => a.state === 'follow' || a.state === 'home'); }
  /** the place in the white brackets. It keeps hold of it until Dora leaves it or turns clearly to another, and Space opens this one and no other. */
  aim: Spot | null = null;
  private boarded = -1e9;
  /** the knock that has just found nothing is still being answered: a press on another bracketed place is kept until it is over */
  private get locked() { return !!this.pose && this.poseT < 34; }
  private last: Spot | null = null;
  private want: Spot | null = null;
  /** one is running, gliding or walking where she can see it: nothing is knocked on until it has hidden */
  get running() { return this.animals.some((a) => a.state === 'bolt' || ((a.state === 'glide' || a.state === 'walk') && hyp(a.x - this.x, a.y - this.y) < RANGE)); }
  private took = { x: -1e9, y: 0, t: -1e9 };
  /** one is coming out, or she has just handed them up: a press is kept until that is over, then acts on what is in reach */
  private get held() { return this.locked || this.animals.some((a) => a.state === 'out') || (this.t - this.boarded < 50 && !this.aim); }
  private aimNow() {
    const fresh = this.t - this.took.t < 50 && hyp(this.x - this.took.x, this.y - this.took.y) < 22;
    const n = this.over || fresh || this.running || this.animals.some((a) => a.state === 'out') ? null : this.near(); this.aim = this.locked && n === this.last ? null : n;
  }
  /** the place she just misses: not in reach, but nearly */
  almost(): Spot | null { let b: Spot | null = null, bd = REACH + 46; for (const s of this.spots) { const d = this.gap(s); if (!s.spent && (!s.decoy || s.kind === 'stone') && d > REACH && d < bd) { b = s; bd = d; } } return b; }
  get following() { return this.animals.filter((a) => a.state === 'follow'); }
  get stars() { return this.over !== 'win' ? 0 : this.seconds <= this.stage.stars[0] ? 3 : this.seconds <= this.stage.stars[1] ? 2 : 1; }
  // ---- before the night starts: the trails are walked ----
  private before() {
    const st = this.stage, cs = st.walks.map((w, id) => {
      const taken = this.animals.map((a) => a.to), pick = w.to.map((n) => this.spots.find((s) => s.id === n)!).filter((s) => !taken.includes(s)), to = pick[Math.floor(this.rnd() * pick.length)], p0 = this.point(w.from);
      const a: Animal = { id, x: p0.x, y: p0.y, face: 1, state: 'walk', t: 0, path: [], spot: null, to, stay: 0, stride: 0, side: 1, wet: 0, slips: st.slips ?? 0, moving: false, from: p0, glideLen: 0, scared: false };
      this.animals.push(a); if (st.glide) return { a, w, len: 0, pts: [] as Pt[] };
      const pts: Pt[] = []; let at = p0; for (const n of [...w.via.filter((v) => v !== to.id), '*']) { const q = n === '*' ? this.door(to) : this.point(n), leg = this.path(at, q); pts.push(...leg); at = leg[leg.length - 1] ?? at; } for (const n of w.via) if (n !== to.id) { const s = this.spots.find((q) => q.id === n); if (s && !s.decoy) this.sleptIn(s); } if (n0(pts)) throw new Error(`stage ${st.id + 1}: no path to ${to.id}`);
      return { a, w, pts, len: length(p0, pts) };
    });
    const ghosts = st.ghosts.map((g) => { for (const n of g.pts) { const s = this.spots.find((q) => q.id === n); if (s && !s.decoy) this.sleptIn(s); } const p0 = this.point(g.pts[0]), pts: Pt[] = []; let at = p0; for (const n of g.pts.slice(1)) { const leg = this.path(at, this.point(n)); pts.push(...leg); at = leg[leg.length - 1] ?? at; } return { p: walker(p0), pts, start: g.age + length(p0, pts) / 20 }; });
    const slow = 20 / TPS;
    if (st.glide) {
      // each colugo lands on its trees in turn, resting on each, and is settled in the last one by the start
      const gap = 9; let T = 0; const seq = cs.map(({ a, w }, i) => { const order = [w.from, ...w.via, a.to!.id].map((n) => this.spots.find((s) => s.id === n)!); T = Math.max(T, order.length * gap + i * 4 + 4); return { a, order }; });
      for (let t = -T; t < 0; t += HEAT_EVERY / TPS) { seq.forEach(({ order }, i) => { order.forEach((s, k) => { const at = -(order.length - k) * gap + gap - 3 - i * 4; if (at <= t && t < at + HEAT_EVERY / TPS) this.land(s); const go = at + gap - 3; if (k < order.length - 1 && go <= t && t < go + HEAT_EVERY / TPS) { this.leap(s, order[k + 1]); this.sleptIn(s); } }); }); this.cooling(); }
      for (const { a } of seq) { this.settle(a, a.to!); a.stay = this.stayFor(); } this.t = 0; return;
    }
    const starts = cs.map((c, i) => c.len / 20 + (c.w.rest ?? 2) + (cs.length - 1 - i) * 4), T = Math.max(4, ...starts, ...ghosts.map((g) => g.start));
    for (let k = -Math.ceil(T * TPS); k < 0; k++) {
      ghosts.forEach((g) => { if (-k / TPS <= g.start && g.pts.length) this.stroll(g.p, g.pts, slow, 1); });
      cs.forEach((c, i) => { if (c.a.state === 'walk' && -k / TPS <= starts[i]) { if (this.stroll(c.a, c.pts, slow, 1)) { this.settle(c.a, c.a.to!); } } });
      if (++this.tick % HEAT_EVERY === 0) this.cooling();
    }
    for (const a of this.animals) { if (a.state === 'walk') this.settle(a, a.to!); a.stay = this.stayFor(); }
    this.tick = 0;
  }
  /** something slept here and moved on: it looks just like a place with somebody in it, but its prints lead away */
  private sleptIn(s: Spot) { s.nap = true; if (!this.stage.cold && !(this.stage.warmTrees && s.kind === 'tree')) s.heat = 0.9; }
  private stayFor() { return Math.round(this.stage.stay * TPS * (0.85 + 0.3 * this.rnd())); }
  private settle(a: Animal, s: Spot) { a.state = 'hide'; a.t = 0; a.spot = s; a.to = null; s.who = a; a.x = s.x; a.y = s.y; a.path = []; a.moving = false; a.scared = false; s.spent = false; s.nap = false; a.stay = this.stayFor(); if (!this.stage.cold && !(this.stage.warmTrees && s.kind === 'tree')) s.heat = Math.max(s.heat, 0.9); }
  private land(s: Spot) { const p = this.door(s); for (const [dx, dy] of [[-8, -2], [8, -2], [-5, 8], [5, 8]]) this.print(p.x + dx, p.y + dy, 0, -1, 0.95, 1); this.stamp(p.x, p.y + 1, 5, 0.9); }
  /** before it glides a colugo hops four steps towards the tree it is going to: toes and steps show which */
  private leap(s: Spot, to: Pt) { const dx = to.x - s.x, dy = to.y - s.y, d = hyp(dx, dy) || 1, x = s.x, y = s.y + 8; for (let k = 0; k < 5; k++) { const side = k % 2 ? 4.4 : -4.4; this.print(x + dx / d * (20 + k * 12) - dy / d * side, y + dy / d * (20 + k * 12) + dx / d * side, dx / d, dy / d, 0.9, 1); } }
  /** one tick of walking a path, leaving prints (or drips when wet); true when it arrives */
  private stroll(a: Pt & { face: number; stride: number; side: number; wet: number; moving: boolean }, pts: Pt[], v: number, strength: number): boolean {
    const p = pts[0]; a.moving = !!p; if (!p) return true; const dx = p.x - a.x, dy = p.y - a.y, d = hyp(dx, dy); if (d <= v) { a.x = p.x; a.y = p.y; pts.shift(); } else { a.x += dx / d * v; a.y += dy / d * v; }
    if (Math.abs(dx) > 0.4) a.face = dx > 0 ? 1 : -1; a.stride += Math.min(v, d); const ux = d ? dx / d : 0, uy = d ? dy / d : 1, water = this.tileAt(a.x, a.y) === '~'; if (water) a.wet = 170; else if (a.wet > 0) a.wet -= Math.min(v, d);
    if (a.stride >= (a.wet > 0 ? 17 : 14)) { a.stride = 0; a.side = -a.side; if (!water) { if (a.wet > 0) { this.prints.push({ x: a.x, y: a.y, a: Math.atan2(ux, -uy), v: strength, s: 0.8, k: 'drip' }); this.stamp(a.x + a.side * 2 * uy, a.y - a.side * 2 * ux, 2.5, strength); } else this.print(a.x - uy * a.side * 4.4, a.y + ux * a.side * 4.4, ux, uy, this.size, strength); } }
    return !pts.length;
  }
  get size() { return { loris: 0.85, civet: 0.9, mousedeer: 0.75, porcupine: 0.95, otter: 0.85, colugo: 0.95, fishingcat: 1, pangolin: 0.95, binturong: 1.1, cub: 1.05 }[this.stage.animal as Species]; }
  private moveOn(a: Animal, ev: Ev[], bolt: boolean) {
    const from = a.spot!, len = (p: Pt, q: Pt[]) => length(p, q), here = this.door(from); if (!this.hits(a.x, a.y, 5)) { here.x = a.x; here.y = a.y; }
    const all = this.spots.filter((s) => s !== from && !s.decoy && !s.who && !s.spent && !this.animals.some((o) => o.to === s)).map((s) => ({ s, path: this.stage.glide ? [] : this.path(here, this.door(s)), d: hyp(s.x - this.x, s.y - this.y), far: hyp(s.x - from.x, s.y - from.y) })).filter((o) => this.stage.glide || o.path.length), away = all.filter((o) => this.stage.cold || this.stage.glide || len(here, o.path) > 100), opts = away.length ? away : all;
    if (!opts.length) { a.stay = a.t + 600; a.scared = false; return; } const run = this.stage.runs && a.slips < (this.stage.slips ?? 0) ? opts.filter((o) => this.stage.runs![this.stage.slips! - a.slips - 1]?.includes(o.s.id)) : [], good = opts.filter((o) => o.d > 110 && o.far > 90 && !o.s.spent), list = run.length ? run : good.length ? good : opts, o = list[Math.floor(this.rnd() * list.length)];
    if (from.who === a) { from.who = null; from.leftT = this.t; if (!this.stage.cold) from.nap = true; } if (this.stage.glide) this.leap(from, o.s); a.to = o.s; a.from = here; a.spot = null; a.x = here.x; a.y = here.y; a.t = 0; a.stride = 12; this.stats.moved++;
    if (this.stage.glide) { a.state = 'glide'; a.from = { x: from.x, y: from.y - 20 }; a.x = a.from.x; a.y = a.from.y; a.glideLen = hyp(o.s.x - a.x, o.s.y - a.y); a.face = o.s.x > a.x ? 1 : -1; } else { a.state = bolt ? 'bolt' : 'walk'; a.path = o.path; }
    ev.push({ k: 'move', a: a.id, x: here.x, y: here.y, bolt });
  }
  // ---- one tick ----
  step(i: Input = {}): Ev[] {
    const ev: Ev[] = []; this.tick++; if (this.over) { this.overT++; this.animals.forEach((a) => { a.t++; }); this.buggy.t++; return ev; } this.t++;
    this.walk(i, ev); const w = this.want; if (i.act && (this.locked || (this.held && !this.running && this.near()))) this.want = this.aim ?? (this.pose === 'empty' ? null : this.near()) ?? w; else if (i.act) { this.want = null; this.coax(ev); } else if (w && !this.held) { this.want = null; if (!w.spent && !this.running && this.gap(w) <= REACH) { this.aim = w; this.coax(ev); } }
    for (const a of this.animals) this.animal(a, ev);
    this.drive(ev); if (this.tick % HEAT_EVERY === 0) this.cooling(); this.aimNow();
    if (!this.over && this.t >= this.stage.dawn * TPS) { this.over = 'dawn'; ev.push({ k: 'dawn' }); }
    return ev;
  }
  private walk(i: Input, ev: Ev[]) {
    if (this.pose && ++this.poseT > (this.pose === 'coax' ? 48 : 46)) { this.pose = ''; this.poseT = 0; }
    const locked = this.pose && this.poseT < (this.pose === 'coax' ? 34 : 24); let dx = locked ? 0 : i.x ?? 0, dy = locked ? 0 : i.y ?? 0; const d = hyp(dx, dy); this.moving = false; if (!d) return; dx /= d; dy /= d; if (d < 0.99 && d > 0.01) { dx *= d; dy *= d; }
    if (Math.abs(dx) > Math.abs(dy) + 0.05) this.dir = dx > 0 ? 'right' : 'left'; else this.dir = dy > 0 ? 'down' : 'up';
    const v = this.following.length ? LEAD : SPEED, ox = this.x, oy = this.y; this.shift(dx * v, dy * v);
    // walked square into something small: step round whichever end of it is nearer
    const l0 = hyp(dx, dy), along = ((this.x - ox) * dx + (this.y - oy) * dy) / l0; if (along < v * l0 * 0.35) { const ux = dx / l0, uy = dy / l0; let best = 0, at = 99; for (const q of [this.slide || 1, -(this.slide || 1)]) for (let k = 2; k <= 30 && k < at; k += 2) { const px = ox - uy * q * k, py = oy + ux * q * k; if (this.hits(px, py, BODY - 0.2)) break; if (!this.hits(px + ux * 4, py + uy * 4, BODY - 0.2) && !this.hits(px + ux * 8, py + uy * 8, BODY - 0.2)) { best = q; at = k; break; } } this.slide = best; if (best) { this.x = ox; this.y = oy; this.shift(-uy * best * v * l0 * 0.95 + ux * 0.2, ux * best * v * l0 * 0.95 + uy * 0.2); } } else this.slide = 0;
    const m = hyp(this.x - ox, this.y - oy); if (m < 0.1) return; if (this.pose === 'empty') { this.pose = ''; this.poseT = 0; } this.moving = true; this.walked += m; const l = this.trail[0]; if (!l || hyp(l.x - this.x, l.y - this.y) > 1.9) { this.trail.unshift({ x: this.x, y: this.y }); if (this.trail.length > 120) this.trail.pop(); }
    this.dStride += m; if (this.dStride > 15) { this.dStride = 0; ev.push({ k: 'step' }); }
  }
  /** move, then be pushed out of anything solid: that slides her round corners and bases */
  private shift(dx: number, dy: number) { let x = this.x + dx, y = this.y + dy; for (let k = 0; k < 4; k++) { let hit = false; for (const s of this.solids) { const qx = Math.max(s.x0, Math.min(s.x1, x)), qy = Math.max(s.y0, Math.min(s.y1, y)), ax = x - qx, ay = y - qy, d = hyp(ax, ay); if (d >= BODY - 0.01) continue; if (d < 0.001) return; x = qx + ax / d * BODY; y = qy + ay / d * BODY; hit = true; } if (!hit) break; } x = Math.max(BODY, Math.min(W - BODY, x)); y = Math.max(TOP, Math.min(H - BODY, y)); if (this.hits(x, y, BODY - 0.15)) return; this.x = x; this.y = y; }
  private coax(ev: Ev[]) {
    if ((this.t - this.boarded < 50 && !this.aim) || this.locked || this.animals.some((a) => a.state === 'out')) return; if (this.running) { ev.push({ k: 'running' }); return; } const q0 = this.aim, s = q0 && !q0.spent && this.gap(q0) <= REACH && this.near() ? q0 : null; if (!s) { const q = this.almost(); if (!this.following.length || !this.touches(this)) ev.push(this.gathered ? { k: 'gathered' } : this.near() && this.t - this.took.t >= 50 ? { k: 'almost', kind: this.near()!.kind } : q && !this.near(true) ? { k: 'almost', kind: q.kind } : { k: this.near(true) ? 'spent' : 'nospot' }); return; }
    this.dir = Math.abs(s.x - this.x) > Math.abs(s.y - this.y) ? (s.x > this.x ? 'right' : 'left') : s.y > this.y ? 'down' : 'up'; this.poseT = 0; const a = s.who;
    if (a) { this.pose = 'coax'; a.state = 'out'; a.t = 0; const h = this.hole(s), away = this.x > h.x + 6 ? -1 : this.x < h.x - 6 ? 1 : this.x > s.x ? -1 : 1, d = [26, 34, 18, 42].flatMap((k) => [{ x: h.x + away * k, y: s.y + 24 }, { x: h.x - away * k, y: s.y + 24 }, { x: h.x + away * k, y: s.y + 14 }]).find((q) => !this.hits(q.x, q.y, 6) && hyp(q.x - this.x, q.y - this.y) > 18) ?? this.door(s); a.from = h; a.path = [d]; a.face = this.x > s.x ? 1 : -1; s.who = null; s.leftT = this.t; s.spent = true; a.spot = s; a.scared = false; this.took = { x: this.x, y: this.y, t: this.t }; ev.push({ k: 'found', a: a.id, x: s.x, y: s.y }); return; }
    this.pose = 'empty'; this.last = s; const machine = s.decoy && s.kind !== 'stone', cost = machine ? 0 : KNOCK_COST, nap = s.nap; if (!machine) this.stats.wrong++; if (cost) this.t = Math.min(this.stage.dawn * TPS - 2, this.t + cost * TPS); if (nap) { s.nap = false; s.spent = true; s.heat = Math.min(s.heat, 0.5); } ev.push({ k: 'empty', cost, why: s.decoy ? 'decoy' : nap ? 'left' : this.t - s.leftT < 25 * TPS ? 'left' : s.heat > 0.3 && s.base === 0 ? 'left' : s.base ? 'nothing' : 'cold', kind: s.kind, x: s.x, y: s.y });
    if (!this.stage.glide && !machine) for (const o of this.animals) if (o.state === 'hide' && o.spot && hyp(o.spot.x - this.x, o.spot.y - this.y) < (this.stage.id ? SCARE : 999)) { o.scared = true; o.stay = o.t + 66 + (this.tick % 20); ev.push({ k: 'scare', a: o.id, x: o.spot.x, y: o.spot.y }); }
  }
  /** where Dora stands to hand an animal up */
  get gateY() { return this.roadY < H / 2 ? this.roadY + 28 : this.roadY - 28; }
  private animal(a: Animal, ev: Ev[]) {
    a.t++;
    if (a.state === 'hide') { if (a.t > a.stay && (a.scared || !this.stageHeld(a))) this.moveOn(a, ev, a.scared); return; }
    if (a.state === 'walk' || a.state === 'bolt') {
      if (this.stroll(a, a.path, a.state === 'bolt' ? 1.75 : 0.75, 1)) { const s = a.to!; this.settle(a, s); ev.push({ k: 'hid', a: a.id, x: s.x, y: s.y }); } return;
    }
    if (a.state === 'glide') { const s = a.to!, n = Math.max(40, a.glideLen / 1.5), f = Math.min(1, a.t / n); a.x = a.from.x + (s.x - a.from.x) * f; a.y = a.from.y + (s.y - a.from.y) * f; if (f >= 1) { this.land(s); this.settle(a, s); ev.push({ k: 'hid', a: a.id, x: s.x, y: s.y }); } return; }
    if (a.state === 'out') {
      const d = a.path[0] ?? a, f = Math.min(1, a.t / 36); a.x = a.from.x + (d.x - a.from.x) * f; a.y = a.from.y + (d.y - a.from.y) * f; a.moving = f < 1;
      if (a.t === 44 && a.slips > 0) ev.push({ k: 'slip', a: a.id, x: a.x, y: a.y }); if (a.t >= 44) { if (a.slips > 0) { if (a.t > 110) { a.slips--; a.t = 0; this.moveOn(a, ev, true); } } else { a.state = 'follow'; a.t = 0; a.path = []; a.spot = null; ev.push({ k: 'follow', a: a.id }); } } return;
    }
    if (a.state === 'follow') {
      const line = this.following, k = line.indexOf(a), q = this.trail[Math.min(this.trail.length - 1, 15 + k * 13)] ?? { x: this.x, y: this.y }, dx = q.x - a.x, dy = q.y - a.y, d = hyp(dx, dy), v = Math.min(d, 2.1); a.moving = d > 1.6 && hyp(a.x - this.x, a.y - this.y) > 27 + k * 20; if (!a.moving) return; a.x += dx / d * v; a.y += dy / d * v; if (Math.abs(dx) > 0.5) a.face = dx > 0 ? 1 : -1;
    }
  }
  /** it only leaves by itself when Dora is not about: she has to knock on the wrong place to make one run from her */
  private stageHeld(a: Animal) { return hyp(a.x - this.x, a.y - this.y) < 130; }
  /** the buggy stands a step to the side of the gate, so Dora is never hidden behind it */
  private parkAt(g: Pt) { return g.x + (g.x < W / 2 ? 38 : -38); }
  /** while anyone is following, Enzo waits at the gate nearer to Dora */
  private callBuggy(ev: Ev[]) { if (!this.following.length || this.touches(this)) return; const far = (g: Pt) => hyp(g.x - this.x, this.gateY - this.y), g = [...this.gates].sort((m, n) => far(m) - far(n))[0]; if (this.gate !== g && far(this.gate) - far(g) < 12 ? this.buggyTo === this.parkAt(this.gate) : this.gate === g && this.buggyTo === this.parkAt(g)) return; if (far(this.gate) - far(g) >= 12) this.gate = g; this.buggyTo = this.parkAt(this.gate); ev.push({ k: 'drive' }); }
  private drive(ev: Ev[]) {
    const b = this.buggy, f = this.following; b.t++; this.callBuggy(ev); const d = this.buggyTo - b.x; b.moving = Math.abs(d) > 0.1; if (b.moving) { b.x += Math.sign(d) * Math.min(Math.abs(d), 4.5); b.face = Math.sign(d); }
    if (!f.length || !(this.touches(this) || f.some((a) => this.touches(a, 8)))) return;
    this.buggyTo = b.x; b.moving = false; this.took = { x: this.x, y: this.y, t: this.t }; this.boarded = this.t; for (const a of f) { a.state = 'home'; a.t = 0; this.home++; ev.push({ k: 'home', a: a.id, n: this.home }); }
    if (this.home === this.animals.length) { this.over = 'win'; ev.push({ k: 'win' }); }
  }
  /** how warm the freshest thing on the ground near a point looks, 0 to 1 (what a player sees, not what the animal knows) */
  seen(x: number, y: number, r: number) { let m = 0; for (let cy = Math.max(0, ((y - r) / CELL) | 0); cy < Math.min(FH, (y + r) / CELL); cy++) for (let cx = Math.max(0, ((x - r) / CELL) | 0); cx < Math.min(FW, (x + r) / CELL); cx++) { const v = this.heat[cy * FW + cx]; if (Math.abs(v) > Math.abs(m)) m = v; } return m; }
  /** the goal, always on screen when there is nothing nearer to say */
  goal(): string {
    const f = this.following.length, left = this.animals.length - this.home - f, st = this.stage, cub = this.animals[0]; if (f) return left && st.id === 1 ? `They follow Dora in a line. Find ${left} more, or lead ${f > 1 ? 'them' : 'it'} to the buggy` : `Lead ${f > 1 ? 'them' : 'it'} to the buggy${left ? `, or find ${left} more first` : ''}`;
    if (st.slips && cub.slips < st.slips) return `Find the cub again: coaxed ${st.slips - cub.slips} of ${st.slips + 1}`; return this.home ? `Find the ${left > 1 ? `${left} others` : 'other one'}` : `Find the ${this.animals.length > 1 ? `${this.animals.length} ${st.many}` : st.one}`;
  }
  /** the line about what is in front of Dora. It reads the same warmth the picture shows. */
  tip(): string {
    if (this.over || this.pose === 'empty') return ''; const st = this.stage, n = this.running || (this.locked && this.near() === this.last) ? null : this.near(), s = this.seconds; if (this.animals.some((a) => a.state === 'out')) return 'Here it comes…';
    if (n) return `${st.cold ? 'Is the ground round it chilled' : st.warmTrees ? 'Paw prints on the bark, and none leading away' : 'Do the prints end here'}? Space to look${this.stats.wrong ? '' : '. If it is empty: 5 seconds lost'}`; // the same words for every place, so they never say whether somebody is in
    if (st.id === 0 && !this.following.length) { if (this.walked < 40) return 'Dora, paw prints! Walk along them (arrows or WASD)'; if (this.walked < 170) return 'Toes point the way it went. Brighter is newer'; return 'Dora’s camera only reads the ground inside the lit circle'; }
    if (st.id === 1 && !this.following.length && !this.home) { if (s < 5) return 'Several can follow Dora at once'; }
    if (st.id === 2 && s < 6 && this.walked < 60) return 'The top bar is dawn. When it fills, the prints are gone'; const d = this.dawn; if (d > 0.8) return 'Nearly dawn! When the bar is full, the night is over'; if (d > 0.5 && d < 0.54) return 'Dawn is warming the ground: the prints are fading'; return '';
  }
}
function length(a: Pt, pts: Pt[]) { let d = 0, p = a; for (const q of pts) { d += hyp(q.x - p.x, q.y - p.y); p = q; } return d; }
const n0 = (p: Pt[]) => p.length === 0;
const walker = (p: Pt) => ({ x: p.x, y: p.y, face: 1, stride: 0, side: 1, wet: 0, moving: false });

// ---- the save ----
export interface Save { v: 1; open: number; stage: number; best: { stars: number; secs: number }[]; muted: boolean; told: boolean }
const fresh = (): Save => ({ v: 1, open: 1, stage: 0, best: STAGES.map(() => ({ stars: 0, secs: 0 })), muted: false, told: false });
export function parseSave(raw: string | null): Save {
  const d = fresh(); if (!raw) return d;
  try {
    const s = JSON.parse(raw) as Partial<Save>; if (!s || s.v !== 1 || !Array.isArray(s.best)) return d;
    const best = d.best.map((b, i) => { const q = s.best![i]; return q && Number.isFinite(q.stars) && Number.isFinite(q.secs) ? { stars: Math.max(0, Math.min(3, Math.floor(q.stars))), secs: Math.max(0, q.secs) } : b; });
    let open = 1; while (open < STAGES.length && best[open - 1].stars > 0) open++; const stage = Number.isInteger(s.stage) ? Math.max(0, Math.min(open - 1, s.stage!)) : 0;
    return { v: 1, open, stage, best, muted: s.muted === true, told: s.told === true };
  } catch { return d; }
}
export function record(s: Save, g: StillWarmGame): { save: Save; best: boolean; opened: boolean; newAnimal: boolean } {
  const i = g.stage.id, old = s.best[i]; if (g.over !== 'win') return { save: s, best: false, opened: false, newAnimal: false };
  const better = !old.stars || g.seconds < old.secs, best = s.best.map((b, k) => (k === i ? { stars: Math.max(b.stars, g.stars), secs: better ? g.seconds : b.secs } : b)), open = Math.max(s.open, Math.min(STAGES.length, i + 2));
  return { save: { ...s, best, open }, best: better && old.stars > 0, opened: open > s.open, newAnimal: !old.stars };
}
