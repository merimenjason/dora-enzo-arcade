// Still Warm: the rules. A real heat field on a grid: every body, print and sat-on log adds warmth that cools and spreads;
// the animals walk, hide and move on; Dora coaxes them out and leads them to Enzo's buggy before the ground warms at dawn.
// Deterministic and DOM-free: a seed and the same inputs replay a night exactly. Drawing is in lib/still-warm-scene.ts.
import { STAGES, type Species, type Stage } from './still-warm-stages.js';
export { STAGES };
export const TPS = 60, TILE = 30, COLS = 20, ROWS = 11, W = COLS * TILE, H = ROWS * TILE;
/** heat cells are 2 world pixels; the field steps every 8 ticks */
export const CELL = 2, FW = W / CELL, FH = H / CELL, HEAT_EVERY = 8, TC = TILE / CELL;
export const REACH = 48, SPEED = 1.3, RANGE = 160, NIGHT_C = 20, DAWN_C = 33, SKIN_C = 34, BODY_C = 36.5, SAVE_KEY = 'still-warm-v1';
const COOL = 36, RAIN_COOL = 9, WATER_COOL = 0.5, NAV = 10, NW = W / NAV, NH = H / NAV;
export interface Pt { x: number; y: number }
export type SpotKind = 'log' | 'bush' | 'drain' | 'crate' | 'burrow' | 'hut' | 'mound' | 'tree' | 'stone' | 'engine' | 'lamp' | 'compost' | 'generator';
const SPOT: Record<string, SpotKind> = { L: 'log', B: 'bush', D: 'drain', C: 'crate', U: 'burrow', H: 'hut', M: 'mound', Y: 'tree', S: 'stone', Z: 'stone', E: 'engine', P: 'lamp', K: 'compost', G: 'generator' };
const DECOY = 'EPKGZ';
export interface Spot { id: string; kind: SpotKind; x: number; y: number; decoy: boolean; base: number; heat: number; leftT: number; who: Animal | null }
export type AState = 'walk' | 'bolt' | 'glide' | 'hide' | 'out' | 'follow' | 'home';
export interface Animal { id: number; x: number; y: number; face: number; state: AState; t: number; path: Pt[]; spot: Spot | null; to: Spot | null; stay: number; stride: number; side: number; wet: number; slips: number; moving: boolean; from: Pt; glideLen: number }
export interface Input { x?: number; y?: number; act?: boolean; hint?: boolean }
export type Ev =
  | { k: 'found'; a: number; x: number; y: number } | { k: 'slip'; a: number; x: number; y: number } | { k: 'follow'; a: number }
  | { k: 'empty'; why: 'cold' | 'left' | 'decoy' | 'nothing'; kind?: SpotKind; x: number; y: number } | { k: 'nospot' }
  | { k: 'move'; a: number; x: number; y: number; bolt: boolean } | { k: 'hid'; a: number; x: number; y: number } | { k: 'step' }
  | { k: 'hint'; x: number; y: number } | { k: 'nohint'; secs: number } | { k: 'home'; a: number; n: number } | { k: 'drive' } | { k: 'win' } | { k: 'dawn' };
interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface Hint { x: number; y: number; t: number }
type Dir = 'down' | 'up' | 'left' | 'right';
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hyp = Math.hypot;
export const isSpotChar = (c: string) => c in SPOT;

