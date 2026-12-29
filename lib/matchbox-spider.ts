// Matchbox: a jumping spider, built from soft shapes and driven by leg IK. Eight feet are planted on whatever ground it is
// given and step in two alternating fours when the body moves off them; the body's height, tilt, squash, wag and roll ride
// on springs towards the pose of the state it is in, so every change overshoots and settles. Drawing only.
//
// The rig lives in a `space` group: x right, y up, z towards the reader, with the ground's height at (x, z) from `ground`.
// Facing +z in its own frame. One unit is one body length. The body is round and the walking legs short and sturdy; the front
// pair stays long, with pale paws, because it does the talking.
import * as T from 'three/webgpu';
import { uniform } from 'three/tsl';
import { glass, hair, hairGeo, hairMat, hairs, matt, shell, type Gem, type Hairs } from './matchbox-look';

export type Pose = 'idle' | 'guard' | 'coil' | 'cock' | 'tap' | 'pounce' | 'dizzy' | 'down' | 'rise' | 'out' | 'win' | 'cross' | 'groom' | 'greet' | 'fake' | 'puff';
/** `coat` is the short hair, `gem` the metal under it from straight on to edge on: every spider has a stone of its own */
export type Skin = { coat: number; dark: number; pale: number; band: number; gem: Gem; pattern: 'stripe' | 'spot' | 'saddle' | 'plain' | 'suit' | 'mask'; build?: Build };
/** the body against the ordinary one: how big all over, leg length and thickness, and the two halves */
export type Build = { size: number; legs: number; thick: number; abd: [number, number, number]; head: number };
const PLAIN: Build = { size: 1, legs: 1, thick: 1, abd: [1, 1, 1], head: 1 };
export const SKINS: Record<string, Skin> = {
  steady: { coat: 0x7a3d16, dark: 0x26110a, pale: 0xffecd0, band: 0xdcb98a, gem: [0x9a340c, 0xf08a22, 0xffd668], pattern: 'saddle' }, // copper and gold
  hasty: { coat: 0x8c281c, dark: 0x260808, pale: 0xffdcc0, band: 0xf0a868, gem: [0x8a0f1c, 0xf0481e, 0xffa650], pattern: 'spot' }, // garnet
  stubborn: { coat: 0x4a6478, dark: 0x14202c, pale: 0xe6f0f2, band: 0xb4ccd4, gem: [0x35507c, 0x78a8e0, 0xc8b4ff], pattern: 'plain' }, // blue steel
  tiger: { coat: 0xd06a16, dark: 0x1c0f0a, pale: 0xffe4b4, band: 0x1c0f0a, gem: [0xd8500a, 0xffa820, 0xffe67a], pattern: 'stripe', build: { size: 0.98, legs: 0.96, thick: 1.1, abd: [1.12, 1.1, 0.96], head: 1.04 } }, // amber; round and bouncy
  permata: { coat: 0x12847c, dark: 0x062a34, pale: 0xfff6dc, band: 0xf0e2bc, gem: [0x10a884, 0x18c8c0, 0x3c78ff], pattern: 'spot', build: { size: 0.95, legs: 1.12, thick: 0.86, abd: [0.8, 0.86, 1.2], head: 0.95 } }, // teal to green to blue; slim and upright
  dragon: { coat: 0xb8860c, dark: 0x100c08, pale: 0xfff0b8, band: 0x100c08, gem: [0x8a5606, 0xf2b414, 0xa8f048], pattern: 'suit', build: { size: 0.9, legs: 1.36, thick: 0.76, abd: [0.74, 0.76, 0.92], head: 0.94 } }, // yellow gold; all legs
  wayang: { coat: 0xd4c8e2, dark: 0x34164f, pale: 0xffffff, band: 0xd62f4e, gem: [0x7a30c8, 0xd868ec, 0xffb8dc], pattern: 'mask', build: { size: 0.97, legs: 0.98, thick: 0.96, abd: [0.94, 0.98, 0.94], head: 1.14 } }, // amethyst; a big painted face
  raja: { coat: 0x7a1a44, dark: 0x260818, pale: 0xf6d27a, band: 0xe6a838, gem: [0xb01040, 0xff3a70, 0xffb648], pattern: 'stripe', build: { size: 1.12, legs: 1.06, thick: 1.3, abd: [1.22, 1.16, 1.14], head: 1.05 } }, // ruby; a great heavy thing
};
/** the two great eyes: how big and where */
const EYE = { r: 0.172, x: 0.166, y: 0.05, z: 0.228, d: 0.125 };
const PI = Math.PI, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => k * k * (3 - 2 * k);
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** a value on a spring: `k` stiffness, `d` damping ratio (under 1 overshoots) */
class Spring { v = 0; constructor(public x: number, private k: number, private d: number) {} to(t: number, dt: number) { const c = 2 * this.d * Math.sqrt(this.k); let left = Math.min(dt, 0.05); while (left > 0) { const h = Math.min(left, 0.008); this.v += ((t - this.x) * this.k - this.v * c) * h; this.x += this.v * h; left -= h; } return this.x; } }

type Leg = { side: 1 | -1; pair: number; group: 0 | 1; hip: T.Vector3; home: T.Vector2; a: number; b: number; foot: T.Vector3; from: T.Vector3; to: T.Vector3; step: number; dur: number; femur: T.Mesh; tibia: T.Mesh; toe: T.Mesh; air: boolean };
export type Drive = {
  x: number; z: number; alt: number; yaw: number; vx: number; vz: number; // where, how high off the ground, which way, and its speed a second
  pose: Pose; t: number; k: number; // seconds in the pose, and how far through it is (0 to 1); for a coil, how tight
  look?: T.Vector3 | null; arm?: 1 | -1; // which front leg he cocks: the one nearer the reader
  stir?: number; // on his back: 0 to 1 as he rocks himself up
  temper?: number; // 1 cross and bristling, 2 gone quiet
};

