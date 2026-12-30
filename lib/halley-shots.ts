// Halley's Backhand: every shot. Where one is aimed, how it flies, and what each habit makes of it.
import {
  lesson,
  tired,
  goldOf,
  sgn,
  years,
  SKY,
  HELP,
  SEE,
  type Game,
  HEATS,
  caught,
  rivalOf,
  type Plan,
  gated,
  type Foe,
  hyp,
  holdTime,
  radius,
  has,
  DIVE,
  ev,
  W,
  ours,
  type Input,
  deep,
  beaten,
  clamp,
  SPLIT,
  LATCH,
  easy,
  paceOf,
  type Aim,
  type Kind,
  rnd,
  BURST,
  HARD,
  GHOST,
  RING,
  type Flight,
  YEAR,
  flightTime,
  type Touch,
  START,
  START_SLOW,
  DIVE_T,
  speedOf,
} from './halley-state.js';
import { point } from './halley-game.js';
import { LAST } from './halley-rivals.js';
/* eslint-disable @typescript-eslint/no-explicit-any */

// ---- aiming ----
type K = 'l' | 'r' | 'u' | 'd';
/** the arrows that are down, as a place on his side */
export const down = (inp: Input): Aim => ({
  x: ((inp.r ? 1 : 0) - (inp.l ? 1 : 0)) as Aim['x'],
  z: ((inp.d ? 1 : 0) - (inp.u ? 1 : 0)) as Aim['z'],
});
/** a new press moves the mark, and there it stays. Left and Right choose the side, Down brings it short, Up sends it deep and
 *  back to the middle, unless a side is held with it */
export function put(g: Game, k: K, inp: Input) {
  const a = g.p.aim ?? down({ ...inp, [k]: false }),
    side = down(inp).x;
  g.p.aim =
    k === 'l'
      ? { x: -1, z: a.z }
      : k === 'r'
        ? { x: 1, z: a.z }
        : k === 'd'
          ? { x: a.x, z: 1 }
          : { x: side, z: -1 };
  ev(g, 'aim', { a: g.p.aim });
}
/** where she aims: where the mark was put; else the arrow still held as it leaves the bat; for a serve one tapped just before */
export function aim(g: Game, inp: Input): Aim {
  if (g.p.aim) return g.p.aim;
  if (g.state !== 'serve') return down(inp);
  const tapped = (k: K) =>
      g.time - g.key[k] < LATCH && g.key[k] > (g.b.f?.at ?? -9),
    // what is held counts; only with nothing held does the last tap
    axis = (a: K, b: K) =>
      inp[a] || inp[b]
        ? (inp[b] ? 1 : 0) - (inp[a] ? 1 : 0)
        : (tapped(b) ? 1 : 0) - (tapped(a) ? 1 : 0);
  return { x: axis('l', 'r') as Aim['x'], z: axis('u', 'd') as Aim['z'] };
}
/** where her shot will come down as things stand: the mark on his side and the hit itself both go by this */
export function shot(g: Game, inp: Input) {
  const p = g.p,
    h = g.b.hold?.who === 0 ? g.b.hold : null,
    f = g.b.f,
    back = h && (h.from === 'heavy' || h.from === 'backhand'),
    low = p.st === 'dive' || p.st === 'lie',
    q = f ? landing(f) : null,
    weak = h
      ? h.q === 0 || (!!back && !h.brace)
      : (low || p.go) && !(g.kit.boots && !p.rash),
    flub = h ? h.sm && !h.high && !h.drive : false,
    sm = !weak && (h ? h.sm && h.high : p.smash && !!f?.high),
    gold =
      !weak &&
      (h ? h.q === 2 : !low && !!q && hyp(q.x - p.x, q.z - p.z) <= goldOf(g)),
    a: Aim = weak || flub ? { x: 0, z: 0 } : aim(g, inp),
    t = aimSpot(a, gold, sm),
    q0 = g.dents[0],
    // Quarry's loose slab: the mark goes right onto it
    slab = !weak && !flub && !sm && !!q0 && kicks(g, a) && same(q0, t.x, t.z);
  return {
    a,
    weak,
    flub: flub && !weak,
    sm,
    gold,
    slab,
    sink: !sm && !weak && !flub && !slab && sinks(g, a, t.x),
    ...(slab ? { x: q0.x, z: q0.z } : t),
  };
}
/** Low Tide: a short one down the middle falls through the hole in the net. A smash is over before the hole has seen it */
const sinks = (g: Game, a: Aim, x: number) =>
  rivalOf(g).tricks.includes('hole') && Math.abs(x) < 1.2 && a.z > 0;
/** would a loose slab kick if she played this one? Not for the very same shot a third time running */
export const kicks = (g: Game, a: Aim) =>
  has(g, 'dents') &&
  !(
    (g.who > 0 || g.year > 1) &&
    g.rep >= 1 &&
    a.x === g.aimed[0] &&
    a.z === g.aimed[1]
  );
export function aimSpot(a: Aim, gold = false, smash = false) {
  return {
    x: a.x * (gold ? 3.95 : 3.3),
    z: a.z > 0 ? -2.0 : a.z < 0 ? -7.3 : smash ? -5.9 : a.x ? -5.2 : -5.4,
  };
}
/** where the comet will come down as it looks now: a spun one moves its ring once, on the way */
export function landing(f: Flight) {
  return { x: f.x1 - f.bend * (1 - bendAt(f)), z: f.z1 };
}
/** how much of its ring can be seen. A dark one keeps it to itself until half a second before it lands, unless it takes a dive */
export const ringOf = (f: Flight) =>
  f.dark && !f.far ? clamp(1 - (f.T - f.t - 0.5) / 0.12, 0, 1) : 1;
