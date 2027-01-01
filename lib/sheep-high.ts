// Definitely Not Sheep: the high pasture. One of the hills opens an eye. It is larger in every shape, so force comes to nothing, once with
// each; but it strikes at what it sees, and a flock that has fallen apart is nothing to be seen. Whoever then stands up behind it, hits it.
// What it is made of, and what comes after that, stands further down.
import { BULL, CRANE, FRIEND, SNAKE, WOLF, bones, coil, crawl, frames, grow, pose, seatsBit, seatsReady, sit, smooth, clamp, track, type Pose, type Seats, type Track } from './sheep-beast.js';
import type { Spot } from './sheep-field.js';
import { SLAM } from './sheep-slam.js';
import { HERD, NONE, RUN, pour, wrap, type Game, type Input, type Rider } from './sheep-game.js';
import { flightAt, makeFlight, steer, type Flight } from './sheep-flight.js';
import { pay } from './sheep-road.js';

const { sin, cos, sqrt, min, max, hypot, atan2, abs, exp, PI } = Math;
/** so many it is made of */
export const MANY = 3000;
export interface HighDef {
  /** where it lies */ foe: Spot;
  /** where she stands again when it has blown everybody away */ back: Spot;
  /** where they lie when it has come apart, and where the flock waits then */ heap: Spot;
  rest: Spot;
}
/** 0 it sleeps, 1 it gets up, 2 it fights, 3 it comes apart, 4 Dora goes there alone, 5 she sits, 6 he calls, 7 all of them wait for both,
 *  8 they become one, 9 they fly, 10 home */
export const SLEEPS = 0,
  RISES = 1,
  FIGHTS = 2,
  APART = 3,
  HUSH = 4,
  SITS = 5,
  CALLS = 6,
  BOTH = 7,
  GROWS = 8,
  FLIES = 9,
  HOME = 10;
/** idle: it looks for a beast; wind: it lifts itself up for the blow, and the ring shows where to; blow; stuck: it has hit nothing and sits
 *  fast; mock: it does what she does, only larger; hurt; puff: it blows them all away */
export type Act10 = 'idle' | 'wind' | 'blow' | 'stuck' | 'mock' | 'hurt' | 'puff';
/** many small ones in one shape: where each is now, and a tick ago */
export interface Mob {
  n: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  ux: Float32Array;
  uz: Float32Array;
  yaw: Float32Array;
  go: Float32Array;
  ph: Float32Array;
  size: Float32Array;
  roll: Float32Array;
  /** 1 = a tuft of fur and nothing else, 0 = itself */ fur: Float32Array;
  seed: Float32Array;
  /** where it was when the change began */ sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
}
export function makeMob(n: number, rnd: () => number): Mob {
  const F = () => new Float32Array(n),
    m: Mob = { n, x: F(), y: F(), z: F(), px: F(), py: F(), pz: F(), ux: F(), uz: F(), yaw: F(), go: F(), ph: F(), size: F().fill(1), roll: F(), fur: F().fill(1), seed: F(), sx: F(), sy: F(), sz: F() };
  for (let i = 0; i < n; i++) {
    m.seed[i] = rnd();
    m.ph[i] = rnd() * 6.283;
  }
  return m;
}
/** a shape that so many stand in */
export interface Body {
  kind: number;
  q: Seats;
  P: Pose;
  M: Float32Array;
  tr: Track;
  now: Float32Array;
  /** so much larger than the seats were laid for */ k: number;
  /** seconds since the change began, and how long it takes */ t: number;
  T: number;
}
export interface High {
  def: HighDef;
  stage: number;
  /** seconds in this stage */ t: number;
  mob: Mob;
  foe: Body;
  act: Act10;
  /** seconds in this act */ at: number;
  /** 0, 1, 2; 3 = there is none left */ round: number;
  /** how often it has hit her in this round, and how often she has had to begin this round again */ hits: number;
  /** it has a new shape: first one has a good look at it, and then it does something */ fresh: boolean;
  /** the bird has been hit once: it gets up once more */ again: boolean;
  /** for so long X has been offered while it sits fast; and it was pressed: this one hits */ offer: number;
  sure: boolean;
  /** the bird hangs over the bird that is stuck: for so long in this flight */ hover: number;
  tries: number[];
  /** what it has shown her already, each once for nothing */ shown: number[];
  /** where the blow goes, how large, and whether anybody is still under it */ ring: { x: number; z: number; r: number; on: number };
  /** the head runs round her */ turn: number;
  from: { x: number; z: number; y: number };
  /** holes torn in it, for each how long ago */ holes: number[];
  pit: Float32Array;
  /** Dora by herself */ d: { x: number; z: number; vx: number; vz: number; yaw: number };
  still: number;
  /** the first of them, and how long ago it said something */ first: number;
  woof: number;
  /** he blew too loud: they duck */ duck: number;
  /** so many have come over */ come: number;
  slot: Float32Array;
  /** sheep and all the others */ one: Body | null;
  /** which sheep sits where: seat k holds this one */ who: Int32Array;
  flight: Flight | null;
  /** the seats to be worked out ahead, one bite in each tick */ jobs: { kind: number; it: Generator<void, Seats> }[];
}
const K = [1.3, 1, 1.3, 1.3];
/** what it is in each round, what hurts it there, and how long it sits fast */
export const ROUNDS = [
    { kind: WOLF, need: BULL, wind: 3, stuck: 9.5 },
    { kind: SNAKE, need: SNAKE, wind: 2.5, stuck: 9.5 },
    { kind: CRANE, need: CRANE, wind: 2, stuck: 10.5 },
  ] as const,
  /** so many blows, and it begins again */ LIVES = 3;
