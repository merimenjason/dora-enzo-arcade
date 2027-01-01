// Definitely Not Sheep: cliffs. A hem of grass hangs over the edge, under it stand large facets of carved rock, lit at the top and dark
// at the foot. The ledges of the gorge and the islands round the mill are made of them.
import * as T from 'three/webgpu';

const { sin, cos, hypot, PI, max, min, round } = Math;
/** a point of an edge; (nx, nz) points out over it */
export interface Brink {
  x: number;
  z: number;
  /** how much higher or lower than the rest */ y?: number;
  nx: number;
  nz: number;
}
export interface Stone {
  grass: string;
  rock: string;
  rock2: string;
  /** what it fades into further down */ foot: string;
  /** a light rim where it goes into the water */ foam?: string;
}
export const dice = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** the face under such an edge, so deep. lean: how far its foot stands out (a number for all of it, or for each share of the way down);
 *  top: the height of the edge */
export function cliff(L: Brink[], top: number, deep: number, c: Stone, r: () => number, lean: number | ((u: number) => number) = 0.12, rough = 1): T.BufferGeometry {
  const P: number[] = [],
    C: number[] = [],
    grass = new T.Color(c.grass),
    hem = grass.clone().offsetHSL(0, 0.02, -0.07),
    rock = [new T.Color(c.rock), new T.Color(c.rock2)],
    foot = new T.Color(c.foot),
    k = new T.Color(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    // the boulders of the face: so many points of the edge belong to one
    n = L.length,
    out: number[] = [],
    tint: number[] = [],
    jag: number[] = [];
  for (let i = 0; i < n; ) {
    const w = 1 + ((r() * 3) | 0),
      o = r() * 1.7 * rough;
    const t = 1.12 - 0.2 * r();
    for (let j = 0; j < w && i < n; j++, i++) {
      out.push(o);
      tint.push(t);
    }
  }
  for (let i = 0; i < n; i++) jag.push(i % 2 ? 1.1 + r() * 0.5 : 1.9 + r() * 1.2);
  // the same edge meets itself again: no step where it closes
  if (n > 2 && hypot(L[0].x - L[n - 1].x, L[0].z - L[n - 1].z) < 0.1) {
    out[n - 1] = out[0];
    jag[n - 1] = jag[0];
  }
  const at = (i: number, o: number, y: number) => [L[i].x + L[i].nx * o, top + (L[i].y ?? 0) + y, L[i].z + L[i].nz * o],
    tri = (i: number, q: number[][], col: T.Color) => {
      a.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]);
      b.set(q[2][0] - q[0][0], q[2][1] - q[0][1], q[2][2] - q[0][2]);
      a.cross(b);
      const back = a.x * L[i].nx + a.y * 0.4 + a.z * L[i].nz < 0;
      for (const p of back ? [q[0], q[2], q[1]] : q) {
        P.push(...p);
        C.push(col.r, col.g, col.b);
      }
    },
    quad = (i: number, p: number[][], col: T.Color, col2 = col) => {
      tri(i, [p[0], p[1], p[2]], col);
      tri(i, [p[1], p[3], p[2]], col2);
    },
    U = deep > 14 ? [0, 0.16, 0.42, 0.72, 1] : [0, 0.4, 1],
    bend = (i: number, j: number) => (j ? 0.75 * rough * sin(i * 2.7 + j * 4.1) : 0),
    out2 = (u: number) => (typeof lean === 'number' ? lean * deep * u : lean(u));
  for (let i = 0; i < n - 1; i++) {
    const g = (o: number, y: number, o2 = o, y2 = y) => [at(i, o, y), at(i + 1, o2, y2)];
    // the grass bends over the edge and ends in points
    quad(i, [...g(-1.2, 0.05), ...g(0.9, -0.06)], grass);
    quad(i, [...g(0.9, -0.06), ...g(1.35, -0.7)], grass);
    quad(i, [...g(1.35, -0.7), ...g(1.05, -jag[i], 1.05, -jag[i + 1])], hem);
    for (let j = 0; j < U.length - 1; j++) {
      const y = (u: number) => -0.7 - (deep - 0.7) * u,
        o = (m: number, u: number, q: number) => 0.1 + out[m] * (0.35 + 0.65 * min(1, u * 3)) + out2(u) + bend(m, q),
        q = [...[0, 1].map((e) => at(i + e, o(i + e, U[j], j), y(U[j]))), ...[0, 1].map((e) => at(i + e, o(i + e, U[j + 1], j + 1), y(U[j + 1])))],
        dark = (u: number) => min(0.85, max(0, u - 0.12) * 0.95),
        col = (e: number) =>
          k
            .copy(rock[(round(out[i] * 10) + j) % 3 ? 0 : 1])
            .multiplyScalar(tint[i] - e * 0.035)
            .lerp(foot, dark((U[j] + U[j + 1]) / 2))
            .clone();
      quad(i, q, col(0), col(1));
    }
    if (c.foam) {
      const o = 0.1 + out2(1),
        w = 2.4 + 0.8 * sin(i * 1.3);
      quad(i, [at(i, o + out[i] - 1, -deep + 0.25), at(i + 1, o + out[i + 1] - 1, -deep + 0.25), at(i, o + out[i] + w, -deep + 0.25), at(i + 1, o + out[i + 1] + w, -deep + 0.25)], new T.Color(c.foam));
    }
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  o.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  o.computeVertexNormals();
  return o;
}
export interface Round {
  x: number;
  z: number;
  r: number;
  /** its top */ y?: number;
}
/** how far out the painted edge of an island runs at that angle: always a little further than anybody may go */
export const rimOf = (q: Round, a: number) => q.r + 0.9 + 0.55 * sin(a * 5 + q.x) + 0.35 * sin(a * 11 + q.z);
/** the ground of islands: a flat cap for each */
export function caps(L: Round[]): T.BufferGeometry {
  const P: number[] = [],
    I: number[] = [];
  for (const q of L) {
    const n = max(18, round(q.r * 2.4)),
      o = P.length / 3,
      y = q.y ?? 0;
    P.push(q.x, y, q.z);
    // (with a ring half way, for the ground bends)
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * PI * 2,
        e = rimOf(q, a),
        k = o + 1 + i * 2;
      P.push(q.x + cos(a) * e * 0.5, y, q.z + sin(a) * e * 0.5, q.x + cos(a) * e, y, q.z + sin(a) * e);
      if (i) I.push(o, k, k - 2, k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
/** their cliffs: where two of them overlap there is none */
export function cliffs(L: Round[], sea: number, c: Stone, r: () => number): T.BufferGeometry[] {
  const G: T.BufferGeometry[] = [];
  for (const q of L) {
    const n = max(18, round(q.r * 2.4)),
      y = q.y ?? 0;
    let run: Brink[] = [];
    const end = () => {
      if (run.length > 1) G.push(cliff(run, y, y - sea, c, r));
      run = [];
    };
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * PI * 2,
        e = rimOf(q, a),
        p = { x: q.x + cos(a) * e, z: q.z + sin(a) * e, nx: cos(a), nz: sin(a) };
      run.push(p);
      if (L.some((o) => o !== q && (o.y ?? 0) >= y && hypot(o.x - p.x, o.z - p.z) < o.r + 0.2)) end();
      // (it goes a step into its neighbour, so that no crack stays open)
      if (!run.length) run = [p];
      if (run.length === 1 && L.some((o) => o !== q && (o.y ?? 0) >= y && hypot(o.x - p.x, o.z - p.z) < o.r - 5)) run = [];
    }
    end();
  }
  return G;
}
