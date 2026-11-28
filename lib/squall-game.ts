// Squall: the rules. A Sumatra squall is crossing a twelve-storey 1970s HDB slab block in Ang Mo Kio from left to
// right, and every flat has washing out on bamboo poles. Dora climbs the outside of the block (pole to pole, ledge to
// aircon ledge, up the drainpipes and the stairwell's vent blocks) grabbing laundry off the poles and out of the air;
// Enzo runs the corridors inside, pushing poles out of windows as bridges for her, pulling poles in (banking what is
// on them) and taking what she carries when she reaches his window.
//
// The facade is a grid: BAYS columns by floors 0 (the void deck) to FLOORS. Dora is always on one cell (or moving
// between two); she moves only along the facade, so there is no depth to judge. Deterministic: randomness (the
// laundry, gusts and crows) comes from a seeded generator, so a seed replays a round exactly. 60 ticks a second.
// No DOM; drawing is lib/squall-scene.ts, the page app/squall/page.tsx, the helper bots lib/squall-ai.ts.
import type { AnimState } from './squall-clips.js';

export const TPS = 60;
export const BAYS = 16;
export const FLOORS = 12;
export const SAVE_KEY = 'squall-v2';
/** how much Dora can carry under her raincoat before she has to hand it to Enzo */
export const CARRY_MAX = 4;
/** Enzo's spare poles at the start */
export const SPARES = 2;
/** the squall front starts this far left of the block and the round ends when it has crossed the right end */
export const FRONT_START = -5;
export const FRONT_END = BAYS + 0.6;
/** the round lasts this long: the front crosses from FRONT_START to FRONT_END */
export const ROUND_TICKS = 90 * TPS;
export const FRONT_SPEED = (FRONT_END - FRONT_START) / ROUND_TICKS;
/** the drizzle runs this many bays ahead of the front: laundry there gets damp */
export const DRIZZLE = 2.5;
/** a piece is counted damp when it was this wet or more when saved */
export const DAMP_AT = 0.35;

// action lengths, in ticks
export const T_STEP = 10, T_CLIMB = 18, T_JUMP = 22, T_JUMP_PER = 3, T_LAND = 7, T_GRAB = 13, T_CATCH = 14, T_CAUGHT = 40;
export const T_RUN = 8, T_STAIRS = 22, T_PUSH = 20, T_PULL = 22, T_PULL_PER = 6, T_CARRY = 30, T_ECATCH = 24;
export const FALL_SPEED = 0.16; // floors a tick while Dora drops after a missed jump
/** a long jump (two or more bays across, or two floors) needs timing: Dora rocks on her hold, one swing every SWING
 *  ticks counted from when she came to rest, and the jump carries only when it is launched in the forward part of the
 *  swing (SWING_OK, as fractions of it). Launched off the swing she falls a bay short and drops to the hold below. */
export const SWING = 48, SWING_OK: [number, number] = [0.5, 0.86];

/** the facade, top floor first: S the stairwell's vent blocks (climbable; Enzo's stairs), I a drainpipe (climbable),
 *  P a window with a bamboo pole out, W a window with an empty pole holder (Enzo can push a pole out), L a concrete
 *  ledge, A an aircon ledge */
export const LAYOUT = [
  'SPWPILLSPWPIAPWS', // 12
  'SWPAIPWSLLPIWPPS', // 11
  'SPLLIWPSPAWIPWAS', // 10
  'SAWPIPPSWPLILPWS', // 9
  'SPPWIAWSPWPIPAPS', // 8
  'SWLLIPWSAPWIWPLS', // 7
  'SPWAIWPSPLLIPWPS', // 6
  'SLLPIPASWPWIAPWS', // 5
  'SPWWILLSPAPIWPPS', // 4
  'SAPLIWPSWPPILLAS', // 3
  'SWPWIPASPWLIPWPS', // 2
  'SPAPIWPSLLWIPAPS', // 1
];
export const STAIRS = [0, 7, 15];
/** the evening block's corridor side, laid out the same way: its washing hangs off the open common corridors, so P and
 *  W are pole holders on the corridor parapet, L a planter box on it and A a meter cupboard ledge */
export const LAYOUT_2 = [
  'SPWPLIPWSPAWIPWS', // 12
  'SAPWPIWPSWPLIPPS', // 11
  'SPLLPIPWSPWPIAWS', // 10
  'SWPAWIPPSLLPIWPS', // 9
  'SPPWAIWPSPWAIPLS', // 8
  'SLWPPIPASWPPIWPS', // 7
  'SPAWPILLSPWPIPAS', // 6
  'SWPPWIPWSAPWIPPS', // 5
  'SPLLPIWPSPWLIAWS', // 4
  'SAPWPIPWSWPPIPLS', // 3
  'SPWAPIWPSPLLIWPS', // 2
  'SPPWLIPASPWPIWPS', // 1
];
/** the two rounds. 0: the afternoon squall at an Ang Mo Kio slab block; 1: the evening squall at a Toa Payoh block with
 *  its washing out on the corridor side, which opens when round 0 has been saved with a star. The evening's gusts come
 *  more often and tug more pieces loose. Gust gaps are in seconds: the least, and the random extra on top. */
