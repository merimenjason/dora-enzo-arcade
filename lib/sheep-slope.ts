// Definitely Not Sheep: the avalanche slope. The mountain has a clock of its own: birds go up, it rumbles, and then the white comes down,
// over everything that does not brace itself, lie flat or fly. Between two bursts one climbs as long as one likes. And here the two part:
// the bull stands behind a rock and holds, Enzo blows, and Dora runs out alone over a crust that would carry nobody else.
import { BULL, SNAKE, clamp } from './sheep-beast.js';
import { across, inRift, inRock, keep, level, onSlope, type Spot } from './sheep-field.js';
import { CARRY, HERD, NONE, RUN, SHUT, TICK, freed, openDoor, openGate, pour, wrap, type Game, type Input } from './sheep-game.js';
import { pay, takes } from './sheep-road.js';
import { scare } from './sheep-wolves.js';

const { hypot, atan2, cos, sin, max, min, abs, exp, floor, PI } = Math;
export interface SlopeDef {
  /** below this line nothing comes: the snow runs out before it */ base: number;
  /** above this one the greatest burst of all waits */ top: number;
  /** where a bull braces itself; the rock stands north of it */ holds: Spot[];
  /** where one lands who was caught: besides those, and the start */ falls: Spot[];
  /** what only Dora can pull, and the door it opens */ levers: (Spot & { door: number })[];
  /** a sledge that is stuck: whose sheep it carries (a flock), and where it slides to */ sledges: (Spot & { flock: number; to: Spot })[];
  /** which flocks are lambs, one by one on the crust */ lambs: number[];
  /** how near one has to come before a crack tears open */ tear: number[];
  /** wolves on skis: where each of them starts */ skis: number;
  /** a snowman who is none: his pack, and the flock behind him */ man: { pack: number; flock: number };
}
export interface Slope {
  def: SlopeDef;
  /** seconds until the white starts; it counts only once they are on the slope */ T: number;
  /** what has been said of it already: 0 nothing, 1 the birds, 2 the rumble, 3 it is on its way */ told: number;
  /** where its front is; far below = there is none */ z: number;
  /** the front of the one before, still settling, and seconds since */ calm: number;
  /** how many have come down, and whether one has gone over them in a gully yet */ n: number;
  lain: boolean;
  /** its front has gone over them */ over: boolean;
  /** Dora, all by herself: 0 = she is not */ out: number;
  d: { x: number; z: number; vx: number; vz: number; yaw: number };
  /** the lambs behind her */ tail: number[];
  /** where she has been: they go the same way */ been: Float32Array;
  at: number;
  /** how long the bull has stood still at its rock */ still: number;
  /** which rock */ hold: number;
  /** rolling down: seconds, seconds in all, from where to where; only Dora or everybody */ roll: { t: number; T: number; x0: number; z0: number; x1: number; z1: number; dora: boolean } | null;
  pulled: number[];
  slid: number[];
  /** seconds since she got hold of each */ caught: number;
  /** the greatest: seconds since it broke loose, 0 = not yet; and since it has parted */ big: number;
  split: number;
  /** how often it has thrown them back */ thrown: number;
  /** the snowman: seconds since he was found out */ found: number;
  /** wolves on skis: where they are on their way down, and what became of them */ skis: { x: number; z: number; v: number; ph: number; t: number; st: 'wait' | 'go' | 'down' }[];
}
/** seconds of quiet, and how long it announces itself */
export const QUIET = 8.5,
  WARN = 5.5,
  RUMBLE = 3,
  /** how fast the white is */ FAST = 92,
  /** the greatest one: it can be seen for so long before it is here */ WALL = 5.2,
  NONE_Z = 1e4;