export const bendAt = (f: Flight) => {
  const u = clamp((f.t / f.T - 0.4) / 0.2, 0, 1);
  return u * u * (3 - 2 * u);
};
/** the shot his habit leaves open, going by what anybody can see. Bots read it, and so do the hints on the court */
export function weakAim(g: Game): Aim {
  const r = g.r,
    away = (sgn(-r.x) || 1) as Aim['x'];
  if (g.call === 2 && g.sign) return g.sign;
  if (r.st === 'down' || r.st === 'topple') return { x: away, z: 0 };
  if (has(g, 'flop')) return r.wary > 0 ? { x: away, z: -1 } : { x: 0, z: 1 };
  if (has(g, 'guess'))
    return { x: r.guess ? (-r.guess as Aim['x']) : away, z: 0 };
  if (has(g, 'dents') && g.dents[0]) return zone(g.dents[0].x, g.dents[0].z);
  if (has(g, 'gap'))
    return r.split >= SPLIT
      ? { x: 0, z: 0 }
      : { x: (-sgn(g.xs[g.xs.length - 1] ?? -1) || 1) as Aim['x'], z: 0 };
  if (has(g, 'spin') && r.lean) return { x: -r.lean as Aim['x'], z: 0 };
  if (has(g, 'dark') && r.ghost) return { x: -r.ghost as Aim['x'], z: 0 };
  if (has(g, 'hole')) return { x: away, z: r.z > -4.6 ? -1 : 1 };
  if (has(g, 'orbit') && r.sweep) return { x: -r.sweep as Aim['x'], z: 0 };
  return { x: away, z: 0 };
}

/** the same, but only while he really leaves it open: for the target on his floor. Quarry's slab has its own */
export function opening(g: Game): Aim | null {
  const r = g.r;
  if (g.state !== 'rally' || r.out) return null;
  // asked for, and settled
  if (g.sign && (r.st === 'run' || r.st === 'hit')) return g.sign;
  if (r.st !== 'run') return null;
  const w = weakAim(g);
  // the same one a third time running is no opening
  if (
    (g.who > 0 || g.year > 1) &&
    g.rep > 0 &&
    w.x === g.aimed[0] &&
    (w.z === g.aimed[1] || !has(g, 'hole'))
  )
    return null;
  if (
    (has(g, 'guess') && r.guess && r.x * r.guess > 0.8) ||
    (has(g, 'gap') && r.split >= SPLIT) ||
    (has(g, 'spin') && r.lean) ||
    (has(g, 'dark') && r.ghost) ||
    (has(g, 'orbit') && r.sweep) ||
    (has(g, 'hole') &&
      shows(g) &&
      Math.abs(aimSpot(w).z - r.z) > FAR_BACK + 0.2)
  )
    return w;
  return null;
}

export const zone = (x: number, z: number): Aim => ({
  x: Math.abs(x) < 1.7 ? 0 : sgn(x),
  z: z > -3.6 ? 1 : z < -6.4 ? -1 : 0,
});
export const same = (q: { x: number; z: number }, x: number, z: number) => {
  const a = zone(q.x, q.z),
    b = zone(x, z);
  return a.x === b.x && a.z === b.z;
};
/** which way his habit points this time: never the same answer three times running */
export const swap = (g: Game, side: -1 | 1): -1 | 1 =>
  g.rep >= 1 && -side === g.aimed[0] ? (-side as -1 | 1) : side;

// ---- the comet in the air ----
export function fly(
  g: Game,
  by: 0 | 1,
  kind: Kind,
  x1: number,
  z1: number,
  T: number,
  h: number,
  o: Partial<Flight> = {},
) {
  const b = g.b;
  b.f = {
    by,
    kind,
    x0: b.x,
    y0: b.y,
    z0: b.z,
    x1,
    y1: 0.55 + b.r * 0.7,
    z1,
    T,
    t: 0,
    h,
    at: g.time,
    high: false,
    gold: false,
    dark: false,
    out: false,
    mate: false,
    bend: 0,
    sink: false,
    burst: false,
    doom: false,
    trick: false,
    drive: false,
    spoilt: false,
    far: false,
    teach: false,
    ax: 0,
    az: 0,
    ...o,
  };
  b.hold = null;
  Object.assign(g.p, { set: false, go: false, aim: null, here: 9e9 });
  if (by === 1) g.p.mute = { l: false, r: false, u: false, d: false };
  else g.tap = [];
}
/** a habit shows a little later in each point as the match goes on: rallies grow, and the tell is hidden until it is true */
export const shows = (g: Game) =>
  g.called ||
  g.call === 1 ||
  g.call === 2 ||
  g.hits >=
    Math.floor(
      (rivalOf(g).wait ?? 0) +
        (rivalOf(g).grow ?? 6) * deep(g) * (1 - HELP.show * g.show),
    );
/** how high the arc goes for a flight of this length: about moon gravity */
export const arc = (T: number) => 1.9 * T * T + 0.3;
/** how much one hit heats it: a little less as the match goes on, and less again for somebody who has lost here before */
/** how many metres to the net or away from it are too many for somebody who only runs sideways */
const FAR_BACK = 3.7;
/** share of the wide ones that ask for a dive */
const DIVES = 0.55;
const warms = (g: Game) => 1 - 0.18 * deep(g) - HELP.cool * g.show;
export function heatUp(g: Game, n: number) {
  const a = g.heat;
  g.heat = Math.min(lesson(g) ? 9 : 20, g.heat + n * warms(g));
  g.pot += Math.round(n + Math.floor(g.heat / 3));
  g.b.r = radius(g.heat);
  HEATS.forEach((m, i) => {
    if (a < m && g.heat >= m) ev(g, 'stage', { n: i + 1 });
  });
}

