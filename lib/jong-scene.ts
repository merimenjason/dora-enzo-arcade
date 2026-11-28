// Jong: drawing only. Three.js on the WebGPU renderer (it falls back to WebGL 2 by itself). Everything solid comes from
// Blender as .glb (art/blender/): Dora and Enzo in their lion-dancer tunics (one clip per action), the lion (head with
// eyelids, jaw and ears on bones, and a fringed body cloth on a chain of bones that this file bends between the two
// dancers every frame), and the set (steel poles, the red mat, the Peranakan shophouse row, lanterns, the drum, the
// firecrackers and the lettuce gantry). Codex painted the textures, the backdrop, the crowd and band cut-outs and the
// effect sprites. Figures and the lion are toon-shaded with ink outlines (whiskers left out); the set is lit plainly.
// The camera hangs behind the lion while you choose a pole (so left, ahead and right read as they do on the keys) and
// swings round to the side to watch a jump. Rules in lib/jong-game.ts.
import * as T from 'three/webgpu';
import { toonOutlinePass } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { BEAT, DORA_CLIP, ENZO_CLIP, LION_CLIP, POLES, TPS, type Dir, type Ev, type JongGame } from './jong-game';

const PI = Math.PI;
const art = (n: string) => `/art/jong/${n}`;
/** the figures and the lion are modelled about a metre tall; on the poles they stand at this scale */
const FIG = 0.82;
/** where each pole stands in the world: forward in the engine is -Z here, so the camera behind looks down -Z */
const W = (x: number, z: number) => new T.Vector3(x, 0, -z);
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

type Fig = { root: T.Object3D; mixer: T.AnimationMixer; actions: Map<string, T.AnimationAction>; cur: string; bones: Map<string, T.Bone> };
type Fx = { s: T.Sprite; life: number; max: number; v: T.Vector3; grow: number; spin: number; fade: boolean };
export type Marker = { dir: Dir; x: number; y: number; sel: boolean; kind: string; on: boolean };

