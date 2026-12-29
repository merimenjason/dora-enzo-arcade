// Matchbox: drawing only. Three.js on the WebGPU renderer (WebGL 2 by itself where there is none). The spiders are live 3D;
// the kampong, the children, the leaves, the floor and the matchbox prints are paintings from public/matchbox. The leaf is a mesh over leafY from the rules, so what bends is what the spiders stand
// on; the spiders are lib/matchbox-spider.ts. Four places: the title, the catch in the pandan, the bout and the tray.
// The rules' (x, y) is (x, -z) here.
import * as T from 'three/webgpu';
import * as TSL from 'three/tsl';
import { SpiderRig, type Drive, type Pose } from './matchbox-spider';
import { MOODS, RIG, type Face, type Mood } from './matchbox-faces';
import { LIGHT, basic, paintWorld, setWorld, toEye, water, world, type N } from './matchbox-look';
import { CUP_T, DOWN_T, GUARD_AFTER, HOP_T, OUT_T, PERCHES, RISE_T, STIR, TIRED, TPS, inside, leafY, newBout, rim, type Bout, type Catch, type CatchEv, type Ev, type Kind, type RivalId, type Spider } from './matchbox-game';

const PI = Math.PI, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), lerp = (a: number, b: number, k: number) => a + (b - a) * k, damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt)), ease = (k: number) => k * k * (3 - 2 * k);
/** which printed label each kind of spider lives under, and where its empty ribbon is */
const KIND_AT: Kind[] = ['steady', 'hasty', 'stubborn'], LABEL_Y = [622, 622, 622];
const RINGS = 24, SEGS = 84, DROPS = 30, MOTES = 42;
const { texture, uv, vec2, vec3, float, pow, max, dot, normalize, normalWorld, positionWorld, reflect, mix, smoothstep, sin, uniform } = TSL as unknown as Record<string, N>;
export type Place = 'title' | 'catch' | 'bout' | 'tray';
type Puff = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; g: number };
/** a drop of water: where it lies, how big, and once it is shaken loose, how it flies; `t` seconds until it has gathered again */
type Drop = { x: number; y: number; r: number; h: number; vx: number; vy: number; vh: number; st: 'lie' | 'fly' | 'gone'; t: number; grow: number };
/** one of the children: a painting on a soft sheet that is pulled about as they look, breathe and listen */
type Kid = { m: T.Mesh; who: Face; mood: Mood; hop: number; tex: T.Texture; side: 0 | 1; yaw: number; pitch: number; roll: number; held: number; blink: number; ear: [number, number]; twitch: number; which: 0 | 1; rest: Float32Array };
type Art = Record<string, HTMLImageElement>;
const PAINTINGS = ['day', 'dusk', 'pandan', 'ketapang', 'keladi', 'floor', 'lid', 'labels', 'strip', 'bedding', 'dora', 'enzo', 'ahboon', 'siti', 'meng', 'sweelan', 'muthu'];
const fetchArt = async (): Promise<Art> => Object.fromEntries(await Promise.all(PAINTINGS.map((n) => new Promise<[string, HTMLImageElement]>((ok, no) => { const i = new Image(); i.onload = () => ok([n, i]); i.onerror = () => no(new Error(`The picture ${n} didn’t load`)); i.src = `/matchbox/${n}.webp`; }))));
export const OWNER: Record<RivalId, Face> = { tiger: 'ahboon', permata: 'siti', dragon: 'meng', wayang: 'sweelan', raja: 'muthu' };

export class MatchboxScene {
  backend: 'webgpu' | 'webgl2'; place: Place = 'title'; reduced = false; onStep: ((who: 0 | 1, x: number) => void) | null = null;
  private r: T.WebGPURenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(34, 16 / 9, 0.1, 80); private key: T.DirectionalLight; private time = 0;
  private shake = 0; private kick = 0; private look = new T.Vector3(); private eye = new T.Vector3(); private cut = true; private tmp = new T.Vector3(); private col = new T.Color();
  // the leaf and what is on it
  private leafG = new T.Group(); private leaf!: T.Mesh; private leafM: Record<string, T.MeshStandardNodeMaterial | T.MeshLambertNodeMaterial> = {}; private stem!: T.Mesh; private ring!: T.Mesh; private ringM!: T.MeshBasicNodeMaterial; private pulse!: T.Mesh; private pulseM!: T.MeshBasicNodeMaterial; private pulseT = 9; private drops: Drop[] = []; private dropM!: T.InstancedMesh; private wetM!: T.InstancedMesh; private airG = new T.Group(); private motes!: T.InstancedMesh; private front!: T.Mesh; private frontM!: T.MeshBasicNodeMaterial; private frontY = 1; private lit: { sway: N; warm: N; shade: N; wet: N; day: N } = { sway: uniform(0), warm: uniform(new T.Color(1, 1, 1)), shade: uniform(new T.Color(1, 1, 1)), wet: uniform(0.3), day: uniform(1) }; private worlds: Record<string, T.Texture> = {}; private sun = new T.Vector3(); private stir = 0; private wasSt: [string, string] = ['', '']; private lid!: T.Group; private hemi!: T.HemisphereLight; private fill!: T.DirectionalLight; private backM!: T.MeshBasicNodeMaterial; private silk!: T.Mesh; private stars: T.Mesh[] = []; private warn!: T.Mesh; private warnM!: T.MeshBasicNodeMaterial; private breath = 0;
  private you: SpiderRig | null = null; private foe: SpiderRig | null = null; private bout: Bout | null = null; private rigKey = '';
  private kids: Kid[] = []; private faces = new Map<Face, T.Texture>(); private kidsG = new T.Group(); private hedgeM!: T.MeshBasicNodeMaterial;
  private puffs: Puff[] = []; private puffM!: T.InstancedMesh; private o = new T.Object3D(); private back!: T.Mesh; private views: Record<string, T.Texture> = {};
  // the title
  private idleBout = newBout({ seed: 5, rival: 'tiger' }); private point = new T.Vector2(0.2, 0.1); private leapT = -1;
  // the catch
  private catchG = new T.Group(); private blades: { m: T.Mesh; base: T.Euler; sway: number; perch: number }[] = []; private paws: T.Group[] = []; private wild: SpiderRig | null = null; private wildAt = new T.Group(); private c: Catch | null = null; private held = 0;
  // the tray
  private trayG = new T.Group(); private boards: Record<string, T.Texture> = {}; private boxes: { g: T.Group; drawer: T.Group; rig: SpiderRig; label: T.CanvasTexture; name: string; open: number }[] = []; private pick = 0; private fly!: T.Group; private feedT = -1; private trayKey = '';