type Groom = { n: number; len: number; wide: number; lay: number; comb: T.Vector3; edge?: number; metal?: number; colour: (p: T.Vector3) => T.Color; skip?: (p: T.Vector3) => boolean };
/** hairs all over a shape, evenly by area. `lay` is how flat they lie: 0 stands straight up, 3 is combed right down along `comb` */
function furTo(h: Hairs, geo: T.BufferGeometry, o: Groom, off = new T.Vector3()) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index!, tri = idx.count / 3, sum = new Float32Array(tri), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), p = new T.Vector3(), n = new T.Vector3(), d = new T.Vector3(), q = new T.Vector3(); let all = 0;
  for (let i = 0; i < tri; i++) { A.fromBufferAttribute(pos, idx.getX(i * 3)); B.fromBufferAttribute(pos, idx.getX(i * 3 + 1)); C.fromBufferAttribute(pos, idx.getX(i * 3 + 2)); all += q.crossVectors(B.sub(A), C.sub(A)).length(); sum[i] = all; }
  for (let i = 0; i < o.n; i++) {
    const w0 = rnd() * all; let lo = 0, hi = tri - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < w0) lo = m + 1; else hi = m; } let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, a = idx.getX(lo * 3), b = idx.getX(lo * 3 + 1), c = idx.getX(lo * 3 + 2);
    p.set(0, 0, 0).addScaledVector(A.fromBufferAttribute(pos, a), w).addScaledVector(A.fromBufferAttribute(pos, b), u).addScaledVector(A.fromBufferAttribute(pos, c), v); n.set(0, 0, 0).addScaledVector(A.fromBufferAttribute(nor, a), w).addScaledVector(A.fromBufferAttribute(nor, b), u).addScaledVector(A.fromBufferAttribute(nor, c), v).normalize(); if (o.skip?.(p)) continue;
    // along the skin first, then a little off it; neighbours lean together in soft locks
    d.copy(o.comb).addScaledVector(n, -o.comb.dot(n)); const lock = Math.sin(p.x * 31 + p.z * 17) * Math.sin(p.y * 29 - p.z * 23); d.x += lock * 0.16 + (rnd() - 0.5) * 0.34; d.y += (rnd() - 0.5) * 0.34; d.z += (rnd() - 0.5) * 0.34; d.multiplyScalar(o.lay).add(n).normalize();
    const col = o.colour(p).multiplyScalar(0.5 + rnd() * 0.6), far = o.edge && rnd() < 0.07 ? 1.6 : 1, metal = o.metal ?? 1; hair(h, p.addScaledVector(n, -0.006).add(off), d, n, col, o.len * far * (0.35 + rnd() * 0.85 + lock * 0.12), o.wide * (0.7 + rnd() * 0.6), o.edge ?? 0, metal && (rnd() < 0.3 ? 1.7 : 0.4) * metal); // some hairs catch the light and most don't
  }
}
/** a soft egg with its seams at the front and back, out of sight */
const ell = (rx: number, ry: number, rz: number, seg = 26) => { const g = new T.SphereGeometry(1, seg, Math.round(seg * 0.7)); g.rotateX(PI / 2); g.scale(rx, ry, rz); g.computeVertexNormals(); return g; };
/** the coat under the hair, and how much of the shell shows through it, painted on a shape */
function skinOn(g: T.BufferGeometry, colour: (p: T.Vector3) => T.Color, metal: (p: T.Vector3) => number) { const p = g.attributes.position, c = new Float32Array(p.count * 3), m = new Float32Array(p.count), v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = colour(v); c.set([q.r, q.g, q.b], i * 3); m[i] = metal(v); } g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('metal', new T.BufferAttribute(m, 1)); return g; }
/** a leg piece from the origin along +y in two or three joints, each swelling a little and pinched dark where it meets the
 *  next, with pale bands: `cuts` are where the joints are. Its hair is short, longer and pale round the joints */
function limb(len: number, r0: number, r1: number, skin: Skin, cuts: number[]) {
  const coat = new T.Color(skin.coat), band = new T.Color(skin.band), dark = new T.Color(skin.dark), pale = new T.Color(skin.pale), at = [0, ...cuts, 1], part = (k: number) => { let i = 0; while (i < at.length - 2 && k > at[i + 1]) i++; return clamp((k - at[i]) / (at[i + 1] - at[i]), 0, 1); };
  const thick = (k: number) => lerp(r0, r1, clamp(k, 0, 1)) * (0.74 + 0.34 * Math.sin(part(clamp(k, 0, 1)) * PI) ** 0.7), tone = (k: number) => { const s = part(k); return s < 0.1 || s > 0.93 ? dark : s > 0.52 && s < 0.86 ? band : coat; };
  const pts: T.Vector2[] = [new T.Vector2(0.001, -r0 * 0.6)], M = 40; for (let i = 0; i <= M; i++) pts.push(new T.Vector2(thick(i / M), (i / M) * len)); pts.push(new T.Vector2(0.001, len + r1 * 0.7)); const core = skinOn(new T.LatheGeometry(pts, 14), (p) => tone(p.y / len).clone().multiplyScalar(0.42), (p) => (tone(p.y / len) === coat ? 0.85 : 0.12));
  const h = hairs(), n = new T.Vector3(), d = new T.Vector3(), p = new T.Vector3(), count = Math.round(900 * len / 0.34);
  for (let i = 0; i < count; i++) { const k = rnd(), a = rnd() * PI * 2, r = thick(k), near = Math.min(...at.map((q) => Math.abs(q - k))), long = rnd() < (near < 0.09 ? 0.2 : 0.04), t = tone(k); n.set(Math.sin(a), 0, Math.cos(a)); p.copy(n).multiplyScalar(r * 0.97).setY(k * len); d.copy(n).multiplyScalar(long ? 0.85 : 0.3).add(new T.Vector3((rnd() - 0.5) * 0.3, 1, (rnd() - 0.5) * 0.3)).normalize(); hair(h, p, d, n, (long ? pale : t).clone().multiplyScalar(0.7 + rnd() * 0.5), long ? 0.045 + rnd() * 0.06 : 0.024 + rnd() * 0.026, long ? 0.0028 : 0.0036, long ? 0.85 : 0, long || t === band ? 0 : 0.8); }
  return { core, hair: hairGeo(h) };
}

