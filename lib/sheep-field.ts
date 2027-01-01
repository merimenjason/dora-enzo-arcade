// Definitely Not Sheep: the field. What stands on it, how high it is, and who may stand where. A field is a few lists: walls and doors,
// barns, rocks with a crack, gaps with an island, ledges. North is -z, the camera stands in the south.
import { SNAKE, clamp, smooth } from './sheep-beast.js';

const { hypot, sqrt, min, max, cos, sin, abs, PI } = Math;
/** half the size of the meadow, and of the largest field there can be */
export const HX = 118,
  HZ = 88,
  MX = 150,
  MZ = 268;
export interface Wall {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** half as thick */ t: number;
  on: boolean;
  /** which door it is, or -1 */ door: number;
  /** drawn with its barn */ barn?: boolean;
  /** of stone: drawn with its castle */ stone?: boolean;
  /** a palisade: it falls when this door in it opens */ fall?: boolean;
  tent?: boolean;
  of?: number;
  /** knee-high to a bull: it goes right through */ low?: boolean;
}
/** the wolves' machines: a log on wheels; a row of shields; a sling on a hill with water round it; a sheep of wood, high as a house */
export const RAM = 0,
  SHIELDS = 1,
  SLING = 2,
  WOODEN = 3;
export interface Spot {
  x: number;
  z: number;
}
export interface Barn extends Spot {
  yaw: number;
  hx: number;
  hz: number;
  /** a roof that a bird cannot land on, or only four walls */ roof: boolean;
  /** which door is its own */ door: number;
  /** higher than a barn */ tall?: number;
  /** a tower of stone */ stone?: boolean;
}
/** what opens it: horns; a loud voice; the whole loose flock leaning on it; Enzo, from inside; a bull through the roof; Dora, all by herself */
export type How = 'ram' | 'ear' | 'push' | 'latch' | 'roof' | 'solo';
export interface Door extends Spot {
  /** bolted or locked: neither horns nor shoulders nor Enzo open it before that is off */ bolt?: boolean;
  how: How;
  yaw: number;
  /** half as wide */ w: number;
  hp: number;
  max: number;
  open: boolean;
  /** it has been open, and somebody has shut it again */ been?: boolean;
  /** seconds the whole flock has leaned on it */ lean: number;
  /** 0 = every hit takes off as many as the bull is made of. Otherwise so many must hit it at once */ need: number;
}
export interface Rock extends Spot {
  r: number;
  /** a hedge instead of a round lump: half its sizes */ box: { hx: number; hz: number } | null;
  /** the crack: from the mouth to the hollow, or out on the other side */ way: Spot[];
  /** half as wide */ w: number;
  /** a boulder without thorns, so many times as high as the others */ bare?: number;
  /** masonry: a wall with a drain in it, or a house. Drawn with its castle */ stone?: boolean;
  hollow: (Spot & { r: number }) | null;
}
export interface Gap extends Spot {
  r0: number;
  r1: number;
}
/** a round piece of ground with nothing round it; several that overlap are one island */
export interface Isle extends Spot {
  r: number;
}
/** A step down towards the watcher, all across the field: its foot runs along z + amp * sin(x * f + ph). North of it is so much higher */
export interface Ledge {
  z: number;
  h: number;
  amp: number;
  f: number;
  ph: number;
}
/** a crack right across the field, from one fence to the other: its middle winds round z */
export interface Rift {
  z: number;
  /** half as wide */ half: number;
  amp: number;
  f: number;
  ph: number;
  /** torn open */ on: boolean;
  /** a moat that ends there: only east of it */ from?: number;
  /** where one gets over it on foot while the bridge is down */ bridge?: { x: number; w: number; down: boolean };
}
/** this crack is no crack here: it does not come so far, or a bridge lies over it */
export const dry = (q: Rift, x: number) => (q.from !== undefined && x < q.from) || (!!q.bridge?.down && abs(x - q.bridge.x) < q.bridge.w);
export interface Gate extends Spot {
  /** the way out */ ux: number;
  uz: number;
  open: boolean;
  /** they are on their way out */ pass: boolean;
  /** opens for so many; 0 = for three bells */ need: number;
  how: How;
}
export interface Field {
  hx: number;
  hz: number;
  walls: Wall[];
  barns: Barn[];
  doors: Door[];
  rocks: Rock[];
  gaps: Gap[];
  /** houses: no beast walks through their corners */ blocks: (Spot & { hx: number; hz: number })[];
  /** a wind that blows whatever flies back to the west, east of this line, as long as they are too light for it */ gale?: { x: number; need: number; on: boolean; /** what makes it: when this door is open it is over */ door: number };
  /** if there are any, there is ground only here, and air everywhere else */ isles: Isle[];
  ledges: Ledge[];
  /** cracks right across */ rifts: Rift[];
  /** a crust of snow that carries nobody but Dora alone */ thin: Isle[];
  /** a net across it: no bird north of this line as long as it hangs */ net?: { z: number; on: boolean };
  /** the whole field climbs to the north: so much for each step */ tilt: number;
  gate: Gate;
  /** tents: in the way until the wind takes them */ tents: Spot[];
  /** where a bull has gone through the fence round it all: there one may stand a little way outside */ holes: Spot[];
  /** changes when something opens */ rev: number;
  /** the first of each: the meadow has only one, and its tests ask for them by name */ barn: Barn;
  door: Door;
  rock: Rock;
  gap: Gap;
  den: Spot;
}
/** How high things are, for the rules and for the picture: a barn's walls, its ridge, the thorns with their vines, the fence */
export const TOP = { wall: 7.8, ridge: 15, thorns: 13, fence: 3 };
export const place = (b: { x: number; z: number; yaw: number }, u: number, v: number): Spot => ({
  x: b.x + cos(b.yaw) * u - sin(b.yaw) * v,
  z: b.z + sin(b.yaw) * u + cos(b.yaw) * v,
});
export const wall = (a: Spot, b: Spot, door = -1): Wall => ({ ax: a.x, az: a.z, bx: b.x, bz: b.z, t: 0.7, on: true, door });
/** puts up a barn (or four walls) with a door at its u end */
export function addBarn(f: Field, x: number, z: number, yaw: number, hx: number, hz: number, need: number, o: { w?: number; hp?: number; roof?: boolean; how?: How; low?: boolean; tall?: number; stone?: boolean } = {}) {
  const w = o.w ?? 8.5,
    d = f.doors.length,
    b: Barn = { x, z, yaw, hx, hz, roof: o.roof ?? true, door: d, tall: o.tall, stone: o.stone },
    c = [place(b, hx, -hz), place(b, -hx, -hz), place(b, -hx, hz), place(b, hx, hz)],
    d0 = place(b, hx, -w),
    d1 = place(b, hx, w);
  f.barns.push(b);
  f.walls.push(wall(c[0], c[1]), wall(c[1], c[2]), wall(c[2], c[3]), wall(c[0], d0), wall(d1, c[3]), wall(d0, d1, d));
  for (const w of f.walls.slice(-6)) Object.assign(w, { barn: true, low: !!o.low });
  const hp = o.hp ?? need;
  f.doors.push({ lean: 0, how: o.how ?? 'ram', ...place(b, hx, 0), yaw, w, hp, max: hp, open: false, need });
  if (o.how === 'roof') {
    // no door: what one is after is the middle of its roof
    Object.assign(f.doors[d], { x, z });
    for (const q of f.walls.slice(-6)) Object.assign(q, { of: d, door: -1 });
  }
  return b;
}
/** a door by itself, in a wall that is built round it */
export function addDoor(f: Field, x: number, z: number, yaw: number, w: number, need: number, how: How = 'ram') {
  const o = { x, z, yaw };
  f.walls.push(wall(place(o, 0, -w), place(o, 0, w), f.doors.length));
  f.doors.push({ lean: 0, how, ...o, w, hp: need, max: need, open: false, need });
}
export function empty(hx: number, hz: number, gate: Partial<Gate> & Spot): Field {
  const f = {
    hx,
    hz,
    walls: [],
    barns: [],
    doors: [],
    rocks: [],
    gaps: [],
    blocks: [],
    isles: [],
    ledges: [],
    rifts: [],
    thin: [],
    tilt: 0,
    tents: [],
    holes: [],
    gate: { ux: 1, uz: 0, open: false, pass: false, need: 0, how: 'ram', ...gate },
    rev: 0,
    den: { x: 0, z: 0 },
  } as unknown as Field;
  return f;
}
/** four sides that nobody walks through */
export function addTent(f: Field, x: number, z: number) {
  const c = [
    { x: x - 5, z: z - 4 },
    { x: x + 5, z: z - 4 },
    { x: x + 5, z: z + 4 },
    { x: x - 5, z: z + 4 },
  ];
  // (as walls of a barn they are not drawn as logs)
  c.forEach((q, i) => f.walls.push({ ...wall(q, c[(i + 1) % 4]), barn: true, tent: true }));
  f.tents.push({ x, z });
}
/** out of a box, and so far away from it */
export function aside(p: Spot, q: Field['blocks'][number], r: number) {
  const u = p.x - q.x,
    v = p.z - q.z,
    ex = max(0, abs(u) - q.hx),
    ez = max(0, abs(v) - q.hz),
    d = hypot(ex, ez);
  if (d >= r) return;
  if (d > 1e-4) {
    const k = (r - d) / d;
    p.x += Math.sign(u) * ex * k;
    p.z += Math.sign(v) * ez * k;
  } else if (q.hx - abs(u) < q.hz - abs(v)) p.x = q.x + (Math.sign(u) || 1) * (q.hx + r);
  else p.z = q.z + (Math.sign(v) || 1) * (q.hz + r);
}
/** the first of each by name */
export const named = (f: Field) => Object.assign(f, { barn: f.barns[0], door: f.doors[0], rock: f.rocks[0], gap: f.gaps[0] });
export function makeField(): Field {
  const f = empty(HX, HZ, { x: HX, z: 30 });
  // the barn's doors look at the middle of the meadow and at the camera
  addBarn(f, -76, -26, 0.72, 16, 13, 0, { hp: 240 });
  f.rocks.push({
    x: 84,
    z: -36,
    r: 33,
    box: null,
    w: 3.5,
    way: [
      { x: 50, z: -4 },
      { x: 59, z: -13 },
      { x: 72, z: -13 },
      { x: 76, z: -21 },
      { x: 70, z: -30 },
      { x: 77, z: -38 },
      { x: 88, z: -41 },
    ],
    hollow: { x: 91, z: -42, r: 15.5 },
  });
  f.gaps.push({ x: -44, z: 52, r0: 16, r1: 33 });
  f.den = { x: 4, z: -68 };
  return named(f);
}
/** how far outside a rock, below 0 inside; nx, nz point out */
export const out = { d: 0, nx: 0, nz: 0 };
export function off(q: Rock, x: number, z: number) {
  const dx = x - q.x,
    dz = z - q.z;
  if (!q.box) {
    const l = hypot(dx, dz) || 1;
    out.d = l - q.r;
    out.nx = dx / l;
    out.nz = dz / l;
    return out.d;
  }
  const ex = abs(dx) - q.box.hx,
    ez = abs(dz) - q.box.hz,
    sx = dx < 0 ? -1 : 1,
    sz = dz < 0 ? -1 : 1;
  if (ex > 0 && ez > 0) {
    out.d = hypot(ex, ez);
    out.nx = (ex / out.d) * sx;
    out.nz = (ez / out.d) * sz;
  } else if (ex > ez) {
    out.d = ex;
    out.nx = sx;
    out.nz = 0;
  } else {
    out.d = ez;
    out.nx = 0;
    out.nz = sz;
  }
  return out.d;
}
/** the nearest rock, gap, door: there are only a few, far from each other */
export function rockAt(f: Field, x: number, z: number): Rock | null {
  if (f.rocks.length < 2) return f.rocks[0] ?? null;
  let d = 1e9,
    o: Rock | null = null;
  for (const q of f.rocks) {
    const e = off(q, x, z);
    if (e < d) {
      d = e;
      o = q;
    }
  }
  return o;
}
const nearest = <T extends Spot>(L: T[], x: number, z: number): T | null => {
  let d = 1e9,
    o: T | null = null;
  for (const q of L) {
    const e = hypot(q.x - x, q.z - z);
    if (e < d) {
      d = e;
      o = q;
    }
  }
  return o;
};
export const gapAt = (f: Field, x: number, z: number) => nearest(f.gaps, x, z);
/** the nearest door that is still shut */
export function doorAt(f: Field, x: number, z: number): Door | null {
  let d = 1e9,
    o: Door | null = null;
  for (const q of f.doors) {
    const e = hypot(q.x - x, q.z - z);
    if (!q.open && e < d) {
      d = e;
      o = q;
    }
  }
  return o;
}
/** the nearest place on the way through the nearest rock: which leg, how far off, and the place */
export function onWay(f: Field, x: number, z: number, q = rockAt(f, x, z)) {
  let d = 1e9,
    leg = 0,
    px = 0,
    pz = 0,
    u = 0;
  const way = q ? q.way : [];
  for (let i = 0; i < way.length - 1; i++) {
    const a = way[i],
      b = way[i + 1],
      dx = b.x - a.x,
      dz = b.z - a.z,
      t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1),
      qx = a.x + dx * t,
      qz = a.z + dz * t,
      e = hypot(x - qx, z - qz);
    if (e < d) {
      d = e;
      leg = i;
      px = qx;
      pz = qz;
      u = t;
    }
  }
  return { d, leg, x: px, z: pz, u };
}
const inHollow = (q: Rock, x: number, z: number, more = 0) => !!q.hollow && hypot(x - q.hollow.x, z - q.hollow.z) < q.hollow.r + more;
/** 0 = outside, 1 = in the crack, 2 = in the hollow */
export function inRock(f: Field, x: number, z: number) {
  for (const q of f.rocks) {
    if (inHollow(q, x, z)) return 2;
    if (off(q, x, z) < 0) return onWay(f, x, z, q).d < q.w + 1.5 ? 1 : 0;
  }
  return 0;
}
/** no ground here, but for the islands */
export function offIsle(f: Field, x: number, z: number) {
  if (!f.isles.length) return false;
  for (const q of f.isles) if ((x - q.x) ** 2 + (z - q.z) ** 2 < q.r * q.r) return false;
  return true;
}
/** what comes down here does not stay: it is over the water, or on the very brink */
export const sinks = (f: Field, x: number, z: number) => f.isles.length > 0 && shore(f, x, z) > -1;
/** how far from the brink of the islands: below 0 on firm ground */
export const shore = (f: Field, x: number, z: number) => f.isles.reduce((d, q) => min(d, hypot(x - q.x, z - q.z) - q.r), 1e9);
/** how far from the middle of a crack */
export const across = (q: Rift, x: number, z: number) => z - q.z - q.amp * sin(x * q.f + q.ph);
/** the crack one stands in, if any */
export const riftAt = (f: Field, x: number, z: number, more = 0): Rift | null => f.rifts.find((q) => q.on && abs(across(q, x, z)) < q.half + more && !dry(q, x)) ?? null;
export const onThin = (f: Field, x: number, z: number, more = 0): Isle | null => f.thin.find((q) => (x - q.x) ** 2 + (z - q.z) ** 2 < (q.r + more) ** 2) ?? null;
export const inRift = (f: Field, x: number, z: number) => !!riftAt(f, x, z);
export const inGap = (f: Field, x: number, z: number) => {
  if (offIsle(f, x, z) || riftAt(f, x, z) || onThin(f, x, z)) return true;
  for (const g of f.gaps) {
    const d = hypot(x - g.x, z - g.z);
    if (d > g.r0 && d < g.r1) return true;
  }
  return false;
};
const within = (b: Barn, x: number, z: number, more: number) => {
  const c = cos(b.yaw),
    s = sin(b.yaw),
    dx = x - b.x,
    dz = z - b.z;
  return abs(dx * c + dz * s) < b.hx + more && abs(dz * c - dx * s) < b.hz + more;
};
/** inside a barn's four walls */
export const inBarn = (f: Field, x: number, z: number, more = 0) => f.barns.some((b) => within(b, x, z, more));
export const barnAt = (f: Field, x: number, z: number, more = 0) => f.barns.find((b) => within(b, x, z, more)) ?? null;
/** How high it is here, as it is drawn: 0 = open ground. The one answer for the bird, for the ring and for the picture: whoever is higher
 *  than this crosses it, and nothing else ever stops a bird */
