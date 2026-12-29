// The Road Has Teeth: the rules. Sixty fixed ticks a second, seeded, no DOM. The car is driven in road coordinates: how far
// along (S), how far across (d), which way it points against the road (psi). Whatever the serpent does with her body, it
// moves the picture and never the answer to a key; tests/teeth-steer.mjs measures that against Kumori Pass's own car.
import { BASE, DT, makeCar, slipAngle, stepCar, type Car, type CarSpec } from './teeth-car.js';
import { CAST, MAIN, PARTS, RACES, type PartId, type Race } from './teeth-world.js';
import {
  DS,
  HALF,
  LIP,
  NEAR,
  PI,
  SIDE,
  TICK,
  abs,
  clamp,
  cos,
  exp,
  grow,
  hump,
  humpBend,
  hypot,
  kAt,
  lerpAt,
  makeBody,
  max,
  min,
  nodeAt,
  place,
  rng,
  sign,
  sin,
  smooth,
  spot,
  track,
  veinAt,
  type Body,
  type Dot,
  type Ring,
  type Spot,
  type Track,
} from './teeth-road.js';
import { makeRivals, rivals, type Rival } from './teeth-rivals.js';
export { TICK } from './teeth-road.js';

export const CRUISE = 27,
  SPEC: CarSpec = { ...BASE, ratios: BASE.ratios.slice(), drag: 3.6 };
/** The slide: how fast it fills, the marks for a small, a middling and a full boost, and how long each lasts. Full, it screams for a moment and then the tail steps out. */
export const SLIDE = { fill: 0.55, marks: [0.33, 0.67, 1], secs: [0, 0.5, 0.95, 1.75], mul: 3.3, scream: 0.62, spin: 0.8 };
export const TOW = { near: 4.5, far: 27, side: 1.25, fill: 1.15, pull: 3.4 };
export type Input = { x: number; press: boolean; held: boolean };
export type Fit = Partial<Record<PartId, number>>;
export type Ev =
  | {
      type:
        | 'drop'
        | 'roar'
        | 'spin'
        | 'fall'
        | 'back'
        | 'ghosted'
        | 'wake'
        | 'mouth'
        | 'snap'
        | 'gulp'
        | 'chase'
        | 'scream'
        | 'side'
        | 'shiver';
    }
  | { type: 'loot'; n: number }
  | { type: 'drift'; dir: number }
  | { type: 'tier'; tier: number }
  | { type: 'letgo'; tier: number; long: number }
  | { type: 'boost'; why: 'sling' | 'ring' | 'bell' | 'horns' }
  | { type: 'land'; v: number; big: boolean; air: number }
  | { type: 'lip'; side: number }
  | { type: 'dot'; n: number; q: Dot }
  | { type: 'ring'; q: Ring; n: number }
  | { type: 'pass' | 'lost'; r: Rival; first: boolean }
  | { type: 'knock'; r: Rival; big: boolean; side: number }
  | { type: 'toss' | 'rland' | 'honk' | 'rfall'; r: Rival }
  | { type: 'say'; r: Rival; text: string }
  | { type: 'place'; k: string }
  | { type: 'hop' | 'hopped' }
  | { type: 'leap'; won: boolean }
  | { type: 'over'; won: boolean };
export interface Hop {
  s0: number;
  s1: number;
  t: number;
  T: number;
  a: Spot;
  b: Spot;
  high: number;
}
export interface Fly extends Spot {
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  side: number;
}
export interface Stats {
  slides: number;
  tiers: number[];
  spins: number;
  lipT: number;
  knocks: number;
  tosses: number;
  dots: number;
  rings: number;
  top: number;
  slings: number;
  veinT: number;
  hops: number;
  falls: number;
  caught: number;
  sideways: number;
  airT: number;
}
export interface Game {
  seed: number;
  index: number;
  race: Race;
  ease: number;
  fit: Fit;
  t: Track;
  b: Body;
  rand: () => number;
  state: 'ready' | 'play' | 'leap' | 'over';
  tick: number;
  time: number;
  stateT: number;
  ev: Ev[];
  /** ticks of hit-stop left */ stop: number;
  /** seconds of slow motion the page should show */ slow: number;
  c: Car;
  S: number;
  d: number;
  psi: number;
  h: number;
  vh: number;
  vd: number;
  lam: number;
  heat: number;
  air: number;
  squash: number;
  lip: number;
  onLip: boolean;
  press: number;
  drift: number;
  charge: number;
  tier: number;
  over: number;
  rel: number;
  relWet: boolean;
  driftT: number;
  want: boolean;
  hand: number;
  lastDir: number;
  spin: number;
  spinDir: number;
  boost: number;
  boostT: number;
  boostN: number;
  tow: number;
  towing: number;
  vein: boolean;
  walled: boolean;
  pit: number;
  hop: Hop | null;
  rearing: boolean;
  rearT: number;
  woken: boolean;
  seen: Record<string, 1>;
  run: number;
  runT: number;
  coins: number;
  bonus: number;
  place: number;
  won: boolean;
  dist: number;
  fly: Fly | null;
  lunge: number;
  snapped: boolean;
  ts: number;
  rivals: Rival[];
  chase: { gap: number; v: number; on: boolean; done: boolean; tries: number } | null;
  stats: Stats;
  trace: number[];
  /** tests only: hold this speed */ hold?: number;
}
const level = (g: Game, p: PartId) => g.fit[p] ?? 0;
const ev = (g: Game, e: Ev) => {
  g.ev.push(e);
};