export class SpiderRig {
  readonly space = new T.Group(); readonly body = new T.Group(); readonly skin: Skin; private bd: Build;
  private head = new T.Group(); private abd = new T.Group(); private eyes: T.Mesh[] = []; private shines: T.Mesh[] = []; private palps: T.Group[] = []; private legs: Leg[] = []; private mats: T.Material[] = []; private geos: T.BufferGeometry[] = [];
  // the springs of the pose
  private h = new Spring(0.36, 260, 0.5); private pitch = new Spring(0, 240, 0.48); private roll = new Spring(0, 150, 0.6); private squash = new Spring(1, 420, 0.38); private lean = new Spring(0, 230, 0.55); private raiseL = new Spring(0, 300, 0.5); private raiseR = new Spring(0, 300, 0.5);
  private abdP = new Spring(0.08, 200, 0.45); private abdY = new Spring(0, 220, 0.4); private headY = new Spring(0, 320, 0.6); private headR = new Spring(0, 260, 0.5); private headP = new Spring(0, 320, 0.6); private spread = new Spring(1, 260, 0.6); private big = new Spring(1, 300, 0.4); private stretch = new Spring(1, 360, 0.42);
  private time = rnd() * 10; private glance = 0; private gy = 0; private gr = 0; private gp = 0; private flat = new T.Vector2(); private air = 0; private lastPose: Pose = 'idle'; private puffed = 1; private flash = uniform(0); private heat = uniform(new T.Color(0, 0, 0)); private hot = new T.Color();
  private v1 = new T.Vector3(); private v2 = new T.Vector3(); private v3 = new T.Vector3(); private v4 = new T.Vector3(); private q = new T.Quaternion(); private up = new T.Vector3(0, 1, 0); private m4 = new T.Matrix4();
  onStep: ((x: number, z: number) => void) | null = null; ground: (x: number, z: number) => number; readonly at = new T.Vector3(); reduced = false;

