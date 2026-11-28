// Squall: drawing only. Three.js on the WebGPU renderer (it falls back to WebGL 2 by itself). The block, the estate,
// the poles, the washing, the crows and both heroes are Blender models (public/art/squall/*.glb, built by the scripts in
// art/blender/); the facade paint, the fabrics, the storm sky and the skyline are Codex's paintings. The block is laid
// out from the engine's facade grid (lib/squall-game.ts): one facade module per bay and floor, along a gentle curve
// that bends away from the camera. Everything is toon shaded; the heroes get an inked outline (not their whiskers).
// Rain falls as streaks behind the squall front, a drizzle runs ahead of it, and the front itself is a moving wall of
// rain. The camera follows whoever you control, from the right, looking back along the block at the coming storm.
import * as T from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { BAYS, DRIZZLE, FLOORS, type Piece, type SquallGame, type PieceKind } from './squall-game';
import { CLIP, ONE_SHOT, type AnimState } from './squall-clips';

export const BAY_W = 3.2, FLOOR_H = 2.8, VOID_H = 3.4, R = 70;
/** the heroes' height in metres */
const FIG = 1.15;
/** the washing, scaled up a little from life so it reads at a distance */
const CLOTH = 1.3;
const POLE_Y = 0.62, POLE_L = 2.6;
const PI = Math.PI;
const art = (n: string) => `/art/squall/${n}`;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (k: number) => k * k * (3 - 2 * k);

/** how high a floor (or a point between floors) is: the void deck is taller than the flats above it */
export const heightOf = (y: number) => (y <= 1 ? Math.max(0, y) * VOID_H : VOID_H + (y - 1) * FLOOR_H);
export const phiOf = (x: number) => (x - (BAYS - 1) / 2) * BAY_W / R;
/** a point on the facade: bay x (float), floor y (float), `out` metres out from the wall, `lx` metres along it */
export function facadeAt(x: number, y: number, out = 0, lx = 0, v = new T.Vector3()) {
  const p = phiOf(x), s = Math.sin(p), c = Math.cos(p);
  return v.set(R * s + s * out + c * lx, heightOf(y), R * c - R + c * out - s * lx);
}