export class JongScene {
  backend: 'webgpu' | 'webgl2' = 'webgl2';
  private renderer: T.WebGPURenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(42, 16 / 9, 0.1, 400);
  private pipe!: T.RenderPipeline; private loader = new GLTFLoader(); private tex = new T.TextureLoader();
  private ramp!: T.DataTexture; private dora!: Fig; private enzo!: Fig; private lion!: Fig; private lettuce!: T.Object3D; private lettuceHome = new T.Vector3();
  private poles: { g: T.Group; cap: T.Object3D; h: number }[] = []; private marks: T.Sprite[] = []; private rings: T.Mesh[] = [];
  private crackers: { o: T.Object3D; at: number; burn: number }[] = []; private cat!: T.Sprite; private coon!: T.Sprite; private catTex: T.Texture[] = []; private coonTex: T.Texture[] = [];
  private fx: Fx[] = []; private fxTex: Record<string, T.Texture> = {};
  private camPos = new T.Vector3(0, 4, 6); private camLook = new T.Vector3(0, 1, -2); private camInit = false;
  private yaw = PI; private shake = 0; private now = 0; private beatPulse = 0; private plucked = false; private tmp = new T.Vector3(); private tmp2 = new T.Vector3();
  private sun!: T.DirectionalLight; private clothRest = new Map<string, { q: T.Quaternion; dir: T.Vector3 }>();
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
    this.scene.add(new T.HemisphereLight(0xfff4e6, 0xb06a52, 1.6));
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
  /** swap a glTF's materials for the game's: toon (outlined) on figures and the lion, plain lit on the set */
  private dress(root: T.Object3D, figure: boolean) {
    const maps: Record<string, T.Texture> = {
      silk: this.t('silk.webp', 0), face: this.t('lionface.webp'), fur: this.t('lionfur.webp', 0),
      facade: this.t('facade.webp'), mat: this.t('mat.webp', 0), cracker: this.t('firecracker.webp', 0),
    };
    for (const k of ['silk', 'fur', 'mat', 'cracker']) { maps[k].wrapS = maps[k].wrapT = T.RepeatWrapping; }
    root.traverse((o) => {
      const m = o as T.Mesh; if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = !figure;
      const old = m.material as T.MeshStandardMaterial, n = old.name;
      if (n === 'whisker' || n === 'shine' || n === 'mirror' || n === 'glint') { m.material = new T.MeshBasicNodeMaterial({ color: n === 'whisker' ? old.color : new T.Color(n === 'mirror' ? 0xeaf4ff : 0xffffff) }); m.castShadow = false; return; }
      if (figure) { m.material = this.toon(old.color.clone(), maps[n]); return; }
      const p: T.MeshStandardNodeMaterialParameters = { color: old.color.clone(), roughness: old.roughness, metalness: Math.min(0.45, old.metalness), map: maps[n] ?? null };
      if (maps[n]) p.color = new T.Color(1, 1, 1);
      if (n === 'lantern') { p.emissive = new T.Color(0x801008); }
      if (n === 'steel') { p.color = new T.Color(0xb9bec8); p.roughness = 0.3; p.metalness = 0.55; }
      if (n === 'gold' || n === 'cymbal') { p.roughness = 0.35; p.metalness = 0.5; p.emissive = new T.Color(0x3a2400); }
      m.material = new T.MeshStandardNodeMaterial(p);
    });
  }
  private fig(g: GLTF): Fig {
    const root = g.scene; this.dress(root, true);
    const mixer = new T.AnimationMixer(root), actions = new Map<string, T.AnimationAction>();
    for (const c of g.animations) { const a = mixer.clipAction(c); a.timeScale = 0; a.setLoop(T.LoopRepeat, Infinity); actions.set(c.name, a); }
    const bones = new Map<string, T.Bone>(); // glTF names lose their dots in three.js (arm.L arrives as armL), so look bones up without them
    root.traverse((o) => { if ((o as T.Bone).isBone) bones.set(o.name.replace(/\./g, ''), o as T.Bone); });
    root.scale.setScalar(FIG); this.scene.add(root);
    if (g.animations.some((c) => c.name === 'roar')) root.scale.setScalar(1.0); // the lion is a touch bigger than the dancers' scale
    return { root, mixer, actions, cur: '', bones };
  }
  /** bone positions in the world, for checking the rig lines up */
  probe() {
    const out: Record<string, number[]> = {}; const v = new T.Vector3();
    for (const [who, f] of [['dora', this.dora], ['enzo', this.enzo], ['lion', this.lion]] as const) for (const [n, b] of f.bones) { b.getWorldPosition(v); out[`${who}.${n}`] = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; }
    out.yaw = [this.yaw]; return out;
  }
  /** the clip names in each figure's .glb, for the tests */
  clips() { return { dora: [...this.dora.actions.keys()], enzo: [...this.enzo.actions.keys()], lion: [...this.lion.actions.keys()] }; }
  /** which clip each figure is playing now, for the tests */
  playing() { return { dora: this.dora.cur, enzo: this.enzo.cur, lion: this.lion.cur }; }

