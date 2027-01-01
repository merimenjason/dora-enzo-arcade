// Definitely Not Sheep: the carved and painted wood of the ten places, after the boards that hang over Alpine barn doors.
// Everything stands on y = 0 and looks to +Z unless it says otherwise. One attribute for the colour, none for a texture: patterns are
// thin coloured shapes that lie on the wood. Sizes are those of the field (a sheep is about 2 long, a fence 7 high).
import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, sin, cos, max, hypot } = Math;
type G = T.BufferGeometry;
type P2 = [number, number];
type Wall = (x: number, y: number) => T.Vector3;
export const INK = {
  walnut: '#5a3420', walnut2: '#6f4329', oak: '#a5683a', oak2: '#bb7a45', honey: '#e3a857', honey2: '#d1924a', cut: '#f0cf95',
  cream: '#fff1d6', red: '#d8322a', red2: '#a9211f', yolk: '#f6b62c', leaf: '#2f7d46', leaf2: '#57a64a', fir: ['#2f6b4a', '#3a7a50', '#275c43'],
  blue: '#2a62b5', stone: '#b9b3a6', stone2: '#9d978c', snow: '#f7fbff', slate: '#4b5361', plum: '#6d3b78', mustard: '#dda12f', teal: '#1f8a8c',
};
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d),
  cyl = (a: number, b: number, h: number, n = 8) => new T.CylinderGeometry(a, b, h, n),
  ball = (r: number, n = 10) => new T.SphereGeometry(r, n, max(4, Math.round(n * 0.7))),
  turned = (p: P2[], n = 18) => new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), n),
  tube = (p: number[][], r: number, n = 8, m = 6) => new T.TubeGeometry(new T.CatmullRomCurve3(p.map(([x, y, z]) => V(x, y, z))), n, r, m);
function part(geo: G, col: string, m?: T.Matrix4 | null): G {
  const g = geo.index ? geo.toNonIndexed() : geo,
    k = new T.Color(col),
    n = g.attributes.position.count,
    c = new Float32Array(n * 3);
  if (m) g.applyMatrix4(m);
  g.deleteAttribute('uv');
  for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  return g;
}
const join = (L: G[]) => mergeGeometries(L)!;
const moved = (L: G[], m: T.Matrix4) => L.map((g) => g.applyMatrix4(m));
/** a beam with its edges cut off, as an axe leaves them */
function beam(w: number, h: number, d: number, c = 0.12) {
  const s = new T.Shape(),
    a = w / 2, b = h / 2, k = c * Math.min(w, h);
  s.moveTo(-a + k, -b); s.lineTo(a - k, -b); s.lineTo(a, -b + k); s.lineTo(a, b - k); s.lineTo(a - k, b); s.lineTo(-a + k, b); s.lineTo(-a, b - k); s.lineTo(-a, -b + k); s.closePath();
  return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}
// ---- painting ----
const flat = (x0: number, y0: number, z0: number, ry = 0, tilt = 0): Wall => (x, y) =>
  V(x, y * cos(tilt), -y * sin(tilt)).applyAxisAngle(V(0, 1, 0), ry).add(V(x0, y0, z0));
const lain = (x0: number, y0: number, z0: number): Wall => (x, y) => V(x0 + x, y0, z0 - y);
function lay(tri: P2[], w: Wall, col: string, up = 0.03): G {
  const n = tri.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), e = 0.02;
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]],
      ok = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    (ok ? [a, b, c] : [a, c, b]).forEach(([x, y], j) => {
      const p = w(x, y), k = w(x + e, y).sub(w(x - e, y)).cross(w(x, y + e).sub(w(x, y - e))).normalize();
      p.addScaledVector(k, up);
      pos.set([p.x, p.y, p.z], (i + j) * 3);
      nor.set([k.x, k.y, k.z], (i + j) * 3);
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  return part(g, col);
}
const disc = (r0: number, r1: number, n = 8, x = 0, y = 0, a = 0, b = PI * 2): P2[] => {
  const o: P2[] = [];
  for (let i = 0; i < n; i++) {
    const p = a + ((b - a) * i) / n, q = a + ((b - a) * (i + 1)) / n, f = (r: number, t: number): P2 => [x + cos(t) * r, y + sin(t) * r];
    o.push(f(r0, p), f(r1, p), f(r1, q));
    if (r0 > 0) o.push(f(r0, p), f(r1, q), f(r0, q));
  }
  return o;
};
const quad = (x0: number, x1: number, y0: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]];
/** a petal from (x, y) towards angle a: long l, wide w */
const petal = (x: number, y: number, a: number, l: number, w: number): P2[] => {
  const f = (u: number, v: number): P2 => [x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v];
  return [f(0, 0), f(l * 0.55, -w / 2), f(l, 0), f(0, 0), f(l, 0), f(l * 0.55, w / 2)];
};
const star = (w: Wall, x: number, y: number, r: number, col = INK.cream, heart = INK.yolk, n = 8): G[] => [
  lay(Array.from({ length: n }, (_, i) => petal(x, y, (i / n) * PI * 2 + 0.2, r, r * 0.52)).flat(), w, col, 0.04),
  lay(disc(0, r * 0.28, 7, x, y), w, heart, 0.06),
];
const tulip = (w: Wall, x: number, y: number, r: number, col = INK.red): G[] => [
  lay([...petal(x, y, PI / 2 + 0.42, r, r * 0.62), ...petal(x, y, PI / 2 - 0.42, r, r * 0.62)], w, col, 0.04),
  lay(petal(x, y + r * 0.05, PI / 2, r * 0.86, r * 0.42), w, INK.yolk, 0.06),
];
/** the painted bunch of the whole mountain: an edelweiss between two tulips on green stalks */
export const bunch = (w: Wall, x: number, y: number, s: number): G[] => [
  lay([...quad(x - 0.05 * s, x + 0.05 * s, y, y + 1.1 * s), ...petal(x, y + 0.1 * s, 0.75, 1.15 * s, 0.24 * s), ...petal(x, y + 0.1 * s, PI - 0.75, 1.15 * s, 0.24 * s), ...petal(x, y, 0.2, 0.8 * s, 0.26 * s), ...petal(x, y, PI - 0.2, 0.8 * s, 0.26 * s)], w, INK.leaf2, 0.035),
  ...star(w, x, y + 1.35 * s, 0.52 * s),
  ...tulip(w, x + 0.82 * s, y + 0.8 * s, 0.6 * s),
  ...tulip(w, x - 0.82 * s, y + 0.8 * s, 0.6 * s),
];
/** a band of teeth */
const teeth = (w: Wall, x0: number, x1: number, y: number, h: number, col: string, n = Math.round((x1 - x0) / h)): G =>
  lay(Array.from({ length: n }, (_, i): P2[] => { const d = (x1 - x0) / n, x = x0 + d * i; return [[x + d * 0.08, y], [x + d * 0.92, y], [x + d / 2, y + h]]; }).flat(), w, col, 0.04);

