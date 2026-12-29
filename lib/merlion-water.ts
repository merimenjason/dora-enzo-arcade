// Merlion on Leave: the water in the air. The jet is one thick glass rope drawn through the engine's drops (so it whips when
// the aim moves): it bends what is behind it, painted strands of water run along it, and with age it tears into them. A second,
// wider skin carries the strands that have come loose. Splashes are painted crowns; spray and mist are instanced crowds.
import * as T from 'three/webgpu';
import { Fn, attribute, cameraPosition, dot, float, max, mix, mx_noise_float, normalView, normalWorld, positionGeometry, positionViewDirection, positionWorld, pow, screenUV, smoothstep, texture, uniform, uv, vec2, vec3, vec4, viewportSharedTexture } from 'three/tsl';
import type { MerlionGame, V3 } from './merlion-game';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const RINGS = 96, SIDES = 16;
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), UP = new T.Vector3(0, 1, 0);

/** the rope of water, and the torn skin round it */
export class Jet {
  mesh = new T.Group(); time = uniform(0); private pos: Float32Array; private nor: Float32Array; private inf: Float32Array; private geo = new T.BufferGeometry(); private pts: T.Vector3[] = []; private rad: number[] = []; private mats: T.Material[] = [];
  constructor(flow: T.Texture) {
    const n = RINGS * (SIDES + 1); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); this.inf = new Float32Array(n * 3); const idx: number[] = [];
    for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    for (const [k, a, s] of [['position', this.pos, 3], ['normal', this.nor, 3], ['inf', this.inf, 3]] as [string, Float32Array, number][]) { const q = new T.BufferAttribute(a, s); q.setUsage(T.DynamicDrawUsage); this.geo.setAttribute(k, q); } this.geo.setIndex(idx);
    // inf: metres along the rope (rides with the water), angle, how old the water is 0..1
    const f: N = attribute('inf', 'vec3'), time: N = this.time, along: N = f.x, ang: N = f.y, age: N = f.z, c = vec2(ang.cos(), ang.sin()), n1: N = mx_noise_float(vec3(c.mul(1.5), along.mul(0.34).sub(time.mul(26 * 0.34)))), n2: N = mx_noise_float(vec3(c.mul(3.4), along.mul(0.8).sub(time.mul(40 * 0.8))));
    const strands = (len: number, twist: number, speed: number, off: number): N => (texture(flow, vec2(along.mul(len).sub(time.mul(speed * len)).add(off), ang.div(Math.PI).add(along.mul(twist)).add(off * 1.7))) as N).r, fres: N = pow(float(1).sub(dot(normalView, positionViewDirection).abs()), 1.7);
    { const m = new T.MeshPhysicalNodeMaterial({ transparent: true, roughness: 0.05, metalness: 0, side: T.FrontSide }); m.positionNode = (positionGeometry as N).add((attribute('normal', 'vec3') as N).mul(n1.mul(0.3).add(n2.mul(0.14)).mul(age.mul(1.5).add(0.3))));
      const s1 = strands(0.055, 0.035, 26, 0), s2 = strands(0.085, -0.02, 34, 0.37), L: N = max(s1, s2.mul(0.75)).toVar(), foam: N = smoothstep(0.42, 0.95, L.add(n2.mul(0.25)).add(age.mul(0.22))), bent: N = viewportSharedTexture((screenUV as N).add((normalView as N).xy.mul(vec2(0.045, -0.045))).add(vec2(L.sub(0.3), n2).mul(0.012)));
      const glass: N = bent.rgb.mul(vec3(0.6, 0.86, 0.9)).add(vec3(0.03, 0.1, 0.115)), body: N = mix(glass, vec3(0.8, 0.93, 0.96), fres.mul(0.55).add(L.mul(0.3)).clamp(0, 0.8)); m.colorNode = vec4(0, 0, 0, 1); m.roughnessNode = float(0.05); m.envMapIntensity = 0.6;
      m.emissiveNode = mix(body, vec3(1.15, 1.13, 1.06), foam.mul(0.9)).add(vec3(1.1, 0.92, 0.62).mul(smoothstep(0.72, 1, L)).mul(0.5)); m.opacityNode = smoothstep(age.mul(1.25).sub(0.62), age.mul(1.25).sub(0.18), L.add(fres.mul(0.2)).add(n1.mul(0.3)).add(0.16)); const q = new T.Mesh(this.geo, m); q.castShadow = true; q.renderOrder = 5; this.mesh.add(q); this.mats.push(m); }
    { const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }); m.positionNode = (positionGeometry as N).add((attribute('normal', 'vec3') as N).mul(age.mul(0.95).add(0.1).add(n1.mul(0.55).add(n2.mul(0.3)).mul(age.add(0.25))))); const L = strands(0.07, 0.06, 30, 0.61); m.colorNode = mix(vec3(0.72, 0.9, 0.94), vec3(1.2, 1.16, 1.06), L); m.opacityNode = smoothstep(0.3, 0.8, L).mul(age.mul(1.1).add(0.12).min(0.9)); const q = new T.Mesh(this.geo, m); q.renderOrder = 6; this.mesh.add(q); this.mats.push(m); }
    this.mesh.traverse((o) => { o.frustumCulled = false; }); this.mesh.visible = false;
  }
  /** the points from the mouth to where the water lands; false if there is no rope */
  update(g: MerlionGame, mouth: V3, lag: number, gone: T.Vector3 | null) {
    const S = g.slugs, P = this.pts, R = this.rad; P.length = 0; R.length = 0;
    // one rope: the newest run of drops that left one after another. The rope starts at the mouth while it is spouting
    if (g.m.spout > 0) { P.push(new T.Vector3(...mouth)); R.push(0.74); }
    let last = -1; for (let i = S.length - 1; i >= 0; i--) { const s = S[i]; if (last >= 0 && last - s.seq !== 1) { if (last - s.seq > 1 && last - s.seq < 4) { /* one drop lost to a toy: the rope goes on */ } else break; } last = s.seq; if (g.m.spout > 0 && s.age < 1) continue; P.push(new T.Vector3(s.x + s.vx * lag, s.y + s.vy * lag, s.z + s.vz * lag)); R.push(0.8 + Math.min(1, s.age / 34) * 0.7); }
    if (gone && P.length > 1 && g.m.spout > 0 && P[P.length - 1].distanceTo(gone) < 4.5) { P.push(gone.clone()); R.push(R[R.length - 1] * 1.25); }
    if (P.length < 3) { this.mesh.visible = false; return; } this.mesh.visible = true; const n = P.length - 1;
    for (let i = 0; i < RINGS; i++) {
      const u = (i / (RINGS - 1)) * n, k = Math.min(n - 1, Math.floor(u)), f = u - k, p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(n, k + 2)], f2 = f * f, f3 = f2 * f;
      const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f2 + (3 * b - a - 3 * c + d) * f3), dr = (a: number, b: number, c: number, d: number) => 0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * f + 3 * (3 * b - a - 3 * c + d) * f2);
      A.set(cr(p0.x, p1.x, p2.x, p3.x), cr(p0.y, p1.y, p2.y, p3.y), cr(p0.z, p1.z, p2.z, p3.z)); B.set(dr(p0.x, p1.x, p2.x, p3.x), dr(p0.y, p1.y, p2.y, p3.y), dr(p0.z, p1.z, p2.z, p3.z)).normalize(); C.crossVectors(B, UP); if (C.lengthSq() < 1e-4) C.set(1, 0, 0); C.normalize(); const D = new T.Vector3().crossVectors(C, B), tail = g.m.spout > 0 ? 1 : Math.min(1, i / 8), rad = (R[k] + (R[Math.min(n, k + 1)] - R[k]) * f) * tail * (i === RINGS - 1 ? 0.15 : 1);
      for (let j = 0; j <= SIDES; j++) { const a = (j / SIDES) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), q = i * (SIDES + 1) + j, nx = C.x * ca + D.x * sa, ny = C.y * ca + D.y * sa, nz = C.z * ca + D.z * sa; this.pos.set([A.x + nx * rad, A.y + ny * rad, A.z + nz * rad], q * 3); this.nor.set([nx, ny, nz], q * 3); this.inf.set([u * 1.5, a, u / 34], q * 3); }
    }
    for (const k of ['position', 'normal', 'inf']) this.geo.attributes[k].needsUpdate = true;
  }
  dispose() { this.geo.dispose(); for (const m of this.mats) m.dispose(); }
}

