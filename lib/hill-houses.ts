// A Nice Quiet Hill: what the houses look like. Each kind is a top on a stack of storeys, and must be told from the others at a
// glance and from far away: by its outline first, then by its one main colour. Flat enamel colours; every pattern is cut out of
// thin coloured shapes that lie on the walls, so that it stays sharp however near one comes.
import * as T from 'three/webgpu';
import { PI, at, ball, box, cyl, join, part, torus, turned } from './hill-kit.js';

type G = T.BufferGeometry;
type P2 = [number, number];
const CREAM = '#fff0d2',
  STONE = '#e8d6b4',
  INK = '#4a2310',
  WOOD = '#a4571f',
  DARK = '#6b3413',
  TURQ = '#0fa3a6',
  BLUE = '#1c55b8',
  COBALT = '#1743cf',
  RED = '#d9261a',
  YOLK = '#f7b321',
  LEMON = '#ffd84a',
  PINK = '#e8296c',
  PLUM = '#7c3363',
  PLUM2 = '#a2527f',
  GREEN = '#3c9a2a',
  LEAF = '#2f8a2c',
  LEAF2 = '#5cb53a',
  STRAW = '#efb13b',
  STRAW2 = '#d18f22',
  WHITE = '#fff8ef',
  FIRE = '#ff8a1f',
  GLOW = '#ffcf5a';

// ---- walls one can draw on ------------------------------------------------------------------------------------------------
/** a place on a wall for (x to the right, y up), both in the length they have on the wall */
type Wall = (x: number, y: number) => T.Vector3;
/** round walls: turned from [radius, height] pairs; y runs along the outline from its foot */
function round(p: P2[]) {
  const L = [0];
  for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const on = (s: number): P2 => {
    let i = 1;
    while (i < L.length - 1 && s > L[i]) i++;
    const u = (s - L[i - 1]) / (L[i] - L[i - 1]);
    return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u];
  };
  return {
    long: L[L.length - 1],
    r: (s: number) => on(s)[0],
    /** a wall whose middle is at angle a (0 is the front) and height s along the outline */
    wall:
      (a: number, s: number): Wall =>
      (x, y) => {
        const [r, h] = on(s + y),
          q = a + x / on(s)[0];
        return new T.Vector3(Math.sin(q) * r, h, Math.cos(q) * r);
      },
  };
}
/** a flat wall: its middle, and which way it looks */
const flat =
  (x0: number, y0: number, z0: number, ry = 0, tilt = 0): Wall =>
  (x, y) =>
    new T.Vector3(x, y * Math.cos(tilt), -y * Math.sin(tilt)).applyAxisAngle(new T.Vector3(0, 1, 0), ry).add(new T.Vector3(x0, y0, z0));
/** triangles in the flat, laid on a wall and lifted a hair's breadth */
function lay(tri: P2[], w: Wall, col: string, up = 0.012, glow = 0): G {
  const n = tri.length,
    pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    e = 0.02;
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]],
      right = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    (right ? [a, b, c] : [a, c, b]).forEach(([x, y], j) => {
      const p = w(x, y),
        k = new T.Vector3().subVectors(w(x + e, y), w(x - e, y)).cross(new T.Vector3().subVectors(w(x, y + e), w(x, y - e))).normalize();
      p.addScaledVector(k, up);
      pos.set([p.x, p.y, p.z], (i + j) * 3);
      nor.set([k.x, k.y, k.z], (i + j) * 3);
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  return part(g, col, null, glow);
}
// ---- shapes in the flat ---------------------------------------------------------------------------------------------------
/** a piece of a ring between two radii, from angle a to b */
const ring = (r0: number, r1: number, a = 0, b = PI, n = 8, x = 0, y = 0): P2[] => {
  const o: P2[] = [];
  for (let i = 0; i < n; i++) {
    const p = a + ((b - a) * i) / n,
      q = a + ((b - a) * (i + 1)) / n,
      f = (r: number, t: number): P2 => [x + Math.cos(t) * r, y + Math.sin(t) * r];
    o.push(f(r0, p), f(r1, p), f(r1, q));
    if (r0 > 0) o.push(f(r0, p), f(r1, q), f(r0, q));
  }
  return o;
};
const quad = (a: P2, b: P2, c: P2, d: P2): P2[] => [a, b, c, a, c, d];
/** a strip along the wall, in short steps so that it follows the bend */
const strip = (x0: number, x1: number, y0: number, y1: number, n = 1): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = x0 + ((x1 - x0) * i) / n,
      b = x0 + ((x1 - x0) * (i + 1)) / n;
    return quad([a, y0], [b, y0], [b, y1], [a, y1]);
  }).flat();
