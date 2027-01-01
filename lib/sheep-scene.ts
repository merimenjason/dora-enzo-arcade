// Definitely Not Sheep: the picture. It reads the rules and never writes them. Three.js on the WebGPU renderer, WebGL 2 by
// itself where there is none.
import * as T from 'three/webgpu';
import { Chin, Wolves, type Acts } from './sheep-actors.js';
import { BULL, SNAKE } from './sheep-beast.js';
import { fetchCast, type Cast } from './sheep-doll.js';
import { barnAt, doorAt, ground, inRock, type Field } from './sheep-field.js';
import { Chutes, Crowd, FLOUR, RED, fill, ticks } from './sheep-figures.js';
import { Crowd3 } from './sheep-crowd-fx.js';
import { Dress } from './sheep-dress.js';
import { Fx } from './sheep-fx.js';
import { CHUTE, SEAT, landing, type Ev, type Game } from './sheep-game.js';
import { tiptoe } from './sheep-latch.js';
import { carries } from './sheep-road.js';
import { bow, horizon, sinks } from './sheep-bow.js';
import { Edge, see } from './sheep-glass.js';
import { Loader, rest } from './halley-load.js';
import { paint, sky } from './sheep-land.js';
import { Place } from './sheep-place.js';
import { Set3 } from './sheep-set.js';
import { High3 } from './sheep-high-fx.js';
import { white } from './sheep-flight.js';
import { APART, CALLS, FLIES, GROWS, HOME, HUSH, MANY, SITS, view } from './sheep-high.js';
import { Homes, lookUp, type Home } from './sheep-home.js';
import { fetchKin, type Kin } from './sheep-kin.js';
import { target } from './sheep-siege.js';
import { station } from './sheep-castle.js';