/** `ease`: races lost in a row on this road. Each one and the others drive a touch slower, up to five: nobody stays stuck */
export function create(seed = 1, index = 0, fit: Fit = {}, ease = 0): Game {
  const race = RACES[index],
    t = track(race.road, race.flip ?? 1),
    b = makeBody(t),
    spec = fit.tyres ? { ...SPEC, mu: SPEC.mu * 1.04 } : SPEC;
  grow(b, 0, 0, t.n - 1);
  rings(b);
  b.calm = false;
  if (t.tags.loop) b.amp = 0;
  hump(b, 0, t.n - 1);
  const g: Game = {
    seed,
    index,
    race,
    ease: min(5, ease),
    fit: { ...fit },
    t,
    b,
    rand: rng(seed * 77 + 5 + index * 1013),
    state: 'ready',
    tick: 0,
    time: 0,
    stateT: 0,
    ev: [],
    stop: 0,
    slow: 0,
    c: makeCar(spec, 0, 0, 0),
    S: 26,
    d: 0,
    psi: 0,
    h: 34,
    vh: 0,
    vd: 0,
    lam: 1.95,
    heat: 0,
    air: 1,
    squash: 0,
    lip: 0,
    onLip: false,
    press: 0,
    drift: 0,
    charge: 0,
    tier: 0,
    over: 0,
    rel: 9,
    relWet: false,
    driftT: 0,
    want: false,
    hand: 0,
    lastDir: 1,
    spin: 0,
    spinDir: 1,
    boost: 0,
    boostT: 0,
    boostN: 0,
    tow: 0,
    towing: -1,
    vein: false,
    walled: false,
    pit: 0,
    hop: null,
    rearing: !t.tags.loop,
    rearT: 0,
    woken: false,
    seen: {},
    run: 0,
    runT: 9,
    coins: 0,
    bonus: 0,
    place: race.foes.length + 1,
    won: false,
    dist: 0,
    fly: null,
    lunge: 0,
    snapped: false,
    ts: 1,
    rivals: [],
    chase: null,
    trace: [],
    stats: {
      slides: 0,
      tiers: [0, 0, 0, 0],
      spins: 0,
      lipT: 0,
      knocks: 0,
      tosses: 0,
      dots: 0,
      rings: 0,
      top: 0,
      slings: 0,
      veinT: 0,
      hops: 0,
      falls: 0,
      caught: 0,
      sideways: 0,
      airT: 0,
    },
  };
  g.c.u = 24;
  g.c.gear = 3;
  g.c.rpm = 5000;
  g.rivals = makeRivals(g);
  near(g);
  return g;
}
/** Hang rings where a boosted car would fly. */
function rings(b: Body) {
  const { t } = b;
  t.crests.forEach((c, of) => {
    let h = 0,
      vh = 0,
      s = c - 60,
      up = 0,
      gap = 0;
    const v = 77;
    for (let i = 0; i < 400 && s < t.len - 80; i++) {
      const a = -40 - lerpAt(b.kn, s) * v * v - max(0, h - 2.5) * 9;
      if (h > 0 || a > 0) {
        vh += a * DT;
        h += vh * DT;
        if (h <= 0) {
          if (up > 40) break;
          h = 0;
          vh = 0;
        }
      }
      if (h > 1.4) {
        up += v * DT;
        gap += v * DT;
        if (gap > 24) {
          gap = 0;
          t.rings.push({ s, d: 0, h: h + 0.6, hit: 0, of });
        }
      }
      s += v * DT;
    }
  });
}
/** The part of her body the rules need: from the car to a little way ahead. Behind it nothing moves but the humps. */
function near(g: Game) {
  const i = min(g.t.n - 2, ((g.S / DS) | 0) + 3),
    j = min(g.t.n - 1, i + ((NEAR / DS) | 0));
  g.b.time = g.time;
  grow(g.b, g.S, i, j);
  hump(g.b, i - 30, j);
}

/** Where the car's own frame is: on the road, or on the arc of a jump from a lifted plate. */
export function carSpot(g: Game, s: number, x: number, y: number, out: Spot = spot(), u?: number): Spot {
  const h = g.hop;
  if (!h || u === undefined) return place(g.b, s, x, y, out);
  const { a, b } = h,
    q = clamp(u, 0, 1),
    q2 = q * q,
    q3 = q2 * q,
    len = hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 1.05,
    h0 = 2 * q3 - 3 * q2 + 1,
    h1 = q3 - 2 * q2 + q,
    h2 = -2 * q3 + 3 * q2,
    h3 = q3 - q2,
    d0 = 6 * q2 - 6 * q,
    d1 = 3 * q2 - 4 * q + 1,
    d3 = 3 * q2 - 2 * q,
    up = h.high * 4 * q * (1 - q),
    du = h.high * 4 * (1 - 2 * q);
  const P = (p: number, t: number, p1: number, t1: number) => h0 * p + h1 * t * len + h2 * p1 + h3 * t1 * len,
    D = (p: number, t: number, p1: number, t1: number) => d0 * p + d1 * t * len - d0 * p1 + d3 * t1 * len;
  let tx = D(a.x, a.tx, b.x, b.tx),
    ty = D(a.y, a.ty, b.y, b.ty) + du,
    tz = D(a.z, a.tz, b.z, b.tz),
    nx = a.nx + (b.nx - a.nx) * q,
    ny = a.ny + (b.ny - a.ny) * q,
    nz = a.nz + (b.nz - a.nz) * q,
    l = 1 / hypot(tx, ty, tz);
  tx *= l;
  ty *= l;
  tz *= l;
  const k = nx * tx + ny * ty + nz * tz;
  nx -= k * tx;
  ny -= k * ty;
  nz -= k * tz;
  l = 1 / hypot(nx, ny, nz);
  nx *= l;
  ny *= l;
  nz *= l;
  const bx = ty * nz - tz * ny,
    by = tz * nx - tx * nz,
    bz = tx * ny - ty * nx;
  out.x = P(a.x, a.tx, b.x, b.tx) + bx * x + nx * y;
  out.y = P(a.y, a.ty, b.y, b.ty) + up + by * x + ny * y;
  out.z = P(a.z, a.tz, b.z, b.tz) + bz * x + nz * y;
  out.tx = tx;
  out.ty = ty;
  out.tz = tz;
  out.nx = nx;
  out.ny = ny;
  out.nz = nz;
  out.bx = bx;
  out.by = by;
  out.bz = bz;
  return out;
}