  constructor(skinId: string, ground: (x: number, z: number) => number, readonly shadow = true) {
    const s = this.skin = SKINS[skinId] ?? SKINS.steady, bd = this.bd = s.build ?? PLAIN; this.ground = ground;
    const C = (h: number) => new T.Color(h), glow = { heat: this.heat, flash: this.flash }, keep = <M extends T.Material>(m: M) => { this.mats.push(m); return m; }, coatM = keep(hairMat(s.gem, glow)), crown = keep(shell(s.gem, glow, { rep: [8, 4], tilt: 0.62 })), back = keep(shell(s.gem, glow, { rep: [8, 4], tilt: 1, bright: 0.9 })), legM = keep(shell(s.gem, glow, { rep: [1, 1.2], bright: 0.85 })), jawM = keep(shell(s.gem, glow, { rep: [1, 1], tilt: 0.2, bright: 1.3 })), pale = keep(matt(new T.Color(s.pale).multiplyScalar(0.8), glow)), clawM = keep(matt(new T.Color(s.dark).multiplyScalar(0.8), glow, 0.5)), rimM = keep(matt(0xb87a34, glow, 0.6)), eyeM = keep(glass(glow)), dot1 = keep(new T.MeshBasicNodeMaterial({ color: 0xffffff }));
    const mesh = (g: T.BufferGeometry, m: T.Material, p: T.Object3D, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = this.shadow; o.frustumCulled = false; p.add(o); this.geos.push(g); return o; }, furry = (h: Hairs, p: T.Object3D) => { const o = mesh(hairGeo(h), coatM, p); o.castShadow = false; return o; };
    // the front half: a high, close, glittering crown with the face on it, bare on top and furry at the cheeks and chin
    const hg = ell(0.385, 0.35, 0.37, 48), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const z = hp.getZ(i); if (z > 0.2) hp.setZ(i, 0.2 + (z - 0.2) * 0.72); if (hp.getY(i) < -0.12) hp.setY(i, -0.12 + (hp.getY(i) + 0.12) * 0.7); } hg.computeVertexNormals();
    const cheek = (p: T.Vector3) => (s.pattern === 'mask' && p.z > 0.02 && Math.abs(p.x) > 0.2 && p.y > -0.16 && p.y < 0.2 ? C(s.band) : p.y < -0.05 && p.z > -0.1 ? C(s.pale) : s.pattern === 'mask' && p.y > 0.2 ? C(s.dark) : C(s.coat)), onEye = (p: T.Vector3) => p.z > 0.15 && Math.hypot(Math.abs(p.x) - EYE.x, p.y - EYE.y) < EYE.r * 1.02;
    skinOn(hg, (p) => cheek(p).multiplyScalar(0.4), (p) => clamp((p.y + 0.14) * 5, 0.1, 1) * (s.pattern === 'mask' && cheek(p).getHex() === s.band ? 0.25 : 1)); this.head.position.set(0, 0.02, 0.1); this.body.add(this.head); mesh(hg, crown, this.head);
    { const h = hairs(), back0 = new T.Vector3(0, 0.1, -1); furTo(h, hg, { n: 5200, len: 0.05, wide: 0.0042, lay: 2.4, comb: back0, colour: cheek, skip: (p) => onEye(p) || (p.y > 0.05 && rnd() < 0.66) }); // cheeks and sides; a few on the crown
      furTo(h, hg, { n: 1300, len: 0.135, wide: 0.0026, lay: 1.2, comb: back0, edge: 1, metal: 0, colour: () => C(s.pale), skip: onEye }); // long ones, only where the outline is
      furTo(h, hg, { n: 5200, len: 0.1, wide: 0.0042, lay: 1.1, comb: new T.Vector3(0, -0.8, 0.5), metal: 0, colour: () => C(s.pale).lerp(C(s.band), rnd() * 0.45), skip: (p) => p.z < 0.1 || p.y > -0.07 || onEye(p) }); furry(h, this.head); } // the beard
    // the eyes: two great ones in front, two beside them, two small ones further back, each in a thin gold ring
    const eg = new T.SphereGeometry(1, 32, 24), hl = new T.SphereGeometry(1, 12, 8), rimG = new T.TorusGeometry(EYE.r * 0.985, 0.012, 8, 40), rimS = new T.TorusGeometry(0.072, 0.007, 6, 24);
    for (const sx of [-1, 1] as const) {
      const e = mesh(eg, eyeM, this.head, sx * EYE.x, EYE.y, EYE.z); e.scale.set(EYE.r, EYE.r * 1.03, EYE.d); this.eyes.push(e); const ring = mesh(rimG, rimM, this.head, sx * EYE.x, EYE.y, EYE.z + 0.006); ring.rotation.y = sx * 0.2; ring.castShadow = false;
      const a = mesh(hl, dot1, this.head, 0, 0, 0), b = mesh(hl, dot1, this.head, 0, 0, 0); a.castShadow = b.castShadow = false; a.scale.set(0.03, 0.037, 0.013); b.scale.set(0.014, 0.016, 0.01); this.shines.push(a, b);
      const e2 = mesh(eg, eyeM, this.head, sx * 0.345, 0.105, 0.13); e2.scale.set(0.066, 0.076, 0.07); const r2 = mesh(rimS, rimM, this.head, sx * 0.352, 0.105, 0.132); r2.rotation.y = sx * 1.05; r2.castShadow = false; const e3 = mesh(eg, eyeM, this.head, sx * 0.29, 0.235, -0.04); e3.scale.setScalar(0.046);
      const h2 = mesh(hl, dot1, this.head, sx * 0.366 - 0.012, 0.14, 0.19); h2.scale.setScalar(0.013); h2.castShadow = false;
      // the shiny jaws and the fluffy feelers that wave under them
      const one = () => 1, jaw = mesh(skinOn(ell(0.07, 0.1, 0.06, 18), () => C(s.dark), one), jawM, this.head, sx * 0.075, -0.2, 0.24); jaw.rotation.x = 0.25;
      const p = new T.Group(); p.position.set(sx * 0.17, -0.17, 0.23); this.head.add(p); this.palps.push(p); const pg = ell(0.056, 0.054, 0.115, 16), h = hairs(); mesh(pg, pale, p, 0, 0, 0.07); furTo(h, pg, { n: 900, len: 0.085, wide: 0.004, lay: 1.3, comb: new T.Vector3(0, -0.35, 1), metal: 0, colour: () => C(s.pale).lerp(C(s.band), rnd() * 0.45) }, new T.Vector3(0, 0, 0.07)); furry(h, p);
    }
    // the back half: a plump egg on a narrow waist, in a short close coat
    const ag = ell(0.335, 0.315, 0.4, 44); this.abd.position.set(0, 0.02, -0.19); this.body.add(this.abd); const off = new T.Vector3(0, 0.02, -0.32);
    const pat = (p: T.Vector3) => { if (p.y < -0.12) return C(s.dark); if (s.pattern === 'stripe') return Math.sin(p.z * 26 + Math.abs(p.x) * 5) > 0.15 ? C(s.dark) : C(s.coat); if (s.pattern === 'spot') return Math.hypot(Math.abs(p.x) - 0.12, p.z + 0.02) < 0.085 || Math.hypot(Math.abs(p.x) - 0.09, p.z + 0.21) < 0.06 ? C(s.pale) : C(s.coat); if (s.pattern === 'suit') return Math.abs(Math.abs(p.x) - 0.17) < 0.05 ? C(s.dark) : C(s.coat); if (s.pattern === 'mask') return p.z > 0.2 ? C(s.dark) : Math.hypot(p.x, p.z + 0.06) < 0.12 ? C(s.band) : Math.hypot(p.x, p.z + 0.06) < 0.17 ? C(s.dark) : C(s.coat); if (s.pattern === 'saddle') return Math.abs(p.x) < 0.075 - p.z * 0.07 ? C(s.dark) : p.z > 0.27 ? C(s.pale) : C(s.coat); return p.z > 0.27 ? C(s.pale) : C(s.coat); };
    const shiny = (p: T.Vector3) => { const h = pat(p).getHex(); return h === s.coat ? 1 : h === s.dark ? 0.35 : 0.08; }; mesh(skinOn(ag, (p) => pat(p).multiplyScalar(0.26), shiny), back, this.abd, off.x, off.y, off.z);
    { const h = hairs(), tail = new T.Vector3(0, 0.05, -1); furTo(h, ag, { n: 11000, len: 0.056, wide: 0.0042, lay: 2.6, comb: tail, colour: pat }, off); furTo(h, ag, { n: 2200, len: 0.115, wide: 0.0026, lay: 1.25, comb: tail, edge: 1, metal: 0, colour: () => C(s.pale) }, off); furry(h, this.abd); }
    this.space.add(this.body);
    // eight slim jointed legs; the front pair, which does the talking, is longest and thickest, with pale paws
    const spec = [{ z: 0.2, home: [0.4, 0.58], a: 0.41, b: 0.46, r: 0.074 }, { z: 0.08, home: [0.58, 0.22], a: 0.28, b: 0.3, r: 0.06 }, { z: -0.04, home: [0.58, -0.18], a: 0.28, b: 0.3, r: 0.058 }, { z: -0.15, home: [0.47, -0.52], a: 0.32, b: 0.34, r: 0.06 }];
    spec.forEach((p0, i) => {
      const p = { z: p0.z * (0.7 + 0.3 * bd.size), home: [p0.home[0] * (0.35 + 0.65 * bd.legs), p0.home[1] * (0.35 + 0.65 * bd.legs)], a: p0.a * bd.legs, b: p0.b * bd.legs, r: p0.r * bd.thick };
      const f = limb(p.a, p.r * 1.06, p.r * 0.92, s, [0.7]), t = limb(p.b, p.r * 0.92, p.r * 0.5, s, [0.46, 0.8]), toeG = i ? ell(p.r * 0.5, p.r * 0.42, p.r * 0.72, 10) : ell(p.r * 0.72, p.r * 0.66, p.r * 0.86, 14), th = hairs(), tuft = i ? C(s.dark) : C(s.pale); furTo(th, toeG, { n: i ? 60 : 260, len: i ? 0.035 : 0.062, wide: 0.004, lay: 0.6, comb: new T.Vector3(0, 0, 1), metal: 0, colour: () => tuft.clone() }); const toeH = hairGeo(th); this.geos.push(f.core, f.hair, t.core, t.hair, toeG, toeH);
      for (const side of [-1, 1] as const) {
        const mk = (g: T.BufferGeometry, m: T.Material, hg2: T.BufferGeometry) => { const o = new T.Mesh(g, m), q = new T.Mesh(hg2, coatM); o.castShadow = this.shadow; o.frustumCulled = q.frustumCulled = false; o.add(q); this.space.add(o); return o; };
        this.legs.push({ side, pair: i, group: (((i % 2) ^ (side > 0 ? 1 : 0)) as 0 | 1), hip: new T.Vector3(side * 0.2, -0.07, p.z), home: new T.Vector2(side * p.home[0], p.home[1]), a: p.a, b: p.b, foot: new T.Vector3(), from: new T.Vector3(), to: new T.Vector3(), step: 1, dur: 0.1, femur: mk(f.core, legM, f.hair), tibia: mk(t.core, legM, t.hair), toe: mk(toeG, i ? clawM : pale, toeH), air: false });
      }
    });
  }
  /** put it down somewhere at once, feet and all */
  place(x: number, z: number, yaw: number) { for (const l of this.legs) { const w = this.home(l, x, z, yaw, 1); l.foot.set(w.x, this.ground(w.x, w.z), w.z); l.step = 1; l.air = false; } this.at.set(x, this.ground(x, z), z); }
  private home(l: Leg, x: number, z: number, yaw: number, spread: number) { const c = Math.cos(yaw), s = Math.sin(yaw), hx = l.home.x * spread, hz = l.home.y * (0.4 + 0.6 * spread); return this.v4.set(x + hx * c + hz * s, 0, z - hx * s + hz * c); }
  /** a squash from outside: a landing, a shove */
  punch(k: number) { this.squash.v -= k * 9; this.stretch.v += k * 5; }
  hitFlash(k: number) { this.flash.value = k; }
  /** the flash fades in real time, hit-stop or not */
  fade(dt: number) { this.flash.value *= Math.exp(-dt * 16); }
  headWorld(out: T.Vector3) { return this.head.getWorldPosition(out).add(new T.Vector3(0, 0.3, 0)); }

  update(d: Drive, dt: number) {
    dt = Math.min(dt, 0.05); this.time += dt; const t = this.time, { pose, k } = d, calm = this.reduced ? 0.4 : 1; if (pose !== this.lastPose) { if (pose === 'pounce') this.stretch.v += 4; if (pose === 'coil') { this.squash.v -= 5; this.abdP.v += 13; this.h.v -= 2.4; } if (pose === 'fake') this.squash.v -= 2; if (pose === 'puff') this.squash.v -= 5; if (pose === 'guard') { this.squash.v += 4; this.raiseL.v = this.raiseR.v = 26; this.pitch.v += 5; } if (pose === 'cock') { (d.arm === 1 ? this.raiseR : this.raiseL).v = 34; this.lean.v -= 9; this.roll.v += (d.arm ?? 1) * 4; } this.lastPose = pose; } // each tell is itself from its first frame
    // ---- what each pose asks for
    let H = 0.34, P = 0.05, R = 0, SQ = 1, L = 0, RL = 0, RR = 0, AP = 0.1, AY = 0, SP = 1, BIG = 1, ST = 1, palp = 1;
    const speed = Math.hypot(d.vx, d.vz);
    if (pose === 'idle') { if (speed > 0.3) { H = 0.33 + Math.abs(Math.sin(t * 24)) * 0.018; L = 0.03; } }
    else if (pose === 'groom') { H = 0.335 + Math.sin(t * 2.4) * 0.012; P = 0.05; AP = -0.02 + Math.max(0, Math.sin(t * 1.9)) * 0.05; palp = 3; } // waiting: all eight feet down, only the feelers and the tail end busy
    else if (pose === 'greet') { const s = Math.sin(t * 5.4); H = 0.25 + Math.abs(s) * 0.05; P = -0.04; R = s * 0.2; AP = 0.02; AY = s * 0.75; palp = 3; SP = 1.12; } // hello: a side-to-side sway, feet down
    else if (pose === 'guard') { H = 0.47; P = 0.44; L = -0.08; RL = 1 + Math.sin(t * 5.2) * 0.08; RR = 1 + Math.sin(t * 5.2 + 1.6) * 0.08; AP = -0.14; SP = 1.04; palp = 2.2; R = Math.sin(t * 2.6) * 0.05; }
    else if (pose === 'cross') { const s = Math.sin(t * 24), q = Math.sin(t * 12); H = 0.1 + Math.abs(q) * 0.42; P = 0.14; RL = 0.42 + Math.max(0, s) * 0.55; RR = 0.42 + Math.max(0, -s) * 0.55; R = q * 0.07; AY = q * 0.45; palp = 3; BIG = 1.1; } // bouncing on the spot, both front feet drumming
    else if (pose === 'win') { const s = Math.sin(t * 8); H = 0.46 + Math.abs(s) * 0.07; P = 0.36; RL = 1.05 + s * 0.25; RR = 1.05 - s * 0.25; R = s * 0.13; AY = s * 0.5; palp = 2.6; }
    else if (pose === 'coil') { const w = 7 + k * 13; H = 0.2 - k * 0.035; P = -0.2; L = -0.1 - k * 0.07; SQ = 0.9 - k * 0.06; AP = 0.64 + k * 0.2; /* rump right up: only a crouch that means it does this */ AY = Math.sin(t * w) * (0.2 + 0.2 * (1 - k * 0.5)) * calm; SP = 0.82; BIG = 1.12; palp = 0.2; if (k >= 1) { L += Math.sin(t * 70) * 0.008; H += Math.sin(t * 83) * 0.005; } }
    else if (pose === 'fake') { H = 0.2; P = -0.1; L = -0.04; SQ = 0.9; AP = -0.22; AY = 0; SP = 0.86; BIG = 1.02; palp = 3; } // down low, but the bottom is flat and still
    else if (pose === 'cock') { const a = d.arm ?? 1; H = 0.32; P = 0.4; L = -0.34; RL = a < 0 ? 1.2 : 0; RR = a > 0 ? 1.2 : 0; R = a * 0.22; AP = -0.16; palp = 0.2; SP = 1.1; } // leaning right back on one side, one arm drawn like a punch
    else if (pose === 'puff') { const s = Math.sin(t * 13); H = 0.17 + s * 0.03; P = 0.42 + s * 0.05; SQ = 0.98 + s * 0.13; AP = -0.3; SP = 1.45; BIG = 0.78; palp = 0; } // out of breath
    else if (pose === 'tap') { H = 0.29; P = -0.05; L = k < 0.55 ? 0.16 : 0.04; RL = RR = 0; ST = k < 0.5 ? 1.14 : 1; }
    else if (pose === 'pounce') { H = 0.36; P = lerp(0.55, -0.42, ease(clamp(k, 0, 1))); ST = 1.16; SQ = 0.95; AP = lerp(-0.25, 0.2, k); BIG = 1.1; palp = 0; }
    else if (pose === 'dizzy') { H = 0.46 + Math.sin(t * 14) * 0.02; SP = 0.6; P = 0.42 + Math.sin(t * 7) * 0.22; R = Math.cos(t * 7) * 0.5; L = Math.sin(t * 7) * 0.08; AP = 0.16; AY = Math.sin(t * 7) * 0.4; palp = 0.1; } // up on wobbly legs, close together, reeling round and round
    else if (pose === 'down') { H = 0.29; R = PI; P = 0; palp = 2; SP = 1; const w = d.stir ?? 0; R += w > 0 ? Math.sin(t * 17) * (0.55 + w * 0.45) : Math.sin(t * 9) * 0.08; H += w > 0 ? 0.05 + Math.abs(Math.cos(t * 17)) * 0.13 : 0; AP = 0.15; } // lying there; then rocking hard from side to side, and up he gets
    else if (pose === 'rise') { H = 0.42; R = 0; }
    else if (pose === 'out') { H = 0; P = -0.75; palp = 2.4; BIG = 1.14; }
    if (this.roll.x > PI * 0.6 && pose !== 'down') { /* turn the short way home */ }
    const inAir = pose === 'pounce' || pose === 'out' || pose === 'down' || (pose === 'rise' && k < 0.45) || (pose === 'tap' && d.alt > 0.09);
    // Raja's tempers stay on him after the stamping: bristling and hopping from foot to foot, or gone cold and swaying
    const tm = d.temper ?? 0; if (tm === 1) { BIG *= 1.05; if (pose === 'idle' || pose === 'groom') { H += Math.abs(Math.sin(t * 11)) * 0.06; AP = -0.02; AY = Math.sin(t * 11) * 0.22; } } else if (tm === 2) { BIG *= 0.86; if (pose === 'idle' || pose === 'groom') { R = Math.sin(t * 2.6) * 0.17; P = -0.03; palp = 0; } }
    this.hot.setRGB(...((tm === 1 ? [0.2 + Math.sin(t * 9) * 0.05, 0.035, 0] : tm === 2 ? [0.03, 0.02, 0.14] : [0, 0, 0]) as [number, number, number])); this.heat.value.lerp(this.hot, 1 - Math.exp(-dt * 5)); this.puffed = lerp(this.puffed, tm === 1 ? 1.07 : 1, 1 - Math.exp(-dt * 6));
    // ---- the little life: quick glances, a tilted head, feelers drumming, breath
    this.glance -= dt; if (this.glance <= 0) { this.glance = 0.5 + rnd() * (d.look ? 2.2 : 1.5); const still = pose === 'idle' || pose === 'groom' || pose === 'greet'; const a = still ? 1 : pose === 'guard' ? 0.4 : 0; this.gy = (rnd() - 0.5) * (d.look ? 0.25 : 1.1) * a; this.gr = rnd() < 0.45 ? (rnd() - 0.5) * 0.7 * a : 0; this.gp = (rnd() - 0.5) * 0.22 * a; }
    let hy = this.gy, hp = this.gp, hr = this.gr;
    if (d.look && pose !== 'down' && pose !== 'out') { const lx = d.look.x - d.x, lz = d.look.z - d.z, dir = Math.atan2(lx, lz) - d.yaw, w = Math.atan2(Math.sin(dir), Math.cos(dir)); hy += clamp(w, -0.6, 0.6); hp += clamp(-Math.atan2(d.look.y - this.at.y - 0.3, Math.hypot(lx, lz)), -0.5, 0.45) * 0.8; }
    if (pose === 'dizzy') { hy = Math.sin(t * 7 + 1) * 0.4; hr = Math.cos(t * 7) * 0.4; hp = -0.15; }
    if (pose === 'guard') hp += 0.3; if (pose === 'coil' || pose === 'fake') hp -= 0.1; if (pose === 'puff') hp -= 0.2; // the eyes stay on the rival
    // ---- springs
    const bd = this.bd, g0 = this.ground(d.x, d.z), e = 0.12, sx = (this.ground(d.x + e, d.z) - this.ground(d.x - e, d.z)) / (2 * e), sz = (this.ground(d.x, d.z + e) - this.ground(d.x, d.z - e)) / (2 * e);
    const cy = Math.cos(d.yaw), sy = Math.sin(d.yaw), slopeF = sx * sy + sz * cy, slopeR = sx * cy - sz * sy; this.air = lerp(this.air, inAir ? 1 : 0, 1 - Math.exp(-dt * 30));
    const hN = this.h.to(H, dt), pN = this.pitch.to(P, dt), rN = this.roll.to(R, dt), sq = clamp(this.squash.to(SQ, dt), 0.6, 1.4), ln = this.lean.to(L, dt), st = clamp(this.stretch.to(ST, dt), 0.75, 1.35), sp = this.spread.to(SP, dt), big = this.big.to(BIG, dt);
    this.raiseL.to(RL, dt); this.raiseR.to(RR, dt);
    const lift = pose === 'down' || pose === 'rise' ? Math.sin(clamp(Math.abs(rN) / PI, 0, 1) * PI) * 0.32 : 0, y = g0 * (pose === 'out' ? 0 : 1) + d.alt + hN * (0.45 * bd.legs + 0.55 * bd.size) + lift;
    this.at.set(d.x, g0 + d.alt, d.z); this.body.position.set(d.x + sy * ln, y, d.z + cy * ln); const wob = Math.sin(t * 3.1) * 0.008;
    this.body.rotation.set(-pN - Math.atan(slopeF) * (1 - this.air), d.yaw, rN + Math.atan(slopeR) * (1 - this.air), 'YXZ'); this.body.scale.set(((2 - sq) * 0.5 + 0.5 + wob) * bd.size * this.puffed, (sq - wob) * bd.size * this.puffed, st * bd.size);
    this.abd.rotation.set(this.abdP.to(AP, dt), this.abdY.to(AY, dt), 0); const br = 1 + Math.sin(t * 4.2) * 0.014; this.abd.scale.set(bd.abd[0] * br, bd.abd[1] * br, bd.abd[2] * br); this.head.scale.setScalar(bd.head);
    this.head.rotation.set(this.headP.to(hp, dt), this.headY.to(hy, dt), this.headR.to(hr, dt), 'YXZ');
    // the eyes widen, and their light slides as they look about
    const ex = clamp(-hy * 0.05, -0.03, 0.03), roam = pose === 'dizzy' ? 0.05 : 0; this.eyes.forEach((o, i) => { const s = i ? 1 : -1; o.scale.set(EYE.r * big, EYE.r * 1.03 * big, EYE.d * big); const rx = Math.sin(t * 9 + i * PI) * roam, ry = Math.cos(t * 9) * roam; this.shines[i * 2].position.set(s * EYE.x - 0.052 + ex + rx, EYE.y + 0.066 * big + ry, EYE.z + 0.106 * big); this.shines[i * 2 + 1].position.set(s * EYE.x + 0.058 + ex + rx, EYE.y - 0.06 * big + ry, EYE.z + 0.108 * big); });
    this.palps.forEach((p, i) => { const s = i ? 1 : -1, burst = Math.max(0, Math.sin(t * 1.7 + i)) * palp; p.rotation.set(0.55 - burst * 0.45 * Math.abs(Math.sin(t * 13 + i * 1.7)), -s * 0.3, 0); });
    this.body.updateMatrixWorld(true); this.m4.copy(this.space.matrixWorld).invert();
    // ---- the feet
    const other = [false, false]; for (const l of this.legs) if (l.step < 1) other[l.group] = true;
    for (const l of this.legs) {
      const raise = l.pair === 0 ? (l.side > 0 ? this.raiseR.x : this.raiseL.x) : 0, own = l.pair === 0 && raise > 0.08;
      if (inAir || own) {
        // a foot in the air reaches for a place in the body's own frame
        const w = this.v1;
        if (own && !inAir) { const g = pose === 'cock'; w.set(l.side * lerp(0.36, g ? 0.5 : 0.5, Math.min(1, raise)), lerp(-0.2, g ? 0.72 : 0.68, Math.min(1.2, raise)), lerp(0.62, g ? -0.28 : 0.5, Math.min(1, raise))); } // drawn right back over the head, clear of the body
        else if (pose === 'pounce') { const f = ease(clamp((k - 0.25) / 0.5, 0, 1)); if (l.pair < 2) w.set(l.side * (l.pair ? 0.5 : 0.27), lerp(-0.3, 0.06 - l.pair * 0.1, f), lerp(0.1 - l.pair * 0.3, 0.74 - l.pair * 0.3, f)); else w.set(l.side * 0.34, lerp(-0.12, -0.32, f), lerp(-0.92 + (3 - l.pair) * 0.22, -0.45 + (3 - l.pair) * 0.3, f)); }
        else if (pose === 'tap') { if (l.pair === 0) w.set(l.side * 0.17, 0.02, 0.76); else w.set(l.side * 0.42, -0.24, 0.35 - l.pair * 0.32); }
        else { const s = Math.sin(t * (pose === 'out' ? 11 : 14) + l.pair * 1.9 + (l.side > 0 ? 2.4 : 0)); w.set(l.home.x * (0.78 + s * 0.13), -0.42 + s * 0.13, l.home.y * 0.8 + Math.cos(t * 12 + l.pair) * 0.09); }
        if (own) w.multiplyScalar(0.3 + 0.7 * bd.legs); this.body.localToWorld(w).applyMatrix4(this.m4); l.foot.lerp(w, 1 - Math.exp(-dt * (own ? 26 : 30))); l.air = true; l.step = 1; if (pose !== 'out') l.foot.y = Math.max(l.foot.y, this.ground(l.foot.x, l.foot.z) + (own ? 0.05 : 0)); continue;
      }
      const home = this.home(l, d.x + sy * ln * 0.4, d.z + cy * ln * 0.4, d.yaw, sp); this.v2.set(home.x + d.vx * 0.075, 0, home.z + d.vz * 0.075);
      if (l.air) { l.air = false; l.from.copy(l.foot); l.to.copy(this.v2); l.step = 0; l.dur = 0.07; }
      const off = Math.hypot(l.foot.x - home.x, l.foot.z - home.z), lim = speed > 0.3 ? 0.13 : 0.06;
      if (l.step >= 1 && off > lim && (!other[1 - l.group] || off > 0.42)) { l.step = 0; l.dur = speed > 0.3 ? 0.075 : 0.11; l.from.copy(l.foot); l.to.copy(this.v2); other[l.group] = true; }
      if (l.step < 1) { l.step = Math.min(1, l.step + dt / l.dur); if (speed > 0.3) l.to.lerp(this.v2, 0.4); const q = ease(l.step); l.foot.lerpVectors(l.from, l.to, q); l.foot.y = lerp(l.from.y, this.ground(l.foot.x, l.foot.z), q) + Math.sin(q * PI) * 0.11; if (l.step >= 1) this.onStep?.(l.foot.x, l.foot.z); }
      else l.foot.y = this.ground(l.foot.x, l.foot.z);
    }
    for (const l of this.legs) this.solve(l, d);
  }
  /** two-bone IK from the hip to the ankle, the knee held up and out */
  private solve(l: Leg, d: Drive) {
    const hip = this.v1.copy(l.hip), pole = this.v2.set(l.side * (l.pair === 0 ? 0.75 : 1.05), 1.15, l.pair === 0 ? 0.35 : l.pair === 3 ? -0.45 : 0); this.body.localToWorld(hip).applyMatrix4(this.m4); pole.transformDirection(this.body.matrixWorld).transformDirection(this.m4);
    const ankle = this.v3.copy(l.foot); if (!l.air) ankle.y += 0.03; const dir = this.v4.subVectors(ankle, hip); let len = dir.length(); const max = (l.a + l.b) * 0.995; if (len > max) { ankle.copy(hip).addScaledVector(dir, max / len); if (l.air) l.foot.copy(ankle); len = max; dir.subVectors(ankle, hip); } len = Math.max(len, Math.abs(l.a - l.b) + 0.05); dir.normalize();
    const cosA = clamp((l.a * l.a + len * len - l.b * l.b) / (2 * l.a * len), -1, 1), sinA = Math.sqrt(1 - cosA * cosA); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const knee = new T.Vector3().copy(hip).addScaledVector(dir, cosA * l.a).addScaledVector(pole, sinA * l.a);
    l.femur.position.copy(hip); l.femur.quaternion.copy(this.q.setFromUnitVectors(this.up, new T.Vector3().subVectors(knee, hip).normalize()));
    l.tibia.position.copy(knee); l.tibia.quaternion.copy(this.q.setFromUnitVectors(this.up, new T.Vector3().subVectors(ankle, knee).normalize()));
    l.toe.position.copy(ankle); l.toe.rotation.set(0, d.yaw + l.side * 0.4, 0);
  }
  /** the highest of his front feet, in the world */
  tip() { let y = -9; for (const l of this.legs) if (l.pair === 0) y = Math.max(y, l.foot.y); return y; }
  /** for the checks: how far each planted foot is from the ground, and which feet are down */
  probe() { return this.legs.map((l) => ({ pair: l.pair, side: l.side, air: l.air, step: +l.step.toFixed(2), gap: +(l.foot.y - this.ground(l.foot.x, l.foot.z)).toFixed(3), x: +l.foot.x.toFixed(3), y: +l.foot.y.toFixed(3), z: +l.foot.z.toFixed(3) })); }
  dispose() { for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); this.space.removeFromParent(); }
}
