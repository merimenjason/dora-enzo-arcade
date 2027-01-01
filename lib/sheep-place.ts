// Definitely Not Sheep: what stands in a place: barns and their doors, walls of logs, bells, rocks with cracks and thorns, the gate, hay to
// knock over. Honey-coloured wood is what breaks; a red cap says: this stands for ever.
import * as T from 'three/webgpu';
import { positionGeometry, smoothstep, uniform } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RED } from './sheep-figures.js';
import { TOP, ground, inBarn, inRock, off, onWay, sinks, top, type Barn, type Door, type Field, type Rock } from './sheep-field.js';
import { ducking, ducks, glass } from './sheep-glass.js';
import { BEASTS } from './sheep-icons.js';
import type { Game } from './sheep-game.js';
import { Land, at, many, paint, put, snowy, solid, wooden } from './sheep-land.js';
import { House } from './sheep-fall.js';
import { boulder } from './sheep-snow.js';
import * as W from './sheep-wood.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { sin: Sn, cos: Cs, hypot, PI, max: Mx, min: Mn } = Math;
const rnd = (() => {
  let s = 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
})();
/** the pieces look to the south, the doors of the rules to the east */
const EAST = PI / 2;
interface Bit {
  m: T.Mesh;
  vx: number;
  vy: number;
  vz: number;
  wx: number;
  wz: number;
  h: T.Vector3;
  /** it has come to rest */ lies?: boolean;
}
/** a door, and the roof that flies off with it */
interface Leaf {
  g: T.Group;
  planks: T.Mesh[];
  roof: Bit[];
  hx: number;
  up: boolean;
  /** a latch: how far it has swung open */ swing: number;
  jolt: number;
  joltV: number;
  /** seconds since it fell, -1 = it has not */ down: number;
}
export class Place {
  get teases() {
    return this.land.teases;
  }
  readonly root = new T.Group();
  private uO = uniform(0);
  private doors: Leaf[] = [];
  private houses: { h: House; door: number }[] = [];
  private bells: { g: T.Group; b: T.Group; m: T.MeshStandardNodeMaterial }[] = [];
  private hay: T.InstancedMesh;
  private crate: T.InstancedMesh;
  private land: Land;
  /** mountains and clouds: the camera takes them along */ readonly far: T.Group;
  /** one for all that may stand before the flock: each new one costs time while a place is put up */ private vg!: T.Material;
  private vines: T.InstancedMesh | null = null;
  private vine: { x: number; z: number; y: number; k: number; up: number; v: number; s: number }[] = [];
  private leaves: T.Group[] = [];
  private glow: T.Mesh | null = null;
  /** seen once more, long after: what has fallen neither falls nor sinks any further */ lies = false;
  private open = 0;
  constructor(g: Game, signs = true) {
    const { f } = g,
      R = this.root,
      vc = wooden(),
      // hay stays whole, all that is higher goes glassy before the flock
      vg = glass(wooden());
    this.f = f;
    this.vg = vg;
    this.land = new Land(g, vg, vc);
    this.trees = this.land.trees;
    this.far = this.land.far;
    R.add(this.land.root);
    const low = ducks(wooden());
    for (const q of f.rocks) if (!q.stone) this.rock(g, q, vg, low);
    if (f.rocks.some((q) => !q.stone)) this.creepers();
    this.doors = f.doors.map(() => ({ g: new T.Group(), planks: [], roof: [], hx: 0, up: false, swing: 0, jolt: 0, joltV: 0, down: -1 }));
    for (const b of f.barns) if (!b.stone) this.barn(f, b, vg);
    f.doors.forEach((o, i) => {
      if (f.barns.some((b) => b.door === i)) return;
      const G = new T.Group();
      G.position.set(o.x, ground(f, o.x, o.z), o.z);
      G.rotation.y = -o.yaw;
      this.leaf(G, o, i, 0.2);
      // a dam is only breast-high: one must see who pushes
      if (o.how === 'push') G.scale.y = 0.5;
      G.add(solid([-1, 1].map((s) => put(W.log(1), at(0, 0, s * (o.w + 0.6), EAST, 1.1, 1.25, 1.1))), vg));
      R.add(G);
    });
    this.fences(f, vg);
    // ---- the bells: high frames, seen from everywhere ----
    for (const q of g.bells) {
      const under = inBarn(f, q.x, q.z),
        o = new T.Group(),
        k = new T.Group(),
        // (glassy too where they stand before the flock)
        m = glass(wooden());
      m.roughness = 0.45;
      m.emissive = RED.clone();
      m.emissiveIntensity = 0.2;
      o.position.set(q.x, ground(f, q.x, q.z), q.z);
      const needle = g.hooks.some((h) => h.kind === 'rope' && hypot(h.x - q.x, h.z - q.z) < 1);
      // whoever rings it wants to see it: under a roof there is no frame
      if (!under) o.add(solid([needle ? put(W.frame(), at(0, 0, 0, 0, 0.42, 0.52, 0.42)) : W.frame()], vg));
      k.position.y = under ? 13.2 : needle ? 8 : 15.4;
      if (needle) k.scale.setScalar(0.8);
      const bell = new T.Mesh(W.bell(), m);
      bell.castShadow = bell.receiveShadow = true;
      k.add(bell);
      o.add(k);
      R.add(o);
      this.bells.push({ g: o, b: k, m });
    }
    // ---- the wolves' stones ----
    {
      const L: T.BufferGeometry[] = [],
        S = [0, 1, 2].map((k) => W.rock(k, snowy(g) ? W.INK.snow : undefined)),
        den = g.packs.find((k) => k.guard)?.home ?? f.den;
      if (g.packs.some((k) => k.guard)) {
        for (let i = 0; i < 15; i++) {
          const a = (i / 15) * PI * 2;
          if (Sn(a) > 0.55) continue;
          L.push(put(S[i % 3], at(den.x + Cs(a) * 17, ground(f, den.x, den.z), den.z + Sn(a) * 13, rnd() * 6, 1.4 + rnd() * 1.2)));
        }
        R.add(solid(L, vc));
      }
      // where they shut up the sheep they catch: sticks out of the wood, and a rope round them
      const P: T.BufferGeometry[] = [],
        stick = W.log(0);
      for (const k of g.packs)
        for (let i = 0; i < 16 && k.nap !== 'camp' && k.nap !== 'crew' && !k.tower; i++) {
          const a = (i / 16) * PI * 2 + 0.2,
            h = 2.3 + rnd() * 1.1;
          if (Sn(a) > 0.86) continue;
          P.push(put(stick, at(k.home.x + Cs(a) * 5.4, ground(f, k.home.x, k.home.z) - 0.1, k.home.z - (k.guard ? 3 : 0) + Sn(a) * 4.6, rnd() * 6, 0.36, h / 7.8, 0.36, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3)));
        }
      if (P.length) R.add(solid(P, vg));
    }
    // ---- the needles of rock in the holes, and what is on them ----
    if (g.hooks.length) this.pull(g, vc);
    this.way(vc, f);
    if (signs) this.signs(g, vg);
    // ---- hay and crates ----
    const inst = (geo: T.BufferGeometry) => {
      const m = new T.InstancedMesh(geo, vc, 70);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.count = 0;
      R.add(m);
      return m;
    };
    this.hay = inst(W.hay());
    this.crate = inst(W.crate());
  }
  /** what the strike gets hold of: a rope's end, a lever, a key */
  private pulls: { i: number; o: T.Object3D }[] = [];
  private pull(g: Game, vc: T.Material) {
    g.hooks.forEach((h, i) => {
      const y = ground(g.f, h.x, h.z),
        o = new T.Group(),
        add = (geo: T.BufferGeometry, col: string, m: T.Matrix4) => {
          const q = new T.Mesh(geo.applyMatrix4(m), new T.MeshStandardNodeMaterial({ color: col, roughness: 0.6 }));
          q.castShadow = true;
          o.add(q);
          return q;
        };
      o.position.set(h.x, y, h.z);
      if (h.kind === 'rope') {
        o.position.x += 1.1;
        o.position.z += 0.6;
        add(new T.CylinderGeometry(0.12, 0.12, 4.4, 6), '#f0dcae', at(0, 3.4, 0));
        add(new T.SphereGeometry(0.55, 10, 8), W.INK.red, at(0, 1.1, 0));
      } else if (h.kind === 'lever') {
        this.root.add(solid([put(W.crate(), at(h.x, y, h.z, 0.3, 1.1))], vc));
        o.position.y += 1.4;
        o.rotation.z = -0.6;
        add(new T.CylinderGeometry(0.22, 0.28, 4.6, 8), W.INK.honey, at(0, 2.3, 0));
        add(new T.SphereGeometry(0.72, 12, 9), W.INK.red, at(0, 4.7, 0));
      } else if (h.kind === 'key') {
        for (const q of [
          add(new T.TorusGeometry(0.62, 0.2, 8, 16), W.INK.yolk, at(0, 0, 0)),
          add(new T.CylinderGeometry(0.18, 0.18, 2.2, 7), W.INK.yolk, at(0, -1.6, 0)),
          add(new T.BoxGeometry(0.8, 0.26, 0.26), W.INK.yolk, at(0.4, -2.5, 0)),
          add(new T.BoxGeometry(0.6, 0.26, 0.26), W.INK.yolk, at(0.3, -2, 0)),
        ]) {
          const m = q.material as T.MeshStandardNodeMaterial;
          m.emissive.set('#a86a08');
          m.emissiveIntensity = 0.9;
        }
      }
      this.root.add(o);
      this.pulls.push({ i, o });
    });
  }
  private pulled(g: Game, t: number) {
    for (const { i, o } of this.pulls) {
      const h = g.hooks[i];
      if (h.kind === 'key') {
        // it goes up and down with his breath; then it flies to the lock
        const k = Mn(1, h.t / 0.55),
          d = g.f.doors[h.of ?? 0];
        o.visible = !h.done || h.t < 0.6;
        o.position.set(h.x + (d.x - h.x) * k, 3.4 + 0.5 * Sn(t * 1.7) + 34 * k * (1 - k), h.z + (d.z - h.z) * k);
        o.rotation.set(0.5, t * 1.4 + k * 20, 0.5 + k * 9);
      } else if (h.kind === 'lever') o.rotation.z = -0.6 + 1.5 * Mn(1, h.done ? h.t * 5 : 0) + (h.done ? 0 : 0.05 * Sn(t * 3));
      else if (h.kind === 'rope') o.rotation.z = Sn(h.t * 9) * 0.4 * (h.done ? Math.exp(-h.t) : 0) + 0.06 * Sn(t * 1.6);
    }
  }
  private barn(f: Field, b: Barn, vg: T.Material) {
    if (f.doors[b.door].how === 'roof') {
      const h = new House(f, b, vg),
        d = this.doors[b.door];
      this.houses.push({ h, door: b.door });
      d.hx = b.hx;
      for (const m of h.cap) d.roof.push({ m, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, h: m.position.clone() });
      this.root.add(h.root);
      return;
    }
    const B = new T.Group(),
      L: T.BufferGeometry[] = [],
      low = !b.roof && f.doors[b.door].how === 'latch';
    const o = this.doors[b.door];
    B.position.set(b.x, ground(f, b.x, b.z), b.z);
    B.rotation.y = -b.yaw;
    // without a roof the side towards the watcher is only knee-high: one must see what stands up in there
    const knee = b.roof || low ? 0 : Cs(b.yaw) > 0.7 ? 1 : Cs(b.yaw) < -0.7 ? -1 : 0;
    const board = (x: number, z: number, along: boolean, len: number) => {
      const c = Mx(1, Math.round(len / 1.8));
      for (let i = 0; i < c; i++) {
        const u = ((i + 0.5) / c - 0.5) * len;
        L.push(W.board((len / c) * 0.96, 7.6 + rnd() * 0.3, i, i % 5 === 2).applyMatrix4(at(x + (along ? u : 0), 0, z + (along ? 0 : u), along ? 0 : EAST, 1, knee && z === knee * b.hz ? 0.42 : 1, 1)));
      }
    };
    board(0, -b.hz, true, b.hx * 2);
    board(0, b.hz, true, b.hx * 2);
    board(-b.hx, 0, false, b.hz * 2);
    const { w } = f.doors[b.door],
      side = b.hz - w;
    board(b.hx, -w - side / 2, false, side);
    board(b.hx, w + side / 2, false, side);
    for (const [x, z] of [
      [-b.hx, -b.hz],
      [-b.hx, b.hz],
      [b.hx, -b.hz],
      [b.hx, b.hz],
      [b.hx, -w],
      [b.hx, w],
    ])
      L.push(put(W.post(), at(x, 0, z, 0, 1.7, 8.4 / 3.4, 1.7)));
    // under a roof two beams hold the ridge over the door, and the bell or a painted flower hangs there
    if (b.roof) for (const u of [-1, 1]) L.push(put(W.rail(9.4), at(b.hx - 0.2, 11.5, u * 4.1, EAST, 1, 1.5, 1.6, 0, u * 0.5)));
    B.add(solid(L, vg));
    this.leaf(B, f.doors[b.door], b.door, b.hx + 0.2);
    o.hx = b.hx;
    this.root.add(B);
    if (!b.roof) {
      // hurdles: whoever goes over them must be seen inside
      if (low) {
        B.scale.y = 0.5;
        this.pens.push({ o: B, door: b.door });
      }
      return;
    }
    const n = 9,
      u = (b.hx * 2 - 2.6) / n;
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        const m = new T.Mesh(W.shingle(u, b.hz * 1.22, i), vg);
        m.position.set(-b.hx - 1.5 + u * (i + 0.5), 11 - 0.4 * (i % 2), s * b.hz * 0.52);
        m.rotation.x = s * 0.5;
        m.castShadow = m.receiveShadow = true;
        B.add(m);
        o.roof.push({ m, vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, h: m.position.clone() });
      }
  }
  /** hurdles, knee-high: after a bull they lie */
  private pens: { o: T.Group; door: number }[] = [];
  /** a bull has just gone through that one */
  flat(i: number) {
    for (const q of this.pens) if (q.door === i) q.o.scale.y = 0.13;
  }
  private bolts: { i: number; m: T.Mesh }[] = [];
  /** the planks of a door */
  private leaf(B: T.Group, o: Door, i: number, x: number) {
    const G = this.doors[i].g,
      n = Math.round(o.w * 1.06);
    G.position.set(x, 0, 0);
    const m0 = this.vg,
      wide = (o.w * 2 - 1) / n,
      kinds = [0, 1, 2, 3].map((k) => W.plank(wide * 0.95, 7.2, k).translate(0, -3.6, 0).rotateY(EAST));
    for (let k = 0; k < n; k++) {
      const m = new T.Mesh(kinds[k % 4], m0);
      m.position.set(0, 3.6, (o.w * 2 - 1) * ((k + 0.5) / n - 0.5));
      m.castShadow = m.receiveShadow = true;
      G.add(m);
      this.doors[i].planks.push(m);
    }
    const iron = new T.Mesh(W.iron(o.w * 1.8).rotateY(EAST), m0);
    iron.castShadow = true;
    iron.userData.goes = true;
    G.add(iron);
    // bolted: a great bar right across, or a lock
    if (o.bolt) {
      const lock = o.how === 'latch',
        q = new T.Mesh(lock ? new T.BoxGeometry(0.9, 2.6, 2.6) : new T.BoxGeometry(1, 1.4, o.w * 2.1), new T.MeshStandardNodeMaterial({ color: lock ? W.INK.yolk : W.INK.slate, roughness: 0.5 }));
      q.position.set(lock ? 0.9 : -1, 4.2, 0);
      q.castShadow = true;
      G.add(q);
      this.bolts.push({ i, m: q });
    }
    B.add(G);
  }
  /** walls that belong to no barn: a palisade of pointed logs */
  private logs: { m: T.InstancedMesh[]; w: Field['walls'][number]; i: number; n: number; t: number }[] = [];
  private fences(f: Field, vc: T.Material) {
    const kinds = [0, 1].map((k) => W.log(k));
    for (const w of f.walls) {
      if (w.barn || w.stone || w.door >= 0) continue;
      const n = Mx(1, Math.round(hypot(w.bx - w.ax, w.bz - w.az) / 1.5)),
        // every fifth has flowers painted on it
        m = kinds.map((q) => {
          const o = new T.InstancedMesh(q, vc, n);
          o.castShadow = o.receiveShadow = true;
          o.frustumCulled = false;
          this.root.add(o);
          return o;
        });
      this.logs.push({ m, w, i: f.walls.indexOf(w), n, t: -1 });
    }
    this.stand(f, 0, true);
  }
  /** the logs, upright; where the wall has gone they topple one after the other, away from the gate in it */
  private stand(f: Field, dt: number, all = false) {
    for (const o of this.logs) {
      if (o.w.on && !all && o.t < 0) continue;
      if (o.w.on) o.t = -1;
      else if (o.t < 0) o.t = 0;
      else if (o.t < 9) o.t += dt;
      else continue;
      const { w, n, m } = o,
        K = [0, 0];
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n,
          x = w.ax + (w.bx - w.ax) * u,
          z = w.az + (w.bz - w.az) * u,
          s = ((i * 37) % 11) / 11,
          tall = w.of !== undefined && f.doors[w.of].how === 'push' ? 0.52 : 0.94,
          k = o.t < 0 ? 0 : Mx(0, o.t - i * 0.045),
          // falls like a tree: slowly, then all at once
          fall = Mn(PI / 2 - 0.06, k * k * 3.4),
          yaw = -Math.atan2(w.bz - w.az, w.bx - w.ax) + (s - 0.5) * (fall > 0 ? 0.5 : 0.2);
        this.Q.setFromEuler(this.E.set(-fall + (s - 0.5) * 0.06, yaw, 0, 'YXZ'));
        const kind = i % 5 === 2 ? 1 : 0;
        m[kind].setMatrixAt(K[kind]++, this.M.compose(this.V.set(x, ground(f, x, z) + (fall > 0 ? 0.5 * Sn(fall) : 0), z), this.Q, this.S.set(1, tall + s * 0.14, 1)));
      }
      this.S.set(1, 1, 1);
      m.forEach((q, k) => {
        q.count = K[k];
        q.instanceMatrix.needsUpdate = true;
      });
    }
  }
  /** a lump of rock with a crack that winds into a hollow; thorns wherever nobody may go */
  private rock(g0: Game, q: Rock, vc: T.Material, low: T.Material) {
    const f = g0.f,
      C = paint(g0),
      stone = [new T.Color(C.rock ?? '#b3aa9a'), new T.Color(C.rock2 ?? '#958c80')],
      moss = new T.Color(snowy(g0) ? W.INK.snow : C.rock ? C.ground : '#79ad4c'),
      LX = q.box ? q.box.hx * 2 + 16 : 82,
      LZ = q.box ? q.box.hz * 2 + 16 : 82,
      g = new T.PlaneGeometry(LX, LZ, Math.ceil(LX), Math.ceil(LZ)).rotateX(-PI / 2).toNonIndexed(),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      high = (x: number, z: number) => {
        if (q.bare) return boulder(q, hypot(x - q.x, z - q.z), x, z);
        const h = q.hollow ? q.hollow.r + 0.6 - hypot(x - q.hollow.x, z - q.hollow.z) : -99,
          w = q.w + 0.5 - onWay(f, x, z, q).d,
          e = Mx(h, w, off(q, x, z) + 0.4);
        if (e > 0) return -0.3;
        // lower towards the camera, so that one sees into it
        const back = q.box ? 0.25 : 1 - Mn(1, Mx(0, (z - q.z + 20) / 40)),
          top = 3.4 + back * 7 + 1.2 * Sn(x * 0.7) * Cs(z * 0.6) + 0.8 * Sn(x * 1.9 + z);
        return top * Mn(1, 0.35 - e * 0.5);
      };
    this.hills.push({ q, high });
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + q.x,
        z = p.getZ(i) + q.z,
        y = high(x, z);
      p.setY(i, y + ground(f, x, z));
    }
    g.deleteAttribute('uv');
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeVertexNormals();
    // each little face one colour: stone below, painted green where it lies flat
    for (let i = 0, k = new T.Color(); i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 - ground(f, p.getX(i) + q.x, p.getZ(i) + q.z),
        up = g.attributes.normal.getY(i);
      // what would lie below the meadow is not there at all
      if (y < -0.25) for (const j of [1, 2]) p.setXYZ(i + j, p.getX(i), p.getY(i), p.getZ(i));
      k.copy(stone[(i / 6 + Math.floor(y)) % 5 < 2 ? 1 : 0]);
      if (up > 0.72 && y > 2) k.copy(moss);
      for (let j = 0; j < 3; j++) col.set([k.r, k.g, k.b], (i + j) * 3);
    }
    const m = new T.Mesh(
      ducking(g.translate(q.x, 0, q.z), (x, z) => ground(f, x, z) + 1.3),
      low,
    );
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
    if (q.bare) return;
    // thorns: a few great coils, none in another, so that each is read as one
    const bush: T.Matrix4[] = [],
      seats: [number, number][] = [],
      count = q.box ? Math.round(q.box.hx * q.box.hz * 0.12) : 34;
    for (let t = 0; t < 4000 && bush.length < count; t++) {
      const x = q.x + (rnd() - 0.5) * (LX - 12),
        z = q.z + (rnd() - 0.5) * (LZ - 12);
      if (off(q, x, z) > -1.2 || inRock(f, x, z) === 2 || seats.some(([a, b]) => hypot(a - x, (b - z) * 1.25) < 4.3)) continue;
      const w = onWay(f, x, z, q).d - q.w;
      if (w < 2 || (q.hollow && hypot(x - q.hollow.x, z - q.hollow.z) < q.hollow.r + 2)) continue;
      const s = 0.95 + rnd() * 0.35;
      seats.push([x, z]);
      bush.push(at(x, high(x, z) - 0.35 + ground(f, x, z), z, (rnd() - 0.5) * 1.1, s, s, s, 0, (rnd() - 0.5) * 0.16));
    }
    this.root.add(many(W.thorn(0), vc, bush.filter((_, i) => i % 2)), many(W.thorn(1), vc, bush.filter((_, i) => !(i % 2))));
    // a painted gate at each end of the way through, turned a little to whoever looks
    if (q.way.length > 1)
      for (const i of [0, q.way.length - 1]) {
        const o = new T.Group();
        const a = q.way[i],
          b = q.way[i ? i - 1 : 1],
          d = Math.atan2(a.z - b.z, a.x - b.x),
          // (its opening looks along the way)
          e = d > 0 ? -d + PI / 2 : -d - PI / 2,
          x = a.x + (b.x - a.x) * 0.55,
          z = a.z + (b.z - a.z) * 0.55;
        o.add(solid([put(W.arch(q.w * 2 + 2.6), at(x, ground(f, x, z), z, e + (Cs(d) < 0 ? 0.5 : -0.5)))], vc));
        this.root.add(o);
        this.arches.push({ o, x, z });
      }
    const top0: { x: number; z: number }[] = [];
    if (q.box) for (let i = 0; i < (q.box.hx + q.box.hz) * 0.3; i++) top0.push({ x: q.x + (rnd() - 0.5) * 2 * (q.box.hx - 2), z: q.z + (rnd() - 0.5) * 2 * (q.box.hz - 2) });
    else for (let i = 0; i < 20; i++) top0.push({ x: q.x + Cs(i * 0.314) * (q.r - 2.2), z: q.z + Sn(i * 0.314) * (q.r - 2.2) });
    if (q.hollow) for (let i = 0; i < 8; i++) top0.push({ x: q.hollow.x + Cs(i * 0.785) * (q.hollow.r + 2), z: q.hollow.z + Sn(i * 0.785) * (q.hollow.r + 2) });
    for (const o of top0) if (off(q, o.x, o.z) < -1 && onWay(f, o.x, o.z, q).d > q.w + 2.4) this.vine.push({ ...o, y: Mx(0, high(o.x, o.z)) - 0.4, k: o.z > q.z + 9 || q.box ? 0.7 : 0.86, up: 0, v: 0, s: rnd() });
  }
  /** the painted gates before the cracks */ private arches: { o: T.Group; x: number; z: number }[] = [];
  private creepers() {
    if (!this.vine.length) return;
    // long thorny vines, a roof for whoever comes by air: they lash up at the bird
    const way = new T.CatmullRomCurve3([new T.Vector3(0, -0.5, 0), new T.Vector3(-0.9, 3.4, 0), new T.Vector3(0.1, 7, 0), new T.Vector3(2.4, 9.4, 0), new T.Vector3(4.2, 9.2, 0)]),
      V: T.BufferGeometry[] = [],
      stem = (q: T.BufferGeometry, c: string, m: T.Matrix4) => {
        const o = q.toNonIndexed().applyMatrix4(m),
          k = new T.Color(c);
        o.deleteAttribute('uv');
        o.setAttribute('color', new T.BufferAttribute(new Float32Array(o.attributes.position.count * 3).map((_, i) => [k.r, k.g, k.b][i % 3]), 3));
        return o;
      };
    for (let i = 0; i < 7; i++) {
      const a = way.getPoint(i / 7),
        b = way.getPoint((i + 1) / 7),
        d = b.clone().sub(a),
        l = d.length(),
        w = 0.66 - i * 0.075,
        z = -Math.atan2(d.x, d.y);
      V.push(stem(new T.CylinderGeometry(w * 0.86, w, l * 1.06, 7), W.INK.walnut2, at((a.x + b.x) / 2, (a.y + b.y) / 2, 0, 0, 1, 1, 1, 0, z)));
      for (const s of [-1, 1]) V.push(stem(new T.CylinderGeometry(0, 0.26, 1.2, 5), W.INK.honey2, at(b.x + s * Cs(z) * 0.55, b.y + s * Sn(z) * 0.55, 0, 0, 1, 1, 1, 0, z - s * 1.35)));
    }
    const m2 = this.vg;
    this.vines = new T.InstancedMesh(mergeGeometries(V)!, m2, this.vine.length);
    this.vines.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.vines.frustumCulled = false;
    this.vines.castShadow = true;
    this.root.add(this.vines);
  }
  /** warnings on posts, such as stand on every farm: who is about here */
  private signs(g: Game, vc: T.Material) {
    const { f } = g;
    for (const { x, z, pic: k } of g.place.signs(f)) {
      const y = ground(f, x, z);
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 224;
      const x2 = c.getContext('2d')!;
      x2.lineJoin = x2.lineCap = 'round';
      const tri = new Path2D('M128 22 L238 204 L18 204 Z');
      x2.fillStyle = x2.strokeStyle = '#ff2b3d';
      x2.lineWidth = 34;
      x2.stroke(tri);
      x2.fillStyle = '#fffdf6';
      x2.fill(tri);
      x2.translate(128 - 56, 116);
      x2.scale(1.12, 1.12);
      x2.fillStyle = x2.strokeStyle = '#17181d';
      for (const s of BEASTS[k]) {
        const p = new Path2D(s.d);
        if (s.w) {
          x2.lineWidth = s.w;
          x2.stroke(p);
        } else x2.fill(p);
      }
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 8;
      const m = new T.Mesh(new T.PlaneGeometry(6.6, 5.8), new T.MeshBasicNodeMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide }));
      m.position.set(x, y + 6.4, z + 0.3);
      m.rotation.x = -0.18;
      m.castShadow = true;
      this.root.add(m, solid([put(W.log(0), at(x, y, z, 0, 0.42, 0.95, 0.42))], vc));
    }
  }
  /** the gate at the end of the way */
  private way(vc: T.Material, f: Field) {
    const G = new T.Group(),
      W0 = 7.5;
    G.position.set(f.gate.x + f.gate.ux, ground(f, f.gate.x, f.gate.z), f.gate.z + f.gate.uz);
    G.rotation.y = -Math.atan2(f.gate.uz, f.gate.ux);
    G.add(solid([W.gate(W0).rotateY(EAST), ...[-1, 1].map((s) => put(W.rail(6), at(0, 1.6, s * (W0 + 5), EAST, 1, 4, 1)))], vc));
    for (const s of [-1, 1]) {
      const l = new T.Group();
      l.add(solid([W.wing(W0 - 0.3).rotateY(s * EAST)], vc));
      l.position.z = s * W0;
      G.add(l);
      this.leaves.push(l);
    }
    // evening light falls through it
    const gm = new T.MeshBasicNodeMaterial({ color: '#ffe2a0', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const uvq: N = positionGeometry;
    gm.opacityNode = (this.uO as N).mul(smoothstep(-15, 15, uvq.x)).mul(smoothstep(7.5, 5, uvq.z.abs())).mul(0.85);
    this.glow = new T.Mesh(new T.PlaneGeometry(30, 15).rotateX(-PI / 2), gm);
    this.glow.position.set(-6, 0.06, 0);
    this.glow.renderOrder = 2;
    G.add(this.glow);
    this.root.add(G);
    this.arch = G;
  }
  private arch: T.Group | null = null;
  /** the beast stands beyond it, to be looked at: the gate is not in the way */
  stage(on: boolean) {
    if (this.arch) this.arch.visible = !on;
  }
  private hills: { q: Rock; high: (x: number, z: number) => number }[] = [];
  private trees: [number, number, number][];
  /** does anything of the meadow stand on the line from there to the eye? */
  hides(x: number, y: number, z: number, ex: number, ey: number, ez: number) {
    const l = hypot(ex - x, ez - z) || 1,
      { f } = this;
    for (let d = 1.4; d < l; d += 1.1) {
      const u = d / l,
        X = x + (ex - x) * u,
        Z = z + (ez - z) * u,
        // over the ground there
        Y = y + (ey - y) * u - (f.ledges.length ? ground(f, X, Z) : 0);
      if (Y < -0.6) return true;
      if (Y > 17) {
        if (f.ledges.length) continue;
        return false;
      }
      for (const { q, high } of this.hills) if (off(q, X, Z) < 0 && high(X, Z) + 1 > Y) return true;
      for (const b of f.barns) {
        const c = Cs(b.yaw),
          s = Sn(b.yaw),
          p = Math.abs((X - b.x) * c + (Z - b.z) * s),
          q = Math.abs((Z - b.z) * c - (X - b.x) * s),
          { open, w } = f.doors[b.door];
        if (p >= b.hx + 1 || q >= b.hz + 1) continue;
        if (Y < (b.roof || Z < b.z + b.hz - 1.5 ? TOP.wall : 3.4) && (p > b.hx - 0.8 || q > b.hz - 0.8) && !(open && p > b.hx - 0.8 && q < w && (X - b.x) * c + (Z - b.z) * s > 0)) return true;
        if (b.roof && !open && Y > TOP.wall && Y < top(f, X, Z)) return true;
      }
      if (Math.abs(X) > f.hx || Math.abs(Z) > f.hz) for (const [tx, tz, h] of this.trees) if (Y < h && hypot(X - tx, Z - tz) < 4.2 * (1 - Y / h) + 0.4) return true;
      for (const o of this.vine) if (Mx(Math.abs(X - o.x), Math.abs(Z - o.z)) < 1.1 && Y < 11) return true;
    }
    return false;
  }
  private f!: Field;
  /** the door that was hit: the nearest */
  clang(g: Game, x: number, z: number, left: number) {
    let d = 1e9,
      k = -1;
    g.f.doors.forEach((o, i) => {
      const e = hypot(o.x - x, o.z - z);
      if (!o.open && e < d) {
        d = e;
        k = i;
      }
    });
    if (k >= 0) this.bent(this.doors[k], left);
    this.houses.find((q) => q.door === k)?.h.hit();
  }
  /** its planks fall inwards, one a little after the other, and stay there */
  private fell(o: Leaf, t: number) {
    o.planks.forEach((q, i) => {
      const u = Mx(0, t - 0.03 * ((i * 3) % 4)),
        a = Mn(1, u * u * 9) * (PI / 2);
      q.scale.y = i % 4 === 2 ? 0.6 : 1;
      q.position.x = -(3.6 + ((i * 7) % 5) * 0.7 * Mn(1, u * 3)) * Sn(a);
      q.position.y = 3.6 * Cs(a) + 0.2 + 0.1 * (i % 3);
      q.rotation.set((((i * 7) % 5) - 2) * 0.12 * Sn(a), (((i * 5) % 7) - 3) * 0.09 * Sn(a), a);
    });
  }
  private bent(o: Leaf, left: number) {
    o.joltV += 9;
    o.planks.forEach((q, i) => {
      const u = 1 - left,
        // after the first good hit two of them are broken: one sees that it gives
        gone = u > 0.3 && i % 4 === 2;
      q.scale.y = gone ? 0.42 : 1;
      q.position.y = gone ? 5.6 : 3.6;
      q.position.x = q.rotation.y = 0;
      q.rotation.x = (((i * 7) % 5) - 2) * 0.05 * u;
      q.rotation.z = (((i * 3) % 4) - 1.5) * 0.09 * u;
    });
  }
  burst(i: number) {
    // the gate in the fence: its wings fly open at once
    if (i < 0) this.open = 0.8;
    const o = this.doors[i];
    if (!o || o.up) return;
    o.up = true;
    // the door lies where it fell; a roof takes its walls with it
    o.down = 0;
    for (const q of o.g.children) if (q.userData.goes) q.visible = false;
    for (const q of o.roof) {
      const u = (q.h.x + o.hx) / (2 * o.hx);
      q.vx = -8 - 16 * rnd() * (1 - u) - 6;
      q.vz = Math.sign(q.h.z) * (12 + rnd() * 18);
      q.vy = 20 + rnd() * 16 * (0.4 + u);
      q.wx = (rnd() - 0.5) * 7 + Math.sign(q.h.z) * 3;
      q.wz = (rnd() - 0.5) * 5;
    }
  }
  dispose() {
    this.land.dispose();
    this.root.traverse((o) => (o as T.Mesh).geometry?.dispose());
  }
  /** Another game on the same ground. Everything that is asked for later belongs to that one from now on: its walls, its doors */
  renew(g: Game) {
    this.f = g.f;
    for (const o of this.logs) {
      o.w = g.f.walls[o.i];
      o.t = -1;
    }
    this.stand(g.f, 0, true);
    this.teases.renew();
    for (const q of this.pens) q.o.scale.y = 0.5;
    this.open = 0;
    for (const { h } of this.houses) h.renew();
    for (const o of this.doors) {
      o.up = false;
      o.down = -1;
      for (const q of o.g.children) q.visible = true;
      this.bent(o, 1);
      o.jolt = o.joltV = 0;
      for (const q of o.roof) {
        q.m.position.copy(q.h);
        q.m.visible = true;
        q.lies = false;
        q.m.rotation.set(Math.sign(q.h.z) * 0.5, 0, 0);
      }
    }
  }
  private E = new T.Euler();
  private Q = new T.Quaternion();
  private M = new T.Matrix4();
  private V = new T.Vector3();
  private S = new T.Vector3(1, 1, 1);
  update(g: Game, dt: number, t: number) {
    for (const { h, door } of this.houses) h.update(g.f.doors[door].open, !!g.f.gale?.on, g.stop || (this.lies && g.f.doors[door].open) ? 0 : dt, t);
    if (this.pulls.length) this.pulled(g, t);
    for (const { i, m } of this.bolts) m.visible = !!g.f.doors[i].bolt;
    for (const o of this.doors) if (o.down >= 0 && o.down < 2 && !g.stop) this.fell(o, (o.down += dt));
    for (const o of this.doors) {
      o.joltV += -o.jolt * 900 * dt - o.joltV * 12 * dt;
      o.jolt += o.joltV * dt;
      o.g.rotation.z = o.jolt * 0.25;
    }
    // the gate swings open; the bell's beam holds
    this.open += ((g.f.gate.open ? 1 : 0) - this.open) * Mn(1, dt * 2.4);
    this.leaves.forEach((l, i) => {
      l.rotation.y = (i ? 1 : -1) * 1.9 * this.open;
    });
    this.uO.value = this.open * (0.8 + 0.2 * Sn(t * 2.2));
    if (this.vines) {
      const { p, b } = g,
        air = b.on && b.alt > TOP.thorns * 0.7;
      this.vine.forEach((o, i) => {
        const near = air && hypot(o.x - p.x, o.z - p.z) < 27,
          n = Mx(1, Math.ceil(dt / 0.008));
        for (let k = 0; k < n; k++) {
          o.v += (((near ? 1 : 0) - o.up) * 170 - o.v * 11) * (dt / n);
          o.up += o.v * (dt / n);
        }
        const to = near ? Math.atan2(p.z - o.z, p.x - o.x) : o.s * 6.283,
          // as high as the rules say, never higher: a bird that crosses is above them. Towards the watcher a little less, or one would not
          // see in
          y = ((TOP.thorns - 0.4 - o.y) / 9.4) * Mn(1, o.k + o.s * 0.08 + 0.05 * Sn(t * 1.9 + o.s * 40) + Mx(0, o.up) * 0.2),
          // and under it they close: nobody comes down in here
          wide = 1.5 + Mx(0, o.up) * 1.1;
        this.Q.setFromEuler(this.E.set(0, -to + Sn(t * (1.2 + 5 * Mx(0, o.up)) + o.s * 9) * (0.12 + 0.3 * Mx(0, o.up)), Sn(t * 1.7 + o.s * 20) * 0.06 - Mx(0, Sn(t * 1.3 + o.s * 33)) ** 8 * 0.5, 'YXZ'));
        this.vines!.setMatrixAt(i, this.M.compose(this.V.set(o.x, o.y + ground(g.f, o.x, o.z), o.z), this.Q, this.S.set(wide, Mx(0.3, y), 1.5)));
      });
      this.S.set(1, 1, 1);
      this.vines.instanceMatrix.needsUpdate = true;
    }
    this.stand(g.f, g.stop ? 0 : dt);
    this.land.broken(g.f);
    // a snake goes through them. For whoever is too large they make room, and come up again behind
    for (const q of this.arches) {
      const b = g.b,
        big = b.on && b.kind !== 1 && b.alt < 9 && hypot(q.x - g.p.x, q.z - g.p.z) < 5 + 7.5 * (b.q?.s ?? 1);
      q.o.position.y += ((big ? -12 : 0) - q.o.position.y) * Mn(1, dt * 9);
    }
    this.doors.forEach((o, i) => {
      if (g.f.doors[i].how === 'latch') {
        // it swings open, without a sound
        const w = g.f.doors[i].w,
          e = (o.swing += ((g.f.doors[i].open ? 1.9 : 0) - o.swing) * Mn(1, dt * 5));
        o.g.rotation.y = -e;
        o.g.position.x = o.hx + 0.2 + Sn(e) * w;
        o.g.position.z = w - Cs(e) * w;
        return;
      }
      if (g.f.doors[i].open && !o.up) this.burst(i);
      if (!o.up || g.stop) return;
      for (const q of o.roof) {
        const m = q.m;
        // (over the sea it goes on down, and is gone)
        this.V.copy(m.position).applyMatrix4(m.parent!.matrixWorld);
        const wet = !g.lake && sinks(g.f, this.V.x, this.V.z);
        if (m.position.y < -60) {
          m.visible = false;
          continue;
        }
        if (m.position.y <= 0.4 && q.vy <= 0 && (!wet || q.lies)) {
          m.position.y = 0.4;
          continue;
        }
        q.vy -= 38 * dt;
        m.position.x += q.vx * dt;
        m.position.y += q.vy * dt;
        m.position.z += q.vz * dt;
        m.rotation.x += q.wx * dt;
        m.rotation.z += q.wz * dt;
        if (m.position.y < 0.4 && !wet && m.position.y > -2) {
          q.lies = true;
          m.position.y = 0.4;
          m.rotation.x = Math.round(m.rotation.x / PI) * PI + 0.03;
          m.rotation.z = Math.round(m.rotation.z / PI) * PI;
        }
      }
    });
    g.bells.forEach((q, i) => {
      const { b, m } = this.bells[i],
        a = q.rung ? Math.exp(-q.t * 0.7) : 0;
      b.rotation.z = Sn(q.t * 7) * 0.75 * a + Sn(t * 1.1 + i) * 0.03;
      m.emissiveIntensity = q.rung ? 0.06 + a * 0.8 : 0.16 + 0.12 * Sn(t * 3);
    });
    let h = 0,
      c = 0;
    for (const o of g.props) {
      this.Q.setFromEuler(this.E.set(o.tip, o.yaw, o.tip * 0.6, 'YXZ'));
      this.M.compose(this.V.set(o.x, o.y + (g.f.ledges.length ? ground(g.f, o.x, o.z) : 0), o.z), this.Q, this.S);
      if (o.kind) this.crate.setMatrixAt(c++, this.M);
      else this.hay.setMatrixAt(h++, this.M);
    }
    this.hay.count = h;
    this.crate.count = c;
    this.hay.instanceMatrix.needsUpdate = this.crate.instanceMatrix.needsUpdate = true;
  }
}