const { sin, cos, hypot, max, min, exp, abs, tan, random } = Math;
/** the three cameras that were tried. ease is the one in the game */
export type Cam = 'steep' | 'low' | 'ease';
const FOV = 40;
/** wolves there are here, the tower with them */
const all = (g: Game) => g.packs.reduce((n, k) => n + k.w.length, 0) + (g.place.tower || !g.place.id ? 10 : 0);
/** so many seconds the cover of the last place waits for the places below it */
const PATIENCE = 4;
export class SheepScene {
  readonly backend: 'webgpu' | 'webgl2';
  readonly load: Loader;
  readonly fx = new Fx();
  mode: Cam = 'ease';
  shakeOn = true;
  /** the beast is to be looked at, on the left of the card */ show = false;
  /** beside the title: how much of the picture is free there; 0 = another card */ room = 0;
  private side = 0;
  /** no words, no people: for the pictures strangers are shown */ bare = false;
  private S = new T.Scene();
  private cam = new T.PerspectiveCamera(FOV, 1.6, 1, 900);
  private sun = new T.DirectionalLight('#fff0dc', 3.5);
  private near: Crowd;
  private far: Crowd;
  private small: Crowd | null = null;
  private edge: Edge;
  private ink: Edge;
  private chutes = new Chutes();
  private dress = new Dress();
  /** what Enzo's own beast wears */ private dress2 = new Dress();
  private spotM: T.Mesh;
  private land = { x: 0, z: 0, on: 0 };
  private wolves: Wolves;
  private dora: Chin;
  private enzo: Chin;
  private place: Place;
  /** the last place: what is in it, and the way home. guest = the place below instead of this one */
  private high: High3 | null = null;
  /** everybody, when they have been home together */ private crowd: Crowd3 | null = null;
  private homes: Homes | null = null;
  private guest: Home | null = null;
  private own!: { place: Place; set: Set3 };
  private warming: Home[] = [];
  private set: Set3;
  private prev: { x: Float32Array; y: Float32Array; z: Float32Array };
  private pd = { x: 0, y: 0, z: 0, ex: 0, ey: 0, ez: 0, px: 0, pz: 0 };
  private t = 0;
  private c = {
    x: 0,
    y: 2,
    z: 0,
    D: 60,
    pit: 0.7,
    lx: 0,
    lz: 0,
    sh: 0,
    kx: 0,
    kz: 0,
    kvx: 0,
    kvz: 0,
    p: 0,
    pv: 0,
    set: false,
    fresh: true,
  };
  private look = new T.Vector3();
  private V = new T.Vector3();
  private baa = 0;
  static async create(canvas: HTMLCanvasElement, g: Game, gl = false, signs = true) {
    const r = new T.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: gl });
    const [cast, kin] = await Promise.all([fetchCast(), g.high || g.crowd ? fetchKin() : null, r.init()]);
    await rest();
    const s = new SheepScene(r, canvas, g, signs, cast);
    await rest();
    if (kin && g.high) await s.last(g, kin);
    else if (kin) s.friends(g, kin);
    return s;
  }
  private constructor(
    private r: T.WebGPURenderer,
    private canvas: HTMLCanvasElement,
    g: Game,
    private signs: boolean,
    cast: Cast,
  ) {
    const cap = g.a.x.length,
      less = g.a.kin.reduce((x, y) => x + y, 0);
    this.prev = { x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap) };
    this.load = new Loader(r);
    this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    r.setPixelRatio(min(window.devicePixelRatio || 1, 1.5));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 0.84;
    const S = this.S,
      haze = new T.Color('#cfeefb');
    S.fog = new T.Fog(haze, 170, 620);
    this.haze = haze;
    const s = this.sun;
    s.castShadow = true;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.radius = 2;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.08;
    S.add(s, s.target, this.dome);
    this.near = new Crowd(cast['sheep-near'], 1300);
    this.far = new Crowd(cast['sheep-far'], 2800);
    this.wolves = new Wolves(cast);
    this.dora = new Chin(cast, true);
    this.enzo = new Chin(cast, false);
    this.wolves.ready(all(g));
    this.f = this.fx.f = g.f;
    this.fx.sea = !g.lake && g.f.isles.length > 0;
    this.place = new Place(g, signs);
    this.set = new Set3(g);
    this.edge = new Edge(cap);
    this.ink = new Edge(cap, '#2a2024', 0.0017, 2.3, 0, 0.66);
    S.add(this.near.mesh, this.far.mesh, this.wolves.root, this.dora.root, this.enzo.root, this.place.root, this.set.root, this.fx.root);
    if (less) {
      this.small = new Crowd(null, less);
      S.add(this.small.mesh);
    }
    // where the bird would come down
    const q = [new T.RingGeometry(0.78, 1, 40), new T.CircleGeometry(0.22, 20)].map((o) => o.rotateX(-Math.PI / 2)),
      lm = new T.MeshBasicNodeMaterial({ color: RED, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    this.spotM = new T.Mesh(q[0], lm);
    this.spotM.add(new T.Mesh(q[1], lm));
    this.spotM.renderOrder = 4;
    this.spotM.frustumCulled = false;
    S.add(this.edge.mesh, this.ink.mesh, this.chutes.mesh, this.spotM, this.dress.root, this.dress2.root);
    this.fx.warm(true);
    bow(S);
    this.light(g);
    this.size();
    this.own = { place: this.place, set: this.set };
    this.keepPrev(g);
  }
  /** from the day on when all of them came home: in every place */
  private friends(g: Game, kin: Kin) {
    if (this.crowd || !g.crowd) return;
    this.crowd = new Crowd3(kin, MANY);
    this.S.add(this.crowd.root);
    bow(this.crowd.root);
    this.woken = false;
    this.calm = 0;
  }
  /** all that the last place needs, and nobody else */
  private async last(g: Game, kin: Kin) {
    this.high = new High3(kin);
    this.woken = false;
    this.calm = 0;
    this.S.add(this.high.root, this.cam);
    this.high.hang(this.cam);
    bow(this.high.root);
    this.piece.n++;
    await rest();
    this.homes = new Homes();
    await this.homes.build((h) => {
      bow(h.place.root);
      bow(h.set.root);
      this.warming.push(h);
      this.piece.n++;
      this.wolves.ready(all(h.g));
    }, g.been);
    this.keepPrev(g);
  }
  /** how far one has got with putting up a place: pieces, of so many; and what the loader had done before */
  private piece = { n: 1, of: 1, made: 0, drawn: 0 };
  /** a place is to be put up: nothing of it stands yet */
  clear() {
    this.piece = { n: 0, of: 1, made: this.load.made, drawn: this.load.drawn };
  }
  /** 0 to 1: so much of the place stands and has its colours */
  get stands() {
    const { n, of, made, drawn } = this.piece,
      L = this.load,
      m = L.made - made,
      d = L.drawn - drawn,
      // (before anything has been asked for nothing is known)
      q = n < of || !d ? 0 : ((L.done - made) * 8 + d) / (m * 8 + d + L.waiting);
    return 0.3 * (n / of) + 0.7 * max(0, min(q, this.high ? 1 - 0.06 * this.warming.length : 1));
  }
  /** everything there is has been drawn once */
  get ready() {
    const { load: L, woken: w } = this;
    // (what belongs to this place has been drawn when it is awake. The ones below may still be on their way: without WebGPU that takes a minute)
    if (this.high) return w && ((L.ready && !this.warming.length) || performance.now() / 1000 - this.since > PATIENCE);
    return L.ready && (!this.crowd || w);
  }
  /** the last place stands, with the way home */
  get whole() {
    return !!this.homes;
  }
  /** each of the places below is drawn once before one flies over it: as many as there is time for behind the cover, the others far under the
   *  ground while the hills are still asleep and the fight goes on. (without WebGPU all of them take half a minute) */
  private calm = 0;
  private woken = false;
  private since = 0;
  private warmed() {
    if (this.crowd && !this.high) {
      this.crowd.warm = !this.woken;
      if (!this.woken && this.load.ready && ++this.calm > 4) this.woken = true;
    }
    if (!this.high) return;
    const h = this.warming[0];
    this.high.warm = !this.woken;
    if (!this.woken) {
      // what belongs to this place comes first
      if (!this.load.ready || ++this.calm < 4) return;
      this.woken = true;
      this.since = performance.now() / 1000;
    }
    if (!h || h === this.guest) return;
    const set = (on: boolean) => {
      this.shows(h.place, h.set, on);
      h.place.root.position.y = h.set.root.position.y = on ? -4000 : 0;
    };
    if (!h.place.root.visible) {
      set(true);
      this.calm = 0;
      h.place.update(h.g, 0.001, this.t);
      h.set.update(h.g, 0.001, this.t);
    } else if (this.load.ready && ++this.calm > 2) {
      set(false);
      this.warming.shift();
    }
  }
  /** (what is not to be seen is not in the scene at all: three would go through every joint of it in every picture) */
  private shows(place: Place, set: Set3, on: boolean) {
    place.root.visible = set.root.visible = on;
    if (on) this.S.add(place.root, set.root);
    else this.S.remove(place.root, set.root);
  }
  /** over a cloud: another place lies below */
  private swap(id: number) {
    const h = this.homes?.of(id) ?? null,
      to = h ?? this.own;
    if (this.place === to.place) return;
    this.shows(this.place, this.set, false);
    this.place = to.place;
    this.set = to.set;
    this.shows(this.place, this.set, true);
    this.place.root.position.y = this.set.root.position.y = 0;
    const i = h ? this.warming.indexOf(h) : -1;
    if (i >= 0) this.warming.splice(i, 1);
    this.guest = h;
  }
  /** the beast and its riders are drawn after the cloud: they are never lost in it */
  private over = false;
  private above(on: boolean) {
    if (this.over === on) return;
    this.over = on;
    for (const r of [this.near.mesh, this.far.mesh, this.dora.root, this.enzo.root, this.dress.root, this.dress2.root, ...this.high!.beast]) r.traverse((o) => (o.renderOrder = on ? 60 : 0));
  }
  private haze!: T.Color;
  private dome = new T.HemisphereLight('#ffffff', '#8fb4d8', 1.9);
  /** sky, sun and shade of a place. Nothing that lies in the shade is ever black */
  private light(g: Game) {
    const C = paint(g);
    (this.S.background as T.Texture | null)?.dispose?.();
    this.S.background = sky(C, !!g.place.night);
    this.haze.set(C.haze);
    this.fx.tint(C.road, C.shade, C.light);
    this.S.fog!.color.copy(this.haze);
    this.sun.color.set(C.sun);
    this.sun.intensity = 2.3 * C.light;
    this.dome.groundColor.set(C.shade);
    this.dome.intensity = 1.9 * C.light;
  }
  size() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  /** how high the ground is there; on a place without ledges it is flat */
  private up(x: number, z: number) {
    return this.f.ledges.length ? ground(this.f, x, z) : 0;
  }
  /** the ground the beast stands on, and the camera's */
  private base = 0;
  private low = 0;
  private f: Field;
  private ly = new Float32Array(0);
  private lp: { x: Float32Array; y: Float32Array; z: Float32Array } = { x: this.ly, y: this.ly, z: this.ly };
  /** the flock with the ground under it. A bull stands on one ground with all its sheep, a snake lies on whatever is there */
  private lifted(g: Game) {
    const { a, b } = g;
    if (!this.f.ledges.length) return { a, prev: this.prev };
    if (this.ly.length !== a.y.length) {
      this.ly = new Float32Array(a.y.length);
      this.lp = { ...this.prev, y: new Float32Array(a.y.length) };
    }
    const { x, y, z } = this.prev;
    for (let i = 0; i < a.n; i++) {
      const one = a.st[i] === SEAT && b.kind !== SNAKE;
      this.ly[i] = a.y[i] + (one ? this.base : this.up(a.x[i], a.z[i]));
      this.lp.y[i] = y[i] + (one ? this.base : this.up(x[i], z[i]));
    }
    return { a: { ...a, y: this.ly }, prev: this.lp };
  }
  /** before each tick: where everybody was */
  keepPrev(g: Game) {
    const { a, dora: d, enzo: e, p } = g,
      cap = a.x.length;
    // (the next place may hold more of them than the one before)
    if (this.prev.x.length !== cap) {
      this.prev = { x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap) };
      this.ly = new Float32Array(0);
    }
    const q = this.prev;
    this.dress.keep(g);
    this.crowd?.keep(g);
    if (g.siege?.on) this.dress2.keep(g.siege.twin);
    if (g.high) this.high?.keep(g);
    q.x.set(a.x);
    q.y.set(a.y);
    q.z.set(a.z);
    this.pd = { x: d.x, y: d.y, z: d.z, ex: e.x, ey: e.y, ez: e.z, px: p.x, pz: p.z };
  }
  private shake(v: number) {
    this.c.sh = min(1.5, max(this.c.sh, v));
  }
  private kick(x: number, z: number) {
    this.c.kvx += x;
    this.c.kvz += z;
  }
  on(e: Ev, g: Game) {
    if (!this.guest) this.set.on(e, g);
    const { fx } = this,
      { p, b, a } = g,
      s = b.q ? (b.kind === SNAKE ? b.q.r * 0.8 : b.q.s) : 1,
      c = cos(p.yaw),
      z = sin(p.yaw);
    switch (e.type) {
      case 'form':
      case 'swap': {
        const R = e.type === 'form' ? g.R : 6 * s;
        fx.ring(p.x, p.z, R * 1.25 + 2, R * 0.3, 0.42, 0.3, 0.16);
        // dust where each of them starts
        for (let i = 0; i < a.n; i += max(3, (a.n / 60) | 0))
          if (a.mine[i]) fx.puff(a.x[i], 0.5, a.z[i], 1, 1.5, 0.34, 0.5, 1.5);
        break;
      }
      case 'stand': {
        const R = 5 * s;
        fx.ring(p.x, p.z, 2 * s, R * 2.1 + 3, 0.5, 0.6, 0.12);
        for (let i = 0; i < 8 + 16 * s; i++) {
          const q = random() * 6.28;
          // small ones raise little dust: one must see what they are
          fx.puff(p.x + cos(q) * R * 0.8, 0.3, p.z + sin(q) * R * 0.6, 0.3 + s * 1.05, 2, 0.5, 0.75, 1.6, cos(q) * 9 * s, sin(q) * 9 * s);
        }
        // the first of all: one goes round it a little, close to it
        if (!this.met && g.place.id === 1 && b.kind === BULL) this.first = 2.4;
        this.met = true;
        const H = b.q!.tall;
        for (let i = 0; i < 6 + 10 * s; i++)
          fx.bit(true, p.x + (random() - 0.5) * 7 * s, H * (0.3 + 0.7 * random()), p.z + (random() - 0.5) * 4 * s, 1, 0.42, 4 + 3 * s);
        this.shake(0.16 + 0.22 * s);
        this.c.pv += 0.5 + 0.35 * s;
        break;
      }
      case 'pour': {
        const k = e.n / 300;
        for (let i = 0; i < 12 + min(40, 24 * k); i++)
          fx.bit(true, p.x + (random() - 0.5) * 8 * (0.5 + k), 1 + random() * 8 * min(2, 0.5 + k), p.z + (random() - 0.5) * 6, 1, 0.45, 8, p.vx * 0.7, p.vz * 0.7);
        this.shake(0.12 + 0.1 * min(2, k));
        break;
      }
      case 'land':
        fx.puff(e.x, 0.4, e.z, 1.2, 2.5, 0.4, 0.5, 1.4);
        break;
      case 'join':
        fx.puff(e.x, 0.6, e.z, 0.9, 2, 0.35, 0.4, 2);
        break;
      case 'lose':
        fx.bit(true, e.x, 1.5, e.z, 5, 0.4, 7);
        break;
      case 'baa': {
        this.baa = 1;
        const hx = p.x + c * 6 * s,
          hz = p.z + z * 6 * s;
        for (let i = 0; i < 3; i++) fx.ring(hx, hz, 1 + i * 2.5 * s, (e.big ? carries(g, e.n) : 9) + i * 5 * s, 0.5 + i * 0.16, 0.55, 0.07, '#ffffff', 0.12 + i * 0.02);
        this.shake(0.12 + 0.32 * min(2, e.n / 300));
        break;
      }
      case 'charge':
        this.shake(0.24 + 0.16 * s);
        this.kick(-c * 9, -z * 9);
        this.c.pv += 1.2;
        fx.ring(p.x, p.z, s, 8 * s + 4, 0.32, 0.45, 0.2);
        for (let i = 0; i < 22; i++) fx.puff(p.x - c * 4 * s, 0.6, p.z - z * 4 * s, 1.2 + s * 0.6, 5, 0.5, 0.8, 3, -c * 12, -z * 12);
        break;
      case 'strike':
        this.shake(0.22);
        this.c.pv += 0.8;
        break;
      case 'flap':
        // the first time it leaves the ground
        if (!this.flown) this.moment = 1.7;
        this.flown = true;
        this.shake(0.25 + 0.1 * s);
        fx.ring(p.x, p.z, 2 * s, 12 * s + 4, 0.45, 0.4, 0.2);
        for (let i = 0; i < 34; i++) {
          const q = random() * 6.28;
          fx.puff(p.x + cos(q) * 3 * s, 0.6, p.z + sin(q) * 3 * s, 1.2 + s * 0.7, 3, 0.5, 0.8, 2, cos(q) * 20, sin(q) * 20);
        }
        fx.bit(true, p.x, 5 * s, p.z, 14, 0.45, 9);
        break;
      case 'chute':
        fx.bit(true, p.x, b.alt + 5, p.z, 50, 0.5, 12);
        this.shake(0.3);
        break;
      case 'leap':
        fx.puff(e.x, 0.6, e.z, 0.8, 3, 0.35, 0.4, 3);
        break;
      case 'grow':
        fx.ring(p.x, p.z, 1, 7 * s + 4, 0.4, 0.5, 0.16);
        this.c.pv += 0.7;
        break;
      case 'gust':
        this.shake(0.55);
        for (let i = 0; i < 46; i++) fx.puff(p.x + (random() - 0.5) * 26, b.alt * random() * 1.6, p.z + (random() - 0.5) * 26, 1.4, 2, 0.5, 0.6, 1, (p.x > g.f.hx ? -1 : p.x < -g.f.hx ? 1 : 0) * 55, (p.z > g.f.hz ? -1 : p.z < -g.f.hz ? 1 : 0) * 55);
        fx.bit(true, p.x, b.alt + 4, p.z, 40, 0.5, 16);
        break;
      case 'gale':
        this.shake(0.8);
        this.kick(-40, 0);
        for (let i = 0; i < 70; i++) fx.puff(p.x + random() * 34, b.alt * random() * 1.6 + 2, p.z + (random() - 0.5) * 30, 1.5, 2, 0.5, 0.7, 1, -75, 0);
        fx.bit(true, p.x, b.alt + 4, p.z, 40, 0.5, 16, -14);
        break;
      case 'plunge':
        this.shake(0.3);
        this.c.pv += 1.6;
        fx.bit(true, p.x, b.alt + 4, p.z, 34, 0.5, 14);
        for (let i = 0; i < 16; i++) fx.puff(p.x + (random() - 0.5) * 18, b.alt + 3, p.z + (random() - 0.5) * 12, 1.6, 6, 0.5, 0.5, 3);
        break;
      case 'slam':
        this.shake(1.3);
        this.kick(0, 22);
        this.c.pv += 2.2;
        this.moment = 1.4;
        fx.ring(e.x, e.z, 3, 40 + 6 * s, 0.6, 1, 0.16);
        fx.ring(e.x, e.z, 1, 26, 0.8, 0.9, 0.24, '#ff2b3d');
        for (let i = 0; i < 54; i++) {
          const q = (i / 54) * 6.28;
          fx.puff(e.x + cos(q) * 5 * s, 0.6, e.z + sin(q) * 4 * s, 1.6 + s * 0.6, 4, 0.5, 1, 3, cos(q) * 34, sin(q) * 34);
        }
        fx.bit(false, e.x, 2, e.z, 24, 0.5, 14);
        break;
      case 'topple':
        this.shake(0.9);
        fx.ring(e.x, e.z, 2, 26, 0.6, 0.8, 0.14);
        for (let i = 0; i < 40; i++) fx.puff(e.x + (random() - 0.5) * 12, random() * 14, e.z + (random() - 0.5) * 12, 2.2, 8, 0.5, 0.9, 4);
        break;
      case 'scatter':
        this.shake(0.7);
        for (let i = 0; i < 26; i++) fx.puff(g.p.x + (random() - 0.5) * 24, 0.6, g.p.z + (random() - 0.5) * 24, 1.6, 7, 0.6, 0.8, 3);
        break;
      case 'heave':
        this.shake(0.4);
        this.kick(0, 7);
        for (let i = 0; i < 10; i++) fx.puff(e.x + (random() - 0.5) * 22, 0.6, e.z - 1, 1.3, 4, 0.5, 0.5, 2);
        fx.bit(false, e.x, 2, e.z + 1, 6, 0.4, 8, 0, 8);
        this.place.clang(g, e.x, e.z, max(0.12, e.left));
        break;
      case 'latch': {
        const o = g.f.doors[e.i];
        fx.ring(o.x, o.z, 1, 9, 0.5, 0.5, 0.1);
        break;
      }
      case 'wake':
        fx.ring(e.x, e.z, 1, 6, 0.35, 0.7, 0.18, '#ff2b3d');
        break;
      case 'camp':
        this.wide = 3.6;
        this.moment = 1.1;
        // the whole mountain is up
        this.shake(1.4);
        this.c.pv += 2.4;
        fx.ring(p.x, p.z, 4, 90, 1, 1, 0.1);
        fx.ring(p.x, p.z, 2, 60, 1.1, 0.9, 0.16, '#ff2b3d');
        for (let i = 0; i < 60; i++) fx.puff(p.x + (random() - 0.5) * 60, 0.8, p.z + (random() - 0.5) * 50, 2, 12, 0.5, 1, 4);
        break;
      case 'spill':
        this.shake(0.3);
        this.moment = 1.5;
        this.c.pv += 0.8;
        for (let i = 0; i < 24; i++) fx.puff(e.x + (random() - 0.5) * 26, 0.5, e.z + random() * 5, 1.6, 4, 0.5, 0.9, 3, 0, 14);
        break;
      case 'brolly':
        fx.ring(e.x, e.z, 1, 8, 0.4, 0.5, 0.2);
        fx.bit(true, e.x, 2, e.z, 8, 0.4, 8);
        break;
      case 'munch':
        fx.puff(e.x, 0.8, e.z, 0.7, 2, 0.4, 0.4, 2);
        fx.bit(true, e.x, 1, e.z, 2, 0.34, 6);
        break;
      case 'faint':
        this.shake(0.2);
        fx.ring(e.x, e.z, 1, 7, 0.4, 0.5, 0.2);
        for (let i = 0; i < 8; i++) fx.puff(e.x + (random() - 0.5) * 4, 0.4, e.z + (random() - 0.5) * 3, 1.2, 4, 0.5, 0.6, 2);
        break;
      case 'grab':
        fx.bit(true, e.x, 1.6, e.z, 6, 0.4, 6);
        break;
      case 'toy': {
        const q = g.toys[e.i];
        fx.ring(e.x, e.z, 1, 8, 0.35, 0.4, 0.14);
        if (q.kind === 'fire') for (let i = 0; i < 26; i++) fx.bit(false, e.x, 2 + random() * 3, e.z, 1, 0.22, 16);
        for (let i = 0; i < 5; i++) fx.puff(e.x + (random() - 0.5) * 5, 0.5, e.z + (random() - 0.5) * 3, 1.1, 4, 0.5, 0.5, 3);
        break;
      }
      case 'hook':
        this.shake(0.25);
        fx.ring(e.x, e.z, 1, 8, 0.35, 0.6, 0.2);
        break;
      case 'pluck':
        fx.puff(e.x + 2.5, 1, e.z, 1.2, 4, 0.5, 0.5, 4);
        fx.bit(true, e.x + 2.5, 2, e.z, 3, 0.35, 8);
        break;
      case 'unbolt':
        this.shake(0.4);
        fx.bit(false, e.x, 3, e.z, 10, 0.5, 10);
        for (let i = 0; i < 8; i++) fx.puff(e.x + (random() - 0.5) * 16, 1 + random() * 3, e.z, 1.5, 4, 0.5, 0.6, 3);
        break;
      case 'penned':
        this.shake(0.15);
        for (let i = 0; i < 10; i++) fx.puff(e.x + (random() - 0.5) * 8, 0.6, e.z + (random() - 0.5) * 8, 1.4, 5, 0.5, 0.6, 3);
        break;
      case 'touch':
        this.shake(0.2 + 0.2 * s);
        fx.ring(p.x, p.z, 1.5 * s, 9 * s + 3, 0.4, 0.45, 0.14);
        for (let i = 0; i < 24; i++) {
          const q = random() * 6.28;
          fx.puff(p.x + cos(q) * 2 * s, 0.6, p.z + sin(q) * 2 * s, 1.2 + s * 0.6, 3, 0.5, 0.7, 2, cos(q) * 13, sin(q) * 13);
        }
        break;
      case 'clang':
        this.shake(0.75);
        this.kick(-c * 14, -z * 14);
        fx.bit(false, e.x, 4, e.z, 12, 0.6, 12, -c * 6, -z * 6);
        fx.bit(true, e.x, 5, e.z, 10, 0.45, 9);
        for (let i = 0; i < 12; i++) fx.puff(e.x, 2 + random() * 4, e.z, 1.8, 7, 0.5, 0.6, 3);
        if (e.left < 1) this.place.clang(g, e.x, e.z, e.left);
        break;
      case 'break':
        this.shake(1.25);
        this.moment = 1.3;
        this.kick(c * 26, z * 26);
        this.c.pv += 2.6;
        fx.ring(e.x, e.z, 2, 44, 0.6, 1, 0.16);
        fx.ring(e.x, e.z, 1, 30, 0.8, 0.9, 0.24, '#ff2b3d');
        fx.bit(false, e.x, 3.5, e.z, 80, 1.15, 19, c * 16, z * 16);
        for (let i = 0; i < 60; i++) fx.puff(e.x + (random() - 0.5) * 16, random() * 6, e.z + (random() - 0.5) * 16, 2.6 + random() * 2, 12, 0.5, 1.2, 6);
        this.place.burst(e.i);
        // a mill is full of flour
        if (g.f.barns.some((q) => q.door === e.i && q.tall && !q.stone)) {
          FLOUR.value = 1;
          fx.flour = true;
          for (let i = 0; i < 95; i++) fx.puff(e.x + (random() - 0.5) * 26, random() * 14, e.z + (random() - 0.5) * 20, 2.4 + random() * 2.6, 26, 0.5, 1.5, 9);
          fx.flour = false;
        }
        break;
      case 'enlist':
        fx.ring(e.x, e.z, 1, 16, 0.5, 0.7, 0.16);
        for (let i = 0; i < 10; i++) fx.puff(e.x + (random() - 0.5) * 12, 0.5, e.z + (random() - 0.5) * 8, 1.2, 3, 0.4, 0.5, 2);
        break;
      case 'thump':
        fx.ring(e.x, e.z, 1, 14, 0.4, 0.5, 0.14);
        this.shake(0.12);
        break;
      case 'lob':
        for (let i = 0; i < 6; i++) fx.puff(e.x, 6 + random() * 3, e.z, 1, 4, 0.4, 0.4, 3);
        break;
      case 'splat':
        this.shake(0.3);
        fx.ring(e.x, e.z, 1, 9, 0.35, 0.7, 0.2);
        fx.bit(false, e.x, 0.8, e.z, 14, 0.4, 9);
        for (let i = 0; i < 10; i++) fx.puff(e.x + (random() - 0.5) * 5, 0.5, e.z + (random() - 0.5) * 5, 1.3, 5, 0.5, 0.5, 3);
        break;
      case 'wreck': {
        const big = e.i === 3 ? 1.6 : 1;
        this.shake(0.9 * big);
        this.kick(c * 14, z * 14);
        this.c.pv += 1.6;
        if (e.i === 3) this.moment = 1.8;
        fx.ring(e.x, e.z, 2, 30 * big, 0.55, 1, 0.16);
        fx.ring(e.x, e.z, 1, 20 * big, 0.7, 0.9, 0.24, '#ff2b3d');
        fx.bit(false, e.x, 3.5, e.z, 34 * big, 0.8, 15, c * 9, z * 9);
        for (let i = 0; i < 30 * big; i++) fx.puff(e.x + (random() - 0.5) * 12, random() * 6, e.z + (random() - 0.5) * 12, 2.2, 9, 0.5, 0.9, 5);
        break;
      }
      case 'merge':
        this.shake(0.2);
        fx.ring(e.x, e.z, 2, 30, 0.8, 0.7, 0.12);
        break;
      case 'inside':
        if (e.i === 3) for (let i = 0; i < 26; i++) fx.puff(e.x + (random() - 0.5) * 26, 1 + random() * 6, e.z - 4, 2, 9, 0.5, 0.8, 5);
        if (e.i > 1) fx.ring(e.x, e.z, 1, 14, 0.4, 0.6, 0.14);
        this.shake(e.i === 3 ? 0.5 : 0.12);
        break;
      case 'down':
        this.shake(0.6);
        for (let i = 0; i < 34; i++) fx.puff(e.x + (random() - 0.5) * 18, 0.6, e.z + 9 + (random() - 0.5) * 6, 1.8, 7, 0.5, 0.8, 4, 0, 10);
        break;
      case 'lift':
        this.shake(0.2);
        break;
      case 'plate':
        this.shake(0.35);
        fx.ring(e.x, e.z, 7, 16, 0.4, 0.8, 0.14, '#ff2b3d');
        for (let i = 0; i < 16; i++) fx.puff(e.x + cos(i) * 8, 0.4, e.z + sin(i) * 8, 1.1, 3, 0.5, 0.5, 2);
        break;
      case 'boing':
        this.shake(0.5);
        this.kick(0, 24);
        fx.bit(true, p.x, b.alt + 4, p.z, 30, 0.5, 14);
        break;
      case 'breath':
        this.moment = 1.2;
        this.shake(0.3);
        for (const [r0, r1] of [[2, 34], [1, 22], [0.5, 12]] as const) fx.ring(e.x, e.z, r0, r1, 0.8, 0.9, 0.12, '#ffcf3a');
        for (let i = 0; i < 44; i++) fx.bit(i % 2 > 0, e.x + (random() - 0.5) * 16, 2 + random() * 4, e.z + (random() - 0.5) * 10, 1, 0.5, 15);
        break;
      case 'manners':
        for (let i = 0; i < 8; i++) fx.puff(e.x, 1, e.z + 2, 1, 4, 0.4, 0.5, 2);
        break;
      case 'eye':
        this.shake(0.4);
        break;
      case 'howl':
        this.shake(1.1);
        fx.ring(e.x, e.z, 8, 80, 1, 0.7, 0.08);
        break;
      case 'stomp':
        this.shake(1.5);
        this.c.pv += 2;
        fx.ring(e.x, e.z, 4, 50, 0.6, 1, 0.16);
        fx.ring(e.x, e.z, 2, 32, 0.8, 0.9, 0.22, '#ff2b3d');
        for (let i = 0; i < 60; i++) fx.puff(e.x + cos(i) * (4 + (i % 7) * 2), 0.6, e.z + sin(i) * (4 + (i % 7) * 2), 2.6, 5, 0.6, 1.2, 4, cos(i) * 26, sin(i) * 26);
        break;
      case 'fast':
        for (let i = 0; i < 14; i++) fx.bit(false, e.x + (random() - 0.5) * 10, 1, e.z + (random() - 0.5) * 8, 1, 0.6, 14);
        break;
      case 'bonk':
        this.shake(1);
        fx.bit(true, e.x, 6, e.z, 40, 0.5, 18);
        for (let i = 0; i < 26; i++) fx.puff(e.x + (random() - 0.5) * 14, random() * 8, e.z + (random() - 0.5) * 14, 2, 7, 0.5, 0.8, 4);
        break;
      case 'puff':
        this.shake(0.5);
        break;
      case 'mock':
      case 'becomes':
        for (let i = 0; i < 24; i++) fx.puff(e.x + (random() - 0.5) * 34, random() * 14, e.z + (random() - 0.5) * 24, 2.4, 6, 0.4, 0.9, 4);
        break;
      case 'torn':
        this.shake(1.3);
        this.moment = 1.2;
        this.c.pv += 2;
        fx.ring(e.x, e.z, 3, 44, 0.6, 1, 0.16);
        for (let i = 0; i < 44; i++) fx.puff(e.x + (random() - 0.5) * 14, 2 + random() * 14, e.z + (random() - 0.5) * 14, 2, 10, 0.5, 1, 6);
        fx.bit(false, e.x, 8, e.z, 40, 0.5, 18);
        break;
      case 'apart':
        this.shake(0.9);
        for (let i = 0; i < 60; i++) fx.puff(e.x + (random() - 0.5) * 50, random() * 26, e.z + (random() - 0.5) * 40, 3, 7, 0.4, 1.4, 4);
        break;
      case 'woof':
        fx.puff(e.x, 0.4, e.z + 1, 0.7, 2, 0.4, 0.5, 2);
        break;
      case 'softly':
        for (let i = 0; i < 3; i++) fx.ring(e.x, e.z, 1, 16 + 9 * i, 1.2 + 0.4 * i, 0.4, 0.05, '#ffcf3a');
        break;
      case 'duck':
        fx.ring(e.x, e.z + 10, 2, 40, 0.5, 0.6, 0.08);
        break;
      case 'friend':
        fx.ring(e.x, e.z, 40, 4, 2.4, 0.6, 0.06, '#ffcf3a');
        break;
      case 'away':
        this.shake(0.8);
        fx.ring(p.x, p.z, 6, 80, 1, 0.8, 0.12);
        for (let i = 0; i < 70; i++) fx.puff(p.x + (random() - 0.5) * 50, 0.6, p.z + (random() - 0.5) * 40, 3, 6, 0.6, 1.4, 4, (random() - 0.5) * 60, (random() - 0.5) * 60);
        break;
      case 'cloud':
        this.fx.clear();
        this.swap(e.i);
        break;
      case 'home10':
        this.shake(1.2);
        fx.ring(e.x, e.z, 6, 70, 0.9, 1, 0.14);
        for (let i = 0; i < 60; i++) fx.puff(e.x + (random() - 0.5) * 40, 0.8, e.z + (random() - 0.5) * 30, 3, 8, 0.6, 1.2, 4);
        for (let i = 0; i < 50; i++) fx.bit(i % 2 > 0, e.x + (random() - 0.5) * 50, 4 + random() * 20, e.z + (random() - 0.5) * 20, 1, 0.6, 18);
        break;
      case 'crackle':
        this.shake(0.06 + 0.12 * e.v);
        break;
      case 'knock':
        // from below: a ring on the ice, three times
        for (let i = 0; i < 3; i++) fx.ring(e.x, e.z, 1 + i, 12 + i * 5, 0.5 + 0.18 * i, 0.8, 0.12, '#4f9fb0');
        this.shake(0.16);
        break;
      case 'plop': {
        const big = e.n ? 1 : 0.55;
        this.shake(0.8 * big);
        this.kick(0, -9 * big);
        if (e.n) this.moment = 1.1;
        fx.ring(e.x, e.z, 2, 34 * big, 0.6, 1, 0.16);
        fx.ring(e.x, e.z, 1, 22 * big, 0.8, 0.9, 0.2, '#2f93ad');
        for (let i = 0; i < 46 * big; i++) {
          const q = random() * 6.28,
            o = random() * 9 * big;
          fx.puff(e.x + cos(q) * o, 0.5 + random() * 3, e.z + sin(q) * o, 1.4 + random() * 1.4, 9, 0.75, 0.9, 13 + random() * 15);
        }
        break;
      }
      case 'net':
        fx.bit(false, e.x, 3, e.z, 26, 0.5, 13);
        break;
      case 'cube':
        for (let i = 0; i < 5; i++) fx.puff(e.x, 1 + random() * 2, e.z, 0.9, 5, 0.6, 0.5, 5);
        break;
      case 'eyes':
        fx.ring(e.x, e.z, 2, 12, 0.9, 0.7, 0.12, '#ffffff', -2.2);
        break;
      case 'rise':
      case 'bridge':
        this.shake(e.type === 'rise' ? 0.45 : 0.6);
        for (let i = 0; i < 40; i++) fx.puff(e.x + (random() - 0.5) * (e.type === 'rise' ? 14 : 46), -1, e.z + (random() - 0.5) * 16, 1.6 + random(), 6, 0.7, 0.9, 11 + random() * 10);
        break;
      case 'crush':
        this.place.flat(e.i);
        this.shake(0.5);
        fx.bit(false, e.x, 2, e.z, 26, 0.7, 13, c * 12, z * 12);
        for (let i = 0; i < 14; i++) fx.puff(e.x + (random() - 0.5) * 12, 0.8, e.z + (random() - 0.5) * 8, 1.6, 6, 0.5, 0.7, 3);
        break;
      case 'skid':
        fx.ring(p.x, p.z, 2 * s, 9 * s + 3, 0.4, 0.5, 0.14);
        for (let i = 0; i < 26; i++) {
          const q = (i / 26) * 6.28;
          fx.puff(p.x + cos(q) * 4 * s, 0.5, p.z + sin(q) * 3 * s, 1.2 + s * 0.5, 4, 0.5, 0.7, 2, c * 14 + cos(q) * 6, z * 14 + sin(q) * 6);
        }
        break;
      case 'thousand':
        this.shake(0.5);
        this.moment = 1;
        fx.ring(g.ax, g.az, 2, 40, 0.8, 0.9, 0.12, '#ffcf3a');
        for (let i = 0; i < 40; i++) fx.bit(i % 2 > 0, g.ax + (random() - 0.5) * g.R * 2, 2 + random() * 3, g.az + (random() - 0.5) * g.R * 2, 1, 0.5, 14);
        break;
      case 'huh':
        switch (e.what) {
          case 'graze':
            fx.bit(false, e.x, 0.8, e.z, 9, 0.34, 9);
            fx.puff(e.x, 0.6, e.z, 1.2, 4, 0.45, 0.5, 3);
            break;
          case 'lick':
            fx.ring(e.x, e.z, 0.5, 6, 0.4, 0.6, 0.2);
            break;
          case 'room':
            fx.ring(e.x, e.z, 2 * s, 7 * s + 3, 0.35, 0.4, 0.16);
            break;
          case 'beside':
            fx.ring(e.x, e.z, 4, 20, 0.7, 0.9, 0.16, '#ff2b3d');
            break;
          case 'lever':
            this.shake(0.4);
            for (let i = 0; i < 8; i++) fx.puff(e.x, 5 + random() * 4, e.z, 1.2, 6, 0.4, 0.5, 4);
            break;
          case 'shiver':
            for (let i = 0; i < 3; i++) fx.puff(e.x + (random() - 0.5) * 3, 3 + random() * 2, e.z, 0.6, 3, 0.4, 0.4, 3);
            break;
        }
        break;
      case 'birds':
        for (let i = 0; i < 10; i++) fx.puff(p.x + (random() - 0.5) * 60, 1, p.z - 40 - random() * 14, 1.1, 3, 0.4, 0.6, 5);
        break;
      case 'rumble':
        this.shake(0.75);
        for (let i = 0; i < 30; i++) fx.puff(p.x + (random() - 0.5) * 120, 3, p.z - 62 - random() * 22, 2.6, 5, 0.5, 1.5, 5);
        break;
      case 'white':
        this.shake(0.6);
        break;
      case 'great':
        this.shake(1.2);
        this.c.pv -= 0.8;
        break;
      case 'over':
        this.shake(1.1);
        this.kick(0, 12);
        for (let i = 0; i < 60; i++) fx.puff(p.x + (random() - 0.5) * 90, 2 + random() * 9, p.z - 14 + random() * 26, 2.6, 6, 0.6, 1, 4, (random() - 0.5) * 10, 34);
        break;
      case 'split':
        this.shake(1.5);
        this.c.pv += 2;
        fx.ring(p.x, p.z - 12, 4, 90, 1, 1, 0.12);
        for (let i = 0; i < 90; i++) {
          const q = i % 2 ? 1 : -1;
          fx.puff(p.x + q * random() * 20, random() * 18, p.z - 26 - random() * 10, 3.4, 9, 0.6, 1.5, 8, q * (24 + random() * 46), 12);
        }
        break;
      case 'rolled':
        this.shake(0.8);
        for (let i = 0; i < 26; i++) fx.puff(e.x + (random() - 0.5) * 12, 1 + random() * 3, e.z, 2, 8, 0.6, 0.9, 6);
        break;
      case 'landed':
        this.shake(0.4);
        fx.ring(e.x, e.z, 1, 12, 0.4, 0.6, 0.16);
        for (let i = 0; i < 22; i++) fx.puff(e.x + (random() - 0.5) * 6, 1 + random() * 2, e.z, 1.5, 10, 0.6, 0.8, 7);
        fx.bit(true, e.x, 2, e.z, 16, 0.5, 11);
        break;
      case 'solo':
        fx.ring(e.x, e.z, 1, 7, 0.35, 0.6, 0.18);
        break;
      case 'lamb':
        fx.puff(e.x, 0.7, e.z, 0.9, 3, 0.4, 0.4, 3);
        fx.ring(e.x, e.z, 0.5, 4, 0.3, 0.7, 0.2);
        break;
      case 'home':
        fx.ring(p.x, p.z, 1, 14, 0.45, 0.6, 0.14);
        break;
      case 'tear':
        this.shake(1);
        this.moment = 0.8;
        for (let i = 0; i < 60; i++) fx.puff(-g.f.hx + (i / 60) * 2 * g.f.hx, 0.5, e.z + (random() - 0.5) * 16, 2, 5, 0.6, 1, 8);
        break;
      case 'pull':
        fx.ring(e.x, e.z, 1, 9, 0.4, 0.8, 0.16, '#ff2b3d');
        break;
      case 'sledge':
        for (let i = 0; i < 14; i++) fx.puff(e.x + (random() - 0.5) * 8, 0.6, e.z + (random() - 0.5) * 6, 1.3, 5, 0.5, 0.6, 4);
        break;
      case 'skifall':
      case 'snowman':
        this.shake(0.25);
        for (let i = 0; i < 24; i++) fx.puff(e.x, 1 + random() * 6, e.z, 1.5, 9, 0.6, 0.8, 7);
        break;
      case 'echo':
        fx.ring(p.x, p.z, 10 * s, 70, 1.5, 0.35, 0.05);
        break;
      case 'bump':
        fx.puff(e.x, 1.2, e.z, 1.5, 4, 0.5, 0.5, 2);
        fx.bit(false, e.x, 1.4, e.z, 4, 0.35, 6 + e.v * 0.15);
        this.shake(0.12 + min(0.3, e.v * 0.007));
        break;
      case 'shy':
        this.shake(0.1);
        break;
      case 'bell':
        fx.ring(g.bells[e.i].x, g.bells[e.i].z, 2, 34, 0.9, 1, 0.12, '#ff2b3d');
        fx.ring(g.bells[e.i].x, g.bells[e.i].z, 1, 22, 1.2, 0.8, 0.1);
        this.shake(0.3);
        break;
      case 'yelp':
      case 'flee':
        fx.puff(e.x, 1.4, e.z, 1.8, 5, 0.5, 0.6, 3);
        break;
      case 'bite':
        fx.bit(true, e.x, 1.6, e.z, 8, 0.4, 8);
        break;
    }
  }
  /** is any of them really behind something? */
  private hides(g: Game) {
    const { a, b } = g,
      { x, y, z } = this.cam.position;
    let n = 0;
    const L: number[] = [];
    // a score of them, others in each picture, so that nobody is forgotten for long
    const all: number[] = [];
    for (let i = 0; i < a.n; i++) if (b.on ? a.st[i] === SEAT : a.mine[i]) all.push(i);
    const jump = max(1, Math.floor(all.length / 18));
    for (let i = (this.turn++ * 5) % jump; i < all.length; i += jump) L.push(all[i]);
    for (const i of L) if (this.place.hides(a.x[i], a.y[i] + 0.9 + this.up(a.x[i], a.z[i]), a.z[i], x, y, z)) n++;
    this.hid += ((n > 1 ? 1 : n ? 0.6 : 0) - this.hid) * 0.2;
    if (this.hid > 0.35) this.win = true;
    if (this.hid < 0.06) this.win = false;
    return this.win;
  }
  /** the castle comes down: dust and a thud wherever a tower lands, and the picture stays on it */
  private rubble(g: Game, dt: number) {
    const v = g.castle?.fall ?? 0;
    if (!v || v > 6) return;
    const { x, z } = g.f.gate;
    for (const [t, dx, dz] of [[1.2, -48, -4], [1.8, -34, 0], [2.3, -14, -8], [2.6, 48, -4], [3.1, 34, 0], [3.5, 14, -8], [4.3, 0, -26]] as const)
      if (v >= t && v - dt < t) {
        this.shake(t > 4 ? 1.4 : 0.7);
        for (let i = 0; i < (t > 4 ? 46 : 22); i++) this.fx.puff(x + dx + (random() - 0.5) * 26, 1 + random() * 5, z - 11 + dz + (random() - 0.5) * 16, 3 + random() * 2, 11, 0.5, 1.5, 7);
        this.fx.ring(x + dx, z - 8 + dz, 3, 34, 0.7, 0.7, 0.12);
      }
  }
  private own10 = { x: 0, z: 0 };
  private shot = 0;
  /** seconds more of standing low and close: something big has happened */ private moment = 0;
  private flown = false;
  /** seconds more of looking at the first beast of all, and how far one has gone round it */ private first = 0;
  private met = false;
  private round = 0;
  /** seconds more of seeing the whole camp */ private wide = 0;
  private turn = 0;
  private hid = 0;
  private win = false;
  private camera(g: Game, dt: number, u: number) {
    const { b, p, f } = g,
      c = this.c,
      on = b.on && b.q,
      s = on ? (b.kind === SNAKE ? b.q!.r * 0.8 : b.q!.s) : 0,
      px = this.pd.px + (p.x - this.pd.px) * u,
      pz = this.pd.pz + (p.z - this.pd.pz) * u,
      // how much must be seen, up and down the screen
      loose = 13 + g.R * 0.86,
      // under the parachutes the camera comes down with them
      hang = g.drop > 0 ? g.dora.y : 0,
      high = on ? 5 + (b.kind === SNAKE ? b.q!.len * 0.24 + 5 : b.q!.tall * 0.95) : 0,
      crack = inRock(f, p.x, p.z);
    let pit, half, ty;
    if (this.mode === 'steep') {
      pit = 0.98;
      half = on ? max(high, loose * 0.8) : loose;
      ty = 1.5;
    } else if (this.mode === 'low') {
      pit = 0.3;
      half = on ? high : loose * 0.8;
      ty = on ? b.q!.tall * 0.4 : 1.5;
    } else {
      // loose: from high enough to see the flock as a whole; standing: lower and nearer
      pit = on ? (b.kind === SNAKE ? 0.5 : 0.36) : 0.6;
      half = on ? max(high, loose * 0.46) : loose + hang * 0.45;
      ty = on ? b.q!.tall * 0.36 + b.alt * 0.55 : 1.5 + hang * 0.75;
    }
    // (everybody in the air: with both ears, and the ground they fly over)
    if (on && b.all && b.alt > 0) {
      const k = min(1, b.alt / 12);
      half *= 1 + 0.26 * k;
      ty += b.alt * 0.28;
    }
    // a dam is pushed from above, or it would hide those who push
    const dam = f.doors.find((q) => q.how === 'push' && !q.open && abs(q.z - p.z) < 26 && p.z < q.z + 2);
    // in a pen without a roof one looks down over the fence: whoever stands there stands free
    const pen = on && this.mode === 'ease' ? barnAt(f, p.x, p.z) : null;
    if (pen && !pen.roof) pit = max(pit, 0.86);
    if (dam && !on) pit = max(pit, 0.95);
    if (crack && this.mode !== 'low') {
      // the walls of the crack would stand in the way
      pit = 1.02;
      half = max(half, crack === 2 ? 27 : 23);
    }
    // off the island: beside the bird, all the way over
    const away = !!g.place.off && g.out > 0;
    if (away && on && !this.show) {
      half = b.q!.tall * 1.05 + 13;
      pit = 0.24;
      ty = b.q!.tall * 0.3 + b.alt * 0.8;
    } else if (g.out > 0 && !this.show) {
      // the end: from far back one sees all of them pour through the gate
      half = 36;
      pit = 0.62;
      ty = 3;
    }
    // a whole camp flees: from far back, and most of it lies behind them
    if (this.show && b.q) half = b.q.tall * (1.12 + (this.room ? 0.12 : 0)) + 5;
    // beside the title the card is wider, and the beast has what is left of the picture: all of it, head and tail
    let mid = 0;
    if (this.show && this.room && b.q) {
      let l = 1e9,
        r = -1e9;
      // (as long as they come running in, it is as long as it will be)
      if (!b.on || b.t < b.T) {
        l = p.x - b.q.tall * 0.72;
        r = p.x + b.q.tall * 0.72;
      } else
        for (let i = 0; i < g.a.n; i++)
          if (g.a.mine[i]) {
            l = min(l, g.a.x[i]);
            r = max(r, g.a.x[i]);
          }
      // (its horns, its bill and the tip of its nose are nobody's seat)
      const nose = b.q.tall * (b.kind === SNAKE ? 0.4 : b.kind === BULL ? 0.2 : 0.34) + 1;
      if (cos(p.yaw) < 0) l -= nose;
      else r += nose;
      // (a long snake would be a thread: her tail may hang out of the picture)
      const w = max(0, r - l - 58) * 0.7;
      if (cos(p.yaw) < 0) r -= w;
      else l += w;
      mid = (l + r) / 2 - p.x;
      // (a wing on this side of it is nearer, and so wider)
      half = max(b.q.tall * 0.8 + 3, ((r - l + 5) * (b.kind === BULL ? 1.03 : 1.14)) / (2 * this.cam.aspect * this.room));
    }
    // Dora out there by herself, and the bull that waits: both, and she in the middle
    const alone = g.slope && !g.out && !this.show && (g.slope.out > 0 || g.slope.roll?.dora) ? g.slope.d : null;
    if (alone) {
      half = max(24, 15 + hypot(alone.x - p.x, (alone.z - p.z) * 1.15) * 0.5);
      pit = 0.6;
      ty = 3;
    }
    // he works in the kitchen: from high enough, and his room in the middle, so that her bull covers none of it
    const mate = g.castle && g.castle.stage > 0 && g.castle.stage < 4 && !g.out && !this.show && hypot(p.x - g.siege!.def.mid.x, p.z - g.siege!.def.mid.z) < 60 ? station(g.castle) : null;
    if (mate) {
      half = max(half, 40);
      pit = 0.66;
      ty = 3;
    }
    // the greatest of all: down low, so that it stands over them
    const wall = !!g.slope && !g.out && g.slope.big > 0 && g.slope.split < 3;
    if (wall) {
      half = max(36, high * 1.25 + 6);
      pit = 0.2;
      ty = b.on ? b.q!.tall * 0.55 : 8;
    }
    if (g.slope?.roll && !g.slope.roll.dora) half = max(half, 34);
    // the whole castle at once, from low down, until the door in it is open
    const falls = !!g.castle && g.castle.fall > 0 && g.castle.fall < 6.6 && !g.out && !this.show;
    if (falls) {
      half = 41;
      pit = 0.3;
      ty = 15;
    }
    const all = this.wide > 0 && !g.out;
    this.wide = max(0, this.wide - dt);
    if (all) {
      half = 62;
      pit = 0.6;
      ty = 2;
    }
    // the last place has a picture for everything
    const v10 = g.high && (!this.show || g.high.stage === HOME) ? view(g) : null;
    if (v10) {
      half = v10.half * (this.show ? 1.25 : 1);
      pit = v10.pit;
      ty = v10.y - (v10.low ?? 0);
    }
    // something big has happened: for a moment one stands down there, close to it
    if (this.moment > 0 && !g.out && !crack && !this.show && !falls && !v10) {
      half *= all ? 0.4 : 0.8;
      pit = min(pit, 0.25);
    }
    this.moment = max(0, this.moment - (g.stop ? 0 : dt));
    this.first = on && !crack && !this.show ? max(0, this.first - dt) : 0;
    const near1 = this.first > 0;
    if (near1) {
      half = high * 0.74;
      pit = 0.26;
      ty = b.q!.tall * 0.5;
    }
    // the tower: one must see it to believe it
    const T0 = g.packs.find((k) => k.tower)?.home,
      dT = T0 ? hypot(T0.x - p.x, T0.z - p.z) : 99,
      tw = T0 && dT < 48 && !g.out ? 1 : 0;
    if (tw) half = max(half, 19 + dT * 0.12);
    // a shut door is what one came for: it stays in the picture, and so does the ring where the bird will come down
    const foe = g.siege ? target(g) : g.lake?.seen ? { x: g.lake.def.east + 8, z: g.lake.def.pier.z - 16 } : null,
      dr = foe && hypot(foe.x - p.x, foe.z - p.z) < 44 ? foe : doorAt(f, p.x, p.z),
      dd = !dr || g.done || crack || away || this.room ? 99 : hypot(dr.x - p.x, dr.z - p.z),
      dk = max(0, 1 - max(0, dd - 16) / 18),
      sx = dk ? (dr!.x - p.x) * 0.45 * dk : 0,
      sz = dk ? (dr!.z - p.z) * 0.45 * dk : 0,
      o3 = this.land.on > 0.3 ? this.land : null;
    if (dk) half = max(half, 17 + dd * 0.35 * dk);
    if (o3) half = max(half, min(38, max(12 + abs(o3.z - p.z) * 0.8, 10 + abs(o3.x - p.x) * 0.45)));
    const v = hypot(p.vx, p.vz),
      ch = b.deed === 1 && b.dt > 0.15,
      lead = min(0.55, 0.5 * (half / 30)) * (ch ? 1.3 : 1),
      kl = 1 - exp(-dt * 2.6),
      end = g.out > 0 && !this.show && !(away && on) && !v10;
    // a little ahead of where they run
    // (the snake is so long that its middle must be in the picture, not its head)
    const tail = on && b.kind === SNAKE && !crack ? min(16, b.q!.len * 0.22) : 0,
      go = tail ? 0.45 : 1;
    c.lx += ((this.show && this.room ? mid : end || all || wall ? 0 : falls ? f.gate.x - p.x : alone ? (alone.x - p.x) * 0.62 : mate ? (mate.x + 6 - p.x) * 0.6 : tw ? (T0!.x - p.x) * 0.4 : dk ? sx + p.vx * lead * 0.3 : o3 ? (o3.x - p.x) * 0.42 : p.vx * lead * 0.8 * go - cos(p.yaw) * tail) - c.lx) * kl;
    c.lz += ((end ? 0 : all ? 34 : wall ? -16 : falls ? f.gate.z - 8 - p.z : alone ? (alone.z - p.z) * 0.62 : mate ? (mate.z - p.z) * 0.38 : tw ? (T0!.z - p.z) * 0.4 - 3 : dk ? sz + p.vz * lead * 0.3 : o3 ? (o3.z - p.z) * (o3.z > p.z ? 0.62 : 0.42) : p.vz * lead * (p.vz > 0 ? 1.25 : 0.8) * go - sin(p.yaw) * tail) - c.lz) * kl;
    // (another shot begins with a cut)
    const shot = v10 && 'shot' in v10 ? 1 : 0,
      cut = (v10?.k && v10.k > 20) || (!!v10 && shot !== this.shot);
    this.shot = shot;
    if (v10) {
      const q = 1 - exp(-dt * (v10.k ?? 2.4));
      // (while it flies the way ahead of it is all that changes)
      c.lx = this.own10.x += (v10.x - p.x - this.own10.x) * (cut ? 1 : q);
      c.lz = this.own10.z += (v10.z - p.z - this.own10.z) * (cut ? 1 : q);
    } else this.own10 = { x: c.lx, z: c.lz };
    const D = half / tan((FOV * Math.PI) / 360),
      first = !c.set;
    c.set = true;
    const k = (r: number) => (first || cut ? 1 : 1 - exp(-dt * r));
    // comes nearer quickly, goes back slowly: ten presses in a row do not pump
    c.D += (D - c.D) * k(D < c.D ? 3.4 : all ? 5 : 1.7);
    c.pit += (pit - c.pit) * k(pit < c.pit ? 3.4 : 1.8);
    c.y += (ty - c.y) * k(4);
    if (v10?.low !== undefined) this.low += (v10.low - this.low) * k(20);
    else this.low += (this.up(end ? f.gate.x : px, end ? f.gate.z : pz) - this.low) * k(3.2);
    c.x += ((end ? f.gate.x - 2 * f.gate.ux : px) - c.x) * k(end ? 2.2 : 14);
    c.z += ((end ? f.gate.z - 2 * f.gate.uz : pz) - c.z) * k(end ? 2.2 : 14);
    const n = max(1, Math.ceil(dt / 0.008)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      c.kvx += (-c.kx * 380 - c.kvx * 20) * h;
      c.kx += c.kvx * h;
      c.kvz += (-c.kz * 380 - c.kvz * 20) * h;
      c.kz += c.kvz * h;
      c.pv += (((ch ? 0.09 : 0) - c.p) * 130 - c.pv * 14) * h;
      c.p += c.pv * h;
    }
    c.sh = max(0, c.sh - dt * 2.6);
    // the ground trembles under many feet
    const tr = v > 5 ? min(0.11, (on ? b.n / 5200 : g.count / 14000)) * (ch ? 2 : 1) : 0,
      q = this.shakeOn ? (c.sh * c.sh * 0.95 + tr) * (c.D / 75) : 0,
      jx = sin(this.t * 71) * q,
      jy = sin(this.t * 93 + 1) * q,
      dist = c.D * (1 - min(0.2, max(-0.1, c.p * 0.5))),
      x = c.x + c.lx + c.kx + jx,
      z = c.z + c.lz + c.kz,
      cam = this.cam,
      // (whichever way it looks, its head is not to end up behind the card: what one buys is worn there)
      to = this.show ? (this.room ? 0.5 - this.room / 2 : v10 ? 0.24 : 0.285 + 0.045 * cos(p.yaw)) : 0;
    if (abs(to - this.side) > 0.001) {
      this.side += (to - this.side) * k(7);
      cam.setViewOffset(1000 * cam.aspect, 1000, 1000 * cam.aspect * this.side, 0, 1000 * cam.aspect, 1000);
    }
    // towards its face, whichever way it looks
    this.round += ((near1 ? (cos(p.yaw) < 0 ? -0.42 : 0.42) : (v10?.turn ?? 0)) - this.round) * k(near1 ? 3 : v10 ? 1.7 : 2.4);
    if (cut) this.round = v10?.turn ?? 0;
    if (abs(this.round) < 0.002) this.round = 0;
    cam.position.set(x + sin(this.round) * cos(c.pit) * dist, this.low + c.y + sin(c.pit) * dist + jy, z + cos(this.round) * cos(c.pit) * dist);
    cam.lookAt(x, this.low + c.y + jy * 0.4, z);
    cam.updateMatrixWorld();
    this.behind(g, dist);
    cam.getWorldDirection(this.look);
    const S = this.sun,
      e = c.D * 0.62 + 14,
      o = S.shadow.camera,
      gz = z - c.D * 0.12;
    S.target.position.set(x, this.low, gz);
    // from the left in front, as on the painted boards
    S.position.set(x - 52, this.low + 92, gz + 58);
    S.target.updateMatrixWorld();
    if (abs(o.right - e) > 1.5) {
      o.left = -e;
      o.right = e;
      o.top = e * 0.95;
      o.bottom = -e * 0.95;
      o.near = 10;
      o.far = 260;
      o.updateProjectionMatrix();
    }
  }
  /** the horizon, and what stands behind it */
  private behind(g: Game, dist: number) {
    const { c, cam } = this,
      G = this.guest?.g ?? g,
      deep = G.f.isles.length && !G.lake ? 34 : 0,
      fov = (FOV * Math.PI) / 180,
      o = horizon({ pit: c.pit, D: dist, y: c.y, z: cam.position.z - cos(this.round) * cos(c.pit) * dist, ground: this.low, fov }, deep);
    this.rim = o.d;
    // the mountains go along with whoever looks, a little slower than the meadow
    const F = this.place.far,
      B = 250;
    F.position.set(cam.position.x * 0.86, cam.position.y - o.t * B - 1.5, cam.position.z - B);
  }
  /** how far behind the middle the horizon lies */ private rim = 1e9;
  private tall = 6.3;
  private tallE = 6;
  /** u = how far between the last tick and this one */
  draw(g: Game, dt: number, u: number) {
    const still = g.stop > 0;
    if (!still) this.t += dt;
    // they shake it off, slowly
    FLOUR.value = max(0, FLOUR.value - (still ? 0 : dt) / 9);
    if (still) u = 1;
    this.camera(g, dt, u);
    const { a, b, p } = g,
      px = this.pd.px + (p.x - this.pd.px) * u,
      pz = this.pd.pz + (p.z - this.pd.pz) * u,
      { near, far, cam } = this,
      n = this.pd;
    this.base = this.up(px, pz);
    const flock = this.lifted(g);
    near.begin();
    far.begin();
    // the better shape for as many as it pays for
    const edge = a.n > 700 && g.count > 600 ? this.c.D * 0.8 : 125;
    this.small?.begin();
    // (on the way home whoever still grazes up there is left behind with the first cloud)
    const fly = g.high?.flight;
    fill(flock.a, flock.prev, u, cam.position, this.look, edge, near, far, this.small, b.on && b.kind === SNAKE && b.q ? b.q.hue : null, !!fly && (fly.leg > 0 || white(fly) > 0));
    this.small?.end();
    near.end();
    far.end();
    // ---- what must be seen: all of the beast, or the flock ----
    {
      const q = b.q,
        sn = b.on && b.kind === SNAKE,
        l = sn ? min(16, q!.len * 0.3) : 0;
      see(
        b.on ? p.x + cos(p.yaw) * (sn ? -l * 0.6 : q!.s * 1.9) : g.ax,
        b.on ? this.base + q!.tall * 0.5 + b.alt : 1 + this.up(g.ax, g.az),
        b.on ? p.z + sin(p.yaw) * (sn ? -l * 0.6 : q!.s * 1.9) : g.az,
        b.on ? (sn ? l + 3 : q!.s * 8.6 + 1.2) : g.R + 1,
        b.on ? (sn ? 3 + q!.r * 2 : q!.tall * 0.7 + 1) : 3,
        this.hides(g) ? 1 : 0,
        this.c.fresh ? 1 : 1 - exp(-dt * 11),
        cam.position,
      );
      this.c.fresh = false;
      for (const o of [this.edge, this.ink]) o.draw(flock.a, flock.prev, u, b.on && b.t > b.T * 0.7, this.c.D, dt);
    }
    this.dress.root.position.y = this.base;
    if (this.high) {
      this.high.root.visible = !!g.high;
      this.high.u = u;
      this.high.eye.copy(cam.position);
      if (g.high) {
        this.high.update(g, still ? 0 : dt, this.t);
        this.above(g.high.stage === FLIES);
      }
    }
    this.dress.draw(g, u, still ? 0 : dt, this.t, b.on && b.all);
    if (this.crowd) {
      this.crowd.root.visible = !!g.crowd;
      if (g.crowd) this.crowd.draw(g, u, still ? 0 : dt, this.t, this.base, (x, z) => this.up(x, z));
    }
    // (Enzo's beast wears the same; after the two are one it takes it off)
    this.dress2.root.visible = !!g.siege;
    if (g.siege) this.dress2.draw(g.siege.merged ? g : g.siege.twin, u, still ? 0 : dt, this.t, g.siege.merged);
    // ---- parachutes ----
    this.chutes.begin();
    for (let i = 0; i < a.n; i++)
      if (a.st[i] === CHUTE && a.t[i] > 0.3)
        this.chutes.add(this.prev.x[i] + (a.x[i] - this.prev.x[i]) * u, flock.prev.y[i] + (flock.a.y[i] - flock.prev.y[i]) * u + 0.6, this.prev.z[i] + (a.z[i] - this.prev.z[i]) * u, min(1, (a.t[i] - 0.3) * 6), a.ux[i], a.uz[i]);
    if (g.drop > 0 && g.drop < g.sail - 0.2) for (const o of [g.dora, g.enzo]) this.chutes.add(o.x, o.y + 4.4 + this.up(o.x, o.z), o.z, 2, 0, 0);
    this.chutes.end();
    // ---- where the bird comes down ----
    {
      const o = landing(g),
        L = this.land,
        k = L.on < 0.05 ? 1 : 1 - exp(-dt * 16);
      if (o) {
        L.x += (o.x - L.x) * k;
        L.z += (o.z - L.z) * k;
      }
      L.on += ((o && !this.bare ? 1 : 0) - L.on) * min(1, dt * 12);
      this.spotM.position.set(L.x, 0.12 + this.up(L.x, L.z), L.z);
      this.spotM.scale.setScalar(max(0.001, (4 + 2.4 * (b.q?.s ?? 1)) * L.on * (1 + 0.06 * sin(this.t * 12))));
    }
    // dust under running feet
    const v = hypot(p.vx, p.vz);
    if (!still && v > 6) {
      const m = b.on ? (b.deed === 1 ? 0.8 : 0.3) + b.n / 900 : 0.4 + g.count / 260;
      for (let k = 0; k < 4; k++) {
        if (random() > m * dt * 34) continue;
        if (b.on) {
          const s = b.kind === SNAKE ? max(0.35, b.q!.r * 0.6) : b.q!.s;
          if (b.alt < 0.5) this.fx.puff(p.x - cos(p.yaw) * 2.4 * s + (random() - 0.5) * 5 * s, 0.3, p.z - sin(p.yaw) * 2.4 * s + (random() - 0.5) * 3.4 * s, 0.45 + 0.6 * s, 4, b.deed === 1 ? 0.6 : 0.38, 0.8, 1.8);
        } else {
          const i = (random() * a.n) | 0;
          if (a.mine[i] && a.y[i] < 0.5) this.fx.puff(a.x[i], 0.4, a.z[i], 1.1, 1.2, 0.3, 0.7, 1.2);
        }
      }
    }
    this.baa = max(0, this.baa - dt * 1.5);
    // (Dora runs about by herself, and he blows and blows)
    const solo = !!g.slope && (g.slope.out > 0 || !!g.slope.roll?.dora);
    // the two of them are the heroes: found at once in every picture, on the ground and on the beast
    const hi = g.high && g.high.stage >= APART ? g.high : null,
      tallT = hi?.one ? 7.4 : b.on && b.q ? (b.kind === SNAKE ? min(5.4, 3 + 1.4 * b.q.r) : 2.3 + 2.4 * min(1.7, b.q.s)) : 6.3,
      d = g.dora,
      z = g.enzo,
      L = (from: number, to: number) => from + (to - from) * u,
      still0 = still ? 0 : dt,
      joy = (g.done > 0 && g.done < 4) || g.at || (hi && ((hi.stage === CALLS && hi.t > 5.4) || hi.stage === CALLS + 1 || hi.stage === HOME)) ? 1 : 0,
      hang = g.drop > 0 && g.drop < g.sail - 0.1 ? 1 : 0,
      deed = b.on && b.deed ? 1 : 0,
      lean = !b.on && g.heave > 0.05 ? 1 : 0,
      sn = g.sneak,
      way = sn ? tiptoe(g) : null,
      // in the last fifth of the way he stands at the latch
      lifts = sn && sn.t > sn.T * (way!.how === 'stuck' ? 0.94 : 0.86) && way!.how !== 'nap' ? 1 : 0,
      A: Acts = { cheer: joy, point: deed, hang, push: lean, rest: hi && (hi.stage === SITS || (hi.stage === CALLS && hi.t < 5)) ? 1 : 0 },
      B: Acts = {
        cheer: joy,
        hang: way?.how === 'stuck' ? way.k : hang,
        nap: way?.how === 'nap' ? way.k : 0,
        key: way?.how === 'key',
        blow: (hi && ((hi.stage === CALLS && hi.t < 3.2) || hi.duck > 0.7 || (hi.stage === GROWS && hi.t > 2.6))) || (b.on && (b.say > 0 || solo))  || (!b.on && g.heave > 0.12) ? 1 : 0,
        grip: hi?.stage === FLIES ? 0.6 : g.siege?.on ? (g.siege.twin.b.deed ? 1 : 0) : deed,
        push: !b.on && g.enzoOf === 1 ? 1 : 0,
        has: !b.on && g.enzoHas > 0,
        sneak: sn && !lifts && !(way!.how !== 'key' && way!.k > 0.3) ? 1 : 0,
        open: lifts,
      };
    // under the wall: a bump that travels, and earth flies
    if (way?.how === 'under' && way.k > 0.35 && !still && random() < 0.5) this.fx.puff(z.x, 0.3, z.z, 1, 3, 0.5, 0.5, 3);
    this.tall += (tallT - this.tall) * (1 - exp(-dt * 9));
    ticks(this.t);
    this.dora.root.visible = this.enzo.root.visible = !this.bare;
    this.dora.rides((b.on && !solo) || !!hi);
    this.dora.draw(d, L(n.x, d.x), L(n.y, d.y) + (b.on && !solo ? this.base : this.up(L(n.x, d.x), L(n.z, d.z))), L(n.z, d.z), still0, this.t, solo ? 6.3 : this.tall, A);
    if (g.slope?.roll) this.dora.root.visible = false;
    if (g.slope?.roll && !g.slope.roll.dora) this.enzo.root.visible = false;
    // while he is down there alone he is as large as ever
    const his = g.siege?.on ? g.siege.twin.b : null;
    this.tallE += ((sn ? 6 : his ? (his.on && his.q ? (his.kind === SNAKE ? 3.6 : 2.3 + 2.4 * his.q.s) : 6) : tallT * 0.96) - this.tallE) * (1 - exp(-dt * 9));
    this.enzo.draw(z, L(n.ex, z.x), L(n.ey, z.y) + (b.on && !sn && !g.siege?.on ? this.base : this.up(L(n.ex, z.x), L(n.ez, z.z))), L(n.ez, z.z), still0, this.t + 3, this.tallE, B);
    // (one of them stands there as a snowman)
    const hid = g.slope && !g.slope.found ? g.slope.def.man.pack : -1;
    const G = this.guest?.g ?? g;
    if (this.guest) lookUp(this.guest, p.x, p.z, dt);
    this.wolves.draw(hid < 0 ? G.packs : G.packs.filter((_, i) => i !== hid), this.t, G.f);
    this.set.update(G, dt, this.t);
    if (!still) this.rubble(g, dt);
    const beyond = this.show && g.out > 0 && g.f.gate.uz < -0.5;
    this.place.stage(beyond);
    this.set.stage(beyond);
    this.place.update(G, dt, this.t);
    this.warmed();
    if (!still && !this.guest) this.place.teases.update(p.x, p.z, hypot(p.vx, p.vz), b.on ? (b.alt > 5 ? 0 : 5 * (b.q?.s ?? 1)) : g.R, dt);
    this.fx.update(dt, still, cam);
    this.load.frame();
    this.r.render(this.S, cam);
  }
  /** a point of the meadow on the screen, 0..1 */
  spot(x: number, y: number, z: number): [number, number] {
    this.V.set(x, y + this.up(x, z) - sinks(z, this.rim), z).project(this.cam);
    return [(this.V.x + 1) / 2, (1 - this.V.y) / 2];
  }
  get info() {
    const i = this.r.info.render;
    return { tris: i.triangles, calls: i.drawCalls, near: this.near.n, far: this.far.n, pit: this.c.pit, D: this.c.D };
  }
  /** another place: the old one is taken down, the new one is put up behind a cover */
  async move(g: Game) {
    this.swap(0);
    this.piece = { n: 0, of: g.high ? 12 : 2, made: this.load.made, drawn: this.load.drawn };
    const kin = g.high || g.crowd ? await fetchKin() : null;
    if (this.high) {
      this.S.remove(this.high.root);
      this.high.dispose();
      for (const h of this.homes?.L ?? []) this.S.remove(h.place.root, h.set.root);
      this.homes?.dispose();
      this.high = this.homes = null;
      this.warming.length = 0;
    }
    this.S.remove(this.place.root, this.set.root);
    this.place.dispose();
    this.set.dispose();
    await rest();
    this.f = this.fx.f = g.f;
    this.fx.sea = !g.lake && g.f.isles.length > 0;
    this.place = new Place(g, this.signs);
    this.piece.n++;
    await rest();
    this.set = new Set3(g);
    this.piece.n++;
    this.own = { place: this.place, set: this.set };
    this.S.add(this.place.root, this.set.root);
    this.wolves.ready(all(g));
    bow(this.S);
    this.light(g);
    if (kin && g.high) await this.last(g, kin);
    else if (kin) this.friends(g, kin);
    this.renew(g);
  }
  /** a new game: the meadow as it was */
  renew(g: Game) {
    this.swap(0);
    this.fx.clear();
    this.f = this.fx.f = g.f;
    this.fx.sea = !g.lake && g.f.isles.length > 0;
    this.place.renew(g);
    this.c.set = false;
    this.c.fresh = true;
    this.keepPrev(g);
  }
  dispose() {
    this.r.dispose();
  }
}