/** a half sun: a coloured half disc with rays and a heart */
const sun = (w: Wall, r: number, ground: string, ray: string, heart: string, n = 7): G[] => [
  lay(ring(0, r, 0, PI, 10), w, ground),
  lay(
    Array.from({ length: n }, (_, i) => ring(r * 0.36, r * 0.86, (PI * (i + 0.16)) / n, (PI * (i + 0.84)) / n, 1)).flat(),
    w,
    ray,
    0.02,
  ),
  lay(ring(0, r * 0.27, 0, PI, 6), w, heart, 0.02),
];
const flower = (w: Wall, r: number, leaf: string, heart: string, n = 8): G[] => [
  lay(
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * PI * 2,
        f = (t: number, q: number): P2 => [Math.cos(a + t) * q, Math.sin(a + t) * q];
      return [f(0, 0), f(-0.3, r * 0.8), f(0.3, r * 0.8), f(-0.3, r * 0.8), f(0, r), f(0.3, r * 0.8)];
    }).flat(),
    w,
    leaf,
    0.02,
  ),
  lay(ring(0, r * 0.34, 0, PI * 2, 9), w, heart, 0.03),
];
/** a row that runs all the way round: scales, teeth, squares or diamonds in a band */
function belt(R: ReturnType<typeof round>, s: number, h: number, n: number, kind: 'scales' | 'teeth' | 'squares' | 'diamonds', ground: string | null, ink: string, ink2 = ink): G[] {
  const o: G[] = [],
    w = R.wall(0, s),
    all = PI * 2 * R.r(s),
    d = all / n,
    put: P2[] = [],
    put2: P2[] = [];
  if (ground) o.push(lay(strip(-all / 2, all / 2, 0, h, 28), w, ground, 0.01));
  for (let i = 0; i < n; i++) {
    const x = -all / 2 + d * (i + 0.5);
    if (kind === 'scales') {
      put.push(...ring(d * 0.36, d * 0.49, 0, PI, 6, x, 0));
      put2.push(...ring(0, d * 0.2, 0, PI, 4, x, 0));
    } else if (kind === 'teeth') put.push([x - d / 2, h * 0.1], [x + d / 2, h * 0.1], [x, h * 0.92]);
    else if (kind === 'squares') put.push(...strip(x - d * 0.36, x + d * 0.36, h * 0.18, h * 0.82));
    else {
      put.push([x - d * 0.42, h / 2], [x, h * 0.1], [x + d * 0.42, h / 2], [x - d * 0.42, h / 2], [x + d * 0.42, h / 2], [x, h * 0.9]);
      put2.push([x - d * 0.17, h / 2], [x, h * 0.34], [x + d * 0.17, h / 2], [x - d * 0.17, h / 2], [x + d * 0.17, h / 2], [x, h * 0.66]);
    }
  }
  o.push(lay(put, w, ink, 0.02));
  if (put2.length) o.push(lay(put2, w, ink2, 0.03));
  return o;
}
// ---- doors, windows, small things -----------------------------------------------------------------------------------------
/** a slab with a round (or pointed) head, standing on y = 0, its back at z = 0 */
function slab(w: number, h: number, d: number, point = false, n = 6) {
  const s = new T.Shape(),
    r = w / 2,
    y = h - r * (point ? 1.25 : 1);
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, y);
  if (point) {
    s.quadraticCurveTo(r, h - r * 0.45, 0, h);
    s.quadraticCurveTo(-r, h - r * 0.45, -r, y);
  } else s.absarc(0, y, r, 0, PI, false);
  return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: n });
}
/** put something made at the origin, looking forward, on a round wall at angle a */
const out = (a: number, r: number, y: number, tilt = 0) => at(Math.sin(a) * r, y, Math.cos(a) * r, 1, 1, 1, tilt, a, 0).multiply(at(0, 0, 0));
const door = (a: number, r: number, y = 0, h = 0.82, frame = CREAM, wood = WOOD): G[] => [
  part(slab(0.62, h, 0.2), frame, out(a, r - 0.08, y)),
  part(slab(0.42, h - 0.12, 0.05), wood, out(a, r + 0.115, y)),
  part(box(0.03, h - 0.26, 0.02), DARK, out(a, r + 0.17, y + (h - 0.26) / 2)),
  part(ball(0.035, 6), YOLK, out(a, r + 0.18, y + h * 0.4).multiply(at(0.1, 0, 0))),
  part(box(0.78, 0.09, 0.32), STONE, out(a, r + 0.12, y + 0.045)),
];
/** a window: its pane is gold after dark */
const pane = (a: number, r: number, y: number, w = 0.34, h = 0.42, frame = CREAM, tilt = 0): G[] => [
  part(slab(w, h, 0.12, false, 4), frame, out(a, r - 0.06, y - h / 2, tilt)),
  part(slab(w * 0.68, h * 0.76, 0.02, false, 4), '#b8742c', out(a, r + 0.055, y - h * 0.4, tilt), 1),
  part(box(0.025, h * 0.72, 0.02), frame, out(a, r + 0.08, y - 0.02, tilt)),
  part(box(w * 0.66, 0.025, 0.02), frame, out(a, r + 0.08, y - 0.02, tilt)),
];
const panes = (n: number, r: number, y: number, a0: number, a1: number, w?: number, h?: number, frame?: string, tilt?: number) =>
  Array.from({ length: n }, (_, i) => pane(a0 + ((a1 - a0) * i) / Math.max(1, n - 1), r, y, w, h, frame, tilt)).flat();
const lathe = (p: P2[], n = 22) => turned(p, n);
/** a turned body in stripes */
const striped = (p: P2[], n: number, cols: string[]): G[] =>
  Array.from({ length: n }, (_, i) =>
    part(new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), 2, ((i - 0.5) / n) * PI * 2, (PI * 2) / n), cols[i % cols.length]),
  );
const tube = (pts: number[][], r: number, n = 10, m = 7) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y, z]) => new T.Vector3(x, y, z))), n, r, m);
/** a rose seen from outside: three rings of petals on a cushion, and leaves behind it */
const rose = (x: number, y: number, z: number, r: number, k: number): G[] => {
  const q = new T.Vector3(x, y - 1.05, z).normalize(),
    ry = Math.atan2(q.x, q.z),
    tilt = Math.asin(q.y),
    w = (d: number, turn: number): Wall => {
      const f = flat(x + q.x * d, y + q.y * d, z + q.z * d, ry, tilt);
      return (a, b) => f(a * Math.cos(turn) - b * Math.sin(turn), a * Math.sin(turn) + b * Math.cos(turn));
    },
    petals = (n: number, s: number, d: number, turn: number, col: string) =>
      lay(Array.from({ length: n }, (_, i) => ring(0, s * 0.62, 0, PI * 2, 7, Math.cos((i / n) * PI * 2) * s * 0.5, Math.sin((i / n) * PI * 2) * s * 0.5)).flat(), w(d, turn), col, 0);
  return [
    lay([0, 1, 2].flatMap((i) => { const a = (i / 3) * PI * 2 + k, f = (t: number, m: number): P2 => [Math.cos(a + t) * m, Math.sin(a + t) * m]; return [f(0, 0), f(-0.32, r * 1.15), f(0, r * 1.95), f(0, 0), f(0, r * 1.95), f(0.32, r * 1.15)]; }), w(r * 0.1, 0), LEAF2, 0),
    part(ball(r * 0.95, 8), '#b3121f', at(x, y, z)),
    petals(5, r, r * 0.92, k, '#d81f2a'),
    petals(4, r * 0.62, r * 1.02, k + 0.6, '#f2453f'),
    petals(3, r * 0.3, r * 1.1, k, '#b3121f'),
  ];
};

