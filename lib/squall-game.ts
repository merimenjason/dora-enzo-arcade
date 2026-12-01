// Squall: the rules. A Sumatra squall is crossing an HDB block from left to right, and the washing is out on bamboo
// poles. Dora climbs the outside: pulling level with washing takes it, and reaching Enzo's window hands it in to him.
// Washing the rain reaches is lost. Four stages, each adding one thing: climbing and handing in; the long jump between
// two blocks; gusts that shake washing loose; crows that steal it.
//
// The facade is a grid of holds: lv.bays columns by floors 0 (the void deck) to lv.floors. Every bay of the block is a
// hold, so what looks reachable is; the only bays without one are the open air between two blocks. `plan` is the one
// place that says where a direction takes her: the keys, the marker and the bots all ask it. Deterministic: randomness
// comes from a seeded generator, so a seed replays a round exactly. 60 ticks a second. No DOM; drawing is
// lib/squall-scene.ts, the page app/squall/page.tsx, the bots lib/squall-ai.ts.
import type { AnimState } from './squall-clips.js';

export const TPS = 60;
/** how much Dora can carry before she has to hand it to Enzo */
export const CARRY_MAX = 4;
/** the rain starts this many bays left of the block, and the round ends when it has gone this far past the right end */
export const FRONT_START = -5, FRONT_PAST = 0.6;
/** a piece is caught by the rain when the rain's edge is this far past it, so it is seen to happen */
export const CAUGHT_AT = 0.3;
/** without the assist the rain comes this much faster, and Dora must reach Enzo's own window (not a hold beside, above or below it) */
export const NO_ASSIST_RAIN = 1.2;

// action lengths, in ticks
export const T_STEP = 10, T_CLIMB = 14, T_HOP = 14, T_LONG = 34, T_GRAB = 10, T_GIVE = 14, T_GIVE_PER = 6, T_TAKE = 24;
/** resting this long at a gap she climbed to, she looks across it */
export const LOOK_T = 20;
/** a gust shakes a piece this long before it comes off; a crow pecks this long before its peg goes */
export const T_LOOSE = 80, T_CROW_IN = 80, T_PECK = 170;
/** what is in the picture round Dora: gusts and crows only ever touch washing inside this */
export const VIEW_B = 2, VIEW_F = 1;

export interface Level {
  name: string; place: string; side: 'flats' | 'corridor';
  /** the one thing this stage teaches, for its button on the start card */
  adds: string;
  /** the facade, top floor first: S the stairwell's vent blocks, I a drainpipe, P a window with a bamboo pole out, L a
   *  concrete ledge, A an aircon ledge, E Enzo's window, a space the open air between two blocks */
  layout: string[];
  bays: number; floors: number;
  /** seconds until the rain has covered the block */
  secs: number;
  /** pieces of washing hung out */
  wash: number;
  /** the stars' shares of the washing */
  share: [number, number, number];
  gusts: boolean; crows: boolean;
}
const level = (l: Omit<Level, 'bays' | 'floors'>): Level => ({ ...l, bays: l.layout[0].length, floors: l.layout.length });
export const LEVELS: Level[] = [
  level({
    name: 'Afternoon', place: 'Block 314, Ang Mo Kio', side: 'flats', adds: 'Climb, grab, hand it to Enzo', secs: 55, wash: 18, share: [0.4, 0.65, 0.85], gusts: false, crows: false,
    layout: [
      'SPLIPAPI', // 5
      'SAPILPAI', // 4
      'SPAIPELI', // 3
      'SLPIAPPI', // 2
      'SPLIPLAI', // 1
    ],
  }),
  level({
    name: 'Two blocks', place: 'Blocks 314 and 315', side: 'flats', adds: 'The long jump', secs: 70, wash: 22, share: [0.4, 0.65, 0.85], gusts: false, crows: false,
    layout: [
      'SPIAPL  PIPAS', // 5
      'SAIPLP  AIPLS', // 4
      'SPIPAL  LIEPS', // 3
      'SLIPPA  PILPS', // 2
      'SPIALP  LIPAS', // 1
    ],
  }),
  level({
    name: 'Gusts', place: 'Block 320, Ang Mo Kio', side: 'flats', adds: 'Gusts shake washing loose', secs: 78, wash: 26, share: [0.4, 0.65, 0.85], gusts: true, crows: false,
    layout: [
      'SPAIPLPSPI', // 6
      'SAPIPAPSLI', // 5
      'SPLIAPLSPI', // 4
      'SLPIPPASEI', // 3
      'SPAILPPSPI', // 2
      'SLPIAPLSAI', // 1
    ],
  }),
  level({
    name: 'Evening', place: 'Block 28, Toa Payoh', side: 'corridor', adds: 'Crows steal washing', secs: 90, wash: 28, share: [0.4, 0.65, 0.85], gusts: true, crows: true,
    layout: [
      'SPIPLA  PIPAS', // 6
      'SAIPPL  PIALS', // 5
      'SPIALP  LIPPS', // 4
      'SLIPPA  PIEPS', // 3
      'SPILAP  AIPLS', // 2
      'SAIPLP  PIPAS', // 1
    ],
  }),
];

