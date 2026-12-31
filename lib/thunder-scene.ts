// Lend Me Your Thunder: the picture. It reads the rules and never writes to them.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { Bits } from './thunder-bits.js';
import { Bolts, hash } from './thunder-bolts.js';
import { DORA, ENZO, FOLKS, chin, mind, pose, rider, spring, type Act, type Body } from './thunder-chin.js';
import { Crowd } from './thunder-crowd.js';
import { DAWN, Fall, SPLASH } from './thunder-fall.js';
import { Figure } from './thunder-figs.js';
import { LAMP, Land, U, bar, join, mat, table } from './thunder-land.js';
import { Light } from './thunder-light.js';
import { Loader } from './thunder-load.js';
import { fetchModel, model, type Name } from './thunder-model.js';
import { rim as rimOf } from './thunder-beasts.js';
import { GlassWay } from './thunder-glass.js';
import { Jellies } from './thunder-jelly.js';
import { Sea } from './thunder-sea.js';
import { Tipped } from './thunder-tip.js';
import { FOLK } from './thunder-game.js';
import { HUSH, LANTERNS, RAILX, TOUCH } from './thunder-boat.js';
import { CATCH, goalR, opened, WARN, bridgeX, clamp, edge, gripOf, roomOf, zOf, type Ent, type Ev, type Game, type Spot } from './thunder-state.js';
import { ISLES, type Isle } from './thunder-world.js';
import { gapOf, meets, promised } from './thunder-path.js';
import { AIM, palAt } from './thunder-jobs.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { pass, vec3, mix, uniform } = TSL as N,
  rnd = (a = 1, b = 0) => b + Math.random() * (a - b),
  smooth = (u: number) => {
    u = clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  },
  ek = (r: number, dt: number) => 1 - Math.exp(-r * dt),
  /** how far over the middle of her body her own number stands */ OVER = 3.5,
  SIZE = 1.3,
  /** seconds one looks into their faces at the end: long enough to read what is said */ LOOK = 4.4,
  RIDER = 0.56,
  /** the beasts, in the order of the road */ ORDER = ISLES.map((i) => i.id),
  /** the bodies the first picture cannot do without */ FIRST: Name[] = ['dora', 'enzo', 'tail', 'elk', 'murk', 'brute'];