const body = (kind: number, q: Seats): Body => ({ kind, q, P: pose(), M: frames(), tr: track(), now: new Float32Array(q.n * 7), k: K[kind] ?? 1, t: 9, T: 1 });
export function makeHigh(def: HighDef, rnd: () => number): High {
  const h: High = {
    def,
    stage: SLEEPS,
    t: 0,
    mob: makeMob(MANY, rnd),
    foe: body(WOLF, seatsReady(WOLF, MANY)),
    act: 'idle',
    at: 0,
    round: 0,
    hits: 0,
    fresh: true,
    again: false,
    offer: 0,
    sure: false,
    hover: 0,
    tries: [0, 0, 0],
    shown: [0, 0, 0],
    ring: { x: 0, z: 0, r: 20, on: 0 },
    turn: 0,
    from: { x: 0, z: 0, y: 0 },
    holes: [],
    pit: new Float32Array(MANY),
    d: { x: 0, z: 0, vx: 0, vz: 0, yaw: -PI / 2 },
    still: 0,
    first: 0,
    woof: 0,
    duck: 0,
    come: 0,
    slot: new Float32Array(MANY * 2),
    one: null,
    who: new Int32Array(0),
    flight: null,
    jobs: [],
  };
  // (all of its shapes are worked out before anybody sees the first)
  for (const k of [BULL, SNAKE, CRANE]) seatsReady(k, MANY);
  Object.assign(h.foe.P, { x: def.foe.x, z: def.foe.z, yaw: PI / 2 - 0.5, head: -0.9 });
  dome(h);
  keepMob(h.mob);
  return h;
}
/** as long as it sleeps it is a hill like all the others: so wide, so high */
export const HILL = [25, 20];
/** when the eye has seen enough, the hill gets up */
const UP = 2.1;
function dome(h: High) {
  const { mob: m, def, t } = { ...h, t: h.stage ? 0 : h.t },
    [R, H] = HILL,
    b = 1 + 0.045 * sin(t * 1.5);
  for (let i = 0; i < m.n; i++) {
    const v = 1 - (i + 0.5) / m.n,
      e = sqrt(1 - v * v),
      a = i * 2.39996;
    // (grown, not turned on a lathe)
    const o = 1 + 0.05 * sin(a * 3 + 1) + 0.04 * sin(a * 5 + v * 6) + 0.07 * (m.seed[i] - 0.5);
    m.ux[i] = cos(a) * e * 0.8;
    m.uz[i] = sin(a) * e * 0.8;
    m.x[i] = def.foe.x + cos(a) * e * R * o;
    m.y[i] = v * H * b * o - 0.5;
    m.z[i] = def.foe.z + sin(a) * e * R * 0.86 * o;
    m.yaw[i] = a;
    m.size[i] = 1.2 + 0.9 * m.seed[i] ** 4;
    m.fur[i] = 1;
  }
}
export const keepMob = (m: Mob) => {
  m.px.set(m.x);
  m.py.set(m.y);
  m.pz.set(m.z);
};
/** where everybody in this shape belongs at this moment */
function shape(o: Body) {
  const { M, P, k } = o;
  bones(M, o.q, P, o.tr);
  if (k !== 1) grow(M, k, P.x, P.y, P.z);
  sit(o.now, o.q, M);
}
/** the first hit on the bird: for a moment those in the hole are out in the open, 0..1 */
export const peek = (h: High) => (h.act === 'hurt' && h.round === 2 && !h.again ? smooth(h.at * 6) * (1 - smooth((h.at - 1.15) / 0.3)) : 0);
/** and there they go: at once, or while it changes one after the other, in a grey cloud */
function settle(h: High, still = 0) {
  const { mob: m, foe: o, pit } = h;
  shape(o);
  const { now, q } = o,
    u = clamp(o.t / o.T, 0, 1),
    busy = u < 1 && !still,
    high = 7 * o.k,
    out = peek(h);
  for (let i = 0; i < m.n; i++) {
    const j = i * 7;
    let x = now[j],
      y = now[j + 1],
      z = now[j + 2];
    const d = pit[i];
    if (d > 0) {
      // where it has been torn open they stand further in, and cannot keep still
      const w = m.seed[i] * 40 + o.P.t * 9,
        l = d * (3.4 - 4.6 * out) * o.k;
      x -= now[j + 3] * l + 0.3 * d * sin(w);
      y += -(now[j + 4] - 0.55) * l + 0.35 * d * abs(sin(w * 1.3));
      z -= now[j + 5] * l + 0.3 * d * cos(w * 0.8);
    }
    if (busy) {
      const e = smooth((u - 0.42 * m.seed[i]) / 0.58);
      x = m.sx[i] + (x - m.sx[i]) * e;
      z = m.sz[i] + (z - m.sz[i]) * e;
      y = m.sy[i] + (y - m.sy[i]) * e + sin(e * PI) * high * (0.3 + m.seed[i]);
    }
    m.x[i] = x;
    m.y[i] = y;
    m.z[i] = z;
    m.ux[i] = now[j + 3];
    m.uz[i] = now[j + 5];
    m.yaw[i] = now[j + 6];
    m.size[i] = q.size[i] * o.k * 1.12 * (1 + 0.7 * out * d);
    m.fur[i] = 1 - min(1, d * (1.6 + 3 * out));
    m.go[i] = d > 0.3 ? 0.7 : 0;
  }
}
/** another shape. It is slow in this; only to make fun of her it hurries */
function change(h: High, kind: number, T: number) {
  const o = h.foe,
    q = seatsReady(kind, MANY),
    { mob: m } = h;
  if (o.kind === kind) return;
  m.sx.set(m.x);
  m.sy.set(m.y);
  m.sz.set(m.z);
  const P = pose();
  Object.assign(P, { x: o.P.x, z: o.P.z, yaw: o.P.yaw, t: o.P.t });
  Object.assign(o, { kind, q, P, k: K[kind], t: 0, T, now: new Float32Array(MANY * 7) });
  if (kind === SNAKE) coil(o.tr, P.x, P.z, P.yaw, undefined, q.r);
  holes(h);
}
/** where it is torn: in the flank one sees, and in the other */
function holes(h: High) {
  const { q, kind } = h.foe,
    n = min(h.holes.length, kind === CRANE ? 4 : 3);
  h.pit.fill(0);
  if (!n) return;
  const at: [number, number, number, number][] =
    kind === SNAKE
      ? [0.3, 0.55, 0.76].map((u, i) => [-u * q.len, 0, 0, 5 + 3 * i])
      : kind === CRANE
        ? [[-0.6, 7, 0, 1.3], [0.4, 7, 5.4, 1.7], [0.1, 5.9, 0, 2.3], [0.2, 7.2, 0, 3.2]]
        : [[-2.4, 6.6, 0, 1.15], [1.2, 6.9, 0, 1.6], [-0.4, 6.4, 0, 2.5]];
  for (let i = 0; i < q.n; i++) {
    const x = q.p[i * 3],
      y = q.p[i * 3 + 1],
      z = q.p[i * 3 + 2];
    for (let k = 0; k < n; k++) {
      const [a, b, c, r] = at[k],
        d = kind === SNAKE ? abs(x - a) / r : hypot(x / q.s - a, y / q.s - b, kind === CRANE ? z / q.s - c : 0) / r;
      // (in the trunk it goes from one flank through to the other)
      if (d < 1 && (kind === SNAKE || kind === CRANE || abs(z / q.s) > 0.75) && q.b1[i] < 5) h.pit[i] = max(h.pit[i], min(1, (1 - d) * 2.4));
    }
  }
}
function to(h: High, stage: number) {
  h.stage = stage;
  h.t = 0;
}
function act(h: High, a: Act10) {
  h.act = a;
  h.at = 0;
  Object.assign(h.from, { x: h.foe.P.x, z: h.foe.P.z, y: h.foe.P.y });
}
/** how tall it is, and how far its body reaches */
export const tall = (h: High) => (h.foe.kind === SNAKE ? 16 : h.foe.q.tall * h.foe.k);
/** the place that hurts, as long as it sits fast; and which beast it takes */
export function sore(h: High): { x: number; z: number; need: number } | null {
  if (h.stage !== FIGHTS || h.act !== 'stuck') return null;
  const { P, q, k, tr } = h.foe,
    { need } = ROUNDS[h.round];
  if (h.foe.kind === SNAKE) {
    // the end of its tail
    const i = (tr.i - Math.floor(min(tr.x.length - 3, (q.len - 4) / 0.5)) + tr.x.length * 2) % tr.x.length;
    return { x: tr.x[i], z: tr.z[i], need };
  }
  if (h.foe.kind === CRANE) return { x: P.x - cos(P.yaw) * 4, z: P.z - sin(P.yaw) * 4, need };
  const r = 5.4 * q.s * k;
  return { x: P.x - cos(P.yaw) * r, z: P.z - sin(P.yaw) * r, need };
}
/** where she is, seen from it: along it, and beside it */
function beside(g: Game, h: High) {
  const { P } = h.foe,
    c = cos(P.yaw),
    s = sin(P.yaw),
    dx = g.p.x - P.x,
    dz = g.p.z - P.z;
  return { c, s, u: dx * c + dz * s, w: dz * c - dx * s };
}
/** before its chest there are paws and teeth: from there nothing helps */
export const before = (g: Game, h: High) => h.foe.kind === WOLF && beside(g, h).u > 16;
/** X would do it now, from here: the tip says so, and then it does */
export function offers(g: Game, h: High): boolean {
  const s = sore(h),
    { b, p } = g;
  if (!s || !b.on || b.kind !== s.need || b.t <= b.T || b.deed || h.sure) return false;
  const far = hypot(p.x - s.x, p.z - s.z);
  return s.need === BULL ? far < REACH && !before(g, h) : s.need === SNAKE ? far < 28 : false;
}
/** so far from where it hurts a charge still gets there */
export const REACH = 56;
/** From when to when the picture is its face */
export const WOOF = [0.3, 2.9];
/** A crane in the air near the one that is stuck: it flies there by itself and hangs over it, long enough to read what 1 does now. An arrow
 *  that says otherwise is obeyed */