// ---- the nine -------------------------------------------------------------------------------------------------------------
const MILLW = round([[1.12, 0], [1.08, 0.1], [0.96, 0.9], [0.84, 1.6], [0.76, 2.08]]),
  OVEN = round([[1.2, 0], [1.25, 0.35], [1.21, 0.75], [1.08, 1.12], [0.84, 1.42], [0.55, 1.62], [0.33, 1.72]]),
  POT = round([[0.86, 0], [1.02, 0.12], [1.2, 0.5], [1.25, 0.9], [1.16, 1.3], [0.95, 1.6], [0.72, 1.76]]),
  LID = round([[0.8, 1.74], [0.78, 1.84], [0.62, 2.0], [0.36, 2.12], [0.14, 2.16]]),
  TOWER = round([[1.06, 0], [1.02, 0.1], [0.84, 1.1], [0.64, 2.4]]),
  BATHW = round([[1.32, 0], [1.32, 1.06]]),
  FRILL = round([[1.45, 0.86], [1.44, 1.24]]),
  NECK = round([[0.33, 1.7], [0.29, 1.98]]);
/** the fisher's roof is his old boat, keel up: u from bow to stern, v from one side over the top to the other */
const boat = (u: number, v: number) => {
  const k = Math.abs(u),
    w = 1.02 * (1 - k ** 2.8 * 0.92),
    h = 0.82 * (1 - 0.3 * k * k) + 0.34 * k ** 4;
  return new T.Vector3(u * 1.52, 1.02 + 0.3 * k ** 3 + Math.sin(v) ** 0.75 * h, Math.cos(v) * w);
};
function hull(): G {
  const n = 16,
    m = 10,
    tri: P2[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = -1 + (2 * i) / n,
        b = -1 + (2 * (i + 1)) / n,
        c = 0.02 + (3.1 * j) / m,
        d = 0.02 + (3.1 * (j + 1)) / m;
      tri.push(...quad([a, c], [b, c], [b, d], [a, d]));
    }
  return lay(tri, (x, y) => boat(Math.max(-1, Math.min(1, x)), Math.max(0.01, Math.min(3.13, y))), COBALT, 0);
}
const onBoat =
  (u: number, v: number, s = 1): Wall =>
  (x, y) =>
    boat(u + (x / 1.52) * s, v + y);

