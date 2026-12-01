// Squall: drawing only. Three.js on the WebGPU renderer (it falls back to WebGL 2 by itself). The block, the estate,
// the poles, the pegs, the crows and both heroes are Blender models (public/art/squall/*.glb, built by the scripts in
// art/blender/); the wall paint, the louvre windows, the vent blocks, the bamboo, the grounds, the washing, the fur,
// the storm sky and the skyline are Codex's paintings. The block is laid out from the engine's facade grid
// (lib/squall-game.ts), one facade module per bay and floor, dead flat, each module carrying the ambient occlusion Blender
// baked into it. The camera faces the wall squarely and only ever tracks; its edges stop at the block's own. One marker
// shows the hold the next key reaches. The rain is a sheet sweeping along the wall from the left: it darkens the
// concrete, never Dora, and takes the washing it reaches off the poles as you watch.
import * as T from 'three/webgpu';
import { uniform, positionLocal, positionWorld, sin, vec2, vec3, vec4, float, uv, texture, mix, color, pow, dot, normalView, positionViewDirection, smoothstep } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { CAUGHT_AT, T_GIVE_PER, type Level, type Piece, type Plan, type SquallGame } from './squall-game';
import { CLIP, ONE_SHOT, type AnimState } from './squall-clips';

export const BAY_W = 3.2, FLOOR_H = 2.8, VOID_H = 3.4;
/** the heroes' height in metres */
const FIG = 1.15;
/** the washing, a little bigger than life so it reads */
const CLOTH = 1.25;
const POLE_Y = 0.62;
/** a pole sticks out at a slant, so the washing on it shows its face to the camera */
const POLE_TURN = 1.0, POLE_LX = -1.05;
/** the camera: how far off the wall, its lens, how far above what it looks at, and how many metres of wall it shows */
const CAM_D = 22, CAM_TILT = 1.5, VIEW_H = 9.8;
const PI = Math.PI;
const art = (n: string) => `/art/squall/${n}`;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (k: number) => k * k * (3 - 2 * k);

/** how high a floor (or a point between floors) is: the void deck is taller than the flats above it */
export const heightOf = (y: number) => (y <= 1 ? Math.max(0, y) * VOID_H : VOID_H + (y - 1) * FLOOR_H);
/** a point on the facade: bay x (float), floor y (float), `out` metres out from the wall, `lx` metres along it */
export function facadeAt(x: number, y: number, out = 0, lx = 0, v = new T.Vector3()) { return v.set(x * BAY_W + lx, heightOf(y), out); }
/** a place along a pole, `d` metres from the wall */
const poleAt = (b: number, f: number, d: number, v: T.Vector3) => { facadeAt(b, f, d * Math.cos(POLE_TURN), POLE_LX + d * Math.sin(POLE_TURN), v); v.y += POLE_Y; return v; };

/** the painted laundry sheet (laundry.webp): each item's uv rectangle (u0, v0, u1, v1), its width over height, and its
 *  width in metres before CLOTH */
const ITEMS: [number, number, number, number, number, number][] = [
  [0.0078, 0.5781, 0.3255, 0.9906, 0.924, 0.62], // school shirt
  [0.3555, 0.5094, 0.6432, 0.9906, 0.718, 0.56], // school pinafore
  [0.6862, 0.5094, 0.9805, 0.9906, 0.734, 0.8], // batik sarong
  [0.0143, 0.0094, 0.319, 0.4906, 0.76, 0.6], // striped towel
  [0.3411, 0.1062, 0.6589, 0.4906, 0.992, 0.6], // polka-dot T-shirt
  [0.6784, 0.0094, 0.9883, 0.4906, 0.773, 0.8], // gingham sarong
];
/** the engine's fabrics (FABRICS in lib/squall-game.ts): which item, dyed which colour */
const FAB_ITEM = [0, 1, 2, 3, 4, 5, 3, 3];
const FAB_TINT = [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xffffff, 0x8fc8ff, 0xffd866];
const PEG_COLS = [0x3fa7e0, 0xf0c22e, 0xe8505b, 0x5cc06a];

