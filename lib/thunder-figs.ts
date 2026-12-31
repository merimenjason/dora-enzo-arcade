// Lend Me Your Thunder: how the five beasts move. Every one is a sculpted skin over a tree of joints; what is done here is turn joints, and
// place the few that the rules place (strings, coils, spouts). The bolt climbs from joint to joint too, and stays in them as light.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { boneLight, edgeOf, iceOf, model, paint, rowsOf, scaled, skinned, veins, type Lit, type Model } from './thunder-model.js';
import { BELL, CLOUDS, COILS, EEL, ELK, HERON, Rig, SPOUT, STORM, climbOf, step, type Row } from './thunder-rig.js';
import { U, clearOf } from './thunder-land.js';
import { TIPS, rim } from './thunder-beasts.js';
import { zOf, type Beast, type Game } from './thunder-state.js';
import { fallAt, GONE, LEGS } from './thunder-fall.js';
import { Puffs, Tubes, ropeMaterial, spoutMaterial } from './thunder-wet.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** the neck of the Eel and its body: two joints of it are never further apart */
const LINK = 2.1;
const { uniform, attribute, varying, mix, float, max, vec2, vec3, abs, acos, atan, cross, length, normalize, smoothstep, dot, positionGeometry, positionLocal, normalLocal, mx_noise_float, mx_fractal_noise_float, normalWorld, sin, time } = TSL as N,
  clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
  smooth = (u: number) => {
    u = clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  },
  ek = (r: number, dt: number) => 1 - Math.exp(-r * dt),
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ROWS: Record<Beast['kind'], Row[]> = { elk: ELK, bell: BELL, heron: HERON, eel: EEL, storm: STORM },
  /** how large each sculpt is in the world */ SIZE = { elk: 12.2, heron: 12.2, bell: 8.6, eel: 3.4, storm: 6.4 },
  /** an arch of the eel's back that breaks out: so many pieces */ ARCH = 7,
  ARCHES = 12,
  /** the storm that sits on a beast: how high, how wide */ CROWN: Partial<Record<Beast['kind'], [number, number]>> = { elk: [18.6, 9.5], bell: [21.5, 8], heron: [20, 9] };
/** 1 when the beast of this island has its eyes open */
const WAKE = uniform(0),
  /** how far the Bell lifts its frills: it does that when somebody comes near */ FRILL = uniform(0),
  /** which way the great eye looks, in its own space, and how wide its pupil is */ IRIS = uniform(new THREE.Vector3(0, 0, 1)),
  PUPIL = uniform(0.2);
