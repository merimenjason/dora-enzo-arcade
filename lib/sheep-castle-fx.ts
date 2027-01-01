// Definitely Not Sheep: how the castle looks. Walls and towers of stone, two moats, a net where nobody expects one, a kitchen one can
// look into, and a keep that is only stood up, block on block.
import * as T from 'three/webgpu';
import { positionLocal, positionWorld, step, fract, max as max2, abs as abs2, color, float, mix, mx_noise_float, smoothstep, vec3 } from 'three/tsl';
import { type Field, type Rift } from './sheep-field.js';
import type { Ev, Game } from './sheep-game.js';
import { ducking, ducks, glass } from './sheep-glass.js';
import { at as put4, put, solid, wooden } from './sheep-land.js';
import * as W from './sheep-wood.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
type G = T.BufferGeometry;
const { sin, cos, min, max, abs, hypot, exp, round, PI } = Math,
  { spot: at, ball, beam, box, cyl, join, part, INK } = W,
  EAST = PI / 2,
  STONE = ['#8b90ad', '#9da3c2', '#7f84a3', '#949abb'],
  DARK = '#6d7296',
  WET = '#2c3355';
/** how high the walls are drawn: a bird goes over them, a bull does not look over them */
const HIGH = 8.6;
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** a stone of the keep: where it lies, and which tower it belongs to */
interface Block {
  x: number;
  y: number;
  z: number;
  yaw: number;
  s: number;
  /** which tower or wall */ of: number;
  c: number;
  /** its own number, 0..1 */ r: number;
  x1: number;
  z1: number;
  y1: number;
}
/** what falls: the foot of it, which way it leans, when it starts, how high it is */
interface Stack {
  x: number;
  z: number;
  dx: number;
  dz: number;
  late: number;
  h: number;
  r: number;
}
export class Castle3 {
  readonly root = new T.Group();
  private vc = wooden();
  private vg = glass(wooden());
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private E = new T.Euler();
  private V = new T.Vector3();
  private S = new T.Vector3();
  private bridge = new T.Group();
  private winch = new T.Group();
  private grate = new T.Group();
  private plate = new T.Group();
  private pot = new T.Group();
  private hat: T.Object3D;
  private wheels: { m: T.Object3D; x: number; y: number; z: number; r: number }[] = [];
  private rope: T.Mesh;
  private net: T.Mesh;
  private boing = 9;
  private dreadful = new T.Group();
  private porch = new T.Group();
  /** the beast stands beyond it, to be looked at: the last door and what sits on it are not in the way */
  stage(on: boolean) {
    this.porch.visible = this.dreadful.visible = !on;
  }
  private leaf = new T.Group();
  private keep: T.InstancedMesh;
  private B: Block[] = [];
  private K: Stack[] = [];
  private cones: { m: T.Mesh; of: number; y: number }[] = [];
  private towers: { door: number; m: T.InstancedMesh; B: Block[]; cap: T.Mesh; x: number; z: number; h: number; t: number; jolt: number }[] = [];
  private bars: { o: T.Object3D; door: number }[] = [];
  private cheeseT = 0;
  private still = false;
  constructor(g: Game) {
    const { f } = g,
      { root: R, vc, vg } = this,
      d = g.castle!.def,
      add = (L: G[], m: T.Material = vg, to: T.Object3D = R) => {
        const o = solid(L, m);
        o.frustumCulled = false;
        to.add(o);
        return o;
      };
    this.moats(f);
    // ---- the walls ----
    const L: G[] = [],
      T1: G[] = [],
      piece = W.wall(11, HIGH),
      low = ducks(wooden()),
      turret = W.tower(13);
    for (const w of f.walls) {
      if (!w.stone) continue;
      // on both sides they go on beyond the fence
      const x0 = w.ax < -70 ? -124 : w.ax,
        x1 = w.bx > 70 ? 124 : w.bx,
        n = max(1, round((x1 - x0) / 11)),
        l = (x1 - x0) / n;
      for (let i = 0; i < n; i++) L.push(put(piece, put4(x0 + (i + 0.5) * l, 0, w.az, 0, l / 11, 1, 1.35)));
      for (const [x, e] of [
        [x0, -1],
        [x1, 1],
      ])
        if (abs(x) < 70 && !f.rocks.some((q) => q.stone && abs(q.z - w.az) < 12 && abs(abs(q.x - x) - 13) < 3)) T1.push(put(turret, put4(x + e * -1.5, 0, w.az, 0, 0.92)));
    }
    add([ducking(join(L), () => 1.6, 3)], low);
    add([ducking(join(T1), () => 1.6, 3)], low);
    // ---- the drains: a block of wall with a round hole, and a grating somebody has forgotten to let down ----
    for (const q of f.rocks) {
      if (!q.stone || !q.box || !q.way.length) continue;
      const { hx, hz } = q.box,
        P: G[] = [],
        /** masonry on both sides of the pipe: it ducks, and the pipe lies open */ A: G[] = [],
        w = q.w + 1,
        side = (hx - w) / 2;
      for (const s of [-1, 1]) {
        A.push(part(box(side * 2, HIGH + 1.4, hz * 2), STONE[0], at(q.x + s * (w + side), (HIGH + 1.4) / 2, q.z)));
        A.push(part(box(side * 2 + 0.6, 1.2, hz * 2 + 1), DARK, at(q.x + s * (w + side), 0.6, q.z)));
        for (let i = 0; i < 9; i++) A.push(part(box(2.2, 1.2, 0.3), STONE[1 + (i % 3)], at(q.x + s * (w + 1.5 + (i % 3) * 2.4), 2 + Math.floor(i / 3) * 2.2, q.z + hz + 0.1)));
      }
      P.push(part(box(w * 2 + 1, 2.6, hz * 2), STONE[2], at(q.x, HIGH + 0.2, q.z)));
      for (let i = 0; i < 7; i++) P.push(part(box(1.8, 1.7, 2.6), STONE[1], at(q.x - hx + 1.9 + (i * (hx * 2 - 3.8)) / 6, HIGH + 2.2, q.z + hz - 1.3)));
      // the ring of the drain, before and behind
      for (const s of [-1, 1]) for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * PI;
        P.push(part(box(1.7, 2, 1), i % 2 ? DARK : STONE[1], at(q.x + cos(a) * (w + 0.4), 2.2 + sin(a) * (w - 0.3), q.z + s * (hz + 0.4), 1, 1, 1, 0, 0, a)));
      }
      add(P);
      add([ducking(join(A), () => 2.6, 2.5)], low);
      // hoops hold the pipe: with the roof off one sees that it is round
      const H: G[] = [];
      for (let z = -hz + 2.6; z < hz - 1; z += 4.4) for (let i = 0; i < 10; i++) {
        const a = ((i + 0.5) / 10) * PI;
        H.push(part(box(0.55, 1.62, 0.9), STONE[1], at(q.x + cos(a) * (w - 0.1), 1.9 + sin(a) * (w - 0.1), q.z + z, 1, 1, 1, 0, 0, a)));
      }
      add(H, vc);
      // what runs out of it, and has for years
      add([part(box(w * 1.7, 0.12, hz * 2 + 1), WET, at(q.x, 0.08, q.z)), part(box(w * 1.1, 0.14, hz * 2 + 2), '#46528a', at(q.x + 0.6, 0.09, q.z)), ...[-1, 1].flatMap((s) => [part(cyl(1, 1, 0.12, 18), WET, at(q.x + s * 0.5, 0.08, q.z + s * (hz + 2.4), w * 1.05, 1, 3.6)), part(cyl(1, 1, 0.14, 18), '#46528a', at(q.x + s * 0.8, 0.09, q.z + s * (hz + 2.2), w * 0.78, 1, 2.7))])], vc).castShadow = false;
      const bar = new T.Group();
      add([-3, -1, 1, 3].map((x) => part(cyl(0.22, 0.22, 4.4, 6), INK.slate, at(x, 0, 0))).concat([part(box(8.4, 0.4, 0.4), INK.slate, at(0, 0.6, 0))]), vg, bar);
      bar.position.set(q.x, HIGH - 0.6, q.z + hz + 1.1);
      R.add(bar);
      this.bars.push({ o: bar, door: d.rows.findIndex((r) => abs(r.out - (q.z - hz)) < 12) });
    }
    // ---- the two towers on top of the drains ----
    for (const b of f.barns) if (b.stone) this.towers.push(this.tower(b.x, b.z, b.hx - 1, b.tall ?? 17, b.door));
    this.kitchen(g);
    // ---- the bridge ----
    const r = f.rifts[d.rift],
      br = r.bridge!,
      span = r.half * 2 + 3;
    const deck: G[] = [];
    for (let i = 0; i < 9; i++) deck.push(part(beam(br.w * 2 - 1, 0.7, span / 9 - 0.15), i % 2 ? INK.honey2 : INK.oak2, at(0, 0, (i + 0.5) * (span / 9))));
    for (const s of [-1, 1]) deck.push(part(box(0.9, 1, span), INK.walnut, at(s * (br.w - 1), 0.5, span / 2)), part(ball(0.7), INK.red, at(s * (br.w - 1), 1.1, span - 0.6)));
    add(deck, vg, this.bridge);
    this.bridge.position.set(br.x, 0.25, r.z - r.half - 1.2);
    R.add(this.bridge);
    // the posts of the net, much higher than any wall, and the net
    const high = 27;
    for (const x of [-74, br.x - 13, br.x + 13, 74]) add([part(cyl(0.6, 0.8, high, 8), INK.red, at(x, high / 2, d.net - 9)), part(cyl(0.62, 0.7, 4, 8), INK.cream, at(x, high * 0.5, d.net - 9)), part(cyl(0.61, 0.65, 4, 8), INK.cream, at(x, high * 0.8, d.net - 9)), part(ball(1.1), INK.yolk, at(x, high + 0.5, d.net - 9))]);
    const nm = new T.MeshBasicNodeMaterial({ color: '#fff4dc', side: T.DoubleSide });
    {
      const p: N = positionLocal,
        u: N = abs2(fract(p.x.div(2.4)).sub(0.5)),
        v: N = abs2(fract(p.y.div(2.4)).sub(0.5));
      (nm as N).maskNode = max2(max2(u, v), step(high - 11, abs2(p.y.sub(0)).mul(2).add(0.0)).mul(0.5)).greaterThan(float(0.455));
    }
    this.net = new T.Mesh(new T.PlaneGeometry(148, high - 10, 40, 6), nm);
    this.net.position.set(0, 9.5 + (high - 10) / 2, d.net - 9);
    this.net.frustumCulled = false;
    R.add(this.net);
    // no birds: somebody has painted it on a board
    add([part(cyl(0.24, 0.28, 6, 6), INK.oak, at(br.x - 16, 3, r.z + r.half + 4)), part(cyl(2.7, 2.7, 0.3, 24), INK.red, at(br.x - 16, 7, r.z + r.half + 4, 1, 1, 1, EAST)), part(cyl(2.15, 2.15, 0.36, 24), INK.cream, at(br.x - 16, 7, r.z + r.half + 4.03, 1, 1, 1, EAST)), ...bird(br.x - 16, 7, r.z + r.half + 4.26), part(box(4.6, 0.5, 0.2), INK.red, at(br.x - 16, 7, r.z + r.half + 4.42, 1, 1, 1, 0, 0, -0.75))]);
    // ---- the plate ----
    add([part(cyl(8, 8.4, 0.9, 20), DARK, at(0, 0, 0)), part(cyl(7, 7, 0.96, 20), STONE[1], at(0, 0.05, 0)), ...hoofs()], vc, this.plate);
    this.plate.position.set(d.plate.x, 0.5, d.plate.z);
    R.add(this.plate);
    this.keep = this.stand(g);
    this.hat = this.cook();
    this.rope = new T.Mesh(part(cyl(0.18, 0.18, 1, 5), INK.cream), vc);
    R.add(this.rope);
  }
  /** water between two banks */
  private moats(f: Field) {
    const water = new T.MeshStandardNodeMaterial({ roughness: 0.75 }),
      P: G[] = [],
      line = (q: Rift, x: number) => q.z + q.amp * sin(x * q.f + q.ph);
    for (const q of f.rifts) {
      const x0 = q.from ?? -150,
        L: G[] = [];
      P.push(new T.PlaneGeometry(150 - x0, q.half * 2 + 6, 60, 4).rotateX(-EAST).translate((150 + x0) / 2, -2.6, q.z));
      for (let x = x0, i = 0; x < 150; x += 3.4, i++)
        for (const k of [-1, 1]) {
          const z = line(q, x + 1.7) + k * (q.half + 0.5);
          L.push(part(box(3.3, 3.6, 1.6), STONE[(i * 7 + (k > 0 ? 1 : 0)) % 4], at(x + 1.7, -1.55 - ((i * 5) % 3) * 0.05, z)));
        }
      if (q.from !== undefined) for (let z = -q.half; z < q.half; z += 3) L.push(part(box(1.6, 3.6, 2.9), STONE[1], at(x0 - 0.5, -1.55, q.z + z + 1.5)));
      this.root.add(solid(L, this.vc));
      // reeds, and one duck who does not care whose moat it is
      const D: G[] = [];
      for (const [x, k] of [[-58, 1], [-20, -1], [34, 1], [62, -1]] as const) if (x > x0 + 6) for (let i = 0; i < 5; i++) D.push(part(cyl(0.12, 0.16, 4 + i * 0.3, 5), INK.leaf2, at(x + i * 0.8, -0.8, line(q, x) + k * (q.half - 1.4) + (i % 2), 1, 1, 1, 0.1 * (i - 2), 0, 0.08 * (i - 2))), part(cyl(0.26, 0.26, 1.1, 6), INK.walnut, at(x + i * 0.8, 1.2 + i * 0.1, line(q, x) + k * (q.half - 1.4) + (i % 2))));
      if (D.length) this.root.add(solid(D, this.vc));
    }
    // all of it is one: of several that share a colour and stand in different places only the first was ever drawn
    const w: N = positionWorld,
      v: N = mx_noise_float(vec3(w.x.mul(0.06), w.z.mul(0.34), 3));
    water.colorNode = mix(color('#3d5fa8'), color('#5b83c6'), smoothstep(0.16, 0.22, v)).mul(smoothstep(-0.2, -0.26, v).mul(-0.14).add(1));
    const o = solid(P, water);
    o.castShadow = false;
    this.root.add(o);
  }
  /** a tower of loose stones, twelve sides, and a hat on it */
  private tower(x: number, z: number, r: number, h: number, door: number) {
    const B: Block[] = [],
      n = 14,
      rows = round((h - 3) / 2.3);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const a = ((i + (j % 2) * 0.5) / n) * PI * 2,
          k = (i * 7 + j * 13) % 29;
        B.push({ x: cos(a) * r, y: 1.2 + j * 2.3, z: sin(a) * r, yaw: -a + EAST, s: 1, of: 0, c: (i * 5 + j * 3) % 4, r: k / 29, x1: cos(a) * (r + 5 + (k % 7) * 2.2), z1: sin(a) * (r + 4 + (k % 5) * 2.4), y1: 0.6 });
      }
    const m = this.stones(B.length, (2 * PI * r) / n + 0.25, 2.24, 2.2),
      cap = solid([part(new T.ConeGeometry(r + 2.6, 9, 14), INK.plum, at(0, 4.5, 0)), part(cyl(r + 1.4, r + 1.4, 1.6, 14), DARK, at(0, -0.4, 0)), part(cyl(0.16, 0.16, 4, 5), INK.walnut, at(0, 10.4, 0)), part(box(3, 1.7, 0.12), INK.mustard, at(1.6, 11.4, 0))], this.vg);
    B.forEach((q, i) => m.setColorAt(i, new T.Color(STONE[q.c])));
    this.root.add(m, cap);
    return { door, m, B, cap, x, z, h: rows * 2.3 + 1, t: -1, jolt: 0 };
  }
  private stones(n: number, w: number, h: number, d: number) {
    const s = new T.Shape(),
      a = w / 2 - 0.1,
      b = h / 2 - 0.1;
    s.moveTo(-a, -b);
    s.lineTo(a, -b);
    s.lineTo(a, b);
    s.lineTo(-a, b);
    const geo = new T.ExtrudeGeometry(s, { depth: d - 0.2, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1 }).translate(0, 0, -d / 2 + 0.1),
      m = new T.InstancedMesh(geo, glass(new T.MeshStandardNodeMaterial({ roughness: 0.95 })), n);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }
  /** an open house: one looks in from above and sees what is cooking */
  private kitchen(g: Game) {
    const d = g.castle!.def,
      { root: R, vc, vg } = this,
      q = g.f.rocks.find((k) => k.stone && !k.way.length)!,
      { hx, hz } = q.box!,
      x0 = q.x - hx,
      x1 = q.x + hx,
      z0 = q.z - hz,
      z1 = q.z + hz,
      P: G[] = [],
      F: G[] = [],
      low = 3.4;
    // the wall to the south is only breast-high, with a hatch for the cat in it; and a beam where it was meant to be higher
    for (const [a, b] of [[x0, d.way - 4], [d.way + 4, x1]]) P.push(part(box(b - a, low, 2), STONE[0], at((a + b) / 2, low / 2, z1)), part(box(b - a, 0.6, 2.6), DARK, at((a + b) / 2, low, z1)));
    P.push(part(box(8.6, 0.8, 2.4), INK.red, at(d.way, 4.4, z1)), ...[-4.2, 4.2].map((x) => part(box(0.9, 4.6, 2.4), INK.oak, at(d.way + x, 2.3, z1))));
    P.push(part(box(2, HIGH, hz * 2), STONE[0], at(x0, HIGH / 2, q.z)), part(box(hx * 2, HIGH, 2), STONE[0], at(q.x, HIGH / 2, z0)));
    // to the east it is open where the grating is
    for (const [a, b, h] of [[z0, d.port.z - 6, HIGH], [d.port.z + 6, z1, low]] as const) P.push(part(box(2, h, b - a), STONE[0], at(x1, h / 2, (a + b) / 2)), part(box(2.6, 0.6, b - a), DARK, at(x1, h, (a + b) / 2)));
    P.push(part(box(2.6, 1.6, 13), DARK, at(x1, HIGH - 0.4, d.port.z)));
    // tiles
    for (let i = 0; i < 9; i++) for (let j = 0; j < 17; j++) F.push(part(box(4.35, 0.2, 4.35), (i + j) % 2 ? INK.cream : '#d9675a', at(x0 + 2.4 + i * 4.44, 0.1, z0 + 2.3 + j * 4.46)));
    R.add(solid(F, vc), solid(P, vg));
    const S: G[] = [];
    // the stove with its chimney hood, the table, hams on a line, a shelf of plates
    S.push(part(box(7, 3, 7), INK.slate, at(x1 - 6, 1.5, d.cheese + 14)), part(box(7.6, 0.5, 7.6), '#39404e', at(x1 - 6, 3.2, d.cheese + 14)), part(box(2.6, 1.6, 0.3), '#ff9a3c', at(x1 - 6, 1.3, d.cheese + 17.6)));
    S.push(part(box(5, 0.5, 13), INK.honey, at(x0 + 5.5, 3, d.cheese + 22)), ...[-5.4, 5.4].map((z) => part(box(4, 3, 0.8), INK.oak, at(x0 + 5.5, 1.5, d.cheese + 22 + z))));
    for (const [z, c, s] of [[-4, INK.red, 0.8], [-1.6, INK.leaf2, 0.7], [1, '#f08a2c', 0.62], [3.6, INK.cream, 0.9]] as const) S.push(part(ball(1), c, at(x0 + 5.2, 3.9, d.cheese + 22 + z, s)));
    for (let i = 0; i < 4; i++) S.push(part(ball(1.1), '#d97b6c', at(x0 + 1.9, 5.6, d.cheese - 6 - i * 4.4, 0.6, 1.25, 0.8)), part(cyl(0.16, 0.16, 1.4, 5), INK.snow, at(x0 + 1.9, 6.9, d.cheese - 6 - i * 4.4)));
    R.add(solid(S, vg));
    this.pot.add(solid([part(cyl(2.3, 1.8, 2.8, 16), '#39404e', at(0, 1.4, 0)), part(cyl(2.05, 2.05, 0.2, 16), INK.yolk, at(0, 2.7, 0)), ...[-1, 1].map((s) => part(new T.TorusGeometry(0.5, 0.14, 5, 10), '#39404e', at(s * 2.4, 2, 0)))], vc));
    this.pot.position.set(x1 - 6, 3.4, d.cheese + 14);
    R.add(this.pot);
    // a wall of cheese across the passage
    const c = W.cheese();
    // only for those who look: what lies by the larder. Far more cheese than a wolf eats, a tail with a ribbon to tie it on, and very small boots
    const lar = g.f.barns[3],
      T0: G[] = [];
    for (const [x, z, y, s] of [[-14, 8, 0, 1], [-12.2, 11, 0, 1], [-13, 9.4, 0.98, 0.85], [13.5, 10, 0, 0.8]]) T0.push(c.clone().scale(s, s, s).translate(lar.x + x, y, lar.z + z));
    const tx = lar.x + 8,
      tz = lar.z + 16;
    for (let i = 0; i < 6; i++) T0.push(part(ball(1), i > 4 ? '#c9b9a6' : '#46506a', at(tx + i * 0.95, 0.5, tz + 0.7 * sin(i * 0.9), 0.85, 0.5 + 0.12 * sin(i * 0.8), 0.5 + 0.2 * sin(i * 0.7))));
    T0.push(...[-1, 1].map((s) => part(box(1.5, 0.12, 0.28), INK.red, at(tx - 1.2, 0.3, tz + s * 0.45, 1, 1, 1, 0, s * 0.6))));
    for (const s of [0, 1]) T0.push(part(cyl(0.2, 0.22, 0.7, 8), INK.red, at(lar.x - 6 + s * 0.7, 0.4, lar.z + 15)), part(ball(0.28), INK.red, at(lar.x - 6 + s * 0.7, 0.2, lar.z + 15.25, 1, 0.7, 1.4)));
    R.add(solid(T0.map((q) => (q.index ? q.toNonIndexed() : q)), vc));
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 11 - j; i++) {
        const m = new T.Mesh(c, vc);
        m.castShadow = true;
        const x = d.way - 16.5 + (i + j / 2) * 3.3,
          r = ((i * 7 + j * 3) % 10) / 10;
        this.wheels.push({ m, x, y: 1.6 + j * 2.9, z: d.cheese, r });
        R.add(m);
      }
    // the winch: a handle one can sit on
    const w = this.winch;
    w.add(solid([part(cyl(3.2, 3.2, 1.2, 18), INK.walnut, at(0, 0, 0, 1, 1, 1, EAST)), part(cyl(2.5, 2.5, 1.3, 18), INK.honey, at(0, 0, 0, 1, 1, 1, EAST)), ...[0, 1, 2, 3].map((i) => part(box(9.4, 0.7, 0.7), INK.red, at(0, 0, 0.9, 1, 1, 1, 0, 0, (i * PI) / 4)))], vg));
    w.position.set(d.way, 5.4, d.winch - 6);
    R.add(w, solid([-1, 1].map((s) => part(box(1.4, 6.4, 2.4), INK.oak, at(d.way + s * 4.4, 3.2, d.winch - 7.6))).concat([part(box(12, 1, 1.2), INK.oak2, at(d.way, 6, d.winch - 7.8))]), vg));
    // the grating
    this.grate.add(solid([...[-5, -3, -1, 1, 3, 5].map((z) => part(cyl(0.3, 0.3, 7.4, 6), INK.slate, at(0, 3.7, z))), ...[1.6, 4, 6.4].map((y) => part(box(0.5, 0.5, 12), INK.slate, at(0, y, 0)))], vg));
    this.grate.position.set(x1, 0, d.port.z);
    R.add(this.grate);
  }
  /** his hat, his spoon */
  private cook() {
    const o = new T.Group();
    o.add(solid([part(cyl(0.95, 0.85, 1.1, 14), INK.snow, at(0, 0.5, 0)), ...[0, 1, 2, 3, 4].map((i) => part(ball(0.62), INK.snow, at(cos(i * 1.257) * 0.6, 1.4, sin(i * 1.257) * 0.6))), part(ball(0.7), INK.snow, at(0, 1.75, 0))], this.vc));
    this.root.add(o);
    return o;
  }
  /** the keep: five towers and what is between them, nothing but stones on stones; and in the middle of it a door */
  private stand(g: Game) {
    const { x: X, z: Z } = g.f.gate,
      z0 = Z - 11,
      { K, B } = this,
      w = 4.3,
      h = 3.1,
      heap = (q: Block, i: number) => {
        // where it ends: in a long low heap, and nowhere near the door
        const a = i * 2.39996,
          s = K[q.of];
        q.x1 = q.x + s.dx * (6 + q.y * 0.5) + cos(a) * 4;
        q.z1 = q.z + s.dz * (6 + q.y * 0.5) + sin(a) * 4 - 6;
        if (abs(q.x1 - X) < 15) q.x1 = X + (q.x1 < X ? -1 : 1) * (15 + ((i * 7) % 11));
        q.y1 = 0.9 + ((i * 5) % 4) * 1.5 * max(0, 1 - abs(abs(q.x1) - 30) / 40);
      },
      round2 = (x: number, z: number, r: number, H: number, dx: number, dz: number, late: number) => {
        const of = K.push({ x, z, dx, dz, late, h: H, r }) - 1,
          n = round((2 * PI * r) / w);
        for (let j = 0; j < H / h; j++)
          for (let i = 0; i < n; i++) {
            const a = ((i + (j % 2) * 0.5) / n) * PI * 2;
            // (nobody sees the back of it)
            if (sin(a) < -0.45) continue;
            const e = j > H / h - 2 ? 1.12 : 1;
            B.push({ x: x + cos(a) * r * e, y: h * (j + 0.5), z: z + sin(a) * r * e, yaw: -a + EAST, s: 1, of, c: (i * 5 + j * 3) % 4, r: ((i * 7 + j * 13) % 31) / 31, x1: 0, z1: 0, y1: 0 });
          }
        const c = solid([part(new T.ConeGeometry(r + 2.2, r * 1.9, 14), of % 2 ? INK.plum : '#8a3f55', at(0, r * 0.95, 0)), part(cyl(0.2, 0.2, 5, 5), INK.walnut, at(0, r * 1.9 + 2, 0)), part(box(4, 2.2, 0.15), INK.mustard, at(2.1, r * 1.9 + 3.3, 0))], this.vc);
        c.frustumCulled = false;
        this.cones.push({ m: c, of, y: h * Math.ceil(H / h) });
        this.root.add(c);
      },
      flat = (x: number, z: number, long: number, H: number, dx: number, dz: number, late: number, gap = 0) => {
        const of = K.push({ x, z, dx, dz, late, h: H, r: long / 2 }) - 1,
          n = round(long / w);
        for (let j = 0; j < H / h; j++)
          for (let i = 0; i < n; i++) {
            const u = x + ((i + 0.5 + (j % 2) * 0.5 - 0.25) / n - 0.5) * long;
            if (gap && abs(u - X) < gap && j < 4) continue;
            // teeth on top
            if (j >= H / h - 1 && i % 2) continue;
            B.push({ x: u, y: h * (j + 0.5), z, yaw: 0, s: 1, of, c: (i * 5 + j * 3) % 4, r: ((i * 7 + j * 13) % 31) / 31, x1: 0, z1: 0, y1: 0 });
          }
      };
    // like cards: the outermost begins, each knocks over the next
    round2(X - 56, z0 - 4, 8.5, 27, 1, 0, 0.35);
    flat(X - 40, z0, 18, 15, 1, 0.1, 0.95);
    round2(X - 23, z0 - 6, 8, 36, 1, -0.1, 1.25);
    round2(X + 56, z0 - 4, 8.5, 27, -1, 0, 1.7);
    flat(X + 40, z0, 18, 15, -1, 0.1, 2.2);
    round2(X + 23, z0 - 6, 8, 36, -1, -0.1, 2.45);
    round2(X, z0 - 20, 12, 52, 0.2, -1, 3.1);
    flat(X, z0, 34, 18, 0, -1, 2.95, 9);
    B.forEach(heap);
    const m = this.stones(B.length, w, h - 0.06, 3);
    B.forEach((q, i) => m.setColorAt(i, new T.Color(STONE[q.c])));
    this.root.add(m);
    // the door: a frame, a step, a mat
    const D = this.porch,
      z = Z - 3;
    this.root.add(D);
    D.add(solid([...[-1, 1].map((s) => part(box(2.2, 13, 3), INK.oak, at(X + s * 7.4, 6.5, z))), part(box(19, 2.2, 3.4), INK.red, at(X, 13.6, z)), part(cyl(1.7, 1.7, 0.4, 16), INK.yolk, at(X, 13.6, z + 1.8, 1, 1, 1, EAST)), part(box(7, 0.14, 2.6), INK.leaf, at(X, 0.1, z + 4.4)), part(box(6, 0.16, 1.8), INK.cream, at(X, 0.1, z + 4.4))], this.vc));
    this.leaf.add(solid([...[0, 1, 2, 3, 4, 5].map((i) => part(box(2, 12, 0.8), i % 2 ? INK.honey : INK.honey2, at(1.1 + i * 2.05, 6.2, 0))), ...[2.6, 9.6].map((y) => part(box(12.4, 1, 1.2), INK.red2, at(6.2, y, 0))), part(ball(0.6), INK.yolk, at(11.2, 6, 0.8)), part(box(0.5, 1.1, 0.2), '#241a2c', at(11.2, 4.7, 0.52))], this.vc));
    this.leaf.position.set(X - 6.2, 0, z);
    D.add(this.leaf);
    // ---- their own sheep: to look dreadful with ----
    const o = this.dreadful,
      wool = '#d9d2c4';
    o.add(
      solid([
        ...Array.from({ length: 15 }, (_, i) => part(ball(1.9), i % 4 ? wool : '#c4bba9', at(-4 + (i % 5) * 2, 4.6 + (i % 3) * 1.1, ((i * 7) % 5) - 2))),
        part(ball(2.3), '#3a3040', at(4.6, 6.8, 0.6, 1.1, 1, 0.95)),
        // the look that was meant to frighten everybody
        ...[-1, 1].flatMap((s) => [part(cyl(0.75, 0.75, 0.2, 14), INK.snow, at(4.9 + s * 0.95, 7.5, 2.6, 1, 1, 1, EAST)), part(cyl(0.26, 0.26, 0.24, 8), '#17181d', at(4.9 + s * 0.75, 7.4 + s * 0.15, 2.72, 1, 1, 1, EAST)), part(box(1.7, 0.36, 0.3), '#17181d', at(4.9 + s * 1, 8.4, 2.7, 1, 1, 1, 0, 0, s * 0.5)), part(new T.ConeGeometry(0.5, 2.6, 6), INK.cream, at(4.6 + s * 1.9, 9.6, 0.3, 1, 1, 1, 0, 0, -s * 0.6))]),
        ...[-2, -1, 0, 1, 2].map((i) => part(new T.ConeGeometry(0.28, 0.8, 4), INK.snow, at(4.9 + i * 0.5, 6, 2.75, 1, 1, 1, PI))),
        ...[-3, 0, 2.4].map((x) => part(cyl(0.2, 0.2, 4, 6), INK.oak2, at(x, 1.6, 0.6, 1, 1, 1, 0, 0, x * 0.06))),
        part(box(6, 2, 0.24), INK.cream, at(-0.6, 5, 3.6, 1, 1, 1, 0, 0, 0.06)),
      ], this.vc),
    );
    o.position.set(X, 18.2, z0);
    o.scale.setScalar(1.25);
    this.root.add(o);
    return m;
  }
  on(e: Ev) {
    if (e.type === 'boing') this.boing = 0;
    if (e.type === 'clang') for (const q of this.towers) if (hypot(q.x - (e as { x: number }).x, q.z - (e as { z: number }).z) < 20) q.jolt = 1;
  }
  update(g: Game, dt: number, t: number) {
    const c = g.castle!,
      { f } = g,
      d = c.def,
      r = f.rifts[d.rift],
      { Q, E, V, S, M } = this;
    // ---- the bridge: up it leans on the wall, down it comes with a bang ----
    const k = c.down * c.down;
    this.bridge.rotation.x = -(1 - k) * 1.42 + (c.down > 0.99 ? 0 : 0.02 * sin(t * 30) * c.down);
    this.winch.rotation.z = c.down * 7 + (c.hold ? 0.06 * sin(t * 9) : 0);
    this.plate.position.y += ((c.plate ? -0.1 : 0.5) - this.plate.position.y) * min(1, dt * 12);
    this.grate.position.y = c.up * 6.6;
    {
      const a = V.set(d.way + 5, 5.4, d.winch - 6).clone(),
        l = this.bridge.rotation.x,
        b = V.set(r.bridge!.x - 7, 0.8 + sin(-l) * 19, r.z - r.half - 1 + cos(l) * 19).clone(),
        m = a.clone().add(b).multiplyScalar(0.5);
      this.rope.position.copy(m);
      this.rope.quaternion.setFromUnitVectors(V.set(0, 1, 0), b.clone().sub(a).normalize());
      this.rope.scale.set(1, a.distanceTo(b), 1);
    }
    // ---- the net ----
    this.boing += dt;
    this.net.visible = !!f.net;
    const nk = f.net?.on ? 1 : 0;
    this.net.userData.k = (this.net.userData.k ?? 1) + (nk - (this.net.userData.k ?? 1)) * min(1, dt * 5);
    this.net.scale.y = max(0.04, this.net.userData.k);
    this.net.position.y = 9.5 + 8.5 * this.net.scale.y;
    this.net.rotation.x = 0.16 * exp(-this.boing * 2.4) * sin(this.boing * 17) + 0.01 * sin(t * 1.3);
    // ---- the cook does not turn round ----
    const w = g.packs.find((q) => q.nap === 'crew')?.w[0];
    if (w) {
      this.hat.visible = w.st === 'here';
      this.hat.position.set(w.x, w.y + 5.6, w.z);
      this.hat.rotation.set(0.05 * sin(t * 4), 0, 0.12 * sin(t * 2.6));
    }
    this.pot.rotation.y = t * 0.8;
    // ---- the wall of cheese ----
    this.cheeseT = c.stage > 2 ? this.cheeseT + dt : 0;
    const u = this.cheeseT;
    for (const q of this.wheels) {
      const v = max(0, u - 0.1 * q.r),
        up = 9 + 9 * q.r,
        y = max(0.6, q.y + up * v - 26 * v * v);
      q.m.visible = v < 3;
      q.m.position.set(q.x + (q.r - 0.5) * 34 * min(v, 1.1), y, q.z - (13 + 16 * ((q.r * 7) % 1)) * min(v, 1.1));
      q.m.rotation.set(EAST + v * 9 * (q.r - 0.4), q.r * 2 + v * 4, 0);
      q.m.scale.setScalar(1.05 * (1 - smooth((v - 2.2) / 0.8)));
    }
    // ---- the grating over the drain: up as soon as the tower is gone ----
    for (const q of this.bars) {
      const on = q.door >= 0 && f.doors[d.rows[q.door].door].open,
        y = on ? HIGH + 0.4 : 2.4;
      q.o.position.y += (y - q.o.position.y) * min(1, dt * 7);
    }
    // ---- the towers ----
    for (const q of this.towers) {
      const open = f.doors[q.door].open;
      q.jolt = max(0, q.jolt - dt * 2.4);
      if (!open && q.t >= 0) q.t = -1;
      const first = q.m.userData.set !== true;
      if (open) q.t = q.t < 0 ? 0 : q.t + dt;
      if (!open && !q.jolt && !first && q.m.userData.quiet) continue;
      if (q.t > 5) {
        q.m.visible = q.cap.visible = false;
        continue;
      }
      q.m.visible = q.cap.visible = true;
      q.m.userData.set = true;
      q.m.userData.quiet = !open && !q.jolt;
      q.B.forEach((o, i) => {
        // from the top down each is thrown out, flies, and lies there
        const v = max(0, q.t - (1 - o.y / q.h) * 0.12),
          T = 0.5 + o.r * 0.35 + o.y * 0.02,
          e = min(1, v / T),
          y = o.y + (o.y1 - o.y) * e * e + 9 * e * (1 - e) * (0.4 + o.r),
          s = 1 - smooth((q.t - 3.4 - o.r) / 0.8),
          j = q.jolt * 0.35 * sin(q.jolt * 40 + i);
        Q.setFromEuler(E.set(e * 5 * (o.r - 0.3), o.yaw + e * 2 * (o.r - 0.5), e * 4 * (o.r - 0.6)));
        q.m.setMatrixAt(i, M.compose(V.set(q.x + o.x * (1 + j * 0.08) + (o.x1 - o.x) * e, y + abs(j) * 0.4, q.z + o.z * (1 + j * 0.08) + (o.z1 - o.z) * e), Q, S.setScalar(max(0.001, s))));
      });
      q.m.instanceMatrix.needsUpdate = true;
      const v = max(0, q.t);
      // the hat goes up, thinks it over, and leaves: to the side, for behind it there is something to be seen
      q.cap.position.set(q.x + 52 * v * (q.x < 0 ? -1 : 1), q.h + 0.4 + 40 * v - 22 * v * v + q.jolt * 2.2 * abs(sin(q.jolt * 9)), q.z - 8 * v);
      q.cap.rotation.set(v * 2, v * 3, -v * 1.6 + 0.05 * q.jolt * sin(q.jolt * 30));
      if (q.t > 2.6) q.cap.visible = false;
    }
    this.cards(g, c.fall, t);
  }
  /** one tower knocks over the next, and each comes down stone by stone */
  private cards(g: Game, fall: number, t: number) {
    const { Q, E, V, S, M, B, K, keep } = this,
      X = g.f.gate.x,
      Z = g.f.gate.z;
    // before: a breath of wind goes through it. It has never stood very firmly
    const lean = K.map((k) => {
      const v = max(0, fall - k.late);
      return fall ? min(1.25, 0.62 * v * v) : 0;
    });
    if (!fall && this.still) {
      this.dreadful.rotation.z = 0.03 * sin(t * 1.7);
      return;
    }
    this.still = !fall;
    if (fall < 9)
      B.forEach((q, i) => {
        const k = K[q.of],
          a = lean[q.of],
          v = max(0, fall - k.late - 0.35 - (1 - q.y / k.h) * 0.5 - q.r * 0.25),
          // leaning as a whole, about its foot
          x = q.x + k.dx * sin(a) * q.y,
          z = q.z + k.dz * sin(a) * q.y,
          y = q.y * cos(a),
          // and then each for itself
          e = min(1, v / (0.55 + q.y * 0.018)),
          b = e >= 1 ? abs(sin((v - 0.55 - q.y * 0.018) * 11)) * 1.6 * exp(-(v - 0.55 - q.y * 0.018) * 5) : 0;
        Q.setFromEuler(E.set(k.dz * a + e * 3 * (q.r - 0.4), q.yaw + e * 2.4 * (q.r - 0.5), -k.dx * a + e * 3.4 * (q.r - 0.55)));
        keep.setMatrixAt(i, M.compose(V.set(x + (q.x1 - x) * e, y + (q.y1 - y) * e * e + b, z + (q.z1 - z) * e), Q, S.setScalar(1)));
      });
    keep.instanceMatrix.needsUpdate = true;
    for (const q of this.cones) {
      const k = K[q.of],
        a = lean[q.of],
        v = max(0, fall - k.late - 1),
        y = q.y * cos(a) + 14 * v - 38 * v * v;
      q.m.position.set(k.x + k.dx * sin(a) * q.y + k.dx * v * 8, max(1.4, y), k.z + k.dz * sin(a) * q.y + k.dz * v * 8 - 13 * min(v, 1.6));
      q.m.rotation.set(k.dz * a + (y > 1.4 ? v * 2 : 0), 0, -k.dx * a - (y > 1.4 ? v * 2 * k.dx : 0));
    }
    // their own sheep comes down in one piece, and stands there. On top of the door
    const v = max(0, fall - 3.6),
      y = max(14.4, 18.2 + 10 * v - 34 * v * v);
    this.dreadful.position.set(X + 0.3, fall ? y : 18.2, Z - 11 + 8 * min(1, v * 1.6));
    this.dreadful.rotation.set(0, v && y > 14.4 ? v * 7 : 0, y <= 14.4 ? 0.1 * exp(-v) * sin(v * 12) - 0.05 : 0.03 * sin(t * 1.7));
    // the last wolf lets them out. One has manners
    const o = smooth((fall - 5.3) / 0.9);
    this.leaf.rotation.y = 1.9 * o;
  }
  dispose() {
    this.keep.dispose();
    for (const q of this.towers) q.m.dispose();
  }
}
/** a crane, painted with one stroke */
const bird = (x: number, y: number, z: number): G[] => [part(ball(0.62), '#241a2c', at(x, y - 0.2, z, 1.3, 0.7, 0.2)), part(cyl(0.1, 0.1, 1.6, 5), '#241a2c', at(x + 0.9, y + 0.6, z, 1, 1, 1, 0, 0, -0.5)), part(cyl(0.06, 0.06, 1.7, 5), '#241a2c', at(x - 0.2, y - 1, z)), part(ball(0.5), '#241a2c', at(x - 0.5, y + 0.5, z, 1.5, 0.4, 0.2, 0, 0, 0.9))];
const hoofs = (): G[] => [[-2.6, -2], [2.6, -2], [-2.4, 2.4], [2.4, 2.4]].flatMap(([x, z]) => [-1, 1].map((e) => part(ball(1), DARK, at(x + e * 0.75, 0.55, z, 0.62, 0.08, 1.15))));
