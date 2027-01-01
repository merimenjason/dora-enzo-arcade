// Definitely Not Sheep: whatever stands between the eye and the flock has a clean window there, and the beast has a bright edge.
import * as T from 'three/webgpu';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { attribute, bool, cameraPosition, cameraProjectionMatrix, dot, float, length, max, min, positionGeometry, positionWorld, smoothstep, step, uniform, vec3, vec4 } from 'three/tsl';
import { bowed } from './sheep-bow.js';
import { SEAT, type Herd } from './sheep-game.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const mid = uniform(new T.Vector3()),
  rad = uniform(new T.Vector3(1, 1, 1)),
  /** 0 = shut: nobody is behind anything */ wide = uniform(0),
  /** where the picture is taken from: in the pass of the shadows the camera is the sun */ eye = uniform(new T.Vector3());
/** the middle of what must be seen, and how large it is: across, high, deep */
export function see(x: number, y: number, z: number, rx: number, ry: number, on: number, k: number, from: T.Vector3) {
  eye.value.copy(from);
  wide.value += (on - wide.value) * Math.min(1, k * 0.8);
  const v = mid.value,
    r = rad.value;
  v.x += (x - v.x) * k;
  v.y += (y - v.y) * k;
  v.z += (z - v.z) * k;
  r.x += (rx - r.x) * k;
  r.y += (ry - r.y) * k;
  r.z = r.x;
}
/** A window without a rim (a rim looks like a sign), cut only where the line from the eye really goes on to the flock. No dots and no fog: open or whole */
export function glass<M extends T.NodeMaterial>(m: M): M {
  const w: N = positionWorld,
    // in a space where the flock is a ball of size 1
    e: N = (cameraPosition as N).sub(mid).div(rad),
    p: N = w.sub(mid).div(rad),
    a: N = p.sub(e),
    l: N = length(a),
    n: N = a.div(l),
    // how far on the way the line comes nearest to its middle, and how near
    t: N = dot(e.negate(), n),
    off: N = length(e.add(n.mul(t))),
    // where it goes in
    first: N = t.sub(max(float(0), float(1).sub(off.mul(off))).sqrt()),
    before: N = step(l, first.sub(0.02)).mul(step(float(0.45), w.y));
  (m as N).maskNode = before.mul(step(off, wide as N)).lessThan(0.5);
  // its shadow stays whole
  (m as N).maskShadowNode = bool(true);
  return m;
}
/** Rock and masonry have no window: cut open they would be hollow. They duck. Wherever they stand before the flock they are as low as
 *  `to` says, and whole. Their points are where they belong in the world (the mesh itself stands at 0), and close enough together */
export function ducks<M extends T.NodeMaterial>(m: M): M {
  const q: N = positionGeometry,
    to: N = (attribute as N)('to', 'float'),
    e: N = (eye as N).sub(mid).div(rad),
    // a column goes as a whole, if any of it is in the way
    hides = (y: N): N => {
      const a: N = vec3(q.x, y, q.z).sub(mid).div(rad).sub(e),
        l: N = length(a),
        n: N = a.div(l),
        t: N = dot(e.negate(), n),
        off: N = length(e.add(n.mul(t))),
        first: N = t.sub(max(float(0), float(1).sub(off.mul(off))).sqrt());
      return smoothstep(1.35, 1, off).mul(smoothstep(first.add(0.05), first.sub(0.2), l));
    },
    k: N = max(max(hides(to), hides(to.add(2.5))), max(hides(to.add(5)), hides(to.add(7.5)))).mul((wide as N).mul(1.05).min(1));
  (m as N).positionNode = vec3(q.x, q.y.add(min(q.y, to.add(q.y.sub(to).mul(0.06))).sub(q.y).mul(k)), q.z);
  return m;
}
/** ready to duck: no edge longer than `edge`, and how low each point goes */
export function ducking(g: T.BufferGeometry, low: (x: number, z: number) => number, edge = 0) {
  const o = edge ? new TessellateModifier(edge, 5).modify(g) : g,
    p = o.attributes.position,
    a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = low(p.getX(i), p.getZ(i));
  o.setAttribute('to', new T.BufferAttribute(a, 1));
  return o;
}
/** A larger ball behind each sheep of the beast. Far behind it only the rim of the whole shows: that is the bright edge. Close behind
 *  it, a line shows wherever one part stands before another: a horn before the neck, a coil before a coil */
export class Edge {
  readonly mesh: T.Mesh;
  private A: T.InstancedBufferAttribute;
  private geo = new T.InstancedBufferGeometry();
  private uW = uniform(0.3);
  private k = 0;
  constructor(
    cap: number,
    color = '#fff2c4',
    private wide = 0.0036,
    push = 3.2,
    more = 1,
    private fat = 0.78,
  ) {
    const b = new T.IcosahedronGeometry(1, 1);
    this.geo.setAttribute('position', b.attributes.position);
    this.A = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.A.setUsage(T.DynamicDrawUsage);
    this.geo.setAttribute('iB', this.A);
    this.geo.instanceCount = 0;
    const m = new T.MeshBasicNodeMaterial({ color, fog: false }),
      i: N = attribute('iB', 'vec4'),
      v: N = bowed((positionGeometry as N).mul(i.w.add(this.uW)).add(i.xyz));
    m.vertexNode = (cameraProjectionMatrix as N).mul(vec4(v.mul(float(1).add(i.w.mul(push).add(more).div(length(v)))), 1));
    this.mesh = new T.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
  }
  draw(a: Herd, prev: { x: Float32Array; y: Float32Array; z: Float32Array }, u: number, on: boolean, D: number, dt: number) {
    this.k += ((on ? 1 : 0) - this.k) * Math.min(1, dt * 14);
    this.uW.value = D * this.wide * this.k;
    const L = this.A.array as Float32Array;
    let n = 0;
    if (this.k > 0.05)
      for (let i = 0; i < a.n; i++) {
        if (a.st[i] !== SEAT) continue;
        const o = n++ * 4,
          s = a.size[i];
        L[o] = prev.x[i] + (a.x[i] - prev.x[i]) * u;
        L[o + 1] = prev.y[i] + (a.y[i] - prev.y[i]) * u + 0.85 * s;
        L[o + 2] = prev.z[i] + (a.z[i] - prev.z[i]) * u;
        L[o + 3] = this.fat * s;
      }
    // never quite none: its shader is made while the meadow loads
    if (!n) L.fill(0, 0, 4);
    this.geo.instanceCount = Math.max(1, n);
    this.A.clearUpdateRanges();
    this.A.addUpdateRange(0, Math.max(1, n) * 4);
    this.A.needsUpdate = true;
  }
}
