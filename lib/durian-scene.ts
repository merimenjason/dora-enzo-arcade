// Durian Runtuh: drawing only. Three.js on the WebGPU renderer (WebGL 2 by itself where there is none). Dora and Enzo are
// the painted 3D models in their orchard clothes, one clip per action; the durians, the trees, the lorry, the macaques and
// the boars are built here and wear textures Codex painted. The camera never turns: it looks down the clearing and only
// leans a little after Dora, so a direction key always means the same way on screen. Rules in lib/durian-game.ts.
import * as T from 'three/webgpu';
import { toonOutlinePass, normalView, positionViewDirection, dot, pow, float, vec3, max as tmax } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COCO_R, DORA_CLIPS, ENZO_CLIPS, HALF_X, HALF_Z, LORRY, THROW_T, TPS, rng, type DurianGame, type Ev, type Kind } from './durian-game';

const PI = Math.PI, art = (n: string) => `/art/durian/${n}`;
const DORA = 2.05, ENZO = 2.05, ENZO_AT = { x: LORRY.x - 1.15, y: 0.9, z: LORRY.z + 0.02, face: 0.9 };
const LAYER = 0.54, DROP_FROM = 9, RING: Record<Kind, number> = { durian: 0xd8ff5a, gold: 0xff9a00, coconut: 0xff3a2a };
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
type Fig = { root: T.Object3D; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; head: T.Object3D | null };
type Beast = { root: T.Group; legs: T.Object3D[]; body: T.Object3D; loot?: T.Object3D; tail?: T.Object3D; stars: T.Sprite[] };
type Fx = { s: T.Sprite | T.Mesh; life: number; max: number; v: T.Vector3; spin: number; grow: number; flat: boolean };
export interface Tags { dora: [number, number]; lorry: [number, number]; target: [number, number] | null }

export class DurianScene {
  backend: 'webgpu' | 'webgl2' = 'webgl2';
  private r: T.WebGPURenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(40, 16 / 9, 0.1, 200); private pipe!: T.RenderPipeline;
  private tex = new T.TextureLoader(); private loader = new GLTFLoader(); private ramp: T.DataTexture;
  private dora!: Fig; private enzo!: Fig; private geo!: T.BufferGeometry; private mats!: Record<Kind, T.Material>; private coco!: T.BufferGeometry;
  private drops = new Map<number, { o: T.Object3D; ring: T.Mesh; ghost: T.Mesh; disc: T.Mesh }>(); private boars = new Map<number, Beast & { lane: T.Mesh }>(); private macs = new Map<number, Beast>(); private shots = new Map<number, T.Object3D>();
  private pile: T.Object3D[] = []; private basket!: T.Object3D; private heap: T.Object3D[] = []; private heapN = 0; private bed!: T.Group;
  private sway = { x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0 }; private fx: Fx[] = []; private fxTex: Record<string, T.Texture> = {}; private now = 0; private shake = 0; private face = 0; private efa = 0.9;
  private ringGeo = new T.RingGeometry(0.9, 1.05, 48).rotateX(-PI / 2); private discGeo = new T.CircleGeometry(1, 40).rotateX(-PI / 2); private camX = 0; private fireflies: T.Mesh[] = []; private lamp!: T.PointLight; private tmp = new T.Vector3();
  private furB!: T.Material; private furM!: T.Material; private faceB!: T.Material; private faceM!: T.Material; private bob = 0; private pop = 0;