export const makeSlope = (d: SlopeDef): Slope => ({
  def: d,
  T: QUIET + WARN,
  told: 0,
  z: NONE_Z,
  calm: 99,
  n: 0,
  lain: false,
  over: true,
  out: 0,
  d: { x: 0, z: 0, vx: 0, vz: 0, yaw: 0 },
  tail: [],
  been: new Float32Array(120 * 2),
  at: 0,
  still: 0,
  hold: -1,
  roll: null,
  pulled: d.levers.map(() => 0),
  slid: d.sledges.map(() => 0),
  caught: 0,
  big: 0,
  split: 0,
  thrown: 0,
  found: 0,
  skis: Array.from({ length: d.skis }, (_, i) => ({ x: 0, z: 0, v: 0, ph: i * 2.1, t: 0, st: 'wait' as const })),
});
/** how near the bull has to stand to its rock */
export const HOLD = 14;
/** the rock one could brace behind from here, -1 = none */
export const holdAt = (g: Game, r = HOLD) => g.slope?.def.holds.findIndex((q) => hypot(q.x - g.p.x, q.z - g.p.z) < r) ?? -1;
/** so far round its middle one is under the belly */
export const belly = (g: Game) => 5 + 4 * (g.b.q?.s ?? 1);
/** it is on its way, or announces itself */
export const warned = (g: Game) => !!g.slope && (g.slope.told > 0 || g.slope.z < NONE_Z) && !g.slope.big;
/** Nothing happens to them if it comes now: a bull that holds on behind a rock, a snake flat in its gully, a bird over it, and everybody
 *  below the line where it runs out */
