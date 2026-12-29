// Black Ice: the rules. Lake Baikal in February; Dora's skate blade cuts the ice, and a piece cut free tips over and
// drops whatever stands on it. Fixed 60 ticks a second, seeded, no DOM. The ice and the cutting are in black-ice-grid.ts;
// the Baron's machines are in black-ice-iron.ts, the stages (what appears, what is asked, who says what) in
// black-ice-stages.ts; drawing is black-ice-scene.ts. One rule runs through all of it: a piece cut free with nothing on it
// floats, Dora is light enough to stand on it, and iron is not.
// x runs right, z runs towards the camera (down the screen), metres.
import { BRIDGE, CELL, CUT, FLOE, ICE, IceGrid, LAND, SLAB, WATER, rasterLine, type Field, type Piece } from './black-ice-grid.js';
import { MASS, POLISH, Ways, YACHT, alive, backOff, moveIron, moveYacht, up, AWAY } from './black-ice-iron.js';
export { DRILL, POLISH, THIEF, YACHT, overwound } from './black-ice-iron.js';
import { LAST, STAGES, type Stage } from './black-ice-stages.js';

export const TPS = 60, SAVE_KEY = 'black-ice-v1';
/** m per tick */
export const SKATE = 7.4 / TPS, BLADE = 6 / TPS;
export const DORA_R = 0.28;
/** the crack runs ahead by itself: straight in front of the blade, and all round when the blade comes up */
/** ticks SPACE may slip without ending a line */
export const SLIP = 9;
export const SNAP_AHEAD = 1.05, SNAP_UP = 1.65, SNAP_TIP = 0.95, MIN_LOOP = 3.2, MIN_PIECE = 0.6;
export const HOP = 2.55, /** the widest water the stages count on her jumping */ JUMPS = 2.1, HOP_T = 16, KICK_T = 18, HEARTS = 3, HURT_T = 34, SAFE_T = 96;
/** after the crack has run round (ZIP) the piece hangs a moment before it goes */
export const ZIP = 11, HANG = 9;
/** m²: an empty piece this big floats; a smaller one is only a chunk, and sinks */
export const RAFT = 1.5, /** ticks of iron before a floating piece goes over, and a little longer for each m² */ PRESS = 11, TEA_T = 40;
export const SINK_T = 75, /** ticks after the Baron goes in during which nothing can hurt her */ FEST = 210;

export interface Input { x: number; z: number; cut: boolean }
export const NONE: Input = { x: 0, z: 0, cut: false };
export interface Pt { x: number; z: number; d: number }
/** a line. `a` and `b`: whether its start and its end are fast to something (water, the shore, loose ice, another line).
 *  `from` is the place it has to come back to, which for a line carried on from an older one is where that one began */
export interface Stroke { id: number; pts: Pt[]; live: boolean; a: boolean; b: boolean; from: { x: number; z: number } | null; /** carried on by a later line */ on?: boolean }
export type LoadKind = 'drill' | 'yacht' | 'sack' | 'hut';
/** something riding a slab: where it sits from the slab's middle, how fast it slides, whether it has gone in */
export interface Load { kind: LoadKind; id: number; x: number; z: number; v: number; m: number; off: boolean }
export type Fall = 'flip' | 'dump' | 'plunge' | 'dip' | 'floe';
export interface Slab {
  id: number; cells: Int32Array; area: number; cx: number; cz: number; L: number; t: number; phase: 'crack' | 'fall' | 'bob' | 'under' | 'tow' | 'raft' | 'done'; pt: number; hang: number;
  /** height, tilt (radians) towards (dx, dz), and how far it has slid */
  y: number; vy: number; th: number; w: number; dx: number; dz: number; ox: number; oz: number; yaw: number;
  fall: Fall; loads: Load[]; caught: number; from: { x: number; z: number }; pups: number[]; slapped: boolean;
  /** afloat: how long something heavy has stood on it, and which way it lies after a tow */
  press: number; turn: number;
}
export type DrillState = 'enter' | 'chase' | 'wind' | 'stuck' | 'pull' | 'leap' | 'grab' | 'flee' | 'stall' | 'doomed' | 'sunk' | 'gone';
export interface Drill { id: number; kind: 'drill' | 'thief' | 'polish'; x: number; z: number; y: number; face: number; state: DrillState; t: number; tilt: number; tx: number; tz: number; key: number; sx: number; sz: number; lost: number; hx: number; hz: number; carry: boolean; aim: { x: number; z: number; line: boolean } | null; chew: boolean; /** ticks the polisher will still stay over a line it has found, and where it found it */ busy: number; /** the point it is making for, and how long it will keep to it */ wx: number; wz: number; wt: number; /** where it was a moment ago, to tell when it is jammed */ px: number; pz: number; pt: number; /** ticks a chase has gone nowhere */ still: number; /** ticks it has stood at the edge of loose ice, waiting for the others */ halt: number; /** the line the polisher is after */ meal: number; /** how often it has had to hop out of the same corner, and where that was */ jams: number; jx: number; jz: number }
export interface Hut { x: number; z: number; y: number; r: number; glasses: number; of: number; lost: number; tilt: number; tx: number; tz: number; t: number; down: boolean }
/** where a thief is about to come from: shown on the ice before it sets out */
export interface Trail { pts: { x: number; z: number }[]; t: number; at: number; a: number }
export interface Pup { id: number; x: number; z: number; ax: number; az: number; mode: 'still' | 'circle' | 'follow'; r: number; face: number; state: 'under' | 'pop' | 'float' | 'jump' | 'aboard'; t: number; y: number }
export type YachtState = 'away' | 'haul' | 'aim' | 'charge' | 'turn' | 'stuck' | 'doomed' | 'sunk' | 'saved';
export interface Yacht { /** where the sturgeon sets it down */ rest?: { x: number; z: number }; x: number; z: number; y: number; face: number; state: YachtState; t: number; hp: number; tilt: number; tx: number; tz: number; /** how often he has moved off to find a clear line */ pair: number; /** the line his saw is cutting */ track: number; /** stuck fast in the snow at the shore, not in a hole */ bank: boolean }
export interface Sack { id: number; x: number; z: number; y: number; state: 'on' | 'sunk'; t: number }
export interface Enzo { x: number; z: number; face: number; job: 'follow' | 'fetch' | 'tow' | 'plank' | 'tea'; t: number; cargo: number; pup: number; slab: number; y: number; /** in the air over a gap */ hop: { x0: number; z0: number; x1: number; z1: number; t: number; T: number; up: number } | null; /** on the floe he is punting */ aboard: boolean }
export interface Giant { on: boolean; x: number; z: number; face: number; y: number; t: number; T: number; x0: number; z0: number; x1: number; z1: number; /** nose up, in radians */ pitch: number }
export interface Say { who: 'dora' | 'enzo' | 'baron' | 'pup' | 'deep'; text: string }
export type Ev =
  | { k: 'blade'; on: boolean } | { k: 'join'; x0: number; z0: number; x1: number; z1: number } | { k: 'crumbs'; cells: number[] }
  | { k: 'close'; slab: number; x: number; z: number; area: number } | { k: 'go'; slab: number } | { k: 'slap'; slab: number; x: number; z: number; size: number } | { k: 'under'; slab: number }
  | { k: 'splash'; x: number; z: number; size: number; kind: LoadKind } | { k: 'big'; x: number; z: number } | { k: 'open'; x: number; z: number; gap: boolean } | { /** a line has run into water, the shore or loose ice and is fast to it */ k: 'rim'; x: number; z: number; floe: boolean; /** at the snow, not at water */ shore?: boolean }
  | { k: 'hop'; kick: boolean } | { k: 'land'; kick: boolean } | { k: 'hurt'; x: number; z: number } | { k: 'ko' }
  | { k: 'wind'; id: number } | { k: 'slam'; id: number; x: number; z: number } | { k: 'enter'; id: number; x: number; z: number } | { k: 'drop'; n: number; x: number; z: number; big?: boolean } | { k: 'float'; slab: number; x: number; z: number; area: number } | { k: 'tip'; slab: number } | { k: 'leap'; id: number }
  | { k: 'grab'; id: number } | { k: 'theft'; id: number; left: number } | { k: 'away'; id: number } | { k: 'back'; x: number; z: number } | { k: 'rub'; x: number; z: number } | { k: 'chew'; x: number; z: number } | { k: 'veer' } | { k: 'balk'; x: number; z: number } | { k: 'trail' } | { /** snow thrown up at the shore: iron coming out of it, or going back in */ k: 'dive'; x: number; z: number; big?: boolean }
  | { k: 'tea'; x: number; z: number } | { k: 'lock' }
  | { k: 'pop'; id: number; x: number; z: number } | { k: 'fetch'; id: number } | { k: 'plank'; x: number; z: number } | { k: 'tow' } | { /** Enzo and his sled take off over a gap, and come down */ k: 'hup'; x: number; z: number } | { k: 'thud'; x: number; z: number } | { k: 'dock'; x: number; z: number }
  | { k: 'horn' } | { k: 'charge' } | { k: 'crunch'; x: number; z: number } | { k: 'dunk'; left: number } | { k: 'claw'; x: number; z: number } | { k: 'giant' } | { k: 'breach'; x: number; z: number }
  | { k: 'say'; say: Say } | { k: 'wave'; n: number; of: number } | { k: 'win' };
export interface Goal { text: string; x: number; z: number; r: number; done: number; of: number; /** what is being counted */ unit: string; kind: 'pup' | 'drill' | 'yacht' | 'spot' | 'hut' | 'none' }

export const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hyp = Math.hypot, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** heading (atan2(x, z): 0 faces the camera) turned towards `to` by at most `by` */
const turn = (a: number, to: number, by: number) => { const d = wrap(to - a); return wrap(a + clamp(d, -by, by)); };

export class BlackIce {
  tick = 0; stage: Stage; grid: IceGrid; rand: () => number; stop = 0; over: '' | 'win' | 'ko' = ''; overT = 0;
  dora = { x: 0, z: 0, y: 0, vx: 0, vz: 0, dir: 0, face: 0, speed: 0, state: 'skate' as 'skate' | 'hop' | 'hurt' | 'cheer', t: 0, hearts: HEARTS, safe: 0, cutting: false, hx0: 0, hz0: 0, hx1: 0, hz1: 0, hT: 1, kick: false, edge: 0 };
  enzo: Enzo = { x: 0, z: 0, face: 0, job: 'follow', t: 0, cargo: 0, pup: -1, slab: -1, y: 0, hop: null, aboard: false };
  strokes: Stroke[] = []; stroke: Stroke | null = null; strokeD = 0; private lastX = 0; private lastZ = 0; private lock = 0; private held = false; private sid = 0;
  slabs: Slab[] = []; drills: Drill[] = []; pups: Pup[] = []; sacks: Sack[] = []; yacht: Yacht | null = null; hut: Hut | null = null; trails: Trail[] = []; ways = new Ways(this); why: 'hits' | 'tea' | 'hut' = 'hits'; giant: Giant = { on: false, x: 0, z: 0, face: 0, y: -4, t: 0, T: 1, x0: 0, z0: 0, x1: 0, z1: 0, pitch: 0 };
  planks: { x0: number; z0: number; x1: number; z1: number; t: number }[] = []; /** floes towed into place so far */ docks = 0; /** m² broken by the story, not by her */ gift = 0; private told = new Set<string>();
  /** the stage script's own step counter and clock, its goal line, and the ring that shows where to cut */
  beat = 0; beatT = 0; goal: Goal = { text: '', x: 0, z: 0, r: 0, done: 0, of: 0, unit: '', kind: 'none' }; ring: { x: number; z: number; r: number; stand?: boolean } | null = null;
  /** a number the stage script wants to keep from tick to tick */
  memo = 0;
  /** where the camera looks when it is not on Dora: the finale only */
  look: { x: number; z: number } | null = null;
  /** the end of an open line still waiting to be joined, for the pulsing marker */
  loose: { x: number; z: number; /** the line hangs by its start: it is this end that has to go on */ end: boolean } | null = null; closes = 0; openTries = 0;
  stats = { loops: 0, drops: 0, best: 0, hits: 0, retries: 0, ticks: 0, biggest: 0, rubbed: 0, tips: 0 }; private ids = 0; private ev: Ev[] = []; private stuckT = 0; private check: ReturnType<BlackIce['snap']> | null = null;