  static async create(canvas: HTMLCanvasElement) { const r = new T.WebGPURenderer({ canvas, antialias: true }); await r.init(); const s = new DurianScene(r); await s.load(); s.resize(); return s; }
  private constructor(r: T.WebGPURenderer) {
    this.r = r; this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene.background = new T.Color(0x14283c); this.scene.fog = new T.Fog(0x1c3a48, 24, 60);
    this.ramp = new T.DataTexture(new Uint8Array([125, 125, 125, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1); this.ramp.minFilter = this.ramp.magFilter = T.NearestFilter; this.ramp.generateMipmaps = false; this.ramp.needsUpdate = true;
    this.hemi = new T.HemisphereLight(0xd0e2ff, 0x5a7a60, 2.1); this.scene.add(this.hemi);
    const moon = new T.DirectionalLight(0xcfe0ff, 2.0); moon.position.set(5, 14, 6); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); const c = moon.shadow.camera; c.left = -13; c.right = 13; c.top = 10; c.bottom = -10; c.far = 40; moon.shadow.bias = -0.0008; this.moon = moon; this.scene.add(moon, moon.target);
    this.lamp = new T.PointLight(0xffb45a, 7, 9, 1.4); this.lamp.position.set(LORRY.x + 0.6, 4.6, LORRY.z + 2); this.scene.add(this.lamp);
    this.pipe = new T.RenderPipeline(r); this.pipe.outputNode = toonOutlinePass(this.scene, this.cam, new T.Color(0x14100c), 0.0026); this.loader.setMeshoptDecoder(MeshoptDecoder);
  }
  resize() { const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1.6 ? 47 : 40; this.cam.updateProjectionMatrix(); }
  dispose() { this.r.dispose(); }
  private t(n: string, u = 0, v = u) { const t = this.tex.load(art(n)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (u) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(u, v); } return t; }
  private toon(map: T.Texture | null, color = 0xffffff, rim = 0.25) {
    const m = new T.MeshToonNodeMaterial({ color, gradientMap: this.ramp }); if (map) m.map = map;
    (m as unknown as { emissiveNode: unknown }).emissiveNode = vec3(0.75, 0.85, 1).mul(pow(float(1).sub(tmax(dot(normalView, positionViewDirection), float(0))), float(2.6)).mul(rim)); return m;
  }
  private std(map: T.Texture, rough = 0.9, color = 0xffffff) { return new T.MeshStandardNodeMaterial({ map, roughness: rough, color }); }
  private mesh(g: T.BufferGeometry, m: T.Material, p: [number, number, number], into: T.Object3D, s: [number, number, number] = [1, 1, 1]) { const o = new T.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.castShadow = true; into.add(o); return o; }
  private fig(g: GLTF, size: number, tint: number): Fig {
    const root = g.scene, mixer = new T.AnimationMixer(root), actions = new Map<string, T.AnimationAction>(); let head: T.Object3D | null = null;
    root.traverse((o) => {
      if (o.name === 'head' && (o as T.Bone).isBone) head = o;
      const m = o as T.Mesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const old = m.material as T.MeshStandardMaterial;
      m.material = old.name === 'whisker' || old.name === 'shine' ? new T.MeshBasicNodeMaterial({ color: old.color }) : this.toon(old.map, old.map ? tint : old.color.getHex(), 0.1);
    });
    for (const c of g.animations) actions.set(c.name, mixer.clipAction(c)); root.scale.setScalar(size); this.scene.add(root); return { root, mixer, actions, cur: '', head };
  }
  clips() { return { dora: [...this.dora.actions.keys()], enzo: [...this.enzo.actions.keys()] }; }
  playing() { return { dora: this.dora.cur, enzo: this.enzo.cur }; }
  counts() { return { drops: this.drops.size, boars: this.boars.size, macs: this.macs.size, pile: this.pile.length, heap: this.heapN }; }
  /** a durian: a fat egg with a hundred real thorns on it */
  private thorny() {
    const parts: T.BufferGeometry[] = [new T.SphereGeometry(0.29, 18, 14)], N = 64, up = new T.Vector3(0, 1, 0), q = new T.Quaternion();
    for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.39996, s = Math.sqrt(1 - y * y), n = new T.Vector3(Math.cos(a) * s, y, Math.sin(a) * s), c = new T.ConeGeometry(0.085, 0.13, 6); c.applyQuaternion(q.setFromUnitVectors(up, n)); c.translate(n.x * 0.31, n.y * 0.31, n.z * 0.31); parts.push(c); }
    const stem = new T.CylinderGeometry(0.03, 0.045, 0.18, 8); stem.translate(0, 0.4, 0); parts.push(stem); const g = mergeGeometries(parts); g.scale(1, 1.06, 1); return g;
  }
  private fruit(k: Kind) { const o = new T.Mesh(k === 'coconut' ? this.coco : this.geo, this.mats[k]); o.castShadow = true; if (k === 'gold') o.scale.setScalar(1.25); return o; }
  private async load() {
    const [d, e] = await Promise.all(['dora', 'enzo'].map((n) => this.loader.loadAsync(art(`${n}.glb`)))); this.dora = this.fig(d, DORA, 0xe0d0b8); this.enzo = this.fig(e, ENZO, 0xa8a8b0);
    const husk = this.t('husk.webp', 2), bark = this.t('bark.webp', 2, 4), furB = this.t('furboar.webp', 2), furM = this.t('furmac.webp', 2);
    this.geo = this.thorny(); this.coco = new T.SphereGeometry(0.3, 18, 14);
    const gold = this.toon(husk, 0xffd23a, 0.9); gold.emissive = new T.Color(0x6a4600); this.mats = { durian: this.toon(husk, 0xf0ffc0, 0.35), gold, coconut: this.toon(this.t('coco.webp', 1), 0xffffff, 0.3) };
    this.furB = this.toon(furB, 0xffe8d8, 0.15); this.furM = this.toon(furM, 0xffffff, 0.15);
    this.faceB = new T.MeshBasicNodeMaterial({ map: this.t('faceboar.webp'), transparent: true }); this.faceM = new T.MeshBasicNodeMaterial({ map: this.t('facemac.webp'), transparent: true });
    for (const n of ['fx-splat', 'fx-star', 'fx-puff']) this.fxTex[n] = this.t(`${n}.webp`);
    const floor = new T.Mesh(new T.PlaneGeometry(90, 60), this.std(this.t('floor.webp', 18, 12), 1, 0xe0f0f0)); floor.rotation.x = -PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    const back = new T.Mesh(new T.PlaneGeometry(64, 18), (this.back = new T.MeshBasicNodeMaterial({ map: this.t('backdrop.webp'), fog: false }))); back.position.set(0, 3.6, -22); this.scene.add(back);
    this.trees(bark); this.lorry(); this.ring();
    const rat = this.std(this.t('rattan.webp', 3, 1), 0.9); this.basket = new T.Group(); this.mesh(new T.CylinderGeometry(0.4, 0.28, 0.22, 24, 1, true), rat, [0, 0, 0], this.basket); this.mesh(new T.CircleGeometry(0.34, 24).rotateX(-PI / 2), rat, [0, -0.08, 0], this.basket); this.mesh(new T.TorusGeometry(0.4, 0.04, 8, 28).rotateX(PI / 2), rat, [0, 0.12, 0], this.basket); rat.side = T.DoubleSide; this.scene.add(this.basket);
  }
  private trees(bark: T.Texture) {
    const r = rng(77), tm = this.std(bark, 1), leaf = new T.MeshToonNodeMaterial({ map: this.t('leafcard.webp'), alphaTest: 0.4, side: T.DoubleSide, gradientMap: this.ramp, color: 0xffffff }), g = new T.CylinderGeometry(0.28, 0.46, 9, 12), lg = new T.PlaneGeometry(3.6, 3.6);
    const spots: [number, number][] = []; for (let x = -17; x <= 17; x += 4.6) spots.push([x + (r() - 0.5) * 1.6, -HALF_Z - 2.4 - r() * 2]); for (const s of [-1, 1]) for (const z of [-3.4, 0.2, 3.8]) spots.push([s * (HALF_X + 2.9 + r() * 1.4), z]);
    for (const [x, z] of spots) {
      const t = new T.Group(); t.position.set(x, 0, z); this.mesh(g, tm, [0, 4.5, 0], t, [1, 1, 1]).rotation.z = (r() - 0.5) * 0.1;
      for (let k = 0; k < 7; k++) { const l = this.mesh(lg, leaf, [(r() - 0.5) * 3.2, 6.2 + r() * 3, (r() - 0.5) * 2], t); l.rotation.set((r() - 0.5) * 0.7, (r() - 0.5) * 1.2, r() * 6); l.castShadow = false; }
      for (let k = 0; k < 2; k++) { const f = this.fruit('durian'); f.position.set((r() - 0.5) * 2.4, 3.3 + r() * 1.6, 0.6 + r() * 0.6); t.add(f); }
      this.scene.add(t);
    }
    const fm = new T.MeshBasicNodeMaterial({ color: 0xffe88a }), fg = new T.SphereGeometry(0.035, 8, 6); for (let k = 0; k < 26; k++) { const f = new T.Mesh(fg, fm); f.position.set((r() - 0.5) * 24, 0.6 + r() * 3, -HALF_Z - 1 + (r() - 0.5) * 5); this.scene.add(f); this.fireflies.push(f); }
  }
  private lorry() {
    const L = new T.Group(); L.position.set(LORRY.x - 1.5, 0, LORRY.z - 1.15); const blue = this.std(this.t('metal.webp', 1), 0.6), wood = this.std(this.t('wood.webp', 1), 0.9), dark = new T.MeshStandardNodeMaterial({ color: 0x1c1c20, roughness: 0.8 }), B = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
    this.mesh(B(1.9, 1.5, 1.2), blue, [0, 1.15, -2.1], L); this.mesh(B(1.7, 0.6, 1.0), new T.MeshStandardNodeMaterial({ color: 0x9fd0e8, roughness: 0.15 }), [0, 1.65, -1.95], L); this.mesh(B(2.1, 0.2, 2.8), wood, [0, 0.8, 0], L);
    for (const s of [-1, 1]) { this.mesh(B(0.1, 0.55, 2.8), blue, [s * 1.0, 1.15, 0], L); for (const z of [-1.9, 0.8]) this.mesh(new T.CylinderGeometry(0.42, 0.42, 0.3, 20).rotateZ(PI / 2), dark, [s * 0.9, 0.42, z], L); }
    this.mesh(B(2.0, 0.55, 0.1), blue, [0, 1.15, -1.35], L); const lm = this.mesh(new T.SphereGeometry(0.16, 14, 10), new T.MeshBasicNodeMaterial({ color: 0xffdf9a }), [0.95, 2.5, 1.2], L); lm.castShadow = false; this.mesh(new T.CylinderGeometry(0.04, 0.04, 2, 8), dark, [1.0, 1.6, 1.2], L);
    for (const s of [-1, 1]) { for (const y of [1.5, 1.72]) this.mesh(B(0.07, 0.13, 2.7), wood, [s * 1.02, y, 0], L); for (const z of [-1.2, 0, 1.2]) this.mesh(B(0.12, 1.0, 0.12), wood, [s * 1.02, 1.4, z], L); this.mesh(B(0.2, 0.2, 0.06), new T.MeshBasicNodeMaterial({ color: 0xff5a3a }), [s * 0.8, 0.78, 1.43], L); this.mesh(new T.CylinderGeometry(0.2, 0.2, 0.32, 16).rotateZ(PI / 2), new T.MeshStandardNodeMaterial({ color: 0xc8c8c0, roughness: 0.5 }), [s * 0.9, 0.42, 0.8], L); this.mesh(B(0.16, 0.1, 1.2), blue, [s * 0.95, 0.9, 0.8], L); }
    this.mesh(B(2.0, 0.14, 1.35), blue, [0, 1.97, -2.1], L); this.mesh(B(2.1, 0.34, 0.08), blue, [0, 0.62, 1.42], L); this.mesh(B(0.6, 0.18, 0.04), new T.MeshBasicNodeMaterial({ color: 0xf4ecd0 }), [0, 0.62, 1.47], L); for (const x of [-0.7, 0, 0.7]) this.mesh(B(0.1, 0.1, 1.2), wood, [x, 2.09, -2.1], L);
    this.bed = new T.Group(); this.bed.position.set(0, 1.1, -0.25); L.add(this.bed); this.scene.add(L); const r = rng(5);
    for (let k = 0; k < 60; k++) { const f = this.fruit('durian'), lay = Math.floor(k / 12), i = k % 12; f.position.set(-0.66 + (i % 4) * 0.44 + (r() - 0.5) * 0.08, lay * 0.36, -0.8 + Math.floor(i / 4) * 0.62 + (r() - 0.5) * 0.1); f.rotation.set(r() * 6, r() * 6, 0); f.visible = false; this.bed.add(f); this.heap.push(f); }
  }
  private lorryRing!: T.Mesh; private foot!: T.Mesh; private back!: T.MeshBasicNodeMaterial; private hemi!: T.HemisphereLight; private moon!: T.DirectionalLight; private pull = 0;
  private ring() { this.lorryRing = new T.Mesh(new T.RingGeometry(LORRY.r - 0.12, LORRY.r, 56).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ color: 0x8fe0ff, transparent: true, opacity: 0.7, depthWrite: false })); this.lorryRing.position.set(LORRY.x, 0.03, LORRY.z); this.scene.add(this.lorryRing); this.foot = new T.Mesh(new T.RingGeometry(0.34, 0.44, 40).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.55, depthWrite: false })); this.foot.renderOrder = 4; this.scene.add(this.foot); }
  private beast(kind: 'boar' | 'mac'): Beast {
    const root = new T.Group(), body = new T.Group(), b = kind === 'boar', m = b ? this.furB : this.furM, sp = new T.SphereGeometry(1, 22, 16), legs: T.Object3D[] = []; root.add(body);
    const face = new T.SphereGeometry(1.03, 24, 18, PI / 2 - 0.95, 1.9, PI / 2 - 0.95, 1.9); // the patch of a ball that looks along +Z
    if (b) {
      this.mesh(sp, m, [0, 0.82, -0.15], body, [0.52, 0.55, 0.85]); const h = this.mesh(sp, m, [0, 0.86, 0.72], body, [0.43, 0.43, 0.48]); const f = this.mesh(face, this.faceB, [0, 0, 0], h); f.castShadow = false;
      for (const s of [-1, 1]) this.mesh(new T.ConeGeometry(0.13, 0.32, 8), m, [s * 0.26, 1.3, 0.6], body).rotation.z = -s * 0.4; this.mesh(sp, m, [0, 1.28, -0.1], body, [0.1, 0.14, 0.7]);
    } else {
      this.mesh(sp, m, [0, 0.55, -0.02], body, [0.27, 0.36, 0.25]); const h = this.mesh(sp, m, [0, 1.06, 0.06], body, [0.33, 0.31, 0.3]); const f = this.mesh(face, this.faceM, [0, 0, 0], h); f.castShadow = false;
      for (const s of [-1, 1]) { this.mesh(sp, m, [s * 0.33, 1.08, 0.02], body, [0.11, 0.12, 0.06]); const a = new T.Group(); a.position.set(s * 0.24, 0.75, 0.05); this.mesh(sp, m, [0, -0.2, 0.05], a, [0.08, 0.26, 0.08]); body.add(a); legs.push(a); }
    }
    for (const [x, z] of b ? [[-0.28, 0.42], [0.28, -0.6], [0.28, 0.42], [-0.28, -0.6]] : [[-0.13, 0], [0.13, 0]]) { const l = new T.Group(); l.position.set(x, b ? 0.5 : 0.35, z); this.mesh(sp, m, [0, b ? -0.22 : -0.16, 0], l, b ? [0.14, 0.3, 0.14] : [0.1, 0.2, 0.12]); body.add(l); legs.push(l); }
    const c = new T.CatmullRomCurve3(b ? [new T.Vector3(0, 0.9, -0.95), new T.Vector3(0, 0.8, -1.1), new T.Vector3(0.08, 0.6, -1.12)] : [new T.Vector3(0, 0.35, -0.2), new T.Vector3(0, 0.3, -0.55), new T.Vector3(0.05, 0.75, -0.75), new T.Vector3(0, 1.1, -0.6)]); const tail = this.mesh(new T.TubeGeometry(c, 14, b ? 0.05 : 0.055, 8), m, [0, 0, 0], body);
    const loot = this.fruit('durian'); loot.position.set(0, b ? 2 : 1.6, 0); loot.visible = false; root.add(loot);
    const stars = [0, 1, 2].map(() => { const s = new T.Sprite(new T.SpriteNodeMaterial({ map: this.fxTex['fx-star'], transparent: true, depthWrite: false })); s.scale.setScalar(0.4); s.visible = false; root.add(s); return s; });
    root.scale.setScalar(b ? 1.25 : 1.45); this.scene.add(root); return { root, legs, body, loot, tail, stars };
  }
  private play(f: Fig, name: string, fade = 0.1) { if (f.cur === name) return; const a = f.actions.get(name); if (!a) throw new Error(`clip ${name} missing`); const o = f.actions.get(f.cur); a.reset().play(); if (o) a.crossFadeFrom(o, fade, false); f.cur = name; }
  private puff(n: string, x: number, y: number, z: number, size: number, life: number, v = new T.Vector3(), flat = false) {
    const m = flat ? new T.MeshBasicNodeMaterial({ map: this.fxTex[n], transparent: true, depthWrite: false }) : new T.SpriteNodeMaterial({ map: this.fxTex[n], transparent: true, depthWrite: false });
    if (n === 'fx-puff') { m.color.setHex(0xa89068); m.opacity = 0.6; }
    const s = flat ? new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), m) : new T.Sprite(m as T.SpriteNodeMaterial); s.position.set(x, y, z); s.scale.setScalar(size); if (flat) s.rotation.y = this.now * 7; this.scene.add(s); this.fx.push({ s, life, max: life, v, spin: 0, grow: flat ? 0 : 0.8, flat });
  }
  event(e: Ev, g: DurianGame) {
    if (e.k === 'splat' && e.kind !== 'coconut') { this.puff('fx-splat', e.x, 0.04, e.z, 1.5, 2.6, undefined, true); this.puff('fx-puff', e.x, 0.55, e.z, 0.8, 0.35); }
    else if (e.k === 'splat') this.puff('fx-puff', e.x, 0.55, e.z, 0.9, 0.4);
    else if (e.k === 'catch') { this.bob = 1; this.pop = 1; const n = e.gold ? 8 : 3; for (let k = 0; k < n; k++) this.puff('fx-star', g.x, 2.2 + 0.4 * e.n, g.z, 0.4, 0.5, new T.Vector3(Math.cos(k * 2.1) * 2, 1.4, Math.sin(k * 2.1))); }
    else if (e.k === 'bonk') { this.shake = 0.4; for (let k = 0; k < e.lost; k++) this.scatter(g.x, 1.8 + k * 0.4, g.z, k); for (let k = 0; k < 5; k++) this.puff('fx-star', g.x, 1.8, g.z, 0.5, 0.7, new T.Vector3(Math.cos(k * 1.26) * 2.4, 1.6, Math.sin(k * 1.26) * 2)); }
    else if (e.k === 'hit') { for (let k = 0; k < 5; k++) this.puff('fx-star', e.x, 1.2, e.z, 0.5, 0.6, new T.Vector3(Math.cos(k * 1.26) * 2.6, 1.5, Math.sin(k * 1.26) * 2)); this.puff('fx-splat', e.x, 0.04, e.z, 1.2, 2, undefined, true); }
    else if (e.k === 'hand') { if (this.heapN < this.heap.length) this.heap[this.heapN++].visible = true; }
    else if (e.k === 'paid') for (let k = 0; k < Math.min(16, 3 + e.n); k++) this.puff('fx-star', LORRY.x, 2, LORRY.z, 0.5, 0.9, new T.Vector3(Math.cos(k * 1.7) * 2.6, 3.2, Math.sin(k * 1.7) * 2));
  }
  private scatter(x: number, y: number, z: number, k: number) { const f = this.fruit('durian'); f.position.set(x, y, z); this.scene.add(f); this.fx.push({ s: f, life: 1.1, max: 1.1, v: new T.Vector3(Math.cos(k * 2.4) * 3.4, 3, Math.sin(k * 2.4) * 2.6), spin: 7, grow: 0, flat: false }); }
  newNight() { for (const f of this.heap) f.visible = false; this.heapN = 0; for (const f of this.fx) this.scene.remove(f.s); this.fx = []; this.sway = { x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0 }; }
  private project(x: number, y: number, z: number): [number, number] { this.tmp.set(x, y, z).project(this.cam); return [(this.tmp.x + 1) / 2, (1 - this.tmp.y) / 2]; }
  tags(g: DurianGame): Tags { const t = g.target(); return { dora: this.project(g.x, 3.15 + g.pile.length * LAYER, g.z), lorry: this.project(LORRY.x - 0.6, 4, LORRY.z), target: t ? this.project(t.x, 1.9, t.z) : null }; }
  render(g: DurianGame, dt: number) {
    this.now += dt; this.mood(g.night.id); const t = this.now, D = this.dora, E = this.enzo;
    // Dora and the swaying pile on her head
    this.face += Math.atan2(Math.sin(g.face - this.face), Math.cos(g.face - this.face)) * (1 - Math.exp(-16 * dt)); D.root.position.set(g.x, 0, g.z); D.root.rotation.y = this.face; const fm = this.foot.material as T.MeshBasicNodeMaterial, safe = g.safe > 0; this.foot.position.set(g.x, 0.045, g.z); fm.color.setHex(safe ? 0xffffff : 0xfff0c0); fm.opacity = safe ? 0.55 + 0.4 * Math.sin(t * 16) : 0.55; this.foot.scale.setScalar(safe ? 1.25 : 1);
    this.play(D, DORA_CLIPS[g.dora], g.dora === 'bonk' || g.dora === 'catch' ? 0.04 : 0.1); this.play(E, ENZO_CLIPS[g.enzo]); for (const f of [D, E]) f.mixer.update(dt * (f === D && (g.dora === 'run' || g.dora === 'holdrun') ? 1.3 : 1));
    E.root.position.set(ENZO_AT.x, ENZO_AT.y, ENZO_AT.z); const look = g.enzo === 'receive' ? ENZO_AT.face : Math.atan2(g.x - ENZO_AT.x, g.z - ENZO_AT.z + 3); this.efa = damp(this.efa, look, 6, dt); E.root.rotation.y = this.efa;
    D.root.updateMatrixWorld(true); const hp = D.head ? D.head.getWorldPosition(this.tmp).clone() : new T.Vector3(g.x, 0.65, g.z), top = hp.y + 0.43 * DORA;
    const S = this.sway, ax = dt ? (g.vx - S.px) / Math.max(dt, 0.008) : 0, az = dt ? (g.vz - S.pz) / Math.max(dt, 0.008) : 0; S.px = g.vx; S.pz = g.vz; if (dt) { S.vx += (-ax * 0.06 - S.x * 46 - S.vx * 4.5) * dt; S.vz += (-az * 0.06 - S.z * 46 - S.vz * 4.5) * dt; S.x = Math.max(-0.5, Math.min(0.5, S.x + S.vx * dt)); S.z = Math.max(-0.5, Math.min(0.5, S.z + S.vz * dt)); }
    const lean = (k: number) => { const n = g.pile.length, w = Math.sin(t * 2.6 + k * 0.25) * 0.012 * Math.max(0, n - 3) * k * 0.35; return [S.x * 0.12 * k * (1 + k * 0.08) + w, S.z * 0.12 * k * (1 + k * 0.08)]; };
    this.basket.position.set(hp.x, top, hp.z); this.basket.visible = D.root.visible; while (this.pile.length < g.pile.length) { const f = this.fruit(g.pile[this.pile.length] ? 'gold' : 'durian'); f.userData.gold = g.pile[this.pile.length]; this.scene.add(f); this.pile.push(f); } while (this.pile.length > g.pile.length) this.scene.remove(this.pile.pop()!);
    this.bob = Math.max(0, this.bob - dt * 4); this.pop = Math.max(0, this.pop - dt * 5); this.pile.forEach((f, k) => { const [lx, lz] = lean(k); f.position.set(hp.x + lx + (k ? Math.sin(k * 2.4) * 0.07 : 0), top + 0.3 + k * LAYER * (1 - this.bob * 0.12), hp.z + lz); f.rotation.y = k * 1.9; f.rotation.z = -lx * 0.2; f.scale.setScalar((f.userData.gold ? 1.2 : 1) * (k === this.pile.length - 1 ? 1 + this.pop * 0.25 : 1)); f.visible = D.root.visible; });
    // falling fruit: a ring where it lands, and a dark disc that fills the ring as it comes
    const seen = new Set<number>();
    for (const d of g.drops) {
      seen.add(d.id); let o = this.drops.get(d.id);
      if (!o) { const c = RING[d.kind], mk = (geo: T.BufferGeometry, color: number, op: number, y: number) => { const m = new T.Mesh(geo, new T.MeshBasicNodeMaterial({ color, transparent: true, opacity: op, depthWrite: false })); m.position.set(d.x, y, d.z); this.scene.add(m); return m; }; o = { o: this.fruit(d.kind), ring: mk(this.ringGeo, c, 1, 0.05), ghost: mk(this.ringGeo, c, 0.2, 0.05), disc: mk(this.discGeo, d.kind === 'coconut' ? 0xc01a10 : 0x0a140a, 0.45, 0.04) }; o.disc.renderOrder = 2; o.ring.renderOrder = 3; o.ghost.renderOrder = 6; (o.ghost.material as T.Material).depthTest = false; this.scene.add(o.o); this.drops.set(d.id, o); }
      const p = d.t / d.warn, k = Math.max(0, (p - 0.35) / 0.65); const inn = Math.hypot(d.x - g.x, d.z - g.z) < (d.kind === 'coconut' ? COCO_R : g.landR), rs = (d.kind === 'coconut' ? COCO_R : g.landR) / 1.05, hid = !inn && d.z < g.z && g.z - d.z < 3 && Math.abs(d.x - g.x) < 1.1; o.ghost.visible = hid; o.ring.scale.setScalar(rs); o.ghost.scale.setScalar(rs); (o.ring.material as T.MeshBasicNodeMaterial).color.setHex(inn && d.kind !== 'coconut' ? 0xffffff : RING[d.kind]); o.disc.scale.setScalar((0.15 + 0.75 * p) * rs); o.o.visible = p > 0.35; o.o.position.set(d.x, 1.9 + (DROP_FROM - 1.9) * (1 - k * k), d.z); o.o.rotation.set(t * 3, t * 2, 0);
    }
    for (const [id, o] of this.drops) if (!seen.has(id)) { this.scene.remove(o.o, o.ring, o.ghost, o.disc); this.drops.delete(id); }
    for (const b of g.boars) {
      seen.add(b.id); let o = this.boars.get(b.id); if (!o) { const lane = new T.Mesh(new T.PlaneGeometry(2 * HALF_X + 5, 1.5).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.4, depthWrite: false })); lane.position.set(0, 0.035, b.z); lane.renderOrder = 1; this.scene.add(lane); o = { ...this.beast('boar'), lane }; this.boars.set(b.id, o); }
      o.lane.visible = b.state === 'warn' || b.state === 'charge'; (o.lane.material as T.MeshBasicNodeMaterial).opacity = b.state === 'warn' ? 0.28 + 0.22 * Math.sin(b.t * 0.3) : 0.2;
      const wait = b.state === 'warn'; o.root.position.set(wait ? b.dir * -(HALF_X + 0.2) : b.x, 0, b.z); o.root.rotation.y = b.dir * PI / 2; o.body.position.y = b.state === 'charge' ? Math.abs(Math.sin(t * 16)) * 0.14 : 0; o.body.rotation.x = wait ? 0.08 + Math.sin(t * 20) * 0.03 : 0; o.body.rotation.z = b.state === 'dizzy' ? 1.3 : 0; o.legs.forEach((l, i) => { l.rotation.x = b.state === 'charge' ? Math.sin(t * 18 + i * PI) * 0.9 : wait && i === 0 ? Math.sin(t * 14) * 0.6 : 0; }); this.dizzy(o, b.state === 'dizzy', 1.9);
    }
    for (const [id, o] of this.boars) if (!seen.has(id)) { this.scene.remove(o.root, o.lane); this.boars.delete(id); }
    for (const m of g.macs) {
      seen.add(m.id); let o = this.macs.get(m.id); if (!o) { o = this.beast('mac'); this.macs.set(m.id, o); }
      const peek = m.state === 'peek', run = m.state === 'chase' || m.state === 'flee', sx = Math.sign(m.x); o.root.position.set(peek ? sx * (HALF_X - 0.1) : m.x, peek ? Math.abs(Math.sin(t * 7)) * 0.25 : 0, m.z); o.root.rotation.y = peek ? sx * -0.7 : m.face; o.body.rotation.x = run ? 0.3 : 0; o.body.rotation.z = m.state === 'dizzy' ? 1.2 : 0; o.body.position.y = run ? Math.abs(Math.sin(t * 14)) * 0.12 : 0; o.legs.forEach((l, i) => { l.rotation.x = run ? Math.sin(t * 15 + i * PI) * 1 : peek && i < 2 ? -2.4 + Math.sin(t * 12 + i) * 0.4 : 0; if (m.loot && i < 2) l.rotation.x = -2.9; }); o.loot!.visible = m.loot; this.dizzy(o, m.state === 'dizzy', 1.6);
    }
    for (const [id, o] of this.macs) if (!seen.has(id)) { this.scene.remove(o.root); this.macs.delete(id); }
    for (const s of g.shots) { seen.add(s.id); let o = this.shots.get(s.id); if (!o) { o = this.fruit(s.gold ? 'gold' : 'durian'); this.scene.add(o); this.shots.set(s.id, o); } const q = s.at === 'boar' ? g.boars.find((b) => b.id === s.to) : g.macs.find((m) => m.id === s.to), p = s.t / THROW_T, x = q ? q.x : s.x0, z = q ? q.z : s.z0; o.position.set(s.x0 + (x - s.x0) * p, 2.2 + Math.sin(p * PI) * 1.2 - p * 1.3, s.z0 + (z - s.z0) * p); o.rotation.set(t * 14, t * 9, 0); }
    for (const [id, o] of this.shots) if (!seen.has(id)) { this.scene.remove(o); this.shots.delete(id); }
    for (const f of this.fx) { f.life -= dt; f.s.position.addScaledVector(f.v, dt); if (f.spin) { f.v.y -= 9 * dt; f.s.rotation.x += f.spin * dt; if (f.s.position.y < 0.25) { f.s.position.y = 0.25; f.v.multiplyScalar(0.4).setY(0); } } if (f.grow) f.s.scale.multiplyScalar(1 + f.grow * dt); if (!f.spin) (f.s.material as T.Material).opacity = Math.min(1, f.life / f.max * 2) * (f.grow && (f.s.material as T.SpriteMaterial).map === this.fxTex['fx-puff'] ? 0.55 : 1); }
    this.fx = this.fx.filter((f) => { if (f.life <= 0) this.scene.remove(f.s); return f.life > 0; });
    this.fireflies.forEach((f, k) => { f.position.y += Math.sin(t * 1.4 + k) * 0.004; f.position.x += Math.cos(t * 0.9 + k * 2) * 0.005; f.visible = Math.sin(t * 2.2 + k * 1.7) > -0.4; });
    const rm = this.lorryRing.material as T.MeshBasicNodeMaterial; rm.opacity = g.pile.length ? 0.65 + 0.35 * Math.sin(t * 5) : 0.3; this.lamp.intensity = 10 + Math.sin(t * 9);
    this.pull = damp(this.pull, Math.max(0, g.pile.length - 5) * 0.5, 2, dt); this.camX = damp(this.camX, g.x * 0.3, 3, dt); this.shake = Math.max(0, this.shake - dt); const j = this.shake * 0.25; this.cam.position.set(this.camX + Math.sin(t * 60) * j, 7.9 + this.pull * 0.12 + Math.cos(t * 53) * j, 14.9 + this.pull); this.cam.lookAt(this.camX, 2.55 + this.pull * 0.28, -0.8); this.cam.updateMatrixWorld();
    this.pipe.render();
  }
  private moodOf = -1;
  /** each night has its own light: dusk, moon, mist, deep night, first gold of morning */
  private mood(n: number) { if (n === this.moodOf) return; this.moodOf = n; const [h, gr, m, b, f] = [[0xd0e2ff, 0x5a7a60, 0xcfe0ff, 0xffffff, 0x1c3a48], [0xdcd4ff, 0x625c70, 0xf0d8dc, 0xffb0cc, 0x4a2c48], [0xd0f4ec, 0x527e70, 0xd4f4ea, 0x98f0d0, 0x24584c], [0xc4d0ff, 0x50608a, 0xbccaff, 0x8c9cf0, 0x141c44], [0xe8e4e0, 0x66704e, 0xf0e4d0, 0xffd090, 0x5a4424]][n]; this.hemi.color.setHex(h); this.hemi.groundColor.setHex(gr); this.moon.color.setHex(m); this.back.color.setHex(b); (this.scene.fog as T.Fog).color.setHex(f); this.hemi.intensity = n === 3 ? 1.9 : 2.1; }
  private dizzy(o: Beast, on: boolean, y: number) { o.stars.forEach((s, k) => { s.visible = on; s.position.set(Math.cos(this.now * 5 + k * 2.1) * 0.5, y, Math.sin(this.now * 5 + k * 2.1) * 0.5); }); }
  get fps() { return TPS; }
}
