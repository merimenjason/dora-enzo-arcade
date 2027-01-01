// Definitely Not Sheep: how a sheep comes to Dora. Whoever can go straight goes straight; whoever has a wall between follows a simple
// field of ways round it; whom that does not bring there in time jumps the wall.
import { MX, MZ, SLOPE, above, across, dry, hit, inRock, offIsle, keep, level, rockAt, type Field } from './sheep-field.js';

const { hypot, min, max, floor, ceil } = Math;
const side = (ax: number, az: number, bx: number, bz: number, x: number, z: number) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
/** how near the line from a to b comes to a point */
function off(ax: number, az: number, bx: number, bz: number, x: number, z: number) {
  const dx = bx - ax,
    dz = bz - az,
    t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return hypot(x - ax - dx * t, z - az - dz * t);
}
/** does the line from a to b touch this box? */
function cross(x0: number, z0: number, x1: number, z1: number, ax: number, az: number, bx: number, bz: number) {
  let t0 = 0,
    t1 = 1;
  for (const [p, d, lo, hi] of [
    [ax, bx - ax, x0, x1],
    [az, bz - az, z0, z1],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (p < lo || p > hi) return false;
      continue;
    }
    const a = (lo - p) / d,
      b = (hi - p) / d;
    t0 = max(t0, min(a, b));
    t1 = min(t1, max(a, b));
  }
  return t0 < t1;
}
/** where the way from a to b first meets a wall that stands: 0..1, or -1; and whether that is only a low fence */
export function meets(f: Field, ax: number, az: number, bx: number, bz: number): { u: number; low: boolean } | null {
  let u = 2,
    low = false;
  for (const w of f.walls) {
    if (!w.on) continue;
    const p = side(w.ax, w.az, w.bx, w.bz, ax, az),
      q = side(w.ax, w.az, w.bx, w.bz, bx, bz);
    if (p * q >= 0 || side(ax, az, bx, bz, w.ax, w.az) * side(ax, az, bx, bz, w.bx, w.bz) >= 0) continue;
    const e = p / (p - q);
    if (e < u) {
      u = e;
      low = !!w.low;
    }
  }
  return u < 2 ? { u, low } : null;
}
/** nothing between the two: no wall, no thorns, no gap */
export function clear(f: Field, ax: number, az: number, bx: number, bz: number) {
  for (const w of f.walls)
    if (w.on && side(ax, az, bx, bz, w.ax, w.az) * side(ax, az, bx, bz, w.bx, w.bz) < 0 && side(w.ax, w.az, w.bx, w.bz, ax, az) * side(w.ax, w.az, w.bx, w.bz, bx, bz) < 0) return false;
  for (const g of f.gaps) {
    const da = hypot(ax - g.x, az - g.z),
      db = hypot(bx - g.x, bz - g.z),
      mid = (g.r0 + g.r1) / 2;
    if (da < mid !== db < mid) return false;
    if (da > mid && off(ax, az, bx, bz, g.x, g.z) < mid) return false;
  }
  for (const q of f.rifts) if (q.on && across(q, ax, az) * across(q, bx, bz) < 0 && !(dry(q, ax) && dry(q, bx))) return false;
  for (const q of f.thin) if (off(ax, az, bx, bz, q.x, q.z) < q.r - 1.5) return false;
  if (f.isles.length) {
    const n = ceil(hypot(bx - ax, bz - az) / 2.5);
    for (let i = 0; i <= n; i++) if (offIsle(f, ax + ((bx - ax) * i) / (n || 1), az + ((bz - az) * i) / (n || 1))) return false;
  }
  if (f.rocks.length) {
    const ra = inRock(f, ax, az),
      rb = inRock(f, bx, bz);
    if (ra !== rb || (ra === 1 && hypot(ax - bx, az - bz) > 4)) return false;
    if (ra === 0) {
      for (const q of f.rocks)
        if (!q.box) {
          if (off(ax, az, bx, bz, q.x, q.z) < q.r - 2) return false;
        } else if (cross(q.x - q.box.hx + 1, q.z - q.box.hz + 1, q.x + q.box.hx - 1, q.z + q.box.hz - 1, ax, az, bx, bz)) return false;
    } else if (rockAt(f, ax, az) !== rockAt(f, bx, bz)) return false;
  }
  // down a ledge they come by themselves, up it nobody can
  for (const l of f.ledges) if (above(l, ax, az) < 0 && above(l, bx, bz) > SLOPE / 2) return false;
  return true;
}
const CELL = 3,
  W = ceil((MX * 2) / CELL),
  H = ceil((MZ * 2) / CELL),
  cell = (x: number, z: number) => min(H - 1, max(0, floor((z + MZ) / CELL))) * W + min(W - 1, max(0, floor((x + MX) / CELL)));