  constructor(public opts: { stage: number; seed?: number }) {
    this.stage = STAGES[opts.stage]; this.rand = rng(opts.seed ?? 7); const s = this.stage;
    this.grid = new IceGrid(s.w, s.d, s.lake); this.dora.x = s.start[0]; this.dora.z = s.start[1]; this.dora.dir = this.dora.face = s.face ?? 0; this.enzo.x = s.start[0] - 2.4; this.enzo.z = s.start[1] + 0.8;
    s.setup(this); this.grid.settle(); this.checkpoint(); this.markCheck(); this.takeCheck();
  }

  // ---- things the stage scripts use ----
  emit(e: Ev) { this.ev.push(e); }
  say(who: Say['who'], text: string) { this.emit({ k: 'say', say: { who, text } }); }
  /** say a thing once in a game, however often it comes up */
  once(key: string, who: Say['who'], text: string) { if (this.told.has(key)) return false; this.told.add(key); this.say(who, text); return true; }
  next() { this.beat++; this.beatT = 0; }
  addPup(x: number, z: number, mode: Pup['mode'], r = 1.4) { const p: Pup = { id: ++this.ids, x, z, ax: x, az: z, mode, r, face: 0, state: 'under', t: 0, y: 0 }; this.pups.push(p); return p; }
  /** a machine comes out of the snow at the shore, at the given bearing from the middle of the lake */
  addIron(a: number, kind: Drill['kind'] = 'drill') {
    const p = this.landing(a, kind === 'polish' ? 1.3 : 0.9), { x, z } = p;
    const d: Drill = { id: ++this.ids, kind, x, z, y: 0, face: Math.atan2(x - p.sx, z - p.sz), state: 'enter', t: 0, tilt: 0, tx: 0, tz: 1, key: 0, lost: 0, sx: p.sx, sz: p.sz, hx: x, hz: z, carry: false, aim: null, chew: false, busy: 0, wx: 0, wz: 0, wt: 0, px: x, pz: z, pt: 0, still: 0, halt: 0, meal: 0, jams: 0, jx: -99, jz: 0 }; this.drills.push(d); this.emit({ k: 'enter', id: d.id, x, z }); return d;
  }
  /** where the lake ends at a bearing from the middle: how far out the first ice or water is */
  private bank(a: number) { const mx = this.stage.w / 2, mz = this.stage.d / 2, c = Math.cos(a), s = Math.sin(a); let r = hyp(mx, mz) + 2; while (r > 1 && this.grid.state(mx + c * r, mz + s * r) === LAND) r -= 0.1; return r; }
  /** where iron can step on to the ice (x, z) from the snow (sx, sz), as near as may be to a bearing from the middle: always
   *  just in from the bank. Where the ice at the bank is gone it is a little further along the shore, never further out on
   *  the lake. Loose ice will do, for iron takes it for ice; a cut-off corner only when there is nothing else. With `from`,
   *  only places that can be walked to from there */
  landing(a: number, r0: number, from?: { x: number; z: number }) {
    const G = this.grid, mx = this.stage.w / 2, mz = this.stage.d / 2, to = from ?? this.hut ?? this.dora, way = G.reach(to.x, to.z);
    for (const pass of from ? [0] : [0, 1, 2]) for (let k = 0; k < 126; k++) {
      const b = a + Math.ceil(k / 2) * 0.05 * (k % 2 ? 1 : -1), c = Math.cos(b), s = Math.sin(b), r = this.bank(b), at = (q: number) => ({ x: mx + c * (r - q), z: mz + s * (r - q) }), R = pass > 1 ? 0.45 : r0; let best = -1;
      for (let q = 0; q <= r0 + 0.9 && best < r0 + 0.65; q += 0.1) { const p = at(q), st = G.state(p.x, p.z); if (q > 0.15 && (st === WATER || st === LAND)) break; if (G.can(p.x, p.z, R) && (pass || way[G.at(p.x, p.z)])) best = q; }
      if (best >= 0) { const p = at(best), o = at(r0 > 1 ? -2.2 : -1.3); return { ...p, sx: o.x, sz: o.z }; }
    }
    if (from) return null as never; const p = this.free(mx, mz, r0) ?? { x: mx, z: mz }, o = this.bank(a) + 1.3; return { ...p, sx: mx + Math.cos(a) * o, sz: mz + Math.sin(a) * o };
  }
  /** a thief looks for the way out: the nearest place at the shore that it can still get to */
  wayOut(q: { x: number; z: number; hx: number; hz: number }) { const mx = this.stage.w / 2, mz = this.stage.d / 2; if (this.grid.can(q.hx, q.hz, 0.4) && this.grid.reach(q.x, q.z)[this.grid.at(q.hx, q.hz)]) return; const p = this.landing(Math.atan2(q.hz - mz, q.hx - mx), 0.9, q) as { x: number; z: number } | null; if (p) { q.hx = p.x; q.hz = p.z; } }
  /** the snow beyond the shore at (x, z) */
  snowBy(x: number, z: number) { const mx = this.stage.w / 2, mz = this.stage.d / 2, a = Math.atan2(z - mz, x - mx), r = this.bank(a) + 1.3; return { x: mx + Math.cos(a) * r, z: mz + Math.sin(a) * r }; }
  /** the way a thief will come, laid out on the ice `wait` ticks before it does */
  addTrail(a: number, wait: number) { this.trails.push({ pts: this.path(a), t: 0, at: wait, a }); this.emit({ k: 'trail' }); }
  private path(a: number) { const u = this.hut!, p = this.landing(a, 0.9), f = this.grid.field(u.x, u.z, 0.4), pts = [{ x: p.x, z: p.z }]; let { x, z } = p; for (let k = 0; k < 90 && hyp(u.x - x, u.z - z) > u.r + 0.7; k++) { const h = this.grid.heading(f, x, z, 0.4); if (h === null) break; x += Math.sin(h) * 0.4; z += Math.cos(h) * 0.4; pts.push({ x, z }); } return pts; }
  /** where the shore has been cut away under the start of a trail, the thief will come from beside it, and the trail says so */
  private mendTrails() { for (const t of this.trails) if (t.t < t.at && !this.grid.can(t.pts[0].x, t.pts[0].z, 0.45)) { const p = this.landing(t.a, 0.9); if (hyp(p.x - t.pts[0].x, p.z - t.pts[0].z) > 0.5) t.pts = this.path(t.a); } }
  addHut(x: number, z: number, glasses: number) { this.hut = { x, z, y: 0, r: 1.15, glasses, of: glasses, lost: 0, tilt: 0, tx: 0, tz: 1, t: 0, down: false }; this.grid.keep = [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].map(([a, b]) => this.grid.at(x + a, z + b)); }
  addSack(x: number, z: number) { this.sacks.push({ id: ++this.ids, x, z, y: 0, state: 'on', t: 0 }); }
  addYacht(x: number, z: number) { this.yacht = { x, z, y: 0, face: 0, state: 'turn', t: 0, hp: 3, tilt: 0, tx: 0, tz: 1, pair: 0, track: 0, bank: false }; return this.yacht; }
  passGiant(x0: number, z0: number, x1: number, z1: number, T: number, y = -5) { this.giant = { on: true, x: x0, z: z0, face: Math.atan2(x1 - x0, z1 - z0), y, t: 0, T, x0, z0, x1, z1, pitch: 0 }; this.emit({ k: 'giant' }); }
  alive() { return this.drills.filter(alive).length; }
  iceLeft() { return Math.min(1, (this.grid.area() + this.gift) / this.grid.startArea); }
  /** where a knock-out goes back to. What has to be played again (the step of the script, the trails laid, where the Baron
   *  stands) is noted the moment it is asked for; the ice is copied as soon as nothing on it is still moving. Taken all at
   *  once it could come late, in the middle of a wave, and going back to it found nobody there and the wave won */
  checkpoint() { this.wantCheck = true; this.asked = true; }
  private again = 0; private againAt = -1;  private wantCheck = false; private asked = false; private mark = { beat: 0, trails: [] as Trail[], yacht: null as Yacht | null };
  private markCheck() { if (this.asked) { this.asked = false; this.mark = { beat: this.beat, trails: this.trails.map((t) => ({ ...t, t: 0 })), yacht: this.yacht && { ...this.yacht } }; } }
  /** never with the hut on its way down: she would come back to a lake without it, and a raid that cannot end */ private takeCheck() { if (!this.wantCheck || this.hut?.down || this.slabs.some((s) => s.phase === 'crack' || s.phase === 'tow' || s.press > 0)) return; this.check = this.snap(); this.wantCheck = false; }
  private snap() {
    return { ...this.mark, grid: this.grid.save(), strokes: this.strokes.map((s) => ({ ...s, live: false, pts: [...s.pts] })), pups: this.pups.map((p) => ({ ...p })), dora: { x: this.dora.x, z: this.dora.z }, planks: [...this.planks], docks: this.docks, gift: this.gift, hut: this.hut && { ...this.hut }, rafts: this.slabs.filter((s) => s.phase === 'raft').map((s) => ({ ...s, loads: [], press: 0 })), sacks: this.sacks.map((s) => ({ ...s })) };
  }
  /** after the ice has been broken from outside (the breach): label it afresh, and get everyone off the hole */
  resettle() { this.grid.settleLabels(); const d = this.dora; if (!this.grid.can(d.x, d.z, DORA_R)) { const p = this.stand(d.x, d.z, 0, 0, 12); if (p) this.jump(p.x, p.z, 24, true); } }
  retry() {
    const c = this.check!; this.slip = 0; this.fest = 0; this.rimmed = false; this.mendDue = false; this.grid.load(c.grid); this.strokes = c.strokes.map((s) => ({ ...s, pts: [...s.pts] })); this.stroke = null; this.beat = c.beat; this.beatT = 0; this.pups = c.pups.map((p) => ({ ...p })); this.yacht = c.yacht && { ...c.yacht }; this.hut = c.hut && { ...c.hut }; /* the oftener she has to come back to the same raid, the more tea there is to lose */ this.again = this.againAt === c.beat ? this.again + 1 : 1; this.againAt = c.beat; if (this.hut) this.hut.glasses = Math.min(this.hut.of, Math.max(this.hut.glasses, 1 + this.again)); this.trails = c.trails.map((t) => ({ ...t, t: 0 })); this.wantCheck = this.asked = false; this.ways.clear(); this.why = 'hits'; this.look = null;
    this.planks = [...c.planks]; this.docks = c.docks; this.gift = c.gift; this.sacks = c.sacks.map((s) => ({ ...s })); this.slabs = c.rafts.map((s) => ({ ...s, loads: [] })); this.drills = []; this.over = ''; this.overT = 0; this.stop = 0; this.loose = null; this.untidy = -1; this.brew = false; this.berth = null; if (this.hut) this.hut.glasses = Math.max(2, this.hut.glasses); this.stats.retries++;
    Object.assign(this.dora, { x: c.dora.x, z: c.dora.z, y: 0, vx: 0, vz: 0, speed: 0, state: 'skate', t: 0, hearts: HEARTS, safe: SAFE_T, cutting: false }); Object.assign(this.enzo, { job: 'follow', t: 0, slab: -1, pup: -1, hop: null, aboard: false, y: 0 }); this.post = null; for (const p of this.pups) if (p.state === 'jump') p.state = 'float';
  }