  static async create(canvas: HTMLCanvasElement) { const r = new T.WebGPURenderer({ canvas, antialias: true }), [art] = await Promise.all([fetchArt(), r.init()]), s = new MatchboxScene(r, art); s.resize(); await s.warm(); return s; }
  /** build every shader up front, so nothing stalls the first time it shows */
  private async warm() { const b = newBout({ seed: 2, rival: 'raja' }); this.setBout(b, 'steady'); this.setTray([{ kind: 'steady', name: '' }], 0); const hid: T.Object3D[] = []; this.scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } }); this.puff(0, -50, 0, 2, 0, 0, 0.01, 0xffffff); this.puffM.count = 1; for (const f of ['dora', 'enzo', 'ahboon', 'siti', 'meng', 'sweelan', 'muthu'] as Face[]) this.faceTex(f); for (const t of [...Object.values(this.views), ...this.faces.values(), ...Object.values(this.worlds), ...Object.values(this.leafM).map((m) => m.map!)]) this.r.initTexture(t); /* every painting is on the card before it is wanted */ await this.r.compileAsync(this.scene, this.cam); this.r.render(this.scene, this.cam); for (const o of hid) o.visible = false; this.trayKey = ''; for (const q of this.boxes) { q.rig.dispose(); this.trayG.remove(q.g); } this.boxes = []; this.setTitle('steady'); }
  private constructor(r: T.WebGPURenderer, private art: Art) {
    this.r = r; this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.backend === 'webgpu' ? 2 : 1.5)); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene.add(this.hemi = new T.HemisphereLight(0xcfe0ff, 0x24401a, 0.9));
    // the low morning sun behind the leaf, coming through the trees, and a faint cool light from our side
    const k = this.key = new T.DirectionalLight(0xffcf8a, 5); k.position.set(4.6, 4.3, -6.2); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); const c = k.shadow.camera; c.left = c.bottom = -4.6; c.right = c.top = 4.6; c.near = 1; c.far = 22; k.shadow.bias = -0.0008; k.shadow.normalBias = 0.02; k.shadow.radius = 4; this.scene.add(k, k.target); this.sun.copy(k.position).normalize(); LIGHT.dir.value.copy(this.sun);
    const f = this.fill = new T.DirectionalLight(0xbcd0ff, 0.5); f.position.set(-3, 4, 7); this.scene.add(f);
    this.worlds.day = paintWorld(this.art.day, this.sun, { top: '#5f97d8', sky: '#d8e6ea', leaf: '#8fb830', deep: '#2c4a12', glow: '#ffe6a0' }); this.worlds.dusk = paintWorld(this.art.dusk, this.sun, { top: '#2a2456', sky: '#7a5aa8', leaf: '#4a4418', deep: '#14120c', glow: '#ff9a4a' }); setWorld(this.worlds.day);
    this.backdrop(); this.buildLeaf(); this.buildFx(); this.buildAir(); this.buildCatch(); this.buildTray(); this.hedge(); this.scene.add(this.kidsG);
    this.idleBout.you.x = 0; this.idleBout.you.y = -0.3; this.idleBout.foe.st = 'out'; this.setPlace('title');
  }
  resize() { const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  dispose() { this.you?.dispose(); this.foe?.dispose(); this.wild?.dispose(); for (const b of this.boxes) b.rig.dispose(); this.scene.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { (q as T.MeshStandardMaterial).map?.dispose(); q.dispose(); } }); for (const t of [...this.faces.values(), ...Object.values(this.views), ...Object.values(this.worlds)]) t.dispose(); this.r.dispose(); }

  // ---- building
  private canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) { const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!); const t = new T.CanvasTexture(e); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
  private picture(n: string) { const t = new T.Texture(this.art[n]); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; }
  /** a painting that always fills the picture behind everything, and slides a little against the camera */
  private backdrop() {
    for (const n of ['day', 'dusk', 'pandan']) this.views[n] = this.picture(n);
    const m = this.backM = new T.MeshBasicNodeMaterial({ map: this.views.day, toneMapped: false, depthWrite: false, depthTest: false }); this.back = new T.Mesh(new T.PlaneGeometry(1, 1), m); this.back.renderOrder = -10; this.back.frustumCulled = false; this.scene.add(this.back); this.scene.background = new T.Color(0x7f9d58);
  }
  private view(n: string) { if (this.backM.map !== this.views[n]) this.backM.map = this.views[n]; }
  private fillBack() {
    const c = this.cam, D = 60, h = 2 * Math.tan((c.fov * PI) / 360) * D, w = h * c.aspect, k = Math.max(w * 1.12, h * 1.12 * 1.5); this.back.scale.set(k, k / 1.5, 1); this.back.quaternion.copy(c.quaternion); const f = new T.Vector3(0, 0, -1).applyQuaternion(c.quaternion);
    this.back.position.copy(c.position).addScaledVector(f, D); const q = new T.Vector3(1, 0, 0).applyQuaternion(c.quaternion); this.back.position.addScaledVector(q, clamp(-c.position.x * 1.4, -1, 1) * (k - w) * 0.45).addScaledVector(q.set(0, 1, 0).applyQuaternion(c.quaternion), -(k / 1.5 - h) * 0.42);
  }
  private leafTex(kind: 'ketapang' | 'keladi') { return this.picture(kind); }
  /** a leaf with the sun behind it: patches of light through the trees, a glow of yellow-green where it shines through, dark
   *  green where it does not, and a wet shine along the veins that shows the yard and the sun in it */
  private leafMat(t: T.Texture, thin: number) {
    const tex = texture(t), soft = texture(t).level(float(5)), m = new T.MeshLambertNodeMaterial({ map: t, bumpMap: t, bumpScale: 0.45, side: T.DoubleSide }), p = positionWorld, w = this.lit.sway, a = sin(p.x.mul(1.35).add(p.z.mul(0.8)).add(w)).mul(sin(p.z.mul(1.7).sub(p.x.mul(0.55)).add(w.mul(0.7)).add(1.3))), b = sin(p.x.mul(3.1).sub(p.z.mul(1.9)).sub(w.mul(0.8))).mul(sin(p.z.mul(3.7).add(p.x.mul(1.2)).add(2))), mid = float(1).sub(smoothstep(0.6, 2.4, p.xz.length())), d = smoothstep(-0.55, 0.75, a.mul(0.7).add(b.mul(0.4)).add(mid.mul(0.45)));
    const grade = mix(this.lit.shade, this.lit.warm, d), V = toEye(), ridge = tex.g.sub(soft.g), n = normalize(normalWorld.add(vec3(0, 0, ridge.mul(1.3)))), R = reflect(V.negate(), n), f = pow(float(1).sub(max(dot(n, V), 0)), 2.6), H = normalize(V.add(LIGHT.dir)), e = world(R, 2.2);
    const nodes = m as unknown as { colorNode: N; emissiveNode: N }; const tint = mix(tex.rgb.mul(1.6), vec3(1, 1, 1), 0.3); nodes.colorNode = tex.rgb.mul(tex.rgb.mul(0.5).add(0.62)).mul(grade).mul(1 / thin); nodes.emissiveNode = tex.rgb.mul(tex.rgb.mul(0.7).add(0.12)).mul(vec3(0.62, 0.95, 0.2)).mul(d.mul(0.9).add(0.1)).mul(0.34).mul(this.lit.day).add(e.mul(tint).mul(f).mul(this.lit.wet).mul(d.mul(0.5).add(0.5)).mul(0.55)).add(LIGHT.sun.mul(tint).mul(pow(max(dot(n, H), 0), 90)).mul(this.lit.wet).mul(0.9)); return m;
  }
  private buildLeaf() {
    const n = RINGS * SEGS + 1, g = new T.BufferGeometry(), idx: number[] = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3));
    for (let s = 0; s < SEGS; s++) { idx.push(0, 1 + s, 1 + ((s + 1) % SEGS)); for (let r = 0; r < RINGS - 1; r++) { const a = 1 + r * SEGS + s, b = 1 + r * SEGS + ((s + 1) % SEGS), c = a + SEGS, d = b + SEGS; idx.push(a, c, b, b, c, d); } } g.setIndex(idx);
    for (const k of ['ketapang', 'keladi'] as const) { const t = this.leafTex(k); this.leafM[k] = this.leafMat(t, k === 'keladi' ? 0.8 : 1); }
    this.buildLid();
    this.leaf = new T.Mesh(g, this.leafM.ketapang); this.leaf.receiveShadow = true; this.leaf.frustumCulled = false; this.leafG.add(this.leaf);
    this.stem = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, -0.02, 0), new T.Vector3(0, -0.14, 0.7), new T.Vector3(0.1, -1.3, 1.6), new T.Vector3(0.3, -4, 2)]), 20, 0.075, 8), new T.MeshStandardNodeMaterial({ color: 0x9aa84a, roughness: 0.7 })); this.stem.frustumCulled = false; this.leafG.add(this.stem); this.scene.add(this.leafG);
    const strip = () => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(66 * 2 * 3), 3)); const ix: number[] = []; for (let i = 0; i < 65; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); q.setIndex(ix); return q; };
    this.ringM = new T.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false, toneMapped: false }); this.pulseM = this.ringM.clone() as T.MeshBasicNodeMaterial; this.warnM = this.ringM.clone() as T.MeshBasicNodeMaterial; this.warnM.color.set(0xff5a2a); this.warn = new T.Mesh(strip(), this.warnM); this.ring = new T.Mesh(strip(), this.ringM); this.pulse = new T.Mesh(strip(), this.pulseM); 
    { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + (i / 10) * PI * 2, q = i % 2 ? 0.05 : 0.115; if (i) sh.lineTo(Math.cos(a) * q, Math.sin(a) * q); else sh.moveTo(Math.cos(a) * q, Math.sin(a) * q); } const g = new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), gold = new T.MeshStandardNodeMaterial({ color: 0xffd23c, emissive: 0xffa812, emissiveIntensity: 0.65, roughness: 0.5 }); for (let i = 0; i < 8; i++) { const q = new T.Mesh(g, gold); q.visible = false; this.stars.push(q); this.leafG.add(q); } }
    for (const m of [this.ring, this.pulse, this.warn]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 2; this.leafG.add(m); }
    this.silk = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 1, 5), new T.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); this.silk.visible = false; this.silk.frustumCulled = false; this.leafG.add(this.silk);
  }
  /** a ring lying on the leaf round (x, y), from the top, `part` of the way round */
  private lay(m: T.Mesh, b: Bout, x: number, y: number, r0: number, r1: number, part = 1) {
    const p = m.geometry.attributes.position as T.BufferAttribute; for (let i = 0; i <= 65; i++) { const a = PI / 2 - (i / 65) * PI * 2 * part, c = Math.cos(a), s = Math.sin(a); p.setXYZ(i * 2, x + c * r0, leafY(b, x + c * r0, y + s * r0) + 0.025, -(y + s * r0)); p.setXYZ(i * 2 + 1, x + c * r1, leafY(b, x + c * r1, y + s * r1) + 0.025, -(y + s * r1)); } p.needsUpdate = true; m.visible = true;
  }
  /** a matchbox to fight on: the label on top, the striking strip round the side */
  private buildLid() {
    const t = this.canvas(2048, 2048, (c) => { /* the top of the leaf's mesh is mapped by place: 6.6 units across the picture */ const W = (2.02 / 6.6) * 2048, H = (1.12 / 6.6) * 2048; c.fillStyle = '#c93a28'; c.fillRect(0, 0, 2048, 2048); c.drawImage(this.art.lid, 1024 - W, 1024 - H, W * 2, H * 2); });
    this.leafM.lid = new T.MeshStandardNodeMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, roughness: 0.7, side: T.DoubleSide });
    const shape = new T.Shape(); for (let i = 0; i < 72; i++) { const a = (i / 72) * PI * 2, r = rim('lid', a) - 0.015; if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    this.lid = new T.Group(); const st = this.picture('strip'); st.wrapS = T.RepeatWrapping; st.repeat.set(1 / 2.4, 1 / 0.7); st.offset.y = 1; const side = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: false }).rotateX(PI / 2), new T.MeshStandardNodeMaterial({ map: st, roughness: 0.95 })); { const g = side.geometry, p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) u.setXY(i, Math.abs(n.getX(i)) > 0.7 ? p.getZ(i) : p.getX(i), p.getY(i)); } side.position.y = -0.02; this.lid.add(side); this.lid.visible = false; this.leafG.add(this.lid);
  }
  /** drops of water lying on the leaf, away from the middle; after the rain there are many, and they are fatter */
  private wetten(b: Bout) {
    const wet = b.twist === 'wet', n = b.leafId === 'lid' ? 0 : wet ? DROPS : 13; this.lit.wet.value = wet ? 1.5 : 0.75; let s = 23; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    this.drops = Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + 0.5, k = 0.44 + 0.47 * Math.sqrt(r()), q = rim(b.leafId, a) * k; return { x: Math.cos(a) * q, y: Math.sin(a) * q, r: (i % 5 === 0 ? 0.13 : i % 3 === 0 ? 0.085 : 0.045) * (0.8 + r() * 0.4) * (wet ? 1.12 : 1), h: 0, vx: 0, vy: 0, vh: 0, st: 'lie', t: 0, grow: 1 }; });
  }
  /** shake drops loose round (x, y): they hop off the leaf, fall back or roll away, and gather again after a while */
  private loosen(x: number, y: number, far: number, k: number) { for (const d of this.drops) { const g = Math.hypot(d.x - x, d.y - y); if (d.st !== 'lie' || g > far || d.grow < 0.6) continue; const q = k * (1 - (g / far) * 0.6), a = Math.atan2(d.y - y, d.x - x); d.st = 'fly'; d.vh = 1.1 + q * 1.5; d.vx = Math.cos(a) * q * 0.9; d.vy = Math.sin(a) * q * 0.9; } }
  private drawDrops(b: Bout, dt: number) {
    let n = 0; const o = this.o, bodies = [b.you, b.foe]; for (const d of this.drops) {
      if (d.st === 'gone') { d.t -= dt; if (d.t <= 0 && bodies.every((s) => Math.hypot(s.x - d.x, s.y - d.y) > 0.9)) { d.st = 'lie'; d.grow = 0; d.h = 0; } else continue; }
      if (d.st === 'lie') { d.grow = Math.min(1, d.grow + dt * 0.35); if (bodies.some((s) => s.z < 0.2 && s.st !== 'out' && Math.hypot(s.x - d.x, s.y - d.y) < 0.5)) this.loosen(d.x + 0.01, d.y - 0.1, 0.05 + d.r, 0.5); }
      else { d.vh -= dt * 7.5; d.h += d.vh * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.h <= 0 && d.vh < 0) { const a = Math.atan2(d.y, d.x); if (Math.hypot(d.x, d.y) < rim(b.leafId, a)) { this.puff(d.x, leafY(b, d.x, d.y) + 0.03, -d.y, 5, 0.9, 0.9, d.r * 0.22, 0xeaf6ff, 5, 0.4); d.st = 'gone'; d.t = 5 + (d.r * 97 % 1) * 7; const w = 0.62 + (d.r * 53 % 1) * 0.28; d.x = Math.cos(a) * rim(b.leafId, a) * w; d.y = Math.sin(a) * rim(b.leafId, a) * w; continue; } if (d.h < -3) { d.st = 'gone'; d.t = 9; const w = 0.7 * rim(b.leafId, a); d.x = Math.cos(a) * w; d.y = Math.sin(a) * w; continue; } } }
      const g = d.r * ease(d.grow), fly = d.st === 'fly', st = fly ? 1 + clamp(d.vh * 0.08, -0.12, 0.2) : 0.8, y0 = leafY(b, d.x, d.y); o.rotation.set(0, 0, 0); o.position.set(d.x, y0 + d.h + g * (fly ? 1 : 0.62), -d.y); o.scale.set(g, g * st, g); o.updateMatrix(); this.dropM.setMatrixAt(n, o.matrix);
      o.position.set(d.x - this.sun.x * g * 0.9, y0 + 0.012, -d.y - this.sun.z * g * 0.9); o.rotation.set(0, Math.atan2(-this.sun.x, -this.sun.z), 0); o.scale.setScalar(Math.max(0.0001, d.h > 0 ? g * 2.4 / (1 + d.h * 3) : d.h < 0 ? 0 : g * 2.4)); o.updateMatrix(); this.wetM.setMatrixAt(n, o.matrix); n++;
    } o.rotation.set(0, 0, 0); this.dropM.count = this.wetM.count = n; this.dropM.visible = this.wetM.visible = n > 0; this.dropM.instanceMatrix.needsUpdate = this.wetM.instanceMatrix.needsUpdate = true;
  }
  /** day on the leaf, dusk on the leaf, or a softer light where the matchboxes and the pandan are */
  private light(dusk: boolean, soft = false) {
    const L = LIGHT; this.hedgeM.color.set(dusk ? 0x4a4068 : 0xb4b89a); this.hemi.color.set(dusk ? 0x7a78c8 : soft ? 0xfff0dc : 0xcfe0ff); this.hemi.groundColor.set(dusk ? 0x241c3a : soft ? 0x6a5a3a : 0x24401a); this.hemi.intensity = dusk ? 0.7 : soft ? 1.3 : 0.7; this.key.color.set(dusk ? 0xff8a3c : soft ? 0xffdca6 : 0xffcf8a); this.key.intensity = dusk ? 4.4 : soft ? 3.8 : 6.2; this.fill.color.set(dusk ? 0x6a78d8 : soft ? 0xfff0e0 : 0xbcd0ff); this.fill.intensity = dusk ? 0.42 : soft ? 1.1 : 0.5; if (dusk) this.view('dusk'); setWorld(this.worlds[dusk ? 'dusk' : 'day']);
    L.sun.value.setRGB(...((dusk ? [1.25, 0.5, 0.18] : soft ? [1.1, 0.9, 0.62] : [1.35, 1, 0.6]) as [number, number, number])); L.sky.value.setRGB(...((dusk ? [0.2, 0.2, 0.42] : soft ? [0.62, 0.62, 0.62] : [0.44, 0.52, 0.62]) as [number, number, number])); L.ground.value.setRGB(...((dusk ? [0.09, 0.06, 0.12] : soft ? [0.3, 0.24, 0.16] : [0.16, 0.22, 0.07]) as [number, number, number])); L.shine.value = dusk ? 1.25 : 1;
    this.lit.warm.value.setRGB(...((dusk ? [0.4, 1.15, 1.1] : [1, 1.18, 0.8]) as [number, number, number])); this.lit.shade.value.setRGB(...((dusk ? [0.4, 0.42, 0.6] : [0.3, 0.46, 0.4]) as [number, number, number])); this.lit.day.value = dusk ? 0.25 : 1; this.frontM.color.set(dusk ? 0x5a4a78 : 0xd8d4b0);
    this.leafM.lid.emissiveIntensity = dusk ? 0.05 : 0.12; for (const k of this.kids) (k.m.material as T.MeshBasicNodeMaterial).color.set(dusk ? 0x8f7aa8 : 0xf6efe4);
  }
  /** what hangs in the air between us and the leaf: specks in the sunlight, and the near edge of a leaf far out of focus */
  private buildAir() {
    const wm = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, map: this.canvas(128, 128, (c) => { let g = c.createRadialGradient(64, 60, 6, 64, 64, 62); g.addColorStop(0, 'rgba(8,26,4,.62)'); g.addColorStop(0.55, 'rgba(8,26,4,.42)'); g.addColorStop(1, 'rgba(8,26,4,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); g = c.createRadialGradient(64, 78, 1, 64, 76, 26); g.addColorStop(0, 'rgba(255,250,190,1)'); g.addColorStop(0.4, 'rgba(240,240,110,.75)'); g.addColorStop(1, 'rgba(200,230,60,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), polygonOffset: true, polygonOffsetFactor: -2 });
    this.wetM = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), wm, DROPS); this.dropM = new T.InstancedMesh(new T.SphereGeometry(1, 26, 18), water(), DROPS); for (const m of [this.wetM, this.dropM]) { m.count = 0; m.frustumCulled = false; this.leafG.add(m); }
    const q = uv().sub(0.5).length().mul(2), sm = basic(vec3(1, 0.7, 0.26).mul(pow(float(1).sub(smoothstep(0, 1, q)), 1.6).mul(this.lit.day.mul(0.35).add(0.35))), { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }); this.motes = new T.InstancedMesh(new T.PlaneGeometry(1, 1), sm, MOTES); this.motes.frustumCulled = false; this.airG.add(this.motes);
    const t = this.canvas(1536, 384, (c) => {
      let s = 9; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const edge = (y0: number, y1: number, y2: number, top: string, low: string, blur: number) => { try { c.filter = `blur(${blur}px)`; } catch { /* a sharper leaf */ } const g = c.createLinearGradient(0, Math.min(y0, y1, y2) - 10, 0, 384); g.addColorStop(0, top); g.addColorStop(0.3, low); g.addColorStop(1, '#0e2406'); c.fillStyle = g; c.beginPath(); c.moveTo(-80, 460); c.lineTo(-80, y0); c.bezierCurveTo(420, y1, 640, y2 + 60, 900, y2 + 40); c.bezierCurveTo(1160, y2 + 20, 1340, y2 - 60, 1620, y2 - 90); c.lineTo(1620, 460); c.fill(); };
      edge(96, 70, 190, '#a9cc46', '#4d7f1c', 17); edge(170, 200, 262, '#86b434', '#33600f', 24); try { c.filter = 'blur(5px)'; } catch { /* sharper lights */ }
      c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 34; i++) { const x = r() * 1536, y = 118 + Math.abs(x / 1536 - 0.55) * -70 + r() * 150, q2 = 5 + r() ** 2 * 22; c.fillStyle = `rgba(255,${222 + r() * 26},${140 + r() * 70},${0.3 + r() * 0.55})`; c.beginPath(); c.arc(x, y + 40, q2, 0, 7); c.fill(); } c.filter = 'none';
    }); this.frontM = new T.MeshBasicNodeMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }); this.front = new T.Mesh(new T.PlaneGeometry(1, 1), this.frontM); this.front.renderOrder = 60; this.front.frustumCulled = false; this.airG.add(this.front); this.scene.add(this.airG);
  }
  /** the near leaf lies along the bottom of the picture, and sinks out of the way of any foot that comes near it */
  private drawAir(low: number, dt: number) {
    this.lit.sway.value = this.time * (this.reduced ? 0.1 : 0.32); const c = this.cam, D = 3, h = 2 * Math.tan((c.fov * PI) / 360) * D, w = h * c.aspect, tall = w * 0.25 * 1.02; this.frontY = damp(this.frontY, clamp(low + 0.055, 0.86, 1.2), low + 0.055 > this.frontY ? 14 : 1.6, dt); this.front.scale.set(w * 1.04, tall, 1); this.front.quaternion.copy(c.quaternion); const top = 0.5 - this.frontY + 0.2 * (tall / h); this.front.position.copy(c.position).add(this.tmp.set(-c.position.x * 0.02, top * h - tall / 2, -D).applyQuaternion(c.quaternion));
    const o = this.o, n = this.reduced ? 16 : MOTES; for (let i = 0; i < n; i++) { const a = i * 2.39996, t = this.time * (0.05 + (i % 5) * 0.014) + i * 0.37, z = 1.9 - (i % 9) * 0.62; o.position.set(Math.sin(a) * 3.4 + Math.sin(t * 3 + i) * 0.35, ((t * 0.55 + (i * 0.618) % 1) % 1) * 2.7 - 0.1, z); o.quaternion.copy(c.quaternion); o.scale.setScalar((0.022 + (i % 4) * 0.009 + (i % 11 === 0 ? 0.05 : 0)) * (0.55 + 0.45 * Math.sin(this.time * 1.6 + i * 1.7))); o.updateMatrix(); this.motes.setMatrixAt(i, o.matrix); } this.motes.count = n; this.motes.instanceMatrix.needsUpdate = true; o.quaternion.identity();
  }
  private buildFx() { this.puffM = new T.InstancedMesh(new T.IcosahedronGeometry(0.72, 2), basic(vec3(1, 1, 1).mul(normalize(normalWorld).y.mul(0.32).add(0.7))), 220); this.puffM.count = 0; this.puffM.frustumCulled = false; this.puffM.setColorAt(0, new T.Color(1, 1, 1)); this.scene.add(this.puffM); }
  private puff(x: number, y: number, z: number, n: number, speed: number, up: number, size: number, col: number, g = 3, life = 0.6) { if (this.reduced) n = Math.ceil(n / 2); for (let i = 0; i < n && this.puffs.length < 220; i++) { const a = Math.random() * PI * 2, v = speed * (0.4 + Math.random() * 0.8); this.puffs.push({ x, y, z, vx: Math.cos(a) * v, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * v, life: 0, max: life * (0.6 + Math.random() * 0.7), size: size * (0.6 + Math.random() * 0.8), g }); this.puffM.setColorAt(this.puffs.length - 1, this.col.set(col)); (this.puffs[this.puffs.length - 1] as Puff & { col: number }).col = col; } }
  /** a child's three moods side by side, a touch out of focus: the spiders are what to look at */
  /** a row of leaves out of focus for the children to lean on, so that nobody ends in mid-air when the leaf is not in front of them */
  private hedge() {
    const t = this.canvas(1024, 256, (c) => {
      let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; try { c.filter = 'blur(9px)'; } catch { /* sharper leaves */ }
      for (let i = 0; i < 90; i++) { const k = i / 90, x = r() * 1100 - 38, y = 74 + k * 60 + r() * 26; c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 1.5); c.fillStyle = `hsl(${74 + r() * 26} ${48 + r() * 18}% ${34 - k * 18 + r() * 9}%)`; c.beginPath(); c.ellipse(0, 0, 54 + r() * 34, 13 + r() * 9, 0, 0, 7); c.fill(); c.restore(); }
      c.filter = 'none'; c.globalCompositeOperation = 'destination-out'; const g = c.createLinearGradient(0, 120, 0, 215); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, 0, 1024, 256); for (const [a, b] of [[0, 90], [1024, 934]]) { const q = c.createLinearGradient(a, 0, b, 0); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, 1024, 256); }
    }); this.hedgeM = new T.MeshBasicNodeMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  }
  private faceTex(who: Face) {
    let t = this.faces.get(who); if (t) return t; const im = this.art[who], S = 512, u = S / 400;
    t = this.canvas(S * 4, S, (c) => {
      try { c.filter = 'blur(1.2px)'; } catch { /* a browser without it: a little sharper */ } c.drawImage(im, 0, 0, S * 3, S); c.drawImage(im, 0, 0, im.naturalWidth / 3, im.naturalHeight, S * 3, 0, S, S); c.filter = 'none';
      // the fourth picture is the calm one with its eyes shut: a lid in the colour of the fur just above, and a line of lashes
      for (const [ex, ey, er] of RIG[who].eyes) { const x = S * 3 + ex * u, y = ey * u, q = er * u, ring = [0, 0.7, 2.44, PI, 3.9, 4.71, 5.5].map((an) => [...c.getImageData(Math.round(x + Math.cos(an) * q * 1.85), Math.round(y + Math.sin(an) * q * 1.85), 1, 1).data]).sort((m, n) => m[0] + m[1] + m[2] - n[0] - n[1] - n[2]), [a, b, d] = [0, 1, 2].map((h) => (ring[1][h] + ring[2][h] + ring[3][h]) / 3), tone = (k: number) => `rgb(${a * k},${b * k},${d * k})`; /* the darker fur round it: a pale lid would stare */ try { c.filter = `blur(${q * 0.14}px)`; } catch { /* a harder lid */ } const g = c.createLinearGradient(0, y - q * 1.2, 0, y + q * 1.2); g.addColorStop(0, tone(1)); g.addColorStop(0.7, tone(0.86)); g.addColorStop(1, tone(0.98)); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, q * 1.3, q * 1.3, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(38,18,14,.9)'; c.lineWidth = q * 0.2; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - q * 0.55, q * 1.25, 0.55, PI - 0.55); c.stroke(); c.filter = 'none'; }
      const v = who === 'dora' || who === 'enzo' ? 0 : who === 'meng' ? 0.6 : 0.34; if (v) { c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, S * 0.56, 0, S * 0.74); g.addColorStop(0, 'rgba(196,196,150,0)'); g.addColorStop(1, `rgba(196,196,150,${v})`); c.fillStyle = g; c.fillRect(0, 0, S * 4, S); } /* sunlit haze over the clothes of the rival's owner, so that a drawn leg stands out against them */
    }); t.repeat.set(1 / 4, 1); this.faces.set(who, t); return t;
  }
  /** the children round the leaf, huge and out of focus */
  private crowd(foe: Face) {
    this.kidsG.clear(); this.kids = []; const row = new T.Mesh(new T.PlaneGeometry(17, 3), this.hedgeM); row.position.set(0, -2.95, -8.3); row.name = 'hedge'; this.kidsG.add(row);
    for (const [who, x, y, z, s] of [[foe, 4.35, foe === 'meng' ? -1.02 : -0.72, -8.6, foe === 'meng' ? 3.8 : 4] /* he is tall: his forehead stays under the score */, ['dora', -4.25, -0.72, -8.6, 4], ['enzo', -1.35, -0.42, -9.2, 3.95]] as [Face, number, number, number, number][]) { const tex = this.faceTex(who), g = new T.PlaneGeometry(s, s, 30, 30), m = new T.Mesh(g, new T.MeshBasicNodeMaterial({ map: tex, color: 0xf6efe4, transparent: true, depthWrite: false, toneMapped: false })); tex.offset.x = 0; m.position.set(x, y, z); m.userData.y = y; m.userData.s = s; m.renderOrder = -1; m.frustumCulled = false; this.kidsG.add(m); const i = this.kids.length; this.kids.push({ m, who, mood: 'calm', hop: 0, tex, side: i ? 0 : 1, yaw: 0, pitch: 0, roll: 0, held: 0, blink: 1 + i * 1.3, ear: [0, 0], twitch: 2 + i, which: 1, rest: new Float32Array(g.attributes.position.array) }); }
  }
  private show(k: { mood: Mood; tex: T.Texture }, m: Mood) { k.mood = m; k.tex.offset.x = MOODS.indexOf(m) / 4; }
  private mood(side: 0 | 1, m: Mood) { this.kids.forEach((k) => { if (k.side === side) { this.show(k, m); k.hop = 1; } }); }
  /** a child's little life: eyes and head follow whichever spider is up to something, they blink, an ear flicks, they lean in,
   *  and when a jump or a poke is being wound up they hold their breath: cheeks full, ears up, quite still */
  private live(k: Kid, i: number, dt: number, at: { x: number; y: number }, tense: number) {
    const f = RIG[k.who], c4 = this.reduced ? 0.5 : 1, t = this.time, S = k.m.userData.s as number; k.held = damp(k.held, k.mood === 'calm' ? tense : 0, tense > k.held ? 9 : 5, dt); const free = 1 - k.held;
    k.yaw = damp(k.yaw, clamp((at.x - k.m.position.x) * 0.16, -1, 1) + Math.sin(t * 0.7 + i * 2) * 0.05 * free, 5.5, dt); k.pitch = damp(k.pitch, clamp(-0.55 + at.y * 0.8, -1, 1), 5, dt); k.roll = damp(k.roll, (Math.sin(t * 0.45 + i * 1.9) * 0.05 + (k.mood === 'happy' ? Math.sin(t * 9 + i) * 0.05 : 0)) * free - k.yaw * 0.03, 4, dt);
    if (k.mood === 'calm') { k.blink -= dt * (k.held > 0.5 ? 0.25 : 1); if (k.blink < 0) k.blink = 1.6 + Math.random() * 3; k.tex.offset.x = k.blink < 0.13 ? 3 / 4 : 0; }
    k.twitch -= dt; if (k.twitch < 0) { k.twitch = 1.2 + Math.random() * 3.5; k.ear[Math.random() < 0.5 ? 0 : 1] = 1; } k.ear[0] *= Math.exp(-dt * 5); k.ear[1] *= Math.exp(-dt * 5);
    const p = k.m.geometry.attributes.position as T.BufferAttribute, r = k.rest, u = S / 400, cr = Math.cos(k.roll), sr = Math.sin(k.roll), breath = Math.sin(t * 1.9 + i * 1.4) * 0.008 * free, [fx, fy] = f.face, neck = f.neck;
    for (let v = 0; v < p.count; v++) {
      let x = r[v * 3] / u + 200, y = 200 - r[v * 3 + 1] / u; const head = 1 - ease(clamp((y - neck + 34) / 62, 0, 1)), body = 1 - head;
      if (f.ears) for (let e = 0; e < 2; e++) { const [ex, ey, bx, by] = f.ears[e], wx = (x - ex) / 62, wy = (y - ey) / 82, w = Math.exp(-(wx * wx + wy * wy) * 1.3) * head * (y < by + 25 ? 1 : 0.2); if (w > 0.03) { const s = e ? 1 : -1, an = w * s * (Math.sin(k.ear[e] * 16) * 0.2 * k.ear[e] * c4 - k.held * 0.13 + k.yaw * s * 0.05), dx = x - bx, dy = y - by; x += dx * (Math.cos(an) - 1) - dy * Math.sin(an); y += dx * Math.sin(an) + dy * (Math.cos(an) - 1); } }
      const nx = (x - fx) / 120, ny = (y - fy) / 105, dome = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), puff = k.held * dome * clamp((y - fy + 20) / 60, 0, 1) * head;
      x += (k.yaw * (7 + 19 * dome) + nx * puff * 9) * head; y += (-k.pitch * (3 + 10 * dome) - k.held * 5) * head; const X = x - fx, Y = y - neck; x += (X * (cr - 1) + Y * sr) * head; y += (Y * (cr - 1) - X * sr) * head;
      const br = 1 + breath * body + k.held * 0.02 * body; x = 200 + (x - 200) * br; y = 400 + (y - 400) * (1 + breath * 0.7 + k.held * 0.012); p.setXY(v, (x - 200) * u, (200 - y) * u);
    } p.needsUpdate = true; const lean = 1 + 0.045 * k.held + 0.02 * Math.abs(k.yaw); k.m.scale.setScalar((k.m.userData.k as number ?? 1) * lean);
  }

  private buildCatch() {
    const g = this.catchG; const tex = this.canvas(64, 512, (c) => { const q = c.createLinearGradient(0, 0, 64, 0); q.addColorStop(0, '#4f8f34'); q.addColorStop(0.46, '#86c04e'); q.addColorStop(0.5, '#d4ec98'); q.addColorStop(0.54, '#7cb848'); q.addColorStop(1, '#437f30'); c.fillStyle = q; c.fillRect(0, 0, 64, 512); c.globalAlpha = 0.2; c.fillStyle = '#2f6222'; for (let i = 0; i < 9; i++) c.fillRect(4 + i * 7, 0, 1.5, 512); });
    const blade = (px: number, py: number, pz: number, w: number, dark: number, perch: number) => {
      const N = 26, base = new T.Vector3(px * 0.12, -4.2, -0.5), mid = new T.Vector3(px * 0.62, lerp(-4, py, 0.62), pz - 0.35), at = new T.Vector3(px, py, pz), tip = new T.Vector3(px * 1.45 + Math.sign(px || 1) * 0.6, py + 0.35, pz + 0.75), cu = new T.CatmullRomCurve3([base, mid, at, tip]); const p: number[] = [], uv: number[] = [], ix: number[] = [], a = new T.Vector3(), t = new T.Vector3(), side = new T.Vector3();
      for (let i = 0; i <= N; i++) { const k = i / N; cu.getPoint(k, a); cu.getTangent(k, t); side.crossVectors(t, new T.Vector3(0, 0.45, 1)).normalize(); const hw = w * (k < 0.75 ? 1 : 1 - ((k - 0.75) / 0.25) ** 1.6) + 0.004; for (const s of [-1, 0, 1]) { p.push(a.x + side.x * hw * s, a.y + side.y * hw * s - (s ? 0 : 0.05), a.z + side.z * hw * s + (s ? 0.05 : -0.04)); uv.push((s + 1) / 2, k); } if (i < N) { const q = i * 3; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3, q + 1, q + 2, q + 4, q + 2, q + 5, q + 4); } }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(p, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setIndex(ix); ge.computeVertexNormals(); const m = new T.Mesh(ge, new T.MeshStandardNodeMaterial({ map: tex, color: dark, emissive: dark, emissiveMap: tex, emissiveIntensity: 0.2, side: T.DoubleSide, roughness: 0.5 })); m.castShadow = m.receiveShadow = true; g.add(m); this.blades.push({ m, base: m.rotation.clone(), sway: 0, perch });
    };
    let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 9; blade(x, -0.6 + rnd() * 3.4, -1.6 - rnd() * 2, 0.2 + rnd() * 0.1, [0x5f8a5a, 0x4f7a50, 0x79a060][i % 3], -1); }
    PERCHES.forEach(([x, y], i) => blade(x, y, 0.1, 0.4, 0xffffff, i));
    const fur = new T.MeshStandardNodeMaterial({ color: 0xfaf3e6, roughness: 0.95 }), pink = new T.MeshStandardNodeMaterial({ color: 0xf1b8ac, roughness: 0.8 }), cloth = new T.MeshStandardNodeMaterial({ color: 0xc8483a, roughness: 0.9 }), dotM = new T.MeshStandardNodeMaterial({ color: 0xffe2a0 });
    for (const s of [-1, 1]) { const p = new T.Group(), palm = new T.Mesh(new T.SphereGeometry(0.46, 22, 16), fur); palm.scale.set(0.78, 1, 0.5); p.add(palm); for (let i = 0; i < 4; i++) { const t = new T.Mesh(new T.SphereGeometry(0.135, 12, 10), pink); t.position.set(-s * (0.3 - i * 0.05) * (i < 3 ? 1 : 1.2), 0.42 - i * 0.2, 0.06 + (i === 3 ? 0.1 : 0)); t.scale.set(1.45, 0.85, 0.85); t.rotation.z = s * (0.5 - i * 0.3); t.castShadow = true; p.add(t); } const arm = new T.Mesh(new T.CylinderGeometry(0.29, 0.4, 1.1, 18), fur); arm.position.set(s * 0.2, -0.78, -0.02); arm.rotation.z = s * 0.24; const cuff = new T.Mesh(new T.CylinderGeometry(0.5, 0.78, 3.4, 20), cloth); cuff.position.set(s * 0.68, -2.72, -0.02); cuff.rotation.z = s * 0.24; for (let i = 0; i < 5; i++) { const d = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), dotM); d.position.set(s * 0.42 + (i - 2) * 0.17, -1.5 - (i % 2) * 0.3, 0.5); p.add(d); } p.add(arm, cuff); palm.castShadow = arm.castShadow = true; g.add(p); this.paws.push(p); }
    g.add(this.wildAt); this.scene.add(g);
  }
  private buildTray() {
    const t = this.picture('floor'); t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(2.4, 2.4);
    const m = new T.Mesh(new T.PlaneGeometry(22, 22).rotateX(-PI / 2), new T.MeshStandardNodeMaterial({ map: t, roughness: 0.8 })); m.position.y = -0.01; m.receiveShadow = true; this.trayG.add(m);
    // what a matchbox is made of: grey-brown card with fibres in it, its pale cut edge, and the striking strip
    { let sd = 3; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; this.boards.card = this.canvas(512, 512, (c) => { c.fillStyle = '#b8935f'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 5200; i++) { const x = r() * 512, y = r() * 512, a = (r() - 0.5) * 1.1; c.strokeStyle = r() < 0.5 ? `rgba(86,58,30,${0.08 + r() * 0.2})` : `rgba(255,232,190,${0.06 + r() * 0.2})`; c.lineWidth = 0.6 + r() * 1.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * (6 + r() * 16), y + Math.sin(a) * 9); c.stroke(); } const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(255,240,210,.14)'); g.addColorStop(1, 'rgba(60,34,14,.3)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); });
      this.boards.edge = this.canvas(256, 64, (c) => { c.fillStyle = '#e6d3ac'; c.fillRect(0, 0, 256, 64); for (let i = 0; i < 500; i++) { c.fillStyle = r() < 0.6 ? `rgba(130,96,56,${r() * 0.32})` : 'rgba(255,250,235,.35)'; c.fillRect(r() * 256, r() * 64, 5 + r() * 26, 1.4); } }); this.boards.strip = this.picture('strip'); this.boards.bedding = this.picture('bedding'); }
    this.fly = new T.Group(); const b = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), new T.MeshStandardNodeMaterial({ color: 0x3a2a24 })); this.fly.add(b); for (const s of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(0.09, 10), new T.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: T.DoubleSide })); w.position.set(s * 0.09, 0.05, 0); this.fly.add(w); } this.fly.visible = false; this.trayG.add(this.fly); this.scene.add(this.trayG);
  }

  // ---- going somewhere
  setPlace(p: Place) {
    this.place = p; this.cut = true; this.leafG.visible = this.kidsG.visible = this.airG.visible = p === 'bout' || p === 'title'; this.catchG.visible = p === 'catch'; this.trayG.visible = p === 'tray'; this.view(p === 'catch' ? 'pandan' : 'day'); this.puffs.length = 0; this.pulseT = 9; this.leapT = -1; this.kick = this.shake = 0;
  }
  /** the two spiders of a bout; one that is already there is kept */
  private rigs(you: string, foe: string | null) {
    const [y0, f0] = this.rigKey.split('|'); if (y0 !== you || !this.you) { this.you?.dispose(); this.you = new SpiderRig(you, () => 0); this.leafG.add(this.you.space); }
    if (foe && (f0 !== foe || !this.foe)) { this.foe?.dispose(); this.foe = new SpiderRig(foe, () => 0); this.leafG.add(this.foe.space); } this.rigKey = `${you}|${foe ?? f0 ?? ''}`;
  }
  /** build the next bout's spiders and their shaders while the matchboxes are on the screen, so that the bout starts at once */
  prepare(you: Kind, rival: RivalId) { const was = this.rigKey; this.rigs(you, rival); if (this.rigKey === was) return; const v = this.leafG.visible; this.leafG.visible = this.foe!.space.visible = true; void this.r.compileAsync(this.scene, this.cam); this.leafG.visible = v; }
  private spiders(you: string, foe: string | null, b: Bout) {
    this.rigs(you, foe); if (this.foe) this.foe.space.visible = !!foe;
    const ground = (x: number, z: number) => leafY(b, x, -z); for (const [r, s, w] of [[this.you, b.you, 0], [this.foe, b.foe, 1]] as [SpiderRig | null, Spider, 0 | 1][]) if (r) { r.ground = ground; r.reduced = this.reduced; r.place(s.x, -s.y, this.yaw(s.face)); r.onStep = (x) => this.onStep?.(w, x); }
  }
  private yaw(face: number) { return Math.atan2(Math.cos(face), -Math.sin(face)); }
  setTitle(kind: Kind) { this.setPlace('title'); this.light(false); this.lid.visible = false; this.stem.visible = true; this.bout = this.idleBout; this.leaf.material = this.leafM.ketapang; this.spiders(kind, null, this.idleBout); this.idleBout.you.face = -PI / 2; this.crowd('ahboon'); this.kidsG.rotation.y = 0; const at = [[9, -1], [-0.95, 0.98], [2.2, 0.5]]; this.kidsG.getObjectByName('hedge')!.visible = false; this.kids.forEach((k, i) => { k.m.position.set(at[i][0], at[i][1], -5.6); k.m.userData.k = 0.62; k.m.userData.y = at[i][1]; }); this.lit.wet.value = 0.75; this.drops = [[-1.5, 0.5, 0.1], [1.35, 0.2, 0.12], [0.95, -0.75, 0.06], [-0.75, -1.15, 0.05], [1.8, 1, 0.07], [-0.4, 0.95, 0.05]].map(([x, y, r]) => ({ x, y, r, h: 0, vx: 0, vy: 0, vh: 0, st: 'lie' as const, t: 0, grow: 1 })); }
  setBout(b: Bout, kind: Kind) { this.setPlace('bout'); this.bout = b; this.leaf.material = this.leafM[b.leafId]; this.spiders(kind, b.rival, b); this.tall = 1.32; this.crowd(OWNER[b.rival]); this.light(b.twist === 'dusk'); this.wetten(b); this.lid.visible = b.leafId === 'lid'; this.stem.visible = !this.lid.visible; }
  setCatch(c: Catch, kind: Kind) { this.setPlace('catch'); this.light(false, true); this.c = c; this.held = 0; this.wild?.dispose(); this.wild = new SpiderRig(kind, () => 0); this.wildAt.add(this.wild.space); this.wild.place(0, 0, 0); this.wild.onStep = (x) => this.onStep?.(1, x); }
  setTray(list: { kind: Kind; name: string }[], pick: number) {
    if (this.place !== 'tray') { this.setPlace('tray'); this.light(false, true); } const key = list.map((b) => b.kind).join(); this.pick = pick;
    if (key !== this.trayKey) {
      this.trayKey = key; for (const b of this.boxes) { b.rig.dispose(); this.trayG.remove(b.g); } this.boxes = [];
      list.forEach((b, i) => {
        const g = new T.Group(), drawer = new T.Group(), card = new T.MeshStandardNodeMaterial({ map: this.boards.card, roughness: 0.95 }), raw = new T.MeshStandardNodeMaterial({ map: this.boards.edge, roughness: 1 }), strip = new T.MeshStandardNodeMaterial({ map: this.boards.strip, bumpMap: this.boards.strip, bumpScale: 1.4, roughness: 0.92 }), red = new T.MeshStandardNodeMaterial({ color: 0xa8301f, roughness: 0.75 }), label = this.canvas(512, 768, () => {}), W = 1.75, H = 0.74, D = 2.5, th = 0.05;
        const box = (w: number, h: number, d: number, m: T.Material | T.Material[], x: number, y: number, z: number, p: T.Object3D) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); };
        // the sleeve: printed paper over card, the striking strip down both sides and the raw card showing at its open ends
        const topM = new T.MeshStandardNodeMaterial({ map: label, roughness: 0.62 }); box(W, th, D, [red, red, card, red, raw, raw], 0, th / 2, 0, g); box(th, H, D, [strip, card, raw, raw, raw, raw], W / 2, H / 2, 0, g); box(th, H, D, [card, strip, raw, raw, raw, raw], -W / 2, H / 2, 0, g); box(W + th, th, D, [red, red, topM, card, raw, raw], 0, H, 0, g);
        // the drawer: bare card with pale cut edges, lined with fresh leaves
        const w = W - 0.14, h = H - 0.16, wall = (m: T.Material) => [m, m, raw, m, m, m]; box(w, th, D, card, 0, 0.09, 0, drawer); box(w, h, th, wall(card), 0, 0.09 + h / 2, D / 2, drawer); box(w, h, th, wall(card), 0, 0.09 + h / 2, -D / 2, drawer); box(th, h, D - th, wall(card), -w / 2 + th / 2, 0.09 + h / 2, 0, drawer); box(th, h, D - th, wall(card), w / 2 - th / 2, 0.09 + h / 2, 0, drawer); g.add(drawer);
        { const bed = new T.MeshStandardNodeMaterial({ map: this.boards.bedding, bumpMap: this.boards.bedding, bumpScale: 2, roughness: 0.6, side: T.DoubleSide }), sheet = (sw: number, sd: number, lift: (x: number, z: number) => number, u0: number, u1: number, v0: number, v1: number) => { const q = new T.PlaneGeometry(sw, sd, 20, 26).rotateX(-PI / 2), p = q.attributes.position, uv = q.attributes.uv; for (let n = 0; n < p.count; n++) { p.setY(n, lift(p.getX(n), p.getZ(n))); uv.setXY(n, lerp(u0, u1, uv.getX(n)), lerp(v0, v1, uv.getY(n))); } q.computeVertexNormals(); const o = new T.Mesh(q, bed); o.castShadow = o.receiveShadow = true; drawer.add(o); return o; };
          sheet(w - 0.1, D - 0.1, (x, z) => 0.265 + 0.02 * Math.sin(x * 5 + 1) * Math.sin(z * 4) + 0.1 * Math.max(0, Math.abs(x) - 0.55) ** 1.2, 0.04, 0.96, 0.04, 0.96); const tips = new T.Group(), c1 = sheet(0.85, 0.7, (x) => 0.12 * Math.cos(x * 2.6), 0.42, 0.95, 0.42, 0.96); c1.position.set(-0.4, 0.4, 0.06); c1.rotation.set(0.25, 0.3, 0.75); const c2 = sheet(0.7, 0.6, (x) => 0.1 * Math.cos(x * 3), 0.05, 0.5, 0.5, 0.95); c2.position.set(0.42, 0.38, 0.1); c2.rotation.set(0.2, -0.4, -0.6); tips.add(c1, c2); tips.name = 'tips'; drawer.add(tips); }
        const rig = new SpiderRig(b.kind, () => 0); rig.space.position.set(0, 0.3, 0.42); rig.space.scale.setScalar(0.92); drawer.add(rig.space); rig.place(0, 0, 0); g.position.set((i - (list.length - 1) / 2) * 2.05, 0, 0); g.rotation.y = -0.13 - (i - (list.length - 1) / 2) * 0.05; /* turned a little, so that the striking strip shows */ this.trayG.add(g); this.boxes.push({ g, drawer, rig, label, name: '', open: 0 });
      });
    }
    list.forEach((b, i) => { const q = this.boxes[i]; if (q.name === b.name) return; q.name = b.name; const e = q.label.image as HTMLCanvasElement, c = e.getContext('2d')!, a = this.art.labels, w = a.naturalWidth / 3, k = Math.max(0, KIND_AT.indexOf(b.kind)); c.drawImage(a, k * w, 0, w, a.naturalHeight, 0, 0, 512, 768); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2b1a14'; let px = 74; do { c.font = `bold ${px}px Georgia, serif`; px -= 2; } while (c.measureText(b.name).width > 330 && px > 26); c.fillText(b.name, 256, LABEL_Y[k]); q.label.needsUpdate = true; });
  }
  feed() { this.feedT = 0; }
  leap() { this.leapT = 0; }
  pointer(x: number, y: number) { this.point.set(x, y); }

  // ---- what happened, as light and dust
  events(evs: readonly Ev[]) {
    const b = this.bout; if (!b) return; const at = (x: number, y: number): [number, number, number] => [x, leafY(b, x, y) + 0.08, -y], rig = (s: 0 | 1) => (s ? this.foe : this.you)!, hit = (k: number) => { this.shake = Math.max(this.shake, this.reduced ? k * 0.25 : k); };
    for (const e of evs) {
      if (e.e === 'jump') { const s = e.side ? b.foe : b.you; this.puff(...at(s.x, s.y), e.kind === 'pounce' ? 9 : 4, 1.4, 0.8, 0.035, 0xfff1c8); rig(e.side).punch(e.kind === 'pounce' ? -0.35 : -0.15); }
      else if (e.e === 'land') { this.puff(...at(e.x, e.y), e.kind === 'pounce' ? 16 : 4, e.kind === 'pounce' ? 2.4 : 1.2, 0.9, 0.04, 0xfff1c8); rig(e.side).punch(e.kind === 'pounce' ? 0.5 : 0.2); if (e.kind === 'pounce') { hit(0.05); this.loosen(e.x, e.y, 1.5, 0.8); } }
      else if (e.e === 'hit') {
        const p = at(e.x, e.y); p[1] += 0.2; const o = e.kind === 'bounce' ? rig(e.by) : rig(e.by ? 0 : 1);
        if (e.kind === 'topple') { this.puff(...p, 26, 3, 2.6, 0.05, 0xffd24a, 5, 0.8); this.puff(...p, 14, 2, 1.6, 0.045, 0xffffff, 3); hit(0.2); this.kick = 1; o.hitFlash(0.42); this.mood(e.by, 'happy'); this.mood(e.by ? 0 : 1, 'gasp'); }
        else if (e.kind === 'bounce') { this.puff(...p, 12, 2.6, 1.2, 0.035, 0xbfe6ff, 2); hit(0.09); o.hitFlash(0.25); }
        else if (e.kind === 'clash') { this.puff(...p, 18, 3, 1.8, 0.04, 0xffffff, 3); hit(0.12); this.you!.hitFlash(0.3); this.foe!.hitFlash(0.3); }
        else if (e.kind === 'saved') { this.puff(...p, 30, 2.6, 3, 0.05, 0x9fe07a, 5, 0.9); hit(0.12); o.hitFlash(0.4); this.mood(e.by, 'gasp'); this.mood(e.by ? 0 : 1, 'happy'); }
        else if (e.kind === 'push') { this.puff(...p, 12, 2.6, 0.8, 0.04, 0xd8f0a8, 3); hit(0.08); o.hitFlash(0.3); }
        else { this.puff(...p, 9, 2, 1.2, 0.04, 0xfff1c8, 3); hit(0.06); o.hitFlash(0.35); }
        o.punch(e.kind === 'topple' ? 0.8 : 0.45); if (e.kind === 'topple') this.loosen(e.x, e.y, 1.3, 0.7); else rig(e.by).punch(0.25);
      }
      else if (e.e === 'full' && e.side === 0) this.pulseT = 0;
      else if (e.e === 'out') { hit(0.16); this.kick = 1; this.mood(e.side ? 0 : 1, 'happy'); this.mood(e.side, 'gasp'); const s = e.side ? b.foe : b.you; this.puff(...at(s.x, s.y), 18, 2, 2, 0.045, 0xd8f0a8, 4); }
      else if (e.e === 'angry') { const f = b.foe; this.puff(...at(f.x, f.y), 14, 1.6, 2.4, 0.05, 0xff7a3a, 1, 0.8); hit(0.08); this.foe!.punch(0.7); if (b.rival === 'raja') { this.kick = 1.2; this.mood(0, 'gasp'); this.mood(1, 'gasp'); } }
      else if (e.e === 'stamp') { const f = b.foe; this.puff(...at(f.x, f.y), 34, 4.2, 1.1, 0.055, 0xfff1c8, 3, 0.9); hit(0.3); this.foe!.punch(1.3); this.you!.punch(0.5); this.loosen(f.x, f.y, 6, 1); this.mood(0, 'gasp'); this.mood(1, 'happy'); }
      else if (e.e === 'back') { for (const s of [b.you, b.foe]) this.puff(...at(s.x, s.y), 6, 1.2, 0.7, 0.03, 0xfff1c8); }
      else if (e.e === 'stir') rig(e.side).punch(0.5);
      else if (e.e === 'tired') { const s = b.you; this.puff(...at(s.x, s.y), 16, 0.9, 1.8, 0.07, 0xffffff, 0.4, 0.9); this.you!.punch(0.6); }
      else if (e.e === 'under') { const f = b.foe; this.puff(...at(f.x, f.y), 10, 1.8, 0.8, 0.035, 0xfff1c8); this.foe!.punch(0.8); }
      else if (e.e === 'wriggle') { rig(e.side).punch(0.35); const s = e.side ? b.foe : b.you; this.puff(...at(s.x, s.y), 4, 1.4, 1, 0.03, 0xd8f0a8, 4); }
      else if (e.e === 'tell' && e.kind === 'jab') { const f = b.foe; this.puff(...at(f.x, f.y), 5, 1.2, 0.5, 0.03, 0xfff1c8); }
      else if (e.e === 'bell') { this.mood(0, 'gasp'); this.mood(1, 'gasp'); }
      else if (e.e === 'win') { this.mood(e.side, 'happy'); this.mood(e.side ? 0 : 1, 'gasp'); }
    }
  }
  catchEvents(evs: readonly CatchEv[]) { for (const e of evs) { if (e.e === 'rustle') { const p = this.blades.find((b) => b.perch === this.c?.perch); if (p) p.sway = 1; this.puff(e.x, e.y + 0.1, 0.5, 5, 0.8, 0.8, 0.035, 0xc4e88a, 2, 0.9); } else if (e.e === 'hop') { for (const b of this.blades) if (b.perch >= 0) b.sway = Math.max(b.sway, b.perch === this.c?.from ? 1.2 : 0.2); this.puff(e.x, e.y, 0.6, 4, 1, 1, 0.03, 0xc4e88a, 2); } else if (e.e === 'cup') this.shake = 0.03; else if (e.e === 'caught') { this.shake = 0.1; this.kick = 0.6; this.puff(e.x, e.y + 0.2, 1.4, 22, 2, 2, 0.05, 0xffd24a, 3, 0.9); } else if (e.e === 'early' || e.e === 'miss') this.puff(e.x, e.y + 0.3, 1.2, 6, 1.2, 0.8, 0.04, 0xffffff, 2); } }

  // ---- a frame
  private drive(b: Bout, s: Spider, a: number, over: boolean): Drive {
    const you = s === b.you, x = lerp(s.px, s.x, a), y = lerp(s.py, s.y, a), o = you ? b.foe : b.you; let pose: Pose = s.st === 'idle' ? (s.guard ? 'guard' : 'idle') : s.st, k = 0, alt = lerp(s.pz, s.z, a), t = s.t / TPS;
    const moving = Math.hypot(s.vx, s.vy) > 0.004;
    if (s.st === 'dizzy' && s.tired) pose = 'puff'; else if (s.st === 'coil' && !you && b.brain.feint) pose = 'fake'; else if (b.phase === 'face') pose = 'greet';
    if (over && b.winner === (you ? 0 : 1) && s.st === 'idle') pose = 'win'; else if (!you && b.angry > 0 && s.st === 'idle') pose = 'cross'; else if (s.st === 'idle' && !s.guard && !you && !moving && s.still > 16 && b.phase === 'fight') pose = 'groom';
    if (s.st === 'coil') k = Math.min(1, s.t / (you ? s.full : Math.max(1, b.brain.dur))); else if (s.st === 'pounce') k = Math.min(1, (s.t + a) / s.fly); else if (s.st === 'tap') k = Math.min(1, (s.t + a) / 16); else if (s.st === 'down') k = over ? 0.3 : (s.t * s.up) / DOWN_T; else if (s.st === 'rise') k = s.t / RISE_T;
    const yw = this.yaw(s.face), arm = Math.sin(yw) < 0 ? 1 : -1;
    let X = x, Z = -y;
    const back = s.st === 'out' && !over && s.t > OUT_T - HOP_T; if (back) { pose = 'pounce'; k = (s.t + a - OUT_T + HOP_T) / HOP_T; } // off the silk and home in one hop
    if (s.st === 'out' && !back) { // over the brink, down the silk with a bounce, and up again
      const an = Math.atan2(s.y, s.x), r = rim(b.leafId, an), q = (s.t + a) / TPS, up = over ? 0 : ease(clamp((s.t - (OUT_T - HOP_T) + 14) / 14, 0, 1)),
        // the silk is springy: down he goes, and boing, back up over the brink with all eight eyes open, then once more
        dip = !over ? (q < 0.32 ? 1.25 * (q / 0.32) ** 2 : 1.25 - 1.15 * ease(clamp((q - 0.32) / 0.4, 0, 1))) : q < 0.4 ? 1.25 * (q / 0.4) ** 2 : q < 1.1 ? 1.25 - 2.1 * Math.sin(((q - 0.4) / 0.7) * PI) - 0.25 * ((q - 0.4) / 0.7) : q < 1.62 ? 1 - 0.95 * Math.sin(((q - 1.1) / 0.52) * PI) : 1 - 0.1 * Math.sin((q - 1.62) * 5) * Math.exp(-(q - 1.62)), sway = Math.sin(q * 2.6) * 0.12 * (1 - up);
      X = Math.cos(an) * (r + 0.42 * (1 - up)) + sway; Z = -Math.sin(an) * (r + 0.42 * (1 - up)); /* the hop starts here */ alt = leafY(b, Math.cos(an) * r, Math.sin(an) * r) - dip * (1 - up); t = q;
    }
    return { x: X, z: Z, alt, yaw: this.yaw(s.face) + (s.st === 'out' && !back ? Math.sin(t * 4.2) * 0.8 * (over ? 0.5 : 1) : 0), vx: s.vx * TPS, vz: -s.vy * TPS, pose, t, k, arm, stir: s.st === 'down' && !over ? clamp((s.t - DOWN_T / s.up + STIR) / STIR, 0, 1) : 0, temper: !you && b.rival === 'raja' ? b.temper : 0, look: s.st === 'out' ? null : this.tmp.set(o.x, leafY(b, o.x, o.y) + 0.35 + o.z, -o.y).clone() };
  }
  private skin(b: Bout) {
    const g = this.leaf.geometry, p = g.attributes.position as T.BufferAttribute, u = g.attributes.uv as T.BufferAttribute; const flat = b.leafId === 'lid', at = (i: number, x: number, y: number) => (flat ? u.setXY(i, 0.5 + x / 6.6, 0.5 + y / 6.6) : u.setXY(i, 1 - Math.abs(x) / 3.05, 0.5 + (y + (b.leafId === 'keladi' ? 0.32 : 0)) / 5.7)); /* half a leaf is painted: the other half is its mirror */ p.setXYZ(0, 0, leafY(b, 0, 0), 0); at(0, 0, 0); let i = 1;
    for (let r = 1; r <= RINGS; r++) for (let s = 0; s < SEGS; s++, i++) { const a = (s / SEGS) * PI * 2, k = r / RINGS, q = rim(b.leafId, a) * k, x = Math.cos(a) * q, y = Math.sin(a) * q; p.setXYZ(i, x, leafY(b, x, y) + (k > 0.97 ? Math.sin(a * 17) * 0.012 : 0), -y); at(i, x, y); } p.needsUpdate = u.needsUpdate = true; g.computeVertexNormals();
    const by = -rim(b.leafId, -PI / 2); this.stem.position.set(0, leafY(b, 0, by), -by);
  }
  render(dt: number, alpha = 1) {
    dt = Math.min(dt, 0.1); this.time += dt; this.shake *= Math.exp(-dt * 7); this.kick *= Math.exp(-dt * 2.6);
    if (this.place === 'bout' && this.bout) this.drawBout(this.bout, dt, alpha); else if (this.place === 'title') this.drawTitle(dt); else if (this.place === 'catch' && this.c) this.drawCatch(this.c, dt, alpha); else if (this.place === 'tray') this.drawTray(dt);
    // the dust
    let n = 0; for (const p of this.puffs) { p.life += dt; if (p.life >= p.max) continue; p.vy -= p.g * dt; p.vx *= Math.exp(-dt * 2.2); p.vz *= Math.exp(-dt * 2.2); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; this.o.position.set(p.x, p.y, p.z); this.o.scale.setScalar(p.size * (1 - (p.life / p.max) ** 2)); this.o.updateMatrix(); this.puffM.setMatrixAt(n, this.o.matrix); this.puffM.setColorAt(n, this.col.set((p as Puff & { col: number }).col)); this.puffs[n++] = p; } this.puffs.length = n; this.puffM.count = n; this.puffM.instanceMatrix.needsUpdate = true; if (this.puffM.instanceColor) this.puffM.instanceColor.needsUpdate = true;
    const s = this.shake; if (s > 0.002) { this.cam.position.x += (Math.random() - 0.5) * s; this.cam.position.y += (Math.random() - 0.5) * s; }
    this.cam.updateMatrixWorld(); if (this.airG.visible) this.drawAir(this.low(), dt); this.fillBack(); this.r.render(this.scene, this.cam);
  }
  /** the lowest foot in the picture, from the top (0) to the bottom (1) */
  private low() { let y = 0; for (const r of [this.you, this.foe]) if (r?.space.visible) y = Math.max(y, 0.5 - this.tmp.set(r.at.x, r.at.y, r.at.z + 0.62).project(this.cam).y * 0.5); return y; }
  private aim(eye: T.Vector3, look: T.Vector3, fov: number, k: number, dt: number) { if (this.cut) { this.eye.copy(eye); this.look.copy(look); this.cut = false; } else { const q = 1 - Math.exp(-k * dt); this.eye.lerp(eye, q); this.look.lerp(look, q); } this.cam.position.copy(this.eye); this.cam.lookAt(this.look); const f = (this.cam.aspect < 1.5 ? fov * 1.12 : fov) * (1 - this.kick * (this.reduced ? 0.02 : 0.1)); if (Math.abs(this.cam.fov - f) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } }
  private tall = 1.32; private won = false;
  private drawBout(b: Bout, dt: number, a: number) {
    this.skin(b); const over = b.phase === 'over'; const frozen = b.freeze > 0 ? 0.12 : 1;
    for (const [r, s] of [[this.you, b.you], [this.foe, b.foe]] as [SpiderRig, Spider][]) { r.fade(dt); r.update(this.drive(b, s, a, over), dt * frozen * (b.scale < 1 && b.freeze === 0 ? Math.max(b.scale, 0.35) : 1)); }
    // the coil: a ring that closes round you, gold when the legs lock
    const y = b.you; if (y.st === 'coil') { const k = Math.min(1, y.t / y.full); this.ringM.color.set(k >= 1 ? 0xffc21a : 0xffffff); this.ringM.opacity = k >= 1 ? 0.95 : 0.35 + k * 0.5; this.lay(this.ring, b, y.x, y.y, k >= 1 ? 0.74 + Math.sin(this.time * 18) * 0.015 : 0.78, k >= 1 ? 0.88 : 0.85, Math.max(0.02, k)); } else this.ring.visible = false;
    this.pulseT += dt; if (this.pulseT < 0.32) { const k = this.pulseT / 0.32; this.pulseM.color.set(0xffd24a); this.pulseM.opacity = 1 - k; this.lay(this.pulse, b, y.x, y.y, 0.85 + k * 0.5, 0.95 + k * 0.55); } else this.pulse.visible = false;
    // stars go round the head of whoever is dizzy; whoever is puffed out pants; and a ring closes on the one about to get up
    let w: Spider | null = null; for (const [n, r, s] of [[0, this.you, b.you], [1, this.foe, b.foe]] as [number, SpiderRig, Spider][]) { const on = s.st === 'dizzy' && !s.tired && s.dizzyT > 24, h = on ? r.headWorld(this.tmp).clone() : null; for (let i = 0; i < 4; i++) { const q = this.stars[n * 4 + i]; q.visible = on; if (h) { const a2 = this.time * 6.5 + (i / 4) * PI * 2, grow = Math.min(1, s.t / 6) * Math.min(1, (s.dizzyT - s.t) / 8); q.position.set(h.x + Math.cos(a2) * 0.5, h.y + 0.2 + Math.sin(a2 * 2) * 0.03, h.z + Math.sin(a2) * 0.32); q.rotation.set(0, Math.sin(a2) * 0.5, this.time * 3 + i); q.scale.setScalar(Math.max(0.01, 1.15 * grow)); } }
      if (s.st === 'dizzy' && s.tired && this.time - this.breath > 0.24) { this.breath = this.time; const p = r.headWorld(this.tmp); this.puff(p.x + Math.cos(s.face) * 0.35, p.y - 0.25, p.z, 2, 0.5, 0.7, 0.06, 0xffffff, -0.4, 0.7); }
      if (s === b.foe && s.st === 'down' && !over && s.t > DOWN_T / s.up - STIR) w = s; }
    if (w) { const left = clamp((DOWN_T / w.up - w.t) / STIR, 0, 1), rr = 0.72 + left * 0.5; this.warnM.opacity = 0.95 - left * 0.35; this.lay(this.warn, b, w.x, w.y, rr, rr + 0.09); } else this.warn.visible = false;
    this.drawDrops(b, dt * frozen);
    if (this.lid.visible) { this.lid.position.y = b.leaf.bob * 0.45; this.lid.rotation.set(Math.atan(b.leaf.ty * 0.45), 0, Math.atan(b.leaf.tx * 0.45)); }
    // the silk of whoever has gone over
    const o0 = b.you.st === 'out' ? b.you : b.foe.st === 'out' ? b.foe : null, o = o0 && (over || o0.t <= OUT_T - HOP_T) ? o0 : null; this.silk.visible = !!o; if (o) { const an = Math.atan2(o.y, o.x), r = rim(b.leafId, an), rg = o === b.you ? this.you! : this.foe!, p = new T.Vector3(Math.cos(an) * r, leafY(b, Math.cos(an) * r, Math.sin(an) * r), -Math.sin(an) * r), q = rg.body.localToWorld(new T.Vector3(0, 0.08, -0.68)); this.silk.position.copy(p).add(q).multiplyScalar(0.5); this.silk.scale.y = Math.max(0.01, p.distanceTo(q)); this.silk.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize()); }
    // the children watch whichever spider did something last, and hold their breath while a jump or a poke is wound up
    { const now: [string, string] = [b.you.st, b.foe.st]; for (const s of [0, 1] as const) if (now[s] !== this.wasSt[s] && now[s] !== 'idle') this.stir = s; this.wasSt = now; if (now[0] === 'idle' && now[1] === 'idle') { const v0 = Math.hypot(b.you.vx, b.you.vy), v1 = Math.hypot(b.foe.vx, b.foe.vy); if (Math.max(v0, v1) > 0.006) this.stir = v1 > v0 ? 1 : 0; }
      const s = this.stir ? b.foe : b.you, mx0 = (b.you.x + b.foe.x) / 2, tense = !over && (now[0] === 'coil' || now[1] === 'coil' || now[1] === 'cock') ? 1 : 0; for (const [i, k] of this.kids.entries()) { k.hop = Math.max(0, k.hop - dt * 0.9); k.m.position.y = (k.m.userData.y as number) + Math.abs(Math.sin(k.hop * 11)) * 0.5 * k.hop; if (k.hop === 0 && k.mood !== 'calm' && !over) this.show(k, 'calm'); this.live(k, i, dt, { x: (s.x - mx0) * 3.2, y: s.z * 0.7 }, tense); k.m.lookAt(this.cam.position); } }
    this.kidsG.rotation.y = 0;
    // how tall he is with his legs up, as he has shown (first in the greeting): Enzo's bubble stays above that
    if (b.foe.st === 'idle' && b.foe.z === 0 && b.foe.guard && this.foe) this.tall = Math.max(this.tall, this.foe.tip() - this.foe.at.y + 0.1);
    // the camera: always from the same side and a little above. It slides and pulls back, and never turns while they fight
    const yo = b.you, fo = b.foe, mx = (yo.x + fo.x) / 2, my = (yo.y + fo.y) / 2, gap = Math.hypot(yo.x - fo.x, yo.y - fo.y), D = 6.3 + clamp(gap - 2, 0, 2.6) * 1.3 + Math.max(0, this.tall - 1.32) * 1.5 - (b.phase === 'face' ? 1.5 * (1 - ease(b.phaseT / 110)) : 0) - (over ? 0.8 : 0);
    const e = new T.Vector3(mx, 2.75 + (D - 6.3) * 0.3, D - my), l = new T.Vector3(mx, over ? 0.34 : 0.56 + Math.max(0, this.tall - 1.32) * 1.35, -my); /* room above the raised legs for Enzo's bubble */ if (over && b.phaseT > 28) { // cut to the winner's face, the loser in front of him, and creep in
      if (!this.won) { this.won = this.cut = true; } const pull = 1 + 0.16 * Math.exp(-(b.phaseT - 28) / 40);
      const w = b.winner ? fo : yo, wf = b.winner ? -1 : 1, c = Math.cos(w.face), sn = Math.sin(w.face), h = leafY(b, w.x, w.y); e.set(w.x + (c * 5.4 + sn * 4 * wf) * pull, h + 2.3 * pull, -(w.y + (sn * 5.4 - c * 4 * wf) * pull)); l.set(w.x + c * 0.4, h - 0.12, -(w.y + sn * 0.4)); this.kidsG.rotation.y = Math.atan2(Math.cos(w.face), -Math.sin(w.face)); }
    else this.won = false; this.aim(e, l, 27, over ? 6 : 4.5, dt);
  }
  private drawTitle(dt: number) {
    const L0 = this.leapT, b = this.idleBout, y = b.you; b.t++; b.leaf.tx = Math.sin(this.time * 0.8) * 0.02; b.leaf.bob = Math.sin(this.time * 1.1) * 0.03; this.skin(b); this.ring.visible = this.pulse.visible = this.silk.visible = this.warn.visible = false; for (const q of this.stars) q.visible = false; this.drawDrops(b, dt); this.kids.forEach((k, i) => this.live(k, i, dt, { x: this.point.x * 4, y: this.point.y }, L0 >= 0 ? 1 : 0));
    const look = new T.Vector3(this.point.x * 3.2, 0.5 + this.point.y * 1.6, 3.4); let pose: Pose = Math.sin(this.time * 0.35) > 0.86 ? 'guard' : 'idle', k = 0, alt = 0, z = -y.y; const L = this.leapT; if (L >= 0) { this.leapT += dt; if (L < 0.32) { pose = 'coil'; k = L / 0.32; } else { pose = 'pounce'; k = Math.min(1, (L - 0.32) / 0.42); alt = Math.sin(k * PI * 0.62) * 0.85; z += k * 3.15; } }
    const want = Math.atan2(look.x - y.x, look.z + y.y) * 0.45, yaw = damp(this.titleYaw, L >= 0 ? 0.12 : want, 9, dt); this.titleYaw = yaw; this.you!.update({ x: y.x, z, alt, yaw, vx: 0, vz: 0, pose, t: 0, k, look }, dt);
    this.aim(new T.Vector3(0.55, 0.92, 3.95), new T.Vector3(-0.62, 0.4, 0), 35, 6, dt);
  }
  private titleYaw = 0;
  private drawCatch(c: Catch, dt: number, a: number) {
    const w = this.wild!, [px, py] = PERCHES[c.perch], [fx, fy] = PERCHES[c.from], got = c.st === 'caught'; let pose: Pose = 'idle', k = 0, X = px, Y = py, alt = 0, Z = 0.12;
    if (c.st === 'hop') { k = Math.min(1, (c.stT + a) / 26); pose = 'pounce'; X = lerp(fx, px, k); Y = lerp(fy, py, k); alt = Math.sin(k * PI) * 1.1; } else if (c.st === 'coil') { pose = 'coil'; k = Math.min(1, c.stT / 80); } else if (c.st === 'peek') pose = c.stT > 24 ? 'guard' : 'idle';
    this.held = got && c.stT > 34 ? Math.min(1, this.held + dt * 0.9) : 0; const h = ease(this.held), hx = lerp(c.phx, c.hx, a), hy = lerp(c.phy, c.hy, a), show = new T.Vector3(0, 0.55, 3.2);
    if (got) { X = lerp(X, show.x, h); Y = lerp(Y, show.y, h); Z = lerp(0.35, show.z, h); pose = h > 0.8 ? 'idle' : 'coil'; k = 0.4; } this.wildAt.position.set(X, Y, Z); this.wildAt.rotation.set(lerp(0.85, 0.24, h), 0, 0); this.wildAt.visible = !(got && c.stT > 4 && h < 0.3);
    const hop = c.st === 'hop' ? Math.atan2(px - fx, 0.8) : 0, look = new T.Vector3((hx - X) * (got ? 0 : 1), 1, got ? 4 : 3); w.update({ x: 0, z: 0, alt, yaw: hop, vx: 0, vz: 0, pose, t: c.stT / TPS, k, look }, dt * (c.scale < 1 ? 0.6 : 1));
    const shut = c.cup ? ease(clamp(c.cup / CUP_T, 0, 1)) * (got ? 1 : 1 - clamp((c.cup - CUP_T - 4) / 9, 0, 1)) : 0; this.paws.forEach((p, i) => { const s = i ? 1 : -1, open = lerp(0.86, 0.29, shut), cx = got ? lerp(hx, show.x, h) : hx, cyy = got ? lerp(hy, show.y, h) : hy; p.position.set(cx + s * lerp(open, 0.42, h), cyy - 0.12 - h * 0.42, lerp(1.0, show.z, h)); p.rotation.set(lerp(-0.15, -1.15, h), s * lerp(0.35, -0.5, shut) * (1 - h), s * lerp(-0.1, 0.14, shut)); });
    for (const b of this.blades) { b.sway *= Math.exp(-dt * 2.4); b.m.rotation.z = b.base.z + Math.sin(this.time * (b.perch < 0 ? 1.1 : 1.3) + b.m.id) * 0.008 + Math.sin(this.time * 17) * 0.028 * b.sway; }
    this.aim(new T.Vector3(got ? 0 : hx * 0.12, 1.15, lerp(9.3, 7.4, h)), new T.Vector3(got ? 0 : hx * 0.12, lerp(0.45, -0.05, h), 0.4), 33, 4, dt);
  }
  private drawTray(dt: number) {
    const n = this.boxes.length; if (this.feedT >= 0) { this.feedT += dt; if (this.feedT > 2.1) this.feedT = -1; }
    this.boxes.forEach((q, i) => { const sel = i === this.pick; q.open = damp(q.open, sel ? 1 : 0, sel ? 7 : 10, dt); q.drawer.position.z = q.open * 1.75; q.rig.space.visible = q.open > 0.12; q.drawer.getObjectByName('tips')!.visible = q.open > 0.35; const F = sel ? this.feedT : -1; let pose: Pose = q.open < 0.75 ? 'coil' : Math.sin(this.time * 0.5 + i) > 0.9 ? 'guard' : 'idle', k = 0; const look = new T.Vector3(this.point.x * 3, 1 + this.point.y * 1.5, 4);
      if (F >= 0 && F < 1.15) { look.copy(this.fly.position).sub(q.g.position).sub(new T.Vector3(0, 0.12, q.drawer.position.z + 0.35)); if (F > 0.7) { pose = 'coil'; k = (F - 0.7) / 0.45; } } else if (F >= 1.15 && F < 1.35) { pose = 'tap'; k = (F - 1.15) / 0.2; } else if (F >= 1.35) { pose = 'win'; if (F - dt < 1.35) { q.rig.punch(0.5); this.puff(q.g.position.x, 0.75, q.drawer.position.z + 0.9, 14, 1.2, 1.8, 0.04, 0xffd24a, 3, 0.8); } }
      q.rig.update({ x: 0, z: 0, alt: pose === 'tap' ? 0.14 : 0, yaw: 0, vx: 0, vz: 0, pose, t: 0, k, look }, dt); });
    const s = this.boxes[this.pick], F = this.feedT; this.fly.visible = F >= 0 && F < 1.3; if (s && this.fly.visible) { const k = clamp(F / 1.1, 0, 1), r = 1.1 * (1 - k); this.fly.position.set(s.g.position.x + Math.sin(F * 9) * r, 0.62 + (1 - k) * 1.1 + Math.sin(F * 23) * 0.05, s.drawer.position.z + 1.12 + Math.cos(F * 9) * r * 0.5); this.fly.rotation.z = Math.sin(F * 60) * 0.3; }
    // every box stands in the left part of the picture: the card has the right
    const D = 7.1 + Math.max(0, n - 1) * 2.5, cx = Math.min(D * 0.61 * this.cam.aspect * 0.19, (D - 3) * 0.3057 * this.cam.aspect - (n - 1) * 1.02 - 1.05) + (s ? s.g.position.x : 0) * 0.06; this.aim(new T.Vector3(cx, 3.3 + (n - 1) * 0.7, D), new T.Vector3(cx, 0.72, 1), 34, 5, dt);
  }
  /** where a spider is on the screen, as fractions of the canvas: its middle, the tips of its legs if it raised them, and its feet */
  tip() { return this.foe ? 0.5 - this.tmp.copy(this.foe.at).setY(this.foe.tip()).project(this.cam).y * 0.5 : 1; }
  frame(side: 0 | 1) { const r = side ? this.foe : this.you; if (!r) return { x: 0.5, top: 0.4, foot: 0.7 }; const p = (dy: number) => this.tmp.copy(r.at).add(new T.Vector3(0, dy, 0)).project(this.cam), t = p(side ? this.tall : 1.32), top = 0.5 - t.y * 0.5, x = t.x * 0.5 + 0.5, foot = 0.5 - p(-0.12).y * 0.5; return { x, top, foot }; }
  /** where the children's faces are on the screen, brow to chin and cheek to cheek, as fractions of the canvas */
  facesAt() { return this.kids.map((k) => { const f = RIG[k.who], u = (k.m.userData.s as number) / 400, at = (x: number, y: number) => { const v = this.tmp.set((x - 200) * u, (200 - y) * u, 0); k.m.updateWorldMatrix(true, false); k.m.localToWorld(v).project(this.cam); return [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5]; }, [l, t] = at(f.face[0] - 105, Math.min(...f.eyes.map((e) => e[1])) - 62), [r, b] = at(f.face[0] + 105, f.neck); return { who: k.who, l, t, r, b }; }); }
  /** where a spider's head is on the screen, as fractions of the canvas */
  head(side: 0 | 1) { const r = this.place === 'catch' ? this.wild : side ? this.foe : this.you; if (!r) return { x: 0.5, y: 0.5 }; const p = r.headWorld(this.tmp).project(this.cam); return { x: p.x * 0.5 + 0.5, y: 0.5 - p.y * 0.5 }; }
  info() { return { backend: this.backend, place: this.place, you: this.you?.probe(), foe: this.foe?.probe(), wild: this.wild?.probe(), puffs: this.puffs.length }; }
}
export { GUARD_AFTER, inside };