// ---- trees, flowers, stones ----
/** three skirts on a trunk, 12 high. k picks the green, snow puts white caps on */
export function fir(k = 0, snow = false): G {
  const c = INK.fir[k % 3], c2 = new T.Color(c).offsetHSL(0, 0, 0.045).getStyle(), L = [part(cyl(0.5, 0.75, 3, 7), INK.walnut2, at(0, 1.5, 0))];
  [[4.1, 2.2, 5], [3.2, 5.2, 4.4], [2.2, 8, 4]].forEach(([r, y, h], i) => {
    L.push(part(turned([[0, 0.55], [r * 0.8, 0], [r, 0.28], [r * 0.93, 0.62], [r * 0.4, h * 0.62], [0.02, h]], 9), i % 2 ? c2 : c, at(0, y, 0, 1, 1, 1, 0, i * 0.35)));
    if (snow) L.push(part(turned([[r * 0.8, h * 0.24], [r * 0.7, h * 0.36], [r * 0.38, h * 0.68], [0.02, h * 1.04]], 9), INK.snow, at(0, y + 0.1, 0, 1.03, 1, 1.03, 0, i * 0.35)));
  });
  return join(L);
}
/** a group of painted flowers lying in the grass: 0 yellow, 1 edelweiss, 2 tulips, 3 gentian */
export function flowers(k = 0): G {
  const L: G[] = [], n = 6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.86 * Math.sqrt(i), x = cos(a) * r, z = sin(a) * r, y = 0.4 + ((i * 5) % 3) * 0.12;
    L.push(lay([...petal(x, -z, a, 0.7, 0.3), ...petal(x, -z, a + 2.2, 0.7, 0.3)], lain(0, 0.1, 0), INK.leaf2, 0.03));
    L.push(part(cyl(0.07, 0.09, y, 4), INK.leaf, at(x, y / 2, z)));
    if (k === 2) L.push(part(turned([[0, 0], [0.36, 0.16], [0.42, 0.5], [0.2, 0.95]], 6), INK.red, at(x, y - 0.05, z)));
    else {
      const w: Wall = (u, v) => V(x + u, y + 0.02 - v * 0.3, z - v);
      L.push(...star(w, 0, 0, k === 1 ? 0.62 : 0.52, ['#ffd23c', '#fffaf0', '', '#3b62d8'][k], ['#f29a1c', '#f3c534', '', '#fff1d6'][k], k === 3 ? 5 : 6));
    }
  }
  return join(L);
}
/** a boulder with a flat painted cap of moss or snow */
export function rock(k = 0, cap: string | null = '#7fae4e'): G {
  const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const q = V(p.getX(i), p.getY(i), p.getZ(i)), f = 1 + 0.16 * sin(q.x * 5 + k * 2) * cos(q.z * 4 + k) + 0.1 * sin(q.y * 6 + k);
    p.setXYZ(i, q.x * f * 1.15, max(-0.35, q.y * f * 0.85), q.z * f);
  }
  g.computeVertexNormals();
  const o = part(g, ['#a9a49b', '#98948f', '#b5aa9c'][k % 3]), c = o.attributes.color, q = o.attributes.position;
  if (cap) {
    const kc = new T.Color(cap);
    for (let i = 0; i < c.count; i += 3) if ((q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 > 0.5) for (let j = 0; j < 3; j++) c.setXYZ(i + j, kc.r, kc.g, kc.b);
  }
  return o.translate(0, 0.3, 0);
}
export const lump = (k = 0): G => rock(k, null);

