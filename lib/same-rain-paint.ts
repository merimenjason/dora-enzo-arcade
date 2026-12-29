// Same Rain's paint box: the painted sheets, the light that falls on them, and the cards that show them. Every painting
// was made in plain neutral light; tonight's neon, the shop lamps, 1965's low sun and the gold that comes up out of the
// water are all added here, so one painting can stand anywhere in the street. Where each piece is: lib/same-rain-art.ts.
import * as T from 'three/webgpu';
import { Fn, Loop, abs, attribute, clamp, dot, exp, float, floor, fract, length, max, mix, modelWorldMatrix, mx_noise_float, positionLocal, positionWorld, sin, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { ART } from './same-rain-art';
import type { Era } from './same-rain-game';
type V3 = ReturnType<typeof vec3>; type V4 = ReturnType<typeof vec4>; type F = ReturnType<typeof float>;
export type SheetId = keyof typeof ART & string;

/** the sheets, once each, for every scene */
export class Paints {
  private constructor(readonly tex: Record<string, T.Texture>) {}
  static async load() {
    const l = new T.TextureLoader(), tex: Record<string, T.Texture> = {};
    await Promise.all(Object.keys(ART).map(async (k) => { const t = await l.loadAsync(`/same-rain/${k}.webp`); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = k.endsWith('sky') ? T.MirroredRepeatWrapping : T.ClampToEdgeWrapping; if (k === 'paving') t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; tex[k] = t; }));
    return new Paints(tex);
  }
  /** for the pictures on the key caps, which are drawn in 2D */
  image(k: string) { return this.tex[k].image as CanvasImageSource; }
  dispose() { for (const t of Object.values(this.tex)) t.dispose(); }
}

export interface Lamp { x: number; y: number; z: number; /** how far it reaches, metres */ r: number; c: number; k: number }
/** something bright standing over the wet road, and the long broken streak it lays down on it: half its width, its colour, how strong */
export interface Streak { x: number; w: number; c: number; k: number }
/** how many streaks are on the road at once */
export const NS = 14;
const NL = 14, col = new T.Color();
/** the sheets that are leaves: tonight they shine wet, in 1965 the low sun comes through them */
const LEAFY = new Set(['plants', 'leaves', 'greattree', 'trees', 'fronts']);
/** one street's light: a sky from above, up to fourteen lamps, and the glow that comes up from the water */
export class Light {
  lo = uniform(new T.Color()); hi = uniform(new T.Color()); fogC = uniform(new T.Color()); fog = uniform(new T.Vector2(20, 110)); /** x, strength, how fast it dies away with height, how much of it is everywhere */ under = uniform(new T.Vector4(0, 0, 0.55, 0.3)); underC = uniform(new T.Color(0xffb040)); rim = uniform(new T.Color()); flash = uniform(0);
  private pos = Array.from({ length: NL }, () => new T.Vector4(0, 0, 0, 1)); private tint = Array.from({ length: NL }, () => new T.Vector4()); uPos = uniformArray(this.pos); uTint = uniformArray(this.tint); lamps: Lamp[] = []; streaks: Streak[] = []; /** seconds, and how hard it rains: for the light that runs along wet edges */ time = uniform(0); wet = uniform(0); /** where the pair stand on wet ground, and how strongly it rings under them */ feet = uniform(new T.Vector2(0, 0)); private sPos = Array.from({ length: NS }, () => new T.Vector4(0, 1, 0, 0)); private sTint = Array.from({ length: NS }, () => new T.Vector4()); uSp = uniformArray(this.sPos); uSt = uniformArray(this.sTint); flicker: ((l: Lamp, i: number) => number) | null = null;
  constructor(readonly era: Era) {
    const now = era === 'now'; this.lo.value.setRGB(...(now ? [0.3, 0.33, 0.62] : [1.12, 0.86, 0.6]) as [number, number, number]); this.hi.value.setRGB(...(now ? [0.17, 0.24, 0.55] : [1.16, 0.98, 0.76]) as [number, number, number]); this.fogC.value.setRGB(...(now ? [0.06, 0.11, 0.25] : [1.0, 0.74, 0.4]) as [number, number, number]); this.fog.value.set(now ? 20 : 33, now ? 74 : 150); this.rim.value.setRGB(...(now ? [0.42, 0.55, 0.95] : [1.0, 0.78, 0.4]) as [number, number, number]);
  }
  /** the fourteen nearest lamps are the ones that count; the rest are well off the picture */
  pick(cx: number) {
    const l = this.lamps.map((q, i) => ({ q, i, d: Math.abs(q.x - cx) })).sort((a, b) => a.d - b.d);
    for (let i = 0; i < NL; i++) { const e = l[i]; if (!e) { this.tint[i].set(0, 0, 0, 0); continue; } const k = e.q.k * (this.flicker ? this.flicker(e.q, e.i) : 1); this.pos[i].set(e.q.x, e.q.y, e.q.z, 1 / (e.q.r * e.q.r)); col.set(e.q.c); this.tint[i].set(col.r * k, col.g * k, col.b * k, e.q.r); }
    const s = this.streaks.map((q) => ({ q, d: Math.abs(q.x - cx) - q.w * 2 })).sort((a, b) => a.d - b.d); for (let i = 0; i < NS; i++) { const e = s[i]?.q; if (!e) { this.sTint[i].set(0, 0, 0, 0); continue; } this.sPos[i].set(e.x, 1 / (e.w * e.w), 0, 0); col.set(e.c); this.sTint[i].set(col.r * e.k, col.g * e.k, col.b * e.k, 0); }
  }
  /** what falls on a point of a card */
  at(P: V3): V3 {
    return Fn(() => {
      const y = abs(P.y), L = mix(vec3(this.lo as unknown as V3), vec3(this.hi as unknown as V3), smoothstep(0, 8, y)).toVar();
      Loop(NL, ({ i }) => { const q = this.uPos.element(i) as unknown as V4, c = this.uTint.element(i) as unknown as V4, d = vec3(P.x, y, P.z).sub(q.xyz).mul(vec3(1, 1, 0.7)); L.addAssign(c.rgb.mul(exp(dot(d, d).mul(q.w).negate()))); });
      const u = this.under as unknown as V4, dx = P.x.sub(u.x); L.addAssign(vec3(this.underC as unknown as V3).mul(u.y).mul(exp(y.mul(u.z).negate())).mul(smoothstep(-7, -0.5, P.z)).mul(u.w.add(exp(dx.mul(dx).mul(-0.035)))));
      return L.add(this.flash);
    })() as unknown as V3;
  }
  /** long streaks of the lights behind, broken up by the ripples: for wet ground. `d`: metres towards us, however they are counted */
  shine(X: F, d: F, small: F): V3 {
    return Fn(() => {
      const t = this.time as unknown as F, wob = sin(d.mul(small.mul(7)).add(t.mul(1.7)).add(X.mul(0.6))).mul(0.13), o = vec3(0, 0, 0).toVar();
      Loop(NS, ({ i }) => { const q = this.uSp.element(i) as unknown as V4, c = this.uSt.element(i) as unknown as V4, dx = X.sub(q.x).add(wob); o.addAssign(c.rgb.mul(exp(dx.mul(dx).mul(q.y).negate()))); });
      const n = mx_noise_float(vec3(X.mul(0.9), d.mul(small.mul(3.9)).add(t.mul(0.35)), t.mul(0.22))).mul(0.5).add(0.5), f = mx_noise_float(vec3(X.mul(2.2), d.mul(small.mul(10)), t.mul(0.5))).mul(0.5).add(0.5);
      return o.mul(smoothstep(0.4, 0.62, n).mul(0.85).add(smoothstep(0.55, 0.68, f).mul(1.15)).add(0.07));
    })() as unknown as V3;
  }
  /** thin gold rings, one inside another, always opening round the pair's feet. `d`: metres down the screen */
  rings(X: F, d: F): V3 {
    return Fn(() => {
      const f = this.feet as unknown as ReturnType<typeof vec2>, t = this.time as unknown as F, l = length(vec2(X.sub(f.x), d.mul(6.8))), a = fract(l.mul(1.25).sub(t.mul(0.42))).sub(0.5), b = fract(l.mul(0.55).sub(t.mul(0.24))).sub(0.5);
      return vec3(1.25, 0.9, 0.46).mul(exp(a.mul(a).mul(-420)).mul(0.62).add(exp(b.mul(b).mul(-1500))).mul(exp(l.mul(-0.5))).mul(smoothstep(0.2, 0.7, l)).mul(f.y));
    })() as unknown as V3;
  }
  /** low sun on moving water: small flat sparks that come and go */
  glitter(X: F, d: F): F { const t = this.time as unknown as F, q = vec2(X.mul(3.4).add(floor(d).mul(0.37)), d), id = floor(q), f = fract(q).sub(0.5), h = fract(sin(id.x.mul(127.1).add(id.y.mul(311.7))).mul(43758.5453)), k = sin(t.mul(h.mul(3).add(2)).add(h.mul(40))).mul(0.5).add(0.5); return exp(f.x.mul(f.x).mul(-22).add(f.y.mul(f.y).mul(-16))).mul(step(0.7, h)).mul(k.mul(k).mul(k)) as unknown as F; }
  /** rain bursting on an edge: a bright line that is never the same twice */
  bead(P: V3): F { const t = this.time as unknown as F, c = floor(vec3(P.x.mul(11), P.y.mul(11), P.z)), h = fract(sin(c.x.mul(12.9898).add(c.y.mul(78.233)).add(floor(t.mul(8).add(c.x.mul(0.37))).mul(3.71))).mul(43758.5453)); return float(1).add(smoothstep(0.62, 1, h).mul(2.6).mul(this.wet as unknown as F)) as unknown as F; }
  /** thicker the further back it stands, wherever the camera has got to */
  haze(c: V3): V3 { const f = this.fog as unknown as ReturnType<typeof vec2>; return mix(c, vec3(this.fogC as unknown as V3), smoothstep(f.x, f.y, float(20).sub(positionWorld.z)).mul(0.92)) as unknown as V3; }
}

/** a growing thing's own clock: how much of the painting has been drawn, out from its root */
export interface Grow { k: ReturnType<typeof uniform>; /** the root, in the card, 0..1 */ x: number; y: number; /** the card's width to its height */ asp: number; c?: number }
export interface Paint { glow?: number; rim?: number; bright?: number; grow?: Grow; opaque?: boolean; tint?: number; /** never hazed: what is right up against the glass */ near?: boolean; /** lights its brightest dots, 0..1 */ bulb?: ReturnType<typeof uniform>; /** keep its own material */ own?: boolean }

export class Painter {
  private mats = new Map<string, T.MeshBasicNodeMaterial>(); private all: T.Material[] = [];
  constructor(readonly paints: Paints, readonly light: Light) {}
  dispose() { for (const m of this.all) m.dispose(); }
  material(sheet: string, o: Paint = {}) {
    const key = o.grow || o.bulb || o.own ? '' : sheet + JSON.stringify(o); const had = key && this.mats.get(key); if (had) return had;
    const m = new T.MeshBasicNodeMaterial({ transparent: !o.opaque, depthWrite: !!o.opaque, side: T.DoubleSide, fog: false }), tx = this.paints.tex[sheet], li = this.light, now = li.era === 'now', px = vec2(1 / ART[sheet].w, 1 / ART[sheet].h), tint = new T.Color(o.tint ?? 0xffffff);
    const L = varying(li.at(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz as unknown as V3)) as unknown as V3;
    m.colorNode = Fn(() => {
      const t = texture(tx, uv()), a = t.a.toVar(), b = t.rgb.mul(vec3(tint.r, tint.g, tint.b)).toVar(), c = b.mul(L).mul(o.bright ?? 1).toVar();
      if (o.rim) { const up = texture(tx, uv().add(px.mul(vec2(o.rim * 0.5, o.rim)))).a; c.addAssign(b.add(0.12).mul(vec3(li.rim as unknown as V3)).mul(float(1).sub(up)).mul(li.bead(positionWorld as unknown as V3)).mul(0.9)); }
      if (LEAFY.has(sheet) && !o.near) {
        // each leaf stands off the one behind it: what is brighter than its surroundings is an edge or a rib, and catches the light
        const lum = vec3(0.3, 0.55, 0.15), hp = clamp(dot(t.rgb, lum).sub(dot((texture(tx, uv()) as unknown as { bias(n: number): typeof t }).bias(3.2).rgb, lum)), -0.2, 0.4); c.mulAssign(hp.mul(now ? 1.4 : 1.5).add(now ? 1 : 1.12)); const g = smoothstep(0.02, 0.16, b.g.sub(b.b));
        if (now) c.addAssign(vec3(0.34, 0.5, 0.86).mul(max(hp, 0)).mul(1.5).mul(li.bead(positionWorld as unknown as V3).mul(0.4).add(0.6)));
        else { const sun = smoothstep(0.3, 0.8, sin(positionWorld.x.mul(1.1).add(sin(positionWorld.y.mul(1.7).add(positionWorld.z))).add(positionWorld.y.mul(0.6))).mul(0.5).add(0.5)); c.addAssign(b.mul(vec3(1.3, 1.05, 0.05)).mul(g).mul(sun.mul(0.8).add(0.16))); c.addAssign(vec3(1.7, 1.15, 0.36).mul(max(hp.sub(0.03), 0)).mul(sun.mul(1.6).add(0.6))); }
      }
      if (o.glow) { const w = smoothstep(0.14, 0.42, b.r.sub(b.b)).mul(smoothstep(0.42, 0.8, b.r)); c.addAssign(b.mul(vec3(1.5, 1.15, 0.7)).mul(w).mul(o.glow)); }
      if (o.bulb) { const v = max(max(b.r, b.g), b.b), on = o.bulb as unknown as F; c.addAssign(b.mul(smoothstep(0.42, 0.72, v)).mul(on).mul(2.6)); }
      if (o.grow) {
        const g = o.grow, l = attribute('luv', 'vec2') as unknown as ReturnType<typeof vec2>, k = g.k as unknown as F, R = Math.max(Math.hypot(g.x * g.asp, 1), Math.hypot((1 - g.x) * g.asp, 1)), d = length(l.sub(vec2(g.x, g.y)).mul(vec2(g.asp / R, 1 / R))).add(mx_noise_float(vec3(l.x.mul(g.asp * 14), l.y.mul(14), 3)).mul(0.035)), e = d.sub(k), live = step(k, 0.985);
        a.mulAssign(smoothstep(0.004, -0.012, e).mul(live).add(float(1).sub(live))); c.addAssign(vec3(1.9, 1.15, 0.35).mul(exp(e.mul(e).mul(-900))).mul(live).mul(smoothstep(0.16, 0.42, k)).mul(g.c ? 0.26 : 0.9));
      }
      return vec4(o.near ? c : li.haze(c as unknown as V3), a);
    })();
    if (o.opaque) m.alphaTest = 0.5; this.all.push(m); if (key) this.mats.set(key, m); return m;
  }
}

/** a flat card with one piece of a sheet on it, standing on y = 0, its middle at x = 0 */
export function cardGeo(sheet: string, name: string, w: number, h: number, o: { sx?: number; sy?: number; /** only this part of the piece, 0..1 across */ u0?: number; u1?: number; flip?: boolean; ax?: number } = {}) {
  const S = ART[sheet], q = S.r[name]; if (!q) throw new Error(`no ${name} in ${sheet}`); const [x, y, pw, ph] = q, g = new T.PlaneGeometry(w, h, o.sx ?? 5, o.sy ?? 5), p = g.attributes.uv as T.BufferAttribute, l = new Float32Array(p.count * 2), a = o.u0 ?? 0, b = o.u1 ?? 1;
  for (let i = 0; i < p.count; i++) { const u0 = p.getX(i), v = p.getY(i), u = a + (b - a) * (o.flip ? 1 - u0 : u0); l[i * 2] = u; l[i * 2 + 1] = v; p.setXY(i, (x + 0.5 + u * (pw - 1)) / S.w, 1 - (y + 0.5 + (1 - v) * (ph - 1)) / S.h); }
  g.setAttribute('luv', new T.BufferAttribute(l, 2)); g.translate(w * (0.5 - (o.ax ?? 0.5)), h / 2, 0); return g;
}
export const aspect = (sheet: string, name: string) => { const [, , w, h] = ART[sheet].r[name]; return w / h; };
export interface CardOpt extends Paint { h?: number; w?: number; flip?: boolean; sx?: number; sy?: number; u0?: number; u1?: number; ax?: number; y?: number; rz?: number; /** also shown under the wet pavement */ mirror?: boolean }
/** a card in the street. Give its height or its width; the other follows from the painting. */
export function card(p: Painter, into: T.Object3D, sheet: string, name: string, x: number, z: number, o: CardOpt = {}) {
  const k = aspect(sheet, name) * ((o.u1 ?? 1) - (o.u0 ?? 0)), h = o.h ?? (o.w ?? 1) / k, w = o.w ?? h * k, { glow, rim, bright, grow, opaque, tint, near, bulb, own } = o, mat = p.material(sheet, { glow, rim, bright, grow, opaque, tint, near, bulb, own }), geo = cardGeo(sheet, name, w, h, o), m = new T.Mesh(geo, mat);
  m.position.set(x, o.y ?? 0, z); m.rotation.z = o.rz ?? 0; into.add(m);
  if (o.mirror) { const r = new T.Mesh(geo, mat); r.position.set(x, -(o.y ?? 0), z - 0.01); r.rotation.z = -(o.rz ?? 0); r.scale.y = -1; r.renderOrder = -2; into.add(r); m.userData.under = r; }
  return m;
}

/** soft lights that only add: lamps, bulbs, headlights */
export class Glows {
  mesh: T.InstancedMesh; n = 0; private o = new T.Object3D(); private c = new T.Color();
  constructor(into: T.Object3D, readonly max: number, hard = 0) {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); m.colorNode = Fn(() => { const d = length(uv().sub(0.5)).mul(2), s = exp(d.mul(d).mul(-5)).mul(smoothstep(1, 0.7, d)); return vec4(vec3(1).mul(hard ? s.add(smoothstep(0.3, 0.16, d).mul(hard)) : s), 1); })();
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), m, max); this.mesh.frustumCulled = false; this.o.scale.setScalar(0); this.o.updateMatrix(); for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.c.set(0)); } into.add(this.mesh);
  }
  set(i: number, x: number, y: number, z: number, s: number, c: number, k: number) { this.o.position.set(x, y, z); this.o.scale.setScalar(s); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.c.set(c).multiplyScalar(k)); this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  add(x: number, y: number, z: number, s: number, c: number, k: number) { if (this.n < this.max) this.set(this.n++, x, y, z, s, c, k); }
}