export function hovers(g: Game): Spot | null {
  const h = g.high,
    { b, p } = g;
  if (!h || !b.on || b.kind !== CRANE || b.deed !== CRANE + 1 || b.alt < 2 || b.gust || h.hover > 4.5) return null;
  const s = sore(h);
  if (!s || s.need !== CRANE) return null;
  const dx = s.x - p.x,
    dz = s.z - p.z;
  return hypot(dx, dz) < OVER && (hypot(dx, dz) < 12 || g.inp.x * dx + g.inp.z * dz > -2) ? s : null;
}
const OVER = 44;
/** the others, too: its head is not in hers, and necks do not grow through one another */
function apiece(g: Game, h: High, dt: number) {
  const { p, b } = g,
    { P, q, k, kind } = h.foe,
    a = q.s * k,
    c = cos(P.yaw),
    s = sin(P.yaw),
    mine = b.kind === SNAKE ? b.q!.r * 3.6 : (b.kind === BULL ? 5.6 : 5) * b.q!.s,
    its = kind === SNAKE ? q.r * k * 3.4 : 2.2 * a,
    // (the bird with its beak in the ground is a line from there to its tail; of a snake it is the head)
    u = (p.x - P.x) * c + (p.z - P.z) * s,
    at = kind === SNAKE ? clamp(u, -3 * q.r * k, 2 * q.r * k) : clamp(u, -5 * a, 6.5 * a),
    dx = p.x - P.x - c * at,
    dz = p.z - P.z - s * at,
    l = hypot(dx, dz),
    need = its + mine;
  if (l >= need) return;
  // out at the side, and to the one where the eye sees both
  const e = l < 1 ? (abs(c) > 0.3 ? (c > 0 ? 1 : -1) : 1) : 0,
    v = min(need - l, (b.t < b.T * 0.8 ? 90 : 45) * dt);
  p.x += (e ? -s * e : dx / l) * v;
  p.z += (e ? c * e : dz / l) * v;
}
/** Two such beasts do not stand in one another: whoever stands up under it finds itself beside it, and looks at it */
function room(g: Game, h: High, dt: number) {
  const { p, b } = g,
    { P, q, k, kind } = h.foe,
    { c, s, u, w } = beside(g, h),
    a = q.s * k,
    young = b.t < b.T * 0.8,
    // its middle is a line from the tail to the chest; under it one goes out at the side, never before its teeth
    at = clamp(u, -7.4 * a, u < 5.5 * a && young ? 1.5 * a : 7 * a),
    l = hypot(u - at, w),
    need = 2 * a + (b.kind === SNAKE ? b.q!.r * 2 + 3 : 8.6 * b.q!.s);
  if (kind !== WOLF || l >= need) return;
  const e = l < 0.5 ? 0 : (u - at) / l,
    f = l < 0.5 ? 1 : w / l,
    v = min(need - l, (young ? 90 : 45) * dt);
  p.x += (e * c - f * s) * v;
  p.z += (e * s + f * c) * v;
  if (young || !hypot(g.inp.x, g.inp.z)) {
    const o = sore(h) ?? P,
      d = wrap(atan2(o.z - p.z, o.x - p.x) - p.yaw);
    p.yaw = wrap(p.yaw + clamp(d, -7 * dt, 7 * dt));
  }
}
/** all of hers come apart, and further than they like */
function burst(g: Game, h: High, v: number) {
  const { a, b, p } = g,
    { P } = h.foe;
  g.ev.push({ type: 'bonk', x: p.x, z: p.z });
  if (b.on) pour(g);
  // (whoever still holds Space stands up again by itself)
  g.dizzy = 0.9;
  const dx = p.x - P.x,
    dz = p.z - P.z,
    l = hypot(dx, dz) || 1;
  for (let i = 0; i < a.n; i++)
    if (a.mine[i] && a.y[i] > 0.1) {
      a.vx[i] += (dx / l) * v * (0.5 + a.seed[i]);
      a.vz[i] += (dz / l) * v * (0.5 + a.seed[i]);
      a.vy[i] += 5 * a.seed[i];
    }
  // (under a parachute she is on her way home already, and not out of the world)
  if (g.drop <= 0) {
    p.vx = (dx / l) * v;
    p.vz = (dz / l) * v;
  }
  g.stop = 4;
}
/** it has met a beast, and the beast is none any more */
function struck(g: Game, h: High, free = false) {
  burst(g, h, 26);
  if (!free && ++h.hits >= LIVES) {
    h.tries[h.round]++;
    act(h, 'puff');
    g.ev.push({ type: 'puff', x: h.foe.P.x, z: h.foe.P.z });
  }
}
/** Force: it does the same, only larger. The first time with each is for nothing */
function mocks(g: Game, h: High) {
  const { p, b } = g,
    { P } = h.foe;
  for (const e of g.ev) {
    const k = e.type === 'charge' ? BULL : e.type === 'strike' ? SNAKE : e.type === 'flap' ? CRANE : -1;
    if (k < 0) continue;
    const dx = P.x - p.x,
      dz = P.z - p.z,
      d = hypot(dx, dz);
    // (only when it is meant)
    if (d > 85 || (k !== CRANE && (dx * cos(b.aim) + dz * sin(b.aim)) / d < 0.5)) continue;
    act(h, 'mock');
    h.turn = k;
    change(h, k, 0.62);
    P.yaw = atan2(-dz, -dx);
    h.foe.P.yaw = P.yaw;
    if (k === SNAKE) coil(h.foe.tr, P.x, P.z, P.yaw, undefined, h.foe.q.r);
    g.ev.push({ type: 'mock', x: P.x, z: P.z, i: k });
    return;
  }
}
function fight(g: Game, h: High, dt: number) {
  const { p, b } = g,
    o = h.foe,
    { P } = o,
    R = ROUNDS[h.round],
    dx = p.x - P.x,
    dz = p.z - P.z,
    d = hypot(dx, dz) || 1,
    stands = b.on && b.t > b.T * 0.6,
    face = (k: number) => {
      P.yaw = wrap(P.yaw + clamp(wrap(atan2(dz, dx) - P.yaw), -k * dt, k * dt));
    },
    ring = h.ring;
  h.at += dt;
  P.jaw += ((h.act === 'wind' ? 0.7 : 0) - P.jaw) * min(1, dt * 6);
  ring.on += ((h.act === 'wind' ? 1 : 0) - ring.on) * min(1, dt * 9);
  if (h.act === 'idle') {
    // it looks for something to look at
    face(stands ? 1.5 : 0.35);
    P.head += ((stands ? 0.1 : -0.45 + 0.25 * sin(h.at * 1.4)) - P.head) * min(1, dt * 3);
    P.look = stands ? 0 : 0.7 * sin(h.at * 0.9);
    P.go *= 1 - min(1, dt * 4);
    P.pitch *= 1 - min(1, dt * 4);
    P.y *= 1 - min(1, dt * 3);
    P.fly *= 1 - min(1, dt * 3);
    P.up += (1 - P.up) * min(1, dt * 3);
    // (a new shape is something to look at first)
    const seen = o.t > o.T + (h.fresh ? 1.7 : 0.3);
    if (seen || (o.t > o.T && !h.fresh)) mocks(g, h);
    if ((h.act as Act10) === 'mock') return;
    // a beast! (the first one has a moment to look at it)
    h.still = stands && d < 125 ? h.still + dt : 0;
    if (seen && h.at > (h.again ? 0.7 : 1.2) && h.still > (h.tries[h.round] || h.hits ? 0.7 : 1.1)) {
      act(h, 'wind');
      h.fresh = false;
      h.still = 0;
      Object.assign(ring, { x: p.x, z: p.z, r: o.kind === SNAKE ? 27 : 22 });
      h.turn = atan2(P.z - p.z, P.x - p.x);
      g.ev.push({ type: 'windup', x: p.x, z: p.z, i: h.round });
    }
  } else if (h.act === 'wind') {
    const u = h.at / R.wind,
      e = 1 - exp(-dt * 7);
    if (u < 0.72) {
      ring.x += (p.x - ring.x) * e;
      ring.z += (p.z - ring.z) * e;
    }
    P.yaw = wrap(P.yaw + wrap(atan2(ring.z - P.z, ring.x - P.x) - P.yaw) * (1 - exp(-dt * 6)));
    if (o.kind === WOLF) {
      // up on its hind legs
      P.pitch = 0.62 * smooth(u * 1.6);
      P.y = 3 * smooth(u * 1.6);
      P.head = 0.5 * smooth(u * 2) - 1.1 * smooth(u * 2 - 0.8);
    } else if (o.kind === SNAKE) {
      // once all the way round her
      const a = h.turn + 6.6 * smooth(u),
        r = ring.r + max(0, hypot(h.from.x - ring.x, h.from.z - ring.z) - ring.r) * (1 - smooth(u * 3)),
        x = ring.x + cos(a) * r,
        z = ring.z + sin(a) * r;
      P.yaw = atan2(z - P.z, x - P.x);
      P.go = 1;
      P.way += hypot(x - P.x, z - P.z);
      P.x = x;
      P.z = z;
      crawl(o.tr, x, z);
    } else {
      // up, and over her
      P.fly = smooth(u * 3);
      P.y = 44 * smooth(u * 1.5);
      P.beat = sin(h.at * 9);
      const l = hypot(ring.x - P.x, ring.z - P.z) || 1,
        far = max(0, l - 16);
      P.x += ((ring.x - P.x) / l) * far * (1 - exp(-dt * 3));
      P.z += ((ring.z - P.z) / l) * far * (1 - exp(-dt * 3));
    }
    if (u >= 1) act(h, 'blow');
  } else if (h.act === 'blow') {
    const u = min(1, h.at / (o.kind === CRANE ? 0.42 : 0.3)),
      e = u * u,
      { from } = h,
      a = atan2(ring.z - from.z, ring.x - from.x),
      s = o.q.s * o.k,
      // so that head and paws come down in the ring
      back = o.kind === WOLF ? 4.6 * s : o.kind === CRANE ? 3 : 0,
      tx = ring.x - cos(a) * back,
      tz = ring.z - sin(a) * back,
      ox = P.x,
      oz = P.z;
    P.x = from.x + (tx - from.x) * e;
    P.z = from.z + (tz - from.z) * e;
    if (o.kind === SNAKE) {
      P.yaw = a;
      P.up = 1 - 0.8 * e;
      P.way += hypot(P.x - ox, P.z - oz);
      crawl(o.tr, P.x, P.z);
    } else {
      P.yaw = a;
      P.pitch = o.kind === WOLF ? 0.62 - 0.98 * e : -1.25 * e;
      P.y = o.kind === WOLF ? 3 + 14 * u * (1 - u) - 3 * e : from.y + (DOWN * s - from.y) * e;
      P.head = o.kind === WOLF ? -0.9 : -0.4 * e;
    }
    if (u >= 1) {
      g.ev.push({ type: 'stomp', x: ring.x, z: ring.z });
      if (b.on) {
        // there was something to hit
        act(h, 'idle');
        struck(g, h);
      } else {
        act(h, 'stuck');
        h.offer = 0;
        h.sure = false;
        g.ev.push({ type: 'fast', x: ring.x, z: ring.z, i: h.round });
      }
    }
  } else if (h.act === 'stuck') {
    // it pulls, and pulls
    const w = h.at * 11,
      k = 0.5 + 0.5 * sin(h.at * 2.3),
      s = sore(h)!;
    if (o.kind === WOLF) {
      P.pitch = -0.36 - 0.05 * k * sin(w);
      P.head = -0.95 + 0.1 * sin(w);
      P.look = 0.25 * sin(w * 0.5);
      P.y = -1.5 * k;
    } else if (o.kind === SNAKE) {
      P.up = 0.15 + 0.1 * k;
      P.look = 0.8 * sin(w * 0.6);
      P.go = 0;
    } else {
      P.pitch = -1.25 + 0.05 * sin(w);
      P.beat = k > 0.4 ? sin(w * 1.6) : 0;
      P.go = 0.9;
      P.ph += dt * 13;
    }
    const near = hypot(p.x - s.x, p.z - s.z),
      big = b.q ? (b.kind === SNAKE ? b.q.r : b.q.s) : 1;
    let hit = false;
    if (offers(g, h)) h.offer += dt;
    // what was offered is kept: it runs there whatever stands in between
    if (b.on && b.deed === R.need + 1 && b.dt < 0.1 && near < (R.need === BULL ? REACH + 4 : 30) && !before(g, h)) h.sure = true;
    if (!b.on || !b.deed) h.sure = false;
    if (R.need === BULL) {
      if (h.sure) {
        b.aim = atan2(s.z - p.z, s.x - p.x);
        b.meant = { x: s.x, z: s.z, i: -2 };
        hit = b.dt > 0.15 && (near < 10 + 5 * big || b.dt > 1.25);
      }
      // between its paws there are only teeth
      if (!h.sure && b.on && b.deed && b.dt > 0.2 && b.kind !== CRANE && d < 9 * big + 20) burst(g, h, 20);
    } else if (R.need === SNAKE) {
      hit = b.on && b.deed === SNAKE + 1 && b.dt > 0.16 && (h.sure || near < 30);
      if (!hit && b.on && b.deed === BULL + 1 && b.dt > 0.3 && near < 13) burst(g, h, 14);
    } else {
      // (let go of over it, it comes down on it)
      if (b.on && b.deed === SLAM && b.onto && hypot(b.onto.x - s.x, b.onto.z - s.z) < (h.hover > 0 ? OVER : 28)) {
        Object.assign(b.onto, { x: s.x, z: s.z });
        h.sure = true;
      }
      if (b.on && b.kind === CRANE && b.alt > 2 && near < 60) h.offer += dt;
      if (hovers(g)) h.hover += dt;
      else if (!b.on || (b.alt <= 0 && b.deed !== SLAM)) h.hover = 0;
      // (its back is high up: there, and not on the grass below)
      if (h.sure && b.deed === SLAM && b.altv < 0 && b.alt < 0.66 * tall(h)) hit = true;
      for (const e of g.ev) if (e.type === 'slam' && hypot(e.x - s.x, e.z - s.z) < 25) hit = true;
      if (!hit && b.on && b.deed === BULL + 1 && b.dt > 0.3 && d < 13) burst(g, h, 14);
    }
    if (hit) {
      h.holes.push(0);
      holes(h);
      act(h, 'hurt');
      pay(g, `r${h.round}`, 12, s.x, s.z);
      g.ev.push({ type: 'torn', x: s.x, z: s.z, i: h.round });
      g.stop = 7;
    } else if (h.at > R.stuck + (h.tries[h.round] ? 1.5 : 0) && !h.sure && !hovers(g) && !(h.offer > 0 && h.offer < 4 && b.on)) {
      act(h, 'idle');
      g.ev.push({ type: 'loose', x: P.x, z: P.z });
    }
  } else if (h.act === 'mock') {
    const k = h.turn,
      u = h.at;
    if (k === CRANE) {
      P.fly = smooth(u * 2 - 0.6);
      P.y = 26 * smooth(u * 1.6 - 0.4) * (1 - smooth(u - 1.8));
      P.beat = sin(u * 8);
    } else P.head = u < 0.7 ? 0.4 : -0.7;
    if (k === SNAKE) P.out = 14 * smooth((u - 0.6) * 4) * (1 - smooth((u - 1.2) * 2));
    // there they meet
    const big = b.q ? (b.kind === SNAKE ? b.q.r * 2 : b.q.s * 5) : 0;
    if (b.on && h.shown[k] < 99 && ((k === BULL && d < 30 + big) || (k === SNAKE && u > 0.72) || (k === CRANE && u > 0.95) || u > 1.3)) {
      const first = !h.shown[k]++;
      struck(g, h, first);
      g.ev.push({ type: 'boing', x: p.x, z: p.z });
      if ((h.act as Act10) !== 'mock') return void change(h, R.kind, 1.5);
    }
    if (u > 2.3) {
      // (she had let go in time: seen it she has all the same)
      h.shown[k]++;
      act(h, 'idle');
      change(h, R.kind, 1.5);
    }
  } else if (h.act === 'hurt') {
    P.go = 0.5;
    P.ph += dt * 8;
    P.pitch *= 1 - min(1, dt * 3);
    P.head = 0.6 * sin(h.at * 9) * exp(-h.at);
    P.y *= 1 - min(1, dt * 3);
    if (h.at > 1.5) {
      h.hits = 0;
      h.sure = false;
      if (h.round === 2 && !h.again) {
        // it staggers up once more, and is in a hurry now
        h.again = true;
        act(h, 'idle');
        g.ev.push({ type: 'staggers', x: P.x, z: P.z });
        return;
      }
      h.round++;
      if (h.round > 2) {
        to(h, APART);
        apart(g, h);
        return;
      }
      act(h, 'idle');
      change(h, ROUNDS[h.round].kind, 2.6);
      h.fresh = true;
      g.ev.push({ type: 'becomes', x: P.x, z: P.z, i: h.round });
    }
  } else if (h.act === 'puff') {
    // a deep breath; and they are down where they came from
    P.head = h.at < 0.8 ? 0.6 * smooth(h.at / 0.8) : -0.5;
    P.jaw = h.at > 0.8 ? 1 : 0;
    const { back } = h.def;
    if (h.at > 0.8 && h.at < 1.9) {
      const u = 1 - exp(-dt * 4.5);
      p.x += (back.x - p.x) * u;
      p.z += (back.z - p.z) * u;
      p.vx = p.vz = 0;
      g.safe = { x: p.x, z: p.z };
    }
    if (h.at < 1.9) g.dizzy = 0.1;
    if (h.at > 2.4) {
      h.hits = 0;
      act(h, 'idle');
      const f = h.def.foe,
        l = hypot(f.x - P.x, f.z - P.z);
      if (l > 1) Object.assign(h.from, { x: f.x, z: f.z });
      if (o.kind !== R.kind) change(h, R.kind, 1.5);
    }
  }
  // a hill nobody runs through: whoever stands as a beast is kept off
  if (b.on && b.alt < 6 && !h.sure && h.act !== 'mock' && h.act !== 'blow' && o.kind === WOLF) room(g, h, dt);
  else if (b.on && b.alt < 6 && b.deed !== SLAM && !h.sure && o.kind !== WOLF && (h.act === 'stuck' || h.act === 'hurt' || h.act === 'idle')) apiece(g, h, dt);
  else if (b.on && b.alt < 6 && h.act !== 'stuck' && h.act !== 'blow' && o.kind !== SNAKE) {
    const r = 1.9 * o.q.s * o.k + (b.q && b.kind !== SNAKE ? b.q.s * 2 : 4);
    if (d < r) {
      p.x += (dx / d) * (r - d) * 0.3;
      p.z += (dz / d) * (r - d) * 0.3;
    }
  }
}
/** the bird with its beak in the ground: so far its middle is above it */
const DOWN = 4.4;

