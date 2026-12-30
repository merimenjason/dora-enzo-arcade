// Halley's Backhand: how a place is built. A box of clay shapes that end up as one body, and rows of seats.
import { attribute, vertexColor, dot, vec3, float, sqrt } from 'three/tsl';
import { D, W } from './halley-game.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { K, dress, waveOf } from './halley-clay.js';
import type { Bit } from './halley-fire.js';
import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
/* eslint-disable @typescript-eslint/no-explicit-any */

export type V3 = [number, number, number];
export interface Spot {
  x: number;
  y: number;
  z: number;
}
export interface Place {
  id: string;
  name: string;
  /** the sky along the hills (and the haze), halfway up, and overhead */ low0: string;
  sky: string;
  top: string;
  /** a light low in the sky: its colour, and where: aside, up, away */ glow: [
    string,
    number,
    number,
    number,
  ];
  /** raw clay: the houses, the slabs, the people, and whoever plays here */ clay: string;
  ground: string;
  folk: string;
  body: string;
  fog: [number, number];
  /** the big light: where it comes from, its colour and strength; the soft light from everywhere; the edge light from behind */
  sun: V3;
  tint: string;
  power: number;
  fill: number;
  low: string;
  rim: V3;
  edge: number;
  /** the neighbour world in the sky: where, how big; none under the covered sun */
  orb: [number, number, number] | null;
  /** the stones of the net: colour, height */
  net: [string, number];
  /** the crowd: darkest and lightest, how big, how tall */
  crowd: [number, number, number, number];
  /** brightness of a slab on the court, and one off it with how high it lies; null: no slab there */
  court(x: number, z: number, j: number): number;
  off(x: number, z: number, j: number): [number, number] | null;
  build(k: Kit): void;
  seats(): Spot[];
  /** where the beaten ones sit, and the block under Halley's chair */ row?: (
    i: number,
  ) => V3;
  chair: V3;
}

export const hyp = Math.hypot,
  jag = (i: number, k: number) => ((i * k + 49297) % 233) / 233,
  wob = (x: number, z: number) =>
    Math.sin(x * 0.7 + z * 0.4) * Math.cos(z * 0.53 - x * 0.3);