export type CellKind = 'stair' | 'pipe' | 'pole' | 'ledge' | 'aircon' | 'enzo' | 'ground' | 'air';
export type PieceKind = 'shirt' | 'sarong' | 'towel' | 'uniform';
export const PIECE_KINDS: PieceKind[] = ['shirt', 'sarong', 'towel', 'uniform'];
/** which look each kind can have: an item of the painted laundry sheet (0 a school shirt, 1 a school pinafore, 2 a batik
 *  sarong, 3 a striped towel, 4 a polka-dot T-shirt, 5 a gingham sarong; 6 and 7 the towel dyed blue and yellow) */
export const FABRICS: Record<PieceKind, number[]> = { shirt: [0, 4], sarong: [2, 5], towel: [3, 6, 7], uniform: [1] };
/** pole: hanging; loose: shaken by a gust or its peg gone, about to come off; falling; down: on the ground, where Dora
 *  can still pick it up; carried; saved: handed to Enzo; lost: caught by the rain */
export type PieceState = 'pole' | 'loose' | 'falling' | 'down' | 'carried' | 'saved' | 'lost';
export interface Piece {
  id: number; kind: PieceKind; fabric: number; state: PieceState;
  /** its bay and floor while it hangs or lies, and which place on the pole */
  b: number; f: number; slot: number;
  /** where it is while falling, in bays and floors */
  x: number; y: number; spin: number;
  /** ticks until a loose piece comes off */
  looseT: number;
  /** the tick its state last changed (staggered for an armful handed over), for the scene's flights */
  at: number;
}
export interface Cell { kind: CellKind; b: number; f: number }
export interface Crow { id: number; b: number; f: number; state: 'in' | 'peck' | 'off'; /** it flew off with a peg (else it was chased off) */ peg: boolean; t: number; x: number; y: number; sx: number; sy: number }
export type DoraState = 'idle' | 'step' | 'climb' | 'hop' | 'long' | 'grab' | 'give';
export interface Dora { b: number; f: number; x: number; y: number; fx: number; fy: number; tx: number; ty: number; t: number; dur: number; face: -1 | 1; state: DoraState; carried: Piece[]; up: boolean; soaked: boolean; catchT: number; landT: number }
export interface Enzo { b: number; f: number; takeT: number }
export interface Pad { left: boolean; right: boolean; up: boolean; down: boolean; jump: boolean }
export const idlePad = (): Pad => ({ left: false, right: false, up: false, down: false, jump: false });
/** where a direction takes her, and how: only a long jump needs Space as well */
export interface Plan { b: number; f: number; how: 'step' | 'climb' | 'hop' | 'long' }
export type Ev =
  | { k: 'grab' | 'catch' | 'fell'; piece: number } | { k: 'give'; n: number } | { k: 'lost'; piece: number }
  | { k: 'step' | 'climb' | 'hop' | 'long' | 'land' | 'full' | 'gust' | 'rain' | 'over' }
  | { k: 'crow' | 'crow-peg' | 'crow-shoo'; crow: number };
