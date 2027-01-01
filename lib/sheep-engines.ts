// Definitely Not Sheep: the machines of the siege and the village they come for. Carved and painted like everything else, and each of them
// is made of a few large pieces, so that it can fly apart. A machine looks along +x.
import * as T from 'three/webgpu';
import { RAM, SLING, WOODEN } from './sheep-field.js';
import type { Game } from './sheep-game.js';
import { glass } from './sheep-glass.js';
import { put, solid, wooden } from './sheep-land.js';
import * as W from './sheep-wood.js';

const { sin, cos, min, max, exp, abs, PI } = Math,
  { spot: at, ball, beam, box, cyl, flat, join, part, star, INK } = W,
  EAST = PI / 2,
  /** the present is as high as a house */ HUGE = 1.85;
type G = T.BufferGeometry;
interface Piece {
  geo: G;
  x: number;
  y: number;
  z: number;
  /** wheels turn, the arm throws, shields rock */ how?: 'wheel' | 'arm' | 'rock' | 'tail';
  /** radius of a wheel */ r?: number;
}
const wheel = (r: number): G =>
  join([
    part(cyl(r, r, 0.6, 14), INK.walnut, at(0, 0, 0, 1, 1, 1, EAST)),
    part(cyl(r * 0.78, r * 0.78, 0.7, 14), INK.honey, at(0, 0, 0, 1, 1, 1, EAST)),
    ...[0, 1, 2].map((i) => part(box(r * 1.6, r * 0.2, 0.8), INK.red, at(0, 0, 0, 1, 1, 1, 0, 0, (i * PI) / 3))),
    part(ball(r * 0.24, 8), INK.yolk, at(0, 0, 0, 1, 1, 2)),
  ]);
