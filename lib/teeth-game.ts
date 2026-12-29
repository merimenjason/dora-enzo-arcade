// The Road Has Teeth: the rules. Sixty fixed ticks a second, seeded, no DOM. The car is driven in road coordinates: how far
// along (S), how far across (d), which way it points against the road (psi). Whatever the serpent does with her body, it
// moves the picture and never the answer to a key; tests/teeth-steer.mjs measures that against Kumori Pass's own car.
import { DT, makeCar, slipAngle, stepCar, type Car } from './teeth-car.js';
import { CAST, MAIN, PARTS, RACES } from './teeth-world.js';
import {
  HALF,
  LIP,
  PI,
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
  type Spot,
} from './teeth-road.js';
import { makeRivals, rivals } from './teeth-rivals.js';
import { chase, finish, leap } from './teeth-end.js';
import {
  SLIDE,
  TOW,
  RING,
  SPRING,
  LAMPS,
  SIDEWAYS,
  SPEC,
  level,
  ev,
  push,
  ripple,
  near,
  type Input,
  type Fit,
  type Game,
} from './teeth-state.js';
export { TICK } from './teeth-road.js';
export * from './teeth-state.js';
export * from './teeth-save.js';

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
    wind: 0,
    sprung: -1,
    pit: 0,
    hop: null,
    rearing: !t.tags.loop,
    rearT: 0,
    woken: false,
    seen: {},
    run: 0,
    runT: 9,
    lamps: 0,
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
      springs: 0,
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
/** Hang rings where a car flies that has been sprung off the crest. */
function rings(b: Body) {
  const { t } = b;
  t.crests.forEach((c, of) => {
    let h = 0,
      vh = 0,
      s = c - 60,
      up = 0,
      gap = 0;
    const v = 86;
    let sprung = false;
    for (let i = 0; i < 400 && s < t.len - 80; i++) {
      const a = -40 - lerpAt(b.kn, s) * v * v - max(0, h - 2.5) * 9;
      if (!sprung && s >= c - 12) {
        sprung = true;
        vh = max(vh, 0) + SPRING.up;
      }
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
          if (t.rings.filter((e) => e.of === of).length < 3) t.rings.push({ s, d: 0, h: h + 0.8, hit: 0, of });
        }
      }
      s += v * DT;
    }
  });
}
/** The part of her body the rules need: from the car to a little way ahead. Behind it nothing moves but the humps. */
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
/** Off the lip. Still holding Space, the car goes sideways in the air as soon as there is a bend to land in. */
function spring(g: Game, crest: number, clean: boolean) {
  g.sprung = crest;
  g.wind = 0;
  g.want = false;
  g.vh = max(g.vh, 0) + SPRING.up;
  g.h = max(g.h, 0.3);
  g.air = 0;
  g.squash = 0.8;
  g.stats.springs++;
  push(g, clean ? SPRING.cleanSecs : SPRING.secs, clean ? SPRING.cleanKick : SPRING.kick, clean ? 3 : 2, true);
  g.heat = min(1, g.heat + 0.02);
  ripple(g, 3);
  ev(g, { type: 'spring', clean });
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
    c.u += 15 * TICK;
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
  // ---- Space on a crest: she springs you off it. Pressed early it waits for the lip, as long as you hold on
  const crest = t.crests.findIndex((q) => g.S > q - SPRING.from && g.S < q + SPRING.to);
  if (crest >= 0 && !g.drift && !spinning && !g.hop && g.h < 2.2 && g.sprung !== crest) {
    if (inp.press) g.wind = t.crests[crest] - g.S < SPRING.clean ? 2 : 1;
    if (!inp.held) g.wind = 0;
    if (g.wind && t.crests[crest] - g.S < 12) spring(g, crest, g.wind > 1);
    else if (g.wind) inp = { ...inp, press: false, held: false };
  } else g.wind = 0;
  if (inp.held && g.air > 0.4 && g.sprung >= 0 && abs(t.crests[g.sprung] - g.S) < 160) g.want = true; // still holding, well up: go sideways
  // ---- Space: one key, one slide
  if (inp.held && !g.drift && !spinning && g.rel > 0.12 && (inp.press || g.want)) {
    // up in the air the arrows are still lining the car up, so there the next bend decides
    let dir = g.h > 1 ? 0 : sign(inp.x);
    if (!dir) {
      let a = 0;
      for (let q = 0; q < (g.h > 1 ? 190 : 60); q += 6) a += kAt(t, g.S + q);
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
  // (in the air a slide turns the nose for the landing and hardly moves the car)
  g.d += (((c.u * sn + c.v * cs) * DT * g.lam) / 1.95) * (g.drift && g.h > 1 ? 0.4 : 1);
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
    const rub = g.walled || (spurs && wall) ? (spurs && g.walled ? 1.0002 : 1) : exp(-DT * (0.17 + pen * 0.42) * [1, 0.6, 0.45][spurs]);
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
    push(g, SIDEWAYS.secs, SIDEWAYS.kick, 2, true);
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
      push(g, n > 2 ? 2 : level(g, 'nose') ? 1.6 : 1.1, n > 2 ? 7 : level(g, 'nose') ? 6 : 4, n, true);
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
  if (g.runT > 1.1) {
    g.run = 0;
    g.lamps = 0;
  }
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
      // down in the dark the coins hang under her lamps: a run of them lights up, and she carries you along
      if (t.wet[nodeAt(t, q.s)] && ++g.lamps >= LAMPS.run) {
        g.lamps = 0;
        push(g, LAMPS.secs, LAMPS.kick, 1, true);
        ev(g, { type: 'boost', why: 'lamps' });
      }
    }
  }
  for (const q of t.rings)
    if (
      !q.hit &&
      abs(q.s - g.S) < 2.2 &&
      abs(q.h - g.h) < (level(g, 'fan') ? 6 : 3.8) &&
      abs(q.d - g.d) < RING.wide * (level(g, 'fan') ? 1.35 : 1)
    ) {
      q.hit = g.time + 0.001;
      g.stats.rings++;
      g.coins += 2;
      g.heat = min(1, g.heat + 0.012);
      const f = level(g, 'fan');
      push(g, RING.secs + 0.35 * f, RING.kick + 0.8 * f, 1, true);
      ev(g, { type: 'ring', q, n: g.stats.rings });
      ev(g, { type: 'boost', why: 'ring' });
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

export { CAST, PARTS, RACES, MAIN };