export function top(f: Field, x: number, z: number) {
  for (const b of f.barns)
    if (within(b, x, z, 1.2)) {
      if (b.roof && f.doors[b.door].open && f.doors[b.door].how === 'roof') continue;
      if (b.roof && !f.doors[b.door].open) return (b.tall ?? TOP.ridge) - abs((z - b.z) * cos(b.yaw) - (x - b.x) * sin(b.yaw)) * 0.55;
      if (!within(b, x, z, -1.2)) return TOP.wall;
    }
  for (const q of f.rocks) if (off(q, x, z) < 0.5 || inHollow(q, x, z, 0.5)) return TOP.thorns;
  return 0;
}
/** nothing to stand on here: a bird glides on */
export const noLand = (f: Field, x: number, z: number) => inGap(f, x, z) || abs(x) > f.hx - 3 || abs(z) > f.hz - 3 || top(f, x, z) > 0;
/** so long is the slope of a ledge */
export const SLOPE = 5;
/** how far up from the foot of a ledge: below 0 one stands under it, over SLOPE above it */
export const above = (l: Ledge, x: number, z: number) => l.z + l.amp * sin(x * l.f + l.ph) - z;
/** how high the ground is, for the picture. The rules know only above and below */
export function ground(f: Field, x: number, z: number) {
  let y = -f.tilt * z;
  for (const l of f.ledges) y += l.h * smooth(above(l, x, z) / SLOPE);
  return y;
}
/** on the slope of a ledge: nobody stands here */
export function onSlope(f: Field, x: number, z: number): Ledge | null {
  for (const l of f.ledges) {
    const e = above(l, x, z);
    if (e > 0 && e < SLOPE) return l;
  }
  return null;
}
/** on which step one stands: 0 = under all ledges */
export const level = (f: Field, x: number, z: number) => {
  let n = 0;
  for (const l of f.ledges) if (above(l, x, z) > SLOPE / 2) n++;
  return n;
};
/** The snake finds the crack by itself: near a mouth, or inside, this is where its head goes. to: 1 = in, -1 = out, 0 = it is free */
export function slip(f: Field, x: number, z: number, dx: number, dz: number, to: number, r: number) {
  const q = rockAt(f, x, z);
  if (!q || !q.way.length) return null;
  const L = q.way,
    n = L.length - 1,
    at = inRock(f, x, z),
    w = onWay(f, x, z, q),
    way = (s: number, far: number): Spot & { to: number } => {
      // a point so far on along the way, round the bends
      let i = w.leg,
        u = w.u,
        left = far;
      for (;;) {
        const a = L[i],
          b = L[i + 1],
          l = hypot(b.x - a.x, b.z - a.z),
          rest = (s > 0 ? 1 - u : u) * l;
        if (left <= rest || (s > 0 ? i === n - 1 : i === 0)) {
          const e = clamp(u + (s * left) / l, -0.6, 1.6),
            px = a.x + (b.x - a.x) * e - x,
            pz = a.z + (b.z - a.z) * e - z,
            d = hypot(px, pz) || 1;
          return { x: px / d, z: pz / d, to: s };
        }
        left -= rest;
        i += s;
        u = s > 0 ? 0 : 1;
      }
    },
    still = !dx && !dz;
  if (at === 1) {
    if (still) return { x: 0, z: 0, to };
    const a = L[w.leg],
      b = L[w.leg + 1],
      l = hypot(b.x - a.x, b.z - a.z),
      along = ((b.x - a.x) * dx + (b.z - a.z) * dz) / l,
      // from the mouth to the other end, all in all
      all = ((L[n].x - L[0].x) * dx + (L[n].z - L[0].z) * dz) / hypot(L[n].x - L[0].x, L[n].z - L[0].z);
    if (!to) to = along >= 0 ? 1 : -1;
    // only who really wants to go back goes back
    else if (all * to < -0.3 && along * to < 0.3) to = -to;
    return way(to, 3 + r);
  }
  if (still) return null;
  // pressed against the thorns it feels its way along them to the crack: out is as easy as in
  const feel = (cx: number, cz: number, m: Spot, nx: number, nz: number) => {
    const a = Math.atan2(z - cz, x - cx),
      e = Math.atan2(sin(Math.atan2(m.z - cz, m.x - cx) - a), cos(Math.atan2(m.z - cz, m.x - cx) - a)),
      s = e >= 0 ? 1 : -1;
    return { x: -sin(a) * s + nx * 0.12, z: cos(a) * s + nz * 0.12, to: 0, a: abs(e) };
  };
  if (at === 0) {
    // the mouth, or the nearer one of two
    const far = !q.hollow && hypot(L[n - 1].x - x, L[n - 1].z - z) < hypot(L[1].x - x, L[1].z - z),
      m = far ? L[n - 1] : L[1],
      first = far ? w.leg === n - 1 : !w.leg,
      s = far ? -1 : 1,
      d = hypot(m.x - x, m.z - z);
    // it points at the mouth, more or less, and is near: first in front of it, then in
    if (d < 23 + r && (first || w.d < q.w) && ((m.x - x) * dx + (m.z - z) * dz) / (d || 1) > (d < 7 ? 0.1 : 0.5)) return way(s, first ? max(1.5, 4 + r - w.d) : 4 + r);
    off(q, x, z);
    const { nx, nz } = out;
    if (out.d < r + 2.5 && dx * nx + dz * nz < -0.3) {
      if (q.box) {
        const t = (m.x - x) * -nz + (m.z - z) * nx,
          e = t >= 0 ? 1 : -1;
        if (d < 30) return { x: -nz * e + nx * 0.12, z: nx * e + nz * 0.12, to: 0 };
      } else {
        const o = feel(q.x, q.z, m, nx, nz);
        if (o.a < 1.3) return o;
      }
    }
    return null;
  }
  // in the hollow: anywhere near the mouth of the way out, going more or less that way, or pressed against the thorns
  const h = q.hollow!,
    e = L[n - 1],
    d = hypot(e.x - x, e.z - z),
    l = hypot(x - h.x, z - h.z) || 1,
    nx = (x - h.x) / l,
    nz = (z - h.z) / l,
    go = (dx * (e.x - h.x) + dz * (e.z - h.z)) / hypot(e.x - h.x, e.z - h.z),
    pressed = l > h.r - min(r, 4) - 2.5 && dx * nx + dz * nz > 0.3;
  if (d < 8 + r && (go > 0.25 || pressed)) return way(-1, max(1.5, 4 + r - w.d * 1.5));
  return pressed ? feel(h.x, h.z, e, -nx, -nz) : null;
}
/** what stopped somebody: 0 nothing, 1 a wall, 2 a shut door, 3 a rock, 4 a gap, 5 a ledge; and which door */
export let hit = 0;
export let hitDoor = -1;
/** the last wall of all that stopped somebody */
export let hitWall: Wall | null = null;
/** so far on either side of the middle of a hole, and so far out */
export const HOLE = 9,
  OUTSIDE = 9;