/** in the order of KINDS: how tall the top is, and its parts */
// prettier-ignore
const TOP: { h: number; g: () => G[] }[] = [
  // mill (its sails turn, see sail)
  { h: 2.85, g: () => [
    part(lathe([[1.12, 0], [1.08, 0.1], [0.96, 0.9], [0.84, 1.6], [0.76, 2.08]]), CREAM),
    part(lathe([[0.76, 2.0], [0.94, 2.04], [0.95, 2.14], [0.84, 2.44], [0.56, 2.7], [0.2, 2.84], [0, 2.86]]), '#c2531d'),
    part(torus(0.95, 0.05, 5, 22), DARK, at(0, 2.08, 0, 1, 1, 1, PI / 2)),
    ...belt(MILLW, 0.06, 0.4, 11, 'scales', BLUE, LEMON, YOLK),
    part(torus(1.04, 0.035, 5, 24), YOLK, at(0, 0.48, 0, 1, 1, 1, PI / 2)),
    ...door(-0.62, 1.03, 0, 0.86), ...pane(0.72, 0.93, 1.02), ...pane(2.4, 0.9, 1.2), ...pane(-2.2, 0.9, 1.2),
    part(cyl(0.1, 0.13, 0.5, 8), DARK, at(0, 1.92, 0.88, 1, 1, 1, PI / 2)),
  ] },
  // bakery: a round red oven, its mouth full of fire, bread on the bench
  { h: 2.4, g: () => [
    part(lathe([[1.2, 0], [1.25, 0.35], [1.21, 0.75], [1.08, 1.12], [0.84, 1.42], [0.55, 1.62], [0.33, 1.72]], 26), RED),
    part(lathe([[0.36, 1.66], [0.29, 1.98], [0.32, 2.12], [0.45, 2.16], [0.45, 2.36], [0.32, 2.38], [0.28, 2.2]], 14), RED),
    part(torus(0.4, 0.05, 5, 16), YOLK, at(0, 1.7, 0, 1, 1, 1, PI / 2)),
    part(cyl(0.3, 0.3, 0.02, 12), INK, at(0, 2.24, 0)),
    ...belt(NECK, 0.03, 0.22, 8, 'teeth', null, CREAM),
    ...[0.85, 1.75, 2.65, 3.55, 4.45].flatMap((a) => sun(OVEN.wall(a, 0.62), 0.4, YOLK, RED, RED)),
    ...[1.3, 2.2, 3.1, 4.0].flatMap((a) => sun(OVEN.wall(a, 0.05), 0.36, YOLK, RED, RED, 6)),
    ...belt(OVEN, 0.52, 0.06, 30, 'squares', LEMON, YOLK),
    part(slab(1.16, 1.12, 0.42, false, 9), STONE, out(-0.12, 0.92, 0)),
    part(slab(0.78, 0.86, 0.04, false, 9), INK, out(-0.12, 1.33, 0.08)),
    part(slab(0.6, 0.5, 0.03, false, 7), FIRE, out(-0.12, 1.37, 0.12), 0.25),
    part(slab(0.34, 0.34, 0.03, true, 5), LEMON, out(-0.12, 1.39, 0.12), 0.3),
    part(box(1.06, 0.07, 0.4), WOOD, out(-0.12, 1.62, 0.4)),
    ...[-0.42, 0.42].map((x) => part(box(0.09, 0.4, 0.3), DARK, out(-0.12, 1.62, 0.2).multiply(at(x, 0, 0)))),
    ...[-0.32, 0, 0.32].map((x) => part(ball(0.15, 9), '#eda03a', out(-0.12, 1.62, 0.5).multiply(at(x, 0, 0, 0.85, 0.75, 1.3)))),
  ] },
  // tearoom: a yellow pot with a spout and a handle
  { h: 2.55, g: () => [
    part(lathe([[0.86, 0], [1.02, 0.12], [1.2, 0.5], [1.25, 0.9], [1.16, 1.3], [0.95, 1.6], [0.72, 1.76]], 26), YOLK),
    part(lathe([[0.82, 1.7], [0.84, 1.78], [0.78, 1.86], [0.62, 2.0], [0.36, 2.12], [0, 2.18]], 22), TURQ),
    part(torus(0.82, 0.055, 6, 22), LEMON, at(0, 1.76, 0, 1, 1, 1, PI / 2)),
    part(ball(0.21, 12), YOLK, at(0, 2.34, 0)), part(cyl(0.12, 0.2, 0.12, 10), YOLK, at(0, 2.19, 0)),
    ...belt(LID, 0.12, 0.3, 9, 'scales', null, CREAM, LEMON),
    ...belt(POT, 0.05, 0.34, 11, 'scales', TURQ, CREAM, CREAM),
    part(tube([[-0.95, 0.72, 0.2], [-1.32, 0.88, 0.25], [-1.55, 1.3, 0.28], [-1.8, 1.62, 0.3]], 0.17, 12, 9), YOLK),
    part(torus(0.19, 0.06, 6, 12), LEMON, at(-1.81, 1.64, 0.3, 1, 1, 1, PI / 2, 0.55, 0)),
    part(cyl(0.13, 0.13, 0.02, 9), INK, at(-1.82, 1.66, 0.3, 1, 1, 1, 0, 0, 0.6)),
    part(tube([[1.0, 1.45, -0.1], [1.5, 1.62, -0.12], [1.84, 1.25, -0.14], [1.68, 0.78, -0.12], [1.12, 0.6, -0.1]], 0.11, 16, 7), YOLK),
    ...door(-0.12, 1.12, 0, 0.88), ...pane(0.62, 1.24, 0.88, 0.34, 0.4), ...pane(-0.86, 1.24, 0.88, 0.32, 0.4), ...pane(3.5, 1.24, 0.9), ...pane(2.5, 1.24, 0.9),
    ...[-0.12, 0.85, 2.0, 3.0, 4.0].flatMap((a) => sun(POT.wall(a, 1.2), 0.36, TURQ, LEMON, RED)),
  ] },
  // theatre: a striped tent, its curtain drawn aside
  { h: 3.35, g: () => [
    ...striped([[1.3, 0], [1.22, 1.16]], 16, [CREAM, PINK]),
    ...striped([[1.46, 1.14], [1.4, 1.36], [1.06, 1.72], [0.6, 2.1], [0.24, 2.46], [0, 2.62]], 16, [PINK, CREAM]),
    ...belt(FRILL, 0.3, 0.09, 40, 'squares', YOLK, LEMON),
    lay(Array.from({ length: 16 }, (_, i) => ring(0, 0.285, PI, PI * 2, 6, -4.55 + 9.1 * ((i + 0.5) / 16), 0)).flat(), FRILL.wall(0, 0.31), YOLK, 0.03),
    part(ball(0.17, 10), YOLK, at(0, 2.68, 0)), part(cyl(0.035, 0.035, 0.7, 5), DARK, at(0, 3.0, 0)),
    part(tube([[0.02, 3.2, 0], [0.25, 3.26, 0.05], [0.45, 3.16, -0.04], [0.66, 3.22, 0]], 0.12, 8, 4), RED, at(0, 0, 0)),
    part(slab(1.2, 1.12, 0.1, false, 9), INK, out(0, 1.2, 0)),
    lay(ring(0, 0.42, 0, PI, 9), flat(0, 0.28, 1.32), YOLK, 0, 0.3), lay(Array.from({ length: 6 }, (_, i) => ring(0.14, 0.36, (PI * (i + 0.18)) / 6, (PI * (i + 0.8)) / 6, 1)).flat(), flat(0, 0.28, 1.335), RED, 0),
    part(cyl(0.68, 0.72, 0.2, 18), RED, at(0, 0.1, 1.05, 1, 1, 0.75)), part(cyl(0.64, 0.64, 0.03, 18), '#d98b3a', at(0, 0.21, 1.05, 1, 1, 0.75)),
    lay(Array.from({ length: 9 }, (_, i): P2[] => [[-0.72 + i * 0.16, 0.03], [-0.56 + i * 0.16, 0.03], [-0.64 + i * 0.16, 0.16]]).flat(), (x, y) => new T.Vector3(Math.sin(x * 1.55) * 0.735, y, 1.05 + Math.cos(x * 1.55) * 0.56), LEMON),
    ...[-1, 1].flatMap((s) => [
      part(tube([[s * 0.04, 1.02, 1.36], [s * 0.3, 0.92, 1.4], [s * 0.54, 0.66, 1.36]], 0.13, 8, 6), PINK), part(tube([[s * 0.3, 1.05, 1.33], [s * 0.5, 0.9, 1.35], [s * 0.6, 0.62, 1.33]], 0.15, 8, 6), '#c81c59'),
      part(cyl(0.09, 0.2, 0.5, 8), PINK, at(s * 0.6, 0.34, 1.33, 1, 1, 0.7)),
      part(torus(0.12, 0.045, 5, 10), YOLK, at(s * 0.64, 0.58, 1.34, 1, 1, 1, PI / 2)),
    ]),
  ] },
  // fishery: a hut under an old boat, keel up
  { h: 2.25, g: () => [
    part(cyl(1.08, 1.12, 1.1, 8), WOOD, at(0, 0.55, 0, 1.1, 1, 0.86, 0, PI / 8)),
    ...Array.from({ length: 8 }, (_, i) => part(cyl(0.07, 0.08, 1.15, 6), DARK, at(Math.sin((i + 0.5) * 0.785) * 1.16, 0.57, Math.cos((i + 0.5) * 0.785) * 0.92))),
    hull(),
    part(tube(Array.from({ length: 9 }, (_, i) => { const p = boat(-1 + i / 4, PI / 2); return [p.x * 1.02, p.y + 0.02, p.z]; }), 0.075, 20, 6), LEMON),
    ...[0.62, 0.95, PI - 0.62, PI - 0.95].map((v, i) => lay(strip(-1.32, 1.32, -0.018, 0.018, 18), onBoat(0, v), i % 2 ? CREAM : LEMON, 0.015)),
    ...[0.12, PI - 0.12].map((v) => lay(strip(-1.42, 1.42, -0.07, 0.07, 20), onBoat(0, v), CREAM, 0.012)),
    ...[-1, 1].flatMap((s) => [-0.74, 0, 0.74].flatMap((x) => {
      const w: Wall = (a, b) => boat((x + a) / 1.52, s > 0 ? 0.4 + b * 1.15 : PI - 0.4 - b * 1.15), eye = (r: number): P2[] => [...ring(0, r, 0, PI * 2, 12)].map(([a, b]): P2 => [a, b * 0.5 * (1 - 0.35 * Math.abs(a / r))]);
      return [lay(eye(0.27), w, CREAM, 0.018), lay(eye(0.21), w, YOLK, 0.026), lay(ring(0, 0.075, 0, PI * 2, 8), w, INK, 0.034)];
    })),
    part(slab(0.6, 0.8, 0.06), INK, at(-0.42, 0, 0.9)), part(box(0.5, 0.4, 0.04), GLOW, at(-0.42, 0.42, 0.965), 1),
    part(cyl(0.025, 0.025, 1.1, 5), DARK, at(0.42, 0.92, 1.1, 1, 1, 1, 0, 0, PI / 2)),
    ...[0.12, 0.42, 0.72].flatMap((x) => [part(ball(0.14, 8), '#c9dbe6', at(x, 0.66, 1.12, 0.55, 1.35, 0.35)), part(cyl(0, 0.09, 0.14, 4), '#8fb0c4', at(x, 0.42, 1.12, 1, 1, 0.3))]),
    part(box(0.42, 0.34, 0.34), BLUE, at(-0.98, 0.17, 1.02, 1, 1, 1, 0, 0.3)), part(box(0.46, 0.05, 0.38), LEMON, at(-0.98, 0.33, 1.02, 1, 1, 1, 0, 0.3)),
    part(lathe([[0.16, 0], [0.24, 0.26], [0.27, 0.3], [0.2, 0.28], [0.12, 0.08]], 10), STRAW, at(1.02, 0, 1.0)),
  ] },
  // smithy: a plum brick hall with a straw roof, one fat chimney, fire and an anvil
  { h: 2.75, g: () => {
    const brick = (w: Wall, W: number, H: number): G => lay(Array.from({ length: Math.round(H / 0.2) }, (_, j) => Array.from({ length: Math.ceil(W / 0.42) }, (_, i) => { const x = -W / 2 + i * 0.42 + (j % 2) * 0.21; return x + 0.36 > W / 2 ? [] : strip(x, x + 0.36, j * 0.2 + 0.03, j * 0.2 + 0.17); }).flat()).flat(), w, PLUM2, 0.008);
    const slope = Math.atan2(0.86, 1.08), len = 1.36,
      roof = (s: number) => { const on = (d: number, up: number) => at(0, 1.86 - d * Math.sin(slope) + up * Math.cos(slope), s * (d * Math.cos(slope) + up * Math.sin(slope)), 1, 1, 1, s * slope); return [part(box(2.36, 0.13, len), STRAW, on(len / 2, 0)), ...[0.34, 0.68, 1.02].map((d) => part(box(2.38, 0.05, 0.06), STRAW2, on(d, 0.075))), ...Array.from({ length: 11 }, (_, i) => part(box(0.03, 0.02, len - 0.04), STRAW2, on(len / 2, 0.07).multiply(at(-1.1 + i * 0.22, 0, 0))))]; };
    return [
      part(box(2.06, 1.15, 1.62), PLUM, at(0, 0.575, 0)),
      ...[-1, 1].map((s) => lay([[-0.81, 0], [0.81, 0], [0, 0.62]], flat(s * 1.02, 1.14, 0, s * PI / 2), PLUM, 0)),
      brick(flat(0, 0, 0.81), 2.0, 1.1), brick(flat(1.03, 0, 0, PI / 2), 1.6, 1.1), brick(flat(-1.03, 0, 0, -PI / 2), 1.6, 1.1), brick(flat(0, 0, -0.81, PI), 2.0, 1.1),
      ...roof(1), ...roof(-1), part(cyl(0.09, 0.09, 2.42, 7), STRAW2, at(0, 1.93, 0, 1, 1, 1, 0, 0, PI / 2)),
      part(cyl(0.36, 0.52, 1.7, 4), PLUM, at(0.52, 1.85, -0.18, 1, 1, 1, 0, PI / 4)), part(cyl(0.5, 0.46, 0.24, 4), PLUM2, at(0.52, 2.66, -0.18, 1, 1, 1, 0, PI / 4)), part(box(0.44, 0.02, 0.44), INK, at(0.52, 2.785, -0.18)),
      lay([[-0.27, 0], [-0.09, 0], [-0.18, 0.18], [-0.09, 0], [0.09, 0], [0, 0.18], [0.09, 0], [0.27, 0], [0.18, 0.18]], flat(0.52, 2.24, 0.12, 0, 0.06), CREAM, 0.02),
      part(slab(0.98, 0.98, 0.2, false, 8), STONE, at(-0.36, 0, 0.74)), part(slab(0.72, 0.8, 0.03, false, 8), INK, at(-0.36, 0.05, 0.94)), part(slab(0.58, 0.56, 0.03, false, 7), FIRE, at(-0.36, 0.08, 0.97), 0.25), part(slab(0.32, 0.38, 0.03, true, 5), LEMON, at(-0.36, 0.08, 0.99), 0.3),
      part(box(0.4, 0.42, 0.06), CREAM, at(0.58, 0.62, 0.83)), part(box(0.3, 0.32, 0.04), GLOW, at(0.58, 0.62, 0.86), 1), part(box(0.03, 0.32, 0.03), CREAM, at(0.58, 0.62, 0.885)), part(box(0.3, 0.03, 0.03), CREAM, at(0.58, 0.62, 0.885)),
      part(cyl(0.2, 0.24, 0.34, 10), WOOD, at(0.42, 0.17, 1.3)), part(box(0.2, 0.16, 0.18), '#59616b', at(0.42, 0.42, 1.3)), part(box(0.62, 0.13, 0.24), '#7d8792', at(0.46, 0.54, 1.3)), part(cyl(0, 0.11, 0.3, 7), '#7d8792', at(0.02, 0.55, 1.3, 1, 1, 1, 0, 0, PI / 2)),
    ];
  } },
  // lamp tower: green, with a balcony and a great lamp
  { h: 4.2, g: () => [
    part(lathe([[1.06, 0], [1.02, 0.1], [0.84, 1.1], [0.64, 2.4]], 22), GREEN),
    ...[0.62, 1.62, 2.62, 3.62, 4.62].flatMap((a) => sun(TOWER.wall(a, 0.08), 0.46, YOLK, GREEN, GREEN)),
    ...[1.12, 2.12, 3.12, 4.12, 5.12].flatMap((a) => sun(TOWER.wall(a, 0.56), 0.34, LEMON, GREEN, GREEN, 6)),
    ...belt(TOWER, 2.14, 0.2, 14, 'teeth', null, LEMON),
    ...door(-0.36, 0.98, 0, 0.9), ...pane(0.1, 0.77, 1.62, 0.32, 0.42), ...pane(2.3, 0.77, 1.62, 0.32, 0.42), ...pane(4.3, 0.77, 1.62, 0.32, 0.42),
    part(lathe([[0.62, 2.36], [0.98, 2.46], [1.0, 2.58], [0.5, 2.6]], 20), WOOD),
    ...Array.from({ length: 10 }, (_, i) => part(cyl(0.035, 0.035, 0.34, 5), WOOD, at(Math.sin(i * 0.628) * 0.92, 2.74, Math.cos(i * 0.628) * 0.92))),
    part(torus(0.93, 0.05, 6, 22), YOLK, at(0, 2.92, 0, 1, 1, 1, PI / 2)),
    part(cyl(0.5, 0.5, 0.84, 14), '#ffe27a', at(0, 3.0, 0), 0.3),
    ...Array.from({ length: 7 }, (_, i) => part(cyl(0.028, 0.028, 0.86, 4), DARK, at(Math.sin(i * 0.898) * 0.515, 3.0, Math.cos(i * 0.898) * 0.515))),
    ...[2.86, 3.14].map((y) => part(torus(0.515, 0.025, 4, 16), DARK, at(0, y, 0, 1, 1, 1, PI / 2))),
    part(lathe([[0.66, 3.4], [0.7, 3.48], [0.6, 3.74], [0.36, 3.94], [0, 4.02]], 18), GREEN), part(torus(0.67, 0.05, 5, 18), YOLK, at(0, 3.42, 0, 1, 1, 1, PI / 2)), part(ball(0.13, 9), YOLK, at(0, 4.1, 0)),
  ] },
  // bathhouse: three white domes on a cream drum, a turquoise curtain
  { h: 2.6, g: () => {
    const dome = (x: number, y: number, z: number, r: number) => [part(lathe([[r, 0], [r * 1.04, r * 0.3], [r * 0.86, r * 0.76], [r * 0.46, r * 1.08], [0, r * 1.2]], 18), WHITE, at(x, y, z)), part(torus(r * 1.0, 0.045, 5, 18), YOLK, at(x, y + 0.02, z, 1, 1, 1, PI / 2)), part(cyl(0.05, 0.1, 0.12, 8), YOLK, at(x, y + r * 1.24, z)), part(ball(0.085, 8), YOLK, at(x, y + r * 1.24 + 0.12, z))];
    return [
      part(cyl(1.32, 1.32, 1.06, 26), CREAM, at(0, 0.53, 0)), part(cyl(1.36, 1.36, 0.08, 26), STONE, at(0, 1.08, 0)),
      ...belt(BATHW, 0.04, 0.34, 18, 'diamonds', TURQ, CREAM, TURQ), ...belt(BATHW, 0.8, 0.2, 26, 'squares', CREAM, TURQ),
      part(cyl(0.8, 0.84, 0.24, 20), CREAM, at(0, 1.2, -0.25)), part(cyl(0.815, 0.855, 0.1, 20), TURQ, at(0, 1.2, -0.25)),
      ...dome(0, 1.3, -0.25, 0.78), ...dome(-0.86, 1.1, 0.42, 0.42), ...dome(0.86, 1.1, 0.42, 0.42),
      part(box(1.0, 1.36, 0.3), CREAM, at(0, 0.68, 1.26)), part(box(1.08, 0.1, 0.38), YOLK, at(0, 1.38, 1.26)),
      lay([...strip(-0.45, -0.36, 0.05, 1.28), ...strip(0.36, 0.45, 0.05, 1.28), ...strip(-0.45, 0.45, 1.2, 1.28)], flat(0, 0, 1.41), TURQ, 0.012),
      part(slab(0.64, 1.04, 0.03, true, 6), INK, at(0, 0.04, 1.41)), ...[-1, 1].map((s) => part(ball(0.2, 9), TURQ, at(s * 0.2, 0.44, 1.45, 0.62, 2.0, 0.3, 0, 0, s * -0.14))), part(slab(0.26, 0.5, 0.02, true, 5), GLOW, at(0, 0.12, 1.445), 1),
      part(box(0.86, 0.1, 0.34), STONE, at(0, 0.05, 1.55)),
      ...[0.95, 1.6, 2.5, 3.78, 4.68, 5.33].flatMap((a) => pane(a, 1.32, 0.6, 0.28, 0.36, YOLK)),
    ];
  } },
  // rose garden: a green arbour under roses
  { h: 2.6, g: () => {
    const a8 = (i: number) => (i + 0.5) * (PI / 4),
      seat = round([[1.3, 0], [1.3, 0.42]]),
      R: G[] = [];
    for (const [n, e, r] of [[9, 0.32, 0.2], [7, 0.78, 0.22], [4, 1.18, 0.2]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + e * 2.3; R.push(...rose(Math.sin(a) * Math.cos(e) * 1.36, 1.12 + Math.sin(e) * 1.28, Math.cos(a) * Math.cos(e) * 1.36, r, i * 1.9)); }
    return [
      ...Array.from({ length: 8 }, (_, i) => part(cyl(0.075, 0.09, 1.16, 7), GREEN, at(Math.sin(a8(i)) * 1.2, 0.58, Math.cos(a8(i)) * 1.2))),
      ...Array.from({ length: 8 }, (_, i) => part(ball(0.12, 7), YOLK, at(Math.sin(a8(i)) * 1.2, 1.14, Math.cos(a8(i)) * 1.2))),
      ...[1, 2, 3, 4, 5, 6].map((i) => part(new T.LatheGeometry([[1.22, 0.02], [1.28, 0.04], [1.28, 0.42], [1.2, 0.44]].map(([x, y]) => new T.Vector2(x, y)), 4, a8(i), PI / 4), LEAF)),
      ...[1, 2, 3, 4, 5, 6].flatMap((i) => sun(seat.wall(a8(i) + PI / 8, 0.05), 0.33, LEMON, GREEN, RED, 6)),
      part(torus(1.2, 0.07, 6, 24), GREEN, at(0, 1.18, 0, 1, 1, 1, PI / 2)), part(cyl(1.2, 1.2, 0.05, 22), '#d9b98a', at(0, 0.02, 0)),
      ...[0, 1, 2, 3].map((i) => part(torus(1.2, 0.055, 5, 18, PI), LEAF2, at(0, 1.16, 0, 1, 1.02, 1, 0, a8(i)))),
      ...Array.from({ length: 13 }, (_, i) => { const e = i < 7 ? 0.42 : i < 12 ? 0.92 : 1.57, a = i * (i < 7 ? 0.898 : 1.257) + 0.35; return part(ball(i < 7 ? 0.45 : 0.47, 9), i % 2 ? LEAF : '#43a02f', at(Math.sin(a) * Math.cos(e) * 1.1, 1.12 + Math.sin(e) * 1.08, Math.cos(a) * Math.cos(e) * 1.1, 1, 0.82, 1)); }),
      ...R,
      part(ball(0.3, 9), PINK, at(-0.35, 0.3, 0.1, 1, 0.7, 1)), part(ball(0.22, 9), LEMON, at(0.42, 0.26, 0.25, 1, 0.8, 1)),
    ];
  } },
];
/** one storey is this high */
export const FLOOR = 0.7;
export const HIGH = TOP.map((t) => t.h);
/** wall, pattern and ledge of the storeys under each kind */
const COAT: [wall: string, kind: 'scales' | 'teeth' | 'squares' | 'diamonds', ground: string, ink: string, ledge: string][] = [
  [CREAM, 'scales', BLUE, LEMON, WOOD],
  [RED, 'teeth', RED, LEMON, YOLK],
  [YOLK, 'scales', TURQ, CREAM, LEMON],
  [PINK, 'diamonds', CREAM, PINK, YOLK],
  [COBALT, 'diamonds', COBALT, LEMON, CREAM],
  [PLUM, 'teeth', PLUM, CREAM, STRAW],
  [GREEN, 'teeth', GREEN, LEMON, YOLK],
  [CREAM, 'diamonds', TURQ, CREAM, TURQ],
  [LEAF, 'scales', LEAF, LEMON, YOLK],
];
/** made once, when the picture is made */
export function houses() {
  return {
    tops: TOP.map((t) => join(t.g())),
    storeys: COAT.map(([wall, kind, ground, ink, ledge]) => {
      const R = round([[1.18, 0], [1.13, FLOOR]]);
      return join([
        part(lathe([[1.18, 0], [1.13, FLOOR]], 20), wall),
        ...belt(R, 0.03, 0.17, kind === 'scales' ? 24 : 20, kind, ground, ink),
        part(lathe([[1.1, FLOOR - 0.07], [1.27, FLOOR - 0.05], [1.27, FLOOR + 0.05], [1.0, FLOOR + 0.07]], 20), ledge),
        ...panes(5, 1.13, 0.42, 0.3, 0.3 + (PI * 8) / 5, 0.3, 0.36, wall === CREAM ? YOLK : CREAM),
      ]);
    }),
    sail: join([
      ...[0, 1, 2, 3].flatMap((i) => {
        const m = at(0, 0, 0, 1, 1, 1, 0, 0, (i * PI) / 2),
          put = (g: G) => g.applyMatrix4(m);
        return [
          put(part(box(0.56, 1.3, 0.05), WOOD, at(0.06, 0.98, 0))),
          put(part(box(0.09, 1.6, 0.09), DARK, at(-0.16, 0.8, 0.02))),
          ...[0, PI].flatMap((ry) => {
            const f = flat(0.06, 0.98, ry ? -0.03 : 0.03, ry);
            return [lay(strip(-0.24, 0.24, -0.61, 0.61), f, TURQ, 0.006), ...[0.33, -0.27].flatMap((y) => flower((a, b) => f(a, b + y), 0.21, LEMON, RED)), lay([...strip(-0.24, 0.24, 0.01, 0.045), ...strip(-0.24, 0.24, -0.6, -0.55), ...strip(-0.24, 0.24, 0.56, 0.6)], f, CREAM, 0.012)].map(put);
          }),
        ];
      }),
      part(ball(0.19, 10), YOLK, at(0, 0, 0.06)),
    ]),
    /** somebody hanging out of the window while the house is in the air: two legs in trousers */
    legs: join([
      ...[-0.12, 0.12].flatMap((x) => [part(cyl(0.085, 0.075, 0.5, 7), x < 0 ? BLUE : RED, at(x, -0.24, 0)), part(ball(0.12, 8), INK, at(x, -0.5, 0.05, 1, 0.8, 1.5))]),
      part(ball(0.17, 8), BLUE, at(0, 0, -0.02)),
    ]),
    bell: turned([[0, 0], [0.42, -0.05], [0.56, -0.35], [0.62, -0.95], [0.95, -1.35], [0.9, -1.42]], 22),
    tower: tower(),
    goat: join([
      part(ball(0.22, 10), '#ffffff', at(0, 0.3, 0, 1, 1.15, 0.95)),
      part(cyl(0.2, 0.3, 0.34, 9), TURQ, at(0, 0.2, 0)),
      part(cyl(0.262, 0.302, 0.07, 9), YOLK, at(0, 0.07, 0)),
      part(ball(0.15, 10), '#ffffff', at(0, 0.66, 0.04, 0.85, 1, 1.05)),
      part(ball(0.09, 8), '#f3d9c4', at(0, 0.6, 0.18, 0.9, 0.8, 1.2)),
      part(cyl(0.012, 0.045, 0.2, 5), WOOD, at(-0.07, 0.86, -0.02, 1, 1, 1, -0.35)),
      part(cyl(0.012, 0.045, 0.2, 5), WOOD, at(0.07, 0.86, -0.02, 1, 1, 1, -0.35)),
      part(ball(0.026, 5), '#15181f', at(-0.07, 0.7, 0.16)),
      part(ball(0.026, 5), '#15181f', at(0.07, 0.7, 0.16)),
    ]),
  };
}
/** the bell tower: four painted posts, open on all sides so that the bell is always seen, a red roof */
function tower(): G {
  const foot = round([[1.62, -0.75], [1.42, 0.14]]),
    o: G[] = [
      part(lathe([[1.62, -0.75], [1.42, 0.14], [0, 0.16]], 24), YOLK),
      ...belt(foot, 0.1, 0.5, 14, 'scales', TURQ, CREAM, LEMON),
      part(torus(1.44, 0.07, 6, 26), STONE, at(0, 0.13, 0, 1, 1, 1, PI / 2)),
    ];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    o.push(part(box(0.32, 2.9, 0.32), CREAM, at(x * 1.02, 1.55, z * 1.02)), part(box(0.42, 0.16, 0.42), YOLK, at(x * 1.02, 0.22, z * 1.02)), part(box(0.42, 0.14, 0.42), YOLK, at(x * 1.02, 2.55, z * 1.02)));
    for (const [f, ry] of [[flat(x * 1.02, 0.4, z * 1.02 + z * 0.16, z > 0 ? 0 : PI), 0], [flat(x * 1.02 + x * 0.16, 0.4, z * 1.02, x > 0 ? PI / 2 : -PI / 2), 1]] as const) {
      o.push(lay([0, 1, 2, 3].flatMap((i): P2[] => [[-0.13, i * 0.5 + 0.25], [0, i * 0.5 + 0.02], [0.13, i * 0.5 + 0.25], [-0.13, i * 0.5 + 0.25], [0.13, i * 0.5 + 0.25], [0, i * 0.5 + 0.48]]), f, ry ? BLUE : TURQ), lay([0, 1, 2, 3].flatMap((i): P2[] => [[-0.055, i * 0.5 + 0.25], [0, i * 0.5 + 0.15], [0.055, i * 0.5 + 0.25], [-0.055, i * 0.5 + 0.25], [0.055, i * 0.5 + 0.25], [0, i * 0.5 + 0.35]]), f, LEMON, 0.02));
    }
  }
  for (let i = 0; i < 4; i++) {
    // an arch between two posts, with a row of teeth over it
    const s = new T.Shape();
    s.moveTo(-0.9, 0);
    s.lineTo(-0.9, 0.62);
    s.lineTo(0.9, 0.62);
    s.lineTo(0.9, 0);
    s.quadraticCurveTo(0.8, 0.36, 0, 0.4);
    s.quadraticCurveTo(-0.8, 0.36, -0.9, 0);
    const m = at(0, 0, 0, 1, 1, 1, 0, (i * PI) / 2);
    o.push(
      part(new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false, curveSegments: 6 }).applyMatrix4(at(0, 2.42, 0.94)), CREAM, m),
      lay(Array.from({ length: 9 }, (_, j): P2[] => [[-0.86 + j * 0.19, 0], [-0.68 + j * 0.19, 0], [-0.77 + j * 0.19, 0.15]]).flat(), flat(Math.sin((i * PI) / 2) * 1.14, 2.86, Math.cos((i * PI) / 2) * 1.14, (i * PI) / 2), RED),
    );
  }
  o.push(
    part(box(2.62, 0.14, 2.62), YOLK, at(0, 3.1, 0)),
    part(new T.CylinderGeometry(0.1, 2.0, 1.15, 4, 1), RED, at(0, 3.74, 0, 1, 1, 1, 0, PI / 4)),
    ...[0, 1, 2, 3].map((i) => { const a = i * (PI / 2) + PI / 4, p = (r: number, y: number) => [Math.sin(a) * r, y, Math.cos(a) * r]; return part(tube([p(2.0, 3.18), p(1.05, 3.75), p(0.1, 4.33)], 0.055, 2, 6), LEMON); }),
    part(ball(0.2, 11), YOLK, at(0, 4.42, 0)),
  );
  return join(o);
}
export type Houses = ReturnType<typeof houses>;
