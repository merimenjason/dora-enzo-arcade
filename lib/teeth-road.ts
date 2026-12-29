// The Road Has Teeth: the serpents. A road is a list of stretches; from it come its bends, humps, rolls and everything lying
// on it. The body is then built outwards from the car, node by node, so it can writhe as it likes far ahead and can never
// push the car or the camera. No DOM, no randomness of its own.
// Along the road (S) is metres on screen. Across it (d, left is plus) is the car's own metres, drawn SIDE times larger.

export const TICK = 1 / 60,
  DS = 4,
  SIDE = 2,
  HALF = 5,
  LIP = 1.15;
/** how far ahead the rules build the body; past that only the picture does */
export const NEAR = 380;
export const { sin, cos, abs, hypot, PI, exp, min, max, sign } = Math;
export const clamp = (a: number, l: number, h: number) => max(l, min(h, a));
export const smooth = (a: number, b: number, x: number) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What a stretch of road can be, besides long and bent. */
export interface Opt {
  /** pitch in degrees */ p?: number;
  /** waviness: whole humps */ w?: number;
  /** a full loop */ loop?: 1;
  /** rib arches overhead */ arch?: 1;
  tag?: string;
  /** whole turns about her own length over this stretch (0.5 leaves you upside down) */ roll?: number;
  /** wet scales: a slide runs on */ wet?: 1;
  /** high walls that hold a sliding car */ wall?: 1;
  /** a hump that throws you, with rings above it: how steep, in degrees */ crest?: number;
  /** humps come down the road to meet you */ shiver?: number;
  /** a loose plate lifts on this side (1 left, -1 right, 0 either) and throws you over the next `cut` metres */ plate?: 1 | -1 | 2;
  cut?: number;
  /** half the road is gone: which half */ hole?: 1 | -1;
}
export type Stretch = readonly [len: number, deg?: number, o?: Opt];
export interface Dot {
  s: number;
  d: number;
  hit: number;
}
export interface Ring {
  s: number;
  d: number;
  h: number;
  hit: number;
  /** which crest or plate it belongs to */ of: number;
}
export interface Plate {
  s0: number;
  s1: number;
  side: number;
  used: number;
}
export interface Hole {
  s0: number;
  s1: number;
  side: number;
}
/** a bend worth a slide: from, to, which way, how tight */
export type Bend = readonly [from: number, to: number, dir: number, k: number];
export interface Track {
  n: number;
  len: number;
  k: Float64Array;
  p: Float64Array;
  loop: Float64Array;
  lv: Float64Array;
  kw: Float64Array;
  bank: Float64Array;
  dbank: Float64Array;
  arch: Uint8Array;
  wet: Uint8Array;
  wall: Uint8Array;
  vein: Uint8Array;
  tags: Record<string, [number, number]>;
  dots: Dot[];
  rings: Ring[];
  bends: Bend[];
  plates: Plate[];
  holes: Hole[];
  crests: number[];
  shivers: [number, number][];
}

