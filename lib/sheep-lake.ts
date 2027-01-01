// Definitely Not Sheep: the frozen lake. Many on many feet weigh little anywhere, one large animal weighs everything on four: whoever is a
// beast out there breaks in. And somebody lives under the ice, very large and very much alone, who puts everybody back up again.
import { SNAKE } from './sheep-beast.js';
import type { Spot } from './sheep-field.js';
import { strong } from './sheep-crowd.js';
import { AIR, CHUTE, HERD, TICK, openGate, pour, shy, wrap, type Game } from './sheep-game.js';
import { scare } from './sheep-wolves.js';

const { hypot, atan2, cos, sin, max, min, PI } = Math;
export interface LakeDef {
  /** the ice begins and ends here (its rim winds a little); firm ground in it */ west: number;
  east: number;
  islets: (Spot & { r: number })[];
  /** what they have caught it with, frozen in */ nets: Spot[];
  /** where one meets it, and how large a snake it takes for one of its own */ pier: Spot & { r: number };
  need: number;
  /** its back, from there to there */ back: { x0: number; x1: number; z: number };
}
export interface Lake {
  def: LakeDef;
  /** 0 = the ice is whole, 1 = it gives, and where */ strain: number;
  x: number;
  z: number;
  /** how long they have been standing out there */ still: number;
  /** the last hole, and seconds since */ hx: number;
  hz: number;
  hr: number;
  ht: number;
  /** seconds they still shiver */ cold: number;
  breaks: number;
  /** the one below: its head, where it looks, how fast it is, and where it has been */ bx: number;
  bz: number;
  yaw: number;
  v: number;
  trail: Float32Array;
  /** seconds since it last knocked */ knock: number;
  /** seconds since it came up, 0 = it has not; and how much it likes what it sees, 0..1 */ up: number;
  love: number;
  /** seconds it still nods */ nod: number;
  /** its back is a bridge */ over: boolean;
  /** it has seen her at the pier */ seen: boolean;
  /** which nets are torn, and how long since: 0 = not */ cut: number[];
}
/** so many places of its body are kept, 3 apart */
export const BODY = 24;
export const LINK = 3;
/** a beast is carried so long, seconds */
const HOLDS = 1.5;
export const rimW = (d: LakeDef, z: number) => d.west + 5 * sin(z * 0.045 + 1) + 2.4 * sin(z * 0.13);
export const makeLake = (d: LakeDef): Lake => ({
  def: d,
  strain: 0,
  x: 0,
  z: 0,
  still: 0,
  hx: 0,
  hz: 0,
  hr: 0,
  ht: 99,
  cold: 0,
  breaks: 0,
  bx: d.east - 14,
  bz: 70,
  yaw: PI,
  v: 0,
  trail: new Float32Array(BODY * 2).map((_, i) => (i % 2 ? 70 : d.east - 14 + (i / 2) * LINK)),
  knock: 9,
  up: 0,
  love: 0,
  nod: 0,
  over: false,
  seen: false,
  cut: d.nets.map(() => 0),
});
/** nothing but ice under one's feet */
export const onIce = (g: Game, x: number, z: number) => {
  const d = g.lake?.def;
  return !!d && x > rimW(d, z) && x < d.east + 2 && !d.islets.some((q) => hypot(x - q.x, z - q.z) < q.r) && hypot(x - d.pier.x, z - d.pier.z) > d.pier.r;
};
/** The ice gives. The one below throws them up into the air again; wolves come out in a block of ice */
function crack(g: Game, L: Lake) {
  const { b, a, p } = g,
    big = b.on,
    r = big ? 12 : 8;
  Object.assign(L, { hx: p.x, hz: p.z, hr: r, ht: 0, strain: 0, still: -7, cold: 4.5, breaks: L.breaks + 1 });
  Object.assign(L, { bx: p.x, bz: p.z });
  g.ev.push({ type: 'plop', x: p.x, z: p.z, n: big ? b.n : 0 });
  for (const k of g.packs)
    for (const w of k.w) {
      if (w.st !== 'here' || hypot(w.x - p.x, w.z - p.z) > r + (big ? 20 : 4)) continue;
      scare(g, w, 24);
      w.ice = true;
      w.spin = 0;
      w.vy = 7 + w.seed * 4;
      g.ev.push({ type: 'cube', x: w.x, z: w.z });
    }
  // where a net is frozen in, this is just what it needed
  L.def.nets.forEach((q, i) => {
    if (L.cut[i] || hypot(q.x - p.x, q.z - p.z) > r + 4) return;
    L.cut[i] = TICK;
    g.ev.push({ type: 'net', i, x: q.x, z: q.z, left: L.cut.filter((o) => !o).length });
  });
  if (big) {
    b.alt = max(b.alt, 16);
    pour(g);
    b.alt = 0;
    // and not at once again: first she has to let go of it
    g.spent = true;
    for (let i = 0; i < a.n; i++) if (a.st[i] === CHUTE && a.mine[i]) a.vy[i] += 16 + 9 * g.rnd();
    return;
  }
  for (let i = 0; i < a.n; i++) {
    if (a.st[i] !== HERD || !a.mine[i]) continue;
    const dx = a.x[i] - p.x,
      dz = a.z[i] - p.z,
      d = hypot(dx, dz) || 1;
    if (d > r + 3) continue;
    a.st[i] = AIR;
    a.t[i] = 0;
    a.vx[i] = (dx / d) * (5 + 6 * g.rnd());
    a.vz[i] = (dz / d) * (5 + 6 * g.rnd());
    a.vy[i] = 15 + 9 * g.rnd();
    a.spin[i] = 8;
  }
}
/** the ice, before anybody moves: how far apart they run */
export function wide(g: Game, dt: number) {
  const on = onIce(g, g.p.x, g.p.z) && !g.b.on ? 1.55 : 1;
  g.wide += (on - g.wide) * min(1, dt * 1.6);
}
/** the one below swims after them, as far as there is water */
function below(g: Game, L: Lake, dt: number) {
  const { p } = g,
    d = L.def,
    ice = onIce(g, p.x, p.z) || (g.b.on && g.b.alt > 0),
    // it waits for them at the pier as soon as they come near
    near = hypot(p.x - d.pier.x, p.z - d.pier.z) < d.pier.r + 22,
    to = L.up || near ? { x: d.east + 14, z: d.pier.z - 22 } : ice ? { x: p.x - cos(p.yaw) * 7, z: p.z + (g.b.on ? 9 : g.R * 0.72 + 7) } : { x: d.east - 26 + 20 * sin(g.time * 0.13), z: 34 * sin(g.time * 0.19) },
    dx = to.x - L.bx,
    dz = to.z - L.bz,
    l = hypot(dx, dz) || 1,
    v = min(ice || near ? 19 : 9, l * 0.9);
  L.yaw = wrap(L.yaw + wrap(atan2(dz, dx) - L.yaw) * min(1, dt * 2.2));
  L.v += (v - L.v) * min(1, dt * 2);
  let x = L.bx + cos(L.yaw) * L.v * dt,
    z = L.bz + sin(L.yaw) * L.v * dt;
  // round whatever is firm
  for (const q of [...d.islets, d.pier]) {
    const u = x - q.x,
      w = z - q.z,
      e = hypot(u, w) || 1;
    if (e < q.r + 4) {
      x = q.x + (u / e) * (q.r + 4);
      z = q.z + (w / e) * (q.r + 4);
    }
  }
  L.bx = max(x, rimW(d, z) + 5);
  L.bz = z;
  const { trail: T } = L;
  let px = L.bx,
    pz = L.bz;
  for (let i = 0; i < BODY; i++) {
    const u = T[i * 2] - px,
      w = T[i * 2 + 1] - pz,
      e = hypot(u, w) || 1,
      k = i ? LINK / e : 0;
    if (!i || e > LINK) {
      T[i * 2] = px + u * k;
      T[i * 2 + 1] = pz + w * k;
    }
    px = T[i * 2];
    pz = T[i * 2 + 1];
  }
}
export function lake(g: Game, dt: number) {
  const L = g.lake!,
    { b, p, f } = g,
    d = L.def,
    down = !(b.on && b.alt >= 0.5) && g.drop <= 0,
    ice = down && onIce(g, p.x, p.z);
  L.ht += dt;
  L.cold = max(0, L.cold - dt);
  L.knock += dt;
  for (let i = 0; i < L.cut.length; i++) if (L.cut[i]) L.cut[i] += dt;
  // ---- how much it carries ----
  const was = L.strain;
  if (ice && b.on) L.strain += (dt / HOLDS) * (b.t > b.T * 0.6 ? 1 : 0.3);
  else if (ice && hypot(p.vx, p.vz) < 4 && !g.out) {
    L.still += dt;
    // somebody down there wants to know who that is
    if (L.still > 1.7 && L.knock > 6) {
      L.knock = 0;
      g.ev.push({ type: 'knock', x: p.x, z: p.z });
      for (let i = 0; i < g.a.n; i++) if (g.a.st[i] === HERD && hypot(g.a.x[i] - p.x, g.a.z[i] - p.z) < 9) g.a.vy[i] = 0;
    }
    if (L.still > 3) L.strain += dt / 4;
  } else {
    // (after a bath they have a while to shake themselves)
    L.still = L.cold > 0 ? min(0, L.still) : 0;
    L.strain = max(0, L.strain - dt * 0.6);
  }
  if (L.strain > was) {
    L.x = p.x;
    L.z = p.z;
    for (const k of [0.02, 0.35, 0.7]) if (was < k && L.strain >= k) g.ev.push({ type: 'crackle', x: p.x, z: p.z, v: L.strain });
  }
  // out of the sky on to it: that is more than it takes
  if (ice && g.ev.some((e) => e.type === 'slam')) L.strain = 1;
  if (L.strain >= 1) crack(g, L);
  // they shiver
  if (L.cold > 0) for (let i = 0; i < g.a.n; i++) if (g.a.st[i] === HERD) g.a.yaw[i] += (g.tick % 4 < 2 ? 0.11 : -0.11) * min(1, L.cold);
  below(g, L, dt);
  // ---- at the open water ----
  const near = down && hypot(p.x - d.pier.x, p.z - d.pier.z) < d.pier.r + 3;
  if (near && !L.seen) {
    L.seen = true;
    g.ev.push({ type: 'eyes', x: d.east + 14, z: d.pier.z - 22 });
  }
  if (!L.up) {
    const like = near && b.on && (b.kind === SNAKE || b.all) && b.t > b.T;
    // whoever hangs in a net can not come
    const free = L.cut.every((o) => o);
    if (like && !free) shy(g, 'gap', 'net');
    else if (like && strong(g) < d.need) shy(g, 'gap', 'few', d.need);
    L.love = like && free && strong(g) >= d.need ? min(1, L.love + dt / 1.1) : max(0, L.love - dt);
    if (L.love >= 1) {
      L.up = TICK;
      g.ev.push({ type: 'rise', x: d.east + 14, z: d.pier.z - 22 });
    }
    return;
  }
  const was0 = L.up;
  L.up += dt;
  L.nod = max(0, L.nod - dt);
  // whoever still says baa to it gets one back
  if (L.up > 3 && !g.out && g.ev.some((e) => e.type === 'baa') && hypot(L.bx - p.x, L.bz - p.z) < 90) {
    L.nod = 1.6;
    g.ev.push({ type: 'huh', what: 'deep', x: d.east + 14, z: d.pier.z - 22 });
  }
  // the snake has done what it was for: nobody lies in the way of a back that wants to come across
  if (b.on && was0 < 1.9 && L.up >= 1.9) {
    pour(g);
    g.dizzy = 1.4;
  }
  if (!L.over && L.up > 2.6) {
    // it lays its back across
    L.over = true;
    for (let x = d.back.x0; x <= d.back.x1; x += 5) f.isles.push({ x, z: d.back.z, r: 9.5 });
    f.rev++;
    g.ev.push({ type: 'bridge', x: (d.back.x0 + d.back.x1) / 2, z: d.back.z });
    openGate(g, true);
  }
}
/** the net that is still whole near there */
export const netAt = (g: Game, r = 15.5): Spot | null => g.lake?.def.nets.find((q, i) => !g.lake!.cut[i] && hypot(q.x - g.p.x, q.z - g.p.z) < r) ?? null;
export const torn = (g: Game) => g.lake?.cut.filter((o) => o).length ?? 0;
/** how far one is from where it waits */
export const toPier = (g: Game) => (g.lake && !g.lake.up ? hypot(g.p.x - g.lake.def.pier.x, g.p.z - g.lake.def.pier.z) : 1e9);