export interface Opts { assist: boolean; /** which stage: an index into LEVELS */ level: number }

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const KIND: Record<string, CellKind> = { S: 'stair', I: 'pipe', P: 'pole', L: 'ledge', A: 'aircon', E: 'enzo', ' ': 'air' };

export class SquallGame {
  readonly seed: number; readonly opts: Opts; readonly lv: Level;
  private rnd: () => number;
  tick = 0; over = false; private rest = 0;
  /** the direction held last tick, and one newly pressed while her hands were busy, kept for when they are free */
  private held = { x: 0, y: 0 }; private queued: { x: number; y: number } | null = null;
  front = FRONT_START;
  /** bays a tick the rain moves (the browser tests set it to 0 to hold the weather still) */
  frontSpeed: number;
  cells: Cell[][] = []; // [floor][bay], floor 0 is the void deck
  pieces: Piece[] = [];
  crows: Crow[] = [];
  dora: Dora; enzo: Enzo;
  events: Ev[] = [];
  gustAt: number; gustT = -999;
  crowAt: number;
  /** the way Dora last pressed: where the marker points when no key is held */
  aim = { x: 0, y: 1 };
  private jumpAt = -99;
  private nextId = 1;

  constructor(seed = 1, opts: Partial<Opts> = {}) {
    this.seed = seed; this.opts = { assist: true, level: 0, ...opts }; this.lv = LEVELS[this.opts.level] ?? LEVELS[0]; this.rnd = rng(seed * 7919 + 17);
    const { bays, floors, layout } = this.lv;
    this.frontSpeed = (bays + FRONT_PAST - FRONT_START) / (this.lv.secs * TPS) * (this.opts.assist ? 1 : NO_ASSIST_RAIN);
    for (let f = 0; f <= floors; f++) {
      const row: Cell[] = [];
      for (let b = 0; b < bays; b++) row.push({ kind: f === 0 ? 'ground' : KIND[layout[floors - f][b]], b, f });
      this.cells.push(row);
    }
    const ez = this.cells.flat().find((c) => c.kind === 'enzo')!;
    this.enzo = { b: ez.b, f: ez.f, takeT: 0 };
    // the washing: one piece on every pole, then seconds on poles picked by the seed
    const poles = this.cells.flat().filter((c) => c.kind === 'pole');
    const order = poles.map((c) => ({ c, r: this.rnd() })).sort((a, b) => a.r - b.r).map((o) => o.c);
    const hang = [...order, ...order.slice().reverse()].slice(0, Math.min(this.lv.wash, poles.length * 2));
    for (const c of hang) {
      const kind = PIECE_KINDS[Math.floor(this.rnd() * 4)], fab = FABRICS[kind];
      this.pieces.push({ id: this.nextId++, kind, fabric: fab[Math.floor(this.rnd() * fab.length)], state: 'pole', b: c.b, f: c.f, slot: this.piecesOn(c.b, c.f).length, x: c.b, y: c.f, spin: 0, looseT: 0, at: -999 });
    }
    this.dora = { b: 1, f: 0, x: 1, y: 0, fx: 1, fy: 0, tx: 1, ty: 0, t: 0, dur: 0, face: 1, state: 'idle', carried: [], up: true, soaked: false, catchT: 0, landT: 0 };
    this.gustAt = 9 * TPS; this.crowAt = 12 * TPS;
  }