export function track(road: readonly Stretch[], flip = 1): Track {
  type Raw = {
    k: number;
    p: number;
    loop: number;
    lv: number;
    w: number;
    arch: number;
    wet: number;
    wall: number;
    roll: number;
    vein: number;
  };
  const raw: Raw[] = [],
    tags: Track['tags'] = {},
    dots: Dot[] = [],
    bends: Bend[] = [],
    plates: Plate[] = [],
    holes: Hole[] = [],
    crests: number[] = [],
    shivers: [number, number][] = [];
  let s = 0;
  const dot = (at: number, d: number) => {
    dots.push({ s: at, d, hit: 0 });
  };
  for (const [len, deg = 0, o = {}] of road) {
    const m = Math.round(len / DS),
      L = m * DS,
      k = (flip * deg * PI) / 180 / L;
    if (o.tag) tags[o.tag] = [s, s + L];
    for (let i = 0; i < m; i++) {
      const q = i / m;
      let kk = k,
        p = o.p ?? 0;
      if (o.loop) kk = flip * (q < 0.5 ? sin(q * 2 * PI) : -sin((q - 0.5) * 2 * PI)) * 0.0062;
      if (o.crest) p += q < 0.42 ? o.crest : -o.crest * 1.35;
      raw.push({
        k: kk,
        p: (p * PI) / 180,
        loop: o.loop ? (2 * PI) / L : 0,
        lv: o.loop ? 0 : 1,
        w: o.w ?? 0,
        arch: o.arch ?? 0,
        wet: o.wet ?? 0,
        wall: o.wall ?? 0,
        roll: o.roll ? (flip * o.roll * 2 * PI) / L : 0,
        vein: o.roll ? 1 : 0,
      });
    }
    if (o.crest) crests.push(s + L * 0.42);
    if (o.shiver) for (let i = 0; i < o.shiver; i++) shivers.push([s + (i * L) / o.shiver, 0]);
    if (o.plate) {
      const side = o.plate === 2 ? 0 : flip * o.plate;
      plates.push({ s0: s, s1: s + (o.cut ?? 240), side, used: 0 });
    }
    if (o.hole) holes.push({ s0: s + 8, s1: s + L - 8, side: flip * o.hole });
    if (abs(deg) >= 55 && !o.loop) {
      bends.push([s, s + L, sign(k), abs(k)]);
      if (!o.hole) for (let q = 0.18; q < 0.92; q += 13 / L) dot(s + q * L, sign(k) * (o.wet ? 3.4 * smooth(0.95, 0.3, q) - 0.8 : 2.1)); // on wet scales they show the way: in close early, then let it run wide
    }
    if (o.hole)
      for (let q = 0.05; q < 0.95; q += 13 / L) dot(s + q * L, -flip * o.hole * 2.6); // the coins always lie on what is left of the road
    else if (o.plate) {
      const side = o.plate === 2 ? 0 : flip * o.plate * 2.6;
      for (let a = -70; a < 0; a += 14) dot(s + a, side * (1 + a / 90));
    } else if (abs(deg) >= 55 || o.crest || o.roll) {
      /* bends are done, rolls follow the vein (below), crests have rings */
    } else if (o.loop) for (let q = 0.04; q < 0.96; q += 13 / L) dot(s + q * L, 2.2 * sin(q * 9));
    else if (L > 80 && o.tag !== 'head') {
      const side = (dots.length % 2 ? 1 : -1) * 1.8;
      for (let q = 0.22; q < 0.85; q += 13 / L) dot(s + q * L, o.tag === 'rise' || o.tag === 'neck' ? 2.4 * sin(q * 7) : side);
    }
    s += L;
  }
  const len = s,
    n = raw.length + 1,
    F = () => new Float64Array(n),
    at = (i: number) => raw[clamp(i, 0, raw.length - 1)];
  const avg = (f: 'k' | 'p' | 'loop' | 'lv' | 'w' | 'roll', w: number) => {
    const o = F();
    for (let i = 0; i < n; i++) {
      let a = 0;
      for (let j = -w; j <= w; j++) a += at(i + j)[f];
      o[i] = a / (2 * w + 1);
    }
    return o;
  };
  const bits = (f: 'arch' | 'wet' | 'wall' | 'vein') => Uint8Array.from({ length: n }, (_, i) => at(i)[f]);
  const k = avg('k', 4),
    p = avg('p', 5),
    loop = avg('loop', 3),
    lv = avg('lv', 3),
    w = avg('w', 3),
    dbank = avg('roll', 7),
    bank = F();
  let a = 0;
  const kw = F();
  for (let i = 0; i < n; i++) {
    a += w[i] > 0.05 ? (2 * PI * DS) / 58 : 0;
    if (w[i] <= 0.05) a = 0;
    kw[i] = w[i] * 0.0085 * sin(a);
    if (i) bank[i] = bank[i - 1] + dbank[i - 1] * DS;
  }
  dots.sort((x, y) => x.s - y.s);
  return {
    n,
    len,
    k,
    p,
    loop,
    lv,
    kw,
    bank,
    dbank,
    arch: bits('arch'),
    wet: bits('wet'),
    wall: bits('wall'),
    vein: bits('vein'),
    tags,
    dots,
    rings: [],
    bends,
    plates,
    holes,
    crests,
    shivers,
  };
}
export const kAt = (t: Track, s: number) => {
  const q = clamp(s / DS, 0, t.n - 1.001),
    i = q | 0,
    f = q - i;
  return t.k[i] * (1 - f) + t.k[i + 1] * f;
};
export const lerpAt = (a: Float64Array, s: number) => {
  const q = clamp(s / DS, 0, a.length - 1.001),
    i = q | 0,
    f = q - i;
  return a[i] * (1 - f) + a[i + 1] * f;
};
export const nodeAt = (t: Track, s: number) => clamp((s / DS) | 0, 0, t.n - 1);
/** the edge curls up like the side of a bath */
export const lipY = (d: number) => {
  const a = max(0, abs(d) - HALF);
  return a * a * 1.9;
};

