// Squall: drawing only. Three.js on the WebGPU renderer (it falls back to WebGL 2 by itself). The block, the estate,
// the poles, the pegs, the crows and both heroes are Blender models (public/art/squall/*.glb, built by the scripts in
// art/blender/); the wall paint, the louvre windows, the vent blocks, the bamboo, the grounds, the washing, the fur,
// the storm sky and the skyline are Codex's paintings. The block is laid out from the engine's facade grid
// (lib/squall-game.ts): one facade module per bay and floor, along a curve that bends away from the camera, each
// module carrying the ambient occlusion Blender baked into it. A warm sun casts real shadows (heroes, poles, washing)
// until the storm swallows it. The camera rides close behind whoever you play, three-quarters on, looking back along
// the block at the coming squall, with the void deck far below. Rain falls in two depths of streaks behind the front,
// splashes off the ledges, and a wall of rain stands at the front itself.
import * as T from 'three/webgpu';
import { uniform, positionLocal, sin, vec2, vec3, vec4, float, uv, texture, mix, color, pow, dot, normalView, positionViewDirection, screenCoordinate, fract, step } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { BAYS, DRIZZLE, FLOORS, SWING_OK, type Level, type Pad, type Piece, type SquallGame } from './squall-game';
import { guideRoute } from './squall-ai';
import { CLIP, ONE_SHOT, type AnimState } from './squall-clips';

export const BAY_W = 3.2, FLOOR_H = 2.8, VOID_H = 3.4, R = 70;
/** the heroes' height in metres */
const FIG = 1.15;
/** the washing, a little bigger than life so it reads */
const CLOTH = 1.25;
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

