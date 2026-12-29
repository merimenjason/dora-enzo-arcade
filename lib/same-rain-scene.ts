// Same Rain: drawing only. Two whole streets, tonight (`now`) and 1965 (`then`), each its own scene of painted cards at
// different depths, with its own sky and light. The one Dora is in is drawn upright; the other is drawn from a camera
// mirrored under the street into a texture, and the wet ground shows that texture, bent by ripple rings from every
// footstep. The camera is side-on, at a fixed height, and only tracks sideways (it steps back when she is high up); its
// frustum is shifted so that the soles of the pair are always at the middle of the screen. Rules: same-rain-game.ts;
// what stands still: same-rain-set.ts; what changes: same-rain-props.ts; the people: same-rain-cast.ts; the paint and
// the light: same-rain-paint.ts.
import * as T from 'three/webgpu';
import { Fn, If, attribute, Loop, abs, clamp, exp, float, floor, fract, instanceIndex, length, max, mix, mx_noise_float, normalLocal, positionLocal, positionWorld, screenUV, sin, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4, pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ART } from './same-rain-art';
import { PUNT_DECK, BOAT_HALF, CANOPIES, DIVE_T, HANDS, INTRO, L, PEEK, SHOVED, UNDER_T, YEARS, YEAR_T, SameRainGame, smooth, surfaced, surge, type Era, type Ev } from './same-rain-game';
import { Chin, Timah, Tin, Umbrella } from './same-rain-cast';
import { Glows, Light, Painter, Paints, Sprite, card } from './same-rain-paint';
import { LANDMARKS } from './same-rain-town';
import { Dry, PLOUGH, buildNow, buildThen, canvasTex, sign, type F1, type V3, type V4 } from './same-rain-set';
import { Bits, Canopy, KINDS, OldFig, Tree, dropCaps, keyCap, pop } from './same-rain-props';
const PI = Math.PI, HALF_H = 6.3, DIST = 20, EYE = 2.3, NR = 18, FOV = (2 * Math.atan(HALF_H / DIST) * 180) / PI;
/** half the picture, in metres. On an ordinary stretch a person is a fifth of the screen high; ROOM is where more of the street has to be seen at once: from, to, and how much */
const NEAR = 4.75, ROOM: readonly (readonly [number, number, number])[] = [
  [L.tree1 - 3, L.hoarding[1] + 1, 5.3], [L.fig - 4, L.fig + 1, 6], [L.holeBack - 1, L.holeMid + 1, 8.9], [L.holeEdge - 1, L.bridge, 8.4], [L.boatPost - 1, L.boatPost + 1, 5.4], [L.river[0] + 1, L.river[1] + 1, 5.8], [L.mound3 - 0.5, L.tall[1] + 1, 8.8],
  [L.bucket - 1, L.gate[1], 5.3], [L.drainC - 1, L.tin4 + 1, 5.4], [L.cord - 3, L.cord + 2, 6.4], [L.mound4, L.wall[1], 5.5], [L.dipD[0] + 4, L.wheels[2] + 1, 6.6], [L.mound5 - 1, L.wall2[1], 6], [L.sapTin2 + 1, L.wallA[1], 5.5], [L.mound7 - 0.5, L.wallB[1], 8.8], [L.tin6 - 1, L.river2[0], 5.9], [L.river2[0] + 2, L.river2[1], 9.2], [L.river2[1] - 1, L.wallC[1], 9.2],
];
const rnd = (n: number) => { const s = Math.sin(n * 78.233 + 12.9898) * 43758.5453; return s - Math.floor(s); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, damp = (r: number, dt: number) => 1 - Math.exp(-r * dt);
const o3 = new T.Object3D(), tc = new T.Color(), HIDE = new T.Matrix4().makeScale(0, 0, 0), GOLD = 0xffb040;
/** where the old woman sits at the stop */
const SEAT = L.stop + 0.7;
/** the light on her in each year's picture: a low sun, two dusks, two wet nights */
const YEAR_LIGHT: readonly (readonly [number, number, number])[] = [[1.04, 0.92, 0.76], [0.98, 0.88, 0.8], [0.96, 0.84, 0.9], [0.78, 0.8, 0.95], [0.76, 0.78, 0.9]];
type Snap = { x: number; now: number; then: number; boat: number; punt: number };

/** what both streets share: a scene, its light, its flying bits, its water */
class Street {
  scene = new T.Scene(); hemi: T.HemisphereLight; sun: T.DirectionalLight; light: Light; P: Painter; chunk: Bits; leaf: Bits; drop: Bits; spark: Bits; chins: { dora: Chin; enzo: Chin }; water!: T.Mesh; caps: Record<string, T.Mesh> = {}; sky!: T.Mesh; rain: T.InstancedMesh; splat: T.InstancedMesh;
  constructor(readonly era: Era, paints: Paints, ring: (x: number, s: number) => void, U: RainU) {
    const sc = this.scene, now = era === 'now'; this.light = new Light(era); this.P = new Painter(paints, this.light);
    // only the flying bits and the loose paving are solid; these two lights are for them
    this.hemi = new T.HemisphereLight(now ? 0x8f96ff : 0xfff0c8, now ? 0x6a4a50 : 0xc98a4a, now ? 1.5 : 1.7); this.sun = new T.DirectionalLight(now ? 0xb8c4ff : 0xffd890, now ? 1.4 : 2.2); this.sun.position.set(6, 12, 14); sc.add(this.hemi, this.sun);
    this.chunk = new Bits(sc, 'chunk', 260, ring, paints.tex.paving); this.leaf = new Bits(sc, 'leaf', 420); this.drop = new Bits(sc, 'drop', 420); this.spark = new Bits(sc, 'spark', 160);
    this.chins = { dora: new Chin('dora', this.P), enzo: new Chin('enzo', this.P) }; sc.add(this.chins.dora.root, this.chins.enzo.root);
    for (const k of ['up', 'down', 'left', 'right']) sc.add(this.caps[k] = keyCap(paints, k)); for (const k of KINDS) sc.add(this.caps[k] = keyCap(paints, 'E', k)); for (const k of ['plant', 'pick', 'pull'] as const) sc.add(this.caps[k + 'Nut'] = keyCap(paints, 'E', k, true)); for (const d of ['left', 'right']) sc.add(this.caps[d + 'Want'] = keyCap(paints, d, 'want'), this.caps[d + 'WantNut'] = keyCap(paints, d, 'want', true), this.caps[d + 'WantBoth'] = keyCap(paints, d, 'wantBoth'));
    this.rain = rainOf(now ? 0xb8ccff : 0xffe8bc, now ? 0.54 : 0.46, U); this.splat = splatOf(now ? 0xc4d4ff : 0xffe6b0, U); sc.add(this.rain, this.splat);
  }
}
interface RainU { time: ReturnType<typeof uniform>; cam: ReturnType<typeof uniform>; k: ReturnType<typeof uniform>; roofs: number[][] }
const N1 = 5200, N2 = 520, N3 = 200, NE = 12;
/** rain, worked out on the graphics card, at every distance: a fine haze of it far off, clear lines among the shops, and a few long ones right by the glass. Every streak falls the same slant and none falls under a roof */
function rainOf(c: number, op: number, U: RainU, /** the whole picture is above the water, and the camera so close that the long ones would be thick */ whole = false) {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }), i = float(instanceIndex), r = (n: number) => fract(sin(i.mul(12.9898 + n * 3.17).add(n * 78.233)).mul(43758.5453)), t = U.time as unknown as F1, cx = U.cam as unknown as F1, k = U.k as unknown as F1, C = new T.Color(c), near = whole ? float(0) : step(0.955, r(7)), far = step(r(7), 0.5);
  m.positionNode = Fn(() => { const u = fract(r(1).add(t.mul(r(2).mul(0.45).add(0.95).add(near.mul(0.5))))), z = mix(mix(float(3).sub(r(3).mul(9)), float(-5).sub(r(3).mul(12)), far), float(4.5).add(r(3).mul(3.6)), near).toVar(), wide = float(62), x = cx.sub(wide.mul(0.5)).add(fract(r(4).sub(cx.div(wide))).mul(wide)).toVar(), on = step(r(5), k).toVar(); for (const [a, b] of U.roofs) on.mulAssign(float(1).sub(step(a, x).mul(step(x, b)).mul(step(-6.5, z)))); const p = positionLocal, h = r(6).mul(0.8).add(0.8).add(near.mul(0.7)); return vec3(x.add(u.mul(-1.3)).add(p.y.mul(h).mul(0.072)).add(p.x.mul(near.mul(0.4).add(1)).mul(far.mul(0.25).add(1))), float(17.5).sub(u.mul(17.6)).add(p.y.mul(h)), z).mul(on).add(vec3(0, -900, 0).mul(on.oneMinus())); })();
  const dim = varying(mix(mix(float(1), float(0.6), far), float(0.55), near).mul(r(8).mul(0.6).add(0.6))) as unknown as F1; m.colorNode = vec4(C.r, C.g, C.b, smoothstep(0, 0.45, uv().y).mul(smoothstep(1, 0.5, uv().y)).mul(smoothstep(0.5, 0.15, abs(uv().x.sub(0.5)))).mul(dim).mul(1.25).mul(op).mul(whole ? 1 : smoothstep(0.503, 0.488, screenUV.y))); const q = new T.InstancedMesh(new T.PlaneGeometry(0.026, 1), m, N1); q.frustumCulled = false; q.renderOrder = 5; const I = new T.Matrix4(); for (let j = 0; j < N1; j++) q.setMatrixAt(j, I); return q;
}
/** and where each drop lands: a small crown on the wet stone; or, given `edges`, on the top of whatever sticks up into the rain */
function splatOf(c: number, U: RainU, edges?: ReturnType<typeof uniformArray>) {
  const N = edges ? N3 : N2, m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), i = float(instanceIndex), t = (U.time as unknown as F1).mul(edges ? 3.1 : 2.1).add(fract(sin(i.mul(7.77)).mul(4375.5))), n = floor(t), a = fract(t), r = (q: number) => fract(sin(i.mul(12.9898 + q).add(n.mul(3.7 + q))).mul(43758.5453)), cx = U.cam as unknown as F1, k = U.k as unknown as F1, C = new T.Color(c);
  m.positionNode = Fn(() => { const p = positionLocal, up = sin(a.mul(PI)).mul(0.8).add(0.2), on = step(r(3), k.mul(1.3)).toVar(), gone = vec3(0, -900, 0);
    if (edges) { const e = edges.element(instanceIndex.mod(NE)) as unknown as V4; on.mulAssign(step(0.01, e.y.sub(e.x))); return vec3(mix(e.x, e.y, r(1)).add(p.x.mul(a.mul(0.5).add(0.25))), e.z.add(p.y.mul(up).mul(0.85)), e.w).mul(on).add(gone.mul(on.oneMinus())); }
    const z = r(1).mul(-8.4).add(0.3), x = cx.add(r(2).sub(0.5).mul(36)).toVar(); for (const [l, q] of U.roofs) on.mulAssign(float(1).sub(step(l, x).mul(step(x, q)))); return vec3(x.add(p.x.mul(a.mul(0.7).add(0.3))), p.y.mul(up).add(0.02), z).mul(on).add(gone.mul(on.oneMinus())); })();
  m.colorNode = Fn(() => { const v = varying(a) as unknown as F1, q = uv().sub(vec2(0.5, 0)), d = length(q.mul(vec2(1, 1.1))).sub(v.mul(0.34).add(0.1)); return vec4(C.r, C.g, C.b, exp(d.mul(d).mul(-500)).add(exp(q.y.mul(q.y).mul(-900)).mul(smoothstep(0.5, 0.2, abs(q.x))).mul(0.7)).mul(v.oneMinus()).mul(edges ? 0.8 : 0.62)); })();
  const q = new T.InstancedMesh(new T.PlaneGeometry(0.42, 0.24).translate(0, 0.12, 0), m, N); q.frustumCulled = false; q.renderOrder = 4; const I = new T.Matrix4(); for (let j = 0; j < N; j++) q.setMatrixAt(j, I); return q;
}
/** what sticks up into tonight's rain: from, to, how high, how far back */
const EDGES: readonly (readonly [number, number, number, number])[] = [[...L.hoarding.slice(0, 2), L.hoarding[2] + 0.3, -0.3] as unknown as readonly [number, number, number, number], [L.box[0], L.box[1], L.box[2], 0], [L.wall2[0], L.wall2[1], L.wall2[2], 0], [L.wallC[0], L.wallC[1], L.wallC[2], 0], [L.flyover[0], L.flyover[1], L.flyover[3] + 0.2, 0], [L.tall[0], L.tall[1], L.tall[2], 0], [L.gate[0], L.gate[1], L.gate[2] + 0.2, 0], [L.wall[0], L.wall[1], L.wall[2], 0], [L.wallA[0], L.wallA[1], L.wallA[2], 0], [L.wallB[0], L.wallB[1], L.wallB[2], 0], [L.crates[0][0], L.crates[0][1], L.crates[0][2], 0], [L.crates[1][0], L.crates[1][1], L.crates[1][2], 0], [L.stop - 4.1, L.stop + 4.1, 3.86, -2.4], [L.gangway[0], L.gangway[1], 1.15, -0.2], [L.stop - 6.3, L.stop - 4.5, 1.15, -2.6], [L.stop + 4.5, L.stop + 6.3, 1.15, -2.6], ...LANDMARKS.filter((l) => l.name === 'fruits' || l.name === 'corner').map((l) => [l.x - l.w / 2, l.x + l.w / 2, l.name === 'fruits' ? 3.9 : 2.7, l.z + 0.2] as const)];
interface Fowl { a: T.Mesh; b: T.Mesh | null; i: number; hop: number }