  step(inp: Input): Ev[] {
    this.ev = []; this.tick++; if (this.over === 'ko') { this.overT++; this.fx(); return this.ev; }
    if (this.stop > 0) { this.stop--; if (this.stop === 1) this.sweep(); this.held = inp.cut; return this.ev; }
    this.sweep(); if (this.mendDue && !this.stroke && this.dora.state === 'skate') this.mend(); this.beatT++; this.stats.ticks++; if (this.over) this.overT++;
    if (this.loose && this.grid.st[this.grid.at(this.loose.x, this.loose.z)] !== CUT) this.loose = null; this.stage.update(this); this.markCheck(); if (this.tick % 15 === 0) this.mendTrails(); for (const t of this.trails) if (++t.t === t.at) this.addIron(t.a, 'thief'); this.trails = this.trails.filter((t) => t.t < t.at + 150); this.takeCheck(); if (this.fest > 0) this.fest--;
    if ((this.dora.state === 'skate' || this.dora.state === 'cheer') && !this.grid.floor(this.dora.x, this.dora.z)) this.offRaft();
    this.moveDora(inp); this.fx(); for (const d of this.drills) moveIron(this, d); if (this.yacht) moveYacht(this, this.yacht); this.footing();
    for (const p of this.pups) this.movePup(p); this.moveEnzo(); return this.ev;
  }
  /** ticks of celebration left: nothing hurts her while the Baron is going under */ fest = 0;
  /** nothing iron ever stands on water. Whatever was missed by the piece it stood on, or came down where ice used to be,
   *  goes in; what lands on a piece already breaking off goes with that piece */
  private footing() {
    const g = this.grid; for (const q of this.drills) { if (!up(q)) continue; const c = g.at(q.x, q.z), st = c < 0 ? LAND : g.st[c]; if (st === SLAB) { const s = this.slabs.find((o) => o.phase === 'crack' && this.has(o, c)); if (s && (q.kind !== 'polish' || s.area >= POLISH.need)) { this.doom(s, q); if (s.fall === 'dip') s.fall = 'dump'; } } else if (st === WATER) this.drown(q); }
    const y = this.yacht; if (y && (y.state === 'turn' || y.state === 'aim' || y.state === 'stuck') && !y.bank && g.state(y.x, y.z) === WATER) this.dunk(y);
  }
  /** straight in, wherever it is */
  private drown(q: Drill) { q.tilt = 0; this.plunge(q); this.stats.drops++; this.emit({ k: 'drop', n: 1, x: q.x, z: q.z, big: q.kind === 'polish' }); }
  private plunge(q: Drill, dx = 0, dz = 0) { q.state = 'sunk'; q.t = 0; q.tx = dx; q.tz = dz; q.y = Math.min(q.y, 0.1); const big = q.kind === 'polish'; this.emit({ k: 'splash', x: q.x, z: q.z, size: big ? 2 : 1, kind: 'drill' }); if (q.carry && this.hut) { q.carry = false; this.hut.glasses++; this.emit({ k: 'back', x: q.x, z: q.z }); } if (big) this.stop = 4; }
  private dunk(y: Yacht) { y.state = 'sunk'; y.t = 0; y.hp--; this.fest = FEST; this.emit({ k: 'splash', x: y.x, z: y.z, size: 2.6, kind: 'yacht' }); this.emit({ k: 'dunk', left: y.hp }); this.stop = 5; }
  /** what keeps moving whatever else happens: slabs, things sinking, the great shape */
  private fx() {
    for (const s of this.slabs) this.moveSlab(s); this.slabs = this.slabs.filter((s) => s.phase !== 'done');
    for (const s of this.sacks) if (s.state === 'sunk') s.t++; this.sacks = this.sacks.filter((s) => s.state === 'on' || s.t < SINK_T);
    this.drills = this.drills.filter((d) => (d.state !== 'sunk' || d.t < SINK_T) && (d.state !== 'gone' || d.t < AWAY)); for (const p of this.planks) p.t++;
    const g = this.giant; if (g.on) { g.t++; const k = g.t / g.T; g.x = g.x0 + (g.x1 - g.x0) * k; g.z = g.z0 + (g.z1 - g.z0) * k; if (g.t >= g.T) g.on = false; }
  }