// ---- fences, gates, doors ----
/** one log of the palisade, 7.8 high; kind 1 carries a painted flower, every fifth or so */
export function log(kind = 0): G {
  const n = 9, w: Wall = (x, y) => V(sin(x / 0.78) * 0.78, y, cos(x / 0.78) * 0.78);
  return join([
    part(cyl(0.74, 0.8, 6.6, n), kind === 1 ? INK.walnut2 : INK.walnut, at(0, 3.3, 0)),
    part(cyl(0.06, 0.74, 1.2, n), INK.cut, at(0, 7.2, 0)),
    part(cyl(0.775, 0.785, 0.34, n), kind === 1 ? INK.red : INK.oak, at(0, 5.7, 0)),
    ...(kind === 1 ? [...star(w, 0, 4.2, 0.52), ...tulip(w, 0, 2.5, 0.7), lay(petal(0, 2.5, -PI / 2, 0.8, 0.24), w, INK.leaf2, 0.05)] : []),
  ]);
}
/** a post, and a rail 10 long along x, for the fence round a place */
export const post = (): G => join([part(beam(0.8, 0.8, 3.3).rotateX(PI / 2), INK.oak, at(0, 1.65, 0)), part(cyl(0.06, 0.62, 0.5, 4), INK.red, at(0, 3.5, 0, 1, 1, 1, 0, PI / 4))]);
export const rail = (l = 10): G => part(beam(0.34, 0.5, l).rotateY(PI / 2), INK.oak2);
/** a board of a wall, h high and w wide, looking to +Z and -Z; k varies the wood, art paints it */
export function board(w = 1.6, h = 7.6, k = 0, art = false): G {
  const t = [INK.oak, INK.oak2, '#985d33'][k % 3], f = flat(0, 0, 0.36), b = flat(0, 0, -0.36, PI);
  return join([
    part(beam(w * 0.95, 0.7, h, 0.14).rotateX(-PI / 2), t, at(0, h / 2, 0)),
    ...[f, b].flatMap((q) => [lay(quad(-w * 0.4, w * 0.4, h - 0.75, h - 0.45), q, INK.red, 0.02), ...(art ? bunch(q, 0, h * 0.4, w * 0.52) : [])]),
  ]);
}
/** a plank of a door that gives way: honey-coloured, so one learns that only this breaks; w wide, 7.2 high */
export function plank(w = 1.5, h = 7.2, k = 0): G {
  const L = [part(beam(w * 0.95, 0.7, h, 0.14).rotateX(-PI / 2), k % 2 ? INK.honey : INK.honey2, at(0, h / 2, 0))];
  for (const q of [flat(0, 0, 0.36), flat(0, 0, -0.36, PI)]) L.push(...(k % 2 ? star(q, 0, h * 0.5, w * 0.36) : [...tulip(q, 0, h * 0.47, w * 0.5), lay(petal(0, h * 0.47, -PI / 2, w * 0.6, w * 0.2), q, INK.leaf, 0.04)]));
  return join(L);
}
/** iron of the door: two bands and a cross, l wide */
export const iron = (l: number): G => join([[1.6, l, 0], [5.6, l, 0], [3.6, l * 0.6, 0.52], [3.6, l * 0.6, -0.52]].map(([y, a, r]) => part(beam(0.6, 0.34, a).rotateY(PI / 2), INK.red2, at(0, y, 0.45, 1, 1, 1, 0, 0, r))));
/** the gate out of a place: two carved posts and a painted beam, an opening of 2w */
export function gate(w = 7.5): G {
  const L: G[] = [], b = flat(0, 9.3, 0.62), b2 = flat(0, 9.3, -0.62, PI);
  for (const s of [-1, 1]) {
    L.push(part(beam(1.5, 1.5, 10).rotateX(-PI / 2), INK.oak, at(s * (w + 0.9), 5, 0)), part(cyl(0.1, 1.35, 1.3, 4), INK.red, at(s * (w + 0.9), 11, 0, 1, 1, 1, 0, PI / 4)), part(box(2, 0.5, 2), INK.walnut, at(s * (w + 0.9), 0.25, 0)));
    for (const [z, r] of [[0.76, 0], [-0.76, PI]]) L.push(...bunch(flat(s * (w + 0.9), 3.4, z, r), 0, 0, 0.95));
  }
  L.push(part(beam(1.2, 1.7, w * 2 + 5).rotateY(PI / 2), INK.walnut2, at(0, 9.3, 0)));
  for (const q of [b, b2]) for (let i = -2; i <= 2; i++) L.push(...(i % 2 ? tulip(q, i * w * 0.36, -0.4, 0.85) : star(q, i * w * 0.36, 0, 0.62)));
  L.push(part(beam(1.9, 0.28, w * 2 + 6).rotateY(PI / 2), INK.red, at(0, 10.3, 0)));
  return join(L);
}
/** one wing of that gate, w wide, hinge at x = 0, runs to +x */
export const wing = (w = 7.2): G => join([
  ...[0.9, 2.5, 4.1, 5.7].map((y) => part(beam(0.36, 0.62, w).rotateY(PI / 2), INK.honey, at(w / 2, y, 0))),
  ...[0.4, w / 2, w - 0.4].map((x) => part(beam(0.62, 0.5, 6.6).rotateX(-PI / 2), INK.oak2, at(x, 3.3, 0))),
  part(cyl(1.15, 1.15, 0.5, 14), INK.leaf, at(w / 2, 3.3, 0, 1, 1, 1, PI / 2)),
  ...star(flat(w / 2, 3.3, 0.25), 0, 0, 0.85), ...star(flat(w / 2, 3.3, -0.25, PI), 0, 0, 0.85),
]);
/** the frame a bell hangs from: 16 high, 6.2 between the posts. The bell itself hangs from its top at y 0 */
export function frame(): G {
  const L: G[] = [];
  for (const s of [-1, 1]) {
    L.push(part(beam(1, 1, 16).rotateX(-PI / 2), INK.walnut, at(s * 3.1, 8, 0)), part(beam(1.3, 0.7, 3.4), INK.walnut2, at(s * 3.1, 0.35, 0)), part(beam(0.55, 0.55, 3.4).rotateX(-PI / 2), INK.walnut2, at(s * 2.1, 13.9, 0, 1, 1, 1, 0, 0, -s * 0.75)));
    for (const [z, r] of [[0.5, 0], [-0.5, PI]]) L.push(...bunch(flat(s * 3.1, 5, z, r), 0, 0, 0.62));
  }
  L.push(part(beam(1.2, 1.2, 9.4).rotateY(PI / 2), INK.walnut, at(0, 15.9, 0)));
  for (const s of [-1, 1]) L.push(part(beam(1.9, 0.3, 6).rotateY(PI / 2), INK.red, at(s * 2.35, 17.3, 0, 1, 1, 1, 0, 0, -s * 0.42)));
  return join(L);
}
export function bell(): G {
  const p: P2[] = [[0.16, 0], [0.95, -0.15], [1.18, -0.9], [1.34, -1.9], [1.8, -2.7], [2.2, -3.1], [2.05, -3.1], [1.6, -2.6]],
    w: Wall = (x, y) => { const r = 1.18 + ((-0.9 - y) / 1) * 0.16; return V(sin(x / r) * r, y, cos(x / r) * r); };
  return join([part(turned(p, 20), INK.red), part(new T.TorusGeometry(2.12, 0.13, 6, 24), INK.yolk, at(0, -3.05, 0, 1, 1, 1, PI / 2)), part(ball(0.45), INK.yolk, at(0, -3.35, 0)), part(new T.TorusGeometry(0.4, 0.13, 6, 12), INK.yolk, at(0, 0.3, 0)),
    ...[0, PI].flatMap((a) => moved([...star(w, 0, -1.35, 0.55), ...tulip(w, 1.15, -1.6, 0.5, INK.yolk), ...tulip(w, -1.15, -1.6, 0.5, INK.yolk)], at(0, 0, 0, 1, 1, 1, 0, a)))]);
}
/** where a sign or price stands: two posts and a frame round 14 x 7, whose middle is at y 8.6; the writing goes at z 0.2 */
export const easel = (): G => join([
  ...[-1, 1].flatMap((s) => [part(beam(1, 1, 12.6).rotateX(-PI / 2), INK.walnut, at(s * 5.4, 6.3, -0.8)), part(cyl(0.08, 0.75, 0.8, 4), INK.red, at(s * 5.4, 13, -0.8, 1, 1, 1, 0, PI / 4))]),
  part(box(14.2, 7.2, 0.4), INK.cut, at(0, 8.6, -0.1)),
  ...[-1, 1].flatMap((s) => [part(beam(0.7, 0.8, 15).rotateY(PI / 2), INK.oak, at(0, 8.6 + s * 3.7, 0)), part(beam(0.8, 0.7, 7.4).rotateX(-PI / 2), INK.oak, at(s * 7.2, 8.6, 0))]),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => star(flat(a * 7.2, 8.6 + b * 3.7, 0.36), 0, 0, 0.5)),
]);
/** the red-and-white bar of the toll gate, 14 long along x from its hinge at 0 */
export const bar = (l = 14): G => join(Array.from({ length: 8 }, (_, i) => part(cyl(0.42, 0.42, l / 8, 8), i % 2 ? INK.red : INK.cream, at((i + 0.5) * (l / 8), 0, 0, 1, 1, 1, 0, 0, PI / 2))).concat(part(ball(0.62), INK.yolk, at(l, 0, 0))));
/** the little house of a guard: 9 high, 5 wide, open in front above a painted counter */
export function hut(): G {
  const L: G[] = [part(box(5, 0.5, 5), INK.walnut, at(0, 0.25, 0)), part(box(5, 6.6, 0.5), INK.cream, at(0, 3.6, -2.2)), part(box(4.6, 6.2, 0.1), INK.walnut, at(0, 3.6, -1.9))];
  for (const s of [-1, 1]) L.push(part(box(0.5, 6.6, 4.8), INK.cream, at(s * 2.3, 3.6, 0)), part(beam(0.7, 0.7, 6.8).rotateX(-PI / 2), INK.oak, at(s * 2.3, 3.6, 2.2)), part(beam(6.4, 0.45, 4.1).rotateY(PI / 2), INK.red, at(s * 1.6, 8, 0, 1, 1, 1, 0, 0, -s * 0.62)));
  L.push(part(box(4.6, 2.7, 0.5), INK.red, at(0, 1.7, 2.1)), part(beam(1.2, 0.36, 5.4).rotateY(PI / 2), INK.honey, at(0, 3.15, 2.3)), ...bunch(flat(0, 0.75, 2.36), 0, 0, 0.95),
    lay([[-2.3, 0], [2.3, 0], [0, 1.65]], flat(0, 6.9, 2.3), INK.cream, 0), lay([[-2.3, 0], [2.3, 0], [0, 1.65]], flat(0, 6.9, -2.45, PI), INK.cream, 0), ...star(flat(0, 7.5, 2.34), 0, 0, 0.5));
  return join(L);
}
/** a farmhouse, 16 wide, 12 high. lit holds the panes: put a light in them at night */
export function chalet(k = 0, snow = false): { body: G; lit: G } {
  const wall = [INK.oak, INK.red, '#8a4f2b'][k % 3], roof = snow ? INK.snow : [INK.walnut, INK.walnut2, INK.walnut][k % 3], w = 14, d = 11, lit: G[] = [],
    L: G[] = [part(box(w, 3.6, d), INK.cream, at(0, 1.8, 0)), part(box(w + 0.6, 3.6, d + 0.6), wall, at(0, 5.4, 0)), part(beam(1.6, 0.5, w + 1.4).rotateY(PI / 2), INK.walnut, at(0, 3.7, d / 2 + 0.7))],
    a = Math.atan2(4.6, w / 2 + 0.3), l = hypot(4.6, w / 2 + 0.3) + 1.8;
  for (const z of [d / 2 + 0.3, -d / 2 - 0.3]) L.push(lay([[-w / 2 - 0.3, 0], [w / 2 + 0.3, 0], [0, 4.6]], flat(0, 7.2, z, z < 0 ? PI : 0), wall, 0));
  for (const s of [-1, 1]) L.push(part(beam(d + 4, 0.6, l).rotateY(PI / 2), roof, at(s * (l / 2) * cos(a), 11.9 - (l / 2) * sin(a) + 0.25, 0, 1, 1, 1, 0, 0, -s * a)), ...(snow ? [] : [part(beam(0.4, 0.8, l).rotateY(PI / 2), INK.red, at(s * (l / 2) * cos(a), 11.9 - (l / 2) * sin(a) + 0.25, d / 2 + 2, 1, 1, 1, 0, 0, -s * a))]));
  // balcony with flowers
  for (let i = 0; i <= 12; i++) L.push(part(box(0.3, 1.3, 0.2), INK.honey, at(-w / 2 + (i * w) / 12, 4.5, d / 2 + 1.4)));
  L.push(part(beam(0.4, 0.34, w + 0.8).rotateY(PI / 2), INK.oak2, at(0, 5.2, d / 2 + 1.4)));
  for (let i = 0; i < 9; i++) L.push(part(new T.IcosahedronGeometry(0.62, 0), i % 3 ? '#e5392f' : INK.leaf2, at(-w / 2 + 0.9 + i * 1.53, 5.45, d / 2 + 1.5, 1, 0.75, 0.8, 0, i)));
  const pane = (x: number, y: number, s: number) => {
    lit.push(part(box(1.3 * s, 1.5 * s, 0.12), '#ffd98a', at(x, y, d / 2 + (y > 3.6 ? 0.36 : 0.06))));
    const z = d / 2 + (y > 3.6 ? 0.42 : 0.12);
    L.push(part(box(0.14, 1.5 * s, 0.1), INK.cream, at(x, y, z + 0.04)), part(box(1.3 * s, 0.14, 0.1), INK.cream, at(x, y, z + 0.04)));
    for (const e of [-1, 1]) L.push(part(box(0.62 * s, 1.75 * s, 0.16), INK.leaf, at(x + e * 1.02 * s, y, z)));
  };
  [-4.6, 0, 4.6].forEach((x) => pane(x, 6.5, 0.9));
  pane(0, 9.2, 0.8);
  pane(4.4, 1.9, 0.9);
  L.push(part(box(2.6, 3, 0.2), INK.leaf, at(-3.4, 1.5, d / 2 + 0.1)), ...star(flat(-3.4, 1.8, d / 2 + 0.2), 0, 0, 0.75), part(box(1.3, 2.6, 1.3), INK.cream, at(3.4, 11.4, -2)), part(box(1.7, 0.4, 1.7), INK.red, at(3.4, 12.8, -2)));
  return { body: join(L), lit: join(lit) };
}
/** the cut of the roof over a barn: one slab, w wide along x, l down the slope, its middle at 0 */
export const shingle = (w: number, l: number, k = 0, soft = false): G => {
  const c = soft ? [INK.honey, INK.honey2] : [INK.red2, INK.red], up: Wall = (x, y) => V(x, 0.38, -y);
  return join([part(beam(w * 0.97, 0.7, l), c[k % 2]), ...[-0.3, 0, 0.3].map((u) => part(box(w * 0.97, 0.14, 0.3), c[(k + 1) % 2], at(0, 0.4, u * l))), ...(soft && k % 2 ? star(up, 0, l * 0.15, w * 0.36, INK.red) : [])]);
};

