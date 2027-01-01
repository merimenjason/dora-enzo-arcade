// Definitely Not Sheep: the flock. All sheep in one draw call per level of detail; legs, head and ears are moved by the shader. One
// warm colour: whatever is Dora's wears it. (The others are in sheep-actors.ts.)
import * as T from 'three/webgpu';
import {
  abs,
  attribute,
  cos,
  cross,
  float,
  max,
  mix,
  normalGeometry,
  positionGeometry,
  sin,
  smoothstep,
  step,
  uniform,
  transformNormalToView,
  varying,
  vec3,
  vertexColor,
} from 'three/tsl';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';
import { PALE } from './sheep-beast.js';
import { SEAT, type Herd } from './sheep-game.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
export const RED = new T.Color('#ff2b3d');
const { sin: Sn, cos: Cs, PI, max: Mx, min: Mn, abs: Ab, sqrt } = Math;
type G = T.BufferGeometry;
export const at = (
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = sx,
  sz = sx,
  rx = 0,
  ry = 0,
  rz = 0,
) =>
  new T.Matrix4().compose(
    new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
    new T.Vector3(sx, sy, sz),
  );
export const box = (w: number, h: number, d: number): G =>
    new T.BoxGeometry(w, h, d),
  cyl = (a: number, b: number, h: number, n = 6): G =>
    new T.CylinderGeometry(a, b, h, n),
  ball = (d = 1): G => new T.IcosahedronGeometry(1, d);
/** a coloured piece. leg = (when in the step, height of the hip, how much it swings); acc = wears the red */
export function part(
  geo: G,
  col: string,
  m: T.Matrix4,
  leg: [number, number, number] = [0, 0, 0],
  acc = 0,
): G {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(m);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count,
    c = new Float32Array(n * 3),
    l = new Float32Array(n * 4),
    k = new T.Color(col);
  for (let i = 0; i < n; i++) {
    c.set([k.r, k.g, k.b], i * 3);
    l.set([...leg, acc], i * 4);
  }
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  g.setAttribute('leg', new T.BufferAttribute(l, 4));
  return g;
}
/** wool: a ball with bumps */
export function wool(d: number, k: number): G {
  const g0 = ball(d);
  g0.deleteAttribute('uv');
  g0.deleteAttribute('normal');
  const g = mergeVertices(g0, 1e-3),
    p = g.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const q =
      1 +
      k * Sn(v.x * 7.1 + v.y * 3) * Sn(v.y * 6.3 + 1) * Sn(v.z * 6.7 + v.x * 2);
    p.setXYZ(i, v.x * q, v.y * q, v.z * q);
  }
  g.computeVertexNormals();
  return g;
}
const W = '#f4f1e9',
  INK = '#17181d';
const legs = (hip: number, x: number, z: number, r: number, col: string) =>
  (
    [
      [x, z, 0],
      [x, -z, 0.5],
      [-x, z, 3],
      [-x, -z, 3.6],
    ] as [number, number, number][]
  ).map(([a, b, ph]) =>
    part(cyl(r, r * 0.8, hip, 5), col, at(a, hip / 2, b), [ph, hip, 1]),
  );
const small = () => [
  part(ball(1), '#8b8a90', at(-0.05, 0.75, 0, 0.8, 0.6, 0.56)),
  part(ball(0), '#a3a2a8', at(0.75, 0.85, 0, 0.42, 0.32, 0.32)),
  part(cyl(0.3, 0.3, 0.08, 7), '#b9aeb0', at(0.55, 1.35, 0.3, 1, 1, 1, 0.3, 0, 1.2)),
  part(cyl(0.3, 0.3, 0.08, 7), '#b9aeb0', at(0.55, 1.35, -0.3, 1, 1, 1, -0.3, 0, 1.2)),
  part(cyl(0.02, 0.07, 1.1, 4), '#b9aeb0', at(-1.25, 0.6, 0, 1, 1, 1, 0, 0, -1.3)),
  ...legs(0.4, 0.35, 0.25, 0.1, '#6d6c72'),
];
/** how much larger than it was made, and how much rounder: a beast must have no gaps between its sheep */
const SIZE = 1.52,
  ROUND = 1.42;
/** The light sheep as it was sculpted: turned to look along +x, and each corner told what it belongs to.
 *  leg = (when in the step, height of the hip, how much it swings, the collar); hd = (head, ear, wool) */