// ---- a point starts ----
export function turnOf(g: Game) {
  const R = rivalOf(g),
    n = g.score[0] + g.score[1];
  g.flip = false;
  if (g.pool.length) {
    const t = g.pool[n % g.pool.length];
    if (t !== g.trick) {
      g.trick = t;
      ev(g, 'trick', { trick: t });
    }
  }
  if (R.tricks.includes('orbit')) {
    const s = g.score[0] >= g.need - 1 ? 3 : g.score[0] >= g.need - 4 ? 2 : 1;
    if (s !== g.stage) {
      g.stage = s;
      ev(g, 'act', { n: s });
    }
  }
}
export function serve(g: Game, side: 0 | 1) {
  const r = g.r,
    b = g.b,
    match = Math.max(...g.score) === g.need - 1;
  g.state = 'serve';
  g.st = 0;
  g.side = side;
  g.heat = 0;
  g.pot = match ? 10 : g.score[0] + g.score[1];
  g.hits = 0;
  g.xs = [];
  g.aimed = [9, 9];
  g.zs = [];
  g.rest = g.called = g.drove = g.gift = false;
  g.call = 0;
  g.sign = null;
  g.rep = g.wild = g.open = g.hot = 0;
  // never more than two in a point, three from the second year on: each one is another smash to be earned. A match lost to him
  // takes one off the board
  g.guts = Math.max(
    0,
    Math.min(
      g.year > 1 ? 3 : 2,
      Math.floor(
        deep(g) *
          ((rivalOf(g).guts ?? 0) + YEAR.guts * years(g)) *
          Math.max(0, 1 - 0.35 * g.ease) +
          0.01,
      ),
    ) - g.show,
  );
  g.wind = false;
  b.f = b.hold = null;
  b.r = radius(0);
  b.vis = true;
  g.last = false;
  Object.assign(g.p, {
    smash: false,
    brace: false,
    serve: false,
    whiff: false,
    set: false,
    go: false,
    aim: null,
    here: 9e9,
  });
  if (g.p.st === 'out') {
    g.p.st = 'run';
    g.p.x = g.p.lx;
    g.p.z = g.p.lz;
  }
  if (r.st === 'out') {
    r.st = 'dazed';
    r.t = 0;
    r.x = r.lx;
    r.z = r.lz;
  }
  Object.assign(r, {
    plan: null,
    puff: 0,
    spent: false,
    out: false,
    guess: 0,
    wary: has(g, 'flop') && g.flops ? (g.who ? 3 : 2) : 0,
    split: 0,
    lean: 0,
    ghost: 0,
    sweep: 0,
  });
  g.flops = 0;
  g.dents = [];
  if (r.st !== 'dazed') r.st = 'run';
  turnOf(g);
  // where nothing but the backhand counts she has nothing to save
  if (has(g, 'backhand')) g.guts = 0;
  g.guts0 = g.guts;
  ev(g, 'ready', { side, match });
}

// ---- what he does with it, decided early so that his body can show it ----
export function plan(g: Game) {
  const r = g.r,
    R = rivalOf(g),
    p = g.p,
    k = rnd(g),
    open = (sgn(-p.x) || (rnd(g) < 0.5 ? -1 : 1)) as -1 | 1,
    w = 1.3 + (W * R.wide - 1.3) * Math.min(1, 0.3 + g.heat / 9);
  let q: Plan;
  if (has(g, 'backhand') && g.hits >= 9 && !g.wind) {
    g.wind = true;
    r.plan = { kind: 'backhand', x: 0, z: 5.2, bend: 0 };
    ev(g, 'wind9');
    return;
  }
  if (g.wind) {
    r.plan = { kind: 'backhand', x: (rnd(g) - 0.5) * 3, z: 5.2, bend: 0 };
    return;
  }
  if (g.heat > 2 && k < R.puff)
    q = { kind: 'puff', x: open * w * 0.8, z: 6.3, bend: 0 };
  else if (g.hits > 1 && k < R.puff + R.drop)
    q = { kind: 'drop', x: (rnd(g) - 0.5) * 5, z: 2.0, bend: 0 };
  else if (has(g, 'heavy') && g.heat > 3 && k > 1 - (R.heavy ?? 0))
    q = { kind: 'heavy', x: (rnd(g) - 0.5) * 4, z: 5 + rnd(g), bend: 0 };
  else
    q = {
      kind: 'plain',
      x: (rnd(g) < R.cross ? open : -open * 0.6) * w * (0.7 + 0.3 * rnd(g)),
      z: 4.0 + 2.4 * rnd(g),
      bend: 0,
    };
  // over her head: Enzo's. Not while the gap is open: that one is for her
  if (R.mate && q.kind === 'plain' && rnd(g) < 0.4 && r.split < SPLIT)
    q.z = 7.3;
  // the Champion leans over the side he has left open, and his comet bends the way he leans. Once in a while he does it the other way round
  r.lean = 0;
  if (
    has(g, 'spin') &&
    q.kind === 'plain' &&
    shows(g) &&
    // hers was a wild one: his comes back flat and quick, and there is nothing to lean into
    !['dig', 'flub'].includes(g.b.f?.kind ?? '')
  ) {
    const out = g.heat > 4 && !g.gift && !read(g) && rnd(g) < 0.13,
      // mostly over the side he will have left open: hitting away from him is no way round reading the lean
      // (hers was down the middle: then over the side his own goes to)
      hers = g.b.f?.x1 ?? 0,
      to = (Math.abs(hers) < 1.2 ? sgn(q.x) || 1 : sgn(-hers)) as -1 | 1,
      l = (
        out ? sgn(q.x) || 1 : swap(g, rnd(g) < 0.86 ? to : (-to as -1 | 1))
      ) as -1 | 1;
    // the same side a third time would be the answer: then he stands straight for once
    r.lean = !out && g.rep >= 1 && l === -to && rnd(g) < 0.75 ? 0 : l;
    if (!r.lean) q.bend = 0;
    else if (out) {
      // one a point, and none for somebody who only waits for it
      g.gift = true;
      q.x = l * 3.5;
      q.bend = l * 2.5;
    } else {
      q.bend = l * (1.5 + 0.7 * rnd(g));
      q.x = clamp(
        q.x,
        -W + 0.4 - Math.min(0, q.bend),
        W - 0.4 - Math.max(0, q.bend),
      );
    }
  }
  r.plan = q;
  if (r.lean) ev(g, 'tell', { trick: 'spin', x: -r.lean });
}
/** a slab works loose, short or deep, and stays loose until it is hit */
function dent(g: Game) {
  // now and then in the middle: not often enough for somebody who only ever hits there
  const k = rnd(g),
    x = (k < 0.16 ? 0 : k < 0.58 ? -1 : 1) as Aim['x'],
    // never deep in the middle: he would hide it
    t = aimSpot({ x, z: !x || rnd(g) < 0.5 ? 1 : -1 });
  g.dents = [{ x: t.x, z: t.z, r: 0.85, side: 1, t: 0 }];
  ev(g, 'dent', { x: t.x, z: t.z });
  ev(g, 'tell', { trick: 'dents', x: t.x, z: t.z });
}
/** what the call makes him leave open, whatever he had in mind. It is settled here and holds until she has hit the comet he shows
 *  it with; and even the same shot a third time running opens him then */