export interface Level {
  name: string; place: string; layout: string[]; stairs: number[]; side: 'flats' | 'corridor'; firstGust: [number, number]; gustGap: [number, number]; gustMax: number; gustP: number;
  /** how a pole is hung: the chance of 0, of 1 and of 2 pieces (the rest have 3) */
  wash: [number, number, number];
  /** washing the front has reached soaks through over this many bays before it is lost (it can still be saved, damp) */
  grace: number;
}
export const LEVELS: Level[] = [
  { name: 'Afternoon squall', place: 'Block 314, Ang Mo Kio', layout: LAYOUT, stairs: STAIRS, side: 'flats', firstGust: [8, 3], gustGap: [7, 4], gustMax: 4, gustP: 0.28, wash: [0.14, 0.4, 0.42], grace: 1.4 },
  { name: 'Evening squall', place: 'Block 28, Toa Payoh Lorong 6', layout: LAYOUT_2, stairs: [0, 8, 15], side: 'corridor', firstGust: [7, 2], gustGap: [6, 3], gustMax: 5, gustP: 0.34, wash: [0.08, 0.28, 0.44], grace: 0.6 },
];

export type CellKind = 'stair' | 'pipe' | 'window' | 'ledge' | 'aircon' | 'ground';
export type PieceKind = 'shirt' | 'sarong' | 'towel' | 'uniform';
export const PIECE_KINDS: PieceKind[] = ['shirt', 'sarong', 'towel', 'uniform'];
/** which look each kind can have: an item of the painted laundry sheet (0 a school shirt, 1 a school pinafore, 2 a batik
 *  sarong, 3 a striped towel, 4 a polka-dot T-shirt, 5 a gingham sarong; 6 and 7 the towel dyed blue and yellow) */
export const FABRICS: Record<PieceKind, number[]> = { shirt: [0, 4], sarong: [2, 5], towel: [3, 6, 7], uniform: [1] };
export type PieceState = 'pole' | 'loose' | 'falling' | 'carried' | 'banked' | 'lost';
export interface Piece {
  id: number; kind: PieceKind; fabric: number; state: PieceState;
  /** the pole it hangs on (while on a pole) */
  b: number; f: number; slot: number;
  /** where it is while falling, in bays and floors */
  x: number; y: number; vx: number; vy: number; spin: number;
  /** 0 dry to 1 soaked */
  wet: number;
  /** ticks until a loose piece (its peg taken by a crow) blows off */
  looseT: number;
  how: '' | 'grabbed' | 'caught' | 'pulled' | 'handed' | 'enzo-caught' | 'soaked' | 'ground' | 'carried-end';
}
export interface Cell { kind: CellKind; pole: boolean; b: number; f: number }
export interface Crow { id: number; b: number; f: number; state: 'in' | 'peck' | 'off'; /** it flew off with a peg (else it was chased off) */ peg: boolean; t: number; x: number; y: number; sx: number; sy: number }
export type DoraState = 'idle' | 'step' | 'climb' | 'jump' | 'fall' | 'caught' | 'land' | 'grab' | 'catch';
export type EnzoState = 'idle' | 'run' | 'stairs' | 'push' | 'pull' | 'carry' | 'catch';
export interface Mover { b: number; f: number; x: number; y: number; fx: number; fy: number; tx: number; ty: number; t: number; dur: number; face: -1 | 1 }
export interface Dora extends Mover { state: DoraState; carried: Piece[]; soaked: boolean; miss: boolean; catchT: number; up: boolean; /** the tick she came to rest, for the swing */ restAt: number; /** this jump was mistimed: she falls a bay short */ short: boolean }
export interface Enzo extends Mover { state: EnzoState; spares: number }
export interface Pad { left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean; act: boolean; act2: boolean }
export const idlePad = (): Pad => ({ left: false, right: false, up: false, down: false, jump: false, act: false, act2: false });
export type Ev =
  | { k: 'grab' | 'catch' | 'enzo-catch'; piece: number } | { k: 'bank'; n: number; how: 'handed' | 'pulled' }
  | { k: 'step' | 'climb' | 'jump' | 'land' | 'miss' | 'caught' | 'push' | 'pull' | 'stairs' }
  | { k: 'gust-warn' | 'gust' } | { k: 'crow' | 'crow-peg' | 'crow-shoo'; crow: number } | { k: 'soaked'; n: number }
  | { k: 'fell'; piece: number } | { k: 'drenched' } | { k: 'refuse'; who: 'dora' | 'enzo'; why: string } | { k: 'over' };
export interface Target { b: number; f: number; ok: boolean; /** where Dora ends up after a miss */ cb: number; cf: number; /** a long jump, which needs the swing */ timed: boolean }
export interface Opts { assist: boolean; /** which round: an index into LEVELS */ level: number }

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const KIND: Record<string, CellKind> = { S: 'stair', I: 'pipe', P: 'window', W: 'window', L: 'ledge', A: 'aircon' };