/** Space pressed: the tail steps out at once. */
function kick(c: Car, dir: number) {
  c.r += dir * 1.9;
  c.v -= dir * 1.2;
}
/** Space let go: the nose swings back to where the car is going, and the car a little to where the nose points. On wet scales it takes its time. Returns the turn of the nose. */
function straighten(c: Car, dt: number, t: number, wet: boolean) {
  if (t > (wet ? 0.7 : 0.3)) return 0;
  const sp = hypot(c.u, c.v),
    b = Math.atan2(c.v, c.u),
    b1 = b * exp(-dt * (wet ? 4.2 : 11));
  c.u = sp * cos(b1);
  c.v = sp * sin(b1);
  c.r *= exp(-dt * 9);
  c.betaPrev = b1;
  return (b - b1) * (wet ? 0.35 : 0.72);
}
export function push(g: Game, secs: number, kickBy: number, n: number) {
  const B = level(g, 'burner');
  g.boost = max(g.boost, secs * (1 + 0.42 * B));
  g.boostN = n;
  g.boostT = 0;
  g.c.u += kickBy * (1 + 0.25 * B);
}
function ripple(g: Game, A: number, w = 17) {
  g.b.ripples.push({ s: g.S + 14, v: g.vd + 95, A, w, t: 0, life: 2.4, in: false, hit: new Set() });
  if (g.b.ripples.length > 6) g.b.ripples.shift();
}

export function step(g: Game, inp: Input) {
  g.tick++;
  g.stateT += TICK;
  const { t, c, b } = g;
  if (g.state === 'ready') {
    g.h = 34 + sin(g.stateT * 1.7) * 1.2;
    c.wheelRot += 0.4;
    g.time += TICK;
    near(g);
    rivals(g);
    if (inp.press) {
      g.state = 'play';
      g.stateT = 0;
      g.vh = -46;
      g.time = 0;
      ev(g, { type: 'drop' });
    }
    return;
  }
  if (g.stop > 0) {
    g.stop--;
    return;
  }
  if (g.state === 'leap' || g.state === 'over') {
    leap(g, inp);
    return;
  }
  g.time += TICK;
  g.slow = max(0, g.slow - TICK);
  if (g.tick % 8 === 0) g.trace.push(Math.round(g.S), Math.round(g.d * 20));
  for (let sub = 0; sub < 2; sub++) drive(g, inp);
  const i = nodeAt(t, g.S),
    wet = !!t.wet[i];
  // ---- the slide fills only off a straight. Two wheels up a high wall and it will never step out
  g.walled = !!g.drift && !!t.wall[i] && g.h < 0.3 && -g.d * g.drift > HALF - 0.55;
  if (g.walled) c.u += (g.charge < 1 ? 5 : 8) * TICK; // the wall carries you: up there a held slide gathers speed
  if (g.drift) {
    const a = abs(slipAngle(c)),
      round = t.k[i] * g.drift > 0.0015,
      ty = level(g, 'tyres'),
      sp = level(g, 'spurs');
    if (g.charge < 1)
      g.charge = min(
        1,
        g.charge +
          (round && g.h < 1
            ? TICK *
              SLIDE.fill *
              (1 + 0.45 * ty) *
              (wet ? 1.25 : 1) *
              clamp(a / 0.36, 0.25, 1.4) *
              (g.walled ? 1.35 + 0.8 * max(0, sp - 1) : abs(g.d) > HALF ? (sp ? 0.7 : 0.3) : 1)
            : 0),
      );
    else if (!g.walled) {
      if (!g.over) ev(g, { type: 'scream' });
      g.over += TICK;
      const room = (g.index === 0 ? 1.0 : SLIDE.scream) * (wet ? 1.35 : 1);
      if (g.over > room) {
        if (level(g, 'keel')) g.over = room;
        else spinOut(g);
      }
    } else g.over = min(0.9, g.over + TICK * (level(g, 'spurs') > 1 ? 1.2 : 0.6));
    if (!round && g.h < 0.3) c.u *= 1 - TICK * 0.12;
    else if (g.h < 0.3) c.u += 1.1 * ty * TICK; // fat tyres pull you through the bend
    const tier = SLIDE.marks.filter((x) => g.charge >= x).length;
    if (g.drift && tier > g.tier) {
      g.tier = tier;
      ev(g, { type: 'tier', tier });
    }
  }
  g.spin = max(0, g.spin - TICK);
  g.squash *= 0.86;
  g.boostT = g.boost > 0 ? g.boostT + TICK : 0;
  g.stats.top = max(g.stats.top, g.vd * 3.6);
  g.heat = max(g.heat, (0.3 * g.S) / t.len);
  // ---- the vein, down the lowest line of a rolling road
  const vein = veinAt(b, g.S);
  g.vein = vein === vein && abs(g.d - vein) < 1.35 && g.h < 0.3 && !g.hop;
  if (g.vein) {
    c.u += 8 * TICK;
    g.stats.veinT += TICK;
    g.heat = min(1, g.heat + 0.012 * TICK);
  }
  tow(g);
  things(g);
  // ---- the neck rears: your boost wakes it, or your coming does
  if (t.tags.loop) {
    const l0 = t.tags.loop[0],
      c1 = t.tags.coil?.[1] ?? l0 - 300;
    if (!g.rearing && (g.S > c1 + 60 || (g.woken && g.S > c1 - 70))) {
      g.rearing = true;
      g.rearT = 0;
      ev(g, { type: 'roar' });
    }
    if (g.rearing && b.amp < 1) {
      g.rearT += TICK;
      const was = b.amp;
      b.amp = max(b.amp, smooth(l0 - 90, l0 - 20, g.S), smooth(0.15, 2.7, g.rearT));
      b.rearV = (b.amp - was) / TICK;
      if (b.amp >= 1) {
        b.amp = 1;
        b.rearV = 0;
      }
    }
  }
  for (const q of t.shivers)
    if (!q[1] && g.S > q[0] - 120) {
      q[1] = 1;
      b.ripples.push({ s: g.S + 330, v: -30, A: 2.5, w: 21, t: 0, life: 9, in: true, hit: new Set() });
      ev(g, { type: 'shiver' });
    }
  for (const r of b.ripples) {
    r.t += TICK;
    r.s += r.v * TICK;
  }
  b.ripples = b.ripples.filter((r) => r.t < r.life && r.s > g.S - 90);
  for (const k in t.tags)
    if (g.S > t.tags[k][0] && !g.seen[k]) {
      g.seen[k] = 1;
      ev(g, { type: 'place', k });
    }
  near(g);
  rivals(g);
  if (g.race.chase) chase(g);
  if (g.state === 'play' && g.S >= t.len - 5) finish(g);
}