function promise(g: Game): Aim {
  const r = g.r,
    f = g.b.f,
    some = () => (rnd(g) < 0.5 ? -1 : 1) as -1 | 1;
  g.rep = 0;
  if (has(g, 'flop')) {
    r.wary = 0;
    return { x: 0, z: 1 };
  }
  if (has(g, 'dents')) {
    if (!g.dents.length) dent(g);
    return zone(g.dents[0].x, g.dents[0].z);
  }
  if (has(g, 'gap')) {
    r.split = 1;
    return { x: 0, z: 0 };
  }
  if (has(g, 'spin')) {
    const l = r.lean || some(),
      q = r.plan;
    r.lean = l;
    if (f?.by === 0 && q?.kind !== 'heavy') {
      const bend = l * 1.6;
      r.plan = {
        kind: 'plain',
        x: clamp(q?.x ?? 0, bend < 0 ? -2.9 : -4.5, bend > 0 ? 2.9 : 4.5),
        z: q && q.kind === 'plain' ? q.z : 5,
        bend,
      };
    }
    return { x: -l as Aim['x'], z: 0 };
  }
  // she is slow to come up and to go back: so she stands at one end of her side, and the other is open
  if (has(g, 'hole'))
    return {
      x: (sgn(-(f?.by === 0 ? f.x1 : r.x)) || some()) as Aim['x'],
      z: (f?.by === 0 ? f.z1 : r.z) > -4.7 ? -1 : 1,
    };
  // he is on this side as he hits it, so he need not cross over first; Halley runs away from where she is
  const here = sgn(f?.by === 0 ? f.x1 : r.x) || some();
  return { x: (has(g, 'orbit') ? here : -here) as Aim['x'], z: 0 };
}
/** SHOW ME! With his next one he gives himself away for certain: that one, and only that one. What comes back is '' if he does,
 *  or else why there is nothing to be seen: then the call is not used up */
export function reveal(g: Game): string {
  const r = g.r,
    f = g.b.f;
  if (has(g, 'backhand')) return 'never';
  if (r.out || (r.st !== 'run' && r.st !== 'hit') || f?.trick || f?.burst)
    return 'falls';
  g.call = 1;
  g.stats.calls++;
  g.sign = promise(g);
  return '';
}
/** the same shot a third time running: anybody after the first match sees it coming, and hits it back harder each time */
export const read = (g: Game) => (g.who > 0 || g.year > 1) && g.rep >= 2;
/** the comet leaves our bat: he sees it, and his habit answers */
export function seen(g: Game) {
  const r = g.r,
    R = rivalOf(g),
    f = g.b.f!,
    side = sgn(Math.abs(f.x1) < 1.2 ? 0 : f.x1);
  // what the call has shown her she has had her go at. If he was on the floor in between he still owes it
  const asked = g.call === 2;
  if (asked) g.call = 3;
  g.sign = null;
  // a dive in between does not make it a new idea
  if (f.kind === 'plain') {
    // where only the side counts, short or deep is no news either
    g.rep =
      side === g.aimed[0] &&
      (f.az === g.aimed[1] ||
        has(g, 'spin') ||
        has(g, 'dark') ||
        has(g, 'orbit'))
        ? g.rep + 1
        : 0;
    g.aimed = [side, f.az];
  }
  const up = r.st === 'run' && !f.high && !read(g);
  r.react = R.react * (f.kind === 'smash' ? 0.6 : 1) + 0.3 * tired(g);
  r.far = hyp(f.x1 - r.x, f.z1 - r.z);
  let covered = read(g);
  const undo = (type: string, st: Foe['st'], more = 0) => {
      f.trick = true;
      r.react += more;
      r.st = st;
      r.t = 0;
      ev(g, type);
    },
    turn = R.turn ?? 0.5;
  if (has(g, 'guess') && up && r.guess && Math.abs(r.x) > 0.8) {
    if (side === -r.guess) undo('tangle', 'tangle', turn);
    else if (side === r.guess) covered = true;
  }
  if (has(g, 'orbit') && r.sweep)
    r.knows = side ? ((side === -r.stood ? 1 : -1) as -1 | 1) : 0;
  if (has(g, 'orbit') && up && r.sweep) {
    if (side === -r.sweep) undo('tangle', 'tangle', turn);
    else if (side === r.sweep) covered = true;
  }
  if (has(g, 'spin') && up && r.lean) {
    if (side === -r.lean) undo('topple', 'topple');
    else if (side === r.lean) covered = true;
  }
  if (has(g, 'dark') && up && r.ghost) {
    if (side === -r.ghost) undo('dazzle', 'dazzle', turn);
    else if (side === r.ghost) covered = true;
  }
  if (
    has(g, 'hole') &&
    up &&
    (asked || shows(g)) &&
    // a short one draws her to the net, and the deep one after it is far behind her
    Math.abs(f.z1 - r.z) > FAR_BACK &&
    f.kind !== 'serve'
  )
    undo('beach', 'tangle', 0.2);
  if (has(g, 'flop') && gated(g) && up && f.az > 0 && r.wary <= 0)
    f.trick = true;
  if (has(g, 'gap') && f.kind !== 'mate') {
    const last = sgn(g.xs[g.xs.length - 1] ?? 0);
    if (!side && r.split >= SPLIT && up) f.trick = true;
    else if (side && last && side !== last && shows(g)) {
      r.split = 1;
      ev(g, 'split');
      ev(g, 'tell', { trick: 'gap', x: 0 });
    }
  }
  // who has lost to him before finds him clumsier: now and then he slips on any shot that sends him running
  if (
    gated(g) &&
    up &&
    !f.trick &&
    !covered &&
    side &&
    r.far > 2 &&
    f.kind !== 'serve' &&
    rnd(g) < HELP.slip * g.ease
  ) {
    f.trick = true;
    r.react += 0.3;
    r.st = 'tangle';
    r.t = 0;
    g.open++;
    ev(g, 'slip');
  }
  if (f.kind !== 'mate') g.xs.push(side);
  g.zs.push(f.az);
  r.wary = Math.max(0, r.wary - 1);
  const lean = r.st === 'topple' ? r.lean : 0;
  r.ghost = 0;
  r.sweep = 0;
  plan(g);
  if (lean) r.lean = lean;
  if (g.call === 1 && r.st === 'run' && !f.trick) g.sign = promise(g);
  // he is there already, and he makes you pay for it
  if (
    (covered || (g.who > 0 && read(g))) &&
    r.st === 'run' &&
    r.plan &&
    g.call !== 1 &&
    (read(g) || g.ease < 1) &&
    !['heavy', 'backhand'].includes(r.plan.kind) &&
    g.heat > 2
  )
    r.plan = { kind: 'puff', x: (sgn(-g.p.x) || 1) * W * 0.8, z: 6, bend: 0 };
}

