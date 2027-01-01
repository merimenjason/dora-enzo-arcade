// Definitely Not Sheep: dust, tufts of wool, splinters and rings on the ground. Only to look at: the rules know nothing of it.
import { ground, sinks, type Field } from './sheep-field.js';
import * as T from 'three/webgpu';
import {
  attribute,
  float,
  length,
  mix,
  positionGeometry,
  smoothstep,
  uniform,
  uv,
  varying,
  vec3,
} from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { random, sin, cos, exp, max, min } = Math;
const DC = 900,
  CC = 700;
interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  a: number;
  t: number;
  d: number;
  white?: number;
}
interface Bit extends Puff {
  /** wool floats, wood falls */ soft: boolean;
  w: number;
  h: number;
  l: number;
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
}
export class Fx {
  private dim = uniform(new T.Color('#cfae7c'));
  private lit = uniform(new T.Color('#fbe9c6'));
  /** dust has the colour of the road it comes from */
  tint(road: string, shade: string, light: number) {
    this.lit.value.set(road).lerp(new T.Color('#ffffff'), 0.3 * light);
    this.dim.value.set(road).lerp(new T.Color('#5a4630').lerp(new T.Color(shade), 0.3), 0.3);
  }
  readonly root = new T.Group();
  /** the place it happens in: heights are meant above its ground */ f: Field | null = null;
  /** round it is the sea, far down, and not the ice of a lake */ sea = false;
  private up(x: number, z: number) {
    return this.f?.ledges.length ? ground(this.f, x, z) : 0;
  }
  /** no dust, wool and rings: for the pictures strangers judge */ off = false;
  private puffs: Puff[] = [];
  private bits: Bit[] = [];
  private rings: Ring[] = [];
  private ri = 0;
  private P: T.InstancedBufferAttribute;
  private A: T.InstancedBufferAttribute;
  private geo = new T.InstancedBufferGeometry();
  private uR = uniform(new T.Vector3(1, 0, 0));
  private uU = uniform(new T.Vector3(0, 1, 0));
  private wood: T.InstancedMesh;
  private fluff: T.InstancedMesh;
  private dust0: T.Mesh;
  constructor() {
    const q = new T.PlaneGeometry(2, 2),
      g = this.geo;
    g.index = q.index;
    for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, q.attributes[k]);
    this.P = new T.InstancedBufferAttribute(new Float32Array(DC * 4), 4);
    this.A = new T.InstancedBufferAttribute(new Float32Array(DC * 4), 4);
    this.P.setUsage(T.DynamicDrawUsage);
    this.A.setUsage(T.DynamicDrawUsage);
    g.setAttribute('iD', this.P);
    g.setAttribute('iE', this.A);
    g.instanceCount = 0;
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
      i: N = attribute('iD', 'vec4'),
      e: N = attribute('iE', 'vec4'),
      p: N = positionGeometry,
      d: N = length(uv().sub(0.5)).mul(2);
    m.positionNode = i.xyz
      .add((this.uR as N).mul(p.x).add((this.uU as N).mul(p.y)).mul(i.w));
    m.colorNode = mix(mix(this.dim as N, this.lit as N, smoothstep(0.15, 0.8, uv().y)), mix(vec3(0.72, 0.78, 0.9), vec3(1, 1, 1), smoothstep(0.1, 0.75, uv().y)), varying(e.y));
    // round and firm like a drawn cloud, not a haze
    m.opacityNode = smoothstep(1, 0.86, d).mul(varying(e.x));
    this.dust0 = new T.Mesh(g, m);
    this.dust0.frustumCulled = false;
    this.dust0.renderOrder = 5;
    this.root.add(this.dust0);
    const inst = (geo: T.BufferGeometry, c: string, glow: number) => {
      const k = new T.MeshStandardNodeMaterial({ color: c, roughness: 0.9, flatShading: true });
      k.emissive = new T.Color(c);
      k.emissiveIntensity = glow;
      const o = new T.InstancedMesh(geo, k, CC);
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      o.frustumCulled = false;
      o.castShadow = true;
      o.count = 0;
      this.root.add(o);
      return o;
    };
    this.wood = inst(new T.BoxGeometry(1, 1, 1), '#d39a52', 0);
    this.fluff = inst(new T.IcosahedronGeometry(0.5, 0), '#fbf8f0', 0.15);
    for (let k = 0; k < 12; k++) {
      const o = uniform(0),
        th = uniform(0.2),
        c = uniform(new T.Color(1, 1, 1)),
        b = new T.MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        });
      b.colorNode = c;
      b.opacityNode = smoothstep(1, 0.97, d)
        .mul(smoothstep(float(1).sub(th), 1, d))
        .mul(o);
      const w = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), b);
      w.visible = false;
      w.renderOrder = 3;
      w.frustumCulled = false;
      this.root.add(w);
      this.rings.push({ m: w, o, th, c, t: 1, d: 1, r0: 0, r1: 1, a: 1 });
    }
  }
  /** everything once, so that no shader is made in play */
  warm(on: boolean) {
    for (const r of this.rings) r.m.visible = on;
    this.wood.count = this.fluff.count = on ? 1 : 0;
    if (on) {
      const m = new T.Matrix4().makeScale(0.001, 0.001, 0.001);
      this.wood.setMatrixAt(0, m);
      this.fluff.setMatrixAt(0, m);
      this.geo.instanceCount = 1;
    }
  }
  puff(x: number, y: number, z: number, r: number, v: number, a: number, d: number, vy = 1, vx = 0, vz = 0) {
    if (this.off || this.puffs.length >= DC) return;
    const q = random() * 6.283,
      s = v * (0.3 + random());
    this.puffs.push({
      x,
      y: max(y, r * 0.9) + this.up(x, z),
      z,
      vx: cos(q) * s + vx,
      vz: sin(q) * s + vz,
      vy: vy * (0.4 + random()),
      r: r * (0.55 + 0.8 * random()),
      a,
      t: 0,
      d: d * (0.7 + random() * 0.6),
      white: this.flour ? 1 : 0,
    });
  }
  /** what is blown up now is as white as flour, whatever the ground is like */ flour = false;
  bit(soft: boolean, x: number, y: number, z: number, n: number, r: number, v: number, dx = 0, dz = 0, vy = 1) {
    const h0 = this.up(x, z);
    for (let i = 0; i < n && this.bits.length < CC && !this.off; i++) {
      const q = random() * 6.283,
        s = v * (0.3 + random()),
        k = r * (0.5 + random());
      this.bits.push({
        soft,
        x,
        y: y + h0,
        z,
        vx: cos(q) * s + dx * (0.5 + random()),
        vz: sin(q) * s + dz * (0.5 + random()),
        vy: v * (0.4 + random() * 0.9) * vy,
        r: random() * 6,
        a: (random() - 0.5) * 16,
        t: 0,
        d: soft ? 0.7 + random() * 0.7 : 1.4 + random() * 1.4,
        w: k,
        h: soft ? k : k * (0.2 + 0.3 * random()),
        l: soft ? k : k * (1 + 2.6 * random()),
      });
    }
  }
  ring(x: number, z: number, r0: number, r1: number, d: number, a: number, th: number, c = '#ffffff', y = 0.1) {
    if (this.off) return;
    const r = this.rings[this.ri++ % this.rings.length];
    Object.assign(r, { t: 0, d, r0, r1, a });
    r.th.value = th;
    r.c.value.set(c);
    r.m.position.set(x, y + this.up(x, z), z);
    r.m.visible = true;
  }
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private V = new T.Vector3();
  private S = new T.Vector3();
  private X = new T.Vector3(0.55, 0.6, 0.58).normalize();
  update(dt: number, still: boolean, cam: T.Camera) {
    this.uR.value.setFromMatrixColumn(cam.matrixWorld, 0);
    this.uU.value.setFromMatrixColumn(cam.matrixWorld, 1);
    const h = still ? dt * 0.15 : dt,
      P = this.P.array as Float32Array,
      A = this.A.array as Float32Array;
    let k = 0;
    for (const q of this.puffs) {
      q.t += h;
      const u = q.t / q.d;
      if (u >= 1) continue;
      const f = exp(-2.8 * h);
      q.vx *= f;
      q.vz *= f;
      q.vy *= f;
      q.x += q.vx * h;
      q.y += q.vy * h;
      q.z += q.vz * h;
      const o = k * 4;
      P[o] = q.x;
      P[o + 1] = q.y;
      P[o + 2] = q.z;
      P[o + 3] = q.r * (0.35 + 0.75 * (1 - (1 - u) ** 3)) * (1 - u ** 3);
      A[o] = 0.96;
      A[o + 1] = q.white ?? 0;
      this.puffs[k++] = q;
    }
    this.puffs.length = k;
    this.geo.instanceCount = k;
    this.dust0.visible = k > 0;
    for (const a of [this.P, this.A]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, max(4, k * 4));
      a.needsUpdate = true;
    }
    let j = 0,
      w = 0,
      s = 0;
    for (const q of this.bits) {
      q.t += h;
      const u = q.t / q.d;
      if (u >= 1) continue;
      q.vy -= (q.soft ? 13 : 42) * h;
      if (q.soft) {
        const f = exp(-3 * h);
        q.vx *= f;
        q.vz *= f;
        q.vy *= f;
      }
      q.x += q.vx * h;
      q.y += q.vy * h;
      q.z += q.vz * h;
      q.r += q.a * h;
      const lie = q.h * 0.6 + this.up(q.x, q.z);
      if (q.y < lie && !(this.sea && this.f && sinks(this.f, q.x, q.z))) {
        q.y = lie;
        q.vy *= -0.35;
        q.vx *= 0.7;
        q.vz *= 0.7;
        q.a *= 0.6;
      }
      const e = q.soft ? 1 - u * u : min(1, (1 - u) * 5);
      this.Q.setFromAxisAngle(this.X, q.r);
      this.M.compose(this.V.set(q.x, q.y, q.z), this.Q, this.S.set(q.w * e, q.h * e, q.l * e));
      if (q.soft) this.fluff.setMatrixAt(s++, this.M);
      else this.wood.setMatrixAt(w++, this.M);
      this.bits[j++] = q;
    }
    this.bits.length = j;
    this.wood.count = w;
    this.fluff.count = s;
    this.wood.visible = w > 0;
    this.fluff.visible = s > 0;
    this.wood.instanceMatrix.needsUpdate = this.fluff.instanceMatrix.needsUpdate = true;
    for (const r of this.rings)
      if (r.m.visible) {
        r.t += h / r.d;
        if (r.t >= 1) {
          r.m.visible = false;
          continue;
        }
        const e = 1 - (1 - r.t) ** 2.4,
          v = r.r0 + (r.r1 - r.r0) * e;
        r.m.scale.set(v, 1, v);
        r.o.value = r.a * (1 - r.t);
      }
  }
  clear() {
    this.puffs.length = this.bits.length = 0;
    for (const r of this.rings) r.m.visible = false;
  }
}