function shorn(from: T.Object3D): G {
  let m: T.Mesh | null = null;
  from.traverse((x) => {
    if ((x as T.Mesh).isMesh) m = x as T.Mesh;
  });
  const g0 = (m as unknown as T.Mesh).geometry.clone(),
    g = g0.index ? g0.toNonIndexed() : g0,
    p = g.attributes.position,
    q = g.attributes.normal,
    c = g.attributes.color,
    n = p.count,
    C = new Float32Array(n * 3),
    L = new Float32Array(n * 4),
    H = new Float32Array(n * 3),
    white = new T.Color(W);
  for (let i = 0; i < n; i += 3) {
    // a face is one thing: leg, head, collar or wool
    const y0 = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3,
      z0 = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3,
      x0 = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3,
      [r, e, b] = [c.getX(i), c.getY(i), c.getZ(i)],
      dark = r < 0.1,
      red = r > 0.3 && e < 0.1,
      wool = !dark && !red && b < 0.9,
      leg = dark && y0 < 0.33,
      // the legs' own number: front left, front right, hind left, hind right
      ph = z0 > 0 ? (x0 > 0 ? 0 : 0.5) : x0 > 0 ? 3 : 3.6;
    for (let j = i; j < i + 3; j++) {
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j),
        // the head, and as much of the neck as goes with it
        hd = leg ? 0 : min01((z - 0.17) / 0.14) * min01((y - 0.42) / 0.16),
        ear = dark && !leg && Ab(x - 0.105) > 0.13 && y < 0.76 && z < 0.5 ? min01((0.76 - y) / 0.2) : 0,
        fat = wool ? 1 + (ROUND - 1) * (1 - hd) : 1;
      p.setXYZ(j, z * SIZE, (wool ? y + (y - 0.56) * 0.2 * (1 - hd) : y) * SIZE, -x * fat * SIZE);
      const u = q.getX(j);
      q.setXYZ(j, q.getZ(j), q.getY(j), -u);
      C.set(red ? [white.r, white.g, white.b] : wool ? [0.9, 0.79, 0.6] : [r, e, b], j * 3);
      L.set([ph, 0.31 * SIZE, leg ? 1 : 0, red ? 1 : 0], j * 4);
      H.set([hd, ear, wool ? 1 : 0], j * 3);
    }
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', p);
  o.setAttribute('normal', q);
  o.setAttribute('color', new T.BufferAttribute(C, 3));
  o.setAttribute('leg', new T.BufferAttribute(L, 4));
  o.setAttribute('hd', new T.BufferAttribute(H, 3));
  return o;
}
const min01 = (x: number) => Mx(0, Mn(1, x));
/** 1 = flour all over, 0 = none */ export const FLOUR = uniform(0);
/** seconds, for whoever stands and grazes */ const clock = uniform(0);
export const ticks = (t: number) => {
  clock.value = t;
};
const TURN = (v: N, q: N): N => {
  const t: N = cross(q.xyz, v).mul(2);
  return v.add(t.mul(q.w)).add(cross(q.xyz, t));
};
/** many animals in one draw call: place, turn and step of each come in typed arrays */
export class Crowd {
  readonly mesh: T.Mesh;
  readonly tris: number;
  n = 0;
  private P: Float32Array;
  private Q: Float32Array;
  private R: Float32Array;
  private A: T.InstancedBufferAttribute[] = [];
  private geo = new T.InstancedBufferGeometry();
  constructor(
    /** the sculpted one, or none: then the small grey ones of the tests */ from: T.Object3D | null,
    readonly cap: number,
  ) {
    const base = from ? shorn(from) : mergeGeometries(small())!,
      g = this.geo;
    if (!from) base.setAttribute('hd', new T.BufferAttribute(new Float32Array(base.attributes.position.count * 3), 3));
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    this.tris = base.attributes.position.count / 3;
    const add = (name: string) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
      this.A.push(a);
      return a.array as Float32Array;
    };
    this.P = add('iP');
    this.Q = add('iQ');
    this.R = add('iR');
    g.instanceCount = 0;
    const m = new T.MeshStandardNodeMaterial({ roughness: 0.92 }),
      P: N = attribute('iP', 'vec4'),
      Q: N = attribute('iQ', 'vec4'),
      R: N = attribute('iR', 'vec4'),
      L: N = attribute('leg', 'vec4'),
      p: N = positionGeometry,
      h: N = attribute('hd', 'vec3'),
      own1: N = R.z.sub(step(1.5, R.z).mul(2)),
      // the wild ones graze: head down, up, down again, each at its own time. Those who run nod
      still: N = float(1).sub(R.y).mul(float(1).sub(own1)),
      nap: N = P.x.mul(1.7).add(P.z.mul(2.3)),
      down: N = smoothstep(-0.5, 0.2, sin(clock.mul(0.7).add(nap))).mul(0.95).add(sin(clock.mul(9).add(nap)).mul(0.05)),
      nod: N = still.mul(down).add(sin(R.x.mul(2)).mul(R.y).mul(0.13)).mul(h.x),
      hx: N = p.x.sub(0.3 * SIZE),
      hy: N = p.y.sub(0.52 * SIZE),
      p1: N = vec3(
        mix(p.x, hx.mul(cos(nod)).add(hy.mul(sin(nod))).add(0.3 * SIZE), h.x),
        mix(p.y, hy.mul(cos(nod)).sub(hx.mul(sin(nod))).add(0.52 * SIZE), h.x).add(h.y.mul(sin(R.x.mul(2).add(1))).mul(R.y).mul(0.2)),
        p.z,
      ),
      // each leg swings round its hip
      s: N = sin(R.x.add(L.x)).mul(R.y).mul(0.85).mul(L.z),
      lift: N = max(0, cos(R.x.add(L.x)))
        .mul(R.y)
        .mul(L.z)
        .mul(0.16),
      dy: N = p1.y.sub(L.y),
      x0: N = mix(p1.x, p1.x.sub(dy.mul(sin(s))), L.z),
      y0: N = mix(p1.y, L.y.add(dy.mul(cos(s))).add(lift), L.z),
      // rocks as it gallops
      pit: N = sin(R.x.add(0.6)).mul(R.y).mul(0.16),
      yc: N = y0.sub(0.8),
      x1: N = x0.mul(cos(pit)).sub(yc.mul(sin(pit))),
      y1: N = x0.mul(sin(pit)).add(yc.mul(cos(pit))),
      hop: N = abs(sin(R.x.mul(0.5).add(0.6))).mul(R.y).mul(0.26);
    m.positionNode = TURN(vec3(x1, y1.add(hop), p.z), Q)
      .mul(P.w)
      .add(P.xyz);
    m.normalNode = (
      transformNormalToView(varying(TURN(normalGeometry, Q))) as N
    ).normalize();
    // R.z: 1 = Dora's, and 2 more for a black one
    const black: N = step(1.5, R.z),
      own: N = R.z.sub(black.mul(2)),
      mine: N = varying(L.w.mul(own)),
      wild: N = varying(L.w.mul(float(1).sub(own))),
      dye: N = varying(black),
      hot: N = varying(R.w),
      red = vec3(RED.r, RED.g, RED.b),
      fleece: N = mix(vertexColor().rgb.mul(vec3(1, 0.96, 0.87)), vertexColor().rgb.mul(vec3(0.075, 0.085, 0.115)), dye.mul(varying(h.z))),
      // white from head to foot, all of them
      body: N = mix(mix(fleece, fleece.mul(0.85), wild), vec3(0.95, 0.94, 0.9), (FLOUR as N).mul(1.6).clamp(0, 1).mul(0.93));
    m.colorNode = mix(body, red, mine);
    m.emissiveNode = red
      .mul(mine.mul(0.35))
      .add(vec3(1, 0.94, 0.88).mul(hot.mul(0.5)))
      // wool lets light through
      .add(body.mul(varying(h.z)).mul(0.14));
    this.mesh = new T.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  begin() {
    this.n = 0;
  }
  /** x, y, z = its middle; up = (ux, uz); all angles as the rules keep them */
  add(
    x: number,
    y: number,
    z: number,
    size: number,
    yaw: number,
    ux: number,
    uz: number,
    roll: number,
    ph: number,
    go: number,
    mine: number,
    hot: number,
  ) {
    const i = this.n;
    if (i >= this.cap) return;
    this.n++;
    const o = i * 4,
      { P, Q, R } = this;
    P[o] = x;
    P[o + 1] = y;
    P[o + 2] = z;
    P[o + 3] = size;
    // up on the ground plane, then round it, then head over heels
    let l = ux * ux + uz * uz;
    if (l > 0.98) {
      l = sqrt(0.98 / l);
      ux *= l;
      uz *= l;
      l = 0.98;
    }
    const uy = sqrt(1 - l),
      k = 1 / sqrt((1 + uy) * 2),
      ax = uz * k,
      az = -ux * k,
      aw = (1 + uy) * k,
      by = -Sn(yaw / 2),
      bw = Cs(yaw / 2),
      // tilt * yaw
      cx = ax * bw - az * by,
      cy = aw * by,
      cz = az * bw + ax * by,
      cw = aw * bw,
      sr = Sn(roll / 2),
      cr = Cs(roll / 2);
    Q[o] = cx * cr + cy * sr;
    Q[o + 1] = cy * cr - cx * sr;
    Q[o + 2] = cz * cr + cw * sr;
    Q[o + 3] = cw * cr - cz * sr;
    R[o] = ph;
    R[o + 1] = go;
    R[o + 2] = mine;
    R[o + 3] = hot;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of this.A) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
}
/** all sheep of a herd; those nearer than `far` get the better shape. px.. = where they were a tick ago, u = how far on */
export function fill(
  a: Herd,
  prev: { x: Float32Array; y: Float32Array; z: Float32Array },
  u: number,
  cam: T.Vector3,
  look: T.Vector3,
  far: number,
  near: Crowd,
  low: Crowd,
  small: Crowd | null,
  /** the rings of a snake belong to the place along its body, whoever stands there */ rings: Uint8Array | null = null,
  /** nobody but those who are with her */ only = false,
) {
  for (let i = 0; i < a.n; i++) {
    // (those who are not here yet. The lowest ground there is lies some 40 under the middle of its place)
    if (a.y[i] < -200 || (only && !a.mine[i])) continue;
    const x = prev.x[i] + (a.x[i] - prev.x[i]) * u,
      // (who has only just come was nowhere before)
      y0 = prev.y[i] < -200 ? a.y[i] : prev.y[i],
      y = y0 + (a.y[i] - y0) * u,
      z = prev.z[i] + (a.z[i] - prev.z[i]) * u,
      s = a.size[i],
      dx = x - cam.x,
      dy = y - cam.y,
      dz = z - cam.z,
      d = dx * look.x + dy * look.y + dz * look.z;
    // behind the camera
    if (d < -4) continue;
    (a.kin[i] && small ? small : d < far && near.n < near.cap ? near : low).add(
      x,
      y + 0.8 * s,
      z,
      s,
      a.yaw[i],
      a.ux[i],
      a.uz[i],
      a.roll[i],
      a.ph[i],
      a.go[i],
      a.mine[i] + 2 * (rings && a.st[i] === SEAT && a.seat[i] >= 0 ? (rings[a.seat[i]] % PALE ? 1 : 0) : a.dark[i]),
      a.hot[i],
    );
  }
}