// ---- what it was made of ----
/** where each of them comes down */
function apart(g: Game, h: High) {
  const { mob: m, slot, def } = h;
  m.sx.set(m.x);
  m.sy.set(m.y);
  m.sz.set(m.z);
  let near = 1e9;
  for (let i = 0; i < m.n; i++) {
    const r = 0.86 * sqrt(i + 0.5),
      a = i * 2.39996;
    // (no pattern: a crowd, not a seed head)
    slot[i * 2] = def.heap.x + cos(a) * r + (m.seed[i] - 0.5) * 2;
    slot[i * 2 + 1] = def.heap.z + sin(a) * r * 0.86 + (((m.seed[i] * 37) % 1) - 0.5) * 2;
    const d = hypot(slot[i * 2] - def.rest.x, slot[i * 2 + 1] - def.rest.z);
    if (d < near) {
      near = d;
      h.first = i;
    }
  }
  // one of them stands a little before the others
  slot[h.first * 2] = def.heap.x + 1;
  slot[h.first * 2 + 1] = def.heap.z + 0.86 * 0.86 * sqrt(m.n) + 5;
  if (g.b.on) pour(g);
  g.spent = true;
  g.ev.push({ type: 'apart', x: h.foe.P.x, z: h.foe.P.z });
}
/** They fall, they get up, and they tremble. Whoever comes near is a reason to go back a little */
function tremble(h: High, dt: number, T: number) {
  const { mob: m, slot, d } = h,
    calm = h.stage === SITS ? 0.6 : 1;
  h.duck = max(0, h.duck - dt);
  for (let i = 0; i < m.n; i++) {
    const s = m.seed[i],
      t0 = 0.9 * s,
      u = h.stage === APART ? clamp((h.t - t0) / (1.1 + 0.9 * ((s * 7) % 1)), 0, 1) : 1;
    let x = slot[i * 2],
      z = slot[i * 2 + 1];
    if (h.stage >= HUSH) {
      const dx = x - d.x,
        dz = z - d.z,
        l = hypot(dx, dz) || 1,
        k = i === h.first ? 0 : max(0, 12 - l) * 0.7;
      x += (dx / l) * k;
      z += (dz / l) * k;
    }
    if (u < 1) {
      m.x[i] = m.sx[i] + (x - m.sx[i]) * u;
      m.z[i] = m.sz[i] + (z - m.sz[i]) * u;
      m.y[i] = max(0, m.sy[i] * (1 - u * u) + sin(u * PI) * (6 + 16 * s));
      m.roll[i] = u * (6.283 * (1 + Math.floor(s * 2.99)));
      m.fur[i] = max(0, 1 - u * 1.7);
      m.size[i] += (SMALL - m.size[i]) * min(1, dt * 3);
      m.ux[i] *= 0.95;
      m.uz[i] *= 0.95;
    } else {
      m.roll[i] = 0;
      m.ux[i] = m.uz[i] = 0;
      m.fur[i] = 0;
      m.size[i] = SMALL;
      const e = min(1, dt * 7);
      m.x[i] += (x - m.x[i]) * e + 0.05 * calm * sin(T * 47 + s * 90);
      m.z[i] += (z - m.z[i]) * e;
      m.y[i] = h.duck > 0 ? -0.35 : 0;
      const a = atan2((h.stage >= HUSH ? d.z : h.def.rest.z) - m.z[i], (h.stage >= HUSH ? d.x : h.def.rest.x) - m.x[i]);
      m.yaw[i] = wrap(m.yaw[i] + wrap(a - m.yaw[i]) * min(1, dt * 5));
      const v = hypot(x - m.x[i], z - m.z[i]);
      m.go[i] += ((v > 0.4 ? 1 : 0) - m.go[i]) * min(1, dt * 9);
      m.ph[i] += dt * 16;
    }
  }
}
/** how large they really are */
export const SMALL = 0.84;
/** the call that has brought home every lost one on this road */
function calls(g: Game, h: High, dt: number) {
  const { mob: m, slot, def } = h,
    was = h.come;
  let n = 0;
  for (let i = 0; i < m.n; i++) {
    const s = m.seed[i],
      // one first; then ten; then nobody wants to be the last
      t0 = i === h.first ? 0.9 : i % 300 === 7 ? 2.2 + s : 3.4 + 2.6 * s,
      u = clamp((h.t - t0) / 2.4, 0, 1);
    if (u <= 0) {
      m.x[i] += 0.03 * sin(h.t * 47 + s * 90);
      m.go[i] = 0;
      continue;
    }
    // in between the sheep, wherever there is room
    const r = i === h.first ? 0 : 9 + 0.86 * sqrt((i + 4) * 1.55) + 2.4 * (s - 0.5),
      a = i * 2.39996 + 1 + (((s * 13) % 1) - 0.5) * (4 / (r + 1)),
      tx = i === h.first ? h.d.x + 3 : def.rest.x + cos(a) * r,
      tz = i === h.first ? h.d.z - 1 : def.rest.z + sin(a) * r * 0.8,
      e = smooth(u),
      ox = m.x[i],
      oz = m.z[i];
    m.x[i] = slot[i * 2] + (tx - slot[i * 2]) * e;
    m.z[i] = slot[i * 2 + 1] + (tz - slot[i * 2 + 1]) * e;
    m.y[i] = u < 1 ? 1.1 * abs(sin(h.t * 9 + s * 9)) : 0.5 * max(0, sin(h.t * 5 + s * 30));
    m.go[i] = u < 1 ? 1 : 0;
    m.ph[i] += dt * 18;
    if (u < 1) m.yaw[i] = atan2(m.z[i] - oz, m.x[i] - ox);
    else n++;
  }
  h.come = n;
  if (Math.floor(n / 250) !== Math.floor(was / 250) || (n && !was)) g.ev.push({ type: 'yay', x: def.rest.x, z: def.rest.z, n });
}