export class SquallGame {
  readonly seed: number; readonly opts: Opts; readonly lv: Level;
  private rnd: () => number;
  tick = 0; over = false;
  front = FRONT_START;
  /** bays a tick the front moves (the browser tests set it to 0 to hold the weather still) */
  frontSpeed = FRONT_SPEED;
  cells: Cell[][] = []; // [floor][bay], floor 0 is the void deck
  pieces: Piece[] = [];
  crows: Crow[] = [];
  dora: Dora; enzo: Enzo;
  events: Ev[] = [];
  /** the last thing a hero could not do, and why, for the HUD */
  note = { who: '' as '' | 'dora' | 'enzo', why: '', t: -999 };
  gustAt: number; gustWarn = false; gustT = -999;
  crowAt: number;
  private buf = { jump: -99, act: -99 };
  private lastDir = { x: 1, y: 0 };
  private nextId = 1;

  constructor(seed = 1, opts: Partial<Opts> = {}) {
    this.seed = seed; this.opts = { assist: true, level: 0, ...opts }; this.lv = LEVELS[this.opts.level] ?? LEVELS[0]; this.rnd = rng(seed * 7919 + 17);
    for (let f = 0; f <= FLOORS; f++) {
      const row: Cell[] = [];
      for (let b = 0; b < BAYS; b++) {
        const ch = f === 0 ? 'G' : this.lv.layout[FLOORS - f][b];
        row.push({ kind: f === 0 ? 'ground' : KIND[ch], pole: ch === 'P', b, f });
      }
      this.cells.push(row);
    }
    // the washing: most poles carry one or two pieces, a few three, some are empty already
    for (let f = 1; f <= FLOORS; f++) for (let b = 0; b < BAYS; b++) {
      if (!this.cells[f][b].pole) continue;
      const [w0, w1, w2] = this.lv.wash, r = this.rnd(), n = r < w0 ? 0 : r < w0 + w1 ? 1 : r < w0 + w1 + w2 ? 2 : 3;
      for (let k = 0; k < n; k++) {
        const kind = PIECE_KINDS[Math.floor(this.rnd() * 4)], fab = FABRICS[kind];
        this.pieces.push({ id: this.nextId++, kind, fabric: fab[Math.floor(this.rnd() * fab.length)], state: 'pole', b, f, slot: k, x: b, y: f, vx: 0, vy: 0, spin: 0, wet: 0, looseT: 0, how: '' });
      }
    }
    const mover = (b: number, f: number): Mover => ({ b, f, x: b, y: f, fx: b, fy: f, tx: b, ty: f, t: 0, dur: 0, face: 1 });
    this.dora = { ...mover(2, 0), state: 'idle', carried: [], soaked: false, miss: false, catchT: 0, up: false, restAt: 0, short: false };
    this.enzo = { ...mover(3, 1), state: 'idle', spares: SPARES };
    this.gustAt = this.lv.firstGust[0] * TPS + Math.floor(this.rnd() * this.lv.firstGust[1] * TPS);
    this.crowAt = 10 * TPS + Math.floor(this.rnd() * 4 * TPS);
  }

  // ---------------------------------------------------------------- the facade
  cell(b: number, f: number): Cell | null { return f < 0 || f > FLOORS || b < 0 || b >= BAYS ? null : this.cells[f][b]; }
  /** can Dora be on this cell: the ground, a pipe or vent blocks, a ledge, an aircon ledge, a pole, or Enzo's window */
  holds(b: number, f: number): boolean {
    const c = this.cell(b, f); if (!c) return false;
    if (c.kind !== 'window') return true;
    return c.pole || (this.enzo.b === b && this.enzo.f === f && this.enzo.state !== 'stairs');
  }
  /** what Dora is holding on to at a cell, for the scene and the clips */
  holdKind(b: number, f: number): 'ground' | 'climb' | 'ledge' | 'aircon' | 'pole' | 'sill' | 'air' {
    const c = this.cell(b, f); if (!c) return 'air';
    if (c.kind === 'ground') return 'ground';
    if (c.kind === 'stair' || c.kind === 'pipe') return 'climb';
    if (c.kind === 'ledge') return 'ledge';
    if (c.kind === 'aircon') return 'aircon';
    if (c.pole) return 'pole';
    return this.holds(b, f) ? 'sill' : 'air';
  }
  piecesOn(b: number, f: number) { return this.pieces.filter((p) => (p.state === 'pole' || p.state === 'loose') && p.b === b && p.f === f); }
  piecesOut() { return this.pieces.filter((p) => p.state === 'pole' || p.state === 'loose' || p.state === 'falling'); }
  /** is a bay (or a point) behind the squall front, in the downpour */
  wetAt(x: number) { return x < this.front - 0.5; }

