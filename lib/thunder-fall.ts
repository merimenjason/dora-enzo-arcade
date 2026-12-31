// Lend Me Your Thunder: how the Storm goes down. Its clouds are torn off, its legs burst into rain, the eye goes wide, then sleepy, and it
// sinks into the sea behind the last island with its eye shut. A wave rolls out from there, and where it went under the first light comes up.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U } from './thunder-paint.js';
import { clamp, zOf } from './thunder-game.js';
import type { Bolts } from './thunder-bolts.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { uv, mix, vec3, smoothstep, mx_noise_float, positionWorld, time } = TSL as N,
  smooth = (v: number) => ((v = clamp(v, 0, 1)), v * v * (3 - 2 * v)),
  hash = (n: number) => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
/** seconds of the last blow: the legs burst, it touches the water, it is gone */
export const LEGS = 0.4,
  SPLASH = 2.4,
  GONE = 3.2,
  /** when the day begins */ DAWN = 3.1,
  /** so far behind the last floor it goes under */ BEHIND = -31,
  SEA = -1.1;
/** where the eye is, how far it is shut (-0.26 wide, 0.3 shut), how its head lolls, and how much of the bolt is still in it */
export function fallAt(t: number, x: number, z: number) {
  const back = smooth((t - 0.7) / 1.65),
    drop = clamp((t - 0.8) / (SPLASH - 0.8), 0, 1),
    // the water holds it for a moment, and then takes it
    under = clamp((t - SPLASH) / (GONE - SPLASH), 0, 1);
  return {
    x: x + (Math.sin(t * 2.2) * 0.9 - x * 0.6) * back,
    y: 14.5 + Math.sin(clamp(t / 0.7, 0, 1) * Math.PI * 0.5) * 2.2 - drop * drop * 12.6 - (under * 0.25 + under * under * 0.75) * 13.5,
    z: z + (zOf(3) + BEHIND - z) * back,
    shut: t < 0.9 ? -0.26 * smooth(t / 0.16) : -0.26 + 0.32 * smooth((t - 0.9) / 0.45) + 0.24 * smooth((t - 1.55) / 0.75),
    loll: 0.34 * smooth((t - 1) / 1.1),
    lit: 1 - smooth((t - 1.05) / 1),
  };
}
const DROPS = 210,
  SPRAY = 110;
