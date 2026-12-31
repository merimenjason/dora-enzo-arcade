// Lend Me Your Thunder: what lives in the sea of the dark island. Pale bells with long threads drift beside the stepping stones, pulse, and
// light up one after the other as she comes past: a way through the dark that somebody has lit for her.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U } from './thunder-paint.js';
import { bridgeX, clamp, roomOf, zOf, type Game } from './thunder-state.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { attribute, varying, float, vec3, mix, sin, pow, abs, max, smoothstep, positionGeometry, positionLocal, normalView, positionViewDirection, dot, time } = TSL as N;
const EACH = 16,
  MANY = EACH * 2,
  PI = Math.PI,
  fract = (v: number) => v - Math.floor(v),
  some = (i: number, k: number) => fract(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
export class Jellies {
  private mesh: THREE.InstancedMesh;
  /** what each of them throws on the water */ private halo: THREE.InstancedMesh;
  private lit = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 2), 2);
  private glow = new Float32Array(MANY);
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private E = new THREE.Euler();
  constructor(S: THREE.Scene) {
    // a bell with a scalloped hem, and eight ribbons under it
    const bell = new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI * 0.56),
      p: number[] = [],
      n: number[] = [],
      ix: number[] = [];
    const bp = bell.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const a = Math.atan2(bp.getZ(i), bp.getX(i)),
        y = bp.getY(i),
        hem = Math.max(0, 0.25 - y) * 0.3 * Math.cos(a * 8);
      p.push(bp.getX(i) * (1 + hem), y * 0.82 + hem * 0.4, bp.getZ(i) * (1 + hem));
      n.push(bp.getX(i), y, bp.getZ(i));
    }
    ix.push(...Array.from(bell.index!.array));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2,
        l = 1.5 + 0.9 * some(k, 1),
        c = Math.cos(a),
        s = Math.sin(a);
      for (let j = 0; j < 9; j++) {
        const u = j / 9,
          v = (j + 1) / 9,
          b = p.length / 3,
          at = (w: number, e: number) => [c * (0.72 - w * 0.2) - s * e * 0.06 * (1 - w), -0.12 - w * l, s * (0.72 - w * 0.2) + c * e * 0.06 * (1 - w)];
        p.push(...at(u, -1), ...at(u, 1), ...at(v, -1), ...at(v, 1));
        for (let i = 0; i < 4; i++) n.push(c, 0, s);
        ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setIndex(ix);
    this.lit.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aJ', this.lit);
    const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }),
      j: N = attribute('aJ', 'vec2'),
      q: N = positionGeometry,
      // it breathes: the hem draws in and lets go
      beat: N = sin(time.mul(2.1).add(j.y.mul(40))),
      low: N = smoothstep(0.5, -0.3, q.y),
      hang: N = max(q.y.add(0.15).negate(), 0);
    // (the place of each one is in positionLocal already: this only moves it a little)
    m.positionNode = positionLocal.add(
      vec3(
        q.x.mul(beat.mul(low).mul(0.13)).add(sin(hang.mul(2.6).sub(time.mul(2.1)).add(j.y.mul(30))).mul(hang).mul(0.13)),
        beat.mul(-0.06),
        q.z.mul(beat.mul(low).mul(0.13)).add(sin(hang.mul(2.2).sub(time.mul(1.8)).add(j.y.mul(50))).mul(hang).mul(0.13)),
      ).mul(0.7),
    );
    const v: N = varying(j),
      y: N = varying(q.y),
      edge: N = abs(dot(normalView, positionViewDirection)).clamp(0, 1).oneMinus(),
      ribs: N = pow(sin(varying(TSL.atan(q.z, q.x) as N).mul(8)).mul(0.5).add(0.5), 6),
      body: N = smoothstep(-0.16, -0.05, y),
      heart: N = smoothstep(0.35, 0.8, y),
      on: N = v.x.mul(0.85).add(0.3);
    m.colorNode = mix(vec3(0.2, 0.42, 0.62), mix(vec3(0.16, 0.36, 0.62), vec3(0.66, 0.9, 1), pow(edge, 1.6).add(ribs.mul(0.35)).add(heart.mul(0.4)).clamp(0, 1)), body).mul(on).mul(1.25);
    m.opacityNode = mix(float(0.42).mul(smoothstep(-2.3, -0.6, y)), pow(edge, 1.5).mul(0.6).add(ribs.mul(0.2)).add(heart.mul(0.25)).add(0.2), body).mul(U.day.oneMinus());
    this.mesh = new THREE.InstancedMesh(g, m, MANY);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    const f = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
      h: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
      r: N = TSL.length((TSL.uv() as N).sub(0.5)).mul(2) as N,
      w: N = varying(attribute('aJ', 'vec2'));
    f.setAttribute('aJ', this.lit);
    h.colorNode = vec3(0.07, 0.17, 0.28).mul(pow(smoothstep(1, 0, r), 2)).mul(w.x.mul(0.9).add(0.16));
    this.halo = new THREE.InstancedMesh(f, h, MANY);
    this.halo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.halo.frustumCulled = false;
    this.halo.renderOrder = 1;
    this.halo.visible = false;
    S.add(this.mesh, this.halo);
  }
  draw(g: Game, dt: number, now: number) {
    const on = !!g.L.dark && !g.sail && !g.fight && g.state !== 'day';
    this.mesh.visible = this.halo.visible = on;
    if (!on) return;
    for (let i = 0; i < MANY; i++) {
      const r = i < EACH ? 0 : 1,
        k = i % EACH,
        za = zOf(r) - roomOf(g, r).d,
        zb = zOf(r + 1) + roomOf(g, r + 1).d,
        u = (k + 0.5) / EACH,
        side = k % 2 ? 1 : -1,
        z = za + (zb - za) * u + (some(i, 2) - 0.5) * 1.4,
        x = bridgeX(g, r, z) + side * (3.9 + some(i, 3) * 3.4) + Math.sin(now * 0.33 + i) * 0.5,
        d = Math.hypot(x - g.p.x, z - g.p.z),
        size = 0.5 + 0.42 * some(i, 4),
        // near her they shine
        want = clamp((15 - d) / 9, 0, 1);
      this.glow[i] += (want - this.glow[i]) * (1 - Math.exp(-3 * dt));
      this.lit.setXY(i, this.glow[i], some(i, 5));
      const y = -0.62 + 0.55 * this.glow[i] + Math.sin(now * 0.9 + i * 1.7) * 0.16;
      this.mesh.setMatrixAt(i, this.M.compose(new THREE.Vector3(x, y, z), this.Q.setFromEuler(this.E.set(Math.sin(now * 0.7 + i) * 0.16, i, Math.cos(now * 0.6 + i * 2) * 0.16)), new THREE.Vector3(size, size, size)));
      // its light lies on the water
      const wide = 2.4 + 2.2 * this.glow[i];
      this.halo.setMatrixAt(i, this.M.makeScale(wide, 1, wide).setPosition(x, -1.0 + i * 0.002, z));
    }
    this.mesh.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = this.lit.needsUpdate = true;
  }
  warm() {
    if (this.mesh.visible) return;
    for (const q of [this.mesh, this.halo]) {
      q.visible = true;
      for (let i = 0; i < MANY; i++) q.setMatrixAt(i, this.M.makeScale(0.001, 0.001, 0.001).setPosition(0, -30, 0));
      q.instanceMatrix.needsUpdate = true;
    }
  }
}
