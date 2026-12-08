// Skyline Guardians: drawing only. Three.js on the WebGPU renderer (WebGL 2 by itself where there is none), toon-shaded
// with outlines. Dora and Enzo are the painted 3D models in their hover-suits, one clip per state, with a fan pack on the
// back; the SwarmCo drone and the crane-mech are rigged models with their own clips (art/blender/skyline_swarm.py). The
// city's landmarks, terraces, trees and traffic are the district models, placed by lib/skyline-city.ts; the bay's water,
// the hawker stalls and the building site are built here round the numbers in lib/skyline-game.ts.
// The camera is locked behind the hero: it turns only when the player turns, never by itself. Rules in lib/skyline-game.ts.
import * as T from 'three/webgpu';
import { toonOutlinePass, normalView, positionViewDirection, dot, pow, float, vec3, max as tmax } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import {
  BAY, BEAM_RANGE, BEAM_T, BODY_Y, BOSS, BOSS_CLIPS, CAM_BACK, CAM_UP, CRANE, DRONE_CLIPS, GLUTTONS, HERO_CLIPS, HURT_T, KO_T, LAND_T,
  PADS, RINGS, SITE, STAGES, SWITCH_T, TAKEOFF_T, TPS, fwdOf, insideSolid, padById, rng, type Ev, type Pad, type Pose, type Shape, type SkylineGame, type Who,
} from './skyline-game';
import { COURSES, ROOF_PADS, STALLS, TOKENS, TOKEN_KEYS, type FreeFlight, type SkyId } from './skyline-free';
import { City } from './skyline-city';
import { NightScene } from './skyline-night-scene';
import { SHOW_AT } from './skyline-night';
import { EDGE, LAND, REGION, edgeOf, inRegion } from './skyline-world';
import { ALL_STATIONS } from './skyline-mrt';
import { districtById, type Bounds, type DistrictId } from './skyline-districts';
import { drawerFor, type ChapterDraw } from './skyline-story-scene';
import { DRAWN_BY_CHAPTER } from './skyline-story-kit';
import type { ChapterGame } from './skyline-story';
import { ANCHORS, PACK, SLOTS, TRIM, VERBS, paintFiles, partsOn, worn, type PaintId, type SuitSave } from './skyline-suits';

const PI = Math.PI, art = (n: string) => `/art/skyline/${n}`;
const HERO = 2.3; // the camera sits CAM_BACK behind and CAM_UP above the hero (lib/skyline-game.ts: the aim assist measures from there too)
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** one-shot clips play once and hold; each is sped up to last as long as the state it shows */
const ONCE: Partial<Record<Pose, number>> = { takeoff: TAKEOFF_T, land: LAND_T, blast: 14, hurt: HURT_T, ko: KO_T * 0.5, recover: 26, switch: SWITCH_T, rockets: 24, dash: VERBS.dash.ticks };
type Fig = {
  root: T.Group; model: T.Object3D; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; fans: T.Object3D[]; jets: T.Sprite[]; plumes: T.Sprite[];
  // the suit upgrades (lib/skyline-suits.ts): each part and anchor on its bone, the code pack's rings (hidden under the new
  // ducts), where the jets sit by default and under the nozzles, the burners, and the materials a paint job reskins
  who: Who; parts: Map<string, T.Object3D>; anchors: Map<string, T.Object3D>; rings: T.Object3D[]; jetHome: T.Vector3[]; jetNozzle: T.Vector3[]; burners: T.Sprite[];
  painted: T.MeshToonNodeMaterial[]; stock: T.Texture | null; packMats: [T.MeshToonNodeMaterial, T.MeshToonNodeMaterial]; packStock: [T.Texture, T.Texture]; skins: Record<string, T.MeshToonNodeMaterial>; paint: PaintId;
};
/** the skins a paint job swaps, by material name */
const PAINTED_SKINS = ['suit-panel', 'suit-fin', 'suit-dish', 'suit-cell'] as const;
/** the skies: day, golden hour (a low warm sun), dusk (lilac fog) and night (a pale moon, the city lit: lib/skyline-night-scene.ts) */
export type Sky = SkyId;
const SKIES: Record<Sky, { map: string; bg: number; fog: number; sun: number; sunI: number; hemi: number; hemiC: number; sunAt: [number, number, number] }> = {
  day: { map: 'sky.webp', bg: 0x8fcdf0, fog: 0xbfe2f2, sun: 0xfff2dc, sunI: 2.4, hemi: 2.2, hemiC: 0xe4f2ff, sunAt: [40, 70, 25] },
  golden: { map: 'sky-golden.webp', bg: 0xf2b77a, fog: 0xf0c89a, sun: 0xffcf8a, sunI: 2.6, hemi: 1.7, hemiC: 0xffe6cc, sunAt: [70, 28, 10] },
  dusk: { map: 'sky-dusk.webp', bg: 0x8e7fa8, fog: 0x8e7fa8, sun: 0xffb4a0, sunI: 1.3, hemi: 1.25, hemiC: 0xb4a4e6, sunAt: [-60, 30, 20] },
  night: { map: 'night/sky-night.webp', bg: 0x1a1f52, fog: 0x2a2660, sun: 0xb8c8ff, sunI: 0.45, hemi: 0.42, hemiC: 0x8a98f0, sunAt: [-40, 60, -30] },
};
type Bot = { root: T.Object3D; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; satay?: T.Object3D; parcel?: T.Object3D; glow?: T.Sprite; bits?: T.Group };
/** Free Flight's painted sprites (art/skyline_free_art.sh): width over height, so none is stretched */
const ASPECT: Record<string, number> = {
  'cat-stuck-a': 0.95, 'cat-stuck-b': 1, 'cat-held': 0.77, 'cat-safe': 0.72, 'kite-stuck-a': 0.87, 'kite-stuck-b': 1, 'kite-held': 0.33,
  'tourist-fall-a': 0.88, 'tourist-fall-b': 1, 'tourist-held': 0.96, 'tourist-wave': 0.76, parcel: 1.09, token: 0.95,
};
type Fx = { s: T.Sprite | T.Mesh; life: number; max: number; v: T.Vector3; grow: number };
export interface Mark { x: number; y: number; on: boolean; behind: boolean; dist: number }
/** a game running a chapter (lib/skyline-story.ts), or null */
const chapterOf = (g: SkylineGame): ChapterGame | null => ((g as ChapterGame).chapter ? (g as ChapterGame) : null);
/** the sea sheet's ripple period (its world-space UVs repeat every SEA_UV m): the sheet follows the camera in steps of it */
const SEA_UV = 180;
/** the fog by day, golden hour, dusk and night alike (m), and how far it closes in at the soft edge (docs/skyline-chapters.md) */
const FOG = { near: 180, far: 560, edgeNear: 50, edgeFar: 220 };
/** the land the scene draws: LAND (lib/skyline-world.ts), with the mainland running on north and west into the haze (the
 *  engine's LAND stops at the map's box; past it is only ever seen through the haze, and must not read as a coast) */
const DRAWN_LAND: [number, number][][] = LAND.map((p) => p.id !== 'mainland' ? p.pts : p.pts.map(([x, z]): [number, number] => [x <= -760 ? -2600 : x, z <= -680 ? -2600 : z]));
const inPoly = (pts: [number, number][], x: number, z: number) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
  return c;
};
const onDrawnLand = (x: number, z: number) => DRAWN_LAND.some((p) => inPoly(p, x, z));
/** the MRT lines' colours, for the station canopies' fascia */
const LINE_C: Record<string, number> = { 'North South': 0xd42e12, 'East West': 0x009645, 'North East': 0x9b26b6, Circle: 0xfa9e0d, Downtown: 0x005ec4, 'Thomson-East Coast': 0x9d5b25 };

export class SkylineScene {
  backend: 'webgpu' | 'webgl2' = 'webgl2';
  private r: T.WebGPURenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(62, 16 / 9, 0.3, 1400); private pipe!: T.RenderPipeline;
  private texLeft = 0;
  // every painted texture goes through this manager, so the scene is ready only once they have all arrived (a texture
  // uploaded while its image is still coming in can trip WebGPU's "Texture already initialized")
  private texMgr = ((m: T.LoadingManager) => { const st = m.itemStart.bind(m), en = m.itemEnd.bind(m); m.itemStart = (u) => { this.texLeft++; st(u); }; m.itemEnd = (u) => { this.texLeft--; en(u); }; return m; })(new T.LoadingManager()); private tex = new T.TextureLoader(this.texMgr); private loader = new GLTFLoader(); private ramp: T.DataTexture; private texs: Record<string, T.Texture> = {};
  private heroes!: Record<Who, Fig>; private shown: Who = 'dora'; private droneG!: GLTF; private mech!: Bot; private shutter!: T.Mesh; private cabGlow!: T.Sprite;
  private drones = new Map<number, Bot>(); private shots = new Map<number, T.Sprite>(); private fx: Fx[] = []; private now = 0; private shake = 0;
  private rings: T.Mesh[] = []; private padGlow = new Map<string, T.Mesh>(); private beacon!: T.Group; private worker!: T.Sprite; private hookLine!: T.Mesh; private held!: T.Sprite;
  private slam!: T.Group; private sweep!: T.Mesh; private sweepEdges: T.Mesh[] = []; private beam!: T.Group; private charge!: T.Sprite; private sun!: T.DirectionalLight; private tmp = new T.Vector3();
  // Free Flight: the rooftop pads and new stalls (shown only there), the course hoops, the tokens, the event sprites
  private freeOnly: T.Object3D[] = []; private hoops: T.Mesh[][] = []; private tokens: T.Sprite[] = []; private items: Record<string, T.Sprite> = {}; private kid!: T.Sprite; private callMark!: T.Mesh; private shows: { s: T.Sprite; life: number }[] = [];
  private tilt = { p: 0, r: 0 }; private camYaw = 0; private camPull = CAM_BACK; private look = 0; private bobT = 0; private mats: Record<string, T.Material> = {};
  // the suit's effects: the shield bubble, the tractor strip, the rockets with their trails, the dash streak, the bolts
  // and foam of the drone storm and the shield drill, the heavy crate
  private bubble!: T.Sprite; private bubbleFlash = 0; private tractor!: T.Group; private tractorTex!: T.Texture; private rocketFx = new Map<number, { head: T.Sprite; trail: T.Group }>(); private rocketTrailM!: T.MeshBasicNodeMaterial;
  private dashFx: { g: T.Group; from: T.Vector3; life: number } | null = null; private dashM!: T.MeshBasicNodeMaterial; private bolts: T.Sprite[] = []; private crate!: T.Group; private suitTex: Record<string, T.Texture> = {};
  private suitNow: SuitSave | null = null; private paintLoader = new T.TextureLoader();
  // the Workshop: its own little scene (the void-deck painting behind, the hero turning on the mat), drawn instead of the city
  private shopS: { scene: T.Scene; cam: T.PerspectiveCamera; pipe: T.RenderPipeline; bg: T.Mesh; who: Who | null; spin: number; fx: Fx[]; shadow: T.Mesh } | null = null;
  private city3!: City; private hemi!: T.HemisphereLight; private heroLamp!: T.PointLight; private skyM!: T.MeshBasicNodeMaterial; private capM!: T.MeshBasicNodeMaterial; private sky: Sky = 'day'; private camOk = true; private drop!: T.Mesh; private landRing!: T.Mesh; private catchCol: T.Mesh | null = null; private landFlash = 0; private baseFov = 62; private fovKick = 0;
  // the night sky's lights and the fireworks show (lib/skyline-night-scene.ts); the photo after the finale holds the camera
  private night!: NightScene; private far: T.Material[] = []; private photo = 0; private waterM!: T.MeshStandardNodeMaterial;
  // the bigger map (docs/skyline-chapters.md, "Fog, far plane and culling"): the sky and the sea ride with the camera, the far
  // towers stand along the haze edges of the region in play, and the fog closes in near the soft edge
  private skyMesh!: T.Mesh; private capMesh!: T.Mesh; private sea!: T.Mesh; private farMeshes: T.Mesh[] = []; private farKey = ''; private haze = 0;
  // Jewel's dome and any other `shell` in play that no loaded model draws; the MRT station canopies; pads no other code draws
  private shells = new Map<Shape, T.Group>(); private shellsAt = -1; private shellGame: SkylineGame | null = null; private shellM: T.Material[] = [];
  private stations = new Map<string, T.Group>(); private morePads = new Map<string, T.Mesh>(); private moreGlow!: T.Mesh;
  // the chapter running and its drawer (lib/skyline-story-scene.ts)
  private chapter: { g: ChapterGame; draw: ChapterDraw | null; root: T.Group } | null = null;