  // ---- Dora ----
  private moveDora(inp: Input) {
    const d = this.dora; d.t++; if (d.safe > 0) d.safe--; if (this.lock > 0) this.lock--; if (!inp.cut) this.lock = 0;
    if (d.state === 'hop') {
      const k = Math.min(1, d.t / d.hT); d.x = d.hx0 + (d.hx1 - d.hx0) * k; d.z = d.hz0 + (d.hz1 - d.hz0) * k; d.y = Math.sin(k * Math.PI) * (d.kick ? 1.15 : 0.7);
      if (k >= 1) { d.y = 0; d.state = 'skate'; d.t = 0; if (this.over === 'win') d.state = 'cheer'; this.emit({ k: 'land', kick: d.kick }); /* the ice she was jumping for has gone while she was in the air */ this.offRaft(); } this.held = inp.cut; return;
    }
    if (d.state === 'hurt') { const v = 0.1 * Math.max(0, 1 - d.t / 14); this.slide(d.vx * v, d.vz * v); if (d.t >= HURT_T) { d.state = 'skate'; d.t = 0; d.speed = 0; } this.held = inp.cut; return; }
    if (d.state === 'cheer') { this.held = inp.cut; return; }
    const m = Math.min(1, hyp(inp.x, inp.z)), go = m > 0.25;
    if (this.rimmed && (!inp.cut || !this.grid.nearestEdge(d.x, d.z, 0.5, { hard: true }))) this.rimmed = false;
    // a slip of the thumb does not end a line: it waits where it was let go, and goes on from there if SPACE comes back
    if (inp.cut) { this.slip = 0; if (!this.lock && !d.cutting && !this.rimmed) this.bladeDown(); }
    else if (d.cutting && !this.slip) { this.slip = 1; if (this.strokeD > 0.6 && (this.snapTo(SNAP_UP, false) || this.snapTips())) { this.slip = 0; return; } }
    else if (d.cutting && ++this.slip > SLIP) { this.slip = 0; this.bladeUp(); if (this.dora.state !== 'skate') return; } this.held = inp.cut;
    const top = (d.cutting ? BLADE : SKATE) * (m > 0.9 ? 1 : 0.45 + 0.55 * m);
    if (go) {
      const want = Math.atan2(inp.x, inp.z), off = Math.abs(wrap(want - d.dir));
      // the way you press, at once: from rest or for a reversal she simply goes; mid-glide the line bends over a few ticks so a cut has round corners
      if (d.speed < 0.03 || off > 2.2) { d.dir = want; if (off > 2.2) d.speed = Math.min(d.speed, top * 0.5); } else d.dir = turn(d.dir, want, d.cutting ? 0.24 : 0.5);
      d.speed = Math.min(top, d.speed + top * 0.4); d.face = turn(d.face, d.dir, 0.5);
    } else d.speed = d.speed < 0.008 ? 0 : d.speed * 0.6;
    const bx = d.x, bz = d.z, sx = Math.sin(d.dir), sz = Math.cos(d.dir); let hit = false; d.edge = 0;
    if (d.speed > 0) hit = this.slide(sx * d.speed, sz * d.speed); this.caught = go && d.speed > 0.03 && hyp(d.x - bx, d.z - bz) < 0.02 ? this.caught + 1 : 0; if (this.caught > 3) this.ease(sx, sz); if (this.caught > 4 && !d.cutting) this.round(sx, sz); d.vx = d.x - bx; d.vz = d.z - bz;
    // water in the way and floor beyond it: she jumps it (never with the blade down, so a line can end at a hole)
    this.held0 = hit && go && hyp(d.vx, d.vz) < d.speed * 0.3 ? this.held0 + 1 : 0;
    // SPACE down means cutting: she never jumps with it held, whether or not the blade is in the ice
    if (hit && go && !d.cutting && !inp.cut && d.state === 'skate') { const l = this.across(Math.atan2(inp.x, inp.z)); if (l && (this.held0 > 3 || hyp(l.x - d.x, l.z - d.z) > 1)) return this.jump(l.x, l.z, HOP_T, false); d.edge = 1; }
    if (d.cutting && !this.slip) this.cutHere();
  }
  private slip = 0; /** her last line ended at water: no new one until she is clear of it */ private rimmed = false;
  /** the line has come to water, the shore or loose ice: it runs up to it and is fast there */
  private toRim(a: number, floe: boolean) {
    const d = this.dora, s = this.stroke!, g = this.grid, e = g.nearestEdge(d.x, d.z, 1, { hard: true, hx: Math.sin(a), hz: Math.cos(a), cone: 0.2 }) ?? g.nearestEdge(d.x, d.z, 1, { hard: true }); if (!e) return false;
    g.cut([...rasterLine(g.w, g.h, this.lastX, this.lastZ, d.x, d.z), ...rasterLine(g.w, g.h, d.x, d.z, e.x, e.z)], s.id, this.strokeD); s.pts.push({ x: e.x, z: e.z, d: this.strokeD + e.d }); s.b = true; this.rimmed = true; this.emit({ k: 'rim', x: e.x, z: e.z, floe, shore: this.bySnow(e.x, e.z) }); if (this.settle() || this.seal()) return true; this.endLine(); return true;
  }
  /** move, or slip along whatever is in the way. True when it was in the way */
  private slide(dx: number, dz: number) {
    const d = this.dora, g = this.grid, ok = (x: number, z: number) => g.can(x, z, DORA_R) && !this.inHut(x, z);
    if (ok(d.x + dx, d.z + dz)) { d.x += dx; d.z += dz; return false; }
    // a corner of water can lie between the points her footing is tried at, and then every step looks barred: one that takes
    // her no nearer to it is always free
    const here = g.clear(d.x, d.z), off = (x: number, z: number) => g.can(x, z, 0.1) && !this.inHut(x, z) && g.clear(x, z) >= Math.min(here, DORA_R) - 0.004;
    if (off(d.x + dx, d.z + dz) || (here > 0.12 && g.can(d.x + dx, d.z + dz, 0.12) && ok(d.x + dx * 1.6, d.z + dz * 1.6) && ok(d.x + dx * 2.4, d.z + dz * 2.4))) { d.x += dx; d.z += dz; return false; }
    // the blade runs straight into an edge and stops there; it does not wander off along it
    if (d.cutting && !this.slip && g.can(d.x, d.z, DORA_R * 0.7) && !this.inHut(d.x + dx, d.z + dz)) return true;
    if (!ok(d.x, d.z)) { const p = this.stand(d.x, d.z, 0, 0, 4); if (p) { d.x += clamp(p.x - d.x, -0.08, 0.08); d.z += clamp(p.z - d.z, -0.08, 0.08); } return true; }
    const L = hyp(dx, dz), a = Math.atan2(dx, dz); for (let k = 1; k <= 7; k++) for (const s of [1, -1]) { const b = a + s * k * 0.2, q = L * Math.max(0.35, Math.cos(k * 0.2)); if (ok(d.x + Math.sin(b) * q, d.z + Math.cos(b) * q)) { d.x += Math.sin(b) * q; d.z += Math.cos(b) * q; return k > 1; } }
    return true;
  }
  /** the far side of a gap she could jump, dead ahead or a little to either side */
  private across(a: number) {
    const d = this.dora, g = this.grid; for (const o of [0, 0.3, -0.3, 0.6, -0.6]) { let wet = false; for (let r = 0.05; r <= HOP; r += 0.1) { const x = d.x + Math.sin(a + o) * r, z = d.z + Math.cos(a + o) * r, s = g.state(x, z); if (s === LAND) break; if (s === WATER || !g.can(x, z, DORA_R)) wet = true; else if (wet && g.can(x, z, DORA_R + 0.02) && !this.inHut(x, z) && !this.near(x, z, 1)) return { x: x + Math.sin(a + o) * 0.1, z: z + Math.cos(a + o) * 0.1 }; } }
    return null;
  }
  /** ticks she has pressed on without getting anywhere */ private caught = 0;
  /** the corner of a hole just catches her although a step to one side the way is clear: she goes round it */
  private round(ux: number, uz: number) { const d = this.dora, g = this.grid; for (const q of [0.12, 0.2, 0.3, 0.4, 0.5]) for (const e of [1, -1]) { const x = d.x + uz * q * e, z = d.z - ux * q * e; if (![0, 0.35, 0.7, 1.1].every((m) => g.can(x + ux * m, z + uz * m, DORA_R) && !this.inHut(x + ux * m, z + uz * m))) continue; const a = d.x + uz * e * 0.07, b = d.z - ux * e * 0.07; if (!g.can(a, b, DORA_R * 0.6)) continue; d.x = a; d.z = b; return; } }
  /** hung up on a corner although the way on is clear: she eases off the edge, and a line that was being cut ends there */
  private ease(ux: number, uz: number) {
    const d = this.dora, g = this.grid; if (![0.3, 0.7].every((r) => g.can(d.x + ux * r, d.z + uz * r, DORA_R * 0.8) && !this.inHut(d.x + ux * r, d.z + uz * r))) return; if (d.cutting && !this.slip) { if (this.strokeD > 0.4) { this.toRim(d.dir, false); return; } }
    let best = g.clear(d.x, d.z), to: { x: number; z: number } | null = null; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, x = d.x + Math.sin(a) * 0.09, z = d.z + Math.cos(a) * 0.09; if (Math.sin(a) * ux + Math.cos(a) * uz < -0.4 || !g.can(x, z, 0.06)) continue; const c = g.clear(x, z); if (c > best + 0.005) { best = c; to = { x, z }; } } if (to) { d.x = to.x; d.z = to.z; } else { d.x += ux * 0.09; d.z += uz * 0.09; }
  }
  private inHut(x: number, z: number) { const u = this.hut; return !!u && !u.down && hyp(u.x - x, u.z - z) < u.r + DORA_R; }
  private near(x: number, z: number, r: number) { return this.drills.some((q) => q.state !== 'sunk' && q.state !== 'doomed' && hyp(q.x - x, q.z - z) < r); }
  private jump(x: number, z: number, T: number, kick: boolean) { const d = this.dora; Object.assign(d, { state: 'hop', t: 0, hx0: d.x, hz0: d.z, hx1: x, hz1: z, hT: T, kick, cutting: false }); if (hyp(x - d.x, z - d.z) > 0.2) d.face = Math.atan2(x - d.x, z - d.z); this.emit({ k: 'hop', kick }); }
  /** the best place to stand near (x, z), leaning towards (hx, hz) */
  stand(x: number, z: number, hx: number, hz: number, R = 7) {
    let best: { x: number; z: number } | null = null, bs = 1e9; for (let r = 0; r <= R; r += 0.2) { if (r - 0.9 > bs) break; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, ux = Math.sin(a), uz = Math.cos(a), s = r - 0.8 * (ux * hx + uz * hz) + (this.near(x + ux * r, z + uz * r, 1.4) ? 1.5 : 0); if (s < bs && this.grid.can(x + ux * r, z + uz * r, DORA_R + 0.08) && !this.inHut(x + ux * r, z + uz * r)) { bs = s; best = { x: x + ux * r, z: z + uz * r }; } } }
    return best;
  }
  private bladeDown() {
    const d = this.dora, g = this.grid, at = g.state(d.x, d.z); if (at !== ICE && at !== CUT) return; const id = ++this.sid, s: Stroke = { id, pts: [{ x: d.x, z: d.z, d: 0 }], live: true, a: false, b: false, from: { x: d.x, z: d.z } }; d.cutting = true; this.strokeD = 0; this.stroke = s; this.lastX = d.x; this.lastZ = d.z; this.loose = null; this.emit({ k: 'blade', on: true });
    const to = (x: number, z: number) => { g.cut(rasterLine(g.w, g.h, d.x, d.z, x, z), id, 0); s.pts.unshift({ x, z, d: 0 }); }; let old: { o: Stroke; x: number; z: number; from: Stroke['from']; a: boolean } | null = null, best = 0.95;
    // begun at the loose end of an older line, it is that line going on, and where that one started is where it has to get back to
    for (const o of this.strokes) if (!o.on) for (const k of [0, 1]) { if (k ? o.b : o.a) continue; const p = k ? o.pts[o.pts.length - 1] : o.pts[0], m = hyp(p.x - d.x, p.z - d.z), c = g.at(p.x, p.z); if (m < best && c >= 0 && g.st[c] === CUT) { const q = k ? o.from : o.b ? null : o.pts[o.pts.length - 1]; best = m; old = { o, x: p.x, z: p.z, from: q && { x: q.x, z: q.z }, a: !q }; } }
    if (old) { to(old.x, old.z); old.o.on = true; s.from = old.from; s.a = old.a; }
    // she cannot stand right at the edge, so a cut begun beside water, shore or an old line runs back to it
    else { const e = g.nearestEdge(d.x, d.z, 0.95, { hard: true }) ?? g.nearestEdge(d.x, d.z, 0.7, { stroke: id }); if (e) { to(e.x, e.z); s.a = true; s.from = null; } } this.strokes.push(s);
  }
  /** SPACE is up for good. An end that has stopped a little short of water, the shore or another line runs on to it */
  private bladeUp(snap = true) {
    const d = this.dora, s = this.stroke, g = this.grid; if (!s) { d.cutting = false; return; } this.slip = 0;
    if (snap && this.strokeD > 0.6) { const x = this.lastX, z = this.lastZ, e = g.nearestEdge(x, z, 1, { hard: true }) ?? g.nearestEdge(x, z, 0.75, { stroke: s.id, dist: this.strokeD, skip: 1e9 }); if (e) { g.cut(rasterLine(g.w, g.h, x, z, e.x, e.z), s.id, this.strokeD); s.pts.push({ x: e.x, z: e.z, d: this.strokeD + e.d }); s.b = true; this.emit({ k: 'rim', x: e.x, z: e.z, floe: false, shore: this.bySnow(e.x, e.z) }); if (this.settle()) return; } if (this.seal()) return; }
    this.endLine();
  }
  private bySnow(x: number, z: number) { for (let k = 0; k < 8; k++) if (this.grid.state(x + Math.sin(k * 0.785) * 0.3, z + Math.cos(k * 0.785) * 0.3) === LAND) return true; return false; }
  /** what looks joined is joined: a neck of ice between two edges no wider than the lines are drawn gives way, if it is all
   *  that holds a piece she has just cut beside */
  private seal() { const s = this.stroke; return !!s && this.grid.seal(s.id, this.strokeD, MIN_PIECE) && this.settle(); }
  private endLine() {
    const d = this.dora, s = this.stroke!; d.cutting = false; s.live = false; this.stroke = null; this.emit({ k: 'blade', on: false }); if (this.strokeD <= 1.2 && !s.from) return;
    const e = s.pts[s.pts.length - 1]; this.loose = s.a ? (s.b ? null : { x: e.x, z: e.z, end: true }) : s.from && { ...s.from, end: false };
    if (this.strokeD > 2) this.openTries++; if (this.loose) this.emit({ k: 'open', x: this.loose.x, z: this.loose.z, gap: hyp(this.loose.x - d.x, this.loose.z - d.z) > SNAP_UP });
  }
  private cutHere() {
    const d = this.dora, s = this.stroke!, g = this.grid, step = hyp(d.x - this.lastX, d.z - this.lastZ), floe = g.state(d.x, d.z) === FLOE, next = { x: d.x + Math.sin(d.dir) * 0.14, z: d.z + Math.cos(d.dir) * 0.14 }, stop = d.speed > 0.03 && !g.can(next.x, next.z, DORA_R) && !this.inHut(next.x, next.z);
    if (floe) { this.toRim(d.dir, true); return; } if (step < 0.045 && !stop) return;
    this.strokeD += step; g.cut(rasterLine(g.w, g.h, this.lastX, this.lastZ, d.x, d.z), s.id, this.strokeD); this.lastX = d.x; this.lastZ = d.z; if (step >= 0.045) s.pts.push({ x: d.x, z: d.z, d: this.strokeD }); if (this.settle()) return;
    if (this.strokeD > 0.8 && (this.tick % 2 === 0 || stop) && this.snapTo(SNAP_AHEAD, true)) return; if (this.stroke && this.strokeD > 0.8 && this.tick % 4 === 1 && this.snapTips()) return;
    if (stop && this.stroke) this.toRim(d.dir, false);
  }
  /** the crack runs ahead to the nearest cut, hole or shore, if that sets a piece free */
  private snapTo(r: number, ahead: boolean) {
    const d = this.dora, s = this.stroke!, g = this.grid, o = { stroke: s.id, dist: this.strokeD, skip: MIN_LOOP, ...(ahead ? { hx: Math.sin(d.dir), hz: Math.cos(d.dir), cone: 0.45 } : {}) };
    for (const e of [ahead ? null : this.towards(r), ...g.edges(d.x, d.z, r, o)]) {
      if (!e || !g.tryJoin(d.x, d.z, e.x, e.z, s.id, this.strokeD, Math.max(MIN_PIECE, Math.min(2.4, this.strokeD * 0.06)))) continue;
      s.pts.push({ x: e.x, z: e.z, d: this.strokeD + hyp(e.x - d.x, e.z - d.z) }); this.emit({ k: 'join', x0: d.x, z0: d.z, x1: e.x, z1: e.z }); return this.settle();
    }
    return false;
  }
  /** shutting a trapdoor by eye she passes a little outside the two ends of the open line: the crack runs over to every end
   *  she has passed close by, all at once, if that sets a piece free */
  private snapTips() {
    const s = this.stroke!, d = this.dora, g = this.grid, cells: number[] = [], runs: { x0: number; z0: number; x1: number; z1: number }[] = [];
    for (const o of this.strokes) if (o !== s && o.pts.length > 1) for (const e of [o.pts[0], o.pts[o.pts.length - 1]]) {
      const c = g.at(e.x, e.z); if (c < 0 || g.st[c] !== CUT) continue;
      let q = null as { x: number; z: number } | null, best = SNAP_TIP; for (const p of s.pts) { const k = hyp(p.x - e.x, p.z - e.z); if (k < best) { best = k; q = p; } }
      // still drawing nearer: wait until she is level with it
      if (!q || (hyp(d.x - e.x, d.z - e.z) <= best + 1e-6 && d.speed > 1)) continue;
      cells.push(...rasterLine(g.w, g.h, q.x, q.z, e.x, e.z)); runs.push({ x0: q.x, z0: q.z, x1: e.x, z1: e.z });
    }
    if (!runs.length || !g.tryCells(cells, s.id, this.strokeD, MIN_PIECE)) return false;
    for (const r of runs) this.emit({ k: 'join', ...r }); return this.settle();
  }
  /** the start of her own line, when that is in reach */
  private towards(r: number) { const p = this.stroke!.from, d = this.dora; return p && this.strokeD > MIN_LOOP && hyp(p.x - d.x, p.z - d.z) <= r + 0.25 ? { x: p.x, z: p.z } : null; }

  /** new water beside an older line that hung loose: the line runs on to it, so nothing stops a hair short of a rim */
  private mendDue = false;
  private mend() { this.mendDue = false; const g = this.grid; let any = false; for (const s of this.strokes) if (!s.live && !s.on) for (const k of [0, 1]) { if (k ? s.b : s.a) continue; const p = k ? s.pts[s.pts.length - 1] : s.pts[0], c = g.at(p.x, p.z); if (c < 0 || g.st[c] !== CUT) continue; const e = g.nearestEdge(p.x, p.z, 0.8, { hard: true }); if (!e) continue; g.cut(rasterLine(g.w, g.h, p.x, p.z, e.x, e.z), s.id, k ? 1e6 : 0); if (k) { s.pts.push({ x: e.x, z: e.z, d: p.d + e.d }); s.b = true; } else { s.pts.unshift({ x: e.x, z: e.z, d: 0 }); s.a = true; s.from = null; } any = true; } if (any && !this.stroke) this.settle(false); }
  /** the Baron's saw: his run is a line in the ice like any other */
  sawStart(x: number, z: number) { const s: Stroke = { id: ++this.sid, pts: [{ x, z, d: 0 }], live: false, a: true, b: true, from: null, on: true }; this.strokes.push(s); return s.id; }
  saw(id: number, x: number, z: number, rim: boolean) { const s = this.strokes.find((o) => o.id === id), g = this.grid; if (!s) return; const p = s.pts[s.pts.length - 1], L = hyp(x - p.x, z - p.z); if (L < 0.2 && !rim) return; let to = { x, z }; if (rim) { const e = g.nearestEdge(x, z, 3, { hard: true }); if (e) to = e; } g.cut(rasterLine(g.w, g.h, p.x, p.z, to.x, to.z), id, p.d + L); s.pts.push({ ...to, d: p.d + L }); if (rim) this.settle(false); }

  /** break off whatever the last cut set free */
  private settle(hers = true) {
    const r = this.grid.resolve(this.stroke?.id ?? -1), d = this.dora; if (r.crumbs.length) this.emit({ k: 'crumbs', cells: r.crumbs }); for (const b of r.tooBig) this.emit({ k: 'big', x: b.x, z: b.z }); if (!r.pieces.length) return false;
    const stroke = this.stroke, made = r.pieces.map((p) => this.makeSlab(p)), seam = hers || !this.grid.floor(d.x, d.z); if (hers) { d.cutting = false; if (stroke) stroke.live = false; this.stroke = null; this.loose = null; } this.closes++; this.openTries = 0; this.lock = 34;
    const n = made.reduce((a, s) => a + s.caught, 0); this.stats.loops++; this.stats.best = Math.max(this.stats.best, n); for (const s of made) this.stats.biggest = Math.max(this.stats.biggest, s.area);
    if (stroke && hers) this.untidy = stroke.id; if (!seam) { this.stop = 4; return true; }
    // the seam is under her feet: she kicks off it to the ice that stays, the way she is pressing if there is room
    const p = this.stand(d.x, d.z, Math.sin(d.dir), Math.cos(d.dir), 9); if (p) this.jump(p.x, p.z, KICK_T, true); this.stop = 4; return true;
  }

  /** the loop is made: what is left over of its line, and any stub too short to be worth keeping, closes up again */
  private untidy = -1; /** ticks she has been held up by the edge: only then is a hair's breadth of water worth a jump */ private held0 = 0;
  private sweep() { const id = this.untidy; if (id < 0) return; this.untidy = -1; const g = this.grid, len = new Map<number, number>(); for (let c = 0; c < g.n; c++) if (g.st[c] === CUT) len.set(g.stroke[c], (len.get(g.stroke[c]) ?? 0) + 1); g.heal((c) => g.stroke[c] === id || len.get(g.stroke[c])! * CELL < 1.6); }

  // ---- the pieces ----
  private makeSlab(p: Piece): Slab {
    const L = Math.sqrt(p.area), own = new Set(p.cells), g = this.grid, d = this.dora, on = (x: number, z: number, r: number) => { let k = 0; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (own.has(g.at(x + a, z + b))) k++; return k >= 2 || own.has(g.at(x, z)); };
    const s: Slab = { id: ++this.ids, cells: p.cells, area: p.area, cx: p.cx, cz: p.cz, L, t: 0, phase: 'crack', pt: 0, hang: ZIP + HANG + Math.round(Math.min(16, L * 2)), y: 0, vy: 0, th: 0, w: 0, dx: 0, dz: 1, ox: 0, oz: 0, yaw: 0, fall: 'dip', loads: [], caught: 0, from: { x: d.x, z: d.z }, pups: [], slapped: false, press: 0, turn: 0 };
    const load = (kind: LoadKind, id: number, x: number, z: number, m: number) => { s.loads.push({ kind, id, x: x - s.cx, z: z - s.cz, v: 0, m, off: false }); };
    for (const q of this.drills) if (up(q) && on(q.x, q.z, 0.45)) { if (q.kind === 'polish' && p.area < POLISH.need) { this.balk.push(q); continue; } this.doom(s, q); }
    const u = this.hut; if (u && !u.down && on(u.x, u.z, 0.8)) { u.down = true; load('hut', 0, u.x, u.z, 10); }
    const y = this.yacht; if (y && y.state !== 'doomed' && y.state !== 'sunk' && y.state !== 'away' && y.state !== 'saved' && on(y.x, y.z, 0.7)) { y.state = 'doomed'; y.t = 0; load('yacht', 0, y.x, y.z, YACHT.mass); s.caught++; }
    for (const q of this.sacks) if (q.state === 'on' && on(q.x, q.z, 0.3)) load('sack', q.id, q.x, q.z, 2.5);
    for (const q of this.pups) if (q.state === 'under' && on(q.x, q.z, 0.6)) s.pups.push(q.id);
    const m = s.loads.reduce((a, l) => a + l.m, 0); let mx = 0, mz = 0; for (const l of s.loads) { mx += (l.x * l.m) / m; mz += (l.z * l.m) / m; }
    // it goes down on the side the weight is; an empty piece goes down on the side away from her
    let ax = mx * 2, az = mz * 2; const px = s.cx - d.x, pz = s.cz - d.z, pl = hyp(px, pz) || 1; ax += (px / pl) * L * 0.25; az += (pz / pl) * L * 0.25; const al = hyp(ax, az) || 1; s.dx = ax / al; s.dz = az / al;
    s.fall = !s.loads.length ? 'dip' : p.area < m * 1.7 ? 'flip' : p.area > 26 ? 'plunge' : 'dump';
    if (this.stage.floe?.(this, s, own)) s.fall = 'floe';
    for (const q of this.balk) backOff(this, q); this.balk = [];
    this.slabs.push(s); this.emit({ k: 'close', slab: s.id, x: s.cx, z: s.cz, area: s.area }); return s;
  }
  private balk: Drill[] = [];
  private doom(s: Slab, q: Drill) { q.state = 'doomed'; q.t = 0; s.loads.push({ kind: 'drill', id: q.id, x: q.x - s.cx, z: q.z - s.cz, v: 0, m: MASS(q), off: false }); s.caught++; }
  // ---- loose ice afloat ----
  /** the floating piece under (x, z) */
  raftAt(x: number, z: number) { const c = this.grid.at(x, z); if (c < 0 || this.grid.st[c] !== FLOE) return null; return this.slabs.find((s) => s.phase === 'raft' && this.has(s, c)) ?? null; }
  /** broken under something too big for it: it goes straight down */
  sinkRaft(s: Slab) { for (const q of this.drills) if (up(q) && this.has(s, this.grid.at(q.x, q.z))) this.drown(q); this.grid.fill(s.cells, WATER); s.phase = 'under'; s.pt = 0; s.fall = 'dip'; this.emit({ k: 'under', slab: s.id }); this.offRaft(); }
  /** iron has stood on it too long: over it goes, and everything heavy with it */
  tip(s: Slab) {
    s.loads = []; s.caught = 0; for (const q of this.drills) if ((up(q) || (q.state === 'leap' && this.has(s, this.grid.at(q.tx, q.tz)))) && this.has(s, this.grid.at(q.x, q.z)) && q.kind !== 'polish') this.doom(s, q); for (const q of this.drills) if (q.kind === 'polish' && up(q) && this.has(s, this.grid.at(q.x, q.z))) this.doom(s, q);
    const y = this.yacht; if (y && y.state === 'charge' && this.has(s, this.grid.at(y.x, y.z))) { y.state = 'doomed'; y.t = 0; s.loads.push({ kind: 'yacht', id: 0, x: y.x - s.cx, z: y.z - s.cz, v: 0.03, m: YACHT.mass, off: false }); s.caught++; }
    let mx = 0, mz = 0; for (const l of s.loads) { mx += l.x * l.m; mz += l.z * l.m; } if (hyp(mx, mz) < 0.5) { mx = s.cx - this.dora.x; mz = s.cz - this.dora.z; } const L = hyp(mx, mz) || 1; s.dx = mx / L; s.dz = mz / L; s.fall = s.area > 26 ? 'plunge' : 'dump'; s.w = 0.01; s.slapped = false; s.phase = 'fall'; s.pt = 0; s.from = { x: this.dora.x, z: this.dora.z };
    this.grid.fill(s.cells, WATER); this.stats.tips++; this.stats.best = Math.max(this.stats.best, s.caught); this.emit({ k: 'tip', slab: s.id }); this.emit({ k: 'go', slab: s.id }); this.offRaft();
  }
  /** the ice she stood on has gone: she kicks off it to what stays */
  private offRaft() { const d = this.dora; if (d.state === 'hop' || this.grid.floor(d.x, d.z)) return; if (d.cutting) this.bladeUp(false); const p = this.stand(d.x, d.z, Math.sin(d.dir), Math.cos(d.dir), 12); if (p) this.jump(p.x, p.z, KICK_T, true); }
  private float(s: Slab) {
    const g = this.grid; s.y += (-0.1 + Math.sin((this.tick + s.id * 40) * 0.045) * 0.03 - s.y) * 0.08; const on = this.drills.filter((q) => up(q) && this.has(s, g.at(q.x, q.z))), big = on.find((q) => q.kind === 'polish');
    if (big && s.area < POLISH.need) { backOff(this, big); this.sinkRaft(s); return; }
    if (on.length) { let x = 0, z = 0; for (const q of on) { x += q.x - s.cx; z += q.z - s.cz; } const L = hyp(x, z) || 1; s.dx = x / L; s.dz = z / L; s.press++; s.th += (0.14 - s.th) * 0.12; if (s.press >= PRESS + s.area * 1.1) this.tip(s); return; }
    s.press = 0; const d = this.dora, here = d.state === 'skate' && this.has(s, g.at(d.x, d.z)); if (here) { const x = d.x - s.cx, z = d.z - s.cz, L = hyp(x, z) || 1; if (L > 0.3) { s.dx = x / L; s.dz = z / L; } } s.th += ((here ? 0.05 : 0.012 * Math.sin((this.tick + s.id * 17) * 0.037)) - s.th) * 0.1;
  }
  /** how far the slab reaches from (x, z) downhill */
  private reachOf(s: Slab, x: number, z: number) { let r = 0; while (r < 16) { const c = this.grid.at(s.cx + x + s.dx * r, s.cz + z + s.dz * r); if (c < 0 || !this.has(s, c)) return r; r += CELL; } return r; }
  private sets = new WeakMap<Slab, Set<number>>(); private has(s: Slab, c: number) { let o = this.sets.get(s); if (!o) this.sets.set(s, (o = new Set(s.cells))); return o.has(c); }
  private moveSlab(s: Slab) {
    if (s.phase === 'raft') { s.t++; s.pt++; this.float(s); return; } s.t++; s.pt++; const L = s.L, loaded = s.loads.some((l) => !l.off), set = (p: Slab['phase']) => { s.phase = p; s.pt = 0; };
    if (s.phase === 'crack') {
      // the crack runs round, then it drops a hand's breadth and hangs there, shivering
      if (s.t > ZIP) { s.y += (-0.09 - s.y) * 0.4; s.th = 0.012 * Math.sin(s.t * 1.9) * (s.t / s.hang); }
      if (s.t >= s.hang && s.fall === 'dip' && !s.pups.length && s.area >= RAFT) { this.grid.fill(s.cells, FLOE); this.mendDue = true; s.th = 0; set('raft'); this.emit({ k: 'float', slab: s.id, x: s.cx, z: s.cz, area: s.area }); return; }
      if (s.t >= s.hang) { this.grid.fill(s.cells, WATER); this.mendDue = true; s.w = s.fall === 'floe' ? 0 : 0.006; set(s.fall === 'floe' ? 'tow' : 'fall'); this.emit({ k: 'go', slab: s.id }); if (s.fall === 'floe') { this.enzo.job = 'tow'; this.enzo.slab = s.id; this.enzo.t = 0; } for (const id of s.pups) { const p = this.pups.find((q) => q.id === id)!; if (p.state === 'under') { p.state = 'pop'; p.t = -Math.round(20 + L * 5); p.ax = p.x; p.az = p.z; } } }
    } else if (s.phase === 'fall') {
      const k = s.fall === 'flip' ? 0.027 : s.fall === 'dump' ? 0.021 : s.fall === 'plunge' ? 0.015 : 0.0105;
      s.w += (k / L) * Math.cos(Math.min(s.th, 1.25)); s.w *= 0.985; s.th += s.w;
      s.vy += loaded ? -0.0011 : -0.0005; s.vy *= 0.96; s.y += s.vy;
      if (s.fall === 'flip') { if (s.th > 0.95) for (const l of s.loads) if (!l.off) this.dropLoad(s, l); if (s.th > 1.35 && !s.slapped) { s.w += 0.02; } if (s.th >= Math.PI) { s.th = Math.PI; if (!s.slapped) { s.slapped = true; this.emit({ k: 'slap', slab: s.id, x: s.cx, z: s.cz, size: L }); } s.w = 0; s.vy = 0.02; set('bob'); } }
      else if (s.fall === 'dip') { if (s.th > 0.42) set('under'), this.emit({ k: 'under', slab: s.id }); }
      else {
        const cap = s.fall === 'plunge' ? 0.95 : 0.8; if (s.th > cap) { s.th = cap; s.w *= 0.4; }
        for (const l of s.loads) if (!l.off && s.th > 0.2) { l.v += 0.0085 * Math.sin(s.th); l.x += s.dx * l.v; l.z += s.dz * l.v; if (this.reachOf(s, l.x, l.z) < 0.15 || s.y - (l.x * s.dx + l.z * s.dz) * Math.sin(s.th) < -0.75) this.dropLoad(s, l); }
        if (s.loads.every((l) => l.off) && s.pt > 8) { s.w = -0.012; s.vy = 0.045; set('bob'); }
      }
    } else if (s.phase === 'bob') {
      // rid of its load, it swings back up past level, slaps the water and rocks
      const f = s.fall === 'flip', rest = f ? Math.PI : 0; s.w += (rest - s.th) * (0.042 / Math.sqrt(L)); s.w *= 0.94; s.th += s.w; s.vy += (-0.06 - s.y) * 0.014; s.vy *= 0.95; s.y += s.vy;
      if (!s.slapped && s.th < 0.03) { s.slapped = true; this.emit({ k: 'slap', slab: s.id, x: s.cx, z: s.cz, size: L }); }
      if (s.pt > (f ? 14 : s.slapped ? 26 + L * 2 : 44)) { set('under'); this.emit({ k: 'under', slab: s.id }); }
    } else if (s.phase === 'under') {
      const k = Math.min(1, s.pt / 26), f = s.fall === 'flip', rest = f ? Math.PI + 0.35 : s.fall === 'dip' ? 0.62 : 0.42; s.w += (rest - s.th) * 0.004; s.w *= 0.93; s.th += s.w; s.vy += (-0.085 * k - s.vy) * 0.12; s.y += s.vy; s.ox += s.dx * 0.012 * k; s.oz += s.dz * 0.012 * k; if (s.pt > 120) set('done');
    } else if (s.phase === 'tow') this.towSlab(s);
    if (s.phase !== 'tow') for (const l of s.loads) if (!l.off) this.ride(s, l);
  }
  /** a rider goes where its spot on the slab goes */
  private ride(s: Slab, l: Load) {
    const a = l.x * s.dx + l.z * s.dz, c = Math.cos(s.th), x = s.cx + s.ox + l.x + s.dx * a * (c - 1), z = s.cz + s.oz + l.z + s.dz * a * (c - 1), y = s.y - a * Math.sin(s.th), o = l.kind === 'yacht' ? this.yacht : l.kind === 'hut' ? this.hut : l.kind === 'drill' ? this.drills.find((q) => q.id === l.id) : this.sacks.find((q) => q.id === l.id); if (!o) return;
    o.x = x; o.z = z; o.y = y; if ('tilt' in o) { o.tilt = s.th; o.tx = s.dx; o.tz = s.dz; if (s.phase === 'crack') o.t = s.t; }
  }
  private dropLoad(s: Slab, l: Load) {
    this.ride(s, l); l.off = true; const o = l.kind === 'drill' ? this.drills.find((q) => q.id === l.id) : l.kind === 'sack' ? this.sacks.find((q) => q.id === l.id) : null; if (o && 'kind' in o) { /* it slides on down past the end of the piece, not through it */ const r = (this.reachOf(s, l.x, l.z) + 0.7) / 24; this.plunge(o, s.dx * r, s.dz * r); } else if (o) { o.state = 'sunk'; o.t = 0; o.y = Math.min(o.y, 0.1); this.emit({ k: 'splash', x: o.x, z: o.z, size: 1, kind: l.kind }); }
    if (l.kind === 'drill') { this.stats.drops++; if (s.loads.every((q) => q.off || q.kind !== 'drill')) { this.emit({ k: 'drop', n: s.caught, x: s.cx, z: s.cz, big: s.loads.some((q) => q.m === POLISH.mass) }); if (s.caught > 1 || s.loads.some((q) => q.m === POLISH.mass)) this.brew = true; } }
    if (l.kind === 'hut') { this.emit({ k: 'splash', x: this.hut!.x, z: this.hut!.z, size: 2.4, kind: 'hut' }); this.fail('hut'); }
    if (l.kind === 'yacht') this.dunk(this.yacht!);
  }

  free(x: number, z: number, r: number) { for (let R = 0.1; R < 6; R += 0.2) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; if (this.grid.can(x + Math.sin(a) * R, z + Math.cos(a) * R, r)) return { x: x + Math.sin(a) * R, z: z + Math.cos(a) * R }; } return null; }
  /** the stage is lost for a reason other than being hit */
  fail(why: 'tea' | 'hut') { if (this.over) return; this.why = why; this.over = 'ko'; this.overT = 0; if (this.dora.cutting) this.bladeUp(false); this.emit({ k: 'ko' }); }
  hurt(x: number, z: number) {
    const d = this.dora; if (d.safe || this.fest > 0 || d.state === 'hop' || d.state === 'hurt' || d.state === 'cheer' || this.over) return false; if (d.cutting) this.bladeUp(false); const l = hyp(d.x - x, d.z - z) || 1; d.vx = (d.x - x) / l; d.vz = (d.z - z) / l; d.state = 'hurt'; d.t = 0; d.hearts--; d.safe = SAFE_T; this.stats.hits++; this.stop = 5; this.emit({ k: 'hurt', x: d.x, z: d.z }); if (d.hearts > 0 && this.stage.waves) this.once('hint-tea', 'enzo', 'Ow! Drop two at once and I\'ll have time to bring you hot tea!');
    if (d.hearts <= 0) { this.over = 'ko'; this.overT = 0; this.emit({ k: 'ko' }); } return true;
  }

  // ---- baby nerpas under the ice ----
  private movePup(p: Pup) {
    const d = this.dora, g = this.grid; p.t++;
    if (p.state === 'under') {
      if (this.slabs.some((s) => s.pups.includes(p.id))) return;
      // any open water overhead will do: a pup that swims under a hole comes up through it
      if ([[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([a, b]) => { const c = g.at(p.x + a, p.z + b); return c >= 0 && g.st[c] === WATER && !g.lead[c]; }) && !this.slabs.some((s) => s.phase !== 'under' && s.phase !== 'done' && s.phase !== 'raft' && hyp(s.cx - p.x, s.cz - p.z) < s.L) && [0, 1, 2, 3, 4, 5, 6, 7].every((q) => g.state(p.x + Math.sin(q * 0.785) * 0.7, p.z + Math.cos(q * 0.785) * 0.7) !== FLOE)) { p.state = 'pop'; p.t = -14; return; }
      // a floating piece over its place would keep it down for good, for loose ice cannot be cut: it moves on to firm ice
      if (p.mode !== 'follow' && this.tick % 30 === 0 && [[0, 0], [p.r * 0.7, 0], [-p.r * 0.7, 0], [0, p.r * 0.7], [0, -p.r * 0.7]].some(([a, b]) => g.state(p.ax + a, p.az + b) === FLOE)) { let to: { x: number; z: number } | null = null; for (let R = 0.5; R < 16 && !to; R += 0.5) for (let k = 0; k < 24 && !to; k++) { const a = (k / 24) * Math.PI * 2, x = p.ax + Math.sin(a) * R, z = p.az + Math.cos(a) * R; if ([0, 1, 1.7].every((m) => g.can(x, z, Math.max(0.2, m * 1.1)) && g.state(x, z) === ICE) && [0, 1, 2, 3, 4, 5, 6, 7].every((q) => g.state(x + Math.sin(q * 0.785) * 1.9, z + Math.cos(q * 0.785) * 1.9) !== FLOE)) to = { x, z }; } if (to) { p.ax = to.x; p.az = to.z; } }
      let tx = p.ax, tz = p.az; const s = 0.03;
      if (p.mode === 'circle') { const a = p.t * 0.011; tx += Math.cos(a) * p.r; tz += Math.sin(a) * p.r; } else if (p.mode === 'follow') { tx = d.x; tz = d.z; } else { tx += Math.sin(p.t * 0.02) * 0.15; tz += Math.cos(p.t * 0.017) * 0.15; }
      const dx = tx - p.x, dz = tz - p.z, D = hyp(dx, dz), keep = p.mode === 'follow' ? 0.5 : 0; if (D > keep + 0.02) { const v = Math.min(D - keep, p.mode === 'follow' ? (D > 5 ? 0.11 : 0.06) : s), x = p.x + (dx / D) * v, z = p.z + (dz / D) * v; if (g.state(x, z) !== LAND) { p.x = x; p.z = z; } p.face = turn(p.face, Math.atan2(dx, dz), 0.08); }
    } else if (p.state === 'pop') { if (p.t === 0) this.emit({ k: 'pop', id: p.id, x: p.x, z: p.z }); if (p.t > 46) { p.state = 'float'; p.t = 0; } }
    else if (p.state === 'float') { const e = this.enzo; if (e.job === 'fetch' && e.pup === p.id && this.post) { const dx = this.post.x - p.x, dz = this.post.z - p.z, D = hyp(dx, dz), x = p.x + (dx / D) * 0.045, z = p.z + (dz / D) * 0.045; if (D > 0.5 && [0.3, 0].every((r) => { const s = g.state(x + (dx / D) * r, z + (dz / D) * r); return s === WATER; })) { p.x = x; p.z = z; p.face = turn(p.face, Math.atan2(dx, dz), 0.1); } } }
    // out of the water and on to the sled in one bound
    else if (p.state === 'jump') { const e = this.enzo, k = Math.min(1, p.t / 24); p.x = p.ax + (e.x - p.ax) * k; p.z = p.az + (e.z - p.az) * k; p.y = Math.sin(k * Math.PI) * 1.1 + k * 0.3; p.face = turn(p.face, Math.atan2(e.x - p.ax, e.z - p.az), 0.2); if (k >= 1) { p.state = 'aboard'; e.cargo++; this.emit({ k: 'fetch', id: p.id }); } }
  }

  // ---- Enzo and his sled: on the ice, like anybody, and over a gap in one long hop. He fetches pups from the edge, punts
  // floes across, lays the odd plank and, when she is hurt, brings tea: the only way a heart ever comes back. In between he
  // waits well out of the way ----
  brew = false; private post: { x: number; z: number } | null = null; private noWay = 0;
  private moveEnzo() {
    const e = this.enzo, d = this.dora, g = this.grid; e.t++; let tx = e.x, tz = e.z, v = 0.11;
    if (e.hop) { const h = e.hop, k = Math.min(1, ++h.t / h.T); e.x = h.x0 + (h.x1 - h.x0) * k; e.z = h.z0 + (h.z1 - h.z0) * k; e.y = Math.sin(k * Math.PI) * h.up; if (k < 1) return; e.hop = null; e.y = 0; this.emit({ k: 'thud', x: e.x, z: e.z }); }
    const raft = e.job === 'tow' ? this.slabs.find((q) => q.id === e.slab && q.phase === 'tow') : null; if (e.job === 'tow' && !raft) e.job = 'follow';
    // he stands on the floe he has hooked, and punts it over
    if (raft) { const x = raft.cx + raft.ox, z = raft.cz + raft.oz; if (!e.aboard) { if (hyp(x - e.x, z - e.z) < raft.L * 0.7 + 1.6 || e.t > 70) { e.aboard = true; this.leapTo(x, z); } else this.trek(x, z, 0.21); return; } e.y = raft.y; e.face = turn(e.face, Math.atan2(x - e.x || 0.001, z - e.z), hyp(x - e.x, z - e.z) > 0.01 ? 0.1 : 0); e.x = x; e.z = z; return; } e.aboard = false; e.y = 0;
    // the ice under him has gone, or is going
    if (!g.floor(e.x, e.z)) { const p = this.free(e.x, e.z, 0.4) ?? this.stand(e.x, e.z, 0, 0, 30); if (p) this.leapTo(p.x, p.z); return; }
    if (e.job === 'follow') { const p = this.pups.find((q) => q.state === 'float'); if (p) { e.job = 'fetch'; e.pup = p.id; e.t = 0; this.post = null; } else if (this.brew && !this.over) { this.brew = false; if (d.hearts < HEARTS) { e.job = 'tea'; e.t = 0; this.once('tea', 'enzo', 'Two at once! That buys me time. Hot tea coming, one heart back!'); } } }
    if (e.job === 'fetch') { // to the edge nearest the pup, which swims over and jumps aboard
      const p = this.pups.find((q) => q.id === e.pup)!; if (!this.post || !g.can(this.post.x, this.post.z, 0.36) || e.t % 40 === 0) this.post = this.shoreOf(p); tx = this.post.x; tz = this.post.z; v = 0.2;
      if (p.state === 'float' && hyp(p.x - e.x, p.z - e.z) < (hyp(tx - e.x, tz - e.z) < 0.5 || p.t > 240 ? 1.7 : 1.15)) { p.state = 'jump'; p.t = 0; p.ax = p.x; p.az = p.z; } if (p.state === 'jump') return; if (p.state === 'aboard') { e.job = 'follow'; this.post = null; } }
    else if (e.job === 'tea') { tx = d.x - 0.9; tz = d.z + 0.3; v = 0.19; if (e.t > TEA_T && hyp(d.x - e.x, d.z - e.z) < 1.7 && d.state !== 'hurt') { d.hearts = Math.min(HEARTS, d.hearts + 1); e.job = 'follow'; this.post = null; this.emit({ k: 'tea', x: d.x, z: d.z }); } if (this.over) e.job = 'follow'; }
    else if (e.job === 'plank') { const p = this.gap!; tx = p.x1; tz = p.z1; v = 0.17; if (hyp(tx - e.x, tz - e.z) < 1.3 || e.t > 240) { this.layPlank(p); e.job = 'follow'; this.gap = null; } }
    else { if (this.hut && this.tick % 12 === 0 && hyp(d.x - e.x, d.z - e.z) < 1.9) this.post = null; if (!this.post || !g.can(this.post.x, this.post.z, 0.36) || (this.tick % 45 === 0 && this.crowd(this.post.x, this.post.z) > 1) || (this.tick % 15 === 0 && this.veil(this.post.x, this.post.z) > 0)) this.post = this.stage.enzo?.(this) ?? this.quiet(); tx = this.post.x; tz = this.post.z; }
    this.trek(tx, tz, v);
    // assist: cut off from the rest of the ice for two seconds, and Enzo lays a plank
    if (this.tick % 30 === 0 && e.job === 'follow' && !this.over && d.state === 'skate') { this.gap = this.cutOff(); this.stuckT = this.gap ? this.stuckT + 1 : 0; if (this.stuckT >= 4) { e.job = 'plank'; e.t = 0; this.stuckT = 0; } }
  }
  /** the way round open water, or over it in one hop when there is none; and never through people, huts or iron */
  private trek(tx: number, tz: number, v: number) {
    const e = this.enzo, d = this.dora, g = this.grid; if (hyp(tx - e.x, tz - e.z) < 0.05) return; let to = { x: tx, z: tz }; if (!g.can(tx, tz, 0.32)) to = this.free(tx, tz, 0.36) ?? to;
    const f = this.ways.to('enzo', to.x, to.z, 0.34, 16), p = g.onward(f, e.x, e.z, 0.32); if (!p) { if (++this.noWay > 16) { this.noWay = 0; this.overTo(to, f); } return; } this.noWay = 0;
    let dx = p.x - e.x, dz = p.z - e.z; const D = hyp(to.x - e.x, to.z - e.z), L = hyp(dx, dz) || 1; dx /= L; dz /= L; const ux = dx, uz = dz;
    const shy = (x: number, z: number, r: number) => { const a = e.x - x, b = e.z - z, q = hyp(a, b); if (q > r || q < 0.01) return; const k = (r - q) / r, side = a * dz - b * dx > 0 ? 1 : -1; dx += (a / q) * k * 1.6 + dz * side * k * 1.4; dz += (b / q) * k * 1.6 - dx * side * k * 1.4; };
    for (const q of this.drills) if (alive(q)) shy(q.x, q.z, q.kind === 'polish' ? 3 : 2.1); if (this.hut) shy(this.hut.x, this.hut.z, 2.4); if (this.yacht && this.yacht.state !== 'sunk') shy(this.yacht.x, this.yacht.z, 3.6); if (e.job === 'follow') { shy(d.x, d.z, 3); for (const q of this.pups) if (q.state === 'under') shy(q.x, q.z, 2.6); }
    const n = hyp(dx, dz) || 1, m = Math.min(v, D * 0.12 + 0.004), go = (a: number, b: number) => { const x = e.x + a * m, z = e.z + b * m; if (!g.can(x, z, 0.3) || this.inHut(x, z)) return false; e.x = x; e.z = z; if (m > 0.012) e.face = turn(e.face, Math.atan2(a, b), 0.14); return true; };
    if (go(dx / n, dz / n) || go(ux, uz)) return; const a0 = Math.atan2(ux, uz); for (let k = 1; k <= 6; k++) for (const s of [1, -1]) if (go(Math.sin(a0 + s * k * 0.25), Math.cos(a0 + s * k * 0.25))) return; if (++this.noWay > 30) { this.noWay = 0; this.overTo(to, f); }
  }
  /** no way round: across the water in one long hop, to the place that leaves him the least to go */
  private overTo(to: { x: number; z: number }, f: Field) {
    const e = this.enzo, g = this.grid; let best: { x: number; z: number } | null = null, bs = 1e9; for (const far of [3.4, 7]) { for (let k = 0; k < 32; k++) for (let r = 0.8; r <= far; r += 0.4) { const x = e.x + Math.sin((k / 32) * Math.PI * 2) * r, z = e.z + Math.cos((k / 32) * Math.PI * 2) * r; if (!g.can(x, z, 0.42) || this.near(x, z, 1.3) || this.inHut(x, z)) continue; const q = f.d[Math.floor(z / 0.5) * f.w + Math.floor(x / 0.5)] ?? -1, s = (q >= 0 ? q : hyp(to.x - x, to.z - z) * 2 + 20) + r * 0.6; if (s < bs) { bs = s; best = { x, z }; } } if (best && bs < 20) break; }
    const to2 = best as { x: number; z: number } | null; if (to2 && hyp(to2.x - e.x, to2.z - e.z) > 0.7) this.leapTo(to2.x, to2.z);
  }
  private leapTo(x: number, z: number) { const e = this.enzo, L = hyp(x - e.x, z - e.z); e.hop = { x0: e.x, z0: e.z, x1: x, z1: z, t: 0, T: Math.round(12 + Math.min(L, 8) * 5), up: 0.45 + Math.min(L, 8) * 0.2 }; if (L > 0.1) e.face = Math.atan2(x - e.x, z - e.z); this.emit({ k: 'hup', x: e.x, z: e.z }); }
  /** the best place at the edge to take a pup aboard from */
  private shoreOf(p: { x: number; z: number }) { const e = this.enzo; let best: { x: number; z: number } | null = null, bs = 1e9; for (let r = 0.4; r < 9; r += 0.25) { if (r * 1.2 > bs) break; for (let k = 0; k < 24; k++) { const x = p.x + Math.sin((k / 24) * Math.PI * 2) * r, z = p.z + Math.cos((k / 24) * Math.PI * 2) * r; if (!this.grid.can(x, z, 0.42)) continue; const s = r * 1.2 + hyp(x - e.x, z - e.z) * 0.15 + (this.near(x, z, 2) ? 3 : 0); if (s < bs) { bs = s; best = { x, z }; } } } return best ?? { x: e.x, z: e.z }; }
  /** what his sled would hide from us at (x, z): we look from the south and from above, so whatever is a little way north of it */
  veil(x: number, z: number) { let c = 0; const by = (o: { x: number; z: number }, w: number) => { const a = Math.abs(o.x - x), b = z - o.z; if (a < 2.1 && b > -0.9 && b < 3.4) c += w; }; for (const q of this.drills) if (alive(q)) by(q, 4); for (const p of this.pups) if (p.state === 'under' || p.state === 'float') by(p, 3); by(this.dora, 3); return c; }
  /** how much Enzo would be in the way at (x, z) */
  private crowd(x: number, z: number) {
    const d = this.dora, D = hyp(d.x - x, d.z - z); let c = this.veil(x, z) + Math.max(0, 6 - D) * 0.8 + Math.max(0, D - 9.5) * 0.5; if (this.stroke) for (let k = 0; k < this.stroke.pts.length; k += 8) c += Math.max(0, 3 - hyp(this.stroke.pts[k].x - x, this.stroke.pts[k].z - z)); if (this.loose) c += Math.max(0, 4 - hyp(this.loose.x - x, this.loose.z - z));
    for (const q of this.drills) if (alive(q)) c += Math.max(0, 4 - hyp(q.x - x, q.z - z)); for (const p of this.pups) if (p.state === 'under') c += Math.max(0, 4 - hyp(p.x - x, p.z - z)); if (this.hut) c += Math.max(0, 3.5 - hyp(this.hut.x - x, this.hut.z - z)); for (const t of this.trails) for (let k = 0; k < t.pts.length; k += 4) c += Math.max(0, 2 - hyp(t.pts[k].x - x, t.pts[k].z - z)) * 0.6;
    const y = this.yacht; if (y && y.state !== 'sunk') { const u = Math.sin(y.face), w = Math.cos(y.face), a = (x - y.x) * u + (z - y.z) * w; if (a > -3) c += Math.max(0, 3 - Math.abs((x - y.x) * w - (z - y.z) * u)) * 2; } return c;
  }
  private quiet() { const d = this.dora, e = this.enzo; let best = { x: e.x, z: e.z }, bs = 1e9; for (let r = 5; r <= 9.5; r += 1.5) for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2, x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r; if (!this.grid.can(x, z, 0.8)) continue; const s = this.crowd(x, z) + hyp(x - e.x, z - e.z) * 0.12; if (s < bs) { bs = s; best = { x, z }; } } return best; }
  private gap: { x0: number; z0: number; x1: number; z1: number } | null = null;
  /** the way to bridge off a patch of ice she cannot leave by jumping: null when she is not cut off */
  private cutOff() {
    const g = this.grid, d = this.dora, mine = g.reach(d.x, d.z); let own = 0, all = 0; for (let c = 0; c < g.n; c++) { if (mine[c]) own++; if (g.st[c] === ICE || g.st[c] === CUT || g.st[c] === BRIDGE || g.st[c] === FLOE) all++; } if (!own || own > all * 0.5) return null;
    // walk out over open water, one cell at a time, until other floor turns up; the lead in stage 3 is not Enzo's to plank
    const from = new Int32Array(g.n).fill(-1); let q: number[] = []; for (let c = 0; c < g.n; c++) if (mine[c]) { from[c] = c; q.push(c); }
    for (let r = 0; r < 90 && q.length; r++) { const n: number[] = []; for (const c of q) for (const k of [1, -1, g.w, -g.w]) { const e = c + k; if (from[e] >= 0 || g.st[e] === LAND) continue; if (g.st[e] === WATER) { if (g.lead[e]) continue; from[e] = from[c]; n.push(e); } else if (g.st[e] === ICE || g.st[e] === CUT || g.st[e] === FLOE) { if ((r + 1) * CELL < HOP - 0.5) return null; const p = (a: number) => ({ x: ((a % g.w) + 0.5) * CELL, z: (Math.floor(a / g.w) + 0.5) * CELL }), a = p(from[c]), b = p(e); return { x0: a.x, z0: a.z, x1: b.x, z1: b.z }; } } q = n; }
    return null;
  }
  private layPlank(p: { x0: number; z0: number; x1: number; z1: number }) { this.band(p.x0, p.z0, p.x1, p.z1, 0.62); this.planks.push({ ...p, t: 0 }); this.emit({ k: 'plank', x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 }); }
  /** make the water within `half` of a line walkable */
  band(x0: number, z0: number, x1: number, z1: number, half: number) {
    const g = this.grid, L = hyp(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / L, uz = (z1 - z0) / L; for (let c = 0; c < g.n; c++) if (g.st[c] === WATER) { const x = ((c % g.w) + 0.5) * CELL - x0, z = (Math.floor(c / g.w) + 0.5) * CELL - z0, a = x * ux + z * uz; if (a > -0.7 && a < L + 0.7 && Math.abs(x * uz - z * ux) <= half) g.st[c] = BRIDGE; } g.version++;
  }
  /** Enzo hooks a floe and tows it to where the stage wants it, turned to lie across the gap. There it is loose ice like any other */
  private towSlab(s: Slab) {
    if (!this.enzo.aboard || this.enzo.hop) s.pt = Math.min(s.pt, 1); const to = (this.berth ??= this.stage.dock!(this, s)), hook = 14, T = 110, k = clamp((s.pt - hook) / T, 0, 1), e = k * k * (3 - 2 * k); if (s.pt === 2) this.emit({ k: 'tow' }); s.y = -0.1 + Math.sin(s.t * 0.09) * 0.025; s.th = 0.03 * Math.sin(s.t * 0.06);
    s.ox = (to.wx - s.cx) * Math.min(1, e * 1.7) + (to.x - to.wx) * e; s.oz = (to.z - s.cz) * Math.max(0, (e - 0.15) / 0.85); s.yaw = to.yaw * e;
    if (k >= 1) this.moor(s, to.x, to.z, to.yaw);
  }
  private berth: { x: number; z: number; yaw: number; wx: number } | null = null;
  private moor(s: Slab, x: number, z: number, yaw: number) {
    const g = this.grid, own = new Set(s.cells), c = Math.cos(yaw), n = Math.sin(yaw), out: number[] = [], R = s.L * 2 + 1; for (let b = z - R; b < z + R; b += CELL) for (let a = x - R; a < x + R; a += CELL) { const e = g.at(a, b); if (e < 0 || g.st[e] !== WATER) continue; const u = ((e % g.w) + 0.5) * CELL - x, v = (Math.floor(e / g.w) + 0.5) * CELL - z; if (own.has(g.at(s.cx + u * c + v * n, s.cz - u * n + v * c))) out.push(e); }
    Object.assign(s, { cells: Int32Array.from(new Set(out)), cx: x, cz: z, ox: 0, oz: 0, turn: yaw, phase: 'raft', pt: 0, th: 0, press: 0, fall: 'dip' }); this.sets.delete(s); g.fill(s.cells, FLOE); this.berth = null; this.docks++; this.enzo.job = 'follow'; this.stage.docked?.(this, s); this.emit({ k: 'dock', x, z });
  }
  /** a hash of everything that matters, for the determinism test */
  hash() { let h = 2166136261; const add = (v: number) => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619); }; for (let c = 0; c < this.grid.n; c++) add(this.grid.st[c]); const d = this.dora; [d.x, d.z, d.hearts, this.enzo.x, this.enzo.z, this.beat].forEach(add); for (const q of this.drills) [q.x, q.z, q.t].forEach(add); if (this.yacht) [this.yacht.x, this.yacht.z, this.yacht.hp].forEach(add); return h >>> 0; }
}