// ---- the camp ----
/** a patchwork tent, ridge along z, 11 long, 7.4 high */
export function tent(k = 0): G {
  const [a, b, c] = [[INK.plum, INK.mustard, '#8d5a96'], [INK.mustard, INK.plum, '#c27b2a'], [INK.teal, INK.mustard, '#2f6f86']][k % 3], tilt = 0.72, L: G[] = [];
  for (const s of [-1, 1]) {
    const m = at(s * 2.45, 3.2, 0, 1, 1, 1, 0, 0, s * tilt);
    L.push(part(box(0.25, 7.8, 11), a, m.clone()));
    const w: Wall = (x, y) => V(s * 0.13, y, -s * x).applyMatrix4(m);
    L.push(lay(quad(-5.5, 5.5, -3.9, -3.2), w, b, 0.02), lay(quad(-3.6, -0.9, -1.6, 1.1), w, b, 0.03), lay(quad(1.6, 3.6, 0, 2), w, c, 0.03), ...star(w, -2.25, -0.25, 0.95), teeth(w, -5.5, 5.5, -3.2, 0.7, b));
  }
  for (const z of [-5.3, 5.3]) L.push(part(cyl(0.16, 0.2, 7.6, 6), INK.oak, at(0, 3.7, z)), part(ball(0.4, 8), INK.yolk, at(0, 7.6, z)));
  L.push(lay([[-4.4, 0], [4.4, 0], [0, 5.9]], flat(0, 0.1, -5.2, PI), a, 0), lay([[-4.3, 0], [-1.1, 0], [0, 5.9]], flat(0, 0.1, 5.35), c, 0), lay([[1.1, 0], [4.3, 0], [0, 5.9]], flat(0, 0.1, 5.35), c, 0), part(cyl(0.18, 0.18, 11.6, 6), INK.oak, at(0, 6.1, 0, 1, 1, 1, PI / 2)));
  return join(L);
}
/** a striped cap that hangs down on one side; sits on a head of radius 1 at y 0 */
export function nightcap(k = 0): G {
  const c = k % 2 ? [INK.blue, INK.cream] : [INK.red, INK.cream], L: G[] = [], way = new T.CatmullRomCurve3([V(0, 0, 0), V(0.15, 1, 0), V(0.75, 1.6, 0), V(1.45, 1.25, 0)]);
  for (let i = 0; i < 6; i++) {
    const a = way.getPoint(i / 6), b = way.getPoint((i + 1) / 6), d = b.clone().sub(a), l = d.length();
    L.push(part(cyl(0.95 * (1 - (i + 1) / 7), 0.95 * (1 - i / 7), l * 1.05, 10), c[i % 2], new T.Matrix4().compose(a.add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))));
  }
  return join([...L, part(new T.TorusGeometry(0.95, 0.2, 6, 14), INK.cream, at(0, 0, 0, 1, 1, 1, PI / 2)), part(ball(0.34, 8), INK.cream, at(1.5, 1.1, 0))]);
}
/** a broad yellow scarf with two ends, for a neck of radius 0.13 that goes up along y */
export const scarf = (): G => join([part(new T.TorusGeometry(0.145, 0.062, 7, 16), '#ffd21f', at(0, 0, 0, 1, 1, 1.7, PI / 2)), part(ball(0.07, 7), '#ffb800', at(0, -0.03, 0.17)), ...[-1, 1].map((s) => part(box(0.085, 0.24, 0.03), s > 0 ? '#ffd21f' : '#ffc400', at(s * 0.05, -0.15, 0.19, 1, 1, 1, 0.2, 0, s * 0.28)))]);
/** where the fire lies: stones and logs; the flames are the game's own */
export const hearth = (): G => join([
  ...[0, 1, 2, 3, 4].map((i) => part(cyl(0.35, 0.4, 4.4, 7), INK.walnut2, at(cos(i * 1.256) * 0.9, 0.8, sin(i * 1.256) * 0.9, 1, 1, 1, 0.5, i * 1.256, PI / 2 - 0.3))),
  ...Array.from({ length: 11 }, (_, i) => part(new T.IcosahedronGeometry(1, 0), i % 2 ? INK.stone : INK.stone2, at(cos(i * 0.571) * 3.1, 0.4, sin(i * 0.571) * 3.1, 0.8, 0.6, 0.8, 0, i))),
]);
/** a frying pan with an egg in it, on the ground */
export const pan = (): G => join([part(cyl(1.5, 1.25, 0.5, 16), INK.slate, at(0, 0.3, 0)), part(cyl(1.3, 1.3, 0.1, 16), '#2f3440', at(0, 0.56, 0)), part(beam(0.36, 0.26, 2.6), INK.oak, at(0, 0.5, 2.5)), part(cyl(0.8, 0.72, 0.1, 9), INK.snow, at(0.1, 0.64, -0.1)), part(ball(0.34), INK.yolk, at(0.15, 0.7, -0.1, 1, 0.6, 1))]);
/** a round cheese with a wedge gone */
export const cheese = (): G => join([part(new T.CylinderGeometry(1.5, 1.5, 0.95, 18, 1, false, 0.4, 5.5), INK.yolk, at(0, 0.5, 0)), part(new T.CylinderGeometry(1.52, 1.52, 0.2, 18, 1, false, 0.4, 5.5), '#e08d1e', at(0, 0.98, 0)),
  ...[0.4, 5.9].map((a) => part(box(0.02, 0.95, 1.5), '#ffd97a', at(sin(a) * 0.75, 0.5, cos(a) * 0.75, 1, 1, 1, 0, a)))]);