const wheels = (x: number, z: number, r: number): Piece[] => [
  [x, z],
  [x, -z],
  [-x, z],
  [-x, -z],
].map(([a, b]) => ({ geo: wheel(r), x: a, y: r, z: b, how: 'wheel', r }));
/** a log with the head of a very cross sheep, under a little roof */
function ram(): Piece[] {
  const head = [
    part(cyl(1.25, 1.35, 2.2, 10), INK.slate, at(0, 0, 0, 1, 1, 1, 0, 0, EAST)),
    part(ball(1.3, 10), INK.slate, at(1.1, -0.1, 0, 1, 0.9, 0.85)),
    // horns, curled
    ...[-1, 1].map((s) => part(new T.TorusGeometry(0.95, 0.36, 7, 14, 4.6), INK.cream, at(0, 0.5, s * 1.55, 1, 1, 1, 0, s * 0.35, 0.6))),
    ...[-1, 1].map((s) => part(ball(0.36, 8), INK.snow, at(1.95, 0.45, s * 0.55))),
    ...[-1, 1].map((s) => part(ball(0.18, 6), '#17181d', at(2.24, 0.42, s * 0.55))),
    // it frowns
    ...[-1, 1].map((s) => part(box(0.3, 0.2, 1), '#17181d', at(2.1, 0.86, s * 0.6, 1, 1, 1, s * 0.5))),
  ];
  return [
    { geo: join([part(beam(5.4, 0.7, 6.4).rotateY(0), INK.oak, at(0, 0, 0, 1.35, 1, 0.7)), ...[-1, 1].flatMap((s) => [-2.6, 2.6].map((x) => part(beam(0.6, 0.6, 5).rotateX(-EAST), INK.oak2, at(x, 2.6, s * 1.9))))]), x: 0, y: 2.1, z: 0 },
    { geo: join([part(cyl(1, 1.1, 9, 10), INK.walnut2, at(-0.8, 0, 0, 1, 1, 1, 0, 0, EAST)), ...[-3, 0, 2.6].map((x) => part(cyl(1.2, 1.2, 0.5, 10), INK.red, at(x, 0, 0, 1, 1, 1, 0, 0, EAST))), ...head.map((g) => g.applyMatrix4(at(4.9, 0, 0)))]), x: 0, y: 4.4, z: 0, how: 'arm' },
    { geo: W.shingle(7.4, 3.6, 0, true).applyMatrix4(at(0, 0, 0, 1, 1, 1, 0.62)), x: 0, y: 8, z: 1.35 },
    { geo: W.shingle(7.4, 3.6, 1, true).applyMatrix4(at(0, 0, 0, 1, 1, 1, -0.62)), x: 0, y: 8, z: -1.35 },
    ...wheels(2.7, 2.7, 1.5),
  ];
}
/** round boards higher than a wolf, each with a face that means it */
function shields(): Piece[] {
  const face = (k: number): G => {
    const [a, b] = [
        [INK.red, INK.cream],
        [INK.blue, INK.yolk],
        [INK.plum, INK.mustard],
      ][k % 3],
      w = flat(0, 0, 0.36),
      eye = (s: number) => [part(cyl(0.52, 0.52, 0.16, 12), INK.snow, at(s * 0.95, 0.55, 0.42, 1, 1, 1, EAST)), part(cyl(0.24, 0.24, 0.2, 9), '#17181d', at(s * 0.8, 0.45, 0.48, 1, 1, 1, EAST)), part(box(1.35, 0.32, 0.2), '#17181d', at(s * 0.95, 1.2, 0.46, 1, 1, 1, 0, 0, s * 0.45))];
    return join([
      part(cyl(2.75, 2.75, 0.5, 18), INK.walnut, at(0, 0, 0, 1, 1, 1, EAST)),
      part(cyl(2.4, 2.4, 0.6, 18), a, at(0, 0, 0.02, 1, 1, 1, EAST)),
      part(cyl(1.75, 1.75, 0.64, 18), b, at(0, -0.1, 0.03, 1, 1, 1, EAST)),
      ...eye(-1),
      ...eye(1),
      // teeth
      part(box(1.9, 0.75, 0.12), '#17181d', at(0, -0.95, 0.4)),
      ...[-0.7, -0.23, 0.23, 0.7].map((x) => part(cyl(0.02, 0.24, 0.5, 4), INK.snow, at(x, -0.86, 0.48, 1, 1, 0.5, PI))),
      ...star(w, 0, 2.08, 0.4),
    ]).rotateY(EAST);
  };
  return [0, 1, 2, 3, 4].map((i) => ({ geo: face(i), x: -0.25 * abs(i - 2), y: 2.9, z: (i - 2) * 4.5, how: 'rock' as const }));
}
/** throws cheeses, because that is what there is */
function sling(): Piece[] {
  const side = (s: number): Piece => ({
    geo: join([part(beam(0.9, 0.9, 7.6).rotateY(EAST), INK.oak, at(0, -2.8, 0)), part(beam(0.7, 0.7, 6.6).rotateX(-EAST), INK.oak2, at(-1.1, 0, 0, 1, 1, 1, 0, 0, -0.34)), part(beam(0.7, 0.7, 6.6).rotateX(-EAST), INK.oak2, at(1.1, 0, 0, 1, 1, 1, 0, 0, 0.34)), part(ball(0.62, 8), INK.red, at(0, 3, 0))]),
    x: 0,
    y: 3.4,
    z: s * 2.2,
  });
  return [
    side(-1),
    side(1),
    { geo: join([part(beam(0.7, 0.8, 9.4).rotateY(EAST), INK.honey, at(-1.6, 0, 0)), part(box(2.2, 2, 2.2), INK.slate, at(3, -0.7, 0)), part(box(2.5, 0.4, 2.5), INK.red, at(3, 0.3, 0)), part(cyl(1.9, 1.3, 0.7, 12), INK.walnut, at(-6, 0.5, 0)), W.cheese().applyMatrix4(at(-6, 0.8, 0))]), x: 0, y: 6.4, z: 0, how: 'arm' },
    { geo: join([part(cyl(0.34, 0.34, 5.4, 8), INK.walnut, at(0, 0, 0, 1, 1, 1, EAST))]), x: 0, y: 6.4, z: 0 },
    { geo: join([W.cheese().applyMatrix4(at(0, 0, 0)), W.cheese().applyMatrix4(at(0.4, 0.95, 0.2, 1, 1, 1, 0, 1)), W.cheese().applyMatrix4(at(2.6, 0, 1.2, 1, 1, 1, 0, 2))]), x: -5, y: 0, z: 5.4 },
  ];
}
/** a present: not one wolf in it */
function wooden4(): Piece[] {
  const plank = (i: number): G => {
    // staves round a barrel
    const a = (i / 12) * PI * 2;
    return part(box(11.4, 0.5, 2.55), i % 2 ? INK.cream : '#f3dfb8', at(0, cos(a) * 4.3, sin(a) * 4.3, 1, 1, 1, a));
  };
  const half = (k: number): G =>
    join([
      ...Array.from({ length: 6 }, (_, i) => plank(i + k * 6)),
      ...[-4.4, 0, 4.4].flatMap((x) => Array.from({ length: 6 }, (_, i) => part(box(0.6, 0.6, 2.7), INK.red, at(x, cos(((i + k * 6) / 12) * PI * 2) * 4.45, sin(((i + k * 6) / 12) * PI * 2) * 4.45, 1, 1, 1, ((i + k * 6) / 12) * PI * 2)))),
      part(new T.CircleGeometry(4.2, 14, k * PI - EAST, PI), INK.oak2, at(5.6, 0, 0, 1, 1, 1, 0, EAST)),
      part(new T.CircleGeometry(4.2, 14, k * PI - EAST, PI), INK.oak2, at(-5.6, 0, 0, 1, 1, 1, 0, -EAST)),
    ]);
  // painted wool
  const curl = (s: number): G => join([-3.4, 0, 3.4].flatMap((x, i) => [0.9, -1.5].map((y, j) => part(new T.TorusGeometry(0.85, 0.2, 5, 12, 5), i + j === 1 ? INK.red : INK.oak, at(x + j * 0.9, y, s * 4.45, 1, 1, 1, 0, 0, i + j)))));
  const dark = '#2a2c36';
  return [
    { geo: half(0), x: 0, y: 7.6, z: 0 },
    { geo: half(1), x: 0, y: 7.6, z: 0 },
    { geo: curl(1), x: 0, y: 7.6, z: 0 },
    {
      geo: join([
        part(beam(3.4, 3.6, 4.4, 0.2).rotateY(EAST), dark, at(1.4, 0, 0)),
        part(beam(3, 2.2, 0.6).rotateY(EAST), INK.oak2, at(3.7, -0.5, 0)),
        part(ball(2.1, 10), INK.cream, at(-0.6, 1.9, 0, 1, 0.8, 1.1)),
        ...[-1, 1].flatMap((s) => [
          part(ball(1, 8), dark, at(0, 0.6, s * 2.5, 0.6, 0.35, 1.5, s * 0.4)),
          part(cyl(0.72, 0.72, 0.2, 14), INK.snow, at(2, 0.6, s * 1.78, 1, 1, 1, EAST)),
          part(cyl(0.3, 0.3, 0.26, 10), '#17181d', at(2.25, 0.5, s * 1.84, 1, 1, 1, EAST)),
          part(ball(0.24, 6), '#17181d', at(4.05, -0.3, s * 0.6)),
          // and those who look out of the top have the wrong ears
          part(cyl(0.02, 0.6, 1.7, 5), '#5d6a80', at(-4.6, 4.2, s * 0.9, 1, 1, 0.6)),
        ]),
        // the painted smile of somebody who has nothing to hide: too wide, and with too many teeth
        part(new T.TorusGeometry(1.25, 0.2, 6, 14, PI).rotateZ(PI).rotateY(EAST), INK.red, at(4.06, -0.75, 0, 1, 0.75, 1)),
        ...[-0.84, -0.42, 0, 0.42, 0.84].map((z) => part(box(0.16, 0.42, 0.36), INK.snow, at(4.08, -1.02 - 0.42 * cos(z * 1.3), z))),
        ...[-1, 1].map((s) => part(cyl(0.46, 0.46, 0.14, 12), '#f29a8e', at(3.2, -0.5, s * 1.55, 1, 1, 1, EAST))),
      ]),
      x: 6.6,
      y: 12.2,
      z: 0,
    },
    { geo: join([part(beam(4.8, 0.8, 11.6).rotateY(EAST), INK.walnut2, at(0, 0, 0)), ...[-3.6, 3.6].flatMap((x) => [-1, 1].map((s) => part(cyl(0.62, 0.7, 3, 8), dark, at(x, 1.4, s * 2.1))))]), x: 0, y: 2.2, z: 0 },
    // there was not room for all of everybody: grey tails, between the boards and out of the back
    ...([[-3.9, 1.9], [-1.7, -1.7], [0.6, 1.8], [2.6, -1.6], [-5.2, -0.4]] as const).map(([x, z]): Piece => ({
      geo: join([part(cyl(0.34, 0.62, 1.7, 7), '#5d6a80', at(0, -0.8, 0)), part(ball(0.82, 8), '#5d6a80', at(0.1, -2, 0, 0.8, 1.25, 0.8)), part(ball(0.52, 7), INK.cream, at(0.16, -2.95, 0, 0.75, 1, 0.75))]),
      x,
      y: 4.3,
      z,
      how: 'tail',
    })),
    ...wheels(4, 3, 1.9),
  ];
}
/** somebody who lives in the village: a sheep in its best kerchief, with both arms up */
function villager(k: number): G {
  const w = k === 1 ? '#4a4048' : INK.cream;
  return join([
    part(ball(1.05, 9), w, at(0, 0, 0, 1, 1.15, 0.9)),
    part(ball(0.62, 9), k === 1 ? INK.cream : '#3b3036', at(0, 1.45, 0.45, 0.9, 1.05, 1)),
    part(ball(0.55, 8), w, at(0, 1.95, 0.1, 1.1, 0.7, 0.9)),
    ...[-1, 1].flatMap((s) => [part(ball(0.13, 6), INK.snow, at(s * 0.24, 1.6, 0.98)), part(cyl(0.2, 0.24, 1.5, 6), w, at(s * 1.05, 0.95, 0.2, 1, 1, 1, 0, 0, -s * 0.5))]),
    part(new T.TorusGeometry(0.62, 0.2, 6, 14), [INK.red, INK.yolk, INK.blue][k], at(0, 0.95, 0.15, 1, 1, 1, EAST - 0.3)),
  ]);
}
interface Toy {
  /** which one of the siege: every game has its own */ i: number;
  o: T.Group;
  L: { m: T.Mesh; p: Piece; v: T.Vector3; w: T.Vector3 }[];
  sign: T.Mesh | null;
  gone: boolean;
}
export class Engines {
  readonly root = new T.Group();
  private toys: Toy[] = [];
  private balls: T.Mesh[] = [];
  private spots: T.Mesh[] = [];
  private maps: T.Texture[] = [];
  constructor(g: Game) {
    const vg = glass(wooden()),
      made = [ram, shields, sling, wooden4].map((f) => f()),
      s = g.siege!;
    // ---- the village ----
    s.def.houses.forEach((q, i) => {
      const o = W.chalet(i),
        m = solid([o.body, o.lit], vg);
      m.position.set(q.x, 0, q.z);
      m.rotation.y = q.yaw;
      this.root.add(m);
    });
    // who lives there: behind the flowers of each balcony, as soon as it is safe to look out; and what they throw
    const V: T.Matrix4[] = [],
      house = new T.Matrix4();
    for (const q of s.def.houses) {
      house.makeRotationY(q.yaw).setPosition(q.x, 0, q.z);
      for (let k = 0; k < 5; k++) V.push(house.clone().multiply(new T.Matrix4().makeTranslation(-5.2 + k * 2.6, 5.1, 6.35)));
    }
    this.homes = V;
    this.folk = [0, 1, 2].map((k) => {
      const m = new T.InstancedMesh(villager(k), vg, Math.ceil(V.length / 3));
      m.castShadow = true;
      this.root.add(m);
      return m;
    });
    this.petals = new T.InstancedMesh(new T.CircleGeometry(0.42, 6), new T.MeshStandardNodeMaterial({ roughness: 0.9, side: T.DoubleSide }), 150);
    for (let i = 0; i < 150; i++) this.petals.setColorAt(i, new T.Color([INK.red, INK.snow, INK.yolk, '#f29a8e'][i % 4]));
    this.petals.visible = false;
    this.root.add(this.petals);
    s.E.forEach((e, i) => {
      const o = new T.Group(),
        toy: Toy = { i, o, L: [], sign: null, gone: false };
      for (const p of made[e.kind]) {
        const m = new T.Mesh(p.geo, vg);
        m.castShadow = m.receiveShadow = true;
        m.position.set(p.x, p.y, p.z);
        o.add(m);
        toy.L.push({ m, p, v: new T.Vector3(), w: new T.Vector3() });
      }
      if (e.kind === WOODEN) {
        // they have learned to write
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 192;
        const x = c.getContext('2d')!;
        x.fillStyle = '#fff1d6';
        x.fillRect(0, 0, 512, 192);
        x.strokeStyle = '#d8322a';
        x.lineWidth = 16;
        x.strokeRect(8, 8, 496, 176);
        x.fillStyle = '#3a2416';
        x.textAlign = 'center';
        x.font = '900 60px system-ui, sans-serif';
        x.fillText('DEFINITELY', 256, 84, 440);
        x.fillText('NO WOLVES', 256, 150, 440);
        const t = new T.CanvasTexture(c);
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 8;
        this.maps.push(t);
        toy.sign = new T.Mesh(new T.PlaneGeometry(8.4, 3.15), new T.MeshStandardNodeMaterial({ map: t, roughness: 0.9 }));
        this.root.add(toy.sign);
      }
      if (e.kind === WOODEN) {
        o.scale.setScalar(HUGE);
        toy.sign!.scale.setScalar(HUGE);
      }
      o.visible = false;
      this.root.add(o);
      this.toys.push(toy);
    });
    const cheese = W.cheese().translate(0, -0.5, 0),
      ring = new T.MeshBasicNodeMaterial({ color: '#ff2b3d', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    for (let i = 0; i < 5; i++) {
      const m = new T.Mesh(cheese, vg),
        r = new T.Mesh(new T.RingGeometry(0.72, 1, 32).rotateX(-PI / 2), ring);
      m.castShadow = true;
      m.scale.setScalar(1.5);
      r.renderOrder = 4;
      this.balls.push(m);
      this.spots.push(r);
      this.root.add(m, r);
    }
  }
  /** whole again, as on the first day */
  private mend(q: Toy) {
    q.gone = false;
    for (const l of q.L) {
      l.m.position.set(l.p.x, l.p.y, l.p.z);
      l.m.rotation.set(0, 0, 0);
      l.m.scale.setScalar(1);
    }
  }
  private burst(q: Toy, g: Game) {
    q.gone = true;
    const e = g.siege!.E[q.i],
      a = Math.atan2(e.z - g.p.z, e.x - g.p.x) + e.yaw;
    q.L.forEach((l, i) => {
      const b = (i / q.L.length) * PI * 2 + i;
      l.v.set(cos(a) * 9 + cos(b) * 13, 15 + ((i * 7) % 5) * 3, sin(a) * 9 + sin(b) * 13);
      l.w.set(cos(b) * 5, sin(b * 2) * 4, sin(b) * 6);
    });
  }
  private homes: T.Matrix4[] = [];
  private folk: T.InstancedMesh[] = [];
  private petals: T.InstancedMesh;
  /** how far each of them has come out; seconds since the last machine fell */ private outs = new Float32Array(25);
  private won = 0;
  private M = new T.Matrix4();
  private thanks(g: Game, dt: number, t: number) {
    const s = g.siege!,
      end = s.E.every((e) => e.st === 'gone'),
      // nobody looks out while there is something to be afraid of
      calm = end || (s.wave >= 0 && s.E.every((e) => e.st === 'gone' || e.st === 'wait'));
    this.won = end ? this.won + dt : 0;
    this.homes.forEach((q, i) => {
      const up = calm && (end || i % 5 === 2) ? 1 : 0;
      this.outs[i] += (up - this.outs[i]) * min(1, dt * (up ? 3 + (i % 4) : 9));
      const h = (this.outs[i] - 1) * 3.2 + (end ? abs(sin(t * 7 + i * 1.7)) * 0.9 : 0);
      this.M.makeTranslation(0, h, 0).premultiply(q);
      if (this.outs[i] < 0.03) this.M.makeScale(0, 0, 0);
      this.folk[i % 3].setMatrixAt((i / 3) | 0, this.M);
    });
    for (const m of this.folk) m.instanceMatrix.needsUpdate = true;
    const p = this.petals;
    p.visible = this.won > 0 && this.won < 16;
    if (!p.visible) return;
    for (let i = 0; i < p.count; i++) {
      // out of the hands of one of them, up and over the street, and slowly down
      const h = s.def.houses[i % s.def.houses.length],
        u = (this.won * 0.42 + i * 0.618) % 1,
        a = i * 2.4,
        far = 5 + ((i * 7) % 11) * 2.2;
      this.M.makeRotationFromEuler(this.E.set(t * 3 + i, i, t * 2.2 + i * 2));
      this.M.setPosition(h.x + cos(a) * far * u + ((i % 5) - 2) * 2.4, max(0.12, 7 + 34 * u * (0.42 - u * 0.62)), h.z + 7 + abs(sin(a)) * far * u);
      if (this.won < u / 0.42) this.M.makeScale(0, 0, 0);
      p.setMatrixAt(i, this.M);
    }
    p.instanceMatrix.needsUpdate = true;
  }
  private E = new T.Euler();
  update(g: Game, dt: number, t: number) {
    const s = g.siege!;
    this.thanks(g, dt, t);
    for (const q of this.toys) {
      const { o } = q,
        e = s.E[q.i];
      if (e.st === 'gone' && !q.gone) this.burst(q, g);
      else if (e.st !== 'gone' && q.gone) this.mend(q);
      // the slings stand on their hills from the first moment
      o.visible = (e.st !== 'wait' || e.kind === SLING) && !(q.gone && e.t > 5);
      if (q.sign) q.sign.visible = o.visible;
      if (!o.visible) continue;
      o.position.set(e.x, 0, e.z);
      o.rotation.y = -e.yaw;
      if (q.gone) {
        for (const l of q.L) {
          l.v.y -= 42 * dt;
          l.m.position.addScaledVector(l.v, dt);
          l.m.rotation.x += l.w.x * dt;
          l.m.rotation.y += l.w.y * dt;
          l.m.rotation.z += l.w.z * dt;
          if (l.m.position.y < 0.9 && l.v.y < 0) {
            // it bounces once or twice, and lies
            l.m.position.y = 0.9;
            l.v.set(l.v.x * 0.5, l.v.y < -9 ? -l.v.y * 0.35 : 0, l.v.z * 0.5);
            l.w.multiplyScalar(0.35);
          }
          l.m.scale.setScalar(max(0.001, 1 - max(0, e.t - 3.6) / 1.2));
        }
        if (q.sign) {
          q.sign.position.y += (18 - 24 * e.t) * dt;
          q.sign.rotation.z += dt * 3;
          if (q.sign.position.y < 0.3) q.sign.visible = false;
        }
        continue;
      }
      const run = e.st === 'come' && !e.deaf ? 1 : 0,
        // a thing that rolls over a meadow
        rock = run * sin(e.roll * 1.6) * 0.03,
        hit = exp(-e.jolt * 6) * sin(e.jolt * 34) * 0.16,
        // since its last stroke
        n = e.pull < 3.4 ? e.pull : e.st === 'work' ? (e.kind === SLING ? 3.4 : 2.6) - e.beat : 9;
      o.rotation.z = rock + hit;
      o.rotation.x = run * cos(e.roll * 1.1) * 0.02 + (e.deaf ? sin(t * 40) * 0.02 : 0);
      q.L.forEach(({ m, p }, i) => {
        if (p.how === 'wheel') m.rotation.z = -e.roll / p.r!;
        else if (p.how === 'rock') {
          m.rotation.z = -0.1 + hit * 2 * cos(i) + 0.05 * sin(t * 2.4 + i) + run * 0.07 * sin(e.roll * 1.3 + i * 2);
          m.position.y = p.y + run * abs(sin(e.roll * 0.65 + i * 1.7)) * 0.4;
        } else if (p.how === 'tail') {
          m.rotation.x = sin(t * 5 + i * 1.9) * 0.3;
          m.rotation.z = -0.15 - run * 0.2 + sin(t * 3.1 + i) * 0.12;
        } else if (p.how === 'arm') {
          if (e.kind === RAM) m.position.x = p.x + (n < 0.16 ? n / 0.16 : max(0, 1 - (n - 0.16) * 2)) * 2.4 - (n > 1.7 && n < 3 ? (n - 1.7) * 1.8 : 0);
          // up it goes, and slowly down again; what lies in it goes with it
          else m.rotation.z = 0.55 - (n < 0.14 ? n / 0.14 : max(0, 1 - (n - 0.14) * 0.55)) * 1.7;
        }
      });
      if (q.sign) {
        q.sign.position.set(e.x + 0.4, 7.4 * HUGE + 0.2 * sin(t * 2), e.z + 5.3 * HUGE);
        q.sign.rotation.set(-0.1, 0, rock * 2 + 0.03);
      }
    }
    this.balls.forEach((m, i) => {
      const o = s.lobs[i],
        r = this.spots[i];
      m.visible = r.visible = !!o;
      if (!o) return;
      const u = min(1, o.t / o.T),
        k = min(1, max(0, o.t - o.T) / 1.2);
      r.visible = u < 1;
      r.position.set(o.x, 0.14, o.z);
      r.scale.setScalar(5 * (1.25 - 0.25 * u + 0.05 * sin(t * 18)));
      m.position.set(o.x0 + (o.x - o.x0) * u, 7 * (1 - u) + 1 + 96 * u * (1 - u), o.z0 + (o.z - o.z0) * u);
      m.rotation.set(o.t * 7 * (1 - k), 0, o.t * 5 * (1 - k));
      m.scale.setScalar(1.7 * (1 - k * k));
    });
  }
  dispose() {
    this.maps.forEach((m) => m.dispose());
    this.root.traverse((o) => (o as T.Mesh).geometry?.dispose());
  }
}