type Hold = 'ground' | 'climb' | 'ledge' | 'aircon' | 'pole' | 'sill' | 'air';
/** where Dora's feet go on each kind of hold: metres out from the wall, up from the floor, and along the wall */
function holdOffset(g: SquallGame, b: number, f: number, h: Hold) {
  // the corridor side: the planters' standing lip, the meter cupboards' steel ledge, the parapet's coping
  if (g.lv.side === 'corridor' && f > 0) {
    if (h === 'ledge') return { out: 0.43, up: 1.2, lx: 0 };
    if (h === 'aircon') return { out: 0.45, up: 0.39, lx: -0.45 };
    if (h === 'sill') return { out: 0.07, up: 1.05, lx: 0.5 };
  }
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

interface Figure {
  root: T.Group; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; yaw: number; pos: T.Vector3;
  /** the right paw's bone (the washing she grabs goes in it) */
  hand: T.Object3D | null;
  /** a one-shot pose held a moment after the engine moves on, so it reads at a glance */
  held: AnimState | ''; heldT: number;
}
/** one-shot poses that hold for a beat when the hero settles straight after them */
const LINGER = new Set<AnimState>(['grab', 'catch', 'caught', 'handIn', 'push', 'pull']);
/** each block's light: the afternoon (warm sun, the squall's slate) and the evening (an orange dusk, lit windows) */
/** the crows' scale: about 40 px tall from a bay or two away */
const CROW_SCALE = 3.6;
const PALETTE = [
  { sky: 'sky2.webp', wall: 'wall.webp', louvre: 'louvre.webp', glow: 0.22, bg: 0xc9a98e, sun: 0xffd9a6, sunI: 3.2, hemiSky: 0xcfdcf2, hemiGnd: 0x5a4a3c, hemiI: 1.0, exp: 1.05, rim: [1, 0.94, 0.85], fog: [0.55, 0.59, 0.65], sunAt: [70, 95, 85], lampI: 0 },
  { sky: 'sky3.webp', wall: 'wall2.webp', louvre: 'louvre2.webp', glow: 1.0, bg: 0x6a4a5a, sun: 0xffb27a, sunI: 1.8, hemiSky: 0xc0a8d8, hemiGnd: 0x4a3236, hemiI: 0.82, exp: 1.0, rim: [1, 0.78, 0.6], fog: [0.62, 0.46, 0.45], sunAt: [95, 38, 70], lampI: 1 },
];
interface Cloth { o: T.Group; tint: T.Color; wind: { value: number }; wet: number; kind: string; fabric: number; base: T.Color }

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
  private poles = new Map<number, { m: T.Object3D; out: number }>();
  private pieces = new Map<number, Cloth>();
  private crows = new Map<number, { o: T.Object3D; mixer: T.AnimationMixer; acts: Map<string, T.AnimationAction>; cur: string; bang: T.Sprite; px: T.Vector3; yaw: number; rim: { value: number }; landed: number }>();
  private uDusk = uniform(0);
  private crowKit!: GLTF; private bangTex!: T.Texture;
  /** Dora's fright: a pop of sweat drops over her head when a missed jump is caught; and the moment she last landed, for the squash */
  private sweat!: T.Sprite; private caughtAt = -9; private landAt = -9; private lastState = '';
  /** the block and the estate in front of it, rebuilt when a round is on another block */
  private lvGroup = new T.Group(); private builtLv: Level | null = null; private pal = PALETTE[0];
  private texCache = new Map<string, T.Texture>();
  private uGust = uniform(0);
  /** the first-timer's glow trail to the nearest washing */
  private trail: T.Sprite[] = []; private trailAt = -99; private trailPts: T.Vector3[] = [];
  /** the swing dial round a long jump's marker: the track, its go arc (blue), the bead going round it */
  private dial!: T.Sprite; private dialArc!: T.Sprite; private dialGo!: T.Sprite; private bead!: T.Sprite;
  private basket!: T.Object3D;
  private marker!: T.Sprite; private nomark!: T.Sprite; private catchMark!: T.Sprite;
  private rainNear!: T.InstancedMesh; private rainFar!: T.InstancedMesh; private rainSeed!: Float32Array;
  private splash!: T.InstancedMesh; private splashes: { x: number; y: number; z: number; t: number }[] = [];
  /** the block's instanced parts, darkened bay by bay as the rain soaks them */
  private wetMeshes: { im: T.InstancedMesh; bays: number[]; base: T.Color[] }[] = []; private wetFront = -99;
  private curtains: T.Mesh[] = []; private curtainTex!: T.Texture;
  private sky!: T.Mesh; private skyline!: T.Mesh;
  private hemi!: T.HemisphereLight; private sun!: T.DirectionalLight; private stormLight!: T.DirectionalLight;
  private uTime = uniform(0); private uRim = uniform(new T.Color(0xfff0d8));
  private camPos = new T.Vector3(); private camLook = new T.Vector3(); private camInit = false;
  private pipCam = new T.PerspectiveCamera(42, 280 / 170, 0.1, 900); private pipPos = new T.Vector3(); private pipLook = new T.Vector3();
  private overlay = new T.Scene(); private overlayCam = new T.OrthographicCamera(0, 1, 1, 0, -1, 1); private pipFrame!: T.Mesh;
  private time = 0;
  /** who the camera follows */
  follow: 'dora' | 'enzo' | 'both' = 'dora';
  /** in a two-player round with the heroes too far apart to frame together: who is in the picture-in-picture */
  pip: '' | 'dora' | 'enzo' = '';
  /** the picture-in-picture's place on the canvas, in CSS pixels from the top left (for the page's frame and label) */
  pipRect = { x: 0, y: 0, w: 0, h: 0 };
  private pipLeft = false;
  private figScale = 1;
  /** how far the camera rides from the hero, as a multiple of its usual distance (`?cam=` on the page sets it) */
  camDist = 1;
  /** the direction keys Dora's player holds, so the marker shows where Space would take her */
  aim = { x: 0, y: 0 };
  showMarker = true;
  /** for the browser tests: is the marker up, and is it a landing or a drop; is the jump a long one, and is it on the swing */
  markerState: '' | 'land' | 'drop' = '';
  markerTimed: '' | 'wait' | 'go' = '';
  /** for the browser tests' contact sheet: both heroes play this clip whatever the engine says (null: the engine's) */
  pose: AnimState | null = null;
  /** the glow trail to the nearest washing is on (the page turns it on for a round's first moments) */
  /** the glow trail: off, to the nearest washing, or to Enzo's window */
  guide: false | 'washing' | 'enzo' = false;
  private trailKey = '';
  /** the trail's next step, as the keys to press (null when there is no trail) */
  guideNext: Pad | null = null;
  /** for the page: where the crow tell is on the canvas, in CSS pixels, and whether it is pinned to the edge (off screen) */
  crowTell: { x: number; y: number; edge: boolean } | null = null;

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
    this.overlayCam.position.z = 0;
    this.resize();
  }
  resize() {
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    Object.assign(this.overlayCam, { left: 0, right: w, top: h, bottom: 0 }); this.overlayCam.updateProjectionMatrix();
  }
  dispose() { this.renderer.dispose(); }

  // ---------------------------------------------------------------- loading
  private async load() {
    const loader = new GLTFLoader();
    const [kit, dora, enzo, crow] = await Promise.all(['block.glb', 'dora.glb', 'enzo.glb', 'crow.glb'].map((n) => loader.loadAsync(art(n))));
    this.kit = kit; this.crowKit = crow;
    await this.makeMats();
    const fur = await texA('fur.webp', true);
    this.dora = this.figure(dora, fur, 0xfff3d6); this.enzo = this.figure(enzo, fur, 0xd7e0ee);
    this.enzo.root.rotation.order = 'YXZ';
    this.scene.add(this.lvGroup);
    this.buildSky();
    this.buildLevel(this.game0);
    this.basket = this.piece('basket'); this.basket.visible = false; this.scene.add(this.basket);
    this.buildCloth();
    this.buildFx();
    this.buildPip();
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
    this.sweat = new T.Sprite(new T.SpriteMaterial({ map: await texA('sweat.webp'), depthTest: false, transparent: true, fog: false }));
    this.sweat.renderOrder = 11; this.sweat.visible = false; this.scene.add(this.sweat);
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
        bays.push(Math.atan2(m.elements[12], m.elements[14] + R) * R / BAY_W + (BAYS - 1) / 2);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = cast && p.mat !== 'glass'; im.receiveShadow = true; parent.add(im);
      if (wets) this.wetMeshes.push({ im, bays, base });
    }
  }
  private place(x: number, y: number, out = 0, lx = 0, up = 0, turn = 0) {
    const p = facadeAt(x, y, out, lx); p.y += up;
    return new T.Matrix4().compose(p, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), phiOf(x) + turn), new T.Vector3(1, 1, 1));
  }

  // ---------------------------------------------------------------- the figures
  private figure(gltf: GLTF, fur: T.Texture, rim: number): Figure {
    const root = new T.Group(), model = gltf.scene;
    model.scale.setScalar(FIG); root.add(model);
    const meshes: T.SkinnedMesh[] = [];
    const ink = new T.MeshBasicMaterial({ color: 0x2b1d1c, side: T.BackSide });
    // opaque on purpose: transparent things draw after the hero and would veil her; this draws before her (renderOrder)
    // hatched in the hero's rim colour, so it reads as "behind the wall" rather than a hole in the picture
    const ghost = new T.MeshBasicNodeMaterial({ color: new T.Color(rim).multiplyScalar(0.9), depthFunc: T.GreaterDepth, depthWrite: false, fog: false, alphaTest: 0.5 });
    ghost.opacityNode = step(0.55, fract(screenCoordinate.x.add(screenCoordinate.y).div(6)));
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
      // the ghost: a flat silhouette drawn only where something stands in front of the hero (a wall, a pole, the
      // washing), before the hero, so the hero is never lost behind the block
      if (label === 'eye' || label === 'nose' || label === 'button') continue;
      const gh = new T.SkinnedMesh(m.geometry, ghost); gh.frustumCulled = false; gh.renderOrder = 1;
      m.parent!.add(gh); gh.bind(m.skeleton, m.bindMatrix);
    }
    const mixer = new T.AnimationMixer(model), actions = new Map<string, T.AnimationAction>();
    for (const c of gltf.animations) actions.set(c.name, mixer.clipAction(c));
    const f: Figure = { root, mixer, actions, cur: '', yaw: 0, pos: new T.Vector3(), hand: model.getObjectByName('armR') ?? null, held: '', heldT: 0 };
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
    this.sky.renderOrder = -10; this.scene.add(this.sky);
    // the distant estates: Codex's skyline painted round the horizon
    const line = tex('skyline.webp'); line.wrapS = T.RepeatWrapping; line.repeat.x = -5;
    this.skyline = new T.Mesh(new T.CylinderGeometry(560, 560, 120, 64, 1, true), new T.MeshBasicMaterial({ map: line, side: T.BackSide, transparent: true, alphaTest: 0.05, fog: false, color: 0xc9d0dc, depthWrite: false }));
    this.skyline.renderOrder = -9; this.scene.add(this.skyline);
    // wide ground under everything: the estate's grass running out to the skyline
    const estate = tex('grass.webp'); estate.wrapS = estate.wrapT = T.MirroredRepeatWrapping; estate.repeat.set(70, 70);
    const ground = new T.Mesh(new T.CircleGeometry(700, 48), new T.MeshStandardMaterial({ map: estate, color: 0xb4bfae, roughness: 0.95 }));
    ground.rotation.x = -PI / 2; ground.position.set(0, -0.08, -R); ground.receiveShadow = true; this.scene.add(ground);
  }
  /** the block a round is on, the estate in front of it and its light; the old one goes */
  private buildLevel(g: SquallGame) {
    const lv = g.lv;
    for (const c of [...this.lvGroup.children]) this.lvGroup.remove(c);
    this.poles.clear(); this.wetMeshes = []; this.wetFront = -99;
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
    this.buildEstate(g);
    this.buildBlock(g);
  }
  /** a sky painting as an environment for the shiny things (the puddles, the drains, the cars) */
  private envOf(n: string) {
    let t = this.texCache.get(n + '#env');
    if (!t) { t = tex(n); t.mapping = T.EquirectangularReflectionMapping; this.texCache.set(n + '#env', t); }
    return t;
  }
  /** the estate in front of the block: the grounds (Codex's painting from above), a drain along the void deck, puddles,
   *  a covered linkway, the car park, bicycles under the block, an 80s dragon playground in mosaic, rain trees and
   *  angsanas, and lamp posts. The evening block's estate is laid out the other way round. */
  private buildEstate(g: SquallGame) {
    const ev = g.lv.side === 'corridor', mid = (BAYS - 1) / 2, X = (x: number) => (ev ? BAYS - 1 - x : x);
    const at = (x: number, out: number, turn = 0, sc = 1, up = 0) => {
      const m = this.place(x, 0, out, 0, up, turn); return sc === 1 ? m : m.multiply(new T.Matrix4().makeScale(sc, sc, sc));
    };
    const L = this.lvGroup;
    const gr = this.piece('grounds', false); gr.position.copy(facadeAt(mid, 0)); gr.rotation.y = phiOf(mid); L.add(gr);
    // trees: rain trees with wide umbrella crowns and angsanas with drooping fringes, and lamp posts along the path
    const rain: T.Matrix4[] = [], ang: T.Matrix4[] = [], lamps: T.Matrix4[] = [];
    const tr: [number, number, number][] = [[-3, 30, 0], [3, 42, 1], [15, 36, 0], [21, 46, 1], [24, 31, 0], [-11, 42, 1], [29, 40, 1], [-8, 16, 1], [25, 18, 0], [1, 58, 0], [13, 60, 1], [-14, 28, 0], [33, 26, 1], [9, 47, 1]];
    for (const [x, z, k] of tr) (k ? ang : rain).push(at(X(x), z, x * 0.7, k ? 1.15 : 1.1));
    for (let b = -1; b <= BAYS; b += 5) lamps.push(at(b, 12.2));
    for (const n of ['raintree-trunk', 'raintree-canopy']) this.instanced(n, rain, undefined, true, L);
    for (const n of ['angsana-trunk', 'angsana-canopy']) this.instanced(n, ang, undefined, true, L);
    this.instanced('lamp-post', lamps, undefined, true, L);
    // the void deck's edge drain, running full: a shallow cut so it shows above the grounds
    const drains: T.Matrix4[] = [];
    for (let b = -1; b <= BAYS; b++) drains.push(this.place(b, 0, 2.3, 0, 0.06).multiply(new T.Matrix4().makeScale(1, 0.25, 1)));
    this.instanced('drain', drains, undefined, false, L);
    // puddles on the paths, mirrors of the sky
    const pud: T.Matrix4[] = [];
    for (const [x, z, r] of [[1, 3.4, 0.2], [4.5, 7.2, 1.3], [7, 4, 2.2], [10.5, 9.5, 0.6], [12, 3.6, 1.8], [14.5, 6.8, 2.9], [2.2, 15.5, 0.9], [8.6, 16, 0.3], [-0.5, 6, 1.1], [16, 15.5, 2.5]]) pud.push(at(X(x), z, r, 1.2));
    this.instanced('puddle', pud, undefined, false, L);
    // the covered linkway along the block
    const link: T.Matrix4[] = [];
    for (let x = -1.5; x <= BAYS + 0.5; x += 6 / BAY_W) link.push(this.place(x, 0, 13.6));
    this.instanced('linkway', link, undefined, true, L);
    // the car park: nose-in bays of red and white cars
    const ca: T.Matrix4[] = [], cb: T.Matrix4[] = [];
    [[-3.5, 1], [-2.65, 0], [0.2, 0], [2, 0], [2.85, 1], [4.6, 1], [5.45, 0], [6.3, 1], [9.9, 0], [11.6, 1], [12.45, 0], [15.2, 1], [16.9, 0]].forEach(([x, k], i) => (k ? cb : ca).push(at(X(x), 19, PI / 2 + (i % 2) * PI + ((i % 3) - 1) * 0.04)));
    this.instanced('car-a', ca, undefined, true, L); this.instanced('car-b', cb, undefined, true, L);
    // bicycles parked under the block
    const bikes: T.Matrix4[] = [];
    for (const [x, z, r] of [[3.2, -1.4, 0.35], [3.45, -1.3, 0.3], [3.7, -1.45, 0.4], [10.3, -1.6, -0.3], [10.55, -1.5, -0.25], [13.6, -1.3, 0.5]]) bikes.push(at(X(x), z, PI / 2 + r));
    this.instanced('bicycle', bikes, undefined, true, L);
    // the dragon playground in its sand pit, out where the camera sees it from up the block
    const pg = this.piece('playground'); pg.applyMatrix4(at(X(ev ? 11 : 3), 25, ev ? PI * 0.85 : -0.15)); L.add(pg);
  }
  private buildBlock(g: SquallGame) {
    const corr = g.lv.side === 'corridor';
    // 1970s HDB paint: cream, mint, salmon pink and butter bands, three floors to a band, shifting at each stairwell; the
    // evening block wears one apricot coat (its painting), lightly varied
    const tints = (corr ? [0xf2ebe6, 0xe9e2dc, 0xf5eee8, 0xe4ddd8, 0xefe8e2] : [0xf6e9cc, 0xc9e2c2, 0xf3c3bb, 0xf5dca0, 0xbfd8e0]).map((c) => new T.Color(c));
    const by: Record<string, T.Matrix4[]> = {}, tintBy: Record<string, T.Color[]> = {};
    const add = (n: string, m: T.Matrix4, t?: T.Color) => { (by[n] ??= []).push(m); (tintBy[n] ??= []).push(t ?? tints[0]); };
    const band = (b: number, f: number) => tints[(Math.floor((f - 1) / 3) + (b >= 7 ? 2 : 0) + (b >= 15 ? 1 : 0)) % tints.length];
    for (let b = 0; b < BAYS; b++) {
      add('voiddeck', this.place(b, 0));
      add('roof', this.place(b, FLOORS + 1), band(b, FLOORS));
      for (let f = 1; f <= FLOORS; f++) {
        const k = g.cells[f][b].kind;
        if (corr) {
          // the corridor side: each bay brings its own stretch of corridor (the stairwells still need the strip)
          // a drainpipe bay is a slim column carrying the pipe (the corridor runs on past it, so the view along the block is
          // never walled off), on the open corridor with its meter cupboard
          const mod = k === 'stair' ? 'mod-stair' : k === 'pipe' ? 'corr-meter' : k === 'ledge' ? 'corr-planter' : k === 'aircon' ? 'corr-meter' : 'corr-window';
          add(mod, this.place(b, f), band(b, f));
          if (k === 'pipe') add('corr-pipe', this.place(b, f, 0, -0.13).multiply(new T.Matrix4().makeScale(0.35, 1, 1)), band(b, f));
          if (k === 'stair') add('corridor', this.place(b, f));
        } else {
          const mod = k === 'stair' ? 'mod-stair' : k === 'pipe' ? 'mod-pipe' : k === 'ledge' ? 'mod-ledge' : k === 'aircon' ? 'mod-aircon' : 'mod-window';
          add(mod, this.place(b, f), band(b, f));
          add('corridor', this.place(b, f));
        }
      }
    }
    for (let f = 1; f <= FLOORS; f++) { add('end', this.place(-0.5, f, 0, -0.3), band(0, f)); add('end', this.place(BAYS - 0.5, f, 0, 0.3), band(BAYS - 1, f)); }
    add('tank', this.place(corr ? 12 : 3, FLOORS + 1)); add('tank', this.place(corr ? 4.5 : 11.5, FLOORS + 1));
    for (const n in by) this.instanced(n, by[n], tintBy[n], n !== 'corridor', this.lvGroup);
    // poles: one for every window, shown while it is out
    for (let f = 1; f <= FLOORS; f++) for (let b = 0; b < BAYS; b++) {
      if (g.cells[f][b].kind !== 'window') continue;
      const m = this.piece('pole'); m.applyMatrix4(this.place(b, f, 0, 0, POLE_Y)); m.visible = g.cells[f][b].pole;
      this.lvGroup.add(m); this.poles.set(f * 100 + b, { m, out: g.cells[f][b].pole ? 1 : 0 });
    }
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
    return { o, tint, wind, wet: -1, kind: p.kind, fabric: p.fabric, base };
  }
  private buildFx() {
    const sm = (map: T.Texture, op = 1) => { const s = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false, opacity: op })); s.renderOrder = 10; this.scene.add(s); return s; };
    this.marker = sm(tex('marker.webp')); this.nomark = sm(tex('nomark.webp')); this.catchMark = sm(tex('marker.webp'), 0.7);
    // the swing dial round a long jump's marker (Codex's paintings): a pale track, its go stretch glowing sky blue, and an
    // orange bead going round with her swing; a long jump launched while the bead is in the blue carries. Blue against
    // orange and pale, so it reads without telling red from green.
    this.dial = sm(tex('dial.webp')); this.dialGo = sm(tex('dialgo.webp')); this.bead = sm(tex('needle.webp'));
    const go = tex('dialgo.webp'), arc = canvasTex(256, 256, () => undefined);
    const drawArc = () => {
      const im = go.image as CanvasImageSource | undefined; if (!im) return;
      const c = (arc.image as HTMLCanvasElement).getContext('2d')!; c.clearRect(0, 0, 256, 256);
      c.save(); c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 140, -PI / 2 + SWING_OK[0] * PI * 2, -PI / 2 + SWING_OK[1] * PI * 2); c.closePath(); c.clip();
      c.drawImage(im, 0, 0, 256, 256); c.restore(); arc.needsUpdate = true;
    };
    go.onUpdate = drawArc; new T.TextureLoader().load(art('dialgo.webp'), (t) => { go.image = t.image; drawArc(); });
    this.dialArc = sm(arc);
    for (const x of [this.dial, this.dialArc, this.dialGo, this.bead]) x.renderOrder = 11;
    this.bead.renderOrder = 12;
    // the first-timer's glow trail: small markers chasing along the holds to the nearest washing
    const mk = tex('marker.webp');
    for (let i = 0; i < 28; i++) { const t = sm(mk); (t.material as T.SpriteMaterial).blending = T.AdditiveBlending; t.visible = false; this.trail.push(t); }
    // rain: two depths of streaks round the camera, shown behind the front (all) and in the drizzle ahead (a few)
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
    // the front: towering sheets of rain standing across the estate at the squall line, darker deeper into the storm
    this.curtainTex = canvasTex(256, 256, (c) => {
      c.clearRect(0, 0, 256, 256);
      for (let i = 0; i < 420; i++) { const x = Math.random() * 256, a = 0.08 + Math.random() * 0.3; c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(x, Math.random() * 256, 1 + Math.random() * 1.5, 30 + Math.random() * 90); }
    });
    this.curtainTex.wrapS = this.curtainTex.wrapT = T.RepeatWrapping; this.curtainTex.repeat.set(6, 2);
    for (const [k, op] of [[0, 0.55], [1.2, 0.5], [3, 0.55], [6, 0.6], [11, 0.65]] as const) {
      const m = new T.Mesh(new T.PlaneGeometry(420, 260), new T.MeshBasicMaterial({ map: this.curtainTex, color: 0x5d6b80, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide, fog: false }));
      m.userData.k = k; m.renderOrder = 5; this.curtains.push(m); this.scene.add(m);
      // a dark veil behind each sheet: the storm's gloom
      const v = new T.Mesh(new T.PlaneGeometry(420, 260), new T.MeshBasicMaterial({ color: 0x2c3442, transparent: true, opacity: 0.12 + k * 0.012, depthWrite: false, side: T.DoubleSide, fog: false }));
      v.renderOrder = 4; m.add(v); v.position.z = -0.5;
    }
  }
  private buildPip() {
    this.pipFrame = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xb9945a, depthTest: false, depthWrite: false }));
    this.overlay.add(this.pipFrame);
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
    this.pieces.clear(); this.crows.clear(); this.camInit = false; this.wetFront = -99; this.trailAt = -99;
  }
  update(g: SquallGame, dt: number) {
    if (g !== this.lastGame) { this.reset(); this.lastGame = g; if (g.lv !== this.builtLv) this.buildLevel(g); }
    this.time += dt; this.uTime.value = this.time;
    this.updatePoles(g, dt);
    this.updateHeroes(g, dt);
    this.updatePieces(g);
    this.updateCrows(g);
    this.updateMarker(g);
    this.updateCamera(g, dt);
    this.updateDial(g);
    this.updateTrail(g);
    this.updateTell();
    this.updateWeather(g, dt);
    this.draw();
  }
  private draw() {
    const r = this.renderer, c = r.domElement, w = c.clientWidth, h = c.clientHeight;
    r.render(this.scene, this.cam);
    if (!this.pip) { this.pipRect = { x: 0, y: 0, w: 0, h: 0 }; return; }
    // the other hero in a small picture of its own, in a bottom corner: a brass frame, then the scene again through the second
    // camera into that corner of the canvas (viewport and scissor, measured from the top left on both backends)
    const pw = Math.round(Math.min(300, w * 0.24)), ph = Math.round(pw * 0.62);
    // it sits bottom right unless Dora is there, then on the left above the players' panel (with some hysteresis)
    const dp = this.dora.pos.clone().add(new T.Vector3(0, 0.5, 0)).project(this.cam), dx = (dp.x + 1) / 2 * w, dy = (1 - dp.y) / 2 * h;
    const inBR = dx > w - pw - 90 && dy > h - ph - 160, inBL = dx < pw + 110 && dy > h - ph - 240;
    if (this.pipLeft ? inBL && !inBR : inBR && !inBL) this.pipLeft = !this.pipLeft;
    const px = this.pipLeft ? 18 : w - pw - 18, py = this.pipLeft ? h - ph - 150 : h - ph - 74;
    this.pipRect = { x: px, y: py, w: pw, h: ph };
    this.pipFrame.position.set(px + pw / 2, h - py - ph / 2, 0); this.pipFrame.scale.set(pw + 8, ph + 8, 1);
    const ac = r.autoClear; r.autoClear = false;
    r.render(this.overlay, this.overlayCam);
    r.clearDepth();
    this.pipCam.aspect = pw / ph; this.pipCam.updateProjectionMatrix();
    r.setViewport(px, py, pw, ph); r.setScissor(px, py, pw, ph); r.setScissorTest(true);
    r.render(this.scene, this.pipCam);
    r.setScissorTest(false); r.setViewport(0, 0, w, h); r.autoClear = ac;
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
    // Enzo: in the flat behind the window, or on the corridor behind the parapet; he comes right up to it to act
    const e = g.enzo, corr = g.lv.side === 'corridor';
    facadeAt(e.x, e.y, this.enzoActing(g) ? (corr ? -0.3 : -0.34) : corr ? -1.1 : -1.05, 0, v); v.y += corr ? 0.24 : 0.56;
    return v;
  }
  private enzoActing(g: SquallGame) {
    // (a posed hero, in the test views, leans out as well)
    if (this.pose && this.pose !== 'idle' && this.pose !== 'run') return true;
    const s = g.enzo.state; return s === 'push' || s === 'pull' || s === 'catch' || (s === 'carry' && g.enzo.t < 16);
  }
  private updateHeroes(g: SquallGame, dt: number) {
    const d = g.dora, e = g.enzo;
    // Dora
    this.dora.pos.copy(this.heroPose(g, 'dora')); this.dora.root.position.copy(this.dora.pos);
    const da = this.pose ?? this.linger(this.dora, g.doraAnim(), dt); this.play(this.dora, da);
    if (d.state !== this.lastState) { if (d.state === 'land') this.landAt = this.time; if (d.state === 'caught') this.caughtAt = this.time; this.lastState = d.state; }
    if (this.pose === 'caught' && this.time - this.caughtAt > 1.2) this.caughtAt = this.time;
    // a landing squashes her down and springs her back up (a quarter of a second, toon style)
    const ls = this.time - this.landAt, sq = ls < 0.28 ? Math.sin((ls / 0.28) * PI) * (1 - ls / 0.28) * 0.9 : 0;
    this.dora.root.scale.set(this.figScale * (1 + sq * 0.3), this.figScale * (1 - sq * 0.38), this.figScale * (1 + sq * 0.3));
    // caught: the sweat drops pop out over her head, overshoot, and fade
    const cs = this.time - this.caughtAt;
    this.sweat.visible = cs < 1.1;
    if (this.sweat.visible) {
      const pop = cs < 0.15 ? cs / 0.15 * 1.25 : cs < 0.25 ? 1.25 - (cs - 0.15) * 2.5 : 1;
      this.sweat.scale.set(0.95 * pop * this.figScale, 0.86 * pop * this.figScale, 1);
      this.sweat.position.copy(this.dora.pos); this.sweat.position.y += 1.35 * this.figScale + cs * 0.25;
      this.sweat.material.opacity = cs < 0.8 ? 1 : 1 - (cs - 0.8) / 0.3;
    }
    const phD = phiOf(d.x), h = g.holdKind(d.b, d.f);
    let yaw = phD + d.face * 0.35;
    if (da === 'climbUp' || da === 'climbDown' || (da === 'hang' && h === 'climb')) yaw = phD + PI;
    else if (da === 'pullUp') yaw = phD + PI * 0.85;
    else if (da === 'hang' || da === 'shimmy') yaw = phD + d.face * 0.15;
    // a grab and a fright turn her square to the camera, so the long reaching arm or the star-shaped splay is seen
    // flat-on, not edge-on along the wall
    else if (da === 'grab' || da === 'caught' || da === 'catch') yaw = Math.atan2(this.cam.position.x - this.dora.pos.x, this.cam.position.z - this.dora.pos.z);
    else if (da === 'run' || da === 'jump' || da === 'fall') yaw = phD + d.face * 1.1;
    else if (da === 'cheer') yaw = phD;
    this.dora.yaw = turnTo(this.dora.yaw, yaw, dt * 12); this.dora.root.rotation.y = this.dora.yaw;
    // she rocks on her hold with the swing when the marked jump is a long one
    const rock = this.markerTimed && d.state === 'idle' ? Math.sin(g.swing() * PI * 2 - PI * 0.4) * 0.14 : 0;
    this.dora.root.rotation.z = lerp(this.dora.root.rotation.z, rock * (this.aimDir() || 1), 1 - Math.exp(-dt * 14));
    this.dora.mixer.update(dt);
    // Enzo
    this.enzo.pos.copy(this.heroPose(g, 'enzo')); this.enzo.root.position.copy(this.enzo.pos); this.enzo.root.scale.setScalar(this.figScale);
    const ea = this.pose ?? this.linger(this.enzo, g.enzoAnim(), dt); this.play(this.enzo, ea);
    const phE = phiOf(e.x);
    let ey = phE + e.face * 0.3;
    if (ea === 'run' || ea === 'carry') ey = phE + e.face * PI / 2;
    else if (ea === 'climbUp' || ea === 'climbDown') ey = phE + PI;
    this.enzo.yaw = turnTo(this.enzo.yaw, ey, dt * 12); this.enzo.root.rotation.y = this.enzo.yaw;
    // he leans out over the sill (or the parapet) while he works a pole or takes the washing, so the frame never hides him
    this.enzo.root.rotation.x = lerp(this.enzo.root.rotation.x, this.enzoActing(g) || LINGER.has(ea) ? 0.32 : 0, 1 - Math.exp(-dt * 10));
    this.enzo.mixer.update(dt);
    this.basket.visible = ea === 'carry';
    if (this.basket.visible) { facadeAt(e.x, e.y, -1.05, 0, this.basket.position); this.basket.position.y += (g.lv.side === 'corridor' ? 0.24 : 0.56) + 0.3; this.basket.position.addScaledVector(new T.Vector3(Math.sin(this.enzo.yaw), 0, Math.cos(this.enzo.yaw)), 0.25); this.basket.rotation.y = this.enzo.yaw; }
  }
  /** hold a one-shot pose (a grab, a catch, a scare) for a beat when the engine settles straight after it, so each
   *  reads at a glance; any move cuts it short */
  private linger(f: Figure, want: AnimState, dt: number): AnimState {
    f.heldT -= dt;
    if (LINGER.has(want)) { if (f.held !== want) { f.held = want; f.heldT = 0.6; } return want; }
    if (f.held && f.heldT > 0 && (want === 'hang' || want === 'idle' || want === 'carry')) return f.held;
    f.held = ''; return want;
  }
  private aimDir() { return Math.sign(this.aim.x || this.lastGame?.aim.x || 0); }
  private updatePieces(g: SquallGame) {
    let carried = 0;
    const gust = g.tick - g.gustT < 90 ? 1 : g.gustWarn ? 0.5 : 0;
    this.uGust.value = lerp(this.uGust.value, gust, 0.05);
    const inPaw = this.dora.cur === CLIP.grab && this.dora.hand ? g.dora.carried[g.dora.carried.length - 1] : undefined;
    if (inPaw) this.dora.root.updateMatrixWorld(true);
    for (const p of g.pieces) {
      let v = this.pieces.get(p.id);
      if (p.state === 'banked') { if (v) v.o.visible = false; continue; }
      if (!v) { v = this.clothFor(p); this.pieces.set(p.id, v); }
      v.o.visible = true;
      // wet washing darkens and hangs heavy
      const wet = p.state === 'lost' ? 1 : p.wet;
      if (Math.abs(wet - v.wet) > 0.04) { v.wet = wet; v.tint.copy(v.base).multiplyScalar(1 - wet * 0.45); }
      const o = v.o;
      if (p.state === 'pole' || p.state === 'loose' || (p.state === 'lost' && p.how === 'soaked')) {
        const out = 0.55 + p.slot * 0.68;
        facadeAt(p.b, p.f, out, 0, o.position); o.position.y += POLE_Y + 0.06;
        // a breeze in the sun, stronger near the storm, wild in a gust; a loose piece (its peg pecked off) flaps hard
        const near = clamp(1 - (p.b - g.front) / 6, 0, 1);
        v.wind.value = p.state === 'lost' ? 0.03 : 0.12 + near * 0.25 + gust * 0.55 + (p.state === 'loose' ? 0.45 : 0);
        o.rotation.set(0, phiOf(p.b) + PI / 2, p.state === 'loose' ? Math.sin(this.time * 7 + p.id) * 0.15 : 0);
        o.scale.setScalar(1);
      } else if (p.state === 'falling') {
        facadeAt(p.x, p.y, 1.3, 0, o.position); v.wind.value = 0.6;
        o.rotation.set(Math.sin(p.spin) * 0.8, phiOf(p.x) + p.spin * 0.7, Math.cos(p.spin * 1.3) * 0.5); o.scale.setScalar(1);
      } else if (p.state === 'carried') {
        const k = carried++;
        if (p === inPaw) {
          // just grabbed: in her outstretched paw
          o.position.set(0, 0.11, 0).applyMatrix4(this.dora.hand!.matrixWorld); o.position.y += 0.12;
          o.rotation.set(0, this.dora.yaw + PI / 2, 0); o.scale.setScalar(0.55); v.wind.value = 0.3;
          continue;
        }
        // tucked under her raincoat at her side: small, stacked
        o.position.copy(this.dora.pos); o.position.y += 0.5 + k * 0.05;
        const side = new T.Vector3(Math.cos(this.dora.yaw), 0, -Math.sin(this.dora.yaw));
        o.position.addScaledVector(side, -0.28);
        o.rotation.set(0, this.dora.yaw, 0.3); o.scale.setScalar(0.4); v.wind.value = 0.05;
      } else if (p.state === 'lost') {
        // in a puddle on the void deck
        facadeAt(p.x, 0, 1.6 + (p.id % 3) * 0.4, 0, o.position); o.position.y = 0.03;
        o.rotation.set(-PI / 2, phiOf(p.x) + p.id, 0); o.scale.setScalar(0.9); v.wind.value = 0;
      }
    }
  }
  /** the house crows: Blender's rigged crow, flying in along the block, perched on a pole hopping and pecking at the
   *  pegs, then off: a startled flap and away, a peg in its beak if it got one. A "!" badge rides over each one that is
   *  after the washing (the page pins it to the edge of the picture when the crow is out of it). */
  private updateCrows(g: SquallGame) {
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
      if (peck) { facadeAt(c.b, c.f, 1.25, 0, v.o.position); v.o.position.y += POLE_Y + 0.05; if (v.cur === 'fly' || v.cur === '') v.landed = this.time; }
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
      v.mixer.update(1 / 60);
      // the tell: a "!" over it, bobbing, while it is after the pegs
      const since = this.time - v.landed;
      v.rim.value = peck ? 0.22 + Math.max(0, 1.3 * (1 - since / 0.9)) + 0.45 * Math.max(0, Math.sin(this.time * 3.2)) ** 6 : 0.18;
      v.bang.visible = c.state !== 'off';
      v.bang.position.copy(v.o.position); v.bang.position.y += 0.48 * CROW_SCALE + Math.sin(this.time * 7) * 0.06;
      v.bang.scale.setScalar(0.85 * (1 + Math.max(0, Math.sin(this.time * 7)) * 0.12));
    }
    for (const [id, v] of this.crows) if (!live.has(id)) { this.scene.remove(v.o, v.bang); this.crows.delete(id); }
  }
  /** where the nearest crow's tell sits on the canvas: over the crow, or pinned to the edge towards it */
  private updateTell() {
    this.crowTell = null;
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight;
    let best: { x: number; y: number; edge: boolean; d: number } | null = null;
    for (const v of this.crows.values()) {
      if (!v.bang.visible) continue;
      const p = v.bang.position.clone().applyMatrix4(this.cam.matrixWorldInverse), behind = p.z > 0;
      const n = v.bang.position.clone().project(this.cam);
      let x = n.x, y = n.y; if (behind) { x = -x; y = -y; }
      const out = behind || Math.abs(x) > 0.92 || y > 0.8 || y < -0.8;
      if (out) { const k = Math.max(Math.abs(x) / 0.9, y > 0 ? y / 0.68 : -y / 0.62, 1e-3); x /= k; y /= k; }
      const d = Math.hypot(n.x, n.y);
      if (!best || d < best.d) best = { x: (x + 1) / 2 * w, y: (1 - y) / 2 * h, edge: out, d };
    }
    if (best) this.crowTell = { x: best.x, y: best.y, edge: best.edge };
  }
  private updateMarker(g: SquallGame) {
    const d = g.dora;
    const on = this.showMarker && !g.over && (d.state === 'idle' || d.state === 'land') && d.f >= 0;
    this.marker.visible = this.nomark.visible = this.catchMark.visible = false; this.markerState = ''; this.markerTimed = '';
    if (!on) return;
    const t = g.jumpTarget(this.aim.x || (this.aim.y ? 0 : g.aim.x), this.aim.y || (this.aim.x ? 0 : g.aim.y));
    if (d.f === 0 && !t.ok) return;
    const pulse = 1 + Math.sin(this.time * 6) * 0.08;
    this.markerDx = (t.ok ? t.b : t.cb) - d.b;
    if (t.ok) {
      const o = holdOffset(g, t.b, t.f, g.holdKind(t.b, t.f));
      facadeAt(t.b, t.f, o.out + 0.2, o.lx, this.marker.position); this.marker.position.y += o.up + 0.5;
      this.marker.scale.setScalar(0.8 * pulse); this.marker.visible = true; this.markerState = 'land';
      (this.marker.material as T.SpriteMaterial).color.setRGB(1, 1, 1);
      if (t.timed && d.state === 'idle') this.markerTimed = g.swingOk() ? 'go' : 'wait';
    } else {
      facadeAt(t.b, t.f, 1.1, 0, this.nomark.position); this.nomark.position.y += 0.6;
      this.nomark.scale.setScalar(0.8 * pulse); this.nomark.visible = true; this.markerState = 'drop';
      const o = holdOffset(g, t.cb, t.cf, g.holdKind(t.cb, t.cf));
      facadeAt(t.cb, t.cf, o.out + 0.2, o.lx, this.catchMark.position); this.catchMark.position.y += o.up + 0.45; this.catchMark.scale.setScalar(0.5); this.catchMark.visible = true;
    }
  }
  /** the swing dial round the marker of a long jump: the bead goes round with her swing; in the blue stretch the whole
   *  dial lights up blue (and the page ticks), and Space then carries */
  private updateDial(g: SquallGame) {
    const on = this.markerTimed !== '', go = this.markerTimed === 'go';
    this.dial.visible = this.dialArc.visible = this.bead.visible = on; this.dialGo.visible = on && go;
    if (!on) return;
    // a compact ring the same size on screen wherever the target is (about 90 px across), drawn round the green target
    // and nudged in from the edges so it is always whole
    const el = this.renderer.domElement, w = el.clientWidth || 1, h = el.clientHeight || 1, PX = (go ? 112 : 106) * Math.min(1, h / 720);
    const c = this.marker.position.clone(), dist = Math.max(0.5, c.distanceTo(this.cam.position));
    const perPx = (2 * dist * Math.tan((this.cam.fov * PI) / 360)) / h, D = PX * perPx, r = D * 0.43;
    const ndc = c.clone().project(this.cam), mx = (PX * 0.62) / (w / 2), my = (PX * 0.62) / (h / 2);
    // keep clear of the HUD: the top bar, the tip along the bottom and the corner boxes
    const nx = Math.max(-1 + mx, Math.min(1 - mx, ndc.x)), ny = Math.max(-1 + my + 120 / h, Math.min(1 - my - 100 / h, ndc.y));
    if (nx !== ndc.x || ny !== ndc.y) c.copy(new T.Vector3(nx, ny, ndc.z).unproject(this.cam));
    for (const x of [this.dial, this.dialArc, this.dialGo]) { x.position.copy(c); x.scale.setScalar(D); }
    const a = g.swing() * PI * 2, right = new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    this.bead.position.copy(c).addScaledVector(right, Math.sin(a) * r).addScaledVector(up, Math.cos(a) * r);
    this.bead.scale.setScalar(D * (go ? 0.24 : 0.2));
    (this.marker.material as T.SpriteMaterial).color.set(go ? 0xbfe6ff : 0xffffff);
  }
  /** the glow trail to the nearest washing, for a round's first moments: markers chasing along the holds */
  private updateTrail(g: SquallGame) {
    const on = !!this.guide && !g.over && g.dora.state === 'idle';
    if (!on) { for (const t of this.trail) t.visible = false; if (!this.guide) this.guideNext = null; return; }
    // fresh as soon as she settles on a new hold, so the tip never names the last hold's key
    const at = `${g.dora.b},${g.dora.f},${this.guide}`;
    if (g.tick - this.trailAt > 10 || at !== this.trailKey) {
      this.trailAt = g.tick; this.trailKey = at;
      const r = guideRoute(g, this.guide === 'enzo');
      this.guideNext = r.pad; this.trailPts = [];
      const pts = r.route.map((h) => { const o = holdOffset(g, h.b, h.f, g.holdKind(h.b, h.f)), v = facadeAt(h.b, h.f, o.out + 0.25, o.lx); v.y += o.up + 0.45; return v; });
      for (let i = 0; i + 1 < pts.length; i++) for (let k = i ? 0 : 1; k < 3; k++) this.trailPts.push(pts[i].clone().lerp(pts[i + 1], k / 3));
      if (pts.length > 1) this.trailPts.push(pts[pts.length - 1]);
    }
    this.trail.forEach((t, i) => {
      const p = this.trailPts[i]; t.visible = !!p; if (!p) return;
      const last = i === this.trailPts.length - 1, w = (Math.sin(this.time * 6 - i * 0.9) + 1) / 2;
      t.position.copy(p); t.scale.setScalar(last ? 0.75 + w * 0.15 : 0.26 + w * 0.12);
      (t.material as T.SpriteMaterial).opacity = last ? 0.95 : 0.45 + w * 0.55;
      (t.material as T.SpriteMaterial).color.setRGB(1, 0.95, 0.6);
    });
  }
  /** a camera spot close behind a hero: out from the wall, along it towards the sunny end, and up */
  private rig(x: number, y: number, look: T.Vector3, out: number, along: number, up: number, v = new T.Vector3()) {
    facadeAt(x, y, out, along, v); v.y = Math.max(1.3, look.y + up);
    return v;
  }
  private updateCamera(g: SquallGame, dt: number) {
    const K = this.camDist;
    let look: T.Vector3, want: T.Vector3, fx: number;
    this.pip = '';
    // the look point sits a little towards the storm end and out from the wall, so the hero stands right of centre with
    // the block running away beyond them and the sky past its end
    const lookAt = (f: Figure, x = f === this.dora ? g.dora.x : g.enzo.x) => {
      const t = facadeAt(x, 1, 2.2, -5.5).sub(facadeAt(x, 1, 0, 0));
      // low on the block the view looks up it, high up it looks down past the ledges to the void deck
      // (from the top floors steeply enough to see the estate below: the playground, the car park, the trees)
      const hy = f === this.dora ? g.dora.y : g.enzo.y;
      t.y = clamp((5 - hy) * 0.3, -0.45, 1.3) - clamp((hy - 7) / 5, 0, 1) * 3.2;
      return f.pos.clone().add(new T.Vector3(0, 0.55, 0)).add(t);
    };
    look = want = undefined as unknown as T.Vector3; fx = 0;
    if (this.follow === 'both') {
      // two players: frame both while they are close enough to read; further apart, the camera stays with Dora and Enzo
      // gets a picture of his own in the corner
      const span = Math.max(Math.abs(g.dora.x - g.enzo.x) * BAY_W, Math.abs(this.dora.pos.y - this.enzo.pos.y) * 1.4);
      if (span <= 7) {
        look = lookAt(this.dora).lerp(lookAt(this.enzo), 0.5); fx = (g.dora.x + g.enzo.x) / 2;
        const k = K * clamp(1 + (span - 2.5) / 12, 1, 1.35);
        want = this.rig(fx, (g.dora.y + g.enzo.y) / 2, look, 5.4 * k, 6.6 * k, 2.2 * k);
      } else this.pip = 'enzo';
    }
    if (this.follow === 'dora' || this.pip) {
      look = lookAt(this.dora); fx = g.dora.x;
      // look ahead towards where she is jumping, and keep the marker in the picture
      const toCam = this.marker.visible || this.nomark.visible ? (this.markerDx > 0 ? 1 : 0) : g.dora.state === 'jump' && g.dora.tx > g.dora.fx ? 1 : 0;
      this.camSwing = lerp(this.camSwing, toCam, 1 - Math.exp(-dt * 4));
      if (this.marker.visible) look.lerp(this.marker.position, 0.22 + this.camSwing * 0.2);
      else if (g.dora.state === 'jump' || g.dora.state === 'fall') look.lerp(facadeAt(g.dora.tx, g.dora.ty, 1, 0), 0.35);
      // on the ground (the void deck) the camera drops low and further out and looks up the block, so its facade towers
      // away into the storm and the first climb is in view
      const gnd = clamp(1.6 - g.dora.y, 0, 1);
      look.y += gnd * 3.2; look.add(facadeAt(fx, 1, 1, 0).sub(facadeAt(fx, 1, 0, 0)).multiplyScalar(gnd * 0.6));
      // a jump towards the camera: the camera keeps its three-quarter angle and slides back along the block ahead of her
      // (it never swings square-on)
      const slide = this.camSwing * clamp(this.markerDx || g.dora.tx - g.dora.fx, 0, 3) * 0.8;
      // high up the block the camera rises over her shoulder and looks down past her to the estate below
      const high = clamp((g.dora.y - 7) / 5, 0, 1);
      want = this.rig(fx + slide, g.dora.y, look, 6.8 * K + gnd * 2.2 + high * 1.2, 6.0 * K + gnd * 1.5, 1.3 * K - gnd * 3.4 + high * 4.6);
    } else if (this.follow === 'enzo') {
      look = lookAt(this.enzo); fx = g.enzo.x;
      want = this.rig(fx, g.enzo.y, look, 4.4 * K, 5.6 * K, 1.6 * K);
    }
    this.lastFx = fx; this.lastFy = this.follow === 'enzo' ? g.enzo.y : g.dora.y;
    if (!this.camInit) { this.camPos.copy(want); this.camLook.copy(look); this.camInit = true; }
    this.camPos.lerp(want, 1 - Math.exp(-dt * 4.5)); this.camLook.lerp(look, 1 - Math.exp(-dt * 6));
    this.cam.position.copy(this.camPos); this.cam.lookAt(this.camLook); this.cam.updateMatrixWorld();
    if (this.marker.visible) {
      // the marker must stay on screen: if it drifts to the edge, swing the view towards it
      // (a hard limit, eased in: each frame the look point is pulled just far enough that the marker is back inside)
      const p = new T.Vector3();
      for (let i = 0; i < 14; i++) {
        p.copy(this.marker.position).applyMatrix4(this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert());
        const behind = p.z > -0.5; p.copy(this.marker.position).project(this.cam);
        if (!behind && Math.abs(p.x) < 0.74 && Math.abs(p.y) < 0.7) break;
        if (!behind && i >= 3) break; // in front of the camera: ease it in over a few frames, no snap
        // slide the whole view sideways and up or down towards it, keeping the angle
        const dv = this.marker.position.clone().sub(this.camLook).multiplyScalar(0.12);
        const fwd = new T.Vector3(); this.cam.getWorldDirection(fwd); dv.addScaledVector(fwd, -dv.dot(fwd));
        this.camLook.add(dv); this.camPos.add(dv); this.cam.position.copy(this.camPos); this.cam.lookAt(this.camLook); this.cam.updateMatrixWorld();
      }
    }
    if (this.pip) {
      const pl = this.enzo.pos.clone().add(new T.Vector3(0, 0.5, 0)), pw = this.rig(g.enzo.x, g.enzo.y, pl, 3.0, 1.6, 0.5);
      this.pipPos.lerp(pw, this.pipPos.lengthSq() ? 1 - Math.exp(-dt * 5) : 1); this.pipLook.lerp(pl, this.pipLook.lengthSq() ? 1 - Math.exp(-dt * 6) : 1);
      this.pipCam.position.copy(this.pipPos); this.pipCam.lookAt(this.pipLook);
    } else { this.pipPos.set(0, 0, 0); this.pipLook.set(0, 0, 0); }
    // the sky dome and the skyline ride with the camera
    this.sky.position.copy(this.cam.position); this.skyline.position.set(this.cam.position.x, 40, this.cam.position.z);
    // the sun's shadows cover the ground round the hero in view
    const P = this.pal;
    this.sun.target.position.copy(this.camLook); this.sun.position.copy(this.camLook).add(new T.Vector3(P.sunAt[0], P.sunAt[1], P.sunAt[2]));
    // the storm closing in: the light fails, the sun goes cold and the rim light with it
    const near = clamp(1 - (fx - g.front) / 9, 0, 1), inside = clamp((g.front - fx) / 3, 0, 1);
    const dark = Math.max(near * 0.55, inside);
    const sc = new T.Color(P.sun);
    this.sun.intensity = lerp(P.sunI, 0.35, dark); this.sun.color.setRGB(sc.r, lerp(sc.g, 0.9, dark), lerp(sc.b, 0.95, dark));
    this.hemi.intensity = lerp(P.hemiI, 0.62, dark); this.stormLight.intensity = lerp(0.25, 1.1, dark);
    this.renderer.toneMappingExposure = lerp(P.exp, 0.82, dark);
    this.uRim.value.setRGB(lerp(P.rim[0], 0.6, dark), lerp(P.rim[1], 0.68, dark), lerp(P.rim[2], 0.8, dark));
    const fog = this.scene.fog as T.Fog; fog.far = lerp(520, 130, inside); fog.near = lerp(70, 18, inside);
    fog.color.setRGB(lerp(P.fog[0], 0.3, dark), lerp(P.fog[1], 0.34, dark), lerp(P.fog[2], 0.4, dark));
  }
  private updateWeather(g: SquallGame, dt: number) {
    const S = this.rainSeed, c = this.camLook, cp = this.cam.position;
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), pos = new T.Vector3(), one = new T.Vector3(1, 1, 1), zero = new T.Vector3(0, 0, 0);
    const yaw = Math.atan2(cp.x - c.x, cp.z - c.z);
    const layer = (im: T.InstancedMesh, off: number, n: number, span: number, top: number, fall: number, slant: number, centre: T.Vector3) => {
      e.set(0, yaw, Math.atan(slant / fall)); q.setFromEuler(e);
      for (let i = 0; i < n; i++) {
        const k = (off + i) * 4, s0 = S[k], s1 = S[k + 1], s2 = S[k + 2], s3 = S[k + 3];
        // each streak loops down through a box, leaning with the wind
        const yy = ((s2 * top - this.time * fall * (0.85 + s3 * 0.3)) % top + top) % top;
        const wx = centre.x + (s0 - 0.5) * span * 2 + (top - yy) * slant / fall;
        const wz = centre.z + (s1 - 0.5) * span * 2;
        const wy = centre.y - top * 0.45 + yy;
        // over which bay: behind the front (all of it) or in the drizzle (a few)
        const bay = Math.atan2(wx, wz + R) * R / BAY_W + (BAYS - 1) / 2;
        const show = bay < g.front - 0.3 || (bay < g.front + DRIZZLE && s3 < 0.15);
        pos.set(wx, wy, wz); m4.compose(pos, q, show ? one : zero); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    };
    const mid = cp.clone().lerp(c, 0.35);
    layer(this.rainNear, 0, this.rainNear.count, 7, 14, 30, 8, mid);
    layer(this.rainFar, this.rainNear.count, this.rainFar.count, 34, 50, 34, 9, c);
    // splashes on the slab edges and ledges round the hero, wherever it is pouring
    for (let i = 0; i < this.splashes.length; i++) {
      const sp = this.splashes[i];
      sp.t += dt / 0.32;
      if (sp.t >= 1) {
        sp.t = Math.random() * 0.2;
        const bx = this.lastFx + (Math.random() - 0.5) * 9, fl = Math.round(this.lastFy + (Math.random() - 0.35) * 6);
        const cell = g.cell(Math.round(bx), fl);
        if (bx >= g.front - 0.4 || fl < 0 || fl > FLOORS || !cell) { sp.y = -99; } else {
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
    // the concrete darkens and goes cold bay by bay as the front soaks it; the drizzle ahead dims it a little
    if (Math.abs(g.front - this.wetFront) > 0.02) {
      this.wetFront = g.front;
      const col = new T.Color();
      for (const w of this.wetMeshes) {
        for (let i = 0; i < w.bays.length; i++) {
          const k = clamp(g.front - w.bays[i] + 0.3, 0, 1), dz = clamp(1 - (w.bays[i] - g.front) / (DRIZZLE + 2), 0, 1) * 0.15;
          col.copy(w.base[i]).multiply(new T.Color(1 - k * 0.5 - dz, 1 - k * 0.46 - dz, 1 - k * 0.36 - dz * 0.7)); w.im.setColorAt(i, col);
        }
        if (w.im.instanceColor) w.im.instanceColor.needsUpdate = true;
      }
    }
    // the wall of rain at the front, its streaks pouring down
    this.curtainTex.offset.y = (this.time * 1.6) % 1;
    for (const m of this.curtains) {
      const x = g.front - 0.4 - (m.userData.k as number);
      m.position.copy(facadeAt(x, 0, 200)); m.position.y = 125; m.rotation.set(0, phiOf(x) + PI / 2, 0);
      m.visible = x > -16;
    }
  }
  private lastFx = 0; private lastFy = 0;
  /** which way the marked jump goes along the block, and how far the camera has slid back to keep a jump towards it in
   *  the picture (0 none, 1 all the way) */
  private markerDx = 0; private camSwing = 0;

  /** for the browser tests: the washing the scene shows, by state, to check against the engine */
  clothShown() {
    const g = this.lastGame; let n = 0, wrong = 0;
    if (!g) return { n, wrong, engine: 0, stray: 0 };
    for (const p of g.pieces) {
      const v = this.pieces.get(p.id); if (!v || !v.o.visible) continue; n++;
      if (v.kind !== p.kind || v.fabric !== p.fabric) wrong++;
    }
    return { n, wrong, engine: g.pieces.filter((p) => p.state !== 'banked').length, stray: this.pieces.size - g.pieces.length };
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
  /** for the browser tests: is a hero inside the picture (or in the picture-in-picture) */
  onScreen(who: 'dora' | 'enzo') {
    if (this.pip === who) return true;
    const p = (who === 'dora' ? this.dora : this.enzo).pos.clone().project(this.cam); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1;
  }
  /** for the browser tests: is the marker on screen */
  markerOnScreen() { if (!this.marker.visible) return null; const p = this.marker.position.clone().project(this.cam); return Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95; }
  /** for the browser tests: the camera's angle off square-on to the wall, in degrees (three-quarters is about 40) */
  camAngle() {
    const fwd = new T.Vector3(); this.cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    const n = facadeAt(this.lastFx, 1, 1, 0).sub(facadeAt(this.lastFx, 1, 0, 0)).setY(0).normalize().negate();
    return Math.acos(clamp(fwd.dot(n), -1, 1)) * 180 / PI;
  }
  /** which clip each hero is playing */
  clips() { return { dora: this.dora.cur, enzo: this.enzo.cur }; }
  /** where the camera is looking, in bays and floors (the splashes and the light follow it) */
  focus(x: number, y: number) { this.lastFx = x; this.lastFy = y; }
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