export class StillWarmGame {
  stage: Stage; map: string[]; t = 0; over: '' | 'win' | 'dawn' = ''; overT = 0;
  x = 0; y = 0; dir: Dir = 'down'; moving = false; pose: '' | 'coax' | 'empty' = ''; poseT = 0; walked = 0;
  spots: Spot[] = []; animals: Animal[] = []; solids: Rect[] = []; gates: Pt[] = []; roadY = 0; buggy = { x: 0, face: 1, moving: false, t: 0 }; gate: Pt = { x: 0, y: 0 };
  /** warmth of the ground, 0 to 1: what a print left; below 0 is a chill */
  heat = new Float32Array(FW * FH); hint: Hint | null = null; hintAt = 0; home = 0; stats = { wrong: 0, hints: 0, moved: 0 };
  private act = new Uint8Array(COLS * ROWS); private cool = new Float32Array(COLS * ROWS); private nav: Uint8Array; private way: Record<string, Pt> = {};
  private rnd: () => number; private tick = 0; private trail: Pt[] = []; private lastSpot = ''; private dStride = 0; private dSide = 1; private buggyTo: number; readonly assist: boolean;
  constructor(o: { stage?: number; seed?: number; assist?: boolean } = {}) {
    this.stage = STAGES[o.stage ?? 0]; this.assist = o.assist ?? true; this.map = this.stage.map; this.rnd = rng((o.seed ?? 1) * 7919 + this.stage.id * 131);
    const counts: Record<string, number> = {};
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = this.map[r][c], x = c * TILE + 15, y = r * TILE + 15;
      if (ch === '#' || ch === 'o' || ch === 'r') this.solids.push({ x0: x - 15, y0: y - 15, x1: x + 15, y1: y + 15 });
      else if (ch === 'T') this.solids.push({ x0: x - 9, y0: y - 4, x1: x + 9, y1: y + 12 });
      else if (ch === '=' || ch === '_') { this.roadY = y; this.solids.push({ x0: x - 15, y0: y - 15, x1: x + 15, y1: y + 15 }); if (ch === '_') this.gates.push({ x, y }); }
      else if (SPOT[ch]) {
        const n = counts[ch] = (counts[ch] ?? -1) + 1, kind = SPOT[ch], decoy = DECOY.includes(ch);
        const base = kind === 'engine' ? 0.9 : kind === 'lamp' ? 0.5 : kind === 'compost' ? 0.8 : kind === 'generator' ? 0.8 : kind === 'stone' ? (ch === 'Z' ? 0.35 : 0.8 + 0.2 * this.rnd()) : kind === 'tree' && this.stage.warmTrees ? 0.6 : 0;
        this.spots.push({ id: ch + n, kind, x, y, decoy, base, heat: base, leftT: -1e9, who: null });
        this.solids.push(kind === 'engine' ? { x0: x - 34, y0: y - 8, x1: x + 34, y1: y + 12 } : { x0: x - 13, y0: y - 8, x1: x + 13, y1: y + 12 });
      } else if (ch === '@') { this.x = x; this.y = y; } else if (/[a-k0-9]/.test(ch)) this.way[ch] = { x, y };
      const wet = ch === '~', dry = ch === 's';
      this.cool[r * COLS + c] = Math.exp(-HEAT_EVERY / TPS / (wet ? WATER_COOL : this.stage.rain && !dry ? RAIN_COOL : COOL));
    }
    this.gate = [...this.gates].sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0]; this.buggy.x = this.buggyTo = this.parkAt(this.gate);
    this.nav = new Uint8Array(NW * NH); for (let r = 0; r < NH; r++) for (let c = 0; c < NW; c++) this.nav[r * NW + c] = this.hits(c * NAV + 5, r * NAV + 5, 7) ? 1 : 0;
    this.before();
  }
  // ---- places and paths ----
  hits(x: number, y: number, r: number) { if (x < r || y < r || x > W - r || y > H - r) return true; for (const s of this.solids) { const dx = x - Math.max(s.x0, Math.min(s.x1, x)), dy = y - Math.max(s.y0, Math.min(s.y1, y)); if (dx * dx + dy * dy < r * r) return true; } return false; }
  tileAt(x: number, y: number) { return this.map[Math.max(0, Math.min(ROWS - 1, Math.floor(y / TILE)))][Math.max(0, Math.min(COLS - 1, Math.floor(x / TILE)))]; }
  point(n: string): Pt { const m = n.match(/(\d+),(\d+)$/); if (m) return { x: +m[1] * TILE + 15, y: +m[2] * TILE + 15 }; const s = this.spots.find((q) => q.id === n); if (s) return this.door(s); const w = this.way[n]; if (!w) throw new Error(`stage ${this.stage.id + 1}: no point ${n}`); return w; }
  /** the open ground in front of a hiding place: below it, or beside or above it when that is blocked */
  door(s: Spot): Pt { for (const [dx, dy] of [[0, 27], [0, 22], [0, -18], [-24, 2], [24, 2]]) if (!this.hits(s.x + dx, s.y + dy, 7)) return { x: s.x + dx, y: s.y + dy }; return { x: s.x, y: s.y + 22 }; }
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
  private clear(a: Pt, b: Pt) { const n = Math.ceil(hyp(b.x - a.x, b.y - a.y) / 5); for (let i = 1; i <= n; i++) if (this.hits(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, 6.5)) return false; return true; }
  // ---- the heat field ----
  private stamp(x: number, y: number, r: number, v: number) {
    for (let cy = Math.max(0, Math.floor((y - r - 2) / CELL)); cy <= Math.min(FH - 1, (y + r + 2) / CELL); cy++) for (let cx = Math.max(0, Math.floor((x - r - 2) / CELL)); cx <= Math.min(FW - 1, (x + r + 2) / CELL); cx++) {
      const f = Math.min(1, Math.max(0, (r + 1 - hyp(cx * CELL + 1 - x, cy * CELL + 1 - y)) / 2)), i = cy * FW + cx; if (f > 0) { const q = v * f; if (v > 0 ? q > this.heat[i] : q < this.heat[i]) { this.heat[i] = q; this.act[((cy / TC) | 0) * COLS + ((cx / TC) | 0)] = 1; } }
    }
  }
  /** one paw print, pointing along (dx, dy) */
  private print(x: number, y: number, dx: number, dy: number, size: number, v: number) {
    this.stamp(x, y, 3.2 * size, v); for (const a of [-0.66, 0, 0.66]) { const c = Math.cos(a), s = Math.sin(a); this.stamp(x + (dx * c - dy * s) * 7.4 * size, y + (dx * s + dy * c) * 7.4 * size, 1.5 * size, v); }
  }
  private cooling() {
    const h = this.heat, live: number[] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = r * COLS + c; if (this.act[i] || (c && this.act[i - 1]) || (c < COLS - 1 && this.act[i + 1]) || (r && this.act[i - COLS]) || (r < ROWS - 1 && this.act[i + COLS])) live.push(i); }
    for (const i of live) {
      const r = (i / COLS) | 0, c = i % COLS, k = this.cool[i], d = 0.004; let big = 0;
      for (let y = r * TC; y < (r + 1) * TC; y++) for (let x = c * TC; x < (c + 1) * TC; x++) {
        const q = y * FW + x, v = h[q], n = ((x ? h[q - 1] : v) + (x < FW - 1 ? h[q + 1] : v) + (y ? h[q - FW] : v) + (y < FH - 1 ? h[q + FW] : v)); let o = (v + d * (n - 4 * v)) * k; const ab = o < 0 ? -o : o; if (ab < 0.0015) o = 0; else if (ab > big) big = ab; h[q] = o;
      }
      this.act[i] = big > 0 ? 1 : 0;
    }
    for (const s of this.spots) {
      const cold = this.stage.cold && s.who, quiet = s.kind === 'tree' && this.stage.warmTrees, to = s.who && !quiet ? (cold ? -0.1 : this.stage.id ? 0.42 : 0.85) : s.base; s.heat += (to - s.heat) * (s.who ? 0.03 : 0.012);
      const glow = s.decoy ? (s.kind === 'stone' ? 0 : 0.4 * s.base) : s.who && !quiet ? (cold ? -0.55 : this.stage.id ? 0.26 : 0.42) : 0; if (!glow) continue;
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
  tempAt(x: number, y: number) {
    for (const a of this.animals) if (a.state !== 'hide' && a.state !== 'home' && hyp(a.x - x, a.y - 6 - y) < 9) return this.stage.cold ? 24 : BODY_C;
    for (const s of this.spots) if (Math.abs(s.x - x) < 15 && Math.abs(s.y - y) < 14) return 18 + s.heat * 16;
    const g = this.groundAt(x, y), v = this.heat[Math.max(0, Math.min(FH - 1, (y / CELL) | 0)) * FW + Math.max(0, Math.min(FW - 1, (x / CELL) | 0))]; return g + v * (v < 0 ? 12 : Math.max(0, SKIN_C - g));
  }
  /** the crosshair sits on the hiding place in reach, or a step in front of Dora */
  get aim(): Pt { const s = this.near(); if (s) return { x: s.x, y: s.y }; const d = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[this.dir]; return { x: this.x + d[0] * 24, y: this.y + d[1] * 24 - (d[0] ? 2 : 0) }; }
  near(): Spot | null { let b: Spot | null = null, bd = REACH; for (const s of this.spots) { const dx = s.x - this.x, dy = s.y + 2 - this.y, f = this.dir, ahead = f === 'up' ? dy < -8 : f === 'down' ? dy > 8 : f === 'left' ? dx < -8 : dx > 8, r = hyp(dx * (s.kind === 'engine' ? 0.6 : 1), dy) * (s.kind === 'tree' ? 0.75 : 1), d = r < REACH ? r - (ahead ? 12 : 0) : REACH; if (d < bd) { bd = d; b = s; } } return b; }
  get following() { return this.animals.filter((a) => a.state === 'follow'); }
  get stars() { return this.over !== 'win' ? 0 : this.seconds <= this.stage.stars[0] ? 3 : this.seconds <= this.stage.stars[1] ? 2 : 1; }
  // ---- before the night starts: the trails are walked ----
  private before() {
    const st = this.stage, cs = st.walks.map((w, id) => {
      const taken = this.animals.map((a) => a.to), pick = w.to.map((n) => this.spots.find((s) => s.id === n)!).filter((s) => !taken.includes(s)), to = pick[Math.floor(this.rnd() * pick.length)], p0 = this.point(w.from);
      const a: Animal = { id, x: p0.x, y: p0.y, face: 1, state: 'walk', t: 0, path: [], spot: null, to, stay: 0, stride: 0, side: 1, wet: 0, slips: st.slips ?? 0, moving: false, from: p0, glideLen: 0 };
      this.animals.push(a); if (st.glide) return { a, w, len: 0, pts: [] as Pt[] };
      const pts: Pt[] = []; let at = p0; for (const n of [...w.via, '*']) { const q = n === '*' ? this.door(to) : this.point(n), leg = this.path(at, q); pts.push(...leg); at = leg[leg.length - 1] ?? at; } if (n0(pts)) throw new Error(`stage ${st.id + 1}: no path to ${to.id}`);
      return { a, w, pts, len: length(p0, pts) };
    });
    const ghosts = st.ghosts.map((g) => { const p0 = this.point(g.pts[0]), pts: Pt[] = []; let at = p0; for (const n of g.pts.slice(1)) { const leg = this.path(at, this.point(n)); pts.push(...leg); at = leg[leg.length - 1] ?? at; } return { p: walker(p0), pts, start: g.age + length(p0, pts) / 20 }; });
    const slow = 20 / TPS;
    if (st.glide) {
      // each colugo lands on its trees in turn, resting on each, and is settled in the last one by the start
      const gap = 9; let T = 0; const seq = cs.map(({ a, w }, i) => { const order = [w.from, ...w.via, a.to!.id].map((n) => this.spots.find((s) => s.id === n)!); T = Math.max(T, order.length * gap + i * 4 + 4); return { a, order }; });
      for (let t = -T; t < 0; t += HEAT_EVERY / TPS) { seq.forEach(({ a, order }, i) => { order.forEach((s, k) => { const at = -(order.length - k) * gap + gap - 3 - i * 4; if (at <= t && t < at + HEAT_EVERY / TPS) this.land(s); if (k < order.length - 1 && t > at && t < at + gap - 3) s.who = a; else if (s.who === a && k < order.length - 1) { s.who = null; s.leftT = -1e9; } }); }); this.cooling(); }
      for (const { a, order } of seq) { for (const s of order) if (s.who === a) s.who = null; this.settle(a, a.to!); a.stay = this.stayFor(); } this.t = 0; return;
    }
    const starts = cs.map((c, i) => c.len / 20 + (c.w.rest ?? 2) + i * 5), T = Math.max(4, ...starts, ...ghosts.map((g) => g.start));
    for (let k = -Math.ceil(T * TPS); k < 0; k++) {
      ghosts.forEach((g) => { if (-k / TPS <= g.start && g.pts.length) this.stroll(g.p, g.pts, slow, 1); });
      cs.forEach((c, i) => { if (c.a.state === 'walk' && -k / TPS <= starts[i]) { if (this.stroll(c.a, c.pts, slow, 1)) { this.settle(c.a, c.a.to!); } } });
      if (++this.tick % HEAT_EVERY === 0) this.cooling();
    }
    for (const a of this.animals) { if (a.state === 'walk') this.settle(a, a.to!); a.stay = this.stayFor(); }
    this.tick = 0;
  }
  private stayFor() { return Math.round(this.stage.stay * TPS * (0.85 + 0.3 * this.rnd())); }
  private settle(a: Animal, s: Spot) { a.state = 'hide'; a.t = 0; a.spot = s; a.to = null; s.who = a; a.x = s.x; a.y = s.y; a.path = []; a.moving = false; a.stay = this.stayFor(); if (!this.stage.cold && !this.stage.warmTrees) s.heat = Math.max(s.heat, this.stage.id ? 0.12 : 0.35); }
  private land(s: Spot) { const p = this.door(s); for (const [dx, dy] of [[-8, -2], [8, -2], [-5, 8], [5, 8]]) this.print(p.x + dx, p.y + dy, 0, -1, 0.95, 1); this.stamp(p.x, p.y + 1, 5, 0.9); }
  /** one tick of walking a path, leaving prints (or drips when wet); true when it arrives */
  private stroll(a: Pt & { face: number; stride: number; side: number; wet: number; moving: boolean }, pts: Pt[], v: number, strength: number): boolean {
    const p = pts[0]; a.moving = !!p; if (!p) return true; const dx = p.x - a.x, dy = p.y - a.y, d = hyp(dx, dy); if (d <= v) { a.x = p.x; a.y = p.y; pts.shift(); } else { a.x += dx / d * v; a.y += dy / d * v; }
    if (Math.abs(dx) > 0.4) a.face = dx > 0 ? 1 : -1; a.stride += Math.min(v, d); const ux = d ? dx / d : 0, uy = d ? dy / d : 1, water = this.tileAt(a.x, a.y) === '~'; if (water) a.wet = 170; else if (a.wet > 0) a.wet -= Math.min(v, d);
    if (a.stride >= (a.wet > 0 ? 17 : 14)) { a.stride = 0; a.side = -a.side; if (!water) { if (a.wet > 0) this.stamp(a.x + a.side * 2 * uy, a.y - a.side * 2 * ux, 2.5, strength); else this.print(a.x - uy * a.side * 4.4, a.y + ux * a.side * 4.4, ux, uy, this.size, strength); } }
    return !pts.length;
  }
  get size() { return { loris: 0.85, civet: 0.9, mousedeer: 0.75, porcupine: 0.95, otter: 0.85, colugo: 0.95, fishingcat: 1, pangolin: 0.95, binturong: 1.1, cub: 1.05 }[this.stage.animal as Species]; }
  private moveOn(a: Animal, ev: Ev[], bolt: boolean) {
    const from = a.spot!, len = (p: Pt, q: Pt[]) => length(p, q), here = this.door(from); if (!this.hits(a.x, a.y, 5)) { here.x = a.x; here.y = a.y; }
    const opts = this.spots.filter((s) => s !== from && !s.decoy && !s.who && !this.animals.some((o) => o.to === s)).map((s) => ({ s, path: this.stage.glide ? [] : this.path(here, this.door(s)), d: hyp(s.x - this.x, s.y - this.y), far: hyp(s.x - from.x, s.y - from.y) })).filter((o) => (this.stage.glide || o.path.length) && (this.stage.cold ? true : len(here, o.path) > 100 || this.stage.glide));
    if (!opts.length) { a.stay = a.t + 600; return; } const good = opts.filter((o) => o.d > 110 && o.far > 90), list = good.length ? good : opts, o = list[Math.floor(this.rnd() * list.length)];
    if (from.who === a) { from.who = null; from.leftT = this.t; } a.to = o.s; a.from = here; a.spot = null; a.x = here.x; a.y = here.y; a.t = 0; a.stride = 12; this.stats.moved++;
    if (this.stage.glide) { a.state = 'glide'; a.from = { x: from.x, y: from.y - 20 }; a.x = a.from.x; a.y = a.from.y; a.glideLen = hyp(o.s.x - a.x, o.s.y - a.y); a.face = o.s.x > a.x ? 1 : -1; } else { a.state = bolt ? 'bolt' : 'walk'; a.path = o.path; }
    ev.push({ k: 'move', a: a.id, x: here.x, y: here.y, bolt });
  }
  // ---- one tick ----
  step(i: Input = {}): Ev[] {
    const ev: Ev[] = []; this.tick++; if (this.over) { this.overT++; this.animals.forEach((a) => { a.t++; }); this.buggy.t++; return ev; } this.t++;
    this.walk(i, ev); if (i.act) this.coax(ev); if (i.hint) this.ask(ev); if (this.hint && this.t - this.hint.t > 4 * TPS) this.hint = null;
    for (const a of this.animals) this.animal(a, ev);
    this.drive(ev); if (this.tick % HEAT_EVERY === 0) this.cooling();
    if (!this.over && this.t >= this.stage.dawn * TPS) { this.over = 'dawn'; ev.push({ k: 'dawn' }); }
    return ev;
  }
  private walk(i: Input, ev: Ev[]) {
    if (this.pose && ++this.poseT > (this.pose === 'coax' ? 48 : 46)) { this.pose = ''; this.poseT = 0; }
    const locked = this.pose && this.poseT < (this.pose === 'coax' ? 34 : 24); let dx = locked ? 0 : i.x ?? 0, dy = locked ? 0 : i.y ?? 0; const d = hyp(dx, dy); this.moving = false; if (!d) return; dx /= d; dy /= d; if (d < 0.99 && d > 0.01) { dx *= d; dy *= d; }
    if (Math.abs(dx) > Math.abs(dy) + 0.05) this.dir = dx > 0 ? 'right' : 'left'; else this.dir = dy > 0 ? 'down' : 'up';
    const v = SPEED, r = 7, ox = this.x, oy = this.y; if (dx && !this.hits(this.x + dx * v, this.y, r)) this.x += dx * v; if (dy && !this.hits(this.x, this.y + dy * v, r)) this.y += dy * v;
    // slide round a corner she has only clipped
    if (this.x === ox && this.y === oy) for (const s of [1, -1]) { const px = Math.abs(dy) > Math.abs(dx) ? s : 0, py = px ? 0 : s; let ok = false; for (let k = 2; k <= 12; k += 2) if (!this.hits(this.x + px * k + Math.sign(dx) * (px ? 0 : 3), this.y + py * k + Math.sign(dy) * (px ? 3 : 0), r)) { ok = true; break; } if (ok && !this.hits(this.x + px * v, this.y + py * v, r)) { this.x += px * v; this.y += py * v; break; } }
    const m = hyp(this.x - ox, this.y - oy); if (m < 0.1) return; if (this.pose === 'empty') { this.pose = ''; this.poseT = 0; } this.moving = true; this.walked += m; this.trail.unshift({ x: this.x, y: this.y }); if (this.trail.length > 160) this.trail.pop();
    this.dStride += m; if (this.dStride > 15) { this.dStride = 0; this.dSide = -this.dSide; const ux = (this.x - ox) / m, uy = (this.y - oy) / m; if (this.tileAt(this.x, this.y) !== '~') this.stamp(this.x - uy * this.dSide * 3, this.y + 4 + ux * this.dSide * 3, 1.3, 0.2); ev.push({ k: 'step' }); }
  }
  private coax(ev: Ev[]) {
    if (this.pose && this.poseT < 34) return; const s = this.near(); if (!s) { ev.push({ k: 'nospot' }); return; }
    this.dir = Math.abs(s.x - this.x) > Math.abs(s.y - this.y) ? (s.x > this.x ? 'right' : 'left') : s.y > this.y ? 'down' : 'up'; this.poseT = 0; const a = s.who;
    if (a) { this.pose = 'coax'; a.state = 'out'; a.t = 0; const side = this.x > s.x ? -1 : 1, d = [{ x: s.x + side * 30, y: s.y + 16 }, { x: s.x - side * 30, y: s.y + 16 }].find((q) => !this.hits(q.x, q.y, 6)) ?? this.door(s); a.from = { x: s.x, y: s.y }; a.path = [d]; a.face = this.x > s.x ? 1 : -1; s.who = null; s.leftT = this.t; a.spot = s; ev.push({ k: 'found', a: a.id, x: s.x, y: s.y }); return; }
    this.pose = 'empty'; this.stats.wrong++; ev.push({ k: 'empty', why: s.decoy ? 'decoy' : this.t - s.leftT < 25 * TPS ? 'left' : s.heat > 0.3 && s.base === 0 ? 'left' : s.base ? 'nothing' : 'cold', kind: s.kind, x: s.x, y: s.y });
    if (this.stage.id && !this.stage.glide) for (const o of this.animals) if (o.state === 'hide' && o.spot && hyp(o.spot.x - this.x, o.spot.y - this.y) < 110) o.stay = Math.min(o.stay, o.t + 40 + (this.tick % 20));
  }
  /** Enzo's lamp: a ring round the freshest track (or, if every print is gone, the hiding place itself). It needs a rest between. */
  private ask(ev: Ev[]) {
    if (this.t < this.hintAt) { ev.push({ k: 'nohint', secs: Math.ceil((this.hintAt - this.t) / TPS) }); return; }
    const free = this.animals.filter((a) => a.state !== 'follow' && a.state !== 'home' && a.state !== 'out'); let p: Pt; this.hintAt = this.t + (this.assist ? 12 : 25) * TPS; this.stats.hints++;
    if (free.length) { const a = [...free].sort((m, n) => hyp(m.x - this.x, m.y - this.y) - hyp(n.x - this.x, n.y - this.y))[0]; p = a.spot ? this.door(a.spot) : { x: a.x, y: a.y }; } else p = { x: this.gate.x, y: this.gateY };
    this.hint = { x: p.x, y: p.y, t: this.t }; ev.push({ k: 'hint', x: p.x, y: p.y });
  }
  get hintWait() { return Math.max(0, Math.ceil((this.hintAt - this.t) / TPS)); }
  /** where Dora stands to hand an animal up */
  get gateY() { return this.roadY < H / 2 ? this.roadY + 28 : this.roadY - 28; }
  private animal(a: Animal, ev: Ev[]) {
    a.t++;
    if (a.state === 'hide') { if (a.t > a.stay && !this.stageHeld(a)) this.moveOn(a, ev, hyp(a.x - this.x, a.y - this.y) < 110); return; }
    if (a.state === 'walk' || a.state === 'bolt') {
      if (a.state === 'walk' && hyp(a.x - this.x, a.y - this.y) < 60) a.state = 'bolt';
      if (this.stroll(a, a.path, a.state === 'bolt' ? 1.75 : 0.75, 1)) { const s = a.to!; this.settle(a, s); ev.push({ k: 'hid', a: a.id, x: s.x, y: s.y }); } return;
    }
    if (a.state === 'glide') { const s = a.to!, n = Math.max(40, a.glideLen / 1.5), f = Math.min(1, a.t / n); a.x = a.from.x + (s.x - a.from.x) * f; a.y = a.from.y + (s.y - a.from.y) * f; if (f >= 1) { this.land(s); this.settle(a, s); ev.push({ k: 'hid', a: a.id, x: s.x, y: s.y }); } return; }
    if (a.state === 'out') {
      const d = a.path[0] ?? a, f = Math.min(1, a.t / 36); a.x = a.from.x + (d.x - a.from.x) * f; a.y = a.from.y + (d.y - a.from.y) * f; a.moving = f < 1;
      if (a.t >= 44) { if (a.slips > 0) { a.slips--; ev.push({ k: 'slip', a: a.id, x: a.x, y: a.y }); this.moveOn(a, ev, true); } else { a.state = 'follow'; a.t = 0; a.path = []; a.spot = null; ev.push({ k: 'follow', a: a.id }); } } return;
    }
    if (a.state === 'follow') {
      const line = this.following, k = line.indexOf(a), q = this.trail[Math.min(this.trail.length - 1, 17 + k * 17)] ?? { x: this.x, y: this.y }, dx = q.x - a.x, dy = q.y - a.y, d = hyp(dx, dy), v = Math.min(d, 1.7); a.moving = d > 1.2 && hyp(a.x - this.x, a.y - this.y) > 18; if (!a.moving) return; a.x += dx / d * v; a.y += dy / d * v; if (Math.abs(dx) > 0.5) a.face = dx > 0 ? 1 : -1;
      a.stride += v; if (a.stride > 14) { a.stride = 0; a.side = -a.side; if (this.tileAt(a.x, a.y) !== '~') this.stamp(a.x - dy / d * a.side * 3, a.y + dx / d * a.side * 3, 1.4, 0.34); }
    }
  }
  /** it never slips off while Dora is right beside it and about to call */
  private stageHeld(a: Animal) { return this.near()?.who === a && a.t < a.stay + 8 * TPS; }
  /** the buggy stands a step to the side of the gate, so Dora is never hidden behind it */
  private parkAt(g: Pt) { return g.x + (g.x < W / 2 ? 38 : -38); }
  private drive(ev: Ev[]) {
    const b = this.buggy, f = this.following; b.t++; if (f.length || this.animals.some((a) => a.state === 'out')) { const g = [...this.gates].sort((m, n) => hyp(m.x - this.x, m.y - this.y) - hyp(n.x - this.x, n.y - this.y)); if (this.gate !== g[0] && hyp(g[1].x - this.x, g[1].y - this.y) - hyp(g[0].x - this.x, g[0].y - this.y) > 40) { this.gate = g[0]; this.buggyTo = this.parkAt(g[0]); ev.push({ k: 'drive' }); } }
    const d = this.buggyTo - b.x; b.moving = Math.abs(d) > 0.1; if (b.moving) { b.x += Math.sign(d) * Math.min(Math.abs(d), 3); b.face = Math.sign(d); return; }
    if (!f.length || hyp(this.x - this.gate.x, this.y - this.gateY) > 40) return;
    for (const a of f) { a.state = 'home'; a.t = 0; this.home++; ev.push({ k: 'home', a: a.id, n: this.home }); }
    if (this.home === this.animals.length) { this.over = 'win'; ev.push({ k: 'win' }); }
  }
  /** how warm the freshest thing on the ground near a point looks, 0 to 1 (what a player sees, not what the animal knows) */
  seen(x: number, y: number, r: number) { let m = 0; for (let cy = Math.max(0, ((y - r) / CELL) | 0); cy < Math.min(FH, (y + r) / CELL); cy++) for (let cx = Math.max(0, ((x - r) / CELL) | 0); cx < Math.min(FW, (x + r) / CELL); cx++) { const v = this.heat[cy * FW + cx]; if (Math.abs(v) > Math.abs(m)) m = v; } return m; }
  /** the spot whose line to say next is beside Dora */
  tip(): string {
    if (this.over) return ''; const st = this.stage, f = this.following, n = this.near(), left = this.animals.length - this.home - f.length, first = st.id === 0;
    if (this.pose === 'empty') return ''; if (this.animals.some((a) => a.state === 'out')) return '';
    if (f.length) { if (this.home === 0 && left === 0) return 'It follows you. Lead it to Enzo’s buggy'; return left ? `${left} more. Or take this one to Enzo` : 'Lead them to Enzo’s buggy'; }
    if (n && st.cold && n.kind === 'stone') return 'Is this one too cold for a stone? Space to try';
    if (n && st.id >= 3) return n.base || n.heat > 0.25 ? 'Warm. Do fresh prints end here? Space to try' : 'This one is cold';
    if (n && !n.decoy && n.who && (first || !st.warmTrees)) return st.cold ? 'Cold for a stone… Space to coax' : 'Still warm! Press Space to coax';
    if (n) return n.base || n.heat > 0.25 ? 'Warm. But do prints lead here? Space to try' : 'This one is cold';
    if (!first) return '';
    if (this.walked < 70) return 'Paw prints! Walk along them (arrows or WASD)';
    const v = this.seen(this.x, this.y, 26); if (this.t < 14 * TPS) return 'Brighter is newer. Follow the glow'; if (v < 0.2 && this.t < 60 * TPS) return 'These are fading. Go where it glows brighter'; return this.t > 25 * TPS ? 'Lost? Press H and Enzo’s lamp marks the freshest track' : '';
  }
}
function length(a: Pt, pts: Pt[]) { let d = 0, p = a; for (const q of pts) { d += hyp(q.x - p.x, q.y - p.y); p = q; } return d; }
const n0 = (p: Pt[]) => p.length === 0;
const walker = (p: Pt) => ({ x: p.x, y: p.y, face: 1, stride: 0, side: 1, wet: 0, moving: false });