/** One hundred-and-twentieth of a second at the wheel. */
function drive(g: Game, inp: Input) {
  const { t, c, b } = g,
    i = nodeAt(t, g.S),
    airborne = g.h > 0.25 || !!g.hop,
    spinning = g.spin > 0 || g.pit > 0;
  // ---- Space: one key, one slide
  if (inp.held && !g.drift && !spinning && g.rel > 0.12 && (inp.press || g.want)) {
    let dir = sign(inp.x);
    if (!dir) {
      let a = 0;
      for (let q = 0; q < (g.h > 1 ? 130 : 60); q += 6) a += kAt(t, g.S + q);
      dir = abs(a) > 0.01 ? sign(a) : abs(c.r) > 0.05 ? sign(c.r) : g.lastDir;
    }
    g.drift = dir;
    g.lastDir = dir;
    g.want = false;
    g.charge = 0;
    g.tier = 0;
    g.over = 0;
    g.hand = 0.16;
    g.driftT = 0;
    g.stats.slides++;
    kick(c, dir);
    if (g.h < 0.2 && !g.hop) g.vh = max(g.vh, 6.5);
    ev(g, { type: 'drift', dir });
  } else if (inp.press && !g.drift) g.want = true;
  if (!inp.held) g.want = false;
  if (g.drift && !inp.held) release(g);
  g.rel += DT;
  g.hand = max(0, g.hand - DT);
  if (g.drift) g.driftT += DT;
  else g.psi += straighten(c, DT, g.rel, g.relWet);
  const th = b.T[i * 3 + 1],
    grade = t.loop[i] > 0 || g.hop ? 0 : th < 0 ? th * 0.3 : th * 0.1;
  c.boost = g.boost;
  const ty = level(g, 'tyres');
  stepCar(
    c,
    { steer: inp.x, throttle: g.hold ? (c.u < g.hold ? 1 : 0) : g.spin > 0 ? 0.3 : 1, brake: 0, hand: g.hand > 0, up: false, down: false },
    {
      grade: g.hold ? 0 : grade,
      gripMul: airborne ? 0.92 : 1,
      boostMul: SLIDE.mul,
      dir: g.drift,
      carve: (1 + 0.05 * ty) * (t.wet[i] ? 0.86 : 1),
    },
  );
  g.boost = max(0, g.boost - DT);
  if (g.hold) c.u = min(c.u, g.hold);
  // ---- where that takes it, against the road
  g.lam = 1.95 + 0.6 * g.heat;
  const k = g.hop ? 0 : kAt(t, g.S) * 1.62,
    cs = cos(g.psi),
    sn = sin(g.psi),
    ds = (c.u * cs - c.v * sn) / max(0.5, 1 - g.d * k);
  if (g.hop) {
    const h = g.hop;
    h.t += DT;
    g.S = h.s0 + (h.s1 - h.s0) * min(1, h.t / h.T);
    if (h.t >= h.T) {
      g.hop = null;
      g.squash = 0.7;
      push(g, 0.45, 1.5, 1);
      ev(g, { type: 'land', v: 30, big: false, air: h.T });
      ev(g, { type: 'hopped' });
      landSide(g, 1);
    }
  } else g.S += ds * g.lam * DT;
  // sideways in the same measure as forwards, so the car goes where its nose points at any speed
  g.d += ((c.u * sn + c.v * cs) * DT * g.lam) / 1.95;
  g.psi += (c.r - k * ds) * DT;
  g.vd = ds * g.lam;
  // ---- the soft edge: it lifts, turns you back in and rubs a little speed off
  const wall = !!t.wall[i],
    spurs = level(g, 'spurs'),
    pen = abs(g.d) - HALF,
    side = sign(g.d),
    lipW = wall ? LIP * 1.5 : LIP;
  g.lip = max(0, pen);
  if (pen > 0) {
    const vy = (c.u * sn + c.v * cs) * side,
      f = (pen * (wall ? 46 : 75) + max(0, vy) * 9) * DT * -side;
    c.v += f * cs;
    c.u += f * sn * 0.3;
    if (abs(g.psi) < 1.3) g.psi += clamp(-side * 0.05 - g.psi, -1, 1) * DT * (g.drift ? 1.2 : 3.2) * min(1, pen * 2);
    const rub = g.walled || (spurs && wall) ? (spurs && g.walled ? 1.0002 : 1) : spurs ? exp(-DT * 0.1) : exp(-DT * (0.17 + pen * 0.42));
    c.u *= rub;
    c.v *= rub;
    if (pen > lipW) g.d = side * (HALF + lipW);
    if (!g.onLip && pen > 0.12) {
      g.onLip = true;
      if (!g.walled) g.heat = max(0, g.heat - 0.02);
      ev(g, { type: 'lip', side });
    }
    if (!g.walled) g.stats.lipT += DT;
  } else if (pen < -0.3) g.onLip = false;
  // the throttle is always down here and would keep the tail working after the key is up: Kumori Pass's driver lifts, this one is helped
  if (!inp.x && !g.drift) c.r *= 1 - DT * 2.6;
  if (!inp.x && !g.drift && g.spin <= 0) g.psi -= clamp(g.psi, -0.5, 0.5) * DT * 0.25; // hands off: it settles along the road, so slowly that letting go never feels like being steered
  g.psi = clamp(g.psi, -1.25, 1.25);
  if (g.hop) {
    g.h = 0;
    g.vh = 0;
    return;
  }
  // ---- light over the crests, heavy in the hollows; a rolling road holds on to you
  if (g.pit > 0) {
    g.pit -= DT;
    const u = 1 - g.pit / 0.95;
    g.h = u < 0.45 ? -6 * sin((u / 0.45) * PI * 0.5) : -6 + 9 * smooth(0.45, 0.85, u) - 3 * smooth(0.85, 1, u);
    if (u > 0.66) g.d += (g.spinDir * 2.2 - g.d) * DT * 16;
    /* down the hole, up out of it, and only then across to the road that is left */ if (g.pit <= 0) {
      g.h = 0.01;
      g.vh = 0;
      ev(g, { type: 'back' });
    }
    return;
  }
  const glued = t.vein[i] || cos(t.bank[i]) < 0.7,
    kn = lerpAt(b.kn, g.S) * g.vd * g.vd + humpBend(b, g.S, g.vd),
    fan = level(g, 'fan') ? 0.66 : 1,
    acc = glued ? -60 : (-40 - max(0, g.h - 2.5) * 9) * (g.h > 0.4 ? fan : 1) - kn;
  g.press = clamp(kn / 60, -1, 2);
  if (g.h > 0 || g.vh > 0 || acc > 0) {
    g.vh += acc * DT;
    g.h += g.vh * DT;
    if (g.h > 0.25) {
      g.air += DT;
      g.stats.airT += DT;
    }
    if (g.h <= 0) {
      const v = -g.vh;
      g.h = 0;
      g.vh = 0;
      if (g.air > 0.16) {
        g.squash = min(1, v / 26);
        ev(g, { type: 'land', v, big: v > 40, air: g.air });
        if (v > 40) ripple(g, 6.5, 19);
        landSide(g, g.air);
      }
      g.air = 0;
    }
  }
}
/** Space already held when the wheels touch down: the slide starts part full. */
function landSide(g: Game, air: number) {
  let near = false;
  for (let q = 8; q <= 64; q += 8) near ||= kAt(g.t, g.S + q) * g.drift > 0.0015;
  if (g.drift && air > 0.3 && near) {
    g.charge = max(g.charge, min(0.85, 0.45 + 0.4 * (air - 0.3)));
    push(g, 0.4, 1.6, 1);
    g.stats.sideways++;
    ev(g, { type: 'side' });
  }
}
function spinOut(g: Game) {
  g.spin = SLIDE.spin;
  g.spinDir = g.drift;
  g.drift = 0;
  g.charge = 0;
  g.tier = 0;
  g.over = 0;
  g.rel = 9;
  g.boost = 0;
  g.c.u *= 0.66;
  g.c.v *= 0.3;
  g.c.r *= 0.2;
  g.heat = max(0, g.heat - 0.04);
  g.stats.spins++;
  ev(g, { type: 'spin' });
}
function release(g: Game) {
  const tier = g.tier,
    long = g.over;
  g.drift = 0;
  g.rel = 0;
  g.relWet = !!g.t.wet[nodeAt(g.t, g.S)];
  g.over = 0;
  const early = g.driftT < 0.12 || !tier;
  if (!early) {
    g.stats.tiers[tier]++;
    const extra = tier > 2 && (level(g, 'keel') > 1 || g.t.wall[nodeAt(g.t, g.S)]) ? long * 0.8 : 0;
    push(g, SLIDE.secs[tier] + extra, 1.0 + tier * 1.35, tier);
    g.heat = min(1, g.heat + 0.016 + 0.014 * tier);
    ripple(g, 2 + tier * 1.5);
    if (g.t.tags.coil && g.S > g.t.tags.coil[0]) g.woken = true;
  } else g.stats.tiers[0]++;
  ev(g, { type: 'letgo', tier: early ? 0 : tier, long });
  g.charge = 0;
  g.tier = 0;
}

