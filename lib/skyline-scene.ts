// Skyline Guardians: drawing only. Three.js on the WebGPU renderer (WebGL 2 by itself where there is none), toon-shaded
// with outlines. Dora and Enzo are the painted 3D models in their hover-suits, one clip per state, with a fan pack on the
// back; the SwarmCo drone and the crane-mech are rigged models with their own clips (art/blender/skyline_swarm.py). Marina
// Bay's landmarks are built here round the numbers in lib/skyline-game.ts and wear textures Codex painted.
// The camera is locked behind the hero: it turns only when the player turns, never by itself. Rules in lib/skyline-game.ts.
import * as T from 'three/webgpu';
import { toonOutlinePass, normalView, positionViewDirection, dot, pow, float, vec3, max as tmax } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import {
  ARTSCIENCE, BAY, BEAM_RANGE, BEAM_T, BODY_Y, BOSS, BOSS_CLIPS, CBD, CRANE, DRONE_CLIPS, ESPLANADE, GLUTTONS, HELIX, HERO_CLIPS, HURT_T, KO_T, LAND_T, MBS, MERLION,
  PADS, RINGS, SITE, STAGES, SUPERTREES, SWITCH_T, TAKEOFF_T, TPS, fwdOf, insideSolid, padById, type Ev, type Pose, type SkylineGame, type Who,
} from './skyline-game';
import { COURSES, ROOF_PADS, STALLS, TOKENS, type FreeFlight } from './skyline-free';

const PI = Math.PI, art = (n: string) => `/art/skyline/${n}`;
const HERO = 2.3, CAM_BACK = 9, CAM_UP = 3.2;
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** one-shot clips play once and hold; each is sped up to last as long as the state it shows */
const ONCE: Partial<Record<Pose, number>> = { takeoff: TAKEOFF_T, land: LAND_T, blast: 14, hurt: HURT_T, ko: KO_T * 0.5, recover: 26, switch: SWITCH_T };
type Fig = { root: T.Group; model: T.Object3D; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; fans: T.Object3D[]; jets: T.Sprite[] };
type Bot = { root: T.Object3D; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; satay?: T.Object3D; parcel?: T.Object3D; glow?: T.Sprite };
/** Free Flight's painted sprites (art/skyline_free_art.sh): width over height, so none is stretched */
const ASPECT: Record<string, number> = {
  'cat-stuck-a': 0.95, 'cat-stuck-b': 1, 'cat-held': 0.77, 'cat-safe': 0.72, 'kite-stuck-a': 0.87, 'kite-stuck-b': 1, 'kite-held': 0.33,
  'tourist-fall-a': 0.88, 'tourist-fall-b': 1, 'tourist-held': 0.96, 'tourist-wave': 0.76, parcel: 1.09, token: 0.95,
};
type Fx = { s: T.Sprite | T.Mesh; life: number; max: number; v: T.Vector3; grow: number };
export interface Mark { x: number; y: number; on: boolean; behind: boolean; dist: number }

export class SkylineScene {
  backend: 'webgpu' | 'webgl2' = 'webgl2';
  private r: T.WebGPURenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(62, 16 / 9, 0.3, 1400); private pipe!: T.RenderPipeline;
  private tex = new T.TextureLoader(); private loader = new GLTFLoader(); private ramp: T.DataTexture; private texs: Record<string, T.Texture> = {};
  private heroes!: Record<Who, Fig>; private shown: Who = 'dora'; private droneG!: GLTF; private mech!: Bot; private shutter!: T.Mesh; private cabGlow!: T.Sprite;
  private drones = new Map<number, Bot>(); private shots = new Map<number, T.Sprite>(); private fx: Fx[] = []; private now = 0; private shake = 0;
  private rings: T.Mesh[] = []; private padGlow = new Map<string, T.Mesh>(); private beacon!: T.Group; private worker!: T.Sprite; private hookLine!: T.Mesh; private held!: T.Sprite;
  private slam!: T.Group; private sweep!: T.Mesh; private sweepEdges: T.Mesh[] = []; private beam!: T.Group; private charge!: T.Sprite; private sun!: T.DirectionalLight; private tmp = new T.Vector3();
  // Free Flight: the rooftop pads and new stalls (shown only there), the course hoops, the tokens, the event sprites
  private freeOnly: T.Object3D[] = []; private hoops: T.Mesh[][] = []; private tokens: T.Sprite[] = []; private items: Record<string, T.Sprite> = {}; private kid!: T.Sprite; private callMark!: T.Mesh; private shows: { s: T.Sprite; life: number }[] = [];
  private tilt = { p: 0, r: 0 }; private camPull = CAM_BACK; private look = 0; private bobT = 0; private mats: Record<string, T.Material> = {};

