// Lend Me Your Thunder: what has no solid shape. Clouds that hang round a beast and are torn away, ropes of ice, and pipes of water.
// All of it is filled in every frame by whoever owns it.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U, clearOf } from './thunder-paint.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { attribute, varying, float, vec2, vec3, mix, smoothstep, sin, abs, fract, length, dot, uv, time, positionGeometry, normalView, positionViewDirection, cameraWorldMatrix, mx_noise_float, mx_fractal_noise_float } = TSL as N;
/** soft lumps of cloud that always face the eye: dark below, a pale torn edge, and lit from within */
export class Puffs {
  mesh: THREE.Mesh;
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private n = 0;
  constructor(private cap: number) {
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(2, 2),
      buf = () => {
        const v = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
        v.setUsage(THREE.DynamicDrawUsage);
        return v;
      };
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('aA', (this.a = buf()));
    g.setAttribute('aB', (this.b = buf()));
    g.instanceCount = 0;
    const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }),
      A: N = attribute('aA', 'vec4'),
      B: N = attribute('aB', 'vec4'),
      p: N = positionGeometry,
      v: N = varying(B),
      c: N = uv().sub(0.5).mul(2),
      n: N = mx_fractal_noise_float(vec3(c.mul(1.25).add(v.z.mul(17)), time.mul(0.16).add(v.z.mul(9))), 3, 2.1, 0.55, 1),
      r: N = length(c),
      // it is gone before the edge of its square, or a cut would be seen
      body: N = smoothstep(0.95, 0.2, r.add(n.mul(0.62))).mul(smoothstep(0.98, 0.6, r)),
      up: N = c.y.mul(0.5).add(0.5).add(n.mul(0.5)),
      // within: a flicker of its own, and whatever bolt is in it
      in_: N = smoothstep(0.7, 0, length(c.add(vec2(n.mul(0.5), 0.1)))),
      own: N = smoothstep(0.93, 0.99, sin(time.mul(1.7).add(v.z.mul(40)))).mul(fract(time.mul(11).add(v.z.mul(7))).mul(0.5).add(0.5)).mul(U.soft.mul(-0.7).add(1));
    m.positionNode = A.xyz.add(cameraWorldMatrix.element(0).xyz.mul(p.x.mul(A.w))).add(cameraWorldMatrix.element(1).xyz.mul(p.y.mul(A.w).mul(0.78)));
    m.colorNode = mix(vec3(0.012, 0.016, 0.026), vec3(0.085, 0.108, 0.15), smoothstep(0.35, 1, up))
      .add(vec3(0.75, 0.85, 1).mul(U.sky).mul(smoothstep(0.3, 1, up).mul(0.35).add(0.06)))
      .add(vec3(0.3, 0.4, 0.62).mul(in_).mul(own).mul(0.55))
      // a bolt in a cloud is white: only what it hits takes its colour
      .add(mix(U.hot, vec3(0.8, 0.9, 1), 0.86).mul(in_.mul(0.8).add(smoothstep(0.4, 1, up).mul(0.25))).mul(v.y).mul(0.8));
    m.opacityNode = body.mul(v.x);
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  begin() {
    this.n = 0;
  }
  add(x: number, y: number, z: number, size: number, alpha: number, lit: number, seed: number) {
    if (this.n >= this.cap || alpha <= 0.01) return;
    (this.a.array as Float32Array).set([x, y, z, size], this.n * 4);
    (this.b.array as Float32Array).set([alpha, lit, (seed * 0.618) % 1, 0], this.n * 4);
    this.n++;
  }
  end() {
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
/** ice one can see into, thick and beaded. `aL`: how far the bolt has it, and whether it can be climbed */
export function ropeMaterial(): N {
  const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, transparent: true, opacity: 1 }),
    L: N = varying(attribute('aL', 'vec2')),
    t: N = uv(),
    e: N = float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)),
    n: N = mx_noise_float(vec3(t.x.mul(6), t.y.mul(26), 1)),
    ice: N = mix(vec3(0.16, 0.34, 0.5), vec3(0.72, 0.88, 0.96), e.pow(1.4).add(n.mul(0.18)));
  // by day they are vines, and here and there one of them flowers
  const vine: N = mix(mix(vec3(0.08, 0.19, 0.03), vec3(0.3, 0.43, 0.09), n.mul(0.5).add(0.5)), vec3(0.95, 0.9, 0.78), smoothstep(0.45, 0.55, mx_noise_float(vec3(t.x.mul(9), t.y.mul(40), 5))));
  m.colorNode = mix(mix(vec3(0.035, 0.042, 0.055), ice, L.y), vine, U.day);
  m.emissiveNode = ice
    .mul(e.mul(0.34).add(0.05).mul(L.y).add(0.02))
    .mul(U.day.oneMinus())
    .add(mix(U.hot, vec3(1), 0.35).mul(L.x).mul(e.oneMinus().mul(0.9).add(0.3)))
    .mul(U.day.mul(-0.6).add(1));
  m.opacityNode = mix(0.72, 0.96, e.add(L.x)).mul(L.y.mul(0.2).add(0.8));
  return clearOf(m);
}
/** water that turns as it climbs: streaks round and round, foam in them */
export function spoutMaterial(): N {
  const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    L: N = varying(attribute('aL', 'vec2')),
    t: N = uv(),
    turn: N = t.x.add(t.y.mul(1.6)).sub(time.mul(1.15)),
    // the seam closes: both noises go round a circle
    a: N = turn.mul(6.2832),
    n: N = mx_noise_float(vec3(sin(a).mul(1.7), sin(a.add(1.5708)).mul(1.7), t.y.mul(5).sub(time.mul(1.3)))),
    f: N = mx_noise_float(vec3(sin(a).mul(4.2), sin(a.add(1.5708)).mul(4.2), t.y.mul(13).sub(time.mul(2.6)))),
    e: N = float(1).sub(abs(dot(normalView, positionViewDirection))),
    foam: N = smoothstep(0.12, 0.42, n.add(f.mul(0.6))),
    foot: N = smoothstep(0.16, 0, t.y);
  m.colorNode = mix(vec3(0.03, 0.052, 0.085), vec3(0.3, 0.4, 0.52), foam.mul(0.8).add(e.mul(0.3)).add(foot.mul(0.3)))
    .add(vec3(0.7, 0.82, 1).mul(U.sky).mul(foam.mul(0.5).add(0.1)))
    .add(mix(U.hot, vec3(1), 0.3).mul(L.x).mul(foam.mul(0.7).add(0.35)));
  m.opacityNode = foam.mul(0.5).add(0.36).add(e.mul(0.3)).add(foot.mul(0.2)).clamp(0, 0.95).mul(L.y);
  return clearOf(m);
}
const T = new THREE.Vector3(),
  A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  C = new THREE.Vector3(),
  X = new THREE.Vector3(1, 0, 0);