/** puts p back where it may stand. r = its radius; how = 9 loose, a beast's number, or -1 for somebody small in the crack */
export function keep(f: Field, p: Spot, r: number, how: number, fly = false, alt = 0) {
  hit = 0;
  hitWall = null;
  for (const w of f.walls) {
    if (!w.on || alt > TOP.wall) continue;
    // (nowhere near: most of them)
    const M = r + w.t;
    if ((p.x < w.ax - M && p.x < w.bx - M) || (p.x > w.ax + M && p.x > w.bx + M) || (p.z < w.az - M && p.z < w.bz - M) || (p.z > w.az + M && p.z > w.bz + M)) continue;
    const dx = w.bx - w.ax,
      dz = w.bz - w.az,
      t = clamp(((p.x - w.ax) * dx + (p.z - w.az) * dz) / (dx * dx + dz * dz), 0, 1),
      ex = p.x - w.ax - dx * t,
      ez = p.z - w.az - dz * t,
      d = hypot(ex, ez),
      m = r + w.t;
    if (d < m) {
      const k = d > 1e-4 ? (m - d) / d : 0;
      p.x += ex * k;
      p.z += ez * k;
      if (w.door >= 0) hitDoor = w.door;
      if (!hitWall || w.door >= 0) hitWall = w;
      hit = max(hit, w.door >= 0 ? 2 : 1);
    }
  }
  if (alt < TOP.thorns)
    for (const q of f.rocks) {
      const h = q.hollow,
        d = off(q, p.x, p.z),
        hd = h ? hypot(p.x - h.x, p.z - h.z) : 1e9;
      if (d >= r && !(h && hd < h.r)) continue;
      const inside = !!h && hd < h.r + 1,
        thin = how === SNAKE || how === -1;
      if (inside || thin) {
        const w = onWay(f, p.x, p.z, q),
          room = thin ? max(0.6, q.w - r * 0.6) : -1,
          hr = h ? h.r - min(r, 4) : -1;
        if (hd > hr && w.d > room) {
          // into the crack, into the hollow or out of the rock: whatever is nearest
          const a = room > 0 ? w.d - room : 1e9,
            b = h ? hd - hr : 1e9,
            c = d < r && !inside ? r - d : 1e9;
          if (c <= a && c <= b) {
            p.x += out.nx * c;
            p.z += out.nz * c;
          } else if (a <= b) {
            p.x += ((w.x - p.x) / w.d) * a;
            p.z += ((w.z - p.z) / w.d) * a;
          } else {
            p.x += ((h!.x - p.x) / hd) * b;
            p.z += ((h!.z - p.z) / hd) * b;
          }
          hit = max(hit, 3);
        }
      } else {
        p.x += out.nx * (r - d);
        p.z += out.nz * (r - d);
        hit = max(hit, 3);
      }
    }
  if (!fly)
    for (const g of f.gaps) {
      const dx = p.x - g.x,
        dz = p.z - g.z,
        d = hypot(dx, dz) || 1,
        m = min(r, 3),
        lo = g.r0 - m,
        hi = g.r1 + m;
      if (d > lo && d < hi) {
        const to = d - lo < hi - d ? lo : hi;
        p.x = g.x + (dx / d) * to;
        p.z = g.z + (dz / d) * to;
        hit = max(hit, 4);
      }
    }
  if (!fly && f.isles.length) {
    const m = min(r, 3);
    let e = 1e9,
      o: Isle | null = null;
    for (const q of f.isles) {
      const d = hypot(p.x - q.x, p.z - q.z) - q.r + m;
      if (d < e) {
        e = d;
        o = q;
      }
      if (d <= 0) break;
    }
    if (e > 0 && o) {
      const k = (o.r - m) / (hypot(p.x - o.x, p.z - o.z) || 1);
      p.x = o.x + (p.x - o.x) * k;
      p.z = o.z + (p.z - o.z) * k;
      hit = max(hit, 4);
    }
  }
  if (!fly) {
    for (const q of f.rifts) {
      const e = across(q, p.x, p.z),
        m = q.half + min(r, 3);
      if (!q.on || abs(e) >= m || dry(q, p.x)) continue;
      p.z += e > 0 ? m - e : -m - e;
      hit = max(hit, 4);
    }
    for (const q of f.thin) {
      const dx = p.x - q.x,
        dz = p.z - q.z,
        d = hypot(dx, dz) || 1,
        m = q.r + min(r, 3);
      if (d >= m) continue;
      p.x += (dx / d) * (m - d);
      p.z += (dz / d) * (m - d);
      hit = max(hit, 4);
    }
  }
  // a beast neither climbs a ledge nor goes down it, but for the snake in its crack. The loose ones slide
  if (how >= 0 && how < 9 && f.ledges.length && !(how === SNAKE && inRock(f, p.x, p.z) === 1))
    for (const l of f.ledges) {
      const e = above(l, p.x, p.z),
        m = min(r, 3);
      if (e <= -m || e >= SLOPE + m) continue;
      p.z += e > SLOPE / 2 ? e - SLOPE - m : e + m;
      hit = max(hit, 5);
    }
  const { gate } = f;
  if (gate.pass) {
    const u = (p.x - gate.x) * gate.ux + (p.z - gate.z) * gate.uz;
    if (u > -8) {
      // out through the gate, and nowhere else
      if (abs(u) < 3) {
        const v = (p.z - gate.z) * gate.ux - (p.x - gate.x) * gate.uz,
          to = clamp(v, -6.2, 6.2) - v;
        p.x -= gate.uz * to;
        p.z += gate.ux * to;
      }
      return;
    }
  }
  // the fence: lower than any bird. Out there the wind waits
  const mx = f.hx - r + (alt > TOP.fence ? 16 + r : 0),
    mz = f.hz - r + (alt > TOP.fence ? 16 + r : 0);
  if (abs(p.x) > mx && !through(f, p, mx, 0)) {
    p.x = clamp(p.x, -mx, mx);
    hit = max(hit, 1);
  }
  if (abs(p.z) > mz && !through(f, p, 0, mz)) {
    p.z = clamp(p.z, -mz, mz);
    hit = max(hit, 1);
  }
}
/** beyond the fence where a hole is: between its posts, and not far */
function through(f: Field, p: Spot, mx: number, mz: number) {
  for (const h of f.holes) {
    const u = mx ? p.z - h.z : p.x - h.x;
    if ((mx ? h.x * p.x : h.z * p.z) <= 0 || abs(mx ? abs(h.x) - f.hx : abs(h.z) - f.hz) > 1 || abs(u) > HOLE + 2) continue;
    const to = clamp(u, 2 - HOLE, HOLE - 2) - u;
    if (mx) {
      p.z += to;
      p.x = clamp(p.x, -mx - OUTSIDE, mx + OUTSIDE);
    } else {
      p.x += to;
      p.z = clamp(p.z, -mz - OUTSIDE, mz + OUTSIDE);
    }
    return true;
  }
  return false;
}
/** out of the crack: the nearer end, and the way there */
export function wayOut(f: Field, x: number, z: number, to: 0 | 1 | -1 = -1) {
  const q = rockAt(f, x, z)!,
    w = onWay(f, x, z, q),
    L = q.way,
    end = to >= 0 ? to : w.leg + w.u < (L.length - 1) / 2 ? 0 : 1,
    n = L[end ? min(L.length - 1, w.leg + 1) : w.leg],
    dx = n.x - x,
    dz = n.z - z,
    d = sqrt(dx * dx + dz * dz) || 1;
  return { x: dx / d, z: dz / d, end };
}
export const TURN = PI * 2;