export class SameRainScene {
  backend: string; private cam = new T.PerspectiveCamera(FOV, 1.6, 0.5, 260); private under = new T.PerspectiveCamera(FOV, 1.6, 0.5, 260); private pipe!: T.RenderPipeline; private scenePass!: ReturnType<typeof pass>;
  private rtA: T.RenderTarget; private rtB: T.RenderTarget; private st: Record<Era, Street>; private time = 0; private camX = 0; private dist = DIST; private w = 1; private h = 1;
  private U = { camX: uniform(0), half: uniform(HALF_H), aspect: uniform(1.6), time: uniform(0), reveal: uniform(0), revealX: uniform(0), pulse: uniform(new T.Vector3()), flip: uniform(1), flash: uniform(0), flashX: uniform(0.5), fade: uniform(0), flashC: uniform(new T.Color(GOLD)), line: uniform(0), calm: uniform(1), topNow: uniform(1), rain: uniform(0), rain65: uniform(0), lapse: uniform(0), meX: uniform(0) };
  private rings = Array.from({ length: NR }, () => new T.Vector4(0, 9, 0, 0)); private ringN = 0; private edges = Array.from({ length: NE }, () => new T.Vector4()); private uEdges = uniformArray(this.edges); private hang: { m: T.Mesh; era: Era; h: number; z: number; s: number }[] = []; private uRings: ReturnType<typeof uniformArray>; private glows = Array.from({ length: 6 }, () => new T.Vector4()); private uGlows: ReturnType<typeof uniformArray>; private dry = new Dry();
  private trees: Tree[] = []; private canopies: Canopy[] = []; private wreck!: T.Mesh; private boat!: T.Mesh; private cars: T.Object3D[] = []; private carX = SHOVED.map((s) => s.x); private slabs!: T.InstancedMesh; private slabP: { x: number; z: number; r: number }[] = []; private mounds: { m: T.Mesh; x: number }[] = []; private fig!: OldFig; private gangway!: T.Mesh; private hull!: T.Mesh; private cutaway: { m: T.Mesh; x: number }[] = []; private lumps: T.Mesh[] = []; private strewn: { m: T.Mesh; x: number }[] = []; private doors: T.Mesh[] = []; private taxi: T.Mesh[] = []; private kittens: T.Mesh[] = []; private punt!: T.Mesh; private wheels: T.Mesh[] = []; private grannyWalk = -1; private seen = 0; private tins: { g: Tin; p: string }[] = [];
  private fowl: Fowl[] = []; private cats: T.Mesh[] = []; private uMural = uniform(0); private board!: T.Mesh; private arches: { m: T.Mesh; on: ReturnType<typeof uniform>; x: number }[] = []; private archLamps: { x: number; y: number; z: number; r: number; c: number; k: number }[] = []; private bucket!: [T.Mesh, T.Mesh]; private awning!: { belly: T.Mesh; cord: T.Group }; private drains: { shut: T.Mesh; open: T.Mesh; id: 'drainB' | 'drainC' }[] = []; private buffalo!: T.Mesh; private stall!: { roll: T.Mesh; cloth: T.Mesh }; private hen!: T.Mesh; private bus!: T.Mesh; private dyn!: Glows; private post!: T.Mesh; private peekK = 0;
  private granny!: Timah; private girl!: Timah; private gift!: Umbrella; private yearsSc = new T.Scene(); private yearCam = new T.PerspectiveCamera(FOV, 1.6, 0.5, 200); private yearWet: Sprite[] = []; private mew = 0; private yearP!: Painter; private yearDora!: Sprite; private yearHer: Sprite[] = []; private yearNo: T.Mesh[] = []; private Y = { a: uniform(new T.Vector4()), b: uniform(new T.Vector4()), r: uniform(0) };
  private warm = 0; private trauma = 0; private lapse = -1; private cur: Snap = { x: 0, now: 0, then: 0, boat: 0, punt: 0 }; private old: Snap = { x: 0, now: 0, then: 0, boat: 0, punt: 0 }; private pulseT = 0; private rainK = 0; private jolt = 0; private busX = 0; private alpha = 1; private revealAge = -1; private grannyX: number = SEAT; private girlX: number = L.girl;
  /** frames the loop should hold still for (hit-stop) */
  freeze = 0; calm = false; private pacing = { sum: 0, n: 0, was: 0, from: 1, steps: 0, done: false }; /** the title is up: stand the pair to the left of it */ titled = false;

