// A Nice Quiet Hill: trees of large shining leaves, every leaf a shape of its own, so that each gets its line. A small one for the
// country, a tall one for the pepper wood. Red in the colour stands for the stem, green for a leaf (half green: its pale rib), blue
// for whatever hangs there.
import * as T from 'three/webgpu';
import { at, cyl, join, part } from './hill-kit.js';

export const STEM = '#ff0000',
  THIRD = '#0000ff';
/** one leaf: from its stalk outwards along +z, folded along the rib and hanging over. n: how finely */
export function leaf(long: number, wide: number, droop: number, n: number) {
  const p: number[] = [],
    c: number[] = [],
    st = Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n,
        w = wide * 0.5 * Math.sin(Math.PI * Math.pow(u, 0.86)) ** 0.62,
        y = Math.sin(u * 1.3) * long * 0.2 - droop * u * u;
      return { z: u * long, y, w: i === 0 || i === n ? 0 : w };
    }),
    put = (x: number, y: number, z: number, rib: boolean) => {
      p.push(x, y, z);
      c.push(0, rib ? 0.21 : 1, 0);
    };
  for (let i = 0; i < n; i++) {
    const a = st[i],
      b = st[i + 1];
    for (const s of [1, -1]) {
      const A = () => put(0, a.y, a.z, true),
        B = () => put(0, b.y, b.z, true),
        a1 = () => put(a.w * s, a.y - a.w * 0.42, a.z, false),
        b1 = () => put(b.w * s, b.y - b.w * 0.42, b.z, false);
      if (b.w) for (const f of s > 0 ? [A, B, b1] : [A, b1, B]) f();
      if (a.w) for (const f of s > 0 ? [A, b.w ? b1 : B, a1] : [A, a1, b.w ? b1 : B]) f();
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setAttribute('aW', new T.Float32BufferAttribute(new Float32Array(p.length / 3), 1));
  g.computeVertexNormals();
  return g;
}
/** rounds of leaves: how many, how high they grow, how long, how wide, how far they hang, how steeply they rise */
type Round = [number, number, number, number, number, number];
function crown(rounds: Round[], n: number) {
  const all: T.BufferGeometry[] = [];
  rounds.forEach(([k, y, long, wide, droop, up], r) => {
    for (let i = 0; i < k; i++) {
      const g = leaf(long * (0.9 + ((i * 7) % 5) * 0.05), wide, droop, n);
      g.applyMatrix4(at(0, y + ((i * 3) % 4) * long * 0.03, 0, 1, 1, 1, 0, (i / k) * Math.PI * 2 + r * 0.55, 0).multiply(new T.Matrix4().makeRotationX(-up)));
      // lit like one round head of leaves, and each a little for itself
      const q = g.attributes.normal,
        o = g.attributes.position;
      for (let j = 0; j < q.count; j++) {
        const v = new T.Vector3(o.getX(j), (o.getY(j) - y) * 1.4 + long * 0.5, o.getZ(j)).normalize(),
          w = new T.Vector3(q.getX(j), q.getY(j), q.getZ(j));
        if (w.y < 0) w.negate();
        v.multiplyScalar(0.8).add(w).normalize();
        q.setXYZ(j, v.x, v.y, v.z);
      }
      all.push(g);
    }
  });
  return all;
}
const pod = (x: number, y: number, z: number, s: number) => part(cyl(0.3, 0.03, 1.15, 6), THIRD, at(x, y, z, s));
/** knee-high beside him: about three metres */
export const small = () =>
  join([part(cyl(0.13, 0.24, 1.7, 5), STEM, at(0, 0.85, 0)), ...crown([[6, 1.9, 1.75, 1.35, 1.05, 0.25], [4, 2.15, 1.3, 1.15, 0.45, 0.8]], 4), ...[0.2, 1.3, 2.5, 3.8, 5.1].map((a, i) => pod(Math.sin(a) * 1.05, 1.0 - (i % 2) * 0.16, Math.cos(a) * 1.05, 0.72))]);
/** as tall as he is */
export const tall = () =>
  join([
    part(cyl(0.9, 1.9, 38, 9), STEM, at(0, 19, 0)),
    ...[0.3, 2.3, 4.4].map((a) => part(cyl(0.35, 0.6, 9, 6), STEM, at(Math.sin(a) * 3, 35, Math.cos(a) * 3, 1, 1, 1, 0, a, 0).multiply(new T.Matrix4().makeRotationX(0.85)))),
    ...crown([[7, 36.5, 11, 8.2, 7.5, 0.12], [6, 39.5, 10, 7.8, 5, 0.45], [4, 42, 8, 6.6, 2.4, 0.95]], 7),
    ...Array.from({ length: 13 }, (_, i) => pod(Math.sin(i * 2.4) * (4.6 + (i % 3) * 1.3), 32.4 + (i % 4) * 0.9, Math.cos(i * 2.4) * (4.6 + (i % 3) * 1.3), 3.1)),
  ]);