  // ---------------------------------------------------------------- jumping
  /** where a jump in a direction lands. With the assist on, it looks up to three bays across and two floors up or
   *  down and picks the nearest hold that way; with it off, only straight lines two bays across or one up or down.
   *  When nothing is in reach, `ok` is false and (cb, cf) is where Dora would be caught after the drop. */
  jumpTarget(dx: number, dy: number, from: { b: number; f: number } = this.dora): Target {
    if (!dx && !dy) dx = this.dora.face;
    const A = this.opts.assist, mx = A ? 3 : 2, my = A ? 2 : 1;
    let best: { b: number; f: number; s: number } | null = null;
    for (let ox = -mx; ox <= mx; ox++) for (let oy = -my; oy <= my; oy++) {
      if (!ox && !oy) continue;
      if (dx && Math.sign(ox) !== dx) continue;
      if (!dx && Math.abs(ox) > (A ? 1 : 0)) continue;
      if (dy && Math.sign(oy) !== dy) continue;
      if (!A && dx && dy && Math.abs(ox) !== Math.abs(oy)) continue;
      if (!A && dx && !dy && oy) continue;
      const b = from.b + ox, f = from.f + oy;
      if (!this.holds(b, f)) continue;
      if (f === 0 && from.f > 0 && !dy) continue; // a sideways jump never drops to the ground on purpose
      const s = Math.abs(ox) + Math.abs(oy) * 1.2 + (!dy && oy ? 0.6 + (oy < 0 ? 0.2 : 0) : 0);
      if (!best || s < best.s) best = { b, f, s };
    }
    if (best) return { b: best.b, f: best.f, ok: true, cb: best.b, cf: best.f, timed: Math.max(Math.abs(best.b - from.b), Math.abs(best.f - from.f)) >= 2 };
    const b = clamp(from.b + (dx ? dx * 2 : 0), 0, BAYS - 1), f = clamp(from.f + Math.max(dy, 0), 0, FLOORS);
    const cf = this.catchBelow(b, f);
    return { b, f, ok: false, cb: b, cf, timed: false };
  }
  /** where Dora is in her swing, 0 to 1 (a long jump carries between SWING_OK[0] and SWING_OK[1]) */
  swing(at = this.tick) { const k = ((at - this.dora.restAt) % SWING + SWING) % SWING; return k / SWING; }
  swingOk(at = this.tick) { const s = this.swing(at); return s >= SWING_OK[0] && s < SWING_OK[1]; }
  /** the first hold at or below a point, the floor Dora is caught on after a drop (the void deck at worst) */
  catchBelow(b: number, f: number) { for (let k = Math.floor(f); k > 0; k--) if (this.holds(b, k)) return k; return 0; }
  /** the direction Dora would jump with no keys held: the way she last moved or faced */
  get aim() { return this.lastDir; }

  // ---------------------------------------------------------------- the tick
  step(dpad: Pad, epad: Pad) {
    this.events = [];
    if (this.over) { this.tick++; return; }
    this.tick++;
    if (dpad.jump) this.buf.jump = this.tick;
    if (dpad.act) this.buf.act = this.tick;
    this.stepDora(dpad);
    this.stepEnzo(epad);
    this.stepWeather();
    this.stepPieces();
    this.stepCrows();
    // hand-over: Dora at Enzo's window (or the bay next to it) passes him what she carries
    const d = this.dora, e = this.enzo;
    if (d.carried.length && d.state !== 'jump' && d.state !== 'fall' && e.state !== 'stairs' && d.f === e.f && Math.abs(d.b - e.b) <= 1) {
      const n = d.carried.length;
      for (const p of d.carried) { p.state = 'banked'; p.how = 'handed'; }
      d.carried = [];
      this.events.push({ k: 'bank', n, how: 'handed' });
      if (e.state === 'idle' || e.state === 'run') this.startE('carry', e.b, e.f, T_CARRY);
    }
    if (this.front >= FRONT_END || (this.tick > TPS * 5 && !this.piecesOut().length && !d.carried.length)) this.finish();
  }

  private finish() {
    this.over = true;
    for (const p of this.dora.carried) { p.state = 'banked'; p.how = 'carried-end'; }
    this.dora.carried = [];
    for (const p of this.pieces) if (p.state === 'pole' || p.state === 'loose' || p.state === 'falling') { p.state = 'lost'; p.how = 'soaked'; p.wet = 1; }
    this.events.push({ k: 'over' });
  }

  private refuse(who: 'dora' | 'enzo', why: string) {
    if (this.note.why === why && this.tick - this.note.t < 30) { this.note.t = this.tick; return; }
    this.note = { who, why, t: this.tick };
    this.events.push({ k: 'refuse', who, why });
  }

  private start(m: Mover, tx: number, ty: number, dur: number) { m.fx = m.x; m.fy = m.y; m.tx = tx; m.ty = ty; m.t = 0; m.dur = dur; }
  private startD(state: DoraState, tx: number, ty: number, dur: number) { this.dora.state = state; this.start(this.dora, tx, ty, dur); }
  private startE(state: EnzoState, tx: number, ty: number, dur: number) { this.enzo.state = state; this.start(this.enzo, tx, ty, dur); }

