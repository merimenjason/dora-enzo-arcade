// A Nice Quiet Hill: small tools for building shapes. Flat shining enamel; what wants a click glows and moves.
import * as T from 'three/webgpu';
import { attribute, float, smoothstep, uniform, varying, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PI = Math.PI,
  clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a)),
  /** soft step from a to b */
  sm = (a: number, b: number, x: number) => {
    const u = clamp((x - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  },
  /** how far to go this frame towards a goal, at k per second */
  ek = (k: number, dt: number) => 1 - Math.exp(-k * dt),
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  GOLD = new T.Color('#ffb41a'),
  GOLDV = vec3(GOLD.r, GOLD.g, GOLD.b);
/** the world looks the same every time */
export const dice = (seed: number) => {
  let a = seed;
  return () => (a = (a * 16807) % 2147483647) / 2147483647;
};
export const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new T.Matrix4().compose(
    new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
    new T.Vector3(sx, sy, sz),
  );
/** a coloured piece; w > 0 marks a window, gold after dark */
export function part(geo: T.BufferGeometry, col: string, m?: T.Matrix4 | null, w = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    k = new T.Color(col);
  if (m) g.applyMatrix4(m);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count,
    c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(c, 3));
  g.setAttribute('aW', new T.BufferAttribute(new Float32Array(n).fill(w), 1));
  return g;
}
export const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d),
  cyl = (a: number, b: number, h: number, n = 14) => new T.CylinderGeometry(a, b, h, n),
  ball = (r: number, n = 16) => new T.SphereGeometry(r, n, Math.max(8, (n * 0.7) | 0)),
  torus = (r: number, t: number, a = 8, b = 16, arc = PI * 2) => new T.TorusGeometry(r, t, a, b, arc),
  join = (a: T.BufferGeometry[]) => mergeGeometries(a),
  /** a turned shape from [radius, height] pairs */
  turned = (p: [number, number][], n = 20) => new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), n);
/** a stone or a bush: an uneven ball */
export function lump(r: number, d = 2, k = 0.16) {
  const g = new T.IcosahedronGeometry(r, d),
    p = g.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const q = v.clone().multiplyScalar(2.6 / r),
      n = Math.sin(q.x * 2.1 + q.y) * Math.cos(q.y * 1.7 - q.z * 1.3) + 0.5 * Math.sin(q.z * 3.1 + q.x * 1.9);
    v.multiplyScalar(1 + n * k * 0.5);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** things every picture part needs to know: the time, how dark it is */
export const uT = uniform(0),
  uNight = uniform(0);
/** the one clay everything is made of; windows light up when it gets dark */
export function clay(o: T.MeshStandardNodeMaterialParameters = {}) {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.46, ...o }),
    w = varying(attribute('aW', 'float') as never) as unknown as ReturnType<typeof float>;
  // a whole one is a window: gold after dark. A little of it is fire or a lamp, bright by day too
  const pane = smoothstep(0.5, 0.8, w);
  m.colorNode = vertexColor().rgb;
  m.emissiveNode = GOLDV.mul(pane).mul(uNight).mul(2.1).add(vertexColor().rgb.mul(smoothstep(0.05, 0.2, w)).mul(float(1).sub(pane)).mul(uNight.mul(1.2).add(0.45)));
  return m;
}
/** the houses. In the dark they keep a third of their colour, so that the town stands out from the land */
export const M0 = clay(),
  STONE = clay({ flatShading: true });
M0.emissiveNode = (M0.emissiveNode as unknown as ReturnType<typeof vec3>).add(vertexColor().rgb.mul(uNight).mul(0.3));
export function mesh(p: T.Object3D, geo: T.BufferGeometry, m: T.Material = M0, cast = true) {
  const o = new T.Mesh(geo, m);
  o.castShadow = cast;
  o.receiveShadow = true;
  p.add(o);
  return o;
}
export function grp(p: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  p.add(o);
  return o;
}