  // ---------------------------------------------------------------- the facade
  cell(b: number, f: number): Cell | null { return f < 0 || f > this.lv.floors || b < 0 || b >= this.lv.bays ? null : this.cells[f][b]; }
  /** can Dora be on this cell: anywhere but the open air between two blocks */
  holds(b: number, f: number): boolean { const c = this.cell(b, f); return !!c && c.kind !== 'air'; }
  piecesOn(b: number, f: number) { return this.pieces.filter((p) => (p.state === 'pole' || p.state === 'loose' || p.state === 'down') && p.b === b && p.f === f); }
  piecesOut() { return this.pieces.filter((p) => p.state === 'pole' || p.state === 'loose' || p.state === 'falling' || p.state === 'down'); }
  /** is a point round about Dora, in the picture whichever way the camera is tracking */
  inView(b: number, f: number) {
    // at the edge of a long jump the picture is midway between her and its far side
    const d = this.dora, t = this.plan(this.aim.x, this.aim.y, d.state === 'idle' ? d : { b: Math.round(d.tx), f: Math.round(d.ty) }), c = t?.how === 'long' ? (d.x + t.b) / 2 : d.x;
    return Math.abs(b - c) <= VIEW_B && Math.abs(f - d.y) <= VIEW_F;
  }

  /** where a direction takes Dora from a hold: the nearest hold that way, one or two bays or floors off, stepping,
   *  climbing or hopping as it needs; a wider gap sideways is a long jump, which wants Space. Null: nowhere. */
  plan(dx: number, dy: number, from: { b: number; f: number } = this.dora): Plan | null {
    const { b, f } = from;
    const to = (tb: number, tf: number): Plan => {
      const k = (c: Cell | null) => c?.kind, a = k(this.cell(b, f)), z = k(this.cell(tb, tf)), far = Math.abs(tb - b) > 1 || Math.abs(tf - f) > 1;
      if (tb !== b && tf !== f || far) return { b: tb, f: tf, how: 'hop' };
      if (tb === b) return { b: tb, f: tf, how: 'climb' };
      const flat = (q?: CellKind) => q === 'ground' || q === 'ledge' || q === 'enzo', grip = (q?: CellKind) => q === 'stair' || q === 'pipe';
      return { b: tb, f: tf, how: (flat(a) && flat(z)) || (grip(a) && grip(z)) ? 'step' : 'hop' };
    };
    const straight = (x: number, y: number) => { for (let k = 1; k <= 2; k++) if (this.holds(b + x * k, f + y * k)) return to(b + x * k, f + y * k); return null; };
    let p: Plan | null = null;
    if (dx && dy) p = this.holds(b + dx, f + dy) ? to(b + dx, f + dy) : null;
    if (!p && dx) p = straight(dx, 0);
    if (!p && dy) {
      p = straight(0, dy);
      // from under the gap, up goes to the block beside it
      if (!p) for (const s of [this.dora.face, -this.dora.face]) if (!p && this.holds(b + s, f + dy)) p = to(b + s, f + dy);
    }
    if (!p && dx && f > 0) for (let k = 3; k <= 4 && !p; k++) if (this.holds(b + dx * k, f)) p = { b: b + dx * k, f, how: 'long' };
    return p;
  }

  // ---------------------------------------------------------------- the tick
  step(pad: Pad) {
    this.events = [];
    this.tick++;
    if (this.over) return;
    this.stepDora(pad);
    this.stepWeather();
    this.stepPieces();
    this.stepCrows();
    const e = this.enzo; if (e.takeT > 0) e.takeT--;
    if (this.front >= this.lv.bays + FRONT_PAST || (!this.piecesOut().length && !this.dora.carried.length && this.dora.state === 'idle')) this.finish();
  }
  private finish() {
    this.over = true;
    for (const p of this.piecesOut()) { p.state = 'lost'; p.at = this.tick; }
    this.events.push({ k: 'over' });
  }
  private startD(state: DoraState, tx: number, ty: number, dur: number) { const d = this.dora; d.state = state; d.fx = d.x; d.fy = d.y; d.tx = tx; d.ty = ty; d.t = 0; d.dur = dur; }

