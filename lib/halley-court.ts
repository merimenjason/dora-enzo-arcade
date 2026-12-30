// Halley's Backhand: the place. A bowl on the moon: loose slabs that ride every shock, a low row of stones for a net, the crowd,
// the front row where beaten rivals sit, Halley's empty chair above it all, and her comet in the sky, nearer with every match.
import * as T from 'three/webgpu';
import { model, ready } from './halley-model.js';
import {
  attribute,
  float,
  length,
  max,
  mix,
  mx_noise_float,
  normalLocal,
  positionLocal,
  positionWorld,
  smoothstep,
  sqrt,
  uniform,
  uv,
  vec2,
  vec3,
  vertexColor,
  pow,
  abs,
  time,
  positionGeometry,
  materialColor,
} from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { D, HOLE, W } from './halley-game.js';
import { Kit, kitSkins, type Place } from './halley-kit.js';
import { PLACES } from './halley-places.js';
import { REST, rig } from './halley-bodies.js';
import { clamp, TAU } from './halley-figures.js';
import { K, dress, setGlaze } from './halley-clay.js';
import { rest } from './halley-load.js';
import { Fire, type Bit } from './halley-fire.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const hyp = Math.hypot,
  TS = 0.8,
  NX = 33,
  NZ = 31,
  COUNT = NX * NZ,
  SEATS = 520,
  /** from the creature's own size to that of a seat */ BIG = 0.6,
  UP = new T.Vector3(0, 1, 0),
  OUT = new T.Vector3(0, 0, 1);
const DAY = new T.Color('#12204a'),
  DAY_LOW = DAY.clone().multiplyScalar(2.6),
  DAY_TOP = DAY.clone().multiplyScalar(0.45);