function tex(n: string, srgb = true) { const t = new T.TextureLoader().load(art(n)); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
async function texA(n: string, repeat = false) {
  const t = await new T.TextureLoader().loadAsync(art(n)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
/** a small canvas texture (rain streaks, the splash ring, the timing ring) */
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}

/** where Dora's feet go on each kind of hold: metres out from the wall, up from the floor, and along the wall */
function holdOffset(g: SquallGame, b: number, f: number) {
  const h = g.cell(b, f)?.kind ?? 'air';
  // the corridor side: the planters' standing lip, the meter cupboards' steel ledge, the parapet's coping
  if (g.lv.side === 'corridor') {
    if (h === 'ledge') return { out: 0.5, up: 1.2, lx: 0 };
    if (h === 'aircon') return { out: 0.42, up: 0.39, lx: -0.35 };
    if (h === 'enzo') return { out: -0.06, up: 1.05, lx: -0.75 };
  }
  switch (h) {
    case 'ground': return { out: 1.0, up: 0, lx: 0 };
    case 'pipe': return { out: 0.4, up: 0.55, lx: -0.2 };
    case 'stair': return { out: 0.35, up: 0.7, lx: 0 };
    case 'ledge': return { out: 0.5, up: 0.17, lx: 0 };
    case 'aircon': return { out: 0.5, up: 0.78, lx: -0.35 };
    case 'pole': return { out: 1.0, up: POLE_Y - FIG * 0.92, lx: 0.25 };
    case 'enzo': return { out: 0.4, up: 0.8, lx: -0.6 };
    default: return { out: 1.0, up: 0.3, lx: 0 };
  }
}

interface Figure {
  root: T.Group; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; yaw: number; pos: T.Vector3;
  /** a one-shot pose held a moment after the engine moves on, so it reads at a glance */
  held: AnimState | ''; heldT: number;
}
/** one-shot poses that hold for a beat when the hero settles straight after them */
const LINGER = new Set<AnimState>(['grab', 'catch', 'handIn']);
/** each block's light: the afternoon (warm sun, the squall's slate) and the evening (an orange dusk, lit windows) */
/** Enzo's painted head is too big for the cheer's lean: thrown back it folds the face and loses an ear. The head, body
 *  and ears keep a third of the lean, measured from the idle pose, and the fist pumps a little lower, clear of his eye. */
function uprightCheer(clips: T.AnimationClip[]) {
  const cheer = clips.find((c) => c.name === 'cheer'), idle = clips.find((c) => c.name === 'idle'); if (!cheer || !idle) return;
  const a = new T.Quaternion(), b = new T.Quaternion();
  for (const t of cheer.tracks) {
    const m = /^(head|body|ear[LR]|armL)\.quaternion$/.exec(t.name); if (!m) continue;
    const rest = idle.tracks.find((q) => q.name === t.name); if (!rest) continue;
    a.fromArray(rest.values, 0);
    for (let i = 0; i < t.values.length; i += 4) { b.fromArray(t.values, i); b.slerpQuaternions(a, b.clone(), m[1] === 'armL' ? 0.8 : 0.33).toArray(t.values, i); }
  }
}
/** the crows' scale: about 40 px tall from a bay or two away */
const CROW_SCALE = 3.0;
const PALETTE = [
  { sky: 'sky2.webp', wall: 'wall.webp', louvre: 'louvre.webp', glow: 0.22, bg: 0xc9a98e, sun: 0xffd9a6, sunI: 2.6, hemiSky: 0xe6ecf6, hemiGnd: 0x9a8a78, hemiI: 2.1, exp: 1.05, rim: [1, 0.94, 0.85], fog: [0.55, 0.59, 0.65], sunAt: [45, 60, 120], lampI: 0 },
  { sky: 'sky3.webp', wall: 'wall2.webp', louvre: 'louvre2.webp', glow: 1.0, bg: 0x6a4a5a, sun: 0xffb27a, sunI: 1.7, hemiSky: 0xd8c4e4, hemiGnd: 0x7a5a58, hemiI: 1.7, exp: 1.0, rim: [1, 0.78, 0.6], fog: [0.62, 0.46, 0.45], sunAt: [50, 45, 110], lampI: 1 },
];
interface Cloth { o: T.Group; tint: T.Color; wind: { value: number }; wet: number; kind: string; fabric: number; base: T.Color; /** where it was when its state last changed, and when, for its flight */ from: T.Vector3; since: number; last: string; done: boolean }

export class SquallScene {
  readonly renderer: T.WebGPURenderer;
  readonly scene = new T.Scene();
  readonly cam = new T.PerspectiveCamera(50, 1, 0.1, 1500);
  backend: 'webgpu' | 'webgl2' = 'webgl2';
  private dora!: Figure; private enzo!: Figure;
  private kit!: GLTF;
  private mats = new Map<string, T.MeshStandardMaterial | T.MeshBasicMaterial>();
  private laundryTex!: T.Texture;
  private itemGeo: T.BufferGeometry[] = [];
  private pegGeo: { geo: T.BufferGeometry; mat: string }[] = [];
  private pegMats: T.MeshStandardMaterial[] = [];
  private pieces = new Map<number, Cloth>();
  private crows = new Map<number, { o: T.Object3D; mixer: T.AnimationMixer; acts: Map<string, T.AnimationAction>; cur: string; bang: T.Sprite; px: T.Vector3; yaw: number; rim: { value: number }; landed: number }>();
  private uDusk = uniform(0);
  private crowKit!: GLTF; private bangTex!: T.Texture;
  private landAt = -9; private lastState = '';
  /** the block and the estate in front of it, rebuilt when a round is on another block */
  private lvGroup = new T.Group(); private builtLv: Level | null = null; private pal = PALETTE[0];
  private texCache = new Map<string, T.Texture>();
  private uGust = uniform(0);
  /** the one marker, the Space keycap under it when only a long jump gets there, and the glow in Enzo's window */
  private marker!: T.Sprite; private keycap!: T.Sprite; private enzoGlow!: T.Mesh;
  private rainNear!: T.InstancedMesh; private rainFar!: T.InstancedMesh; private rainSeed!: Float32Array;
  private splash!: T.InstancedMesh; private splashes: { x: number; y: number; z: number; t: number }[] = [];
  /** the block's instanced parts, darkened bay by bay as the rain soaks them */
  private wetMeshes: { im: T.InstancedMesh; bays: number[]; base: T.Color[] }[] = []; private wetFront = -99;
  private sheet!: T.Mesh; private uFront = uniform(-99);
  private sky!: T.Mesh; private skyline!: T.Mesh;
  private hemi!: T.HemisphereLight; private sun!: T.DirectionalLight; private stormLight!: T.DirectionalLight;
  private uTime = uniform(0); private uRim = uniform(new T.Color(0xfff0d8));
  private camLook = new T.Vector3(); private camInit = false;
  private time = 0;
  private figScale = 1;
  /** the direction keys held, so the marker shows where they would take her */
  aim = { x: 0, y: 0 };
  showMarker = true;
  /** where the marker is (null: it is not up) */
  marked: Plan | null = null;
  /** for the page: where Enzo is on the canvas, in CSS pixels (the top of his head) */
  enzoAt = { x: 0, y: 0 };

  private constructor(renderer: T.WebGPURenderer) {
    this.renderer = renderer;
    this.backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.scene.fog = new T.Fog(0x8d97a6, 70, 520); this.scene.background = new T.Color(0xc9a98e);
    this.hemi = new T.HemisphereLight(0xcfdcf2, 0x5a4a3c, 1.0); this.scene.add(this.hemi);
    // the warm late-afternoon sun, from the clear side; it casts the shadows
    this.sun = new T.DirectionalLight(0xffd9a6, 3.2); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.035;
    Object.assign(this.sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 220 });
    this.scene.add(this.sun, this.sun.target);
    // a cold slate light from the storm side, which takes over as the squall arrives
    this.stormLight = new T.DirectionalLight(0x7d8fb0, 0.25); this.stormLight.position.set(-80, 40, 30); this.scene.add(this.stormLight);
    this.resize();
  }
  resize() {
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = 2 * Math.atan(VIEW_H / 2 / CAM_D) * 180 / PI; this.cam.updateProjectionMatrix();
  }
  dispose() { this.renderer.dispose(); }

  // ---------------------------------------------------------------- loading
  private async load() {
    const loader = new GLTFLoader();
    const [kit, dora, enzo, crow] = await Promise.all(['block.glb', 'dora.glb', 'enzo.glb', 'crow.glb'].map((n) => loader.loadAsync(art(n))));
    this.kit = kit; this.crowKit = crow;
    // the shade baked into the block, lifted: square on, its blackest corners would swallow whole windows
    kit.scene.traverse((o) => { const c = (o as T.Mesh).geometry?.attributes.color; if (c) for (let i = 0; i < c.count; i++) c.setXYZ(i, 0.45 + 0.55 * c.getX(i), 0.45 + 0.55 * c.getY(i), 0.45 + 0.55 * c.getZ(i)); });
    await this.makeMats();
    const fur = await texA('fur.webp', true);
    uprightCheer(enzo.animations);
    this.dora = this.figure(dora, fur, 0xfff3d6); this.enzo = this.figure(enzo, fur, 0xd7e0ee);
    this.scene.add(this.lvGroup);
    this.buildSky();
    this.buildFx();
    this.buildLevel(this.game0);
    this.buildCloth();
  }
  /** a painting, loaded once */
  private paint(n: string, repeat = false) {
    let t = this.texCache.get(n);
    if (!t) { t = tex(n); if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; this.texCache.set(n, t); }
    return t;
  }
  private async makeMats() {
    const [wall, louvre, vent, ground, bamboo, laundry, leaves, mosaic, parapet] = await Promise.all([
      texA('wall.webp', true), texA('louvre.webp'), texA('vent.webp', true), texA('ground2.webp'), texA('bamboo.webp', true), texA('laundry.webp'),
      texA('leaves.webp'), texA('mosaic.webp', true), texA('parapet.webp')]);
    this.texCache.set('wall.webp', wall); this.texCache.set('louvre.webp', louvre);
    this.laundryTex = laundry;
    // both skies as environments for the shiny things, loaded before anything reflects them
    for (const n of ['sky2.webp', 'sky3.webp']) { const t = await texA(n); t.mapping = T.EquirectangularReflectionMapping; this.texCache.set(n + '#env', t); }
    const env = this.envOf('sky2.webp');
    // the rain trees' and angsanas' canopies sway, more towards their crowns and wildly in a gust
    const sway = (m: T.MeshStandardNodeMaterial) => {
      const h = positionLocal.y.sub(5).max(0), ph = positionLocal.x.mul(0.35).add(positionLocal.z.mul(0.27)), w = this.uGust.mul(0.05).add(0.012);
      m.positionNode = positionLocal.add(vec3(sin(this.uTime.mul(1.7).add(ph)).mul(h).mul(w), 0, sin(this.uTime.mul(1.3).add(ph.mul(1.3))).mul(h).mul(w).mul(0.6)));
      // at dusk the lit windows warm the canopies: the leaves glow a soft amber, more towards the crown that faces the
      // block, so they read as trees and not black blobs (a glow through the leaf painting, not a rim: edge-on leaf
      // cards would flare)
      const crown = positionLocal.y.sub(3).max(0).mul(0.12).min(1).mul(0.5).add(0.5);
      const leaf = m.map ? texture(m.map).rgb : vec3(0.12, 0.2, 0.13);
      m.emissiveNode = leaf.mul(color(0xffb070)).mul(crown).mul(this.uDusk.mul(0.5));
      return m as unknown as T.MeshStandardMaterial;
    };
    const seen = new Map<string, T.Color>();
    this.kit.scene.traverse((o) => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined; if (m && m.name && !seen.has(m.name)) seen.set(m.name, m.color.clone()); });
    const std = (o: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
    for (const [name, col] of seen) {
      let m: T.MeshStandardMaterial | T.MeshBasicMaterial;
      if (name === 'facade') m = std({ map: wall, roughness: 0.93 });
      else if (name === 'trim') m = std({ map: wall, color: 0xeee8dc, roughness: 0.9 });
      else if (name === 'glass') m = new T.MeshStandardMaterial({ color: 0xa9cdd6, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.4, depthWrite: false });
      else if (name === 'lamp') m = new T.MeshBasicMaterial({ color: 0xfff0c2 });
      else if (name === 'louvre') m = std({ map: louvre, roughness: 0.3, emissiveMap: louvre, emissive: 0xffffff, emissiveIntensity: 0.22 });
      else if (name === 'ventwall') m = std({ map: vent, roughness: 0.95 });
      else if (name === 'ground') m = std({ map: ground, roughness: 0.6 });
      else if (name === 'leaves') m = sway(new T.MeshStandardNodeMaterial({ map: leaves, color: 0xffffff, roughness: 0.75, alphaTest: 0.45, side: T.DoubleSide }));
      else if (name === 'canopy-dark') m = sway(new T.MeshStandardNodeMaterial({ color: 0x35573a, roughness: 0.9 }));
      // the dragon playground under storm light: its tiles and paint muted and wet, its pit wet rubber matting
      else if (name === 'mosaic') m = std({ map: mosaic, color: 0xa8a39a, roughness: 0.3 });
      else if (name === 'sand') m = std({ color: 0x343d3b, roughness: 0.35 });
      else if (name.startsWith('play-')) { const c = col.clone(), gr = (c.r + c.g + c.b) / 3; m = std({ color: c.lerp(new T.Color(gr, gr, gr), 0.45).multiplyScalar(0.7), roughness: 0.3 }); }
      else if (name === 'parapet') m = std({ map: parapet, roughness: 0.92 });
      else if (name === 'puddle') m = std({ color: 0x2a3340, roughness: 0.04, metalness: 0.6, envMap: env, envMapIntensity: 1.1 });
      else if (name === 'car-red' || name === 'car-white') m = std({ color: col, roughness: 0.28, metalness: 0.15, envMap: env, envMapIntensity: 0.6 });
      else if (name === 'car-glass') m = std({ color: 0x223040, roughness: 0.08, metalness: 0.5, envMap: env, envMapIntensity: 0.9 });
      else if (name === 'chrome') m = std({ color: 0xcfd4da, roughness: 0.2, metalness: 0.9, envMap: env });
      else if (name === 'drain-water') {
        // running water: bright ripples hurrying down the channel
        const nm = new T.MeshStandardNodeMaterial({ roughness: 0.06, metalness: 0.4, envMap: env, envMapIntensity: 0.8 });
        nm.colorNode = mix(color(0x3a4a48), color(0x9fb4b0), pow(sin(uv().y.mul(18).sub(this.uTime.mul(7)).add(sin(uv().x.mul(9)).mul(1.5))).mul(0.5).add(0.5), 4));
        m = nm as unknown as T.MeshStandardMaterial;
      }
      else if (name === 'bamboo') m = std({ map: bamboo, roughness: 0.5 });
      else if (name === 'bamboo-node') m = std({ color: 0x9a6a2c, roughness: 0.55 });
      else if (name === 'metal' || name === 'grille' || name === 'pipe') m = std({ color: col, roughness: 0.45, metalness: 0.35 });
      else m = std({ color: col });
      m.name = name; this.mats.set(name, m);
    }
    this.bangTex = await texA('bang.webp');
    this.pegMats = PEG_COLS.map((c) => std({ color: c, roughness: 0.35 }));
  }
  /** the meshes under a named node of the kit, one per material */
  private parts(name: string) {
    const node = this.kit.scene.getObjectByName(name); if (!node) throw new Error(`block.glb has no ${name}`);
    const out: { geo: T.BufferGeometry; mat: string }[] = [];
    node.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) out.push({ geo: m.geometry, mat: (m.material as T.Material).name }); });
    return out;
  }
  /** a kit material, the variant that reads the baked shade from the vertex colours when the mesh carries it */
  private mat(n: string, geo?: T.BufferGeometry) {
    const base = this.mats.get(n) ?? this.mats.get('trim')!;
    if (!geo?.attributes.color || !(base as T.MeshStandardMaterial).isMeshStandardMaterial) return base;
    const key = n + '|ao';
    let m = this.mats.get(key);
    if (!m) { m = (base as T.MeshStandardMaterial).clone(); m.vertexColors = true; this.mats.set(key, m); }
    return m;
  }
  /** a copy of a kit piece as an ordinary object */
  private piece(name: string, shadow = true) {
    const g = new T.Group();
    for (const p of this.parts(name)) { const m = new T.Mesh(p.geo, this.mat(p.mat, p.geo)); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
    return g;
  }
  /** many copies of a kit piece, one draw per material, each placed by a matrix and optionally tinted */
  private instanced(name: string, mats: T.Matrix4[], tint?: T.Color[], cast = true, parent: T.Object3D = this.scene) {
    if (!mats.length) return;
    for (const p of this.parts(name)) {
      const im = new T.InstancedMesh(p.geo, this.mat(p.mat, p.geo), mats.length);
      const wets = tint !== undefined && p.mat !== 'glass' && p.mat !== 'lamp';
      const base: T.Color[] = [], bays: number[] = [];
      mats.forEach((m, i) => {
        im.setMatrixAt(i, m);
        if (!wets) return;
        base.push(p.mat === 'facade' || p.mat === 'trim' ? tint![i].clone() : new T.Color(1, 1, 1)); im.setColorAt(i, base[i]);
        bays.push(m.elements[12] / BAY_W);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = cast && p.mat !== 'glass'; im.receiveShadow = true; parent.add(im);
      if (wets) this.wetMeshes.push({ im, bays, base });
    }
  }
  private place(x: number, y: number, out = 0, lx = 0, up = 0, turn = 0) {
    const p = facadeAt(x, y, out, lx); p.y += up;
    return new T.Matrix4().compose(p, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn), new T.Vector3(1, 1, 1));
  }

  // ---------------------------------------------------------------- the figures
  private figure(gltf: GLTF, fur: T.Texture, rim: number): Figure {
    const root = new T.Group(), model = gltf.scene;
    model.scale.setScalar(FIG); root.add(model);
    const meshes: T.SkinnedMesh[] = [];
    const ink = new T.MeshBasicMaterial({ color: 0x2b1d1c, side: T.BackSide });
    const furTex = texture(fur, uv().mul(vec2(3, 2)));
    const rimNode = (k: number) => this.uRim.mul(pow(float(1).sub(dot(normalView, positionViewDirection).abs()), 2.6).mul(k));
    model.traverse((o) => {
      const m = o as T.SkinnedMesh; if (!m.isSkinnedMesh) return;
      const src = m.material as T.MeshStandardMaterial, n = matLabel(gltf, m) || src.name;
      let mt: T.Material;
      // a painted figure (made from Codex paintings, art/blender/painted_rig.py): one mesh, its paint in one texture
      if (n === 'painted' && src.map) { const nm = new T.MeshStandardNodeMaterial({ map: src.map, roughness: 0.8, metalness: 0 }); nm.emissiveNode = rimNode(0.35); mt = nm; }
      else if (n === 'shine' || n === 'shine2') mt = new T.MeshBasicMaterial({ color: 0xffffff });
      else if (n === 'whisker') mt = new T.MeshBasicMaterial({ color: 0x4a3a38 });
      else {
        const nm = new T.MeshStandardNodeMaterial({ color: src.color, roughness: 0.9, metalness: 0 });
        if (n === 'fur' || n === 'belly') {
          // the painted fur, its clumps of light and shadow, over the base colour; a soft warm rim round the edge
          nm.colorNode = color(src.color).mul(mix(float(0.66), float(1.16), furTex.r));
          nm.emissiveNode = rimNode(0.55); nm.roughness = 1;
        } else if (n === 'eye' || n === 'pupil') { nm.roughness = 0.04; nm.metalness = 0; nm.emissiveNode = rimNode(0.1); }
        else if (n === 'nose' || n === 'pink') nm.roughness = 0.6;
        else { nm.emissiveNode = rimNode(0.25); nm.roughness = n === 'raincoat' ? 0.35 : 0.8; }
        mt = nm;
      }
      m.material = mt; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.renderOrder = 2;
      meshes.push(m);
    });
    for (const m of [...meshes]) {
      const label = matLabel(gltf, m);
      if (label === 'whisker' || label === 'shine' || label === 'blush' || label === 'shine2' || label === 'pupil') continue;
      // the ink outline: each part again, a touch fatter and drawn inside out, on the same skeleton (never the whiskers,
      // the eye shines or the blush)
      const g = m.geometry.clone(), pos = g.attributes.position as T.BufferAttribute, nor = g.attributes.normal as T.BufferAttribute;
      const w = label === 'eye' || label === 'nose' || label === 'button' ? 0.004 : 0.012;
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * w, pos.getY(i) + nor.getY(i) * w, pos.getZ(i) + nor.getZ(i) * w);
      const o = new T.SkinnedMesh(g, ink); o.frustumCulled = false; o.renderOrder = 2;
      m.parent!.add(o); o.bind(m.skeleton, m.bindMatrix);
    }
    const mixer = new T.AnimationMixer(model), actions = new Map<string, T.AnimationAction>();
    for (const c of gltf.animations) actions.set(c.name, mixer.clipAction(c));
    const f: Figure = { root, mixer, actions, cur: '', yaw: 0, pos: new T.Vector3(), held: '', heldT: 0 };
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
    // the painted storm-and-sun sky on a dome that rides with the camera: the squall behind the far (left) end of the
    // block, the sunny side behind the camera's right shoulder
    const sky = tex('sky2.webp');
    this.sky = new T.Mesh(new T.SphereGeometry(900, 48, 24, -0.3 * PI * 1.5, PI * 1.5, 0, PI * 0.56), new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false, depthWrite: false }));
    this.sky.rotation.y = -PI / 2; this.sky.renderOrder = -10; this.scene.add(this.sky);
    // the distant estates: Codex's skyline painted round the horizon
    const line = tex('skyline.webp'); line.wrapS = T.RepeatWrapping; line.repeat.x = -5;
    this.skyline = new T.Mesh(new T.CylinderGeometry(560, 560, 120, 64, 1, true), new T.MeshBasicMaterial({ map: line, side: T.BackSide, transparent: true, alphaTest: 0.05, fog: false, color: 0xc9d0dc, depthWrite: false }));
    this.skyline.renderOrder = -9; this.scene.add(this.skyline);
    // wide ground under everything: the estate's grass running out to the skyline
    const estate = tex('grass.webp'); estate.wrapS = estate.wrapT = T.MirroredRepeatWrapping; estate.repeat.set(17, 17);
    const ground = new T.Mesh(new T.CircleGeometry(170, 48), new T.MeshStandardMaterial({ map: estate, color: 0xb4bfae, roughness: 0.95 }));
    ground.rotation.x = -PI / 2; ground.position.set(0, -0.08, 0); ground.receiveShadow = true; this.scene.add(ground);
  }
  /** the block a round is on, the estate in front of it and its light; the old one goes */
  private buildLevel(g: SquallGame) {
    const lv = g.lv;
    for (const c of [...this.lvGroup.children]) this.lvGroup.remove(c);
    this.wetMeshes = []; this.wetFront = -99;
    this.builtLv = lv; this.pal = PALETTE[lv.side === 'corridor' ? 1 : 0]; this.uDusk.value = lv.side === 'corridor' ? 1 : 0;
    // repaint: the wall, the louvres (lit from inside at dusk), the sky and what the puddles and cars reflect
    const P = this.pal, wall = this.paint(P.wall, true), louvre = this.paint(P.louvre), sky = this.paint(P.sky);
    for (const [k, m] of this.mats) {
      const sm = m as T.MeshStandardMaterial, n = k.split('|')[0];
      if (n === 'facade' || n === 'trim') { sm.map = wall; sm.needsUpdate = true; }
      else if (n === 'louvre') { sm.map = sm.emissiveMap = louvre; sm.emissiveIntensity = P.glow; sm.needsUpdate = true; }
      else if (sm.envMap) { sm.envMap = this.envOf(P.sky); sm.needsUpdate = true; }
    }
    (this.sky.material as T.MeshBasicMaterial).map = sky; (this.sky.material as T.MeshBasicMaterial).needsUpdate = true;
    (this.scene.background as T.Color).set(P.bg);
    this.hemi.color.set(P.hemiSky); this.hemi.groundColor.set(P.hemiGnd);
    this.lvGroup.add(this.enzoGlow);
    this.buildEstate(g);
    this.buildBlock(g);
  }
  /** a sky painting as an environment for the shiny things (the puddles, the drains, the cars) */
  private envOf(n: string) {
    let t = this.texCache.get(n + '#env');
    if (!t) { t = tex(n); t.mapping = T.EquirectangularReflectionMapping; this.texCache.set(n + '#env', t); }
    return t;
  }
  /** the estate: the grounds, a drain along the void deck, puddles, bicycles under the block, and rain trees and
   *  angsanas behind it, seen between two blocks and under them (nothing stands between the camera and the wall) */
  private buildEstate(g: SquallGame) {
    const at = (x: number, out: number, turn = 0, sc = 1) => this.place(x, 0, out, 0, 0, turn).multiply(new T.Matrix4().makeScale(sc, sc, sc));
    const L = this.lvGroup, bays = g.lv.bays;
    const gr = this.piece('grounds', false); gr.position.copy(facadeAt((bays - 1) / 2, 0)); L.add(gr);
    const rain: T.Matrix4[] = [], ang: T.Matrix4[] = [];
    for (const [x, z, k] of [[-3, -24, 0], [3, -30, 1], [6.2, -20, 1], [8, -34, 0], [bays + 2, -26, 1]] as const) (k ? ang : rain).push(at(x, z, x * 0.7));
    for (const n of ['raintree-trunk', 'raintree-canopy']) this.instanced(n, rain, undefined, false, L);
    for (const n of ['angsana-trunk', 'angsana-canopy']) this.instanced(n, ang, undefined, false, L);
    const drains: T.Matrix4[] = [];
    for (let b = -3; b <= bays + 2; b++) drains.push(this.place(b, 0, 2.3, 0, 0.06).multiply(new T.Matrix4().makeScale(1, 0.25, 1)));
    this.instanced('drain', drains, undefined, false, L);
    this.instanced('puddle', [[1, 3.4, 0.2], [4, 3.9, 2.2], [7.4, 3.5, 1.3], [10.8, 3.8, 1.8]].map(([x, z, r]) => at(x, z, r, 1.2)), undefined, false, L);
    this.instanced('bicycle', [[2.2, -1.4, 0.35], [2.45, -1.3, 0.3], [bays - 2.6, -1.6, -0.3], [bays - 2.3, -1.5, -0.25]].map(([x, z, r]) => at(x, z, PI / 2 + r)), undefined, true, L);
  }
  private buildBlock(g: SquallGame) {
    const corr = g.lv.side === 'corridor', { bays, floors } = g.lv;
    // 1970s HDB paint: cream, mint, salmon pink and butter bands; the evening block wears one apricot coat, lightly varied
    const tints = (corr ? [0xf2ebe6, 0xe9e2dc, 0xf5eee8, 0xe4ddd8, 0xefe8e2] : [0xf6e9cc, 0xc9e2c2, 0xf3c3bb, 0xf5dca0, 0xbfd8e0]).map((c) => new T.Color(c));
    const by: Record<string, T.Matrix4[]> = {}, tintBy: Record<string, T.Color[]> = {};
    const add = (n: string, m: T.Matrix4, t?: T.Color) => { (by[n] ??= []).push(m); (tintBy[n] ??= []).push(t ?? tints[0]); };
    const open = (b: number) => g.cell(b, 1)?.kind === 'air', second = (b: number) => { for (let k = 0; k < b; k++) if (open(k)) return 2; return 0; };
    const band = (b: number, f: number) => tints[(Math.floor((f - 1) / 2) + second(b)) % tints.length];
    for (let b = 0; b < bays; b++) {
      if (open(b)) continue;
      add('voiddeck', this.place(b, 0));
      add('roof', this.place(b, floors + 1), band(b, floors));
      for (let f = 1; f <= floors; f++) {
        const k = g.cells[f][b].kind;
        if (corr) {
          // the corridor side: each bay brings its own stretch of corridor (the stairwells still need the strip); a
          // drainpipe bay is a slim column carrying the pipe
          add(k === 'stair' ? 'mod-stair' : k === 'pipe' ? 'corr-pipe' : k === 'ledge' ? 'corr-planter' : k === 'aircon' ? 'corr-meter' : 'corr-window', this.place(b, f), band(b, f));
          if (k === 'stair') add('corridor', this.place(b, f));
        } else {
          add(k === 'stair' ? 'mod-stair' : k === 'pipe' ? 'mod-pipe' : k === 'ledge' ? 'mod-ledge' : k === 'aircon' ? 'mod-aircon' : 'mod-window', this.place(b, f), band(b, f));
          add('corridor', this.place(b, f));
        }
        if (k === 'pole') add('pole', facadeMatrix(b, f));
      }
    }
    for (let b = 0; b <= bays; b++) if ((b === bays || open(b)) !== (b === 0 || open(b - 1))) for (let f = 0; f <= floors; f++) add('end', f ? this.place(b - 0.5, f, 0, b === bays || open(b) ? 0.3 : -0.3) : this.place(b - 0.5, 0.6 / 3.4, 0, 0), band(Math.min(b, bays - 1), Math.max(1, f)));
    for (const n in by) this.instanced(n, by[n], tintBy[n], n !== 'corridor', this.lvGroup);
    // Enzo's window: the one lit window on the block
    const e = g.enzo; facadeAt(e.b, e.f, corr ? -1.6 : -0.5, 0, this.enzoGlow.position); this.enzoGlow.position.y += corr ? 1.75 : 1.62; this.enzoGlow.scale.set(corr ? 3 : 2.2, corr ? 2 : 1.6, 1);
  }
  private buildCloth() {
    // one hanging sheet per item of the laundry painting, its top edge on the pole, split so it can flap
    for (const [u0, v0, u1, v1, asp, w] of ITEMS) {
      const W = w * CLOTH, H = W / asp;
      const geo = new T.PlaneGeometry(W, H, 6, 8); geo.translate(0, -H / 2, 0);
      const uvA = geo.attributes.uv as T.BufferAttribute;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, lerp(u0, u1, uvA.getX(i)), lerp(v0, v1, uvA.getY(i)));
      geo.userData.h = H; geo.userData.w = W;
      this.itemGeo.push(geo);
    }
    this.pegGeo = this.parts('peg');
  }
  /** one material for all the washing (one shader to compile, not one per piece): each piece's tint, wind and phase
   *  are read off its mesh as it is drawn */
  private clothMat?: T.MeshStandardNodeMaterial;
  private clothFor(p: Piece): Cloth {
    const item = FAB_ITEM[p.fabric] ?? 0, geo = this.itemGeo[item], W = geo.userData.w as number;
    const base = new T.Color(FAB_TINT[p.fabric] ?? 0xffffff);
    if (!this.clothMat) {
      const mat = new T.MeshStandardNodeMaterial({ alphaTest: 0.45, side: T.DoubleSide, roughness: 0.92 });
      const tint = uniform(new T.Color(1, 1, 1)).onObjectUpdate(({ object }) => (object!.userData.tint as T.Color));
      const wind = uniform(0.1).onObjectUpdate(({ object }) => (object!.userData.wind as { value: number }).value);
      const phase = uniform(0).onObjectUpdate(({ object }) => object!.userData.phase as number);
      const hgt = uniform(1).onObjectUpdate(({ object }) => object!.userData.h as number);
      const tex = texture(this.laundryTex, uv());
      mat.colorNode = vec4(tex.rgb.mul(tint), tex.a);
      // the wind: the cloth billows out from the wall and ripples, more the further down it hangs (it is pegged at the top)
      const k = positionLocal.y.negate().div(hgt).clamp(0, 1), t = this.uTime.add(phase);
      const ripple = sin(t.mul(6.5).add(positionLocal.x.mul(7)).add(k.mul(4))).mul(wind).mul(k.pow(1.2));
      mat.positionNode = positionLocal.add(vec3(sin(t.mul(2.7).add(k.mul(1.5))).mul(wind).mul(k).mul(0.18), ripple.abs().mul(0.08).negate(), ripple.mul(0.32).add(wind.mul(k).mul(0.25))));
      this.clothMat = mat;
    }
    const wind = { value: 0.1 }, tint = base.clone();
    const o = new T.Group(), m = new T.Mesh(geo, this.clothMat); m.castShadow = true; m.receiveShadow = true; o.add(m);
    m.userData = { tint, wind, phase: (p.id * 1.7) % 6.28, h: geo.userData.h as number };
    for (const s of [-1, 1]) for (const part of this.pegGeo) {
      const pm = new T.Mesh(part.geo, part.mat === 'peg' ? this.pegMats[(p.id + (s > 0 ? 1 : 0)) % 4] : this.mat(part.mat));
      pm.position.set(s * W * 0.36, 0, 0); pm.rotation.y = PI / 2; pm.castShadow = true; o.add(pm);
    }
    this.scene.add(o);
    return { o, tint, wind, wet: -1, kind: p.kind, fabric: p.fabric, base, from: new T.Vector3(), since: -9, last: p.state, done: false };
  }
  private buildFx() {
    const sm = (map: T.Texture, op = 1) => { const s = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false, opacity: op })); s.renderOrder = 10; this.scene.add(s); return s; };
    this.marker = sm(tex('marker.webp'));
    this.keycap = sm(canvasTex(256, 96, (c) => {
      c.fillStyle = '#12263a'; c.strokeStyle = '#ffd24a'; c.lineWidth = 8; c.beginPath(); c.roundRect(6, 6, 244, 84, 22); c.fill(); c.stroke();
      c.fillStyle = '#ffe9a8'; c.font = '800 52px ui-rounded, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Space', 128, 50);
    }));
    this.keycap.renderOrder = 11;
    // rain: two depths of streaks round the camera, shown behind the front only
    const streak = canvasTex(8, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0.2)'); c.fillStyle = g; c.fillRect(2, 0, 4, 128); });
    const NN = 1400, NF = 3600; this.rainSeed = new Float32Array((NN + NF) * 4);
    for (let i = 0; i < this.rainSeed.length; i++) this.rainSeed[i] = Math.random();
    const rainMat = (op: number, col: number) => new T.MeshBasicMaterial({ map: streak, color: col, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide, fog: false });
    this.rainNear = new T.InstancedMesh(new T.PlaneGeometry(0.035, 1.3), rainMat(0.65, 0xe9f1fb), NN);
    this.rainFar = new T.InstancedMesh(new T.PlaneGeometry(0.09, 3.2), rainMat(0.42, 0xc9d6e6), NF);
    for (const r of [this.rainNear, this.rainFar]) { r.frustumCulled = false; r.renderOrder = 6; this.scene.add(r); }
    // splashes off the ledges and slab edges: rings that spread and fade (additive, so black is nothing)
    const ringTex = canvasTex(64, 64, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.arc(32, 32, 26, 0, PI * 2); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(32, 32, 8, 0, PI * 2); c.fill(); });
    this.splash = new T.InstancedMesh(new T.PlaneGeometry(0.34, 0.34).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: ringTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 220);
    this.splash.frustumCulled = false; this.splash.renderOrder = 7; this.scene.add(this.splash);
    for (let i = 0; i < 220; i++) { this.splashes.push({ x: 0, y: -99, z: 0, t: Math.random() }); this.splash.setColorAt(i, new T.Color(0, 0, 0)); }
    // the rain: a sheet over the wall from its edge leftwards, behind Dora and the washing. Streaks pour down it, and the
    // edge is a bright slanting line that says where the rain has got to
    const st = canvasTex(256, 256, (c) => { c.clearRect(0, 0, 256, 256); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(255,255,255,${0.06 + Math.random() * 0.3})`; c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 1.5, 30 + Math.random() * 90); } });
    st.wrapS = st.wrapT = T.RepeatWrapping;
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const px = positionWorld.x.add(positionWorld.y.mul(-0.1)), d = this.uFront.sub(px);
    const fall = texture(st, vec2(positionWorld.x.sub(positionWorld.y.mul(0.1)).div(7), positionWorld.y.div(9).add(this.uTime.mul(1.9)))).a;
    const edge = smoothstep(float(0.55), float(0), d.abs());
    m.colorNode = mix(color(0x34465e), color(0xdcebff), fall.mul(0.8).add(edge.mul(0.75)).clamp(0, 1));
    m.opacityNode = smoothstep(float(-0.25), float(0.5), d).mul(float(0.5).add(fall.mul(0.45)).add(edge.mul(0.35))).clamp(0, 0.92);
    this.sheet = new T.Mesh(new T.PlaneGeometry(160, 60), m); this.sheet.renderOrder = 1; this.scene.add(this.sheet);
    this.enzoGlow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ fog: false, toneMapped: false, map: canvasTex(64, 64, (c) => {
      const g = c.createRadialGradient(32, 40, 4, 32, 32, 46); g.addColorStop(0, '#ffe9a0'); g.addColorStop(0.55, '#ffb24a'); g.addColorStop(1, '#c9601f'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    }) }));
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
    if (g !== this.lastGame) { this.reset(); this.lastGame = g; if (g.lv !== this.builtLv) this.buildLevel(g); }
    this.time += dt; this.uTime.value = this.time;
    this.updateHeroes(g, dt);
    this.updatePieces(g);
    this.updateCrows(g, dt);
    this.updateMarker(g);
    this.updateCamera(g, dt);
    this.updateWeather(g, dt);
    this.renderer.render(this.scene, this.cam);
  }
  private heroPose(g: SquallGame, who: 'dora' | 'enzo') {
    const v = new T.Vector3();
    if (who === 'dora') {
      const d = g.dora, k = d.state === 'idle' || d.dur <= 0 ? 1 : clamp(d.t / d.dur, 0, 1);
      const still = d.state === 'idle' || d.state === 'grab' || d.state === 'give';
      const a = holdOffset(g, still ? d.b : Math.round(d.fx), still ? d.f : Math.round(d.fy)), b = holdOffset(g, still ? d.b : Math.round(d.tx), still ? d.f : Math.round(d.ty));
      const far = d.state === 'long' ? Math.sin(PI * k) * 0.8 : 0;
      facadeAt(d.x, d.y, lerp(a.out, b.out, k) + far, lerp(a.lx, b.lx, k), v); v.y += lerp(a.up, b.up, k);
      return v;
    }
    // Enzo leans out of the open half of his window, or over the corridor's parapet
    const corr = g.lv.side === 'corridor';
    facadeAt(g.enzo.b, g.enzo.f, corr ? -0.25 : 0.1, 0.3, v); v.y += corr ? 0.85 : 0.8;
    return v;
  }
  private updateHeroes(g: SquallGame, dt: number) {
    const d = g.dora;
    this.dora.pos.copy(this.heroPose(g, 'dora')); this.dora.root.position.copy(this.dora.pos);
    const da = this.linger(this.dora, g.doraAnim(), dt); this.play(this.dora, da);
    if (d.state !== this.lastState) { if (d.state === 'idle' && d.landT > 0) this.landAt = this.time; this.lastState = d.state; }
    // a landing squashes her down and springs her back up (a quarter of a second, toon style)
    const ls = this.time - this.landAt, sq = ls < 0.28 ? Math.sin((ls / 0.28) * PI) * (1 - ls / 0.28) * 0.6 : 0;
    this.dora.root.scale.set(this.figScale * (1 + sq * 0.3), this.figScale * (1 - sq * 0.38), this.figScale * (1 + sq * 0.3));
    // she turns her back to climb; otherwise she faces out, towards the way she is going
    const h = g.cell(d.b, d.f)?.kind;
    let yaw = d.face * 0.35;
    if (da === 'climbUp' || da === 'climbDown' || da === 'shimmy' && h !== 'ledge' && h !== 'enzo') yaw = PI - d.face * 0.5;
    else if (da === 'pullUp') yaw = PI * 0.85;
    else if (da === 'handIn') yaw = d.face * 0.9;
    else if (da === 'grab' || da === 'catch' || da === 'cheer') yaw = 0;
    else if (da === 'run' || da === 'jump' || da === 'fall') yaw = d.face * (d.tx === d.fx ? 0.35 : 1.0);
    this.dora.yaw = turnTo(this.dora.yaw, yaw, dt * 14); this.dora.root.rotation.y = this.dora.yaw;
    this.dora.mixer.update(dt);
    // Enzo, always at his window, turned to where she is
    this.enzo.pos.copy(this.heroPose(g, 'enzo')); this.enzo.root.position.copy(this.enzo.pos); this.enzo.root.scale.setScalar(this.figScale);
    const ea = this.linger(this.enzo, g.enzoAnim(), dt); this.play(this.enzo, ea);
    this.enzo.yaw = turnTo(this.enzo.yaw, clamp((d.x - g.enzo.b) * 0.3, -0.6, 0.6), dt * 8); this.enzo.root.rotation.y = this.enzo.yaw;
    this.enzo.mixer.update(dt);
  }
  /** hold a one-shot pose (a grab, a catch, a scare) for a beat when the engine settles straight after it, so each
   *  reads at a glance; any move cuts it short */
  private linger(f: Figure, want: AnimState, dt: number): AnimState {
    f.heldT -= dt;
    if (LINGER.has(want)) { if (f.held !== want) { f.held = want; f.heldT = 0.6; } return want; }
    if (f.held && f.heldT > 0 && (want === 'hang' || want === 'idle')) return f.held;
    f.held = ''; return want;
  }
  /** where a piece goes in her arms: an armful, stacked up as it grows, on the camera's side of her */
  private armful(k: number, v: T.Vector3) { return v.copy(this.dora.pos).add(new T.Vector3(k % 2 ? 0.22 : -0.22, 0.46 + Math.floor(k / 2) * 0.13, 0.42 + k * 0.03)); }
  private updatePieces(g: SquallGame) {
    const gust = g.tick - g.gustT < 90 ? 1 : 0, at = new T.Vector3();
    this.uGust.value = lerp(this.uGust.value, gust, 0.05);
    for (const p of g.pieces) {
      let v = this.pieces.get(p.id);
      if (!v) { v = this.clothFor(p); this.pieces.set(p.id, v); }
      if (v.last !== p.state) { if (v.last !== 'loose' || p.state !== 'falling') v.from.copy(v.o.position); v.last = p.state; v.done = false; }
      const o = v.o, since = (g.tick - p.at) / 60;
      if (v.done) { o.visible = false; continue; }
      o.visible = true;
      // the rain darkens what it takes
      const wet = p.state === 'lost' ? 1 : 0;
      if (wet !== v.wet) { v.wet = wet; v.tint.copy(v.base).multiplyScalar(1 - wet * 0.35); }
      switch (p.state) {
        case 'pole': case 'loose': {
          poleAt(p.b, p.f, 0.62 + p.slot * 1.15, o.position); o.position.y += 0.06;
          const near = clamp(1 - (p.b - g.front) / 5, 0, 1), shake = p.state === 'loose' ? 1 : 0;
          v.wind.value = 0.1 + near * 0.2 + gust * 0.25 + shake * 0.6;
          o.rotation.set(0, POLE_TURN - PI / 2, shake * Math.sin(this.time * 22 + p.id) * 0.28); o.scale.setScalar(1); break;
        }
        case 'falling': facadeAt(p.x, p.y, 1.5, 0, o.position); o.position.y += 0.7; v.wind.value = 0.6; o.rotation.set(0, Math.sin(p.spin) * 0.6, Math.cos(p.spin * 1.3) * 0.5); o.scale.setScalar(1); break;
        case 'down': facadeAt(p.b, 0, 1.5, 0, o.position); o.position.y = 0.6; o.rotation.set(-0.9, 0, 0.2); o.scale.setScalar(0.9); v.wind.value = 0.05; break;
        // off the pole into her arms: a quick arc, then it rides in the armful
        case 'carried': {
          const k = ease(clamp(since / 0.3, 0, 1)); this.armful(g.dora.carried.indexOf(p), at);
          o.position.copy(v.from).lerp(at, k); o.position.y += Math.sin(PI * k) * 0.5; o.position.z += Math.sin(PI * k) * 0.6;
          o.rotation.set(0, 0, (p.id % 2 ? 0.2 : -0.2) + (1 - k) * 0.6); o.scale.setScalar(lerp(1, 0.36, k)); v.wind.value = 0.05; break;
        }
        // over to Enzo, one at a time
        case 'saved': {
          if (since < 0) { this.armful(Math.max(0, Math.round(-since * 60 / T_GIVE_PER)), o.position); v.from.copy(o.position); break; }
          const k = clamp(since / 0.45, 0, 1); at.copy(this.enzo.pos).add(new T.Vector3(0, 0.55, 0.35));
          o.position.copy(v.from).lerp(at, ease(k)); o.position.y += Math.sin(PI * k) * 0.8; o.position.z += Math.sin(PI * k) * 0.5;
          o.rotation.set(0, 0, k * PI * 2); o.scale.setScalar(lerp(0.55, 0.4, k)); v.done = k >= 1; break;
        }
        // caught by the rain: it goes dark, is torn off its pegs and beaten down out of sight
        case 'lost': {
          const k = since / 1.5;
          o.position.copy(v.from); o.position.x -= k * k * 1.6; o.position.y -= Math.max(0, k - 0.2) ** 2 * 11; o.position.z += k * 0.4;
          o.rotation.z = -k * 2.2; v.wind.value = 0.8; v.done = k >= 1.4 || o.position.y < -1; break;
        }
      }
    }
  }
  /** the house crows: Blender's rigged crow, flying in along the block, perched on a pole hopping and pecking at the
   *  pegs, then off: a startled flap and away, a peg in its beak if it got one. A "!" badge rides over each one that is
   *  after the washing. */
  private updateCrows(g: SquallGame, dt: number) {
    const live = new Set<number>();
    for (const c of g.crows) {
      live.add(c.id);
      let v = this.crows.get(c.id);
      if (!v) {
        // big for a crow, so it reads at a glance from a bay or two off; its gloss catches a cold sheen in the gloom
        const o = cloneSkinned(this.crowKit.scene); o.scale.setScalar(CROW_SCALE);
        // its own feathers, with a cold rim of light round the edge that flares as it lands and pulses while it pecks,
        // so the black bird reads against the dark facade
        const rim = uniform(0.18);
        o.traverse((m) => {
          const mm = m as T.Mesh; if (!mm.isMesh) return; mm.castShadow = true; mm.frustumCulled = false;
          const mt = mm.material as T.MeshStandardMaterial;
          if (mt.name !== 'crow' && mt.name !== 'crow-grey') return;
          const nm = new T.MeshStandardNodeMaterial({ color: mt.color, map: mt.map, roughness: mt.name === 'crow' ? 0.25 : mt.roughness, metalness: mt.metalness });
          nm.name = mt.name;
          const edge = pow(float(1).sub(dot(normalView, positionViewDirection).abs()), float(2.5));
          nm.emissiveNode = color(0xa8ccff).mul(edge.mul(rim)).add(color(0x1c2638));
          mm.material = nm;
        });
        const mixer = new T.AnimationMixer(o), acts = new Map<string, T.AnimationAction>();
        for (const cl of this.crowKit.animations) acts.set(cl.name, mixer.clipAction(cl));
        const bang = new T.Sprite(new T.SpriteMaterial({ map: this.bangTex, depthTest: false, transparent: true, fog: false })); bang.renderOrder = 10;
        this.scene.add(o, bang); v = { o, mixer, acts, cur: '', bang, px: new T.Vector3(), yaw: 0, rim, landed: -9 }; this.crows.set(c.id, v);
      }
      const peck = c.state === 'peck';
      const prev = v.px.clone();
      if (peck) { poleAt(c.b, c.f, 2.3, v.o.position); v.o.position.y += 0.05; if (v.cur === 'fly' || v.cur === '') v.landed = this.time; }
      else { facadeAt(c.x, c.y, 2.0 + (c.state === 'off' ? c.t * 0.04 : 0), 0, v.o.position); v.o.position.y += c.state === 'off' ? c.t * 0.02 : 0; }
      v.px.copy(v.o.position);
      // perched it turns three-quarters to the camera (beak, hood and tail all show); in flight it faces where it is going
      let yaw = Math.atan2(this.cam.position.x - v.px.x, this.cam.position.z - v.px.z) + 0.75;
      if (!peck && prev.lengthSq()) { const d = v.px.clone().sub(prev); if (d.lengthSq() > 1e-6) yaw = Math.atan2(d.x, d.z); else yaw = v.yaw; }
      v.yaw = turnTo(v.yaw, yaw, 0.25); v.o.rotation.set(0, v.yaw, 0);
      // its clip: a cycle of pecks with a hop and a look round between; off: the startled flap, then away
      const cyc = ['peck', 'peck', 'hop', 'idle'][Math.floor((this.time + c.id * 0.7) / 0.95) % 4];
      const clip = peck ? cyc : c.state === 'off' ? (c.t < 20 ? 'flap-off' : c.peg ? 'carry-peg' : 'fly') : 'fly';
      if (clip !== v.cur) {
        const a = v.acts.get(clip), was = v.cur ? v.acts.get(v.cur) : null;
        if (a) { a.reset().play(); if (was) was.crossFadeTo(a, 0.12, false); v.cur = clip; }
      }
      v.mixer.update(dt);
      // the tell: a "!" over it, bobbing, while it is after the pegs
      const since = this.time - v.landed;
      v.rim.value = peck ? 0.22 + Math.max(0, 1.3 * (1 - since / 0.9)) + 0.45 * Math.max(0, Math.sin(this.time * 3.2)) ** 6 : 0.18;
      v.bang.visible = c.state !== 'off';
      v.bang.position.copy(v.o.position); v.bang.position.y += 0.48 * CROW_SCALE + Math.sin(this.time * 7) * 0.04;
      v.bang.scale.setScalar(0.85 * (1 + Math.max(0, Math.sin(this.time * 7)) * 0.12));
    }
    for (const [id, v] of this.crows) if (!live.has(id)) { this.scene.remove(v.o, v.bang); this.crows.delete(id); }
  }
  /** the one marker: on the hold the direction held (or last pressed) goes to. It stays up as she moves, already on the
   *  next hold along, and wears a Space keycap when only a long jump gets there. */
  private updateMarker(g: SquallGame) {
    const d = g.dora, a = this.aim.x || this.aim.y ? this.aim : g.aim;
    const t = this.showMarker && !g.over ? g.plan(a.x, a.y, d.state === 'idle' ? d : { b: Math.round(d.tx), f: Math.round(d.ty) }) : null;
    this.marked = t; this.marker.visible = !!t; this.keycap.visible = t?.how === 'long';
    if (!t) return;
    const o = holdOffset(g, t.b, t.f);
    facadeAt(t.b, t.f, o.out + 0.4, o.lx, this.marker.position); this.marker.position.y += o.up + 0.55;
    this.marker.scale.setScalar(1.05 * (1 + Math.sin(this.time * 6) * 0.06));
    this.keycap.position.copy(this.marker.position); this.keycap.position.y -= 0.85; this.keycap.scale.set(1.35, 0.5, 1);
  }
  /** square on to the wall, from a fixed height above what it looks at; it only tracks, and stops where the block does */
  private updateCamera(g: SquallGame, dt: number) {
    const { bays, floors } = g.lv, hw = VIEW_H / 2 * this.cam.aspect, L = -0.5 * BAY_W - 0.4, Rt = (bays - 0.5) * BAY_W + 0.4;
    // a long jump's far side is brought into the picture with her
    const t = this.marked, far = t?.how === 'long' ? t.b * BAY_W : this.dora.pos.x;
    const x = Rt - L < hw * 2 ? (L + Rt) / 2 : clamp((this.dora.pos.x + far) / 2, L + hw, Rt - hw);
    const y = clamp(heightOf(g.dora.y) + 1.8, VIEW_H / 2 - 1.3, heightOf(floors + 1) + 1.6 - VIEW_H / 2);
    const want = new T.Vector3(x, y, 0);
    if (!this.camInit) { this.camLook.copy(want); this.camInit = true; }
    this.camLook.lerp(want, 1 - Math.exp(-dt * 9));
    this.cam.position.set(this.camLook.x, this.camLook.y + CAM_TILT, CAM_D); this.cam.lookAt(this.camLook); this.cam.updateMatrixWorld();
    const e = this.enzo.pos.clone().add(new T.Vector3(0, FIG, 0)).project(this.cam), el = this.renderer.domElement;
    this.enzoAt = { x: (e.x + 1) / 2 * el.clientWidth, y: (1 - e.y) / 2 * el.clientHeight };
    this.sky.position.copy(this.cam.position); this.skyline.position.set(this.cam.position.x, 22, this.cam.position.z);
    this.lastFx = g.dora.x; this.lastFy = g.dora.y;
    // the light goes cold as the rain reaches her, but never dim
    const P = this.pal, dark = clamp((g.front - g.dora.x + 1.5) / 3, 0, 1), sc = new T.Color(P.sun);
    this.sun.target.position.copy(this.camLook); this.sun.position.copy(this.camLook).add(new T.Vector3(P.sunAt[0], P.sunAt[1], P.sunAt[2]));
    this.sun.intensity = lerp(P.sunI, P.sunI * 0.55, dark); this.sun.color.setRGB(sc.r, lerp(sc.g, 0.92, dark), lerp(sc.b, 0.97, dark));
    this.hemi.intensity = lerp(P.hemiI, P.hemiI * 0.95, dark);
    this.renderer.toneMappingExposure = P.exp;
    this.uRim.value.setRGB(P.rim[0], P.rim[1], P.rim[2]).multiplyScalar(1 + dark * 0.6);
    (this.scene.fog as T.Fog).color.setRGB(P.fog[0], P.fog[1], P.fog[2]);
  }
  private updateWeather(g: SquallGame, dt: number) {
    const S = this.rainSeed, c = this.camLook, bays = g.lv.bays, floors = g.lv.floors;
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), pos = new T.Vector3(), one = new T.Vector3(1, 1, 1), zero = new T.Vector3(0, 0, 0);
    const yaw = 0;
    const layer = (im: T.InstancedMesh, off: number, n: number, span: number, top: number, fall: number, slant: number, centre: T.Vector3) => {
      e.set(0, yaw, Math.atan(slant / fall)); q.setFromEuler(e);
      for (let i = 0; i < n; i++) {
        const k = (off + i) * 4, s0 = S[k], s1 = S[k + 1], s2 = S[k + 2], s3 = S[k + 3];
        // each streak loops down through a box, leaning with the wind
        const yy = ((s2 * top - this.time * fall * (0.85 + s3 * 0.3)) % top + top) % top;
        const wx = centre.x + (s0 - 0.5) * span * 2 + (top - yy) * slant / fall;
        const wz = centre.z + (s1 - 0.5) * span * 2;
        const wy = centre.y - top * 0.45 + yy;
        // over which bay: behind the front only
        const bay = wx / BAY_W;
        const show = bay < g.front - CAUGHT_AT;
        pos.set(wx, wy, wz); m4.compose(pos, q, show ? one : zero); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    };
    layer(this.rainNear, 0, this.rainNear.count, 12, 14, 26, 3, new T.Vector3(c.x, c.y, 2.5));
    layer(this.rainFar, this.rainNear.count, this.rainFar.count, 30, 40, 30, 3, new T.Vector3(c.x, c.y, -40));
    // splashes on the slab edges and ledges round the hero, wherever it is pouring
    for (let i = 0; i < this.splashes.length; i++) {
      const sp = this.splashes[i];
      sp.t += dt / 0.32;
      if (sp.t >= 1) {
        sp.t = Math.random() * 0.2;
        const bx = clamp(this.lastFx + (Math.random() - 0.5) * 9, 0, bays - 1), fl = Math.round(this.lastFy + (Math.random() - 0.35) * 6);
        const cell = g.cell(Math.round(bx), fl);
        if (bx >= g.front - 0.4 || fl < 0 || fl > floors || !cell || cell.kind === 'air') { sp.y = -99; } else {
          const ledge = cell.kind === 'ledge' || cell.kind === 'aircon';
          const p = facadeAt(bx, fl, ledge ? 0.08 + Math.random() * 0.5 : 0.04, 0); sp.x = p.x; sp.z = p.z;
          sp.y = p.y + (fl === 0 ? 0.03 : ledge ? 0.18 : 0.25);
        }
      }
      const live = sp.y > -50;
      pos.set(sp.x, sp.y, sp.z); m4.compose(pos, new T.Quaternion(), live ? new T.Vector3(0.3 + sp.t, 1, 0.3 + sp.t) : zero);
      this.splash.setMatrixAt(i, m4); const b = live ? (1 - sp.t) * 0.85 : 0; this.splash.setColorAt(i, new T.Color(b, b, b * 1.05));
    }
    this.splash.instanceMatrix.needsUpdate = true; if (this.splash.instanceColor) this.splash.instanceColor.needsUpdate = true;
    // the concrete darkens and goes cold bay by bay as the front soaks it; 
    if (Math.abs(g.front - this.wetFront) > 0.02) {
      this.wetFront = g.front;
      const col = new T.Color();
      for (const w of this.wetMeshes) {
        for (let i = 0; i < w.bays.length; i++) {
          const k = clamp(g.front - w.bays[i] + 0.3, 0, 1);
          col.copy(w.base[i]).multiply(new T.Color(1 - k * 0.3, 1 - k * 0.26, 1 - k * 0.18)); w.im.setColorAt(i, col);
        }
        if (w.im.instanceColor) w.im.instanceColor.needsUpdate = true;
      }
    }
    // the sheet of rain along the wall, from its edge leftwards
    this.uFront.value = g.front * BAY_W; this.sheet.position.set(g.front * BAY_W - 60, c.y, 0.12); this.sheet.visible = g.front > -6;
  }
  private lastFx = 0; private lastFy = 0;

  /** for the browser tests: the washing the scene shows, by state, to check against the engine */
  clothShown() {
    const g = this.lastGame; let n = 0, wrong = 0;
    if (!g) return { n, wrong, engine: 0, stray: 0 };
    for (const p of g.pieces) {
      const v = this.pieces.get(p.id); if (!v || !v.o.visible) continue; n++;
      if (v.kind !== p.kind || v.fabric !== p.fabric) wrong++;
    }
    return { n, wrong, engine: g.pieces.filter((p) => !this.pieces.get(p.id)?.done).length, stray: this.pieces.size - g.pieces.length };
  }
  /** for the browser tests: each hero's height on screen, in CSS pixels */
  figurePx() {
    const c = this.renderer.domElement, h = c.clientHeight, out: Record<string, number> = {};
    for (const [n, f] of [['dora', this.dora], ['enzo', this.enzo]] as const) {
      const a = f.pos.clone().project(this.cam), b = f.pos.clone().add(new T.Vector3(0, FIG * this.figScale, 0)).project(this.cam);
      out[n] = Math.abs(b.y - a.y) * h / 2;
    }
    return out;
  }
  /** for the browser tests: where a hero is in the picture, as fractions of it (0 to 1 from the top left) */
  /** where a hold is on the canvas, in CSS pixels: the page points at a crow with it */
  crowSpot(b: number, f: number) { const p = poleAt(b, f, 1.2, new T.Vector3()).project(this.cam), el = this.renderer.domElement; return { x: (p.x + 1) / 2 * el.clientWidth, y: (1 - p.y) / 2 * el.clientHeight }; }
  spot(who: 'dora' | 'enzo') { const p = (who === 'dora' ? this.dora : this.enzo).pos.clone().add(new T.Vector3(0, FIG / 2, 0)).project(this.cam); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; }
  /** for the browser tests: the marker's place, the same way (null: no marker up) */
  markerSpot() { if (!this.marker.visible) return null; const p = this.marker.position.clone().project(this.cam); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; }
  /** for the browser tests: where a pole's washing is in the picture, the same way */
  facadePoint(b: number, f: number) { const p = poleAt(b, f, 1.2, new T.Vector3()).project(this.cam); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; }
  /** for the browser tests: the camera's angle off square-on to the wall, and its tilt, in degrees */
  camAngle() { const d = new T.Vector3(); this.cam.getWorldDirection(d); return { yaw: Math.atan2(d.x, -d.z) * 180 / PI, tilt: Math.asin(d.y) * 180 / PI }; }
  /** which clip each hero is playing */
  clips() { return { dora: this.dora.cur, enzo: this.enzo.cur }; }
}

/** a pole's place on the facade, slanting out from its holder */
function facadeMatrix(b: number, f: number) { return new T.Matrix4().compose(poleAt(b, f, 0, new T.Vector3()), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), POLE_TURN), new T.Vector3(1, 1, 1)); }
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
