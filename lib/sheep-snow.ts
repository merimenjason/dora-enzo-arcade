// Definitely Not Sheep: the avalanche slope as one sees it. A tilted field of snow between two banks, cracks that tear open in it, and the
// white: a front of tumbling lumps, as if clouds had been carved from wood and let go. Then the small things: a lever, a sledge, skis, a
// snowball with feet, and a snowman who is one of them.
import * as T from 'three/webgpu';
import { abs as tabs, color, float, mix, mx_noise_float, positionWorld, sin as tsin, smoothstep, step, uniform, vec3 } from 'three/tsl';
import { cliff, type Brink, type Stone } from './sheep-cliff.js';
import { SLOPE, above, ground, inRock, type Field } from './sheep-field.js';
import type { Ev, Game } from './sheep-game.js';
import { many, solid, wooden } from './sheep-land.js';
import { FAST, HOLD, sledge, type Slope } from './sheep-slope.js';
import * as W from './sheep-wood.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
type G = T.BufferGeometry;
const { sin, cos, min, max, exp, abs, hypot, sqrt, PI } = Math,
  { spot: at, ball, beam, box, cyl, join, part, INK } = W,
  EAST = PI / 2;
const smooth = (t: number) => ((t = max(0, min(1, t))), t * t * (3 - 2 * t));
/** snow that nobody walks on: it climbs at both sides, and behind the way out stands the mountain */
const bank = (f: Field, x: number, z: number) => {
  const e = max(0, abs(x) - f.hx - 7),
    n = max(0, -z - f.hz - 26);
  // (in the pass itself it stays low, so that one sees where they go)
  return 30 * (1 - exp(-e / 34)) + 0.35 * e * (0.5 + 0.5 * sin(z * 0.03 + x * 0.01)) * min(1, e / 40) + n * 0.55 * smooth((abs(x) - 16) / 50) + 2.2 * sin(x * 0.09 + z * 0.05) * min(1, e / 12);
};
/** how high the painted snow lies: behind the face of a step it rises at once */
export const drift = (f: Field, x: number, z: number) => {
  let y = -f.tilt * max(-f.hz - 200, min(f.hz + 26, z));
  for (const l of f.ledges) y += l.h * smooth((above(l, x, z) - 3) / 1.6);
  return y + bank(f, x, z);
};
/** which cracks are open: the ground has holes there */
const open = [uniform(0), uniform(0)];
export function slopeGround(f: Field, c: Stone, m: T.MeshStandardNodeMaterial, col: N, r: () => number): { ground: T.Mesh; faces: G[] } {
  const P: number[] = [],
    I: number[] = [],
    X: number[] = [],
    Z: number[] = [];
  for (let x = -330; x <= 330; x += abs(x) < f.hx + 34 ? 3.2 : 14) X.push(x);
  for (let z = -520; z <= 380; z += abs(z) < f.hz + 12 ? 0.95 : 12) Z.push(z);
  for (const z of Z) for (const x of X) P.push(x, drift(f, x, z), z);
  const n = X.length;
  for (let j = 0; j < Z.length - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = j * n + i;
      I.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  // ---- blown snow in broad strokes, and the brim of each crack ----
  const w: N = positionWorld,
    blown: N = mx_noise_float(vec3(w.x.mul(0.05), 3, w.z.mul(0.13)) as N);
  let q: N = mix(col, color('#c9dcf6'), smoothstep(0.16, 0.24, blown).mul(0.55)),
    hole: N = float(0);
  f.rifts.forEach((e, i) => {
    const jag: N = tsin(w.x.mul(0.9)).mul(0.7).add(tsin(w.x.mul(2.3).add(1)).mul(0.45)),
      d: N = (tabs as N)(w.z.sub(e.z).sub(tsin(w.x.mul(e.f).add(e.ph)).mul(e.amp))).add(jag),
      on: N = open[i] as N;
    // before it tears a blue line shows where it will
    q = mix(q, color('#86b4e6'), smoothstep(0.9, 0.5, d.sub(jag).add(jag.mul(0.8)).abs()).mul(float(1).sub(on)));
    q = mix(q, color('#ffffff') as N, smoothstep(e.half + 2.6, e.half + 1.2, d).mul(on) as N);
    hole = hole.add(step(d, e.half).mul(step(0.5, on)));
  });
  m.colorNode = q;
  (m as N).maskNode = hole.lessThan(0.5);
  (m as N).maskShadowNode = hole.lessThan(0.5);
  const o = new T.Mesh(g, m);
  o.receiveShadow = o.castShadow = true;
  // ---- the faces of the steps: ice and dark rock ----
  const faces: G[] = [],
    lean = (u: number) => SLOPE * (1 - 0.5 * (1 - u)) - 1.2;
  let k = 0;
  for (const l of [...f.ledges].sort((a, b) => b.z - a.z)) {
    const L: Brink[] = [],
      edge = (x: number) => l.amp * sin(x * l.f + l.ph) + l.z - SLOPE;
    for (let x = -f.hx - 60; x <= f.hx + 60; x += 4.6) {
      const s = (edge(x + 1) - edge(x - 1)) / 2,
        e = hypot(1, s);
      L.push({ x, z: edge(x), y: bank(f, x, edge(x)) - f.tilt * edge(x), nx: -s / e, nz: 1 / e });
    }
    k += l.h;
    faces.push(cliff(L, k, l.h, c, r, lean, 0.45));
  }
  return { ground: o, faces };
}
/** a boulder one can stand behind: a round back with snow on it */
export const boulder = (q: { r: number; bare?: number }, d: number, x: number, z: number) => {
  const u = 1 - d / (q.r + 1.2);
  return u <= 0 ? -0.6 : 5.4 * (q.bare ?? 1) * min(1, sqrt(u * 1.9)) + 0.7 * sin(x * 0.8) * cos(z * 0.7);
};
const LUMPS = 230,
  BIRDS = 16;
/** a ball of snow, cut with a knife: big faces */
const lump = () => {
  const g = new T.IcosahedronGeometry(1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      e = 1 + 0.12 * sin(x * 5 + y * 3) + 0.1 * cos(z * 6 - y * 2);
    p.setXYZ(i, x * e, y * e, z * e);
  }
  g.computeVertexNormals();
  return part(g, '#ffffff');
};
export class Snow {
  readonly root = new T.Group();
  private vc = wooden();
  private white: T.InstancedMesh;
  private birds: T.InstancedMesh;
  private fly = 99;
  private from = { x: 0, z: 0 };
  /** where the last one ran out, and since when */ private last = { z: 0, t: 9, big: 1 };
  private levers: { stick: T.Object3D }[] = [];
  private sleds: T.Group[] = [];
  private skis: T.Group[] = [];
  private man = new T.Group();
  private balls: T.Mesh[] = [];
  private tail: T.Mesh;
  private rolls: { o: T.Group; feet: T.Object3D[] }[] = [];
  private walls: T.Mesh[] = [];
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private E = new T.Euler();
  private V = new T.Vector3();
  private S3 = new T.Vector3();
  constructor(g: Game) {
    const s = g.slope!,
      { f } = g,
      { vc, root: R } = this,
      up = (x: number, z: number) => ground(f, x, z);
    // ---- the white ----
    const m = new T.MeshStandardNodeMaterial({ roughness: 1, color: '#f6faff', emissive: '#9fb9ea', emissiveIntensity: 0.22 });
    this.white = new T.InstancedMesh(lump(), m, LUMPS);
    this.white.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.white.castShadow = true;
    this.birds = new T.InstancedMesh(join([-1, 1].map((k) => part(new T.BufferGeometry().setFromPoints([this.V.set(0, 0, -0.35).clone(), new T.Vector3(0, 0, 0.35), new T.Vector3(k * 1.5, 0.5, -0.2)].flatMap((v, i, a) => (i ? [] : k > 0 ? a : [a[1], a[0], a[2]]))), '#39406a'))), new T.MeshBasicNodeMaterial({ color: '#39406a', side: T.DoubleSide }), BIRDS);
    this.birds.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (const o of [this.white, this.birds]) {
      o.frustumCulled = false;
      o.count = 0;
      R.add(o);
    }
    // ---- the walls of the cracks ----
    const stone: Stone = { grass: '#f4f9ff', rock: '#8fc3ea', rock2: '#6da6db', foot: '#1f3e74' },
      r = (() => {
        let k = 11;
        return () => (k = (k * 16807) % 2147483647) / 2147483647;
      })();
    f.rifts.forEach((q) => {
      const L: G[] = [];
      for (const k of [-1, 1]) {
        const B: Brink[] = [],
          mid = (x: number) => q.z + q.amp * sin(x * q.f + q.ph);
        for (let x = -f.hx - 60; x <= f.hx + 60; x += 3.7) {
          const z = mid(x) + k * (q.half + 1.2);
          B.push({ x, z, y: drift(f, x, z) + 0.05, nx: 0, nz: -k });
        }
        L.push(cliff(B, 0, 26, stone, r, 0.12, 0.5));
      }
      const o = solid(L, vc);
      const deep = new T.Mesh(new T.PlaneGeometry(f.hx * 2 + 130, q.half * 2 + 8).rotateX(-EAST), new T.MeshBasicNodeMaterial({ color: '#16305f' }));
      deep.position.set(0, up(0, q.z) - 23, q.z);
      o.add(deep);
      this.walls.push(o);
      R.add(o);
    });
    // ---- where a bull is to stand: a board with its hoof, and prints in the snow that lead there ----
    const hoof = (k: number) => join([-1, 1].map((e) => part(new T.SphereGeometry(1, 10, 6), '#8fb2e4', at(e * 0.95 * k, 0, 0, 0.85 * k, 0.1, 1.6 * k, 0, e * -0.16)))),
      H: T.Matrix4[] = [];
    for (const q of s.def.holds) for (const [u, v] of [[-4.5, -4], [4.5, -4], [-4, 5], [4.2, 5.4]]) H.push(at(q.x + u, up(q.x + u, q.z + v) + 0.12, q.z + v, 1, 1, 1, f.tilt));
    R.add(many(hoof(1.25), vc, H));
    // ---- levers, and a rope from each to its door ----
    const L: G[] = [];
    for (const q of s.def.levers) {
      const o = new T.Group(),
        d = f.doors[q.door],
        y = up(q.x, q.z),
        stick = new T.Mesh(join([part(cyl(0.32, 0.42, 6.4, 8), INK.oak2, at(0, 3.2, 0)), part(ball(0.95), INK.red, at(0, 6.6, 0))]), vc);
      o.position.set(q.x, y, q.z);
      stick.position.y = 1.6;
      stick.castShadow = true;
      o.add(solid([W.crate()], vc), stick);
      R.add(o);
      this.levers.push({ stick });
      const n = 4;
      let was: [number, number, number] | null = null;
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          x = q.x + (d.x + 13.5 - q.x) * u,
          z = q.z + (d.z - 1 - q.z) * u,
          h: [number, number, number] = [x, up(x, z) + (i ? 5.6 : 2), z];
        if (i) L.push(part(cyl(0.22, 0.3, 5.8, 6), INK.walnut2, at(x, h[1] - 2.9, z)));
        if (was) {
          const l = hypot(h[0] - was[0], h[1] - was[1], h[2] - was[2]),
            t = new T.Matrix4().lookAt(new T.Vector3(...was), new T.Vector3(...h), new T.Vector3(0, 1, 0)).setPosition((h[0] + was[0]) / 2, (h[1] + was[1]) / 2, (h[2] + was[2]) / 2);
          L.push(part(cyl(0.13, 0.13, l, 5).rotateX(EAST), INK.red2, t));
        }
        was = h;
      }
    }
    R.add(solid(L, vc));
    // ---- the sledge: as long as a barn door ----
    s.def.sledges.forEach(() => {
      const G: G[] = [];
      for (let i = 0; i < 7; i++) G.push(part(beam(1.15, 0.3, 5.2), i % 2 ? INK.honey : INK.oak2, at(-4 + i * 1.3, 1.45, 0)));
      for (const k of [-1, 1]) {
        G.push(part(beam(11, 0.42, 0.42), INK.red, at(-0.2, 0.35, k * 1.9)));
        G.push(part(new T.TorusGeometry(1.5, 0.24, 6, 12, PI * 0.8), INK.red, at(5.2, 1.85, k * 1.9, 1, 1, 1, 0, 0, -EAST)));
        for (const x of [-3.6, 0, 3.6]) G.push(part(box(0.34, 1.1, 0.34), INK.walnut, at(x, 0.9, k * 1.9)));
      }
      const o = new T.Group();
      o.add(solid(G, vc));
      this.sleds.push(o);
      R.add(o);
    });
    // ---- skis: two boards, painted by somebody in a hurry ----
    s.skis.forEach((_, i) => {
      const o = new T.Group(),
        c = [INK.red, INK.blue, INK.yolk][i % 3];
      for (const k of [-1, 1]) {
        const q = solid([part(beam(6.6, 0.16, 0.62), c, at(0.3, 0.12, 0)), part(box(1.1, 0.16, 0.62), c, at(3.9, 0.36, 0, 1, 1, 1, 0, 0, 0.5)), part(box(0.7, 0.5, 0.7), INK.walnut, at(-0.2, 0.36, 0))], vc);
        q.position.z = k * 0.62;
        q.userData.k = k;
        o.add(q);
      }
      this.skis.push(o);
      R.add(o);
    });
    // ---- the snowman ----
    [
      [2.5, 2.1],
      [1.85, 5.4],
      [1.3, 7.9],
    ].forEach(([q, y]) => {
      const o = new T.Mesh(part(new T.SphereGeometry(q, 18, 13), '#f8fbff'), vc);
      o.position.y = y;
      o.userData.y = y;
      o.castShadow = o.receiveShadow = true;
      this.balls.push(o);
      this.man.add(o);
    });
    const face = solid([part(new T.ConeGeometry(0.28, 1.7, 7), '#f08a2c', at(0, 0, 1.9, 1, 1, 1, EAST)), ...[-1, 1].map((k) => part(ball(0.19), '#1d2030', at(k * 0.45, 0.42, 1.18))), ...[-2, -1, 0, 1, 2].map((k) => part(ball(0.12), '#1d2030', at(k * 0.27, -0.5 + 0.07 * k * k, 1.15))), part(cyl(1.05, 1.15, 1.5, 12), INK.slate, at(0, 1.75, 0)), part(cyl(1.75, 1.75, 0.2, 14), INK.slate, at(0, 1.05, 0))], vc);
    this.balls[2].add(face);
    // two ears have come through the brim, and that tail...
    this.balls[2].add(solid([-1, 1].map((k) => part(new T.ConeGeometry(0.42, 1.3, 4), '#5d6376', at(k * 0.85, 1.7, 0, 1, 1, 0.5, 0, 0, -k * 0.35))), vc));
    this.balls[1].add(solid([part(new T.TorusGeometry(1.45, 0.42, 7, 16), '#ffd21f', at(0, 1.35, 0, 1, 1, 1, EAST)), ...[-1, 1].map((k) => part(cyl(0.13, 0.16, 3.2, 5), INK.walnut2, at(k * 2.6, 0.5, 0, 1, 1, 1, 0, 0, -k * 1.1)))], vc));
    this.tail = solid([part(new T.CylinderGeometry(0.28, 0.75, 3.4, 8), '#5d6376', at(0, 1.7, 0)), part(new T.ConeGeometry(0.3, 0.9, 8), '#e9e6ee', at(0, 3.8, 0))], vc);
    this.tail.position.set(2.1, 1.3, -0.6);
    this.man.add(this.tail);
    R.add(this.man);
    // ---- snowballs with feet: a small one for Dora, a big one for everybody ----
    for (const big of [false, true]) {
      const o = new T.Group(),
        feet: T.Object3D[] = [];
      o.add(new T.Mesh(lump(), m));
      const n = big ? 34 : 2;
      for (let i = 0; i < n; i++) {
        const q = big ? solid([part(cyl(0.05, 0.05, 0.3, 6), '#3a2a30', at(0, 0.15, 0))], vc) : solid([part(cyl(0.09, 0.1, 0.5, 7), '#fff6ea', at(0, 0.2, 0)), part(ball(0.2), '#f3a9b4', at(0, 0.5, 0.1, 0.8, 0.6, 1.4))], vc),
          a = i * 2.39996,
          y = big ? 1 - (2 * (i + 0.5)) / n : 0.25,
          d = this.V.set(cos(a) * sqrt(1 - y * y), y, sin(a) * sqrt(1 - y * y)).clone();
        if (!big) d.set(i ? 0.3 : -0.3, 0.9, 0.25).normalize();
        q.position.copy(d).multiplyScalar(0.96);
        q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d);
        o.add(q);
        feet.push(q);
      }
      if (big) for (let i = 0; i < 9; i++) {
        // and here and there a face that looks out
        const a = i * 2.1,
          y = 0.7 * sin(i * 3.1),
          d = new T.Vector3(cos(a) * sqrt(1 - y * y), y, sin(a) * sqrt(1 - y * y)),
          q = solid([part(ball(0.14), '#3a2a30', at(0, 0, 0.02, 1, 1.2, 0.8)), ...[-1, 1].map((k) => part(ball(0.035), '#ffffff', at(k * 0.055, 0.05, 0.12))), ...[-1, 1].map((k) => part(ball(0.06), '#3a2a30', at(k * 0.17, 0.06, 0, 1.4, 0.5, 0.6)))], vc);
        q.position.copy(d).multiplyScalar(1.02);
        q.lookAt(d.clone().multiplyScalar(3));
        o.add(q);
      }
      o.traverse((q) => ((q as T.Mesh).castShadow = true));
      o.visible = false;
      this.rolls.push({ o, feet });
      R.add(o);
    }
  }
  on(e: Ev, g: Game) {
    if (e.type === 'birds') {
      this.fly = 0;
      this.from = { x: g.p.x, z: g.p.z };
    }
  }
  update(g: Game, dt: number, t: number) {
    const s = g.slope!,
      { f } = g;
    f.rifts.forEach((q, i) => {
      open[i].value = q.on ? 1 : 0;
      this.walls[i].visible = q.on;
    });
    this.lumps(g, s, dt, t);
    this.flock(f, dt, t);
    s.pulled.forEach((v, i) => (this.levers[i].stick.rotation.z = v ? 0.75 - 1.5 * smooth(v / 0.3) + 0.12 * sin(v * 30) * exp(-v * 5) : 0.75 + 0.03 * sin(t * 3)));
    this.sleds.forEach((o, i) => {
      const q = sledge(s, i);
      o.position.set(q.x, ground(f, q.x, q.z), q.z);
      this.Q.setFromEuler(this.E.set(f.tilt, 0, 0));
      o.quaternion.copy(this.Q).multiply(new T.Quaternion().setFromAxisAngle(this.V.set(0, 1, 0), -q.yaw));
    });
    // ---- skis ----
    s.skis.forEach((q, i) => {
      const o = this.skis[i],
        k = g.packs.findIndex((p, j) => p.nap === 'crew' && j !== s.def.man.pack),
        w = g.packs[k]?.w[i];
      if (!w) return;
      if (q.st !== 'down') {
        o.position.set(w.x, ground(f, w.x, w.z) + 0.05, w.z);
        o.rotation.set(f.tilt, -w.yaw, 0, 'XYZ');
        o.children.forEach((c) => {
          const e = c.userData.k as number;
          // the tips have run over each other
          c.rotation.set(0, q.st === 'go' ? e * (0.1 + 0.12 * sin(q.t * 9 + e)) : 0, 0);
          c.position.set(0, 0, e * 0.62);
        });
        return;
      }
      // there they stick, one this way and one that
      const u = min(1, q.t > 0 ? (o.userData.t = (o.userData.t ?? 0) + dt) / 0.7 : 0);
      o.position.set(q.x, ground(f, q.x, q.z), q.z);
      o.rotation.set(0, 0, 0);
      o.children.forEach((c) => {
        const e = c.userData.k as number;
        c.position.set(e * 2.6 * u, 2.2 * u + 22 * u * (1 - u), 0);
        c.rotation.set(e * 6.283 * u, 0, u * (EAST - 0.35 * e) + (1 - u) * 5);
      });
    });
    // ---- the snowman ----
    const w = g.packs[s.def.man.pack]?.w[0];
    if (w) {
      const v = s.found;
      if (!v) this.man.position.set(w.x, ground(f, w.x, w.z) - 0.4, w.z);
      this.man.visible = v < 1.5;
      const near = max(0, 1 - hypot(w.x - g.p.x, w.z - g.p.z) / 60);
      // he trembles a little when somebody comes near
      this.man.rotation.y = -0.25 + 0.02 * near * sin(t * 40);
      this.tail.rotation.set(0.35 * sin(t * 5.1), 0, -0.75 + 0.3 * sin(t * 6.3) * (0.3 + near));
      this.tail.visible = !v;
      this.balls.forEach((o, i) => {
        const y = o.userData.y as number;
        o.position.set((i - 1) * 9 * v, y + (12 + 5 * i) * v - 26 * v * v, (i === 1 ? 7 : -2) * v);
        o.rotation.set(v * (3 + i), 0, v * (i - 1) * 4);
      });
    }
    // ---- who was too slow ----
    const q = s.roll;
    this.rolls.forEach(({ o }, i) => {
      const on = !!q && q.dora === !i;
      o.visible = on;
      if (!on || !q) return;
      const x = i ? g.p.x : s.d.x,
        z = i ? g.p.z : s.d.z,
        R = i ? min(12, 2.4 + 0.27 * sqrt(g.count) * (0.5 + min(1, q.t / q.T))) : 2 + 1.1 * min(1, q.t / q.T);
      o.scale.setScalar(R);
      o.position.set(x, ground(f, x, z) + R * 0.9 + abs(sin(q.t * 6)) * 1.6, z);
      o.rotation.set((q.t * 38) / R, 0.4 * sin(q.t * 3), 0);
    });
  }
  /** the front: three rows of lumps that turn over and over, and dust behind it */
  private lumps(g: Game, s: Slope, dt: number, t: number) {
    const { f } = g,
      L = this.last;
    let z = s.z,
      k = s.big || s.split ? 2.5 : 1;
    if (s.z < 9e3) Object.assign(L, { z: s.z, t: 0, big: k });
    else {
      L.t += dt;
      z = L.z + min(L.t, 0.8) * FAST * 0.08;
      k = L.big * max(0, 1 - L.t / 0.9);
    }
    // (it sinks into the snow where it runs out)
    if (k <= 0.01) {
      this.white.count = 0;
      return;
    }
    const wide = f.hx + 30,
      p = g.p,
      tent = !g.b.on || g.b.alt > 1.5 ? null : s.def.holds.find((q) => hypot(q.x - p.x, q.z - p.z) < HOLD);
    for (let i = 0; i < LUMPS; i++) {
      const a = (i * 0.61803) % 1,
        b = (i * 0.7548) % 1,
        row = b * b,
        w = (5.2 - 3.4 * row) * (0.7 + 0.6 * ((i * 0.317) % 1)) * k;
      let x = (a * 2 - 1) * wide,
        l = z - row * 46 * sqrt(k) + 3 * sin(t * 5 + i),
        R = w * min(1, 1.25 - 0.5 * abs(a * 2 - 1) ** 3);
      if (s.split) {
        // it parts before them, and goes by on both sides
        const e = 44 * smooth(s.split * 1.3) * smooth((l - (p.z - 60)) / 40);
        x += (x < p.x ? -1 : 1) * e * max(0, 1 - abs(x - p.x) / 90);
      } else if (tent && l > tent.z - 24 && l < tent.z + 40) {
        // behind the rock there is room for a bull
        const e = 20 - max(0, l - tent.z) * 0.2;
        if (abs(x - tent.x) < e) x = tent.x + (x < tent.x ? -1 : 1) * (e + 2);
      }
      const h = inRock(f, x, l) === 2 ? 7 : 0;
      this.Q.setFromEuler(this.E.set(t * (6 - 3 * row) + i, i * 1.7, 0.3 * i));
      this.white.setMatrixAt(i, this.M.compose(this.V.set(x, drift(f, x, l) + h + R * 0.45 + abs(sin(t * 7 + i * 1.3)) * 2.4 * k * (1 - row), l), this.Q, this.S3.set(R * 1.15, R, R)));
    }
    this.white.count = LUMPS;
    this.white.instanceMatrix.needsUpdate = true;
  }
  /** birds: they know it first */
  private flock(f: Field, dt: number, t: number) {
    this.fly += dt;
    const u = this.fly;
    this.birds.count = u < 3.4 ? BIRDS : 0;
    if (u >= 3.4) return;
    for (let i = 0; i < BIRDS; i++) {
      const a = (i * 0.618) % 1,
        e = u - a * 0.35,
        x = this.from.x + (a - 0.5) * 70 + sin(i * 4) * 6 + e * (sin(i * 7) * 14 + 6),
        z = this.from.z - 38 - a * 16 + e * 9;
      this.Q.setFromEuler(this.E.set(-0.4, sin(i * 3) * 0.8 + 0.5, 0.5 * sin(t * 26 + i)));
      const k = e < 0 ? 0.001 : 1.25;
      this.birds.setMatrixAt(i, this.M.compose(this.V.set(x, drift(f, x, z) + 4 + max(0, e) * 11 + 1.2 * sin(e * 9 + i), z), this.Q, this.S3.set(k, k * (1 + 0.9 * sin(t * 26 + i)), k)));
    }
    this.birds.instanceMatrix.needsUpdate = true;
  }
  /** seen before they are needed: no shader is made in play */
  dispose() {
    this.white.dispose();
    this.birds.dispose();
  }
}