export type View = 'title' | 'play';
export class ThunderScene {
  static async make(canvas: HTMLCanvasElement, gl = false) {
    const r = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: gl, powerPreference: 'high-performance' });
    await Promise.all([r.init(), ...FIRST.map(fetchModel)]);
    return new ThunderScene(r);
  }
  S = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(58, 1.6, 0.5, 2000);
  load: Loader;
  light = new Light();
  view: View = 'title';
  shakeOn = true;
  /** still getting ready: one of everything stands in the picture, too small to see */ warming = false;
  private pipe: THREE.RenderPipeline;
  private land: Land;
  private bolts: Bolts;
  private bits: Bits;
  private crowd: Crowd;
  private tipped: Tipped;
  private sea: Sea;
  private glassy: GlassWay;
  private jellies: Jellies;
  /** how much nearer the next beast has come than it stands on its island */ private ahead = 0;
  private fig: Figure;
  private fall: Fall;
  /** the four that come back for the last throw */ private pals: Figure[] = [];
  private hemi: THREE.HemisphereLight;
  private rim: THREE.DirectionalLight;
  private sun: THREE.DirectionalLight;
  private flash: THREE.SpotLight;
  private rodLight: THREE.PointLight;
  private dora: Body;
  private enzo: Body;
  private folk: Body[];
  private folkMind = [mind(), mind()];
  private staff = new THREE.Group();
  private stuck: THREE.Mesh;
  /** the beast of the next island, on its way */ private spare: Figure | null = null;
  private left = new WeakMap<Figure, number>();
  /** the end of the road: a look at the two of them, before the look at the world */ close = false;
  /** where her shadow lies */ foot = { x: 0, z: 0 };
  /** what the beast stands on behind the title */ private perch: THREE.Mesh;
  private ember = uniform(0);
  private own: { value: number }[] = [];
  private dm = mind();
  private em = mind();
  private yaw = Math.PI;
  private tip = new THREE.Vector3(0, 3, 0);
  private T = 0;
  private c = { x: 0, y: 6, z: 20, px: 0.1, fov: 50, up: 0, kx: 0, kvx: 0, kz: 0, kvz: 0, ky: 0, kvy: 0, p: 0, pv: 0, sh: 0, set: false };
  private later: { t: number; f: () => void }[] = [];
  private n = { was: 0, pop: 0, crack: 0, x: 0, y: 0, z: 0 };
  private glow = 0;
  private last = new THREE.Vector3();
  private v = new THREE.Vector3();
  private fell = false;
  /** seconds since the last sky of all is open */ private open = 0;
  /** the island of the last round */ private was = '';
  /** lightning far behind the clouds: when the next one comes, and how bright this one is meant to be */ private sheet = { t: 2.5, to: 0 };
  /** whoever wants to hear it: how near it is, 0 to 1 */ hear: ((near: number) => void) | null = null;
  constructor(public r: THREE.WebGPURenderer) {
    this.load = new Loader(r);
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    const S = this.S;
    this.land = new Land(S);
    this.crowd = new Crowd(S);
    this.bits = new Bits(S, this.crowd.black);
    this.bolts = new Bolts(S, this.cam);
    this.tipped = new Tipped(S);
    this.sea = new Sea(S);
    this.glassy = new GlassWay(S);
    this.jellies = new Jellies(S);
    this.fig = new Figure(S, 'elk');
    this.fall = new Fall(S);
    this.hemi = new THREE.HemisphereLight('#aab6cc', '#17181c', 0.8);
    this.rim = new THREE.DirectionalLight('#c4d2ea', 1);
    this.sun = new THREE.DirectionalLight('#ffe2b0', 0);
    this.sun.position.set(-60, 50, 30);
    const f = (this.flash = new THREE.SpotLight('#eef4ff', 0, 0, 1.36, 0.35, 0));
    f.castShadow = true;
    f.shadow.mapSize.set(2048, 2048);
    f.shadow.bias = -0.0006;
    f.shadow.normalBias = 0.04;
    f.shadow.camera.near = 1;
    f.shadow.camera.far = 90;
    this.rodLight = new THREE.PointLight('#e6ff66', 4, 26, 1.7);
    S.add(this.hemi, this.rim, this.rim.target, this.sun, f, f.target, this.rodLight);
    // ---- the two of them, and the people of the islands
    this.dora = chin(DORA);
    this.enzo = chin(ENZO);
    this.own = [this.dora.own, this.enzo.own];
    this.dora.rig.root.scale.setScalar(SIZE);
    this.enzo.rig.root.scale.setScalar(RIDER);
    this.enzo.rig.root.position.set(0, -0.06, -0.68);
    this.dora.rig.j.spine.add(this.enzo.rig.root);
    this.folk = FOLKS.map(chin);
    this.folk.forEach(({ rig: q }, i) => {
      q.root.scale.setScalar(i ? 0.62 : 0.84);
      q.root.visible = false;
      q.root.position.y = -80;
      S.add(q.root);
    });
    const rm: N = new THREE.MeshBasicNodeMaterial();
    rm.colorNode = mix(vec3(0.3, 0.32, 0.36), U.hot.mul(1.7).add(0.35), this.ember);
    // a branch the sea has brought, not quite straight, a cord round it, and a fork of iron that remembers every bolt
    const stick = new THREE.Mesh(
        join([
          bar([0.02, -0.7, 0], [-0.02, 0.1, 0.02], 0.062, 0.072),
          bar([-0.02, 0.1, 0.02], [0.03, 1, -0.01], 0.072, 0.062),
          bar([0.03, 1, -0.01], [0, 2, 0], 0.062, 0.055),
          bar([0.02, 0.75, 0], [0.13, 0.9, 0.05], 0.035, 0.018, 5),
          ...[1.72, 1.8, 1.88].map((y): [THREE.BufferGeometry, THREE.Matrix4] => [new THREE.TorusGeometry(0.07, 0.022, 5, 10), mat(0.006, y, 0, 1, 1, 1, Math.PI / 2 + 0.1)]),
        ]),
        this.land.wood,
      ),
      top = new THREE.Mesh(
        join([
          bar([0, 1.95, 0], [0, 2.3, 0], 0.05, 0.04),
          ...[-1, 1].flatMap((s) => [bar([0, 2.24, 0], [s * 0.17, 2.4, 0], 0.036, 0.032), bar([s * 0.17, 2.4, 0], [s * 0.2, 2.74, 0], 0.032, 0.012)]),
          bar([0, 2.28, 0], [0, 2.62, 0], 0.034, 0.012),
        ]),
        rm,
      );
    this.staff.add(stick, top);
    this.stuck = new THREE.Mesh(join([bar([0, 0, 0], [0, 2.4, 0], 0.09, 0.05), bar([0, 2.4, 0], [-0.3, 3, 0], 0.06, 0.03), bar([0, 2.4, 0], [0.3, 3, 0], 0.06, 0.03)]), rm);
    this.stuck.visible = false;
    this.perch = new THREE.Mesh(table(12.5, 30, 15), this.land.rock);
    this.perch.visible = false;
    S.add(this.dora.rig.root, this.staff, this.stuck, this.perch);
    this.pipe = new THREE.RenderPipeline(r);
    // the edge round the two of them needs to know where they are drawn: a stencil
    const shot: N = pass(S, this.cam, { stencilBuffer: true }),
      depth = shot.renderTarget.depthTexture as THREE.DepthTexture;
    depth.format = THREE.DepthStencilFormat;
    depth.type = THREE.UnsignedInt248Type;
    const col = shot.getTextureNode();
    this.pipe.outputNode = col.add(bloom(col, 0.4, 0.45, 1));
    this.size();
  }
  size() {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  get backend() {
    return (this.r.backend as N).isWebGPUBackend ? 'webgpu' : 'webgl2';
  }
  look(hex: string) {
    U.hot.value.set(hex);
    this.rodLight.color.set(hex).lerp(new THREE.Color('#ffffff'), 0.35);
  }
  reset(g: Game, cut = true) {
    this.land.build(g);
    if (this.fig.kind !== g.L.id) {
      if (this.spare?.kind === g.L.id && this.spare.whole) {
        // it has been ready since the walk in the sun
        this.fig.gone();
        this.fig = this.spare;
        this.fig.bare = false;
        this.fig.root.visible = true;
        this.fig.root.position.set(0, 0, 0);
        this.fig.root.scale.setScalar(1);
      } else {
        this.spare?.gone();
        this.fig.make(g.L.id);
      }
      this.spare = null;
    }
    this.fetch(g);
    this.bolts.clear();
    this.nums.clear();
    this.bits.clear(g.state === 'day' && this.was === g.L.id);
    this.was = g.L.id;
    if (g.state === 'day') {
      const o = roomOf(g);
      this.bits.garden(o.x, zOf(g.room), o.w, o.d);
    }
    this.later = [];
    this.fall.reset();
    // whatever the end had staged is over
    this.open = 0;
    this.close = false;
    this.glow = this.fig.glow.value = 0;
    this.fig.stiff = 0;
    this.fell = false;
    for (const f of this.pals) f.root.visible = false;
    this.ahead = 0;
    if ((g.stage === 9 || g.sail?.sea === 'spouts') && !this.pals.length) this.pals = (['elk', 'bell', 'heron', 'eel'] as const).map((k) => {
        const f = new Figure(this.S, k);
        f.bare = true;
        return f;
      });
    this.dm = mind();
    this.em = mind();
    this.n = { was: 0, pop: 0, crack: 0, x: 0, y: 0, z: 0 };
    if (cut) {
      this.c.set = false;
      this.fig.root.position.z = 0;
    }
    this.light.land = this.light.sky = 0;
  }
  /** the beast of this island now, the next one while this island is played, and never more: only the last throw needs all of them. A
   *  figure whose body is not here yet stands ready and puts it on when it comes */
  private fetch(g: Game) {
    const of = (k: Isle['id']): Name[] => (k === 'eel' ? ['eel', 'coil'] : [k]),
      ask = (l: Name[]) => Promise.all(l.map(fetchModel)),
      i = ORDER.indexOf(g.L.id),
      next = ORDER[i + 1],
      all = g.stage === 9 || g.sail?.sea === 'spouts';
    void ask(of(g.L.id))
      .then(() => (all ? ask(ORDER.flatMap(of)) : next ? ask(of(next)) : null))
      // a line that was cut: it is asked for again on the next round
      .catch(() => {});
  }
  /** lightning at the end of the road: there it stands */
  far() {
    this.light.ask(0.55, 0.95);
    const b = this.fig.root.position;
    this.bolts.arc([b.x + rnd(60, -40), 80, -110], [rnd(40, -20), 0, -100], { w: 1.1, d: 0.6, bolt: true, branch: 7 });
  }
  /** sheet lightning, low over the sea and in one place only. On the first island nothing is heard of it; with every island the thunder
   *  follows sooner */
  private distant(g: Game, dt: number) {
    const q = this.sheet,
      night = 1 - U.day.value;
    q.t -= dt;
    if (q.t < 0) {
      q.t = rnd(10, 5) - g.isle * 0.6;
      if (night > 0.5 && this.light.sky < 0.05 && !this.light.full) {
        q.to = rnd(0.5, 0.28) * (this.light.gentle ? 0.35 : 1);
        U.sheetAt.value = rnd(0.9, -0.9);
        if (g.isle) this.after(4.6 - g.isle, () => this.hear?.(g.isle / 4));
      }
    }
    U.sheet.value += (q.to * night - U.sheet.value) * ek(q.to ? 9 : 2.2, dt);
    if (U.sheet.value > q.to * 0.93) q.to = 0;
  }
  /** everything that can turn up in play stands in the picture once, too small to see */
  private warm() {
    this.crowd.warm();
    this.bits.warm();
    this.land.warm(true);
    this.tipped.warm();
    this.sea.warm();
    this.glassy.warm();
    this.jellies.warm();
    this.fall.warm();
    this.stuck.visible = true;
    this.fig.glow.value = 0.02;
    this.folk.forEach((q) => (q.rig.root.visible = true));
    this.bolts.quad(0, -40, 0, 0, -40.1, 0, 0.01, 0.01, 0.01, 1);
    this.bolts.disc(0, 0, 0.001, 0.01, 0, 0, 0.2, -30);
    this.bolts.num(0, 0, -40, 0, 0.001, 0, 0.01);
  }
  private after(t: number, f: () => void) {
    this.later.push({ t, f });
  }
  private kick(x: number, z: number) {
    this.c.kvx += x;
    this.c.kvz += z;
  }
  private shake(a: number) {
    this.c.sh = Math.min(1.5, Math.max(this.c.sh, a));
  }
  /** a bolt out of the sky into a point */
  private sky(x: number, y: number, z: number, w: number, off = 0, d = 0.34) {
    this.bolts.arc([x + rnd(6, -6) + off, 46, z - 8 - rnd(8)], [x, y, z], { w, d, bolt: true, branch: 7 });
  }
  /** what each thing that happens looks like */
  on(e: Ev, g: Game) {
    const B = this.bolts,
      P = this.bits,
      L = this.light,
      t = this.tip,
      p0 = g.p,
      x = e.x ?? 0,
      z = e.z ?? 0;
    switch (e.type) {
      case 'raise':
        break;
      case 'catch': {
        const lv = e.lv as number;
        if (lv === 1 || e.gift) L.ask(1, 0.95);
        this.rodLight.intensity = 40 + 24 * lv;
        if (e.gift && !g.moth) {
          // the caught bolt runs into the chain, link after link, to its very end
          const R = g.path.links;
          R.slice(0, g.path.lit).forEach((l, i) => {
            const a = l.from < 0 ? null : R[l.from].e,
              from = a ? [a.x, a.y, a.z] : [t.x, t.y, t.z],
              to = [l.e.x, l.e.y, l.e.z];
            this.after(0.1 + i * 0.022, () => (B.arc(from, to, { w: 0.5, d: 0.3, seg: 5, amp: 0.5, hop: 1.4 }), P.spark(to[0], to[1], to[2], 3, 0.1, 9)));
          });
        }
        if (e.add) this.n.pop = 0.7;
        for (let i = 0; i < (e.gift ? 4 : lv); i++) this.sky(t.x, t.y, t.z, (i ? 0.36 : 0.72) + lv * 0.06, i ? (i % 2 ? 15 : -15) * (i > 2 ? 1.8 : 1) : 0);
        P.spark(t.x, t.y, t.z, 14 + lv * 6, 0.09, 13);
        P.chip(x, 0.1, z, 12, 0.1, 9);
        P.scar(x, z, 1.7 + lv * 0.5);
        this.c.kvy -= 5 + lv * 2;
        this.c.pv -= 0.9;
        this.shake(0.25 + lv * 0.08);
        this.after(0.24, () => this.shake(0.35 + lv * 0.12));
        break;
      }
      case 'throw':
        if (e.tx !== undefined) {
          const a = Math.atan2((e.tz as number) - z, (e.tx as number) - x);
          this.kick(Math.cos(a) * 6, Math.sin(a) * 6);
        }
        break;
      case 'zap': {
        const i = e.i ?? 0,
          y = e.kind === 'brute' ? 1.7 : (e.y ?? 0.8);
        B.arc(e.rod ? [t.x, t.y, t.z] : [e.ax as number, e.ay as number, e.az as number], [x, y, z], { w: 0.22 + Math.min(0.2, i * 0.009), hold: e.hold as number, d: 0.16, seg: 6, amp: 0.4, hop: e.kind === 'bead' ? 0 : 1.1 });
        P.spark(x, y, z, 4, 0.07, 9);
        this.kick((x - (e.ax as number)) * 0.16, (z - (e.az as number)) * 0.16);
        if (e.i === e.n && !g.throws.some((q) => q.hit && q.links.length === e.n && q.i === e.i))
          B.dies([x, y, z], [x - (e.rod ? p0.x : (e.ax as number)), z - (e.rod ? p0.z : (e.az as number))], e.hold as number, g.sail && (Math.abs(x) > 7 || Math.abs(z) > 6) ? -1 : 0.06);
        break;
      }
      case 'climb': {
        const i = e.i ?? 0,
          n = e.n ?? 1,
          hold = (n - i) * 0.055 + 0.26;
        if (!i) this.last.set(e.ax as number, e.ay as number, e.az as number);
        if (!e.beast) {
          // the mast: from the sand to the lamp
          this.v.set(x, i ? (i * (g.sail ? { swell: 3, town: 6.4, backs: 3.6, spouts: 10 }[g.sail.sea] : LAMP)) / (n - 1) : 0.6, z);
          if (!i) this.shake(0.35);
        } else {
          if (!i) ((this.fig.stiff = n * 0.055 + 0.3), (this.glow = 1), this.shake(0.5));
          this.fig.climb(e.spot as number, i, this.v);
          this.fig.strike(e.spot as number, i);
          this.c.kvy -= 0.9;
        }
        const from = this.last.toArray(),
          to = this.v.toArray();
        B.arc(from, to, { w: e.beast ? 0.6 : 0.5, hold, d: 0.35, seg: 9, amp: e.beast ? 0.5 : 0.3, hop: i ? 0 : 1.2 });
        B.arc(from, to, { w: 0.3, hold, d: 0.3, seg: 7, amp: e.beast ? 1.5 : 0.7, hop: 0 });
        P.spark(to[0], to[1], to[2], e.beast ? 12 : 5, e.beast ? 0.2 : 0.1, 12);
        // both antlers
        if (e.beast && g.b.kind === 'elk' && i > 6) {
          const a = this.fig.climb(1 - (e.spot as number), i, new THREE.Vector3()).toArray(),
            b = this.fig.climb(1 - (e.spot as number), i - 1, new THREE.Vector3()).toArray();
          B.arc(i === 7 ? this.fig.rig.at('head').toArray() : b, a, { w: 0.7, hold, d: 0.35, seg: 6, amp: 0.7, hop: 0 });
        }
        this.last.copy(this.v);
        break;
      }
      case 'boom': {
        const w = Math.min(1, (e.n ?? 0) / 16);
        if ((e.n ?? 0) >= 6) L.ask(0.35 + 0.65 * w, 0.25 + 0.75 * w);
        this.shake(0.15 + 0.85 * w);
        this.c.pv -= 0.6 + 1.6 * w;
        this.c.kvy -= 10 * w;
        if ((e.n ?? 0) >= 5) {
          this.after(0.2, () => this.shake(0.3 + 0.5 * w));
        }
        break;
      }
      case 'burst': {
        const b = e.kind === 'brute',
          many = (e.n ?? 0) > 25;
        P.chip(x, 0.5, z, b ? 22 : many ? 7 : 10, b ? 0.24 : 0.15, b ? 13 : 10);
        P.spark(x, 0.9, z, b ? 16 : 6, 0.1, b ? 15 : 11);
        break;
      }
      case 'fizz':
        P.spark(t.x, t.y, t.z, 8, 0.07, 8);
        break;
      case 'swallow':
        P.chip(x, 1.4, z, 5, 0.1, 5);
        break;
      case 'steal':
        P.spark(e.ax as number, LAMP, e.az as number, 20, 0.12, 10);
        this.shake(0.3);
        break;
      case 'guard':
        P.spark(x, 3.4, z, 24, 0.12, 11);
        this.shake(0.5);
        break;
      case 'across':
      case 'brave':
        P.spark(x, 1.5, z, 14, 0.09, 8);
        break;
      case 'scare':
        P.chip(x, 0.3, z, 10, 0.1, 7);
        break;
      case 'boil':
        for (let i = 0; i < 12; i++) P.chip(x + rnd(4, -4), 0, z + rnd(3, -3), 1, 0.16, 8);
        break;
      case 'met':
        P.spark(x, 1.6, z, 26, 0.13, 13);
        this.shake(0.5);
        break;
      case 'crack':
        this.glassy.crack(x, z);
        break;
      case 'glass':
        L.ask(0.6, 0.6);
        break;
      case 'rival': {
        // its own bolt, in the colour of danger
        const at = e.at as { x: number; z: number }[];
        at.forEach((q, i) => i && B.arc([at[i - 1].x, i > 1 ? 0.9 : 3.4, at[i - 1].z], [q.x, 0.9, q.z], { w: 0.4, d: 0.4, seg: 7, amp: 0.5, hop: 1, core: 3 }));
        this.shake(0.6);
        break;
      }
      case 'snatch':
        P.spark(x, 3, z, 26, 0.12, 12);
        break;
      case 'turn':
        this.shake(1.2);
        this.c.pv += 2;
        break;
      case 'rear':
      case 'close':
        this.shake(0.5);
        break;
      case 'wind':
        for (let i = 0; i < 26; i++) P.chip(g.p.x + rnd(20, -20), rnd(2), g.p.z + rnd(9, -9), 1, 0.12, 9);
        break;
      case 'feast': {
        // three times what was asked: the whole island is in it. The bolts walk across it once, from one side to the other, and are thin,
        // so that no part of the screen is lit twice: all at once they were four flashes in a second
        const o = roomOf(g),
          way = x > o.x ? -1 : 1;
        for (let i = 0; i < 8; i++) {
          const q = [o.x + way * (i / 3.5 - 1) * o.w * 1.08, zOf(g.room) + (i % 2 ? 0.35 : -0.75) * o.d];
          this.after(0.12 + i * 0.13, () => {
            this.sky(q[0], 0, q[1], 0.42, 0, 0.45);
            P.spark(q[0], 0.4, q[1], 14, 0.16, 16);
            this.shake(0.8);
          });
        }
        L.ask(1, 1);
        P.ring(x, z, 2, 70, 1.6, 0.9, 0.05);
        break;
      }
      case 'punt':
        this.kick(Math.cos(e.a as number) * 12, Math.sin(e.a as number) * 12);
        this.shake(0.4);
        P.chip(x, 0.4, z, 14, 0.12, 10);
        this.dm.sqv += 12;
        break;
      case 'lamp':
      case 'mast': {
        const big = e.type === 'mast';
        if (big) L.ask(1, 1);
        this.n.crack = 1;
        const top = g.sail ? 6 : LAMP;
        B.arc([x, top + 1.6, z], [x + rnd(9, -9), 60, z - 20], { w: big ? 1.3 : 0.75, d: 0.5, bolt: true, branch: big ? 6 : 3 });
        if (e.times === 2) this.after(0.16, () => this.sky(this.last.x, this.last.y, this.last.z, 1.2, 14, 0.5));
        P.spark(x, top + 0.2, z, big ? 60 : 26, big ? 0.18 : 0.13, big ? 19 : 13);
        this.shake(big ? 1 : 0.55);
        this.c.pv -= big ? 2 : 1;
        break;
      }
      case 'wound':
        L.ask(1, 1);
        this.shake(1.3);
        this.c.pv += e.last ? 4 : 2.6;
        if (e.last) P.ring(x, z + 9, 2, 60, 0.9, 0.8, 0.05);
        // twice as long goes in twice
        if (e.times === 2) this.after(0.34, () => (this.shake(1.1), L.ask(0.8, 0.8), this.sky(this.last.x, this.last.y, this.last.z, 1.6, 20, 0.6)));
        for (let i = 0; i < 26; i++) {
          this.fig.climb(i % 2, i % 10, this.v);
          P.chip(this.v.x, this.v.y, this.v.z, 2, 0.35, 12);
        }
        break;
      case 'light':
        if (e.sea === 'backs' || e.sea === 'spouts') P.chip(x, 1.5, z, 26, 0.24, 14);
        P.ring(x, z, 1, 13, 0.7, 0.8, 0.05);
        break;
      case 'arch':
        P.chip(x, 0, z, 16, 0.16, 11);
        this.shake(0.3);
        break;
      case 'tail':
        break;
      case 'past':
        break;
      case 'aboard':
        if (e.n) P.chip(x, 0.5, z, 6, 0.07, 5);
        else P.chip(x, -0.6, 7.6, 10, 0.12, 7);
        break;
      case 'lantern':
        B.arc([t.x, t.y, t.z], [x * 1.3, 2.1, z * 1.36], { w: 0.34, d: 0.4, seg: 6, amp: 0.3, hop: 0.6 });
        P.spark(x * 1.3, 2.1, z * 1.36, 14, 0.12, 9);
        this.shake(0.2);
        break;
      case 'lift':
        this.shake(0.2);
        break;
      case 'strike': {
        if (e.kind === 'leap') {
          P.chip(x, 0.1, z, 6, 0.09, 7);
          break;
        }
        this.shake(0.75);
        this.c.kvy -= 9;
        if (e.kind === 'surge') {
          // it breaks along the whole rail
          for (let k = -3; k <= 3; k++) P.chip(Math.sign(x) * 5.4, 0.4, k * 1.5, 7, 0.11, 10);
          this.kick(-Math.sign(x) * 16, 0);
          break;
        }
        if (e.kind === 'bolt') {
          L.ask(e.take ? 1 : 0.7, 0.8);
          if (!e.take) {
            this.sky(x, 0, z, 0.9);
            P.scar(x, z, 2.6);
            P.spark(x, 0.4, z, 20, 0.1, 14);
          }
        } else if (e.kind === 'coil') this.fig.hump(x, z);
        P.chip(x, 0.2, z, 22, 0.22, 13);
        break;
      }
      case 'hurt':
        this.kick(Math.cos(e.a as number) * 22, Math.sin(e.a as number) * 22);
        this.shake(0.85);
        P.chip(x, 0.8, z, 8, 0.1, 8);
        P.spark(x, 1.4, z, e.lost ? 26 : 6, 0.1, 13);
        if (e.lost)
          // the bolt falls out of the rod, and runs away into the ground
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * 6.28 + 0.5,
              r = 2.6 + (i % 2) * 1.2,
              q: [number, number, number] = [x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r];
            B.arc([t.x, t.y, t.z], q, { w: 0.2, d: 0.55, seg: 6, amp: 0.45, hop: 0.7 });
            this.after(0.12 + i * 0.05, () => P.spark(q[0], 0.2, q[2], 7, 0.09, 6));
          }
        break;
      case 'splash':
        P.chip(x, 0, z, 16, 0.12, 11);
        break;
      case 'down':
        break;
      case 'dash':
        for (let i = 0; i < 6; i++) P.chip(x, 0, z, 1, 0.12, 5);
        break;
      case 'ride':
        L.ask(0.35, 0.3);
        break;
      case 'shade':
        this.shake(0.9);
        if (!e.n) L.ask(0.7, 1);
        break;
      case 'spoil':
        P.spark(x, 1.2, z, 12, 0.11, 12);
        break;
      case 'home':
        B.arc([e.ax as number, 0.8, e.az as number], [t.x, t.y, t.z], { w: 0.6, d: 0.45, seg: 9, amp: 0.7, hop: 5 });
        P.spark(t.x, t.y, t.z, 16, 0.09, 9);
        break;
      case 'friends':
        this.shake(0.8);
        for (const q of g.giants) {
          this.sky(q.x, 0, q.z, 1, 0, 0.6);
        }
        L.ask(0.8, 1);
        break;
      case 'rise':
        break;
      case 'pay':
        P.coins(x, z, e.n ?? 0);
        break;
      case 'win':
        this.after(0.2, () => ((this.dm.sqv -= 8), (this.em.sqv -= 8)));
        break;
    }
  }
  /** where she is seen. For the last look of all, and from that cut on, in front in the middle, wherever the last throw came from: nothing
   *  stands behind the two of them there but the sky. As soon as she walks again she is where she walks */
  private seen(g: Game) {
    return this.open > 0.7 && g.stage === 9 && (g.state === 'win' || g.state === 'over') ? { ...g.p, x: g.L.fight.x - 1, z: zOf(3) + 5 } : g.p;
  }
  private camera(g: Game, dt: number) {
    const c = this.c,
      p = this.seen(g),
      far = g.fight || g.state === 'day' ? 3 : g.room,
      o = roomOf(g, far),
      zc = zOf(far);
    let x = o.x + (p.x - o.x) * 0.1,
      y = 17.9,
      z = zc + 21 + Math.max(0, p.z - zc) * 0.24,
      px = 0.455,
      fov = 58,
      up = 0.06,
      k = 5;
    if (this.view === 'title') {
      // low behind the two of them: the whole road, and what stands at the end of it
      x = p.x - 5 + Math.sin(this.T * 0.12) * 0.6;
      y = 2.9;
      z = p.z + 11.2;
      px = -0.15;
      fov = 48;
      up = 0;
      k = 2.2;
    } else if (g.state === 'day') {
      x = p.x * 0.8 + o.x * 0.2;
      y = 8.2;
      z = p.z + 16.5;
      px = 0.14;
      fov = 52;
      up = 0.03;
      k = 3;
    } else if (g.fight) {
      const f = (g.state === 'win' || (g.state === 'over' && p.hp > 0)) && g.b.st !== 'fight' ? smooth((g.st - (g.stage === 9 ? SPLASH : 0.3)) / 1.6) : 0;
      x = o.x + (p.x - o.x) * 0.25;
      y = 20.2 - f * 9.7;
      z = zc + 24 + (p.z - zc) * 0.16 + f * 1.5;
      px = 0.41 - f * 0.32;
      fov = 66;
      up = 0.062 * (1 - f);
      // struck: a step back, so that the bolt in it is seen from hoof to horn
      const hurt = g.b.st === 'reel' ? 1 : 0;
      z += hurt * 3;
      px -= hurt * 0.05;
      if (f) k = 2.6;
      // the end of the road: back and up, until all five islands lie in the sun
      this.open = g.stage === 9 && U.day.value > 0.6 && g.state !== 'play' ? this.open + dt : 0;
      // first the two of them, from near, as they see the first blue sky: a cut there, and a cut back
      const was = this.close,
        n = this.open - 0.7;
      this.close = n > 0 && n < LOOK && g.state === 'win';
      if (this.close) {
        // a true cut: she stands there from this frame on, and not only from the next
        const at = this.seen(g);
        x = at.x - 0.15;
        y = 1.75;
        z = at.z + 6.6 - n * 0.16;
        px = -0.17;
        fov = 40;
        up = 0;
        k = 30;
      }
      if (this.close !== was) c.set = false;
      const w = this.close ? 0 : smooth((this.open - LOOK - 1.3) / 5);
      if (w) {
        y += 13 * w;
        z += 15 * w;
        px += 0.115 * w;
        fov -= 8 * w;
        k = 2;
      }
    } else if (g.sail) {
      // all round the boat
      x = p.x * 0.18;
      y = 22.4;
      z = 23.8 + p.z * 0.15;
      px = 0.47;
      fov = 62;
      up = 0.066;
      if (g.sail.sea === 'spouts') {
        // the sky is worth a look, and so are the four who swim along
        y = 23.6;
        z += 3.2;
        px = 0.375;
        up = 0.06;
      }
    } else if (g.masts[g.room]?.lit && g.room < 2) {
      // over the stones to the next one
      const a = zOf(g.room) - roomOf(g, g.room).d,
        n = roomOf(g, g.room + 1),
        u = smooth((a + 5 - p.z) / 14);
      x += (n.x + (p.x - n.x) * 0.5 - x) * u;
      z += (p.z + 25 - z) * u;
      k = 4;
    }
    if (!c.set) ((c.x = x), (c.y = y), (c.z = z), (c.px = px), (c.fov = fov), (c.up = up), (c.set = true));
    const e = ek(k, dt);
    c.x += (x - c.x) * e;
    c.y += (y - c.y) * e;
    c.z += (z - c.z) * e;
    c.px += (px - c.px) * e;
    c.fov += (fov - c.fov) * e;
    c.up += (up - c.up) * e;
    [c.kx, c.kvx] = spring(c.kx, c.kvx, 0, 20, 0.6, dt);
    [c.kz, c.kvz] = spring(c.kz, c.kvz, 0, 20, 0.6, dt);
    [c.ky, c.kvy] = spring(c.ky, c.kvy, 0, 22, 0.5, dt);
    [c.p, c.pv] = spring(c.p, c.pv, 0, 16, 0.6, dt);
    c.sh = Math.max(0, c.sh - dt * 2.4);
    const s = c.sh * c.sh * 0.5 * (this.shakeOn ? 1 : 0.15) * (this.light.gentle ? 0.4 : 1),
      T = this.T;
    this.cam.fov = c.fov;
    // the picture sits a little high, so that the line of help at the foot never lies on her
    this.cam.setViewOffset(1000 * this.cam.aspect, 1000, 0, 1000 * c.up, 1000 * this.cam.aspect, 1000);
    this.cam.position.set(c.x + c.kx * 0.7 + Math.sin(T * 71) * s, c.y + c.ky * 0.6 + Math.sin(T * 93 + 1) * s, c.z + c.p + c.kz * 0.7);
    // a stone that tips: the horizon does not stay level, and neither does she
    const rock = g.sail && this.view === 'play' ? (this.shakeOn ? 1 : 0.3) * (this.light.gentle ? 0.5 : 1) : 0;
    // and on the boat the whole sea leans, for she stands firm on her deck
    this.cam.rotation.set(-c.px - g.tip.z * 0.045 + this.sea.lean.x * 0.009 * rock, 0, g.tip.x * 0.11 + this.sea.lean.z * 0.02 * rock + Math.sin(T * 57) * s * 0.012);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.v.set(p.x, 1.4, p.z).applyMatrix4(this.cam.matrixWorldInverse);
    U.eye.value.copy(this.v);
    U.hole.value = this.view === 'play' && (g.state === 'play' || g.state === 'day' || g.b.st === 'fall') ? 2.6 : 0;
    this.land.sky.position.copy(this.cam.position);
    this.land.sea.position.x = this.cam.position.x;
    this.land.sea.position.z = this.cam.position.z;
  }
  /** the game as a beast sees it that has no part in it: it stands there and does what it does by itself */
  private aside(g: Game, kind: Figure['kind'], more: Partial<Game['b']> = {}): Game {
    const b = { ...g.b, kind, st: 'fight' as const, turned: false, tt: 0, t: this.T, x: 0, z: zOf(3), limb: -1, a: -1.2, dir: 1, i: 0, spots: kind === 'heron' ? [{ id: 0, x: 1, y: 0, z: zOf(3) + 1, live: true }] : [], ...more };
    return { ...g, b, beads: [], L: { ...g.L, fight: { ...g.L.fight, x: 0, w: 6, d: 4 } } } as Game;
  }
  /** what will be needed soon is drawn now, too small to see, until every shader of it is there: the next beast while one walks in the sun,
   *  and the four friends from the last boat on. Without this a body came seconds after its head */
  private prepare(g: Game, dt: number) {
    const next = ORDER[ORDER.indexOf(g.L.id) + 1];
    if (g.state === 'day' && next && this.spare?.kind !== next && model(next) && (next !== 'eel' || model('coil'))) {
      this.spare?.gone();
      this.spare = new Figure(this.S, next);
    }
    for (const f of this.spare ? [this.spare, ...this.pals] : this.pals) {
      const left = this.left.get(f) ?? 30;
      if (!left || (f !== this.spare && f.root.visible && f.root.scale.x > 0.01)) continue;
      f.bare = true;
      f.draw(this.aside(g, f.kind), dt, 0);
      f.root.scale.setScalar(0.0002);
      this.cam.getWorldDirection(f.root.position).multiplyScalar(4).add(this.cam.position);
      const n = f.whole && this.load.ready ? left - 1 : left;
      f.root.visible = n > 0;
      this.left.set(f, n);
    }
  }
  /** each of them at less than half its size, on its own rock behind the last floor */
  private friends(g: Game, dt: number) {
    this.pals.forEach((f, i) => {
      // round the last floor for the last throw, and on the beach when the sky is open
      const w = g.sail?.sea === 'spouts' ? { x: [-26, -20, 20, 26][i], z: [-13, -33, -33, -14][i] + Math.sin(this.T * 0.4 + i * 2) * 1.5 } : null,
        e = g.giants[i] ?? w ?? (g.stage === 9 && U.day.value > 0.3 ? { x: g.L.fight.x + (this.close ? [-15.5, -8.5, 9.4, 15.5] : [-15.5, -7, 5, 11.2])[i], z: zOf(3) + [-5, -10, -10, -5.5][i] } : null),
        on = !!e && (g.state !== 'over' || g.p.hp > 0);
      f.root.visible = on;
      if (!on) return;
      const k = w ? 0.56 : 0.42,
        // all of them look to where they are seen from. The Eel lies in a long line, its head at the near end of it
        sun = U.day.value > 0.3,
        eel = f.kind === 'eel',
        // now they are seen, one after the other: a shake, a sway, wings, a yawn
        joy = this.open - LOOK - 2.2 - i * 0.9;
      f.joy = g.stage === 9 && g.state !== 'play' && this.open && joy > 0 ? joy : 0;
      const q = this.aside(g, f.kind, eel ? { a: -2.45, dir: -1 } : {});
      if (eel) q.L.fight = { ...q.L.fight, w: sun ? 8 : 13, d: 5 };
      f.proud = eel && sun ? 1 : 0;
      const [hx, hz] = eel ? rimOf(q, -2.45, 1.16) : [0, zOf(3)];
      q.p = sun ? { ...g.p, x: eel ? hx + (this.cam.position.x - e.x) / k : 0, z: eel ? hz + (this.cam.position.z - e.z) / k : zOf(3) + 60 } : { ...g.p, x: (g.p.x - e.x) / k, z: zOf(3) + (g.p.z - e.z) / k };
      f.draw(q, dt, 0);
      f.root.scale.setScalar(k);
      // they swim along with the boat, at the edge of its light
      f.root.position.set(e.x - hx * k, w ? -1.6 + Math.sin(this.T * 0.9 + i) * 0.4 : 0.2, e.z - hz * k);
      const lit = g.path.links.slice(0, g.path.lit).some((l) => l.e === e) || g.throws.some((t) => t.links.slice(0, t.i).some((l) => l.e === e));
      f.glow.value += ((lit ? 7 : g.state === 'win' ? 2 * (1 - U.day.value) : 0) - f.glow.value) * ek(14, dt);
      f.root.updateMatrixWorld(true);
    });
  }
  /** the Eel comes up beside the boat and looks over the rail: true while there is something of it to be seen */
  private looks(g: Game, dt: number) {
    const A = g.sail!.ask,
      on = A?.kind === 'hush' && A.t > -0.9;
    if (on) this.side = A.side;
    this.risen += ((on && A.t < HUSH - 0.7 ? 1 : 0) - this.risen) * ek(on && A.t < HUSH - 0.7 ? 2.6 : 3.4, dt);
    if (this.risen < 0.02) return false;
    const f = this.fig,
      k = 0.62,
      s = this.side,
      a = s > 0 ? -2.45 : -0.69,
      q = this.aside(g, 'eel', { a, dir: s > 0 ? -1 : 1 }),
      m = g.marks.find((v) => v.kind === 'gaze');
    q.L.fight = { ...q.L.fight, w: 9, d: 7 };
    const [hx, hz] = rimOf(q, a, 1.16),
      // it glides along the rail with its look
      x = s * 12.2,
      z = (this.glide += ((m?.z ?? 0) * 0.7 - 1 - this.glide) * ek(1.6, dt));
    q.p = { ...g.p, x: hx + ((m?.x ?? 0) - x) / k, z: hz + ((m?.z ?? 0) - z) / k };
    f.proud = 1;
    f.draw(q, dt, 0);
    f.root.scale.setScalar(k);
    f.root.position.set(x - hx * k, -7.5 + 6.6 * smooth(this.risen) + Math.sin(this.T * 1.1) * 0.16, z - hz * k);
    f.root.updateMatrixWorld(true);
    return true;
  }
  /** the part of the deck the wave will come over, filled plank by plank from the rail inwards */
  private flood(m: Game['marks'][number], u: number) {
    const B = this.bolts,
      s = Math.sign(m.x),
      inner = (z: number) => Math.abs(m.x) - Math.sqrt(Math.max(0, m.r * m.r - z * z)),
      N = 44;
    let px = 0,
      pz = 0;
    for (let i = 0; i <= N; i++) {
      const z = -5.6 + (11.2 * i) / N,
        a = inner(z),
        b = 7.6 * Math.sqrt(Math.max(0, 1 - (z / 5.8) ** 2));
      if (b <= a) continue;
      if (i % 2) {
        B.quad(s * a, 0.1, z, s * b, 0.1, z, 0.15, 0.15, 0.26, 3);
        B.quad(s * (b + (a - b) * u), 0.11, z, s * b, 0.11, z, 0.15, 0.15, 0.6, 3);
      }
      if (px) B.quad(px, 0.12, pz, s * a, 0.12, z, 0.13, 0.13, 0.95, 3);
      px = s * a;
      pz = z;
    }
  }
  /** where a place in the world is on the screen, in parts of it */
  place(x: number, y: number, z: number): [number, number] {
    const q = this.v.set(x, y, z).project(this.cam);
    return [clamp((q.x + 1) / 2, 0.08, 0.92), clamp((1 - q.y) / 2, 0.08, 0.9)];
  }
  private side = 1;
  private risen = 0;
  private glide = 0;
  /** who was on the roofs: they wave, fly over the rail, are glad, and sit by the stern from then on */
  private guests(g: Game, dt: number) {
    const S = g.sail!,
      T = this.T;
    this.folk.forEach((body, i) => {
      const w = body.rig,
        q = S.aboard[i],
        A = !q && S.ask?.kind === 'save' && S.asked === i + 1 ? S.ask : null;
      w.root.visible = !!q || !!A;
      if (!q && !A) return;
      const size = i ? 0.8 : 1.05,
        s0 = q ? q.side : A!.side,
        seat = [s0 * (i ? 2.3 : 3.6), 0.14, 6.45];
      if (A) {
        const s = pose(body, this.folkMind[i], { act: 'wave', v: 0, charge: 0, strain: 0, now: T, dt });
        w.root.position.set(A.side * 11.4, 1.75 + s.lift * 0.5 + Math.abs(Math.sin(T * 5)) * 0.12, A.z);
        w.root.rotation.set(0, A.side > 0 ? -1.2 : 1.2, 0);
        w.root.scale.setScalar(size);
        this.from = [A.side * 11.4, 1.75, A.z];
        return;
      }
      const u = clamp(q.t / (q.swam ? 1.3 : 0.75), 0, 1),
        a = q.swam ? [seat[0], -1.6, 8.9] : this.from,
        s = pose(body, this.folkMind[i], { act: u < 1 ? (q.swam ? 'splash' : 'ride') : q.t < 2.6 ? 'cheer' : 'idle', v: 0, charge: 0, strain: 0, now: T + i, dt });
      w.root.position.set(a[0] + (seat[0] - a[0]) * u, a[1] + (seat[1] - a[1]) * u + Math.sin(u * Math.PI) * (q.swam ? 1.8 : 3.4) + (u < 1 ? 0 : s.lift * 0.4), a[2] + (seat[2] - a[2]) * u);
      w.root.rotation.set(0, u < 1 ? -q.side * 1.4 : Math.PI + q.side * 0.35 + s.turn * 0.3, 0);
      w.root.scale.setScalar(size);
    });
  }
  private from: number[] = [0, 0, 0];
  private them(g: Game, dt: number) {
    const p = this.seen(g),
      T = this.T,
      v = Math.hypot(p.vx, p.vz),
      over = p.lit ? clamp((p.held - CATCH - gripOf(g) + WARN) / WARN, 0, 1) : 0,
      charge = p.lit ? 0.33 * p.lit : 0,
      thrown = this.dm.act === 'throw' && this.dm.t < 0.34,
      act: Act =
        g.state === 'lose' || g.state === 'over' && p.hp <= 0
          ? 'down'
          : p.ride
            ? 'ride'
            : p.flat > 0
              ? 'hurt'
              : p.dash > 0
                ? 'dash'
                : p.hold
                  ? over
                    ? 'strain'
                    : p.lit
                      ? 'hold'
                      : 'raise'
                  : thrown
                    ? 'throw'
                    : !this.close && g.state === 'win' && g.st > 0.5 && (!g.fight || g.st > 3)
                      ? 'cheer'
                      : g.state === 'win' || g.fight && g.b.st === 'fall' || this.view === 'title'
                        ? 'gaze'
                        : 'idle',
      // on the title one sees her face
      want = this.close ? -0.72 : Math.PI / 2 - p.face - (this.view === 'title' && g.state !== 'day' ? -1.15 : 0);
    this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * ek(26, dt);
    const d = { act, v, charge, strain: over, now: T, dt },
      q = pose(this.dora, this.dm, d),
      R = this.dora.rig.root,
      f = SIZE;
    R.position.set(p.x - Math.cos(p.face) * q.back, q.lift * f, p.z - Math.sin(p.face) * q.back);
    // rolled about her middle, not about her feet
    R.rotation.set(0, this.yaw + q.turn, 0, 'YXZ');
    R.scale.set(f / Math.sqrt(q.tall), f * q.tall, f / Math.sqrt(q.tall));
    if (q.tip) {
      const h = 0.95 * f;
      R.rotation.x = q.tip;
      R.position.y += h * (1 - Math.cos(q.tip));
      R.position.x -= Math.sin(this.yaw) * Math.sin(q.tip) * h;
      R.position.z -= Math.cos(this.yaw) * Math.sin(q.tip) * h;
    }
    if (p.teeter > 0.02) {
      // on the very edge
      R.rotation.z = Math.sin(T * 17) * 0.22;
      R.rotation.x += 0.3 * Math.min(1, p.teeter * 2);
    }
    // she is always drawn, whatever happens to her: after a blow it is her edge that flickers
    R.visible = true;
    rider(this.enzo, this.em, { ...d, act: act === 'dash' || act === 'raise' ? 'idle' : act });
    this.enzo.rig.root.position.set(0, -0.06, -0.68);
    this.dora.awe.value = this.enzo.awe.value = this.close || (this.open > LOOK && g.state !== 'day') ? 1 : 0;
    if (this.close) {
      // so much light: a blink, and then with eyes wide open, brows up, and a mouth that forgets to shut
      const u = this.open - 0.7;
      [this.dora, this.enzo].forEach((b, i) => {
        const s = u - i * 0.3;
        b.shut.value = Math.max(b.shut.value * 0.3, 1 - smooth((s - 0.15) / 0.3));
        b.open.value = 0.1 + 0.42 * smooth((s - 0.5) / 0.4);
      });
      // he climbs up to see it too
      const c = smooth((u - 0.2) / 0.8);
      this.enzo.rig.root.position.set(0.62 * c, -0.06 + 0.42 * c, -0.68 + 0.42 * c);
      if (this.dora.blow) this.dora.blow.value = 0.28 + 0.08 * Math.sin(T * 2);
    }
    R.updateMatrixWorld(true);
    // the rod: in her right hand; straight up with it, and flat out when it is thrown
    const h = this.dora.rig.at('handR', this.v),
      th = this.dm.act === 'throw' ? Math.sin(clamp(this.dm.t / 0.26, 0, 1) * Math.PI) * 1.5 : 0;
    this.staff.position.copy(h);
    this.staff.rotation.set((1 - this.dm.up) * 0.55 + th + (act === 'down' ? 1.2 : 0), this.yaw, 0, 'YXZ');
    this.staff.scale.setScalar(SIZE);
    // she has no use for it now, and it would stand before her face
    this.staff.visible = R.visible && !this.close;
    this.staff.updateMatrixWorld();
    this.tip.set(0, 2.5, 0).applyMatrix4(this.staff.matrixWorld);
    this.ember.value = p.lit ? 1 : p.free ? 0.85 : p.hold ? 0.3 : 0;
    this.rodLight.position.copy(this.tip);
    const glow = p.lit ? 26 + 16 * p.lit : p.hold ? 8 : p.free ? 12 : 4;
    this.rodLight.intensity += (glow * (1 - U.day.value) - this.rodLight.intensity) * ek(12, dt);
    this.stuck.visible = !!g.rod;
    if (g.rod) this.stuck.position.set(g.rod.x, 0, g.rod.z);
    const day = g.state === 'day';
    if (g.sail) return this.guests(g, dt);
    this.folk.forEach((body, i) => {
      const q = g.pal,
        w = body.rig;
      w.root.visible = day || !!q;
      if (q && !day) {
        // on the way with a lantern: running while it is clear, and down on the ground with both ears flat while it is not
        const u = clamp(q.u - i * 0.07, 0, 1),
          at = palAt(g, q, u),
          go = q.run && g.state === 'play',
          off = i ? 1 : -0.5,
          l = Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]) || 1,
          s = pose(body, this.folkMind[i], { act: q.u >= 1 ? 'cheer' : go ? 'idle' : 'hurt', v: go ? 6 : 0, charge: 0, strain: 0, now: T, dt });
        w.root.position.set(at.x + off + (go ? 0 : Math.sin(T * 40 + i) * 0.04), go || q.u >= 1 ? s.lift * 0.8 : -0.1, at.z + (i ? 0.7 : 0));
        w.root.rotation.set(0, q.u >= 1 ? 0 : Math.atan2((q.to[0] - q.from[0]) / l, (q.to[1] - q.from[1]) / l), 0);
        w.root.scale.set(1, go || q.u >= 1 ? 1 : 0.67, 1).multiplyScalar(i ? 0.8 : 1.05);
        return;
      }
      if (!day) return;
      w.root.scale.setScalar(i ? 0.8 : 1.05);
      const a = FOLK[i],
        x = g.L.fight.x + a.x,
        z = zOf(3) + a.z,
        near = g.near === `folk${i}`,
        m = this.folkMind[i],
        s = pose(body, m, { act: near ? 'wave' : i ? 'cheer' : 'idle', v: 0, charge: 0, strain: 0, now: T + i * 2, dt });
      w.root.position.set(x, s.lift * 0.5, z);
      w.root.rotation.y = near ? Math.PI / 2 - Math.atan2(p.z - z, p.x - x) : 0.4 - i;
    });
  }
  /** what the bolt is going to do, before it does it. Lime is the bolt and whoever it will hit; pale, one quiet ring, is where it has
   *  to go; and nothing else is written on the ground but danger */
  private promise(g: Game, now: number, dt: number) {
    const B = this.bolts,
      P = g.path,
      p = g.p,
      n = this.n,
      G = g.goal,
      R = P.links,
      lit = p.lit > 0 && g.state === 'play',
      hit = g.hit,
      s2 = Math.floor(now * 22),
      y = (e: Ent) => (e.kind === 'giant' ? 4.5 : e.kind === 'brute' || e.kind === 'thief' ? 1.7 : e.kind === 'cub' ? 2 : e.kind === 'rod' ? 2.6 : e.y);
    if (g.state === 'play' && !p.ride && p.flat <= 0 && this.view === 'play') {
      R.forEach((l, i) => {
        const on = i < P.lit,
          a = l.from < 0 ? null : R[l.from].e,
          from: [number, number, number] = a ? [a.x, y(a), a.z] : lit || p.hold ? [this.tip.x, this.tip.y, this.tip.z] : [p.x, 1.4, p.z],
          dud = l.e.kind === 'dud',
          up = l.e.kind === 'bead' ? 0 : 0.9;
        if (on) {
          // the first one is thick: here is where it starts
          B.hop(from, [l.e.x, y(l.e), l.e.z], i ? (hit ? 0.17 : 0.09) : 0.24, 0.95, up);
          if (!dud) B.disc(l.e.x, l.e.z, l.e.r * (hit ? 1.9 : 1.55), hit ? 0.95 : 0.7, 0, 1, hit ? 0.34 : 0.2);
        } else if (i < 1 || i < P.lit + 14) {
          // further on it fades: the first one is what matters
          const f = i ? 0.26 * (1 - (i - P.lit) / 15) : 0.6;
          B.hop(from, [l.e.x, y(l.e), l.e.z], i ? 0.045 : 0.13, f, up * 0.6, 0, 5);
          if (!i) {
            // the chain begins at the one that is nearest to her: that one is marked
            const h = y(l.e) + 1.5 + 0.22 * Math.sin(now * 6);
            B.disc(l.e.x, l.e.z, l.e.r * 1.6, 0.8, 0, 1, 0.2);
            for (const s of [-1, 1]) B.quad(l.e.x, h, l.e.z, l.e.x + s * 0.5, h + 0.6, l.e.z, 0.13, 0.13, 1, 0);
          }
        }
      });
      // in the dark: the way she has run, for they will stand on it
      if (g.moth && lit) {
        const w = g.moth.way;
        for (let i = 2; i < w.length; i += 2) B.quad(w[i - 2].x, 0.12, w[i - 2].z, w[i].x, 0.12, w[i].z, 0.3, 0.3, 0.34, 0);
        const l = w[w.length - 1 - ((w.length - 1) % 2)];
        B.quad(l.x, 0.12, l.z, p.x, 0.12, p.z, 0.3, 0.3, 0.34, 0);
      }
      if (lit && P.lit) {
        // a spark runs along it
        const q = R[Math.floor(((now * 3.2) % 1) * P.lit)].e;
        B.disc(q.x, q.z, q.r * 2.3, 0.7);
        for (const h of hit?.all ?? []) {
          const a = R[h.from].e,
            to: [number, number, number] = [h.spot.x, h.spot.y + (g.fight ? 0 : 1), h.spot.z];
          B.hop([a.x, y(a), a.z], to, 0.3, 1, 0.8, 1);
          B.jag([a.x, y(a), a.z], to, 0.13, 0.9, s2, 6, 0.5);
        }
      }
    }
    // how many: over her own head, always there and nowhere else. It stands still or goes up
    const k = lit ? promised(g) : 0;
    n.pop = Math.max(0, n.pop * Math.exp(-10 * dt));
    if (k > n.was) n.pop = 0.3;
    if (k) {
      B.num(k, p.x, 1.7, p.z, 1.75 * (1 + n.pop), hit ? 1 : 0, 1, 0, OVER);
    }
    n.was = k;
    if (lit) {
      // how long she can still hold it: an arc round herself that runs out
      const left = 1 - (p.held - CATCH) / gripOf(g),
        end = left * gripOf(g) < WARN;
      B.dial(p.x, 1.7, p.z, 2.15, clamp(left, 0, 1), end ? 0.13 + 0.06 * Math.sin(now * 26) : 0.07, end ? 1 : 0.6);
    }
    // the row has a gap that is wider than the bolt can jump: there it ends, and there one sees it
    const hole = lit && !hit && p.lit > 2 ? gapOf(g) : null;
    if (hole) {
      const { a, b } = hole,
        d = Math.hypot(b.x - a.x, b.z - a.z) || 1,
        x = (b.x - a.x) / d,
        z = (b.z - a.z) / d,
        k = 0.75 + 0.25 * Math.sin(now * 7),
        w = Math.max(0.6, d / 2 - 0.9);
      for (const s of [-1, 1]) {
        // two broken ends that do not meet
        const mx = hole.at.x + x * s * w * 0.42,
          mz = hole.at.z + z * s * w * 0.42;
        B.quad(mx + x * s * w * 0.58, 0.14, mz + z * s * w * 0.58, mx, 0.14, mz, 0.13, 0.13, k, 2);
        B.quad(mx - z * 0.75, 0.14, mz + x * 0.75, mx + z * 0.75, 0.14, mz - x * 0.75, 0.13, 0.13, k, 2);
      }
    }
    // one to three short, and nobody left to reach: an arrow over the end of the line shows where to stand
    if (lit && G && k < G.need && k >= G.need - 3 && P.lit === R.length && p.held > 1.2 && g.form.line && !g.beads.length) {
      const f = g.form,
        i = R[0].e.slot,
        r = f.run[i],
        in_ = new Set(R.map((l) => l.e.slot)),
        left = g.foes.filter((e) => e.slot >= 0 && f.run[e.slot] === r && !in_.has(e.slot) && e.kind !== 'dud');
      if (i >= 0 && left.length) {
        const lo = left.filter((e) => e.slot < i).length,
          e = left.reduce((a, q) => ((lo * 2 >= left.length ? q.slot < a.slot : q.slot > a.slot) ? q : a)),
          h = 3.1 + 0.45 * Math.abs(Math.sin(now * 5));
        for (const s of [-1, 1]) B.quad(e.x, h, e.z, e.x + s * 1.05, h + 1.15, e.z, 0.2, 0.2, 1, 2);
        B.quad(e.x, h + 0.2, e.z, e.x, h + 2.4, e.z, 0.2, 0.2, 1, 2);
      }
    }
    // where it has to go, and how long it has to be
    n.crack = Math.max(0, n.crack - dt * 3);
    if (G && g.state === 'play' && g.beatT > -0.2 && this.view === 'play') {
      const size = 1.9 * (1 + n.crack * 0.6 + (hit ? 0.1 * Math.abs(Math.sin(now * 9)) : 0));
      G.spots.forEach((s, i) => {
        // the next place of a hoof or a head is marked by the danger it is
        if (!s.live) return;
        const mine = !!hit?.all.some((h) => h.spot === s),
          got = lit && !g.thief && R.some((_, k) => k < P.lit && meets(g, R, k, s, p)),
          come = g.b.spots[g.b.limb] === s ? opened(g) : 1;
        if (come < 1) {
          // it is on its way: the ring draws itself closed, and the water boils
          B.closing(s.x, s.z, goalR(g), come, 0.16 + 0.1 * come, 0.95);
          if (g.b.kind === 'eel') this.bits.chip(s.x + rnd(3, -3), 0, s.z + rnd(2, -2), 1, 0.14, 7);
        }
        if (s.y < 5 && !g.giants.length) B.disc(s.x, s.z, goalR(g), mine ? 0.9 : got ? 0.5 : 0.24, 0, mine || got ? 1 : 0, mine ? 0.05 : 0.035);
        // one number for all of them: it is one chain
        if (G.all && i) return;
        const [nx, ny, nz] = this.numAt(g, s, i, !lit),
          z = size * (g.giants.length ? 1.6 : 1),
          up = mine ? G.steps.filter((v) => k >= v).length : 0,
          then = up ? G.steps[up] : undefined;
        B.num(G.need, nx, ny, nz, z, mine ? 1 : 0);
        // under it a lamp for every time it can count. They light up as the chain grows, and beside them stands what the next one takes
        if (G.steps.length > 1) {
          const w = G.steps.length * 0.62 * 0.62,
            wide = w + (then ? String(then).length * 0.62 * 0.62 + 0.2 : 0);
          G.steps.forEach((v, j) => B.num(j < up ? 'x' : 'o', nx, ny, nz, z * 0.62, 1, mine || !lit ? 1 : 0.75, z * ((j + 0.5) * 0.384 - wide / 2), -z * 0.72));
          if (then) B.num(then, nx, ny, nz, z * 0.62, 0, 1, z * (wide / 2 - String(then).length * 0.192), -z * 0.72);
        }
      });
    }
  }
  /** where the number of a goal stands: close to it, and where it covers neither her nor the crowd */
  private numAt(g: Game, s: Spot, i: number, free = false): [number, number, number] {
    if (g.giants.length) return [s.x, 8.6, s.z];
    const near = g.beads.length
        ? [[(i - 1) * 1.5, 2.6, 2.6], [2.8, 1.6, 1], [-2.8, 1.6, 1], [0, 1.4, 3.6]]
        : g.fight
          ? [[s.x < g.b.x ? -3.4 : 3.4, 2.2, 1.6], [s.x < g.b.x ? 3.4 : -3.4, 2.2, 1.6], [0, 2, 4], [3.4, 4.6, -1], [-3.4, 4.6, -1], [4.6, 2.6, 0], [-4.6, 2.6, 0]]
          : g.sail || g.pal || g.cub || g.masts[g.room].bare
            ? [g.masts[g.room].bare ? [2.9, 4.6, 0] : [0, g.cub ? 6.4 : g.pal ? 4.6 : 5.6, 0], [2.8, 3.4, 0], [-2.9, 4.6, 0], [0, 8.4, 0], [3.6, 1.2, 1.4], [-3.6, 1.2, 1.4]]
            : [[2.9, LAMP, 0], [-2.9, LAMP, 0], [0, LAMP + 2.6, 0], [2.6, 1.7, 0.6], [-2.6, 1.7, 0.6], [3.4, 3.2, 0], [-3.4, 3.2, 0]],
      q = this.room(g, `g${s.id}`, near.map(([a, b, c]) => [s.x + a, b, s.z + c]), 1, free),
      m = this.nums.get(`g${s.id}`)!;
    // it slides over to its new place; and it goes with whoever carries it
    const x = q[0] - s.x,
      z = q[2] - s.z;
    m.x += (x - m.x) * 0.16;
    m.y += (q[1] - m.y) * 0.16;
    m.z += (z - m.z) * 0.16;
    return [s.x + m.x, m.y, s.z + m.z];
  }
  private nums = new Map<string, { i: number; x: number; y: number; z: number; sx: number; sy: number }>();
  /** the best of some places for a number: on the picture, not on her, not on another number, and over as few of the crowd as can be. It
   *  stays where it is unless another place is clearly better; and while the bolt is held (free is false) only if she runs into it */
  private room(g: Game, key: string, at: number[][], w: number, free: boolean): number[] {
    const eye = (x: number, y: number, z: number) => this.v.set(x, y, z).project(this.cam),
      had = this.nums.get(key),
      goal = key[0] === 'g',
      hw = goal ? 0.062 : 0.045,
      hh = goal ? 0.12 : 0.075;
    if (this.nums.size > 60) this.nums.clear();
    const others = [...this.nums].filter(([k, o]) => k !== key && k[0] === 'g' && (g.goal?.spots.some((s) => `g${s.id}` === k) ?? false) && (!g.goal!.all || k === `g${g.goal!.spots[0].id}`) && o),
      a = eye(g.p.x, 1.7, g.p.z),
      hx = a.x,
      hy = a.y,
      top = 1.35 * OVER * (eye(g.p.x, 2.7, g.p.z).y - hy) + 0.06,
      crowd = g.foes.map((e) => {
        const q = eye(e.x, 0.9, e.z);
        return [q.x, q.y];
      }),
      cost = at.map(([x, y, z], i) => {
        const q = eye(x, y, z),
          sx = q.x,
          sy = q.y - (goal ? 0.03 : 0);
        let c = i * 0.15 * w + (had && had.i === i ? -1.4 : 0);
        if (Math.abs(sx) > 0.95 - hw || sy > 0.9 - hh || sy < -0.74 + hh) c += 40;
        // she, and the number over her head
        if (Math.abs(sx - hx) < hw + (free ? 0.035 : 0.055) && sy > hy - hh - 0.09 && sy < hy + hh + (free ? 0.09 : top)) c += 14;
        for (const [, o] of others) if (Math.abs(sx - o.sx) < hw + 0.1 && Math.abs(sy - o.sy) < hh + 0.14) c += 20;
        for (const [ex, ey] of crowd) if (Math.abs(sx - ex) < hw + 0.012 && Math.abs(sy - ey) < hh + 0.02) c += w;
        return { c, sx, sy };
      });
    let i = had && had.i < at.length ? had.i : -1;
    const best = cost.reduce((m, q, j) => (q.c < cost[m].c ? j : m), 0);
    if (i < 0 || (best !== i && (free || cost[i].c > 9))) i = best;
    const o = had ?? { i, x: goal ? at[i][0] : 0, y: at[i][1], z: 0, sx: 0, sy: 0 };
    if (!had && goal) {
      const s = g.goal?.spots.find((q) => `g${q.id}` === key);
      o.x = at[i][0] - (s?.x ?? 0);
      o.z = at[i][2] - (s?.z ?? 0);
    }
    Object.assign(o, { i, sx: cost[i].sx, sy: cost[i].sy });
    this.nums.set(key, o);
    return at[i];
  }
  draw(g: Game, dt: number) {
    this.load.frame();
    this.T += dt;
    const T = this.T,
      L = this.light,
      p = g.p,
      slow = g.stop > 0 ? 0.12 : g.ts,
      B = this.bolts;
    for (const l of this.later) if ((l.t -= dt) <= 0) l.f();
    this.later = this.later.filter((l) => l.t > 0);
    if (g.stage !== 9 && g.b.st === 'fall' && g.b.t > 1.75 && !this.fell) {
      // it comes down
      this.fell = true;
      this.shake(1.5);
      L.ask(0.8, 1);
      for (let i = 0; i < 14; i++) this.bits.chip(g.b.x + rnd(9, -9), 0.6, g.b.z + 6 + rnd(4, -4), 6, 0.5, 22);
    }
    L.tick(dt);
    const day = g.state === 'day' || (g.fight && g.state === 'win' && g.st > (g.stage === 9 ? DAWN : 2.5)) || (g.fight && g.state === 'over' && p.hp > 0) ? 1 : 0;
    U.day.value += (day - U.day.value) * ek(g.state === 'day' ? 6 : g.stage === 9 && g.fight ? 1.2 : 1.5, dt);
    U.dark.value += ((g.L.dark || g.shade || (g.sail?.ask?.kind === 'lamps' && g.sail.ask.t > 0) ? 1 : 0) - U.dark.value) * ek(6, dt);
    U.sky.value = L.sky * (1 - U.day.value);
    U.soft.value = L.gentle ? 1 : 0;
    U.rift.value += ((g.sail?.sea === 'spouts' && this.view === 'play' ? 1 : 0) - U.rift.value) * ek(2.5, dt);
    this.distant(g, dt);
    U.land.value = L.land;
    U.at.value.set(p.x, p.z);
    U.her.value.set(p.x, p.z);
    U.lamp.value = 7 + p.lit * 2.5;
    this.camera(g, dt);
    const D = U.day.value,
      dark = U.dark.value * (1 - D);
    this.hemi.intensity = (1.25 - 0.5 * dark) * (1 - D) + 1.5 * D + L.land * 1.5;
    this.hemi.color.set('#aab6cc').lerp(new THREE.Color('#dfeaff'), D);
    this.hemi.groundColor.set('#17181c').lerp(new THREE.Color('#a48a5c'), D);
    this.rim.intensity = (1 + L.sky * 1.8) * (1 - D * 0.7) * (1 - 0.25 * dark);
    this.sun.intensity = 3 * D;
    this.rim.target.position.set(p.x, 0, p.z);
    this.rim.position.set(p.x - 20, 40, p.z - 60);
    this.flash.intensity = L.land * 9;
    this.flash.position.set(p.x - 1, 8.6, p.z - 1.6);
    this.flash.target.position.set(p.x, 0, p.z);
    this.own[0].value = 0.2 + 0.08 * p.lit + 0.1 * U.day.value;
    this.own[1].value = 0.2 + 0.05 * p.lit + 0.1 * U.day.value;
    B.begin();
    this.them(g, dt);
    this.glow = this.fig.stiff > 0 ? 1 : g.b.st === 'fall' ? Math.max(0.14, this.glow - dt * 0.5) : Math.max(0, this.glow - dt * 1.1);
    if (g.b.st === 'fall' && g.b.t > 2.6) this.glow = Math.max(0, 0.14 - (g.b.t - 2.6) * 0.2);
    this.fig.glow.value = this.glow * (L.gentle ? 0.5 : 1);
    this.fig.draw(g, dt * slow, Math.sin(T * 80));
    if (this.fall.draw(g.stage === 9 && g.state !== 'day' && g.b.st === 'fall' ? g.b.t : 0, dt * slow, B, (l, u, out) => this.fig.pipe(g.b, l, u, out))) this.shake(0.9);
    this.friends(g, dt * slow);
    // on the title it stands nearer than it will be
    const off = this.view === 'title' && g.state !== 'day';
    // on a rock of its own over the two of them, where nothing crosses it; what swims or floats needs none
    const stands = off && (this.fig.kind === 'elk' || this.fig.kind === 'heron');
    this.fig.root.position.x = off ? (stands ? 17 : 13) : this.fig.root.position.x;
    this.fig.root.position.y = stands ? 8.5 : 0;
    this.perch.visible = stands;
    if (stands) this.perch.position.set(g.b.x + 17, 8.5, g.b.z + 90.5);
    // the bright edge: always as wide as a line of ink, however far the eye is
    const rim = this.view === 'play' && g.state !== 'day' && U.day.value < 0.4,
      line = this.cam.position.distanceTo(this.dora.rig.root.position) * 0.0019;
    // while nothing can hurt her again it beats, wide and narrow
    const beat = p.inv > 0 && p.calm <= 0 && p.flat <= 0 && p.dash <= 0 && !p.ride && g.stats.hurt > 0 && g.state === 'play' ? 1.7 + 0.9 * Math.sin(T * 20) : 1;
    this.dora.wide.value = (line * beat) / SIZE;
    this.enzo.wide.value = (line * beat) / (SIZE * RIDER);
    // it is always drawn, if only as nothing: the mark and the edge have to take turns (thunder-chin.ts)
    this.dora.seen.value = this.enzo.seen.value = rim ? 0.92 : 0;
    this.fig.root.position.z += ((off ? 96 : 0) - this.fig.root.position.z) * (this.view === 'title' ? 1 : ek(4, dt));
    if (g.sail) {
      // on the boat it comes nearer with everything that burns
      const n = roomOf(g).beats.length;
      this.ahead += (14 + 44 * Math.min(1, g.beat / n) - this.ahead) * (this.ahead ? ek(0.5, dt) : 1);
      this.fig.root.position.z = this.ahead;
      this.fig.root.visible = g.sail.sea !== 'backs' || this.looks(g, dt * slow);
    } else this.fig.root.visible = true;
    this.sea.draw(g, dt, T, this.ahead);
    this.land.sea.visible = !g.sail;
    const show = p.lit && g.state === 'play' ? new Set(g.path.links.slice(0, g.path.lit).map((l) => l.e.id)) : new Set<number>();
    this.crowd.draw(g, dt, T, B, show);
    this.promise(g, T, dt);
    this.land.draw(g, dt, T, !!g.hit && !g.fight);
    this.tipped.draw(g, dt * slow);
    // she stands on something: a shadow of her own, and the way she looks
    const at = this.seen(g);
    this.foot = { x: at.x, z: at.z };
    B.disc(this.foot.x, this.foot.z, 1, 0.55, 2, -1, 0.2, 0.03);
    if (g.state === 'play' && p.lit < 1 && this.view === 'play') {
      const a = p.face;
      for (const s of [-1, 1]) {
        const w = a + s * 0.42;
        B.quad(p.x + Math.cos(a) * 2.5, 0.12, p.z + Math.sin(a) * 2.5, p.x + Math.cos(w) * 1.8, 0.12, p.z + Math.sin(w) * 1.8, 0.07, 0.07, 0.7, 0);
      }
    }
    // the bolt that is coming, and what crackles round the rod
    const s2 = Math.floor(T * 22),
      t = this.tip;
    if (p.hold && !p.lit) {
      const u = clamp(p.held / CATCH, 0, 1);
      B.jag([p.x + hash(s2) * 5, 36, p.z - 8], [p.x + hash(s2 + 1) * 1.5, 36 - 26 * u, p.z - 4 + hash(s2 + 2)], 0.1, 0.55, s2, 34, 0.7, 0.5);
      this.bits.spark(p.x + rnd(3, -3), 0.1, p.z + rnd(3, -3), 1, 0.05, 6, { g: -6, d: 0.3 });
    }
    if (p.lit || p.free)
      for (let i = 0; i < 1 + p.lit * 2; i++) {
        const a = hash(s2 + i * 7) * 3.14,
          r = 0.8 + p.lit * 0.35;
        B.jag([t.x, t.y, t.z], [t.x + Math.cos(a) * r, t.y + hash(s2 + i) * r, t.z + Math.sin(a) * r], 0.1, 0.95, s2 + i * 11, 4, 0.18, 0.7);
      }
    // what is about to come down, a second and more ahead: one colour, whole, growing until it strikes. In the colour of the bolt it can
    // be caught
    // where to stand when something wants doing on the boat: a pale ring, as for every goal
    const K = g.sail?.ask;
    if (K && K.t > 0 && g.state === 'play') {
      const beat = 1 + 0.06 * Math.sin(T * 5);
      if (K.kind === 'save' && K.z > -30) {
        const z = clamp(K.z, -3.6, 3.6);
        B.disc(K.side * RAILX, z, 2 * beat, 0.7, 0, 0, 0.09);
        B.disc(K.side * RAILX, z, 2 * clamp(1 + (K.z + 5) / 25, 0, 1), 0.16, 2, 0);
      } else if (K.kind === 'lamps') LANTERNS.forEach(([x, z], i) => !K.lit[i] && B.disc(x, z, TOUCH * beat, p.lit ? 0.95 : 0.6, 0, p.lit ? 1 : 0, 0.1, z < 0 ? 0.55 : 0.05)); // the deck rises towards the bow
    }
    for (const m of g.marks) {
      const u = clamp(m.t / m.d, 0, 1),
        mine = m.kind === 'bolt' ? 1 : 0;
      if (m.kind === 'surge') {
        this.flood(m, u);
        continue;
      }
      B.disc(m.x, m.z, m.r, 0.24, 2, mine ? 1 : 2);
      B.disc(m.x, m.z, m.r, 0.9, 0, mine ? 1 : 2, 0.07);
      B.disc(m.x, m.z, m.r * u, 0.55, 2, mine ? 1 : 2);
      // under her own body and her own light a small one would not be seen: its edge stands all round her, and closes in
      if (!mine && m.kind !== 'gaze' && Math.hypot(m.x - p.x, m.z - p.z) < m.r) {
        const r = Math.max(m.r, 2.5) + 1.3 * (1 - u);
        B.disc(m.x, m.z, r, 0.95, 0, 2, 0.32 / r + 0.04, 0.2);
      }
      if (m.kind === 'gaze') {
        const e = this.fig.rig.at(this.fig.rig.j.eye ? 'eye' : 'head', this.v);
        for (const k of [-0.8, 0, 0.8]) B.quad(e.x + k, e.y, e.z + 2, m.x + k * m.r, 0.1, m.z, 0.3, 0.12, 0.25 + 0.5 * u, 3);
      }
      if (mine) B.jag([m.x + hash(s2 + m.x) * 4, 40, m.z - 8], [m.x + hash(s2) * 0.8, 40 - 32 * u, m.z], 0.12, 0.7 * u, s2 + m.z, 34, 0.7, 0.5);
    }
    // the small beast aims: its way through the crowd
    const c = g.cub;
    if (c?.st === 'aim') {
      const u = clamp(c.t / AIM, 0, 1);
      c.path.forEach((q, i) => {
        const a = i ? c.path[i - 1] : c.e;
        B.jag([a.x, i ? 0.9 : 3.4, a.z], [q.x, 0.9, q.z], 0.07 + 0.16 * u, 0.9, s2 + i * 7, 6, 0.35, 0, 0.9, 3);
      });
    }
    this.jellies.draw(g, dt, T);
    this.glassy.draw(g, dt * slow, T, (x, z) => {
      this.bits.chip(x, -0.9, z, 1, 0.07, 5);
      if (Math.random() < 0.3) this.bits.ring(x, z, 0.1, 1.1, 0.5, 0.3, 0.16, 0, -1);
    });
    if (g.glow) {
      // a road to ride on: broad, bright, with arrows that run along it
      // dim while a bolt is in her hand: then Shift is the dash, and the road waits
      const a = Math.min(1, g.glow.t) * (p.hold ? 0.3 : 1);
      g.glow.p.forEach((q, i, l) => {
        if (!i) return;
        const w = l[i - 1],
          d = Math.hypot(q.x - w.x, q.z - w.z) || 1,
          dx = (q.x - w.x) / d,
          dz = (q.z - w.z) / d,
          u = (T * 3) % 1,
          x = w.x + (q.x - w.x) * u,
          z = w.z + (q.z - w.z) * u;
        B.quad(w.x, 0.1, w.z, q.x, 0.1, q.z, 0.75, 0.75, 0.3 * a, 0);
        B.quad(w.x, 0.12, w.z, q.x, 0.12, q.z, 0.16, 0.16, 0.95 * a, 0);
        if (i % 2) for (const s of [-1, 1]) B.quad(x, 0.16, z, x - dx * 0.7 - dz * s * 0.6, 0.16, z - dz * 0.7 + dx * s * 0.6, 0.14, 0.14, a, 2);
      });
    }
    this.prepare(g, dt);
    if (this.warming) this.warm();
    B.end(dt, T, slow);
    this.bits.draw(dt, slow, p);
    this.pipe.render();
  }
  /** WebGL 2 builds the last part of a shader when it is first drawn, and everything after it has to wait. So whoever presses Start before
   *  the card has worked off all that waits a moment longer on the title; elsewhere it is true at once */
  get settled() {
    const gl = (this.r.backend as unknown as { gl?: WebGL2RenderingContext }).gl;
    if (!gl || this.calm) return true;
    if (!this.load.ready) return false;
    if (!this.fence) {
      this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      return !this.fence;
    }
    if (gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false;
    gl.deleteSync(this.fence);
    this.fence = null;
    return (this.calm = true);
  }
  private fence: WebGLSync | null = null;
  private calm = false;
  dispose() {
    this.r.dispose();
  }
}
export { bridgeX, edge };