/** A hump on the move. 'out' runs away from your boost and throws whoever it passes under; 'in' comes to meet you. */
export interface Ripple {
  s: number;
  v: number;
  A: number;
  w: number;
  t: number;
  life: number;
  in: boolean;
  hit: Set<number>;
}
/** The living road: where every node is now. o* is the same with the humps on top. */
export interface Body {
  t: Track;
  P: Float64Array;
  T: Float64Array;
  N: Float64Array;
  kn: Float64Array;
  oP: Float64Array;
  oT: Float64Array;
  oN: Float64Array;
  off: Float64Array;
  amp: number;
  rearV: number;
  calm: boolean;
  ripples: Ripple[];
  time: number;
}
export function makeBody(t: Track): Body {
  const V = () => new Float64Array(t.n * 3),
    b: Body = {
      t,
      P: V(),
      T: V(),
      N: V(),
      kn: new Float64Array(t.n),
      oP: V(),
      oT: V(),
      oN: V(),
      off: new Float64Array(t.n),
      amp: 1,
      rearV: 0,
      calm: true,
      ripples: [],
      time: 0,
    },
    p0 = t.p[0];
  b.T[1] = sin(p0);
  b.T[2] = -cos(p0);
  b.N[1] = cos(p0);
  b.N[2] = sin(p0);
  return b;
}
/** Grow the body from node i0 to node i1. Everything the car has reached is fixed, everything ahead is alive. */
export function grow(b: Body, S: number, i0: number, i1: number) {
  const { t, P, T, N } = b,
    L1 = t.tags.loop,
    loop1 = L1 ? (L1[1] / DS) | 0 : 1e9,
    gate = smooth(0.9, 1, b.amp),
    now = b.time,
    whip = -b.rearV * 0.0035;
  i1 = min(i1, t.n - 1);
  let px = P[i0 * 3],
    py = P[i0 * 3 + 1],
    pz = P[i0 * 3 + 2],
    tx = T[i0 * 3],
    ty = T[i0 * 3 + 1],
    tz = T[i0 * 3 + 2],
    nx = N[i0 * 3],
    ny = N[i0 * 3 + 1],
    nz = N[i0 * 3 + 2];
  for (let i = i0; i < i1; i++) {
    const s = i * DS,
      far = s - S,
      after = i >= loop1;
    let lv = t.lv[i];
    if (after && i < loop1 + 160) lv *= gate;
    const bx = ty * nz - tz * ny,
      by = tz * nx - tx * nz,
      bz = tx * ny - ty * nx,
      live = b.calm ? 0 : smooth(NEAR, NEAR + 340, far) * 0.005,
      dbank = t.dbank[i],
      rolled = cos(t.bank[i]),
      kap = t.k[i];
    let kn = t.loop[i] * b.amp + t.kw[i] + live * sin(s * 0.021 - now * 1.1),
      kg = kap + live * sin(s * 0.017 - now * 1.5 + 1),
      tau = -dbank;
    if (after && i < loop1 + 70) kn += whip;
    if (lv > 0.001) {
      const hl = hypot(tx, tz) || 1e-6,
        hx = -tz / hl,
        hz = tx / hl,
        ux = -hz * ty,
        uy = hz * tx - hx * tz,
        uz = hx * ty; // level right, level up
      const hn = nx * hx + nz * hz,
        un = nx * ux + ny * uy + nz * uz,
        rho = Math.atan2(-hn, un),
        th = Math.asin(clamp(ty, -1, 1));
      let e = t.bank[i] + clamp(kap * 40, -0.8, 0.8) - rho;
      e -= Math.round(e / (2 * PI)) * 2 * PI;
      tau -= clamp(e * 0.045, -0.02, 0.02) * lv;
      const hb = bx * hx + bz * hz,
        pr = clamp((t.p[i] - th) * 0.045, -0.0125, 0.0125),
        kh = kap * rolled;
      // a banked bend presses you into the road; upside down, left on the road is right in the sky
      kn += lv * (pr * hb - hn * kh);
      kg += lv * (pr * hn + hb * kh - kap);
    }
    b.kn[i] = kn;
    const ox = (kg * nx + kn * bx + tau * tx) * DS,
      oy = (kg * ny + kn * by + tau * ty) * DS,
      oz = (kg * nz + kn * bz + tau * tz) * DS;
    let ax = oy * tz - oz * ty,
      ay = oz * tx - ox * tz,
      az = ox * ty - oy * tx,
      cx = tx + ax + 0.5 * (oy * az - oz * ay),
      cy = ty + ay + 0.5 * (oz * ax - ox * az),
      cz = tz + az + 0.5 * (ox * ay - oy * ax);
    ax = oy * nz - oz * ny;
    ay = oz * nx - ox * nz;
    az = ox * ny - oy * nx;
    let ex = nx + ax + 0.5 * (oy * az - oz * ay),
      ey = ny + ay + 0.5 * (oz * ax - ox * az),
      ez = nz + az + 0.5 * (ox * ay - oy * ax);
    let l = 1 / hypot(cx, cy, cz);
    cx *= l;
    cy *= l;
    cz *= l;
    const q = ex * cx + ey * cy + ez * cz;
    ex -= q * cx;
    ey -= q * cy;
    ez -= q * cz;
    l = 1 / hypot(ex, ey, ez);
    px += ((tx + cx) * DS) / 2;
    py += ((ty + cy) * DS) / 2;
    pz += ((tz + cz) * DS) / 2;
    tx = cx;
    ty = cy;
    tz = cz;
    nx = ex * l;
    ny = ey * l;
    nz = ez * l;
    const j = (i + 1) * 3;
    P[j] = px;
    P[j + 1] = py;
    P[j + 2] = pz;
    T[j] = tx;
    T[j + 1] = ty;
    T[j + 2] = tz;
    N[j] = nx;
    N[j + 1] = ny;
    N[j + 2] = nz;
  }
}
/** Lay the moving humps on top, from node i0 to node i1. They ride on the road and never touch the frame the car steers in. */
export function hump(b: Body, i0: number, i1: number) {
  const { t, off, P, T, N, oP, oT, oN } = b;
  i0 = max(0, i0);
  i1 = min(t.n - 1, i1);
  for (let i = max(0, i0 - 1); i <= min(t.n - 1, i1 + 1); i++) off[i] = 0;
  for (const r of b.ripples) {
    const e = r.A * smooth(0, 0.12, r.t) * (1 - smooth(r.life * 0.62, r.life, r.t)),
      a = max(max(0, i0 - 1), ((r.s - r.w * 3.2) / DS) | 0),
      z = min(min(t.n - 1, i1 + 1), ((r.s + r.w * 3.2) / DS) | 0);
    for (let i = a; i <= z; i++) {
      const x = (i * DS - r.s) / r.w;
      off[i] += e * exp(-x * x);
    }
  }
  for (let i = i0; i <= i1; i++) {
    const j = i * 3,
      o = off[i],
      sl = (off[min(t.n - 1, i + 1)] - off[max(0, i - 1)]) / (2 * DS),
      l = 1 / Math.sqrt(1 + sl * sl);
    for (let q = 0; q < 3; q++) {
      oP[j + q] = P[j + q] + N[j + q] * o;
      oT[j + q] = (T[j + q] + N[j + q] * sl) * l;
      oN[j + q] = (N[j + q] - T[j + q] * sl) * l;
    }
  }
}
/** how sharply the humps bend the road at s (what throws a car that meets one), with how fast they come */
export function humpBend(b: Body, s: number, v: number) {
  let a = 0;
  for (const r of b.ripples) {
    if (!r.in) continue;
    const x = (s - r.s) / r.w;
    if (abs(x) > 3) continue;
    const e = r.A * smooth(0, 0.12, r.t) * (1 - smooth(r.life * 0.62, r.life, r.t)),
      q = x * x,
      rel = v - r.v;
    a += ((e * (4 * q - 2)) / (r.w * r.w)) * exp(-q) * rel * rel;
  }
  return a;
}
export interface Spot {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  nx: number;
  ny: number;
  nz: number;
  bx: number;
  by: number;
  bz: number;
}
export const spot = (): Spot => ({ x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -1, nx: 0, ny: 1, nz: 0, bx: 1, by: 0, bz: 0 });
/** World place of a point on the road: s along, x to the right in screen metres, y above. */
export function place(b: Body, s: number, x: number, y: number, out: Spot = spot()): Spot {
  const q = clamp(s / DS, 0, b.t.n - 1.001),
    i = q | 0,
    f = q - i,
    a = i * 3,
    c = a + 3,
    { oP, oT, oN } = b,
    v = (A: Float64Array, k: number) => A[a + k] * (1 - f) + A[c + k] * f;
  let tx = v(oT, 0),
    ty = v(oT, 1),
    tz = v(oT, 2),
    nx = v(oN, 0),
    ny = v(oN, 1),
    nz = v(oN, 2),
    l = 1 / hypot(tx, ty, tz);
  tx *= l;
  ty *= l;
  tz *= l;
  l = 1 / hypot(nx, ny, nz);
  nx *= l;
  ny *= l;
  nz *= l;
  const bx = ty * nz - tz * ny,
    by = tz * nx - tx * nz,
    bz = tx * ny - ty * nx;
  out.x = v(oP, 0) + bx * x + nx * y;
  out.y = v(oP, 1) + by * x + ny * y;
  out.z = v(oP, 2) + bz * x + nz * y;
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
/** where the vein runs: the lowest line of a road that is rolling over. NaN where there is none */
export function veinAt(b: Body, s: number) {
  const i = nodeAt(b.t, s);
  if (!b.t.vein[i]) return NaN;
  const j = i * 3,
    by = b.T[j + 2] * b.N[j] - b.T[j] * b.N[j + 2];
  return clamp(by, -1, 1) * 3.4;
}
