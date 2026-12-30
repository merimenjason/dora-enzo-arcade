// Halley's Backhand: everything that flies off a hit. Sparks, stone, dust, rings on the floor, the blast, the embers she is paid in.
import * as T from 'three/webgpu';
import {
  attribute,
  dot,
  float,
  length,
  mix,
  mx_noise_float,
  normalView,
  positionLocal,
  positionViewDirection,
  pow,
  smoothstep,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import { K as CLAY } from './halley-clay.js';
import { clamp, lerp, TAU } from './halley-figures.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const ease = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3),
  r1 = (a = 1) => (Math.random() * 2 - 1) * a,
  UP = new T.Vector3(0, 1, 0),
  SPARKS = 900,
  CHIPS = 420,
  PUFFS = 420;
/** the one colour here: dull red when cool, orange, then almost white */
export const warm = (h: number, k = 1, out = new T.Color()) => {
  const u = clamp(h / 14, 0, 1);
  return out.setRGB(
    k,
    lerp(0.2, 0.66, Math.pow(u, 1.5)) * k,
    lerp(0.02, 0.34, u * u * u) * k,
  );
};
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
  b: number;
}
interface Ring {
  m: T.Mesh;
  o: { value: number };
  th: { value: number };
  c: { value: T.Color };
  t: number;
  d: number;
  r0: number;
  r1: number;
  a: number;
  face: 'floor' | 'camera';
}
interface Ember {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  w: number;
}

