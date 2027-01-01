// Definitely Not Sheep: carved things that stand about at the edges, each with a joke of its own. Nobody runs into them.
import * as T from 'three/webgpu';
import { INK, ball, beam, cyl, flat, join, part, spot as at, star } from './sheep-wood.js';

type G = T.BufferGeometry;
const { PI } = Math;
const ext = (s: T.Shape, d: number) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -d / 2);
const wolfGrey = '#4c566b',
  eye = (x: number, y: number, z: number, r = 0.34): G[] => [part(ball(r), '#ffffff', at(x, y, z)), part(ball(r * 0.52, 8), '#1d1a1c', at(x, y - r * 0.1, z + r * 0.62))],
  /** two pointed ears */ ears = (y: number, z: number, s = 1): G[] => [-1, 1].map((k) => part(cyl(0, 0.62 * s, 1.7 * s, 4), wolfGrey, at(k * 1.05 * s, y, z, 1, 1, 0.6, 0, 0, -k * 0.2)));
/** a cow painted on a board. Behind it stands somebody with grey feet */
function cow(): G {
  const s = new T.Shape();
  s.moveTo(-3.6, 1.6);
  for (const [x, y] of [[-3.6, 4.6], [-2.8, 5.2], [2, 5.1], [2.6, 6.2], [4.2, 6.4], [5, 5.2], [4.7, 4.2], [3.4, 4], [3.1, 1.6], [2.3, 1.6], [2.2, 2.7], [-2.6, 2.6], [-2.7, 1.6]]) s.lineTo(x, y);
  s.closePath();
  const patch = (x: number, y: number, a: number, b: number) => part(cyl(1, 1, 0.1, 9), INK.walnut2, at(x, y, 0.24, a, 1, b, PI / 2));
  return join([
    part(ext(s, 0.36), INK.cream),
    patch(-2, 4.2, 1.1, 0.8),
    patch(0.9, 3.7, 1, 0.8),
    patch(3, 5.4, 0.5, 0.6),
    part(cyl(0.75, 0.75, 0.12, 10), '#f0a9a0', at(4.5, 4.8, 0.24, 1, 1, 0.8, PI / 2)),
    part(ball(0.22, 7), '#1d1a1c', at(3.7, 5.6, 0.24)),
    part(cyl(0.34, 0.55, 0.8, 8), INK.yolk, at(3.2, 3.6, 0.35)),
    part(beam(0.3, 0.3, 6), INK.oak, at(-0.4, 2.4, -1.6, 1, 1, 1, -0.9)),
    // who carries it
    ...ears(6.3, -0.7, 0.9),
    ...[-1.1, 1].flatMap((x) => [part(cyl(0.3, 0.34, 2.2, 7), wolfGrey, at(x, 1, -0.8)), part(ball(0.6, 8), wolfGrey, at(x, 0.3, -0.4, 0.85, 0.6, 1.35))]),
    part(cyl(0.1, 0.62, 3.2, 7), wolfGrey, at(-4.4, 2.6, -0.8, 1, 1, 1, 0, 0, 1)),
  ]);
}
/** a haystack that has ears, and looks */
const hay = (): G =>
  join([
    part(new T.LatheGeometry([[0, 5.4], [1, 4.9], [2.2, 3.2], [2.9, 1.4], [3, 0]].map(([x, y]) => new T.Vector2(x, y)), 12), INK.honey),
    part(cyl(2.6, 2.75, 0.4, 12), INK.honey2, at(0, 2.2, 0)),
    part(cyl(1.75, 1.9, 0.4, 12), INK.honey2, at(0, 3.8, 0)),
    ...ears(5.6, 0.2, 0.9),
    ...eye(-0.62, 3, 2.35, 0.42),
    ...eye(0.62, 3, 2.35, 0.42),
    part(ball(0.6, 8), wolfGrey, at(1.6, 0.35, 2.7, 0.8, 0.6, 1.2)),
    part(ball(0.6, 8), wolfGrey, at(-1.4, 0.35, 2.8, 0.8, 0.6, 1.2)),
  ]);