/** Sit in a rival's wake and it pulls you along; swing out and it throws you past. */
function tow(g: Game) {
  const far = TOW.far * (level(g, 'nose') ? 2 : 1);
  let on = -1;
  for (const r of g.rivals)
    if (!r.gone && r.gap > TOW.near && r.gap < far && abs(r.d - g.d) < TOW.side && g.h < 2 && !g.hop && r.out <= 0 && !r.pit) on = r.i;
  if (on >= 0) {
    g.towing = on;
    g.tow = min(1, g.tow + TICK * TOW.fill);
    g.c.u += TOW.pull * TICK * (0.4 + 0.6 * g.tow);
  } else if (g.tow > 0) {
    const r = g.rivals[g.towing];
    if (g.tow > 0.6 && r && r.gap > -2 && r.gap < far + 6 && abs(r.d - g.d) >= TOW.side && abs(r.d - g.d) < 6) {
      const n = level(g, 'nose') > 1 ? 3 : 2;
      push(g, n > 2 ? 1.6 : level(g, 'nose') ? 1.15 : 0.85, 2.2, n);
      g.tow = 0;
      g.stats.slings++;
      g.heat = min(1, g.heat + 0.03);
      ripple(g, 2.5);
      ev(g, { type: 'boost', why: 'sling' });
    } else g.tow = max(0, g.tow - TICK * 1.6);
  }
}

