// A Nice Quiet Hill: small things with much in them: a piece of country with rock under it, a cottage, a clod of turf, a bird.
import * as T from 'three/webgpu';
import { abs, attribute, float, positionGeometry, positionLocal, sin, uniform, vec3, vertexColor } from 'three/tsl';
import { PI, at, ball, box, clay, cyl, dice, join, part, uT } from './hill-kit.js';
import { small } from './hill-tree.js';

type G = T.BufferGeometry;
/** a tree of the country in colours of its own, for places the day does not reach */
export function green(leaf = '#3f9430', rib = '#9ac83e', stem = '#7a3f1c', third = '#e02a18') {
  const g = small(),
    c = g.attributes.color as T.BufferAttribute,
    k = [leaf, rib, stem, third].map((s) => new T.Color(s));
  for (let i = 0; i < c.count; i++) {
    const q = c.getX(i) > 0.5 ? k[2] : c.getZ(i) > 0.5 ? k[3] : c.getY(i) > 0.6 ? k[0] : k[1];
    c.setXYZ(i, q.r, q.g, q.b);
  }
  return g;
}
/** flat rounds of leaves on a thin stem, as they grow on wide plains, and a dark pointed one */
const thorn = () => [part(cyl(0.1, 0.2, 1.9, 6), '#7a3f1c', at(0, 0.9, 0)), part(ball(1.15, 10), '#3f9430', at(0.1, 2.1, 0, 1, 0.42, 1)), part(ball(0.85, 10), '#6fb23a', at(-0.35, 2.6, 0.2, 1, 0.42, 1)), part(ball(0.6, 9), '#8fc94a', at(0.35, 2.95, -0.1, 1, 0.45, 1))],
  fir = () => [part(cyl(0.12, 0.16, 0.7, 5), '#7a3f1c', at(0, 0.35, 0)), part(cyl(0, 0.85, 1.3, 8), '#1f7a45', at(0, 1.2, 0)), part(cyl(0, 0.68, 1.1, 8), '#2f9150', at(0, 1.95, 0)), part(cyl(0, 0.46, 0.9, 8), '#4aa85c', at(0, 2.6, 0))];