// ---- mill, village, castle ----
export function mill(): { body: G; sails: G } {
  const p: P2[] = [[5.6, 0], [5.2, 3.4], [4.3, 11], [3.7, 16.5]], R = (y: number) => 5.6 - y * 0.115, w = (a: number, y0: number): Wall => (x, y) => { const r = R(y0 + y), q = a + x / r; return V(sin(q) * r, y0 + y, cos(q) * r); }, L: G[] = [part(turned(p, 16), INK.cream), part(turned([[6, 0], [6, 1.6], [5.4, 1.6]], 16), INK.stone)];
  for (let i = 0; i < 6; i++) L.push(...(i % 2 ? star(w((i / 6) * PI * 2, 13.4), 0, 0, 0.8, INK.red, INK.yolk) : tulip(w((i / 6) * PI * 2, 12.8), 0, 0, 1.2)));
  L.push(part(turned([[5.05, 0], [5.15, 0.5], [4.98, 0.5]], 16), INK.red, at(0, 5.4, 0)), part(turned([[4.5, 0], [4.55, 0.4], [4.2, 0.5], [3.4, 2.7], [1.6, 4.4], [0, 4.9]], 16), INK.red, at(0, 16.4, 0)), part(ball(0.6), INK.yolk, at(0, 21.4, 0)),
    part(box(3, 4.6, 0.6), INK.leaf, at(0, 2.3, 5.25)), ...bunch(flat(0, 1.2, 5.56), 0, 0, 1.1), part(cyl(0.55, 0.55, 3, 8), INK.walnut, at(0, 16.6, 4.4, 1, 1, 1, PI / 2)));
  for (const [a, y] of [[0.9, 8], [-0.9, 8], [0, 9.5]]) L.push(lay(disc(0, 0.9, 10), w(a, y), INK.walnut, 0.03), lay([...quad(-0.09, 0.09, -0.9, 0.9), ...quad(-0.9, 0.9, -0.09, 0.09)], w(a, y), INK.cream, 0.06));
  // four sails that turn round z; hang them at (0, 16.6, 6)
  const S: G[] = [part(cyl(0.9, 0.9, 0.8, 10), INK.yolk, at(0, 0, 0, 1, 1, 1, PI / 2))];
  for (let i = 0; i < 4; i++) S.push(...moved([part(beam(0.5, 0.4, 12.6).rotateX(-PI / 2), INK.walnut, at(0, 6.3, 0)), part(box(3.6, 9.4, 0.2), '#ef6a4c', at(1.5, 7.6, 0)), part(box(3.6, 0.5, 0.3), INK.cream, at(1.5, 12.1, 0)), part(box(3.6, 0.5, 0.3), INK.cream, at(1.5, 3.1, 0)), ...star(flat(1.5, 9.4, 0.12), 0, 0, 1.3), ...tulip(flat(1.5, 4.6, 0.12), 0, 0, 1.7, INK.yolk)], at(0, 0, 0, 1, 1, 1, 0, 0, (i * PI) / 2)));
  return { body: join(L), sails: join(S) };
}
/** a washing line, 12 long: shirts, a checked cloth, one pair of very large trousers */
export function washing(): G {
  const L: G[] = [-6, 6].map((x) => part(cyl(0.2, 0.26, 6.4, 7), INK.oak, at(x, 3.2, 0)));
  L.push(part(tube([[-6, 6, 0], [0, 5.4, 0], [6, 6, 0]], 0.06, 8, 4), INK.cream));
  const cloth = (x: number, c: string, t: P2[]) => { L.push(lay(t, flat(x, 5.4, 0), c, 0.02), lay(t, flat(x, 5.4, 0, PI), c, 0.02)); };
  const down = (w: number, h: number): P2[] => quad(-w / 2, w / 2, -h, 0.1);
  cloth(-4.2, INK.cream, [...down(1.5, 2.3), ...quad(-1.5, 1.5, -0.8, 0)]);
  cloth(-1.2, INK.blue, [...quad(-0.95, 0.95, -0.9, 0), ...quad(-0.95, -0.12, -3, -0.9), ...quad(0.12, 0.95, -3, -0.9)]);
  cloth(1.7, INK.cream, down(2.4, 2.2));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) cloth(1.7, INK.red, quad(-1.2 + i * 0.6, -0.6 + i * 0.6, -2.2 + j * 0.55, -1.65 + j * 0.55));
  cloth(4.4, INK.yolk, [...down(1.3, 2), ...quad(-1.3, 1.3, -0.7, 0)]);
  return join(L);
}
/** stone wall of the castle, w long along x, h high, with teeth on top; a course of painted shields */
export function wall(w = 12, h = 12): G {
  const L: G[] = [part(box(w, h, 2.6), '#8b90ad', at(0, h / 2, 0)), part(box(w, 0.7, 3.2), '#6d7296', at(0, h, 0)), part(box(w, 1.4, 3.4), '#6d7296', at(0, 0.7, 0))];
  for (let i = 0; i < Math.round(w / 3); i++) L.push(part(box(1.7, 1.8, 2.8), '#9da3c2', at(-w / 2 + 1.5 + i * 3, h + 1.1, 0)));
  for (const [z, r] of [[1.32, 0], [-1.32, PI]]) {
    const q = flat(0, 0, z, r), B: P2[] = [];
    for (let j = 0; j < 7; j++) for (let i = 0; i < w / 3; i++) if ((i * 7 + j * 3) % 4 < 2) { const x = -w / 2 + 0.3 + i * 3 + (j % 2) * 1.2; if (x + 1.9 < w / 2) B.push(...quad(x, x + 1.9, 1.9 + j * (h - 3) / 7, 2.9 + j * (h - 3) / 7)); }
    L.push(lay(B, q, '#9da3c2', 0.03));
    for (const x of [-w / 4, w / 4]) L.push(lay([[x - 1, h * 0.72], [x + 1, h * 0.72], [x + 1, h * 0.5], [x - 1, h * 0.72], [x + 1, h * 0.5], [x - 1, h * 0.5], [x - 1, h * 0.5], [x + 1, h * 0.5], [x, h * 0.36]], q, INK.mustard, 0.05), ...star(q, x, h * 0.58, 0.7, INK.slate, INK.cream, 6));
  }
  return join(L);
}
export const tower = (h = 22): G => join([
  part(turned([[5, 0], [5, 1.4], [4.4, 1.6], [4.1, h - 3], [5, h - 1.6], [5, h], [0, h]], 14), '#8b90ad'), part(turned([[5.05, h - 1.6], [5.1, h - 0.9], [5.02, h - 0.9]], 14), INK.mustard),
  ...Array.from({ length: 7 }, (_, i) => part(box(1.7, 1.8, 1.1), '#9da3c2', at(sin(i * 0.898) * 4.4, h + 0.9, cos(i * 0.898) * 4.4, 1, 1, 1, 0, i * 0.898))),
  part(turned([[4.2, 0], [3.9, 0.2], [0, 7.4]], 14), INK.plum, at(0, h + 0.2, 0)), part(cyl(0.14, 0.14, 3, 5), INK.walnut, at(0, h + 8.6, 0)), lay([[0, 0], [3, 0.8], [0, 1.7]], flat(0.1, h + 8.2, 0), INK.mustard, 0.02), lay([[0, 0], [-3, 0.8], [0, 1.7]], flat(0.1, h + 8.2, 0, PI), INK.mustard, 0.02),
  ...[0, 2.1, 4.2].map((a) => part(box(0.9, 2.4, 0.4), INK.walnut, at(sin(a) * 4.25, h * 0.6, cos(a) * 4.25, 1, 1, 1, 0, a))),
]);