  private stepDora(pad: Pad) {
    const d = this.dora;
    if (d.catchT > 0) d.catchT--;
    if (d.state !== 'idle') {
      d.t++;
      const k = Math.min(1, d.t / Math.max(1, d.dur));
      if (d.state === 'jump') {
        d.x = lerp(d.fx, d.tx, k);
        const lift = 0.45 + 0.12 * Math.abs(d.tx - d.fx);
        d.y = lerp(d.fy, d.ty, k) + Math.sin(Math.PI * k) * lift;
        this.airCatch();
        if (k >= 1) {
          d.b = Math.round(d.tx); d.f = Math.round(d.ty);
          if (!d.miss && this.holds(d.b, d.f)) { this.startD('land', d.b, d.f, T_LAND); this.events.push({ k: 'land' }); }
          else { const cf = this.catchBelow(d.b, d.short ? d.f - 1 : d.f); d.miss = true; d.short = false; this.startD('fall', d.b, cf, Math.max(4, Math.ceil((d.f - cf) / FALL_SPEED))); this.events.push({ k: 'miss' }); }
        }
        return;
      }
      if (d.state === 'fall') {
        d.y = lerp(d.fy, d.ty, k); d.x = d.fx;
        this.airCatch();
        if (k >= 1) {
          d.f = Math.round(d.ty); d.b = Math.round(d.tx); d.y = d.f;
          if (d.f > 0 && !this.holds(d.b, d.f)) { const cf = this.catchBelow(d.b, d.f); this.startD('fall', d.b, cf, Math.max(4, Math.ceil((d.f - cf) / FALL_SPEED))); return; }
          d.miss = false;
          this.startD('caught', d.b, d.f, T_CAUGHT); this.events.push({ k: 'caught' });
          const e = this.enzo;
          if (e.b === d.b && e.f === d.f && (e.state === 'idle' || e.state === 'run' || e.state === 'carry')) this.startE('catch', e.b, e.f, T_ECATCH);
        }
        return;
      }
      d.x = lerp(d.fx, d.tx, k); d.y = lerp(d.fy, d.ty, k);
      if (d.state === 'catch' || d.state === 'grab') { d.x = d.b; d.y = d.f; }
      if (k >= 1) {
        d.b = Math.round(d.tx); d.f = Math.round(d.ty); d.x = d.b; d.y = d.f; d.state = 'idle'; d.restAt = this.tick;
      } else return;
    }
    // her hold went (Enzo walked away from the sill she was on): she drops to the next hold below
    if (!this.holds(d.b, d.f)) { d.miss = true; this.startD('fall', d.b, this.catchBelow(d.b, d.f), Math.max(4, Math.ceil(1 / FALL_SPEED))); this.events.push({ k: 'miss' }); return; }
    const dx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0), dy = (pad.up ? 1 : 0) - (pad.down ? 1 : 0);
    if (dx || dy) this.lastDir = { x: dx, y: dy };
    if (dx) d.face = dx as 1 | -1;
    // jump (Space): to the marked hold, or out into the air when there is none
    if (this.tick - this.buf.jump <= 8) {
      this.buf.jump = -99;
      const jx = dx || dy ? dx : this.lastDir.x, jy = dx || dy ? dy : this.lastDir.y;
      const tg = this.jumpTarget(jx, jy);
      const dist = Math.hypot(tg.b - d.b, tg.f - d.f);
      d.miss = !tg.ok; d.up = tg.f > d.f; d.short = false;
      if (tg.b !== d.b) d.face = (tg.b > d.b ? 1 : -1);
      let tb = tg.b, tf = tg.f;
      // a long jump off the swing falls a bay (or a floor) short
      if (tg.ok && tg.timed && !this.swingOk()) { d.miss = true; d.short = true; tb -= Math.sign(tg.b - d.b); if (tb === d.b) tf -= Math.sign(tg.f - d.f); }
      this.startD('jump', tb, tf, T_JUMP + Math.round(T_JUMP_PER * dist));
      this.events.push({ k: 'jump' });
      return;
    }
    // grab (E): a falling piece within reach, else a piece on this pole or the next one along, else shoo a crow
    if (this.tick - this.buf.act <= 8) {
      this.buf.act = -99;
      const fall = this.nearFalling(1.25);
      if (fall) { this.take(fall, 'caught'); this.startD('catch', d.b, d.f, T_CATCH); return; }
      const here = this.reachable();
      if (here) {
        if (d.carried.length >= CARRY_MAX) { this.refuse('dora', 'Arms full: take them to Enzo at his window'); return; }
        this.take(here, 'grabbed'); this.startD('grab', d.b, d.f, T_GRAB); return;
      }
      const crow = this.crows.find((c) => c.state !== 'off' && Math.abs(c.b - d.b) <= 1 && c.f === d.f);
      if (crow) { this.shoo(crow); this.startD('grab', d.b, d.f, T_GRAB); return; }
      this.refuse('dora', d.f === 0 ? 'Nothing to grab down here: climb up to the washing' : 'Nothing to grab here');
      return;
    }
    if (dx) {
      const b = d.b + dx;
      if (b < 0 || b >= BAYS) { this.refuse('dora', 'That is the end of the block'); return; }
      if (this.holds(b, d.f)) { this.startD('step', b, d.f, T_STEP); this.events.push({ k: 'step' }); return; }
      this.refuse('dora', 'A gap: press [jump] to jump to the marker');
      return;
    }
    if (dy > 0) {
      if (d.f >= FLOORS) { this.refuse('dora', 'This is the top floor'); return; }
      if (this.holds(d.b, d.f + 1)) { d.up = true; this.startD('climb', d.b, d.f + 1, T_CLIMB); this.events.push({ k: 'climb' }); return; }
      this.refuse('dora', 'Nothing to hold above: find a pipe, or jump');
      return;
    }
    if (dy < 0) {
      if (d.f === 0) { this.refuse('dora', 'You are on the ground'); return; }
      if (this.holds(d.b, d.f - 1)) { d.up = false; this.startD('climb', d.b, d.f - 1, T_CLIMB); this.events.push({ k: 'climb' }); return; }
      this.refuse('dora', 'Nothing to hold below: jump down with [jump]');
    }
  }

  /** the piece Dora's grab would take: on her pole first, then the pole next to her the way she faces, then the other
   *  (and with the assist on, the poles just above her and two bays along) */
  reachable(): Piece | null {
    const d = this.dora;
    for (const b of [d.b, d.b + d.face, d.b - d.face]) { const ps = this.piecesOn(b, d.f); if (ps.length) return ps[ps.length - 1]; }
    // with the assist on she also reaches up to the pole over her head (and the ones beside it) and two bays along
    if (this.opts.assist) {
      for (const b of [d.b, d.b + d.face, d.b - d.face]) { const ps = this.piecesOn(b, d.f + 1); if (ps.length) return ps[ps.length - 1]; }
      for (const b of [d.b + 2 * d.face, d.b - 2 * d.face]) { const ps = this.piecesOn(b, d.f); if (ps.length) return ps[ps.length - 1]; }
    }
    return null;
  }
  nearFalling(r: number): Piece | null {
    const d = this.dora; let best: Piece | null = null, bd = r;
    for (const p of this.pieces) if (p.state === 'falling') { const k = Math.hypot(p.x - d.x, (p.y - d.y) * 1.1); if (k < bd) { bd = k; best = p; } }
    return best;
  }
  private airCatch() {
    const p = this.nearFalling(0.8);
    if (p) { this.take(p, 'caught'); this.dora.catchT = 14; }
  }
  private take(p: Piece, how: 'grabbed' | 'caught') {
    const d = this.dora;
    if (d.carried.length >= CARRY_MAX) { this.refuse('dora', 'Arms full: take them to Enzo at his window'); return; }
    p.state = 'carried'; p.how = how; d.carried.push(p);
    this.events.push({ k: how === 'caught' ? 'catch' : 'grab', piece: p.id });
    for (const c of this.crows) if (c.state !== 'off' && c.b === p.b && c.f === p.f && !this.piecesOn(c.b, c.f).length) this.shoo(c);
  }
  private shoo(c: Crow) { c.state = 'off'; c.t = 0; c.sx = c.x; c.sy = c.y; this.events.push({ k: 'crow-shoo', crow: c.id }); }

  private stepEnzo(pad: Pad) {
    const e = this.enzo, d = this.dora;
    if (e.state !== 'idle') {
      e.t++;
      const k = Math.min(1, e.t / Math.max(1, e.dur));
      e.x = lerp(e.fx, e.tx, k); e.y = lerp(e.fy, e.ty, k);
      if (k < 1) { if (e.state === 'run' || e.state === 'carry') this.enzoCatch(); return; }
      e.b = Math.round(e.tx); e.f = Math.round(e.ty); e.x = e.b; e.y = e.f; e.state = 'idle';
    }
    this.enzoCatch();
    const dx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0), dy = (pad.up ? 1 : 0) - (pad.down ? 1 : 0);
    if (dx) e.face = dx as 1 | -1;
    if (pad.jump) { // push a pole out of this window
      const c = this.cells[e.f][e.b];
      if (c.kind !== 'window') return this.refuse('enzo', c.kind === 'stair' ? 'No window on the stairs' : 'No pole holder here: that is a wall');
      if (c.pole) return this.refuse('enzo', 'There is already a pole out here');
      if (e.spares <= 0) return this.refuse('enzo', 'No spare poles: pull one in first ([pull])');
      c.pole = true; e.spares--;
      this.startE('push', e.b, e.f, T_PUSH); this.events.push({ k: 'push' });
      return;
    }
    if (pad.act || pad.act2) { // pull the pole in, banking what is on it
      const c = this.cells[e.f][e.b];
      if (!c.pole) return this.refuse('enzo', 'There is no pole here to pull in');
      if (d.b === e.b && d.f === e.f && d.state !== 'jump') return this.refuse('enzo', 'Dora is on that pole!');
      if (d.state === 'jump' && Math.round(d.tx) === e.b && Math.round(d.ty) === e.f && !d.miss) return this.refuse('enzo', 'Dora is jumping onto that pole!');
      const ps = this.piecesOn(e.b, e.f);
      for (const p of ps) { p.state = 'banked'; p.how = 'pulled'; }
      c.pole = false; e.spares++;
      for (const cr of this.crows) if (cr.state !== 'off' && cr.b === e.b && cr.f === e.f) this.shoo(cr);
      this.startE('pull', e.b, e.f, T_PULL + T_PULL_PER * ps.length); this.events.push({ k: 'pull' });
      if (ps.length) this.events.push({ k: 'bank', n: ps.length, how: 'pulled' });
      return;
    }
    if (dx) {
      const b = e.b + dx;
      if (b < 0 || b >= BAYS) return this.refuse('enzo', 'That is the end of the corridor');
      this.startE('run', b, e.f, T_RUN);
      return;
    }
    if (dy) {
      const f = e.f + dy;
      if (!this.lv.stairs.includes(e.b)) return this.refuse('enzo', 'Floors change on the stairs (the vent-block columns)');
      if (f < 1 || f > FLOORS) return this.refuse('enzo', f < 1 ? 'This is the lowest corridor' : 'This is the top corridor');
      this.startE('stairs', e.b, f, T_STAIRS); this.events.push({ k: 'stairs' });
    }
  }
  /** a falling piece that blows past Enzo's window is snatched in */
  private enzoCatch() {
    const e = this.enzo;
    if (e.state === 'stairs') return;
    for (const p of this.pieces) if (p.state === 'falling' && Math.abs(p.x - e.x) < 0.6 && Math.abs(p.y - (e.y + 0.4)) < 0.45) {
      p.state = 'banked'; p.how = 'enzo-caught'; this.events.push({ k: 'enzo-catch', piece: p.id });
    }
  }

  private stepWeather() {
    this.front += this.frontSpeed;
    const d = this.dora;
    const wasSoaked = d.soaked; d.soaked = this.wetAt(d.x);
    if (d.soaked && !wasSoaked) this.events.push({ k: 'drenched' });
    for (const p of this.pieces) {
      const x = p.state === 'falling' ? p.x : p.state === 'carried' ? d.x : p.b;
      if (p.state === 'carried') { if (d.soaked) p.wet = Math.min(1, p.wet + 0.006); continue; }
      if (p.state !== 'pole' && p.state !== 'loose' && p.state !== 'falling') continue;
      if (this.wetAt(x)) {
        if (p.state === 'falling') { p.wet = 1; continue; }
        // under the rain it soaks through for a while (still worth saving, damp) before it is lost
        if (x >= this.front - 0.5 - this.lv.grace) { p.wet = Math.min(1, Math.max(p.wet, DAMP_AT) + 0.004); continue; }
        p.state = 'lost'; p.how = 'soaked'; p.wet = 1;
        this.events.push({ k: 'soaked', n: 1 });
      } else if (x < this.front + DRIZZLE) p.wet = Math.min(1, p.wet + 0.0045);
    }
    // gusts: a warning a second and a half ahead, then pieces near the front tug loose and flutter down
    if (!this.gustWarn && this.tick >= this.gustAt - 90) { this.gustWarn = true; this.events.push({ k: 'gust-warn' }); }
    if (this.tick >= this.gustAt) {
      this.gustWarn = false; this.gustT = this.tick;
      this.gustAt = this.tick + this.lv.gustGap[0] * TPS + Math.floor(this.rnd() * this.lv.gustGap[1] * TPS);
      this.events.push({ k: 'gust' });
      let n = 0;
      const near = this.pieces.filter((p) => (p.state === 'pole' || p.state === 'loose') && p.b > this.front - 0.5 && p.b < this.front + 6);
      for (const p of near) {
        if (n >= this.lv.gustMax) break;
        if (p.state === 'loose' || this.rnd() < this.lv.gustP) { this.blowOff(p); n++; }
      }
    }
  }
  private blowOff(p: Piece) {
    p.state = 'falling'; p.x = p.b + (p.slot - 1) * 0.15; p.y = p.f + 0.25; p.vx = 0.004 + this.rnd() * 0.006; p.vy = -0.012; p.spin = this.rnd() * 6;
    this.events.push({ k: 'fell', piece: p.id });
  }
  private stepPieces() {
    for (const p of this.pieces) {
      if (p.state === 'loose') { if (--p.looseT <= 0) this.blowOff(p); continue; }
      if (p.state !== 'falling') continue;
      p.spin += 0.05;
      p.vy = Math.max(-0.02, p.vy - 0.0004);
      p.x = clamp(p.x + p.vx + Math.sin(p.spin) * 0.006, -0.4, BAYS - 0.6); p.y += p.vy;
      if (p.y <= 0.15) { p.state = 'lost'; p.how = 'ground'; p.wet = 1; p.y = 0; }
    }
  }
  private stepCrows() {
    const d = this.dora;
    if (this.tick >= this.crowAt) {
      this.crowAt = this.tick + 9 * TPS + Math.floor(this.rnd() * 5 * TPS);
      const taken = new Set(this.crows.filter((c) => c.state !== 'off').map((c) => c.b * 100 + c.f));
      const options = this.pieces.filter((p) => p.state === 'pole' && p.b > this.front + 1 && p.b < this.front + 9 && !taken.has(p.b * 100 + p.f) && !(Math.abs(p.b - d.b) <= 1 && p.f === d.f));
      if (options.length && this.crows.filter((c) => c.state !== 'off').length < 2) {
        const p = options[Math.floor(this.rnd() * options.length)];
        const c: Crow = { id: this.nextId++, b: p.b, f: p.f, state: 'in', peg: false, t: 0, x: p.b + 4, y: p.f + 3, sx: p.b + 4, sy: p.f + 3 };
        this.crows.push(c); this.events.push({ k: 'crow', crow: c.id });
      }
    }
    for (const c of this.crows) {
      c.t++;
      if (c.state === 'in') {
        const k = Math.min(1, c.t / 120); c.x = lerp(c.sx, c.b + 0.25, k); c.y = lerp(c.sy, c.f + 0.55, k) + Math.sin(k * Math.PI) * 0.6;
        if (k >= 1) { c.state = 'peck'; c.t = 0; }
      } else if (c.state === 'peck') {
        if (!this.piecesOn(c.b, c.f).length || !this.cells[c.f][c.b].pole) { this.shoo(c); continue; }
        if (c.t >= 200) {
          const ps = this.piecesOn(c.b, c.f).filter((p) => p.state === 'pole');
          if (ps.length) { const p = ps[0]; p.state = 'loose'; p.looseT = 200; c.peg = true; this.events.push({ k: 'crow-peg', crow: c.id }); }
          this.shoo(c);
        }
      } else { c.x = c.sx + c.t * 0.05; c.y = c.sy + c.t * 0.03; }
      // Dora shoos a crow just by coming close
      if (c.state !== 'off' && c.f === d.f && Math.abs(c.b - d.x) <= 1.2 && d.state !== 'fall') this.shoo(c);
    }
    this.crows = this.crows.filter((c) => c.state !== 'off' || c.t < 120);
  }

  // ---------------------------------------------------------------- for the HUD, the scene and the tests
  get secondsLeft() { return Math.max(0, Math.min(Math.ceil(ROUND_TICKS / TPS), Math.ceil((FRONT_END - this.front) / FRONT_SPEED / TPS))); }
  /** how far the front has come: 0 at the start, 1 when it has crossed the block */
  get frontProgress() { return clamp((this.front - FRONT_START) / (FRONT_END - FRONT_START), 0, 1); }
  get tally() {
    let dry = 0, damp = 0, lost = 0, out = 0;
    for (const p of this.pieces) {
      if (p.state === 'banked') { if (p.wet >= DAMP_AT) damp++; else dry++; }
      else if (p.state === 'lost') lost++; else out++;
    }
    const total = this.pieces.length, saved = dry + damp;
    return { dry, damp, lost, out, total, saved, carried: this.dora.carried.length, score: dry * 10 + damp * 5, share: total ? saved / total : 0 };
  }
  get stars() { const s = this.tally.share; return s >= 0.75 ? 3 : s >= 0.55 ? 2 : s >= 0.3 ? 1 : 0; }
  /** which clip Dora plays */
  doraAnim(): AnimState {
    const d = this.dora;
    if (this.over) return this.stars >= 1 ? 'cheer' : 'shiver';
    if (d.catchT > 0) return 'catch';
    switch (d.state) {
      case 'jump': return 'jump';
      case 'fall': return 'fall';
      case 'caught': return 'caught';
      case 'land': return 'land';
      case 'grab': return 'grab';
      case 'catch': return 'catch';
      case 'climb': {
        const to = this.holdKind(Math.round(d.tx), Math.round(d.ty));
        if (d.up) return to === 'climb' ? 'climbUp' : 'pullUp';
        return 'climbDown';
      }
      case 'step': return d.f === 0 ? 'run' : 'shimmy';
    }
    const h = this.holdKind(d.b, d.f);
    if (h === 'pole') return 'hang';
    if (d.soaked) return 'shiver';
    if (h === 'climb') return 'hang';
    return 'idle';
  }
  enzoAnim(): AnimState {
    const e = this.enzo;
    if (this.over) return this.stars >= 1 ? 'cheer' : 'idle';
    switch (e.state) {
      case 'run': return 'run';
      case 'stairs': return e.ty > e.fy ? 'climbUp' : 'climbDown';
      case 'push': return 'push';
      case 'pull': return 'pull';
      // taking the washing in at the window first, then off down the corridor with the basket
      case 'carry': return e.t < 16 ? 'handIn' : 'carry';
      case 'catch': return 'catch';
    }
    return 'idle';
  }
}