/** a crowd of short-lived things: place and size, colour and fade */
export class Specks {
  mesh: T.Mesh; private d: Float32Array; private buf: T.InstancedInterleavedBuffer; private geo = new T.InstancedBufferGeometry(); private p: Float32Array; private at = 0; private live = 0;
  constructor(private max: number, private kind: 'drop' | 'mist' | 'bit', tex: T.Texture | null = null) {
    const src = kind === 'drop' ? new T.IcosahedronGeometry(1, 1) : kind === 'bit' ? new T.BoxGeometry(1, 1, 0.15) : new T.PlaneGeometry(1, 1); this.geo.index = src.index; for (const k of ['position', 'normal', 'uv']) this.geo.setAttribute(k, src.attributes[k]);
    this.d = new Float32Array(max * 11); this.p = new Float32Array(max * 16); this.buf = new T.InstancedInterleavedBuffer(this.d, 11, 1); this.buf.setUsage(T.DynamicDrawUsage); this.geo.setAttribute('ia', new T.InterleavedBufferAttribute(this.buf, 4, 0)); this.geo.setAttribute('ib', new T.InterleavedBufferAttribute(this.buf, 4, 4)); this.geo.setAttribute('ic', new T.InterleavedBufferAttribute(this.buf, 3, 8)); this.geo.instanceCount = 0;
    const ia: N = attribute('ia', 'vec4'), ib: N = attribute('ib', 'vec4'), ic: N = attribute('ic', 'vec3'); let m: T.NodeMaterial;
    if (kind === 'mist') {
      const q = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), right: N = uniform(new T.Vector3(1, 0, 0)), up: N = uniform(new T.Vector3(0, 1, 0)); this.right = right; this.up = up; const g: N = positionGeometry, ca = ib.w.cos(), sa = ib.w.sin(), x = g.x.mul(ca).sub(g.y.mul(sa)), y = g.x.mul(sa).add(g.y.mul(ca));
      q.positionNode = ia.xyz.add(right.mul(x.mul(ia.w))).add(up.mul(y.mul(ia.w))); const r: N = (uv() as N).sub(0.5).length().mul(2), n: N = mx_noise_float(vec3((uv() as N).mul(3.2), ib.w)); q.colorNode = ic; q.opacityNode = smoothstep(0.1, 1, r.add(n.mul(0.35))).oneMinus().mul(ib.x); m = q; void tex;
    } else {
      const q = new T.MeshStandardNodeMaterial({ roughness: kind === 'drop' ? 0.08 : 0.6 }), dir: N = ib.xyz, g: N = positionGeometry;
      // drops are pulled long along the way they fly
      q.positionNode = Fn(() => { const v = dir.length(), u = dir.div(v.max(0.001)), k = g.dot(u); return kind === 'drop' ? ia.xyz.add(g.mul(ia.w)).add(u.mul(k).mul(ia.w).mul(v.mul(0.055).min(2.4))) : ia.xyz.add(vec3(g.x.mul(ib.w.cos()), g.y.mul(ib.w.mul(1.3).cos()).add(g.x.mul(ib.w.sin()).mul(0.5)), g.z.add(g.y.mul(ib.w.sin()))).mul(ia.w)); })();
      q.colorNode = ic; if (kind === 'drop') q.emissiveNode = ic.mul(0.42); m = q;
    }
    this.mesh = new T.Mesh(this.geo, m); this.mesh.frustumCulled = false; if (kind === 'mist') this.mesh.renderOrder = 6; if (kind === 'bit') this.mesh.castShadow = true;
  }
  right: N = null; up: N = null;
  /** place, speed, size, life in seconds, colour, pull down, growth, floor */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, c: number, grav = 24, grow = 0, floor = -1, alpha = 1) { const o = this.at * 16, p = this.p; this.at = (this.at + 1) % this.max; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz; p[o + 6] = size; p[o + 7] = life; p[o + 8] = life; p[o + 9] = c; p[o + 10] = grav; p[o + 11] = grow; p[o + 12] = floor; p[o + 13] = Math.random() * 6.28; p[o + 14] = alpha; }
  update(dt: number) {
    const p = this.p, d = this.d; let n = 0;
    for (let i = 0; i < this.max; i++) {
      const o = i * 16; if (p[o + 7] <= 0) continue; p[o + 7] -= dt; if (p[o + 7] <= 0) continue; p[o + 4] -= p[o + 10] * dt; p[o] += p[o + 3] * dt; p[o + 1] += p[o + 4] * dt; p[o + 2] += p[o + 5] * dt; const k = p[o + 7] / p[o + 8];
      if (p[o + 1] < p[o + 12]) { if (this.kind === 'drop') { p[o + 7] = 0; continue; } p[o + 1] = p[o + 12]; p[o + 4] *= -0.2; p[o + 3] *= 0.9; p[o + 5] *= 0.9; }
      if (this.kind === 'mist') { const f = 1 - dt * 1.6; p[o + 3] *= f; p[o + 4] *= f; p[o + 5] *= f; } const q = n * 11, c = p[o + 9]; d[q] = p[o]; d[q + 1] = p[o + 1]; d[q + 2] = p[o + 2]; d[q + 3] = this.kind === 'mist' ? p[o + 6] + p[o + 11] * (1 - k) : p[o + 6] * Math.min(1, k * 3);
      if (this.kind === 'mist') { d[q + 4] = Math.min(1, k * 1.6) * Math.min(1, (1 - k) * 8) * p[o + 14]; d[q + 7] = p[o + 13]; } else { d[q + 4] = p[o + 3]; d[q + 5] = p[o + 4]; d[q + 6] = p[o + 5]; d[q + 7] = p[o + 13] + (p[o + 8] - p[o + 7]) * 9; }
      COL.setHex(c); d[q + 8] = COL.r; d[q + 9] = COL.g; d[q + 10] = COL.b; n++;
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; this.buf.needsUpdate = true; this.live = n;
  }
  get count() { return this.live; } dispose() { this.geo.dispose(); (this.mesh.material as T.Material).dispose(); }
}
/** painted splash crowns: eight stages of one splash, always facing the lens, standing on the ground */
export class Splash {
  mesh: T.Mesh; right: N = uniform(new T.Vector3(1, 0, 0)); up: N = uniform(new T.Vector3(0, 1, 0)); back: N = uniform(new T.Vector3(0, 0, 1)); private d: Float32Array; private p: Float32Array; private buf: T.InstancedInterleavedBuffer; private geo = new T.InstancedBufferGeometry(); private at = 0;
  constructor(tex: T.Texture, private max = 220) {
    const q = new T.PlaneGeometry(1, 1); this.geo.index = q.index; for (const k of ['position', 'uv']) this.geo.setAttribute(k, q.attributes[k]); this.d = new Float32Array(max * 8); this.p = new Float32Array(max * 9); this.buf = new T.InstancedInterleavedBuffer(this.d, 8, 1); this.buf.setUsage(T.DynamicDrawUsage); this.geo.setAttribute('sa', new T.InterleavedBufferAttribute(this.buf, 4, 0)); this.geo.setAttribute('sb', new T.InterleavedBufferAttribute(this.buf, 4, 4)); this.geo.instanceCount = 0;
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), a: N = attribute('sa', 'vec4'), b: N = attribute('sb', 'vec4'), g: N = positionGeometry, u: N = uv(), F: N = (b.x as N).floor(), k: N = (b.x as N).fract(), at = (f: N): N => { const w: N = f.min(7), x: N = mix(u.x, float(1).sub(u.x), b.z); return (texture(tex, vec2(x.mul(0.97).add(0.015).add(w.mod(4)).div(4), u.y.mul(0.97).add(0.015).add(float(1).sub(w.div(4).floor())).div(2))) as N).r; };
    // one stage melts into the next
    const L: N = mix(at(F), at(F.add(1)), smoothstep(0.35, 1, k)).toVar(); m.positionNode = a.xyz.add((this.right as N).mul(g.x.mul(a.w))).add((this.up as N).mul(g.y.add(0.32).mul(a.w).mul(b.w))).add((this.back as N).mul(a.w.mul(0.3))); m.colorNode = mix(vec3(0.66, 0.84, 0.88), vec3(1.35, 1.27, 1.12), L); m.opacityNode = smoothstep(0.03, 0.55, L).mul(b.y);
    this.mesh = new T.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  /** place, width, life in seconds, first and last stage, how tall for its width */
  add(x: number, y: number, z: number, size: number, life: number, from = 0, to = 7, tall = 1, alpha = 0.95) { const o = this.at * 9; this.at = (this.at + 1) % this.max; this.p.set([x, y, z, size, life, life, from + (to - from) * 0.001, tall, alpha], o); this.span[o / 9] = to - from; this.flip[o / 9] = Math.random() < 0.5 ? 1 : 0; }
  private span = new Float32Array(400); private flip = new Float32Array(400);
  update(dt: number, cam: T.Camera) { const { p, d } = this; let n = 0; for (let i = 0; i < this.max; i++) { const o = i * 9; if (p[o + 4] <= 0) continue; p[o + 4] -= dt; if (p[o + 4] <= 0) continue; const k = 1 - p[o + 4] / p[o + 5]; d.set([p[o], p[o + 1], p[o + 2], p[o + 3] * (0.72 + 0.28 * Math.min(1, k * 3)), p[o + 6] + this.span[i] * k, p[o + 8] * Math.min(1, (1 - k) * 4), this.flip[i], p[o + 7]], n++ * 8); } this.geo.instanceCount = n; this.mesh.visible = n > 0; this.buf.needsUpdate = true; this.right.value.setFromMatrixColumn(cam.matrixWorld, 0); this.up.value.setFromMatrixColumn(cam.matrixWorld, 1); this.back.value.setFromMatrixColumn(cam.matrixWorld, 2); }
  dispose() { this.geo.dispose(); (this.mesh.material as T.Material).dispose(); }
}
const COL = new T.Color(); void normalWorld; void positionWorld; void cameraPosition;