/** one painted person, frame by frame. The point under the middle of the body stands on the street. */
export class Sprite {
  root = new T.Group(); /** turns about the middle of the body */ pivot = new T.Group(); mesh: T.Mesh; private A = uniform(new T.Vector4()); private B = uniform(new T.Vector4()); private mixK = uniform(0); private lift = uniform(0.3); private alpha = uniform(1); frame = ''; readonly sheet: string; private mid: number; size: [number, number] = [1, 1]; mat: T.MeshBasicNodeMaterial;
  constructor(p: Painter, sheet: string, o: { mid?: number; lift?: number; rim?: number; tone?: number; /** this one is a reflection in a wet road: broken by the rain, and gone a little way down */ wet?: boolean } = {}) {
    this.sheet = sheet; this.mid = o.mid ?? 0.85; this.lift.value = o.lift ?? 0.34; const m = this.mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false }), tx = p.paints.tex[sheet], li = p.light, S = ART[sheet], L = varying(li.at(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz as unknown as V3)) as unknown as V3, rim = o.rim ?? 5;
    m.colorNode = Fn(() => {
      const a = this.A as unknown as V4, b = this.B as unknown as V4, u = o.wet ? clamp(uv().add(vec2(sin(uv().y.mul(46).add((li.time as unknown as F).mul(5))).mul(0.014).mul(uv().y.mul(2).add(0.4)), 0)), 0.004, 0.996) : uv(), t1 = texture(tx, a.xy.add(u.mul(a.zw))), t2 = texture(tx, b.xy.add(u.mul(b.zw))), t = mix(t1, t2, this.mixK), up = texture(tx, a.xy.add(u.mul(a.zw)).add(vec2(rim * 0.5 / S.w, rim / S.h))).a;
      // people are never lost in the dark: part of their light is their own
      const c = t.rgb.mul(o.tone ?? 1).mul(mix(L, vec3(1.0, 0.98, 1.0), this.lift)).toVar(); c.addAssign(t.rgb.add(0.1).mul(vec3(li.rim as unknown as V3)).mul(float(1).sub(up)).mul(li.bead(positionWorld as unknown as V3)).mul(0.75)); return vec4(li.haze(c as unknown as V3), t.a.mul(this.alpha).mul(o.wet ? smoothstep(0.8, 0.04, uv().y).mul(0.92).mul(sin(uv().y.mul(90).sub((li.time as unknown as F).mul(3))).mul(0.14).add(0.86)) : 1));
    })();
    this.mesh = new T.Mesh(new T.PlaneGeometry(1, 1, 3, 5).translate(0.5, 0.5, 0), m); this.mesh.frustumCulled = false; this.pivot.position.y = this.mid; this.pivot.add(this.mesh); this.root.add(this.pivot);
  }
  has(f: string) { return !!ART[this.sheet].r[f]; }
  private rect(f: string, to: T.Vector4) { const S = ART[this.sheet], q = S.r[f] ?? ART[this.sheet].r.out; to.set(q[0] / S.w, 1 - (q[1] + q[3]) / S.h, q[2] / S.w, q[3] / S.h); return q; }
  /** show a frame, or something between two that share an outline */
  show(f: string, g?: string, k = 0) { this.frame = f; const q = this.rect(f, this.A.value as T.Vector4); if (g) this.rect(g, this.B.value as T.Vector4); this.mixK.value = g ? k : 0; const [, , w, h, ax, ay, s] = q; this.size = [w * s, h * s]; this.mesh.scale.set(w * s, h * s, 1); this.mesh.position.set(-ax * s, ay * s - h * s - this.mid, 0); }
  set fade(v: number) { this.alpha.value = v; }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
