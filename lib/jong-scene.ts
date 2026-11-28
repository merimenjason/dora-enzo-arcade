// Jong: drawing only. Three.js on the WebGPU renderer (it falls back to WebGL 2 by itself). Everything solid comes from
// Blender as .glb (art/blender/): Dora and Enzo in their lion-dancer tunics (one clip per action), the lion (a big round
// head with eyelids, mirror, horn, jaw, crest and beard on bones, and a long scaled body cloth on a chain of bones with a
// hem bone down each side), and the set kit (slim steel poles, crossbars, the skirted stage, the red mat, the Peranakan
// shophouse row, a void deck pillar, lanterns, the drum, the firecrackers and the lettuce gantry). Codex painted the
// textures (silk scales, fur, floor tiles, paper scraps), the backdrops, the crowd and band cut-outs and the effect
// sprites. Each stage builds its own poles and dressing from that one kit: Joo Chiat in the afternoon, a void deck at
// noon, Joo Chiat after dark.
// The lion's head rides above Dora's head on her raised paws; its cloth is bent every frame from the back of the head
// over Enzo to his tail, and springs swing the hem, the crest, the beard and the ears as it moves. Figures and the lion
// are toon-shaded with ink outlines and a soft rim of light; the chinchillas wear a painted fur texture over their colour.
// The camera sits low beside and a little in front of the lion, so its face, the dancers' legs and the height of the
// poles all read, swings round to show the poles you can pick, and to the side for a jump. Rules in lib/jong-game.ts.
import * as T from 'three/webgpu';
import { toonOutlinePass, texture, uv, normalView, normalLocal, positionLocal, positionViewDirection, dot, float, pow, mix, smoothstep, max as tmax, vec3 } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DORA_CLIP, ENZO_CLIP, LION_CLIP, STAGES, TPS, type Dir, type Ev, type JongGame, type Pole, type Stage } from './jong-game';

const PI = Math.PI;
const art = (n: string) => `/art/jong/${n}`;
/** the figures are modelled about a metre tall; on the poles they stand at this scale */
const FIG = 0.82;
/** the lion's head and cloth, at this scale its head is about the size of a dancer's upper body */
const LION = 0.92;
const TAIL_TIP = -1.2; // how far Enzo's tail is swung down and back, out from under the cloth (it is also turned 0.55 to one side so it clears the lion's tuft)
/** where each pole stands in the world: forward in the engine is -Z here */
const W = (x: number, z: number) => new T.Vector3(x, 0, -z);
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** a small seeded random, so each stage's scattered paper lies the same way every time */
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

type Fig = { root: T.Object3D; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; bones: Map<string, T.Bone> };
type Fx = { s: T.Sprite; life: number; max: number; v: T.Vector3; grow: number; spin: number; fade: boolean };
type Spring = { x: number; v: number };
export type Marker = { dir: Dir; x: number; y: number; sel: boolean; kind: string; on: boolean };

/** the look of each stage: sky, fog and light */
const LOOK = {
  shop: { sky: 0x9cc8ef, fog: 0xc6dcef, hemi: [0xfff4e6, 0xb06a52, 1.6], sun: [0xfff1d8, 2.4], lantern: 0x801008, back: 'backdrop.webp' },
  voiddeck: { sky: 0xbfd8ea, fog: 0xd6e2ea, hemi: [0xffffff, 0x9c8a78, 1.9], sun: [0xfffaf0, 1.5], lantern: 0x801008, back: 'voiddeck.webp' },
  evening: { sky: 0x1d2448, fog: 0x2a2a4a, hemi: [0xb9c4ff, 0x7a3020, 0.95], sun: [0xffb070, 1.3], lantern: 0xff3a1a, back: 'dusk.webp' },
} as const;

export class JongScene {
  backend: 'webgpu' | 'webgl2' = 'webgl2';
  private renderer: T.WebGPURenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(42, 16 / 9, 0.1, 400);
  private pipe!: T.RenderPipeline; private loader = new GLTFLoader(); private tex = new T.TextureLoader();
  private ramp!: T.DataTexture; private dora!: Fig; private enzo!: Fig; private lion!: Fig; private setRoot!: T.Object3D;
  private stage: Stage = STAGES[0]; private P: Pole[] = STAGES[0].poles; private stageG = new T.Group();
  private lettuce!: T.Object3D; private lettuceHome = new T.Vector3();
  private poles: { g: T.Group; cap: T.Object3D; h: number }[] = []; private marks: T.Sprite[] = []; private rings: T.Mesh[] = []; private halos: T.Mesh[] = [];
  private crackers: { o: T.Object3D; at: number; burn: number }[] = []; private cat!: T.Sprite; private coon!: T.Sprite; private catTex: T.Texture[] = []; private coonTex: T.Texture[] = [];
  private crowd: { m: T.Mesh; y: number; ph: number }[] = []; private cheerT = -9;
  private fx: Fx[] = []; private fxTex: Record<string, T.Texture> = {}; private paperMat: T.Material[] = [];
  private camPos = new T.Vector3(0, 4, 6); private camLook = new T.Vector3(0, 1, -2); private camInit = false;
  private yaw = PI; private shake = 0; private now = 0; private plucked = false; private tmp = new T.Vector3();
  private sun!: T.DirectionalLight; private hemi!: T.HemisphereLight; private back!: T.Mesh; private backMats: Record<string, T.Material> = {};
  private street = new T.Group(); private voiddeck = new T.Group(); private lanternMats: T.MeshStandardNodeMaterial[] = [];
  private clothRest = new Map<string, { q: T.Quaternion; dir: T.Vector3 }>();
  /** bones the springs move, with their rest turn, put back before each frame's clip */
  private springRest = new Map<T.Bone, T.Quaternion>();
  private sp = { side: { x: 0, v: 0 } as Spring, up: { x: 0, v: 0 } as Spring, fore: { x: 0, v: 0 } as Spring, last: new T.Vector3(), vel: new T.Vector3(), init: false };
  private enzoTail: T.Quaternion | null = null; private tailE = new T.Euler();
  private flick = { t: 0, side: 1, next: 2 };
  /** a fixed orbit round the lion for screenshots and checks: azimuth and elevation in degrees, distance in metres */
  debugCam: { az: number; el: number; dist: number } | null = null;
  private camSide = 1;

  static async create(canvas: HTMLCanvasElement) {
    const r = new T.WebGPURenderer({ canvas, antialias: true });
    await r.init();
    const s = new JongScene(r); await s.load(); s.resize(); return s;
  }
  private constructor(r: T.WebGPURenderer) {
    this.renderer = r;
    this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene.background = new T.Color(0x9cc8ef);
    this.scene.fog = new T.Fog(0xc6dcef, 30, 90);
    this.ramp = new T.DataTexture(new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1);
    this.ramp.minFilter = this.ramp.magFilter = T.NearestFilter; this.ramp.generateMipmaps = false; this.ramp.needsUpdate = true;
    this.hemi = new T.HemisphereLight(0xfff4e6, 0xb06a52, 1.6); this.scene.add(this.hemi);
    const sun = new T.DirectionalLight(0xfff1d8, 2.4); sun.position.set(6, 12, 5); sun.target.position.set(0, 0, -4);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 40; sun.shadow.bias = -0.0008;
    this.scene.add(sun, sun.target); this.sun = sun;
    this.pipe = new T.RenderPipeline(r);
    this.pipe.outputNode = toonOutlinePass(this.scene, this.cam, new T.Color(0x2a120c), 0.0032);
    this.loader.setMeshoptDecoder(MeshoptDecoder);
  }
  resize() {
    const c = this.renderer.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1.2 ? 56 : 42; this.cam.updateProjectionMatrix();
  }
  dispose() { this.renderer.dispose(); }