/** a tuft of wool blown up to a parachute, with its strings */
export class Chutes {
  readonly mesh: T.InstancedMesh;
  private n = 0;
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private E = new T.Euler();
  private V = new T.Vector3();
  private S = new T.Vector3();
  constructor(cap = 700) {
    const m = new T.MeshStandardNodeMaterial({ roughness: 0.9 });
    m.colorNode = vertexColor().rgb;
    m.emissiveNode = vertexColor().rgb.mul(0.12);
    const g = wool(2, 0.1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.12);
    g.computeVertexNormals();
    this.mesh = new T.InstancedMesh(
      mergeGeometries([part(g, W, at(0, 3.1, 0, 1.5, 1.15, 1.5)), ...[0, 1, 2, 3].map((i) => part(cyl(0.035, 0.035, 2.5, 3), INK, at(Cs(i * 1.571 + 0.78) * 0.62, 1.95, Sn(i * 1.571 + 0.78) * 0.62, 1, 1, 1, Sn(i * 1.571 + 0.78) * 0.46, 0, -Cs(i * 1.571 + 0.78) * 0.46)))])!,
      m,
      cap,
    );
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }
  begin() {
    this.n = 0;
  }
  add(x: number, y: number, z: number, s: number, tx: number, tz: number) {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    this.Q.setFromEuler(this.E.set(tz * 0.6, 0, -tx * 0.6));
    this.mesh.setMatrixAt(this.n++, this.M.compose(this.V.set(x, y, z), this.Q, this.S.setScalar(s)));
  }
  end() {
    if (!this.n) this.add(0, -60, 0, 0.001, 0, 0);
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
