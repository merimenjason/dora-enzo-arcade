// Halley's Backhand: the comet's tail. A ribbon along the way it has just come, so it bends with every shot. It grows with the
// number on the comet: short and dull at first, then longer and brighter from 10, from 20 and from 30 on. It thins out beside
// whoever is playing, and lies under the marks on the floor.
import * as T from 'three/webgpu';
import {
  abs,
  attribute,
  float,
  max,
  mix,
  mx_noise_float,
  pow,
  smoothstep,
  time,
  uniform,
  uv,
  vec3,
} from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const LEN = 64;
interface Bead {
  x: number;
  y: number;
  z: number;
  r: number;
  t: number;
}
const step = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** how long it stays lit, in seconds, by the number on the comet */
export const tailLife = (pot: number) =>
  0.26 +
  0.3 * step(8, 11, pot) +
  0.27 * step(18, 21, pot) +
  0.33 * step(28, 31, pot);

export class Tail {
  readonly mesh: T.Mesh;
  private pos = new Float32Array(LEN * 6);
  private lit = new Float32Array(LEN * 2);
  private list: Bead[] = [];
  private geo = new T.BufferGeometry();
  private uStage: N = uniform(0);
  private life = 0.2;
  /** its life, when it is not the number that decides */ long = 0;
  private A = new T.Vector3();
  private B = new T.Vector3();
  private C = new T.Vector3();
  constructor() {
    const g = this.geo,
      at = new T.BufferAttribute(this.pos, 3),
      a = new T.BufferAttribute(this.lit, 1),
      u = new Float32Array(LEN * 4),
      ix: number[] = [];
    at.setUsage(T.DynamicDrawUsage);
    a.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < LEN; i++) {
      u.set([i / (LEN - 1), 0, i / (LEN - 1), 1], i * 4);
      if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    g.setAttribute('position', at);
    g.setAttribute('aL', a);
    g.setAttribute('uv', new T.BufferAttribute(u, 2));
    g.setIndex(ix);
    const m = new T.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        fog: false,
      }),
      L: N = attribute('aL', 'float'),
      s: N = this.uStage,
      y: N = abs(uv().y.sub(0.5)).mul(2),
      // tongues that run back along it
      f: N = mx_noise_float(
        vec3(uv().x.mul(7).sub(time.mul(5)), uv().y.mul(3.4), time.mul(0.9)),
      )
        .mul(0.5)
        .add(0.5),
      w: N = float(1).sub(uv().x.mul(0.55)),
      body: N = smoothstep(
        1,
        0.25,
        y.add(f.sub(0.45).mul(uv().x.mul(1.3).add(0.25))),
      ),
      core: N = pow(max(float(1).sub(y.mul(1.5)), 0), 1.4).mul(w);
    m.colorNode = mix(
      mix(vec3(1.0, 0.3, 0.03), vec3(1.4, 0.42, 0.04), s.min(1)),
      mix(vec3(1.6, 1.25, 0.62), vec3(1.6, 1.35, 0.95), s.sub(1).clamp(0, 1)),
      core.mul(s.mul(0.16).add(1.05)).clamp(0, 1),
    ).add(
      // from thirty on its edge burns crimson
      vec3(0.28, 0.0, 0.22)
        .mul(smoothstep(0.35, 0.9, y))
        .mul(s.sub(2).clamp(0, 1)),
    );
    m.opacityNode = body
      .mul(L)
      .mul(pow(w, 0.8))
      .mul(s.min(1).mul(0.7).add(s.mul(0.15)).add(0.8))
      .clamp(0, 0.92);
    this.mesh = new T.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1.5;
  }
  clear() {
    this.list = [];
  }
  push(p: T.Vector3, r: number) {
    this.list.unshift({ x: p.x, y: p.y, z: p.z, r, t: 0 });
    if (this.list.length > 110) this.list.pop();
  }
  /** `near`: how much of it shows at a place, 0 to 1 */
  update(
    dt: number,
    pot: number,
    head: T.Vector3,
    r: number,
    on: boolean,
    cam: T.Vector3,
    near: (x: number, z: number) => number,
  ) {
    const stage = step(8, 11, pot) + step(18, 21, pot) + step(28, 31, pot);
    this.uStage.value += (stage - this.uStage.value) * (1 - Math.exp(-6 * dt));
    this.life +=
      ((this.long || tailLife(pot)) - this.life) * (1 - Math.exp(-5 * dt));
    for (const q of this.list) q.t += dt;
    this.list = this.list.filter((q) => q.t < this.life);
    const l = this.list,
      n = l.length;
    this.mesh.visible = n > 2;
    if (n < 3) return;
    const { A, B, C } = this;
    let px = 0,
      py = 0,
      pz = 0;
    for (let i = 0; i < LEN; i++) {
      const w = (i / (LEN - 1)) * (n - 1),
        k = Math.min(n - 2, Math.floor(w)),
        f = w - k,
        a =
          i === 0 && on
            ? { ...l[0], x: head.x, y: head.y, z: head.z, r }
            : l[k],
        b = l[k + 1];
      A.set(
        a.x + (b.x - a.x) * f,
        a.y + (b.y - a.y) * f,
        a.z + (b.z - a.z) * f,
      );
      const c = l[Math.min(n - 1, k + 2)];
      B.set(c.x - a.x, c.y - a.y, c.z - a.z);
      if (B.lengthSq() < 1e-6) B.set(px, py, pz);
      px = B.x;
      py = B.y;
      pz = B.z;
      C.copy(cam).sub(A).cross(B);
      if (C.lengthSq() < 1e-6) C.set(1, 0, 0);
      C.normalize();
      const age = (a.t + (b.t - a.t) * f) / this.life,
        // it leaves the comet as wide as that is, and draws out to a point
        wide =
          a.r *
          (1.05 + this.uStage.value * 0.09) *
          Math.pow(Math.max(0, 1 - age), 0.62);
      for (const s of [0, 1]) {
        const o = (i * 2 + s) * 3,
          e = s ? wide : -wide;
        this.pos[o] = A.x + C.x * e;
        this.pos[o + 1] = Math.max(0.12, A.y + C.y * e);
        this.pos[o + 2] = A.z + C.z * e;
        this.lit[i * 2 + s] = Math.max(0, 1 - age) * near(A.x, A.z);
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aL.needsUpdate = true;
  }
}