  // ---------------------------------------------------------------- loading
  private t(n: string, rep = 0) {
    const t = this.tex.load(art(n)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); }
    return t;
  }
  private toon(c: T.Color, map?: T.Texture) { const m = new T.MeshToonNodeMaterial({ color: c, gradientMap: this.ramp }); if (map) { m.map = map; m.color.setScalar(1); } return m; }
  /** a soft rim of light round a figure's edge, so the white and grey fur stands off the sky and the steel */
  private rim(m: T.MeshToonNodeMaterial, strength: number, rgb = 0xfff0d8) {
    const f = pow(float(1).sub(tmax(dot(normalView, positionViewDirection), float(0))), float(2.6));
    const c = new T.Color(rgb);
    (m as unknown as { emissiveNode: unknown }).emissiveNode = vec3(c.r, c.g, c.b).mul(f.mul(strength)); // any node material takes an emissive node
  }
  /** the painted fur laid over a chinchilla's own colour (cream for Dora, grey for Enzo), brightened so it only adds texture */
  private furOver(m: T.MeshToonNodeMaterial, base: T.Color, fur: T.Texture) {
    const tx = texture(fur, uv().mul(3)).rgb;
    m.colorNode = vec3(base.r, base.g, base.b).mul(mix(vec3(1, 1, 1), tx.mul(1.3), float(0.55)));
  }
  /** swap a glTF's materials for the game's: toon (outlined) on figures and the lion, plain lit on the set */
  private dress(root: T.Object3D, who: 'chin' | 'lion' | 'set') {
    const maps: Record<string, T.Texture> = {
      silk: this.t('silk.webp', 0), face: this.t('lionface.webp'), fur: this.t('lionfur.webp', 0), scales: this.t('scales.webp', 0),
      facade: this.t('facade.webp'), mat: this.t('mat.webp', 0), cracker: this.t('firecracker.webp', 0),
    };
    for (const k of ['silk', 'fur', 'mat', 'cracker', 'scales']) { maps[k].wrapS = maps[k].wrapT = T.RepeatWrapping; }
    const chinFur = this.t('fur.webp'); chinFur.wrapS = chinFur.wrapT = T.RepeatWrapping;
    root.traverse((o) => {
      const m = o as T.Mesh; if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = who === 'set';
      const old = m.material as T.MeshStandardMaterial, n = old.name;
      if (n === 'whisker' || n === 'shine' || n === 'mirror' || n === 'glint') { m.material = new T.MeshBasicNodeMaterial({ color: n === 'whisker' ? old.color : new T.Color(n === 'mirror' ? 0xeaf4ff : 0xffffff) }); m.castShadow = false; return; }
      if (who === 'chin') {
        const mt = this.toon(old.color.clone());
        if (n === 'fur' || n === 'belly') { this.furOver(mt, old.color.clone(), chinFur); this.rim(mt, 0.55); }
        else if (n === 'eye') { mt.color.setHex(0x1a0d0a); }
        else this.rim(mt, 0.25);
        m.material = mt; return;
      }
      if (who === 'lion') {
        const mt = this.toon(old.color.clone(), maps[n]); this.rim(mt, n === 'fur' ? 0.5 : 0.3, 0xffe6b0);
        // the painted face is mapped flat from the front, so it smears where the panel turns away: fade to the silk there, mapped from the side
        if (n === 'face') mt.colorNode = mix(texture(maps.silk, positionLocal.zy.mul(2.5)).rgb, texture(maps.face, uv()).rgb, smoothstep(float(0.55), float(0.85), normalLocal.z));
        m.material = mt; return;
      }
      const p: T.MeshStandardNodeMaterialParameters = { color: old.color.clone(), roughness: old.roughness, metalness: Math.min(0.45, old.metalness), map: maps[n] ?? null };
      if (maps[n]) p.color = new T.Color(1, 1, 1);
      if (n === 'lantern') { p.emissive = new T.Color(0x801008); }
      if (n === 'steel') { p.color = new T.Color(0xc4c9d2); p.roughness = 0.25; p.metalness = 0.6; }
      if (n === 'gold' || n === 'cymbal') { p.roughness = 0.35; p.metalness = 0.5; p.emissive = new T.Color(0x3a2400); }
      const mt = new T.MeshStandardNodeMaterial(p); mt.name = n; if (n === 'lantern') this.lanternMats.push(mt);
      m.material = mt;
    });
  }
  private fig(g: GLTF, who: 'chin' | 'lion'): Fig {
    const root = g.scene; this.dress(root, who);
    const mixer = new T.AnimationMixer(root), actions = new Map<string, T.AnimationAction>();
    for (const c of g.animations) { const a = mixer.clipAction(c); a.timeScale = 0; a.setLoop(T.LoopRepeat, Infinity); actions.set(c.name, a); }
    const bones = new Map<string, T.Bone>(); // glTF names lose their dots in three.js (arm.L arrives as armL), so look bones up without them
    root.traverse((o) => { if ((o as T.Bone).isBone) bones.set(o.name.replace(/\./g, ''), o as T.Bone); });
    root.scale.setScalar(who === 'lion' ? LION : FIG); this.scene.add(root);
    return { root, mixer, actions, cur: '', bones };
  }
  /** bone positions in the world, for checking the rig lines up */
  probe() {
    const out: Record<string, number[]> = {}; const v = new T.Vector3();
    for (const [who, f] of [['dora', this.dora], ['enzo', this.enzo], ['lion', this.lion]] as const) for (const [n, b] of f.bones) { if (/^hem/.test(n)) continue; b.getWorldPosition(v); out[`${who}.${n}`] = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; }
    out.yaw = [this.yaw]; return out;
  }
  /** the clip names in each figure's .glb, for the tests */
  clips() { return { dora: [...this.dora.actions.keys()], enzo: [...this.enzo.actions.keys()], lion: [...this.lion.actions.keys()] }; }
  /** which clip each figure is playing now, for the tests */
  /** browser tests and screenshots: hide one figure to look at the others */
  show(which: 'dora' | 'enzo' | 'lion', on: boolean) { this[which].root.visible = on; }
  playing() { return { dora: this.dora.cur, enzo: this.enzo.cur, lion: this.lion.cur }; }
  /** which stage the set is dressed for, for the tests */
  get stageKey() { return this.stage.key; }

  private piece(n: string) { const o = this.setRoot.getObjectByName(n); if (!o) throw new Error(`set piece ${n} missing`); o.position.set(0, 0, 0); return o; }
  private put(n: string, x: number, y: number, z: number, ry = 0, sc = 1, into: T.Object3D = this.scene) { const o = this.piece(n).clone(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); into.add(o); return o; }

  private async load() {
    const [d, e, l, s] = await Promise.all(['dora', 'enzo', 'lion', 'set'].map((n) => this.loader.loadAsync(art(`${n}.glb`))));
    this.dora = this.fig(d, 'chin'); this.enzo = this.fig(e, 'chin'); this.lion = this.fig(l, 'lion');
    this.lion.root.traverse((o) => { o.frustumCulled = false; });
    // the cloth bones' rest frames, relative to the lion, so bending them keeps the cloth the right way up
    this.lion.root.updateMatrixWorld(true);
    const qInv = this.lion.root.getWorldQuaternion(new T.Quaternion()).invert();
    for (const [n, b] of this.lion.bones) if (/^cloth\d|^tail$/.test(n)) { const q = qInv.clone().multiply(b.getWorldQuaternion(new T.Quaternion())); this.clothRest.set(b.name, { q, dir: new T.Vector3(0, 1, 0).applyQuaternion(q) }); }
    for (const [n, b] of this.lion.bones) if (/^(hem|crest|beard|ear)/.test(n)) this.springRest.set(b, b.quaternion.clone());
    this.dress(s.scene, 'set'); this.setRoot = s.scene;
    const put = this.put.bind(this);

    // ---- the street (Joo Chiat): warm paving, painted five-foot-way tiles, shophouse rows with a colonnade in front
    const S = this.street; this.scene.add(S, this.voiddeck);
    const ground = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardNodeMaterial({ color: 0xcdb8a2, roughness: 0.95 })); ground.rotation.x = -PI / 2; ground.position.y = -0.01; ground.receiveShadow = true; S.add(ground);
    const floor = this.t('floor.webp'); floor.wrapS = floor.wrapT = T.RepeatWrapping; floor.repeat.set(36, 4);
    for (const [x, z, ry] of [[0, -17.2, 0], [-9.0, -4, PI / 2], [9.0, -4, -PI / 2]] as const) {
      const strip = new T.Mesh(new T.PlaneGeometry(36, 3.2), new T.MeshStandardNodeMaterial({ map: floor, roughness: 0.5 })); strip.rotation.set(-PI / 2, 0, ry); strip.position.set(x, 0.005, z); strip.receiveShadow = true; S.add(strip);
    }
    const row = (x: number, z: number, ry: number) => {
      for (const n of ['facade', 'facade-trim', 'roof']) put(n, x, 0, z, ry, 1, S);
      // the five-foot way: square columns out front under a deep ledge, so the row has depth, not a flat painting
      const out = new T.Vector3(Math.sin(ry), 0, Math.cos(ry)), along = new T.Vector3(Math.cos(ry), 0, -Math.sin(ry));
      for (const k of [-4.6, -1.55, 1.55, 4.6]) { const c = put('pillar', x + out.x * 1.9 + along.x * k, 0, z + out.z * 1.9 + along.z * k, ry, 1, S); c.scale.set(0.45, 1.05, 0.45); }
      const ledge = new T.Mesh(new T.BoxGeometry(10.5, 0.35, 2.2), new T.MeshStandardNodeMaterial({ color: 0xf2e8d6, roughness: 0.8 })); ledge.position.set(x + out.x * 1.05, 3.55, z + out.z * 1.05); ledge.rotation.y = ry; ledge.castShadow = true; S.add(ledge);
    };
    for (const x of [-10.5, 0, 10.5]) row(x, -19, 0);
    for (const z of [-22.5, -12, -1.5, 9, 19.5]) { row(-10.8, z, PI / 2); row(10.8, z, -PI / 2); }
    for (const x of [-10.5, 0, 10.5]) row(x, 24, PI);
    for (let k = 0; k < 7; k++) put('lantern', -9 + k * 3, 4.9, -17.4, 0, 1.8, S);

    // ---- the void deck (Tampines): a tiled floor under the block, square pillars in a grid, a low ceiling, the next
    // block's painted facade beyond the open side
    const V = this.voiddeck;
    const vfloor = this.t('floor.webp'); vfloor.wrapS = vfloor.wrapT = T.RepeatWrapping; vfloor.repeat.set(30, 30);
    const vf = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardNodeMaterial({ map: vfloor, roughness: 0.55 })); vf.rotation.x = -PI / 2; vf.position.y = -0.01; vf.receiveShadow = true; V.add(vf);
    const ceil = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardNodeMaterial({ color: 0xf3efe6, roughness: 0.9, side: T.DoubleSide })); ceil.rotation.x = PI / 2; ceil.position.set(0, 6.2, 2); V.add(ceil);
    for (let k = 0; k < 6; k++) { const strip = new T.Mesh(new T.BoxGeometry(0.12, 0.05, 1.4), new T.MeshBasicNodeMaterial({ color: 0xfffdf2 })); strip.position.set(k % 2 ? 2.4 : -2.4, 6.15, 4 - k * 3.2); V.add(strip); }
    for (const x of [-6.5, 6.5, -12, 12]) for (const z of [6, 0, -6, -12]) { const c = put('pillar', x, 0, z, 0, 1, V); c.scale.set(1, 1.95, 1); }
    const fence = new T.Mesh(new T.BoxGeometry(30, 0.9, 0.08), new T.MeshStandardNodeMaterial({ color: 0x5a8f6a, roughness: 0.6 })); fence.position.set(0, 0.45, -18); V.add(fence);
    const lawn = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardNodeMaterial({ color: 0x7fae5a, roughness: 1 })); lawn.rotation.x = -PI / 2; lawn.position.set(0, -0.02, 0); V.add(lawn);
    // the neighbouring blocks seen past the open sides of the deck, all round
    const blocks = new T.MeshBasicNodeMaterial({ map: this.t('voiddeck.webp'), fog: false });
    for (const [x, z, ry] of [[0, -44, 0], [-40, -4, PI / 2], [40, -4, -PI / 2], [0, 40, PI]] as const) { const b = new T.Mesh(new T.PlaneGeometry(80, 40), blocks); b.position.set(x, 14, z); b.rotation.y = ry; V.add(b); }

    // ---- the painted backdrop: sky and rooftops by day, the HDB block for the void deck, the dusk skyline at night
    for (const k of ['backdrop.webp', 'voiddeck.webp', 'dusk.webp']) this.backMats[k] = new T.MeshBasicNodeMaterial({ map: this.t(k), fog: false });
    this.back = new T.Mesh(new T.PlaneGeometry(150, 100), this.backMats['backdrop.webp']); this.back.position.set(0, 26, -60); this.scene.add(this.back);

    // ---- the choice markers: a painted gold chevron over each pole you can jump to, a ring on its cap and a halo round it
    const chev = this.t('hud-chevron.webp');
    for (let k = 0; k < 3; k++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: chev, transparent: true, depthTest: false, fog: false })); sp.scale.set(0.42, 0.34, 1); sp.renderOrder = 10; sp.visible = false; this.scene.add(sp); this.marks.push(sp);
      const ring = new T.Mesh(new T.RingGeometry(0.17, 0.26, 40), new T.MeshBasicNodeMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85, side: T.DoubleSide, fog: false, depthWrite: false })); ring.rotation.x = -PI / 2; ring.visible = false; this.scene.add(ring); this.rings.push(ring);
      const halo = new T.Mesh(new T.RingGeometry(0.3, 0.34, 40), new T.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: T.DoubleSide, fog: false, depthWrite: false })); halo.rotation.x = -PI / 2; halo.visible = false; this.scene.add(halo); this.halos.push(halo);
    }
    // ---- the crowd behind gold rope posts down both sides, the band at the front left
    const crowdTex = this.t('crowd.webp'), crowdFlip = this.t('crowd.webp'); crowdFlip.wrapS = T.RepeatWrapping; crowdFlip.repeat.x = -1;
    for (const [x, z, ry, flip] of [[-4.4, -2.5, PI / 2, false], [-4.4, -9.5, PI / 2, true], [4.4, -2.5, -PI / 2, true], [4.4, -9.5, -PI / 2, false], [-3, -14.6, 0, false], [3.6, -14.6, 0, true]] as const) {
      const t = flip ? crowdFlip : crowdTex;
      const CW = 4.6, CH = CW * 592 / 1531;
      const card = new T.Mesh(new T.PlaneGeometry(CW, CH), new T.MeshBasicNodeMaterial({ map: t, transparent: true, alphaTest: 0.35, side: T.DoubleSide }));
      card.position.set(x - Math.sin(ry) * 0.7, CH / 2, z - (ry === 0 ? 0.7 : 0)); card.rotation.y = ry; this.scene.add(card); this.crowd.push({ m: card, y: CH / 2, ph: x * 1.7 + z });
      for (let k = 0; k < 5; k++) { const along = -3 + k * 1.5; put('post', x + (ry === 0 ? along : 0), 0, z + (ry === 0 ? 1 : along), 0); if (k < 4) put('rope', x + (ry === 0 ? along : 0), 0, z + (ry === 0 ? 1 : along), ry === 0 ? 0 : PI / 2); }
    }
    put('drum', -3.0, 0, 1.4, 0.4, 0.8);
    this.catTex = [this.t('cat-up.webp'), this.t('cat-down.webp')]; this.coonTex = [this.t('coon-open.webp'), this.t('coon-clash.webp')];
    this.cat = new T.Sprite(new T.SpriteMaterial({ map: this.catTex[0], transparent: true, alphaTest: 0.3 })); this.cat.scale.set(1.5, 1.95, 1); this.cat.position.set(-3.45, 0.7, 1.9); this.scene.add(this.cat);
    this.coon = new T.Sprite(new T.SpriteMaterial({ map: this.coonTex[0], transparent: true, alphaTest: 0.3 })); this.coon.scale.set(1.25, 1.45, 1); this.coon.position.set(-4.3, 0.6, 0.6); this.scene.add(this.coon);
    for (const n of ['smoke', 'spark', 'confetti', 'leaf']) this.fxTex[n] = this.t(`${n}.webp`);
    this.paperMat = [0, 1, 2, 3].map((k) => new T.MeshStandardNodeMaterial({ map: this.t(`paper${k}.webp`), transparent: true, alphaTest: 0.4, side: T.DoubleSide, roughness: 0.9 }));
    this.scene.add(this.stageG);
    this.build(STAGES[0]);
  }

  /** dress the set for a stage: its poles, crossbars, firecrackers, lettuce, stage, paper and lanterns, and its light */
  setStage(st: Stage) { if (st.id !== this.stage.id) this.build(st); }
  private build(st: Stage) {
    this.stage = st; this.P = st.poles;
    const G = this.stageG; for (const c of [...G.children]) G.remove(c);
    this.poles = []; this.crackers = [];
    const put = (n: string, x: number, y: number, z: number, ry = 0, sc = 1) => this.put(n, x, y, z, ry, sc, G);
    const P = this.P, zs = P.map((p) => p.z), z0 = Math.min(...zs), z1 = Math.max(...zs);
    // the mat runs from the stage to past the lettuce
    const mid = W(0, (z0 + z1) / 2 - 0.4), len = z1 - z0 + 5.6;
    const mt = put('mat', 0, 0, mid.z); mt.scale.set(1, 1, len / 11); const mb = put('mat-border', 0, 0, mid.z); mb.scale.set(1, 1, len / 11);
    // the poles: slim steel on a foot, with a small round top
    for (const p of P) {
      const g = new T.Group(), sh = this.piece('pole-shaft').clone(), cap = this.piece('pole-cap').clone(), ft = this.piece('pole-foot').clone();
      sh.scale.set(1, p.h, 1); cap.position.y = p.h; g.add(sh, cap, ft); g.position.copy(W(p.x, p.z)); G.add(g);
      this.poles.push({ g, cap, h: p.h });
    }
    // crossbars join poles that stand close, a hand below the lower top, so the gaps between them show
    for (const a of P) for (const b of P) {
      if (a.id >= b.id || a.wobble || b.wobble) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 1.25) continue;
      const pa = W(a.x, a.z), pb = W(b.x, b.z), y = Math.min(a.h, b.h) - 0.28; if (y < 0.3) continue;
      const br = put('brace', pa.x, y, pa.z, Math.atan2(-(pb.z - pa.z), pb.x - pa.x)); br.scale.set(d, 1, 1);
    }
    // the stage the lion starts from, behind the first pole
    const s0 = W(P[0].x, P[0].z); put('stage', s0.x, 0, s0.z + 1.9, 0);
    // the lettuce on a string from a tall post's arm, over the last pole, with its red packet
    const last = P[P.length - 1], lp = W(last.x, last.z), armY = last.h + 2.4, gs = armY / 3.95, hook = last.h + 1.72;
    const gt = put('gantry', lp.x + 1.3 * gs, 0, lp.z, 0); gt.scale.setScalar(gs);
    this.lettuce = put('lettuce', lp.x, hook, lp.z, 0, 1.0);
    this.lettuceHome.copy(this.lettuce.position);
    const str = new T.Mesh(new T.CylinderGeometry(0.007, 0.007, armY - hook, 6), new T.MeshStandardNodeMaterial({ color: 0x8a1010 })); str.position.set(lp.x, (armY + hook) / 2, lp.z); G.add(str);
    // firecracker strings on posts beside the poles where they go off
    for (const p of P.filter((q) => q.fire)) {
      const at = W(p.x, p.z), side = p.x > 0 ? 1.15 : -1.15;
      put('gantry', at.x + side + (side > 0 ? 1.3 : -1.3) * 0.72, 0, at.z, side > 0 ? 0 : PI, 0.72);
      const o = put('firecrackers', at.x + side, 2.6, at.z, 0, 1.3);
      this.crackers.push({ o, at: p.id, burn: 0 });
    }
    // strings of lanterns overhead across the mat, more of them for the finale
    const nl = st.key === 'evening' ? 6 : 4;
    for (let k = 0; k < nl; k++) { const z = mid.z + len / 2 - 1 - k * (len - 2) / (nl - 1); for (const x of [-4.4, -1.47, 1.47]) put('lantern-string', x, 5.2 + (k % 2) * 0.15, z, 0, 1.47); }
    if (st.key !== 'voiddeck') for (let k = 0; k < 9; k++) for (const x of [-4.6, 4.6]) put('lantern', x, 4.2 + Math.sin(k) * 0.15, 4 - k * 2.6, 0, 1.6);
    // red paper from earlier firecrackers scattered over the mat and the tiles
    const r = rand(st.id * 97 + 11), geo = new T.PlaneGeometry(0.13, 0.13);
    for (let k = 0; k < 140; k++) {
      const m = new T.Mesh(geo, this.paperMat[k % 4]); m.rotation.set(-PI / 2, 0, r() * PI * 2);
      m.position.set((r() - 0.5) * 7.5, 0.025 + r() * 0.004, mid.z + (r() - 0.5) * (len + 2)); m.scale.setScalar(0.7 + r() * 0.8); m.receiveShadow = true; G.add(m);
    }
    // the light and the place
    const L = LOOK[st.key];
    (this.scene.background as T.Color).setHex(L.sky); (this.scene.fog as T.Fog).color.setHex(L.fog);
    this.hemi.color.setHex(L.hemi[0]); this.hemi.groundColor.setHex(L.hemi[1]); this.hemi.intensity = L.hemi[2];
    this.sun.color.setHex(L.sun[0]); this.sun.intensity = L.sun[1];
    this.back.material = this.backMats[L.back]; this.back.visible = st.key !== 'voiddeck';
    this.street.visible = st.key !== 'voiddeck'; this.voiddeck.visible = st.key === 'voiddeck';
    for (const m of this.lanternMats) m.emissive.setHex(L.lantern);
    this.camInit = false;
  }

  // ---------------------------------------------------------------- animation
  /** play a figure's clip: loops keep time with the beat, one-shots run on their own clock or a jump's progress */
  private play(f: Fig, name: string, time: number, loop: boolean) {
    const a = f.actions.get(name); if (!a) return;
    if (f.cur !== name) {
      const prev = f.cur ? f.actions.get(f.cur) : null;
      a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play();
      if (prev) prev.crossFadeTo(a, 0.12, false);
      f.cur = name;
    }
    const d = a.getClip().duration;
    a.time = loop ? ((time % d) + d) % d : Math.min(d - 1e-3, Math.max(0, time));
  }
  /** a damped spring chasing a target: the hem, crest, beard and ears ride on three of these */
  private spring(s: Spring, target: number, k: number, damping: number, dt: number) {
    const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
    for (let i = 0; i < n; i++) { s.v += ((target - s.x) * k - s.v * damping) * h; s.x += s.v * h; }
    s.x = Math.max(-1.2, Math.min(1.2, s.x));
  }

  /** draw one frame of the dance; `g` null on the start card (the lion waits on the first pole) */
  render(g: JongGame | null, dt: number, reduced = false) {
    this.now += dt;
    if (g && g.stage.id !== this.stage.id) this.build(g.stage);
    const P = this.P, beatLen = g ? g.beatLen : this.stage.beat;
    const beatT = g ? g.beatAt() : this.now * TPS / beatLen, beatSec = beatLen / TPS;
    const sinceTicks = (t0: number) => (g ? (g.t - t0) / TPS : 0);
    // ---- where the lion is and which way it faces
    const w = g ? g.where() : { x: P[0].x, y: P[0].h, z: P[0].z, k: 0, from: 0, to: 0 };
    let face = PI;
    if (g) {
      const p = P[g.at], c = g.choice, tgt = g.air ? P[g.air.to] : c && c.to >= 0 ? P[c.to] : null;
      const src = g.air ? P[g.air.from] : p;
      if (tgt) face = Math.atan2(tgt.x - src.x, -(tgt.z - src.z));
    }
    let dy = face - this.yaw; while (dy > PI) dy -= 2 * PI; while (dy < -PI) dy += 2 * PI;
    this.yaw += dy * (1 - Math.exp(-10 * dt));
    // ---- the poles: the wobbling pole sways about its foot, carrying the lion with it; it trembles even when empty
    let swayX = 0, swayZ = 0;
    P.forEach((p, i) => {
      const pg = this.poles[i].g; let a = 0;
      if (p.wobble) { const amp = (g && g.at === i && !g.air ? 0.35 + g.sway : 0.3) * 0.07; a = Math.sin(this.now * 5.2) * amp; pg.rotation.z = a; pg.rotation.x = Math.cos(this.now * 3.7) * amp * 0.5; }
      if (g && g.at === i && !g.air) { swayX = -Math.sin(a) * p.h; swayZ = Math.sin(pg.rotation.x) * p.h; }
    });
    const base = W(w.x, w.z).add(new T.Vector3(swayX, w.y + 0.05, swayZ));
    const fwd = new T.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), rightF = new T.Vector3(-fwd.z, 0, fwd.x);
    // Dora a little forward of the pole's middle, Enzo behind her under the cloth; through a leap he trails her a touch
    const dPos = base.clone().addScaledVector(fwd, 0.13), ePos = base.clone().addScaledVector(fwd, -0.36);
    if (g?.air) { const lag = Math.sin(Math.PI * w.k) * 0.06; ePos.y -= lag; }
    this.dora.root.position.copy(dPos); this.enzo.root.position.copy(ePos);
    this.dora.root.rotation.y = this.yaw; this.enzo.root.rotation.y = this.yaw;
    // a stumble (or the wobbling pole throwing them about) rocks the whole lion side to side, dying away
    const rocking = g && g.dora === 'stumble' ? sinceTicks(g.doraT) : -1;
    const rock = rocking >= 0 && !reduced ? Math.sin(rocking * 16) * 0.22 * Math.exp(-rocking * 2.2) : 0;
    this.dora.root.rotation.z = rock; this.enzo.root.rotation.z = -rock * 0.7;
    // ---- clips
    const ds = g ? g.dora : 'ready', es = g ? g.enzo : 'ready';
    const dClip = DORA_CLIP[ds], eClip = ENZO_CLIP[es];
    const loopD = ds === 'ready' || ds === 'balance' || ds === 'celebrate' || ds === 'stumble';
    const loopE = es === 'ready' || es === 'balance' || es === 'celebrate' || es === 'stumble';
    const beatClock = beatT * beatSec;
    const dTime = ds === 'hop' || ds === 'leap' ? w.k * (this.dora.actions.get(dClip)?.getClip().duration ?? 1) : loopD ? (ds === 'stumble' ? sinceTicks(g!.doraT) : beatClock) : sinceTicks(g ? g.doraT : 0);
    const eTime = es === 'hop' || es === 'leap' ? w.k * (this.enzo.actions.get(eClip)?.getClip().duration ?? 1) : loopE ? (es === 'stumble' ? sinceTicks(g!.enzoT) : beatClock) : sinceTicks(g ? g.enzoT : 0);
    this.play(this.dora, dClip, dTime, loopD); this.play(this.enzo, eClip, eTime, loopE);
    const ls = g ? g.lion : 'idle';
    this.play(this.lion, LION_CLIP[ls], ls === 'idle' ? this.now : sinceTicks(g!.lionT), ls === 'idle');
    for (const [b, q] of this.springRest) b.quaternion.copy(q);
    for (const f of [this.dora, this.enzo, this.lion]) f.mixer.update(dt);
    // Enzo's grey tail sticks out behind, under the hem, and wags as he dances
    const et = this.enzo.bones.get('tail');
    if (et) { if (!this.enzoTail) this.enzoTail = et.quaternion.clone(); this.tailE.set(TAIL_TIP + Math.sin(this.now * 4.2) * 0.12, 0, 0.55 + Math.sin(this.now * 2.7) * 0.3); et.quaternion.copy(this.enzoTail).multiply(new T.Quaternion().setFromEuler(this.tailE)); }
    this.dora.root.updateMatrixWorld(true); this.enzo.root.updateMatrixWorld(true);
    // ---- the lion head is held up above Dora's head on her raised paws; it nods on the beat
    const pawL = this.paw(this.dora, 'armL'), pawR = this.paw(this.dora, 'armR');
    const grip = pawL.add(pawR).multiplyScalar(0.5);
    const hb = this.dora.bones.get('head')!, top = new T.Vector3(); hb.getWorldPosition(top);
    top.add(new T.Vector3(0, 0.3 * FIG, 0).applyQuaternion(hb.getWorldQuaternion(new T.Quaternion())));
    const lr = this.lion.root, bf = ((beatT % 1) + 1) % 1;
    const nod = reduced || !g || g.air ? 0 : Math.max(0, 1 - bf * 3.5) * 0.09;
    lr.position.set(top.x, Math.max(top.y - 0.06, grip.y - 0.12), top.z).addScaledVector(fwd, 0.04);
    lr.rotation.set(nod, this.yaw, rock * 1.2, 'YXZ');
    lr.updateMatrixWorld(true);
    this.bendCloth();
    this.secondary(dt, fwd, rightF, reduced);
    // ---- the lettuce: hangs on its string until plucked, then rides in the lion's jaw
    if (g && (g.phase === 'pluck' || g.phase === 'chew' || g.phase === 'bow' || g.phase === 'done')) {
      const jaw = this.lion.bones.get('jaw');
      if (jaw) { jaw.getWorldPosition(this.tmp); const k = g.phase === 'pluck' ? Math.min(1, sinceTicks(g.phaseT) / 0.35) : 1; this.lettuce.position.lerpVectors(this.lettuceHome, this.tmp.add(new T.Vector3(0, 0.05, 0).addScaledVector(fwd, 0.3)), k); }
      if (g.phase === 'bow' || g.phase === 'done') this.lettuce.visible = false;
      this.plucked = true;
    } else if (this.plucked || !g) { this.lettuce.position.copy(this.lettuceHome); this.lettuce.visible = true; this.plucked = false; }
    this.lettuce.rotation.y = Math.sin(this.now * 0.9) * 0.5; this.lettuce.rotation.z = Math.sin(this.now * 1.3) * 0.06;
    // ---- markers over the poles you can jump to: a chevron, a ring on the cap and a halo that shrinks onto it on the beat
    const cs = g && (g.phase === 'stand' || g.phase === 'stumble' || g.phase === 'intro') ? g.choices : [];
    for (let k = 0; k < 3; k++) {
      const c = cs[k], sp = this.marks[k], ring = this.rings[k], halo = this.halos[k];
      sp.visible = ring.visible = halo.visible = !!c && c.to >= 0;
      if (!c || c.to < 0) continue;
      const p = P[c.to], sel = k === g!.sel, bob = Math.sin(this.now * 6) * 0.06;
      sp.position.copy(W(p.x, p.z)).setY(p.h + 0.75 + bob); sp.scale.set(sel ? 0.5 : 0.32, sel ? 0.4 : 0.26, 1);
      (sp.material as T.SpriteMaterial).opacity = sel ? 1 : 0.7;
      ring.position.copy(W(p.x, p.z)).setY(p.h + 0.07);
      ((ring.material as T.MeshBasicNodeMaterial).color as T.Color).setHex(c.kind === 'leap' ? 0xff7a3d : 0xffd34d); (ring.material as T.MeshBasicNodeMaterial).opacity = sel ? 0.95 : 0.45;
      halo.position.copy(ring.position).setY(p.h + 0.075); halo.visible = sel; halo.scale.setScalar(1 + (1 - bf) * 1.4); (halo.material as T.MeshBasicNodeMaterial).opacity = 0.25 + bf * 0.6;
    }
    // ---- the band plays the beat: the cat strikes on it, the raccoon clashes on the second and fourth
    const bn = Math.floor(beatT);
    const ci = bf < 0.22 ? 1 : 0, ri = bf < 0.25 && bn % 2 === 1 ? 1 : 0;
    (this.cat.material as T.SpriteMaterial).map = this.catTex[ci]; (this.coon.material as T.SpriteMaterial).map = this.coonTex[ri];
    const CAT = [548 / 420, 498 / 420], COON = [447 / 420, 600 / 411], cw = 1.05, rw = 0.9;
    this.cat.scale.set(cw, cw * CAT[ci], 1); this.cat.position.y = cw / 2 * CAT[ci];
    this.coon.scale.set(rw, rw * COON[ri], 1); this.coon.position.y = rw / 2 * COON[ri];
    // the band steps out of the shot when the camera swings right up to it
    this.cat.visible = this.cam.position.distanceTo(this.cat.position) > 2.6; this.coon.visible = this.cam.position.distanceTo(this.coon.position) > 2.6;
    // ---- the crowd bobs to the drum and jumps when it cheers
    const cheer = Math.max(0, 1 - (this.now - this.cheerT) / 1.2);
    for (const c of this.crowd) c.m.position.y = c.y + (reduced ? 0 : Math.abs(Math.sin(this.now * 9 + c.ph)) * 0.18 * cheer + Math.max(0, 1 - bf * 4) * 0.025);
    // ---- firecrackers burn down while they bang
    for (const c of this.crackers) { if (c.burn > 0) { c.burn = Math.max(0, c.burn - dt / (beatSec * 3.2)); c.o.scale.y = 1.3 * Math.max(0.15, c.burn); } }
    // ---- effects
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.life -= dt; if (f.life <= 0) { this.scene.remove(f.s); f.s.material.dispose(); this.fx.splice(i, 1); continue; }
      f.s.position.addScaledVector(f.v, dt); f.v.y -= f.fade ? 0 : 3.5 * dt; const k = 1 - f.life / f.max;
      f.s.scale.multiplyScalar(1 + f.grow * dt); f.s.material.rotation += f.spin * dt; f.s.material.opacity = f.fade ? Math.min(1, (1 - k) * 1.6) : 1;
    }
    this.camera(g, base, fwd, rightF, dt, reduced);
    this.sun.position.set(base.x + 6, 12, base.z + 5); this.sun.target.position.copy(base);
    this.pipe.render();
  }

  /** the camera: low beside the lion and a little in front, so its face, the dancers' legs and the drop all show */
  private camera(g: JongGame | null, base: T.Vector3, fwd: T.Vector3, rightF: T.Vector3, dt: number, reduced: boolean) {
    const P = this.P, focus = base.clone();
    // low: the camera rises only half as fast as the poles, so tall poles are looked up at
    const low = (y: number) => y * 0.5 + 0.95;
    let want: T.Vector3, look: T.Vector3;
    if (!g) {
      const a = this.now * 0.15; look = focus.clone().add(new T.Vector3(0, 0.9, 0)); want = focus.clone().add(new T.Vector3(Math.sin(a) * 1.2 + 2.2, 0, -3.2 + Math.cos(a) * 0.4)).setY(low(focus.y) + 0.3);
    } else if (g.air) {
      // the side, a touch ahead, so a leap crosses the frame with the gap below it
      const air = g.air, a = P[air.from], b = P[air.to];
      const mid = W((a.x + b.x) / 2, (a.z + b.z) / 2).setY(Math.max(a.h, b.h));
      look = mid.clone().add(new T.Vector3(0, 0.75, 0)); want = mid.clone().addScaledVector(rightF, 6.0 * this.camSide).addScaledVector(fwd, 0.5).setY(low(mid.y) + 0.35);
    } else if (g.phase === 'pluck' || g.phase === 'chew' || g.phase === 'bow' || g.phase === 'done') {
      look = focus.clone().add(new T.Vector3(0, 0.55, 0)); want = focus.clone().addScaledVector(fwd, 3.4).addScaledVector(rightF, -1.5).setY(focus.y + 0.6);
    } else {
      const cs = g.choices.filter((c) => c.to >= 0);
      const at = (i: number) => W(P[i].x, P[i].z).setY(P[i].h);
      const mid = cs.length ? cs.reduce((s, c) => s.add(at(c.to)), new T.Vector3()).multiplyScalar(1 / cs.length) : focus.clone().addScaledVector(fwd, 1.5);
      const selP = g.choice && g.choice.to >= 0 ? at(g.choice.to) : mid;
      // the camera takes the side away from the other choices, so they stay in view beside the lion
      const others = cs.filter((c) => !(g.choice && c.to === g.choice.to)).reduce((s, c) => s + at(c.to).sub(focus).dot(rightF), 0);
      let side = others > 0.15 ? -1 : others < -0.15 ? 1 : (this.camSide || 1);
      const here = P[g.at]; if (here.fire && Math.abs(rightF.x) > 0.2) side = Math.sign(rightF.x) * (here.x > 0 ? -1 : 1);
      this.camSide = side;
      // during the count-in a front three-quarter on the lion's face; then it swings out to the side to show the poles
      // ahead, and stays there between jumps so the choices are always in view
      const landed = g.phase === 'intro' ? 1 : 0;
      const lookC = focus.clone().lerp(selP, 0.5).lerp(mid, 0.15).add(new T.Vector3(0, 0.3, 0));
      const lookF = focus.clone().add(new T.Vector3(0, 0.55, 0));
      look = lookC.lerp(lookF, landed * 0.7);
      const wantC = focus.clone().addScaledVector(fwd, 1.2).addScaledVector(rightF, 5.0 * side).setY(low(Math.max(focus.y, selP.y)) + 0.3);
      // stand well back from every pole you can pick, so its marker never runs off the top of the screen
      for (let k = 0; k < 3; k++) for (const c of cs) { const p = at(c.to), d = Math.hypot(p.x - wantC.x, p.z - wantC.z); if (d < 4.2) wantC.addScaledVector(rightF, (4.2 - d) * side); }
      const wantF = focus.clone().addScaledVector(fwd, 3.6).addScaledVector(rightF, 3.0 * side).setY(low(focus.y) + 0.15);
      want = wantC.lerp(wantF, landed * 0.75);
    }
    if (this.debugCam) {
      const { az, el, dist } = this.debugCam, a = az * PI / 180, e = el * PI / 180;
      look = focus.clone().add(new T.Vector3(0, 0.6, 0)); want = look.clone().add(new T.Vector3(Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist));
      this.camPos.copy(want); this.camLook.copy(look); this.camInit = true;
    }
    want.y = Math.max(0.5, want.y);
    if (!this.camInit) { this.camPos.copy(want); this.camLook.copy(look); this.camInit = true; }
    const ck = 2.6;
    this.camPos.set(damp(this.camPos.x, want.x, ck, dt), damp(this.camPos.y, want.y, ck, dt), damp(this.camPos.z, want.z, ck, dt));
    this.camLook.set(damp(this.camLook.x, look.x, ck * 1.5, dt), damp(this.camLook.y, look.y, ck * 1.5, dt), damp(this.camLook.z, look.z, ck * 1.5, dt));
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const sh = reduced ? 0 : this.shake * 0.06;
    this.cam.position.copy(this.camPos).add(new T.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, 0));
    this.cam.lookAt(this.camLook);
  }

  /** secondary motion: the hem swings and flares, the crest and beard bounce, the ears flop and now and then flick */
  private secondary(dt: number, fwd: T.Vector3, rightF: T.Vector3, reduced: boolean) {
    const L = this.lion, head = L.bones.get('head'); if (!head || dt <= 0) return;
    const p = head.getWorldPosition(new T.Vector3()), s = this.sp;
    if (!s.init) { s.last.copy(p); s.vel.set(0, 0, 0); s.init = true; }
    const vel = p.clone().sub(s.last).divideScalar(dt), acc = vel.clone().sub(s.vel).divideScalar(dt);
    s.last.copy(p); s.vel.lerp(vel, 0.5);
    const cl = (v: number) => Math.max(-40, Math.min(40, v));
    const k = reduced ? 0.3 : 1;
    this.spring(s.side, -cl(acc.dot(rightF)) * 0.012 * k, 60, 6, dt);
    this.spring(s.up, -cl(acc.y) * 0.014 * k, 55, 5, dt);
    this.spring(s.fore, -cl(acc.dot(fwd)) * 0.012 * k, 50, 5, dt);
    const breeze = reduced ? 0 : Math.sin(this.now * 1.7) * 0.04 + Math.sin(this.now * 2.9 + 1) * 0.025;
    const q = new T.Quaternion(), e = new T.Euler();
    const turn = (n: string, x: number, y: number, z: number) => { const b = L.bones.get(n); if (!b) return; e.set(x, y, z); b.quaternion.multiply(q.setFromEuler(e)); };
    for (let i = 0; i < 8; i++) {
      const f = 1 + i * 0.18, swing = (s.side.x + breeze * (1 + i * 0.1) + Math.sin(this.now * 2.2 - i * 0.6) * 0.03 * (reduced ? 0 : 1)) * f, flare = Math.max(-0.2, s.up.x) * f * 0.8;
      turn(`hemL${i}`, 0, swing - flare, 0); turn(`hemR${i}`, 0, swing + flare, 0);
    }
    turn('crest', -s.up.x * 0.9 - s.fore.x * 0.6, 0, s.side.x * 0.8);
    turn('beard', s.up.x * 0.8 + s.fore.x * 0.5, 0, -s.side.x * 0.5);
    // the ears flop with the bounce and flick now and then
    this.flick.t -= dt;
    if (this.flick.t < -this.flick.next) { this.flick.t = 0.28; this.flick.side = Math.random() < 0.5 ? 1 : -1; this.flick.next = 1.4 + Math.random() * 2.4; }
    const fl = this.flick.t > 0 && !reduced ? Math.sin((0.28 - this.flick.t) / 0.28 * PI * 2) * 0.5 : 0;
    turn('earL', s.up.x * 0.7, 0, -s.side.x * 0.4 + (this.flick.side > 0 ? fl : 0));
    turn('earR', s.up.x * 0.7, 0, -s.side.x * 0.4 - (this.flick.side < 0 ? fl : 0));
    // the tail tuft swishes
    const tail = L.bones.get('tail'); if (tail && !reduced) { e.set(Math.sin(this.now * 3.1) * 0.15 + s.up.x * 0.6, 0, Math.sin(this.now * 2.3) * 0.25 + s.side.x); tail.quaternion.multiply(q.setFromEuler(e)); }
  }

  /** a figure's paw (the end of its long sleeve) in the world */
  private paw(f: Fig, bone: string) {
    const b = f.bones.get(bone)!; const p = new T.Vector3(); b.getWorldPosition(p);
    const q = new T.Quaternion(); b.getWorldQuaternion(q);
    return p.add(new T.Vector3(0, 0.34 * FIG, 0).applyQuaternion(q));
  }

  /** bend the lion's body cloth from the back of its head, over Enzo's head and down his back to his tail */
  private bendCloth() {
    const L = this.lion, c0 = L.bones.get('cloth0'); if (!c0) return;
    const chain: T.Bone[] = []; for (let i = 0; ; i++) { const b = L.bones.get(`cloth${i}`); if (!b) break; chain.push(b); }
    const tail = L.bones.get('tail');
    const start = new T.Vector3(); c0.getWorldPosition(start);
    const back = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const eh = this.enzo.bones.get('head')!, eb = this.enzo.bones.get('body')!;
    const over = new T.Vector3(); eh.getWorldPosition(over); over.add(new T.Vector3(0, 0.44 * FIG, 0));
    const end = new T.Vector3(); eb.getWorldPosition(end); end.addScaledVector(back, 0.26).add(new T.Vector3(0, 0.12, 0));
    // a cubic from the head over Enzo's head to his tail: it sags between the two, then falls over his back
    const c1 = start.clone().lerp(over, 0.45).add(new T.Vector3(0, -0.04, 0)), c2 = over.clone().addScaledVector(back, 0.18).add(new T.Vector3(0, 0.08, 0));
    const pts: T.Vector3[] = [];
    const n = chain.length + (tail ? 1 : 0);
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = 1 - t;
      pts.push(new T.Vector3().addScaledVector(start, a * a * a).addScaledVector(c1, 3 * a * a * t).addScaledVector(c2, 3 * a * t * t).addScaledVector(end, t * t * t));
    }
    const all = tail ? [...chain, tail] : chain, qRoot = this.lion.root.getWorldQuaternion(new T.Quaternion()), qP = new T.Quaternion(), inv = new T.Matrix4();
    all.forEach((b, i) => {
      const rest = this.clothRest.get(b.name); if (!rest) return;
      const p = pts[i], dir = pts[i + 1].clone().sub(p).normalize();
      const qRest = qRoot.clone().multiply(rest.q), dRest = rest.dir.clone().applyQuaternion(qRoot);
      const qW = new T.Quaternion().setFromUnitVectors(dRest, dir).multiply(qRest);
      const parent = b.parent!; parent.updateWorldMatrix(true, false);
      parent.getWorldQuaternion(qP); b.quaternion.copy(qP.invert().multiply(qW));
      inv.copy(parent.matrixWorld).invert(); b.position.copy(p).applyMatrix4(inv);
      b.updateMatrixWorld(true);
    });
  }

  // ---------------------------------------------------------------- what happened this tick
  event(e: Ev, g: JongGame) {
    const at = this.lion.root.position.clone();
    switch (e.type) {
      case 'land': this.puffs(this.dora.root.position.clone().add(new T.Vector3(0, 0.05, 0)), 5, 'smoke', 0.25, 0.6); if (e.kind === 'leap') { this.shake = 0.5; this.cheerT = this.now; } break;
      case 'jump': if (e.kind === 'leap') this.puffs(at.clone().add(new T.Vector3(0, 0.3, 0)), 6, 'spark', 0.18, 0.5); break;
      case 'stumble': this.shake = 0.7; this.puffs(this.dora.root.position.clone().add(new T.Vector3(0, 0.1, 0)), 3, 'smoke', 0.3, 0.6); break;
      case 'fire': { const c = this.crackers.find((x) => x.at === e.at); if (c) c.burn = 1; break; }
      case 'bang': {
        const c = this.crackers.find((x) => x.burn > 0) ?? this.crackers.find((x) => x.at === g.at);
        if (c) { const p = c.o.position.clone().add(new T.Vector3(0, -1.3 * c.o.scale.y + 0.1, 0)); this.puffs(p, 4, 'spark', 0.35, 1.6); this.puffs(p, 3, 'smoke', 0.6, 0.5, true); this.scatter(p, 6); }
        this.shake = Math.max(this.shake, 0.35); break;
      }
      case 'scare': this.cheerT = this.now; this.puffs(at.clone().add(new T.Vector3(0, 0.5, 0)), 8, 'confetti', 0.25, 1.4); break;
      case 'answer': this.cheerT = this.now; this.puffs(at.clone().add(new T.Vector3(0, 0.8, 0)), 10, 'confetti', 0.22, 1.5); break;
      case 'flourish': if (e.onBeat && e.gain > 0) this.puffs(at.clone().add(new T.Vector3(0, 0.6, 0)), 2, 'spark', 0.14, 0.6); break;
      case 'pluck': this.cheerT = this.now; this.puffs(this.lettuceHome.clone(), 8, 'leaf', 0.22, 1.2); break;
      case 'chew': this.puffs(at.clone().add(new T.Vector3(0, 0.25, 0)), 10, 'leaf', 0.2, 1.6); break;
      case 'done': this.cheerT = this.now + 1; this.puffs(at.clone().add(new T.Vector3(0, 1.2, 0)), 26, 'confetti', 0.3, 2.4); break;
      default: break;
    }
  }
  /** a bang throws fresh paper scraps down on the mat */
  private scatter(p: T.Vector3, n: number) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(new T.PlaneGeometry(0.13, 0.13), this.paperMat[i % 4]); m.rotation.set(-PI / 2, 0, Math.random() * PI * 2);
      m.position.set(p.x + (Math.random() - 0.5) * 1.6, 0.03, p.z + (Math.random() - 0.5) * 1.6); this.stageG.add(m);
    }
  }
  private puffs(p: T.Vector3, n: number, kind: string, size: number, speed: number, fade = kind === 'smoke') {
    for (let i = 0; i < n && this.fx.length < 160; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: this.fxTex[kind], transparent: true, depthWrite: false }));
      s.position.copy(p); const sz = size * (0.7 + Math.random() * 0.6); s.scale.set(sz, sz, 1); this.scene.add(s);
      const a = Math.random() * PI * 2, v = new T.Vector3(Math.cos(a) * speed * 0.6, (fade ? 0.4 : 1) * speed * (0.6 + Math.random() * 0.6), Math.sin(a) * speed * 0.6);
      const max = fade ? 1.2 : 0.9 + Math.random() * 0.5;
      this.fx.push({ s, life: max, max, v, grow: fade ? 0.9 : 0, spin: (Math.random() - 0.5) * 6, fade });
    }
  }

  /** the choice markers in screen space (fractions of the canvas), for the page's key labels */
  markers(g: JongGame | null): Marker[] {
    if (!g || !(g.phase === 'stand' || g.phase === 'stumble')) return [];
    const ms = g.choices.map((c, i) => ({ c, i })).filter(({ c }) => c.to >= 0).map(({ c, i }) => {
      const p = this.P[c.to], v = W(p.x, p.z).setY(p.h + 1.0).project(this.cam);
      return { dir: c.dir, x: (v.x + 1) / 2, y: (1 - v.y) / 2, sel: i === g.sel, kind: c.kind, on: v.z < 1 };
    });
    // a key badge hangs up from its point, about BW wide and BH tall: keep it off the lion's face and off the other badge
    const BW = 0.05, BH = 0.11, box = this.lionBox(), mid = (box.x0 + box.x1) / 2;
    const hits = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x + BW / 2 > x0 && x - BW / 2 < x1 && y > y0 && y - BH < y1;
    for (const m of ms) if (hits(m.x, m.y, box.x0, box.y0, box.x1, box.y1)) m.x = m.x < mid ? box.x0 - BW * 0.6 : box.x1 + BW * 0.6;
    for (let k = 1; k < ms.length; k++) for (let j = 0; j < k; j++) {
      const a = ms[j], b = ms[k];
      if (Math.abs(a.x - b.x) < BW * 1.1 && Math.abs(a.y - b.y) < BH) { const s = b.x >= a.x ? 1 : -1; b.x = a.x + s * BW * 1.15; if (hits(b.x, b.y, box.x0, box.y0, box.x1, box.y1)) b.x = a.x - s * BW * 1.15; }
    }
    return ms;
  }
  /** the lion's head on screen, as fractions of the canvas (x0, y0 top left, x1, y1 bottom right): words keep off it */
  lionBox() {
    const m = this.lion.root.matrixWorld; let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const x of [-0.45, 0.45]) for (const y of [0.0, 0.8]) for (const z of [-0.35, 0.4]) {
      const v = new T.Vector3(x, y, z).applyMatrix4(m).project(this.cam), sx = (v.x + 1) / 2, sy = (1 - v.y) / 2;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, y0, x1, y1 };
  }
  /** where a figure is on screen (fractions, the top of it too, and its height in pixels), for the tests and for keeping words off the lion */
  screenOf(which: 'dora' | 'enzo' | 'lion') {
    const o = which === 'lion' ? this.lion.root : which === 'dora' ? this.dora.root : this.enzo.root;
    const a = o.position.clone().project(this.cam), b = o.position.clone().add(new T.Vector3(0, which === 'lion' ? 0.65 : FIG, 0)).project(this.cam);
    const h = this.renderer.domElement.clientHeight;
    return { x: (a.x + 1) / 2, y: (1 - a.y) / 2, top: (1 - b.y) / 2, px: Math.abs(a.y - b.y) / 2 * h };
  }
}
