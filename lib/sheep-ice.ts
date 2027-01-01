// Definitely Not Sheep: the lake as one sees it. Ice that cracks and gives, nets frozen into it, and the long one that lives below: a shadow
// with two lights until it comes up. Carved and painted like everything else.
import * as T from 'three/webgpu';
import { shore } from './sheep-field.js';
import type { Game } from './sheep-game.js';
import { BODY, rimW } from './sheep-lake.js';
import { many, put, solid, wooden } from './sheep-land.js';
import * as W from './sheep-wood.js';

const { sin, cos, min, max, exp, abs, atan2, hypot, PI } = Math,
  { spot: at, ball, beam, box, cyl, join, part, star, INK } = W,
  EAST = PI / 2,
  /** how deep the open water lies below the ice */ DEEP = -2.4,
  SKIN = '#2f8f8a',
  SKIN2 = '#3fb0a0',
  BELLY = '#f6e3b4';
type G = T.BufferGeometry;
const ease = (u: number) => u * u * (3 - 2 * u),
  clamp = (u: number) => min(1, max(0, u));
/** a flat thing on the ice */
const flatly = (c: string, k = 1) => new T.MeshBasicNodeMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: -k * 2, polygonOffsetUnits: -k * 2 });
/** cracks: jagged rays that fork */
function cracks(): G {
  const P: number[] = [],
    line = (x0: number, z0: number, x1: number, z1: number, w0: number, w1: number) => {
      const l = hypot(x1 - x0, z1 - z0) || 1,
        u = -(z1 - z0) / l,
        v = (x1 - x0) / l;
      P.push(x0 + u * w0, 0, z0 + v * w0, x1 + u * w1, 0, z1 + v * w1, x0 - u * w0, 0, z0 - v * w0, x0 - u * w0, 0, z0 - v * w0, x1 + u * w1, 0, z1 + v * w1, x1 - u * w1, 0, z1 - v * w1);
    };
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * PI * 2 + sin(i * 7) * 0.2,
      x = 0,
      z = 0;
    for (let k = 0; k < 4; k++) {
      const l = 0.19 + 0.07 * abs(sin(i * 5 + k * 3)),
        q = a + (k % 2 ? 0.38 : -0.38) * (i % 2 ? 1 : -1),
        nx = x + cos(q) * l,
        nz = z + sin(q) * l;
      line(x, z, nx, nz, 0.022 * (1 - k * 0.22), 0.022 * (0.78 - k * 0.22));
      if (k === 1 || k === 2) line(nx, nz, nx + cos(q + 1.1 - k * 0.7) * 0.2, nz + sin(q + 1.1 - k * 0.7) * 0.2, 0.012, 0.001);
      x = nx;
      z = nz;
      a += 0.05;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
  return g;
}
/** an edge that is not round */
function jag(r: number, n = 15, k = 0.13): G {
  const s = new T.Shape();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2,
      e = r * (1 + k * sin(i * 4.7) + k * 0.5 * sin(i * 2.1));
    if (i) s.lineTo(cos(a) * e, sin(a) * e);
    else s.moveTo(cos(a) * e, sin(a) * e);
  }
  s.closePath();
  return new T.ShapeGeometry(s).rotateX(-EAST);
}
/** the head: long, soft, with a snow cap, far too large eyes and one tooth. It looks along +x */
function head(): { body: G; eye: G; lid: G } {
  const body = join([
    part(ball(4.4, 14), SKIN, at(0, 0, 0, 1.12, 0.86, 0.95)),
    part(ball(3.6, 14), SKIN2, at(3.9, -0.9, 0, 1.15, 0.68, 0.98)),
    part(ball(3.4, 12), BELLY, at(3.4, -1.75, 0, 1.2, 0.55, 0.9)),
    // nostrils, and a smile that goes all round
    ...[-1, 1].map((s) => part(ball(0.42, 8), '#1c4c50', at(7.4, 0.35, s * 1.1, 0.7, 0.8, 1))),
    part(new T.TorusGeometry(3.45, 0.17, 6, 26, 2.5), '#1c4c50', at(3.7, -1.25, 0, 1.2, 1, 1, EAST, 0, -1.25)),
    part(cyl(0.06, 0.5, 1.2, 4), INK.snow, at(6.9, -1.9, 1.5, 1, 1, 0.6, PI)),
    // cheeks
    ...[-1, 1].map((s) => part(ball(0.95, 8), '#f08a7a', at(4.1, -0.5, s * 3.05, 1, 0.8, 0.35))),
    // ears like the fins of a carp, painted
    ...[-1, 1].flatMap((s) => [part(ball(1.9, 8), INK.red, at(-2.4, 1.3, s * 4.5, 0.9, 0.35, 1.25, s * 0.55)), part(ball(1.3, 8), INK.yolk, at(-2.3, 1.62, s * 4.6, 0.9, 0.35, 1.25, s * 0.55))]),
    // a little snow has stayed on it
    part(ball(3, 10), INK.snow, at(-0.9, 2.9, 0, 1.05, 0.42, 0.85)),
    part(ball(1.3, 8), INK.snow, at(1.6, 3, 0.9, 1, 0.5, 1)),
  ]);
  const eye = join([-1, 1].flatMap((s) => [part(ball(1.65, 12), INK.snow, at(1.9, 2.2, s * 2.35)), part(ball(0.98, 10), '#17181d', at(2.85, 2.3, s * 2.6, 0.7, 1, 0.9)), part(ball(0.34, 6), INK.snow, at(3.45, 2.75, s * 2.5))]));
  const lid = join([-1, 1].map((s) => part(ball(1.8, 12), SKIN2, at(1.85, 2.25, s * 2.35))));
  return { body, eye, lid };
}
/** one link of it, along x: rings of scales, a comb, a painted flower */
const link = (k: number): G =>
  join([
    part(cyl(3.5, 3.5, 3.9, 14), k % 2 ? SKIN : SKIN2, at(0, 0, 0, 1, 1, 1, 0, 0, EAST)),
    part(cyl(3.62, 3.62, 0.7, 14), k % 2 ? INK.yolk : INK.red, at(-1.5, 0, 0, 1, 1, 1, 0, 0, EAST)),
    part(ball(3.2, 10), BELLY, at(0, -0.75, 0, 0.62, 0.93, 0.96)),
    part(cyl(0.1, 1.05, 2.1, 5), k % 2 ? INK.red : INK.yolk, at(0, 4.1, 0, 1, 1, 0.45)),
  ]);