  private async load() {
    const [d, e, l, s] = await Promise.all(['dora', 'enzo', 'lion', 'set'].map((n) => this.loader.loadAsync(art(`${n}.glb`))));
    this.dora = this.fig(d); this.enzo = this.fig(e); this.lion = this.fig(l);
    this.lion.root.traverse((o) => { o.frustumCulled = false; });
    // the cloth bones' rest frames, relative to the lion, so bending them keeps the cloth the right way up
    this.lion.root.updateMatrixWorld(true);
    const qInv = this.lion.root.getWorldQuaternion(new T.Quaternion()).invert();
    for (const [n, b] of this.lion.bones) if (/^cloth\d|^tail$/.test(n)) { const q = qInv.clone().multiply(b.getWorldQuaternion(new T.Quaternion())); this.clothRest.set(b.name, { q, dir: new T.Vector3(0, 1, 0).applyQuaternion(q) }); }
    this.dress(s.scene, false);
    const piece = (n: string) => { const o = s.scene.getObjectByName(n); if (!o) throw new Error(`set piece ${n} missing`); o.position.set(0, 0, 0); return o; };
    const put = (n: string, x: number, y: number, z: number, ry = 0, sc = 1) => { const o = piece(n).clone(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); this.scene.add(o); return o; };

    // the mat and its border, under the pole field
    put('mat', 0, 0, -4.15); put('mat-border', 0, 0, -4.15);
    // the street: warm paving under everything, a strip of Peranakan tiles along each five-foot way
    const ground = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardNodeMaterial({ color: 0xcdb8a2, roughness: 0.95 })); ground.rotation.x = -PI / 2; ground.position.y = -0.01; ground.receiveShadow = true; this.scene.add(ground);
    const tiles = this.t('tiles.webp'); tiles.wrapS = tiles.wrapT = T.RepeatWrapping; tiles.repeat.set(24, 1.2);
    for (const [x, z, ry] of [[0, -17.6, 0], [-9.4, -4, PI / 2], [9.4, -4, -PI / 2]] as const) {
      const strip = new T.Mesh(new T.PlaneGeometry(30, 1.5), new T.MeshStandardNodeMaterial({ map: tiles, roughness: 0.6 })); strip.rotation.set(-PI / 2, 0, ry); strip.position.set(x, 0.005, z); strip.receiveShadow = true; this.scene.add(strip);
    }
    // the shophouse rows: across the far end behind the lettuce, and down both sides
    const row = (x: number, z: number, ry: number) => { for (const n of ['facade', 'facade-trim', 'roof']) put(n, x, 0, z, ry); };
    for (const x of [-10.5, 0, 10.5]) row(x, -19, 0);
    for (const z of [-22.5, -12, -1.5, 9, 19.5]) { row(-10.8, z, PI / 2); row(10.8, z, -PI / 2); }
    // and the row behind the start, so the street is closed in whichever way the camera looks
    for (const x of [-10.5, 0, 10.5]) row(x, 24, PI);
    // the painted sky and far rooftops behind it all
    const back = new T.Mesh(new T.PlaneGeometry(150, 100), new T.MeshBasicNodeMaterial({ map: this.t('backdrop.webp'), fog: false }));
    back.position.set(0, 26, -60); this.scene.add(back);
    // lanterns strung on lines across the street, and on the five-foot ways
    for (let k = 0; k < 9; k++) for (const x of [-4.6, 4.6]) put('lantern', x, 4.2 + Math.sin(k) * 0.15, 4 - k * 2.6, 0, 1.6);
    for (let k = 0; k < 7; k++) put('lantern', -9 + k * 3, 4.9, -17.6, 0, 1.8);

