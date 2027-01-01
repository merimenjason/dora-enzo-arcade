// Definitely Not Sheep: the bull that falls out of the sky. While the crane flies, 1 makes a bull of it, and bulls do not fly: through a
// roof, on to a pack of wolves, or simply on to the ground.
import { BULL, CRANE } from './sheep-beast.js';
import { TOP, inGap, noLand, type Barn, type Field, type Spot } from './sheep-field.js';
import { TICK, form, openDoor, shove, shy, type Game } from './sheep-game.js';
import { takes } from './sheep-road.js';
import { scare } from './sheep-wolves.js';

const { hypot, min, max, cos, sin, abs } = Math;
/** the number of this deed: charge 1, strike 2, flight 3 */
export const SLAM = 4;
/** what it is falling on: a place, and the door of the barn under it, or -1 */
export interface Onto extends Spot {
  i: number;
}
const high = (b: Barn) => b.tall ?? TOP.ridge;
/** the shut barn with a roof that the bird is over, or will be in a moment. so many metres beside it are still over it */
export function roofUnder(g: Pick<Game, 'f' | 'p'>, more = 9): Barn | null {
  const { p, f } = g,
    x = p.x + p.vx * 0.3,
    z = p.z + p.vz * 0.3;
  let d = 1e9,
    o: Barn | null = null;
  for (const b of f.barns) {
    if (!b.roof || f.doors[b.door].open) continue;
    const c = cos(b.yaw),
      s = sin(b.yaw),
      u = abs((x - b.x) * c + (z - b.z) * s) - b.hx,
      v = abs((z - b.z) * c - (x - b.x) * s) - b.hz,
      e = max(u, v);
    if (e < more && e < d) {
      d = e;
      o = b;
    }
  }
  return o;
}
/** the roof it is on its way to, and will be over if it flies on like this */
export function roofAhead(g: Pick<Game, 'f' | 'p'>, more = 34): Barn | null {
  const o = roofUnder(g, more),
    { p } = g,
    v = hypot(p.vx, p.vz);
  if (!o || roofUnder(g, 2) === o) return o;
  const dx = o.x - p.x,
    dz = o.z - p.z;
  return v > 2 && (dx * p.vx + dz * p.vz) / v > 0 && abs(dx * p.vz - dz * p.vx) / v < max(o.hx, o.hz) ? o : null;
}
/** Asked for while the crane is in the air: it falls as soon as there is something to fall on. Over the void it flies on until then */
export function plunge(g: Game) {
  const { b, p, f } = g;
  // (a little early: it flies on until it is there, unless an arrow says otherwise)
  const on = b.over < 0 ? roofAhead(g) : f.barns.find((q) => q.door === b.over)!;
  if (b.over < 0) b.over = on && !f.doors[on.door].bolt && b.n >= takes(g, f.doors[on.door]) ? on.door : -1;
  else if (on && g.inp.x * (on.x - p.x) + g.inp.z * (on.z - p.z) < -2) b.over = -1;
  if (b.over >= 0 && roofUnder(g, 2)?.door !== b.over) return;
  if (b.deed !== CRANE + 1 || b.dt < 0.2 || b.alt < 2.5 || b.gust || b.job) return;
  const o = roofUnder(g),
    to: Onto = o ? { x: o.x, z: o.z, i: o.door } : { x: p.x + p.vx * 0.22, z: p.z + p.vz * 0.22, i: -1 };
  if (!o && (noLand(f, p.x, p.z) || noLand(f, to.x, to.z) || noLand(f, to.x + 3, to.z) || noLand(f, to.x - 3, to.z))) return;
  form(g, BULL);
  Object.assign(b, { T: min(b.T, 0.46), deed: SLAM, dt: 0, struck: false, onto: to, altv: max(b.altv, 5) });
  g.want = 0;
  g.ev.push({ type: 'plunge', n: b.n });
}
/** one tick of the fall */
export function falling(g: Game) {
  const { b, p, f } = g,
    dt = TICK,
    o = b.onto!,
    q = f.barns.find((k) => k.door === o.i),
    floor = q ? high(q) * 0.72 : 0;
  // it hangs there for a moment, as one does, and then it knows
  if (b.dt < 0.2) b.altv += (3 - b.altv) * min(1, dt * 14);
  else b.altv = max(-78, b.altv - 190 * dt);
  const e = min(1, dt * 12),
    dx = o.x - p.x,
    dz = o.z - p.z,
    d = hypot(dx, dz) || 1,
    v = min(34, d * 7);
  p.vx += ((dx / d) * v - p.vx) * e;
  p.vz += ((dz / d) * v - p.vz) * e;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  b.alt += b.altv * dt;
  if (b.alt > floor || b.altv > 0) return;
  if (q) return roof(g, q, o);
  b.alt = b.altv = 0;
  p.x = o.x;
  p.z = o.z;
  land(g);
}
function roof(g: Game, q: Barn, o: Onto) {
  const { b, f } = g,
    door = f.doors[q.door],
    need = takes(g, door);
  b.alt = high(q) * 0.72;
  // (a door with no number of its own is worn down, as by a charge)
  const worn = door.how === 'ram' && !door.need;
  if (worn) door.hp -= b.n;
  if ((worn ? door.hp <= 0 : b.n >= need) && !door.bolt) {
    openDoor(g, q.door);
    g.stop = 6;
    b.altv = -46;
    b.sqv = -5;
    o.i = -1;
    return;
  }
  // too light: it bounces, and comes down beside it
  if (worn) g.tries.door++;
  else shy(g, 'door', 'few', need);
  g.ev.push({ type: 'clang', x: q.x, z: q.z, left: worn ? door.hp / door.max : 1 });
  g.stop = 3;
  b.sqv = -9;
  b.altv = 34;
  b.dt = 0.2;
  Object.assign(o, beside(f, q, g.safe), { i: -1 });
}
/** firm ground beside it, on the side she came from */
function beside(f: Field, q: Barn, from: Spot): Spot {
  const a = Math.atan2(from.z - q.z, from.x - q.x);
  for (let r = max(q.hx, q.hz) + 7; r < 60; r += 4)
    for (const e of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, 3.14]) {
      const x = q.x + cos(a + e) * r,
        z = q.z + sin(a + e) * r;
      if (!noLand(f, x, z) && !inGap(f, x + 4, z) && !inGap(f, x - 4, z) && !inGap(f, x, z + 4) && !inGap(f, x, z - 4)) return { x, z };
    }
  return { ...from };
}
function land(g: Game) {
  const { b, p } = g,
    s = b.q!.s,
    r = 6 * s + 9;
  b.deed = 0;
  b.onto = null;
  b.cool = 0.22;
  // whoever stands about there climbs in at once
  g.grew = 9;
  b.sqv = -13;
  g.stop = 5;
  p.vx *= 0.2;
  p.vz *= 0.2;
  shove(g, p.x, p.z, r, 24, true);
  // whoever stood there, and whoever saw it
  for (const k of g.packs)
    for (const w of k.w) {
      if (w.st !== 'here' || k.nap) continue;
      const d = hypot(w.x - p.x, w.z - p.z);
      if (d < r || (b.n >= k.need && d < r + 22)) scare(g, w, d < r ? 26 : 15);
    }
  g.ev.push({ type: 'slam', x: p.x, z: p.z, n: b.n });
}