/** its back when it is a bridge: broad, flat on top, and it has put on its best rug */
const plank = (k: number): G =>
  join([
    part(cyl(9.6, 9.6, 5.2, 18), k % 2 ? SKIN : SKIN2, at(0, -4.35, 0, 0.46, 1, 1, 0, 0, EAST)),
    part(cyl(9.75, 9.75, 0.8, 18), k % 2 ? INK.yolk : INK.red, at(-2.1, -4.35, 0, 0.462, 1, 1, 0, 0, EAST)),
    part(box(5.2, 0.5, 9.4), k % 2 ? INK.red : '#c92a22', at(0, -0.12, 0)),
    part(box(5.2, 0.52, 0.8), INK.cream, at(0, -0.1, 3.7)),
    part(box(5.2, 0.52, 0.8), INK.cream, at(0, -0.1, -3.7)),
    ...[-1, 1].map((s) => part(cyl(0.1, 1.5, 2.6, 5), k % 2 ? INK.red : INK.yolk, at(0, 0.2, s * 8.1, 1, 1, 0.45, s * 0.5))),
    ...star(W.flat(0, 0, 0.14), 0, 0, 1.5).map((o) => o.rotateX(-EAST)),
  ]);
/** posts with a net between them, corks, and a flag that says whose it is */
function net(): G {
  const P: G[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2,
      b = ((i + 1) / 6) * PI * 2,
      x = cos(a) * 6.6,
      z = sin(a) * 6.6,
      x1 = cos(b) * 6.6,
      z1 = sin(b) * 6.6,
      yaw = -atan2(z1 - z, x1 - x);
    P.push(part(cyl(0.34, 0.42, 4, 7), i % 2 ? INK.red : INK.cream, at(x, 1.6, z, 1, 1, 1, sin(i * 3) * 0.12, 0, cos(i * 5) * 0.12)));
    P.push(part(ball(0.5, 7), INK.yolk, at(x, 3.7, z)));
    for (const y of [0.9, 2, 3]) P.push(part(cyl(0.12, 0.12, 6.7, 5), INK.oak2, at((x + x1) / 2, y, (z + z1) / 2, 1, 1, 1, 0, yaw, EAST)));
    for (let k = 1; k < 5; k++) P.push(part(cyl(0.09, 0.09, 2.3, 4), INK.oak2, at(x + ((x1 - x) * k) / 5, 1.95, z + ((z1 - z) * k) / 5, 1, 1, 1, 0, yaw, k % 2 ? 0.5 : -0.5)));
  }
  P.push(part(cyl(0.22, 0.28, 9, 7), INK.walnut, at(0, 4.4, 0, 1, 1, 1, 0.06)));
  P.push(part(box(3.6, 2.1, 0.16), INK.red, at(1.9, 7.6, 0.5)));
  // a fish on it
  P.push(part(ball(0.62, 8), INK.cream, at(1.8, 7.6, 0.62, 1.5, 0.8, 0.2)), part(cyl(0.02, 0.6, 0.7, 3), INK.cream, at(3, 7.6, 0.62, 1, 1, 0.25, 0, 0, EAST)));
  return join(P);
}
interface Net {
  m: T.Mesh;
  hole: T.Mesh;
}
export class Ice {
  readonly root = new T.Group();
  private vc = wooden();
  /** its shadow: two layers, the inner one darker */
  private shade: T.Mesh[] = [];
  private lamps: T.Mesh[] = [];
  private crack: T.Mesh;
  private hole = new T.Group();
  private floes: T.InstancedMesh;
  private beast = new T.Group();
  private face = new T.Group();
  private lid: T.Mesh;
  private neck: T.Mesh[] = [];
  private back: T.Mesh[] = [];
  private nets: Net[] = [];
  private hearts: T.Mesh[] = [];
  private love = 0;
  private out = 0;
  private hr = 0;
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private E = new T.Euler();
  constructor(g: Game) {
    const L = g.lake!,
      d = L.def,
      R = this.root,
      { vc } = this;
    // ---- snow that has drifted against the ice, so that one sees where it begins ----
    const heap = part(ball(1, 9), INK.snow, at(0, 0, 0)),
      S: T.Matrix4[] = [],
      drift = (x: number, z: number, k: number, yaw: number) => S.push(at(x, -0.35, z, (3.2 + 1.7 * abs(sin(k * 3.7))) * 1, 1 + 0.55 * abs(sin(k * 2.3)), 2 + 0.7 * abs(cos(k * 5.1)), 0, yaw));
    for (let z = -140, k = 0; z < 122; z += 5.2, k++) if (abs(z - 24) > 11) drift(rimW(d, z) - 0.6, z, k, EAST);
    for (const q of [...d.islets, d.pier])
      for (let a = 0, k = 0; a < PI * 2; a += 5.4 / q.r, k++) if (sin(a) < 0.35 || k % 2) drift(q.x + cos(a) * (q.r - 0.3), q.z + sin(a) * (q.r - 0.3), k + q.x, -a + EAST);
    R.add(many(heap, vc, S));
    // ---- the pier: boards out to the water ----
    const P: G[] = [];
    for (let i = 0; i < 9; i++) P.push(part(beam(1.7, 0.4, 9 + 0.5 * sin(i * 3)), i % 2 ? INK.honey : INK.oak2, at(d.pier.x + 3 + i * 1.95, 0.05, d.pier.z)));
    for (const x of [8, 18.5]) for (const s of [-1, 1]) P.push(part(cyl(0.55, 0.65, 5.4, 8), INK.walnut, at(d.pier.x + x, 0.6, d.pier.z + s * 5.2)), part(ball(0.75, 7), INK.red, at(d.pier.x + x, 3.4, d.pier.z + s * 5.2)));
    R.add(solid(P, vc));
    // ---- the edge of the ice over the open water: broken boards ----
    const F: T.Matrix4[] = [];
    for (let z = -150, k = 0; z < 120; z += 5, k++) {
      const xw = -560 + Math.sqrt(632 * 632 - z * z),
        xe = 760 - Math.sqrt(654 * 654 - z * z);
      F.push(at(xw - 1.2, -1.15, z, 1.1, 1.5 + 0.3 * sin(k), 1, 0, 0.3 * sin(k * 2.7)));
      F.push(at(xe + 1.2, -1.15, z, 1.1, 1.5 + 0.3 * cos(k), 1, 0, 0.3 * cos(k * 2.7)));
    }
    R.add(many(part(box(4, 1.5, 6), '#e9f7fb', at(0, 0, 0)), vc, F));
    // floes that drift in it
    this.floes = many(
      join([part(cyl(2.2, 2, 0.6, 7), '#f4fbfd', at(0, 0, 0))]),
      vc,
      Array.from({ length: 26 }, () => at(0, 0, 0)),
    );
    R.add(this.floes);
    // ---- the shadow ----
    for (const [c, k] of [
      ['#77c3cb', 1],
      ['#4f9fb0', 2],
    ] as const) {
      const q = new T.BufferGeometry(),
        n = BODY + 2;
      q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 2 * 3), 3));
      const I: number[] = [];
      for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      q.setIndex(I);
      const m = new T.Mesh(q, flatly(c, k));
      (m.material as T.Material).side = T.DoubleSide;
      m.frustumCulled = false;
      m.renderOrder = k;
      this.shade.push(m);
      R.add(m);
    }
    for (const s of [-1, 1]) {
      const m = new T.Mesh(new T.CircleGeometry(1, 18).rotateX(-EAST), flatly('#fff6b8', 3)),
        i = new T.Mesh(new T.CircleGeometry(0.42, 12).rotateX(-EAST), flatly('#1f5a6a', 4));
      i.position.set(0.3, 0.05, 0);
      m.add(i);
      m.userData.s = s;
      m.renderOrder = 3;
      i.renderOrder = 4;
      this.lamps.push(m);
      R.add(m);
    }
    // ---- cracks and the hole ----
    this.crack = new T.Mesh(cracks(), flatly('#2b7f9c', 5));
    (this.crack.material as T.Material).side = T.DoubleSide;
    this.crack.renderOrder = 5;
    this.crack.visible = false;
    R.add(this.crack);
    [
      ['#f7fdff', 1.1, 5],
      ['#2f93ad', 1, 6],
      ['#1f6f8f', 0.72, 7],
    ].forEach(([c, r, k]) => {
      const m = new T.Mesh(jag(r as number), flatly(c as string, k as number));
      m.renderOrder = k as number;
      m.position.y = ((k as number) - 5) * 0.06;
      this.hole.add(m);
    });
    // boards of ice that stand up round it
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * PI * 2 + 0.2,
        m = new T.Mesh(put(part(cyl(0.2, 0.17, 0.4, 5), i % 2 ? '#ffffff' : '#cdeff4', at(0, 0, 0)), new T.Matrix4()), vc);
      m.position.set(cos(a) * 1.02, 0.03, sin(a) * 1.02);
      m.rotation.set(sin(a) * 0.7, a, -cos(a) * 0.7);
      m.castShadow = true;
      this.hole.add(m);
    }
    this.hole.visible = false;
    R.add(this.hole);
    // ---- the nets ----
    const N = net();
    for (const q of d.nets) {
      const m = new T.Mesh(N, vc),
        hole = new T.Mesh(jag(4.6), flatly('#2f93ad', 4));
      m.castShadow = m.receiveShadow = true;
      m.position.set(q.x, 0, q.z);
      hole.position.set(q.x, 0.18, q.z);
      hole.renderOrder = 4;
      this.nets.push({ m, hole });
      R.add(m, hole);
    }
    // ---- and it itself ----
    const h = head(),
      eye = new T.Mesh(h.eye, vc),
      body = new T.Mesh(h.body, vc);
    this.lid = new T.Mesh(h.lid, vc);
    this.face.add(body, eye, this.lid);
    this.beast.add(this.face);
    const links = [link(0), link(1)],
      planks = [plank(0), plank(1)];
    for (let i = 0; i < 9; i++) this.neck.push(new T.Mesh(links[i % 2], vc));
    for (let i = 0; i < 11; i++) this.back.push(new T.Mesh(planks[i % 2], vc));
    this.beast.add(...this.neck, ...this.back);
    this.beast.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
    R.add(this.beast);
    const s = new T.Shape();
    s.moveTo(0, -1);
    s.bezierCurveTo(-1.6, 0.2, -1, 1.3, 0, 0.55);
    s.bezierCurveTo(1, 1.3, 1.6, 0.2, 0, -1);
    const hq = new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).toNonIndexed(),
      hm = part(hq, INK.red, at(0, 0, 0));
    for (let i = 0; i < 4; i++) {
      const m = new T.Mesh(hm, vc);
      m.visible = false;
      this.hearts.push(m);
      R.add(m);
    }
  }
  /** the shadow along the way it came, thin at the tail, and two lights where it looks */
  private under(g: Game, t: number, k: number) {
    const L = g.lake!,
      { trail: B } = L,
      e = L.def.east;
    this.shade.forEach((m, j) => {
      const p = m.geometry.attributes.position as T.BufferAttribute;
      m.visible = k > 0.02;
      for (let i = 0; i < BODY + 2; i++) {
        // one place before the head: its nose
        const n = max(0, i - 1),
          q = min(BODY - 1, n),
          r = min(BODY - 1, q + 1),
          l = max(0, q - 1),
          dx = B[l * 2] - B[r * 2],
          dz = B[l * 2 + 1] - B[r * 2 + 1],
          s = hypot(dx, dz) || 1,
          u = q / (BODY - 1),
          // a head, a neck, a belly, a tail
          w = (i === 0 ? 1.4 : i < 4 ? 4.6 : 2.5 + 2 * sin(min(1, u * 1.15) * PI)) * (1 - max(0, u - 0.55) * 1.9) * (j ? 0.62 : 1) * k + 0.05,
          nose = i === 0 ? (j ? 2.6 : 4) : 0,
          sway = sin(t * 3 - i * 0.55) * 0.9 * u,
          x = B[q * 2] + (dx / s) * nose + (-dz / s) * sway,
          z = B[q * 2 + 1] + (dz / s) * nose + (dx / s) * sway,
          y = (x > e + 1 ? DEEP : 0) + 0.05 + j * 0.04;
        p.setXYZ(i * 2, x - (dz / s) * w, y, z + (dx / s) * w);
        p.setXYZ(i * 2 + 1, x + (dz / s) * w, y, z - (dx / s) * w);
      }
      p.needsUpdate = true;
    });
    const wink = sin(t * 0.9) > 0.97 ? 0.1 : 1;
    for (const m of this.lamps) {
      const s = m.userData.s as number,
        x = L.bx + cos(L.yaw) * 1.2 - sin(L.yaw) * s * 1.9,
        z = L.bz + sin(L.yaw) * 1.2 + cos(L.yaw) * s * 1.9;
      m.visible = k > 0.02;
      m.position.set(x, (x > e + 1 ? DEEP : 0) + 0.14, z);
      m.rotation.y = -L.yaw;
      m.scale.set(1.15 * k * wink, 1, 1.15 * k);
    }
  }
  /** put a link between two points */
  private span(m: T.Mesh, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      l = hypot(dx, dy, dz) || 1;
    m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    m.rotation.set(0, -atan2(dz, dx), Math.asin(dy / l), 'YXZ');
    m.scale.set((l / 3.9) * 1.12, r, r);
  }
  update(g: Game, dt: number, t: number) {
    const L = g.lake!,
      d = L.def,
      k = dt ? 1 - exp(-dt * 5) : 0;
    // ---- how far it is out of the water: 0 = below, 0.4 = its eyes look over the edge, 1 = all of it ----
    const peek = L.seen && hypot(g.p.x - d.pier.x, g.p.z - d.pier.z) < d.pier.r + 26 ? 0.42 + 0.14 * L.love : 0;
    this.out += ((L.up ? 1 : peek) - this.out) * k * (L.up ? 0.75 : 0.5);
    this.love += (L.love - this.love) * k;
    this.under(g, t, clamp(1 - this.out * 3.4) * (g.lake!.ht < 0.8 ? 1.25 : 1));
    // ---- cracks ----
    const c = this.crack;
    c.visible = L.strain > 0.02 || (L.ht > 2.2 && L.ht < 5);
    if (L.ht > 2.2 && L.ht < 5 && L.strain <= 0.02) {
      c.position.set(L.hx, 0.24, L.hz);
      c.scale.setScalar(L.hr * 1.5 * (1 - (L.ht - 2.2) / 2.8));
    } else {
      c.position.set(L.x, 0.24, L.z);
      c.scale.setScalar(4 + 15 * L.strain);
    }
    // ---- the hole: open in no time, slowly shut again ----
    this.hr = L.ht < 0.12 ? L.ht / 0.12 : L.ht < 1.9 ? 1 + 0.04 * sin(t * 9) : max(0, 1 - (L.ht - 1.9) / 0.9);
    this.hole.visible = this.hr > 0.01;
    this.hole.position.set(L.hx, 0.22, L.hz);
    this.hole.scale.set(max(0.01, this.hr * L.hr), 1, max(0.01, this.hr * L.hr));
    // ---- nets: they jump up and go down ----
    this.nets.forEach((o, i) => {
      const s = L.cut[i];
      o.m.visible = s < 1.6;
      if (s) {
        o.m.position.y = 26 * s * (1 - s * 0.95);
        o.m.rotation.set(s * 2.4, s * 3, s * 1.7);
      } else {
        // something pulls at it
        const e = exp(-abs(((t * 0.5 + i * 0.37) % 1) - 0.5) * 9);
        o.m.position.y = -0.35 * e;
        o.m.rotation.set(0.03 * e * sin(t * 21), 0, 0.03 * e * cos(t * 23));
      }
      o.hole.scale.setScalar(max(0.01, s ? max(0, 1 - (s - 1.9) / 0.9) : 1));
    });
    // ---- floes ----
    for (let i = 0; i < 26; i++) {
      const z = ((i * 11.3 + t * 0.8) % 270) - 150,
        x = 88 + 11 * sin(i * 2.4),
        gone = L.up && abs(z - d.back.z) < 18 ? 1 : 0;
      this.Q.setFromEuler(this.E.set(0.05 * sin(t + i), i, 0.05 * cos(t * 1.1 + i)));
      const e = g.enzo,
        // (nobody walks on water: when he comes after her, one of them takes him across)
        ferry = !i && !e.up && e.y < 1 && shore(g.f, e.x, e.z) > -0.5;
      if (ferry) this.M.compose(this.V.set(e.x, e.y - 0.3, e.z), this.Q, this.U.set(1.1, 1, 1.1));
      else this.M.compose(this.V.set(x, DEEP + 0.15 - gone * 3 + 0.12 * sin(t * 1.3 + i), z), this.Q, this.U.setScalar(0.8 + 0.5 * abs(sin(i * 3.3))));
      this.floes.setMatrixAt(i, this.M);
    }
    this.floes.instanceMatrix.needsUpdate = true;
    // ---- the long one ----
    const u = this.out;
    this.beast.visible = u > 0.02;
    if (u > 0.02) {
      const hx = d.east + 15,
        hz = d.back.z - 22,
        o = ease(clamp((L.up - 0.2) / 1)),
        // first high up, then down to those whom it takes for its own; and afterwards it looks after them
        bow = L.up ? ease(clamp((L.up - 1.1) / 0.7)) * (1 - ease(clamp((L.up - 2.3) / 0.8))) : 0,
        y = DEEP - 6 + min(u / 0.42, 1) * 6.6 + (u > 0.42 ? 15 * o : 0) - 9 * bow + 0.35 * sin(t * 1.6),
        x = hx - 9 * bow - 2 * o,
        z = hz + 6 * bow,
        look = atan2(g.p.z - z, g.p.x - x);
      this.face.position.set(x, y, z);
      this.face.rotation.set(0, -look, -0.12 - 0.3 * o + 0.42 * sin(L.nod * 9) * min(1, L.nod) + 0.1 * sin(t * 1.6 + 1) + 0.16 * sin(t * 9) * clamp(1 - abs(L.up - 2) * 2), 'YXZ');
      const wink = sin(t * 0.83) > 0.965 || (L.up > 1.8 && L.up < 2.6) ? 1 : 0.001;
      this.lid.scale.setScalar(wink);
      // the neck: from the head down into the water in a bow
      const n = this.neck.length,
        cx = cos(look),
        cz = sin(look);
      let px = x - cx * 2.6,
        py = y - 1.4,
        pz = z - cz * 2.6;
      for (let i = 0; i < n; i++) {
        const s = (i + 1) / n,
          qx = x - cx * 2.6 + (hx + 7 - x + cx * 2.6) * s + sin(s * PI) * 2.6,
          qy = y - 1.4 + (DEEP - 6 - y + 1.4) * s ** 1.3 + sin(s * PI) * 1.6 * o,
          qz = z - cz * 2.6 + (hz - 5 - z + cz * 2.6) * s + sin(s * 5 - t * 1.4) * 0.5 * o;
        this.span(this.neck[i], px, py, pz, qx, qy, qz, 0.86 + 0.22 * s);
        px = qx;
        py = qy;
        pz = qz;
      }
      // its back comes up from one side to the other, and settles
      this.back.forEach((m, i) => {
        const s = clamp((L.up - 1.75 - i * 0.05) / 0.6),
          e = L.up ? ease(s) : 0,
          w = exp(-max(0, L.up - 2.4) * 2) * sin(L.up * 9 - i * 0.6) * 0.5 * (s >= 1 ? 1 : 0);
        m.visible = e > 0.01;
        m.position.set(d.back.x0 + 1 + (i / (this.back.length - 1)) * (d.back.x1 - d.back.x0 - 3), -13 + 13.02 * e + w * 0.5 + (s >= 1 ? 0.05 * sin(t * 1.5 + i * 0.5) - 0.05 : 0), d.back.z);
        m.scale.set(1, 1, 1);
      });
      this.hearts.forEach((m, i) => {
        const s = (L.up - 1.2 - i * 0.32) / 1.7;
        m.visible = s > 0 && s < 1;
        if (!m.visible) return;
        m.position.set(x - 3 + sin(s * 6 + i * 2) * 2 + i * 1.6, y + 5 + s * 9, z + 2);
        m.rotation.y = sin(s * 5 + i) * 0.4;
        m.scale.setScalar(max(0.001, (1.3 + 0.3 * (i % 2)) * sin(min(1, s * 1.1) * PI) ** 0.5));
      });
    } else for (const m of this.hearts) m.visible = false;
  }
  private V = new T.Vector3();
  private U = new T.Vector3();
  dispose() {
    this.root.traverse((o) => (o as T.Mesh).geometry?.dispose());
  }
}