export class Fall {
  private wave: THREE.Mesh;
  /** where each leg stood when it burst: twelve points of it, from the foot up */ private legs: THREE.Vector3[][] = [];
  private at = { x: 0, z: 0 };
  /** seconds since the legs burst, and since it touched the water */ private rain = -1;
  private sunk = -1;
  constructor(S: THREE.Scene) {
    // a roller all round: a long back, a steep front, foam along its crest
    const NA = 96,
      P = [[-3.4, 0], [-2, 0.34], [-0.9, 0.82], [-0.2, 1], [0.35, 0.72], [0.75, 0.25], [1, 0]],
      p: number[] = [],
      t: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= NA; i++)
      for (let k = 0; k < P.length; k++) {
        const a = (i / NA) * Math.PI * 2;
        p.push(Math.cos(a), P[k][1], Math.sin(a));
        t.push(P[k][0], k / (P.length - 1));
        if (i < NA && k < P.length - 1) {
          const o = i * P.length + k;
          ix.push(o, o + P.length, o + 1, o + 1, o + P.length, o + P.length + 1);
        }
      }
    const g = new THREE.BufferGeometry(),
      m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
    g.setIndex(ix);
    const w: N = positionWorld,
      q: N = TSL.positionLocal,
      n: N = mx_noise_float(vec3(w.x.mul(0.5), w.z.mul(0.5), time.mul(1.4))),
      foam: N = smoothstep(0.42, 0.95, uv().y.sub(0.5).abs().mul(-2).add(1).add(n.mul(0.4)));
    // the profile is as deep as it is, however wide the ring has become
    m.positionNode = vec3(q.x.mul(U.wave.x.add(uv().x.mul(U.wave.z))), q.y.mul(U.wave.y), q.z.mul(U.wave.x.add(uv().x.mul(U.wave.z))));
    m.colorNode = mix(mix(vec3(0.02, 0.035, 0.055), vec3(0.12, 0.5, 0.52), U.day), mix(vec3(0.42, 0.52, 0.64), vec3(0.95, 0.97, 0.95), U.day), foam).add(vec3(1, 0.6, 0.28).mul(U.first).mul(foam.mul(0.6).add(0.25)));
    m.opacityNode = smoothstep(0, 0.25, uv().y).mul(smoothstep(1, 0.82, uv().y)).mul(foam.mul(0.5).add(0.5)).mul(U.wave.w);
    this.wave = new THREE.Mesh(g, m);
    this.wave.frustumCulled = false;
    this.wave.renderOrder = 1;
    this.wave.visible = false;
    S.add(this.wave);
  }
  /** nothing falls */
  reset() {
    this.rain = this.sunk = -1;
    this.legs = [];
    this.wave.visible = false;
    U.first.value = 0;
    U.sunk.value.set(0, -999);
    U.wave.value.set(1, 0, 1, 0);
  }
  warm() {
    this.wave.visible = true;
    U.wave.value.set(0.01, 0, 0.001, 0.001);
  }
  /** t: seconds since the last blow, 0 as long as it stands and when it is long gone. `leg` says where a leg is at a height. True in the one frame in which it touches the water */
  draw(t: number, dt: number, B: Bolts, leg: (l: number, u: number, out: THREE.Vector3) => THREE.Vector3): boolean {
    if (t >= LEGS && this.rain < 0) {
      this.rain = 0;
      this.legs = [0, 1].map((l) => Array.from({ length: 12 }, (_, k) => leg(l, k / 11, new THREE.Vector3())));
    }
    const hit = t >= SPLASH && this.sunk < 0;
    if (hit) {
      this.sunk = 0;
      const q = fallAt(SPLASH, 0, zOf(3));
      this.at = { x: q.x, z: q.z };
      U.sunk.value.set(q.x, q.z);
    } else if (this.sunk >= 0) this.sunk += dt;
    if (this.rain >= 0 && (this.rain += dt) < 2) this.drops(B);
    if (this.sunk >= 0 && this.sunk < 9) this.roll(B);
    else this.wave.visible = false;
    return hit;
  }
  /** what was a leg falls down as rain, the lowest first */
  private drops(B: Bolts) {
    this.legs.forEach((p, l) => {
      for (let i = 0; i < DROPS; i++) {
        const h = (k: number) => hash(i * 7 + l * 991 + k),
          u = h(1) * 11,
          a = p[Math.floor(u)],
          b = p[Math.min(11, Math.floor(u) + 1)],
          f = u % 1,
          s = this.rain - 0.5 * h(2) * h(7) - u * 0.02;
        if (s < 0) continue;
        const an = h(3) * 6.283,
          w = (0.4 + 0.12 * u) * h(4) + s * 1.6 * h(5),
          v = 2 + 18 * s,
          y = a.y + (b.y - a.y) * f - 2 * s - 9 * s * s;
        if (y < 0.05) continue;
        const x = a.x + (b.x - a.x) * f + Math.cos(an) * w,
          z = a.z + (b.z - a.z) * f + Math.sin(an) * w;
        B.quad(x, y, z, x, y + Math.min(2.2, v * 0.13) + 0.25, z, 0.045 + 0.04 * h(6), 0.014, 0.75, 2);
      }
    });
  }
  /** the crown of water where it went in, the wave, and the light */
  private roll(B: Bolts) {
    const s = this.sunk,
      r = 5 + 19 * s,
      { x, z } = this.at;
    U.first.value = smooth((s - 0.05) / 0.75) * (1 - smooth((s - 2.4) / 3));
    // it flattens as it widens, and is a ripple when it comes past the island
    U.wave.value.set(r, 0.25 + 4 * Math.exp(-s * 2.6) + 0.45 * Math.exp(-s * 0.5), 2.2 + s * 0.8, Math.min(1, s * 6) * (1 - smooth((s - 1.3) / 1.1)));
    this.wave.visible = s < 2.4;
    this.wave.position.set(x, SEA, z);
    if (s > 2.2) return;
    for (let i = 0; i < SPRAY; i++) {
      const h = (k: number) => hash(i * 13 + k),
        late = i % 3 ? 0 : 0.28,
        q = s - late - 0.08 * h(1);
      if (q < 0) continue;
      const a = (i / SPRAY) * 6.283 * 7 + h(2) * 0.4,
        out = 4.5 + (3 + 6 * h(3)) * q,
        up = 12 + 13 * h(4) - (late ? 3 : 0),
        y = SEA + up * q - 14 * q * q,
        vy = up - 28 * q;
      if (y < SEA) continue;
      const px = x + Math.cos(a) * out,
        pz = z + Math.sin(a) * out * 0.8,
        k = 0.07;
      B.quad(px, y, pz, px - Math.cos(a) * 6 * k, y - vy * k, pz, 0.3, 0.05, 0.8 * (1 - q / 2), 2);
    }
  }
}