/** Everything lying on the road, hanging over it, or missing from it. */
function things(g: Game) {
  const { t, c } = g;
  g.runT += TICK;
  if (g.runT > 1.1) g.run = 0;
  for (const q of t.dots) {
    if (q.hit || abs(q.s - g.S) > 3.4) continue;
    if (g.h < 4 && !g.hop && abs(q.d - g.d) < 1.25) {
      q.hit = g.time + 0.001;
      g.run++;
      g.runT = 0;
      g.stats.dots++;
      g.coins++;
      g.heat = min(1, g.heat + 0.0035);
      ev(g, { type: 'dot', n: g.run, q });
    }
  }
  for (const q of t.rings)
    if (!q.hit && abs(q.s - g.S) < 2.2 && abs(q.h - g.h) < (level(g, 'fan') ? 6 : 3) && abs(q.d - g.d) < (level(g, 'fan') ? 3.8 : 2.3)) {
      q.hit = g.time + 0.001;
      g.stats.rings++;
      g.coins += 2;
      g.heat = min(1, g.heat + 0.012);
      const f = level(g, 'fan');
      c.u += 0.7 + f * 0.9;
      if (f) push(g, 0.5 + 0.35 * f, 0, 1);
      ev(g, { type: 'ring', q, n: g.stats.rings });
      if (f) ev(g, { type: 'boost', why: 'ring' });
    }
  for (const q of t.plates)
    if (!q.used && g.S >= q.s0 - 3 && g.S < q.s0 + 12) {
      q.used = 1;
      if ((q.side === 0 || g.d * q.side > 0.1) && g.h < 3) jump(g, q.s0, q.s1);
    }
  for (const q of t.holes)
    if (g.S > q.s0 && g.S < q.s1 && g.d * q.side > 0.35 && g.h < 0.4 && g.pit <= 0 && !g.hop) {
      g.pit = 0.95;
      g.spinDir = -q.side;
      g.drift = 0;
      g.charge = 0;
      g.tier = 0;
      g.boost = 0;
      c.u *= 0.55;
      c.v = 0;
      g.heat = max(0, g.heat - 0.05);
      g.stats.falls++;
      ev(g, { type: 'fall' });
    }
}
function jump(g: Game, s0: number, s1: number) {
  const a = place(g.b, g.S, 0, 0.6),
    z = place(g.b, s1, 0, 0),
    chord = hypot(z.x - a.x, z.y - a.y, z.z - a.z);
  const l = 1 / hypot(a.tx + a.nx * 0.34, a.ty + a.ny * 0.34, a.tz + a.nz * 0.34);
  a.tx = (a.tx + a.nx * 0.34) * l;
  a.ty = (a.ty + a.ny * 0.34) * l;
  a.tz = (a.tz + a.nz * 0.34) * l;
  void s0;
  g.hop = { s0: g.S, s1, t: 0, T: (chord * 1.1) / (max(58, g.vd) * 1.1), a, b: z, high: 5 + chord * 0.035 };
  g.stats.hops++;
  g.heat = min(1, g.heat + 0.03);
  ev(g, { type: 'hop' });
}