// ---- hits ----
export function playerHit(g: Game, q: number) {
  const p = g.p,
    b = g.b,
    f = b.f!,
    drive = p.smash && !f.high && !!g.kit.pan && !g.drove && q > 0 && p.late,
    flub = p.smash && !f.high && !(g.kit.pan && p.late);
  g.hits++;
  g.stats.hits++;
  // nobody hurries her straight after a dive. Unless diving is all she does
  g.rest = g.wild < 2 && (p.st === 'dive' || p.st === 'lie' || q === 0);
  if (q === 2) g.stats.gold++;
  if (q === 0) g.wild += 0.6;
  if (p.smash) {
    if (flub) {
      g.stats.flub++;
      g.wild++;
    } else if (drive) {
      g.stats.drive++;
      g.drove = true;
    } else if (f.high) g.stats.smash++;
  }
  const back = f.kind === 'heavy' || f.kind === 'backhand',
    braced = back && p.brace,
    // whoever has thrown herself at a heavy one has stopped it, and no more than that
    low = f.kind === 'heavy' && (p.st === 'dive' || p.st === 'lie');
  if (braced) g.stats.brace++;
  b.hold = {
    who: 0,
    t: 0,
    d: back
      ? braced
        ? f.kind === 'backhand'
          ? 0.85
          : 0.5
        : 0.55
      : holdTime(g.heat) * (p.smash ? 0.8 : 1),
    q,
    how: 'clean',
    crush:
      back && !braced && !low && (f.kind === 'backhand' || g.who >= LAST - 1),
    sm: p.smash && (f.high || flub),
    brace: braced,
    high: f.high,
    from: f.kind,
    drive,
    trick: false,
  };
  b.f = null;
  p.st = 'hit';
  p.t = 0;
  ev(g, 'touch', {
    who: 0,
    q,
    sm: p.smash && !flub,
    hits: g.hits,
    kind: f.kind,
    how: back
      ? braced
        ? 'brace'
        : 'heavy'
      : flub
        ? 'flub'
        : drive
          ? 'drive'
          : '',
  });
}
/** the arrow that aimed is still down: it has done its work, and does not walk her away as well */
export const hush = (g: Game, inp: Input) => {
  for (const k of ['l', 'r', 'u', 'd'] as const) g.p.mute[k] = inp[k];
};
export function playerLaunch(g: Game, inp: Input) {
  const p = g.p,
    b = g.b,
    h = b.hold!,
    t = shot(g, inp),
    { a, weak, flub, sm, gold } = t,
    w = weakAim(g);
  if (!weak && !flub && a.x === w.x && (a.z === w.z || !w.z)) g.stats.weak++;
  heatUp(g, 1 + (sm ? 1 : 0) + (gold ? 0.5 : 0) + (h.brace ? 1.5 : 0));
  let T = flightTime(g.heat, ours(g));
  p.smash = p.brace = false;
  p.st = weak && h.q === 0 ? 'lie' : flub || weak ? 'stun' : 'run';
  p.t = weak && h.q === 0 ? DIVE.lie : 0;
  p.air = sm ? 0.3 : 0;
  p.set = false;
  hush(g, inp);
  p.kz = 1.6 + g.heat * 0.35;
  b.y = Math.max(b.y, sm ? 2.6 : 0.7);
  const jx = (rnd(g) - 0.5) * 0.4,
    jz = (rnd(g) - 0.5) * 0.4,
    sink = !sm && sinks(g, a, t.x);
  if (weak || flub)
    fly(
      g,
      0,
      flub ? 'flub' : 'dig',
      (rnd(g) - 0.5) * 3,
      -4.6 + jz,
      T * 1.3 + 0.1,
      4.2,
      { high: true },
    );
  else if (sm && gold && g.heat >= SKY) {
    fly(g, 0, 'smash', t.x, -30, 1.2, 9, { gold: true });
    g.b.f!.y1 = 34;
    ev(g, 'hit', { who: 0, q: h.q, sm, a, hits: g.hits, kind: 'smash' });
    point(g, 1, g.r.x, g.r.z, 'sky');
    return;
  } else
    fly(
      g,
      0,
      sm ? 'smash' : 'plain',
      t.x + jx,
      t.z + jz,
      (T *= sm
        ? g.kit.hammer
          ? 0.46
          : 0.52
        : h.brace
          ? 0.62
          : h.drive
            ? 0.72
            : 1),
      sm ? 0.25 : h.drive ? 0.9 * T : a.z > 0 ? 2.6 * T : arc(T),
      { gold, sink, ax: a.x, az: a.z, drive: h.drive },
    );
  if (h.from === 'backhand') g.backs++;
  ev(g, 'hit', {
    who: 0,
    q: h.q,
    sm,
    a,
    hits: g.hits,
    kind: g.b.f!.kind,
    gold,
    how: h.brace ? 'brace' : '',
  });
  seen(g);
  // a burst is earned: not off the same shot again, nor out of a point spent on her belly
  if (
    g.heat >= BURST &&
    !g.wind &&
    !read(g) &&
    g.wild < 2 &&
    (beaten(g) || !gated(g))
  )
    g.b.f!.burst = true;
}
/** how near the comet is to bursting, as she is about to hit it. 2: this hit bursts it on his side. 1: so hot that it goes off
 *  if she misses it. As long as she can still hit it, it never does. 0: neither */
