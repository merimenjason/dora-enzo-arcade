// Definitely Not Sheep: the costume. Horns, a ring, a bill, eyes, a tongue: the few things sheep cannot be. They hang on the bones
// of the beast, jump on when it is nearly up, and drop off when it falls apart.
import * as T from 'three/webgpu';
import { BULL, CRANE, FR, FRIEND, SNAKE, WOLF } from './sheep-beast.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Game } from './sheep-game.js';

const { sin, max, min, sign } = Math;
type P3 = [number, number, number];
interface Piece {
  kind: number;
  bone: number;
  m: T.Object3D;
  r: P3;
  /** a tongue: goes in and out */ lick?: boolean;
  /** opens and shuts: 1 = to its right, -1 = to its left */ eye?: number;
  /** it sits at the end of the tail, and not behind the head */ tail?: boolean;
  /** only worn when it has been bought */ buy?: 'collar' | 'rattle' | 'wings' | 'shoes' | 'lantern' | 'bells' | 1 | 2 | 3 | 4 | 5;
}
const mat = (color: string, o: T.MeshStandardMaterialParameters = {}, glow = 0) => {
  const m = new T.MeshStandardNodeMaterial({ color, roughness: 0.55, ...o });
  if (glow) {
    m.emissive = new T.Color(color);
    m.emissiveIntensity = glow;
  }
  return m;
};
/** a round thing that gets thinner along a curve */
function horn(L: P3[], r0: number, r1: number, from = 0): T.BufferGeometry {
  const c = new T.CatmullRomCurve3(L.map((p) => new T.Vector3(...p))),
    n = 18,
    k = 9,
    g = new T.TubeGeometry(c, n, 1, k),
    p = g.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i <= n; i++) {
    const m = c.getPointAt(i / n),
      u = from + (i / n) * (1 - from),
      r = r0 + (r1 - r0) * u ** 1.3;
    for (let j = 0; j <= k; j++) {
      const o = i * (k + 1) + j;
      v.fromBufferAttribute(p, o).sub(m).multiplyScalar(r).add(m);
      p.setXYZ(o, v.x, v.y, v.z);
    }
  }
  return g;
}
export class Dress {
  readonly root = new T.Group();
  private L: Piece[] = [];
  private horns: T.Mesh[] = [];
  private stuff: T.Material[];
  private M = new Float32Array(40 * 12);
  private W = new Float32Array(40 * 12);
  private k = 0;
  private v = 0;
  private kind = 0;
  private s = 1;
  private X = new T.Matrix4();
  private back = new T.Matrix4();
  private len = 0;
  /** how far the eyes are open, and 1 = only one of them */ lid = 1;
  wink = 0;
  /** more = the faces of the high pasture too */
  constructor(more = false) {
    const bone = mat('#f3e3bd', {}, 0.12),
      dark = mat('#2a2420'),
      brass = mat('#ffb52e', { metalness: 0.35, roughness: 0.3 }, 0.35),
      white = mat('#ffffff', {}, 0.25),
      ink = mat('#101015', { roughness: 0.3 }),
      red = mat('#ff2036', { side: T.DoubleSide }, 0.5),
      bill = mat('#e2382c', {}, 0.25),
      pink = mat('#e79c8f', { roughness: 0.45 }, 0.12),
      ball = new T.SphereGeometry(1, 16, 12),
      add = (kind: number, b: number, geo: T.BufferGeometry, m: T.Material, at: P3 = [0, 0, 0], r: P3 = [1, 1, 1], turn: P3 = [0, 0, 0], lick = false, buy?: Piece['buy']) => {
        const q = new T.Mesh(geo, m),
          o = new T.Group();
        q.position.set(...at);
        q.scale.set(...r);
        q.rotation.set(...turn);
        q.castShadow = true;
        o.add(q);
        o.matrixAutoUpdate = false;
        q.frustumCulled = false;
        this.root.add(o);
        this.L.push({ kind, bone: b, m: o, r, lick, buy });
        return q;
      };
    this.stuff = [bone, brass];
    for (const s of [-1, 1]) {
      // out to the side first, then up, the points a little in: from in front, from behind and from the side two of them
      const way: P3[] = [
        [5.1, 6.7, s * 0.7],
        [5, 7.1, s * 2.6],
        [5.2, 8.2, s * 4.3],
        [5.8, 10, s * 4.7],
        [6.4, 11.6, s * 3.9],
      ];
      this.horns.push(add(BULL, 3, horn(way, 0.82, 0.1), bone));
      add(BULL, 3, horn([[6.02, 10.62, s * 4.5], [6.22, 11.15, s * 4.22], [6.46, 11.85, s * 3.76]], 0.34, 0.03), dark);
      add(BULL, 3, ball, white, [6.6, 6, s * 1.3], [0.68, 0.78, 0.55]);
      add(BULL, 3, ball, ink, [7.05, 5.95, s * 1.62], [0.3, 0.42, 0.3]);
      add(BULL, 3, ball, ink, [10, 4.2, s * 0.56], [0.17, 0.28, 0.25]);
      add(CRANE, 5, ball, white, [4.7, 13.4, s * 0.72], [0.56, 0.62, 0.36]);
      add(CRANE, 5, ball, ink, [4.95, 13.42, s * 0.98], [0.28, 0.36, 0.18]);
      // two great eyes on top of the flat head, seen from above and from behind
      add(SNAKE, FR, ball, white, [1.05, 1.35, s * 0.85], [0.66, 0.72, 0.6]);
      add(SNAKE, FR, ball, ink, [1.42, 1.62, s * 1.08], [0.34, 0.44, 0.36]);
      add(SNAKE, FR, ball, ink, [3.25, 0.42, s * 0.42], [0.14, 0.12, 0.16]);
    }
    // a bare, pink muzzle: what wool has none of, and cattle have
    add(BULL, 3, ball, pink, [8.75, 3.75, 0], [1.3, 1.15, 1.5]);
    add(BULL, 3, new T.TorusGeometry(0.85, 0.17, 10, 24), brass, [9.75, 2.75, 0], [1, 1, 1], [0, 1.2, 0]);
    add(CRANE, 5, new T.ConeGeometry(0.46, 4.6, 10).rotateZ(-Math.PI / 2), bill, [7, 12.9, 0], [1, 0.8, 0.8], [0, 0, -0.1]);
    add(CRANE, 6, new T.ConeGeometry(0.34, 3.6, 10).rotateZ(-Math.PI / 2), bill, [6.5, 12.6, 0], [1, 0.7, 0.8], [0, 0, -0.1]);
    // from the shop: a collar with a bell, and two hats. The hat sits low on the brow, for Enzo sits behind it
    const strap = mat('#b3202c', { roughness: 0.7 }, 0.15),
      straw = mat('#e8c25a', { roughness: 0.9, side: T.DoubleSide }, 0.15),
      black = mat('#1b1b22', { roughness: 0.4 }),
      bell = mergeGeometries([new T.CylinderGeometry(0.35, 0.75, 1.1, 14), new T.SphereGeometry(0.36, 12, 8).translate(0, 0.5, 0), new T.SphereGeometry(0.25, 10, 8).translate(0, -0.62, 0)])!,
      brim = mergeGeometries([new T.CylinderGeometry(1.75, 2, 0.14, 24), new T.SphereGeometry(1.05, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1)])!,
      top = mergeGeometries([new T.CylinderGeometry(1.6, 1.6, 0.14, 24), new T.CylinderGeometry(1.1, 0.95, 1.9, 20).translate(0, 1, 0)])!,
      band = new T.CylinderGeometry(1.0, 1.0, 0.36, 20).translate(0, 0.34, 0),
      // a pointed cap that has fallen over to one side, with a bobble; flowers in a ring; a crown
      cap = new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [0, 1, 0], [-0.4, 1.9, 0.5], [-1.2, 1.9, 1.5], [-1.5, 1.1, 2.1]].map((q) => new T.Vector3(...(q as P3)))), 16, 1, 14),
      bobble = new T.SphereGeometry(0.42, 12, 8).translate(-1.5, 0.95, 2.15),
      cuff = new T.TorusGeometry(1.1, 0.3, 8, 24).rotateX(Math.PI / 2).translate(0, 0.1, 0),
      leaves = new T.TorusGeometry(1.35, 0.22, 7, 24).rotateX(Math.PI / 2).translate(0, 0.2, 0),
      petals = (from: number) => mergeGeometries(Array.from({ length: 5 }, (_, i) => new T.SphereGeometry(0.42, 9, 6).scale(1, 0.6, 1).translate(Math.cos(((i * 2 + from) * Math.PI) / 5) * 1.4, 0.36, Math.sin(((i * 2 + from) * Math.PI) / 5) * 1.4)))!,
      crown = mergeGeometries([new T.CylinderGeometry(1.25, 1.1, 0.7, 20, 1, true).translate(0, 0.35, 0), ...Array.from({ length: 6 }, (_, i) => new T.ConeGeometry(0.42, 1.1, 4).translate(Math.cos((i * Math.PI) / 3) * 1.2, 1.1, Math.sin((i * Math.PI) / 3) * 1.2))])!,
      gems = mergeGeometries(Array.from({ length: 6 }, (_, i) => new T.SphereGeometry(0.2, 8, 6).translate(Math.cos((i * Math.PI) / 3) * 1.24, 0.4, Math.sin((i * Math.PI) / 3) * 1.24)))!,
      wool = mat('#fff6e0', { roughness: 1 }, 0.15),
      night = mat('#5a7de0', { roughness: 0.8, side: T.DoubleSide }, 0.2),
      green = mat('#4f9c3a', { roughness: 0.9 }, 0.15),
      rose = mat('#ff5f86', {}, 0.3),
      sun = mat('#ffd23c', {}, 0.3),
      gilt = mat('#ffc02e', { metalness: 0.35, roughness: 0.3, side: T.DoubleSide }, 0.35);
    {
      // the cap gets thinner towards its end
      const q = cap.attributes.position,
        c = [[0, 0, 0], [0, 1, 0], [-0.4, 1.9, 0.5], [-1.2, 1.9, 1.5], [-1.5, 1.1, 2.1]].map((o) => new T.Vector3(...(o as P3))),
        L = new T.CatmullRomCurve3(c),
        v = new T.Vector3();
      for (let i = 0; i <= 16; i++)
        for (let j = 0; j <= 14; j++) {
          const m = L.getPointAt(i / 16),
            o = i * 15 + j;
          v.fromBufferAttribute(q, o).sub(m).multiplyScalar(1.12 * (1 - (0.82 * i) / 16)).add(m);
          q.setXYZ(o, v.x, v.y, v.z);
        }
      cap.computeVertexNormals();
    }
    // the rattle: rings at the end of the tail, each smaller than the one before
    add(SNAKE, 33, mergeGeometries([0, 1, 2, 3].map((i) => new T.SphereGeometry(0.62 - 0.1 * i, 12, 8).scale(0.6, 1, 1).translate(-0.6 * i, 0, 0)))!, brass, [-0.1, 0.25, 0], [1.25, 1.25, 1.25], [0, 0, 0], false, 'rattle');
    this.L[this.L.length - 1].tail = true;
    // iron on all four feet, with a red stud; a lantern on a stalk before the nose
    const iron = mat('#8fa0b4', { metalness: 0.5, roughness: 0.35 }, 0.2),
      glow = mat('#ffd36b', {}, 1.5);
    for (const [i, x, z] of [[6, 1.9, -1.3], [8, 1.9, 1.3], [10, -3.3, -1.2], [12, -3.3, 1.2]] as P3[]) {
      add(BULL, i, mergeGeometries([new T.CylinderGeometry(0.8, 0.95, 0.75, 14), new T.TorusGeometry(0.86, 0.17, 7, 18).rotateX(Math.PI / 2).translate(0, 0.36, 0)])!, iron, [x + 0.1, 0.42, z], [1, 1, 1], [0, 0, 0], false, 'shoes');
      add(BULL, i, ball, strap, [x + 1.02, 0.45, z], [0.2, 0.2, 0.2], [0, 0, 0], false, 'shoes');
    }
    add(SNAKE, FR, horn([[2.6, 0.7, 0], [3.4, 1.9, 0], [4.6, 2.2, 0], [5.1, 1.7, 0]], 0.13, 0.08), brass, [0, 0, 0], [1, 1, 1], [0, 0, 0], false, 'lantern');
    add(SNAKE, FR, ball, glow, [5.12, 0.98, 0], [0.42, 0.52, 0.42], [0, 0, 0], false, 'lantern');
    add(SNAKE, FR, mergeGeometries([new T.CylinderGeometry(0.5, 0.5, 0.14, 12).translate(0, -0.52, 0), new T.ConeGeometry(0.55, 0.4, 12).translate(0, 0.62, 0), ...[0, 1, 2, 3].map((i) => new T.CylinderGeometry(0.05, 0.05, 1.1, 5).translate(Math.cos(i * 1.571) * 0.46, 0, Math.sin(i * 1.571) * 0.46))].map((q) => q.toNonIndexed()))!, dark, [5.12, 0.98, 0], [1, 1, 1], [0, 0, 0], false, 'lantern');
    if (more) {
      const amber = mat('#ffc21c', {}, 1.1),
        coal = mat('#15131a', { roughness: 0.25 }),
        ruby = mat('#5a1420', { roughness: 0.25 }, 0.1),
        eye = (k: number, geo: T.BufferGeometry, m: T.Material, at: P3, r: P3, s: number) => {
          add(k, 3, geo, m, at, r);
          this.L[this.L.length - 1].eye = s;
        };
      for (const s of [-1, 1]) {
        eye(WOLF, ball, amber, [6.2, 10.35, s * 0.82], [0.5, 0.56, 0.42], s);
        eye(WOLF, ball, coal, [6.56, 10.36, s * 0.98], [0.2, 0.42, 0.18], s);
        for (const [x, y, z, h] of [[8.2, 7.98, 0.3, 0.62], [7.5, 8.14, 0.46, 0.5], [6.9, 8.32, 0.56, 0.42]]) add(WOLF, 3, new T.ConeGeometry(0.17, 1, 7).rotateX(Math.PI), white, [x, y, s * z], [1, h, 1]);
        for (const [x, y, z, h] of [[7.9, 8.06, 0.24, 0.5], [7.2, 8.24, 0.36, 0.4]]) add(WOLF, 4, new T.ConeGeometry(0.15, 1, 7), white, [x, y, s * z], [1, h, 1]);
        // it looks like both of them
        eye(FRIEND, ball, white, [7.35, 10.15, s * 0.98], [0.52, 0.66, 0.46], s);
        eye(FRIEND, ball, ruby, [7.7, 10.15, s * 1.14], [0.3, 0.48, 0.28], s);
        eye(FRIEND, ball, white, [7.93, 10.38, s * 1.2], [0.1, 0.13, 0.1], s);
        add(FRIEND, 3, ball, rose, [8.1, 8.9, s * 1.02], [0.24, 0.26, 0.3]);
      }
      add(WOLF, 3, ball, coal, [8.82, 8.72, 0], [0.38, 0.34, 0.42]);
      add(WOLF, 4, ball, red, [7.3, 7.95, 0], [1, 0.14, 0.3], [0, 0, -0.32]);
      add(FRIEND, 3, ball, rose, [9.5, 8.55, 0], [0.32, 0.26, 0.42]);
      add(FRIEND, 3, new T.TorusGeometry(0.42, 0.07, 7, 18, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2), coal, [9.42, 8.18, 0]);
    }
    for (const [k, b0, neck, r, tilt, at, h] of [
      ...(more ? [[FRIEND, 2, [3.9, 7.9, 0], 1.75, 0.6, [6.2, 11, 0], 0.8]] : []),
      [BULL, 2, [4.1, 5.1, 0], 2.05, 0.35, [7.3, 6.9, 0], 0.85],
      [SNAKE, FR, [-1.75, -0.25, 0], 1.25, 0, [0.25, 1.32, 0], 0.55],
      [CRANE, 3, [3.5, 10.9, 0], 0.9, Math.PI / 2 - 0.12, [4.2, 13.95, 0], 0.55],
    ] as [number, number, P3, number, number, P3, number][]) {
      add(k, b0, new T.TorusGeometry(1, 0.13, 10, 30).rotateY(Math.PI / 2), strap, neck, [r, r, r], [0, 0, tilt], false, 'collar');
      // (the neck of the bird stands upright: its bell hangs before the throat, and below it when it flies)
      const hang = (a: number, z: number): P3 => (k === CRANE ? [neck[0] + r * (a + 0.14), neck[1] - r * 0.3, z * r] : [neck[0] + r * (z ? 0.2 : 0.3), neck[1] - r * (a + 0.3), z * r]);
      add(k, b0, bell, brass, hang(1.05, 0), [r * 0.42, r * 0.42, r * 0.42], [0, 0, 0], false, 'collar');
      for (const z of [-0.62, 0.62]) add(k, b0, bell, brass, hang(0.78, z), [r * 0.36, r * 0.36, r * 0.36], [0, 0, 0], false, 'bells');
      const hb = k === CRANE ? 5 : k === SNAKE ? FR : 3;
      add(k, hb, brim, straw, at, [h, h, h], [0, 0, -0.35], false, 1);
      add(k, hb, band, strap, at, [h * 1.06, h, h * 1.06], [0, 0, -0.35], false, 1);
      add(k, hb, top, black, at, [h, h, h], [0, 0, -0.3], false, 2);
      add(k, hb, band, strap, at, [h * 1.03, h, h * 1.03], [0, 0, -0.3], false, 2);
      add(k, hb, cap, night, at, [h, h, h], [0, 0, -0.2], false, 3);
      add(k, hb, mergeGeometries([bobble.clone(), cuff.clone()])!, wool, at, [h, h, h], [0, 0, -0.2], false, 3);
      add(k, hb, leaves, green, at, [h, h, h], [0, 0, -0.3], false, 4);
      add(k, hb, petals(0), rose, at, [h, h, h], [0, 0, -0.3], false, 4);
      add(k, hb, petals(1), sun, at, [h, h, h], [0, 0, -0.3], false, 4);
      add(k, hb, crown, gilt, at, [h, h, h], [0, 0, -0.25], false, 5);
      add(k, hb, gems, red, at, [h, h, h], [0, 0, -0.25], false, 5);
    }
    // the tongue: a flat ribbon with two ends
    const S = new T.Shape();
    S.moveTo(0, -0.2);
    S.lineTo(2.1, -0.15);
    S.lineTo(3.5, -0.85);
    S.lineTo(2.75, 0);
    S.lineTo(3.5, 0.85);
    S.lineTo(2.1, 0.15);
    S.lineTo(0, 0.2);
    add(SNAKE, FR, new T.ExtrudeGeometry(S, { depth: 0.34, bevelEnabled: false }).rotateX(-Math.PI / 2), red, [2.6, -0.55, 0], [1.3, 1, 1.7], [0, 0, 0.12], true);
  }
  /** before each tick: how the bones were */
  keep(g: Game) {
    if (g.b.on) this.W.set(g.b.M);
  }
  draw(g: Game, u: number, dt: number, t: number, off = false) {
    const { b } = g,
      on = !off && b.on && !b.job && b.t > b.T * (b.kind === SNAKE || b.kind === BULL ? 0.72 : 0.94);
    if (b.on && b.q) {
      if (this.kind !== b.kind && on) this.k = this.v = 0;
      if (on || this.kind !== b.kind) this.kind = b.kind;
      this.s = b.kind === SNAKE ? b.q.r : b.q.s;
      // (the snake is drawn straight behind its head: there its last bone has its tail)
      this.len = b.q.len / b.q.r;
      for (let i = 0; i < this.M.length; i++) this.M[i] = b.t < 0.05 ? b.M[i] : this.W[i] + (b.M[i] - this.W[i]) * u;
    }
    // on with a jump, off at once
    if (on) {
      const n = max(1, Math.ceil(dt / 0.008));
      for (let i = 0; i < n; i++) {
        this.v += ((1 - this.k) * 420 - this.v * 22) * (dt / n);
        this.k += (this.v * dt) / n;
      }
    } else {
      this.v = 0;
      this.k = max(0, this.k - dt * 9);
    }
    const { M, X } = this,
      { s } = this,
      // the tongue flicks: out, a little in, out
      l = 0.85 + 0.3 * sign(sin(t * 9)) * min(1, max(0, sin(t * 2.3)));
    for (const h of this.horns) h.material = this.stuff[g.gear.horns ? 1 : 0];
    for (const q of this.L) {
      // all of them once behind the title, so that nothing is made ready in the middle of the game
      const k = q.kind === this.kind && (!q.buy || (typeof q.buy === 'string' ? g.gear[q.buy] : g.gear.hat === q.buy)) ? this.k : 0;
      q.m.visible = k > 0.02 || !this.warm;
      if (!q.m.visible) continue;
      const o = q.bone * 12;
      X.set(M[o] * s, M[o + 1] * s, M[o + 2] * s, M[o + 3], M[o + 4] * s, M[o + 5] * s, M[o + 6] * s, M[o + 7], M[o + 8] * s, M[o + 9] * s, M[o + 10] * s, M[o + 11], 0, 0, 0, 1);
      if (q.tail) X.multiply(this.back.makeTranslation(-this.len, 0, 0));
      q.m.matrix.copy(X);
      q.m.children[0].scale.set(q.r[0] * k * (q.lick ? l : 1), q.r[1] * k * (q.eye ? max(0.05, q.eye < 0 && this.wink ? 0 : this.lid) : 1), q.r[2] * k);
    }
    this.warm = true;
  }
  private warm = false;
}