/** boxes, posts, domes and lamps, all of one piece in the end */
export class Kit {
  private solid: T.BufferGeometry[] = [];
  private light: T.BufferGeometry[] = [];
  /** each piece that can be fired by itself: where, and how much of the picture */ readonly bits: Bit[] =
    [];
  private held = false;
  /** what is built in here is fired as one */
  one(f: () => void) {
    this.held = true;
    this.first = -1;
    f();
    this.held = false;
    return this;
  }
  private first = -1;
  readonly drift: T.Group[] = [];
  private add(
    list: T.BufferGeometry[],
    g: T.BufferGeometry,
    col: string,
    p: V3,
    s: V3,
    r: V3,
  ) {
    const q = g.index ? g.toNonIndexed() : g.clone();
    q.deleteAttribute('uv');
    q.applyMatrix4(
      new T.Matrix4().compose(
        new T.Vector3(...p),
        new T.Quaternion().setFromEuler(new T.Euler(...r)),
        new T.Vector3(...s),
      ),
    );
    const n = q.attributes.position.count,
      c = new Float32Array(n * 3),
      k = new T.Color(col);
    for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
    q.setAttribute('color', new T.BufferAttribute(c, 3));
    // every piece knows which it is, for the day it gets a colour
    if (list === this.solid) {
      const [x, , z] = p;
      if (!this.held || this.first < 0) {
        this.first = this.bits.length;
        this.bits.push({ x, z, big: 0 });
      }
      q.computeBoundingSphere();
      this.bits[this.first].big = Math.min(
        0.12,
        this.bits[this.first].big +
          (q.boundingSphere!.radius / Math.max(6, 20 - z)) ** 2,
      );
      q.setAttribute(
        'aI',
        new T.BufferAttribute(new Float32Array(n).fill(this.first), 1),
      );
      q.setAttribute(
        'aP',
        new T.BufferAttribute(
          new Float32Array(n).fill(((list.length * 61) % 97) / 97),
          1,
        ),
      );
    }
    list.push(q);
  }
  box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    col = '#4a515e',
    r: V3 = [0, 0, 0],
  ) {
    this.add(
      this.solid,
      // a lump of clay has no sharp edge
      new RoundedBoxGeometry(
        w,
        h,
        d,
        2,
        Math.min(0.16, Math.min(w, h, d) * 0.3),
      ),
      col,
      [x, y, z],
      [1, 1, 1],
      r,
    );
    return this;
  }
  post(
    a: number,
    b: number,
    h: number,
    x: number,
    y: number,
    z: number,
    col = '#4a515e',
    r: V3 = [0, 0, 0],
    n = 9,
  ) {
    this.add(
      this.solid,
      new T.CylinderGeometry(a, b, h, Math.max(n, 14), 3),
      col,
      [x, y, z],
      [1, 1, 1],
      r,
    );
    return this;
  }
  dome(
    r: number,
    x: number,
    y: number,
    z: number,
    col = '#4a515e',
    s: V3 = [1, 1, 1],
  ) {
    this.add(
      this.solid,
      new T.SphereGeometry(r, 36, 22),
      col,
      [x, y, z],
      s,
      [0, 0, 0],
    );
    return this;
  }
  rock(
    r: number,
    x: number,
    y: number,
    z: number,
    col = '#4a515e',
    s: V3 = [1, 1, 1],
    t = 0,
  ) {
    const g = new T.SphereGeometry(r, 26, 18),
      p = g.attributes.position,
      v = new T.Vector3();
    // squeezed in a fist, not cut
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).divideScalar(r);
      const a =
        1 +
        0.12 * Math.sin(v.x * 3.1 + t) * Math.cos(v.y * 2.7 - t) +
        0.08 * Math.sin(v.z * 5.3 + v.x * 2 + t * 2);
      v.multiplyScalar(r * a);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    this.add(this.solid, g, col, [x, y, z], s, [t, t * 1.7, t * 0.6]);
    return this;
  }
  hoop(
    R: number,
    r: number,
    x: number,
    y: number,
    z: number,
    col = '#4a515e',
    turn: V3 = [0, 0, 0],
    arc = Math.PI * 2,
  ) {
    this.add(
      this.solid,
      new T.TorusGeometry(R, r, 12, 48, arc),
      col,
      [x, y, z],
      [1, 1, 1],
      turn,
    );
    return this;
  }
  lamp(
    r: number,
    x: number,
    y: number,
    z: number,
    col = '#e8eefb',
    s: V3 = [1, 1, 1],
  ) {
    this.add(
      this.light,
      new T.SphereGeometry(r, 9, 7),
      col,
      [x, y, z],
      s,
      [0, 0, 0],
    );
    return this;
  }
  pane(
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    col = '#e8eefb',
    r: V3 = [0, 0, 0],
  ) {
    this.add(
      this.light,
      new RoundedBoxGeometry(w, h, 0.12, 3, Math.min(w, h) * 0.42),
      col,
      [x, y, z],
      [1, 1, 1],
      r,
    );
    return this;
  }
  ringOf(
    R: number,
    r: number,
    x: number,
    y: number,
    z: number,
    col = '#f4f8ff',
  ) {
    this.add(
      this.light,
      new T.TorusGeometry(R, r, 8, 64),
      col,
      [x, y, z],
      [1, 1, 1],
      [0, 0, 0],
    );
    return this;
  }
  /** a slack line with lamps along it */
  string(a: V3, b: V3, n: number, sag = 1, r = 0.13) {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      this.lamp(
        r,
        a[0] + (b[0] - a[0]) * u,
        a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u),
        a[2] + (b[2] - a[2]) * u,
      );
    }
    return this;
  }
  /** what has been built so far as one group; the next pieces start another */
  take(solid: T.Material, light: T.Material, shadow = true) {
    const g = new T.Group();
    for (const [l, m] of [
      [this.solid, solid],
      [this.light, light],
    ] as const)
      if (l.length) {
        const q = new T.Mesh(mergeGeometries(l), m);
        q.castShadow = shadow && m === solid;
        q.receiveShadow = m === solid;
        g.add(q);
        for (const x of l) x.dispose();
      }
    this.solid = [];
    this.light = [];
    return g;
  }
}
export const kitSkins = () => {
  // houses, hills and poles: raw, until the last point of all or in a later year
  const a = new T.MeshStandardNodeMaterial(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    v = vertexColor().rgb as any;
  dress(a, {
    // every shade of one clay: the darkest still well above the night
    raw: K.clay.mul(
      sqrt(dot(v, vec3(0.333)))
        .mul(0.95)
        .add(0.5),
    ),
    wave: waveOf(attribute('aI', 'float')),
    fired: K.old,
    old: true,
    ninth: attribute('aP', 'float'),
    thick: float(1).sub(dot(v, vec3(1.45))),
    size: 0.12,
    dent: 0.4,
    ring: true,
  });
  const b = new T.MeshBasicNodeMaterial({ fog: false });
  b.colorNode = vertexColor().rgb;
  return [a, b] as const;
};

// ---- where people sit ----
export const rows = (
  n: number,
  half: number,
  gap: number,
  z: number,
  y: number,
  skip = 0,
) => {
  const o: Spot[] = [];
  for (let i = 0; i < n; i++)
    for (let x = -half + (i % 2) * gap * 0.5; x <= half; x += gap)
      if (Math.abs(x) >= skip) o.push({ x, y: y + i * 0.95, z: z - i * 1.3 });
  return o;
};
/** the steps under such rows, with the same numbers */
export const terrace = (
  k: Kit,
  n: number,
  half: number,
  z: number,
  y: number,
  skip: number,
  col: string,
) => {
  const w = half - skip + 1.6;
  for (let i = 0; i < n; i++)
    for (const s of [-1, 1]) {
      const h = y + i * 0.95 + 0.5;
      k.box(
        w,
        h,
        1.36,
        s * (skip - 0.8 + w / 2),
        h / 2 - 0.5,
        z - i * 1.3,
        col,
      );
    }
};
export const on = (
  n: number,
  x: number,
  y: number,
  z: number,
  r: number,
): Spot[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + x;
    return { x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r };
  });
export const stage = (k: Kit, col: string, y = 0) => {
  k.box(28, 0.55, 1.5, 0, 0.2 + y, -13.2, col);
};
export const seatOf = (k: Kit, col: string, w = 5, h = 3.4, z = -19.6) =>
  k.box(w, h, 3.4, 0, h / 2 - 0.1, z, col);
export const rim = (x: number, z: number) =>
  Math.max(Math.abs(x) - W, Math.abs(z) - D);
