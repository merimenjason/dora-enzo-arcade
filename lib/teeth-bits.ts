// The Road Has Teeth: loose things: the shavings your wheels plane off her, sparks, chips and the rings that run out from a blow.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { clamp, smooth, type Spot } from './teeth-road.js';
import { EMBER, GOLD } from './teeth-figures.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a shader node
const { uniform, vec3, varying, positionGeometry, length, smoothstep, abs, max } = TSL as N,
  V3 = THREE.Vector3,
  R0 = Math.random;
interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  r: number;
  g: number;
  drag: number;
  sx: number;
  rx: number;
  ry: number;
}
export interface Pool {
  m: THREE.InstancedMesh;
  cap: number;
  l: Bit[];
  soft: boolean;
}
interface Ring {
  o: THREE.Mesh;
  u: { value: number };
  t: number;
  life: number;
  size: number;
  v: number[];
}

/** a shaving: a strip of wood, rolled up */
function curl() {
  const g = new THREE.PlaneGeometry(1, 1, 15, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      a = u * 8.2,
      r = 0.3 + u * 0.7;
    p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, p.getY(i) * 0.8 + (u - 0.5) * 0.5);
  }
  g.computeVertexNormals();
  return g;
}
/** a brass button in the air, with a rim and four holes like the ones on the road */
function button() {
  const m: N = new THREE.MeshBasicNodeMaterial(),
    q = varying(positionGeometry),
    r = length(q.xz),
    holes = smoothstep(0.16, 0.13, length(abs(q.xz).sub(0.24))),
    dish = smoothstep(0.66, 0.7, r).mul(smoothstep(0.82, 0.78, r));
  m.colorNode = vec3(GOLD.r, GOLD.g, GOLD.b)
    .mul(max(holes.mul(0.75), dish.mul(0.45)).oneMinus())
    .mul(1.25);
  return m;
}
export class Bits {
  smoke: Pool;
  hot: Pool;
  chips: Pool;
  /** the buttons Clatter takes, and gives back */ coins: Pool;
  private rings: Ring[] = [];
  private ringI = 0;
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private A = new V3();
  private B = new V3();
  private C = new V3();
  private E = new THREE.Euler();
  constructor(S: THREE.Scene) {
    const pool = (geo: THREE.BufferGeometry, m: THREE.Material, cap: number, shadow = false, isSoft = false): Pool => {
      const q = new THREE.InstancedMesh(geo, m, cap);
      q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      q.frustumCulled = false;
      q.castShadow = shadow;
      q.count = 0;
      S.add(q);
      return { m: q, cap, l: [], soft: isSoft };
    };
    this.smoke = pool(
      curl(),
      new THREE.MeshStandardNodeMaterial({ color: '#ecd0a0', roughness: 0.8, emissive: '#4a3a26', side: THREE.DoubleSide }),
      380,
      false,
      true,
    );
    this.hot = pool(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicNodeMaterial({ color: EMBER.clone().multiplyScalar(1.25) }),
      420,
    );
    this.chips = pool(
      new THREE.TetrahedronGeometry(1),
      new THREE.MeshStandardNodeMaterial({ color: '#dcb57c', flatShading: true }),
      90,
      true,
    );
    this.coins = pool(new THREE.CylinderGeometry(1, 1.15, 0.24, 14), button(), 60, true);
    for (let i = 0; i < 6; i++) {
      const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
        u = uniform(0);
      m.colorNode = vec3(1.15, 1.02, 0.78);
      m.opacityNode = u;
      const o = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), m);
      o.visible = false;
      o.frustumCulled = false;
      S.add(o);
      this.rings.push({ o, u, t: 9, life: 1, size: 1, v: [0, 0, 0] });
    }
  }
  clear() {
    for (const q of [this.smoke, this.hot, this.chips, this.coins]) q.l = [];
  }
  /** one of each, too small to see, so that nothing has to be built in the middle of a race */
  warm(on: boolean) {
    if (on)
      for (const p of [this.smoke, this.hot, this.chips, this.coins]) {
        p.m.count = 1;
        p.m.setMatrixAt(0, this.M.makeScale(1e-4, 1e-4, 1e-4));
      }
    for (const r of this.rings) r.o.visible = on;
  }
  // ---------------------------------------------------------------- loose things: smoke, sparks, chips, rings
  spawn(p: Pool, o: Partial<Bit> & { x: number; y: number; z: number; vx: number; vy: number; vz: number }) {
    if (p.l.length >= p.cap) p.l.shift();
    p.l.push({ t: 0, life: 0.6, r: 0.4, g: 0, drag: 1.5, sx: 0, rx: 12, ry: 9, ...o });
  }
  /** car: the middle of it. Nothing loose is ever drawn between your eye and the car, so its outline is never lost */
  tick(dt: number, cam: THREE.Vector3, car: THREE.Vector3) {
    const { M, Q, A, C, E } = this,
      sx = car.x - cam.x,
      sy = car.y - cam.y,
      sz0 = car.z - cam.z,
      far = Math.hypot(sx, sy, sz0) || 1,
      clear = (x: number, y: number, z: number) => {
        const px = x - cam.x,
          py = y - cam.y,
          pz = z - cam.z,
          t = (px * sx + py * sy + pz * sz0) / far;
        if (t < 0.3 || t > far + 1.2) return 1;
        const off = (Math.sqrt(Math.max(0, px * px + py * py + pz * pz - t * t)) * far) / t;
        return smooth(1.5, 2.7, off);
      };
    for (const p of [this.smoke, this.hot, this.chips, this.coins]) {
      let k = 0;
      for (const o of p.l) {
        o.t += dt;
        const u = o.t / o.life;
        if (u >= 1) continue;
        const d = Math.exp(-o.drag * dt);
        o.vx *= d;
        o.vy = o.vy * d - o.g * dt;
        o.vz *= d;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        const near = clamp((Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z) - 2.2) / 6, 0, 1) * clear(o.x, o.y, o.z),
          sz = near * (p.soft ? o.r * Math.min(1, u * 7) * (1 + u * 1.5) * Math.pow(1 - u, 0.7) : o.r * (1 - u * u));
        if (o.sx) {
          A.set(o.vx, o.vy, o.vz);
          const l = A.length() || 1;
          Q.setFromUnitVectors(C.set(0, 0, 1), A.divideScalar(l));
          M.compose(A.set(o.x, o.y, o.z), Q, C.set(sz * 0.6, sz * 0.6, sz + Math.min(1.1, l * o.sx * 0.55) * near));
        } else M.compose(A.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.t * o.rx + o.r * 40, o.t * o.ry + o.r * 90, 0)), C.set(sz, sz, sz));
        p.m.setMatrixAt(k++, M);
      }
      p.l = p.l.filter((o) => o.t < o.life);
      p.m.count = k;
      p.m.instanceMatrix.needsUpdate = true;
    }
    this.drawRings(dt);
  }
  /** one button in the air: going along with somebody at v, up, and spread to the sides */
  toss(p: Spot, v: number, up: number, life: number, wide = 1.5, to = 0) {
    const b = (R0() - 0.5) * 2 * wide + to;
    this.spawn(this.coins, {
      x: p.x,
      y: p.y,
      z: p.z,
      vx: p.tx * v + p.nx * up + p.bx * b,
      vy: p.ty * v + p.ny * up + p.by * b,
      vz: p.tz * v + p.nz * up + p.bz * b,
      r: 0.5,
      life,
      drag: 0,
      g: 30,
      rx: 5,
      ry: 3,
    });
  }
  ring(p: Spot, flat: boolean, size: number, life = 0.45, kv = 0) {
    const r = this.rings[this.ringI++ % 6];
    r.t = 0;
    r.v = [p.tx * kv, p.ty * kv, p.tz * kv];
    r.life = life;
    r.size = size;
    r.o.visible = true;
    r.o.position.set(p.x, p.y, p.z);
    if (flat) this.M.makeBasis(this.A.set(p.bx, p.by, p.bz), this.B.set(p.tx, p.ty, p.tz), this.C.set(p.nx, p.ny, p.nz));
    else this.M.makeBasis(this.A.set(p.bx, p.by, p.bz), this.B.set(p.nx, p.ny, p.nz), this.C.set(-p.tx, -p.ty, -p.tz));
    r.o.quaternion.setFromRotationMatrix(this.M);
  }
  private drawRings(dt: number) {
    for (const q of this.rings) {
      q.t += dt;
      const u = q.t / q.life;
      if (u >= 1) {
        q.o.visible = false;
        continue;
      }
      q.o.position.x += q.v[0] * dt;
      q.o.position.y += q.v[1] * dt;
      q.o.position.z += q.v[2] * dt;
      q.o.scale.setScalar(q.size * (0.15 + 0.85 * (1 - (1 - u) ** 3)));
      q.u.value = 1 - u * u;
    }
  }
  burst(
    p: Spot,
    n: number,
    o: { pool?: Pool; v?: number; up?: number; kv?: number; r?: number; life?: number; sx?: number; drag?: number; g?: number } = {},
  ) {
    for (let i = 0; i < n; i++) {
      const a = R0() * 6.283,
        u = (o.v ?? 12) * (0.4 + R0() * 0.8),
        b = Math.cos(a) * u,
        t = Math.sin(a) * u + (o.kv ?? 0),
        up = (o.up ?? 5) * R0();
      this.spawn(o.pool ?? this.smoke, {
        x: p.x,
        y: p.y,
        z: p.z,
        vx: p.bx * b + p.tx * t + p.nx * up,
        vy: p.by * b + p.ty * t + p.ny * up,
        vz: p.bz * b + p.tz * t + p.nz * up,
        r: o.r ?? 0.7,
        life: (o.life ?? 0.7) * (0.6 + R0() * 0.6),
        sx: o.sx ?? 0,
        drag: o.drag ?? 2,
        g: o.g ?? 0,
      });
    }
  }
}