/** a scarecrow, and the crows that like it there */
const scare = (): G =>
  join([
    part(cyl(0.28, 0.32, 6, 7), INK.oak, at(0, 3, 0)),
    part(cyl(0.22, 0.22, 7.6, 7), INK.oak2, at(0, 4.9, 0, 1, 1, 1, 0, 0, PI / 2)),
    part(cyl(0.8, 1.3, 2.7, 9), INK.blue, at(0, 4.2, 0)),
    ...[-1, 1].map((s) => part(cyl(0.45, 0.6, 2.2, 8), INK.blue, at(s * 1.7, 4.9, 0, 1, 1, 1, 0, 0, PI / 2))),
    part(ball(1.05, 12), INK.cut, at(0, 6.6, 0)),
    ...eye(-0.38, 6.8, 0.8, 0.24),
    ...eye(0.38, 6.8, 0.8, 0.24),
    part(cyl(0.05, 0.2, 0.9, 6), '#ee8b2c', at(0, 6.5, 1.3, 1, 1, 1, PI / 2)),
    part(cyl(1.7, 1.7, 0.18, 14), INK.walnut, at(0, 7.4, 0)),
    part(cyl(0.75, 0.95, 1, 12), INK.walnut2, at(0, 7.9, 0)),
    part(cyl(0.97, 0.97, 0.28, 12), INK.red, at(0, 7.6, 0)),
    ...[[-3.2, 5.6, 1], [3, 5.6, -1], [0, 8.9, 1], [2.2, 5.6, 1]].flatMap(([x, y, s]) => [
      part(ball(0.5, 8), '#23232b', at(x, y, 0, 1.25, 0.95, 0.85)),
      part(ball(0.34, 8), '#23232b', at(x + s * 0.5, y + 0.5, 0)),
      part(cyl(0, 0.15, 0.5, 5), INK.yolk, at(x + s * 0.95, y + 0.48, 0, 1, 1, 1, 0, 0, -s * PI / 2)),
      part(ball(0.09, 6), '#ffffff', at(x + s * 0.6, y + 0.62, 0.27)),
    ]),
  ]);
/** a signpost: every arrow points another way, one of them down */
const post = (): G =>
  join([
    part(beam(0.8, 0.8, 8).rotateX(-PI / 2), INK.walnut, at(0, 4, 0)),
    part(cyl(0.08, 0.7, 0.8, 4), INK.red, at(0, 8.4, 0, 1, 1, 1, 0, PI / 4)),
    ...([[7, 1, 0.12, INK.cream], [5.6, -1, -0.1, INK.honey], [4.2, 1, -1.35, INK.cream], [2.9, -1, 0.5, INK.honey]] as const).map(([y, s, a, c]) => {
      const q = new T.Shape();
      q.moveTo(-0.6, -0.5);
      for (const [u, v] of [[2.6, -0.5], [3.5, 0], [2.6, 0.5], [-0.6, 0.5]]) q.lineTo(u, v);
      q.closePath();
      return part(ext(q, 0.3), c, at(0, y, 0.55, 1, 1, 1, 0, s > 0 ? 0 : PI, a));
    }),
  ]);
/** geese in a row, and the last one is a lamb */
const geese = (): G =>
  join([
    ...[0, 1, 2, 3].flatMap((i) => {
      const x = 3.6 - i * 2.1,
        k = i ? 0.72 : 1;
      return [
        part(ball(0.8, 10), INK.snow, at(x, 1.1 * k + 0.2, 0, 1.2 * k, 0.85 * k, 0.8 * k)),
        part(cyl(0.2, 0.27, 1.7, 7), INK.snow, at(x + 0.75 * k, 2 * k + 0.2, 0, k, k, k, 0, 0, -0.18)),
        part(ball(0.36, 8), INK.snow, at(x + 0.95 * k, 2.9 * k + 0.2, 0, k)),
        part(cyl(0, 0.19, 0.6, 5), '#ee8b2c', at(x + 1.45 * k, 2.85 * k + 0.2, 0, k, k, k, 0, 0, -PI / 2)),
        part(ball(0.07, 6), '#1d1a1c', at(x + 1.05 * k, 3 * k + 0.2, 0.3 * k)),
        part(cyl(0.09, 0.09, 0.6, 5), '#ee8b2c', at(x, 0.25, 0.2)),
      ];
    }),
    part(new T.IcosahedronGeometry(0.85, 1), INK.cream, at(-4.9, 1.25, 0, 1.15, 0.95, 0.9)),
    part(ball(0.42, 9), '#2a2426', at(-4, 1.7, 0, 1.05, 1, 0.8)),
    part(cyl(0, 0.24, 0.7, 5), '#ee8b2c', at(-3.4, 1.65, 0, 1, 1, 1, 0, 0, -PI / 2)),
    part(ball(0.1, 6), '#ffffff', at(-3.85, 1.85, 0.3)),
    ...[-0.4, 0.4].map((x) => part(cyl(0.1, 0.1, 0.6, 5), '#2a2426', at(-4.9 + x, 0.3, 0.2))),
  ]);
