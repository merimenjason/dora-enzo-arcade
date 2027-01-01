// Definitely Not Sheep: whoever tries something gets an answer. One rule for every place: a charge, a strike, a flight and a baa end in
// something that can be seen, or in one word written on the thing itself. What the other files do about it counts; where none of them has
// anything to say, this one has. tests/sheep-answer.mjs asks it a few thousand times.
import { SNAKE } from './sheep-beast.js';
import { SLING, noLand, type Barn } from './sheep-field.js';
import { HERD, TICK, wrap, type Ev, type Game } from './sheep-game.js';
import { reach } from './sheep-hook.js';
import { alive, type Engine } from './sheep-siege.js';
import { soar, type Air } from './sheep-soar.js';

const { hypot, atan2, cos, sin, abs, max } = Math;
export type Huh = 'lever' | 'graze' | 'lick' | 'room' | 'shiver' | 'beside' | 'deep';
/** what counts as an answer, whoever gave it */
const SAYS = new Set<Ev['type']>(['hook', 'clang', 'bump', 'yelp', 'flee', 'shy', 'break', 'toy', 'pluck', 'wreck', 'net', 'skid', 'crush', 'laugh', 'echo', 'huh', 'touch', 'slam', 'gust', 'gale', 'boing', 'chute', 'pour', 'faint', 'wake', 'camp', 'topple', 'brolly', 'plop', 'scatter', 'knock', 'swap', 'gate', 'leave', 'join', 'grow', 'bell', 'torn', 'bonk', 'mock']);
export interface Ask {
  /** the deed that waits for its answer */ what: 'charge' | 'strike' | 'flap' | 'baa';
  t: number;
}
/** the machine whose lever the head would get, looking that way: also one that nobody has manned yet */
export function lever(g: Game, look = g.p.yaw): Engine | null {
  const { b, p } = g;
  if (!g.siege || !b.on || b.kind !== SNAKE || !b.q) return null;
  let d = reach(g) + b.q.r * 2 + 14,
    o: Engine | null = null;
  for (const e of g.siege.E) {
    if (e.kind !== SLING || e.st === 'gone') continue;
    const l = hypot(e.x - p.x, e.z - p.z),
      v = abs(wrap(atan2(e.z - p.z, e.x - p.x) - look));
    if (l < d && v < 1.1) {
      d = l;
      o = e;
    }
  }
  return o;
}
/** its cheese goes up: on to the nearest other machine, or out to where the next ones come from; with nobody else about, on its own crew */
function throws(g: Game, e: Engine) {
  const s = g.siege!,
    L = s.E.filter((q) => q !== e && q.st !== 'gone').sort((u, v) => (alive(u) ? 0 : 1) - (alive(v) ? 0 : 1) || u.wave - v.wave || hypot(u.x - e.x, u.z - e.z) - hypot(v.x - e.x, v.z - e.z)),
    to = L.find((q) => q.kind !== SLING) ?? e,
    k = to.st === 'wait' ? 0.93 : 1;
  s.lobs.push({ x0: e.x, z0: e.z, x: to.x * k, z: to.z * k, t: 0, T: 1.5, at: s.E.indexOf(to) });
  e.pull = 0;
  g.ev.push({ type: 'huh', what: 'lever', x: e.x, z: e.z });
}
/** is there any way up and out from here? It goes nowhere where all round it something stands higher */
export function roomy(g: Game, aim: number): boolean {
  const { p, b } = g,
    m: Air = { x: p.x, z: p.z, vx: 0, vz: 0, yaw: p.yaw, far: 1, alt: 0, altv: 22, dt: 0.12, gust: 0, wx: 0, wz: 0 };
  let far = 0;
  for (let i = 0; i < 110 && far < 5; i++) {
    const what = soar(g.f, m, b.q!.s, cos(aim), sin(aim), TICK);
    // (a wind that blows it back is an answer of its own)
    if (what < -1) return true;
    if (what) break;
    far = max(far, hypot(m.x - p.x, m.z - p.z));
  }
  return far >= 5;
}
/** a roof that is still whole, a little too far away */
const missed = (g: Game): Barn | null => g.f.barns.find((q) => q.roof && !g.f.doors[q.door].open && hypot(q.x - g.p.x, q.z - g.p.z) < max(q.hx, q.hz) + 26) ?? null;
/** after everything else in a tick */
export function answer(g: Game) {
  const { b, p } = g;
  for (const e of [...g.ev]) {
    if (e.type === 'charge' || e.type === 'strike' || e.type === 'flap' || e.type === 'baa') g.ask = { what: e.type, t: 0 };
    if (e.type === 'baa')
      // whoever sits in a block of ice can do nothing but shake it
      for (const k of g.packs)
        for (const w of k.w)
          if (w.ice && w.st === 'flee' && hypot(w.x - p.x, w.z - p.z) < 60) {
            w.shake = 1.2;
            g.ev.push({ type: 'huh', what: 'shiver', x: w.x, z: w.z });
          }
    if (e.type === 'slam') {
      const o = missed(g),
        m = g.siege?.E.find((q) => alive(q) && hypot(q.x - p.x, q.z - p.z) < 30);
      if (o && !g.ev.some((q) => q.type === 'clang' || q.type === 'break')) g.ev.push({ type: 'huh', what: 'beside', x: o.x, z: o.z });
      else if (m && !g.ev.some((q) => q.type === 'wreck' || q.type === 'shy')) g.ev.push({ type: 'huh', what: 'beside', x: m.x, z: m.z });
    }
  }
  for (const k of g.packs) for (const w of k.w) if (w.shake) w.shake = max(0, w.shake - TICK);
  // the thousandth: a moment
  if (!g.kilo && g.count >= 1000 && !g.out && g.time > 1) {
    g.kilo = true;
    g.ev.push({ type: 'thousand', n: g.count });
    if (b.on) b.sqv = 6;
    else for (let i = 0; i < g.a.n; i++) if (g.a.mine[i] && g.a.st[i] === HERD && g.a.y[i] < 0.1) g.a.vy[i] = 9 + 5 * g.a.seed[i];
  }
  const q = g.ask;
  if (!q) return;
  if (q.what === 'strike' && q.t === 0) {
    const e = lever(g, b.aim);
    if (e) throws(g, e);
  }
  q.t += TICK;
  if (g.ev.some((e) => SAYS.has(e.type) || (e.type === 'form' && q.t > 0.1))) g.ask = null;
  else if (q.what === 'strike' && (q.t > 0.36 || !b.on)) {
    // teeth full of whatever grows there
    const r = b.on ? reach(g) + b.q!.r * 2 : 3,
      x = p.x + cos(p.yaw) * r,
      z = p.z + sin(p.yaw) * r;
    g.ev.push({ type: 'huh', what: g.lake || noLand(g.f, x, z) ? 'lick' : 'graze', x, z });
    g.ask = null;
  } else if (q.what === 'baa' && q.t > 0.5) {
    if (b.on) g.ev.push({ type: 'echo' });
    g.ask = null;
  } else if (q.what === 'charge' && q.t > 1.6) {
    g.ev.push({ type: 'skid', x: p.x, z: p.z, i: 0 });
    g.ask = null;
  } else if (q.what === 'flap' && !b.on) g.ask = null;
}
/** the bird will not fly from here: a hop, a look down, a shrug */
export function shrug(g: Game) {
  const { b, p } = g;
  Object.assign(b, { deed: 0, cool: 0.7, shrug: 0.9, sqv: 5 });
  g.ev.push({ type: 'huh', what: 'room', x: p.x, z: p.z });
}