  private stepDora(pad: Pad) {
    const d = this.dora;
    if (d.catchT > 0) d.catchT--;
    if (d.landT > 0) d.landT--;
    const dx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0), dy = (pad.up ? 1 : 0) - (pad.down ? 1 : 0);
    if (dx || dy) this.aim = { x: dx, y: dy };
    const fresh = (dx && dx !== this.held.x) || (dy && dy !== this.held.y); this.held = { x: dx, y: dy };
    if (fresh && d.state !== 'idle') this.queued = { x: dx, y: dy }; // a key tapped while she is busy is kept for when she is done
    // resting at a gap she climbed to, she looks across it, so the marker, the Space cap and the picture all show it
    this.rest = dx || dy || d.state !== 'idle' ? 0 : this.rest + 1;
    if (this.rest >= LOOK_T && !this.aim.x) { const s = [d.face, -d.face].find((k) => this.plan(k, 0)?.how === 'long'); if (s) { this.aim = { x: s, y: 0 }; d.face = s as 1 | -1; } }
    if (pad.jump) this.jumpAt = this.tick;
    this.airCatch();
    if (d.state !== 'idle') {
      d.t++;
      const k = Math.min(1, d.t / Math.max(1, d.dur));
      d.x = lerp(d.fx, d.tx, k); d.y = lerp(d.fy, d.ty, k);
      if (d.state === 'hop') d.y += Math.sin(Math.PI * k) * 0.22;
      if (d.state === 'long') d.y += Math.sin(Math.PI * k) * 0.55;
      if (k < 1) return;
      if (d.state === 'hop' || d.state === 'long') { d.landT = 10; this.events.push({ k: 'land' }); }
      d.b = Math.round(d.tx); d.f = Math.round(d.ty); d.x = d.b; d.y = d.f; d.state = 'idle';
    }
    // at Enzo's window (with the assist, or on any hold next to it) she hands over all she has
    const e = this.enzo;
    if (d.carried.length && Math.max(Math.abs(d.f - e.f), Math.abs(d.b - e.b)) <= (this.opts.assist ? 1 : 0)) {
      const n = d.carried.length;
      d.carried.forEach((p, i) => { p.state = 'saved'; p.at = this.tick + i * T_GIVE_PER; });
      d.carried = []; if (e.b !== d.b) d.face = e.b > d.b ? 1 : -1;
      e.takeT = T_TAKE + n * T_GIVE_PER;
      this.startD('give', d.b, d.f, T_GIVE + n * T_GIVE_PER); this.events.push({ k: 'give', n });
      return;
    }
    // level with washing: she takes it, a piece at a time, while her arms have room
    const here = this.piecesOn(d.b, d.f);
    if (here.length && d.carried.length < CARRY_MAX) { this.take(here[here.length - 1], 'grab'); this.startD('grab', d.b, d.f, T_GRAB); return; }
    // a direction goes to the hold the marker is on; Space, only when that is a long jump
    const jump = this.tick - this.jumpAt <= 8;
    const q = this.queued; this.queued = null;
    const a = dx || dy ? { x: dx, y: dy } : jump ? this.aim : q ?? { x: 0, y: 0 };
    let p = a.x || a.y ? this.plan(a.x, a.y) : null;
    // Space at a gap jumps it, whichever way she came to it: the way she faces first
    if (jump && !dx && !dy && p?.how !== 'long') { const l = [d.face, -d.face].map((s) => this.plan(s, 0)).find((q) => q?.how === 'long'); if (l) p = l; }
    if (dx) d.face = dx as 1 | -1;
    if (!p || (p.how === 'long') !== jump && (p.how === 'long' || !(dx || dy || q))) return;
    this.jumpAt = -99;
    if (p.b !== d.b) d.face = p.b > d.b ? 1 : -1;
    d.up = p.f > d.f;
    this.startD(p.how, p.b, p.f, p.how === 'step' ? T_STEP : p.how === 'climb' ? T_CLIMB : p.how === 'hop' ? T_HOP : T_LONG);
    this.events.push({ k: p.how });
  }
  private airCatch() {
    const d = this.dora;
    for (const p of this.pieces) if (p.state === 'falling' && Math.hypot(p.x - d.x, p.y - d.y - 0.2) < (this.opts.assist ? 0.75 : 0.5)) this.take(p, 'catch');
  }
  private take(p: Piece, k: 'grab' | 'catch') {
    const d = this.dora; if (d.carried.length >= CARRY_MAX) return;
    p.state = 'carried'; p.at = this.tick; d.carried.push(p);
    if (k === 'catch') d.catchT = 16;
    this.events.push({ k, piece: p.id });
    if (d.carried.length === CARRY_MAX) this.events.push({ k: 'full' });
  }

  private stepWeather() {
    const was = this.front; this.front += this.frontSpeed;
    if (was < -0.5 && this.front >= -0.5) this.events.push({ k: 'rain' });
    this.dora.soaked = this.dora.x < this.front;
    for (const p of this.piecesOut()) {
      const x = p.state === 'falling' ? p.x : p.b;
      if (x >= this.front - CAUGHT_AT) continue;
      p.state = 'lost'; p.at = this.tick; if (p.f === 0 || x !== p.b) p.x = x;
      this.events.push({ k: 'lost', piece: p.id });
    }
    if (!this.lv.gusts || this.tick < this.gustAt) return;
    // the first one waits until she has an arm free, so what it teaches can be done and the message is not 'Arms full'
    if (this.gustT < 0 && this.dora.carried.length >= CARRY_MAX) return;
    // a gust shakes loose a piece or two that Dora can see and get under; with none, it waits
    const d = this.dora, near = this.pieces.filter((p) => p.state === 'pole' && this.inView(p.b, p.f) && p.f >= d.f && p.f >= 2 && p.b > this.front + 1 && !(p.b === d.b && p.f === d.f));
    if (!near.length) return;
    this.gustT = this.tick; this.gustAt = this.tick + (8 + Math.floor(this.rnd() * 4)) * TPS;
    for (let n = 0; n < 2 && near.length; n++) { const p = near.splice(Math.floor(this.rnd() * near.length), 1)[0]; p.state = 'loose'; p.looseT = T_LOOSE + n * 40; }
    this.events.push({ k: 'gust' });
  }
  private stepPieces() {
    for (const p of this.pieces) {
      if (p.state === 'loose' && --p.looseT <= 0) { p.state = 'falling'; p.at = this.tick; p.x = p.b; p.y = p.f + 0.1; p.spin = this.rnd() * 6; this.events.push({ k: 'fell', piece: p.id }); }
      if (p.state !== 'falling') continue;
      // it flutters down its own column of the block, and lies on the ground to be picked up if she misses it
      p.spin += 0.05; p.y -= 0.0115; p.x = p.b + Math.sin(p.spin) * 0.18;
      if (p.y <= 0) { p.state = 'down'; p.f = 0; p.y = 0; p.x = p.b; p.slot = 0; p.at = this.tick; }
    }
  }
  private shoo(c: Crow) { c.state = 'off'; c.t = 0; c.sx = c.x; c.sy = c.y; this.events.push({ k: 'crow-shoo', crow: c.id }); }
  private stepCrows() {
    const d = this.dora;
    if (this.lv.crows && this.tick >= this.crowAt && !this.crows.length) {
      const near = this.pieces.filter((p) => p.state === 'pole' && this.inView(p.b, p.f) && p.f >= 2 && p.b > this.front + 1.5 && Math.abs(p.b - d.b) + Math.abs(p.f - d.f) >= 2);
      if (near.length) {
        const p = near[Math.floor(this.rnd() * near.length)];
        this.crowAt = this.tick + (10 + Math.floor(this.rnd() * 5)) * TPS;
        const s = p.b >= d.x ? 1 : -1, c: Crow = { id: this.nextId++, b: p.b, f: p.f, state: 'in', peg: false, t: 0, x: p.b + s * 3, y: p.f + 1.5, sx: p.b + s * 3, sy: p.f + 1.5 };
        this.crows.push(c); this.events.push({ k: 'crow', crow: c.id });
      }
    }
    for (const c of this.crows) {
      c.t++;
      if (c.state === 'off') { c.x = c.sx + c.t * 0.05; c.y = c.sy + c.t * 0.03; continue; }
      if (c.state === 'in') {
        const k = Math.min(1, c.t / T_CROW_IN); c.x = lerp(c.sx, c.b, k); c.y = lerp(c.sy, c.f + 0.35, k) + Math.sin(k * Math.PI) * 0.4;
        if (k >= 1) { c.state = 'peck'; c.t = 0; }
      } else if (!this.piecesOn(c.b, c.f).length || !this.inView(c.b, c.f)) { this.shoo(c); continue; } // out of her sight it gives up
      else if (c.t >= T_PECK) {
        const p = this.piecesOn(c.b, c.f).find((q) => q.state === 'pole');
        if (p) { p.state = 'loose'; p.looseT = 30; c.peg = true; this.events.push({ k: 'crow-peg', crow: c.id }); }
        this.shoo(c); continue;
      }
      // Dora beside it, above it or below it frightens it off
      if (Math.abs(c.b - d.x) + Math.abs(c.f - d.y) <= 1.3) this.shoo(c);
    }
    this.crows = this.crows.filter((c) => c.state !== 'off' || c.t < 120);
  }

  // ---------------------------------------------------------------- for the HUD, the scene and the tests
  /** seconds until the rain has covered the block */
  get secondsLeft() { const full = this.lv.bays + FRONT_PAST - FRONT_START; return Math.max(0, Math.ceil((full - (this.front - FRONT_START)) / (full / this.lv.secs) / (this.opts.assist ? 1 : NO_ASSIST_RAIN))); }
  /** how far the rain has come: 0 at the start, 1 when it has crossed the block */
  get frontProgress() { return clamp((this.front - FRONT_START) / (this.lv.bays + FRONT_PAST - FRONT_START), 0, 1); }
  /** how many pieces each star takes */
  get need() { return this.lv.share.map((s) => Math.ceil(this.pieces.length * s)); }
  get tally() {
    const n = (s: PieceState) => this.pieces.filter((p) => p.state === s).length;
    return { saved: n('saved'), lost: n('lost'), carried: this.dora.carried.length, total: this.pieces.length };
  }
  get stars() { const s = this.tally.saved; return this.need.filter((k) => s >= k).length; }
  /** which clip Dora plays */
  doraAnim(): AnimState {
    const d = this.dora;
    if (this.over) return this.stars >= 1 ? 'cheer' : 'shiver';
    if (d.catchT > 0 && d.state !== 'give') return 'catch';
    switch (d.state) {
      case 'hop': return 'jump';
      case 'long': return d.t * 2 < d.dur ? 'jump' : 'fall';
      case 'grab': return 'grab';
      case 'give': return 'handIn';
      case 'climb': return d.up ? (this.cell(Math.round(d.tx), Math.round(d.ty))?.kind === 'stair' || this.cell(Math.round(d.tx), Math.round(d.ty))?.kind === 'pipe' ? 'climbUp' : 'pullUp') : 'climbDown';
      case 'step': return d.f === 0 ? 'run' : 'shimmy';
    }
    if (d.landT > 0) return 'land';
    const h = this.cell(d.b, d.f)?.kind;
    if (h === 'pole' || h === 'stair' || h === 'pipe') return 'hang';
    return d.soaked ? 'shiver' : 'idle';
  }
  /** Enzo's clip: he takes the washing in, beckons while she has some for him, and watches otherwise */
  enzoAnim(): AnimState {
    if (this.enzo.takeT > 0) return 'handIn';
    if (this.over) return this.stars >= 1 ? 'cheer' : 'idle';
    return this.dora.carried.length ? 'cheer' : 'idle';
  }
}