const ramp = (() => { const t = new T.DataTexture(new Uint8Array([90, 170, 235, 255]), 4, 1, T.RedFormat); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();
const toon = (color: T.ColorRepresentation, o: T.MeshToonMaterialParameters = {}) => new T.MeshToonMaterial({ color, gradientMap: ramp, ...o });
function tex(n: string, srgb = true) { const t = new T.TextureLoader().load(art(n)); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

type Hold = 'ground' | 'climb' | 'ledge' | 'aircon' | 'pole' | 'sill' | 'air';
/** where Dora's feet go on each kind of hold: metres out from the wall, up from the floor, and along the wall */
function holdOffset(g: SquallGame, b: number, f: number, h: Hold) {
  switch (h) {
    case 'ground': return { out: 1.4, up: 0, lx: 0 };
    case 'climb': return g.cell(b, f)?.kind === 'pipe' ? { out: 0.3, up: 0.55, lx: -0.2 } : { out: 0.2, up: 0.7, lx: 0 };
    case 'ledge': return { out: 0.33, up: 0.17, lx: 0 };
    case 'aircon': return { out: 0.42, up: 0.14, lx: 0.65 };
    case 'pole': return { out: 1.25, up: POLE_Y - FIG * 1.02, lx: 0 };
    case 'sill': return { out: 0.15, up: 0.82, lx: 0.5 };
    default: return { out: 1.0, up: 0.3, lx: 0 };
  }
}

interface Figure { root: T.Group; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; yaw: number; pos: T.Vector3; meshes: T.SkinnedMesh[] }
interface ClothSrc { kind: PieceKind; parts: { geo: T.BufferGeometry; mat: string }[] }

export class SquallScene {
  readonly renderer: T.WebGPURenderer;
  readonly scene = new T.Scene();
  readonly cam = new T.PerspectiveCamera(40, 1, 0.1, 1200);
  backend: 'webgpu' | 'webgl2' = 'webgl2';
  private dora!: Figure; private enzo!: Figure;
  private kit!: GLTF;
  private mats = new Map<string, T.Material>();
  private fabricMats: T.MeshToonMaterial[] = [];
  private cloth = new Map<PieceKind, ClothSrc>();
  private poles = new Map<number, { m: T.Object3D; out: number }>();
  private pieces = new Map<number, { o: T.Object3D; mats: T.MeshToonMaterial[]; wet: number; kind: PieceKind; fabric: number }>();
  private crows = new Map<number, { o: T.Group; l: T.Object3D; r: T.Object3D }>();
  private basket!: T.Object3D;
  private marker!: T.Sprite; private nomark!: T.Sprite; private catchMark!: T.Sprite;
  private rain!: T.InstancedMesh; private rainSeed!: Float32Array;
  /** the block's instanced parts, darkened bay by bay as the rain soaks them */
  private wetMeshes: { im: T.InstancedMesh; bays: number[]; base: T.Color[] }[] = []; private wetFront = -99;
  private curtains: T.Mesh[] = [];
  private hemi!: T.HemisphereLight; private sun!: T.DirectionalLight;
  private camPos = new T.Vector3(); private camLook = new T.Vector3(); private camInit = false;
  private time = 0;
  /** who the camera follows */
  follow: 'dora' | 'enzo' | 'both' = 'dora';
  private figScale = 1;
  /** how far the camera follows from, in metres (`?cam=` on the page changes it, for close-ups) */
  camDist = 17;
  /** the direction keys Dora's player holds, so the marker shows where Space would take her */
  aim = { x: 0, y: 0 };
  showMarker = true;
  /** for the browser tests: is the marker up, and is it a landing or a drop */
  markerState: '' | 'land' | 'drop' = '';

  private constructor(renderer: T.WebGPURenderer) {
    this.renderer = renderer;
    this.backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
    this.scene.fog = new T.Fog(0x9aa7b8, 60, 420); this.scene.background = new T.Color(0x9aa7b8);
    this.hemi = new T.HemisphereLight(0xdfe8ff, 0x6a5a48, 1.25); this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffe2b8, 2.2); this.sun.position.set(60, 80, 70); this.scene.add(this.sun);
    this.resize();
  }
  resize() {
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  dispose() { this.renderer.dispose(); }

  // ---------------------------------------------------------------- loading
  private async load() {
    const loader = new GLTFLoader();
    const [kit, dora, enzo] = await Promise.all(['block.glb', 'dora.glb', 'enzo.glb'].map((n) => loader.loadAsync(art(n))));
    this.kit = kit;
    await this.makeMats();
    this.dora = this.figure(dora); this.enzo = this.figure(enzo);
    this.buildSky();
    this.buildBlock();
    this.buildCloth();
    this.buildFx();
  }
  private async makeMats() {
    const facade = tex('facade.webp'); facade.wrapS = facade.wrapT = T.RepeatWrapping;
    const seen = new Map<string, T.Color>();
    this.kit.scene.traverse((o) => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined; if (m && m.name && !seen.has(m.name)) seen.set(m.name, m.color.clone()); });
    for (const [name, col] of seen) {
      let m: T.Material;
      if (name === 'facade') m = toon(0xffffff, { map: facade });
      else if (name === 'glass') m = new T.MeshBasicMaterial({ color: 0x9cc4cc, transparent: true, opacity: 0.45, depthWrite: false });
      else if (name === 'lamp') m = new T.MeshBasicMaterial({ color: 0xfff4d0 });
      else if (name === 'cloth' || name === 'cloth-b') continue;
      else m = toon(col, { side: name === 'canopy' ? T.FrontSide : T.FrontSide });
      m.name = name; this.mats.set(name, m);
    }
    const fab = await new T.TextureLoader().loadAsync(art('fabrics.webp')); fab.colorSpace = T.SRGBColorSpace; fab.anisotropy = 4;
    for (let i = 0; i < 9; i++) {
      const t = fab.clone(); t.repeat.set(0.27, 0.27); t.offset.set((i % 3) / 3 + 0.032, 1 - (Math.floor(i / 3) + 1) / 3 + 0.032); t.needsUpdate = true;
      this.fabricMats.push(toon(0xffffff, { map: t, side: T.DoubleSide }));
    }
  }
  /** the meshes under a named node of the kit, one per material */
  private parts(name: string) {
    const node = this.kit.scene.getObjectByName(name); if (!node) throw new Error(`block.glb has no ${name}`);
    const out: { geo: T.BufferGeometry; mat: string }[] = [];
    node.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) out.push({ geo: m.geometry, mat: (m.material as T.Material).name }); });
    return out;
  }
  private mat(n: string) { return this.mats.get(n) ?? this.mats.get('trim')!; }
  /** a copy of a kit piece as an ordinary object */
  private piece(name: string) {
    const g = new T.Group();
    for (const p of this.parts(name)) g.add(new T.Mesh(p.geo, this.mat(p.mat)));
    return g;
  }
  /** many copies of a kit piece, one draw per material, each placed by a matrix and optionally tinted */
  private instanced(name: string, mats: T.Matrix4[], tint?: T.Color[]) {
    if (!mats.length) return;
    for (const p of this.parts(name)) {
      const im = new T.InstancedMesh(p.geo, this.mat(p.mat), mats.length);
      const wets = tint !== undefined && p.mat !== 'glass' && p.mat !== 'lamp';
      const base: T.Color[] = [], bays: number[] = [];
      mats.forEach((m, i) => {
        im.setMatrixAt(i, m);
        if (!wets) return;
        base.push(p.mat === 'facade' ? tint![i].clone() : new T.Color(1, 1, 1)); im.setColorAt(i, base[i]);
        bays.push(Math.atan2(m.elements[12], m.elements[14] + R) * R / BAY_W + (BAYS - 1) / 2);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; this.scene.add(im);
      if (wets) this.wetMeshes.push({ im, bays, base });
    }
  }
  private place(x: number, y: number, out = 0, lx = 0, up = 0, turn = 0) {
    const p = facadeAt(x, y, out, lx); p.y += up;
    return new T.Matrix4().compose(p, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), phiOf(x) + turn), new T.Vector3(1, 1, 1));
  }

  // ---------------------------------------------------------------- the figures
  private figure(gltf: GLTF): Figure {
    const root = new T.Group(), model = gltf.scene;
    model.scale.setScalar(FIG); root.add(model);
    const meshes: T.SkinnedMesh[] = [];
    const ink = new T.MeshBasicMaterial({ color: 0x2b1d1c, side: T.BackSide });
    model.traverse((o) => {
      const m = o as T.SkinnedMesh; if (!m.isSkinnedMesh) return;
      const src = m.material as T.MeshStandardMaterial, n = src.name;
      m.material = n === 'shine' ? new T.MeshBasicMaterial({ color: 0xffffff }) : toon(src.color);
      m.frustumCulled = false; meshes.push(m);
    });
    // the ink outline: each part again, a touch fatter and drawn inside out, on the same skeleton; never the whiskers,
    // the eye shines or the blush
    for (const m of [...meshes]) {
      const label = matLabel(gltf, m);
      if (label === 'whisker' || label === 'shine' || label === 'blush' || label === 'shine2') continue;
      const g = m.geometry.clone(), pos = g.attributes.position as T.BufferAttribute, nor = g.attributes.normal as T.BufferAttribute;
      const w = label === 'eye' || label === 'nose' || label === 'button' ? 0.004 : 0.012;
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * w, pos.getY(i) + nor.getY(i) * w, pos.getZ(i) + nor.getZ(i) * w);
      const o = new T.SkinnedMesh(g, ink); o.frustumCulled = false;
      m.parent!.add(o); o.bind(m.skeleton, m.bindMatrix);
    }
    const mixer = new T.AnimationMixer(model), actions = new Map<string, T.AnimationAction>();
    for (const c of gltf.animations) actions.set(c.name, mixer.clipAction(c));
    const f: Figure = { root, mixer, actions, cur: '', yaw: 0, pos: new T.Vector3(), meshes };
    this.scene.add(root);
    this.play(f, 'idle');
    return f;
  }
  private play(f: Figure, state: AnimState) {
    const name = CLIP[state]; if (f.cur === name) return;
    const a = f.actions.get(name); if (!a) return;
    const prev = f.cur ? f.actions.get(f.cur) : null;
    a.reset();
    if (ONE_SHOT.has(state)) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(T.LoopRepeat, Infinity);
    a.timeScale = state === 'climbUp' || state === 'climbDown' ? 1.6 : state === 'shimmy' ? 1.4 : 1;
    a.play();
    if (prev) prev.crossFadeTo(a, 0.1, false);
    f.cur = name;
  }

  // ---------------------------------------------------------------- the sky, the estate, the block
  private buildSky() {
    const sky = tex('sky.webp'); sky.wrapS = T.RepeatWrapping; sky.repeat.x = -1; sky.offset.x = 1;
    const cyl = new T.CylinderGeometry(520, 520, 420, 48, 1, true, PI - 1.45, 2.9);
    const m = new T.Mesh(cyl, new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false })); m.position.set(0, 150, -R); this.scene.add(m);
    const line = tex('skyline.webp'); line.wrapS = T.RepeatWrapping; line.repeat.x = -2; line.offset.x = 1;
    const sk = new T.Mesh(new T.CylinderGeometry(330, 330, 76, 48, 1, true, PI - 1.4, 2.8), new T.MeshBasicMaterial({ map: line, side: T.BackSide, transparent: true, alphaTest: 0.05, fog: false, color: 0xd8dde6 }));
    sk.position.set(0, 30, -R); this.scene.add(sk);
    // wide ground under everything: the estate's grass running out to the skyline
    const ground = new T.Mesh(new T.CircleGeometry(600, 48), toon(0x8da070)); ground.rotation.x = -PI / 2; ground.position.set(0, -0.05, -R); this.scene.add(ground);
    // the estate in front of the block, and its trees and lamp posts
    const gr = this.piece('grounds'); gr.position.copy(facadeAt((BAYS - 1) / 2, 0)); gr.rotation.y = phiOf((BAYS - 1) / 2); this.scene.add(gr);
    const trees: T.Matrix4[] = [], lamps: T.Matrix4[] = [];
    // rain trees out past the camera's path (it sits ~20 m off the block), and a few off either end of it
    const tr = [[-4, 34], [2, 40], [7, 33], [12, 42], [17, 35], [22, 41], [-10, 38], [26, 34], [-9, 9], [-12, 18], [25, 8], [28, 18], [0, 52], [14, 54]];
    for (const [x, z] of tr) trees.push(this.place(x, 0, z, 0, 0, x));
    for (let b = -1; b <= BAYS; b += 5) lamps.push(this.place(b, 0, 16));
    this.instanced('tree', trees); this.instanced('lamp-post', lamps);
  }
  private buildBlock() {
    const g = this.game0;
    const tints = [0xfff5e2, 0xd9f0de, 0xffe0cc, 0xffd7dc].map((c) => new T.Color(c));
    const by: Record<string, T.Matrix4[]> = {}, tintBy: Record<string, T.Color[]> = {};
    const add = (n: string, m: T.Matrix4, t?: T.Color) => { (by[n] ??= []).push(m); (tintBy[n] ??= []).push(t ?? tints[0]); };
    for (let b = 0; b < BAYS; b++) {
      add('voiddeck', this.place(b, 0));
      add('roof', this.place(b, FLOORS + 1));
      for (let f = 1; f <= FLOORS; f++) {
        const c = g.cells[f][b];
        const mod = c.kind === 'stair' ? 'mod-stair' : c.kind === 'pipe' ? 'mod-pipe' : c.kind === 'ledge' ? 'mod-ledge' : c.kind === 'aircon' ? 'mod-aircon' : 'mod-window';
        add(mod, this.place(b, f), tints[(f + (b > 7 ? 1 : 0)) % 4]);
        add('corridor', this.place(b, f));
      }
    }
    for (let f = 1; f <= FLOORS; f++) { add('end', this.place(-0.5, f, 0, -0.3), tints[f % 4]); add('end', this.place(BAYS - 0.5, f, 0, 0.3), tints[f % 4]); }
    add('tank', this.place(3, FLOORS + 1)); add('tank', this.place(11.5, FLOORS + 1));
    for (const n in by) this.instanced(n, by[n], tintBy[n]);
    // poles: one for every window, shown while it is out
    for (let f = 1; f <= FLOORS; f++) for (let b = 0; b < BAYS; b++) {
      if (g.cells[f][b].kind !== 'window') continue;
      const m = this.piece('pole'); m.applyMatrix4(this.place(b, f, 0, 0, POLE_Y)); m.visible = g.cells[f][b].pole;
      this.scene.add(m); this.poles.set(f * 100 + b, { m, out: g.cells[f][b].pole ? 1 : 0 });
    }
    this.basket = this.piece('basket'); this.basket.visible = false; this.scene.add(this.basket);
  }
  private buildCloth() {
    for (const k of ['shirt', 'sarong', 'towel', 'uniform'] as PieceKind[]) this.cloth.set(k, { kind: k, parts: this.parts(k) });
  }
  private clothFor(p: Piece) {
    const src = this.cloth.get(p.kind)!, o = new T.Group(), mats: T.MeshToonMaterial[] = [];
    for (const part of src.parts) {
      let m: T.MeshToonMaterial;
      if (part.mat === 'cloth') m = this.fabricMats[p.fabric].clone();
      else if (part.mat === 'cloth-b') m = this.fabricMats[3].clone();
      else m = toon((this.mat(part.mat) as T.MeshToonMaterial).color ?? 0xffffff);
      mats.push(m); o.add(new T.Mesh(part.geo, m));
    }
    this.scene.add(o);
    return { o, mats, wet: -1, kind: p.kind, fabric: p.fabric };
  }
  private buildFx() {
    const sm = (n: string) => new T.Sprite(new T.SpriteMaterial({ map: tex(n), depthTest: false, transparent: true, fog: false }));
    this.marker = sm('marker.webp'); this.nomark = sm('nomark.webp'); this.catchMark = sm('marker.webp');
    this.marker.renderOrder = this.nomark.renderOrder = this.catchMark.renderOrder = 10;
    (this.catchMark.material as T.SpriteMaterial).opacity = 0.7;
    this.scene.add(this.marker, this.nomark, this.catchMark);
    // rain: streaks round the camera, shown behind the front (all of them) and in the drizzle just ahead (a few)
    // (thin quads, not lines: a line is one pixel wide and vanishes against the pale concrete)
    const N = 3000; this.rainSeed = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) this.rainSeed[i] = Math.random();
    this.rain = new T.InstancedMesh(new T.PlaneGeometry(0.045, 1.6), new T.MeshBasicMaterial({ color: 0xe4eef8, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide, fog: false }), N);
    this.rain.frustumCulled = false; this.scene.add(this.rain);
    // the front: sheets of rain standing across the estate at the squall line, darker the deeper into the storm
    for (const [k, op] of [[0, 0.3], [1.5, 0.26], [4, 0.24], [8, 0.22], [13, 0.2]] as const) {
      const m = new T.Mesh(new T.PlaneGeometry(140, 140), new T.MeshBasicMaterial({ color: 0x46505e, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide, fog: false }));
      m.userData.k = k; this.curtains.push(m); this.scene.add(m);
    }
  }
  /** the engine the block is laid out from (set before create's load runs) */
  private game0!: SquallGame;
  static async build(canvas: HTMLCanvasElement, layoutFrom: SquallGame) {
    const renderer = new T.WebGPURenderer({ canvas, antialias: true });
    await renderer.init();
    const sc = new SquallScene(renderer); sc.game0 = layoutFrom;
    await sc.load();
    return sc;
  }

  // ---------------------------------------------------------------- each frame
  private lastGame: SquallGame | null = null;
  /** a new round is a new engine: its washing and crows are new objects with new ids, so drop the old ones */
  private reset() {
    for (const v of this.pieces.values()) this.scene.remove(v.o);
    for (const v of this.crows.values()) this.scene.remove(v.o);
    this.pieces.clear(); this.crows.clear(); this.camInit = false; this.wetFront = -99;
  }
  update(g: SquallGame, dt: number) {
    if (g !== this.lastGame) { this.reset(); this.lastGame = g; }
    this.time += dt;
    this.updatePoles(g, dt);
    this.updateHeroes(g, dt);
    this.updatePieces(g);
    this.updateCrows(g);
    this.updateMarker(g);
    this.updateCamera(g, dt);
    this.updateRain(g, dt);
    this.renderer.render(this.scene, this.cam);
  }
  private updatePoles(g: SquallGame, dt: number) {
    for (const [k, p] of this.poles) {
      const want = g.cells[Math.floor(k / 100)][k % 100].pole ? 1 : 0;
      p.out = clamp(p.out + (want ? 1 : -1) * dt * 3.5, 0, 1);
      p.m.visible = p.out > 0.01;
      const kids = p.m.children; for (const c of kids) c.position.z = -(1 - ease(p.out)) * POLE_L * 0.9;
    }
  }
  private heroPose(g: SquallGame, who: 'dora' | 'enzo') {
    const v = new T.Vector3();
    if (who === 'dora') {
      const d = g.dora;
      const k = d.state === 'idle' || d.dur <= 0 ? 1 : clamp(d.t / d.dur, 0, 1);
      const hf = g.holdKind(Math.round(d.fx), Math.round(d.fy)), ht = g.holdKind(Math.round(d.tx), Math.round(d.ty));
      const a = holdOffset(g, Math.round(d.fx), Math.round(d.fy), d.state === 'idle' ? g.holdKind(d.b, d.f) : hf);
      const b = holdOffset(g, Math.round(d.tx), Math.round(d.ty), d.state === 'idle' ? g.holdKind(d.b, d.f) : d.state === 'jump' && d.miss ? 'air' : ht);
      let out = lerp(a.out, b.out, k), up = lerp(a.up, b.up, k), lx = lerp(a.lx, b.lx, k);
      if (d.state === 'fall') { const c = holdOffset(g, d.b, Math.round(d.ty), g.holdKind(Math.round(d.tx), Math.round(d.ty))); out = lerp(1.0, c.out, k); up = lerp(0.3, c.up, k); lx = c.lx; }
      facadeAt(d.x, d.y, out, lx, v); v.y += up;
      return v;
    }
    const e = g.enzo, atWin = e.state === 'push' || e.state === 'pull' || e.state === 'catch';
    facadeAt(e.x, e.y, atWin ? -0.42 : -1.05, 0, v); v.y += 0.56;
    return v;
  }
  private updateHeroes(g: SquallGame, dt: number) {
    const d = g.dora, e = g.enzo;
    // Dora
    this.dora.pos.copy(this.heroPose(g, 'dora')); this.dora.root.position.copy(this.dora.pos); this.dora.root.scale.setScalar(this.figScale);
    const da = g.doraAnim(); this.play(this.dora, da);
    const phD = phiOf(d.x), h = g.holdKind(d.b, d.f);
    let yaw = phD + d.face * 0.35;
    if (da === 'climbUp' || da === 'climbDown' || (da === 'hang' && h === 'climb')) yaw = phD + PI;
    else if (da === 'pullUp') yaw = phD + PI * 0.85;
    else if (da === 'hang' || da === 'shimmy' || da === 'caught') yaw = phD + d.face * 0.15;
    else if (da === 'run' || da === 'jump' || da === 'fall') yaw = phD + d.face * 1.1;
    else if (da === 'cheer') yaw = phD;
    this.dora.yaw = turnTo(this.dora.yaw, yaw, dt * 12); this.dora.root.rotation.y = this.dora.yaw;
    this.dora.mixer.update(dt);
    // the washing she carries, tucked at her side
    // Enzo
    this.enzo.pos.copy(this.heroPose(g, 'enzo')); this.enzo.root.position.copy(this.enzo.pos); this.enzo.root.scale.setScalar(this.figScale);
    const ea = g.enzoAnim(); this.play(this.enzo, ea);
    const phE = phiOf(e.x);
    let ey = phE + e.face * 0.3;
    if (ea === 'run' || ea === 'carry') ey = phE + e.face * PI / 2;
    else if (ea === 'climbUp' || ea === 'climbDown') ey = phE + PI;
    this.enzo.yaw = turnTo(this.enzo.yaw, ey, dt * 12); this.enzo.root.rotation.y = this.enzo.yaw;
    this.enzo.mixer.update(dt);
    this.basket.visible = ea === 'carry';
    if (this.basket.visible) { facadeAt(e.x, e.y, -1.05, 0, this.basket.position); this.basket.position.y += 0.56 + 0.3; this.basket.position.addScaledVector(new T.Vector3(Math.sin(this.enzo.yaw), 0, Math.cos(this.enzo.yaw)), 0.25); this.basket.rotation.y = this.enzo.yaw; }
  }
  private updatePieces(g: SquallGame) {
    const d = g.dora;
    let carried = 0;
    for (const p of g.pieces) {
      let v = this.pieces.get(p.id);
      const show = p.state !== 'banked' && !(p.state === 'lost' && p.how === 'ground' && false);
      if (!show) { if (v) v.o.visible = false; continue; }
      if (!v) { v = this.clothFor(p); this.pieces.set(p.id, v); }
      v.o.visible = true;
      // wet washing darkens and droops
      const wet = p.state === 'lost' ? 1 : p.wet;
      if (Math.abs(wet - v.wet) > 0.04) { v.wet = wet; const c = 1 - wet * 0.5; for (const m of v.mats) m.color.setRGB(c * 0.92, c * 0.95, c); }
      const o = v.o;
      if (p.state === 'pole' || p.state === 'loose' || (p.state === 'lost' && p.how === 'soaked')) {
        const out = 0.62 + p.slot * 0.62;
        facadeAt(p.b, p.f, out, 0, o.position); o.position.y += POLE_Y + 0.02;
        const wind = p.state === 'lost' ? 0 : (g.tick - g.gustT < 90 ? 0.5 : g.gustWarn ? 0.25 : 0.08) + (p.state === 'loose' ? 0.35 : 0);
        o.rotation.set(Math.sin(this.time * 3.1 + p.id) * wind * 0.5 - (p.state === 'lost' ? 0 : wind * 0.3), phiOf(p.b) + Math.sin(this.time * 1.7 + p.id * 1.3) * wind * 0.6, Math.sin(this.time * 2.3 + p.id) * wind * 0.25);
        o.scale.set(CLOTH, CLOTH * (p.state === 'lost' ? 1.12 : 1), CLOTH);
      } else if (p.state === 'falling') {
        facadeAt(p.x, p.y, 1.3, 0, o.position);
        o.rotation.set(Math.sin(p.spin) * 0.8, phiOf(p.x) + p.spin * 0.7, Math.cos(p.spin * 1.3) * 0.5); o.scale.setScalar(CLOTH);
      } else if (p.state === 'carried') {
        // tucked under her raincoat at her side: small, stacked
        const k = carried++;
        o.position.copy(this.dora.pos); o.position.y += 0.32 + k * 0.05;
        const side = new T.Vector3(Math.cos(this.dora.yaw), 0, -Math.sin(this.dora.yaw));
        o.position.addScaledVector(side, -0.28);
        o.rotation.set(0, this.dora.yaw, 0.3); o.scale.setScalar(0.42);
      } else if (p.state === 'lost') {
        // in a puddle on the void deck
        facadeAt(p.x, 0, 1.6 + (p.id % 3) * 0.4, 0, o.position); o.position.y = 0.03;
        o.rotation.set(-PI / 2, phiOf(p.x) + p.id, 0); o.scale.setScalar(0.9);
      }
    }
    void d;
  }
  private updateCrows(g: SquallGame) {
    const live = new Set<number>();
    for (const c of g.crows) {
      live.add(c.id);
      let v = this.crows.get(c.id);
      if (!v) {
        const o = new T.Group(), body = this.piece('crow'), l = this.piece('crow-wing'), r = this.piece('crow-wing');
        r.scale.x = -1; l.position.set(0.05, 0.25, 0); r.position.set(-0.05, 0.25, 0);
        o.add(body, l, r); o.scale.setScalar(1.5); this.scene.add(o); v = { o, l, r }; this.crows.set(c.id, v);
      }
      const peck = c.state === 'peck';
      if (peck) { facadeAt(c.b, c.f, 1.25, 0, v.o.position); v.o.position.y += POLE_Y + 0.02; }
      else { facadeAt(c.x, c.y, 2.2 + (c.state === 'off' ? c.t * 0.05 : 0), 0, v.o.position); }
      const flap = peck ? 0.15 + Math.sin(this.time * 4) * 0.1 : Math.sin(this.time * 18 + c.id) * 0.9;
      v.l.rotation.y = flap; v.r.rotation.y = -flap;
      v.o.rotation.set(peck ? Math.max(0, Math.sin(this.time * 9)) * 0.5 : -0.1, phiOf(c.x) + (c.state === 'in' ? -PI / 2 : c.state === 'off' ? PI / 2 : PI * 0.6), 0);
    }
    for (const [id, v] of this.crows) if (!live.has(id)) { this.scene.remove(v.o); this.crows.delete(id); }
  }
  private updateMarker(g: SquallGame) {
    const d = g.dora;
    const on = this.showMarker && !g.over && (d.state === 'idle' || d.state === 'land') && d.f >= 0;
    this.marker.visible = this.nomark.visible = this.catchMark.visible = false; this.markerState = '';
    if (!on) return;
    if (d.f === 0 && !g.jumpTarget(this.aim.x || (this.aim.y ? 0 : g.aim.x), this.aim.y || (this.aim.x ? 0 : g.aim.y)).ok) return;
    const t = g.jumpTarget(this.aim.x || (this.aim.y ? 0 : g.aim.x), this.aim.y || (this.aim.x ? 0 : g.aim.y));
    const pulse = 1 + Math.sin(this.time * 6) * 0.08;
    if (t.ok) {
      const o = holdOffset(g, t.b, t.f, g.holdKind(t.b, t.f));
      facadeAt(t.b, t.f, o.out + 0.2, o.lx, this.marker.position); this.marker.position.y += o.up + 0.5;
      this.marker.scale.setScalar(0.95 * pulse); this.marker.visible = true; this.markerState = 'land';
    } else {
      facadeAt(t.b, t.f, 1.1, 0, this.nomark.position); this.nomark.position.y += 0.6;
      this.nomark.scale.setScalar(0.95 * pulse); this.nomark.visible = true; this.markerState = 'drop';
      const o = holdOffset(g, t.cb, t.cf, g.holdKind(t.cb, t.cf));
      facadeAt(t.cb, t.cf, o.out + 0.2, o.lx, this.catchMark.position); this.catchMark.position.y += o.up + 0.45; this.catchMark.scale.setScalar(0.55); this.catchMark.visible = true;
    }
  }
  private updateCamera(g: SquallGame, dt: number) {
    // one player: follow that hero; two: frame both, standing further back the further apart they are
    let look: T.Vector3, x: number, dist = this.camDist;
    if (this.follow === 'both') {
      look = this.dora.pos.clone().lerp(this.enzo.pos, 0.5); x = (g.dora.x + g.enzo.x) / 2;
      const span = Math.max(Math.abs(g.dora.x - g.enzo.x) * BAY_W * 0.62, Math.abs(this.dora.pos.y - this.enzo.pos.y) * 1.05);
      dist = clamp(13 + span * 1.25, this.camDist, 46);
      // pulled right back, the heroes grow a little so they still read (30 px or more)
      this.figScale = lerp(this.figScale, Math.max(1, dist / 36), 1 - Math.exp(-dt * 4));
    } else {
      if (this.figScale !== 1) { this.figScale = lerp(this.figScale, 1, 1 - Math.exp(-dt * 4)); if (Math.abs(this.figScale - 1) < 0.01) this.figScale = 1; }
      const f = this.follow === 'dora' ? this.dora : this.enzo;
      look = f.pos.clone(); x = this.follow === 'dora' ? g.dora.x : g.enzo.x;
    }
    look.y += 0.9;
    const ph = phiOf(x) + 0.36;
    const want = new T.Vector3(look.x + Math.sin(ph) * dist, look.y + 3.6, look.z + Math.cos(ph) * dist);
    want.y = Math.max(want.y, 3.2);
    if (!this.camInit) { this.camPos.copy(want); this.camLook.copy(look); this.camInit = true; }
    const k = 1 - Math.exp(-dt * 4);
    this.camPos.lerp(want, k); this.camLook.lerp(look, k);
    this.cam.position.copy(this.camPos); this.cam.lookAt(this.camLook);
    // the light dims as the storm closes over the camera
    const inStorm = clamp((g.front - (x - 7)) / 8, 0, 1);
    this.sun.intensity = lerp(2.4, 0.5, inStorm); this.hemi.intensity = lerp(1.25, 0.85, inStorm);
    (this.scene.fog as T.Fog).far = lerp(420, 140, inStorm);
  }
  private updateRain(g: SquallGame, dt: number) {
    const N = this.rainSeed.length / 4, c = this.camLook, S = this.rainSeed;
    const fall = 26, slant = 7, span = 30, top = 30;
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), pos = new T.Vector3(), one = new T.Vector3(1, 1, 1), zero = new T.Vector3(0, 0, 0);
    e.set(0, Math.atan2(this.cam.position.x - c.x, this.cam.position.z - c.z), Math.atan(slant / fall)); q.setFromEuler(e);
    for (let i = 0; i < N; i++) {
      const s0 = S[i * 4], s1 = S[i * 4 + 1], s2 = S[i * 4 + 2], s3 = S[i * 4 + 3];
      // each streak loops down through a box round the camera's focus, leaning with the wind
      const yy = ((s2 * top - this.time * fall * (0.8 + s3 * 0.4)) % top + top) % top;
      const wx = c.x + (s0 - 0.5) * span * 2 + (top - yy) * slant / fall;
      const wz = c.z + (s1 - 0.15) * span;
      const wy = c.y - 12 + yy;
      // which bay this streak is over, to put it behind the front (all) or in the drizzle (a few)
      const bay = Math.atan2(wx, wz + R) * R / BAY_W + (BAYS - 1) / 2;
      const show = bay < g.front - 0.3 || (bay < g.front + DRIZZLE && s3 < 0.18);
      pos.set(wx, wy, wz); m4.compose(pos, q, show ? one : zero); this.rain.setMatrixAt(i, m4);
    }
    this.rain.instanceMatrix.needsUpdate = true;
    // the concrete darkens bay by bay as the front soaks it
    if (Math.abs(g.front - this.wetFront) > 0.02) {
      this.wetFront = g.front;
      const col = new T.Color();
      for (const w of this.wetMeshes) {
        for (let i = 0; i < w.bays.length; i++) {
          const k = clamp(g.front - w.bays[i] + 0.3, 0, 1);
          col.copy(w.base[i]).multiply(new T.Color(1 - k * 0.42, 1 - k * 0.38, 1 - k * 0.3)); w.im.setColorAt(i, col);
        }
        if (w.im.instanceColor) w.im.instanceColor.needsUpdate = true;
      }
    }
    for (const m of this.curtains) {
      const x = g.front - 0.5 - (m.userData.k as number);
      m.position.copy(facadeAt(x, 0, 40)); m.position.y = 50; m.rotation.set(0, phiOf(x) + PI / 2, 0);
      m.visible = x > -12;
    }
    void dt;
  }

  /** for the browser tests: each hero's height on screen, in CSS pixels */
  /** for the browser tests: the washing the scene shows, by state, to check against the engine */
  clothShown() {
    const g = this.lastGame; let n = 0, wrong = 0;
    if (!g) return { n, wrong, engine: 0 };
    for (const p of g.pieces) {
      const v = this.pieces.get(p.id); if (!v || !v.o.visible) continue; n++;
      if (v.kind !== p.kind || v.fabric !== p.fabric) wrong++;
    }
    return { n, wrong, engine: g.pieces.filter((p) => p.state !== 'banked').length, stray: this.pieces.size - g.pieces.length };
  }
  figurePx() {
    const c = this.renderer.domElement, h = c.clientHeight, out: Record<string, number> = {};
    for (const [n, f] of [['dora', this.dora], ['enzo', this.enzo]] as const) {
      const a = f.pos.clone().project(this.cam), b = f.pos.clone().add(new T.Vector3(0, FIG * this.figScale, 0)).project(this.cam);
      out[n] = Math.abs(b.y - a.y) * h / 2;
    }
    return out;
  }
  /** for the browser tests: is a hero inside the picture */
  onScreen(who: 'dora' | 'enzo') { const p = (who === 'dora' ? this.dora : this.enzo).pos.clone().project(this.cam); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1; }
  /** which clip each hero is playing */
  clips() { return { dora: this.dora.cur, enzo: this.enzo.cur }; }
}

function turnTo(a: number, b: number, k: number) {
  let d = b - a; while (d > PI) d -= PI * 2; while (d < -PI) d += PI * 2;
  return a + d * Math.min(1, k);
}
/** the Blender material name of a figure part */
function matLabel(gltf: GLTF, m: T.SkinnedMesh) {
  const assoc = gltf.parser.associations.get(m) as { meshes?: number; primitives?: number } | undefined;
  if (assoc?.meshes !== undefined) {
    const prim = gltf.parser.json.meshes[assoc.meshes].primitives[assoc.primitives ?? 0];
    if (prim?.material !== undefined) return gltf.parser.json.materials[prim.material].name as string;
  }
  return '';
}