/** a cottage: a door, a window on either side, one band of teeth under the eaves, a roof that hangs over */
export function cottage(roof = '#d9261a', band = '#0fa3a6', wall = '#fff0d2', round = false): G {
  const o: G[] = [],
    tooth = () => new T.CylinderGeometry(0, 0.16, 0.24, 3).scale(1, 1, 0.3),
    put = (g: G, col: string, x: number, y: number, z: number, w = 0) => o.push(part(g, col, at(x, y, z), w)),
    on = (a: number, y: number, g: G, col: string, w = 0, out = 0) => o.push(part(g, col, at(Math.sin(a) * (1.3 + out), y, Math.cos(a) * (1.3 + out), 1, 1, 1, 0, a), w));
  if (round) {
    put(cyl(1.24, 1.32, 1.6, 16), wall, 0, 0.8, 0);
    put(cyl(1.35, 1.38, 0.16, 16), '#8a4b20', 0, 0.08, 0);
    put(cyl(1.27, 1.28, 0.3, 16), band, 0, 1.4, 0);
    for (let i = 0; i < 12; i++) on((i / 12) * PI * 2, 1.4, tooth(), '#ffe08a');
    on(0, 0.62, box(0.62, 1.06, 0.14), '#8a4b20', 0, 0.01);
    on(0, 1.15, cyl(0.31, 0.31, 0.14, 12).rotateX(PI / 2), '#8a4b20', 0, 0.01);
    on(0.13, 0.62, ball(0.06, 6), '#ffc21f', 0, 0.09);
    for (const a of [0.95, -0.95, 2.3, -2.3]) {
      on(a, 0.86, box(0.5, 0.52, 0.12), '#4a2310');
      on(a, 0.86, box(0.36, 0.38, 0.16), '#ffd45a', 1);
    }
    put(cyl(0.08, 1.75, 1.35, 16), roof, 0, 2.25, 0);
    put(cyl(1.76, 1.72, 0.12, 16), '#ffc21f', 0, 1.6, 0);
    put(ball(0.17, 8), '#ffc21f', 0, 2.95, 0);
    return join(o);
  }
  put(box(2.4, 1.7, 2.8), wall, 0, 0.85, 0);
  put(box(2.5, 0.2, 2.9), '#8a4b20', 0, 0.1, 0);
  put(box(2.44, 0.28, 2.84), band, 0, 1.5, 0);
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) o.push(part(tooth(), '#ffe08a', at(-1 + i * 0.4, 1.5, 1.43 * s)), part(tooth(), '#ffe08a', at(1.23 * s, 1.5, -1.1 + i * 0.44, 1, 1, 1, 0, PI / 2)));
    // a slope of roof, and the wall under the gable
    o.push(part(box(1.95, 0.16, 3.4), roof, at(-0.74 * s, 2.24, 0, 1, 1, 1, 0, 0, 0.72 * s)));
    o.push(part(new T.CylinderGeometry(0, 1.7, 1.1, 4, 1).rotateY(PI / 4).scale(1, 1, 0.05), wall, at(0, 2.2, 1.36 * s)));
    for (const z of [-0.7, 0.7]) {
      put(box(0.12, 0.56, 0.56), '#4a2310', 1.2 * s, 0.86, z);
      put(box(0.16, 0.4, 0.4), '#ffd45a', 1.2 * s, 0.86, z, 1);
    }
  }
  put(box(0.66, 1.12, 0.14), '#8a4b20', 0, 0.6, 1.4);
  put(cyl(0.33, 0.33, 0.14, 12).rotateX(PI / 2), '#8a4b20', 0, 1.14, 1.4);
  put(ball(0.07, 6), '#ffc21f', 0.2, 0.6, 1.5);
  for (const x of [-0.8, 0.8]) {
    put(box(0.5, 0.56, 0.12), '#4a2310', x, 0.88, 1.4);
    put(box(0.35, 0.4, 0.16), '#ffd45a', x, 0.88, 1.41, 1);
  }
  put(box(0.16, 0.16, 3.46), '#ffc21f', 0, 2.94, 0);
  put(cyl(0.2, 0.24, 1.1, 8), '#c98a4a', 0.75, 2.75, -0.7);
  put(cyl(0.27, 0.27, 0.14, 8), '#8a4b20', 0.75, 3.3, -0.7);
  return join(o);
}
/** a piece of country, one wide: turf that hangs over its rim, rock below in broken steps. homes: how many stand on it */
export function isle(seed: number, homes: number, trees: number): G {
  const rnd = dice(seed),
    N = 14,
    edge = Array.from({ length: N }, () => 0.82 + rnd() * 0.32),
    ring = (k: number, y: number, wob: number) =>
      edge.map((e, i) => {
        const a = (i / N) * PI * 2,
          r = e * k * (1 + (rnd() - 0.5) * wob);
        return [Math.sin(a) * r, y + (rnd() - 0.5) * wob * 0.5, Math.cos(a) * r];
      }),
    skin = (rows: number[][][], col: string, cap: number | null, foot: number | null) => {
      const p: number[] = [],
        f = rows[0],
        l = rows[rows.length - 1];
      for (let j = 0; j + 1 < rows.length; j++)
        for (let i = 0; i < N; i++) {
          const n = (i + 1) % N,
            [a, b, c, d] = [rows[j][i], rows[j][n], rows[j + 1][i], rows[j + 1][n]];
          p.push(...a, ...c, ...b, ...b, ...c, ...d);
        }
      for (let i = 0; i < N; i++) {
        if (cap !== null) p.push(0, cap, 0, ...f[i], ...f[(i + 1) % N]);
        if (foot !== null) p.push(0, foot, 0, ...l[(i + 1) % N], ...l[i]);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.computeVertexNormals();
      return part(g, col);
    },
    o: G[] = [
      skin([ring(0.9, 0.07, 0), ring(1.04, 0, 0), ring(1.03, -0.09, 0.2)], '#6fb52e', 0.12, null),
      skin([ring(0.93, -0.03, 0), ring(0.96, -0.2, 0.12), ring(0.7, -0.24, 0.2)], '#a8602c', null, null),
      skin([ring(0.74, -0.2, 0.1), ring(0.66, -0.42, 0.25), ring(0.36, -0.47, 0.25)], '#8a4a22', null, null),
      skin([ring(0.4, -0.42, 0.1), ring(0.26, -0.66, 0.4)], '#6b3413', null, -0.8),
    ];
  // a path across it, from rim to rim
  for (let i = 0; i < 9; i++) o.push(part(cyl(0.1, 0.1, 0.02, 9), '#f3dfae', at(-0.72 + i * 0.18, 0.115 - Math.abs(i - 4) * 0.008, Math.sin(i * 0.8 + seed) * 0.16, 1.25, 1, 1)));
  const taken: [number, number][] = [],
    spot = (far: number): [number, number] => {
      for (let i = 0; i < 40; i++) {
        const a = rnd() * PI * 2,
          r = 0.25 + rnd() * 0.5,
          x = Math.sin(a) * r,
          z = Math.cos(a) * r;
        if (taken.every(([p, q]) => Math.hypot(p - x, q - z) > far)) {
          taken.push([x, z]);
          return [x, z];
        }
      }
      return [0, 0.5];
    },
    roofs = ['#d9261a', '#1c55b8', '#e8622a', '#7c3363'];
  for (let i = 0; i < homes; i++) {
    const [x, z] = spot(0.42);
    o.push(cottage(roofs[(seed + i) % 4], i % 2 ? '#d9261a' : '#0fa3a6', '#fff0d2', i % 2 === 0).applyMatrix4(at(x, 0.09, z, 0.15, 0.15, 0.15, 0, rnd() * 1.6 - 0.8)));
  }
  for (let i = 0; i < trees; i++) {
    const [x, z] = spot(0.2),
      s = 0.13 + rnd() * 0.06;
    o.push(join(i % 3 ? fir() : thorn()).applyMatrix4(at(x, 0.08, z, s, s * 1.15, s, 0, rnd() * 6)));
  }
  return join(o);
}
/** a piece of turf as it breaks off: earth below, grass above, one flower or none */
export const clod = (flower = true) =>
  join([
    part(new T.DodecahedronGeometry(1, 0), '#8a4a22', at(0, -0.3, 0, 1.05, 0.72, 0.8)),
    part(new T.IcosahedronGeometry(1.06, 1), '#6fb52e', at(0, 0.16, 0, 1.12, 0.26, 0.9)),
    ...(flower ? [...[0, 1, 2, 3, 4].map((k) => part(ball(0.2, 6), '#fff8ef', at(Math.cos(k * 1.2566) * 0.28, 0.46, Math.sin(k * 1.2566) * 0.28, 1, 0.5, 1))), part(ball(0.17, 6), '#ffc21f', at(0, 0.5, 0))] : []),
  ]);
/** white birds with dark wing tips; their wings beat by themselves, where they fly is said from outside */
export function birds(n: number) {
  const flat = (q: number[], c: string) => {
      const h = new T.BufferGeometry();
      h.setAttribute('position', new T.Float32BufferAttribute(q, 3));
      h.computeVertexNormals();
      return part(h, c);
    },
    wing = (s: number) => [flat([0, 0, 0.34, 0.85 * s, 0, 0.3, 0, 0, -0.3, 0.85 * s, 0, 0.3, 0.95 * s, 0, -0.2, 0, 0, -0.3], '#fff8ef'), flat([0.85 * s, 0, 0.3, 1.75 * s, 0, -0.18, 0.95 * s, 0, -0.2], '#4a2310')],
    geo = join([part(ball(0.24, 8), '#fff8ef', at(0, 0, 0, 0.8, 0.8, 2.2)), part(ball(0.17, 7), '#fff8ef', at(0, 0.12, 0.6)), part(cyl(0, 0.07, 0.3, 5), '#ffa21f', at(0, 0.1, 0.86, 1, 1, 1, PI / 2)), part(cyl(0.02, 0.2, 0.5, 4), '#fff8ef', at(0, 0, -0.65, 1, 1, 0.3, PI / 2)), ...wing(1), ...wing(-1)]),
    m = clay({ side: T.DoubleSide }),
    p = positionGeometry,
    beat = attribute('aB', 'float') as unknown as ReturnType<typeof float>,
    a = abs(p.x),
    size = uniform(1);
  // the place of each is in it already: only the wings go up and down
  m.positionNode = positionLocal.add(vec3(0, sin(uT.mul(beat.mul(2.4).add(7.5)).add(beat.mul(40))).mul(a.mul(a).mul(0.3).add(a.mul(0.24))).mul(size), 0));
  m.emissiveNode = vertexColor().rgb.mul(0.3);
  geo.setAttribute('aB', new T.InstancedBufferAttribute(new Float32Array(n).map((_, i) => (i * 0.618) % 1), 1));
  const o = new T.InstancedMesh(geo, m, n),
    M = new T.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < n; i++) o.setMatrixAt(i, M);
  o.frustumCulled = false;
  return {
    o, size,
    /** lays one: where it is, which way it flies, how far it leans, how large it is */
    set(i: number, x: number, y: number, z: number, way: number, bank: number, s: number) {
      o.setMatrixAt(i, M.copy(at(x, y, z, s, s, s, 0, way, bank)));
      o.instanceMatrix.needsUpdate = true;
    },
  };
}