// ---- both, with everybody ----
function together(g: Game, h: High) {
  const { a } = g,
    L: number[] = [];
  for (let i = 0; i < a.n; i++) if (a.mine[i]) L.push(i);
  const q = seatsReady(FRIEND, L.length + MANY, MANY),
    o = body(FRIEND, q);
  Object.assign(o, { k: 1, t: 0, T: 3 });
  Object.assign(o.P, { x: h.def.rest.x, z: h.def.rest.z, yaw: 0 });
  // whoever stands to the left sits on the left
  L.sort((x, y) => a.x[x] - a.x[y]);
  const S = L.map((_, k) => k).sort((x, y) => q.p[x * 3] - q.p[y * 3]);
  h.who = new Int32Array(L.length);
  S.forEach((k, i) => (h.who[k] = L[i]));
  for (const i of L) {
    a.sx[i] = a.x[i];
    a.sy[i] = a.y[i];
    a.sz[i] = a.z[i];
  }
  const { mob: m } = h;
  m.sx.set(m.x);
  m.sy.set(m.y);
  m.sz.set(m.z);
  h.one = o;
  g.ev.push({ type: 'friend', x: o.P.x, z: o.P.z, n: q.n });
}
function rides(g: Game, h: High) {
  const o = h.one!,
    { a } = g,
    { mob: m, who } = h;
  shape(o);
  const { now, q } = o,
    u = clamp(o.t / o.T, 0, 1),
    ns = who.length;
  for (let k = 0; k < q.n; k++) {
    const j = k * 7,
      e = u < 1 ? smooth((u - 0.6 * q.when[k]) / 0.4) : 1;
    let x = now[j],
      y = now[j + 1],
      z = now[j + 2];
    if (k < ns) {
      const i = who[k];
      if (e < 1) {
        x = a.sx[i] + (x - a.sx[i]) * e;
        z = a.sz[i] + (z - a.sz[i]) * e;
        y = a.sy[i] + (y - a.sy[i]) * e + sin(e * PI) * (4 + 5 * a.seed[i]);
      }
      a.x[i] = x;
      // (their feet, not their middle)
      a.y[i] = y - 0.8 * q.size[k] * e;
      a.z[i] = z;
      a.ux[i] = now[j + 3] * e;
      a.uz[i] = now[j + 5] * e;
      a.yaw[i] = now[j + 6];
      a.size[i] = a.own[i] + (q.size[k] - a.own[i]) * e;
      a.go[i] = e > 0 && e < 1 ? 1 : 0;
      a.ph[i] += 0.3;
    } else {
      const i = k - ns;
      if (e < 1) {
        x = m.sx[i] + (x - m.sx[i]) * e;
        z = m.sz[i] + (z - m.sz[i]) * e;
        y = m.sy[i] + (y - m.sy[i]) * e + sin(e * PI) * (4 + 5 * m.seed[i]);
      }
      m.x[i] = x;
      m.y[i] = y;
      m.z[i] = z;
      m.ux[i] = now[j + 3] * e;
      m.uz[i] = now[j + 5] * e;
      m.yaw[i] = now[j + 6];
      m.size[i] = SMALL + (q.size[k] - SMALL) * e;
      m.go[i] = e > 0 && e < 1 ? 1 : 0;
      m.ph[i] += 0.3;
    }
  }
}
/** a rider of the last beast: she on its brow, he behind her */
function seatOf(h: High, k: number) {
  const { M, q } = h.one!,
    o = 3 * 12,
    X = (k ? 5.6 : 7.2) * q.s,
    Y = (k ? 10.1 : 10.5) * q.s;
  return { x: M[o] * X + M[o + 1] * Y + M[o + 3], y: M[o + 4] * X + M[o + 5] * Y + M[o + 7], z: M[o + 8] * X + M[o + 9] * Y + M[o + 11] };
}
function moved(d: Rider, x: number, y: number, z: number, yaw: number, dt: number) {
  Object.assign(d, { vx: (x - d.x) / dt, vy: (y - d.y) / dt, vz: (z - d.z) / dt, x, y, z, up: 0, j: 1 });
  d.yaw = wrap(d.yaw + wrap(yaw - d.yaw) * min(1, dt * 14));
  const v = hypot(d.vx, d.vz);
  d.go += ((v > 1 && y < 1 ? 1 : 0) - d.go) * min(1, dt * 12);
  d.ph += min(20, v) * dt * 1.05;
}
/** From the moment on when it lies in pieces nothing of the old rules is left: nobody is a beast, nobody runs. true = this tick is done */
export function after(g: Game, inp: Input, dt: number): boolean {
  const h = g.high!;
  if (h.stage < APART || (h.stage === APART && h.t < 3.2)) return false;
  const { a, p, dora, enzo } = g,
    { d, def, mob: m } = h;
  keepMob(m);
  h.t += dt;
  g.R = 0.84 * sqrt(g.count) + 1.4;
  if (h.stage <= CALLS) {
    // they come together, stand there and look
    let k = 0;
    for (let i = 0; i < a.n; i++) {
      if (!a.mine[i]) continue;
      const s = (k++ * 619) % g.count,
        r = 0.92 * sqrt(s + 0.5),
        w = 2.39996 * s,
        dx = def.rest.x + cos(w) * r + a.seed[i] - 0.5 - a.x[i],
        dz = def.rest.z + sin(w) * r * 0.86 + a.seed[(i * 7) % a.n] - 0.5 - a.z[i],
        l = hypot(dx, dz);
      if (l > 0.6) {
        const v = min(l, 17 * dt) / l;
        a.x[i] += dx * v;
        a.z[i] += dz * v;
        a.yaw[i] = atan2(dz, dx);
        a.go[i] = 1;
        a.ph[i] += dt * 14;
      } else a.yaw[i] = wrap(a.yaw[i] + wrap(-PI / 2 - a.yaw[i]) * min(1, dt * 4));
      a.y[i] = max(0, a.y[i] - 20 * dt);
      a.roll[i] *= 0.8;
      if (l <= 0.6) a.go[i] *= 0.85;
      a.vx[i] = a.vz[i] = 0;
      a.st[i] = HERD;
    }
  }
  if (h.stage === APART) {
    tremble(h, dt, g.time);
    if (h.t > 3.6) {
      to(h, HUSH);
      Object.assign(d, { x: def.rest.x, z: def.rest.z - g.R - 1, vx: 0, vz: 0 });
      Object.assign(dora, { up: 0, j: 1 });
      p.x = def.rest.x;
      p.z = def.rest.z;
      g.ev.push({ type: 'hush' });
    }
  } else if (h.stage === HUSH || h.stage === SITS) {
    const l = hypot(inp.x, inp.z),
      f = h.first,
      fx = h.slot[f * 2],
      fz = h.slot[f * 2 + 1],
      go = h.stage === HUSH && l > 0.1 ? RUN * 0.52 : 0,
      e = 1 - exp(-dt * 12);
    d.vx += ((go * inp.x) / (l || 1) - d.vx) * e;
    d.vz += ((go * inp.z) / (l || 1) - d.vz) * e;
    d.x = clamp(d.x + d.vx * dt, -60, 60);
    d.z = clamp(d.z + d.vz * dt, fz + 4.5, def.rest.z - 4);
    if (go) d.yaw = atan2(inp.z, inp.x);
    const near = hypot(d.x - fx, d.z - fz);
    // she stops, turns round to it, and that is all she does
    if (!go && near < 17) d.yaw = wrap(d.yaw + wrap(atan2(fz - d.z, fx - d.x) - d.yaw) * min(1, dt * 7));
    tremble(h, dt, g.time);
    if (h.woof) h.woof += dt;
    else if (near < 13) {
      h.woof = dt;
      g.ev.push({ type: 'woof', x: fx, z: fz });
    }
    if (h.stage === HUSH) {
      // she does nothing at all, and that is it
      h.still = !go && h.woof > 1.9 && near < 17 ? h.still + dt : 0;
      if (h.still > 0.9) {
        to(h, SITS);
        g.ev.push({ type: 'sits', x: d.x, z: d.z });
      }
    } else if (inp.hold && !g.spent) {
      g.spent = true;
      h.duck = 1.2;
      g.ev.push({ type: 'duck', x: fx, z: fz });
    } else if (inp.deed && h.t > 0.8) {
      to(h, CALLS);
      g.ev.push({ type: 'softly', x: enzo.x, z: enzo.z });
    }
    if (!inp.hold) g.spent = false;
  } else if (h.stage === CALLS) {
    calls(g, h, dt);
    if (h.t > 8.6) {
      to(h, BOTH);
      g.ev.push({ type: 'everybody', n: g.count + MANY });
    }
  } else if (h.stage === BOTH) {
    calls(g, h, dt);
    h.come = MANY;
    // (the seats are ready long before; and if not, it waits for them)
    if (inp.hold && h.t > 0.4 && !h.jobs.length) {
      to(h, GROWS);
      together(g, h);
    }
  }
  if (h.stage >= GROWS) {
    const o = h.one!;
    o.t += dt;
    o.P.t = g.time;
    if (h.stage === GROWS && o.t > o.T + 0.7) {
      to(h, FLIES);
      h.flight = makeFlight(o.P.x, o.P.z);
      g.ev.push({ type: 'away', n: o.q.n });
    }
    if (h.stage === FLIES) {
      steer(h.flight!, o, inp, dt, g);
      if (h.flight!.u >= 1) {
        to(h, HOME);
        g.ev.push({ type: 'home10', x: o.P.x, z: o.P.z });
        // everybody is home: enough for one more thing out of the shop, whoever goes back for the rest
        pay(g, 'home', 60, o.P.x, o.P.z);
      }
    }
    if (h.stage === HOME) {
      o.P.fly *= 1 - min(1, dt * 4);
      o.P.beat = 0;
      o.P.jaw = 0.4 + 0.4 * sin(h.t * 2);
      // (the last word stands by itself for seven seconds)
      if (h.t > 13.6 && !g.at) {
        g.at = true;
        g.out = 9;
        g.ev.push({ type: 'gate' });
      }
    }
    rides(g, h);
    p.x = o.P.x;
    p.z = o.P.z;
  }
  // ---- the two ----
  const on = h.one ? smooth((h.one.t - 1.6) / 1) : 0;
  if (on > 0) {
    const s = seatOf(h, 0),
      z = seatOf(h, 1),
      up = 9 * sin(on * PI);
    moved(dora, dora.x + (s.x - dora.x) * on, dora.y + (s.y + up - dora.y) * on, dora.z + (s.z - dora.z) * on, h.one!.P.yaw, dt);
    moved(enzo, enzo.x + (z.x - enzo.x) * on, enzo.y + (z.y + up - enzo.y) * on, enzo.z + (z.z - enzo.z) * on, h.one!.P.yaw, dt);
    if (on > 0.9) dora.up = enzo.up = 1;
  } else if (h.stage >= HUSH) {
    moved(dora, d.x, 0, d.z, d.yaw, dt);
    // he stays with the flock; and comes when they come
    const k = h.stage >= CALLS ? 1 : 0,
      // (on the left of the picture, so that she does not hide him)
      ex = k ? d.x - 3 : def.rest.x - 5,
      ez = k ? d.z + 2.6 : def.rest.z - g.R - 1,
      l = hypot(ex - enzo.x, ez - enzo.z),
      v = min(l, (k ? 26 : 9) * dt) / (l || 1);
    moved(enzo, enzo.x + (ex - enzo.x) * v, max(0, enzo.y - 20 * dt), enzo.z + (ez - enzo.z) * v, l > 0.5 ? atan2(ez - enzo.z, ex - enzo.x) : -PI / 2, dt);
  }
  work(g, h);
  return true;
}
/** what will be needed later is worked out now, a bite in each tick */
function work(g: Game, h: High) {
  if (h.stage === HUSH && h.t < 0.1 && !h.jobs.some((q) => q.kind === FRIEND)) h.jobs.push({ kind: FRIEND, it: seatsBit(FRIEND, g.count, MANY) });
  const q = h.jobs[0];
  if (q && q.it.next().done) h.jobs.shift();
}
/** still a hill */
export const asleep = (h: High) => h.stage === SLEEPS || (h.stage === RISES && h.t < UP);
export function high(g: Game, dt: number) {
  const h = g.high!,
    { P } = h.foe,
    { p, b } = g;
  keepMob(h.mob);
  h.t += dt;
  h.foe.t += dt;
  P.t = g.time;
  for (let i = 0; i < h.holes.length; i++) h.holes[i] += dt;
  if (h.stage === SLEEPS) {
    // it breathes. And then one of the hills is awake
    if (h.t > 5.5 || (h.t > 2 && (hypot(p.x - P.x, p.z - P.z) < 62 || b.on))) {
      to(h, RISES);
      g.ev.push({ type: 'eye', x: P.x, z: P.z });
    }
  } else if (h.stage === RISES) {
    const u = smooth((h.t - UP) / 1.8);
    if (h.t >= UP && h.t - dt < UP) {
      const { mob: m } = h;
      m.sx.set(m.x);
      m.sy.set(m.y);
      m.sz.set(m.z);
      h.foe.t = 0;
      h.foe.T = 1.9;
    }
    P.head = -0.9 + 1.2 * u;
    P.yaw = wrap(P.yaw + wrap(atan2(p.z - P.z, p.x - P.x) - P.yaw) * min(1, dt * 2 * u));
    P.jaw = h.t > 3.6 ? sin(min(1, (h.t - 3.6) / 0.9) * PI) : 0;
    if (h.t > 3.6 && h.t - dt <= 3.6) g.ev.push({ type: 'howl', x: P.x, z: P.z });
    if (h.t > 4.8) {
      to(h, FIGHTS);
      act(h, 'idle');
    }
  } else if (h.stage === FIGHTS) fight(g, h, dt);
  if (h.stage === APART) {
    tremble(h, dt, g.time);
    // the flock goes back a little, by itself
    const { rest } = h.def,
      l = hypot(rest.x - p.x, rest.z - p.z),
      v = min(l, 30 * dt) / (l || 1);
    p.x += (rest.x - p.x) * v;
    p.z += (rest.z - p.z) * v;
    g.safe = { x: p.x, z: p.z };
  } else if (asleep(h)) dome(h);
  else settle(h);
  work(g, h);
}
/** while it comes apart nobody steers */
export const bound = (h: High) => (h.stage === APART || (h.stage === RISES && h.t > 1.6 && h.t < 3.2) ? NONE : null);
const SIDE = 0.85;
/** how much of its body stands between the eye and this spot, 0..1. (the eye is always in the south) */
function hides(h: High, x: number, z: number) {
  const { P, q, k, kind } = h.foe,
    a = q.s * k;
  if (kind === SNAKE || P.y > 12) return 0;
  let v = 0;
  for (let u = -6; u <= 7; u += 1.6) {
    const dx = abs(P.x + cos(P.yaw) * u * a - x),
      dz = P.z + sin(P.yaw) * u * a - z;
    v = max(v, smooth((dz + 8) / 12) * smooth((3.4 * a + 12 - dx) / 12));
  }
  return v;
}
/** what must be in the picture, and from how high; null = as always */
export function view(g: Game): { x: number; y: number; z: number; half: number; pit: number; k?: number; low?: number; turn?: number; shot?: number } | null {
  const h = g.high;
  if (!h) return null;
  const { p } = g,
    { P } = h.foe,
    { d, def } = h;
  switch (h.stage) {
    case SLEEPS:
      return { x: P.x * 0.6, y: 14, z: (p.z + P.z) * 0.5 + 3, half: 54, pit: 0.26 };
    case RISES:
      return h.t < 1.9 ? { x: P.x, y: 11, z: P.z + 20, half: 17, pit: 0.14, k: 5 } : { x: (p.x + P.x) / 2, y: 26, z: (p.z + P.z) * 0.5, half: 56, pit: 0.24 };
    case FIGHTS: {
      const s = sore(h),
        o = s ?? P,
        dd = hypot(o.x - p.x, o.z - p.z),
        f = h.foe.kind === SNAKE ? 6 : 24;
      // (its beak is in the ground, and the rest of it stands over that like a tree)
      if (s?.need === CRANE) {
        const up = smooth(g.b.alt / 40);
        return { x: (p.x + P.x) / 2, y: 29 + 13 * up, z: (p.z + P.z) / 2 + 2, half: max(62, 36 + dd * 0.52) + 22 * up, pit: 0.2, k: 3 };
      }
      // (it goes up and out of the picture otherwise)
      if (h.foe.kind === CRANE && (h.act === 'wind' || h.act === 'blow')) return { x: (p.x + P.x) / 2, y: 14 + P.y * 0.55, z: (p.z + P.z) / 2, half: 48 + P.y * 0.55, pit: 0.16, k: 3.4 };
      if (peek(h) > 0) return { x: P.x, y: 36, z: P.z + 4, half: 27, pit: 0.1, k: 6 };
      if (h.act === 'hurt' && s === null) return { x: P.x, y: f * 0.8, z: P.z + 6, half: 38, pit: 0.24, k: 4 };
      // what is new is seen whole, from the ground to its ears
      if (h.act === 'idle' && (h.fresh || (h.again && h.at < 1.5))) {
        const T = tall(h);
        if (h.foe.kind === SNAKE) {
          // from its nose to the tip of its tail, wherever it has laid that
          const { tr, q } = h.foe,
            N = tr.x.length;
          let x0 = P.x - 6,
            x1 = P.x + 6,
            z0 = P.z - 6,
            z1 = P.z + 6;
          for (let i = 0; i < min(N - 3, q.len / 0.5); i += 12) {
            const j = (tr.i - i + N * 2) % N;
            x0 = min(x0, tr.x[j]);
            x1 = max(x1, tr.x[j]);
            z0 = min(z0, tr.z[j]);
            z1 = max(z1, tr.z[j]);
          }
          return { x: (x0 + x1) / 2, y: 7, z: (z0 + z1) / 2 + 2, half: max(46, (x1 - x0) * 0.36 + 8, (z1 - z0) * 0.36 + 12), pit: 0.55, k: 4 };
        }
        return { x: P.x * 0.8 + p.x * 0.2, y: T * 0.44, z: P.z + 8, half: T * 0.66 + 6, pit: 0.13, k: 3.4 };
      }
      // whoever stands behind it is seen over its back
      const v = hides(h, p.x, p.z);
      return { x: (p.x + P.x) / 2, y: f * 0.75 * (1 - 0.6 * v), z: (p.z + P.z) / 2 + 4 - 6 * v, half: max(h.foe.kind === SNAKE ? 47 : 48, 22 + dd * 0.52) + 4 * v, pit: (g.b.on ? 0.34 : 0.46) * (1 - v) + 1.05 * v };
    }
    case APART:
      return { x: 0, y: 12, z: (def.heap.z + def.rest.z) / 2 - 8, half: 52, pit: 0.36, k: 1.2 };
    case HUSH:
    case SITS: {
      // close to her, and behind the first of them all the others
      const fx = h.slot[h.first * 2],
        fz = h.slot[h.first * 2 + 1],
        u = smooth((d.z - fz - 7) / 26);
      // one word, and one looks into its face: a cut there and a cut back, for on the way she would stand before the glass
      if (h.woof > WOOF[0] && h.woof < WOOF[1]) return { x: fx, y: 1.9, z: fz + 0.8, half: 4 - 0.16 * h.woof, pit: 0.1, k: 25, turn: 0.42, shot: 1 };
      // (from the side, or she would stand before the one she looks at)
      return { x: (d.x + fx) / 2, y: 2.6 + u, z: (d.z + fz) / 2 + (d.z - fz) * 0.1 * u, half: h.stage === SITS ? 5.6 : 8 + 11 * u, pit: 0.2 + 0.12 * u, k: 1.6, turn: h.stage === SITS ? 1.3 : SIDE * (1 - u) };
    }
    case CALLS:
      return h.t < 3 ? { x: d.x - 0.6, y: 3, z: d.z - 2.4, half: 8, pit: 0.2, k: 1.6, turn: SIDE } : { x: 0, y: 6, z: (def.rest.z + d.z) / 2, half: 46, pit: 0.5, k: 1.2 };
    case BOTH:
      return { x: def.rest.x, y: 6, z: def.rest.z - 4, half: 50, pit: 0.5, k: 1.4 };
    default: {
      const o = h.one!,
        T = o.q.tall;
      if (h.stage === GROWS) return { x: o.P.x, y: T * 0.42, z: o.P.z, half: T * 0.85 + 8, pit: 0.24, k: 1.8 };
      if (h.stage === HOME) return { x: o.P.x, y: T * 0.36, z: o.P.z + 4, half: T * 0.78 + 7, pit: 0.26, k: 1.6 };
      return flightAt(h.flight!, o, T);
    }
  }
}
export { CRANE };
export type { Flight };
void sqrt;