/** tubes that are bent anew every frame along a few points */
export class Tubes {
  mesh: THREE.Mesh;
  private p: THREE.BufferAttribute;
  private nn: THREE.BufferAttribute;
  private l: THREE.BufferAttribute;
  constructor(
    private n: number,
    private rings: number,
    private sides: number,
    mat: THREE.Material,
  ) {
    const g = new THREE.BufferGeometry(),
      count = n * (rings + 1) * (sides + 1),
      ix: number[] = [],
      t: number[] = [];
    for (let i = 0; i < n; i++)
      for (let r = 0; r <= rings; r++)
        for (let s = 0; s <= sides; s++) {
          t.push(s / sides, r / rings);
          if (r < rings && s < sides) {
            const a = (i * (rings + 1) + r) * (sides + 1) + s,
              b = a + sides + 1;
            ix.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
    const buf = (k: number) => {
      const v = new THREE.BufferAttribute(new Float32Array(count * k), k);
      v.setUsage(THREE.DynamicDrawUsage);
      return v;
    };
    g.setAttribute('position', (this.p = buf(3)));
    g.setAttribute('normal', (this.nn = buf(3)));
    g.setAttribute('aL', (this.l = buf(2)));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
  }
  /** tube i goes through `at`; `wide` says how thick it is and `lit` how bright, both from 0 at its beginning to 1 at its end */
  set(i: number, at: THREE.Vector3[], wide: (u: number) => number, lit: (u: number) => number, on: number) {
    const { rings, sides } = this,
      m = at.length - 1,
      P = this.p.array as Float32Array,
      Q = this.nn.array as Float32Array,
      L = this.l.array as Float32Array,
      where = (u: number, out: THREE.Vector3) => {
        const v = Math.max(0, Math.min(m - 1e-4, u * m)),
          k = Math.floor(v),
          f = v - k,
          a = at[Math.max(0, k - 1)],
          b = at[k],
          c = at[k + 1],
          d = at[Math.min(m, k + 2)],
          s = (w: 'x' | 'y' | 'z') => 0.5 * (2 * b[w] + (c[w] - a[w]) * f + (2 * a[w] - 5 * b[w] + 4 * c[w] - d[w]) * f * f + (3 * b[w] - a[w] - 3 * c[w] + d[w]) * f * f * f);
        return out.set(s('x'), s('y'), s('z'));
      };
    for (let r = 0; r <= rings; r++) {
      const u = r / rings;
      where(Math.min(1, u + 0.01), T).sub(where(Math.max(0, u - 0.01), A)).normalize();
      where(u, A);
      B.crossVectors(T, X).normalize();
      C.crossVectors(T, B);
      const w = wide(u),
        li = lit(u);
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2,
          c = Math.cos(a),
          e = Math.sin(a),
          k = (i * (rings + 1) + r) * (sides + 1) + s,
          x = B.x * c + C.x * e,
          y = B.y * c + C.y * e,
          z = B.z * c + C.z * e;
        P[k * 3] = A.x + x * w;
        P[k * 3 + 1] = A.y + y * w;
        P[k * 3 + 2] = A.z + z * w;
        Q[k * 3] = x;
        Q[k * 3 + 1] = y;
        Q[k * 3 + 2] = z;
        L[k * 2] = li;
        L[k * 2 + 1] = on;
      }
    }
  }
  end() {
    this.p.needsUpdate = this.nn.needsUpdate = this.l.needsUpdate = true;
  }
}