export class Fx {
  readonly root = new T.Group();
  got: (() => void) | null = null;
  heat = 0;
  private sparks: T.InstancedMesh;
  private sparkC: T.InstancedBufferAttribute;
  private chips: T.InstancedMesh;
  private puffs: T.InstancedMesh;
  private puffO: T.InstancedBufferAttribute;
  private S: Bit[] = [];
  private C: Bit[] = [];
  private P: Bit[] = [];
  private E: Ember[] = [];
  private rings: Ring[] = [];
  private ri = 0;
  private uB = uniform(1);
  private fire: T.Mesh;
  private pillar: T.Mesh;
  private uP = uniform(0);
  fireT = 9;
  private fireR = 1;
  private pilR = 1;
  private star: T.Mesh;
  private starT = 9;
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private Q2 = new T.Quaternion();
  private V = new T.Vector3();
  private Z = new T.Vector3();
  private A = new T.Vector3();
  private K = new T.Color();
  constructor() {
    const inst = (
      g: T.BufferGeometry,
      m: T.Material,
      n: number,
      cast: boolean,
    ) => {
      const q = new T.InstancedMesh(g, m, n);
      q.instanceMatrix.setUsage(T.DynamicDrawUsage);
      q.frustumCulled = false;
      q.castShadow = cast;
      q.receiveShadow = cast;
      q.count = 0;
      this.root.add(q);
      return q;
    };
    const sg = new T.OctahedronGeometry(1);
    this.sparkC = new T.InstancedBufferAttribute(
      new Float32Array(SPARKS * 3),
      3,
    );
    this.sparkC.setUsage(T.DynamicDrawUsage);
    sg.setAttribute('aC', this.sparkC);
    const sm = new T.MeshBasicNodeMaterial({ fog: false });
    sm.colorNode = attribute('aC', 'vec3') as N;
    this.sparks = inst(sg, sm, SPARKS, false);
    // broken off the floor: lumps of the place's own clay
    const cm = new T.MeshStandardNodeMaterial({
      roughness: 0.9,
      flatShading: true,
    });
    cm.colorNode = (CLAY.ground as N).mul(0.82);
    this.chips = inst(new T.IcosahedronGeometry(1, 0), cm, CHIPS, true);
    const pg = new T.IcosahedronGeometry(1, 2);
    this.puffO = new T.InstancedBufferAttribute(new Float32Array(PUFFS), 1);
    this.puffO.setUsage(T.DynamicDrawUsage);
    pg.setAttribute('aO', this.puffO);
    const pm = new T.MeshStandardNodeMaterial({
      roughness: 1,
      transparent: true,
      depthWrite: false,
      color: '#b8bec9',
    });
    pm.opacityNode = (attribute('aO', 'float') as N).mul(
      smoothstep(0.05, 0.75, dot(normalView, positionViewDirection).abs()),
    );
    this.puffs = inst(pg, pm, PUFFS, false);
    for (let i = 0; i < 14; i++) {
      const o = uniform(0),
        th = uniform(0.2),
        c = uniform(new T.Color(1, 1, 1)),
        m = new T.MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          fog: false,
        }),
        d: N = length(uv().sub(0.5)).mul(2);
      m.colorNode = c;
      m.opacityNode = smoothstep(1, 0.985, d)
        .mul(smoothstep(float(1).sub(th), 1, d))
        .mul(o);
      const q = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m);
      q.visible = false;
      q.renderOrder = 4;
      q.frustumCulled = false;
      this.root.add(q);
      this.rings.push({
        m: q,
        o,
        th,
        c,
        t: 1,
        d: 1,
        r0: 0,
        r1: 1,
        a: 1,
        face: 'floor',
      });
    }
    const uB: N = this.uB,
      fm = new T.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
      fn: N = mx_noise_float(positionLocal.mul(2.6).add(uB.mul(2)))
        .mul(0.45)
        .add(mx_noise_float(positionLocal.mul(6).add(uB.mul(5))).mul(0.25))
        .add(0.5),
      rim: N = dot(normalView, positionViewDirection).abs();
    fm.colorNode = mix(
      vec3(2.6, 2.0, 1.1),
      vec3(0.95, 0.15, 0.0),
      smoothstep(0.05, 0.6, uB.add(fn.mul(0.7)).sub(0.25)),
    );
    fm.opacityNode = smoothstep(
      uB.mul(1.5).sub(0.5),
      uB.mul(1.5).sub(0.2),
      fn,
    ).mul(smoothstep(0, 0.35, rim));
    this.fire = new T.Mesh(new T.IcosahedronGeometry(1, 5), fm);
    this.fire.renderOrder = 7;
    const lm = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      fog: false,
    });
    lm.colorNode = vec3(1.6, 0.8, 0.28)
      .mul(this.uP)
      .mul(pow(rim, 1.5))
      .mul(smoothstep(1, 0.1, uv().y));
    this.pillar = new T.Mesh(
      new T.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0),
      lm,
    );
    const tm = new T.MeshBasicNodeMaterial({
        transparent: true,
        depthTest: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
      k: N = uv().sub(0.5).abs().mul(2);
    tm.colorNode = vec3(1.4, 1.35, 1.2)
      .mul((float(0.03) as N).div(k.x.mul(k.y).mul(6).add(0.02)).min(1.6))
      .mul(smoothstep(1, 0.1, length(uv().sub(0.5)).mul(2)));
    this.star = new T.Mesh(new T.PlaneGeometry(2, 2), tm);
    this.star.renderOrder = 9;
    this.root.add(this.fire, this.pillar, this.star);
    this.fire.visible = this.pillar.visible = this.star.visible = false;
  }
  spark(
    x: number,
    y: number,
    z: number,
    n: number,
    sp: number,
    o: {
      d?: number;
      r?: number;
      g?: number;
      h?: number;
      up?: number;
      vx?: number;
      vz?: number;
    } = {},
  ) {
    for (let i = 0; i < n && this.S.length < SPARKS - 60; i++) {
      const a = Math.random() * TAU,
        s = sp * (0.25 + Math.random());
      this.S.push({
        x,
        y,
        z,
        vx: Math.cos(a) * s * 0.8 + (o.vx ?? 0),
        vy: (o.up ?? 0) + r1() * s * 0.7,
        vz: Math.sin(a) * s * 0.8 + (o.vz ?? 0),
        r: (o.r ?? 0.07) * (0.5 + Math.random()),
        t: 0,
        d: (o.d ?? 0.45) * (0.5 + Math.random()),
        a: o.g ?? 5,
        b: o.h ?? this.heat,
      });
    }
  }
  chip(x: number, z: number, n: number, r: number, sp: number, up: number) {
    for (let i = 0; i < n && this.C.length < CHIPS - 5; i++) {
      const a = Math.random() * TAU,
        s = sp * (0.2 + Math.random());
      this.C.push({
        x: x + Math.cos(a) * 0.5,
        y: 0.2,
        z: z + Math.sin(a) * 0.5,
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: up * (0.35 + Math.random() * 0.9),
        r: r * (0.3 + Math.random() ** 2 * 1.2),
        a: Math.random() * 6,
        b: r1(7),
        t: 0,
        d: 2.2 + Math.random() * 1.6,
      });
    }
  }
  puff(
    x: number,
    y: number,
    z: number,
    n: number,
    r: number,
    sp: number,
    o: { up?: number; d?: number; o?: number; k?: number } = {},
  ) {
    for (let i = 0; i < n && this.P.length < PUFFS - 5; i++) {
      const a = Math.random() * TAU,
        s = sp * (0.5 + Math.random() * 0.6);
      this.P.push({
        x: x + Math.cos(a) * r * 0.4,
        y: y + r * 0.2,
        z: z + Math.sin(a) * r * 0.4,
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: (o.up ?? 0.4) * (0.4 + Math.random()),
        r: r * (0.5 + Math.random() * 0.7),
        t: 0,
        d: (o.d ?? 0.6) * (0.6 + Math.random() * 0.7),
        a: o.o ?? 0.55,
        b: o.k ?? 4,
      });
    }
  }
  ring(
    x: number,
    y: number,
    z: number,
    r0: number,
    r1b: number,
    d: number,
    a: number,
    th: number,
    col = '#ffffff',
    gain = 1,
    face: Ring['face'] = 'floor',
  ) {
    const k = this.rings[this.ri++ % this.rings.length];
    Object.assign(k, { t: 0, d, r0, r1: r1b, a, face });
    k.th.value = th;
    k.c.value.set(col).multiplyScalar(gain);
    k.m.position.set(x, y, z);
    k.m.visible = true;
  }
  blast(x: number, y: number, z: number, p: number) {
    this.fireT = 0;
    this.fireR = 1.5 + 4.0 * p;
    this.fire.position.set(x, y, z);
    this.pillar.position.set(x, 0, z);
    this.uP.value = p > 0.4 ? 1.2 * p : 0;
    this.pilR = 0.5 + 1.5 * p;
    this.ring(x, 0.1, z, 1, 9 + 16 * p, 0.6, 1, 0.12);
    this.ring(x, 0.12, z, 0.5, 6 + 10 * p, 0.5, 1, 0.35, '#ff7a26', 1.3);
    this.ring(
      x,
      y + 0.2,
      z,
      1,
      7 + 9 * p,
      0.45,
      0.8,
      0.08,
      '#ffffff',
      1,
      'camera',
    );
    this.puff(x, y, z, Math.floor(26 + 40 * p), 0.8 + 0.9 * p, 7 + 9 * p, {
      d: 1.5,
      up: 1.6,
      o: 0.6,
      k: 2.4,
    });
    this.puff(x, y + 0.7, z, Math.floor(12 + 14 * p), 1 + p, 2, {
      d: 2,
      up: 4 + 3 * p,
      k: 1.2,
    });
    this.spark(x, y + 0.5, z, Math.floor(90 + 240 * p), 11 + 13 * p, {
      up: 7 + 5 * p,
      d: 2.2,
      g: 4.5,
      r: 0.1,
      h: 6,
    });
  }
  pay(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        s = 2 + Math.random() * 5;
      this.E.push({
        x,
        y,
        z,
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: 5 + Math.random() * 6,
        t: -Math.random() * 0.25,
        w: i / n,
      });
    }
  }
  twinkle() {
    this.starT = 0;
  }
  clear() {
    this.S = [];
    this.C = [];
    this.P = [];
    this.E = [];
    for (const r of this.rings) r.m.visible = false;
    this.fireT = 9;
    this.starT = 9;
  }
  /** everything drawn once while loading, so that nothing stalls the first time it is needed */
  prime(on: boolean) {
    for (const m of [this.sparks, this.chips, this.puffs]) {
      m.count = 1;
      m.visible = true;
      m.setMatrixAt(0, this.M.makeScale(1e-4, 1e-4, 1e-4));
      m.instanceMatrix.needsUpdate = true;
    }
    for (const m of [
      this.fire,
      this.pillar,
      this.star,
      ...this.rings.map((r) => r.m),
    ])
      m.visible = on;
  }
  update(
    now: number,
    dt: number,
    adt: number,
    cam: T.Camera,
    to: T.Vector3,
    far: T.Vector3,
  ) {
    const { M, Q, Q2, V, Z, A, K } = this;
    const each = (
        L: Bit[],
        m: T.InstancedMesh,
        fn: (q: Bit, u: number, j: number) => void,
      ) => {
        let k = 0,
          j = 0;
        for (const q of L) {
          q.t += adt;
          if (q.t >= q.d) continue;
          fn(q, q.t / q.d, j);
          M.compose(V, Q, Z);
          m.setMatrixAt(j++, M);
          L[k++] = q;
        }
        L.length = k;
        m.count = j;
        m.visible = j > 0;
        m.instanceMatrix.needsUpdate = true;
        return j;
      },
      sc = this.sparkC.array as Float32Array;
    let j = each(this.S, this.sparks, (q, u, i) => {
      q.vy -= q.a * adt;
      const k = Math.exp(-1.6 * adt);
      q.vx *= k;
      q.vz *= k;
      q.x += q.vx * adt;
      q.y += q.vy * adt;
      q.z += q.vz * adt;
      if (q.y < 0.06) {
        q.y = 0.06;
        q.vy *= -0.4;
        q.vx *= 0.6;
        q.vz *= 0.6;
      }
      V.set(q.x, q.y, q.z);
      const v = Math.hypot(q.vx, q.vy, q.vz);
      if (v > 0.5)
        Q.setFromUnitVectors(UP, A.set(q.vx / v, q.vy / v, q.vz / v));
      else Q.identity();
      const s = q.r * (1 - u * u);
      Z.set(s * 0.7, s * (1 + Math.min(4, v * 0.16)), s * 0.7);
      warm(q.b * (1 - u) + 1, 1.7 * (1 - u * 0.6), K);
      sc.set([K.r, K.g, K.b], i * 3);
    });
    // what the point was worth, flying home to her
    const keep: Ember[] = [];
    for (const q of this.E) {
      q.t += adt;
      if (q.t >= 0) {
        const go = 0.55 + q.w * 0.4;
        if (q.t > go) {
          const k = Math.min(1, (q.t - go) * 5) * 34,
            ax = to.x - q.x,
            ay = to.y - q.y,
            az = to.z - q.z,
            l = Math.hypot(ax, ay, az) || 1,
            s = Math.min(l, k * adt) / l;
          q.x += ax * s;
          q.y += ay * s;
          q.z += az * s;
          if (l < 0.7) {
            this.got?.();
            continue;
          }
        } else {
          q.vy -= 9 * adt;
          q.x += q.vx * adt;
          q.z += q.vz * adt;
          q.y = Math.max(0.15, q.y + q.vy * adt);
          if (q.y <= 0.15) q.vy = Math.abs(q.vy) * 0.5;
        }
        if (j < SPARKS) {
          V.set(q.x, q.y, q.z);
          Q.setFromAxisAngle(UP, now * 8 + q.w * 9);
          M.compose(V, Q, Z.set(0.16, 0.22, 0.16));
          this.sparks.setMatrixAt(j, M);
          sc.set([2, 0.95, 0.25], j * 3);
          j++;
        }
      }
      keep.push(q);
    }
    this.E = keep;
    this.sparks.count = j;
    this.sparks.visible = j > 0;
    this.sparkC.needsUpdate = true;
    each(this.C, this.chips, (q, u) => {
      q.vy -= 7.5 * adt;
      q.x += q.vx * adt;
      q.z += q.vz * adt;
      q.y += q.vy * adt;
      if (q.y < q.r * 0.5) {
        q.y = q.r * 0.5;
        q.vy *= -0.35;
        q.vx *= 0.7;
        q.vz *= 0.7;
        q.b *= 0.6;
      }
      V.set(q.x, q.y, q.z);
      q.a += q.b * adt;
      Q.setFromAxisAngle(A.set(0.6, 0.5, 0.62), q.a);
      const s = q.r * (u > 0.8 ? (1 - u) * 5 : 1);
      Z.set(s, s * 0.75, s);
    });
    const po = this.puffO.array as Float32Array;
    each(this.P, this.puffs, (q, u, i) => {
      const k = Math.exp(-q.b * adt);
      q.vx *= k;
      q.vz *= k;
      q.vy *= Math.exp(-q.b * 0.4 * adt);
      q.x += q.vx * adt;
      q.y += q.vy * adt;
      q.z += q.vz * adt;
      V.set(q.x, q.y, q.z);
      Q.identity();
      const s = q.r * (0.5 + 0.9 * ease(u * 2));
      Z.set(s, s * 0.85, s);
      po[i] = q.a * (1 - u) * (1 - u);
    });
    this.puffO.needsUpdate = true;
    for (const q of this.rings)
      if (q.m.visible) {
        q.t += dt / q.d;
        if (q.t >= 1) {
          q.m.visible = false;
          continue;
        }
        const s = lerp(q.r0, q.r1, ease(q.t));
        q.m.scale.set(s, 1, s);
        if (q.face === 'camera')
          q.m.quaternion
            .copy(cam.quaternion)
            .multiply(Q2.setFromAxisAngle(A.set(1, 0, 0), Math.PI / 2));
        else q.m.quaternion.identity();
        q.o.value = q.a * (1 - q.t);
      }
    this.fireT += adt || dt * 0.2;
    const fu = this.fireT / 0.5;
    this.fire.visible = fu < 1;
    if (fu < 1) {
      this.uB.value = fu;
      const s = this.fireR * (0.35 + 0.65 * ease(fu * 1.6));
      this.fire.scale.set(s, s * 0.95, s);
      this.fire.rotation.y = this.fireT * 2;
    }
    const pu = this.fireT / 0.55;
    this.pillar.visible = pu < 1 && this.uP.value > 0.01;
    if (this.pillar.visible) {
      const s = this.pilR * (1 - pu * 0.85);
      this.pillar.scale.set(s, 40, s);
    }
    this.starT += dt;
    this.star.visible = this.starT < 0.9;
    if (this.star.visible) {
      this.star.position.copy(far);
      this.star.quaternion.copy(cam.quaternion);
      this.star.scale.setScalar(11 * Math.sin((this.starT / 0.9) * Math.PI));
    }
  }
}