export interface Save { v: number; stage: number; best: Record<number, { stars: number; ice: number; ticks: number }>; sound: boolean; calm: boolean }
export const freshSave = (): Save => ({ v: 2, stage: 0, best: {}, sound: true, calm: false });
export function parseSave(s: string | null): Save {
  const f = freshSave(); if (!s) return f; try { const o = JSON.parse(s) as Partial<Save>; if (typeof o !== 'object' || !o) return f; f.sound = o.sound !== false; f.calm = o.calm === true; if (o.v !== 2) return f; f.stage = clamp(Math.floor(Number(o.stage) || 0), 0, LAST);
    for (const [k, v] of Object.entries(o.best ?? {})) if (+k >= 0 && +k <= LAST && v && Number.isFinite(v.stars) && Number.isFinite(v.ice) && Number.isFinite(v.ticks)) f.best[+k] = { stars: clamp(Math.floor(v.stars), 0, 3), ice: clamp(v.ice, 0, 1), ticks: Math.max(0, v.ticks) }; } catch { /* a broken save starts afresh */ } return f;
}
/** stars: clearing the stage, never being hit, and leaving enough ice */
export const cleanOf = (g: BlackIce) => !g.stats.retries && (g.hut ? g.hut.glasses === g.hut.of : g.stats.hits === 0);
export const starsOf = (g: BlackIce) => 1 + (cleanOf(g) ? 1 : 0) + (g.iceLeft() >= g.stage.par ? 1 : 0);