/** The last serpent turns round. She is behind you, then over you, then in front of you with her mouth open. */
function chase(g: Game) {
  const { t } = g,
    s0 = t.tags.chase[0],
    m0 = t.tags.mouth[0],
    r = g.rivals[0];
  if (!g.chase) {
    if (g.S < s0) return;
    if (r.gap > 0) {
      g.state = 'over';
      g.stateT = 0;
      g.won = false;
      g.place = 2;
      bank(g);
      ev(g, { type: 'over', won: false });
      return;
    }
    g.chase = { gap: 95, v: 0, on: true, done: false, tries: 0 };
    g.place = 1;
    r.gone = true;
    ev(g, { type: 'say', r, text: 'Don’t look back, little one.' });
    ev(g, { type: 'chase' });
    return;
  }
  const q = g.chase;
  if (!q.on) return;
  const base = 2.32 * CRUISE * 1.14 * (1 - 0.03 * min(q.tries, 5)),
    v = base * (1 + 0.16 * smooth(60, 130, q.gap));
  q.v += (v - q.v) * 0.04;
  q.gap += (g.vd - q.v) * TICK;
  q.gap = min(q.gap, 150);
  if (g.S > m0) {
    q.on = false;
    q.done = true;
    ev(g, { type: 'mouth' });
    return;
  }
  if (q.gap < 4) {
    // swallowed, and coughed up where the chase began
    q.tries++;
    g.stats.caught++;
    q.gap = 95;
    q.v = 40;
    g.S = s0 + 6;
    g.d = 0;
    g.psi = 0;
    g.h = 12;
    g.vh = 0;
    g.drift = 0;
    g.charge = 0;
    g.tier = 0;
    g.boost = 0;
    g.spin = 0;
    g.pit = 0;
    g.hop = null;
    g.c.u = 24;
    g.c.v = 0;
    g.c.r = 0;
    for (const d of t.dots) if (d.s > s0) d.hit = 0;
    for (const h of t.rings) if (h.s > s0) h.hit = 0;
    g.stop = 24;
    ev(g, { type: 'gulp' });
  }
}

/** What a race pays, over the coins you picked up: something for every place, more for the first. */
function bank(g: Game) {
  const n = g.rivals.length;
  g.bonus = g.won ? 40 + (n > 1 ? 15 : 0) + g.race.serpent * 8 : max(8, 26 - g.place * 5) + g.race.serpent * 3;
  g.coins += g.bonus;
}
function finish(g: Game) {
  const p = place(g.b, g.t.len - 5, -g.d * SIDE, g.h + 0.4),
    v = max(60, g.vd) * 1.05;
  g.state = 'leap';
  g.stateT = 0;
  g.place = 1 + g.rivals.filter((r) => r.done && !r.gone).length;
  g.won = g.place === 1;
  bank(g);
  g.fly = { ...p, x0: p.x, y0: p.y, z0: p.z, vx: p.tx * v + p.nx * 9, vy: p.ty * v + p.ny * 9 + 7, vz: p.tz * v + p.nz * 9, side: 0 };
  g.drift = 0;
  g.boost = 0;
  g.tow = 0;
  ev(g, { type: 'leap', won: g.won });
}
function leap(g: Game, inp: Input) {
  const f = g.fly;
  if (!f) {
    g.S += g.vd * TICK;
    g.vd *= 0.985;
    near(g);
    rivals(g);
    return;
  } // the race ended on the road
  g.ts += ((g.stateT < 0.75 ? 1.25 : g.stateT < 1.7 ? 0.32 : 0.85) - g.ts) * 0.12;
  const dt = TICK * g.ts,
    fan = level(g, 'fan') ? 0.7 : 1;
  f.vy -= 19 * dt * fan;
  f.side += (inp.x - f.side) * 0.12;
  f.x += (f.vx - f.bx * f.side * 16) * dt;
  f.y += f.vy * dt;
  f.z += (f.vz - f.bz * f.side * 16) * dt;
  if (g.state === 'leap') g.dist = Math.round(hypot(f.x - f.x0, f.z - f.z0));
  g.c.wheelRot += 0.8;
  rivals(g, dt);
  // she comes after you, jaws first, and misses by a car's length. After the last race she only watches you go
  const { b, t } = g,
    on = g.state === 'leap',
    T = g.stateT;
  if (!g.race.chase && (on || g.lunge > 0.5)) {
    const w0 = smooth(0.12, 1.0, T) * (1 - smooth(1.35, 3.4, T)),
      L = on ? clamp(g.dist - 88, 0, 150) * w0 : g.lunge * 0.96,
      up = on ? (f.y - f.y0 + 15) * smooth(0.2, 1.0, T) * (1 - smooth(1.35, 3.4, T)) : 0,
      l = hypot(f.vx, f.vz) || 1;
    g.lunge = L;
    const a = t.n - 100;
    for (let i = a; i < t.n; i++) {
      const w = smooth(0, 1, (i - a) / 88),
        j = i * 3;
      b.oP[j] = b.P[j] + (f.vx / l) * L * w;
      b.oP[j + 1] = b.P[j + 1] + up * w;
      b.oP[j + 2] = b.P[j + 2] + (f.vz / l) * L * w;
    }
    if (on && T > 1.12 && !g.snapped) {
      g.snapped = true;
      ev(g, { type: 'snap' });
    }
  }
  if (on && (f.y < f.y0 - 34 || T > 3.7)) {
    g.state = 'over';
    g.stateT = 0;
    ev(g, { type: 'over', won: g.won });
  }
  if (g.state === 'over' && f.y < f.y0 - 120) {
    f.vy = max(f.vy, -50);
    f.y = f.y0 - 120 + sin(g.stateT * 2);
  }
}