const jag = (i: number, k: number) => ((i * k + 49297) % 233) / 233;
interface Tile {
  x: number;
  z: number;
  in: boolean;
  line: boolean;
  base: number;
  y: number;
  to: number;
  tx: number;
  tz: number;
  tox: number;
  toz: number;
  ch: number;
  gl: number;
  /** how far it has been fired, and how far its crackle has spread */ fi: number;
  cz: number;
  j: number;
  hole: boolean;
  /** how it lies when nothing has happened to it; -99: not there */ h: number;
}
interface Wave {
  x: number;
  z: number;
  amp: number;
  sp: number;
  wid: number;
  t: number;
  life: number;
}
interface Seat {
  x: number;
  y: number;
  z: number;
  r: number;
  ph: number;
  y0: number;
  vy: number;
  k: number;
  hop: number;
  hv: number;
  turn: number;
  tip: number;
  fat: number;
}
interface Guest {
  g: T.Group;
  b: number;
  who: number;
  ph: number;
  y: number;
  vy: number;
}
const SITTERS = [
  'gulp',
  'stilts',
  'quarry',
  'twins',
  'eclipse',
  'champion',
  'tide',
  'gulp2',
  'halley',
];
const free = (from: T.Object3D, q: T.Object3D) => {
  from.remove(q);
  q.traverse((o) => {
    const m = o as T.Mesh;
    if (m.isMesh) m.geometry.dispose();
  });
};
export class Court {
  readonly root = new T.Group();
  private tiles: T.InstancedMesh;
  private at: T.InstancedBufferAttribute;
  private own: T.InstancedBufferAttribute;
  private netA!: T.InstancedBufferAttribute;
  private netF = new Float32Array(25);
  /** the finest crackle still spreading, for the ear */ ticking = 0;
  private list: Tile[];
  private waves: Wave[] = [];
  private stones: T.InstancedMesh;
  private crowd: T.InstancedMesh;
  private seats: Seat[] = [];
  private hole = false;
  /** what her points have done to the place */ readonly fire = new Fire();
  private slabV!: T.InstancedBufferAttribute;
  private seatV!: T.InstancedBufferAttribute;
  excite = 0;
  place: Place = PLACES[0];
  private set = new T.Group();
  private under!: T.Mesh;
  private deepM!: T.MeshBasicNodeMaterial;
  private skins = kitSkins();
  private netSkin = new T.MeshStandardNodeMaterial({ color: '#c3c9d4' });
  private tint!: T.InstancedBufferAttribute;
  private guests: Guest[] = [];
  private row = new T.Group();
  private chair = new T.Group();
  private beam: T.Mesh;
  private uBeam = uniform(0.5);
  private uSky: N = uniform(new T.Color());
  private uLow: N = uniform(new T.Color());
  private uTop: N = uniform(new T.Color());
  private uGlow: N = uniform(new T.Color());
  private uGlowAt: N = uniform(new T.Vector3(0, 0, -1));
  private streak: T.Mesh;
  private uStreak = uniform(0.3);
  private pit: T.Mesh;
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private Q2 = new T.Quaternion();
  private E = new T.Euler();
  private P = new T.Vector3();
  private S = new T.Vector3(1, 1, 1);
  private A = new T.Vector3(1, 0, 0);
  constructor() {
    const s = TS * 0.485,
      c = 0.05,
      sh = new T.Shape();
    sh.moveTo(-s + c, -s);
    sh.lineTo(s - c, -s);
    sh.lineTo(s, -s + c);
    sh.lineTo(s, s - c);
    sh.lineTo(s - c, s);
    sh.lineTo(-s + c, s);
    sh.lineTo(-s, s - c);
    sh.lineTo(-s, -s + c);
    const g = new T.ExtrudeGeometry(sh, {
      depth: 1.3,
      bevelEnabled: true,
      bevelSize: 0,
      bevelThickness: 0.03,
      bevelOffset: -0.03,
      bevelSegments: 1,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -1.33, 0);
    this.at = new T.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
    this.at.setUsage(T.DynamicDrawUsage);
    g.setAttribute('aT', this.at);
    this.own = new T.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
    g.setAttribute('aJ', this.own);
    g.deleteAttribute('uv');
    this.slabV = new T.InstancedBufferAttribute(
      new Float32Array(COUNT).fill(-1),
      1,
    );
    g.setAttribute('aV', this.slabV);
    const m = new T.MeshStandardNodeMaterial(),
      // aT: brightness, fired, glow, crackle. aJ: which slab, of which kiln, how high it lies, whether it is a line
      aT: N = attribute('aT', 'vec4'),
      aJ: N = attribute('aJ', 'vec4'),
      top = smoothstep(0.4, 0.8, normalLocal.y),
      pg: N = positionGeometry,
      rimE: N = smoothstep(0.24, 0.385, max(abs(pg.x), abs(pg.z))),
      sunk: N = positionWorld.y.sub(aJ.z),
      em: N = mx_noise_float(positionWorld.mul(3.1)).mul(0.5).add(0.5);
    dress(m, {
      raw: mix(vec3(0.95, 0.96, 1.0), vec3(1.05, 1.0, 0.93), aJ.x)
        .mul(
          mix(
            K.ground.mul(
              sqrt(aT.x)
                .mul(0.9)
                .add(0.35)
                .mul(smoothstep(-0.05, 0.16, aT.x)),
            ),
            vec3(0.95, 0.92, 0.87),
            aJ.w,
          ),
        )
        .mul(mix(float(0.5), float(1).sub(rimE.mul(0.12)), top)),
      // down the sides it runs, and stops
      fired: max(aT.y, K.again).sub(
        pg.y.negate().max(0).mul(0.8).mul(aJ.y.add(0.5)),
      ),
      // thin over an edge, thick where the ground has sunk
      thick: float(0.62)
        .sub(rimE.mul(0.45))
        .sub(sunk.mul(0.9))
        .add(aJ.y.sub(0.5).mul(0.3)),
      broad: true,
      craze: aT.w,
      pick: aJ.y,
      pale: aJ.w,
      wave: attribute('aV', 'float'),
      old: K.again,
      flat: aJ.xy.mul(3.7),
      dent: 0.44,
      ring: true,
      glow: vec3(1, 0.24, 0.03)
        .mul(aT.z)
        .mul(mix(float(2.6), em.mul(em).mul(em).mul(3.2), top))
        // and at the very end gold runs into every joint
        .add(
          vec3(1.0, 0.56, 0.12)
            .mul(smoothstep(0.325, 0.37, max(abs(pg.x), abs(pg.z))))
            .mul(K.gold)
            .mul(0.75),
        ),
    });
    this.tiles = new T.InstancedMesh(g, m, COUNT);
    this.tiles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.tiles.frustumCulled = false;
    this.tiles.receiveShadow = true;
    this.root.add(this.tiles);
    this.list = Array.from({ length: COUNT }, (_, i) => {
      const x = ((i % NX) - (NX - 1) / 2) * TS,
        z = (Math.floor(i / NX) - 17) * TS + 0.4 * TS,
        inside = Math.abs(x) < W + 0.35 && Math.abs(z) < D + 0.3,
        line = !inside && Math.abs(x) < W + 1.1 && Math.abs(z) < D + 1.1;
      return {
        x,
        z,
        in: inside,
        line,
        h: 0,
        base: 0.4,
        y: 0,
        to: 0,
        tx: 0,
        tz: 0,
        tox: 0,
        toz: 0,
        ch: 0,
        gl: 0,
        fi: 0,
        cz: 0,
        j: jag(i, 9301),
        hole: hyp(x, z) < HOLE + 0.25,
      };
    });
    const sg = new T.CylinderGeometry(0.17, 0.22, 0.78, 7);
    sg.translate(0, 0.39, 0);
    this.netA = new T.InstancedBufferAttribute(this.netF, 1);
    this.netA.setUsage(T.DynamicDrawUsage);
    sg.setAttribute('aF', this.netA);
    dress(this.netSkin, {
      raw: materialColor,
      // it runs down from the top
      fired: (attribute('aF', 'float') as N).mul(
        positionGeometry.y.mul(0.9).add(0.45),
      ),
      thick: float(0.35),
      pale: float(0.35),
      size: 0.7,
      dent: 0.25,
      ring: true,
    });
    this.stones = new T.InstancedMesh(sg, this.netSkin, 25);
    this.stones.castShadow = this.stones.receiveShadow = true;
    this.stones.frustumCulled = false;
    this.root.add(this.stones);
    const pm = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
    });
    pm.colorNode = vec3(0.01, 0.012, 0.018);
    pm.opacityNode = smoothstep(1, 0.8, length(uv().sub(0.5)).mul(2));
    this.pit = new T.Mesh(
      new T.PlaneGeometry(HOLE * 2.9, HOLE * 2.9).rotateX(-Math.PI / 2),
      pm,
    );
    this.pit.position.y = -1.6;
    this.root.add(this.pit);
    this.crowd = this.people();
    this.root.add(this.crowd, this.set);
    this.sky();
    this.throne();
    const bm = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      fog: false,
    });
    bm.colorNode = vec3(0.75, 0.85, 1.05)
      .mul(pow(uv().y, 1.4))
      .mul(0.32)
      .mul(this.uBeam);
    this.beam = new T.Mesh(
      new T.CylinderGeometry(0.5, 2.1, 9, 28, 1, true),
      bm,
    );
    this.beam.position.set(0, 9.6, -20.2);
    this.root.add(this.beam);
    // under the slabs it is dark: no sky between them
    this.deepM = new T.MeshBasicNodeMaterial({ fog: false });
    this.under = new T.Mesh(
      new T.PlaneGeometry(27, 26).rotateX(-Math.PI / 2),
      this.deepM,
    );
    this.under.position.set(0, -1.32, -1.5);
    this.root.add(this.under);
    this.streak = this.halley();
    this.root.add(this.streak, this.row);
  }
  private uCheer = uniform(0);
  private uBeat = uniform(0);
  /** everybody who watches: one small creature (art/halley/crowd.py), each in his own size, his head on one side, his arms in his own time */
  private people() {
    const src = model('crowd')!.geo,
      geo = new T.BufferGeometry(),
      a = new T.InstancedBufferAttribute(new Float32Array(SEATS).fill(0.5), 1);
    for (const k of ['position', 'normal', 'uv'])
      geo.setAttribute(k, src.attributes[k]);
    geo.setIndex(src.index);
    a.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('aS', a);
    this.seatV = new T.InstancedBufferAttribute(
      new Float32Array(SEATS).fill(-1),
      1,
    );
    geo.setAttribute('aV', this.seatV);
    const m = new T.MeshStandardNodeMaterial(),
      s: N = attribute('aS', 'float'),
      p: N = positionGeometry,
      soft = (d: N) => smoothstep(1.08, 0.94, d),
      // the hollows of his face
      eye: N = soft(
        length(
          vec2(p.x.abs().sub(0.231).div(0.078), p.y.sub(0.362).div(0.094)),
        ),
      ),
      glint: N = soft(
        length(
          vec2(
            p.x.abs().sub(0.231).add(p.x.sign().mul(0.024)),
            p.y.sub(0.398),
          ).div(0.026),
        ),
      ),
      mouth: N = soft(
        length(vec2(p.x.add(0.008).div(0.118), p.y.sub(0.165).div(0.215))),
      ).mul(smoothstep(0.176, 0.162, p.y)),
      front: N = smoothstep(0.1, 0.14, p.z),
      hole: N = max(eye, mouth).mul(front),
      clay: N = float(1).sub(hole),
      paint = (c: N): N =>
        mix(
          mix(
            c,
            mix(vec3(0.012, 0.011, 0.014), vec3(0.16, 0.03, 0.03), mouth),
            hole,
          ),
          vec3(0.9),
          glint.mul(front),
        );
    dress(m, {
      raw: paint(vec3(1).mul(s.mul(0.6).add(0.45)).mul(K.folk)),
      wave: attribute('aV', 'float'),
      fired: K.old.mul(clay),
      thick: s.mul(1.6).fract(),
      pick: s.mul(7.3).fract(),
      old: true,
      ninth: s.mul(37.7).fract(),
      size: 0.7,
      dent: 0.18,
      ring: true,
      only: clay,
      gloss: 0.8,
    });
    // up go the arms
    m.positionNode = positionLocal.add(
      vec3(
        0,
        (uv() as N).x
          .mul(this.uCheer)
          .mul(
            this.uBeat
              .mul(s.mul(5.1).fract().mul(0.6).add(0.7))
              .add(s.mul(97))
              .sin()
              .mul(0.5)
              .add(0.5),
          ),
        0,
      ),
    );
    const q = new T.InstancedMesh(geo, m, SEATS);
    q.frustumCulled = false;
    q.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.tint = a;
    return q;
  }
  private made(p: Place) {
    const k = new Kit();
    p.build(k);
    return { p, bits: k.bits, g: k.take(...this.skins) as T.Object3D };
  }
  private next: ReturnType<Court['made']> | null = null;
  /** the next place and whoever will watch there, made in pieces while nobody is waiting for them */
  async prepare(n: number, beaten: number): Promise<T.Object3D[]> {
    for (let i = 0; i < Math.min(beaten, 8); i++)
      if (ready(SITTERS[i]) && this.sitter(i)) await rest();
    const p = PLACES[n];
    if (this.next && this.next.p !== p) {
      free(this.root, this.next.g);
      this.next = null;
    }
    if (p === this.place || this.next) return [];
    const k = (this.next = this.made(p));
    k.g.visible = false;
    this.root.add(k.g);
    return [k.g];
  }
  private sculpted = new Map<number, T.Object3D>();
  /** one of the beaten, fired and sitting still: made once. True if he had to be made */
  private sitter(i: number) {
    if (this.sculpted.has(i)) return false;
    const r = rig(SITTERS[i]);
    r.kiln.fire.value = 1;
    r.move({ ...REST, dt: 0.016, posed: 1 });
    this.sculpted.set(i, r.root);
    return true;
  }
  private seat(i: number): T.Object3D {
    this.sitter(i);
    const o = this.sculpted.get(i)!;
    o.position.y = 0;
    return o;
  }
  /** who of so many beaten has been fetched but never been made: made now, for whoever wants to draw him out of sight first */
  comer(beaten: number): T.Object3D | null {
    for (let i = 0; i < Math.min(beaten, 8); i++)
      if (ready(SITTERS[i]) && this.sitter(i)) return this.sculpted.get(i)!;
    return null;
  }
  private due: [number, number] = [0, 0];
  /** those who came late sit down as well */
  seatLate() {
    if (!this.guests.some((q) => q.who === 8) && this.empty)
      this.guestsAre(...this.due, false);
  }
  /** a seat was left empty although its owner is here by now */
  private get empty() {
    return this.away.some((i) => this.sculpted.has(i));
  }
  private away: number[] = [];
  /** the match moves to another part of the moon */
  setPlace(n: number, year = 1) {
    const p = PLACES[n];
    setGlaze(n, year);
    if (this.place === p && this.set.children.length) return;
    this.place = p;
    for (const q of [...this.set.children]) free(this.set, q);
    const k = this.next?.p === p ? this.next : this.made(p);
    if (this.next && this.next !== k) free(this.root, this.next.g);
    this.next = null;
    k.g.visible = true;
    this.set.add(k.g);
    this.chair.position.set(...p.chair);
    this.beam.position.set(0, p.chair[1] + 6.1, p.chair[2] - 0.6);
    this.netSkin.color.set(p.net[0]);
    this.day(0);
    this.uGlow.value.set(p.glow[0]);
    this.uGlowAt.value.set(p.glow[1], p.glow[2], p.glow[3]).normalize();
    this.under.visible = p.id !== 'halley';
    this.deepM.color.set(p.clay).multiplyScalar(0.045);
    this.orb.visible = !!p.orb;
    if (p.orb) {
      this.orb.position.set(p.orb[0], p.orb[1], -165);
      this.orb.scale.setScalar(p.orb[2]);
    }
    this.list.forEach((t, i) => {
      const j = jag(i, 7919),
        o = t.in ? [p.court(t.x, t.z, j), 0] : p.off(t.x, t.z, j);
      t.base = t.line ? 0.82 : o ? o[0] : 0;
      t.h = t.line ? 0 : o ? o[1] : -99;
      this.own.array.set([t.j, jag(i, 4481), t.h, t.line ? 1 : 0], i * 4);
    });
    this.own.needsUpdate = true;
    const [lo, hi, size, tall] = p.crowd;
    this.seats = p.seats().slice(0, SEATS) as Seat[];
    this.seats.forEach((t, i) => {
      const j = jag(i, 7193);
      t.x += (j - 0.5) * 0.24;
      t.r = size * (0.85 + jag(i, 3331) * 0.4);
      t.ph = j * 6;
      t.y0 = t.vy = t.hv = 0;
      t.hop = -1;
      t.k = 0.5 + jag(i, 5557) * 0.8;
      t.turn = (jag(i, 2099) - 0.5) * 0.9;
      t.tip = (jag(i, 8161) - 0.5) * 0.34;
      t.fat = 0.9 + jag(i, 6421) * 0.24;
      this.tint.array[i] = lo + jag(i, 6113) * (hi - lo);
    });
    this.tall = tall;
    this.tint.needsUpdate = true;
    this.crowd.count = this.seats.length;
    const big = (x: number, z: number, r: number) =>
        (r / Math.max(6, 20 - z)) ** 2,
      bit = (t: { x: number; z: number }, r: number): Bit => ({
        x: t.x,
        z: t.z,
        big: big(t.x, t.z, r),
      });
    this.fire.set([
      { bits: k.bits },
      {
        bits: this.list.map((t) => bit(t, 0.4)),
        court: this.list.map((t) => t.in || t.line),
      },
      { bits: this.seats.map((t) => bit(t, 0.5)) },
      {
        bits: Array.from({ length: 25 }, (_, i) =>
          bit({ x: (i - 12) * 0.46, z: 0 }, 0.3),
        ),
        court: Array(25).fill(true) as boolean[],
      },
    ]);
  }
  private tall = 1;
  private orb!: T.Mesh;
  private sky() {
    const n = 900,
      g = new T.BufferGeometry(),
      p = new Float32Array(n * 3),
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = jag(i, 9301) * TAU + i * 0.61,
        e = jag(i, 4447) ** 1.6 * 1.2 - 0.06,
        b = 0.35 + jag(i, 3701) ** 3 * 0.9;
      p.set(
        [
          Math.cos(a) * Math.cos(e) * 190,
          Math.sin(e) * 190,
          Math.sin(a) * Math.cos(e) * 190,
        ],
        i * 3,
      );
      c.set([b * 0.85, b * 0.92, b], i * 3);
    }
    // the sky is painted, darkest overhead, with dust in it and a pale edge along the hills
    const dm = new T.MeshBasicNodeMaterial({
        side: T.BackSide,
        fog: false,
        depthWrite: false,
      }),
      dir: N = positionGeometry.normalize(),
      cloud: N = mx_noise_float(dir.mul(vec3(2.2, 4.5, 2.2)))
        .mul(0.6)
        .add(mx_noise_float(dir.mul(vec3(6, 11, 6)).add(4)).mul(0.4)),
      band: N = smoothstep(
        0.55,
        0,
        abs(dir.y.sub(0.3).sub(dir.x.mul(0.55)).add(cloud.mul(0.12))),
      );
    const by: N = max(dir.dot(this.uGlowAt), 0);
    dm.colorNode = mix(
      mix(this.uLow, this.uSky, smoothstep(0.01, 0.2, dir.y)),
      this.uTop,
      smoothstep(0.16, 0.62, dir.y),
    )
      .add(this.uGlow.mul(pow(by, 9).mul(0.55).add(pow(by, 160).mul(1.1))))
      .add(
        mix(this.uSky, vec3(0.2, 0.22, 0.3), 0.35)
          .mul(band)
          .mul(cloud.mul(0.9).add(0.55).max(0))
          .mul(0.55),
      );
    const dome = new T.Mesh(new T.SphereGeometry(200, 40, 24), dm);
    dome.renderOrder = -3;
    dome.frustumCulled = false;
    this.root.add(dome);
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    const m = new T.PointsNodeMaterial({ fog: false });
    m.colorNode = vertexColor().rgb;
    const q = new T.Points(g, m);
    q.frustumCulled = false;
    this.root.add(q);
    const e = new T.MeshStandardNodeMaterial({ roughness: 1, fog: false }),
      k: N = mx_noise_float(positionLocal.mul(3))
        .mul(0.5)
        .add(mx_noise_float(positionLocal.mul(9)).mul(0.25));
    // the neighbour goes last: white, with gold in the cracks
    dress(e, {
      raw: vec3(0.62, 0.63, 0.68).mul(k.mul(0.6).add(0.75)),
      fired: smoothstep(100, 150, K.ring),
      thick: float(0.4),
      deep: vec3(0.42, 0.52, 0.72),
      thin: vec3(0.9, 0.95, 1.0),
      crack: vec3(1.0, 0.6, 0.12),
      size: 0.42,
      dent: 0.5,
      far: true,
      glow: vec3(0.05, 0.06, 0.08).mul(k.add(1)),
    });
    const big = new T.Mesh(new T.SphereGeometry(1, 48, 32), e);
    this.orb = big;
    this.root.add(big);
  }
  /** her comet, far off: a bright head and a tail drawn out behind it */
  private halley() {
    const m = new T.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
      u: N = uv().x,
      v: N = abs(uv().y.sub(0.5)).mul(2),
      head: N = pow(
        max(float(1).sub(length(vec3(u.sub(0.1).mul(13), v.mul(1.7), 0))), 0),
        2,
      ).mul(2.4),
      tail: N = pow(max(float(1).sub(v.div(u.mul(0.85).add(0.06))), 0), 1.6)
        .mul(pow(max(float(1).sub(u), 0), 1.6))
        .mul(smoothstep(0.085, 0.11, u));
    m.colorNode = vec3(0.72, 0.86, 1.15)
      .mul(
        head.add(
          tail.mul(
            mx_noise_float(vec3(u.mul(9).sub(time.mul(0.3)), v.mul(3), 0))
              .mul(0.25)
              .add(0.8),
          ),
        ),
      )
      .mul(this.uStreak);
    m.opacityNode = float(1);
    const q = new T.Mesh(new T.PlaneGeometry(60, 15), m);
    q.position.set(-46, 13, -170);
    q.rotation.z = 0.2;
    q.renderOrder = -1;
    return q;
  }
  private throne() {
    // raw like everything else, until the last point: then it is gold, and stays so
    const gold = (col: string) => {
        const m = new T.MeshStandardNodeMaterial({ color: col }),
          c: N = vec3(1.0, 0.62, 0.16);
        dress(m, {
          raw: materialColor,
          fired: K.old,
          thick: float(0.5),
          deep: c.mul(0.5),
          thin: vec3(1.0, 0.8, 0.4),
          crack: c.mul(0.25),
          size: 0.5,
          dent: 0.4,
          ring: true,
          gloss: 1,
        });
        return m;
      },
      a = gold('#cfd6e2'),
      b = gold('#666f7f'),
      box = (
        w: number,
        h: number,
        d: number,
        x: number,
        y: number,
        z: number,
        m: T.Material = a,
      ) => {
        const q = new T.Mesh(
          new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.4),
          m,
        );
        q.position.set(x, y, z);
        this.chair.add(q);
        return q;
      };
    box(3.6, 0.5, 2.6, 0, 0, 0, b);
    box(1.7, 0.22, 1.5, 0, 1.15, 0);
    for (const s of [-1, 1]) {
      box(0.2, 0.9, 1.4, s * 0.78, 0.65, 0);
      box(0.22, 0.2, 1.4, s * 0.86, 1.75, 0);
    }
    box(1.7, 2.5, 0.22, 0, 2.3, -0.7);
    for (let i = 0; i < 5; i++) {
      const q = box(
        0.16,
        1.5 - Math.abs(i - 2) * 0.3,
        0.12,
        (i - 2) * 0.36,
        4.0 - Math.abs(i - 2) * 0.15,
        -0.72,
      );
      q.rotation.z = (2 - i) * 0.16;
    }
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const x = c.getContext('2d')!;
    x.fillStyle = '#10131a';
    x.fillRect(0, 0, 512, 128);
    x.font = '900 86px "Arial Black",Arial';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#ffffff';
    x.fillText('HALLEY', 256, 70, 470);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const sign = (this.sign = new T.Mesh(
      new T.PlaneGeometry(3.4, 0.85),
      new T.MeshBasicNodeMaterial({ map: t }),
    ));
    sign.position.set(0, 0.05, 1.32);
    this.chair.add(sign);
    this.chair.position.set(0, 3.5, -19.6);
    this.chair.scale.setScalar(1.05);
    this.root.add(this.chair);
  }
  /** behind the ring of the last point the night goes */
  day(u: number) {
    const p = this.place;
    this.uLow.value.set(p.low0);
    this.uSky.value.set(p.sky);
    this.uTop.value.set(p.top);
    if (!u) return;
    this.uLow.value.lerp(DAY_LOW, u);
    this.uSky.value.lerp(DAY, u);
    this.uTop.value.lerp(DAY_TOP, u);
  }
  /** who sits where: those already beaten along the front row, the next one standing at the side with his arms folded */
  guestsAre(beaten: number, playing: number, halleyIn: boolean) {
    for (const q of this.guests) this.row.remove(q.g);
    this.guests = [];
    this.due = [beaten, playing];
    this.away = [];
    for (let i = 0; i < Math.min(beaten, 8); i++) {
      if (i === playing || (i === 0 && (playing === 7 || beaten > 7))) continue;
      // not here yet: he sits down between two points
      if (!this.sculpted.has(i)) {
        this.away.push(i);
        continue;
      }
      const g = new T.Group(),
        m = this.seat(i),
        s = i === 3 ? 0.6 : 0.82;
      m.scale.setScalar(s);
      g.add(m);
      const at = this.place.row?.(i) ?? [
        [-3.1, 3.1, -5.9, 6.6, -8.9, 9.6, -11.7, 0][i],
        0.48,
        -13.1,
      ];
      g.position.set(at[0], at[1], at[2]);
      this.row.add(g);
      this.guests.push({ g, who: i, ph: i * 1.7, y: 0, vy: 0, b: at[1] });
    }
    if (halleyIn) {
      const g = new T.Group(),
        m = this.seat(8);
      m.scale.setScalar(0.85);
      g.add(m);
      g.position.set(0, this.place.chair[1] + 1.1, this.place.chair[2] + 0.2);
      this.row.add(g);
      this.guests.push({
        g,
        who: 8,
        ph: 0,
        y: 0,
        vy: 0,
        b: this.place.chair[1] + 1.1,
      });
    }
    this.streak.scale.setScalar(0.45 + playing * 0.17);
    this.uStreak.value = 0.55 + playing * 0.11;
    this.streak.position.set(-50 + playing * 3, 12 + playing * 0.9, -170);
  }
  wave(x: number, z: number, amp: number, sp = 15, wid = 1.6, life = 1.6) {
    this.waves.push({ x, z, amp, sp, wid, t: 0, life });
    if (this.waves.length > 9) this.waves.shift();
  }
  lift(x: number, z: number) {
    let y = 0;
    for (const w of this.waves) {
      const d = hyp(x - w.x, z - w.z) - w.sp * w.t;
      if (d > w.wid || d < -w.wid * 3) continue;
      const u = d > 0 ? 1 - d / w.wid : 1 + d / (w.wid * 3),
        f = 1 / (1 + 0.05 * w.sp * w.t);
      y +=
        w.amp *
        f *
        u *
        u *
        (d > 0 ? 1 : Math.cos((-d / w.wid) * 2.6)) *
        (1 - w.t / w.life);
    }
    return y;
  }
  crater(x: number, z: number, r: number, p: number) {
    for (const t of this.list) {
      const d = hyp(t.x - x, t.z - z);
      // what flies out of it lands further off, in drops
      if (d < r * 3.4 && !t.hole && (t.j * 7.31) % 1 < 0.62 - d / (r * 6))
        t.fi = Math.max(t.fi, 0.45 + 0.5 * ((t.j * 3.7) % 1));
      if (d >= r * 1.5 || t.hole) continue;
      const u = d / r;
      t.to =
        Math.min(
          t.to,
          u < 1 ? -(0.32 + 0.5 * p) * (1 - u * u) - t.j * 0.08 : 0,
        ) + (u > 0.85 && u < 1.45 ? 0.16 * t.j * (1 + p) : 0);
      const k = (u < 1 ? 0.3 * u : 0.16) * (0.4 + t.j);
      t.tox += ((t.z - z) / (d + 0.3)) * k;
      t.toz -= ((t.x - x) / (d + 0.3)) * k;
      t.ch = Math.max(t.ch, clamp(1.45 - u, 0, 1));
      t.fi = Math.max(t.fi, clamp(1.6 - u, 0, 1));
      t.cz = 0;
      t.gl = Math.max(t.gl, clamp(1.35 - u, 0, 1) * 1.4);
    }
  }
  /** heat that passes: slabs near it take a little glaze, and more the hotter and the lower it is */
  heat(x: number, z: number, r: number, a: number) {
    for (const t of this.list) {
      const d = hyp(t.x - x, t.z - z) / r;
      if (d < 1 && t.h > -9)
        t.fi = Math.min(1, t.fi + a * (1 - d * d) * (0.6 + t.j * 0.8));
    }
    if (Math.abs(z) < r)
      for (let i = 0; i < 25; i++) {
        const d = hyp((i - 12) * 0.46 - x, z) / r;
        if (d < 1)
          this.netF[i] = Math.min(1, this.netF[i] + a * 1.6 * (1 - d * d));
      }
  }
  /** one tick of the kiln: heat that passes, slabs that cool, crackle that spreads. By the clock of the rules, so a replay is exact */
  tick(
    dt: number,
    hot: number,
    x: number,
    y: number,
    z: number,
    on: boolean,
    pot = 0,
  ) {
    // from ten on it sheds sparks, and here and there a slab under it lights up
    if (on && pot >= 10)
      for (const t of this.list)
        if (
          Math.abs(t.x - x) < 1.1 &&
          Math.abs(t.z - z) < 0.9 &&
          t.h > -9 &&
          (t.j * 7.7) % 1 < 0.12 + pot * 0.006
        )
          t.gl = Math.max(t.gl, 0.34);
    if (on) {
      const w = Math.max(0, hot - 0.16) / (1 + Math.max(0, y - 1.2) * 0.35);
      if (w > 0) this.heat(x, z, 0.9 + hot * 0.9, w * 3.4 * dt);
    }
    this.burn(dt);
    const cool = 1 - Math.exp(-0.55 * dt);
    let n = 0;
    for (const t of this.list) {
      t.gl -= t.gl * cool;
      if (t.gl < 0.3 && t.fi > 0.3 && t.cz < 1) {
        t.cz = Math.min(1, t.cz + dt * (0.1 + 0.14 * t.j));
        n++;
      }
    }
    this.ticking = n;
  }
  /** her point: the ring goes out from where the comet came down */
  won(x: number, z: number, need: number, all: boolean) {
    // the very first is a big one
    this.fire.won(x, z, (this.fire.n ? 0.84 : 1.25) / need, all);
    this.excite = 1;
  }
  private burn(dt: number) {
    const F = this.fire,
      l = F.rings.at(-1);
    if (!l) return;
    const a = Fire.far(l.t);
    F.tick(dt);
    const b = Fire.far(l.t);
    if (l.t < 4)
      this.seats.forEach((s, i) => {
        // whoever it runs under is thrown up; those it fires, higher
        const d = hyp(s.x - l.x, s.z - l.z);
        if (d > a && d <= b)
          s.vy = (F.sets[2].of[i] === F.n - 1 ? 6.2 : 3.6) * (0.7 + s.k * 0.4);
      });
    if (l.t < 4)
      for (const q of this.guests) {
        const d = hyp(q.g.position.x - l.x, q.g.position.z - l.z);
        if (d > a && d <= b) q.vy = 6;
      }
    for (let i = 0; i < 25; i++)
      if (F.past(3, i) > 0) this.netF[i] = Math.min(1, this.netF[i] + dt * 3);
  }
  /** behind the title: raw to the rings once more, over the colour it has */
  again() {
    this.fire.clear();
  }
  /** where her name stands, for whatever must not lie over it */
  get name() {
    const p = this.chair.position;
    return this.at0.set(p.x, p.y + 0.05, p.z + 1.4);
  }
  private at0 = new T.Vector3();
  /** the plate itself */ sign!: T.Mesh;
  /** how much of the court has colour, 0 to 1 */
  share() {
    const q = this.list.filter((t) => t.in && !(this.hole && t.hole));
    return q.reduce((a, t) => a + (t.fi > 0.45 ? 1 : 0), 0) / q.length;
  }
  jump(x: number, z: number, p: number) {
    for (const s of this.seats) {
      const d = hyp(s.x - x, s.z - z);
      s.hop = d / 17;
      s.hv = (2.5 + 6 * p) * Math.max(0.2, 1.2 - d / 40) * s.k;
      // the marsh folk have a roof over their heads
      if (this.place.id === 'stilts') s.hv = Math.min(s.hv, 2.3);
    }
    for (const q of this.guests) q.vy = 3 + 4 * p;
    this.excite = 1;
  }
  reset(hole: boolean) {
    this.hole = hole;
    this.waves = [];
    for (const t of this.list) {
      Object.assign(t, { to: 0, tox: 0, toz: 0, ch: 0, gl: 0, fi: 0, cz: 0 });
      if (hole && t.hole) {
        t.to = -3.2 - t.j;
        t.tox = (t.j - 0.5) * 0.6;
      }
    }
    this.pit.visible = hole;
    this.fire.clear();
    this.netF.fill(0);
    this.ticking = 0;
  }
  state() {
    return [
      ...this.list.map((t) => [t.to, t.tox, t.toz, t.ch, t.gl, t.fi, t.cz]),
      [...this.netF],
      ...this.fire.state(),
    ];
  }
  restore(s: number[][]) {
    this.list.forEach((t, i) => {
      [t.to, t.tox, t.toz, t.ch, t.gl, t.fi, t.cz] = s[i];
      t.y = t.to;
      t.tx = t.tox;
      t.tz = t.toz;
    });
    this.netF.set(s[COUNT]);
    this.fire.restore(s.slice(COUNT + 1));
    this.waves = [];
  }
  update(
    now: number,
    dt: number,
    adt: number,
    hot: number,
    flying: boolean,
    cx: number,
    cz: number,
    alive: boolean,
  ) {
    const { M, Q, Q2, E, P, S, A } = this;
    for (const w of this.waves) w.t += adt || dt * 0.15;
    this.waves = this.waves.filter((w) => w.t < w.life);
    const rum = hot > 0.6 && flying ? (hot - 0.6) * 0.05 : 0,
      a = this.at.array as Float32Array,
      k = 1 - Math.exp(-14 * adt);
    S.set(1, 1, 1);
    for (let i = 0; i < COUNT; i++) {
      const t = this.list[i];
      t.y += (t.to - t.y) * k;
      t.tx += (t.tox - t.tx) * k;
      t.tz += (t.toz - t.tz) * k;
      const y = this.lift(t.x, t.z),
        y2 = y ? this.lift(t.x + 0.4, t.z) - y : 0,
        y3 = y ? this.lift(t.x, t.z + 0.4) - y : 0;
      E.set(t.tx + y3 * 1.4, 0, t.tz - y2 * 1.4);
      Q.setFromEuler(E);
      M.compose(
        P.set(
          t.x,
          t.h +
            t.y +
            y * (0.75 + t.j * 0.5) +
            (rum ? Math.sin(now * 60 + t.j * 40) * rum * t.j : 0),
          t.z,
        ),
        Q,
        S,
      );
      this.tiles.setMatrixAt(i, M);
      const o = i * 4;
      a[o] = t.base;
      a[o + 1] = t.fi;
      a[o + 2] = t.gl;
      a[o + 3] = t.cz;
    }
    this.tiles.instanceMatrix.needsUpdate = true;
    this.at.needsUpdate = true;
    this.netA.needsUpdate = true;
    for (let i = 0; i < 25; i++) {
      const x = (i - 12) * 0.46,
        y = this.lift(x, 0),
        gone = this.hole && Math.abs(x) < HOLE;
      E.set(y * 0.4, i, y * 0.25);
      Q.setFromEuler(E);
      M.compose(
        P.set(x, y * 1.3 - (gone ? 5 : 0), 0),
        Q,
        S.set(
          1,
          (1 + (i % 12 === 0 ? 0.5 : 0) + (i % 3) * 0.06) * this.place.net[1],
          1,
        ),
      );
      this.stones.setMatrixAt(i, M);
    }
    this.stones.instanceMatrix.needsUpdate = true;
    // every head follows the comet; the hotter it is, the higher they bounce
    this.excite +=
      ((alive ? hot : 0.6) - this.excite) * (1 - Math.exp(-2 * dt));
    const beat = now * (5 + hot * 7);
    this.uBeat.value = now * 6;
    this.uCheer.value = 0.05 + 0.26 * this.excite;
    this.seats.forEach((s, i) => {
      if (s.hop >= 0) {
        s.hop -= adt;
        if (s.hop < 0) s.vy = s.hv;
      }
      s.vy -= 9 * adt;
      s.y0 += s.vy * adt;
      if (s.y0 < 0) {
        s.y0 = 0;
        s.vy = 0;
      }
      const bob = Math.max(0, Math.sin(beat + s.ph)) * 0.32 * this.excite * s.k;
      // his own way of sitting: a little turned, a little to one side, and swaying with it
      const tip = s.tip + Math.sin(beat * 0.5 + s.ph) * 0.07 * this.excite;
      Q.setFromAxisAngle(UP, Math.atan2(cx - s.x, cz - s.z) + s.turn);
      Q.multiply(Q2.setFromAxisAngle(OUT, tip));
      if (s.y0 > 0.1) {
        Q2.setFromAxisAngle(A, s.y0 * 0.7 * s.k);
        Q.multiply(Q2);
      }
      M.compose(
        // his box is centred, the seat is under him
        P.set(s.x, s.y + bob + s.y0 + 0.88 * s.r * this.tall * BIG, s.z),
        Q,
        S.set(
          s.r * s.fat * BIG,
          s.r * this.tall * (1 + bob * 0.4) * BIG,
          s.r * s.fat * BIG,
        ),
      );
      this.crowd.setMatrixAt(i, M);
    });
    this.crowd.instanceMatrix.needsUpdate = true;
    if (this.fire.dirty) {
      (this.slabV.array as Float32Array).set(this.fire.sets[1].of);
      (this.seatV.array as Float32Array).set(this.fire.sets[2].of);
      this.slabV.needsUpdate = this.seatV.needsUpdate = true;
    }
    this.fire.show();
    for (const q of this.guests) {
      q.vy -= 9 * adt;
      q.y = Math.max(0, q.y + q.vy * adt);
      if (q.y === 0) q.vy = Math.max(0, q.vy);
      const b =
        Math.abs(Math.sin(now * 3 + q.ph)) * 0.12 * (0.4 + this.excite * 2);
      q.g.position.y = q.b + q.y + b;
      q.g.rotation.y = Math.atan2(
        cx - q.g.position.x,
        cz + 13 + (q.who === 8 ? 6 : 0),
      );
      q.g.scale.set(1 - b * 0.3, 1 + b * 0.5, 1 - b * 0.3);
    }
    this.uBeam.value = 0.8 + 0.12 * Math.sin(now * 1.3);
  }
}
