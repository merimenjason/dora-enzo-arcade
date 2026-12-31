// Lend Me Your Thunder: chips of soot, sparks and coins of light, rings that run out over the sand, and the scars a bolt leaves.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U, bar, join } from './thunder-land.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { vec3, smoothstep, length, uv, sin, atan, attribute, varying, mix, float, dot, normalView, positionViewDirection } = TSL as N;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  t: number;
  d: number;
  a: number;
  g: number;
  /** a coin: seconds until it flies to her */ home?: number;
}
interface Ring {
  x: number;
  z: number;
  r0: number;
  r1: number;
  t: number;
  d: number;
  a: number;
  thick: number;
  hot: number;
  y: number;
}
const CAP = 640,
  RN = 40,
  SN = 90,
  /** what a bolt leaves in the sand: small trees of burnt glass */ GN = 96;
interface Glass {
  x: number;
  z: number;
  s: number;
  a: number;
  lean: number;
  /** seconds since it was sand */ t: number;
}
export class Bits {
  private chips: THREE.InstancedMesh;
  private sparks: THREE.InstancedMesh;
  private scars: THREE.InstancedMesh;
  private rings: THREE.InstancedMesh;
  private rA: THREE.InstancedBufferAttribute;
  private cl: Bit[] = [];
  private sl: Bit[] = [];
  private rl: Ring[] = [];
  private si = 0;
  private glass: THREE.InstancedMesh;
  private gA: THREE.InstancedBufferAttribute;
  private gl: Glass[] = [];
  private gi = 0;
  private gd = -1;
  private M = new THREE.Matrix4();
  private P = new THREE.Vector3();
  private Q = new THREE.Quaternion();
  private Sc = new THREE.Vector3();
  private X = new THREE.Vector3(0.6, 0.5, 0.62).normalize();
  private Y = new THREE.Vector3(0, 1, 0);
  constructor(S: THREE.Scene, black: THREE.Material) {
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, order = 0) => {
      const q = new THREE.InstancedMesh(g, m, n);
      q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      q.frustumCulled = false;
      q.count = 0;
      q.renderOrder = order;
      S.add(q);
      return q;
    };
    this.chips = inst(new THREE.BoxGeometry(1, 1, 1), black, CAP);
    const sm: N = new THREE.MeshBasicNodeMaterial();
    sm.colorNode = U.hot.mul(1.5).add(0.15);
    this.sparks = inst(new THREE.OctahedronGeometry(1), sm, CAP);
    const cm: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
      an = atan(uv().y.sub(0.5), uv().x.sub(0.5)),
      r = length(uv().sub(0.5)).mul(2),
      ray = sin(an.mul(7))
        .mul(0.22)
        .add(sin(an.mul(13).add(1)).mul(0.14))
        .add(0.52);
    cm.colorNode = vec3(0.008);
    cm.opacityNode = smoothstep(ray, ray.mul(0.4), r).mul(0.7).mul(U.day.mul(-0.88).add(1));
    const flat = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.scars = inst(flat(), cm, SN, 1);
    const rm: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
      q = attribute('aQ', 'vec4');
    rm.colorNode = mix(vec3(1), U.hot.mul(1.25), q.z);
    rm.opacityNode = U.soft.mul(0.6).oneMinus().mul(smoothstep(1, 0.97, r))
      .mul(smoothstep(float(1).sub(q.y), 1, r))
      .mul(q.x);
    this.rings = inst(flat(), rm, RN, 3);
    this.rA = new THREE.InstancedBufferAttribute(new Float32Array(RN * 4), 4);
    this.rA.setUsage(THREE.DynamicDrawUsage);
    this.rings.geometry.setAttribute('aQ', this.rA);
    // ---- glass: a stem that forks as the bolt did, dark and clear, its edges bright, red-hot in the colour of the bolt at first
    const gm: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.08, flatShading: true }),
      heat: N = varying(attribute('aH', 'float')),
      edge: N = float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)).pow(1.6);
    gm.colorNode = mix(mix(vec3(0.03, 0.045, 0.05), vec3(0.3, 0.46, 0.5), edge), mix(vec3(0.5, 0.78, 0.74), vec3(1, 1, 0.98), edge), U.day);
    gm.emissiveNode = edge
      .mul(vec3(0.07, 0.11, 0.14).mul(U.sky.mul(5).add(1)))
      .mul(U.day.oneMinus())
      .add(U.hot.mul(heat).mul(edge.mul(0.6).add(0.5)))
      // the sun shines through it
      .add(mix(vec3(0.12, 0.3, 0.28), vec3(0.5, 0.62, 0.55), edge).mul(U.day));
    this.glass = inst(
      join([
        bar([0, -0.1, 0], [0.05, 0.42, 0.03], 0.075, 0.05, 5),
        bar([0.05, 0.42, 0.03], [-0.04, 0.8, 0.06], 0.05, 0.03, 5),
        bar([-0.04, 0.8, 0.06], [0.05, 1.12, 0.02], 0.03, 0.008, 4),
        bar([0.05, 0.4, 0.03], [0.32, 0.68, -0.05], 0.036, 0.022, 4),
        bar([0.32, 0.68, -0.05], [0.36, 0.95, 0.02], 0.022, 0.006, 4),
        bar([0, 0.2, 0], [-0.27, 0.42, 0.12], 0.036, 0.02, 4),
        bar([-0.27, 0.42, 0.12], [-0.33, 0.66, 0.08], 0.02, 0.006, 4),
        bar([-0.03, 0.72, 0.05], [-0.2, 0.94, -0.08], 0.022, 0.006, 4),
        bar([0, 0, 0], [0.26, 0.1, 0.2], 0.05, 0.012, 4),
        bar([0, 0, 0], [-0.2, 0.08, -0.24], 0.05, 0.012, 4),
      ]),
      gm,
      GN,
    );
    this.glass.castShadow = true;
    this.gA = new THREE.InstancedBufferAttribute(new Float32Array(GN), 1);
    this.gA.setUsage(THREE.DynamicDrawUsage);
    this.glass.geometry.setAttribute('aH', this.gA);
  }
  chip(x: number, y: number, z: number, n: number, r: number, v: number, up = 1) {
    for (let i = 0; i < n && this.cl.length < CAP - 10; i++) {
      const a = rnd(6.28),
        s = v * rnd(1, 0.25);
      this.cl.push({ x, y: y + rnd(0.8), z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: v * up * rnd(1.2, 0.3), r: r * rnd(1.5, 0.5), t: 0, d: rnd(0.9, 0.4), a: rnd(6), g: 34 });
    }
  }
  spark(x: number, y: number, z: number, n: number, r: number, v: number, o: Partial<Bit> = {}) {
    for (let i = 0; i < n && this.sl.length < CAP - 10; i++) {
      const a = rnd(6.28),
        s = v * rnd(1, 0.2);
      this.sl.push({ x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: v * rnd(1.1, 0.1), r: r * rnd(1.4, 0.6), t: 0, d: rnd(0.55, 0.2), a: 0, g: 26, ...o });
    }
  }
  coins(x: number, z: number, n: number) {
    for (let i = 0; i < Math.min(22, n); i++) this.spark(x + rnd(3, -3), 0.6, z + rnd(3, -3), 1, 0.16, 9, { d: 1.2 + i * 0.02, home: 0.3 + i * 0.014, vy: rnd(12, 5) });
  }
  ring(x: number, z: number, r0: number, r1: number, d: number, a: number, thick: number, hot = 1, y = 0.07) {
    // a ring on the ground always means something: only the bolt's own light makes one
    if (!hot) return;
    if (this.rl.length >= RN) this.rl.shift();
    this.rl.push({ x, z, r0, r1, d, a, thick, hot, y, t: 0 });
  }
  scar(x: number, z: number, r: number) {
    this.M.compose(this.P.set(x, 0.016 + (this.si % 40) * 0.0004, z), this.Q.setFromAxisAngle(this.Y, rnd(6)), this.Sc.set(r, 1, r));
    this.scars.setMatrixAt(this.si++ % SN, this.M);
    this.scars.count = Math.min(SN, this.si);
    this.scars.visible = true;
    this.scars.instanceMatrix.needsUpdate = true;
    // two or three stems round the place, never in the middle of it, where she stands
    if (r > 1)
      for (let i = 0, n = r > 2.4 ? 3 : 2, a = rnd(6.28); i < n; i++) {
        a += rnd(2.8, 1.5);
        this.grow({ x: x + Math.cos(a) * r * rnd(0.62, 0.4), z: z + Math.sin(a) * r * rnd(0.62, 0.4), s: rnd(0.75, 0.42), a: rnd(6.28), lean: rnd(0.3, -0.3), t: 0 });
      }
  }
  private grow(q: Glass) {
    this.gl[this.gi++ % GN] = q;
    this.gd = -1;
  }
  /** by day one walks among the glass of the night. Whoever comes back later finds some all the same */
  garden(x: number, z: number, w: number, d: number) {
    for (let i = this.gl.length; i < 26; i++) {
      const a = i * 2.4,
        r = 0.5 + 0.42 * Math.sqrt((i + 1) / 26);
      this.grow({ x: x + Math.cos(a) * w * r, z: z + Math.sin(a) * d * r, s: 0.45 + ((i * 37) % 10) * 0.045, a: a * 3, lean: Math.sin(i * 5) * 0.25, t: 99 });
    }
  }
  /** `keep`: the glass stays where it is, for it is the same island in the morning */
  clear(keep = false) {
    if (!keep) {
      this.gl = [];
      this.gi = this.glass.count = 0;
      this.glass.visible = false;
    }
    this.cl = [];
    this.sl = [];
    this.rl = [];
    this.si = this.scars.count = 0;
    this.scars.visible = false;
  }
  draw(dt: number, slow: number, her: { x: number; z: number }) {
    const d = dt * slow,
      run = (l: Bit[], m: THREE.InstancedMesh, spin: number) => {
        let n = 0;
        for (const q of l) {
          q.t += d;
          if (q.t >= q.d) continue;
          const u = q.t / q.d;
          if (q.home && q.t > q.home) {
            const e = 1 - Math.exp(-13 * d);
            q.x += (her.x - q.x) * e;
            q.y += (1 - q.y) * e;
            q.z += (her.z - q.z) * e;
            if (Math.hypot(her.x - q.x, her.z - q.z) < 0.9) continue;
          } else {
            q.vy -= q.g * d;
            q.x += q.vx * d;
            q.y += q.vy * d;
            q.z += q.vz * d;
            if (q.y < q.r * 0.5 && q.vy < 0 && q.y > -4) {
              q.y = q.r * 0.5;
              q.vy *= -0.38;
              q.vx *= 0.6;
              q.vz *= 0.6;
            }
          }
          const s = q.r * (q.home ? 1 : 1 - u * u);
          this.M.compose(this.P.set(q.x, q.y, q.z), this.Q.setFromAxisAngle(this.X, q.a + q.t * spin), this.Sc.set(s, spin > 13 ? s : s * 1.5, s));
          m.setMatrixAt(n, this.M);
          l[n++] = q;
        }
        l.length = n;
        m.count = n;
        m.visible = n > 0;
        m.instanceMatrix.needsUpdate = true;
      };
    run(this.cl, this.chips, 14);
    run(this.sl, this.sparks, 9);
    // the glass comes up out of the sand, cools, and stands taller in the morning, when nobody has to look past it
    const day = U.day.value;
    if (this.gl.length && (Math.abs(day - this.gd) > 0.004 || this.gl.some((q) => q.t < 8))) {
      this.gd = day;
      this.gl.forEach((q, i) => {
        q.t += d;
        const s = q.s * (1 + day * 0.75) * Math.min(1, q.t * 3.4);
        this.M.compose(this.P.set(q.x, 0, q.z), this.Q.setFromEuler(new THREE.Euler(q.lean, q.a, q.lean * 0.7)), this.Sc.setScalar(Math.max(0.001, s)));
        this.glass.setMatrixAt(i, this.M);
        this.gA.array[i] = 1.6 * Math.exp(-q.t * 0.75) * (1 - day);
      });
      this.glass.count = this.gl.length;
      this.glass.visible = true;
      this.glass.instanceMatrix.needsUpdate = this.gA.needsUpdate = true;
    }
    let n = 0;
    for (const r of this.rl) {
      r.t += dt / r.d;
      if (r.t >= 1) continue;
      const inn = r.r1 < r.r0,
        e = 1 - Math.pow(1 - r.t, 2.4),
        s = r.r0 + (r.r1 - r.r0) * (inn ? r.t : e);
      this.M.makeScale(s, 1, s).setPosition(r.x, r.y, r.z);
      this.rings.setMatrixAt(n, this.M);
      (this.rA.array as Float32Array).set([r.a * (inn ? 0.4 + 0.6 * r.t : 1 - r.t), r.thick, r.hot, 0], n * 4);
      this.rl[n++] = r;
    }
    this.rl.length = n;
    this.rings.count = n;
    this.rings.visible = n > 0;
    this.rings.instanceMatrix.needsUpdate = this.rA.needsUpdate = true;
  }
  /** one of each, so small that nobody sees it */
  warm() {
    this.chip(0, -50, 0, 1, 0.001, 0);
    this.spark(0, -50, 0, 1, 0.001, 0);
    this.ring(0, -60, 0.001, 0.002, 9, 0.01, 0.1, 0, -20);
    this.scar(0, -400, 0.001);
    if (!this.gl.length) {
      this.glass.setMatrixAt(0, this.M.makeScale(0.001, 0.001, 0.001).setPosition(0, -60, 0));
      this.glass.count = 1;
      this.glass.visible = true;
      this.glass.instanceMatrix.needsUpdate = true;
    }
  }
}