// ---------------------------------------------------------------- what is kept between races
export const SAVE_KEY = 'road-has-teeth-1';
export interface Save {
  coins: number;
  own: Fit;
  fit: PartId[];
  open: number;
  best: number[];
  ghost: Record<number, number[]>;
  races: number;
  ended: boolean;
  /** which race was lost last, and how often in a row */ lost: [number, number];
  set: { sound: boolean; wild: boolean; steer: 'smooth' | 'sharp' };
}
export const freshSave = (): Save => ({
  coins: 0,
  own: {},
  fit: [],
  open: 0,
  best: [],
  ghost: {},
  races: 0,
  ended: false,
  lost: [0, 0],
  set: { sound: true, wild: false, steer: 'smooth' },
});
/** Read a save from any text at all. What makes no sense is left out; if it is not a save, start fresh. */
export function parseSave(text: string | null): Save {
  const s = freshSave();
  let q: unknown;
  try {
    q = JSON.parse(text ?? '');
  } catch {
    return s;
  }
  if (!q || typeof q !== 'object' || Array.isArray(q)) return s;
  const o = q as Record<string, unknown>,
    num = (v: unknown, lo: number, hi: number, d: number) =>
      typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), lo, hi) : d,
    ids = PARTS.map((p) => p.id);
  s.coins = num(o.coins, 0, 1e6, 0);
  s.open = num(o.open, 0, RACES.length, 0);
  s.races = num(o.races, 0, 1e6, 0);
  s.ended = o.ended === true || s.open >= MAIN;
  if (o.own && typeof o.own === 'object')
    for (const id of ids) {
      const v = num((o.own as Record<string, unknown>)[id], 0, 2, 0);
      if (v) s.own[id] = v;
    }
  if (Array.isArray(o.fit))
    s.fit = [...new Set(o.fit.filter((x): x is PartId => ids.includes(x as PartId) && !!s.own[x as PartId]))].slice(0, 2);
  if (Array.isArray(o.best))
    s.best = o.best.slice(0, RACES.length).map((v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0));
  if (o.ghost && typeof o.ghost === 'object')
    for (const [k, v] of Object.entries(o.ghost))
      if (RACES[+k] && Array.isArray(v) && v.length < 6000 && v.every((x) => typeof x === 'number' && Number.isFinite(x))) s.ghost[+k] = v;
  if (Array.isArray(o.lost)) s.lost = [num(o.lost[0], 0, RACES.length - 1, 0), num(o.lost[1], 0, 99, 0)];
  const e = o.set as Record<string, unknown> | undefined;
  if (e && typeof e === 'object') {
    s.set.sound = e.sound !== false;
    s.set.wild = e.wild === true;
    s.set.steer = e.steer === 'sharp' ? 'sharp' : 'smooth';
  }
  return s;
}
export const easeOf = (s: Save, i: number) => (s.lost[0] === i ? s.lost[1] : 0);
export const fitOf = (s: Save): Fit => Object.fromEntries(s.fit.map((id) => [id, s.own[id] ?? 0]));
export const priceOf = (s: Save, id: PartId) => {
  const p = PARTS.find((q) => q.id === id)!,
    n = s.own[id] ?? 0;
  return n >= 2 ? 0 : n === 1 ? p.cost2 : p.cost;
};
/** Buy a part or its bigger version. It goes on the car if there is a free place, or takes the place of `out`. */
export function buy(s: Save, id: PartId): boolean {
  const p = PARTS.find((q) => q.id === id)!,
    n = s.own[id] ?? 0,
    cost = priceOf(s, id);
  if (n >= 2 || (p.from && !n) || s.coins < cost) return false;
  s.coins -= cost;
  s.own[id] = n + 1;
  if (!s.fit.includes(id)) fitPart(s, id);
  return true;
}
/** Put a part on, or take it off. Two fit at once; a third pushes off the one that has been on longest. */
export function fitPart(s: Save, id: PartId) {
  if (!s.own[id]) return;
  if (s.fit.includes(id)) s.fit = s.fit.filter((x) => x !== id);
  else s.fit = [...s.fit, id].slice(-2);
}
/** Write a finished race into the save. Says what was won. */
export function settle(s: Save, g: Game): { part: PartId | null; opened: boolean; record: boolean } {
  s.coins += g.coins;
  s.races++;
  s.lost = [g.index, g.won ? 0 : easeOf(s, g.index) + 1];
  let part: PartId | null = null,
    opened = false,
    record = false;
  if (g.won) {
    const p = PARTS.find((q) => q.from && g.race.foes.length === 1 && q.from === g.race.foes[0]);
    if (p && !s.own[p.id] && g.index % 3 === 2) {
      s.own[p.id] = 1;
      part = p.id;
      if (s.fit.length < 2) s.fit.push(p.id);
    }
    if (g.index === s.open) {
      s.open = g.index === MAIN - 1 ? RACES.length - 1 : s.open + 1;
      opened = true;
    }
    /* the last one opens all four by day */ if (s.open >= MAIN) s.ended = true;
    const old = s.best[g.index];
    if (!old || g.time < old) {
      record = !!old;
      for (let i = 0; i < g.index; i++) s.best[i] ??= 0;
      s.best[g.index] = Math.round(g.time * 100) / 100;
      s.ghost[g.index] = g.trace.slice();
      for (const k of Object.keys(s.ghost)) if (!RACES[+k].day && +k !== g.index) delete s.ghost[+k];
    }
  }
  return { part, opened, record };
}
export { CAST, PARTS, RACES, MAIN };