    // the poles
    for (const p of POLES) {
      const g = new T.Group(), sh = piece('pole-shaft').clone(), cap = piece('pole-cap').clone(), ft = piece('pole-foot').clone();
      sh.scale.set(1, p.h, 1); cap.position.y = p.h; g.add(sh, cap, ft); g.position.copy(W(p.x, p.z)); this.scene.add(g);
      this.poles.push({ g, cap, h: p.h });
    }
    // the choice markers: a painted gold chevron over each pole you can jump to, and a ring on its cap
    const chev = this.t('hud-chevron.webp');
    for (let k = 0; k < 3; k++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: chev, transparent: true, depthTest: false, fog: false })); sp.scale.set(0.42, 0.34, 1); sp.renderOrder = 10; sp.visible = false; this.scene.add(sp); this.marks.push(sp);
      const ring = new T.Mesh(new T.RingGeometry(0.2, 0.27, 40), new T.MeshBasicNodeMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85, side: T.DoubleSide, fog: false })); ring.rotation.x = -PI / 2; ring.visible = false; this.scene.add(ring); this.rings.push(ring);
    }
    // the lettuce gantry over the last pole, with the cai qing hanging from its arm
    const last = POLES[POLES.length - 1], lp = W(last.x, last.z);
    put('gantry', lp.x + 1.3, 0, lp.z, 0);
    this.lettuce = put('lettuce', lp.x, last.h + 1.55, lp.z, 0, 1.3);
    this.lettuceHome.copy(this.lettuce.position);
    // firecracker strings on posts beside the poles where they go off
    for (const p of POLES.filter((q) => q.fire)) {
      const at = W(p.x, p.z), side = p.x > 0 ? 1.15 : -1.15;
      put('gantry', at.x + side + (side > 0 ? 1.3 : -1.3) * 0.72, 0, at.z, side > 0 ? 0 : PI, 0.72);
      const o = put('firecrackers', at.x + side, 2.6, at.z, 0, 1.3);
      this.crackers.push({ o, at: p.id, burn: 0 });
    }
    // the crowd behind gold rope posts down both sides, the band at the front left
    const crowdTex = this.t('crowd.webp'), crowdFlip = this.t('crowd.webp'); crowdFlip.wrapS = T.RepeatWrapping; crowdFlip.repeat.x = -1;
    for (const [x, z, ry, flip] of [[-4.4, -2.5, PI / 2, false], [-4.4, -9.5, PI / 2, true], [4.4, -2.5, -PI / 2, true], [4.4, -9.5, -PI / 2, false], [-3, -14.6, 0, false], [3.6, -14.6, 0, true]] as const) {
      const t = flip ? crowdFlip : crowdTex;
      const CW = 4.6, CH = CW * 592 / 1531;
      const card = new T.Mesh(new T.PlaneGeometry(CW, CH), new T.MeshBasicNodeMaterial({ map: t, transparent: true, alphaTest: 0.35, side: T.DoubleSide }));
      card.position.set(x - Math.sin(ry) * 0.7, CH / 2, z - (ry === 0 ? 0.7 : 0)); card.rotation.y = ry; this.scene.add(card);
      for (let k = 0; k < 5; k++) { const along = -3 + k * 1.5; put('post', x + (ry === 0 ? along : 0), 0, z + (ry === 0 ? 1 : along), 0); if (k < 4) put('rope', x + (ry === 0 ? along : 0), 0, z + (ry === 0 ? 1 : along), ry === 0 ? 0 : PI / 2); }
    }
    put('drum', -3.0, 0, 1.4, 0.4, 0.8);
    this.catTex = [this.t('cat-up.webp'), this.t('cat-down.webp')]; this.coonTex = [this.t('coon-open.webp'), this.t('coon-clash.webp')];
    this.cat = new T.Sprite(new T.SpriteMaterial({ map: this.catTex[0], transparent: true, alphaTest: 0.3 })); this.cat.scale.set(1.5, 1.95, 1); this.cat.position.set(-3.45, 0.7, 1.9); this.scene.add(this.cat);
    this.coon = new T.Sprite(new T.SpriteMaterial({ map: this.coonTex[0], transparent: true, alphaTest: 0.3 })); this.coon.scale.set(1.25, 1.45, 1); this.coon.position.set(-4.3, 0.6, 0.6); this.scene.add(this.coon);
    for (const n of ['smoke', 'spark', 'confetti', 'leaf']) this.fxTex[n] = this.t(`${n}.webp`);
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

  /** draw one frame of the dance; `g` null on the start card (the lion waits on the first pole) */
  render(g: JongGame | null, dt: number, reduced = false) {
    this.now += dt;
    const beatT = g ? g.beatAt() : this.now * TPS / BEAT, beatSec = BEAT / TPS;
    const sinceTicks = (t0: number) => (g ? (g.t - t0) / TPS : 0);
    // ---- where the lion is and which way it faces
    const w = g ? g.where() : { x: POLES[0].x, y: POLES[0].h, z: POLES[0].z, k: 0, from: 0, to: 0 };
    let face = this.yaw;
    if (g) {
      const p = POLES[g.at], c = g.choice, tgt = g.air ? POLES[g.air.to] : c && c.to >= 0 ? POLES[c.to] : null;
      const src = g.air ? POLES[g.air.from] : p;
      if (tgt) face = Math.atan2(tgt.x - src.x, -(tgt.z - src.z));
      else face = PI;
    } else face = PI;
    let dy = face - this.yaw; while (dy > PI) dy -= 2 * PI; while (dy < -PI) dy += 2 * PI;
    this.yaw += dy * (1 - Math.exp(-10 * dt));
    // ---- the poles: the wobbling pole sways about its foot, carrying the lion with it
    let swayX = 0, swayZ = 0;
    POLES.forEach((p, i) => {
      const pg = this.poles[i].g; let a = 0;
      if (p.wobble) { const amp = (g && g.at === i ? g.sway : 0.15) * 0.07; a = Math.sin(this.now * 5.2) * amp; pg.rotation.z = a; pg.rotation.x = Math.cos(this.now * 3.7) * amp * 0.5; }
      if (g && g.at === i && !g.air) { swayX = -Math.sin(a) * p.h; swayZ = Math.sin(pg.rotation.x) * p.h; }
    });
    const base = W(w.x, w.z).add(new T.Vector3(swayX, w.y + 0.05, swayZ));
    const fwd = new T.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    // Dora a little forward of the pole's middle, Enzo behind her; through a leap he trails her a touch
    const dPos = base.clone().addScaledVector(fwd, 0.15), ePos = base.clone().addScaledVector(fwd, -0.24);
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
    for (const f of [this.dora, this.enzo, this.lion]) f.mixer.update(dt);
    this.dora.root.updateMatrixWorld(true); this.enzo.root.updateMatrixWorld(true);
    // ---- the lion head rides on Dora's raised paws
    const pawL = this.paw(this.dora, 'armL'), pawR = this.paw(this.dora, 'armR');
    const grip = pawL.add(pawR).multiplyScalar(0.5);
    const lr = this.lion.root; lr.position.copy(grip).add(new T.Vector3(0, -0.24, 0)).addScaledVector(fwd, 0.06); lr.rotation.set(0, this.yaw, rock * 1.2); // Dora's head sits up inside the lion's
    lr.updateMatrixWorld(true);
    this.bendCloth();
    // ---- the lettuce: hangs on its hook until plucked, then rides in the lion's jaw
    if (g && (g.phase === 'pluck' || g.phase === 'chew' || g.phase === 'bow' || g.phase === 'done')) {
      const jaw = this.lion.bones.get('jaw');
      if (jaw) { jaw.getWorldPosition(this.tmp); const k = g.phase === 'pluck' ? Math.min(1, sinceTicks(g.phaseT) / 0.35) : 1; this.lettuce.position.lerpVectors(this.lettuceHome, this.tmp.add(new T.Vector3(0, -0.05, 0).addScaledVector(fwd, 0.25)), k); }
      if (g.phase === 'bow' || g.phase === 'done') this.lettuce.visible = false;
      this.plucked = true;
    } else if (this.plucked || !g) { this.lettuce.position.copy(this.lettuceHome); this.lettuce.visible = true; this.plucked = false; }
    this.lettuce.rotation.y = this.now * 0.6;
    // ---- markers over the poles you can jump to
    const cs = g && (g.phase === 'stand' || g.phase === 'stumble') ? g.choices : [];
    for (let k = 0; k < 3; k++) {
      const c = cs[k], sp = this.marks[k], ring = this.rings[k];
      sp.visible = ring.visible = !!c && c.to >= 0;
      if (!c || c.to < 0) continue;
      const p = POLES[c.to], sel = k === g!.sel, bob = Math.sin(this.now * 6) * 0.06;
      sp.position.copy(W(p.x, p.z)).setY(p.h + 0.75 + bob); sp.scale.set(sel ? 0.5 : 0.32, sel ? 0.4 : 0.26, 1);
      (sp.material as T.SpriteMaterial).opacity = sel ? 1 : 0.7;
      ring.position.copy(W(p.x, p.z)).setY(p.h + 0.08); const pulse = 1 + (sel ? 0.12 * Math.max(0, 1 - (beatT % 1) * 3) : 0); ring.scale.setScalar(pulse);
      ((ring.material as T.MeshBasicNodeMaterial).color as T.Color).setHex(c.kind === 'leap' ? 0xff7a3d : 0xffd34d); (ring.material as T.MeshBasicNodeMaterial).opacity = sel ? 0.95 : 0.45;
    }
    // ---- the band plays the beat: the cat strikes on it, the raccoon clashes on the second and fourth
    const bf = ((beatT % 1) + 1) % 1, bn = Math.floor(beatT);
    const ci = bf < 0.22 ? 1 : 0, ri = bf < 0.25 && bn % 2 === 1 ? 1 : 0;
    (this.cat.material as T.SpriteMaterial).map = this.catTex[ci]; (this.coon.material as T.SpriteMaterial).map = this.coonTex[ri];
    // each painted pose keeps its own shape, standing on the same ground line
    const CAT = [548 / 420, 498 / 420], COON = [447 / 420, 600 / 411], cw = 1.05, rw = 0.9;
    this.cat.scale.set(cw, cw * CAT[ci], 1); this.cat.position.y = cw / 2 * CAT[ci];
    this.coon.scale.set(rw, rw * COON[ri], 1); this.coon.position.y = rw / 2 * COON[ri];
    this.beatPulse = Math.max(0, 1 - bf * 4);
    // ---- firecrackers burn down while they bang
    for (const c of this.crackers) { if (c.burn > 0) { c.burn = Math.max(0, c.burn - dt / (beatSec * 3.2)); c.o.scale.y = 1.3 * Math.max(0.15, c.burn); } }
    // ---- effects
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.life -= dt; if (f.life <= 0) { this.scene.remove(f.s); f.s.material.dispose(); this.fx.splice(i, 1); continue; }
      f.s.position.addScaledVector(f.v, dt); f.v.y -= f.fade ? 0 : 3.5 * dt; const k = 1 - f.life / f.max;
      f.s.scale.multiplyScalar(1 + f.grow * dt); f.s.material.rotation += f.spin * dt; f.s.material.opacity = f.fade ? Math.min(1, (1 - k) * 1.6) : 1;
    }
    // ---- the camera: behind the lion looking over the choices while it stands, round to the side for a jump
    const focus = base.clone();
    let want: T.Vector3, look: T.Vector3;
    if (!g) {
      const a = this.now * 0.12; look = new T.Vector3(0, 1.4, -3.2); want = new T.Vector3(Math.sin(a) * 2.5 + 3.2, 3.4, 3.6 + Math.cos(a) * 0.6);
    } else if (g.air) {
      const side = new T.Vector3(-fwd.z, 0, fwd.x); // to the lion's right
      look = focus.clone().add(new T.Vector3(0, 0.55, 0)); want = focus.clone().addScaledVector(side, 3.6).addScaledVector(fwd, -1.2).add(new T.Vector3(0, 1.1, 0));
    } else if (g.phase === 'pluck' || g.phase === 'chew' || g.phase === 'bow' || g.phase === 'done') {
      // the finale from in front and to the left, so the lion faces you and the gantry stays behind it
      look = focus.clone().add(new T.Vector3(0, 0.8, 0)); want = focus.clone().add(new T.Vector3(-2.4, 0.7, -2.6));
    } else {
      const cs2 = g.choices.filter((c) => c.to >= 0);
      const mid = cs2.length ? cs2.reduce((a, c) => a.add(W(POLES[c.to].x, POLES[c.to].z).setY(POLES[c.to].h)), new T.Vector3()).multiplyScalar(1 / cs2.length) : focus.clone();
      const selP = g.choice && g.choice.to >= 0 ? W(POLES[g.choice.to].x, POLES[g.choice.to].z).setY(POLES[g.choice.to].h) : mid;
      // three-quarter view from beside the lion as it faces the picked pole, so the head shows in profile and the
      // pole ahead is clear; the camera takes the side away from the other choices so they stay in view too
      const rightF = new T.Vector3(-fwd.z, 0, fwd.x);
      const others = cs2.filter((c) => c !== g.choice && !(g.choice && c.to === g.choice.to)).reduce((a, c) => a + W(POLES[c.to].x, POLES[c.to].z).sub(focus).dot(rightF), 0);
      let side = others > 0.15 ? -1 : others < -0.15 ? 1 : (this.camSide || 1);
      // on a firecracker pole, stay on the far side from the string's post so it never blocks the view
      const here = POLES[g.at]; if (here.fire && Math.abs(rightF.x) > 0.2) side = Math.sign(rightF.x) * (here.x > 0 ? -1 : 1);
      this.camSide = side;
      look = focus.clone().lerp(selP, 0.45).lerp(mid, 0.15).add(new T.Vector3(0, 0.75, 0));
      want = focus.clone().addScaledVector(fwd, 0.3).addScaledVector(rightF, 3.5 * side).add(new T.Vector3(0, 2.3, 0));
    }
    if (this.debugCam) {
      const { az, el, dist } = this.debugCam, a = az * PI / 180, e = el * PI / 180;
      look = focus.clone().add(new T.Vector3(0, 0.5, 0)); want = look.clone().add(new T.Vector3(Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist));
      this.camPos.copy(want); this.camLook.copy(look); this.camInit = true;
    }
    if (!this.camInit) { this.camPos.copy(want); this.camLook.copy(look); this.camInit = true; }
    const ck = reduced ? 3 : 3.2;
    this.camPos.set(damp(this.camPos.x, want.x, ck, dt), damp(this.camPos.y, want.y, ck, dt), damp(this.camPos.z, want.z, ck, dt));
    this.camLook.set(damp(this.camLook.x, look.x, ck * 1.4, dt), damp(this.camLook.y, look.y, ck * 1.4, dt), damp(this.camLook.z, look.z, ck * 1.4, dt));
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const sh = reduced ? 0 : this.shake * 0.06;
    this.cam.position.copy(this.camPos).add(new T.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, 0));
    this.cam.lookAt(this.camLook);
    this.sun.position.set(focus.x + 6, 12, focus.z + 5); this.sun.target.position.copy(focus);
    this.pipe.render();
  }

  /** a figure's paw (the end of its long sleeve) in the world */
  private paw(f: Fig, bone: string) {
    const b = f.bones.get(bone)!; const p = new T.Vector3(); b.getWorldPosition(p);
    const q = new T.Quaternion(); b.getWorldQuaternion(q);
    return p.add(new T.Vector3(0, 0.34 * FIG, 0).applyQuaternion(q));
  }

  /** bend the lion's body cloth from the back of its head, arched over Enzo, down to his back */
  private bendCloth() {
    const L = this.lion, head = L.bones.get('head'), c0 = L.bones.get('cloth0'); if (!head || !c0) return;
    const chain: T.Bone[] = []; for (let i = 0; ; i++) { const b = L.bones.get(`cloth${i}`); if (!b) break; chain.push(b); }
    const tail = L.bones.get('tail');
    const start = new T.Vector3(); c0.getWorldPosition(start);
    const eb = this.enzo.bones.get('head') ?? this.enzo.bones.get('body')!; const end = new T.Vector3(); eb.getWorldPosition(end);
    const back = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    end.add(new T.Vector3(0, 0.36 * FIG, 0)).addScaledVector(back, 0.3);
    const ctrl = start.clone().lerp(end, 0.5).add(new T.Vector3(0, 0.12, 0));
    const pts: T.Vector3[] = [];
    const n = chain.length + (tail ? 1 : 0);
    for (let i = 0; i <= n; i++) { const t = i / n, a = 1 - t; pts.push(new T.Vector3().addScaledVector(start, a * a).addScaledVector(ctrl, 2 * a * t).addScaledVector(end, t * t)); }
    const all = tail ? [...chain, tail] : chain, qRoot = this.lion.root.getWorldQuaternion(new T.Quaternion()), qP = new T.Quaternion(), inv = new T.Matrix4();
    all.forEach((b, i) => {
      const rest = this.clothRest.get(b.name); if (!rest) return;
      const p = pts[i], dir = pts[i + 1].clone().sub(p).normalize();
      // turn the bone from its rest direction (in the world, as the lion now faces) to the curve's, keeping its roll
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
      case 'land': this.puffs(this.dora.root.position.clone().add(new T.Vector3(0, 0.05, 0)), 5, 'smoke', 0.25, 0.6); if (e.kind === 'leap') this.shake = 0.5; break;
      case 'jump': if (e.kind === 'leap') this.puffs(at.clone().add(new T.Vector3(0, 0.3, 0)), 6, 'spark', 0.18, 0.5); break;
      case 'stumble': this.shake = 0.7; this.puffs(this.dora.root.position.clone().add(new T.Vector3(0, 0.1, 0)), 3, 'smoke', 0.3, 0.6); break;
      case 'fire': { const c = this.crackers.find((x) => x.at === e.at); if (c) c.burn = 1; break; }
      case 'bang': {
        const c = this.crackers.find((x) => x.burn > 0) ?? this.crackers.find((x) => x.at === g.at);
        if (c) { const p = c.o.position.clone().add(new T.Vector3(0, -1.3 * c.o.scale.y + 0.1, 0)); this.puffs(p, 4, 'spark', 0.35, 1.6); this.puffs(p, 3, 'smoke', 0.6, 0.5, true); }
        this.shake = Math.max(this.shake, 0.35); break;
      }
      case 'scare': this.puffs(at.clone().add(new T.Vector3(0, 0.5, 0)), 8, 'confetti', 0.25, 1.4); break;
      case 'flourish': if (e.onBeat && e.gain > 0) this.puffs(at.clone().add(new T.Vector3(0, 0.6, 0)), 2, 'spark', 0.14, 0.6); break;
      case 'pluck': this.puffs(this.lettuceHome.clone(), 8, 'leaf', 0.22, 1.2); break;
      case 'chew': this.puffs(at.clone().add(new T.Vector3(0, 0.25, 0)), 10, 'leaf', 0.2, 1.6); break;
      case 'done': this.puffs(at.clone().add(new T.Vector3(0, 1.2, 0)), 26, 'confetti', 0.3, 2.4); break;
      default: break;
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
    return g.choices.map((c, i) => ({ c, i })).filter(({ c }) => c.to >= 0).map(({ c, i }) => {
      const p = POLES[c.to], v = W(p.x, p.z).setY(p.h + 1.0).project(this.cam);
      return { dir: c.dir, x: (v.x + 1) / 2, y: (1 - v.y) / 2, sel: i === g.sel, kind: c.kind, on: v.z < 1 };
    });
  }
  /** where a world point is on screen (fractions), for the tests */
  screenOf(which: 'dora' | 'enzo' | 'lion') {
    const o = which === 'lion' ? this.lion.root : which === 'dora' ? this.dora.root : this.enzo.root;
    const a = o.position.clone().project(this.cam), b = o.position.clone().add(new T.Vector3(0, which === 'lion' ? 0.4 : FIG, 0)).project(this.cam);
    const h = this.renderer.domElement.clientHeight;
    return { x: (a.x + 1) / 2, y: (1 - a.y) / 2, px: Math.abs(a.y - b.y) / 2 * h };
  }
}