export function safe(g: Game): '' | 'below' | 'rock' | 'flat' | 'high' {
  const { b, p } = g,
    s = g.slope!;
  if (p.z > s.def.base) return 'below';
  if (g.drop > 0 || (b.on && b.alt > 1.5)) return 'high';
  if (!b.on) return '';
  if (b.kind === BULL && holdAt(g) >= 0) return 'rock';
  if (b.kind === SNAKE && inRock(g.f, p.x, p.z) === 1) return 'flat';
  return '';
}
/** where they come to rest: the nearest place below that they have been past */
const below = (g: Game, z: number): Spot => {
  const { holds, falls } = g.slope!.def;
  let o: Spot = g.place.start;
  for (const q of [...holds, ...falls]) if (q.z > z - 10 && q.z < o.z) o = q;
  return o;
};
/** home they go: hers, and out of her hands */
function release(g: Game, s: Slope, home: boolean) {
  const { a } = g;
  s.tail.forEach((i) => {
    a.y[i] = 0;
    if (home) freed(g, i);
    else {
      a.st[i] = SHUT;
      a.x[i] = a.sx[i];
      a.z[i] = a.sz[i];
    }
  });
  if (home && s.tail.length) g.ev.push({ type: 'home', n: s.tail.length, x: g.p.x, z: g.p.z });
  s.tail = [];
}
/** the white has got them */
function tumble(g: Game, s: Slope, dora: boolean) {
  const { b, p } = g;
  if (dora) {
    // a snowball with two feet; it ends where it is warm
    release(g, s, false);
    const l = hypot(s.d.x - p.x, s.d.z - p.z);
    s.roll = { t: 0, T: clamp(l / 34, 0.8, 1.8), x0: s.d.x, z0: s.d.z, x1: p.x, z1: p.z + 3, dora };
    g.ev.push({ type: 'rolled', x: s.d.x, z: s.d.z, n: 1 });
    return;
  }
  const to = below(g, p.z);
  if (b.on) {
    b.alt = 0;
    pour(g);
  }
  s.out = 0;
  g.dizzy = 0.3 + clamp(hypot(to.x - p.x, to.z - p.z) / 46, 1, 2.4);
  s.roll = { t: 0, T: g.dizzy - 0.3, x0: p.x, z0: p.z, x1: to.x, z1: to.z, dora };
  g.ev.push({ type: 'rolled', x: p.x, z: p.z, n: g.count });
}
/** Before anybody moves: who gets the arrows. While Dora is out there the bull stands where it is */
export function hands(g: Game, inp: Input, dt: number): Input {
  const s = g.slope!,
    { p, b, f, a } = g,
    d = s.d,
    q = s.roll;
  if (q) {
    q.t += dt;
    const u = min(1, q.t / q.T),
      e = u * u * (3 - 2 * u),
      x = q.x0 + (q.x1 - q.x0) * e,
      z = q.z0 + (q.z1 - q.z0) * e;
    if (q.dora) {
      Object.assign(d, { vx: (x - d.x) / dt, vz: (z - d.z) / dt, x, z });
    } else {
      const dx = x - p.x,
        dz = z - p.z;
      for (let i = 0; i < a.n; i++) {
        if (!a.mine[i]) continue;
        // all in one white lump, heels over head
        if (a.st[i] !== HERD) {
          a.st[i] = HERD;
          a.t[i] = 0;
          a.y[i] = min(a.y[i], 3);
        }
        a.x[i] += dx;
        a.z[i] += dz;
        a.late[i] = 0;
        a.y[i] = max(0, 2.2 * abs(sin(q.t * 7 + a.seed[i] * 9)) * (1 - u));
        a.roll[i] = (q.t * (9 + 5 * a.seed[i])) % (2 * PI);
      }
      g.ax += dx;
      g.az += dz;
      Object.assign(p, { x, z, vx: 0, vz: 0 });
      g.safe = { x: q.x1, z: q.z1 };
    }
    if (u >= 1) {
      s.roll = null;
      if (!q.dora) for (let i = 0; i < a.n; i++) if (a.mine[i]) { a.roll[i] = a.y[i] = 0; a.vy[i] = 5 * a.seed[i]; }
      g.ev.push({ type: 'landed', x: q.x1, z: q.z1 });
    }
    g.inp.x = g.inp.z = 0;
    return { ...NONE, hold: q.dora && inp.hold };
  }
  const k = holdAt(g),
    mv = hypot(inp.x, inp.z) > 0.1;
  if (!s.out) {
    // it stands, it is let alone for a moment: down she jumps
    const can = b.on && b.kind === BULL && b.t > b.T && !b.deed && k >= 0 && !s.big && inp.hold && !g.out;
    s.still = can && !mv ? s.still + dt : 0;
    if (s.still < 0.3) return inp;
    s.out = TICK;
    s.hold = k;
    s.tail = [];
    Object.assign(d, { x: p.x + 1, z: p.z + 6, vx: 0, vz: 0, yaw: PI / 2 });
    for (let i = 0; i < 120; i++) s.been.set([d.x, d.z], i * 2);
    g.ev.push({ type: 'solo', x: d.x, z: d.z });
  }
  if (!b.on || !inp.hold || b.kind !== BULL || k < 0) {
    // let go: everybody together again, wherever she is, and whoever is with her comes along
    s.out = s.still = 0;
    release(g, s, true);
    return inp;
  }
  s.out += dt;
  const l = hypot(inp.x, inp.z) || 1,
    e = 1 - exp(-dt * (mv ? 26 : 20));
  d.vx += ((mv ? (inp.x / l) * RUN : 0) - d.vx) * e;
  d.vz += ((mv ? (inp.z / l) * RUN : 0) - d.vz) * e;
  if (mv) d.yaw = wrap(d.yaw + wrap(atan2(inp.z, inp.x) - d.yaw) * min(1, dt * 18));
  const x = d.x,
    z = d.z,
    step = (dx: number, dz: number) => {
      const was = { x: d.x, z: d.z };
      d.x += dx;
      d.z += dz;
      keep(f, d, 1, 9, true);
      if (onSlope(f, d.x, d.z) || level(f, d.x, d.z) !== level(f, was.x, was.z) || inRift(f, d.x, d.z)) Object.assign(d, was);
    };
  step(d.vx * dt, 0);
  step(0, d.vz * dt);
  // as far as his horn can be heard
  const far = hypot(d.x - p.x, d.z - p.z);
  if (far > 78) {
    d.x = p.x + ((d.x - p.x) / far) * 78;
    d.z = p.z + ((d.z - p.z) / far) * 78;
  }
  if (hypot(d.x - x, d.z - z) > 0.05) {
    s.at = (s.at + 1) % 120;
    s.been.set([d.x, d.z], s.at * 2);
  }
  g.inp.x = g.inp.z = 0;
  return { ...inp, x: 0, z: 0, pick: -1 };
}
/** what she finds out there */
function alone(g: Game, s: Slope, dt: number) {
  const { a, p } = g,
    { d, def } = s;
  s.caught = max(0, s.caught - dt);
  for (const k of def.lambs) {
    const q = g.groups[k + 1];
    for (let i = q.from; i < q.from + q.n; i++) {
      if (a.st[i] !== SHUT || a.mine[i] || hypot(a.x[i] - d.x, a.z[i] - d.z) > 3.4) continue;
      a.st[i] = CARRY;
      a.sx[i] = a.x[i];
      a.sz[i] = a.z[i];
      s.tail.push(i);
      s.caught = 1;
      g.ev.push({ type: 'lamb', x: a.x[i], z: a.z[i], n: s.tail.length });
    }
  }
  // one behind the other, in her footsteps
  s.tail.forEach((i, k) => {
    const j = (s.at - (k + 1) * 9 + 1200) % 120,
      x = s.been[j * 2],
      z = s.been[j * 2 + 1],
      e = min(1, dt * 11),
      vx = (x - a.x[i]) * e,
      vz = (z - a.z[i]) * e,
      v = hypot(vx, vz) / dt;
    a.x[i] += vx;
    a.z[i] += vz;
    a.y[i] = v > 2 ? 0.7 * abs(sin(g.time * 13 + k)) : 0;
    a.go[i] = min(1, v / 8);
    a.ph[i] += v * dt * 1.7;
    if (v > 1) a.yaw[i] = atan2(vz, vx);
  });
  if (s.tail.length && hypot(d.x - p.x, d.z - p.z) < belly(g) * 0.8) release(g, s, true);
  def.levers.forEach((q, i) => {
    if (s.pulled[i] || hypot(q.x - d.x, q.z - d.z) > 7.2) return;
    s.pulled[i] = TICK;
    g.ev.push({ type: 'pull', x: q.x, z: q.z, i });
  });
  def.sledges.forEach((q, i) => {
    if (s.slid[i] || hypot(q.x - d.x, q.z - d.z) > 11) return;
    s.slid[i] = TICK;
    g.ev.push({ type: 'sledge', x: q.x, z: q.z, i });
  });
}
/** seconds a sledge is on its way */
export const SLIDE = 1.5;
/** where it is now */
export function sledge(s: Slope, i: number) {
  const q = s.def.sledges[i],
    u = min(1, s.slid[i] / SLIDE),
    e = u * u * (2 - u);
  return { x: q.x + (q.to.x - q.x) * e, z: q.z + (q.to.z - q.z) * e, yaw: atan2(q.to.z - q.z, q.to.x - q.x), u };
}
/** things that go on whoever is there or not */
function goods(g: Game, s: Slope, dt: number) {
  const { a, f, def } = { ...g, def: s.def };
  s.pulled.forEach((t, i) => {
    if (!t) return;
    s.pulled[i] = t + dt;
    const k = def.levers[i].door;
    if (t < 0.35 && t + dt >= 0.35 && !f.doors[k].open) openDoor(g, k);
  });
  def.sledges.forEach((q, i) => {
    const t = s.slid[i],
      o = sledge(s, i),
      k = g.groups[q.flock + 1];
    if (t > SLIDE) return;
    if (t) s.slid[i] = t + dt;
    for (let j = 0; j < k.n; j++) {
      const n = k.from + j,
        // three in a row, and a second storey
        u = (floor(j / 3) % 6) * 1.25 - 3.4,
        v = ((j % 3) - 1) * 1.3,
        h = floor(j / 18) * 1.5;
      if (a.st[n] !== SHUT && a.st[n] !== CARRY) continue;
      a.st[n] = CARRY;
      a.x[n] = o.x + cos(o.yaw) * u - sin(o.yaw) * v;
      a.z[n] = o.z + sin(o.yaw) * u + cos(o.yaw) * v;
      a.y[n] = 1.7 + h + (t ? 0.25 * abs(sin(g.time * 20 + j)) : 0);
      a.yaw[n] = o.yaw;
      a.go[n] = 0;
      if (s.slid[i] > SLIDE) freed(g, n);
    }
    if (t && s.slid[i] > SLIDE) {
      g.ev.push({ type: 'landed', x: o.x, z: o.z });
      pay(g, `s${i}`, 6, o.x, o.z);
    }
  });
}
/** a snowman with a tail. Somebody who bumps into him, shouts at him or lets the snow go over him finds out */
function man(g: Game, s: Slope, dt: number, white: number) {
  if (s.found) {
    s.found += dt;
    return;
  }
  const { pack, flock } = s.def.man,
    w = g.packs[pack]?.w[0],
    { p, b } = g;
  if (!w) return;
  w.yaw = PI / 2;
  const l = hypot(w.x - p.x, w.z - p.z);
  if (!(white > 0 || (g.ev.some((e) => e.type === 'baa') && l < 46) || (b.on ? l < 5 + 5 * (b.q?.s ?? 1) && (b.deed > 0 || hypot(p.vx, p.vz) > 8) : l < 5))) return;
  s.found = TICK;
  g.ev.push({ type: 'snowman', x: w.x, z: w.z });
  scare(g, w, 14);
  w.vy = 13;
  const q = g.groups[flock + 1];
  for (let i = q.from; i < q.from + q.n; i++) if (g.a.st[i] === SHUT) freed(g, i);
  pay(g, 'man', 5, w.x, w.z);
}
/** wolves on skis: they come down as soon as somebody is there to see it, and none of them stands at the bottom */
function skiers(g: Game, s: Slope, dt: number) {
  const { p } = g,
    k = g.packs.findIndex((q) => q.nap === 'crew' && g.packs.indexOf(q) !== s.def.man.pack),
    L = g.packs[k]?.w ?? [];
  s.skis.forEach((q, i) => {
    const w = L[i];
    if (!w || w.st === 'gone') return;
    if (q.st === 'wait') {
      Object.assign(q, { x: w.hx, z: w.hz });
      if (hypot(p.x - w.hx, p.z - w.hz) < 88 && p.z > w.hz && level(g.f, p.x, p.z) > 0 && !s.big) {
        q.t += dt;
        if (q.t > 0.4 + i * 0.7) {
          q.st = 'go';
          q.t = 0;
          if (!i) g.ev.push({ type: 'ski', x: w.x, z: w.z });
        }
      }
      return;
    }
    q.t += dt;
    if (q.st !== 'go') return;
    q.v = min(24 + i * 2, q.v + dt * 15);
    // wider and wider bows, and quicker and quicker
    const e = sin(q.t * (1.5 + 0.5 * q.t) + q.ph) * (0.35 + 0.3 * q.t);
    q.x += e * q.v * dt * 0.9;
    q.z += q.v * dt * 0.75;
    Object.assign(w, { x: q.x, z: q.z, vx: e * q.v, vz: q.v, yaw: atan2(1, e), go: 0, y: 0 });
    // one runs into the next, into her, or simply out of ideas
    if (q.t > 2.3 + 0.25 * i || hypot(q.x - p.x, q.z - p.z) < (g.b.on ? belly(g) : g.R) || g.ev.some((o) => o.type === 'baa' && hypot(q.x - p.x, q.z - p.z) < 60)) {
      q.st = 'down';
      scare(g, w, 20);
      w.spin = 9;
      g.ev.push({ type: 'skifall', x: q.x, z: q.z, i });
    }
  });
}
const inFront = (was: number, now: number, z: number) => was < z && now >= z;
/** the greatest of all: this time they do not hide */
function greatest(g: Game, s: Slope, dt: number) {
  const { p, b, f } = g,
    need = takes(g, f.gate);
  if (s.split) {
    s.split += dt;
    if (s.split > 0.5) s.z += FAST * 0.8 * dt;
    if (s.split > 3 && !f.gate.open) openGate(g, true);
    return;
  }
  if (!s.big) {
    // as soon as they stand up there, enough of them, and nothing else is on its way
    if (p.z > s.def.top || b.alt > 0.5 || g.drop > 0 || g.count < need || s.z < NONE_Z || g.out) return;
    s.big = TICK;
    s.told = 0;
    s.out = 0;
    s.over = false;
    s.z = NONE_Z;
    g.ev.push({ type: 'great', x: f.gate.x, z: f.gate.z - 60 });
    return;
  }
  s.big += dt;
  // from the ridge down to them, slower than any before, because there is so much of it
  const from = f.gate.z - 150,
    to = f.gate.z + 4,
    u = min(1, s.big / WALL);
  s.z = from + (to - from) * u * (0.55 + 0.45 * u);
  for (const e of g.ev)
    if (e.type === 'baa' && e.n >= need) {
      s.split = TICK;
      g.stop = 8;
      g.ev.push({ type: 'split', x: 0, z: s.z });
      return;
    }
  if (s.big < WALL + (p.z - to) / FAST) return;
  // it has come, and nobody has said a word
  s.thrown++;
  s.big = 0;
  s.told = 3;
  s.over = true;
  s.z = p.z;
  tumble(g, s, false);
}
/** after everybody has moved */
export function slope(g: Game, dt: number) {
  const s = g.slope!,
    { p, f } = g,
    { def } = s;
  s.calm += dt;
  goods(g, s, dt);
  if (s.out) alone(g, s, dt);
  // ---- the cracks: they tear open before her feet ----
  f.rifts.forEach((q, i) => {
    if (q.on || abs(across(q, p.x, p.z)) > def.tear[i] || p.z < q.z || level(f, p.x, p.z) !== level(f, p.x, q.z)) return;
    q.on = true;
    f.rev++;
    g.ev.push({ type: 'tear', x: p.x, z: q.z, i });
    // and what tore it is on its way down (announced like any other)
    s.T = min(s.T, WARN + 0.1);
  });
  if (p.z < def.top + 4 || s.big) greatest(g, s, dt);
  let white = 0;
  if (!s.big) {
    const was = s.z;
    if (s.z < NONE_Z) {
      s.z += FAST * dt;
      const w = g.packs[def.man.pack]?.w[0];
      if (w && inFront(was, s.z, w.z) && hypot(w.x - p.x, w.z - p.z) < 80) white = 1;
      if (s.out && !s.roll && inFront(was, s.z, s.d.z) && hypot(s.d.x - p.x, s.d.z - p.z) > belly(g)) tumble(g, s, true);
      if (!s.over && s.z >= p.z && p.z < def.base) {
        s.over = true;
        const how = safe(g);
        if (!how && !s.roll) tumble(g, s, false);
        else g.ev.push({ type: 'over', x: p.x, z: p.z, how: how || 'rock' });
      }
      if (s.z > def.base + 2) {
        s.z = NONE_Z;
        s.calm = 0;
        s.told = 0;
        s.T = QUIET + WARN;
      }
    } else if (p.z < def.base && p.z > def.top && !g.done && !s.roll) {
      // flat in its gully the first time: then it comes at once, for that is what one ought to see
      const now = !s.lain && safe(g) === 'flat';
      if (now) {
        s.lain = true;
        // (and it says so first, as long as any other)
        s.T = min(s.T, WARN);
      }
      s.T -= dt;
      if (s.told < 1 && s.T < WARN) {
        s.told = 1;
        g.ev.push({ type: 'birds', x: p.x, z: p.z });
      }
      if (s.told < 2 && s.T < RUMBLE) {
        s.told = 2;
        g.ev.push({ type: 'rumble', x: p.x, z: p.z });
      }
      if (s.T <= 0) {
        s.told = 3;
        s.n++;
        s.over = false;
        s.z = p.z - 250;
        g.ev.push({ type: 'white', x: p.x, z: s.z });
      }
    }
  }
  man(g, s, dt, white);
  skiers(g, s, dt);
}
/** a lever or a sledge nobody has got to yet, near there: what she is for */
export const wants = (g: Game, r = 70): Spot | null => {
  const s = g.slope;
  if (!s) return null;
  return s.def.levers.find((q, i) => !s.pulled[i] && hypot(q.x - g.p.x, q.z - g.p.z) < r) ?? s.def.sledges.find((q, i) => !s.slid[i] && hypot(q.x - g.p.x, q.z - g.p.z) < r) ?? null;
};