/** a snowman in the middle of summer, under his own umbrella; or in the snow, sunbathing in a hat */
const melt = (): G =>
  join([
    part(ball(1.5, 12), INK.snow, at(0, 1.1, 0, 1.15, 0.85, 1.1)),
    part(ball(1.05, 12), INK.snow, at(0, 2.9, 0)),
    part(ball(0.72, 10), INK.snow, at(0, 4.2, 0)),
    ...eye(-0.25, 4.35, 0.6, 0.16),
    ...eye(0.25, 4.35, 0.6, 0.16),
    part(cyl(0, 0.16, 1, 6), '#ee8b2c', at(0, 4.15, 1.1, 1, 1, 1, PI / 2)),
    ...[2.5, 3.1].map((y) => part(ball(0.13, 6), INK.red, at(0, y, 1.02))),
    part(cyl(0.09, 0.09, 6.5, 6), INK.oak, at(1.7, 3.6, 0)),
    ...Array.from({ length: 8 }, (_, i) => part(new T.ConeGeometry(2.7, 1.3, 2, 1, true, (i / 8) * PI * 2, PI / 4), i % 2 ? INK.red : INK.cream, at(1.7, 7, 0))),
    part(cyl(1.9, 2.1, 0.08, 14), '#a8d8ea', at(0, 0.05, 0.4)),
    ...star(flat(0, 1.2, 1.7, 0), 0, 0, 0.4),
  ]);
export const JOKES = [cow, hay, scare, post, geese, melt];
/** those that beg to be run at. Whoever is near enough, small or enormous, gets one thing out of each: the haystack gets up and goes, the
 *  cow falls flat and is put up again, the scarecrow goes round like a turnstile */
export class Teases {
  readonly root = new T.Group();
  private L: { m: T.Mesh; k: number; t: number; x: number; z: number; x0: number; z0: number; ux: number; uz: number; yaw: number }[] = [];
  add(k: number, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number, yaw: number) {
    const m = new T.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    m.position.set(x, y, z);
    m.rotation.set(0, yaw, 0);
    m.scale.setScalar(1.25);
    this.root.add(m);
    this.L.push({ m, k, t: 9, x, z, x0: x, z0: z, ux: 0, uz: 0, yaw });
  }
  /** another game: the haystack is back where it stood */
  renew() {
    for (const o of this.L) {
      Object.assign(o, { t: 9, x: o.x0, z: o.z0 });
      o.m.position.set(o.x0, o.m.position.y, o.z0);
      o.m.rotation.set(0, o.yaw, 0);
      o.m.scale.setScalar(1.25);
    }
  }
  update(x: number, z: number, v: number, r: number, dt: number) {
    for (const o of this.L) {
      const dx = o.x - x,
        dz = o.z - z,
        d = Math.hypot(dx, dz) || 1;
      if (o.t > 5 && v > 6 && d < r + 5) Object.assign(o, { t: 0, ux: dx / d, uz: dz / d });
      if (o.t > 6) continue;
      o.t += dt;
      const { m, t } = o;
      if (o.k === 0) {
        const down = Math.min(1, Math.max(0, t * 5)) ** 2 * (1 - Math.min(1, Math.max(0, t - 3.4) * 1.6));
        m.rotation.x = -1.5 * down + (down === 1 ? 0.06 * Math.exp(-t * 5) * Math.sin(t * 30) : 0);
      } else if (o.k === 1) {
        const k = Math.min(dt, 0.05) * (t < 1.3 ? 11 : 0),
          e = Math.abs(Math.sin(t * 11));
        o.x += o.ux * k;
        o.z += o.uz * k;
        m.position.x = o.x;
        m.position.z = o.z;
        m.rotation.z = t < 1.3 ? 0.16 * Math.sin(t * 22) : 0;
        m.scale.y = 1.25 * (t < 1.3 ? 0.9 + 0.22 * e : 1);
      } else m.rotation.y = o.yaw + 25 * (1 - Math.exp(-Math.min(t, 6) * 1.1));
    }
  }
}