// ---- the save ----
export type Palette = 'iron' | 'white' | 'sea';
export interface Save { v: 1; open: number; stage: number; best: { stars: number; secs: number }[]; muted: boolean; assist: boolean; palette: Palette; told: boolean }
const fresh = (): Save => ({ v: 1, open: 1, stage: 0, best: STAGES.map(() => ({ stars: 0, secs: 0 })), muted: false, assist: true, palette: 'iron', told: false });
export function parseSave(raw: string | null): Save {
  const d = fresh(); if (!raw) return d;
  try {
    const s = JSON.parse(raw) as Partial<Save>; if (!s || s.v !== 1 || !Array.isArray(s.best)) return d;
    const best = d.best.map((b, i) => { const q = s.best![i]; return q && Number.isFinite(q.stars) && Number.isFinite(q.secs) ? { stars: Math.max(0, Math.min(3, Math.floor(q.stars))), secs: Math.max(0, q.secs) } : b; });
    let open = 1; while (open < STAGES.length && best[open - 1].stars > 0) open++; const stage = Number.isInteger(s.stage) ? Math.max(0, Math.min(open - 1, s.stage!)) : 0;
    return { v: 1, open, stage, best, muted: s.muted === true, assist: s.assist !== false, palette: s.palette === 'white' || s.palette === 'sea' ? s.palette : 'iron', told: s.told === true };
  } catch { return d; }
}
export function record(s: Save, g: StillWarmGame): { save: Save; best: boolean; opened: boolean; newAnimal: boolean } {
  const i = g.stage.id, old = s.best[i]; if (g.over !== 'win') return { save: s, best: false, opened: false, newAnimal: false };
  const better = !old.stars || g.seconds < old.secs, best = s.best.map((b, k) => (k === i ? { stars: Math.max(b.stars, g.stars), secs: better ? g.seconds : b.secs } : b)), open = Math.max(s.open, Math.min(STAGES.length, i + 2));
  return { save: { ...s, best, open }, best: better && old.stars > 0, opened: open > s.open, newAnimal: !old.stars };
}