export interface Ways {
  free: Uint8Array;
  /** on which step of the ledges */ step: Int8Array;
  far: Int16Array;
  todo: Int16Array;
  /** for which state of the meadow, and from which cell */ of: string;
  from: number;
}
export const makeWays = (): Ways => ({ free: new Uint8Array(W * H), step: new Int8Array(W * H), far: new Int16Array(W * H), todo: new Int16Array(W * H), of: '', from: -1 });
/** another one for the same meadow: where one can walk is worked out only once for both */
export const alsoWays = (w: Ways): Ways => ({ free: w.free, step: w.step, far: new Int16Array(W * H), todo: w.todo, of: '', from: -1 });
const q = { x: 0, z: 0 };
/** the steps from every place to here */
export function ways(w: Ways, f: Field, x: number, z: number, bad?: (x: number, z: number) => boolean) {
  const of = `${f.rev}`;
  if (w.of !== of) {
    w.of = of;
    w.from = -1;
    for (let i = 0; i < w.free.length; i++) {
      q.x = ((i % W) + 0.5) * CELL - MX;
      q.z = (floor(i / W) + 0.5) * CELL - MZ;
      keep(f, q, 0.9, 9);
      // beyond the fence is nothing
      w.free[i] = hit || bad?.(((i % W) + 0.5) * CELL - MX, (floor(i / W) + 0.5) * CELL - MZ) ? 0 : 1;
      w.step[i] = level(f, ((i % W) + 0.5) * CELL - MX, (floor(i / W) + 0.5) * CELL - MZ);
    }
  }
  const c = cell(x, z);
  if (c === w.from) return;
  w.from = c;
  w.far.fill(-1);
  let a = 0,
    b = 0;
  w.todo[b++] = c;
  w.far[c] = 0;
  while (a < b) {
    const i = w.todo[a++],
      u = i % W,
      v = floor(i / W);
    for (const [e, g] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (u + e < 0 || u + e >= W || v + g < 0 || v + g >= H) continue;
      const j = i + e + g * W;
      // (from there to here must not go up)
      if (w.far[j] >= 0 || !w.free[j] || w.step[j] < w.step[i]) continue;
      w.far[j] = w.far[i] + 1;
      w.todo[b++] = j;
    }
  }
}
/** which way from here; null = there is none on foot */
export function lead(w: Ways, x: number, z: number): { x: number; z: number } | null {
  const c = cell(x, z),
    u = c % W,
    v = floor(c / W);
  let best = w.far[c] < 0 ? 1e9 : w.far[c],
    to = -1;
  for (let g = -1; g <= 1; g++)
    for (let e = -1; e <= 1; e++) {
      if ((!e && !g) || u + e < 0 || u + e >= W || v + g < 0 || v + g >= H) continue;
      const j = c + e + g * W,
        d = w.far[j];
      // not across a corner
      if (d < 0 || d >= best || w.step[j] > w.step[c] || (e && g && (!w.free[c + e] || !w.free[c + g * W]))) continue;
      best = d;
      to = j;
    }
  if (to < 0) return null;
  const dx = ((to % W) + 0.5) * CELL - MX - x,
    dz = (floor(to / W) + 0.5) * CELL - MZ - z,
    l = hypot(dx, dz) || 1;
  return { x: dx / l, z: dz / l };
}
/** how many steps it is on foot from there to where she is; -1 = there is no way */
export const steps = (w: Ways, x: number, z: number) => w.far[cell(x, z)];