  static async create(canvas: HTMLCanvasElement) { const r = new T.WebGPURenderer({ canvas, antialias: true }); await r.init(); const s = new SkylineScene(r); await s.load(); s.resize(); return s; }
  private constructor(r: T.WebGPURenderer) {
    this.r = r; this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.info.autoReset = false;
    this.scene.background = new T.Color(0x8fcdf0); this.scene.fog = new T.Fog(0xbfe2f2, 160, 520);
    this.ramp = new T.DataTexture(new Uint8Array([140, 140, 140, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1); this.ramp.minFilter = this.ramp.magFilter = T.NearestFilter; this.ramp.generateMipmaps = false; this.ramp.needsUpdate = true;
    this.scene.add(new T.HemisphereLight(0xe4f2ff, 0x7a8a78, 2.2));
    const sun = this.sun = new T.DirectionalLight(0xfff2dc, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.near = 1; c.far = 160; sun.shadow.bias = -0.0006; this.scene.add(sun, sun.target);
    this.pipe = new T.RenderPipeline(r); this.pipe.outputNode = toonOutlinePass(this.scene, this.cam, new T.Color(0x1a2430), 0.0022); this.loader.setMeshoptDecoder(MeshoptDecoder);
  }
  resize() { const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1.3 ? 72 : 62; this.cam.updateProjectionMatrix(); }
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

  private fig(g: GLTF, tint: number): Fig {
    const model = g.scene, mixer = new T.AnimationMixer(model), actions = new Map<string, T.AnimationAction>(); let body: T.Object3D | null = null;
    model.traverse((o) => {
      if (o.name === 'body' && (o as T.Bone).isBone) body = o;
      const m = o as T.Mesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const old = m.material as T.MeshStandardMaterial;
      m.material = old.name === 'whisker' || old.name === 'shine' ? new T.MeshBasicNodeMaterial({ color: old.color }) : this.toon(old.map, old.map ? tint : old.color.getHex(), 0.1);
    });
    for (const c of g.animations) { const a = mixer.clipAction(c); actions.set(c.name, a); }
    const root = new T.Group(); model.scale.setScalar(HERO); model.position.y = -BODY_Y; root.add(model); this.scene.add(root);
    // the fan pack: a teal panel box on the back with two rooftop-fan thrusters, riding the body bone
    const pack = new T.Group(), panel = this.toon(this.t('panel.webp'), 0xffffff, 0.15), fanM = this.toon(this.t('fan.webp', 0), 0xffffff, 0.1, { alphaTest: 0.5, side: T.DoubleSide }), dark = this.toon(null, 0x34404a, 0.1);
    const box = new T.Mesh(new T.BoxGeometry(0.3, 0.26, 0.12), panel); box.castShadow = true; pack.add(box); const fans: T.Object3D[] = [], jets: T.Sprite[] = [];
    for (const s of [-1, 1]) {
      const arm = new T.Mesh(new T.BoxGeometry(0.2, 0.035, 0.035), dark); arm.position.set(s * 0.2, 0.08, -0.02); pack.add(arm);
      const ring = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.06, 20, 1, true), panel); ring.position.set(s * 0.32, 0.08, -0.02); pack.add(ring);
      const fan = new T.Mesh(new T.CircleGeometry(0.105, 24).rotateX(-PI / 2), fanM); fan.position.set(s * 0.32, 0.09, -0.02); pack.add(fan); fans.push(fan);
      const jet = this.sprite('fx-thrust.webp', 0.32, 0xd8fbff, true); jet.position.set(s * 0.32, -0.12, -0.02); pack.add(jet); jets.push(jet);
    }
    model.add(pack); pack.position.set(0, 0.47, -0.2); model.updateMatrixWorld(true); if (body) (body as T.Object3D).attach(pack);
    return { root, model, mixer, actions, cur: '', fans, jets };
  }
  private bot(g: GLTF, scale: number): Bot {
    const root = cloneSkinned(g.scene), mixer = new T.AnimationMixer(root), actions = new Map<string, T.AnimationAction>();
    root.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false; const old = m.material as T.MeshStandardMaterial; m.material = this.mats[old.name] ?? (this.mats[old.name] = old.name.includes('glow') || old.name.includes('eye') && !old.map ? new T.MeshBasicNodeMaterial({ color: old.color }) : this.toon(old.map, old.map ? 0xffffff : old.color.getHex(), 0.2, old.map && (old.name.includes('fan') || old.name.includes('eye') || old.name.includes('face') || old.name.includes('lattice')) ? { alphaTest: 0.45, side: T.DoubleSide } : {})); });
    for (const c of g.animations) actions.set(c.name, mixer.clipAction(c)); root.scale.setScalar(scale); this.scene.add(root); return { root, mixer, actions, cur: '' };
  }
  clips() { return { dora: [...this.heroes.dora.actions.keys()], enzo: [...this.heroes.enzo.actions.keys()], drone: this.droneG.animations.map((a) => a.name), mech: [...this.mech.actions.keys()] }; }
  playing() { return { hero: this.heroes[this.shown].cur, who: this.shown, mech: this.mech.cur, drones: [...this.drones.values()].map((d) => d.cur) }; }
  counts() { return { drones: this.drones.size, shots: this.shots.size, fx: this.fx.length, rings: this.rings.filter((r) => r.visible).length }; }
  /** what the last frame cost the GPU: draw calls and triangles (every pass, the outline's included) */
  info() { const r = this.r.info.render as unknown as { drawCalls: number; calls: number; triangles: number }; return { calls: r.drawCalls || r.calls, triangles: r.triangles, geometries: this.r.info.memory.geometries, textures: this.r.info.memory.textures }; }

  private play(f: Fig | Bot, name: string, once = 0, fade = 0.12) {
    if (f.cur === name) return; const a = f.actions.get(name); if (!a) throw new Error(`clip ${name} missing`); const o = f.actions.get(f.cur);
    a.reset(); if (once) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = a.getClip().duration / (once / TPS); } else { a.setLoop(T.LoopRepeat, Infinity); a.timeScale = 1; }
    a.play(); if (o) a.crossFadeFrom(o, fade, false); f.cur = name;
  }

  private async load() {
    const [d, e, dr, me] = await Promise.all(['dora', 'enzo', 'drone', 'mech'].map((n) => this.loader.loadAsync(art(`${n}.glb`))));
    this.heroes = { dora: this.fig(d, 0xf0e4d4), enzo: this.fig(e, 0xc8c8d0) }; this.heroes.enzo.root.visible = false; this.droneG = dr;
    this.mech = this.bot(me, 1.02); this.mech.root.visible = false;
    let cab: T.Object3D | null = null; this.mech.root.traverse((o) => { if (o.name === 'cab' && (o as T.Bone).isBone) cab = o; });
    // the cab's shutter (down while it is shut and blasts bounce off) and the glow when it is open
    this.shutter = new T.Mesh(this.boxGeo(8.6, 5.6, 0.5, 3), this.toon(this.t('steel.webp'), 0xc8d0d8, 0.2)); this.cabGlow = this.sprite('fx-blast.webp', 12, 0xfff4a0, true);
    this.mech.root.add(this.shutter, this.cabGlow); this.shutter.position.set(0, 27, 4); this.cabGlow.position.set(0, 27, 4.5); this.mech.root.updateMatrixWorld(true); if (cab) { (cab as T.Object3D).attach(this.shutter); (cab as T.Object3D).attach(this.cabGlow); }
    this.city(); this.marks();
  }

  /** Marina Bay: water, the promenade, the landmarks round the bay and the CBD behind the Merlion */
  private city() {
    const S = this.scene;
    // the painted sky round a cylinder: mirrored an even number of times, so its two ends meet without a seam
    const sky = new T.Mesh(new T.CylinderGeometry(900, 900, 520, 48, 1, true), new T.MeshBasicNodeMaterial({ map: this.mirror(this.t('sky.webp', 4, 1)), side: T.BackSide, fog: false })); sky.position.y = 170; S.add(sky);
    // and a cone over the top in the colour of its top edge, so looking up never shows the cylinder's rim
    const capT = this.tex.load(art('sky.webp')); capT.colorSpace = T.SRGBColorSpace; capT.wrapS = T.MirroredRepeatWrapping; capT.repeat.set(4, 0.01); capT.offset.set(0, 0.985);
    const cap = new T.Mesh(new T.CylinderGeometry(0, 900, 420, 48, 1, true), new T.MeshBasicNodeMaterial({ map: capT, side: T.BackSide, fog: false })); cap.position.y = 430 + 210; S.add(cap);
    // the island: the city's ground stops at the shore and the sea runs to the horizon all round
    this.add(new T.PlaneGeometry(580, 510).rotateX(-PI / 2), this.toon(this.t('plaza.webp', 72, 64), 0xd8d8cc, 0), -30, -0.05, -65, true);
    const water = new T.MeshStandardNodeMaterial({ map: this.t('water.webp', 24), roughness: 0.25, metalness: 0.1, color: 0xd8f4ff });
    this.add(new T.PlaneGeometry(1800, 1800).rotateX(-PI / 2), new T.MeshStandardNodeMaterial({ map: this.t('water.webp', 120), roughness: 0.3, metalness: 0.1, color: 0xb8e4f4 }), 0, -0.2, 0);
    // the heartlands behind the CBD: rows of tall blocks so the horizon is a city, not a desert
    const far = [this.toon(this.t('glass-a.webp'), 0xe8f0f4, 0.2), this.toon(this.t('glass-b.webp'), 0xf4f0e8, 0.2)];
    for (let k = 0; k < 40; k++) { const a = -PI * 0.95 + (k / 39) * PI * 1.25, r = 230 + ((k * 53) % 60), h = 30 + ((k * 29) % 45); this.add(this.boxGeo(16, h, 16, 16), far[k % 2], -30 + Math.cos(a) * r, h / 2, -65 + Math.sin(a) * r * 0.85); }
    const bay = this.add(new T.CircleGeometry(1, 96).rotateX(-PI / 2), water, 0, 0.02, 0, true); bay.scale.set(BAY.rx, 1, BAY.rz);
    const sea = this.add(new T.PlaneGeometry(1600, 700).rotateX(-PI / 2), water, 0, 0.01, 540, true); void sea; // the Singapore Strait to the south
    const chan = this.add(new T.PlaneGeometry(70, 160).rotateX(-PI / 2), water, 80, 0.015, 120, true); void chan;
    // the CBD towers
    const glass = [this.toon(this.t('glass-a.webp'), 0xffffff, 0.3), this.toon(this.t('glass-b.webp'), 0xffffff, 0.3)];
    CBD.forEach(([x, z, w, dd, h], i) => { this.add(this.boxGeo(w, h, dd, 12), glass[i % 2], x, h / 2, z); this.add(this.boxGeo(w + 1, 1.2, dd + 1, 4), this.toon(this.t('roof.webp'), 0xe8e8e8, 0), x, h + 0.6, z); });
    for (let k = 0; k < 18; k++) { const x = -190 + (k % 6) * 14, z = -80 + Math.floor(k / 6) * 60 + (k % 2) * 12, h = 40 + ((k * 37) % 50); this.add(this.boxGeo(12, h, 12, 12), glass[(k + 1) % 2], x, h / 2, z); }
    // Marina Bay Sands: three towers and the SkyPark across their tops
    const facade = this.toon(this.t('mbs-facade.webp'), 0xffffff, 0.3);
    for (const z of MBS.towers) { const t = this.add(this.boxGeo(MBS.x1 - MBS.x0, MBS.h, MBS.depth, 14), facade, (MBS.x0 + MBS.x1) / 2, MBS.h / 2, z); t.rotation.z = 0; }
    const p = MBS.park, deck = this.add(this.boxGeo(p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0, 6), this.toon(this.t('steel.webp'), 0xe8eef4, 0.2), (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2); void deck;
    // the deck top is the SkyPark painting's garden-and-pool strip, laid along the deck
    this.add(new T.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0).rotateX(-PI / 2), this.toon(this.t('skypark-top.webp', 0), 0xffffff, 0), (p.x0 + p.x1) / 2, p.y1 + 0.02, (p.z0 + p.z1) / 2, true);
    // ArtScience Museum: a white lotus, the pad on its flat top
    const lotus = this.toon(this.t('lotus.webp', 3, 1), 0xffffff, 0.35, { side: T.DoubleSide });
    this.add(new T.CylinderGeometry(ARTSCIENCE.r, 5, ARTSCIENCE.h, 24), lotus, ARTSCIENCE.x, ARTSCIENCE.h / 2, ARTSCIENCE.z);
    for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2, pet = this.add(new T.SphereGeometry(1, 16, 10, 0, PI * 2, 0, PI / 2), lotus, ARTSCIENCE.x + Math.cos(a) * 10, 5, ARTSCIENCE.z + Math.sin(a) * 10); pet.scale.set(3.4, 16, 1.4); pet.rotation.set(0, -a + PI / 2, 0); pet.rotateX(-0.42); }
    // the Esplanade's two spiky domes and its roof terrace
    const durian = this.toon(this.t('esplanade.webp', 8, 4), 0xf4f0e0, 0.3);
    for (const dm of ESPLANADE.domes) { const o = this.add(new T.SphereGeometry(1, 40, 20, 0, PI * 2, 0, PI / 2), durian, dm.x, 0, dm.z); o.scale.set(dm.rx, dm.ry, dm.rz); }
    const te = ESPLANADE.terrace; this.add(this.boxGeo(te.x1 - te.x0, te.h, te.z1 - te.z0, 5), this.toon(this.t('plaza.webp'), 0xfff4e4, 0.1), (te.x0 + te.x1) / 2, te.h / 2, (te.z0 + te.z1) / 2);
    // Makansutra Gluttons Bay: the row of hawker stalls on the waterfront
    const G = GLUTTONS; this.add(this.boxGeo(G.x1 - G.x0, G.h, G.z1 - G.z0, 4), this.toon(this.t('roof.webp'), 0xfff0dc, 0.1), (G.x0 + G.x1) / 2, G.h / 2, (G.z0 + G.z1) / 2);
    const front = this.add(new T.PlaneGeometry(G.x1 - G.x0, (G.x1 - G.x0) / 3), new T.MeshBasicNodeMaterial({ map: this.t('hawker.webp', 0) }), (G.x0 + G.x1) / 2, (G.x1 - G.x0) / 6, G.z1 + 0.06); void front;
    // the Helix Bridge: a walkway wrapped in two steel spirals
    const steel = this.toon(this.t('steel.webp', 8, 1), 0xe8f0f8, 0.3), A = new T.Vector3(...HELIX.a), B = new T.Vector3(...HELIX.b), ax = B.clone().sub(A), L = ax.length(); ax.normalize();
    const side = new T.Vector3(-ax.z, 0, ax.x), up = new T.Vector3(0, 1, 0);
    for (const ph of [0, PI]) { const pts: T.Vector3[] = []; for (let k = 0; k <= 160; k++) { const u = k / 160, a = u * PI * 14 + ph; pts.push(A.clone().addScaledVector(ax, u * L).addScaledVector(side, Math.cos(a) * HELIX.r).addScaledVector(up, Math.sin(a) * HELIX.r)); } this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 320, 0.22, 6), steel, 0, 0, 0); }
    const walk = this.add(this.boxGeo(L, 0.5, 4, 4), this.toon(this.t('plaza.webp'), 0xf0f0f0, 0.1), (A.x + B.x) / 2, A.y - 1.6, (A.z + B.z) / 2); walk.rotation.y = -Math.atan2(ax.z, ax.x);
    // the Merlion: lion head, fish body, the spout of water arcing into the bay
    const stone = this.toon(null, 0xf6f2ea, 0.35), mx = MERLION.x, mz = MERLION.z;
    this.add(new T.CylinderGeometry(3.2, 3.6, 3, 20), this.toon(this.t('plaza.webp'), 0xd8d0c4, 0), mx, 1.5, mz);
    const body = this.add(new T.LatheGeometry([[0.1, 0], [2.2, 0.4], [2.6, 2], [2.1, 4.5], [1.6, 6], [1.2, 6.6]].map(([a, b]) => new T.Vector2(a, b)), 20), stone, mx, 3, mz); void body;
    const head = this.add(new T.SphereGeometry(1.9, 20, 14), stone, mx + 0.6, 10.8, mz); head.scale.set(1.15, 1, 1);
    const mane = this.add(new T.TorusGeometry(1.9, 0.7, 10, 24), stone, mx + 0.1, 10.8, mz); mane.rotation.y = PI / 2;
    this.add(new T.ConeGeometry(0.9, 2.4, 12), stone, mx - 1.2, 4.6, mz + 1.8).rotation.set(0.6, 0, -0.5);
    const jet: T.Vector3[] = []; for (let k = 0; k <= 20; k++) { const u = k / 20; jet.push(new T.Vector3(mx + 2.6 + u * 16, 10.4 + 2.5 * Math.sin(u * PI * 0.8) - u * u * 10, mz)); }
    this.add(new T.TubeGeometry(new T.CatmullRomCurve3(jet), 40, 0.35, 8), new T.MeshBasicNodeMaterial({ color: 0xd8f6ff, transparent: true, opacity: 0.7 }), 0, 0, 0);
    // Gardens by the Bay: the Supertrees, steel trunks and wide purple canopies
    const trunk = this.toon(this.t('supertree.webp', 2, 6), 0xffffff, 0.3), crown = this.toon(this.t('supertree.webp', 6, 1), 0xf0c0ff, 0.4, { side: T.DoubleSide });
    for (const [x, z, h] of SUPERTREES) { this.add(new T.CylinderGeometry(1.6, 2.6, h, 12), trunk, x, h / 2, z); this.add(new T.CylinderGeometry(8, 1.6, 4, 20, 1, true), crown, x, h - 1, z); }
    this.add(new T.CircleGeometry(60, 40).rotateX(-PI / 2), this.toon(null, 0x6fae5c, 0), 158, 0.03, 50, true);
    // the Marina South site: the site office and the tower crane the worker hangs from
    this.add(this.boxGeo(SITE.x1 - SITE.x0, SITE.h, SITE.z1 - SITE.z0, 3), this.toon(this.t('panel.webp'), 0xffffff, 0.1), (SITE.x0 + SITE.x1) / 2, SITE.h / 2, (SITE.z0 + SITE.z1) / 2);
    const lat = this.toon(this.t('lattice.webp', 1, 12), 0xffffff, 0.2, { alphaTest: 0.4, side: T.DoubleSide }), jibL = CRANE.z - CRANE.tip[2] + 14;
    this.add(new T.BoxGeometry(3, CRANE.h, 3), lat, CRANE.x, CRANE.h / 2, CRANE.z);
    const jibM = this.toon(this.t('lattice.webp', 14, 1), 0xffffff, 0.2, { alphaTest: 0.4, side: T.DoubleSide }); const jib = this.add(new T.BoxGeometry(2.2, 2.2, jibL), jibM, CRANE.x, CRANE.h + 1, (CRANE.tip[2] + CRANE.z + 12) / 2); void jib;
    this.add(new T.BoxGeometry(4, 3, 4), this.toon(this.t('hazard.webp'), 0xffffff, 0.1), CRANE.x, CRANE.h + 3, CRANE.z);
    this.hookLine = this.add(new T.CylinderGeometry(0.06, 0.06, 1, 6), this.toon(null, 0x222222, 0), CRANE.tip[0], 0, CRANE.tip[2]);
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

  /** a painted sprite at its own width-to-height, `h` metres tall */
  private art(n: string, h: number) { const s = this.sprite(`${n}.webp`, h); s.scale.set(h * (ASPECT[n] ?? 1), h, 1); return s; }
  /** Free Flight's things, built once and hidden in the story */
  private freeMarks(ringM: T.MeshBasicNodeMaterial) {
    const S = this.scene, padM = this.toon(this.t('pad.webp', 0), 0xffffff, 0.2, { transparent: true }), keep = (o: T.Object3D) => { o.visible = false; this.freeOnly.push(o); return o; };
    for (const p of ROOF_PADS) keep(this.add(new T.CircleGeometry(p.r, 40).rotateX(-PI / 2), padM, p.x, p.y + 0.06, p.z, true));
    // Satay by the Bay and Lau Pa Sat: the stall rows the satay snatchers also raid, with the painted hawker board on the front
    for (const s of STALLS.slice(1)) {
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
    // hoops: before a run, each course's start hoop (the picked one brighter); during a run the next bright and the one after faint
    this.hoops.forEach((hs, ci) => {
      const id = COURSES[ci].id;
      hs.forEach((m, i) => {
        const run = c && c.id === id, on = run ? i >= c.n && i <= c.n + 1 : !c && i === 0, mat = m.material as T.MeshBasicNodeMaterial; m.visible = !!on;
        if (!on) return; const next = run ? i === c.n : g.guide === id || !g.guide; mat.opacity = next ? 1 : 0.35; mat.color.setHex(run ? 0xffffff : 0xffe39a); m.scale.setScalar(next ? 13 + Math.sin(t * 4) * 0.6 : 11);
      });
    });
    this.tokens.forEach((s, i) => { const on = !g.save.tokens.includes(i); s.visible = on; if (on) { const w = Math.cos(t * 2.4 + i); s.scale.set(2.2 * ASPECT.token * Math.max(0.12, Math.abs(w)), 2.2, 1); s.position.y = TOKENS[i][1] + Math.sin(t * 1.8 + i) * 0.3; } });
    // the event's figure: stuck (two frames, struggling), falling (fast frames), held in the hero's arms, or in the water
    for (const s of Object.values(this.items)) s.visible = false; this.kid.visible = false; this.callMark.visible = false;
    if (!e) return;
    const [mx, my, mz] = e.kind === 'pack' || e.kind === 'runaway' ? [e.cx, e.cy, e.cz] : [e.hx, e.hy, e.hz];
    if (e.t < 240 && e.item !== 'held' && Math.hypot(mx - h.x, mz - h.z) > 14) { this.callMark.visible = true; this.callMark.position.set(mx, my, mz); this.callMark.lookAt(this.cam.position); this.callMark.scale.setScalar(1 + Math.sin(t * 6) * 0.08 + (240 - e.t) / 480); (this.callMark.material as T.MeshBasicNodeMaterial).opacity = Math.min(1, (240 - e.t) / 60); }
    if (e.kind === 'pack' || e.kind === 'runaway') return;
    const base = e.kind === 'fall' ? 'tourist' : e.kind, [fx, fz] = fwdOf(h.yaw);
    if (e.item === 'held') { const s = this.items[`${base}-held`]; s.visible = true; s.position.set(h.x + fx * 0.7, h.y + 1.0, h.z + fz * 0.7); }
    else if (e.item === 'splash') { const s = this.items['tourist-wave']; s.visible = true; s.position.set(e.x, e.y + 1, e.z); }
    else { const fast = e.item === 'fall', frame = Math.floor(t * (fast ? 8 : 2.5)) % 2 ? 'b' : 'a', s = this.items[`${base}-${e.kind === 'fall' ? 'fall' : 'stuck'}-${frame}`]; s.visible = true; s.position.set(e.x, e.y, e.z); s.material.rotation = fast ? Math.sin(t * 6) * 0.3 : Math.sin(t * 2) * 0.08; }
    if (e.kind === 'kite' && e.pad) { const p = g.padOf(e.pad); this.kid.visible = true; this.kid.position.set(p.x + 1.5, p.y + 1.2 + Math.abs(Math.sin(t * 5)) * 0.25, p.z); }
  }
  private puff(n: string, x: number, y: number, z: number, size: number, life: number, v = new T.Vector3(), grow = 1) {
    const s = this.sprite(n, size, 0xffffff, n !== 'fx-boom.webp'); s.position.set(x, y, z); this.scene.add(s); this.fx.push({ s, life, max: life, v, grow });
  }
  event(e: Ev, g: SkylineGame) {
    const h = g.hero;
    if (e.k === 'ring') { const [x, y, z] = RINGS[e.n - 1]; for (let k = 0; k < 10; k++) this.puff('fx-spark.webp', x, y, z, 2, 0.7, new T.Vector3(Math.cos(k * 0.63) * 9, Math.sin(k * 0.63) * 9, 0).applyAxisAngle(new T.Vector3(0, 1, 0), this.rings[e.n - 1].rotation.y)); }
    else if (e.k === 'hit') { if (e.kill) { this.puff('fx-boom.webp', e.x, e.y, e.z, e.boss ? 9 : 6, 0.7); this.shake = e.boss ? 0.5 : 0.2; } else { this.puff('fx-spark.webp', e.x, e.y, e.z, e.boss ? 6 : 4, 0.45); this.puff('fx-boom.webp', e.x, e.y, e.z, e.boss ? 3 : 2, 0.25); this.shake = Math.max(this.shake, 0.08); } }
    else if (e.k === 'armor') this.puff('fx-spark.webp', BOSS.x, BOSS.cab, BOSS.z + 4, 3, 0.25);
    else if (e.k === 'hurt' || e.k === 'ko') { this.shake = 0.5; this.puff('fx-boom.webp', h.x, h.y + 1.2, h.z, 2.5, 0.4); }
    else if (e.k === 'land' || e.k === 'takeoff') for (let k = 0; k < 6; k++) this.puff('fx-thrust.webp', h.x, h.y + 0.2, h.z, 1.2, 0.5, new T.Vector3(Math.cos(k) * 4, 0.5, Math.sin(k) * 4));
    else if (e.k === 'deliver' && g.free) { const ev = (g as FreeFlight).event, n = ev?.kind === 'cat' ? 'cat-safe' : ev?.kind === 'fall' ? 'tourist-wave' : ''; const [fx, fz] = fwdOf(h.yaw); if (n) this.show(n, h.x + fx * 1.6, h.y + 1.3, h.z + fz * 1.6, 2.2); for (let k = 0; k < 12; k++) this.puff('fx-spark.webp', h.x, h.y + 1.5, h.z, 1.4, 0.9, new T.Vector3(Math.cos(k * 0.52) * 5, 4 + (k % 3), Math.sin(k * 0.52) * 5)); }
    else if (e.k === 'catch' || e.k === 'deliver' || e.k === 'clear') for (let k = 0; k < 12; k++) this.puff('fx-spark.webp', h.x, h.y + 1.5, h.z, 1.4, 0.9, new T.Vector3(Math.cos(k * 0.52) * 5, 4 + (k % 3), Math.sin(k * 0.52) * 5));
    else if (e.k === 'splash') { const w = g.free ? (g as FreeFlight).event : g.worker; if (w) this.puff('fx-thrust.webp', w.x, 1, w.z, 5, 0.7, new T.Vector3(0, 3, 0)); }
    else if (e.k === 'hoop' || e.k === 'course' || e.k === 'finish') { for (let k = 0; k < 10; k++) this.puff('fx-spark.webp', h.x, h.y + BODY_Y, h.z, 2, 0.7, new T.Vector3(Math.cos(k * 0.63) * 8, Math.sin(k * 0.63) * 8, 0).applyAxisAngle(new T.Vector3(0, 1, 0), h.yaw)); }
    else if (e.k === 'token' || e.k === 'roof') for (let k = 0; k < 8; k++) this.puff('fx-spark.webp', h.x, h.y + BODY_Y, h.z, 1.2, 0.6, new T.Vector3(Math.cos(k * 0.8) * 4, 3, Math.sin(k * 0.8) * 4));
    else if (e.k === 'strike' && e.a === 'slam') { this.shake = 0.6; const b = g.boss!; for (let k = 0; k < 8; k++) this.puff('fx-thrust.webp', b.tx, 1, b.tz, 5, 0.8, new T.Vector3(Math.cos(k * 0.8) * 9, 6, Math.sin(k * 0.8) * 9)); }
    else if (e.k === 'phase') { this.shake = 0.6; this.slam.visible = false; this.sweep.visible = false; this.puff('fx-boom.webp', BOSS.x, BOSS.cab, BOSS.z, 12, 0.8); }
    else if (e.k === 'win') { this.shake = 0.8; for (let k = 0; k < 6; k++) this.puff('fx-boom.webp', BOSS.x + Math.cos(k) * 6, 10 + k * 4, BOSS.z + Math.sin(k) * 6, 10, 1 + k * 0.15); }
  }
  /** start a fresh stage: clear the leftovers */
  reset() { for (const f of this.fx) this.scene.remove(f.s); this.fx = []; for (const q of this.shows) this.scene.remove(q.s); this.shows = []; for (const o of this.freeOnly) o.visible = false; for (const hs of this.hoops) for (const m of hs) m.visible = false; for (const s of this.tokens) s.visible = false; for (const s of Object.values(this.items)) s.visible = false; this.kid.visible = this.callMark.visible = false; for (const [, d] of this.drones) this.scene.remove(d.root); this.drones.clear(); for (const [, s] of this.shots) this.scene.remove(s); this.shots.clear(); this.slam.visible = this.sweep.visible = false; }

  /** where a point is on screen (0..1), whether it is in front of the camera, and how far */
  screen(x: number, y: number, z: number): Mark {
    this.tmp.set(x, y, z).applyMatrix4(this.cam.matrixWorldInverse); const behind = this.tmp.z > 0, dist = this.tmp.length(); this.tmp.set(x, y, z).project(this.cam);
    let sx = (this.tmp.x + 1) / 2, sy = (1 - this.tmp.y) / 2; if (behind) { sx = 1 - sx; sy = 1 - sy; }
    return { x: sx, y: sy, on: !behind && sx > 0.04 && sx < 0.96 && sy > 0.06 && sy < 0.94, behind, dist };
  }
  heroMark(g: SkylineGame) { const h = g.hero; return this.screen(h.x, h.y + 2.6, h.z); }

  render(g: SkylineGame, dt: number) {
    this.now += dt; const t = this.now, h = g.hero, inp = g.input;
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
    // the worker on the crane hook, falling, or held in the hero's arms
    const w = g.free ? null : g.worker; this.worker.visible = !!w && w.state !== 'held' && w.state !== 'safe' && g.stage === 3; this.held.visible = !!w && w.state === 'held';
    if (w) { this.worker.position.set(w.x, w.y, w.z); this.worker.material.rotation = w.state === 'fall' ? Math.sin(t * 6) * 0.3 : Math.sin(t * 2) * 0.1; const [fx, fz] = fwdOf(h.yaw); this.held.position.set(h.x + fx * 0.7, h.y + 1.0, h.z + fz * 0.7); }
    const hookTo = w && (w.state === 'hang' || w.state === 'splash') && g.stage === 3 ? w.y + 1.6 : CRANE.tip[1] - 5; this.hookLine.scale.y = CRANE.tip[1] - hookTo; this.hookLine.position.y = (CRANE.tip[1] + hookTo) / 2;
    // rings: the next one bright and turning, the one after faint, the rest hidden
    this.rings.forEach((m, i) => { const on = !g.free && g.stage === 0 && g.active && i >= g.rings && i <= g.rings + 1; m.visible = on; (m.material as T.MeshBasicNodeMaterial).opacity = i === g.rings ? 1 : 0.35; m.scale.setScalar(i === g.rings ? 15 + Math.sin(t * 4) * 0.6 : 13); });
    // the goal pad glows
    const goal = g.goal(); for (const [id, m] of this.padGlow) { const p = g.padOf(id) ?? padById(id); m.visible = !!g.pads.find((q) => q.id === id) && goal.kind === 'pad' && Math.abs(goal.x - p.x) < 0.1 && Math.abs(goal.z - p.z) < 0.1; m.scale.y = 1 + Math.sin(t * 5) * 0.15; }
    this.beacon.visible = !g.free && !g.active && !g.won; if (this.beacon.visible) { const [bx, by, bz] = STAGES[g.stage].beacon; this.beacon.position.set(bx, by, bz); const hl = this.beacon.getObjectByName('halo')!; hl.lookAt(this.cam.position); hl.scale.setScalar(1 + Math.sin(t * 3) * 0.08); }
    if (g.free) this.drawFree(g as FreeFlight, t);
    for (const q of this.shows) { q.life -= dt; q.s.position.y += dt * 0.4; q.s.material.opacity = Math.min(1, q.life); }
    this.shows = this.shows.filter((q) => { if (q.life > 0) return true; this.scene.remove(q.s); return false; });
    this.drawDrones(g, dt); this.drawBoss(g, dt); this.drawShots(g, t);
    for (const f of this.fx) { f.life -= dt; f.s.position.addScaledVector(f.v, dt); if (f.grow) f.s.scale.multiplyScalar(1 + f.grow * dt); (f.s.material as T.Material).opacity = Math.min(1, (f.life / f.max) * 2); }
    this.fx = this.fx.filter((f) => { if (f.life > 0) return true; this.scene.remove(f.s); return false; });
    // the camera: locked behind the hero, looking where the hero looks; pulled in if a building is in the way
    const [fx, fz] = fwdOf(h.yaw), cx = h.x + BODY_Y * 0, cy = h.y + BODY_Y, cz = h.z; let want = CAM_BACK;
    for (let k = 1; k <= 12; k++) { const d = (CAM_BACK * k) / 12; const px = cx - fx * d, py = cy + (CAM_UP * k) / 12, pz = cz - fz * d; if (insideSolid(px, py, pz, 0.5, g.solids) || (g.boss && g.stage === 4 && py < BOSS.cab + 10 && Math.hypot(px - BOSS.x, pz - BOSS.z) < BOSS.r + 5)) { want = Math.max(2.2, d - 0.8); break; } }
    this.camPull = want < this.camPull ? want : damp(this.camPull, want, 3, dt); const kk = this.camPull / CAM_BACK;
    this.shake = Math.max(0, this.shake - dt); const j = this.shake * 0.4;
    // looking down: holding C, or nearing a goal below (a pad, the falling worker), the camera rises a little and tips down so it shows
    const q = g.goal(), below = (q.kind === 'pad' || q.kind === 'worker') && q.y < h.y - 2 && Math.hypot(q.x - h.x, q.z - h.z) < 30;
    this.look = damp(this.look, g.input?.down || below ? 1 : 0, 2.5, dt);
    this.cam.position.set(cx - fx * this.camPull + Math.sin(t * 61) * j, Math.max(0.8, cy + CAM_UP * kk + this.look * 3 + Math.cos(t * 53) * j), cz - fz * this.camPull);
    this.cam.lookAt(cx + fx * 8, cy + 1.2 - this.look * 6, cz + fz * 8); this.cam.updateMatrixWorld();
    // a camera squeezed right up against the hero (a wall behind) would see only the back of the head: hide the hero instead
    this.heroes[this.shown].root.visible = this.camPull > 2.8;
    for (const o of this.drones.values()) o.root.visible = o.root.position.distanceTo(this.cam.position) > 3.2;
    this.sun.position.set(h.x + 40, h.y + 70, h.z + 25); this.sun.target.position.set(h.x, h.y, h.z); this.sun.target.updateMatrixWorld();
    this.r.info.reset(); this.pipe.render();
  }
  private drawDrones(g: SkylineGame, dt: number) {
    const seen = new Set<number>();
    for (const d of g.drones) {
      seen.add(d.id); let o = this.drones.get(d.id);
      if (!o) { o = this.bot(this.droneG, 2.2); const sat = this.sprite('satay.webp', 1.6); sat.position.set(0, -0.62, 0); o.root.add(sat); o.satay = sat; const par = this.art('parcel', 1.5); par.position.set(0, -0.7, 0); o.root.add(par); o.parcel = par; const gl = this.sprite('fx-warn.webp', 1.6, 0xffffff, true); gl.position.set(0, 0, 0.5); o.root.add(gl); o.glow = gl; this.drones.set(d.id, o); }
      o.root.position.set(d.x, d.y, d.z); o.root.rotation.y = d.face; o.satay!.visible = d.satay && !d.parcel && d.state !== 'defeat'; o.parcel!.visible = !!d.parcel && d.state !== 'defeat'; o.glow!.visible = d.state === 'windup'; if (o.glow!.visible) o.glow!.material.rotation += dt * 6;
      this.play(o, DRONE_CLIPS[d.state], d.state === 'defeat' || d.state === 'hurt' ? (d.state === 'defeat' ? 50 : 14) : 0); o.mixer.update(dt);
    }
    for (const [id, o] of this.drones) if (!seen.has(id)) { this.scene.remove(o.root); this.drones.delete(id); }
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