// ---- small things ----
export const hay = (): G => join([part(cyl(1.25, 1.25, 1.9, 14), INK.honey, at(0, 1.25, 0, 1, 1, 1, PI / 2)), ...[-0.96, 0.96].map((z) => part(cyl(0.85, 0.85, 0.04, 12), '#f4c778', at(0, 1.25, z, 1, 1, 1, PI / 2))), ...[-0.5, 0.5].map((z) => part(cyl(1.29, 1.29, 0.18, 14), INK.red, at(0, 1.25, z, 1, 1, 1, PI / 2)))]);
export const crate = (): G => join([part(box(1.8, 1.8, 1.8), INK.oak2, at(0, 0.9, 0)), part(box(1.98, 0.32, 1.98), INK.walnut2, at(0, 1.65, 0)), part(box(1.98, 0.32, 1.98), INK.walnut2, at(0, 0.16, 0)), ...[0, 1, 2, 3].flatMap((i) => moved(star(flat(0, 0.9, 0.91), 0, 0, 0.5), at(0, 0, 0, 1, 1, 1, 0, (i * PI) / 2)))]);
/** three leaves and a white head: food */
export const clover = (): G => join([...[0, 2.09, 4.19].map((a) => part(ball(1, 6), INK.leaf2, at(cos(a) * 0.5, 0.5, sin(a) * 0.5, 0.55, 0.16, 0.55))), part(cyl(0.06, 0.08, 1, 4), INK.leaf, at(0, 0.5, 0)), part(new T.IcosahedronGeometry(0.42, 1), '#fff3f3', at(0, 1.15, 0)), part(new T.IcosahedronGeometry(0.3, 0), '#f2a9bd', at(0, 1, 0))]);
/** the umbrella of that wolf; the hand is at y 0 */
export function umbrella(): G {
  const L: G[] = [part(cyl(0.08, 0.08, 3.4, 5), INK.walnut, at(0, 1.5, 0)), part(ball(0.16, 6), INK.yolk, at(0, 4.1, 0))];
  for (let i = 0; i < 8; i++) L.push(part(new T.LatheGeometry([[2.3, 0], [2.0, 0.55], [1.2, 1], [0, 1.25]].map(([x, y]) => new T.Vector2(x, y)), 1, (i / 8) * PI * 2, PI / 4), i % 2 ? INK.red : INK.red2, at(0, 2.8, 0)));
  return join(L);
}
/** a checked parachute over one sheep; the sheep hangs at y 0 */
export function chute(k = 0): G {
  const c = [INK.red, INK.blue][k % 2], L: G[] = [];
  for (let i = 0; i < 10; i++) for (const [j, a, b] of [[0, [2.4, 0], [2.15, 0.8]], [1, [2.15, 0.8], [1.3, 1.45]], [2, [1.3, 1.45], [0, 1.7]]] as [number, P2, P2][]) L.push(part(new T.LatheGeometry([a, b].map(([x, y]) => new T.Vector2(x, y)), 1, (i / 10) * PI * 2, PI / 5), (i + j) % 2 ? c : INK.cream, at(0, 3.4, 0)));
  for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + 0.4; L.push(part(tube([[0, 0.6, 0], [cos(a) * 2.3, 3.45, sin(a) * 2.3]], 0.035, 1, 3), INK.cream)); }
  return join(L);
}
/** thorns: arches of thick carved wood, one in the other, with spikes on their backs; 7 wide, 3.6 high */
export function thorn(k = 0): G {
  const L: G[] = [], c = [INK.walnut, INK.walnut2];
  ([[0, 0, 0, 3, 0.36, 7], [k ? -0.9 : 0.8, 0, 0.55, 1.75, 0.32, 5], [k ? 2.6 : -2.7, 0, -0.5, 1.5, 0.3, 4]] as const).forEach(([x, y, z, r, w, n], i) => {
    L.push(part(new T.TorusGeometry(r, w, 7, 14, PI), c[(i + k) % 2], at(x, y, z)));
    for (let u = 1; u < n; u++) { const a = (u / n) * PI; L.push(part(cyl(0, w * 0.8, w * 2.9, 5), INK.oak, at(x + cos(a) * (r + w * 1.9), y + sin(a) * (r + w * 1.9), z, 1, 1, 1, 0, 0, a - PI / 2))); }
  });
  return join(L);
}
/** the painted gate at the mouth of a crack: so wide inside, its beam 8 high */
export function arch(w = 9): G {
  const L: G[] = [];
  for (const s of [-1, 1]) {
    L.push(part(beam(1.5, 1.2, 9).rotateX(-PI / 2), INK.oak, at(s * (w / 2 + 0.75), 4.5, 0)), part(beam(2, 1.7, 0.7), INK.cut, at(s * (w / 2 + 0.75), 0.3, 0)));
    for (const [z, r] of [[0.62, 0], [-0.62, PI]]) L.push(...bunch(flat(s * (w / 2 + 0.75), 4.6, z, r), 0, 0, 0.9));
  }
  L.push(part(beam(2.2, 1.9, w + 5.4).rotateY(PI / 2), INK.oak2, at(0, 9.6, 0)), part(beam(0.5, 2.3, w + 6).rotateY(PI / 2), INK.red, at(0, 10.8, 0)));
  for (const [z, r] of [[0.97, 0], [-0.97, PI]]) for (const x of [-w * 0.36, 0, w * 0.36]) L.push(...star(flat(x, 9.6, z, r), 0, 0, 0.82));
  return join(L);
}
/** for the pieces in other files */
export { at as spot, ball, beam, box, cyl, flat, join, part, star };
// ---- the end of the world: cut boards standing behind one another ----
/** a mountain as one thick board, 100 wide, 60 to 90 high, with a painted cap of snow and a rim */
export function peak(k = 0, col = '#6f8fb8', cap = INK.snow): G {
  const P: P2[] = [[[-50, 0], [-30, 26], [-22, 24], [-4, 66], [4, 60], [16, 42], [24, 45], [50, 0]], [[-50, 0], [-26, 38], [-16, 34], [2, 82], [14, 58], [22, 60], [50, 0]], [[-50, 0], [-34, 34], [-24, 52], [-14, 44], [6, 72], [26, 30], [34, 32], [50, 0]]][k % 3] as P2[],
    s = new T.Shape(P.map(([x, y]) => new T.Vector2(x, y))), top = max(...P.map((p) => p[1])), i = P.findIndex((p) => p[1] === top), cut = (a: P2, b: P2, u: number): P2 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u],
    l = cut(P[i], P[i - 1], 0.62), r = cut(P[i], P[i + 1], 0.8), m = P[i], w = flat(0, 0, 6);
  return join([part(new T.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false }), col), lay([m, l, [l[0] + 5, l[1] - 5], m, [l[0] + 5, l[1] - 5], [(l[0] + r[0]) / 2 - 1, (l[1] + r[1]) / 2 + 5], m, [(l[0] + r[0]) / 2 - 1, (l[1] + r[1]) / 2 + 5], [r[0] - 3, r[1] - 6], m, [r[0] - 3, r[1] - 6], r], w, cap, 0.3)]);
}
/** a rounded hill as a board, 90 wide */
export const knoll = (col: string, h = 26): G => { const s = new T.Shape(); s.moveTo(-45, 0); s.bezierCurveTo(-30, h, -14, h * 1.15, 4, h * 0.9); s.bezierCurveTo(20, h * 0.7, 34, h * 0.75, 45, 0); return part(new T.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false, curveSegments: 10 }), col); };
/** a cloud cut from two boards, 24 wide: white in front, a rim behind */
export function cloud(rim = '#bcd7ee', col = '#ffffff'): G {
  const f = (k: number, d: number) => { const s = new T.Shape(); s.moveTo(-11 * k, 0); s.lineTo(11 * k, 0); s.absarc(8.4 * k, 2.4 * k, 2.7 * k, -0.6, 1.9, false); s.absarc(2.4 * k, 4.6 * k, 4 * k, 0.1, 2.6, false); s.absarc(-4.4 * k, 3.4 * k, 3 * k, 0.7, 2.9, false); s.absarc(-8.6 * k, 2 * k, 2.2 * k, 1.2, 4.2, false); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 7 }); };
  return join([part(f(1.07, 0.6), rim, at(0, -0.5, -0.8)), part(f(1, 0.8), col)]);
}
// ---- light and colour of the ten places ----
/** sky from top to rim; ground, its painted patches, the road; far hills; sun and shade; haze */
export const PLACES = [
  { name: 'The stall', sky: ['#4fa9e6', '#cfeefb'], ground: '#7fbf4d', patch: '#8fcb57', road: '#f0dcae', hills: ['#4f9a5b', '#6f8fb8'], sun: '#fff3d6', shade: '#8fb4d8', haze: '#cfeefb', flowers: [0, 1], light: 1 },
  { name: 'The toll gate', sky: ['#5db4ea', '#dff3f7'], ground: '#86c24a', patch: '#97cf55', road: '#f3dfb4', hills: ['#5aa35a', '#7d9cc2'], sun: '#fff1cf', shade: '#93b8d6', haze: '#dff3f7', flowers: [0, 2], light: 1 },
  { name: 'The gorge of ledges', sky: ['#f2b79a', '#fde6d2'], ground: '#9dae4a', patch: '#acba55', road: '#e9c08f', hills: ['#c9785a', '#b58fa6'], sun: '#ffe7c4', shade: '#b79ab8', haze: '#fbdcc6', flowers: [2, 0], light: 1, rock: '#d68c78', rock2: '#c37868', water: '#38b7b4' },
  { name: 'The sleeping camp', sky: ['#1b2566', '#4a4a9e'], ground: '#2f3f86', patch: '#38499a', road: '#6a6fb4', hills: ['#26357a', '#5561ad'], sun: '#b9c8ff', shade: '#4a4fa6', haze: '#3f4696', flowers: [1, 3], light: 0.92 },
  { name: 'The mill in the wind', sky: ['#2f97cf', '#bfe9f0'], ground: '#a9bf45', patch: '#e6b94a', road: '#f4e0a8', hills: ['#e0ae45', '#5f94b8'], sun: '#fff0c2', shade: '#7fb3cf', haze: '#bfe9f0', flowers: [3, 0], light: 1.05, rock: '#e7d6b3', rock2: '#cdb68d', water: '#16708f' },
  { name: 'The siege', sky: ['#7a8fd0', '#f7cf9e'], ground: '#74a94a', patch: '#82b652', road: '#e9cfa2', hills: ['#5c8a5c', '#8a83b8'], sun: '#ffdca6', shade: '#8a86c4', haze: '#f3cda6', flowers: [2, 1], light: 0.95 },
  { name: 'The lake', sky: ['#6cc0e0', '#eef9fb'], ground: '#d9ecf5', patch: '#c3e2f0', road: '#ffffff', hills: ['#8fb9d6', '#a9bfe0'], sun: '#fffaf0', shade: '#8fb8e6', haze: '#e6f5fa', flowers: [], light: 1, water: '#5cc6cf', ice: '#a6e3e4' },
  { name: 'The avalanche slope', sky: ['#f08fa0', '#ffe0d6'], ground: '#f1f7ff', patch: '#dfebfb', road: '#ffffff', hills: ['#7ea2dc', '#a8b9ea'], sun: '#ffe9dc', shade: '#6f8fe0', haze: '#fbdcd8', flowers: [], light: 1, rock: '#4b5568' },
  { name: "The wolves' castle", sky: ['#51508f', '#f0a77a'], ground: '#6fa257', patch: '#7fb260', road: '#ecc99a', hills: ['#5f6aa6', '#8d7fc0'], sun: '#ffd2a0', shade: '#8f88dc', haze: '#eab39c', flowers: [1], light: 1 },
  { name: 'The high pasture', sky: ['#8a6cc0', '#ffb469'], ground: '#5f9468', patch: '#779f76', road: '#e8c88f', hills: ['#a07ab8', '#c08fb4'], sun: '#ffc27a', shade: '#8a78cc', haze: '#ffc39a', flowers: [1, 0], light: 0.95, sea: '#f3c6cf' },
] as const;