/** stone and ice at night, with whatever light stands in its bones; by day the ice has gone, and moss and flowers grow where it lay */
export function stone(m: Model, lit: N, glow: N) {
  const mat: N = new THREE.MeshStandardNodeMaterial(),
    raw: N = paint(m).toVar(),
    p: N = positionGeometry,
    // between the Heron's toes the painter left white: that is skin, not ice
    ice: N = (m.name === 'heron' ? iceOf(raw).mul(smoothstep(-0.36, -0.26, p.y)) : iceOf(raw)).toVar(),
    lum: N = dot(raw, vec3(0.3, 0.59, 0.11)),
    crag: N = mx_fractal_noise_float(p.mul(vec3(7, 10, 7)), 3, 2.1, 0.5, 1),
    wet: N = smoothstep(0.1, 0.5, mx_noise_float(p.mul(5).add(4))),
    deep: N = mx_noise_float(p.mul(3.1).add(9)).mul(0.5).add(0.5),
    // night: black basalt, and ice that is blue where it is thick
    basalt: N = (m.name === 'heron' ? mix(raw, vec3(0.03, 0.036, 0.045), smoothstep(-0.26, -0.36, p.y).mul(iceOf(raw))) : raw).mul(vec3(0.62, 0.68, 0.82)).mul(crag.mul(0.5).add(0.95)),
    glacier: N = mix(vec3(0.1, 0.27, 0.42), vec3(0.62, 0.8, 0.9), smoothstep(0.25, 0.75, lum.add(crag.mul(0.22)))),
    // day: warm brown rock, moss, and small flowers in it
    warm: N = (m.name === 'elk' ? vec3(0.2, 0.135, 0.085) : vec3(0.4, 0.29, 0.19)).mul(lum.mul(9).clamp(0.55, 1.5)).mul(crag.mul(0.5).add(1)),
    moss: N = mix(vec3(0.09, 0.2, 0.035), vec3(0.3, 0.42, 0.08), smoothstep(0.2, 0.8, lum.add(crag.mul(0.4)))),
    bloom: N = smoothstep(0.52, 0.6, mx_noise_float(p.mul(38))),
    petal: N = mix(vec3(0.95, 0.9, 0.78), vec3(0.62, 0.5, 0.9), smoothstep(-0.1, 0.1, mx_noise_float(p.mul(9).add(20)))),
    green: N = mix(moss, petal, bloom.mul(0.9)),
    D: N = U.day,
    // whatever has looked at the sky for so long is green on top
    top: N = m.name === 'elk' || m.name === 'storm' ? float(0) : smoothstep(0.35, 0.75, normalWorld.y.add(crag.mul(0.5))),
    // it melts from above
    bare: N = smoothstep(0.0, 1.0, D.mul(1.8).sub(deep.mul(0.8))),
    line: N = veins(6),
    L: N = lit.max(glow.mul(0.12)).toVar(),
    // (the skin between the Heron's toes is a thin sheet that is all edge)
    edge: N = m.name === 'heron' ? edgeOf(2.4).mul(smoothstep(-0.34, -0.26, p.y).mul(0.85).add(0.15)) : edgeOf(2.4);
  mat.colorNode = mix(mix(basalt, mix(warm, green, top), D), mix(glacier, green, bare), ice);
  mat.roughnessNode = mix(mix(mix(0.62, 0.3, wet), 0.9, D), mix(0.22, 0.95, bare), ice);
  const pulse: N = sin(time.mul(2.2).add(p.y.mul(6))).mul(0.12).add(0.95),
    hot: N = mix(U.hot, vec3(1), 0.35);
  mat.emissiveNode = basalt
    .mul(0.16)
    // the cold rim of the night, and of a sky that lights up behind it
    .add(edge.mul(vec3(0.1, 0.14, 0.2)).mul(U.sky.mul(2.2).add(U.rift.mul(2.4)).add(1)))
    // a glacier has light of its own in the dark
    .add(glacier.mul(ice).mul(edge.mul(0.25).add(0.13)))
    .mul(D.oneMinus())
    // a bolt in it: the ice burns from within, and thin lines run through the stone
    .add(hot.mul(ice).mul(L).mul(deep.mul(0.9).add(0.35)).mul(pulse))
    .add(U.hot.mul(line).mul(ice.oneMinus()).mul(L).mul(1.5).mul(pulse))
    .add(mat.colorNode.mul(D).mul(0.12));
  if (m.name === 'elk') {
    // its eyes: shut while it sleeps, and pale as the ice when it has woken
    const side: N = smoothstep(0.045, 0.06, abs(p.x)),
      at = (w: number, h: number): N => length(vec2(p.z.sub(0.7).div(w), p.y.sub(0.449).div(h))),
      eye: N = smoothstep(1, 0.6, at(0.034, 0.021)).mul(side),
      // by day they are large and brown, with a pale rim and a light in them
      big: N = smoothstep(1, 0.88, at(0.046, 0.036)).mul(side).mul(D),
      iris: N = smoothstep(1, 0.86, at(0.036, 0.03)),
      spark: N = smoothstep(1, 0.6, length(vec2(p.z.sub(0.709).div(0.011), p.y.sub(0.46).div(0.009)))),
      brown: N = mix(vec3(0.62, 0.5, 0.36), mix(vec3(0.05, 0.022, 0.01), vec3(1), spark), iris),
      // its face is lighter than its coat, lightest at the nose, and the sun off the sand reaches it from below
      face: N = smoothstep(0.52, 0.66, p.z).mul(smoothstep(0.62, 0.5, p.y)).mul(ice.oneMinus()).mul(D),
      nose: N = smoothstep(0.74, 0.86, p.z);
    mat.colorNode = mix(mix(mat.colorNode, mix(vec3(0.3, 0.2, 0.125), vec3(0.5, 0.37, 0.26), nose).mul(crag.mul(0.25).add(1)), face), brown, big);
    mat.emissiveNode = mat.emissiveNode
      .add(vec3(0.75, 0.95, 1.1).mul(eye).mul(WAKE).mul(1.2).mul(D.oneMinus()))
      .add(mat.colorNode.mul(max(face.mul(0.4), big.mul(0.55))))
      // legs and hooves keep a cold edge, or it would float in the dark
      .add(edge.mul(vec3(0.13, 0.19, 0.27)).mul(smoothstep(0.0, -0.5, p.y)).mul(D.oneMinus()));
  }
  if (m.name === 'bell') {
    // it swims in the air: the rim goes in and out. Its eyes, one on every side, are the brightest thing on it
    const w: N = smoothstep(0.0, -0.75, p.y),
      beat: N = sin(time.mul(1.6).add(p.y.mul(2.6)));
    mat.positionNode = positionLocal.add(normalLocal.mul(w).mul(beat.mul(0.55).add(sin(time.mul(2.7).add(p.x.mul(5)).add(p.z.mul(4))).mul(0.12)).add(FRILL.mul(0.8)))).add(vec3(0, w.mul(w).mul(FRILL).mul(beat.mul(0.4).add(1.5)), 0));
    const eye: N = smoothstep(0.32, 0.5, lum).mul(smoothstep(-0.29, -0.24, p.y)).mul(smoothstep(-0.1, -0.15, p.y));
    // by day the white of them is cream, and the lids and the cheeks are lighter than the rest
    const face: N = smoothstep(0.24, 0.1, abs(p.y.add(0.17))).mul(ice.oneMinus()).mul(D);
    mat.colorNode = mix(mix(mat.colorNode, vec3(0.62, 0.47, 0.32).mul(crag.mul(0.2).add(1)), face.mul(0.75)), vec3(0.95, 0.88, 0.72), eye.mul(D));
    mat.emissiveNode = mat.emissiveNode.add(mix(vec3(0.75, 0.95, 1.1), vec3(0.42, 0.38, 0.3), D).mul(eye).mul(WAKE).mul(1.1));
  }
  if (m.name === 'eel' || m.name === 'heron') {
    // the eyes were painted amber
    // (the Heron's legs too: only its head counts)
    const eye: N = smoothstep(0.04, 0.12, raw.r.sub(raw.b)).mul(smoothstep(0.1, 0.2, raw.r)).mul(m.name === 'heron' ? smoothstep(0.66, 0.7, p.y) : float(1));
    mat.emissiveNode = mat.emissiveNode.add(mix(vec3(1.1, 0.95, 0.6), vec3(0.95, 0.62, 0.14), D).mul(eye).mul(WAKE).mul(1.3));
    if (m.name === 'heron') mat.emissiveNode = mat.emissiveNode.add(edge.mul(vec3(0.16, 0.22, 0.3)).mul(smoothstep(0.0, -0.3, p.y)).mul(D.oneMinus()));
  }
  if (m.name === 'storm') {
    // a living eye in the stone: ice blue, deep, and its pupil finds her
    const on: N = ice.mul(smoothstep(0.86, 0.8, length(p))).toVar(),
      n: N = normalize(p),
      d: N = normalize(IRIS),
      a: N = acos(dot(n, d).clamp(-1, 1)),
      side: N = normalize(cross(d, vec3(0, 1, 0))),
      high: N = cross(side, d),
      around: N = atan(dot(n, high), dot(n, side)),
      fibre: N = mx_noise_float(vec3(around.mul(7), a.mul(3), 2)).mul(0.5).add(mx_noise_float(vec3(around.mul(19), a.mul(9), 5)).mul(0.4)),
      wide: N = PUPIL,
      pupil: N = smoothstep(wide.add(0.02), wide.sub(0.02), length(vec2(dot(n, side).mul(1.5), dot(n, high)))).mul(smoothstep(1.2, 1, a)),
      iris: N = smoothstep(0.56, 0.52, a),
      rim: N = smoothstep(0.42, 0.55, a),
      blue: N = mix(vec3(0.42, 0.9, 1.05), vec3(0.03, 0.2, 0.46), smoothstep(0.1, 0.5, a.add(fibre.mul(0.28)))).mul(rim.mul(-0.85).add(1)),
      white: N = mix(vec3(0.34, 0.45, 0.55), vec3(0.1, 0.16, 0.24), smoothstep(0.5, 1.3, a)).mul(veins(4).mul(-0.35).add(1)),
      spark: N = smoothstep(0.1, 0.06, length(vec2(dot(n, side).add(0.13), dot(n, high).sub(0.17)))).mul(smoothstep(1, 0.8, a)),
      eye: N = mix(mix(white, blue, iris), vec3(0.002, 0.003, 0.006), pupil).add(spark.mul(0.9));
    mat.colorNode = mix(mat.colorNode, eye, on);
    mat.roughnessNode = mix(mat.roughnessNode, 0.08, on);
    mat.emissiveNode = mix(mat.emissiveNode, eye.mul(0.8).add(mix(U.hot, vec3(1), 0.4).mul(L).mul(pupil.oneMinus()).mul(0.55)), on);
  }
  clearOf(mat);
  return mat as THREE.Material;
}
export class Figure {
  rig: Rig;
  kind: Beast['kind'];
  /** glad of the light: seconds since it began to shake, sway, spread its wings or yawn, 0 without */ joy = 0;
  /** the Eel among its friends holds its neck up out of the grass: 0 or 1 */ proud = 0;
  /** the whole of it is lit: 0 to 1 when a bolt is in it, more when it burns from end to end */ glow = uniform(0);
  root = new THREE.Group();
  /** while a bolt climbs, it cannot move */ stiff = 0;
  /** a small one far off carries no storm of its own */ bare = false;
  private built = false;
  /** it has its sculpted body */ get whole() {
    return this.built;
  }
  /** another one takes its place */
  gone() {
    this.root.removeFromParent();
    this.root.traverse((o) => o !== this.coils && !(o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.Mesh).geometry?.dispose());
  }
  private t = 0;
  private lean = V();
  private head = 0;
  /** the eel: which way its body lies, -1 to 1. On its way over it is under water */ private trail = 1;
  /** rearing, upside down, in the air: how far */ private wild = 0;
  private neck = 0;
  private humps: { x: number; z: number; r: number; t: number }[] = [];
  private stand = 'L';
  private v = V();
  /** what light stands in the bones: it comes with the bolt and some of it stays */ private lit: Lit = { v: [], node: null };
  private keep: number[] = [];
  private names: string[] = [];
  /** the same for the parts that are no bones: coils, ropes, spouts, clouds */ private part = new Map<string, { v: number; keep: number }>();
  private coils: THREE.InstancedMesh | null = null;
  private coilLit: THREE.InstancedBufferAttribute | null = null;
  private tubes: Tubes | null = null;
  private puffs: Puffs | null = null;
  private torn = 0;
  /** she, when nothing may stand over her: her place, and whether that is so */ private keepOff = { x: 0, z: 0, on: false };
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private E = new THREE.Euler(0, 0, 0, 'YXZ');
  constructor(
    S: THREE.Scene,
    kind: Beast['kind'],
  ) {
    S.add(this.root);
    this.rig = new Rig([]);
    this.kind = kind;
    this.make(kind);
  }
  make(kind: Beast['kind']) {
    this.root.traverse((o) => (o as THREE.Mesh).geometry && !(o as THREE.SkinnedMesh).isSkinnedMesh && o !== this.coils && (o as THREE.Mesh).geometry.dispose());
    this.root.clear();
    this.kind = kind;
    this.lit = { v: [], node: null };
    this.names = [];
    this.keep = [];
    this.part.clear();
    this.humps = [];
    this.coils = this.tubes = this.puffs = null;
    this.lean.set(0, 0, 0);
    this.head = this.neck = this.wild = this.torn = 0;
    this.rig = new Rig(ROWS[kind]);
    this.root.add(this.rig.root);
    const m = model(kind),
      coil = kind === 'eel' ? model('coil') : null;
    // it has not come yet: its joints are there, and its body follows
    this.built = !!m && coil !== undefined;
    if (!this.built) return;
    const k = SIZE[kind];
    let to = scaled(k),
      name: ((b: string) => string) | undefined;
    if (kind === 'elk' || kind === 'heron') {
      this.root.remove(this.rig.root);
      this.rig = new Rig(rowsOf(m!, k));
      this.root.add(this.rig.root);
    } else {
      const main = { bell: 'dome', eel: 'head', storm: 'eye' }[kind],
        rows = ROWS[kind].map((r): Row => {
          // jaw and lids hang where the sculpt has them
          const b = m!.bones.find((q) => q.name === r[0] && q.name !== main);
          return b ? [r[0], main, b.at.x * k, b.at.y * k, b.at.z * k] : r;
        });
      this.root.remove(this.rig.root);
      this.rig = new Rig(rows);
      this.root.add(this.rig.root);
      const o = this.rig.base[main];
      to = new THREE.Matrix4().makeScale(k, k, k).setPosition(o.x, o.y, o.z);
      name = (b) => (this.rig.base[b] && b !== 'root' ? b : main);
    }
    this.lit = boneLight();
    const q = skinned(m!, this.rig, stone(m!, this.lit.node, this.glow), to, name);
    this.names = q.skeleton.bones.map((b) => b.name);
    this.keep = this.names.map(() => 0);
    if (kind === 'eel') {
      const g = coil!.geo.clone(),
        n = COILS + ARCH * ARCHES,
        l = (this.coilLit = new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
      l.setUsage(THREE.DynamicDrawUsage);
      g.deleteAttribute('skinIndex');
      g.deleteAttribute('skinWeight');
      g.setAttribute('aL', l);
      const c = (this.coils = new THREE.InstancedMesh(g, stone(coil!, varying(attribute('aL', 'float')), this.glow), n));
      c.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      c.frustumCulled = false;
      c.castShadow = true;
      this.root.add(c);
      this.humps = Array.from({ length: ARCHES }, () => ({ x: 0, z: 0, r: 0, t: 9 }));
    }
    if (kind === 'bell' || kind === 'storm') {
      this.tubes = kind === 'bell' ? new Tubes(3, 54, 9, ropeMaterial()) : new Tubes(4, 26, 18, spoutMaterial());
      this.tubes.mesh.castShadow = kind === 'bell';
      this.tubes.mesh.renderOrder = 2;
      this.root.add(this.tubes.mesh);
    }
    if (kind === 'storm' || CROWN[kind]) {
      this.puffs = new Puffs(48);
      this.root.add(this.puffs.mesh);
    }
  }
  /** the bolt has come to this joint */
  strike(spot: number, i: number) {
    const l = climbOf(this.kind, spot, this.stand),
      on = [l[Math.min(i, l.length - 1)]];
    // the head has two antlers, and the bolt goes up both
    if (this.kind === 'elk' && i > 6) on.push(climbOf('elk', 1 - spot)[Math.min(i, l.length - 1)]);
    if (this.kind === 'heron' && i > 4) on.push('wing1L', 'wing1R', 'wing2L', 'wing2R', 'crest');
    if (this.kind === 'bell') on.push('dome', `rope${spot}`);
    if (this.kind === 'eel') on.push(on[0] === 'head' ? 'jaw' : `coil${Number(on[0].slice(4)) + 1}`);
    if (this.kind === 'storm') on.push(...(on[0] === 'eye' ? ['lidT', 'lidB'] : on[0].startsWith('spout') ? [`pipe${spot}`] : [on[0].replace(/\d+/, (n) => String((Number(n) + 1) % CLOUDS))]));
    this.names.forEach((n, k) => {
      if (on.includes(n)) this.lit.v[k] = 1;
    });
    for (const n of on) if (!this.names.includes(n)) this.part.set(n, { v: 1, keep: 1 });
  }
  private lightOf(n: string) {
    return this.part.get(n)?.v ?? 0;
  }
  /** what has come in fades to what stays, and all that has stayed burns when it falls */
  private burn(b: Beast, dt: number, reset: boolean) {
    const v = this.lit.v,
      stay = (b.st === 'fall' || b.st === 'down' ? 0.9 : 0.34) * (1 - U.day.value) * (b.st === 'fall' && this.kind === 'storm' ? fallAt(b.t, 0, 0).lit : 1),
      to = (now: number, keep: number) => now + (keep * stay - now) * ek(now > keep * stay ? 1.6 : 3, dt);
    this.names.forEach((_, i) => {
      if (reset) v[i] = this.keep[i] = 0;
      if (v[i] > 0.9) this.keep[i] = 1;
      if (this.stiff <= 0) v[i] = to(v[i], this.keep[i]);
    });
    if (reset) this.part.clear();
    if (this.stiff <= 0) for (const p of this.part.values()) p.v = to(p.v, p.keep);
  }
  /** where the bolt goes on its way to the top */
  climb(spot: number, i: number, out: THREE.Vector3) {
    const l = climbOf(this.kind, spot, this.stand);
    return this.rig.at(l[Math.min(i, l.length - 1)], out);
  }
  /** the back of the eel breaks through here */
  hump(x: number, z: number) {
    const h = this.humps.reduce((a, b) => (a.t > b.t ? a : b), this.humps[0]);
    if (h) Object.assign(h, { x, z, r: x * 7, t: 0 });
  }
  draw(g: Game, dt: number, shake: number) {
    if (!this.built && model(this.kind) && (this.kind !== 'eel' || model('coil'))) this.make(this.kind);
    const b = g.b,
      j = this.rig.j,
      far = b.st === 'far',
      down = b.st === 'down' ? 1 : b.st === 'fall' ? smooth((b.t - 0.7) / 1.3) : 0,
      reel = b.st === 'reel' ? Math.sin(clamp(b.t / 1.5, 0, 1) * Math.PI) : b.st === 'fall' ? Math.sin(clamp(b.t / 0.9, 0, 1) * Math.PI) * 0.9 : 0;
    this.stiff = Math.max(0, this.stiff - dt);
    // at the last throw the legs are nobody's goal any more: they stand clear of her
    this.keepOff = { x: g.p.x, z: g.p.z, on: this.kind === 'storm' && !this.bare && g.giants.length > 0 };
    this.burn(b, dt, far || (b.st === 'fight' && !g.stats.throws));
    // struck: every joint where it was, trembling
    this.root.position.x = this.stiff > 0 ? shake * 0.16 : 0;
    if (this.stiff > 0) {
      if (this.kind === 'bell') this.ropes(b, down);
      if (this.kind === 'storm') this.pipes(b, down);
      this.crown(b, dt, far, down);
      return;
    }
    this.t += dt * (far ? 0.7 : 1);
    const t = this.t,
      rows = this.rig,
      calm = down * smooth((U.day.value - 0.35) / 0.5);
    if (!this.bare) WAKE.value += ((far || (down > 0.5 && calm < 0.5) ? 0 : 1) - WAKE.value) * ek(2.5, dt);
    if (!this.built) {
      this.rig.root.updateMatrixWorld(true);
      return;
    }
    if (this.kind === 'elk') this.elk(b, rows, t, dt, reel, down, far);
    else if (this.kind === 'heron') this.heron(g, b, rows, t, dt, reel, down, far);
    else if (this.kind === 'bell') {
      // by day it floats again, low, and turns slowly
      const lies = down * (1 - calm),
        // past its half it turns over: the crown is on the floor, and the strings stand up out of it like a fountain
        o = b.turned ? smooth(b.tt) * (1 - down) : 0,
        s0 = b.spots[0] ?? b,
        // whoever comes near by day is greeted: it bows, and its frills go up
        nigh = calm * smooth((21 - Math.hypot(g.p.x - b.x, g.p.z - (b.z - 14))) / 9),
        hello = (this.neck += (nigh - this.neck) * ek(1.8, dt));
      if (!this.bare) FRILL.value = hello;
      j.dome.position.set(b.x + (s0.x - b.x) * o, 12.5 + Math.sin(t * 0.8) * 0.7 * (1 - o) + reel * 3 - lies * 8.6 - o * 5.4 + Math.sin(o * Math.PI) * 4 - calm * 3.6 - hello * (1.6 + Math.sin(t * 1.1) * 0.5) - (far ? 1.5 : 0), b.z + 1 - calm * 15 + hello * 2.5 + (s0.z - 1.5 - b.z - 1) * o);
      j.dome.rotation.set(-0.1 - reel * 0.25 + o * Math.PI + calm * Math.sin(t * 0.55) * 0.07 + hello * 0.3, b.look * 0.35 * (1 - o) + (o > 0.9 ? Math.sin(t * 0.7) * 0.5 : 0) + calm * Math.sin(t * 0.25) * 0.5, Math.sin(t * 0.6) * (0.05 + calm * 0.13) + reel * Math.sin(t * 11) * 0.12 + lies * 0.35 + o * Math.sin(t * 1.3) * 0.13);
      // it sways like a bell that is rung
      j.dome.rotation.z += this.glad(3.4) * Math.sin(this.joy * 4.2) * 0.42;
      j.dome.position.y += this.glad(3.4) * 1.5;
      j.dome.scale.set(1 + Math.sin(t * 1.6) * 0.025, 1 - Math.sin(t * 1.6) * 0.04, 1 + Math.sin(t * 1.6) * 0.025);
      for (let l = 0; l < 3; l++)
        for (let k = 0; k < TIPS; k++) {
          const e = g.beads[l * TIPS + k],
            o = j[`string${l}${k}`],
            u = k / TIPS;
          if (b.turned && !down) {
            const a = t * 1.7 + (l * Math.PI * 2) / 3 - u * 1.1,
              w = 3 + u * 5.5 + Math.sin(t * 5 + k) * 0.4;
            o.position.set(j.dome.position.x + Math.cos(a) * w, j.dome.position.y + 1 + Math.sin(u * 2.6) * 6.5, j.dome.position.z + Math.sin(a) * w * 0.8);
          } else if (e && !down) o.position.set(e.x, e.y, e.z);
          else {
            // nobody climbs them now: they trail, sway, and lie on the sand when it has fallen
            const s = Math.sin(t * 0.9 + l * 2 - (1 - u) * 1.6) * (1 - u) * 1.2;
            o.position.set(j.dome.position.x + (l - 1) * (3.4 + (1 - u) * (1.4 + lies * 4)) + s, Math.max(0.5 - calm * 4, (j.dome.position.y - 6.5) * u + (1 - calm * 3) * (1 - u) - lies * 2), j.dome.position.z + 2.5 + (1 - u) * (1.5 + lies * 5));
          }
        }
      this.rig.root.updateMatrixWorld(true);
      this.ropes(b, down);
    } else if (this.kind === 'eel') this.eel(g, b, t, dt, reel, down, far);
    else {
      // once it is beaten it goes down into the sea, before everybody's eyes (thunder-fall.ts)
      const F = b.st === 'fall' && !this.bare ? fallAt(b.t, b.x, b.z) : null;
      this.rig.root.visible = F ? b.t < GONE : down < 0.98;
      if (F) j.eye.position.set(F.x, F.y, F.z);
      else j.eye.position.set(b.x + Math.sin(t * 0.4) * 1.5, 14.5 + Math.sin(t * 0.7) * 0.8 + reel * 2 + down * 30, b.z);
      // when it looks at her, it looks down
      const gaze = g.marks.find((m) => m.kind === 'gaze');
      this.wild += ((gaze ? 1 : 0) - this.wild) * ek(4, dt);
      if (F) j.eye.rotation.set(0.12 + F.loll * 0.7, b.look * 0.16 * (1 - F.loll * 2.9), F.loll + Math.sin(t * 40) * 0.05 * Math.max(0, 1 - b.t * 2));
      else j.eye.rotation.set(0.12 + this.wild * 0.4, b.look * 0.4, reel * Math.sin(t * 13) * 0.2);
      const blink = Math.pow(Math.max(0, Math.sin(t * 0.9)), 60),
        shut = F ? F.shut : far ? 0.24 : clamp(blink * 0.26 + reel * 0.3 - this.wild * 0.24, -0.26, 0.3);
      j.lidT.rotation.x = shut;
      j.lidB.rotation.x = -shut * 0.85;
      this.rig.root.updateMatrixWorld(true);
      const e = this.rig.at('eye', this.v),
        look = (gaze && !this.bare ? V(gaze.x, 0, gaze.z) : V(g.p.x, 0, g.p.z)).sub(e).normalize().applyQuaternion(j.eye.quaternion.clone().invert());
      if (!this.bare) {
        look.set(clamp(look.x, -0.42, 0.42), clamp(look.y, -0.3, 0.2), 1).normalize();
        // falling, it looks out of the picture at whoever watches
        if (F) look.set(b.look * -0.12, -0.13, 1).normalize();
        IRIS.value.lerp(far ? V(0, 0, 1) : look, ek(5, dt)).normalize();
        if (F) PUPIL.value += ((b.t < 0.95 ? 0.1 : 0.3) - PUPIL.value) * ek(9, dt);
        else PUPIL.value += (0.2 + reel * 0.16 - this.wild * 0.1 + Math.sin(t * 1.7) * 0.015 - PUPIL.value) * ek(6, dt);
      }
      for (let i = 0; i < CLOUDS; i++) {
        const a = (i / CLOUDS) * 6.283 + t * 0.35,
          w = 9.5 + Math.sin(t * 0.9 + i) * 0.8 + reel * 3 + (F ? this.torn * 15 : down * 26);
        j[`cloud${i}`].position.set(Math.cos(a) * w, Math.sin(a) * w * 0.42, -1.5);
      }
      for (const l of [0, 1]) for (let k = 0; k < SPOUT; k++) this.pipe(b, l, k / SPOUT, j[`spout${l}${k}`].position);
      this.rig.root.updateMatrixWorld(true);
      this.pipes(b, down);
    }
    this.rig.root.updateMatrixWorld(true);
    this.crown(b, dt, far, down);
  }
  /** 0, up to 1 and back to 0, once, in so many seconds */
  private glad(d: number) {
    return this.joy > 0 && this.joy < d ? Math.sin((this.joy / d) * Math.PI) ** 0.7 : 0;
  }
  /** the ropes of ice that hang from the bell, thick where the beads are */
  private ropes(b: Beast, down: number) {
    const T = this.tubes!,
      at = (n: string) => this.rig.j[n].position.clone();
    for (let l = 0; l < 3; l++) {
      const p = Array.from({ length: TIPS }, (_, k) => at(`string${l}${k}`)),
        // from the rim, or, once it stands on its head, out of its mouth
        root = this.rig.j.dome.localToWorld(V((l - 1) * 3.6, -4.6, 2.6)).sub(this.root.position);
      root.divideScalar(this.root.scale.x);
      if (b.turned && !down) p.unshift(root);
      else p.push(p[TIPS - 1].clone().lerp(root, 0.5), root);
      const m = p.length - 1,
        first = b.turned && !down ? 1 : 0,
        // ice is a string the bolt can climb; one that is in the air, and all of them once she stands on her head, are dull and thin
        on = !b.turned && b.st !== 'down' && b.limb !== l ? 1 : b.st === 'down' ? 0.8 * (1 - U.day.value * 0.4) : 0.18,
        glow = this.lightOf(`rope${l}`);
      T.set(
        l,
        p,
        (u) => {
          const x = u * m - first,
            k = clamp(Math.round(x), 0, TIPS - 1),
            bead = 0.5 + 0.5 * Math.cos(Math.min(1, Math.abs(x - k) * 2) * Math.PI);
          return (0.34 + 0.36 * bead * (1 - k * 0.07)) * (0.6 + 0.4 * on) * Math.min(1, u * 30 + 0.05);
        },
        (u) => glow * (0.8 + 0.2 * Math.sin(u * 30 - this.t * 9)),
        on,
      );
    }
    T.end();
  }
  /** where a spout stands at height u: its foot is where the rules have it, its head is in the clouds */
  pipe(b: Beast, l: number, u: number, out: THREE.Vector3) {
    const s = b.spots[l] ?? b.spots[0] ?? b,
      // the whole beast may stand somewhere else than on its island: far off on the title, nearer from the boat
      e = this.rig.j.eye.position,
      t = this.t;
    const q = this.keepOff;
    let x = s.x;
    if (q.on && s.z > q.z - 2 && Math.abs(x - q.x) < 5.5) x = q.x + (x < q.x || (x === q.x && q.x > 0) ? -5.5 : 5.5);
    return out.set(x + (e.x + (l ? 5 : -5) - x) * u * u + Math.sin(t * 2.6 + u * 6 + l) * 0.7 * (1 - u), 0.3 + u * (e.y - 2.6), s.z + (e.z - 1 - s.z) * u + Math.cos(t * 2.2 + u * 6) * 0.5);
  }
  private pipes(b: Beast, down: number) {
    const T = this.tubes!,
      two = b.spots.length > 1 || this.bare ? 2 : 1;
    for (let i = 0; i < 4; i++) {
      const l = i >> 1,
        inner = i & 1,
        p = Array.from({ length: 9 }, (_, k) => this.pipe(b, l, k / 8, V())),
        glow = this.lightOf(`pipe${l}`),
        t = this.t,
        // they burst, and what they were falls down as rain
        burst = b.st === 'fall' && !this.bare ? clamp((b.t - LEGS) / 0.22, 0, 1) : 0;
      T.set(
        i,
        p,
        (u) => (1 + burst * 0.9) * (inner ? 0.5 : 1) * (0.62 + u * u * 1.9 + 0.75 * Math.exp(-u * 13) + 0.12 * Math.sin(u * 22 - t * 9)),
        () => glow,
        (l < two ? 1 : 0) * (1 - down) * (1 - burst) * (inner ? 0.9 : 0.7),
      );
    }
    T.end();
    T.mesh.visible = b.st === 'fall' && !this.bare ? b.t < LEGS + 0.22 : down < 0.98;
  }
  /** the storm that sits on a beast. When all of it is lit, it is torn off and blown away */
  private crown(b: Beast, dt: number, far: boolean, down: number) {
    const P = this.puffs;
    if (!P) return;
    const t = this.t,
      gone = b.st === 'fall' || b.st === 'down';
    this.torn = gone ? Math.min(3, this.torn + dt) : 0;
    P.begin();
    const off = this.torn,
      a = (gone ? Math.max(0, 1 - off / 1.7) : 1) * (1 - U.day.value);
    if (this.kind === 'storm') {
      const e = this.rig.j.eye.position;
      for (let i = 0; i < 40; i++) {
        // two rings that turn against each other behind the eye, and rags that hang from them
        const ring = i < 22 ? 0 : 1,
          k = ring ? (i - 22) / 18 : i / 22,
          an = k * 6.283 + t * (ring ? -0.22 : 0.3),
          w = (ring ? 12.5 : 8.6) + Math.sin(t * 0.8 + i * 2.1) * 0.9 + off * 22,
          h = Math.sin(an),
          c = this.lightOf(`cloud${Math.floor(((((an - t * 0.35) / 6.283) % 1) + 1) % 1 * CLOUDS)}`);
        P.add(e.x + Math.cos(an) * w, e.y + h * w * (ring ? 0.4 : 0.55) + (h < 0 ? 0.6 : 0), e.z - 2.5 - ring * 2.5 - Math.abs(Math.cos(an)) * 0.6, (ring ? 5.2 : 4.4) + Math.sin(i * 7.3) * 0.9 + off * 3, a * (ring ? 0.72 : 0.9), c, i + 1);
      }
    } else {
      const [y, w] = CROWN[this.kind]!,
        n = this.bare ? 0 : 34,
        worn = clamp(b.i / 14, 0, 0.5);
      for (let i = 0; i < n; i++) {
        // one heavy cloud: broad below and dark, heaped up in the middle, and it turns as slowly as a millstone
        const an = i * 2.4 + t * 0.1,
          u = Math.sqrt((i + 0.5) / n),
          r = u * w * (1 + off * 1.6),
          heap = (1 - u * u) * 3.2 * ((i * 7) % 3) * 0.5;
        P.add(
          b.x + this.lean.x * 0.6 + Math.cos(an) * r * 1.55 + off * off * 9 * Math.cos(i * 1.7),
          y - (far ? 1.5 : 0) + heap + Math.sin(i * 3.1) * 0.5 + off * 7,
          b.z - 6 + Math.sin(an) * r * 0.5 - off * 5,
          (6.6 - u * 2.2) * (1 - worn * 0.5) + off * 2,
          a * (0.95 - worn),
          // the bolt is in its middle
          this.stiff > 0 ? 0.6 * (1 - u) * (0.6 + 0.4 * Math.sin(t * 40 + i)) + 0.12 : 0,
          i + 60,
        );
      }
    }
    P.end();
    void down;
  }
  private eel(g: Game, b: Beast, t: number, dt: number, reel: number, down: number, far: boolean) {
    const j = this.rig.j;
    this.head += ((b.limb >= 0 && b.lt < b.ld * 0.86 ? 1 : 0) - this.head) * ek(6, dt);
    const dive = this.head;
    // it turns round under water: the whole back goes down, and comes up behind the head again
    const lie = (b.dir || 1) * 1.3 - this.trail;
    this.trail += Math.sign(lie) * Math.min(Math.abs(lie), dt * 2.6);
    const up = Math.max(this.proud, down * U.day.value),
      back = far ? Math.sin(t * 0.3) * 1.2 - 1.6 : b.a,
      put = (o: THREE.Vector3, a: number, i: number) => {
        const [x, z] = rim(g, a, 1.16);
        // where it comes past the front it swims low, so that it is never in front of her
        const front = clamp(Math.sin(a) * 1.4, 0, 1),
          deep = i ? (1 - Math.min(1, Math.abs(this.trail) * 1.25)) * 5 : 0;
        // a neck held up does not sway away from under the head
        return o.set(x, (Math.sin(i * 0.75 - t * 3) * 1.5 * (i < 3 ? 1 - up * 0.75 : 1) + 1.1) * (1 - front * 0.6) - front * 0.8 - dive * 0.7 - down * 0.6 - deep + up * (i === 1 ? 3.2 : i === 2 ? 1.6 : 0.4), z);
      };
    put(j.head.position, back, 0);
    j.head.position.y = 3.6 - dive * 6 + Math.sin(t * 1.4) * 0.3 + reel * 4 - down * 1.4 + up * 3;
    const [ax, az] = rim(g, back + 0.05 * (b.dir || 1), 1.16),
      on = Math.atan2(ax - j.head.position.x, az - j.head.position.z),
      at = Math.atan2(g.p.x - j.head.position.x, g.p.z - j.head.position.z),
      // it opens its mouth before it bites, and shuts it on her
      bite = g.marks.find((m) => m.kind === 'coil'),
      gape = bite ? smooth(bite.t / bite.d) : 0;
    this.neck += (gape - this.neck) * ek(gape < this.neck ? 22 : 7, dt);
    // out of the water it looks at her
    j.head.rotation.set(-reel * 0.7 - this.neck * 0.25 + (far ? 0.1 : 0), dive > 0.4 || far ? on : at, down * 0.35 + Math.sin(t * 0.8) * 0.05);
    // a long yawn: the head goes back, and the mouth opens as far as it will
    const yawn = this.glad(3);
    j.head.rotation.x -= yawn * 0.5;
    j.jaw.rotation.x = 0.02 + yawn * 0.85 + reel * 0.5 + this.neck * 0.45 + Math.max(0, Math.sin(t * 1.3)) * 0.08 - down * 0.05;
    const C = this.coils!,
      p = Array.from({ length: COILS + 1 }, () => V());
    p[0].copy(j.head.position).y -= 0.9;
    for (let i = 0; i < COILS; i++) put(p[i + 1], back - (this.trail < 0 ? -1 : 1) * (i + 1.4) * 0.105, i + 1);
    // it hangs together: whatever the head does, up, back or under, the neck goes with it
    for (let i = 1; i <= COILS; i++) {
      const l = p[i].distanceTo(p[i - 1]);
      if (l > LINK) p[i].lerpVectors(p[i - 1], p[i], LINK / l);
    }
    let n = 0;
    const piece = (q: THREE.Vector3, d: THREE.Vector3, k: number, long: number, roll: number, lit: number) => {
      this.E.set(-Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(d.x, d.z), roll);
      this.coilLit!.array[n] = lit;
      C.setMatrixAt(n++, this.M.compose(q, this.Q.setFromEuler(this.E), V(k, k, k * long)));
    };
    for (let i = 0; i < COILS; i++) {
      const d = p[i].clone().sub(p[Math.min(COILS, i + 2)]);
      j[`coil${i}`].position.copy(p[i + 1]);
      // thinner towards the tail
      piece(p[i + 1], d, 3.3 * (1 - Math.pow(Math.max(0, i - 7) / (COILS - 6), 1.4) * 0.8), 0.8, Math.sin(i * 1.7) * 0.12, this.lightOf(`coil${i}`));
    }
    for (const h of this.humps) {
      h.t += dt;
      if (h.t >= 0.8) continue;
      const y = -3.2 + Math.sin(clamp(h.t / 0.8, 0, 1) * Math.PI) * 3.4;
      for (let i = 0; i < ARCH; i++) {
        const a = ((i + 0.5) / ARCH) * Math.PI,
          c = Math.cos(a) * 2.3;
        piece(V(h.x + Math.cos(h.r) * c, y + Math.sin(a) * 2.7, h.z - Math.sin(h.r) * c), V(-Math.sin(a) * Math.cos(h.r), Math.cos(a) * 1.1, Math.sin(a) * Math.sin(h.r)), 1.35 * (0.8 + 0.3 * Math.sin(a)), 0.8, 0, 0);
      }
    }
    C.count = n;
    C.instanceMatrix.needsUpdate = this.coilLit!.needsUpdate = true;
  }
  /** a leg in the air: up, over to the mark, a moment there, and down */
  private step(b: Beast, high: number, out: THREE.Vector3) {
    const v = clamp(b.lt / b.ld, 0, 1),
      k = smooth((v - 0.12) / 0.5),
      y = v < 0.93 ? Math.sin(smooth(v / 0.4) * Math.PI * 0.5) * high : high * (1 - (v - 0.93) / 0.07);
    return out.set(b.fx + (b.gx - b.fx) * k, 0.3 + y, b.fz + (b.gz - b.fz) * k);
  }
  /** the Elk. Far off it sleeps standing, its head low, and is taken for a hill with snow on it; by day it stands there again, and grazes */
  private elk(b: Beast, r: Rig, t: number, dt: number, reel: number, fell: number, far: boolean) {
    const j = r.j,
      K = 0.86,
      day = U.day.value,
      down = fell * (1 - smooth((day - 0.35) / 0.5)),
      calm = fell * (1 - down),
      ankle = r.base.fore3L.y * K,
      heel = r.base.hind3L.y * K,
      home = [-1, 1].map((s) => new THREE.Vector3(b.x + s * (calm ? 3.3 : 6.5), 0.1, b.z + 5 - calm * 7)),
      f = [0, 1].map((i) => (calm ? home[i] : b.limb === i ? this.step(b, b.turned ? 10 : 7.5, new THREE.Vector3()) : b.spots[i] ? new THREE.Vector3(b.spots[i].x, 0.1, b.spots[i].z) : home[i])),
      mx = (f[0].x + f[1].x) / 2 - b.x,
      mz = (f[0].z + f[1].z) / 2 - (b.z + 5),
      k = ek(5, dt);
    // the body follows its hooves, and goes down as far as the longer leg needs
    this.lean.x += (mx * 0.75 - this.lean.x) * k;
    this.lean.z += (mz * 0.6 - this.lean.z) * k;
    r.root.scale.setScalar(K);
    const L = (r.base.fore1L.distanceTo(r.base.fore2L) + r.base.fore2L.distanceTo(r.base.fore3L)) * K * 0.995,
      hip = r.base.fore1L.clone().multiplyScalar(K),
      zr = b.z + 5 - hip.z - calm * 7;
    let drop = 0;
    f.forEach((h, i) => {
      const d = Math.min(L * 0.94, Math.hypot(h.x - (b.x + this.lean.x + (i ? 1 : -1) * Math.abs(hip.x)), h.z - (zr + this.lean.z + hip.z)));
      drop = Math.max(drop, hip.y - Math.sqrt(L * L - d * d) - h.y - ankle);
    });
    this.lean.y += (drop - this.lean.y) * ek(12, dt);
    const breathe = Math.sin(t * (far ? 0.7 : 1.1)) * 0.2;
    // it rears: the chest goes up, and the hooves hang over her
    this.wild += ((b.turned && !down && !calm && (b.limb >= 0 || b.seq > 0) ? 1 : 0) - this.wild) * ek(5, dt);
    r.root.position.set(b.x + this.lean.x, -this.lean.y + breathe + reel * 1.2 - down * (hip.y - ankle) * 0.8, zr + this.lean.z - reel * 1.5);
    j.hips.rotation.set(-reel * 0.12 - this.wild * 0.2 + down * 0.05, 0, down * 0.16);
    j.spine.rotation.set(-reel * 0.05 - this.wild * 0.08, b.look * 0.05, Math.sin(t * 0.5) * 0.02);
    j.chest.rotation.set(breathe * 0.05 - this.wild * 0.1, b.look * 0.08, 0);
    // the neck: low while it sleeps, up when it has seen her, thrown back when it is struck, and down to the grass by day
    const graze = calm * smooth(Math.sin(t * 0.23) * 2.4 - 0.9),
      want = far ? 0.42 : calm ? 0.12 + graze * 0.55 : down ? 0.5 : 0.1 - reel * 0.75 - this.wild * 0.15;
    this.head += (want - this.head) * ek(reel ? 12 : far ? 8 : 2.6, dt);
    const look = calm ? Math.sin(t * 0.31) * 0.5 : b.look;
    // the night is shaken out of its coat, from the neck to the ends of its antlers
    const glad = this.glad(1.9),
      wag = glad * Math.sin(this.joy * 24);
    j.chest.rotation.z += wag * 0.09;
    j.neck1.rotation.set(this.head + Math.sin(t * 0.7) * 0.03 - glad * 0.25, look * 0.35, wag * 0.2);
    j.neck2.rotation.set(this.head * 0.6, look * 0.3 + wag * 0.16, wag * 0.2);
    j.head.rotation.set(-this.head * 0.7 + 0.1 + Math.sin(t * 0.9 + 1) * 0.04 - down * 0.2, look * 0.25 + wag * 0.2, wag * 0.42 + reel * Math.sin(t * 15) * 0.2 + down * 0.22 + calm * (1 - graze) * Math.sin(t * 0.43) * 0.16);
    for (const [S, s] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const i = S === 'L' ? 0 : 1,
        h = f[i],
        up = b.limb === i && !fell ? clamp((h.y - 0.4) / 3, 0, 1) : 0,
        x = h.x + (r.root.position.x - s * 4.4 - h.x) * down,
        z = h.z + (zr + hip.z + 3.2 - h.z) * down;
      j[`antler1${S}`].rotation.z = reel * Math.sin(t * 21) * 0.05;
      step(r, `fore1${S}`, `fore2${S}`, `fore3${S}`, x, h.y + ankle * (1 - down * 0.3) + reel * 4 * (i ? 1 : 0.4), z, 0, 0, 1, up * 0.6 + reel * 0.4);
      step(r, `hind1${S}`, `hind2${S}`, `hind3${S}`, r.root.position.x - s * (3 + down * 1.6), heel * (1 - down * 0.3), zr + r.base.hind3L.z * K + down * 3.4, 0, 0, down ? 1 : -1);
    }
    j.tail.rotation.set(Math.sin(t * 2.4) * 0.15 + calm * Math.max(0, Math.sin(t * 5)) * 0.4, 0, calm * Math.sin(t * 7) * 0.3);
  }
  /** the Heron. It sleeps with its head drawn in, stands on one leg, and leans back before it strikes */
  private heron(g: Game, b: Beast, r: Rig, t: number, dt: number, reel: number, fell: number, far: boolean) {
    const j = r.j,
      K = 0.84,
      down = fell * (1 - smooth((U.day.value - 0.35) / 0.5)),
      calm = fell * (1 - down),
      s = b.spots[0] ?? { x: b.x, z: b.z + 3 },
      up = b.limb >= 0 && !fell,
      claw = r.base.leg3L.y * K,
      foot = up ? this.step(b, b.turned ? 13 : 6, V()) : V(calm ? b.x : s.x, 0.1 - calm * 3.4, calm ? b.z - 10 : s.z),
      k = ek(up ? 3 : 5, dt),
      hip = r.base.leg1L.clone().multiplyScalar(K),
      L = (r.base.leg1L.distanceTo(r.base.leg2L) + r.base.leg2L.distanceTo(r.base.leg3L)) * K * 0.99;
    this.lean.x += (foot.x - b.x - this.lean.x) * k;
    this.lean.z += (foot.z - 0.8 - b.z - this.lean.z) * k;
    r.root.scale.setScalar(K);
    const flap = up ? Math.sin(t * (b.turned ? 13 : 9)) * (0.3 + this.wild * 0.6) : 0;
    // past its half it does not step, it flies
    this.wild += ((b.turned && up ? Math.sin(clamp(b.lt / b.ld, 0, 1) * Math.PI) : 0) - this.wild) * ek(10, dt);
    // the body follows the foot, and sinks when the leg is not long enough
    const wx = b.x + this.lean.x - hip.x,
      wz = b.z + this.lean.z - hip.z,
      d = Math.min(L * 0.9, Math.hypot(foot.x - wx - hip.x, foot.z - wz - hip.z)),
      drop = up && b.turned ? 0 : Math.max(0, hip.y - Math.sqrt(L * L - d * d) - claw - 0.1);
    this.lean.y += (drop - this.lean.y) * ek(9, dt);
    r.root.position.set(wx, -this.lean.y - calm * 3.4 + Math.sin(t * 0.9) * 0.15 + this.wild * 8 - down * (hip.y - claw) * 0.86, wz);
    // it draws back while the mark on the ground fills, and is down there when it strikes
    const m = b.limb < 0 && !fell ? g.marks.find((q) => q.kind === 'peck') : undefined,
      u = m ? m.t / m.d : 0,
      to = m ? (u < 0.86 ? -0.5 * smooth(u * 1.5) : 1.25) : 0;
    this.neck += (to - this.neck) * ek(to > 0.5 ? 26 : 5, dt);
    const N = this.neck,
      graze = calm * (0.5 + 0.5 * smooth(Math.sin(t * 0.37) * 2)),
      nap = far ? 1 : 0,
      aim = m ? clamp(Math.atan2(m.x - wx, m.z - wz), -1, 1) : b.look * 0.5 + calm * Math.sin(t * 0.3) * 0.6;
    j.hips.rotation.set(-reel * 0.3 + Math.max(0, N) * 0.35 + this.wild * 0.45 + down * 0.1, 0, Math.sin(t * 0.6) * 0.03 + down * 0.25);
    j.spine.rotation.set(Math.max(0, N) * 0.2, aim * 0.15, 0);
    j.neck1.rotation.set(N * (N > 0 ? 0.85 : 0.5) - reel * 0.5 + down * 1.1 + nap * 0.55 + graze * 0.7, aim * 0.4, 0);
    j.neck2.rotation.set(-N * 0.25 + Math.sin(t * 0.8) * 0.05 + down * 0.4 - nap * 0.7 + graze * 0.3 - this.wild * 0.3, aim * 0.2, 0);
    j.neck3.rotation.set(N * 0.2 + nap * 0.25, aim * 0.2, 0);
    j.head.rotation.set(N * 0.12 - reel * 0.6 - down * 0.7 + nap * 0.45 - graze * 0.2 - this.wild * 0.4, aim * 0.3, reel * Math.sin(t * 15) * 0.2);
    j.crest.rotation.set(-reel * 0.5 - this.wild * 0.3 + N * 0.15, 0, Math.sin(t * 3) * 0.04);
    for (const [S, q] of [
      ['L', -1],
      ['R', 1],
    ] as const) {
      // both wings wide, once
      const open = clamp(this.glad(2.6) * 1.5 + reel * 1.2 + (up ? 0.55 : 0) + this.wild * 0.7 + down * 0.9 + Math.max(0, N) * 0.3, 0, 1.35);
      j[`wing1${S}`].rotation.set(this.wild * 0.3, -q * open * 0.25, q * (open * 0.95 + flap));
      j[`wing2${S}`].rotation.set(0, 0, q * (open * 0.5 + flap * 0.5));
    }
    j.tail.rotation.set(-this.wild * 0.5 + Math.sin(t * 1.7) * 0.05, 0, 0);
    // it stands on one leg; the other is folded under it
    step(r, 'leg1L', 'leg2L', 'leg3L', foot.x, foot.y + claw, foot.z, 0, 0, down ? 1 : -1, up ? clamp((foot.y - 0.4) / 3, 0, 1) * 0.7 : 0);
    const h = r.at('hips', this.v).sub(this.root.position).divideScalar(this.root.scale.x);
    step(r, 'leg1R', 'leg2R', 'leg3R', h.x + 1.5, calm ? claw + 0.1 - calm * 3.4 : h.y - 4.2 - reel * 3 + down * 2 - this.wild * 1.5, h.z + (calm ? 0.6 : 2.2) - this.wild * 5, 0, 0, -1, calm ? 0 : 0.9);
  }
}
export { zOf };