  static async create(canvas: HTMLCanvasElement) { const r = new T.WebGPURenderer({ canvas, antialias: true }); await r.init(); const s = new SkylineScene(r); await s.load(); await s.textures(); s.resize(); return s; }
  /** resolves once every texture asked for so far has loaded (or failed), or after 20 s at the latest */
  private textures() { return new Promise<void>((ok) => { const t0 = performance.now(), poll = () => (this.texLeft <= 0 || performance.now() - t0 > 20000 ? ok() : setTimeout(poll, 50)); poll(); }); }
  private constructor(r: T.WebGPURenderer) {
    this.r = r; this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.info.autoReset = false;
    this.scene.background = new T.Color(0x8fcdf0); this.scene.fog = new T.Fog(0xbfe2f2, 180, 560);
    this.ramp = new T.DataTexture(new Uint8Array([140, 140, 140, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1); this.ramp.minFilter = this.ramp.magFilter = T.NearestFilter; this.ramp.generateMipmaps = false; this.ramp.needsUpdate = true;
    this.hemi = new T.HemisphereLight(0xe4f2ff, 0x7a8a78, 2.2); this.scene.add(this.hemi);
    // at night a soft lamp rides between the camera and the hero, so both heroes' fur reads against the dark city
    this.heroLamp = new T.PointLight(0xfff0dc, 0, 16, 1.2); this.scene.add(this.heroLamp);
    const sun = this.sun = new T.DirectionalLight(0xfff2dc, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.near = 1; c.far = 160; sun.shadow.bias = -0.0006; this.scene.add(sun, sun.target);
    this.pipe = new T.RenderPipeline(r); this.pipe.outputNode = toonOutlinePass(this.scene, this.cam, new T.Color(0x1a2430), 0.0022); this.loader.setMeshoptDecoder(MeshoptDecoder);
  }
  resize() { const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.baseFov = this.cam.fov = w / h < 1.3 ? 72 : 62; this.cam.updateProjectionMatrix(); }
  dispose() { this.r.dispose(); }
  private t(n: string, u = 1, v = u) {
    const key = `${n}:${u}:${v}`; if (this.texs[key]) return this.texs[key];
    const t = this.tex.load(art(n)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (u) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(u, v); } return (this.texs[key] = t);
  }
  private mirror(t: T.Texture) { t.wrapS = T.MirroredRepeatWrapping; return t; }
  private toon(map: T.Texture | null, color = 0xffffff, rim = 0.2, extra: Partial<T.MeshToonNodeMaterialParameters> = {}) {
    const m = new T.MeshToonNodeMaterial({ color, gradientMap: this.ramp, ...extra }); if (map) m.map = map;
    (m as unknown as { emissiveNode: unknown }).emissiveNode = vec3(0.8, 0.9, 1).mul(pow(float(1).sub(tmax(dot(normalView, positionViewDirection), float(0))), float(2.6)).mul(rim)); return m;
  }
  private sprite(n: string, size: number, color = 0xffffff, add = false) {
    const m = new T.SpriteNodeMaterial({ map: this.t(n, 0), transparent: true, depthWrite: false, color }); if (add) m.blending = T.AdditiveBlending;
    const s = new T.Sprite(m); s.scale.setScalar(size); return s;
  }
  /** a box whose texture repeats once every `tile` metres on every face (not stretched) */
  private boxGeo(w: number, h: number, d: number, tile: number) {
    const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv as T.BufferAttribute, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
    return g;
  }
  private add(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, shadow = false) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = shadow; this.scene.add(o); return o; }

  /** a suit skin (suit/<name>.webp): glTF UVs, so not flipped, repeating (the UVs are in tile units) */
  private suitT(n: string) {
    if (this.suitTex[n]) return this.suitTex[n];
    const t = this.tex.load(art(`suit/${n}`)); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return (this.suitTex[n] = t);
  }
  private fig(g: GLTF, tint: number, skin: string, plumeC: number, who: Who, suit: GLTF[], clipsG: GLTF, nightG: GLTF): Fig {
    const model = g.scene, mixer = new T.AnimationMixer(model), actions = new Map<string, T.AnimationAction>(); let body: T.Object3D | null = null; const bones = new Map<string, T.Object3D>(), painted: T.MeshToonNodeMaterial[] = []; let stock: T.Texture | null = null;
    model.traverse((o) => {
      if ((o as T.Bone).isBone) bones.set(o.name, o); if (o.name === 'body' && (o as T.Bone).isBone) body = o;
      const m = o as T.Mesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const old = m.material as T.MeshStandardMaterial;
      m.material = old.name === 'whisker' || old.name === 'shine' ? new T.MeshBasicNodeMaterial({ color: old.color }) : this.toon(old.map, old.map ? tint : old.color.getHex(), 0.1);
      if (old.name === 'painted') { painted.push(m.material as T.MeshToonNodeMaterial); stock = old.map; }
    });
    // the hero's own clips, the four power clips (suit/clips-<who>.glb, made on the same rest pose: tracks bind by bone name)
    // and the night show's photo pose (night/clips-<who>.glb)
    for (const c of [...g.animations, ...clipsG.animations, ...nightG.animations]) { const a = mixer.clipAction(c); actions.set(c.name, a); }
    const root = new T.Group(); model.scale.setScalar(HERO); model.position.y = -BODY_Y; root.add(model); this.scene.add(root);
    // the fan pack on the back, skinned in the hero's own trim (Dora's orange zigzag, Enzo's lime chevrons): two canisters
    // either side of the spine with the tail free between them (PACK in lib/skyline-suits.ts, fitted round the tail's sweep
    // by tests/skyline-fit.mjs), each topped with a rooftop-fan ring, riding the body bone
    const pack = new T.Group(), panel = this.toon(this.t(skin), 0xffffff, 0.15), fanM = this.toon(this.t('fan.webp', 0), 0xffffff, 0.1, { alphaTest: 0.5, side: T.DoubleSide }), dark = this.toon(null, 0x34404a, 0.1);
    // the canisters' own copy of the skin with its trim band lifted to their top third
    const top = this.tex.load(art(skin)); top.colorSpace = T.SRGBColorSpace; top.wrapS = top.wrapT = T.RepeatWrapping; top.offset.set(0, -0.32);
    const boxM = this.toon(top, 0xffffff, 0.15), fans: T.Object3D[] = [], jets: T.Sprite[] = [], plumes: T.Sprite[] = [], rings: T.Object3D[] = [];
    for (const c of PACK.pieces) {
      const [x, y, z] = c.at, [r, h, d] = c.size, ring = c.name.startsWith('ring');
      const m = new T.Mesh(c.kind === 'box' ? new T.BoxGeometry(r, h, d) : new T.CylinderGeometry(r, r, h, 20, 1, ring), c.name.startsWith('pad') ? dark : ring ? panel : boxM);
      m.position.set(x, y, z); m.castShadow = true; pack.add(m); if (ring) rings.push(m);
      if (!c.name.startsWith('can')) continue;
      const fan = new T.Mesh(new T.CircleGeometry(PACK.fanR, 20).rotateX(-PI / 2), fanM); fan.position.set(x, y + h / 2 + 0.014, z); pack.add(fan); fans.push(fan);
      const jet = this.sprite('fx-thrust.webp', 0.2, 0xd8fbff, true); jet.position.set(x, PACK.jetY, z); pack.add(jet); jets.push(jet);
      // and a plume in the jet colour drawn over the scene (not added to it), so gold or any colour shows against a bright sky
      const pl = this.sprite('fx-thrust.webp', 0.36, plumeC); pl.position.set(x, PACK.jetY - 0.1, z); pack.add(pl); plumes.push(pl);
    }
    model.add(pack); model.updateMatrixWorld(true); if (body) (body as T.Object3D).attach(pack);
    // the suit upgrades: every part (and anchor) from the seven glbs, cloned for this hero and put on its bone while the
    // model is at rest, the way the pack is. Skins take the hero's fur tint, trim the hero's trim colour, glows stay unlit.
    const skins: Record<string, T.MeshToonNodeMaterial> = {}, mats: Record<string, T.Material> = {}, parts = new Map<string, T.Object3D>(), anchors = new Map<string, T.Object3D>();
    const matOf = (old: T.MeshStandardMaterial) => {
      const n = old.name; if (mats[n]) return mats[n];
      if (n.startsWith('glow')) return (mats[n] = new T.MeshBasicNodeMaterial({ color: old.color }));
      if (n === 'trim') return (mats[n] = this.toon(null, TRIM[who], 0.15));
      if (n.startsWith('suit-')) { const m = this.toon(this.suitT(`${n}.webp`), tint, 0.15); skins[n] = m; return (mats[n] = m); }
      return (mats[n] = this.toon(null, old.color.getHex(), 0.1));
    };
    for (const sg of suit) for (const node of [...sg.scene.children]) {
      const bone = bones.get(String(node.userData.bone ?? '').replace('.', '')); if (!bone) continue;
      const part = node.clone(true);
      part.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; m.material = matOf(m.material as T.MeshStandardMaterial); });
      model.add(part); model.updateMatrixWorld(true); bone.attach(part); part.visible = false;
      if (node.name.startsWith('anchor-')) anchors.set(node.name, part); else parts.set(node.name, part);
    }
    // where the jets go once Thruster II hangs nozzles under the ducts: the anchors, in the pack's frame (both ride the body)
    model.updateMatrixWorld(true); const jetHome = jets.map((j) => j.position.clone()), jetNozzle = ANCHORS.jets.map((a, i) => anchors.get(a) ? pack.worldToLocal(anchors.get(a)!.getWorldPosition(new T.Vector3())) : jetHome[i].clone());
    const burners = jetNozzle.map((p) => { const b = this.sprite('suit/fx-burner.webp', 0.34, plumeC, true); b.position.copy(p); b.visible = false; pack.add(b); return b; });
    return { root, model, mixer, actions, cur: '', fans, jets, plumes, who, parts, anchors, rings, jetHome, jetNozzle, burners, painted, stock, packMats: [panel, boxM], packStock: [panel.map!, top], skins, paint: 'stock' };
  }
  private bot(g: GLTF, scale: number): Bot {
    const root = cloneSkinned(g.scene), mixer = new T.AnimationMixer(root), actions = new Map<string, T.AnimationAction>();
    root.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const old = m.material as T.MeshStandardMaterial; m.material = this.mats[old.name] ?? (this.mats[old.name] = old.name.includes('glow') || old.name.includes('eye') && !old.map ? new T.MeshBasicNodeMaterial({ color: old.color }) : this.toon(old.map, old.map ? 0xffffff : old.color.getHex(), 0.2, old.map && (old.name.includes('fan') || old.name.includes('eye') || old.name.includes('face') || old.name.includes('lattice')) ? { alphaTest: 0.45, side: T.DoubleSide } : {})); });
    for (const c of g.animations) actions.set(c.name, mixer.clipAction(c)); root.scale.setScalar(scale); this.scene.add(root); return { root, mixer, actions, cur: '' };
  }
  clips() { return { dora: [...this.heroes.dora.actions.keys()], enzo: [...this.heroes.enzo.actions.keys()], drone: this.droneG.animations.map((a) => a.name), mech: [...this.mech.actions.keys()] }; }
  playing() { return { hero: this.heroes[this.shown].cur, who: this.shown, mech: this.mech.cur, drones: [...this.drones.values()].map((d) => d.cur) }; }
  /** the suit as drawn: each hero's parts shown (with the bone each rides) and paint, and the power effects on screen */
  suitInfo() {
    const hero = (F: Fig) => ({ parts: [...F.parts].filter(([, o]) => o.visible).map(([n, o]) => [n, o.parent?.name ?? '']), anchors: [...F.anchors].map(([n, o]) => [n, o.parent?.name ?? '']), paint: F.paint, rings: F.rings.some((o) => o.visible), burners: F.burners.some((b) => b.visible), map: F.painted[0]?.map?.image ? String((F.painted[0].map.image as { src?: string }).src ?? '').split('/').pop() : '' });
    return { dora: hero(this.heroes.dora), enzo: hero(this.heroes.enzo), bubble: this.bubble.visible, tractor: this.tractor.visible, rockets: this.rocketFx.size, dash: !!this.dashFx, bolts: this.bolts.filter((b) => b.visible).length, crate: this.crate.visible, shop: !!this.shopS?.who };
  }
  counts() { return { drones: this.drones.size, shots: this.shots.size, fx: this.fx.length, rings: this.rings.filter((r) => r.visible).length }; }
  /** whether the camera is in open air (never inside a building, a dome or a bridge), and the Flyer wheel's angle */
  camera() { const c = this.cam.position, f = new T.Vector3(); this.cam.getWorldDirection(f); return { x: c.x, y: c.y, z: c.z, yaw: this.camYaw, clear: this.camOk, pull: this.camPull, look: this.look, dir: [f.x, f.y, f.z], flyer: this.city3.flyer() }; }
  /** for the checks only (slow, never per frame): the drawn meshes, not the engine's shapes, between the hero's head and the
   *  camera, and whether the camera's own spot is inside one (a ray from it upward that hits a back face first) */
  camProbe() {
    const h = this.heroes[this.shown].root.position, c = this.cam.position, skip = new Set<T.Object3D>([this.heroes.dora.root, this.heroes.enzo.root]);
    for (const o of this.drones.values()) skip.add(o.root);
    const meshes: T.Object3D[] = []; this.scene.traverseVisible((o) => { const m = o as T.Mesh; if (!m.isMesh || (m as unknown as T.Sprite).isSprite) return; for (let p: T.Object3D | null = o; p; p = p.parent) if (skip.has(p)) return; const mat = m.material as T.Material; if (mat.transparent || mat.side === T.BackSide || mat.alphaTest > 0) return; meshes.push(o); });
    const rc = new T.Raycaster(), from = new T.Vector3(h.x, h.y + 0.4, h.z), dir = new T.Vector3().subVectors(c, from), L = dir.length(); dir.normalize(); rc.set(from, dir); rc.far = L;
    const block = rc.intersectObjects(meshes, false)[0];
    rc.set(c.clone(), new T.Vector3(0, 1, 0)); rc.far = 400; const upHit = rc.intersectObjects(meshes, false)[0];
    const name = (o?: T.Object3D) => { const n: string[] = []; for (let p = o ?? null; p && n.length < 3; p = p.parent) if (p.name) n.push(p.name); return n.join('<'); };
    const inside = !!upHit && !!upHit.face && upHit.face.normal.clone().transformDirection(upHit.object.matrixWorld).y > 0.2;
    return { n: meshes.length, hit: block ? [+block.point.x.toFixed(1), +block.point.y.toFixed(1), +block.point.z.toFixed(1)] : null, blocked: !!block, at: block ? +block.distance.toFixed(2) : null, what: name(block?.object), inside, insideOf: inside ? name(upHit!.object) : '', pull: this.camPull };
  }
  // the camera's check against the drawn city: the solid, opaque meshes (the near level of each landmark), found once
  private camMeshes: { m: T.Mesh; c: T.Vector3; r: number }[] | null = null; private camRc = new T.Raycaster(); private camHits: T.Intersection[] = [];
  private camList() {
    if (this.camMeshes) return this.camMeshes;
    const skip = new Set<T.Object3D>([this.heroes.dora.root, this.heroes.enzo.root, this.mech.root]), far = new Set<T.Object3D>(), out: { m: T.Mesh; c: T.Vector3; r: number }[] = [];
    this.scene.traverse((o) => { const l = o as T.LOD; if (l.isLOD) for (const v of l.levels.slice(1)) far.add(v.object); });
    this.scene.traverse((o) => {
      const m = o as T.Mesh; if (!m.isMesh || (o as unknown as T.InstancedMesh).isInstancedMesh || (o as unknown as T.Sprite).isSprite) return;
      for (let p: T.Object3D | null = o; p; p = p.parent) if (skip.has(p) || far.has(p)) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material]; if (mats.some((q) => q.transparent || q.side === T.BackSide || q.alphaTest > 0)) return; // see-through cut-outs (the Supertree lattice, leaf cards) are not walls
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const bs = m.geometry.boundingSphere!; if (bs.radius > 300) return; // the sky, the ground, the sea
      out.push({ m, c: bs.center.clone(), r: bs.radius });
    });
    return (this.camMeshes = out);
  }
  /** how far along the segment from (x, y, z) by (dx, dy, dz) the first drawn surface is (0..1; 1 when the way is clear) */
  private meshRay(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const L = Math.hypot(dx, dy, dz); if (L < 1e-3 || !this.heroes) return 1; const mx = x + dx / 2, my = y + dy / 2, mz = z + dz / 2, near: T.Mesh[] = [], w = this.camW;
    for (const q of this.camList()) {
      const e = q.m.matrixWorld.elements, sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
      w.copy(q.c).applyMatrix4(q.m.matrixWorld); if (Math.hypot(w.x - mx, w.y - my, w.z - mz) > q.r * sc + L / 2 + 0.5) continue;
      let vis = true; for (let p: T.Object3D | null = q.m; p && vis; p = p.parent) if (!p.visible && !(p.parent as T.LOD | null)?.isLOD) vis = false;
      if (vis) near.push(q.m);
    }
    near.push(...(this.city3.crownSolids() as T.Mesh[])); // the instanced Supertree crowns, solid
    if (!near.length) return 1;
    this.camRc.set(w.set(x, y, z), this.camD.set(dx / L, dy / L, dz / L)); this.camRc.far = L; this.camHits.length = 0;
    const hit = this.camRc.intersectObjects(near, false, this.camHits)[0]; return hit ? hit.distance / L : 1;
  }
  private camW = new T.Vector3(); private camD = new T.Vector3();
  /** what the last frame cost the GPU: draw calls and triangles (every pass, the outline's included) */
  info() { const r = this.r.info.render as unknown as { drawCalls: number; calls: number; triangles: number }; return { calls: r.drawCalls || r.calls, triangles: r.triangles, geometries: this.r.info.memory.geometries, textures: this.r.info.memory.textures }; }

  private play(f: Fig | Bot, name: string, once = 0, fade = 0.12) {
    if (f.cur === name) return; const a = f.actions.get(name); if (!a) throw new Error(`clip ${name} missing`); const o = f.actions.get(f.cur);
    a.reset(); if (once) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = a.getClip().duration / (once / TPS); } else { a.setLoop(T.LoopRepeat, Infinity); a.timeScale = 1; }
    a.play(); if (o) a.crossFadeFrom(o, fade, false); f.cur = name;
  }

  private async load() {
    this.city3 = new City(this.scene, this.loader, (m, c, r, x) => this.toon(m, c, r, x), this.tex);
    const [d, e, dr, me, cd, ce, nd, ne, ...suit] = await Promise.all(['dora-v2', 'enzo-v2', 'drone', 'mech', 'suit/clips-dora', 'suit/clips-enzo', 'night/clips-dora', 'night/clips-enzo', ...SLOTS.map((x) => `suit/${x.file.replace('.glb', '')}`)].map((n) => this.loader.loadAsync(art(`${n}.glb`))));
    await this.city3.load();
    this.heroes = { dora: this.fig(d, 0xf0e4d4, 'panel-dora.webp', 0xff9a3a, 'dora', suit, cd, nd), enzo: this.fig(e, 0xc8c8d0, 'panel-enzo.webp', 0x9be84a, 'enzo', suit, ce, ne) }; this.heroes.enzo.root.visible = false; this.droneG = dr;
    this.mech = this.bot(me, 1.02); this.mech.root.visible = false;
    let cab: T.Object3D | null = null; this.mech.root.traverse((o) => { if (o.name === 'cab' && (o as T.Bone).isBone) cab = o; });
    // the cab's shutter (down while it is shut and blasts bounce off) and the glow when it is open
    this.shutter = new T.Mesh(this.boxGeo(8.6, 5.6, 0.5, 3), this.toon(this.t('steel.webp'), 0xc8d0d8, 0.2)); this.cabGlow = this.sprite('fx-blast.webp', 12, 0xfff4a0, true);
    this.mech.root.add(this.shutter, this.cabGlow); this.shutter.position.set(0, 27, 4); this.cabGlow.position.set(0, 27, 4.5); this.mech.root.updateMatrixWorld(true); if (cab) { (cab as T.Object3D).attach(this.shutter); (cab as T.Object3D).attach(this.cabGlow); }
    this.city(); this.marks(); this.suitFxInit();
  }

  /** the cap over the sky cylinder: the sky's top edge, stretched */
  private capTex(n: string) { const c = this.tex.load(art(n)); c.colorSpace = T.SRGBColorSpace; c.wrapS = T.MirroredRepeatWrapping; c.repeat.set(4, 0.01); c.offset.set(0, 0.985); return c; }
  /** day, golden hour or dusk: the painted sky, the fog, the sun's colour and angle */
  setSky(k: Sky) {
    if (k === this.sky) return; this.sky = k; const q = SKIES[k];
    this.skyM.map = this.mirror(this.t(q.map, 4, 1)); this.skyM.needsUpdate = true; this.capM.map = this.capTex(q.map); this.capM.needsUpdate = true;
    (this.scene.background as T.Color).setHex(q.bg); (this.scene.fog as T.Fog).color.setHex(q.fog); this.sun.color.setHex(q.sun); this.sun.intensity = q.sunI; this.hemi.intensity = q.hemi; this.hemi.color.setHex(q.hemiC);
    void this.night.setNight(k === 'night'); this.waterM.color.setHex(k === 'night' ? 0x5a6cb0 : 0xd8f4ff);
  }
  /** the night show as drawn, for the checks: bursts in the air, the hoops showing, whether the photo holds the camera */
  nightInfo() { return { on: this.night.on, photo: this.photo > 0, ...this.night.stats() }; }
  skyNow() { return this.sky; }
  /** the city: the sky, the ground and the sea, the bay's water, the district models, and the stalls and the site */
  private city() {
    const S = this.scene;
    // the painted sky round a cylinder: mirrored an even number of times, so its two ends meet without a seam
    this.skyM = new T.MeshBasicNodeMaterial({ map: this.mirror(this.t('sky.webp', 4, 1)), side: T.BackSide, fog: false });
    const sky = this.skyMesh = new T.Mesh(new T.CylinderGeometry(1000, 1000, 560, 48, 1, true), this.skyM); sky.position.y = 170; S.add(sky);
    // and a cone over the top in the colour of its top edge, so looking up never shows the cylinder's rim
    this.capM = new T.MeshBasicNodeMaterial({ map: this.capTex('sky.webp'), side: T.BackSide, fog: false });
    const cap = this.capMesh = new T.Mesh(new T.CylinderGeometry(0, 1000, 420, 48, 1, true), this.capM); cap.position.y = 450 + 210; S.add(cap);
    // the land: LAND's polygons (the mainland with its south coast, Sentosa and two islets), each triangulated once, in the
    // grass tile (one repeat every 10 m); the sea runs under it to the horizon
    const landG = DRAWN_LAND.map((pts) => {
      const faces = T.ShapeUtils.triangulateShape(pts.map(([x, z]) => new T.Vector2(x, z)), []), pos: number[] = [], uv: number[] = [];
      for (const [x, z] of pts) { pos.push(x, 0, z); uv.push(x / 10, -z / 10); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      // faces up: turn any triangle wound the other way
      g.setIndex(faces.flatMap(([a, b, c]) => { const [ax, az] = pts[a], [bx, bz] = pts[b], [cx, cz] = pts[c]; return (bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0 ? [a, b, c] : [a, c, b]; }));
      g.computeVertexNormals(); return g;
    });
    this.add(mergeGeometries(landG), this.toon(this.t('grass.webp', 1), 0x9db88c, 0), 0, -0.06, 0, true);
    // paved where the city is: round the bay and the CBD, along the river, Chinatown's streets, the Flyer and the Sports Hub
    const paved = ([[-180, 118, -115, 120], [-350, -60, -185, -40], [-350, -178, -50, 185], [55, 135, -150, -105], [205, 318, -270, -125]] as const).map(([x0, x1, z0, z1]) => {
      const g = new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2), uv = g.attributes.uv as T.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 8, uv.getY(i) * (z1 - z0) / 8); return g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    });
    this.add(mergeGeometries(paved), this.toon(this.t('plaza.webp'), 0xd8d8cc, 0), 0, -0.045, 0, true);
    // the bay and the river ripple: the painted water with a scrolling normal map, so the toon light shows moving bands
    const ripple = this.t('water-normal.webp', 24); ripple.colorSpace = T.NoColorSpace;
    const water = new T.MeshStandardNodeMaterial({ map: this.t('water-bay.webp', 24), normalMap: ripple, normalScale: new T.Vector2(0.6, 0.6), roughness: 0.25, metalness: 0.1, color: 0xd8f4ff });
    // every open-water sheet (the sea, the bay, the channel) shares one material and world-space UVs (one ripple tile every
    // 7.5 m wherever it is), so there is no seam where one sheet meets the next
    const worldUV = (g: T.BufferGeometry, x0 = 0, z0 = 0) => { const pos = g.attributes.position as T.BufferAttribute, uv = g.attributes.uv as T.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + x0) / SEA_UV, -(pos.getZ(i) + z0) / SEA_UV); return g; };
    // the sea: one sheet, 14 ripple periods across, that follows the camera a whole period at a time (so the ripple never jumps)
    this.sea = this.add(worldUV(new T.PlaneGeometry(SEA_UV * 14, SEA_UV * 14).rotateX(-PI / 2)), water, 0, -0.2, 0); this.waterM = water;
    // beyond the flyable world, along its haze edges (set back past the soft edge's stop, so a hero never reaches one): two
    // rows of far towers, so the horizon is a city (lib/skyline-scene.ts, farRing)
    const far = [this.toon(this.t('glass-a.webp'), 0x8fb0d8, 0.2), this.toon(this.t('glass-b.webp'), 0xdcc0a0, 0.2), this.toon(this.t('glass-c.webp'), 0x8ccab0, 0.2), this.toon(this.t('hdb.webp'), 0xf4d8bc, 0.1)];
    this.far = far; this.farRing(REGION);
    const farN = ['glass-a', 'glass-b', 'glass-c', 'hdb'];
    this.night = new NightScene(S, () => [...this.city3.materials(), ...this.far.map((m, i) => ({ m, name: farN[i] }))]);
    this.add(worldUV(new T.CircleGeometry(1, 96).rotateX(-PI / 2).scale(BAY.rx, 1, BAY.rz)), water, 0, 0.02, 0, true);
    this.add(worldUV(new T.PlaneGeometry(70, 160).rotateX(-PI / 2), 80, 120), water, 80, 0.015, 120, true);
    // Makansutra Gluttons Bay
    const G = GLUTTONS; this.add(this.boxGeo(G.x1 - G.x0, G.h, G.z1 - G.z0, 4), this.toon(this.t('roof.webp'), 0xfff0dc, 0.1), (G.x0 + G.x1) / 2, G.h / 2, (G.z0 + G.z1) / 2);
    const front = this.add(new T.PlaneGeometry(G.x1 - G.x0, (G.x1 - G.x0) / 3), new T.MeshBasicNodeMaterial({ map: this.t('hawker.webp', 0) }), (G.x0 + G.x1) / 2, (G.x1 - G.x0) / 6, G.z1 + 0.06); void front;
    // Gardens by the Bay's lawns under the Supertrees
    this.add(new T.CircleGeometry(60, 40).rotateX(-PI / 2), this.toon(this.t('grass.webp', 12), 0xa8d890, 0), 158, 0.03, 50, true);
    this.add(new T.PlaneGeometry(170, 120).rotateX(-PI / 2), this.toon(this.t('grass.webp', 20, 14), 0xa8d890, 0), 205, 0.025, 55, true);
    // the river, the basin and the roads, then the district models
    this.city3.water(ripple, this.t('water-bay.webp', 1), this.t('water-bay.webp', 6));
    // the Marina South site: the site office and the tower crane the worker hangs from
    this.add(this.boxGeo(SITE.x1 - SITE.x0, SITE.h, SITE.z1 - SITE.z0, 3), this.toon(this.t('panel.webp'), 0xffffff, 0.1), (SITE.x0 + SITE.x1) / 2, SITE.h / 2, (SITE.z0 + SITE.z1) / 2);
    const lat = this.toon(this.t('lattice.webp', 1, 12), 0xffffff, 0.2, { alphaTest: 0.4, side: T.DoubleSide }), jibL = CRANE.z - CRANE.tip[2] + 14;
    this.add(new T.BoxGeometry(3, CRANE.h, 3), lat, CRANE.x, CRANE.h / 2, CRANE.z);
    const jibM = this.toon(this.t('lattice.webp', 14, 1), 0xffffff, 0.2, { alphaTest: 0.4, side: T.DoubleSide }); const jib = this.add(new T.BoxGeometry(2.2, 2.2, jibL), jibM, CRANE.x, CRANE.h + 1, (CRANE.tip[2] + CRANE.z + 12) / 2); void jib;
    this.add(new T.BoxGeometry(4, 3, 4), this.toon(this.t('hazard.webp'), 0xffffff, 0.1), CRANE.x, CRANE.h + 3, CRANE.z);
    this.hookLine = this.add(new T.CylinderGeometry(0.06, 0.06, 1, 6), this.toon(null, 0x222222, 0), CRANE.tip[0], 0, CRANE.tip[2]);
  }
  /** the far towers: two rows along every stretch of the region's edge that looks out over land (the haze: the north, the west
   *  and the heartland north of East Coast; never the sea), set back past the soft edge's stop so a hero never reaches one.
   *  Four facades in four tints (blue glass, warm stone, green glass, HDB slabs), heights from 25 to 150 m, and shapes: plain
   *  blocks, stepped towers, slim towers with a mast, long slab blocks and twin towers. Merged per facade: four draw calls.
   *  Rebuilt when the region changes (a chapter adds its own district), so none stands inside where a hero may fly */
  private farRing(R: Bounds[]) {
    const key = JSON.stringify(R); if (key === this.farKey) return; this.farKey = key;
    for (const m of this.farMeshes) { this.scene.remove(m); m.geometry.dispose(); } this.farMeshes = [];
    const fg: T.BufferGeometry[][] = [[], [], [], []], box = (w: number, h: number, d: number, x: number, y0: number, z: number) => this.boxGeo(w, h, d, 16).translate(x, y0 + h / 2, z);
    const rf = rng(4242), tower = (x: number, z: number, row: number) => {
      const shape = Math.floor(rf() * 6), m = shape === 4 ? 3 : Math.floor(rf() * 3), w = 14 + rf() * 12, d = 14 + rf() * 10, h = (row ? 50 : 25) + rf() * (row ? 100 : 70), G = fg[m];
      if (shape === 4) { G.push(box(w * 2.4, 22 + rf() * 20, 12, x, 0, z)); return; } // a long slab of flats
      if (shape === 1) { let y = 0, ww = w, dd = d; for (const f of [0.5, 0.3, 0.2]) { G.push(box(ww, h * f, dd, x, y, z)); y += h * f; ww *= 0.75; dd *= 0.75; } return; } // stepped
      if (shape === 2) { G.push(box(w * 0.7, h * 1.15, d * 0.7, x, 0, z), box(1.2, 18, 1.2, x, h * 1.15, z)); return; } // slim, with a mast
      if (shape === 3) { for (const sx of [-1, 1]) G.push(box(w * 0.6, h, d * 0.6, x + sx * w * 0.45, 0, z)); return; } // twins
      G.push(box(w, h, d, x, 0, z));
    };
    const STEP = 24;
    for (const b of R) for (const [ax, az, bx, bz, nx, nz] of [[b.x0, b.z0, b.x1, b.z0, 0, -1], [b.x0, b.z1, b.x1, b.z1, 0, 1], [b.x0, b.z0, b.x0, b.z1, -1, 0], [b.x1, b.z0, b.x1, b.z1, 1, 0]]) {
      const L = Math.hypot(bx - ax, bz - az);
      for (const row of [0, 1]) for (let u = row * STEP * 0.5 + 6; u < L; u += STEP) {
        const px = ax + ((bx - ax) * u) / L, pz = az + ((bz - az) * u) / L;
        // a stretch inside another rectangle is no edge; one looking out to sea gets none
        if (inRegion(px + nx * 2, pz + nz * 2, R) || !onDrawnLand(px + nx * 10, pz + nz * 10)) continue;
        const off = (row ? 120 : 45) + EDGE.stop + rf() * 40, side = (rf() - 0.5) * 10, x = px + nx * off + nz * side, z = pz + nz * off + nx * side;
        if (!onDrawnLand(x, z) || edgeOf(x, z, R).d < EDGE.back + 25) continue;
        tower(x, z, row);
      }
    }
    fg.forEach((gs, i) => { if (gs.length) this.farMeshes.push(this.add(mergeGeometries(gs), this.far[i], 0, 0, 0)); for (const q of gs) q.dispose(); });
  }
  /** a `shell` (Jewel's glass doughnut, or a chapter's dome), drawn as the engine has it: the upper half of an ellipsoid in
   *  the Gardens' dome glass, open at its oculus (within `hole` of the top's middle) and at its door, with a steel rim round
   *  the oculus and a frame round the door. Only for a shell no loaded model draws */
  private shellMesh(s: Extract<Shape, { k: 'shell' }>) {
    const g = new T.Group(), NU = 96, NV = 28, pos: number[] = [], uv: number[] = [], circ = PI * (s.rx + s.rz);
    const P = (i: number, j: number): [number, number, number] => { const ph = (i / NU) * PI * 2, th = (j / NV) * (PI / 2); return [Math.sin(th) * Math.sin(ph) * s.rx, Math.cos(th) * s.ry, Math.sin(th) * Math.cos(ph) * s.rz]; };
    const open = (x: number, y: number, z: number) => {
      if (Math.hypot(x, z) < s.hole && y > s.ry * 0.5) return true;
      const d = s.door; if (!d) return false; const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw); return x * fx + z * fz > 0 && Math.abs(x * fz - z * fx) < d.w / 2 && y < d.h;
    };
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], uvq = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [((a / NU) * circ) / 8, ((b / NV) * (PI / 2) * s.ry) / 8]);
      for (const tri of [[0, 1, 2], [0, 2, 3]]) {
        const c = [0, 1, 2].map((k) => (q[tri[0]][k] + q[tri[1]][k] + q[tri[2]][k]) / 3); if (open(c[0], c[1], c[2])) continue;
        for (const k of tri) { pos.push(...q[k]); uv.push(uvq[k][0], uvq[k][1]); }
      }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    if (!this.shellM.length) this.shellM = [this.toon(this.t('dome-glass.webp', 1), 0xd8f0ff, 0.45, { transparent: true, opacity: 0.55, depthWrite: false, side: T.DoubleSide }), this.toon(this.t('steel.webp'), 0xc8d0d8, 0.2)];
    const [glass, steel] = this.shellM, dome = new T.Mesh(geo, glass); dome.renderOrder = 1; g.add(dome);
    const R = (s.rx + s.rz) / 2, rimY = s.ry * Math.sqrt(Math.max(0, 1 - (s.hole / R) ** 2)), tube = Math.max(0.3, s.t / 2);
    if (s.hole > 0) { const rim = new T.Mesh(new T.TorusGeometry(s.hole, tube, 8, 64).rotateX(PI / 2), steel); rim.position.y = rimY; g.add(rim); }
    if (s.door) {
      const { yaw, w, h } = s.door, fx = Math.sin(yaw), fz = Math.cos(yaw), rd = 1 / Math.hypot(fx / s.rx, fz / s.rz), along = Math.sqrt(Math.max(0, rd * rd - (w / 2) ** 2)) * Math.sqrt(Math.max(0, 1 - (h / 2 / s.ry) ** 2));
      for (const sd of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(0.8, h, 0.8), steel); post.position.set(fx * along + fz * sd * (w / 2 + 0.4), h / 2, fz * along - fx * sd * (w / 2 + 0.4)); g.add(post); }
      const lintel = new T.Mesh(new T.BoxGeometry(w + 1.6, 0.8, 0.8), steel); lintel.position.set(fx * along, h + 0.4, fz * along); lintel.rotation.y = yaw; g.add(lintel);
    }
    g.position.set(s.x, 0, s.z); this.scene.add(g); return g;
  }
  /** an MRT station's entrance canopy (lib/skyline-mrt.ts): a glass kiosk under a white roof with its line's colour round the
   *  edge, the landing pad on top (y 4, as its solid), and its name on a sign above, always turned to the camera */
  private canopy(st: { name: string; line: string; x: number; y: number; z: number; r: number }) {
    const g = new T.Group(), c = LINE_C[st.line] ?? 0x5a6a78; g.position.set(st.x, 0, st.z);
    const kiosk = new T.Mesh(this.boxGeo(7.4, st.y - 0.6, 7.4, 4), this.toon(this.t('glass-d.webp'), 0xd8ecf4, 0.3)); kiosk.position.y = (st.y - 0.6) / 2;
    const roof = new T.Mesh(this.boxGeo(8.6, 0.6, 8.6, 4), this.toon(null, 0xf2f4f2, 0.15)); roof.position.y = st.y - 0.3;
    const band = new T.Mesh(new T.BoxGeometry(8.75, 0.32, 8.75), this.toon(null, c, 0.15)); band.position.y = st.y - 0.32;
    const pad = new T.Mesh(new T.CircleGeometry(st.r, 40).rotateX(-PI / 2), this.toon(this.t('pad.webp', 0), 0xffffff, 0.2, { transparent: true })); pad.position.y = st.y + 0.06;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d')!;
    x.fillStyle = `#${c.toString(16).padStart(6, '0')}`; x.beginPath(); x.roundRect(4, 4, 504, 120, 22); x.fill(); x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke();
    x.fillStyle = '#ffffff'; x.font = 'bold 54px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(st.name.replace(/ station$/, ''), 256, 66, 470);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    const sign = new T.Sprite(new T.SpriteNodeMaterial({ map: tex, transparent: true })); sign.scale.set(8, 2, 1); sign.position.y = st.y + 4.5; sign.name = 'sign';
    g.add(kiosk, roof, band, pad, sign); this.scene.add(g); return g;
  }
  /** the station canopies, the shells and any pad nothing else draws (a chapter's own, or a not-ready district's), for the
   *  game in play; the pads a chapter moves are followed */
  private drawWorld(g: SkylineGame, t: number) {
    const pads = g.pads, ids = new Set(pads.map((p) => p.id)), goal = g.goal();
    // the sign is for finding the station from the air: it hides once the camera is close (on the pad it would fill the view)
    const cp = this.cam.position;
    for (const st of ALL_STATIONS) {
      let o = this.stations.get(st.id); const on = ids.has(st.id); if (on && !o) { o = this.canopy(st); this.stations.set(st.id, o); } if (!o) continue;
      o.visible = on; o.getObjectByName('sign')!.visible = Math.hypot(cp.x - st.x, cp.z - st.z) > 18;
    }
    for (const p of pads) {
      if (this.padGlow.has(p.id) || this.stations.has(p.id)) continue;
      let o = this.morePads.get(p.id);
      if (!o) { o = this.add(new T.CircleGeometry(p.r, 40).rotateX(-PI / 2), this.toon(this.t('pad.webp', 0), 0xffffff, 0.2, { transparent: true }), 0, 0, 0, true); this.morePads.set(p.id, o); }
      o.position.set(p.x, p.y + 0.06, p.z);
    }
    for (const [id, o] of this.morePads) o.visible = ids.has(id);
    // the goal's glow on a station or one of these pads (the story's own are lit in render)
    const gp: Pad | undefined = goal.kind === 'pad' ? pads.find((p) => !this.padGlow.has(p.id) && Math.abs(goal.x - p.x) < 0.1 && Math.abs(goal.z - p.z) < 0.1) : undefined;
    this.moreGlow.visible = !!gp; if (gp) { this.moreGlow.position.set(gp.x, gp.y + 3.5, gp.z); this.moreGlow.scale.set(gp.r + 0.6, 1 + Math.sin(t * 5) * 0.15, gp.r + 0.6); }
    // the shells in play, looked for every 20 frames (and at once in a new game)
    if (g !== this.shellGame || ++this.shellsAt % 20 === 0) {
      this.shellGame = g; const on = new Set<Shape>();
      for (const s of g.solids) if (s.k === 'shell' && !this.city3.modelled.has(s)) { on.add(s); if (!this.shells.has(s)) this.shells.set(s, this.shellMesh(s)); }
      for (const [s, o] of this.shells) o.visible = on.has(s);
    }
  }
  /** a chapter (lib/skyline-story.ts): its drawer (lib/skyline-story-scene.ts) is made when the chapter starts, once its own
   *  district (if not ready) and Kaki's models have loaded; framed every frame; and disposed when another game starts (a new
   *  chapter, a stage started over from the card, Free Flight or the title) */
  private drawChapter(g: SkylineGame, dt: number) {
    const ch = chapterOf(g);
    if (this.chapter && this.chapter.g !== ch) {
      const c = this.chapter; this.chapter = null;
      try { c.draw?.dispose(); } finally { this.scene.remove(c.root); this.city3.extra([]); this.farRing(REGION); }
    }
    if (ch && !this.chapter) {
      const root = new T.Group(); root.name = `chapter-${ch.chapter.id}`; this.scene.add(root); const c = this.chapter = { g: ch, draw: null as ChapterDraw | null, root };
      const own = [ch.chapter.district, ...(ch.chapter.also ?? [])].filter((id: DistrictId) => !districtById(id).ready); this.city3.extra(own); this.farRing(ch.region);
      const d = drawerFor(ch.chapter.id);
      void Promise.all([this.city3.ensure(own), this.city3.kaki()]).then(() => { if (this.chapter === c && d) c.draw = d.create({ scene: this.scene, root, model: (n) => this.city3.model(n) }); });
    }
    if (ch && this.chapter?.draw) this.chapter.draw.frame(ch, dt);
  }
  /** for the checks: the cells drawn, the far towers, the fog, the sea's and sky's place, the shells, stations and the chapter's drawer */
  world() {
    const f = this.scene.fog as T.Fog;
    return { cells: this.city3.cells(), far: this.farMeshes.length, farTris: this.farMeshes.reduce((a, m) => a + (m.geometry.index?.count ?? 0) / 3, 0), fog: [f.near, f.far], haze: this.haze,
      sea: [this.sea.position.x, this.sea.position.z], sky: [this.skyMesh.position.x, this.skyMesh.position.z], shells: [...this.shells.values()].filter((o) => o.visible).length,
      stations: [...this.stations].filter(([, o]) => o.visible).map(([id]) => id), drawer: this.chapter ? { id: this.chapter.g.chapter.id, made: !!this.chapter.draw } : null };
  }
  /** the things that change with the stages: rings, pads, the beacon, the worker, the red warnings, the beam */
  private marks() {
    const S = this.scene, ringM = new T.MeshBasicNodeMaterial({ map: this.t('ring.webp', 0), transparent: true, side: T.DoubleSide, depthWrite: false, fog: false });
    this.freeMarks(ringM);
    RINGS.forEach(([x, y, z], i) => {
      const prev = i ? RINGS[i - 1] : [padById('merlion').x, 3, padById('merlion').z], m = new T.Mesh(new T.PlaneGeometry(1, 1), ringM.clone()); m.position.set(x, y, z);
      m.rotation.y = Math.atan2(x - prev[0], z - prev[2]); m.scale.setScalar(16); S.add(m); this.rings.push(m);
    });
    const padM = this.toon(this.t('pad.webp', 0), 0xffffff, 0.2, { transparent: true });
    for (const p of [...PADS, ...ROOF_PADS]) {
      if (PADS.includes(p)) this.add(new T.CircleGeometry(p.r, 40).rotateX(-PI / 2), padM, p.x, p.y + 0.06, p.z, true);
      const g = this.add(new T.CylinderGeometry(p.r + 0.6, p.r + 0.6, 7, 40, 1, true), new T.MeshBasicNodeMaterial({ color: 0x5ff0e0, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }), p.x, p.y + 3.5, p.z); g.visible = false; this.padGlow.set(p.id, g);
    }
    // the beacon that starts the next stage: a tall column of light with a spinning ring
    this.moreGlow = this.add(new T.CylinderGeometry(1, 1, 7, 40, 1, true), new T.MeshBasicNodeMaterial({ color: 0x5ff0e0, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }), 0, 0, 0); this.moreGlow.visible = false;
    this.beacon = new T.Group(); const col = new T.Mesh(new T.CylinderGeometry(4, 4, 200, 24, 1, true), new T.MeshBasicNodeMaterial({ color: 0xffd040, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    const halo = new T.Mesh(new T.TorusGeometry(5.5, 0.45, 10, 48), new T.MeshBasicNodeMaterial({ color: 0xffc83a, fog: false })); this.beacon.add(col, halo); halo.name = 'halo'; S.add(this.beacon);
    this.worker = this.sprite('worker-fall.webp', 3.2); S.add(this.worker); this.held = this.sprite('worker-held.webp', 1.7); S.add(this.held);
    // the crane-mech's warnings: a red column where the fist will land, a red band at the height the boom will sweep
    this.slam = new T.Group(); const red = (op: number) => new T.MeshBasicNodeMaterial({ color: 0xff2a1a, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false, fog: false });
    const pillar = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 40, 1, true), red(0.3)); pillar.name = 'pillar'; const disc = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ map: this.t('fx-warn.webp', 0), transparent: true, depthWrite: false })); disc.name = 'disc'; disc.position.y = 0.12;
    (pillar.material as T.MeshBasicNodeMaterial).side = T.FrontSide;
    const hoopM = new T.MeshBasicNodeMaterial({ color: 0xff3020, transparent: true, opacity: 0.9, fog: false });
    for (let k = 0; k < 16; k++) { const hp = new T.Mesh(new T.TorusGeometry(1, 0.025, 6, 48).rotateX(PI / 2), hoopM); hp.name = 'hoop'; hp.position.y = 1 + k * 5; this.slam.add(hp); }
    this.slam.add(pillar, disc); this.slam.visible = false; S.add(this.slam);
    this.sweep = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 64, 1, true), red(0.32)); this.sweep.visible = false; S.add(this.sweep);
    // and bright hoops on the band's top and bottom edges, so its height reads from inside it as well as from outside
    for (let k = 0; k < 2; k++) { const e = new T.Mesh(new T.TorusGeometry(1, 0.012, 6, 96).rotateX(PI / 2), hoopM); e.visible = false; S.add(e); this.sweepEdges.push(e); }
    // the beam: two crossed strips, so it reads as a beam from straight behind as well as from the side
    const beamM = new T.MeshBasicNodeMaterial({ map: this.t('fx-beam.webp', 0), transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false });
    this.beam = new T.Group(); for (const r of [0, PI / 2]) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), beamM); m.rotation.x = r; this.beam.add(m); } this.beam.visible = false; S.add(this.beam);
    this.charge = this.sprite('fx-blast.webp', 1, 0xffffff, true); this.charge.material.depthTest = false; this.charge.renderOrder = 10; this.charge.visible = false; S.add(this.charge);
  }

  /** what the hero carries hangs at their right side and a little low, held out, so the chase camera sees it beside them */
  private carried(s: T.Sprite, h: SkylineGame['hero']) { const [fx, fz] = fwdOf(h.yaw); s.position.set(h.x - fz * 1.25 + fx * 0.2, h.y + BODY_Y - 0.55 + Math.sin(this.now * 3) * 0.05, h.z + fx * 1.25 + fz * 0.2); }
  /** a painted sprite at its own width-to-height, `h` metres tall */
  private art(n: string, h: number) { const s = this.sprite(`${n}.webp`, h); s.scale.set(h * (ASPECT[n] ?? 1), h, 1); return s; }
  /** Free Flight's things, built once and hidden in the story */
  private freeMarks(ringM: T.MeshBasicNodeMaterial) {
    const S = this.scene, padM = this.toon(this.t('pad.webp', 0), 0xffffff, 0.2, { transparent: true }), keep = (o: T.Object3D) => { o.visible = false; this.freeOnly.push(o); return o; };
    for (const p of ROOF_PADS) keep(this.add(new T.CircleGeometry(p.r, 40).rotateX(-PI / 2), padM, p.x, p.y + 0.06, p.z, true));
    // the CBD rooftop pads stand on a helideck (the engine's 1.2 m roof slab) on a mast down into the tower, so none floats
    // over the new towers' pointed crowns
    const deckM = this.toon(null, 0xd8dee2, 0.2), mastM = this.toon(null, 0x8a969c, 0.2);
    for (const p of ROOF_PADS.filter((q) => ['guoco', 'raffles', 'republic', 'uob', 'fullerton'].includes(q.id))) {
      keep(this.add(new T.CylinderGeometry(p.r + 0.4, p.r + 0.2, 1.2, 32), deckM, p.x, p.y - 0.6, p.z));
      keep(this.add(new T.CylinderGeometry(1.1, 1.6, 24, 12), mastM, p.x, p.y - 13.2, p.z));
    }
    // Satay by the Bay and Lau Pa Sat: stall rows the satay snatchers also raid (Maxwell and Clarke Quay are district models),
    // with the painted hawker board on the front
    for (const s of STALLS.filter((q) => q.build)) {
      keep(this.add(this.boxGeo(s.x1 - s.x0, s.h, s.z1 - s.z0, 4), this.toon(this.t('roof.webp'), 0xfff0dc, 0.1), (s.x0 + s.x1) / 2, s.h / 2, (s.z0 + s.z1) / 2));
      keep(this.add(new T.PlaneGeometry(s.x1 - s.x0, (s.x1 - s.x0) / 3), new T.MeshBasicNodeMaterial({ map: this.t('hawker.webp', 0) }), (s.x0 + s.x1) / 2, Math.min(s.h, (s.x1 - s.x0) / 6), s.z1 + 0.06));
    }
    // the ring courses: every hoop faces along the line from the one before (the start hoop faces the first)
    for (const c of COURSES) this.hoops.push(c.hoops.map(([x, y, z], i) => {
      const o = i ? c.hoops[i - 1] : [2 * x - c.hoops[1][0], y, 2 * z - c.hoops[1][2]], m = new T.Mesh(new T.PlaneGeometry(1, 1), ringM.clone()); m.position.set(x, y, z);
      m.rotation.y = Math.atan2(x - o[0], z - o[2]); m.visible = false; S.add(m); return m;
    }));
    for (const [x, y, z] of TOKENS) { const s = this.art('token', 2.2); s.position.set(x, y, z); s.visible = false; S.add(s); this.tokens.push(s); }
    for (const n of ['cat-stuck-a', 'cat-stuck-b', 'cat-held', 'kite-stuck-a', 'kite-stuck-b', 'kite-held', 'tourist-fall-a', 'tourist-fall-b', 'tourist-held', 'tourist-wave']) {
      const s = this.art(n, n.endsWith('held') ? 1.6 : n.startsWith('tourist-fall') ? 4 : 3); s.visible = false; S.add(s); this.items[n] = s;
    }
    this.kid = this.art('tourist-wave', 2.4); this.kid.visible = false; S.add(this.kid);
    // where an event is called: a gold hoop that pulses there for its first few seconds
    this.callMark = new T.Mesh(new T.TorusGeometry(2.4, 0.28, 10, 48), new T.MeshBasicNodeMaterial({ color: 0xffc83a, fog: false, transparent: true, depthWrite: false })); this.callMark.visible = false; S.add(this.callMark);
  }
  /** a painted figure that shows for a moment (the rescued cat, the tourist waving) and fades */
  private show(n: string, x: number, y: number, z: number, h: number, life = 2.5) { const s = this.art(n, h); s.position.set(x, y, z); this.scene.add(s); this.shows.push({ s, life }); }
  private drawFree(g: FreeFlight, t: number) {
    const h = g.hero, e = g.event, c = g.course;
    for (const o of this.freeOnly) o.visible = true;
    // hoops: before a run, each course's start hoop (the picked one brighter); during a run the next bright and the one after faint.
    // None while the night show is on (no course can start then), so its firework hoops are the only hoops in the sky
    this.hoops.forEach((hs, ci) => {
      const id = COURSES[ci].id;
      hs.forEach((m, i) => {
        const run = c && c.id === id, on = run ? i >= c.n && i <= c.n + 1 : !c && i === 0 && !(g as FreeFlight).showOn, mat = m.material as T.MeshBasicNodeMaterial; m.visible = !!on;
        if (!on) return; const next = run ? i === c.n : g.guide === id || !g.guide; mat.opacity = next ? 1 : 0.35; mat.color.setHex(run ? 0xffffff : 0xffe39a); m.scale.setScalar(next ? 13 + Math.sin(t * 4) * 0.6 : 11);
      });
    });
    this.tokens.forEach((s, i) => { const on = !g.save.tokens.includes(TOKEN_KEYS[i]) && Math.hypot(TOKENS[i][0] - h.x, TOKENS[i][2] - h.z) < 260; s.visible = on; if (on) { const w = Math.cos(t * 2.4 + i); s.scale.set(2.2 * ASPECT.token * Math.max(0.12, Math.abs(w)), 2.2, 1); s.position.y = TOKENS[i][1] + Math.sin(t * 1.8 + i) * 0.3; } });
    // the event's figure: stuck (two frames, struggling), falling (fast frames), held in the hero's arms, or in the water
    for (const s of Object.values(this.items)) s.visible = false; this.kid.visible = false; this.callMark.visible = false;
    if (!e) return;
    const [mx, my, mz] = e.kind === 'pack' || e.kind === 'runaway' ? [e.cx, e.cy, e.cz] : [e.hx, e.hy, e.hz];
    if (e.t < 240 && e.item !== 'held' && Math.hypot(mx - h.x, mz - h.z) > 14) { this.callMark.visible = true; this.callMark.position.set(mx, my, mz); this.callMark.lookAt(this.cam.position); this.callMark.scale.setScalar(1 + Math.sin(t * 6) * 0.08 + (240 - e.t) / 480); (this.callMark.material as T.MeshBasicNodeMaterial).opacity = Math.min(1, (240 - e.t) / 60); }
    if (e.kind === 'pack' || e.kind === 'runaway') return;
    const base = e.kind === 'fall' ? 'tourist' : e.kind, [fx, fz] = fwdOf(h.yaw);
    if (!this.items[`${base}-held`]) return; // the suit's calls (a storm, a lift, snatchers) have no painted item
    if (e.item === 'held') { const s = this.items[`${base}-held`]; s.visible = true; this.carried(s, h); void fx; void fz; }
    else if (e.item === 'splash') { const s = this.items['tourist-wave']; s.visible = true; s.position.set(e.x, e.y + 1, e.z); }
    else { const fast = e.item === 'fall', frame = Math.floor(t * (fast ? 8 : 2.5)) % 2 ? 'b' : 'a', s = this.items[`${base}-${e.kind === 'fall' ? 'fall' : 'stuck'}-${frame}`]; s.visible = true; s.position.set(e.x, e.y, e.z); s.material.rotation = fast ? Math.sin(t * 6) * 0.3 : Math.sin(t * 2) * 0.08; }
    if (e.kind === 'kite' && e.pad) { const p = g.padOf(e.pad); this.kid.visible = true; this.kid.position.set(p.x + 1.5, p.y + 1.2 + Math.abs(Math.sin(t * 5)) * 0.25, p.z); }
  }
  private puff(n: string, x: number, y: number, z: number, size: number, life: number, v = new T.Vector3(), grow = 1) {
    const s = this.sprite(n, size, 0xffffff, n !== 'fx-boom.webp' && n !== 'fx-dust.webp'); s.position.set(x, y, z); this.scene.add(s); this.fx.push({ s, life, max: life, v, grow });
  }
  event(e: Ev, g: SkylineGame) {
    const h = g.hero;
    if (e.k === 'burst') { this.night.burst(e.x, e.y, e.z, e.kind, e.size); return; }
    if (e.k === 'ring') { const [x, y, z] = e.at ?? RINGS[e.n - 1], turn = e.at ? h.yaw : this.rings[e.n - 1].rotation.y; for (let k = 0; k < 10; k++) this.puff('fx-spark.webp', x, y, z, 2, 0.7, new T.Vector3(Math.cos(k * 0.63) * 9, Math.sin(k * 0.63) * 9, 0).applyAxisAngle(new T.Vector3(0, 1, 0), turn)); }
    else if (e.k === 'hit') { if (e.kill) { this.puff('fx-boom.webp', e.x, e.y, e.z, e.boss ? 9 : 6, 0.7); this.shake = e.boss ? 0.5 : 0.2; } else { this.puff('fx-spark.webp', e.x, e.y, e.z, e.boss ? 6 : 4, 0.45); this.puff('fx-boom.webp', e.x, e.y, e.z, e.boss ? 3 : 2, 0.25); this.shake = Math.max(this.shake, 0.08); } }
    else if (e.k === 'armor') { if (e.x !== undefined) this.puff('fx-spark.webp', e.x, e.y!, e.z!, 2, 0.25); else this.puff('fx-spark.webp', BOSS.x, BOSS.cab, BOSS.z + 4, 3, 0.25); }
    else if (e.k === 'miss') { this.puff('fx-dust.webp', e.x, e.y, e.z, 2.2, 0.5, new T.Vector3(0, 0.6, 0), 1.6); this.puff('fx-spark.webp', e.x, e.y, e.z, 1, 0.2); }
    else if (e.k === 'deflect') this.puff('fx-spark.webp', e.x, e.y, e.z, 1.6, 0.2);
    else if (e.k === 'shellbreak') { this.puff('fx-shock.webp', e.x, e.y, e.z, 4, 0.45); for (let k = 0; k < 6; k++) this.puff('fx-spark.webp', e.x, e.y, e.z, 1, 0.5, new T.Vector3(Math.cos(k) * 5, 3, Math.sin(k) * 5)); }
    else if (e.k === 'crack') { this.puff('fx-boom.webp', e.x, e.y, e.z, 3, 0.5); for (let k = 0; k < 6; k++) this.puff('fx-spark.webp', e.x, e.y, e.z, 1, 0.5, new T.Vector3(Math.cos(k) * 5, 3, Math.sin(k) * 5)); }
    else if (e.k === 'stun') this.puff('fx-spark.webp', e.x, e.y + 0.6, e.z, 2.4, 0.4);
    else if (e.k === 'block' || e.k === 'bounce') { this.bubbleFlash = 0.3; this.puff('fx-spark.webp', h.x, h.y + BODY_Y, h.z, 2, 0.3); }
    else if (e.k === 'shield' && e.pop) for (let k = 0; k < 8; k++) this.puff('suit/fx-shield.webp', h.x, h.y + BODY_Y, h.z, 0.8, 0.4, new T.Vector3(Math.cos(k * 0.8) * 5, Math.sin(k * 1.3) * 3, Math.sin(k * 0.8) * 5));
    else if (e.k === 'rockets') { const F = this.heroes[this.shown]; for (const a of ANCHORS.pods) { const p = this.anchorAt(F, a); this.puff('fx-thrust.webp', p.x, p.y, p.z, 1.4, 0.35, new T.Vector3(0, 3, 0)); this.puff('fx-blast.webp', p.x, p.y, p.z, 1, 0.2); } }
    else if (e.k === 'dash') { if (this.dashFx) this.scene.remove(this.dashFx.g); const gq = this.strip(this.dashM); gq.visible = true; for (const c of gq.children) (c as T.Mesh).material = this.dashM; this.scene.add(gq); this.dashFx = { g: gq, from: new T.Vector3(h.x, h.y + BODY_Y, h.z), life: 0.5 }; this.fovKick = 1; const [bx, bz] = fwdOf(h.yaw); this.puff('fx-shock.webp', h.x - bx * 1.5, h.y + BODY_Y, h.z - bz * 1.5, 1.4, 0.25, new T.Vector3(), 3); }
    else if (e.k === 'reeled') this.puff('fx-spark.webp', h.x, h.y + BODY_Y, h.z, 2.2, 0.4);
    else if (e.k === 'splat') this.puff('fx-thrust.webp', h.x, h.y + BODY_Y + 0.3, h.z, 2, 0.6, new T.Vector3(0, -1, 0));
    else if (e.k === 'trained') for (let k = 0; k < 14; k++) this.puff('fx-spark.webp', h.x, h.y + 1.5, h.z, 1.6, 1, new T.Vector3(Math.cos(k * 0.45) * 6, 4 + (k % 3), Math.sin(k * 0.45) * 6));
    else if (e.k === 'hurt' || e.k === 'ko') { this.shake = 0.5; this.puff('fx-boom.webp', h.x, h.y + 1.2, h.z, 2.5, 0.4); }
    // touchdown: a ring of sandy dust rolling out over the pad and a bright ring flashing on it; take-off: the fan blast
    else if (e.k === 'land') { for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; this.puff('fx-dust.webp', h.x + Math.cos(a) * 0.9, h.y + 0.5, h.z + Math.sin(a) * 0.9, 2.4, 0.9, new T.Vector3(Math.cos(a) * 4.5, 0.8, Math.sin(a) * 4.5), 1.2); } this.puff('fx-shock.webp', h.x, h.y + 0.15, h.z, 2.2, 0.35, new T.Vector3(), 3); this.landFlash = 0.35; }
    else if (e.k === 'takeoff') for (let k = 0; k < 6; k++) this.puff('fx-thrust.webp', h.x, h.y + 0.2, h.z, 1.2, 0.5, new T.Vector3(Math.cos(k) * 4, 0.5, Math.sin(k) * 4));
    else if (e.k === 'deliver' && g.free) { const ev = (g as FreeFlight).event, n = ev?.kind === 'cat' ? 'cat-safe' : ev?.kind === 'fall' ? 'tourist-wave' : ''; const [fx, fz] = fwdOf(h.yaw); if (n) this.show(n, h.x + fx * 1.6, h.y + 1.3, h.z + fz * 1.6, 2.2); for (let k = 0; k < 12; k++) this.puff('fx-spark.webp', h.x, h.y + 1.5, h.z, 1.4, 0.9, new T.Vector3(Math.cos(k * 0.52) * 5, 4 + (k % 3), Math.sin(k * 0.52) * 5)); }
    else if (e.k === 'catch' || e.k === 'deliver' || e.k === 'clear') for (let k = 0; k < 12; k++) this.puff('fx-spark.webp', h.x, h.y + 1.5, h.z, 1.4, 0.9, new T.Vector3(Math.cos(k * 0.52) * 5, 4 + (k % 3), Math.sin(k * 0.52) * 5));
    else if (e.k === 'splash') { const w = g.free ? (g as FreeFlight).event : g.worker; if (w) this.puff('fx-thrust.webp', w.x, 1, w.z, 5, 0.7, new T.Vector3(0, 3, 0)); }
    else if (e.k === 'hoop' || e.k === 'course' || e.k === 'finish') { for (let k = 0; k < 10; k++) this.puff('fx-spark.webp', h.x, h.y + BODY_Y, h.z, 2, 0.7, new T.Vector3(Math.cos(k * 0.63) * 8, Math.sin(k * 0.63) * 8, 0).applyAxisAngle(new T.Vector3(0, 1, 0), h.yaw)); }
    else if (e.k === 'token' || e.k === 'roof') for (let k = 0; k < 8; k++) this.puff('fx-spark.webp', h.x, h.y + BODY_Y, h.z, 1.2, 0.6, new T.Vector3(Math.cos(k * 0.8) * 4, 3, Math.sin(k * 0.8) * 4));
    else if (e.k === 'strike' && e.a === 'slam') { this.shake = 0.6; const b = g.boss; if (b) for (let k = 0; k < 8; k++) this.puff('fx-thrust.webp', b.tx, 1, b.tz, 5, 0.8, new T.Vector3(Math.cos(k * 0.8) * 9, 6, Math.sin(k * 0.8) * 9)); }
    else if (e.k === 'phase') { this.shake = 0.6; this.slam.visible = false; this.sweep.visible = false; this.puff('fx-boom.webp', BOSS.x, BOSS.cab, BOSS.z, 12, 0.8); }
    else if (e.k === 'win') { this.shake = 0.8; for (let k = 0; k < 6; k++) this.puff('fx-boom.webp', BOSS.x + Math.cos(k) * 6, 10 + k * 4, BOSS.z + Math.sin(k) * 6, 10, 1 + k * 0.15); }
  }
  /** start a fresh stage: clear the leftovers */
  reset() { for (const f of this.fx) this.scene.remove(f.s); this.fx = []; for (const q of this.shows) this.scene.remove(q.s); this.shows = []; for (const o of this.freeOnly) o.visible = false; for (const hs of this.hoops) for (const m of hs) m.visible = false; for (const s of this.tokens) s.visible = false; for (const s of Object.values(this.items)) s.visible = false; this.kid.visible = this.callMark.visible = false; for (const [, d] of this.drones) this.scene.remove(d.root); this.drones.clear(); for (const [, s] of this.shots) this.scene.remove(s); this.shots.clear(); this.slam.visible = this.sweep.visible = false;
    for (const [, o] of this.rocketFx) this.scene.remove(o.head, o.trail); this.rocketFx.clear(); if (this.dashFx) { this.scene.remove(this.dashFx.g); this.dashFx = null; } this.tractor.visible = this.bubble.visible = this.crate.visible = false; for (const b of this.bolts) b.visible = false; }

  /** where a point is on screen (0..1), whether it is in front of the camera, and how far */
  /** whether a drone is drawn this frame (one right between the camera and the hero, or on top of the camera, is hidden) */
  droneShown(id: number) { return this.drones.get(id)?.root.visible ?? false; }
  screen(x: number, y: number, z: number): Mark {
    this.tmp.set(x, y, z).applyMatrix4(this.cam.matrixWorldInverse); const behind = this.tmp.z > 0, dist = this.tmp.length(); this.tmp.set(x, y, z).project(this.cam);
    let sx = (this.tmp.x + 1) / 2, sy = (1 - this.tmp.y) / 2; if (behind) { sx = 1 - sx; sy = 1 - sy; }
    return { x: sx, y: sy, on: !behind && sx > 0.04 && sx < 0.96 && sy > 0.06 && sy < 0.94, behind, dist };
  }
  heroMark(g: SkylineGame) { const h = g.hero; return this.screen(h.x, h.y + 2.6, h.z); }

  render(g: SkylineGame, dt: number) {
    this.unshop(); this.now += dt; const t = this.now, h = g.hero, inp = g.input, ch = chapterOf(g), one = !g.free && !ch; // `one`: chapter 1's own stages
    // the hero on show (Tab swaps them); the fan pack spins, its jets show how hard it is pushing
    if (g.who !== this.shown) { this.heroes[this.shown].root.visible = false; this.shown = g.who; this.heroes[g.who].root.visible = true; this.heroes[g.who].cur = ''; }
    const F = this.heroes[this.shown], pad = h.pad ? g.padOf(h.pad) : null; let pose = g.pose;
    if (pose === 'land' && pad && h.y > pad.y + 0.05) pose = 'down';
    if (g.carrying && (pose === 'fly' || pose === 'hover' || pose === 'boost' || pose === 'back' || pose === 'strafeL' || pose === 'strafeR' || pose === 'up' || pose === 'down')) pose = 'carry';
    this.play(F, HERO_CLIPS[pose], ONCE[pose] ?? 0); F.mixer.update(dt);
    const air = h.state !== 'stand' && h.state !== 'ko' && !(h.state === 'land' && pad && h.y <= pad.y + 0.05), moving = !!(inp.mx || inp.sx || inp.up || inp.down), boost = pose === 'boost';
    const tp = h.state === 'fly' || h.state === 'switch' ? (inp.mx > 0 ? (boost ? 0.55 : 0.3) : inp.mx < 0 ? -0.22 : 0) + (inp.down && !inp.up ? 0.1 : 0) : 0, tr = h.state === 'fly' || h.state === 'switch' ? inp.sx * 0.38 : 0;
    this.tilt.p = damp(this.tilt.p, tp, 7, dt); this.tilt.r = damp(this.tilt.r, tr, 7, dt); this.bobT += dt;
    const bob = air && !moving ? Math.sin(this.bobT * 2.4) * 0.09 : 0;
    F.root.position.set(h.x, h.y + BODY_Y + bob, h.z); F.root.rotation.set(this.tilt.p, h.yaw + PI, this.tilt.r, 'YXZ');
    for (const f of F.fans) f.rotation.y += dt * (air ? (boost ? 60 : 32) : 6);
    const jetC = g.free ? (g as FreeFlight).jetColor : 0xd8fbff;
    for (const j of F.jets) { j.visible = air; j.material.color.setHex(jetC); j.scale.setScalar(0.25 + (boost ? 0.3 : moving ? 0.14 : 0.05) + Math.sin(t * 40) * 0.03); }
    // the plumes: a longer streak in the jet colour, not added to the scene's light, so a gold or violet jet reads on a pale sky
    F.plumes.forEach((p, i) => { p.visible = air && g.free; p.material.color.setHex(jetC); p.material.opacity = 0.85; const k = boost ? 1 : moving ? 0.7 : 0.45; p.scale.set(0.34 * k + 0.1, 0.9 * k + Math.sin(t * 33) * 0.05, 1); p.position.y = F.jets[i].position.y - 0.08 - 0.3 * k; });
    // the worker on the crane hook, falling, or held in the hero's arms
    const w = one ? g.worker : null; this.worker.visible = !!w && w.state !== 'held' && w.state !== 'safe' && g.stage === 3; this.held.visible = !!w && w.state === 'held';
    if (w) { this.worker.position.set(w.x, w.y, w.z); this.worker.material.rotation = w.state === 'fall' ? Math.sin(t * 6) * 0.3 : Math.sin(t * 2) * 0.1; this.carried(this.held, h); }
    const hookTo = w && (w.state === 'hang' || w.state === 'splash') && g.stage === 3 ? w.y + 1.6 : CRANE.tip[1] - 5; this.hookLine.scale.y = CRANE.tip[1] - hookTo; this.hookLine.position.y = (CRANE.tip[1] + hookTo) / 2;
    // rings: the next one bright and turning, the one after faint, the rest hidden
    this.rings.forEach((m, i) => { const on = one && g.stage === 0 && g.active && i >= g.rings && i <= g.rings + 1; m.visible = on; (m.material as T.MeshBasicNodeMaterial).opacity = i === g.rings ? 1 : 0.35; m.scale.setScalar(i === g.rings ? 15 + Math.sin(t * 4) * 0.6 : 13); });
    // the goal pad glows
    const goal = g.goal(); for (const [id, m] of this.padGlow) { const p = g.padOf(id) ?? padById(id); m.visible = !!g.pads.find((q) => q.id === id) && goal.kind === 'pad' && Math.abs(goal.x - p.x) < 0.1 && Math.abs(goal.z - p.z) < 0.1; m.scale.y = 1 + Math.sin(t * 5) * 0.15; }
    this.beacon.visible = !g.free && !g.active && !g.won; if (this.beacon.visible) { const [bx, by, bz] = ch ? g.stageDef.beacon : STAGES[g.stage].beacon; this.beacon.position.set(bx, by, bz); const hl = this.beacon.getObjectByName('halo')!; hl.lookAt(this.cam.position); hl.scale.setScalar(1 + Math.sin(t * 3) * 0.08); }
    if (g.free) this.drawFree(g as FreeFlight, t);
    else if (ch) for (const o of this.freeOnly) o.visible = true; // a chapter flies over Free Flight's city: its rooftop pads and stall rows
    this.drawWorld(g, t); this.drawChapter(g, dt);
    for (const q of this.shows) { q.life -= dt; q.s.position.y += dt * 0.4; q.s.material.opacity = Math.min(1, q.life); }
    this.shows = this.shows.filter((q) => { if (q.life > 0) return true; this.scene.remove(q.s); return false; });
    this.drawDrones(g, dt); this.drawBoss(g, dt); this.drawShots(g, t); this.drawSuit(g, F, t, dt);
    for (const f of this.fx) { f.life -= dt; f.s.position.addScaledVector(f.v, dt); if (f.grow) f.s.scale.multiplyScalar(1 + f.grow * dt); (f.s.material as T.Material).opacity = Math.min(1, (f.life / f.max) * 2); }
    this.fx = this.fx.filter((f) => { if (f.life > 0) return true; this.scene.remove(f.s); return false; });
    // the camera: locked behind the hero, looking where the hero looks; pulled in if a building is in the way
    this.camYaw = h.yaw;
    const [fx, fz] = fwdOf(h.yaw), cx = h.x + BODY_Y * 0, cy = h.y + BODY_Y, cz = h.z; let want = CAM_BACK;
    // standing, the line starts a little higher: from the body's height its first point brushed the roof the hero stands on, which
    // pulled the camera right in and showed only the pad floor (a first-timer saw this after every landing)
    const lift = h.state === 'stand' ? 0.8 : 0;
    for (let k = 1; k <= 12; k++) { const d = (CAM_BACK * k) / 12; const px = cx - fx * d, py = cy + lift + (CAM_UP * k) / 12, pz = cz - fz * d; if (insideSolid(px, py, pz, 1.3, g.solids) || (g.boss && g.stage === 4 && py < BOSS.cab + 10 && Math.hypot(px - BOSS.x, pz - BOSS.z) < BOSS.r + 5)) { want = Math.max(2.2, d - 0.8); break; } }
    // the drawn city too: the engine's shapes are coarser than some models, and the camera sat inside the ArtScience lotus's
    // petals on the kite call there (and inside the Fullerton's wall on its ledge calls, where even the closest pull was too far)
    const cut = this.meshRay(cx, cy + lift, cz, -fx * CAM_BACK, CAM_UP, -fz * CAM_BACK); if (cut < 1) want = Math.min(want, Math.max(0, cut * CAM_BACK - 0.7));
    // in quickly and out slowly, but never a jump: a snap from 9 m to 4 m as a Supertree crossed the line jolted the view on the hoop courses
    this.camPull = damp(this.camPull, want, want < this.camPull ? 12 : 3, dt); const kk = this.camPull / CAM_BACK;
    this.shake = Math.max(0, this.shake - dt); const j = this.shake * 0.4;
    // looking down: holding C, or nearing a goal below (a pad, the falling worker, a drone such as the night show's hijackers
    // low over their barges, which otherwise hid under the hero), the camera rises a little and tips down so it shows
    const q = g.goal(), qf = Math.hypot(q.x - h.x, q.z - h.z), below = ((q.kind === 'pad' || q.kind === 'worker') && q.y < h.y - 2 && qf < 30) || (q.kind === 'drone' && q.y < h.y - 3 && qf < 26);
    this.look = damp(this.look, (g.input?.down && h.state !== 'stand') || below ? 1 : 0, 2.5, dt); // once down, C still held no longer tips the view into the pad floor
    const place = (pull: number, k: number) => this.cam.position.set(cx - fx * pull + Math.sin(t * 61) * j, Math.max(0.8, cy + CAM_UP * k + this.look * 3 * k + Math.cos(t * 53) * j), cz - fz * pull);
    place(this.camPull, kk); const inside = () => insideSolid(this.cam.position.x, this.cam.position.y, this.cam.position.z, 1.1, g.solids);
    // the line test can miss a dome's curve or the look-down rise: pull the final point in until it is in open air
    for (let pull = this.camPull; inside() && pull > 0.2; pull -= 0.4) { this.camPull = pull; place(pull, pull / CAM_BACK); }
    // and never inside a drawn wall: if the camera's own spot is at or through a surface, it comes in to just short of it
    { const P = this.cam.position, ox = P.x - cx, oy = P.y - cy - lift, oz = P.z - cz, L = Math.hypot(ox, oy, oz), c2 = L > 0.3 ? this.meshRay(cx, cy + lift, cz, ox, oy, oz) : 1;
      if (c2 < 1 && (1 - c2) * L < 0.8) { const k = Math.max(0, c2 - 0.7 / L); this.camPull *= k; this.cam.position.set(cx + ox * k, cy + lift + oy * k, cz + oz * k); } }
    this.camOk = !inside();
    this.cam.lookAt(cx + fx * 8, cy + 1.2 - this.look * 6, cz + fz * 8);
    // the night show's photo (3 s after the finale): the one time the camera leaves its place behind the hero. It cuts round
    // in front of them, the bay's middle and the last bursts behind, and holds; the hero turns to it and poses (sk-photo)
    { const f = g.free ? (g as FreeFlight) : null; this.photo = 0;
      if (f?.show?.phase === 'photo') {
        const dx = h.x - SHOW_AT.x, dz = h.z - SHOW_AT.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, px = h.x + ux * 9, py = h.y + BODY_Y + 2.2, pz = h.z + uz * 9;
        if (!insideSolid(px, py, pz, 1.1, g.solids)) {
          this.photo = 1; this.cam.position.set(px, Math.max(1.2, py), pz); this.cam.lookAt(h.x - ux * 24, h.y + BODY_Y + 6.5, h.z - uz * 24);
          F.root.rotation.set(0, Math.atan2(-ux, -uz) + PI, 0, 'YXZ'); this.heroes[this.shown].root.visible = true; this.camOk = true;
        }
      } }
    this.cam.updateMatrixWorld();
    // a camera squeezed right up against the hero (a wall behind) would see only the back of the head: hide the hero instead
    this.heroes[this.shown].root.visible = this.camPull > 2.8 || this.photo > 0;
    // a drone close to the camera, or between it and the hero (a dash goes through them, a drill hangs ahead), would fill the screen
    { const hp = this.heroes[this.shown].root.position, c = this.cam.position, ch = new T.Vector3().subVectors(hp, c), L = ch.length(); ch.normalize(); const v = new T.Vector3();
      for (const o of this.drones.values()) { v.subVectors(o.root.position, c); const along = v.dot(ch), off = v.addScaledVector(ch, -along).length(); o.root.visible = o.root.position.distanceTo(c) > 5 && !(along > 0 && along < L - 0.5 && off < 2.2); } }
    // the landing spot: a dark disc straight below the hero on whatever is under them (the sun's shadow falls aside)
    if (!this.drop) { this.drop = new T.Mesh(new T.CircleGeometry(0.9, 24).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ color: 0x0b1f2a, transparent: true, opacity: 0.4, depthWrite: false, fog: false })); this.drop.renderOrder = 2; this.scene.add(this.drop); }
    { let top = 0; for (let y = h.y; y > 0; y -= 0.5) if (insideSolid(h.x, y, h.z, 0.05, g.solids)) { top = y; while (insideSolid(h.x, top + 0.1, h.z, 0.05, g.solids)) top += 0.1; break; }
      this.drop.visible = h.state !== 'stand' && h.y - top > 1.5;
      this.drop.position.set(h.x, top + 0.08, h.z); this.drop.scale.setScalar(1 + Math.min(1, (h.y - top) / 40)); }
    // the landing ring: on the pad that C would land on (the nearest within reach), turning, its chevrons pointing in; it
    // closes on the touchdown spot as the hero glides in, and flashes on touchdown
    if (!this.landRing) { const m = new T.MeshBasicNodeMaterial({ map: this.t('fx-landring.webp', 0), transparent: true, depthWrite: false, fog: false }); this.landRing = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), m); this.landRing.renderOrder = 3; this.scene.add(this.landRing); }
    { const p = h.state === 'fly' ? g.padUnder() : h.state === 'land' && pad && h.y > pad.y + 0.05 ? pad : null, R = this.landRing;
      this.landFlash = Math.max(0, this.landFlash - dt); R.visible = !!p || this.landFlash > 0;
      if (p) { const k = h.state === 'land' ? 0.75 : 1; R.position.set(p.x, p.y + 0.07, p.z); R.scale.setScalar(p.r * 2.3 * k * (1 + Math.sin(t * 6) * 0.03)); R.rotation.y = t * 0.6; (R.material as T.Material).opacity = 0.95; }
      else if (this.landFlash > 0) { R.scale.multiplyScalar(1 + dt * 2); (R.material as T.Material).opacity = this.landFlash / 0.35; } }
    // stage 4: the worker's catch column (SkylineGame.underWorker), a soft shaft of light hanging under them with the landing
    // ring at its foot, so "get under them" can be seen from the chase camera; it turns gold while the hero is right under
    { const w = one ? g.worker : null, on = !!w && g.stage === 3 && g.active && (w.state === 'fall' || w.state === 'hang');
      if (on && !this.catchCol) {
        const m = new T.MeshBasicNodeMaterial({ map: this.t('fx-beam.webp', 0), color: 0x7fffe8, transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false });
        const col = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, -0.5, 0), m); col.renderOrder = 3;
        const rm = new T.MeshBasicNodeMaterial({ map: this.t('fx-landring.webp', 0), color: 0xffffff, transparent: true, depthWrite: false, fog: false });
        const ring = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), rm); ring.renderOrder = 3; col.add(ring); ring.name = 'foot'; this.catchCol = col; this.scene.add(col);
      }
      if (this.catchCol) {
        const C = this.catchCol; C.visible = on;
        if (on && w) {
          // the shaft runs right down to the ground, so it shows from any height; the ring marks how far under them still catches
          const c = g.workerCol, under = Math.hypot(h.x - w.x, h.z - w.z) < c.r, len = Math.max(0.5, w.y - 0.2), reach = Math.min(c.below, len);
          C.position.set(w.x, w.y, w.z); C.scale.set(c.r, len, c.r); C.rotation.y = t * 0.8;
          const foot = C.getObjectByName('foot')!; foot.position.y = -reach / len; foot.scale.set(2.3, 1 / len, 2.3);
          (C.material as T.MeshBasicNodeMaterial).color.setHex(under ? 0xffd84a : 0x7fffe8); (C.material as T.Material).opacity = (w.state === 'fall' ? 0.42 : 0.22) * (1 + Math.sin(t * 7) * 0.12);
          ((foot as T.Mesh).material as T.MeshBasicNodeMaterial).color.setHex(under ? 0xffd84a : 0xffffff);
        }
      } }
    // a dash kicks the view wider for a moment (with the page's speed lines), so the burst reads as speed
    if (this.fovKick > 0 || this.cam.fov !== this.baseFov) { this.fovKick = Math.max(0, this.fovKick - dt * 2.2); this.cam.fov = this.baseFov + 14 * this.fovKick * this.fovKick; this.cam.updateProjectionMatrix(); }
    const sa = SKIES[this.sky].sunAt; this.sun.position.set(h.x + sa[0], h.y + sa[1], h.z + sa[2]); this.sun.target.position.set(h.x, h.y, h.z); this.sun.target.updateMatrixWorld();
    this.city3.vortexHeld = ch?.chapter.district === 'changi'; // chapter 9's drawer runs the vortex's water
    this.city3.update(g.t, t, this.cam.position);
    // the sky rides with the camera (its far wall always 1000 m off), the sea a whole ripple period at a time
    const cp = this.cam.position; this.skyMesh.position.set(cp.x, 170, cp.z); this.capMesh.position.set(cp.x, 660, cp.z);
    this.sea.position.set(Math.round(cp.x / SEA_UV) * SEA_UV, -0.2, Math.round(cp.z / SEA_UV) * SEA_UV);
    // the haze at the soft edge: within EDGE.warn of it, and past it, the fog closes in to FOG.edgeFar, so the haze or the sea
    // horizon reads as "nothing more this way"
    { const e = edgeOf(h.x, h.z, g.region), want = e.d > 0 ? 1 : Math.max(0, 1 - e.inner / EDGE.warn); this.haze = damp(this.haze, want * want * (3 - 2 * want), 3, dt);
      const f = this.scene.fog as T.Fog; f.near = FOG.near + (FOG.edgeNear - FOG.near) * this.haze; f.far = FOG.far + (FOG.edgeFar - FOG.far) * this.haze; }
    // night: the lights face the camera, the show's props and the fireworks; each burst throws its colour over the city
    if (this.sky === 'night') {
      this.night.update(g.free ? (g as FreeFlight) : null, this.cam, t, dt); const q = SKIES.night, k = this.night.flash;
      this.hemi.intensity = q.hemi + k * 1.4; this.hemi.color.setHex(q.hemiC).lerp(this.night.flashC, k * 0.6);
      this.heroLamp.intensity = 30; this.heroLamp.position.lerpVectors(this.cam.position, new T.Vector3(h.x, h.y + 1.6, h.z), 0.55); this.heroLamp.position.y += 2;
    } else if (this.heroLamp.intensity) { this.heroLamp.intensity = 0;
    }
    this.r.info.reset(); this.pipe.render();
  }
  // ---------------------------------------------------------------------------------------------------- the suit upgrades
  /** two crossed strips along +x, so a beam or trail reads from straight behind as well as from the side */
  private strip(m: T.Material) { const g = new T.Group(); for (const r of [0, PI / 2]) { const q = new T.Mesh(new T.PlaneGeometry(1, 1), m); q.rotation.x = r; g.add(q); } g.visible = false; return g; }
  private fxMat(n: string, add = true) { const m = new T.MeshBasicNodeMaterial({ map: this.t(n, 0), transparent: true, depthWrite: false, side: T.DoubleSide, fog: false }); if (add) m.blending = T.AdditiveBlending; return m; }
  private suitFxInit() {
    const S = this.scene;
    this.bubble = this.sprite('suit/fx-shield.webp', 3.4, 0xffffff, true); this.bubble.visible = false; S.add(this.bubble);
    this.tractorTex = this.tex.load(art('suit/fx-tractor.webp')); this.tractorTex.colorSpace = T.SRGBColorSpace; this.tractorTex.wrapS = T.RepeatWrapping;
    const tm = new T.MeshBasicNodeMaterial({ map: this.tractorTex, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false }); this.tractor = this.strip(tm); S.add(this.tractor);
    this.rocketTrailM = this.fxMat('suit/fx-rocket.webp', false); this.dashM = this.fxMat('suit/fx-dash.webp');
    // the heavy lift's crate of durians: a wooden crate with hazard-taped edges
    this.crate = new T.Group(); const wood = this.toon(this.t('bark.webp', 0.5), 0xd8a868, 0.15), tape = this.toon(this.t('hazard.webp', 1), 0xffffff, 0.1);
    const c = new T.Mesh(this.boxGeo(2.2, 1.6, 1.6, 0.8), wood); c.castShadow = true; this.crate.add(c);
    for (const y of [-0.7, 0.7]) { const b = new T.Mesh(new T.BoxGeometry(2.26, 0.16, 1.66), tape); b.position.y = y; this.crate.add(b); }
    const lbl = this.art('parcel', 1.1); lbl.position.set(0, 1.3, 0); this.crate.add(lbl); this.crate.visible = false; S.add(this.crate);
  }
  /** put a suit on both heroes: the parts worn, the fan pack's tier changes, and the paint job (loaded when first picked) */
  setSuit(s: SuitSave | null) {
    this.suitNow = s; const on = new Set(s ? partsOn(s) : []), th = worn(s, 'thrusters');
    for (const F of Object.values(this.heroes)) {
      for (const [n, p] of F.parts) p.visible = on.has(n);
      // Thruster I and up: the new ducts replace the code-built rings, and the fans grow to fill them; II hangs the jets under the nozzles; III lights the burners
      for (const o of F.rings) o.visible = th < 1; for (const f of F.fans) f.scale.setScalar(th >= 1 ? 1.25 : 1);
      F.jets.forEach((j, i) => j.position.copy(th >= 2 ? F.jetNozzle[i] : F.jetHome[i])); F.plumes.forEach((p, i) => { p.position.x = (th >= 2 ? F.jetNozzle[i] : F.jetHome[i]).x; p.position.z = (th >= 2 ? F.jetNozzle[i] : F.jetHome[i]).z; });
      for (const b of F.burners) b.visible = false;
      this.paint(F, s?.paint ?? 'stock');
    }
  }
  private paint(F: Fig, p: PaintId) {
    if (F.paint === p) return; F.paint = p; const files = paintFiles(p, F.who);
    const load = (n: string, flip: boolean, then: (t: T.Texture) => void) => { void this.paintLoader.loadAsync(art(`suit/${n}`)).then((t) => { if (F.paint !== p) return; t.colorSpace = T.SRGBColorSpace; t.flipY = flip; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; then(t); }); };
    const set = (m: T.MeshToonNodeMaterial, t: T.Texture | null) => { m.map = t; m.needsUpdate = true; };
    if (!files) { for (const m of F.painted) set(m, F.stock); set(F.packMats[0], F.packStock[0]); set(F.packMats[1], F.packStock[1]); for (const n of PAINTED_SKINS) if (F.skins[n]) set(F.skins[n], this.suitT(`${n}.webp`)); return; }
    load(files.hero, false, (t) => { for (const m of F.painted) set(m, t); });
    load(files.pack, true, (t) => { set(F.packMats[0], t); const top = t.clone(); top.offset.set(0, -0.32); top.needsUpdate = true; set(F.packMats[1], top); });
    for (const n of PAINTED_SKINS) if (F.skins[n]) load(files.skins[n], false, (t) => set(F.skins[n], t));
  }
  private anchorAt(F: Fig, n: string, out = new T.Vector3()) { const a = F.anchors.get(n); return a ? a.getWorldPosition(out) : out.copy(F.root.position); }
  /** where the beam's hold is: a drone, the stuck item, the crate */
  private towAt(g: SkylineGame): T.Vector3 | null {
    const t = g.tow; if (!t) return null; if (t.k === 'drone') { const d = g.drones.find((q) => q.id === t.id); return d ? new T.Vector3(d.x, d.y, d.z) : null; }
    const f = g as FreeFlight; if (t.k === 'crate') return f.crate ? new T.Vector3(f.crate.x, f.crate.y, f.crate.z) : null; return f.event ? new T.Vector3(f.event.x, f.event.y, f.event.z) : null;
  }
  private along(o: T.Object3D, a: T.Vector3, b: T.Vector3, w: number) { const d = new T.Vector3().subVectors(b, a), L = d.length(); o.position.copy(a).addScaledVector(d, 0.5); o.scale.set(Math.max(L, 0.01), w, w); o.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), d.normalize()); return L; }
  private drawSuit(g: SkylineGame, F: Fig, t: number, dt: number) {
    const h = g.hero, boost = g.pose === 'boost';
    // the burners at Thruster III: a hoop of flame at each nozzle, bigger on boost
    const th = worn(g.suit, 'thrusters'), air = h.state !== 'stand' && h.state !== 'ko';
    for (const b of F.burners) { b.visible = th >= 3 && air; b.scale.setScalar((boost ? 0.5 : 0.3) + Math.sin(t * 37) * 0.04); b.material.rotation = t * 3; }
    // the shield: a bubble round the hero while K is held, flaring when it stops a hit
    this.bubbleFlash = Math.max(0, this.bubbleFlash - dt); this.bubble.visible = g.shieldOn;
    if (g.shieldOn) { this.bubble.position.set(h.x, h.y + BODY_Y, h.z); this.bubble.scale.setScalar(3.4 * (1 + Math.sin(t * 9) * 0.03 + this.bubbleFlash * 0.6)); this.bubble.material.opacity = 0.75 + this.bubbleFlash; this.bubble.material.rotation = t * 0.6; }
    // the tractor beam: a scrolling strip from the dish to what it holds
    const at = this.towAt(g); this.tractor.visible = !!at;
    if (at) { const from = this.anchorAt(F, ANCHORS.beam), L = this.along(this.tractor, from, at, 0.9 + Math.sin(t * 12) * 0.08); this.tractorTex.repeat.x = Math.max(1, L / 5); this.tractorTex.offset.x = (this.tractorTex.offset.x + dt * 2.2) % 1; this.tractor.rotateX(t * 4); }
    // the rockets: a thermos-flask rocket with a flame and smoke trail behind it
    const seen = new Set<number>();
    for (const r of g.rockets) {
      seen.add(r.id); let o = this.rocketFx.get(r.id);
      if (!o) { const head = this.sprite('suit/rocket.webp', 0.9); const trail = this.strip(this.rocketTrailM); trail.visible = true; this.scene.add(head, trail); o = { head, trail }; this.rocketFx.set(r.id, o); }
      const p = new T.Vector3(r.x, r.y, r.z), v = new T.Vector3(r.vx, r.vy, r.vz); if (v.lengthSq() < 1e-6) v.set(0, 1, 0); const back = p.clone().addScaledVector(v.clone().normalize(), -3.2);
      o.head.position.copy(p); o.head.scale.set(0.9 * 384 / 189, 0.9, 1); this.along(o.trail, back, p, 0.55);
      // turn the sprite to fly the way the rocket goes, on screen
      const a = this.screen(p.x, p.y, p.z), b = this.screen(back.x, back.y, back.z); o.head.material.rotation = Math.atan2(-(a.y - b.y), a.x - b.x);
    }
    for (const [id, o] of this.rocketFx) if (!seen.has(id)) { this.scene.remove(o.head, o.trail); this.rocketFx.delete(id); this.puff('fx-boom.webp', o.head.position.x, o.head.position.y, o.head.position.z, 2.2, 0.35); }
    // the dash: a sonic streak from where it started to the hero, fading once it ends
    if (g.dashT > 0) this.puff('suit/fx-dash.webp', h.x, h.y + BODY_Y, h.z, 2.6, 0.3); // a sonic smear left along the path
    if (this.dashFx) { const D = this.dashFx; D.life -= dt; const to = new T.Vector3(h.x, h.y + BODY_Y, h.z), back = to.clone().sub(D.from); const L = back.length(); D.g.visible = L > 4.5; if (L > 4.5) to.addScaledVector(back.normalize(), -3.5); this.along(D.g, D.from, to, 0.8); (D.g.children[0] as T.Mesh).material = this.dashM; this.dashM.opacity = Math.min(0.55, D.life * 2); if (D.life <= 0) { this.scene.remove(D.g); this.dashFx = null; } }
    // Free Flight: the storm's bolts and the drill's foam, the crate, the training beacon
    const f = g.free ? (g as FreeFlight) : null, bl = f?.bolts ?? [];
    while (this.bolts.length < bl.length) { const b = this.sprite('fx-blast.webp', 1, 0xffffff, true); this.scene.add(b); this.bolts.push(b); }
    this.bolts.forEach((b, i) => { const q = bl[i]; b.visible = !!q; if (!q) return; b.position.set(q.x, q.y, q.z); b.material.color.setHex(q.foam ? 0xfff8e0 : 0xff4a3a); b.scale.setScalar(q.foam ? 1.3 : 1.1); b.material.rotation = t * 8; });
    this.crate.visible = !!f?.crate; if (f?.crate) { this.crate.position.set(f.crate.x, f.crate.y, f.crate.z); this.crate.rotation.y = g.tow?.k === 'crate' ? Math.sin(t * 2) * 0.15 : 0; }
    if (f?.trainAt && !g.won) { const [x, y, z] = f.trainAt; this.beacon.visible = true; this.beacon.position.set(x, y - 6, z); const hl = this.beacon.getObjectByName('halo')!; hl.lookAt(this.cam.position); hl.scale.setScalar(1 + Math.sin(t * 3) * 0.08); }
  }

  // ---------------------------------------------------------------------------------------------------- the Workshop
  private makeShop() {
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, 0.1, 100); scene.add(cam);
    scene.add(new T.HemisphereLight(0xfff0dc, 0x8a6a5a, 2.4)); const sun = new T.DirectionalLight(0xffe2b8, 2.2); sun.position.set(-3, 6, 5); scene.add(sun);
    // the void-deck painting on a card fixed in front of the camera, far behind the hero, cropped to fill the screen
    const bgT = this.tex.load(art('suit/workshop.webp')); bgT.colorSpace = T.SRGBColorSpace;
    const bg = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicNodeMaterial({ map: bgT, depthWrite: false, fog: false, toneMapped: false })); bg.renderOrder = -1; cam.add(bg); bg.position.z = -60;
    const shadow = new T.Mesh(new T.CircleGeometry(0.9, 32).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ color: 0x1a2a2a, transparent: true, opacity: 0.35, depthWrite: false })); scene.add(shadow);
    const pipe = new T.RenderPipeline(this.r); pipe.outputNode = toonOutlinePass(scene, cam, new T.Color(0x1a2430), 0.0022);
    return { scene, cam, pipe, bg, who: null, spin: 0.5, fx: [], shadow };
  }
  /** back from the Workshop: the hero it showed goes home to the city */
  private unshop() { const S = this.shopS; if (!S?.who) return; const F = this.heroes[S.who]; this.scene.add(F.root); F.root.visible = S.who === this.shown; F.cur = ''; S.who = null; }
  /** a spray of sparks round the hero on the mat: a part bolted on */
  shopSpark() { const S = this.shopS; if (!S) return; for (let k = 0; k < 14; k++) { const s = this.sprite('fx-spark.webp', 0.7, 0xffffff, true); s.position.copy(S.shadow.position).add(new T.Vector3(0, 1.2, 0)); S.scene.add(s); S.fx.push({ s, life: 0.8, max: 0.8, v: new T.Vector3(Math.cos(k * 0.45) * 2.4, 1.5 + (k % 3), Math.sin(k * 0.45) * 2.4), grow: 0.5 }); } }
  /** draw the Workshop: the void deck, and the hero in the suit turning slowly on the mat */
  shop(who: Who, dt: number) {
    const S = (this.shopS ??= this.makeShop()), c = this.r.domElement, A = Math.max(0.5, (c.clientWidth || 16) / (c.clientHeight || 9)); this.now += dt;
    if (S.who !== who) { this.unshop(); const F = this.heroes[who]; S.scene.add(F.root); F.root.visible = true; F.cur = ''; S.who = who; }
    const F = this.heroes[who]; this.play(F, HERO_CLIPS.stand); F.mixer.update(dt); for (const f of F.fans) f.rotation.y += dt * 4; for (const j of [...F.jets, ...F.plumes, ...F.burners]) j.visible = false;
    // crop the painting to the screen: 88% of its width, from the left edge of the mat's room, keeping the floor
    const cam = S.cam, D = 7, tan = Math.tan((36 * PI) / 360); cam.aspect = A; cam.updateProjectionMatrix();
    let uw = 0.88, vh = (uw * 1.5) / A; if (vh > 1) { vh = 1; uw = A / 1.5; } const u0 = Math.min(1 - uw, 0.12), g = S.bg.geometry as T.PlaneGeometry, uv = g.attributes.uv as T.BufferAttribute;
    uv.setXY(0, u0, vh); uv.setXY(1, u0 + uw, vh); uv.setXY(2, u0, 0); uv.setXY(3, u0 + uw, 0); uv.needsUpdate = true; const bh = 2 * 60 * tan; S.bg.scale.set(bh * A, bh, 1);
    // the hero stands where the mat's middle is on screen: x from the crop, 70% of the way down
    const sx = ((0.5 - u0) / uw - 0.5) * 2, sy = -(((vh - 0.22) / vh) * 2 - 1); cam.position.set(0, 0, 0); cam.lookAt(0, 0, -1);
    const eye = -sy * D * tan; cam.position.y = eye; cam.lookAt(0, eye, -1); cam.updateMatrixWorld();
    const x = sx * D * tan * A; F.root.position.set(x, BODY_Y, -D); S.spin += dt; F.root.rotation.set(0, 0.35 + Math.sin(S.spin * 0.5) * 0.95, 0); // swings between the two three-quarter fronts, showing the pack and the parts on each side S.shadow.position.set(x, 0.01, -D);
    for (const f of S.fx) { f.life -= dt; f.s.position.addScaledVector(f.v, dt); f.s.scale.multiplyScalar(1 + f.grow * dt); (f.s.material as T.Material).opacity = Math.min(1, (f.life / f.max) * 2); }
    S.fx = S.fx.filter((f) => { if (f.life > 0) return true; S.scene.remove(f.s); return false; });
    this.r.info.reset(); S.pipe.render();
  }

  private drawDrones(g: SkylineGame, dt: number) {
    const seen = new Set<number>();
    for (const d of g.drones) {
      if (d.tag && DRAWN_BY_CHAPTER.has(d.tag)) continue; // the chapter's drawer draws it
      seen.add(d.id); let o = this.drones.get(d.id);
      if (!o) { o = this.bot(this.droneG, 2.2); const sat = this.sprite('satay.webp', 1.6); sat.position.set(0, -0.62, 0); o.root.add(sat); o.satay = sat; const par = this.art('parcel', 1.5); par.position.set(0, -0.7, 0); o.root.add(par); o.parcel = par; const gl = this.sprite('fx-warn.webp', 1.6, 0xffffff, true); gl.position.set(0, 0, 0.5); o.root.add(gl); o.glow = gl; this.drones.set(d.id, o); }
      if (d.armour || d.stun || d.kind) this.droneBits(o, d, dt);
      else if (o.bits) o.bits.visible = false;
      o.root.position.set(d.x, d.y, d.z); o.root.rotation.y = d.face; o.satay!.visible = d.satay && !d.parcel && d.state !== 'defeat'; o.parcel!.visible = !!d.parcel && d.state !== 'defeat'; o.glow!.visible = d.state === 'windup'; if (o.glow!.visible) o.glow!.material.rotation += dt * 6;
      this.play(o, DRONE_CLIPS[d.state], d.state === 'defeat' || d.state === 'hurt' ? (d.state === 'defeat' ? 50 : 14) : 0); o.mixer.update(dt);
    }
    for (const [id, o] of this.drones) if (!seen.has(id)) { this.scene.remove(o.root); this.drones.delete(id); }
  }
  /** the suit-era drones' extras: a riveted shell while armoured, stars spinning round a stunned one, a speedy one's streak, a practice balloon */
  private droneBits(o: Bot, d: SkylineGame['drones'][number], dt: number) {
    if (!o.bits) {
      const b = (o.bits = new T.Group()), shell = new T.Mesh(new T.SphereGeometry(0.62, 18, 8, 0, PI * 2, 0, PI * 0.55), this.mats['suit-shell'] ?? (this.mats['suit-shell'] = this.toon(this.t('steel.webp', 1), 0x9aa6b2, 0.3)));
      shell.name = 'shell'; shell.position.y = 0.05; const stun = this.sprite('fx-spark.webp', 1.1, 0xfff27a, true); stun.name = 'stun'; stun.position.y = 0.75;
      const streak = this.sprite('fx-thrust.webp', 1.6, 0x9be8ff, true); streak.name = 'streak'; streak.position.set(0, 0, -0.9);
      const ball = new T.Mesh(new T.SphereGeometry(0.7, 16, 12), this.mats['suit-balloon'] ?? (this.mats['suit-balloon'] = this.toon(null, 0xff5a4a, 0.4))); ball.name = 'balloon'; ball.position.y = 1.2;
      b.add(shell, stun, streak, ball); b.scale.setScalar(1 / 2.2); o.root.add(b);
    }
    const b = o.bits; b.visible = d.state !== 'defeat'; const sh = b.getObjectByName('shell') as T.Mesh; sh.visible = !!d.armour || !!d.shell;
    // a storm drone's charged shell: an electric-blue skin that flickers, and glows red through its wind-up
    if (d.shell) { const m = (this.mats['storm-shell'] ??= this.toon(this.t('steel.webp', 1), 0x6fd8ff, 0.6)) as T.MeshToonNodeMaterial; sh.material = m; m.color.setHex(d.state === 'windup' ? 0xff5a4a : 0x6fd8ff); sh.scale.setScalar(1.25 + Math.sin(this.now * 30 + d.id) * 0.03); } else if (d.armour) { sh.material = this.mats['suit-shell']; sh.scale.setScalar(1); } b.getObjectByName('balloon')!.visible = d.kind === 'balloon';
    const st = b.getObjectByName('stun') as T.Sprite; st.visible = !!d.stun; st.material.rotation += dt * 8; st.position.x = Math.sin(this.now * 7) * 0.3;
    b.getObjectByName('streak')!.visible = d.kind === 'speedy' && d.state === 'move';
  }
  private drawBoss(g: SkylineGame, dt: number) {
    const b = g.boss, M = this.mech; M.root.visible = !!b && g.stage === 4 || (!!b && b.state === 'defeat'); this.slam.visible = false; this.sweep.visible = false; for (const e of this.sweepEdges) e.visible = false;
    if (!b) { this.mech.cur = ''; return; }
    M.root.position.set(BOSS.x, 0, BOSS.z); M.root.rotation.y = b.face;
    const name = b.state === 'windup' ? `windup-${b.attack}` : b.state === 'attack' ? `attack-${b.attack}` : b.state;
    const once = b.state === 'rise' ? 120 : b.state === 'defeat' ? 150 : b.state === 'hurt' ? 50 : b.state === 'attack' ? 40 : b.state === 'windup' ? (b.attack === 'launch' ? 60 : g.windT) : 0;
    this.play(M, BOSS_CLIPS[name], once, 0.2); M.mixer.update(dt);
    const open = g.bossOpen && b.state !== 'defeat'; this.shutter.visible = !open && b.state !== 'defeat'; this.cabGlow.visible = open; this.cabGlow.scale.setScalar(11 + Math.sin(this.now * 8) * 1.5);
    const pulse = 0.22 + 0.18 * Math.abs(Math.sin(this.now * (6 + b.t * 0.06)));
    if (b.state === 'windup' && b.attack === 'slam') { this.slam.visible = true; this.slam.position.set(b.tx, 0, b.tz); const pl = this.slam.getObjectByName('pillar') as T.Mesh; pl.scale.set(g.slamR, 90, g.slamR); pl.position.y = 45; (pl.material as T.MeshBasicNodeMaterial).opacity = pulse; this.slam.getObjectByName('disc')!.scale.setScalar(g.slamR); for (const o of this.slam.children) if (o.name === 'hoop') o.scale.set(g.slamR, 1, g.slamR); }
    if (b.state === 'windup' && b.attack === 'sweep') { this.sweep.visible = true; this.sweep.position.set(BOSS.x, b.ty, BOSS.z); this.sweep.scale.set(70, g.sweepH * 2, 70); (this.sweep.material as T.MeshBasicNodeMaterial).opacity = pulse; this.sweepEdges.forEach((e, k) => { e.visible = true; e.position.set(BOSS.x, b.ty + (k ? g.sweepH : -g.sweepH), BOSS.z); e.scale.setScalar(70); }); }
  }
  private drawShots(g: SkylineGame, t: number) {
    const seen = new Set<number>();
    for (const s of g.shots) { seen.add(s.id); let o = this.shots.get(s.id); if (!o) { o = this.sprite('fx-blast.webp', 1.3, 0xffffff, true); this.scene.add(o); this.shots.set(s.id, o); } o.position.set(s.x, s.y, s.z); o.material.rotation = t * 10; }
    for (const [id, o] of this.shots) if (!seen.has(id)) { this.scene.remove(o); this.shots.delete(id); }
    const h = g.hero, [fx, fz] = fwdOf(h.yaw); this.charge.visible = g.hold >= 14 && !g.beam; if (this.charge.visible) { const k = Math.min(1, g.hold / 50); this.charge.position.set(h.x + fx * 0.9, h.y + BODY_Y + 0.1, h.z + fz * 0.9); this.charge.scale.setScalar(0.8 + k * 2.2 + (g.charged ? Math.sin(t * 30) * 0.15 : 0)); }
    this.beam.visible = g.beam > 0; if (this.beam.visible) {
      const [dx, dy, dz] = g.beamDir, len = BEAM_RANGE, sx = h.x + fx * 0.8, sy = h.y + BODY_Y + 0.1, sz = h.z + fz * 0.8; this.beam.position.set(sx + dx * len / 2, sy + dy * len / 2, sz + dz * len / 2);
      this.beam.scale.set(len, 3.2 * (g.beam / BEAM_T) + 0.8, 3.2 * (g.beam / BEAM_T) + 0.8); this.beam.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(dx, dy, dz)); this.beam.rotateX(t * 8);
    }
  }
}