export function limit(g: Game): 0 | 1 | 2 {
  if (g.state !== 'rally' || g.wind || g.stage > 2 || lesson(g)) return 0;
  const hers = g.heat + warms(g);
  if (hers >= BURST && !read(g) && g.wild < 2 && (beaten(g) || !gated(g)))
    return 2;
  return hers >= BURST ? 1 : 0;
}
/** Enzo's: over her head when they play together, or the one she could not get to when she has hired him */
export function enzoHit(g: Game, save: boolean) {
  const e = g.e,
    f = g.b.f!;
  e.t = 0;
  e.x = f.x1;
  e.z = f.z1;
  g.hits++;
  if (save) {
    e.saves--;
    g.stats.saves++;
  }
  heatUp(g, 1);
  // what they have left open is played into. Otherwise his go where hers went last: it is for her to pull them apart
  const last = sgn(g.xs[g.xs.length - 1] ?? 0),
    s = save || g.r.split >= SPLIT ? 0 : last || (rnd(g) < 0.5 ? -1 : 1),
    T = flightTime(g.heat, ours(g)) * (save ? 1.25 : 1.05);
  fly(
    g,
    0,
    'mate',
    s * 3.1 + (rnd(g) - 0.5) * 0.4,
    save ? -6.4 : -5.4,
    T,
    save ? 4.4 : arc(T) + 0.4,
    { ax: s },
  );
  g.p.smash = g.p.brace = false;
  ev(g, 'enzo', { x: f.x1, z: f.z1, how: save ? 'save' : 'mate' });
  ev(g, 'hit', { who: 0, q: 1, hits: g.hits, kind: 'mate' });
  seen(g);
}
export function rivalTouch(g: Game, how: Touch, saved = false) {
  const b = g.b,
    r = g.r,
    R = rivalOf(g),
    f = b.f!,
    grit =
      R.grit +
      2.2 * deep(g) -
      HELP.grit * g.ease -
      (g.kit.furnace ? 2 : 0) -
      caught(g) * HELP.give;
  g.hits++;
  // too hot to hold: the hotter it is and the further he had to run, the likelier
  const over =
      how === 'mate'
        ? 0
        : Math.max(0, g.heat - grit) * 0.17 * clamp(r.far / 3 - 0.3, 0, 1.2) +
          (f.kind === 'smash' && g.heat > grit - 2 ? 0.12 : 0),
    crush =
      !saved &&
      g.stage < 3 &&
      f.kind !== 'dig' &&
      f.kind !== 'flub' &&
      !read(g) &&
      (f.trick || beaten(g) || !gated(g)) &&
      rnd(g) < over;
  if (how !== 'clean' && r.plan?.kind !== 'backhand') r.plan = null;
  r.spent = false;
  b.hold = {
    who: 1,
    t: 0,
    d: crush
      ? 0.95
      : Math.max(
          // the pan drives him back a good way before he gets it off his bat
          f.drive && how === 'clean' && !saved ? 0.4 : 0,
          holdTime(g.heat) * (how === 'flop' ? 0.6 : 1.15),
        ),
    q: 1,
    how,
    crush,
    sm: f.kind === 'smash',
    brace: f.kind === 'plain' && f.gold,
    high: f.high,
    from: f.kind,
    drive: !!f.drive,
    trick: f.trick,
  };
  if (f.kind === 'smash') g.rest = true;
  b.f = null;
  r.st = how === 'clean' ? 'hit' : 'down';
  r.t = how === 'clean' ? 0 : 9;
  ev(g, 'touch', {
    who: 1,
    how,
    hits: g.hits,
    kind: r.plan?.kind === 'puff' ? 'puff' : 'plain',
  });
  if (crush) ev(g, 'strain', { d: 0.95 });
}
/** how he stands while the comet is on its way to us: this is where his habit can be seen */
export function waits(g: Game, T: number) {
  const r = g.r;
  r.ghost = r.sweep = 0;
  // at match point there is nothing to read in the way she runs: only the backhand counts, and nothing on her floor says otherwise
  if (has(g, 'backhand')) return;
  const call = g.call === 1;
  if (!call && (!shows(g) || (gated(g) && T < SEE))) return;
  if (call) {
    g.call = 2;
    g.sign ??= promise(g);
    // the one she played meanwhile may have shut it again
    if (has(g, 'gap')) r.split = 1;
  }
  if (has(g, 'dents') && !g.dents.length) dent(g);
  if (has(g, 'dark') && !has(g, 'orbit')) {
    if (rnd(g) < 0.85 || call) {
      r.ghost = call ? (-g.sign!.x as -1 | 1) : swap(g, rnd(g) < 0.5 ? -1 : 1);
      ev(g, 'ghost', { x: -r.ghost * GHOST });
      ev(g, 'tell', { trick: 'dark', x: -r.ghost * GHOST });
    }
  }
  if (has(g, 'guess')) ev(g, 'tell', { trick: 'guess', x: r.x });
  // Halley swings out to one side and then sweeps across. Where she is when Dora has to choose says nothing about which way she runs
  // Now and then she stays where she is, and there is nothing to read
  if (has(g, 'orbit') && (rnd(g) < (g.show ? 0.85 : 0.62) || call)) {
    r.sweep = call
      ? (-g.sign!.x as -1 | 1)
      : swap(g, (-sgn(r.x) || (rnd(g) < 0.5 ? -1 : 1)) as -1 | 1);
    r.back = true;
    // whoever always hits away from her, or always at her, was right once. She sees to it that it is wrong the next time
    r.goal = r.sweep * (rnd(g) < 0.5 - 0.46 * r.knows ? 1.3 : -1.1);
    ev(g, 'sweep', { x: r.sweep });
    ev(g, 'tell', { trick: 'orbit', x: -r.sweep });
  }
}
export function rivalLaunch(g: Game) {
  const b = g.b,
    r = g.r,
    R = rivalOf(g),
    h = b.hold!,
    p = g.p;
  heatUp(g, 1);
  // caught at the one, he goes over to the other
  if (g.flip && g.pool.length > 1 && g.stage < 3) {
    g.flip = false;
    g.trick = g.pool[(g.pool.indexOf(g.trick!) + 1) % g.pool.length];
    g.dents = [];
    Object.assign(r, { split: 0, guess: 0, ghost: 0, sweep: 0 });
    if (r.st !== 'topple') r.lean = 0;
    g.sign = null;
    ev(g, 'trick', { trick: g.trick });
  }
  b.y = Math.max(b.y, 0.7);
  const high = (how: string) => {
    const x =
        how === 'save' || r.out
          ? clamp(p.x + (rnd(g) - 0.5) * 2, -3.4, 3.4)
          : (rnd(g) - 0.5) * 3.4,
      z = how === 'save' || r.out ? clamp(p.z, 4.2, 6) : 4.3 + rnd(g) * 1.3;
    g.stats.high++;
    if (g.stats.firstHigh < 0) g.stats.firstHigh = g.real;
    fly(g, 1, 'lob', x, z, R.lob * (g.heat > 9 && !r.out ? 0.9 : 1), 5.0, {
      high: true,
      dark: false,
    });
    ev(g, 'high', { how, x, z });
    ev(g, 'hit', { who: 1, high: true, hits: g.hits, kind: 'lob' });
  };
  if (h.how !== 'clean') {
    r.st = 'down';
    r.t = R.down * (h.how === 'flop' ? 1 - 0.3 * deep(g) : 0.6);
    if (h.how === 'flop') {
      // flat on his belly until her answer is down
      if (has(g, 'flop')) r.t = R.lob + 0.95;
      r.wary = 3;
      g.flops++;
    }
    // caught by his own habit: he is out of it until her next one has come down
    r.out = gated(g) || h.trick;
    r.lean = 0;
    high(h.how);
    return;
  }
  // a last-ditch save is the last thing he has in him: slow, high and near her, and he stays down for as long as a smash takes
  if (r.plan?.kind === 'save') {
    r.st = 'down';
    r.t = R.lob + 0.75;
    r.spent = r.out = true;
    high('save');
    return;
  }
  r.st = 'run';
  const P = (r.plan ?? { kind: 'plain', x: 0, z: 5, bend: 0 }) as Plan & {
      kind: Exclude<Plan['kind'], 'save'>;
    },
    dug = h.sm && P.kind !== 'heavy',
    loose = dug || (h.high && (h.from === 'dig' || h.from === 'flub')); // a smash he gets a clean paw to comes back flat
  if (P.kind === 'backhand') {
    g.heat = Math.max(g.heat, 12 + g.backs * 2);
    b.r = radius(g.heat);
    if (g.backs >= (g.show > 1 ? 2 : 3)) {
      b.vis = true;
      point(g, 1, r.x, r.z, 'home');
      return;
    }
    fly(g, 1, 'backhand', P.x, P.z, 1.25 - g.backs * 0.1, 0.7);
    ev(g, 'hit', { who: 1, hits: g.hits, kind: 'backhand' });
    return;
  }
  // the first match gives one away if none has come yet: the big swell goes wrong, and up it goes
  if (
    g.who === 0 &&
    g.year < 2 &&
    g.stats.high === 0 &&
    g.hits >= 10 &&
    P.kind !== 'drop'
  ) {
    r.st = 'down';
    r.t = 0.9;
    ev(g, 'oops');
    high('oops');
    return;
  }
  let { x, z } = P,
    T =
      flightTime(g.heat, paceOf(g)) *
      (P.kind === 'puff'
        ? 0.84 - (read(g) ? 0.06 * Math.min(5, g.rep - 1) : 0)
        : loose && g.who < 2 && g.year < 2
          ? // the first match: nothing comes back quicker than it went over. The second: hardly
            g.who
            ? 0.85
            : 1.05
          : h.from === 'flub' && g.who > 0
            ? 0.52 - 0.05 * Math.min(4, g.wild)
            : dug
              ? 0.78
              : loose
                ? (h.from === 'dig' ? 0.74 : 0.62) -
                  (g.who > 0 ? 0.05 * clamp(g.wild - 1, 0, 4) : 0)
                : h.drive
                  ? 1.4
                  : h.brace
                    ? 1.06
                    : 1) *
      (shows(g) && gated(g)
        ? 1 +
          HELP.look * Math.min(2, g.show + (g.called || g.call === 1 ? 1 : 0))
        : 1),
    kind: Kind = loose ? 'counter' : P.kind;
  if (loose) {
    x = (sgn(-p.x) || 1) * W * 0.82;
    z = 6.2;
  }
  // he shows it to her, not to Enzo
  if (R.mate && g.call === 1) z = Math.min(z, 6);
  // the very first one of the match with Enzo is hers, and comes down well away from his corner
  if (R.mate && !g.points.length && g.hits <= 2 && !loose) {
    x = clamp(x, -1.8, 1.8);
    z = Math.min(z, 5.4);
  }
  if (P.kind === 'puff') heatUp(g, 1);
  // the first one she learns to hold hangs long enough to be read
  const learn =
    kind === 'heavy' && g.who === 2 && g.year < 2 && g.teach > 0 && !loose;
  if (kind === 'heavy') T = Math.max(T * 1.12, learn ? 1.5 : 1.15);
  // straight after a dive, or a smash that came back, there is time to get up and run. And nobody dives for one as hot as this
  const legs = (g.rest && h.from !== 'flub') || g.heat >= BURST || g.call === 1;
  g.rest = false;
  if (learn) g.teach = 0;
  const over = g.heat >= BURST ? g.hot++ : 0;
  if (legs)
    T =
      over > 1
        ? T * Math.max(0.3, 1 + 0.25 * g.show - 0.27 * over)
        : Math.max(T, g.heat >= BURST ? 0.8 : 0.95);
  if (gated(g) && ((shows(g) && kind === 'plain') || g.call === 1))
    T = Math.max(T, SEE);
  const mate = !!R.mate && z > 6.7 && !loose;
  // every ball can be reached from where she stands by somebody who sees it late, until it gets really hot
  if (!mate) {
    const wild = Math.abs(x + P.bend) > W + 0.2,
      tx = x + (loose ? 0 : P.bend),
      need = hyp(tx - p.x, z - p.z),
      can =
        Math.max(
          0.8,
          (T -
            (loose
              ? 0.2
              : R.grace +
                HELP.grace * g.ease -
                (easy(g)
                  ? 0.05 * clamp(g.score[0] - g.score[1] - 1, 0, 3)
                  : 0))) *
            7.2,
        ) *
          R.fair *
          (1 + YEAR.wide * years(g)) *
          (1 +
            Math.max(0, g.heat - HARD) * 0.09 +
            (read(g)
              ? 0.12 * Math.min(5, g.rep - 1)
              : loose && !dug && g.who > 0
                ? (h.from === 'flub' ? 0.3 : 0) +
                  0.3 * Math.max(0, h.from === 'flub' ? g.wild : g.wild - 1)
                : 0)) +
        RING * 0.8 +
        (kind === 'drop' ? 1.1 : 0);
    if (!wild && need > can) {
      const k = can / need;
      x = p.x + (tx - p.x) * k - (loose ? 0 : P.bend);
      z = p.z + (z - p.z) * k;
    }
  }
  const bend = loose || kind !== 'plain' ? 0 : P.bend;
  let far = false,
    teach = false;
  const wildX = Math.abs(x + bend) > W + 0.25;
  if (!mate && !wildX) {
    // after an honest dive there is time to get up and look. Swinging at everything is another matter
    if (kind === 'counter' && g.wild < 2) T = Math.max(T, 0.72);
    // she may still be getting up
    const up =
        p.st === 'lie'
          ? Math.max(0, DIVE.lie + DIVE.up - p.t)
          : p.st === 'stun'
            ? Math.max(0, 0.34 - p.t)
            : 0,
      on = (t: number, late = START) =>
        Math.max(0, t - late - up) * speedOf(g) + RING,
      pull = (m: number) => {
        const d = hyp(x + bend - p.x, z - p.z);
        if (d <= m) return;
        x = p.x + ((x + bend - p.x) * m) / d - bend;
        z = p.z + ((z - p.z) * m) / d;
      },
      d = () => hyp(x + bend - p.x, z - p.z),
      // the time he leaves her to start running in. Straight after a dive nobody is hurried
      slow =
        legs || !gated(g)
          ? START_SLOW - 0.1 * over
          : (R.start ?? START_SLOW) + HELP.start * (g.show + g.ease);
    // half of those that somebody slow would not run to are given time, and are a dive
    const reach = !legs && rnd(g) < DIVES ? START_SLOW : slow;
    // the second match, once: here is one that no legs get to
    if (
      g.teach > 0 &&
      !legs &&
      g.who === 1 &&
      g.points.length > 0 &&
      g.hits > 3 &&
      kind === 'plain' &&
      !loose
    ) {
      g.teach--;
      teach = far = true;
      x = (sgn(-p.x) || 1) * (W - 0.7);
      z = p.z > 5 ? 3.4 : 6.2;
      T = 1.05;
    } else if (d() > on(T, reach)) {
      // out of reach for legs. Either a dive gets there, with time to see that and to press; or it comes down nearer
      if (
        (kind === 'plain' ||
          kind === 'puff' ||
          kind === 'drop' ||
          (kind === 'counter' && g.wild < 2)) &&
        !legs &&
        !has(g, 'dark')
      ) {
        T = Math.max(T, DIVE_T + up);
        // somebody quick may still run for it: then the ring turns white again on the way
        far = d() > on(T, reach);
        if (far)
          pull(Math.max(0, T - 0.64 - up) * DIVE.rush + DIVE.far + RING + 0.2);
      } else if (g.wild > 1 && !legs ? d() > on(T) : over < 2)
        pull(
          on(T, g.wild > 1 && !legs ? START : slow) +
            (kind === 'heavy' || has(g, 'dark') ? -0.3 : 0),
        );
    }
  }
  const x1 = x + bend;
  if (kind === 'plain' && P.kind === 'drop') kind = 'drop';
  fly(
    g,
    1,
    kind,
    x1,
    z,
    T,
    kind === 'puff'
      ? 0.5
      : kind === 'drop'
        ? 2.6 * T
        : kind === 'counter'
          ? 0.2
          : arc(T),
    {
      bend,
      mate,
      dark: has(g, 'dark') && kind !== 'counter',
      out: wildX,
      far,
      teach: teach || learn,
      // too hot: it goes off where it comes down. As long as she can hit it, it does not
      burst: g.heat >= BURST && !g.wind,
    },
  );
  // and from here on he hides nothing: a point as hot as this can always be won
  if (g.heat >= BURST - 2) g.called = true;
  if (far) ev(g, 'far', { how: teach ? 'teach' : '' });
  p.smash = p.brace = false;
  waits(g, T);
  ev(g, 'hit', { who: 1, hits: g.hits, kind, sm: loose });
}
