// Definitely Not Sheep: the siege of the village. The wolves come with machines, from two sides at once: Dora takes one side, Enzo stands
// on the other with a small flock of his own, and whatever she does he does as well, only smaller.
import { BULL, SNAKE } from './sheep-beast.js';
import { SHIELDS, SLING, WOODEN, type Field, type Spot } from './sheep-field.js';
import { AIR, HERD, again, NONE, addSheep, create, freed, openGate, step, thrown, wrap, type Game, type Input } from './sheep-game.js';
import { makeHook, type Hook } from './sheep-hook.js';
import type { PlaceDef } from './sheep-places.js';
import { takes } from './sheep-road.js';
import { fall, scare, walk, type Pack } from './sheep-wolves.js';

const { hypot, atan2, cos, sin, max, min, abs, PI } = Math;
/** sheep that are nobody's to count: with Enzo; not here yet */
export const HIS = 10,
  AWAY = 11;
export interface EngineDef extends Spot {
  kind: number;
  wave: number;
  /** where it stops and sets to work */ to: Spot;
  /** Enzo's side */ his?: boolean;
  /** so many in one beast it takes; 0 = any */ need?: number;
}
export interface SiegeDef {
  engines: EngineDef[];
  /** where the village stands */ mid: Spot;
  /** how many wait for Enzo there */ n: number;
  /** so many come out of the houses after each wave, and where the houses are */ thanks: number[];
  houses: (Spot & { yaw: number })[];
  /** so many are shut up in the wooden one */ inside: number;
  /** the ground his flock walks on, if it is not hers */ ground?: () => Field;
}
export interface Engine {
  kind: number;
  wave: number;
  his: boolean;
  need: number;
  x: number;
  z: number;
  to: Spot;
  yaw: number;
  /** wait: not here yet; come: it rolls; work: it does what it is there for; gone: broken */ st: 'wait' | 'come' | 'work' | 'gone';
  /** seconds in this state, and until its next stroke */ t: number;
  beat: number;
  /** seconds they still hold their ears */ deaf: number;
  /** how far its wheels have turned */ roll: number;
  /** seconds since something bounced off it */ jolt: number;
  /** seconds since somebody else pulled its lever */ pull: number;
  /** its wolves */ crew: Pack | null;
  /** what the strike takes hold of */ hook: Hook | null;
}
/** a cheese on its way */
export interface Lob {
  x0: number;
  z0: number;
  x: number;
  z: number;
  t: number;
  T: number;
  /** thrown at one of their own: which machine */ at?: number;
}
export interface Siege {
  def: SiegeDef;
  E: Engine[];
  /** -1 = nobody has come yet */ wave: number;
  /** seconds since he took his flock, since the last wave was over or the next one came */ t: number;
  /** his flock: a small game of its own on the same field */ twin: Game;
  /** he is with them */ on: boolean;
  /** seconds since he jumped down to them, and from where */ hop: number;
  hx: number;
  hy: number;
  hz: number;
  /** in her herd: his sheep, those in the houses, those in the wooden one */ from: number;
  n: number;
  home: number;
  sent: number;
  inside: number;
  merged: boolean;
  /** what she has just done, for him to do as well */ copy: boolean;
  lobs: Lob[];
}
/** so many wolves to each machine */
const CREW = [4, 5, 3, 8];
export const crews = (d: SiegeDef) => d.engines.map((e) => ({ x: e.x, z: e.z, n: CREW[e.kind], need: 1, nap: 'crew' as const }));
/** where each of them stands: ahead of its middle, and to the side */
const POST: [number, number][][] = [
  [
    [1, 3.9],
    [1, -3.9],
    [-3.4, 3.7],
    [-3.4, -3.7],
  ],
  [
    [-2.6, 0],
    [-2.6, 4.6],
    [-2.6, -4.6],
    [-2.6, 9.2],
    [-2.6, -9.2],
  ],
  [
    [-5, 3.4],
    [-5.4, -2.6],
    [1, -5],
  ],
];
/** so near it is hit */
const WIDE = [4.2, 4, 5, 9];
const local = (e: Engine, u: number, v: number): Spot => ({ x: e.x + cos(e.yaw) * u - sin(e.yaw) * v, z: e.z + sin(e.yaw) * u + cos(e.yaw) * v });
export const alive = (e: Engine) => e.st === 'come' || e.st === 'work';
export function makeSiege(g: Game, d: SiegeDef): Siege {
  const stub: PlaceDef = { ...g.place, id: 0, voice: false, start: d.mid, field: d.ground ?? (() => g.f), flocks: () => [], packs: () => [], bells: () => [], hooks: undefined, goals: () => [], toys: [], clover: [], tower: undefined, siege: undefined, castle: undefined, slope: undefined, lake: undefined, board: undefined, larder: undefined, asks: undefined, opens: undefined },
    crew = g.packs.filter((k) => k.nap === 'crew'),
    all = d.thanks.reduce((x, y) => x + y, 0),
    s: Siege = {
      def: d,
      E: d.engines.map((e, i): Engine => ({ kind: e.kind, wave: e.wave, his: !!e.his, need: e.need ?? 0, x: e.x, z: e.z, to: e.to, yaw: atan2(e.to.z - e.z, e.to.x - e.x), st: 'wait', t: 0, beat: 0, deaf: 0, roll: 0, jolt: 9, pull: 9, crew: crew[i] ?? null, hook: null })),
      wave: -1,
      t: 0,
      twin: create(g.seed + 5, { place: stub, start: d.n, empty: true, gear: g.gear }),
      on: false,
      hop: 0,
      hx: 0,
      hy: 0,
      hz: 0,
      from: g.a.n,
      n: d.n,
      home: 0,
      sent: 0,
      inside: 0,
      merged: false,
      copy: false,
      lobs: [],
    };
  for (let i = 0; i < d.n; i++) addSheep(g, d.mid.x, d.mid.z, HIS);
  s.home = g.a.n;
  for (let i = 0; i < all; i++) {
    const h = d.houses[i % d.houses.length];
    // before its door, on the side that looks to the south
    g.a.y[addSheep(g, h.x + (g.rnd() - 0.5) * 8, h.z + 8.5 + 3 * g.rnd(), AWAY)] = -300;
  }
  s.inside = g.a.n;
  for (let i = 0; i < d.inside; i++) g.a.y[addSheep(g, d.mid.x, d.mid.z, AWAY)] = -300;
  for (const e of s.E) {
    for (const w of e.crew?.w ?? []) w.st = 'gone';
    if (e.kind !== SHIELDS) continue;
    // (not to be had before it is there)
    e.hook = { ...makeHook({ x: e.x, z: e.z, kind: 'shield' }), done: true };
    g.hooks.push(e.hook);
  }
  mirror(g, s);
  return s;
}
const SAME = ['x', 'y', 'z', 'yaw', 'ux', 'uz', 'roll', 'ph', 'go', 'hot'] as const;
/** his sheep as they are now, for the picture */
export function mirror(g: Game, s: Siege) {
  const { a } = g,
    b = s.twin.a;
  for (const q of SAME) for (let i = 0; i < s.n; i++) a[q][s.from + i] = b[q][i];
}
/** the machine she (or he) goes for next: the own side first, then the nearer one */
export function target(g: Game, his = false, p: Spot = g.p): Engine | null {
  let d = 1e9,
    o: Engine | null = null;
  for (const e of g.siege?.E ?? []) {
    if (!alive(e)) continue;
    const q = hypot(e.x - p.x, e.z - p.z) + (e.his === his ? 0 : 1000);
    if (q < d) {
      d = q;
      o = e;
    }
  }
  return o;
}
export const waveDone = (g: Game, w: number) => !!g.siege && g.siege.wave >= w && g.siege.E.every((e) => e.wave !== w || e.st === 'gone');
/** the first one that a charge that way goes through */
export function inLine(g: Game, aim: number, far: number): Engine | null {
  const s = g.b.q?.s ?? 1;
  let d = far,
    o: Engine | null = null;
  for (const e of g.siege?.E ?? []) {
    if (!alive(e)) continue;
    const u = (e.x - g.p.x) * cos(aim) + (e.z - g.p.z) * sin(aim),
      v = (e.z - g.p.z) * cos(aim) - (e.x - g.p.x) * sin(aim);
    if (u > 2 && u < d && abs(v) < WIDE[e.kind] + 2 + 3 * s) {
      d = u;
      o = e;
    }
  }
  return o;
}
function no(g: Game, e: Engine, why: 'shield' | 'heavy' | 'few', need = 0) {
  if (g.time < g.shyT) return;
  g.shyT = g.time + 1.3;
  g.tries.engine++;
  g.ev.push({ type: 'shy', what: 'engine', why, need, x: e.x, z: e.z });
}
/** to pieces, and whoever pushed it runs */
function wreck(g: Game, s: Siege, by: Game, e: Engine) {
  const { a } = g;
  e.st = 'gone';
  e.t = 0;
  if (e.hook) e.hook.done = true;
  g.stats.won++;
  g.ev.push({ type: 'wreck', x: e.x, z: e.z, i: e.kind });
  for (const w of e.crew?.w ?? []) {
    if (w.st === 'flee') continue;
    if (w.st === 'gone') {
      const q = local(e, (g.rnd() - 0.5) * 7, (g.rnd() - 0.5) * 7);
      Object.assign(w, { x: q.x, z: q.z });
    }
    scare(by, w, 15 + 9 * g.rnd());
    w.spin = 9 + 6 * g.rnd();
    g.ev.push({ type: 'flee', x: w.x, z: w.z });
  }
  if (e.kind !== WOODEN) return;
  for (let i = 0; i < s.def.inside; i++) {
    const k = s.inside + i,
      w = i * 2.4;
    a.x[k] = e.x + cos(w) * 0.8 * Math.sqrt(i);
    a.z[k] = e.z + sin(w) * 0.8 * Math.sqrt(i);
    a.y[k] = 4 + 5 * g.rnd();
    freed(g, k);
    a.vy[k] = 9 + 8 * g.rnd();
  }
  openGate(g, true);
}
/** what a beast has just done to them, hers or his */
function blows(g: Game, s: Siege, by: Game) {
  const { b, p } = by;
  if (!b.q) return;
  const k = b.q.s,
    mine = by === g;
  for (const e of [...by.ev])
    if (e.type === 'slam' || e.type === 'touch') {
      // out of the sky on to it: that is enough for any of them; to come down on it as a bird is enough for a sling
      const r = (e.type === 'slam' ? 6 * k + 7 : 4 * k + 3) + (mine ? 0 : 5);
      for (const o of s.E) {
        if (!alive(o) || hypot(o.x - p.x, o.z - p.z) > r + WIDE[o.kind] || (e.type === 'touch' && o.kind !== SLING)) continue;
        if (b.n < takes(g, o)) no(g, o, 'few', takes(g, o));
        else wreck(g, s, by, o);
      }
    }
  if (b.deed === BULL + 1 && b.dt > 0.15 && !b.struck)
    for (const o of s.E) {
      if (!alive(o)) continue;
      const c = cos(p.yaw),
        z = sin(p.yaw),
        r = 3 * k + WIDE[o.kind] + (mine ? 0 : 2),
        d = min(hypot(p.x + c * 5 * k - o.x, p.z + z * 5 * k - o.z), hypot(p.x + c * 2 * k - o.x, p.z + z * 2 * k - o.z));
      if (d > r) continue;
      // from behind a shield is only a wolf with a board
      const front = !b.all && o.kind === SHIELDS && cos(p.yaw - o.yaw) < 0.25,
        few = b.n < takes(g, o);
      b.struck = true;
      if (front || few) {
        o.jolt = 0;
        if (mine) no(g, o, front ? 'shield' : 'few', takes(g, o));
        thrown(by, 2, null, o.x, o.z);
        break;
      }
      b.meant = null;
      by.stop = 6;
      b.sqv = -5;
      b.dt = max(b.dt, 0.55);
      wreck(g, s, by, o);
      if (mine) again(g);
      break;
    }
  // teeth on a log: that only makes a noise
  if (mine && b.deed === SNAKE + 1 && b.struck && b.dt < 0.3 && !b.hook && g.time > g.shyT) {
    const h = b.P.out + b.q.r * 2,
      o = s.E.find((e) => alive(e) && e.kind !== SHIELDS && e.kind !== SLING && hypot(p.x + cos(p.yaw) * h - e.x, p.z + sin(p.yaw) * h - e.z) < WIDE[e.kind] + b.q!.r * 2);
    if (o) {
      o.jolt = 0;
      g.stop = 2;
      g.ev.push({ type: 'clang', x: o.x, z: o.z, left: 1 });
      no(g, o, 'heavy');
    }
  }
}
/** Enzo and his flock: they stand before their machine, and what she does they do */
function his(g: Game, s: Siege) {
  const t = s.twin,
    { p, b } = t,
    e = target(g, true, p),
    own = e?.his ? e : null,
    post = own ?? { x: s.def.mid.x, z: s.def.mid.z + 6 },
    dx = post.x - p.x,
    dz = post.z - p.z,
    d = hypot(dx, dz) || 1,
    // round a hill with water he waits on this side of it
    moat = own?.kind === SLING ? g.f.gaps.reduce((r, q) => (hypot(q.x - own.x, q.z - own.z) < 3 ? q.r1 : r), 0) : 0,
    far = own ? (moat ? moat + 5 : own.kind === SHIELDS ? 13 : 16) : 3,
    there = { x: dx / d, z: dz / d },
    inp: Input = { ...NONE, hold: g.b.on, pick: g.kind };
  if ((b.deed && own) || d > far + 3) Object.assign(inp, there);
  // too near for a run-up
  else if (own && d < far - 5 && !moat) Object.assign(inp, { x: -there.x, z: -there.z });
  if (!g.b.on) s.copy = false;
  if (s.copy && b.on && b.t > b.T * 0.8 && !b.deed) {
    s.copy = false;
    Object.assign(inp, there, { deed: true });
  }
  t.ev = [];
  step(t, inp);
  // standing about they look at what they are waiting for
  if (!b.on && d < far + 3) p.yaw = wrap(p.yaw + wrap(atan2(dz, dx) - p.yaw) * 0.1);
  for (const q of t.ev) if (q.type === 'land' || q.type === 'leap' || q.type === 'bump' || q.type === 'yelp') g.ev.push(q);
  if (own?.kind === SHIELDS && b.on && b.deed === SNAKE + 1 && b.dt > 0.2 && d < far + 8) wreck(g, s, t, own);
  blows(g, s, t);
  mirror(g, s);
}
/** he jumps down to them, and from then on he rides his own */
export function lead(g: Game, s: Siege, dt: number) {
  const o = s.twin.dora,
    e = g.enzo,
    u = min(1, (s.hop += dt) / 0.9);
  if (u >= 1) Object.assign(e, o);
  else {
    const x = s.hx + (o.x - s.hx) * u,
      z = s.hz + (o.z - s.hz) * u,
      y = s.hy + (o.y - s.hy) * u + sin(u * PI) * 9;
    Object.assign(e, { vx: (x - e.x) / dt, vy: (y - e.y) / dt, vz: (z - e.z) / dt, x, y, z, up: 0, j: 1, go: 1, yaw: atan2(o.z - s.hz, o.x - s.hx) });
  }
  g.enzoOf = 0;
  g.enzoHas = 0;
}
/** whoever pushes it keeps his place beside it */
function man(g: Game, e: Engine, dt: number) {
  if (e.kind === WOODEN) return;
  (e.crew?.w ?? []).forEach((w, i) => {
    if (w.st !== 'here') return;
    if (w.y > 0 || w.vy > 0) return fall(w, dt);
    const q = local(e, ...POST[e.kind][i]),
      d = hypot(q.x - w.x, q.z - w.z) || 1,
      go = min(20, d * 6),
      k = min(1, dt * 12);
    w.vx += (((q.x - w.x) / d) * go - w.vx) * k;
    w.vz += (((q.z - w.z) / d) * go - w.vz) * k;
    w.fear = e.deaf > 0 ? 1 : 0;
    w.ha = max(0, w.ha - dt);
    walk(g.f, w, dt, e.yaw, false);
  });
}
function run(g: Game, s: Siege, e: Engine, dt: number) {
  e.jolt += dt;
  e.pull += dt;
  e.t += dt;
  if (!alive(e)) return;
  e.deaf = max(0, e.deaf - dt);
  // all paws on their ears: for a moment nobody pushes
  if (hypot(e.x - g.p.x, e.z - g.p.z) < 40 && g.ev.some((q) => q.type === 'baa')) e.deaf = 2;
  const dx = e.to.x - e.x,
    dz = e.to.z - e.z,
    d = hypot(dx, dz);
  if (e.st === 'come' && !e.deaf) {
    const v = (e.kind === WOODEN ? 7 : e.kind === SHIELDS ? 7.5 : 10) * min(1, e.t) * min(1, 0.25 + d / 8);
    if (d < 0.6) Object.assign(e, { st: 'work', t: 0, beat: 1.4 });
    else {
      e.x += (dx / d) * v * dt;
      e.z += (dz / d) * v * dt;
      e.roll += v * dt;
    }
  } else if (e.st === 'work' && !e.deaf && (e.beat -= dt) <= 0) {
    if (e.kind === SLING) {
      e.beat = 3.4;
      const { p } = e.his ? s.twin : g,
        near = hypot(p.x - e.x, p.z - e.z) < 95;
      s.lobs.push({ x0: e.x, z0: e.z, x: near ? p.x + p.vx * 0.8 : s.def.mid.x, z: near ? p.z + p.vz * 0.8 : s.def.mid.z, t: 0, T: 1.7 });
      g.ev.push({ type: 'lob', x: e.x, z: e.z });
    } else {
      e.beat = 2.6;
      if (e.kind !== WOODEN) g.ev.push({ type: 'thump', x: e.x + cos(e.yaw) * 5, z: e.z + sin(e.yaw) * 5 });
    }
  }
  if (e.hook) Object.assign(e.hook, { x: e.x, z: e.z });
  // whoever stands in its way steps aside
  const { a } = g,
    r = WIDE[e.kind] + 1;
  for (let i = 0; i < s.from; i++) {
    if (a.st[i] !== HERD) continue;
    const u = a.x[i] - e.x,
      v = a.z[i] - e.z,
      l = hypot(u, v) || 1;
    if (l < r) {
      a.x[i] += (u / l) * min(0.4, r - l);
      a.z[i] += (v / l) * min(0.4, r - l);
    }
  }
  man(g, e, dt);
}
/** a cheese comes down: whoever stood there rolls about, and gets up again */
function cheese(g: Game, s: Siege, dt: number) {
  const { b } = g;
  for (const o of s.lobs) {
    o.t += dt;
    if (o.t < o.T || o.t - dt >= o.T) continue;
    g.ev.push({ type: 'splat', x: o.x, z: o.z });
    const e = s.E[o.at ?? -1];
    if (e) {
      // cheese from the wrong side: those at the machine hold their heads, those behind the trees can be heard
      e.deaf = 3;
      e.jolt = 0;
      g.ev.push({ type: 'yelp', x: o.x, z: o.z });
      for (const w of e.crew?.w ?? []) if (w.st === 'here' && !w.y) Object.assign(w, { y: 0.02, vy: 9 + 5 * w.seed, spin: 0 });
      continue;
    }
    if (b.on && b.alt < 6 && hypot(o.x - g.p.x, o.z - g.p.z) < 5 * b.q!.s + 3) b.sqv = -6;
    for (const h of [g.a, s.twin.a])
      for (let i = 0; i < h.n; i++) {
        if (h.st[i] !== HERD || !h.mine[i]) continue;
        const u = h.x[i] - o.x,
          v = h.z[i] - o.z,
          l = hypot(u, v) || 1;
        if (l > 5) continue;
        h.st[i] = AIR;
        h.t[i] = 0;
        h.vx[i] = (u / l) * 9;
        h.vz[i] = (v / l) * 9;
        h.vy[i] = 10 + 7 * g.rnd();
        h.spin[i] = 9;
      }
  }
  s.lobs = s.lobs.filter((o) => o.t < o.T + 1.2);
}
/** out of the houses, to say thank you */
function thank(g: Game, s: Siege, n: number) {
  for (let i = 0; i < n; i++) {
    const k = s.home + s.sent++;
    g.a.y[k] = 0;
    freed(g, k);
  }
  g.ev.push({ type: 'thanks', x: s.def.mid.x, z: s.def.mid.z, i: s.wave });
}
/** two flocks are one */
export function merge(g: Game, s: Siege) {
  s.merged = true;
  s.on = false;
  for (let i = 0; i < s.n; i++) {
    const k = s.from + i;
    g.a.y[k] = max(0, g.a.y[k]);
    freed(g, k);
  }
  // from wherever he is he jumps to where he belongs
  g.enzo.up = g.b.on ? 0 : 1;
  g.ev.push({ type: 'merge', x: s.twin.p.x, z: s.twin.p.z });
}
function next(g: Game, s: Siege) {
  s.wave++;
  s.t = 0;
  for (const e of s.E) {
    if (e.wave !== s.wave) continue;
    Object.assign(e, { st: 'come', t: 0 });
    if (e.hook) Object.assign(e.hook, { done: false, t: 0 });
    // those in the wooden one are not to be seen
    if (e.kind === WOODEN) continue;
    (e.crew?.w ?? []).forEach((w, i) => {
      const q = local(e, ...POST[e.kind][i]);
      Object.assign(w, { st: 'here', x: q.x, z: q.z, y: 0, vx: 0, vy: 0, vz: 0, ha: 1.2 });
    });
  }
  g.ev.push({ type: 'wave', i: s.wave });
}
export function siege(g: Game, dt: number) {
  const s = g.siege!,
    { p, b } = g,
    { mid, thanks } = s.def,
    last = s.E.reduce((n, e) => max(n, e.wave), 0);
  s.t += dt;
  if (!s.on && !s.merged && hypot(p.x - mid.x, p.z - mid.z) < 52 && b.alt <= 0) {
    // they have been waiting for somebody who tells them what to do
    Object.assign(s, { on: true, t: 0, hop: 0, hx: g.enzo.x, hy: g.enzo.y, hz: g.enzo.z });
    g.ev.push({ type: 'enlist', x: mid.x, z: mid.z });
  }
  if (s.on && g.ev.some((q) => q.type === 'charge' || q.type === 'strike' || q.type === 'flap')) s.copy = true;
  for (const e of s.E) run(g, s, e, dt);
  blows(g, s, g);
  // the strike has one by the rim: over it goes, and the others with it
  for (const e of s.E) if (e.hook?.done && alive(e) && e.hook.t > 0.12) wreck(g, s, g, e);
  if (s.on) {
    his(g, s);
    lead(g, s, dt);
  } else if (!s.merged) {
    s.twin.ev = [];
    step(s.twin, NONE);
    mirror(g, s);
  }
  cheese(g, s, dt);
  if (s.wave < 0) {
    if (s.on && s.t > 3.2) next(g, s);
  } else if (s.wave < last && waveDone(g, s.wave) && s.E.every((e) => e.wave !== s.wave || e.t > 1.1)) {
    // over: thanks, a breath, and the next ones
    const owed = thanks.slice(0, s.wave + 1).reduce((x, y) => x + y, 0) - s.sent;
    if (owed > 0) {
      thank(g, s, owed);
      s.t = 0;
      if (s.wave === last - 1) merge(g, s);
    } else if (s.t > 4.4) next(g, s);
  }
}
/** the four walls of a house of the village */
export function house(f: Field, x: number, z: number) {
  const c = [
    { x: x - 7, z: z - 5.5 },
    { x: x + 7, z: z - 5.5 },
    { x: x + 7, z: z + 5.5 },
    { x: x - 7, z: z + 5.5 },
  ];
  f.blocks.push({ x, z, hx: 7, hz: 5.5 });
  c.forEach((q, i) => f.walls.push({ ax: q.x, az: q.z, bx: c[(i + 1) % 4].x, bz: c[(i + 1) % 4].z, t: 0.7, on: true, door: -1, barn: true }));
}