  static async create(canvas: HTMLCanvasElement) { const r = new T.WebGPURenderer({ canvas, antialias: true }), [, paints] = await Promise.all([r.init(), Paints.load()]); const s = new SameRainScene(r, paints); await s.warmUp(); return s; }
  /** draw everything once while the page still says it is loading, so nothing is built in the middle of a dive. The pass draws only once in an animation frame, so each street gets a frame to itself */
  private async warmUp() {
    const frame = () => new Promise<void>((ok) => { const t = setTimeout(ok, 250); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); ok(); })); });
    const p = this.scenePass as unknown as { scene: T.Scene; camera: T.Camera }, U = this.U; U.fade.value = 1; this.under.position.set(0, EYE, DIST); this.cam.position.set(0, EYE, DIST); this.yearCam.position.set(0, 2, 11);
    const hidden: T.Object3D[] = [], culled: T.Object3D[] = []; for (const sc of [this.st.now.scene, this.st.then.scene, this.yearsSc]) sc.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    for (const w of [this.st.now.water, this.st.then.water]) w.visible = false; for (const [rt, sc] of [[this.rtA, this.st.then.scene], [this.rtA, this.st.now.scene], [this.rtB, this.st.now.scene]] as const) { this.r.setRenderTarget(rt); this.r.render(sc, this.under); } this.r.setRenderTarget(null);
    for (const w of [this.st.now.water, this.st.then.water]) w.visible = true; for (const [sc, c] of [[this.yearsSc, this.yearCam], [this.st.then.scene, this.cam], [this.st.now.scene, this.cam]] as const) { await frame(); p.scene = sc; p.camera = c; this.pipe.render(); }
    for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; U.fade.value = 0;
  }
  private constructor(private r: T.WebGPURenderer, private paints: Paints) {
    this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.06;
    const o = { type: T.HalfFloatType, samples: 4 }; this.rtA = new T.RenderTarget(4, 4, o); this.rtB = new T.RenderTarget(4, 4, { ...o, samples: 0 });
    this.uRings = uniformArray(this.rings); this.uGlows = uniformArray(this.glows);
    this.st = { now: new Street('now', paints, (x, s) => this.ring(x, s * 1.4), { time: this.U.time, cam: this.U.camX, k: this.U.rain, roofs: [[...L.dryA], [...L.dryB]] }), then: new Street('then', paints, (x, s) => this.ring(x, s), { time: this.U.time, cam: this.U.camX, k: this.U.rain65, roofs: [] }) };
    buildNow(this.st.now.P, this.st.now.scene, this.U.time, this.dry); buildThen(this.st.then.P, this.st.then.scene, this.U.time); this.buildSkies(); this.buildWater(); this.buildNowThings(); this.buildThenThings(); this.buildYears(); this.buildHanging(); { const s = splatOf(0xe4ecff, { time: this.U.time, cam: this.U.camX, k: this.U.rain, roofs: [] }, this.uEdges); s.renderOrder = 6; this.st.now.scene.add(s); }
    this.scenePass = pass(this.st.now.scene, this.cam, { samples: 4 }); this.buildPost(); this.resize();
  }
  resize() {
    const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.r.setSize(w, h, false);
    const pr = this.r.getPixelRatio(); { const q = Math.min(pr, 1.25); this.rtA.setSize(Math.round(w * q), Math.round(h * q)); }; this.rtB.setSize(Math.round(w * 0.6), Math.round(h * 0.6)); for (const q of [this.cam, this.under, this.yearCam]) { q.aspect = w / h; q.updateProjectionMatrix(); } this.U.aspect.value = w / h;
  }
  /** if this machine cannot keep up, draw a little coarser (three small steps at most); a step that does not help is taken back */
  private pace(dt: number) {
    const q = this.pacing; if (q.done || dt > 0.07 || this.time < 2) return; q.sum += dt; if (++q.n < 80) return; const avg = q.sum / q.n; q.sum = q.n = 0; const to = (v: number) => { this.r.setPixelRatio(v); this.resize(); };
    if (q.was && avg > q.was * 0.93) { to(q.from); q.done = true; return; } if (avg < 0.0186) { q.was = 0; return; } if (q.steps++ >= 3) { q.done = true; return; } q.was = avg; q.from = this.r.getPixelRatio(); to(q.from * 0.84);
  }
  dispose() {
    for (const s of [this.st.now.scene, this.st.then.scene, this.yearsSc]) s.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { (q as T.MeshBasicMaterial).map?.dispose(); q.dispose(); } } });
    for (const s of [this.st.now, this.st.then]) s.P.dispose(); this.yearP.dispose(); this.paints.dispose(); dropCaps(); this.rtA.dispose(); this.rtB.dispose(); this.pipe.dispose(); this.r.dispose();
  }

  // ---------------------------------------------------------------- sky and water
  private buildSkies() {
    const U = this.U, day = this.paints.tex['then-sky'], night = this.paints.tex['now-sky'], W = 111;
    for (const s of [this.st.now, this.st.then]) {
      const m = new T.MeshBasicNodeMaterial({ fog: false, depthWrite: false }), now = s.era === 'now';
      m.colorNode = Fn(() => {
        const p = vec2(positionWorld.x.div(W).add(U.time.mul(now ? 0 : 0.0006)), clamp(positionWorld.y.add(4.2).div(74), 0.002, 0.998)), d = texture(day, p).rgb;
        if (!now) { const g = d.mul(vec3(1.16, 1.02, 0.84)).toVar(); g.addAssign(d.mul(smoothstep(0.72, 0.98, d.r)).mul(vec3(0.42, 0.26, 0.08))); return g; }
        const n = texture(night, p).rgb, lit = smoothstep(0.02, 0.2, n.r.sub(n.b).add(0.06)).mul(smoothstep(0.35, 0.6, n.r)); return mix(n.mul(vec3(0.98, 0.95, 1.25)).add(vec3(0.05, 0.02, 0.07).mul(smoothstep(0.4, 0.05, p.y))).add(n.mul(lit).mul(vec3(1.5, 1, 0.3))), d.mul(vec3(1.3, 1.02, 0.78)), U.lapse);
      })();
      const k = new T.Mesh(new T.PlaneGeometry(320, 170), m); k.position.set(0, 0, -112); k.renderOrder = -10; k.frustumCulled = false; s.scene.add(k); s.sky = k;
    }
  }
  private buildWater() {
    const U = this.U, A = texture(this.rtA.texture), M = texture(this.rtB.texture), NC = vec3(1, 0.72, 0.3), NG = vec3(0.35, 0.9, 1);
    const make = (era: Era) => {
      const m = new T.MeshBasicNodeMaterial({ fog: false }), now = era === 'now';
      m.colorNode = Fn(() => {
        // the street's own measure: metres along, and metres down the screen from the soles
        const X = U.camX.add(screenUV.x.sub(0.5).mul(2).mul(U.half).mul(U.aspect)).toVar(), Z = screenUV.y.sub(0.5).mul(2).mul(U.half).toVar(), Zr = Z.mul(1.9);
        const off = vec2(0, 0).toVar(), crest = float(0).toVar();
        Loop(NR, ({ i }) => {
          const q = this.uRings.element(i) as unknown as ReturnType<typeof vec4>, d = vec2(X.sub(q.x), Zr), l = max(length(d), 0.001), u = l.sub(q.y.mul(6.4)), e = exp(u.mul(u).mul(-1.5)).mul(exp(q.y.mul(-1.9))).mul(q.z), g = sin(u.mul(5.2)).mul(e);
          off.addAssign(d.div(l).mul(g)); crest.addAssign(max(g, 0).mul(e.min(1.2)));
        });
        // the street is never quite still: a slow swell, none at the soles, more further down
        const deepK = smoothstep(0.1, 6, Z), sw = vec2(sin(Z.mul(3.1).add(U.time.mul(1.5)).add(sin(X.mul(0.9)))), sin(X.mul(1.7).add(U.time.mul(1.1)).add(Z.mul(2)))).mul(0.045).mul(deepK.add(0.12));
        // rain on the water: small rings in a drifting grid
        const cell = vec2(X.mul(0.8), Zr.mul(0.8)), id = floor(cell), ph = fract(sin(id.x.mul(127.1).add(id.y.mul(311.7))).mul(43758.5)), a = fract(U.time.mul(0.9).add(ph)), f = fract(cell).sub(0.5).add(vec2(ph.sub(0.5).mul(0.4), fract(ph.mul(7.3)).sub(0.5).mul(0.4))), rr = length(f).sub(a.mul(0.42)), rg = exp(rr.mul(rr).mul(-900)).mul(float(1).sub(a)).mul(now ? U.rain : U.rain65);
        const bend = off.mul(0.3).add(sw).mul(U.calm), px = vec2(bend.x.div(U.half.mul(2).mul(U.aspect)), bend.y.div(U.half.mul(2)));
        const at = vec2(screenUV.x.add(px.x), clamp(float(1).sub(screenUV.y).add(px.y), 0.002, 0.512)); let img = A.sample(at).rgb;
        // before the bus has gone, the street reflects only itself; then a ring opens and 1965 is inside it
        if (now) { const edge = length(vec2(X.sub(U.revealX), Zr)).sub(U.reveal), inside = smoothstep(0.5, -0.1, edge); img = mix(M.sample(at).rgb.mul(0.5), img, inside).add(NC.mul(exp(edge.mul(edge).mul(-3))).mul(step(0.01, U.reveal)).mul(1.4)) as typeof img; }
        // whoever hangs there is never washed out by the light on the surface
        const clear = float(1).sub(exp(X.sub(U.meX).mul(X.sub(U.meX)).mul(-2.6)).mul(0.8).mul(smoothstep(0.04, 0.14, Z)));
        const wetA = mix(now ? vec3(0.03, 0.035, 0.1) : vec3(0.16, 0.08, 0.02), img, float(0.93).sub(deepK.mul(now ? 0.2 : 0.08))).toVar();
        const gl = smoothstep(0.66, 0.8, mx_noise_float(vec3(X.mul(0.55), Z.mul(5).add(U.time.mul(0.55)), U.time.mul(0.35))).mul(0.5).add(0.5)).mul(smoothstep(0.4, 3, Z)).mul(0.2);
        wetA.addAssign((now ? vec3(0.5, 0.5, 0.95) : vec3(0.6, 0.7, 1)).mul(gl).mul(0.45)); if (now) { const lum = img.r.mul(0.5).add(img.g.mul(0.5)); wetA.addAssign(vec3(1.7, 1.2, 0.5).mul(this.st.now.light.glitter(X as unknown as F1, Z.mul(9) as unknown as F1)).mul(smoothstep(0.42, 0.95, lum)).mul(smoothstep(0.25, 1.4, Z)).mul(U.reveal.div(12).clamp(0, 1)).mul(0.8)); If(Z.lessThan(1.7), () => { wetA.addAssign(this.st.now.light.shine(X as unknown as F1, Z.mul(6.6) as unknown as F1, float(1) as unknown as F1).mul(exp(max(Z, 0).mul(-2.3)).sub(0.02).max(0)).mul(clear).mul(0.5)); }); }
        wetA.addAssign(this.st[era].light.rings(X as unknown as F1, Z as unknown as F1).mul(clear)); wetA.addAssign((now ? vec3(1.15, 0.86, 0.5) : vec3(1.2, 0.95, 0.5)).mul(crest.mul(crest).min(0.9).mul(0.75)).add((now ? vec3(0.7, 0.78, 1.2) : vec3(1.2, 0.95, 0.5)).mul(rg.mul(0.13))));
        // the flooded pit and the canal run brown and green and quick
        if (now) for (const [a0, b0, c, lit] of [[L.pit[0], L.pit[1], vec3(0.2, 0.095, 0.035), vec3(0.75, 0.52, 0.4)], [L.canal[0], L.canal[1], vec3(0.015, 0.13, 0.15), vec3(0.3, 0.85, 0.85)], [L.river2[0], L.river2[1], vec3(0.02, 0.08, 0.13), vec3(0.4, 0.62, 0.8)]] as const) {
          const sf = max(Z, 0).mul(1.1).add(0.05), ew = mx_noise_float(vec3(X.mul(0.8), Z.mul(1.3), 7)).mul(max(Z, 0).min(1.5)).mul(0.8), inn = smoothstep(sf.negate(), sf, X.add(ew).sub(a0)).mul(smoothstep(sf.negate(), sf, float(b0).sub(X).add(ew))), s = smoothstep(0.56, 0.72, mx_noise_float(vec3(X.mul(0.45).sub(U.time.mul(1.5)), Z.mul(5.5), U.time.mul(0.3))).mul(0.5).add(0.5)), thick = mix(float(0.97), float(a0 === L.pit[0] ? 0.86 : 0.62), smoothstep(-0.12, 0.3, Z)).mul(a0 === L.pit[0] ? smoothstep(4.4, 1.3, Z) : smoothstep(3.6, 0.5, Z)).mul(float(1).sub(exp(X.sub(U.meX).mul(X.sub(U.meX)).mul(-0.32)).mul(0.86)));
          wetA.assign(mix(wetA, mix(wetA, c, thick).add(lit.mul(s).mul(mix(float(0.5), float(0.16), smoothstep(0, 0.6, Z))).mul(smoothstep(4, 1, Z))), inn)); wetA.addAssign(lit.mul(inn).mul(exp(Z.sub(0.05).mul(Z.sub(0.05)).mul(-260)))); }
        const out = wetA.toVar();
        // dry paving, wherever the rain never got to
        if (now) { const d = this.dry.at(X as unknown as F1, Zr as unknown as F1, smoothstep(0.1, 2, Z) as unknown as F1), pw = positionWorld.xz, dc = texture(this.paints.tex.paving, pw.mul(0.31)).rgb.mul(vec3(1.14, 1, 1.06)).mul(mix(1.1, 0.62, smoothstep(0, 8, Z))); out.assign(mix(out, dc, d.x)); out.addAssign(vec3(0.42, 0.56, 0.8).mul(d.y)); }
        // the light at the waterline where something can be done: gold for 1965's, blue for tonight's
        Loop(6, ({ i }) => { const g = this.uGlows.element(i) as unknown as ReturnType<typeof vec4>, dx = X.sub(g.x), glint = exp(dx.mul(dx).mul(-1.5)).mul(exp(Z.mul(Z).mul(-150)).mul(2.2).add(exp(Z.mul(Z).mul(-9)).mul(0.4))), l = length(vec2(X.sub(g.x), Z.mul(3.4))), r1 = l.sub(float(0.75).add(sin(U.time.mul(4)).mul(0.08))), v = exp(r1.mul(r1).mul(-26)).mul(1.5).add(exp(l.mul(l).mul(-2)).mul(0.55)); out.addAssign(mix(NC, NG, g.z).mul(mix(v, glint, g.w)).mul(g.y)); });
        // the shimmer that runs along the waterline towards the next thing
        { const d = X.sub(U.pulse.x), v = exp(d.mul(d).mul(-0.9)).mul(exp(Z.mul(Z).mul(-30)).mul(2.6).add(exp(Z.mul(-2.4)).mul(step(0, Z)).mul(0.35))); out.addAssign(NC.mul(v).mul(U.pulse.y)); }
        out.addAssign((now ? vec3(0.5, 0.42, 0.9) : vec3(0.9, 0.7, 0.35)).mul(exp(Z.mul(Z).mul(-420)).mul(0.6))); out.addAssign(vec3(1.1, 0.78, 0.38).mul(U.line).mul(exp(Z.mul(Z).mul(-60)).add(exp(Z.mul(Z).mul(-6)).mul(0.18))));
        return vec4(out, 1);
      })();
      const g = new T.PlaneGeometry(190, 50).rotateX(-PI / 2).translate(0, 0, 25), w = new T.Mesh(g, m); w.frustumCulled = false; this.st[era].scene.add(w); this.st[era].water = w;
    };
    make('now'); make('then');
  }
  private buildPost() {
    const U = this.U, col = this.scenePass.getTextureNode(), bl = bloom(col, 0.42, 0.35, 1.02), blT = (bl as unknown as { getTextureNode(): ReturnType<typeof texture> }).getTextureNode();
    this.pipe = new T.RenderPipeline(this.r);
    this.pipe.outputNode = Fn(() => {
      // a dive turns the whole street over about the waterline, like a coin; round it there is only deep water
      const y = screenUV.y.sub(0.5).div(max(U.flip, 0.0015)), inside = smoothstep(0.502, 0.498, abs(y)), p = vec2(screenUV.x, clamp(y.add(0.5), 0.001, 0.999)), c = col.sample(p).rgb.add(blT.sample(p).rgb);
      // the deep: shafts of the other side's gold coming down through it, and a few bubbles going up
      const s = vec2(screenUV.x.mul(U.aspect), screenUV.y), from = abs(screenUV.y.sub(0.5)), dp = mix(vec3(0.05, 0.3, 0.36), vec3(0.008, 0.05, 0.13), smoothstep(0, 0.5, from)).toVar(), sh = mx_noise_float(vec3(s.x.mul(5).add(screenUV.y.sub(0.5).mul(2.2)), U.time.mul(0.5), 1)).mul(0.5).add(0.5);
      dp.addAssign(vec3(1, 0.74, 0.36).mul(smoothstep(0.5, 0.95, sh)).mul(exp(from.mul(-4))).mul(0.6));
      for (let i = 0; i < 3; i++) { const sc = 9 + i * 8, q = vec2(s.x.mul(sc).add(sin(U.time.mul(1.4).add(i * 2).add(s.y.mul(9))).mul(0.25)), s.y.mul(sc).add(U.time.mul(2.6 + i))), id = floor(q), h = fract(sin(id.x.mul(12.98).add(id.y.mul(78.2)).add(i * 7)).mul(43758.5)), o = fract(q).sub(0.5).add(vec2(h.sub(0.5).mul(0.5), 0)), r = h.sub(0.8).mul(0.7).add(0.06), d = length(o).div(r), on = step(0.8, h); dp.addAssign(vec3(0.45, 0.8, 0.9).mul(smoothstep(1.02, 0.94, d)).mul(smoothstep(0.3, 1, d).mul(0.3).add(0.05)).add(vec3(1, 0.95, 0.85).mul(smoothstep(0.3, 0.1, length(o.div(r).add(vec2(0.35, 0.35)))))).mul(on)); }
      const line = exp(abs(abs(y).sub(0.5)).mul(U.flip).mul(-60)).mul(float(1).sub(U.flip)).mul(1.6), v = screenUV.sub(0.5), vig = float(1).sub(smoothstep(0.35, 0.85, length(v.mul(vec2(1, 0.92)))).mul(0.42));
      const mid = exp(v.y.mul(v.y).mul(-26)); return vec4(mix(dp, c, inside).add(vec3(1, 0.82, 0.45).mul(line)).add(vec3(U.flashC as unknown as ReturnType<typeof vec3>).mul(U.flash).mul(mid.mul(0.75).mul(exp(screenUV.x.sub(U.flashX).mul(U.aspect).pow(2).mul(-3.2)).add(0.12)).add(0.05))).mul(vig).mul(float(1).sub(U.fade)), 1);
    })();
  }

  // ---------------------------------------------------------------- things that change
  private buildNowThings() {
    const { scene: sc, P, light } = this.st.now, G = new SameRainGame(), C = (s: string, n: string, x: number, z: number, o = {}) => card(P, sc, s, n, x, z, o); this.dyn = new Glows(sc, 60);
    Object.values(G.plants).forEach((p, i) => this.trees.push(new Tree(P, sc, p, i * 3.7 + 1, i))); this.fig = new OldFig(P, sc);
    CANOPIES.forEach(([a, b, y], i) => this.canopies.push(new Canopy(P, sc, a, b, y, i)));
    this.wreck = C('props-a', 'wreck', 0, -0.2, { w: 10.2, rim: 3, sx: 10, sy: 4 });
    // the road's slabs along the wreck's way: loose stone, so the only solid things here
    for (let x = PLOUGH[0] + 0.5; x < PLOUGH[1]; x += 1) for (let r = 0; r < 4; r++) this.slabP.push({ x, z: -1.05 - r * 1.45, r: rnd(x * 5 + r) });
    { const m = new T.MeshBasicNodeMaterial({ fog: false }), li = light, tx = this.paints.tex.paving; m.colorNode = Fn(() => { const p = positionWorld, b = texture(tx, vec2(p.x, p.z.add(p.y)).mul(0.31)).rgb.mul(0.72), l = li.at(p as unknown as V3), k = float(0.42).add(max(normalLocal.y, 0).mul(0.58)); const s = vec3(0, 0, 0).toVar(); Loop(14, ({ i }) => { const q = li.uPos.element(i) as unknown as V4, c = li.uTint.element(i) as unknown as V4, dx = p.x.sub(q.x); s.addAssign(c.rgb.mul(exp(dx.mul(dx).mul(-1.2)))); }); return vec4(li.haze(b.mul(l).mul(k).add(s.mul(k).mul(0.16)) as unknown as V3), 1); })(); this.slabs = new T.InstancedMesh(new T.BoxGeometry(0.98, 0.2, 1.42), m, this.slabP.length); this.slabs.frustumCulled = false; sc.add(this.slabs); }
    // what the wreck drives before it and leaves behind: whole lumps of kerb and road
    this.lumps = ['slabKerb', 'slabRoad', 'slabStone', 'slabDrain'].map((n, i) => C('slabs', n, 0, i % 2 ? -1.5 : 0.02, { w: 2.1, rim: 2, flip: i > 1 }));
    const cab = new T.Group(); sc.add(cab); this.taxi = ['taxiFlat', 'taxiUp'].map((n) => card(P, cab, 'slabs', n, 0, 0, { w: 4.3, rim: 2, glow: 0.5 }));
    const bins = new T.Group(); card(P, bins, 'props-a', 'bin0', -0.45, 0, { h: 1.35, rim: 2 }); card(P, bins, 'props-a', 'bin1', 0.45, 0, { h: 1.35, rim: 2 }); sc.add(bins); this.cars = [C('street', 'cone', 0, 0, { h: 0.95, rim: 2 }), cab, C('street', 'cone', 0, 0, { h: 0.95, rim: 2 }), bins]; for (const c of this.cars) c.position.z = -1.6;
    // junglefowl, in a line, going about their business; and the cats of one Geylang Serai evening
    ([['animals', 'cock', 1.35], ['props-b', 'hen', 1], ['props-b', 'chick0', 0.45], ['animals', 'henWhite', 1.05], ['animals', 'henChicks', 0.95], ['props-b', 'rooster', 1.25, 0xffc8a0], ['props-b', 'chick1', 0.42], ['props-b', 'hen', 0.92, 0xb89078], ['animals', 'henWhite', 0.9, 0xd8b890], ['props-b', 'chick2', 0.45], ['animals', 'cock', 1.15, 0xffe0c0]] as [string, string, number, number?][]).forEach(([sh, what, h, tint], i) => { const z = -0.9 - (i % 3) * 1.1, peck = sh === 'props-b' && !what.startsWith('chick'); this.fowl.push({ a: C(sh, what, 0, z, { h, rim: 2, sx: 2, sy: 2, own: true, tint, flip: what === 'henWhite' || what === 'henChicks' ? what === 'henChicks' : false }), b: peck ? C('props-b', what + 'Peck', 0, z, { h: h * 0.94, rim: 2, sx: 2, sy: 2, tint }) : null, i, hop: h < 0.5 ? 0.16 : 0.3 }); });
    C('animals', 'henSit', L.hens + 6.6, -2.8, { h: 0.7, rim: 2, mirror: true });
    ([['animals', 'catLick', 1.2], ['props-b', 'catBack', 1.15], ['animals', 'catCalico', 0.68], ['animals', 'catTabby', 0.95], ['animals', 'catWhite', 1.2], ['animals', 'catStretch', 1.15], ['animals', 'catLoaf', 0.78], ['props-b', 'catSit', 1.15], ['props-b', 'catWalk', 1.05], ['props-b', 'catCurl', 0.62], ['animals', 'kittenDrink', 0.6]] as const).forEach(([sh, n, h], i) => this.cats.push(C(sh, n, L.cat - 6.2 + i * 1.22, n === 'catBack' ? -2.6 : -0.7 - (i % 3) * 0.9, { h, flip: n !== 'catBack' && rnd(i) > 0.5, rim: 2, sx: 2, sy: 2 })));
    // the wall that gets painted: Enzo's little drawing, eleven storeys of it
    { const m = new T.MeshBasicNodeMaterial({ fog: false }), tx = this.paints.tex.mural, cq = ART.market.r.concrete, mk = this.paints.tex.market, v = uv(); m.colorNode = Fn(() => {
      const cell = fract(v.mul(vec2(6, 4.5))), base = texture(mk, vec2(float(cq[0]).add(cell.x.mul(cq[2])).div(ART.market.w), float(1).sub(float(cq[1] + cq[3]).sub(cell.y.mul(cq[3])).div(ART.market.h)))).level(float(1)).rgb.mul(vec3(0.42, 0.45, 0.66)).toVar(), n = mx_noise_float(vec3(v.x.mul(9), v.y.mul(7), 1)).mul(0.13), d = length(v.sub(vec2(0.5, 0.1)).mul(vec2(1, 0.9))).add(n), k = this.uMural.mul(1.35), on = smoothstep(k, k.sub(0.05), d), rim = exp(d.sub(k).mul(d.sub(k)).mul(-900)).mul(step(0.02, this.uMural)).mul(step(this.uMural, 0.98));
      return vec4(mix(base, texture(tx, v).rgb.mul(mix(0.72, 0.9, v.y.oneMinus())), on).add(vec3(2, 1.3, 0.5).mul(rim)), 1); })(); const wm = new T.Mesh(new T.PlaneGeometry(15.4, 11.4), m); wm.position.set(32.4, 6.2, -12.4); sc.add(wm); for (let i = 0; i < 5; i++) C('plants', ['hibiscus', 'fern', 'yam'][i % 3], 26 + i * 3.3, -9.4, { h: 1.7 }); }
    // Geylang Serai's lights: arches over the street
    for (const x of [166, 173.1, 180.2, 187.3, 194.9]) { const on = uniform(0); // the feet stand clear of SATAY and GEYLANG SERAI
      this.arches.push({ m: C('market', 'arch', x, -4.4, { h: 7.2, rim: 2, sx: 6, sy: 8, bulb: on, mirror: true }), on, x }); } for (let i = 0; i < 4; i++) { const l = { x: 166.9 + i * 8, y: 4.6, z: -3.6, r: 3.4, c: [0xffc23d, 0x5affa0, 0xff5a9a, 0xffc23d][i], k: 0 }; this.archLamps.push(l); light.lamps.push(l); }
    this.bucket = [C('props-b', 'bucket', L.bucket + 1, -0.3, { h: 1.12, rim: 2 }), C('props-b', 'bucketDown', L.bucket + 1.4, -0.3, { h: 0.95, flip: false, rim: 2 })];
    // the big canvas awning, bellied with rain, and its cord: cloth that moves, so it is a surface and not a card
    { const [a, b] = L.dryB, w = b - a; for (const x of [226.4, 230, 242] /* between the shops; the street lamp at 236 is the fourth */) C('street', 'lamp', x, -5.2, { h: 7.2, w: 0.42, u0: 0.12, u1: 0.3 }); const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false }), li = light; m.colorNode = Fn(() => { const p = positionWorld, l = li.at(p as unknown as V3), f = abs(sin(uv().x.mul(PI * 4))), seam = smoothstep(0.06, 0, abs(fract(uv().x.mul(8)).sub(0.5)).sub(0.47).abs()), n = mx_noise_float(vec3(uv().x.mul(60), uv().y.mul(14), 1)).mul(0.06); return vec4(vec3(0.09, 0.27, 0.6).add(n).mul(float(1.15).sub(f.mul(0.5))).mul(l.mul(1.1).add(0.12)).sub(seam.mul(0.03)).add(vec3(0.3, 0.42, 0.7).mul(f.oneMinus().pow(8)).mul(0.35)), 1); })();
      const cl = new T.Mesh(new T.PlaneGeometry(w, 4.6, 40, 8).rotateX(-PI / 2), m); cl.position.set(a + w / 2, 7.25, -2.9); sc.add(cl); const cord = new T.Group(), rope = new T.Mesh(new T.PlaneGeometry(0.07, 5.2).translate(0, 2.6, 0), new T.MeshBasicMaterial({ color: 0xd8c090, fog: false })); cord.add(rope); card(P, cord, 'props-a', 'rope', 0, 0.01, { h: 0.42, y: -0.2, rim: 2 }); cord.position.set(L.cord, 2.05, -0.3); sc.add(cord); this.awning = { belly: cl, cord }; }
    for (const id of ['drainC', 'drainB'] as const) this.drains.push({ shut: C('props-b', 'drain', L[id], -0.55, { h: 1.1, rim: 2 }), open: C('props-b', 'drainOpen', L[id], -0.55, { h: 1.3, rim: 2 }), id });
    this.gangway = C('street', 'gangway', 0, -0.22, { w: L.gangway[1] - L.gangway[0] + 0.2, rim: 2, sx: 10 }); this.hull = C('boats', 'hull', 0, -0.2, { w: 10.4, rim: 3, sx: 10, sy: 4 });
    for (const x of L.wheels) { C('lock', 'stand', x, -0.75, { h: 1.5, rim: 2, mirror: true }); const w = C('lock', 'wheel', x, -0.7, { h: 0.92, y: 1.42, rim: 2 }); w.geometry.translate(0, -0.46, 0); this.wheels.push(w); }
    C('props-b', 'tap', L.tap + 0.35, -0.4, { h: 1.75, rim: 2 });
    this.bus = C('bus', 'bus', 0, -2.9, { w: 11.8, glow: 0.9, sx: 12, sy: 6 }); sign(this.bus, '7', -4.39, 2.69, 0.02, 1.05, 0.3, '#ffb52e', '#15131c', 1.5); sign(this.bus, 'BEDOK INT', -2.67, 2.69, 0.02, 1.35, 0.3, '#ffb52e', '#15131c', 1.5);
    this.doors = [0, 1].map((i) => { const m = card(P, this.bus, 'bus', 'doors', 0.15 + (i ? 0.92 : -0.92), 0.01, { w: 0.92, h: 2.1, y: 0.19, u0: i * 0.5, u1: 0.5 + i * 0.5, ax: i, glow: 0.9 }); return m; });
    // the ground cut through at both ends of the trench, laid over the water in front of it
    for (const [n, x, w, dir] of [['bankL', L.pit[0], 4.4, 1], ['bankR', L.pit[1], 4.4, -1]] as const) { const m = C('pit', n, 0, 0.05, { w, own: true }), h = (m.geometry as T.PlaneGeometry).parameters.height, mat = new T.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }), tx = this.paints.tex.pit, lu = attribute('luv', 'vec2') as unknown as ReturnType<typeof vec2>, U = this.U; mat.colorNode = Fn(() => { const q = texture(tx, uv()), X = positionWorld.x, l = light.at(vec3(X, 0.4, 1) as unknown as V3), side = dir > 0 ? smoothstep(0, 0.4, lu.x) : smoothstep(1, 0.6, lu.x), clear = float(1).sub(exp(X.sub(U.meX).mul(X.sub(U.meX)).mul(-1.6)).mul(0.88)); return vec4(q.rgb.mul(l.mul(0.9).add(0.12)), q.a.mul(side).mul(smoothstep(0.08, 0.6, lu.y)).mul(clear)); })(); (m.material as T.Material) = mat; m.position.y = -h; m.renderOrder = 3; this.st.now.water.add(m); this.cutaway.push({ m, x: x + dir * (1.15 - w / 2) }); }
    // chalk, slippers and fallen flowers where the ground has dried
    for (const [n, x, z, w, r] of [['hopscotch', L.dryA[0] + 8, 6.4, 4.4, 0], ['petals', L.dryA[0] + 3.4, 8.4, 1.7, 0.4], ['chalk', L.dryC[0] + 5, 6.6, 2.4, 0], ['dead', L.dryC[0] + 11, 8, 1.6, 0.2], ['cardcat', L.dryC[0] + 16.4, 5.6, 1.6, 0], ['slippers', L.dryB[0] + 2.4, 5.4, 0.5, 0.2], ['petals', L.dryB[0] + 7.4, 7.6, 1.8, 0], ['manhole', L.dryB[0] + 16, 6.4, 1.3, 0], ['dead', L.dipD[0] + 3, 7, 1.7, 0], ['hopscotch', L.dipD[0] + 9.4, 5.6, 4.2, 0], ['chalk', L.dipE[0] + 4.4, 7, 2.4, 0], ['manhole', L.dipE[0] + 11.6, 5.4, 1.3, 0], ['petals', L.dipE[0] + 18.4, 7.6, 1.9, 0.3]] as const) { const m = C('decals', n, x, z, { w, y: 0.03, bright: 1.9 }), h = (m.geometry as T.PlaneGeometry).parameters.height; m.geometry.translate(0, -h / 2, 0); m.rotation.set(-PI / 2, 0, r); m.renderOrder = 2; this.strewn.push({ m, x }); }
    this.granny = new Timah(P, true); sc.add(this.granny.root);
  }
  /** right up against the glass, at the top of the picture only, on the plain stretches: a bough, a fringe of awning, a few fronds. They hang from the picture's own edge and slide by faster than the street */
  private buildHanging() {
    const add = (era: Era, sheet: string, name: string, x: number, z: number, w: number, tint: number) => { const m = card(this.st[era].P, this.st[era].scene, sheet, name, x, z, { w, near: true, tint, flip: rnd(x) > 0.5, sx: 6 }); m.renderOrder = 7; this.hang.push({ m, era, h: (m.geometry as T.PlaneGeometry).parameters.height, z, s: rnd(x) * 6 }); };
    for (const x of [10.4, 32.8, 57, 99.3, 150.9, 184.9, 219.9, 251, 287, 324, 362]) add('now', 'fronts', x % 2 > 1 ? 'fronds' : 'spray', x, 3.2, 3.6, 0x8494b8); for (const x of [66, 152.9, 217.3, 292]) add('now', 'things', 'awning', x + 3.4, 2.4, 6.4, 0x9aa6c8);
    for (const x of [12, 36.4, 55, 99.3, 152.5, 178.9, 195.9, 219.9, 256, 282, 320, 362]) add('then', 'fronts', x % 1 > 0.3 ? 'spray' : 'fronds', x, 2.8, 3.9, 0xd8d0a0);
  }
  private buildThenThings() {
    const { scene: sc, P } = this.st.then, G = new SameRainGame(), C = (s: string, n: string, x: number, z: number, o = {}) => card(P, sc, s, n, x, z, o);
    const dug = new Set<number>(); for (const p of Object.values(G.plants)) {
      for (const hx of p.holes) { if (dug.has(hx) || p.id === 'palm3') continue; dug.add(hx); this.mounds.push({ m: C('leaves', 'earth', hx, -0.45, { h: 0.86, w: 3.5, rim: 3, bright: 1.25 }), x: hx }); }
      const t = new Tin(P, 1.4); t.show(p.id); t.g.position.set(p.tin === p.mound ? p.tin + 2.15 : p.tin, 0, -0.3); sc.add(t.g); this.tins.push({ g: t, p: p.id });
    }
    this.punt = C('boats', 'lighter', 0, 0.02, { w: 7.6, rim: 2, sx: 8 });
    this.boat = C('props-a', 'sampan', 0, 0.02, { w: 7.2, rim: 2, sx: 8 }); this.post = C('props-a', 'post', L.boatPost + 0.75, -0.2, { h: 1.5, rim: 2 });
    C('props-b', 'board', L.mural + 0.5, -0.5, { h: 2.15, rim: 2 }); C('props-b', 'pots', L.mural + 0.1, -0.3, { h: 0.42 }); { const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), k = uniform(0), t = texture(this.paints.tex.mural, uv()); m.colorNode = vec4(t.rgb.mul(vec3(1.05, 0.88, 0.66)), smoothstep(k as unknown as F1, (k as unknown as F1).sub(0.16), length(uv().sub(vec2(0.2, 0.8)))).mul(step(0.01, k as unknown as F1))); this.board = new T.Mesh(new T.PlaneGeometry(1.42, 1.0), m); this.board.userData.k = k; this.board.position.set(L.mural + 0.5, 1.4, -0.48); sc.add(this.board); }
    C('houses', 'coop', L.hens + 0.5, -0.8, { h: 1.85, rim: 2 }); this.hen = C('props-b', 'hen', L.hens, -0.35, { h: 0.95, rim: 2 });
    // Enzo's stall: the frame and the table are up and laden, the striped roof is still rolled on its pole
    C('market', 'fruit', L.stall, -0.75, { w: 3.1, rim: 2 }); this.stall = { roll: C('market', 'roll', L.stall, -0.6, { w: 3.7, h: 0.62, y: 1.98, rim: 3 }), cloth: C('market', 'awning', L.stall, -0.68, { w: 3.7, h: 0.95, y: 1.8, rim: 2 }) };
    this.buffalo = C('props-a', 'buffalo', (L.buffalo[0] + L.buffalo[1]) / 2 + 0.1, -0.1, { w: L.buffalo[1] - L.buffalo[0] + 0.7, rim: 3, sx: 8, sy: 6 });
    C('market', 'crates', L.cat + 0.1, -0.08, { w: 2.3, h: 0.72, rim: 2 }); this.kittens = [C('animals', 'kittenWet', L.cat + 0.4, -0.02, { h: 1.25, y: 0.7, rim: 3 }), C('animals', 'kittenDrink', L.cat + 0.35, -0.02, { h: 1.0, y: 0.7, rim: 3 })]; C('props-b', 'saucer', L.cat - 0.55, 0.01, { h: 0.24, y: 0.7 });
    this.girl = new Timah(P, false); sc.add(this.girl.root); this.gift = new Umbrella(P); this.gift.g.visible = false; sc.add(this.gift.g);
  }
  /** what they swim up through after the gift: one corner, one umbrella, one woman under it, and sixty years going by behind her */
  private buildYears() {
    const sc = this.yearsSc, li = new Light('now'); li.lo.value.setRGB(1, 0.97, 0.95); li.hi.value.setRGB(1, 0.97, 0.95); li.fog.value.set(200, 300); li.rim.value.setRGB(0.6, 0.5, 0.4); this.yearP = new Painter(this.paints, li); sc.background = new T.Color(0x0b1c3a);
    const m = new T.MeshBasicNodeMaterial({ fog: false, depthWrite: false }), tx = this.paints.tex.years, a = this.Y.a as unknown as V4, b = this.Y.b as unknown as V4, r = this.Y.r as unknown as F1; m.colorNode = Fn(() => {
      // the next year opens out of her umbrella behind a ring of lamplight. The pictures themselves never bend
      const v = clamp(uv(), 0.003, 0.997), n = mx_noise_float(vec3(v.mul(7), 1)).mul(0.035), e = length(v.sub(vec2(0.56, 0.34)).mul(vec2(1.51, 1))).add(n).sub(r), wv = exp(e.mul(e).mul(-420)), inn = smoothstep(0.012, -0.012, e);
      return vec4(mix(texture(tx, a.xy.add(v.mul(a.zw))).rgb, texture(tx, b.xy.add(v.mul(b.zw))).rgb, inn).add(vec3(1, 0.78, 0.4).mul(wv).mul(0.55).mul(step(0.01, r))), 1); })(); const bg = new T.Mesh(new T.PlaneGeometry(30, 19.82), m); bg.position.set(0, 2.9, -14); bg.frustumCulled = false; bg.renderOrder = -4; sc.add(bg);
    // she stands on the road, not in front of it: dark under her sandals, and herself upside down in the wet
    { const d = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), q = uv().sub(0.5).mul(2), l = length(q), k = length(q.sub(vec2(0, 0.1)).mul(vec2(1.9, 1.5))); d.colorNode = vec4(0.02, 0.016, 0.02, smoothstep(1, 0.1, l).mul(0.62).add(smoothstep(1, 0.2, k).mul(0.38))); const f = new T.Mesh(new T.PlaneGeometry(2.3, 0.46), d); f.position.set(1.72, 0.02, -0.02); f.renderOrder = -2; sc.add(f); }
    for (let i = 0; i < YEARS.length; i++) { const s = new Sprite(this.yearP, 'timah', { mid: 1.1, lift: 0.2 }); s.show(`y${YEARS[i]}`); s.root.position.set(1.7, 0, 0); s.root.renderOrder = i; sc.add(s.root); this.yearHer.push(s); const w = new Sprite(this.yearP, 'timah', { mid: 0, lift: 0.1, tone: 0.72, wet: true }); w.show(`y${YEARS[i]}`); w.root.position.set(1.7, 0.03, -0.01); w.root.scale.y = -1; w.mesh.renderOrder = -1; sc.add(w.root); this.yearWet.push(w);
      const n = new T.Mesh(new T.PlaneGeometry(4.8, 1.6), new T.MeshBasicMaterial({ map: canvasTex(768, 256, (c, W, H) => { c.fillStyle = '#fff3d2'; c.shadowColor = 'rgba(20,10,40,.85)'; c.shadowBlur = 24; c.font = '800 200px "Arial Rounded MT Bold", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(YEARS[i]), W / 2, H / 2 + 8); c.fillText(String(YEARS[i]), W / 2, H / 2 + 8); }), transparent: true, fog: false, depthWrite: false })); n.position.set(1.7, -0.72, 1.4); n.scale.setScalar(0.62); sc.add(n); this.yearNo.push(n); }
    this.yearDora = new Sprite(this.yearP, 'falling', { lift: 0.3, mid: 0.95 }); this.yearDora.show('fall0'); sc.add(this.yearDora.root);
    { const U: RainU = { time: this.U.time, cam: uniform(0), k: uniform(0.85), /* her umbrella */ roofs: [[1.15, 2.25]] }; const s = splatOf(0xd0dcff, U); s.position.z = 3; s.renderOrder = -3; sc.add(rainOf(0xc8d6ff, 0.44, U, true), s); }
  }

  // ---------------------------------------------------------------- what happened
  ring(x: number, amp: number) { const r = this.rings[this.ringN]; this.ringN = (this.ringN + 1) % NR; r.set(x, 0, amp, 0); }
  private splash(era: Era, x: number, n: number, up: number, c = 0xcfe4ff) { const s = this.st[era]; for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, v = 0.7 + Math.random() * 2.4; s.drop.add(x + Math.cos(a) * 0.2, 0.06, Math.sin(a) * 0.3 + 0.1, Math.cos(a) * v * (0.5 + up * 0.12), up * (0.45 + Math.random() * 0.6), Math.sin(a) * v * 0.6, 0.06 + Math.random() * 0.08, c, 1.1); } }
  private burst(x: number, n: number, up: number, spread: number, c: number[], s = 0.34) { const b = this.st.now.chunk; for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 2; b.add(x + a * spread * 0.4, 0.15, -1.5 + Math.random() * 1.35, a * spread * 2.4, up * (0.5 + Math.random() * 0.7), (Math.random() - 0.35) * 3.4, s * (0.5 + Math.random()), c[i % c.length], 2.4); } }
  private leaves(x: number, y: number, n: number, v: number, c: number[], w = 5) { const b = this.st.now.leaf; for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2; b.add(x + (Math.random() - 0.4) * w * 1.5, y + Math.random() * 2.5, -1.4 + Math.random() * 1.6, Math.cos(a) * v, Math.abs(Math.sin(a)) * v * 0.8 + 1.5, Math.random() * 1.6, 0.16 + Math.random() * 0.2, c[i % c.length], 3 + Math.random() * 3); } }
  /** at the end of an engine step: keep the last two places, to draw between them */
  after(g: SameRainGame) { this.old = this.cur; this.cur = { x: g.x, now: g.bodies.now.y, then: g.bodies.then.y, boat: g.boat.x, punt: g.punt.x }; }
  /** jump the camera (a new game, a checkpoint) */
  place(g: SameRainGame) { this.after(g); this.after(g); this.peekK = 0; this.camX = g.phase === 'intro' ? L.stop : g.x + (this.titled ? this.titleLead() : 1.8); this.dist = (DIST / HALF_H) * this.room(g, g.x, g.top === 'now' ? g.bodies.now.y : g.bodies.then.y); this.busX = g.phase === 'intro' ? g.x - 0.15 : -60; this.U.reveal.value = g.reveal <= 0 ? 0 : 400; this.revealAge = -1; this.trauma = this.warm = 0; this.lapse = -1; this.carX = [...g.shoved]; this.grannyX = SEAT; this.grannyWalk = -1; this.rainK = g.phase === 'intro' ? 1 : 0; for (const r of this.rings) r.set(0, 9, 0, 0); }
  event(e: Ev, g: SameRainGame) {
    const now = this.st.now, chin = (era: Era) => this.st[era].chins[g.whoIn(era)], stop = (n: number) => { this.freeze = Math.max(this.freeze, this.calm ? 0 : n); }, shake = (v: number) => { this.trauma = Math.max(this.trauma, v); };
    switch (e.type) {
      case 'step': if (e.era === g.top) { if (g.dora.y < 0.1 && e.wet) { this.ring(e.x, 0.62); this.splash(e.era, e.x, 5, 2.4); } } else if (e.wet) { if (g.dora.y > 0.1) this.ring(e.x, 0.4); this.splash(e.era, e.x, 3, 1.6, 0xffe2a8); } break;
      case 'hop': if (g.bodies[e.era].y < 0.5) this.ring(e.x, 0.6); break;
      case 'land': { const v = Math.min(14, e.v); chin(e.era).hit(v); if (e.on === 'street' || e.on === 'boat') { this.ring(e.x, 0.5 + v * 0.09); this.ring(e.x, 0.3 + v * 0.05); this.splash(e.era, e.x, 8 + v, 2 + v * 0.34); } else if (e.on === 'bus') { this.jolt = -0.12; } else if (e.era === 'now') this.leaves(e.x, g.bodies.now.y - 0.4, 8, 2, [0x7ed67a, 0x3fa65a], 1.2); if (v > 11) shake(0.16); break; }
      case 'bounce': this.canopies[e.i]?.hit(5.5); chin('now').hit(9); this.st.now.spark.add(e.x, g.bodies.now.y, 0.4, 2, 3, 1, 0.1, 0xffd34a, 0.6, 3); for (let i = 0; i < 10; i++) now.drop.add(e.x + (Math.random() - 0.5) * 2, g.bodies.now.y + 0.1, 0.3, (Math.random() - 0.5) * 5, 3 + Math.random() * 3, Math.random() * 2, 0.09, 0xcfe4ff, 0.9); break;
      case 'bump': shake(0.12); if (e.id === 'buffalo') { this.buffalo.userData.toss = 1; } break;
      case 'climb': this.leaves(e.x, g.bodies.now.y + 0.4, 3, 1, [0x7fdc5a], 0.8); break;
      case 'pick': this.ring(e.x, 0.7); for (let i = 0; i < 10; i++) this.st.then.spark.add(e.x, 1.4, 0.3, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, 1, 0.08, 0xffd34a, 0.7, 2.4); break;
      case 'mew': this.mew = 1; this.ring(e.x, 0.8); break;
      case 'nothing': this.ring(e.x, 0.25); break;
      case 'touch': if (e.wet) { this.ring(e.x, 1.05); this.ring(e.x, 0.5); for (let i = 0; i < 6; i++) this.st.then.spark.add(e.x + 0.4, 0.15, 0.3, (Math.random() - 0.5) * 1.6, 1 + Math.random() * 1.4, 0.6, 0.06, 0xffd34a, 0.8, 2.2); } break;
      case 'gone': case 'back': this.ring(e.x, 0.9); break;
      case 'hands': if (e.era === 'then') this.lapse = -1; this.pulseT = 9; break;
      case 'busgo': this.splash('now', e.x - 2, 30, 6); this.splash('now', e.x + 1.5, 40, 7); this.ring(e.x, 1.4); this.ring(e.x + 2, 1.1); break;
      case 'reveal': this.revealAge = 0; this.U.revealX.value = e.x; this.ring(e.x, 1.7); this.U.flashC.value.set(GOLD); this.U.flash.value = 0.55; break;
      case 'sail': shake(0.2); break;
      case 'shove': { const s = SHOVED[e.i]; shake(0.4); stop(3); this.burst(s.x, 10, 6, 1.4, [0xc8c4cc, 0xffc23d]); for (let i = 0; i < 16; i++) now.spark.add(s.x - 0.8, 0.5, -0.6, Math.random() * 7, 2 + Math.random() * 5, Math.random() * 2, 0.08, 0xffb030, 0.6, 3); break; }
      case 'dock': shake(0.35); this.ring(e.x, 1.6); this.ring(e.x + (Math.abs(e.x - g.boat.x) < 1 ? (e.x > 120 ? 3 : -3) : e.x > 340 ? 3 : -3), 1.3); break;
      case 'point': this.ring(L.stop, 1.1); break;
      case 'change': this.changed(e, g); break;
      case 'settle': if (e.id !== 'girl' && e.id !== 'bucket') this.ring(e.x, 0.8); break;
      case 'dive': break;
      case 'under': shake(0.45); this.U.flashC.value.set(e.to === 'then' ? GOLD : 0x7ad8ff); this.U.flash.value = 0.9; break;
      case 'surface': this.ring(e.x, 2); this.ring(e.x, 1.2); this.splash(e.to, e.x, 50, 8); shake(0.3); break;
      case 'sink': shake(0.3); this.ring(e.x, 2.2); this.ring(e.x, 1.3); this.splash('now', e.x, 60, 9, 0xd8a070); break;
      case 'toss': shake(0.25); this.ring(e.x, 1.8); this.splash('now', e.x, 60, 11, 0xe8b888); for (let i = 0; i < 20; i++) this.st.now.spark.add(e.x, 0.2, 0.2, (Math.random() - 0.5) * 5, 3 + Math.random() * 6, 1, 0.09, 0xffd34a, 1, 2.6); break;
      case 'finale': if (e.beat === 2) this.ring(this.grannyX, 1); break;
    }
  }
  /** the present answers: two seconds, each with its own weight */
  private changed(e: Extract<Ev, { type: 'change' }>, g: SameRainGame) {
    const paving = [0xc8c4cc, 0xa8a6b4, 0xe0dce0, 0x4f4a5c], t = this.trauma, big = (tr: number, fr: number, fl: number) => { this.trauma = Math.max(t, tr); this.freeze = this.calm ? 0 : fr; this.U.flashC.value.set(e.on ? GOLD : 0x9fb0ff); this.U.flash.value = this.calm ? fl * 0.3 : fl; };
    this.ring(e.x, 2.2); this.ring(e.x, 1.4); this.warm = e.on ? 1 : 0.3;
    switch (e.id) {
      case 'fig': case 'tree1': case 'sap': case 'tree4': case 'tree5': case 'palm': case 'sap2': case 'palm2': case 'palm3': if (e.id === 'fig' && !e.on && g.plants.fig.mound === L.fig) { big(0.8, 7, 0.7); this.lapse = 0; this.burst(L.fig, 50, 11, 3, [...paving, 0xc0a898]); this.leaves(L.fig, 7, 220, 8, [0x55b567, 0x3fa65a, 0xffe07a], 9); break; } big(e.on ? 0.85 : 0.5, e.on ? 7 : 4, e.on ? 0.95 : 0.35); this.burst(e.x, e.on ? 46 : 14, e.on ? 13 : 5, 2.4, [...paving, 0xa87850]); this.splash('now', e.x, 30, 9); if (e.on) this.lapse = 0; else this.leaves(e.x, 5, 60, 4, [0x7ed67a, 0x3fa65a]); break;
      case 'boat': big(0.8, 6, 0.8); this.burst(L.canal[0] + 1.5, 30, 11, 3, paving); for (let i = 0; i < 5; i++) this.splash('now', L.canal[0] - 1 + i * 1.8, 34, 12, 0x9fe8e0); if (e.on) this.lapse = 0; break;
      case 'stall': big(0.55, 5, 0.7); this.lapse = 0; this.leaves(e.x, 2.4, 90, 8, [0xff4f7a, 0xffc23d, 0x32c6d8, 0xfff3d2], 5); break;
      case 'mural': big(0.4, 4, 0.6); if (e.on) this.lapse = 0; break; case 'hens': big(0.3, 3, 0.4); break; case 'cat': big(0.2, 3, 0.4); break;
      case 'bucket': this.trauma = 0.25; this.freeze = this.calm ? 0 : 3; for (let i = 0; i < 90; i++) this.st.now.drop.add(e.x + 1, 0.8, 0.2, (Math.random() - 0.35) * 9, 1 + Math.random() * 5, Math.random() * 3, 0.1 + Math.random() * 0.1, 0x9fe0ff, 1); break;
      case 'cord': this.trauma = 0.5; this.freeze = this.calm ? 0 : 4; for (let i = 0; i < 260; i++) this.st.now.drop.add(L.dryB[0] + 1 + Math.random() * 19, 6.6 - Math.random() * 0.8, -0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2, -2 - Math.random() * 6, Math.random() * 1.4, 0.14 + Math.random() * 0.14, 0x9fe0ff, 2); break;
      case 'tap': this.trauma = 0.25; this.freeze = this.calm ? 0 : 3; for (let i = 0; i < 60; i++) this.st.now.drop.add(L.tap + 0.8, 1, 0, (Math.random() - 0.3) * 7, 1 + Math.random() * 4, Math.random() * 3, 0.1 + Math.random() * 0.08, 0x9fe0ff, 1); break;
      case 'wheel': this.trauma = 0.3; this.freeze = this.calm ? 0 : 3; this.splash('now', L.dipD[1], 40, 7); this.ring(L.dipD[1], 2); break;
      case 'drainB': case 'drainC': this.trauma = 0.3; this.freeze = this.calm ? 0 : 3; this.splash('now', e.x, 30, 6); break;
      case 'girl': this.warm = 0.6; for (let i = 0; i < 24; i++) { this.st.then.spark.add(L.stop, 2.4, 0.2, (Math.random() - 0.5) * 4, 1 + Math.random() * 3, 1, 0.09, 0xffd34a, 1.2, 2.4); this.st.now.spark.add(SEAT, 1.9, -1.4, (Math.random() - 0.5) * 3, 1 + Math.random() * 3, 1, 0.09, 0xff8a7a, 1.4, 2.4); } break;
    }
  }

  // ---------------------------------------------------------------- a frame
  private titleLead() { return 5.2 * this.cam.aspect * 0.56; }
  /** where a street point falls on the screen, 0..1 */
  screenX(x: number) { return 0.5 + (x - this.camX) / (2 * (HALF_H * this.dist) / DIST * this.cam.aspect); }
  /** how much of the street the picture has to hold now: half of it, in metres */
  private room(g: SameRainGame, x: number, dy: number) {
    let h = NEAR; for (const [a, b, k] of ROOM) h = Math.max(h, NEAR + (k - NEAR) * smooth(1 - Math.max(a - x, x - b, 0) / 5)); if (g.phase === 'finale' || g.phase === 'done') h = Math.max(h, 5.7); if (this.titled) h = 5.2;
    h = Math.max(h, dy + 3, this.peekK * 7 + 3.7); const a = g.act; if (a && a.t > HANDS && a.t < 100 && a.id !== 'girl') h = Math.max(h, a.id in g.plants ? g.plants[a.id as keyof typeof g.plants].h + 2.4 : a.id === 'cord' ? 7.2 : 5.6);
    if (g.stall.k > 0 && g.stall.k < 1) h = Math.max(h, 7.5); if (g.boat.v || g.punt.v) h = Math.max(h, g.punt.v ? 9.2 : 7); if (g.mural.k > 0 && g.mural.k < 1) h = Math.max(h, 8.4); return h;
  }
  update(g: SameRainGame, dt: number, alpha: number) {
    this.pace(dt); this.time += dt; const t = this.time, U = this.U, x = lerp(this.old.x, this.cur.x, alpha), yN = lerp(this.old.now, this.cur.now, alpha), yT = lerp(this.old.then, this.cur.then, alpha), bx = lerp(this.old.boat, this.cur.boat, alpha), top = this.st[g.top], bot = this.st[g.top === 'now' ? 'then' : 'now'], now = this.st.now, then = this.st.then;
    this.alpha = alpha; U.time.value = t; U.calm.value = this.calm ? 0.55 : 1;
    // camera: sideways only, and back when she is high; and once, over the river to what is waiting there
    const intro = g.phase === 'intro' && g.phaseT < INTRO.pan, dy = g.top === 'now' ? yN : yT, pk = g.peek; this.peekK += ((pk && pk.t > 16 && pk.t < PEEK - 58 ? 1 : 0) - this.peekK) * damp(pk ? 4.2 : 5, dt);
    if (intro) { const u = smooth((g.phaseT - 55) / (INTRO.pan - 70)); this.camX = lerp(L.stop - 1, g.x + 1.8, u * u * (3 - 2 * u)); } else { const lead = this.titled ? this.titleLead() : g.phase === 'finale' || g.phase === 'done' ? (L.stop - x) * 0.25 : g.face * 1.8 + (g.face > 0 ? 3.2 * smooth(1 - Math.max(L.holeEdge - 1 - x, x - L.holeEdge - 4, 0) / 4) : 0) + (g.boat.v ? g.boat.v * 1.6 : g.punt.v * 1.6), to = pk ? lerp(x + lead, pk.x, this.peekK) : x + lead; this.camX += (to - this.camX) * damp(pk ? 9 : Math.abs(x - this.camX) > 14 ? 9 : 4.2, dt); }
    const want = (DIST / HALF_H) * this.room(g, x, dy); this.dist += (want - this.dist) * damp(this.calm ? 1.2 : want > this.dist ? 3.6 : 1.5, dt);
    this.trauma = Math.max(0, this.trauma - dt * 0.75); const sh = this.calm ? 0 : this.trauma * this.trauma, sx = Math.sin(t * 61) * sh * 0.5 + Math.sin(t * 37) * sh * 0.3, sy = Math.sin(t * 53 + 2) * sh * 0.4;
    const half = (HALF_H * this.dist) / DIST, cx = this.camX + sx; U.camX.value = cx; U.half.value = half;
    const shift = (EYE / this.dist / Math.tan((FOV * PI) / 360)) * (this.h / 2) + sy * 9; this.cam.position.set(cx, EYE, this.dist); this.cam.setViewOffset(this.w, this.h, 0, shift, this.w, this.h); this.under.position.copy(this.cam.position); this.under.setViewOffset(this.w, this.h, 0, shift, this.w, this.h);
    for (const q of this.hang) { const on = Math.abs(q.m.position.x - cx) < 18; q.m.visible = on; if (!on) continue; const edge = EYE + ((half - EYE) * (this.dist - q.z)) / this.dist; q.m.position.y = edge - q.h * 0.72 + Math.max(0, half - 5.3) * 1.1 + Math.sin(t * 0.8 + q.s) * 0.03; q.m.rotation.z = Math.sin(t * 0.6 + q.s) * 0.012; }
    { const e = EDGES.map((q) => ({ q, d: Math.max(q[0] - cx, cx - q[1], 0) })).sort((a, b) => a.d - b.d); for (let i = 0; i < NE - 1; i++) this.edges[i].set(...(e[i].q as [number, number, number, number])); if (g.top === 'now' && !g.dive && g.bodies.now.state !== 'float') this.edges[NE - 1].set(x - 0.2, x + 0.16, yN + 1.84, 0.05); else this.edges[NE - 1].set(0, 0, 0, 0); }
    // light: the gold that comes up out of the water, and sixty years of sun going over while the present changes
    if (this.lapse >= 0) { this.lapse += dt / 1.75; if (this.lapse >= 1) this.lapse = -1; } const lk = this.lapse < 0 || this.calm ? 0 : Math.sin(this.lapse * PI), la = this.lapse < 0 ? 0 : this.lapse * PI * 4, sunny = lk * 0.62 * (0.55 + 0.45 * Math.cos(la)); U.lapse.value = sunny;
    now.light.lo.value.setRGB(0.3, 0.33, 0.62).lerp(tc.setRGB(1.2, 0.86, 0.56), sunny); now.light.hi.value.setRGB(0.17, 0.24, 0.55).lerp(tc.setRGB(1.15, 0.95, 0.7), sunny); now.light.fogC.value.setRGB(0.06, 0.11, 0.25).lerp(tc.setRGB(0.9, 0.62, 0.34), sunny); now.sun.color.set(0xb8c4ff).lerp(tc.set(0xffc070), lk); now.sun.intensity = 1.4 + lk * 1.8; now.sun.position.set(9 + (lk ? Math.sin(la) * 26 : 0), 14, 14);
    U.flashX.value = this.screenX(x); this.warm = Math.max(0, this.warm - dt * 0.42); const seen = Math.min(1, g.reveal); now.light.under.value.set(x, (0.34 * (0.35 + 0.65 * g.here) + this.warm * 1.1) * seen, 0.5, 0.42); then.light.under.value.set(x, g.top === 'then' ? 0.12 : 0.2, 0.6, 0.6); for (const s of [now, then]) { s.light.time.value = this.calm ? t * 0.35 : t; s.light.wet.value = s === now ? U.rain.value : U.rain65.value; s.light.pick(cx); const f = s.light.feet.value as T.Vector2, on = s === top && !g.dive && dy < 0.12 && g.wet(x) && (g.phase !== 'intro' || g.phaseT > INTRO.out); f.x = x; f.y += ((on ? 0.8 : 0) - f.y) * damp(on ? 3 : 9, dt); }
    now.sky.position.x = then.sky.position.x = cx;
    for (const s of [now, then]) { s.water.position.x = cx; s.water.visible = s === top; }
    // rings, glows, dry patches (none while the camera first comes down the street: that puzzle is for later), the shimmer
    for (const r of this.rings) r.y += dt; U.flash.value = Math.max(0, U.flash.value - dt * 1.7); if (this.revealAge >= 0) { this.revealAge += dt; U.reveal.value = Math.pow(this.revealAge, 1.35) * 13; if (this.revealAge > 4) { this.revealAge = -1; U.reveal.value = 400; } }
    U.meX.value = x; const near = g.hint(), busy = g.busy, all = g.things(), list = all.filter((q) => !q.undo && Math.abs(q.x - x) < 26 && (q.era === g.top || g.wet(q.x))).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)), first = g.plants.tree1.state === 'tin';
    // a new idea is lit; one they have had is only a faint ripple now and then, and which one to use is up to them
    this.glows.forEach((v, i) => { const q = list[i]; if (!q || g.dive || g.phase !== 'play') v.y = Math.max(0, v.y - dt * 4); else { const kd = g.kind(q), faint = g.known(q), k = (faint ? (kd === 'plant' ? 0.5 : 0.13) : q.main ? (first && q.id === 'tree1' ? 1.35 : 0.85) : 0.32) * (busy ? 0.25 : 1); v.x = q.x; v.y = lerp(v.y, k * (0.8 + 0.2 * Math.sin(t * 3)), damp(8, dt)); v.z = q.era === 'now' ? 1 : 0; v.w = kd === 'plant' || kd === 'pick' || kd === 'pull' ? 0 : 1; } });
    if (t > this.seen && g.phase === 'play' && !g.dive) { this.seen = t + 1.5; const f = list.filter((q) => g.known(q) && Math.abs(q.x - x) < 12); if (f.length) this.ring(f[Math.floor(t / 1.5) % f.length].x, 0.34); if (first && Math.abs(L.tree1 - x) < 14) { this.ring(L.tree1, 0.6); for (let i = 0; i < 5; i++) this.st.then.spark.add(L.tree1 + 2.15 + (Math.random() - 0.5) * 0.7, 0.8 + Math.random(), 0, (Math.random() - 0.5) * 0.7, 0.8 + Math.random() * 1.4, 0.2, 0.07, 0xffe07a, 1.5, 2.6); } }
    // only three patches at once: the nearest
    Object.values(g.zones).map((z) => ({ z, d: Math.max(z.x0 - cx, cx - z.x1) })).sort((a, b) => a.d - b.d).slice(0, 3).forEach(({ z }, i) => { this.dry.zones[i].set(intro ? -900 : z.x0, intro ? -901 : z.x1, 0, 0); this.dry.src[i].set(z.src, z.wet ? (z.k >= 1 ? 90 : z.k > 0 ? SameRainGame.front(z.k) * (1 + z.k * 0.6) : -3) : z.k > 0 ? SameRainGame.front(1 - z.k) * (1.6 - z.k * 0.6) : 90, z.wet ? 1 : 0, z.k > 0 && z.k < 1 ? 1 : 0); });
    const cue = g.cue(), at = all.find((q) => q.x === cue.x), told = g.lost > 2400 || (cue.key === 'act' ? !at || !g.known(at) : cue.key === 'right'); if (g.phase === 'play' && !busy && told && Math.abs(cue.x - x) > 1.5) { this.pulseT += dt; const every = g.idle > 150 ? 1.7 : 3.2, u = this.pulseT, dir = Math.sign(cue.x - x), d = u * 15; if (u > every) this.pulseT = 0; const reach = Math.min(15, Math.abs(cue.x - x)); U.pulse.value.set(x + dir * (0.8 + d), d < reach ? (1 - d / reach) * 0.4 + 0.6 : 0, 0); } else { U.pulse.value.y = 0; this.pulseT = Math.min(this.pulseT, 1.2); }
    U.line.value = g.dive ? Math.max(0, 1 - Math.abs(g.dive.t - 30) / 26) * 2.2 : g.act && g.act.t < HANDS && g.act.era === 'then' ? (g.act.t / HANDS) * 0.7 : Math.max(0, U.line.value - dt * 3); if (g.act && g.act.t < HANDS && g.act.t > 4 && g.act.t % 4 === 0 && g.act.era === 'then' && !g.act.pick) this.ring(x, 0.18 + (g.act.t / HANDS) * 0.35);
    if (g.phase === 'play' && !busy && g.bodies[g.top].ground && g.top === 'now' && Math.floor(t / 1.35) !== Math.floor((t - dt) / 1.35)) this.ring(x, 0.42);
    this.people(g, x, yN, yT, dt, t); this.nowThings(g, bx, dt, t, x); this.thenThings(g, bx, dt, t); this.keys(g, x, yN, near, told ? cue : null, t); this.weather(g, dt);
    for (const s of [now, then]) { s.chunk.update(dt, t); s.leaf.update(dt, t); s.drop.update(dt, t); s.spark.update(dt, t); }
    this.draw(g, top, bot, dt, t);
  }
  private people(g: SameRainGame, x: number, yN: number, yT: number, dt: number, t: number) {
    const out = g.phase === 'intro' && g.phaseT < INTRO.pan + 14, carry = g.carrying()?.id ?? null;
    for (const era of ['now', 'then'] as const) for (const who of ['dora', 'enzo'] as const) {
      const c = this.st[era].chins[who], here = g.whoIn(era) === who; c.root.visible = here && !(out && who === 'dora') && !(era === 'then' && g.here <= 0.02 && g.top === 'now'); if (!here) continue;
      const b = g.bodies[era], act = g.act && (g.act.era === era || (era === 'then' && g.act.pick)) ? g.act : null; let y = era === 'now' ? yN : yT; let z = 0;
      if (g.dive) { const u = Math.min(1, g.dive.t / 34); y = g.dive.t < UNDER_T ? 2.1 * Math.sin(Math.min(1, u * 1.18) * PI) - (u > 0.85 ? (u - 0.85) * 9 : 0) : 0; const back = g.dive.len - g.dive.t; if (g.dive.t >= g.dive.len - (DIVE_T - UNDER_T)) y = back > 22 ? -2.4 : Math.sin((1 - back / 22) * PI) * 1.2 - 0.1; }
      if (who === 'dora') c.hasUmb = !g.gift.on && !(g.act?.id === 'girl' && g.act.t > 22); c.update(b, g, x, g.face, dt, t, act ? act.id : null, act ? act.t : 0, era === 'then' && who === 'enzo' ? carry : null, era);
      if (g.phase === 'intro' && who === 'dora') { const u = smooth((g.phaseT - INTRO.pan - 14) / 22); z = -1.6 * (1 - u); y += Math.sin(u * PI) * 0.9 + 0.35 * (1 - u); }
      c.root.position.set(x, y, z);
    }
  }
  private nowThings(g: SameRainGame, bx: number, dt: number, t: number, x: number) {
    const sc = this.st.now, cam = this.camX, D = this.dyn; for (const tr of this.trees) { const p = g.plants[tr.p.id]; const was = tr.p.k; Object.assign(tr.p, p); tr.update(cam, t); if (p.state === 'planted' && p.k > 0.4 && was <= 0.4) this.leaves(p.mound + 2, p.h - 1, 110, 9, p.palm ? [0x7cc84a, 0xffd34a] : [0x7ed67a, 0x3fa65a, 0xffe07a, 0xff9ac0], 6); if (p.k > 0.1 && p.k < 0.5 && Math.random() < 0.7 && p.state === 'planted') this.burst(p.mound, 2, 7, 1.7, [0xc8c4cc, 0xa87850], 0.22); if (p.k >= 1 && Math.abs(p.mound - cam) < 14 && Math.random() < 0.02) this.leaves(p.mound + 2, p.h + 1, 1, 0.6, [0x6ea84a, 0xd8c04a], 7); }
    { const f = g.plants.fig, k = g.old(f) ? f.k : 0; this.fig.update(k, cam, t); if (k > 0 && k < 1) { if (Math.random() < 0.8) this.leaves(L.fig, 8 * k + 0.5, 4, 5, [0x55b567, 0x8a9a3a, 0xffd34a], 9); if (Math.random() < 0.5) sc.spark.add(L.fig + (Math.random() - 0.5) * 12 * k, 1 + Math.random() * 8 * k, 0.2, 0, 1.5, 0.4, 0.08, 0xffd34a, 1, 2.4); }
      const gk = f.mound === L.holeMid ? f.k : 0, go = smooth((gk - 0.6) / 0.35), w = (L.gangway[1] - L.gangway[0]) / 2, gy = Math.max(0, f.h * surge(gk) - 0.24); this.gangway.position.set(lerp(L.gangway[0] + w, L.bridge - w, go), gy - 0.36, -0.22); this.gangway.rotation.z = gk > 0.1 && gk < 1 ? Math.sin(gk * 26) * 0.07 * (1 - gk) : 0; if (go > 0.05 && go < 0.95 && f.state === 'planted') for (let i = 0; i < 2; i++) sc.spark.add(this.gangway.position.x + w * 0.4, gy, 0.2, 3 + Math.random() * 4, 1 + Math.random() * 3, 1, 0.08, 0xffb030, 0.5, 3);
      if (g.tap.on && g.tap.k < 1 && Math.abs(L.tap - cam) < 20) for (let i = 0; i < 3; i++) sc.drop.add(L.tap + 0.8, 1.05, -0.3, Math.random() * 1.6, -0.5, Math.random() * 1.2, 0.11, 0x9fe0ff, 0.6); }
    CANOPIES.forEach((_, i) => this.canopies[i].update(Math.min(1, Math.max(0, (g.stall.k - 0.25 - i * 0.05) * 3)), Math.min(dt, 0.033)));
    this.arches.forEach((a, i) => { const k = pop((g.stall.k - 0.22 - Math.abs(i - 1) * 0.07) * 2.6), on = Math.max(0, Math.min(1, (g.stall.k - 0.45 - Math.abs(i - 1) * 0.07) * 6)); const u = a.m.userData.under as T.Mesh; a.m.visible = u.visible = g.stall.k > 0.2 && Math.abs(a.x - cam) < 34; a.m.scale.y = Math.max(0.001, k); u.scale.y = -a.m.scale.y; a.on.value = on * (0.5 + 0.16 * Math.sin(t * 4 - i)); D.set(i, a.x, 6.1, -4.3, 6.5, [0xffc23d, 0x5affa0, 0xff6aa0][i % 3], a.m.visible ? on * (0.075 + 0.02 * Math.sin(t * 5 - i * 2)) : 0); }); this.archLamps.forEach((l, i) => { l.k = Math.max(0, Math.min(1, (g.stall.k - 0.5) * 4)) * (0.6 + 0.08 * Math.sin(t * 3 + i * 2)); });
    // the wreck: out of the canal, then wherever the boat goes
    const wk = g.wreck.k, up = wk <= 0 ? -6 : surfaced(wk) - 1.56, v = g.boat.v; this.wreck.visible = wk > 0; this.wreck.position.set(bx + 0.1, up + (v ? Math.sin(t * 17) * 0.05 : 0), -0.2); this.wreck.rotation.z = (1 - (surfaced(wk) + 2.9) / 4.4) * 0.35 + (wk < 1 ? Math.sin(wk * 16) * 0.05 * (1 - wk) : 0) + (v ? Math.sin(t * 9) * 0.014 - v * 0.02 : 0);
    if (wk > 0.05 && wk < 0.75 && Math.random() < 0.85) for (let i = 0; i < 4; i++) sc.drop.add(bx + (Math.random() - 0.5) * 8, up + 1.6 + Math.random(), 0.3, (Math.random() - 0.5) * 3, 1 + Math.random() * 3, 1, 0.12, 0x9fe8e0, 1.1);
    if (v && g.wreck.on) { const nose = bx + v * 4.6; for (let i = 0; i < 3; i++) sc.drop.add(nose, 0.4, Math.random() * 0.9 - 0.2, v * (2 + Math.random() * 6), 3 + Math.random() * 6, (Math.random() - 0.2) * 4, 0.09 + Math.random() * 0.12, 0xbfe8ff, 1); if (nose > PLOUGH[0] && Math.random() < 0.6) this.burst(nose, 2, 7, 1, [0xc8c4cc, 0xa8a6b4, 0xe0dce0], 0.3); this.trauma = Math.max(this.trauma, 0.24); if (Math.random() < 0.3) this.ring(bx + v * 3.6, 0.7); }
    if (Math.abs(cam - 129) < 40) { const F = g.boat.front - 1.2 - BOAT_HALF, seen = g.wreck.on; this.slabP.forEach((s, i) => { const d = s.x - bx, a = Math.abs(d), passed = seen && s.x < F + 3.9; let y = -0.08, rz = passed ? (s.r - 0.5) * 0.22 : 0, rx = passed ? (rnd(i) - 0.5) * 0.16 : 0; if (seen && wk > 0.5) { if (a < 5.1) { y = -0.75; } else if (a < 6.6) { const w = 1 - (a - 5.1) / 1.5; y += w * 0.22; rz += -Math.sign(d) * w * 0.2; rx += (s.r - 0.5) * w * 0.2; } } o3.position.set(s.x, y, s.z); o3.rotation.set(rx, 0, rz); o3.scale.setScalar(1); o3.updateMatrix(); this.slabs.setMatrixAt(i, o3.matrix); }); this.slabs.instanceMatrix.needsUpdate = true; } this.slabs.visible = Math.abs(cam - 129) < 40;
    { const px = lerp(this.old.punt, this.cur.punt, this.alpha), v = g.punt.v; this.hull.visible = Math.abs(px - cam) < 34; this.hull.position.set(px + 0.25, PUNT_DECK - 1.09 + (v ? Math.sin(t * 13) * 0.03 : Math.sin(t * 1.3) * 0.015), -0.2); this.hull.rotation.z = Math.sin(t * 1.1) * 0.006 - v * 0.012; if (v) { for (let i = 0; i < 2; i++) sc.drop.add(px + v * 5, 0.2, 0.2 + Math.random() * 0.5, v * (1 + Math.random() * 4), 2 + Math.random() * 3, Math.random(), 0.09 + Math.random() * 0.08, 0xbfe8ff, 0.9); if (Math.random() < 0.25) this.ring(px + v * 4.4, 0.6); } }
    this.lumps.forEach((m, i) => { const bow = i < 2 ? 1 : -1, at = bx + bow * (i % 2 ? 4.7 : 5.5), k = g.wreck.on && wk > 0.5 && at > PLOUGH[0] + 0.4 && at < PLOUGH[1] - 0.2 ? Math.min(1, (wk - 0.5) * 4) : 0; m.visible = k > 0; m.position.set(at, -0.14 + (v ? Math.abs(Math.sin(t * 13 + i * 2)) * 0.16 : 0), m.position.z); m.rotation.z = v ? Math.sin(t * 11 + i) * 0.06 : 0; m.scale.setScalar(Math.max(0.001, pop(k))); });
    this.wheels.forEach((w, i) => { const act = g.act?.id === 'wheel' && Math.abs(L.wheels[i] - x) < 1.8 ? g.act.t / 60 : 0; w.rotation.z = -Math.min(1, act) * 7 * (g.wheel.on ? 1 : -1); });
    if (g.wheel.k > 0 && g.wheel.k < 1 && Math.abs(cam - L.dipD[1]) < 26) for (let i = 0; i < 4; i++) { const to = g.wheel.on ? 1 : -1; sc.drop.add(L.dipD[1] + (Math.random() - 0.5) * 3, 0.15, 0.1 + Math.random() * 0.4, to * (3 + Math.random() * 8), 1 + Math.random() * 2, 0.4, 0.1, 0x9fe0ff, 0.7); }
    this.cars.forEach((c, i) => { const to = g.shoved[i], d = to - this.carX[i]; this.carX[i] += d * damp(24, dt); c.position.x = this.carX[i]; const m = Math.min(1, Math.abs(d) * 1.4); c.rotation.z = (i === 1 ? 0 : -m * 0.2) + Math.sin(t * 25 + i * 2) * (i === 1 ? 0.015 : 0.06) * m; c.position.y = m * (i === 1 ? 0.06 : 0.25); });
    { const up = Math.abs(this.carX[1] - SHOVED[1].x) > 0.3; this.taxi[0].visible = !up; this.taxi[1].visible = up; for (const { m, x: at } of this.cutaway) m.position.x = at - sc.water.position.x; for (const { m, x: at } of this.strewn) m.visible = g.phase !== 'intro' && !g.wet(at) && Math.abs(at - cam) < 22; }
    // the hoarding's lamp, and headlamps on the bus
    D.set(12, (L.hoarding[0] + L.hoarding[1]) / 2, L.hoarding[2] + 0.2, 0, 1.7, 0xff9a20, t % 1.4 < 0.7 ? 1.2 : 0.2);
    this.uMural.value = g.mural.k; if (g.mural.on && g.mural.k < 0.9 && Math.random() < 0.6) sc.spark.add(26 + Math.random() * 13, 1 + g.mural.k * 10, -11, (Math.random() - 0.5) * 5, 3, 2, 0.22, [0xff6a4a, 0xffd34a, 0x2fa8a0][Math.floor(Math.random() * 3)], 1, 1.4);
    const hk = g.hens.k; for (const f of this.fowl) { const i = f.i, run = hk * 26 - i * 1.3, on = hk > 0 && run >= 0, walk = hk >= 1 ? Math.sin(t * 0.35 + i * 1.7) * 1.4 : 0, peck = !!f.b && hk >= 1 && Math.sin(t * 1.7 + i * 2.3) > 0.3; f.a.visible = on && !peck; if (f.b) f.b.visible = on && peck; const m = peck ? f.b! : f.a; m.position.set(L.hens - 13 + run + walk, hk < 1 ? Math.abs(Math.sin(run * 2.6 + i)) * f.hop : Math.abs(Math.sin(t * 6 + i)) * 0.02, m.position.z); m.scale.x = hk >= 1 && Math.cos(t * 0.35 + i * 1.7) < 0 ? -1 : 1; m.rotation.z = peck ? Math.sin(t * 9 + i) * 0.05 : hk < 1 ? Math.sin(run * 5 + i) * 0.08 : 0; }
    const ck = g.cat.k; this.cats.forEach((c, i) => { const k = pop((ck - i * 0.05) * 2.6); c.visible = k > 0.01; c.scale.set(k, k * (1 + Math.sin(t * 2 + i) * 0.015), 1); });
    { const b = g.bucket, act = g.act?.id === 'bucket' ? g.act.t : -1, tip = b.on ? 1 : act > 13 ? 0.35 : 0; this.bucket[0].visible = !b.on; this.bucket[1].visible = b.on; this.bucket[0].rotation.z = -tip * 0.9; this.bucket[0].position.x = L.bucket + 1 + tip * 0.3; this.bucket[1].rotation.z = b.on ? (1 - pop(Math.min(1, b.k * 4))) * 0.7 : 0; }
    { const a = this.awning, c = g.cord, sag = c.on ? Math.max(0, 1 - c.k * 5) : 1, pos = a.belly.geometry.attributes.position as T.BufferAttribute; if (Math.abs(cam - 234) < 32) { const wd = L.dryB[1] - L.dryB[0], hole = g.plants.tree4.k; for (let i = 0; i < pos.count; i++) { const u = (i % 41) / 40, q = Math.floor(i / 41) / 8, bays = Math.abs(Math.sin(u * PI * 4)), hx = (u - 0.5) * wd + L.dryB[0] + wd / 2 - L.mound4 - 1, lift = hole > 0.3 ? Math.max(0, 1 - Math.abs(hx) / 5) * 4.4 * pop((hole - 0.3) * 2) : 0; pos.setY(i, -bays * Math.sin(q * PI) * (1.5 * sag + 0.16) + Math.sin(t * 2 + u * 20) * 0.04 * (1 - sag) + lift); } pos.needsUpdate = true; }
      a.cord.position.y = 2.05 + (g.act?.id === 'cord' && g.act.t > 10 && g.act.t < 40 ? -0.55 : 0) + Math.sin(t * 1.7) * 0.03; a.cord.rotation.z = Math.sin(t * 1.3) * 0.05; if (c.on && Math.random() < 0.3 && Math.abs(cam - 234) < 25) sc.drop.add(L.dryB[0] + Math.random() * 20, 6.4, 0, 0, -1, 0, 0.1, 0x9fe0ff, 2); }
    for (const d of this.drains) { const on = g[d.id].on, k = g[d.id].k, z = g.zones[d.id === 'drainB' ? 'B' : 'C'], here = d.id === 'drainC' || g.cord.on; d.open.visible = here && k > 0.3; d.shut.visible = here && !d.open.visible; d.open.scale.y = 0.6 + 0.4 * pop((k - 0.3) / 0.7); if (on && z.k > 0 && z.k < 1) for (let i = 0; i < 3; i++) { const s = Math.random() < 0.5 ? -1 : 1; sc.drop.add(L[d.id] + s * (1 + Math.random() * 6), 0.1, 0.2, -s * 7, 1.5, -1, 0.1, 0x9fe0ff, 0.6); } }
    if (g.phase === 'intro' && g.phaseT > INTRO.go) this.busX -= dt * Math.min(30, (g.phaseT - INTRO.go) * 0.42); else if (g.phase !== 'intro') this.busX = -60; this.bus.visible = this.busX > -40; this.bus.position.set(this.busX, Math.sin(t * 24) * 0.012, -2.9); { const k = smooth(Math.max(0, Math.min(1, (g.phaseT - INTRO.pan - 44) / 16))), o = g.phaseT < INTRO.pan ? 1 - smooth(Math.max(0, Math.min(1, (g.phaseT - INTRO.pan + 26) / 18))) : k; for (const m of this.doors) m.scale.x = 0.12 + 0.88 * o; } D.set(13, this.busX - 5.7, 0.95, -2.7, 2.6, 0xfff0d0, this.bus.visible ? 1.4 : 0);
    // the old woman
    const f = g.phase === 'finale' ? g.phaseT : g.phase === 'done' ? 9999 : -1, side = this.grannyX >= x - 0.01 ? 1 : -1, goal = f > 130 ? x + side * 1.55 : SEAT, gap = goal - this.grannyX; if (f > 130) this.grannyX += Math.max(-1.7 * dt, Math.min(1.7 * dt, gap)); let walking = f > 130 && Math.abs(gap) > 0.05, gx = f >= 0 ? this.grannyX : SEAT, zz = f > 60 ? lerp(-1.9, -0.05, smooth((f - 60) / 90)) : -1.9, stood = f > 62, face = x < gx ? -1 : 1; const got = g.gift.on && f < 0 && g.gift.k > 0.22 && g.gift.k < 0.97;
    // she has been about all evening: under the shops by the river, looking at the water; then on ahead, going to her stop
    if (f < 0 && g.phase === 'play' && !this.titled && g.top === 'now') { if (cam > 52 && cam < 142) { gx = 104.3; zz = -4.6; stood = true; } else if (cam >= 142) { // she keeps ahead of them, all the way to the bench
      if (cam > L.wallC[0] - 8 && this.grannyWalk < 0) this.grannyWalk = cam > L.cat + 6 ? SEAT : SEAT - 9; if (this.grannyWalk > 0) { const off = this.grannyWalk > SEAT - 9 || x > L.wallC[1] + 1.4; if (off) this.grannyWalk = Math.min(SEAT, this.grannyWalk + dt * 3.4); gx = this.grannyWalk; const left = SEAT - gx; zz = lerp(-1.9, -5.2, smooth(left / 6)); if (left > 0.01) { stood = true; walking = off; face = 1; } } } }
    const step = Math.floor(t * 3.4) % 4, frame = walking ? ['step0', 'step1', 'step2', 'step1'][step] : f > 340 ? (f > 420 ? 'near' : 'over') : f > 236 ? 'over' : stood ? 'step1' : f > 36 ? 'rise' : g.granny.point > 0 ? 'point' : 'sit', high = frame === 'sit' || frame === 'point';
    this.granny.root.position.set(gx + (high ? 0 : 0), (high ? 0.02 : 0) + (walking ? Math.abs(Math.sin(t * 5.3)) * 0.04 : 0), zz); this.granny.update(frame, face, f > 246 ? 1 : 0, dt, t); if (got) this.warm = Math.max(this.warm, 0.25);
  }
  private thenThings(g: SameRainGame, bx: number, dt: number, t: number) {
    const cam = this.camX; for (const m of this.mounds) m.m.visible = Math.abs(m.x - cam) < 34;
    for (const s of this.tins) { const p = g.plants[s.p as keyof typeof g.plants], put = p.state === 'planted', act = g.act?.id === p.id && g.act.t < HANDS && !g.act.pick; s.g.g.visible = p.state !== 'carried' || (act && g.act!.kind === 'plant'); const x0 = p.tin === p.mound ? p.tin + 2.15 : p.tin, held = p.state === 'carried' && act; s.g.g.position.x = put ? (g.old(p) ? L.fig - 0.75 : p.mound) : held ? p.mound + 0.45 : act && p.tin === p.mound ? lerp(x0, p.mound, smooth(g.act!.t / HANDS)) : x0; s.g.g.position.y = put ? (g.old(p) ? -0.62 : -0.42) : held ? 0.35 - 0.7 * smooth(g.act!.t / HANDS) : act ? Math.sin((g.act!.t / HANDS) * PI) * 0.5 : Math.max(0, Math.sin(t * 3)) * 0.05; s.g.g.rotation.z = Math.sin(t * 2.2 + p.mound) * 0.03; }
    { const act = g.act?.kind === 'plant' && g.act.t < HANDS && g.carrying(); if (act) this.st.then.chins[g.whoIn('then')].tin.g.visible = false; }
    const free = g.boat.free; this.boat.position.set(bx, -0.4 + Math.sin(t * 1.6) * 0.05, free ? 0.02 : -0.4); this.boat.rotation.z = Math.sin(t * 1.4) * 0.016 - g.boat.v * 0.03; if (g.boat.v && Math.random() < 0.5) this.st.then.drop.add(bx + g.boat.v * 3.3, 0.1, 0.3, g.boat.v * 2, 2 + Math.random() * 2, 1, 0.12, 0xfff3cf, 0.8);
    { const px = lerp(this.old.punt, this.cur.punt, this.alpha); this.punt.position.set(px + 0.1, -0.37 + Math.sin(t * 1.6) * 0.03, 0.02); this.punt.rotation.z = Math.sin(t * 1.3) * 0.012 - g.punt.v * 0.02; if (g.punt.v && Math.random() < 0.5) this.st.then.drop.add(px + g.punt.v * 3.5, 0.1, 0.3, g.punt.v * 2, 2 + Math.random() * 2, 1, 0.12, 0xfff3cf, 0.8); }
    this.board.userData.k.value = (g.mural.on ? smooth(g.mural.k * 4 + 0.45) : g.act?.id === 'mural' ? (g.act.t / HANDS) * 0.45 : g.mural.k) * 1.4;
    { const u = g.hens.on ? Math.min(1, g.hens.k * 3) : 0; this.hen.position.set(L.hens - u * 1.9, Math.abs(Math.sin(t * (u > 0 && u < 1 ? 14 : 1.4))) * (u > 0 && u < 1 ? 0.25 : 0.03), u > 0 ? 0.01 : -0.79); this.hen.scale.x = u > 0 ? -1 : 1; this.hen.visible = u > 0; }
    { const u = g.stall.on ? pop(Math.min(1, g.stall.k * 3)) : g.act?.id === 'stall' && g.act.on ? Math.max(0, (g.act.t - 12) / 30) : 0; this.stall.roll.visible = u < 0.3; this.stall.cloth.visible = u > 0.02; this.stall.cloth.scale.set(1, Math.max(0.001, u), 1); this.stall.cloth.position.y = 2.75 - 0.95 * u; }
    { const b = this.buffalo, ud = b.userData; ud.toss = Math.max(0, (ud.toss ?? 0) - dt * 1.3); b.rotation.z = -Math.sin(ud.toss * PI * 3) * 0.05 * ud.toss; b.scale.set(1 + Math.sin(ud.toss * PI * 3) * 0.03 * ud.toss, 1 + Math.sin(t * 1.5) * 0.008, 1); }
    this.kittens.forEach((m, i) => { m.visible = (g.cat.on ? 1 : 0) === i; if (i === 0) { m.scale.setScalar(1 + this.mew * 0.16); this.mew = Math.max(0, this.mew - dt * 2.4); } m.rotation.z = Math.sin(t * (i ? 5 : 0.9)) * 0.02; m.position.y = 0.7 + (g.cat.on && g.cat.k < 1 ? Math.abs(Math.sin(t * 9)) * 0.12 : 0); });
    // the girl, on her round with the tray: she watches Enzo paint, waves from the bank, shelters by his stall, and is at the
    // stop when the rain comes with nothing over her head. She stands nearer to us than the pair, so nobody hides her.
    const gv = g.gift.on, giving = g.act?.id === 'girl' ? g.act.t : -1, spot = cam < 60 ? 0 : cam < 155 ? 1 : cam < 222 ? 2 : 3, xs = [34.9, 139.1, 172, this.girlX], near = Math.abs(cam - xs[spot]) < 40, gx = xs[spot], glad = (spot === 0 && g.mural.k > 0.15 && g.mural.on) || (spot === 1 && g.boat.v !== 0) || (spot === 2 && g.stall.k > 0.3 && g.stall.k < 1); this.girl.root.visible = near && !(g.phase === 'finale' || g.phase === 'done' ? false : false);
    if (giving >= 0) this.girlX += (L.girl - this.girlX) * damp(5, dt); else if (!gv) this.girlX = L.girl;
    const fr = spot < 3 ? (glad ? 'wave' : 'tray0') : !gv && giving < 0 ? 'wet' : giving >= 0 && giving < 84 ? (giving < 30 ? 'wet' : 'take') : gv && g.gift.k > 0.5 && g.gift.k < 0.8 ? 'joy' : 'shade';
    this.girl.update(fr, this.cur.x < gx ? -1 : 1, fr === 'shade' ? 1 : 0, dt, t); this.girl.root.position.set(gx, fr === 'joy' ? Math.abs(Math.sin(t * 7)) * 0.35 : glad ? Math.abs(Math.sin(t * 7)) * 0.1 : 0, spot === 3 ? 0.015 : 0.02);
    // the umbrella goes from her paws to the girl's hand: one umbrella, all the way through the game
    { const on = (giving > 22 && giving < 84) || fr === 'joy', c = this.st.then.chins.dora, u = smooth((giving - 46) / 34), px = this.cur.x + 0.79 * g.face; this.gift.g.visible = on; if (on) { const tx = gx + (this.cur.x < gx ? -0.33 : 0.33); this.gift.set(1); this.gift.g.position.set(fr === 'joy' ? gx - 0.2 : lerp(px, tx, u), fr === 'joy' ? 1.95 + this.girl.root.position.y : lerp(1.18, 1.62, u) + Math.sin(u * PI) * 0.35, 0.018); this.gift.g.rotation.z = Math.sin(t * 2) * 0.03; } void c; }
  }
  /** one key cap at a time, by whoever would do it: over Dora, under Enzo; down is at her feet, clear of her face; never past the edge of the picture */
  private keys(g: SameRainGame, x: number, yN: number, near: ReturnType<SameRainGame['hint']>, cue: ReturnType<SameRainGame['cue']> | null, t: number) {
    const s = this.st[g.top], other = this.st[g.top === 'now' ? 'then' : 'now']; for (const c of [...Object.values(other.caps), ...Object.values(s.caps)]) c.visible = false; if (g.phase !== 'play' || g.busy || this.titled) return;
    const bob = Math.sin(t * 5) * 0.08, k = this.dist / DIST, lim = ((HALF_H * (this.dist - 1)) / DIST) * 0.93 - 0.62 * k, show = (n: string, px: number, py: number, sz = 1.05) => { const c = s.caps[n]; c.visible = true; c.position.set(px, Math.max(-lim, Math.min(lim, py)), 1); c.scale.setScalar(sz * k * (1 + Math.max(0, Math.sin(t * 5)) * 0.06)); }, dy = g.dora.y;
    if (near) { const kd = g.kind(near), n = kd + ((near.id.startsWith('palm')) && (kd === 'plant' || kd === 'pick' || kd === 'pull') ? 'Nut' : ''); if (near.era === g.top) show(n, x, dy + 2.6 * Math.max(1, k * 0.9) + bob, 1.15); else show(n, x, -2.75 * Math.max(1, k * 0.9) - bob, 1.15); return; }
    const w = g.want(); if (w.length) { const d = w[0].tin > x ? 'right' : 'left'; show(`${d}Want${w.length > 1 ? 'Both' : w[0].id.startsWith('palm') ? 'Nut' : ''}`, x, g.top === 'then' ? dy + 2.6 * Math.max(1, k * 0.9) + bob : -2.75 * Math.max(1, k * 0.9) - bob, 1.15); return; }
    const a = g.arrow(); if (a === 'right') { show(a, x + 1.9 * Math.max(0.9, k), dy + 1 + bob * 0.4); return; } if (a === 'down') { show(a, x + 1.7 * Math.max(0.9, k) * (g.face > 0 ? 1 : -1), dy + 0.35 - Math.abs(bob) * 1.5); return; } if (a) { show(a, x, dy + 2.65 * Math.max(1, k * 0.85) + bob); return; }
    if (g.maxX < 6.5 || (cue && g.idle > 420 && Math.abs(cue.x - x) > 1.7)) { const d = (cue?.x ?? x + 1) > x ? 'right' : 'left'; show(d, x + (d === 'right' ? 1.7 : -1.7), dy + 1 + bob * 0.4, 0.95); }
  }
  /** it rains hard while she misses the bus, then eases; in 1965 it has not begun, until the very end, when it is the same rain */
  private weather(g: SameRainGame, dt: number) {
    const end = g.phase === 'finale' || g.phase === 'done', late = end ? 1 : g.phase === 'intro' ? (g.phaseT < 235 ? 1 : 0) : g.maxX > L.deep[0] - 5 ? 0.55 : 0, tonight = Math.max(late, 0.72), U = this.U; this.rainK += (late - this.rainK) * damp(1.4, dt); U.rain65.value = this.rainK; U.rain.value += (tonight - (U.rain.value as number)) * damp(1.4, dt);
    this.st.then.rain.visible = this.st.then.splat.visible = this.rainK > 0.02;
  }
  private draw(g: SameRainGame, top: Street, bot: Street, dt: number, t: number) {
    const U = this.U, d = g.dive; let flip = 1, years = false;
    if (d) {
      const shut = (u: number) => Math.cos((Math.min(1, Math.max(0, u)) * PI) / 2), k = (a: number, n: number) => (d.t - a) / n;
      if (d.t < UNDER_T) flip = d.t < 30 ? 1 : shut(k(30, UNDER_T - 30)); else if (d.years) { const end = d.len - (DIVE_T - UNDER_T), a = shut(1 - k(UNDER_T, 20)), b = d.t < end ? shut(k(end - 18, 18)) : shut(1 - k(end, 26)); years = d.t < end; flip = Math.min(a, b); } else flip = shut(1 - k(UNDER_T, 28));
    }
    U.flip.value = this.calm && d ? (flip > 0.5 ? 1 : 0.002) : flip;
    let main: T.Scene = top.scene, cam: T.PerspectiveCamera = this.cam;
    if (years && d) {
      const yt = (d.t - UNDER_T) / YEAR_T, i = Math.min(YEARS.length - 1, Math.floor(yt)), f = yt - i, n = Math.min(YEARS.length - 1, i + 1), go = i === n ? 0 : smooth((f * YEAR_T - 62) / 34); this.yearCam.position.set(0, 2.1, 11.5); this.yearCam.setViewOffset(this.w, this.h, 0, 0, this.w, this.h);
      const Y = ART.years, set = (v: T.Vector4, q: number) => { const [rx, ry, rw, rh] = Y.r[`y${q}`]; v.set((rx + 1) / Y.w, 1 - (ry + rh - 1) / Y.h, (rw - 2) / Y.w, (rh - 2) / Y.h); }; set(this.Y.a.value as T.Vector4, i); set(this.Y.b.value as T.Vector4, n); this.Y.r.value = go * 1.25;
      // she stays where she is; the years change on her as the ring passes
      const turn = smooth((go - 0.02) / 0.3); { const li = this.yearP.light; li.time.value = t; tc.setRGB(...YEAR_LIGHT[i]); li.lo.value.copy(tc).lerp(tc.setRGB(...YEAR_LIGHT[n]), go); li.hi.value.copy(li.lo.value); } this.yearHer.forEach((s, q) => { const k = q === i ? 1 : q === n && n !== i ? turn : 0, fade = q === i && n !== i ? 1 - smooth((turn - 0.55) / 0.45) : k, w = this.yearWet[q]; s.root.visible = w.root.visible = k > 0.01; s.fade = w.fade = fade; s.root.position.z = q === n ? 0.02 : 0; s.root.scale.set(1, 1 + Math.sin(t * 1.8) * 0.005, 1); this.yearNo[q].visible = k > 0.01; (this.yearNo[q].material as T.MeshBasicMaterial).opacity = q === i && n !== i ? 1 - turn : k; });
      const c = this.yearDora, far = yt / YEARS.length, pose = Math.min(YEARS.length - 1, i + (go > 0.5 ? 1 : 0)), turnK = Math.abs(go - 0.5) < 0.16 && i !== n ? 1 - Math.abs(go - 0.5) / 0.16 : 0; if (c.frame !== `fall${pose}`) c.show(`fall${pose}`); c.root.position.set(-3.6 + far * 1.15 + Math.sin(t * 0.7) * 0.12, 2.1 + Math.sin(t * 1.4) * 0.22 - far * 0.5, 0.6); c.root.rotation.z = Math.sin(t * 0.9) * 0.07 + 0.05 - turnK * 0.5 * (go > 0.5 ? -1 : 1); c.root.scale.set(1.2 * (1 - turnK * 0.55), 1.2, 1);
      main = this.yearsSc; cam = this.yearCam;
    } else {
      // until the water opens there is no 1965 in it to draw
      if (g.top === 'then' || U.reveal.value > 0) { this.r.setRenderTarget(this.rtA); this.r.render(bot.scene, this.under); }
      if (U.reveal.value < 60 && g.top === 'now') { const w = top.water; w.visible = false; this.r.setRenderTarget(this.rtB); this.r.render(top.scene, this.under); w.visible = true; }
      this.r.setRenderTarget(null);
    }
    const p = this.scenePass as unknown as { scene: T.Scene; camera: T.Camera }; p.scene = main; p.camera = cam; this.pipe.render();
  }
  fadeTo(v: number) { this.U.fade.value = v; }
}

