// Definitely Not Sheep: houses that a bull lands in. Nothing of them has a door; their walls lean out and lie down like the leaves of a
// flower, the cap flies off, and the sails of a mill go their own way.
import * as T from 'three/webgpu';
import { ground, type Barn, type Field } from './sheep-field.js';
import { at, put } from './sheep-land.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as W from './sheep-wood.js';

const { sin, PI, min, max, round, atan2 } = Math;
type G3 = T.BufferGeometry;
interface Leaf {
  /** turned so that its own x points out of the house */ o: T.Group;
  h: T.Group;
  late: number;
  /** how far down it goes */ to: number;
  /** a piece of roof on that wall: it folds down flat on it */ eave: T.Mesh | null;
}
/** the triangles of a piece, dealt out: one piece for each number */
function split(g: G3, n: number, of: (x: number, y: number, z: number) => number): G3[] {
  const P = g.attributes.position,
    N = g.attributes.normal,
    C = g.attributes.color,
    L = Array.from({ length: n }, () => ({ p: [] as number[], n: [] as number[], c: [] as number[] }));
  for (let i = 0; i < P.count; i += 3) {
    const q = L[of((P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3)];
    for (let j = i; j < i + 3; j++) {
      q.p.push(P.getX(j), P.getY(j), P.getZ(j));
      q.n.push(N.getX(j), N.getY(j), N.getZ(j));
      q.c.push(C.getX(j), C.getY(j), C.getZ(j));
    }
  }
  return L.map((q) => {
    const o = new T.BufferGeometry();
    o.setAttribute('position', new T.Float32BufferAttribute(q.p, 3));
    o.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3));
    o.setAttribute('color', new T.Float32BufferAttribute(q.c, 3));
    return o;
  });
}
export class House {
  readonly root = new T.Group();
  /** what flies: the page of the place throws it like any roof */ readonly cap: T.Mesh[] = [];
  private L: Leaf[] = [];
  private sails: T.Mesh | null = null;
  private t = -1;
  private jolt = 0;
  private v = 0;
  private a = 0;
  constructor(
    f: Field,
    b: Barn,
    m: T.Material,
  ) {
    const mill = !!b.tall;
    this.root.position.set(b.x, ground(f, b.x, b.z), b.z);
    this.root.rotation.y = -b.yaw;
    const mesh = (g: G3) => {
        const o = new T.Mesh(g, m);
        o.castShadow = o.receiveShadow = true;
        return o;
      },
      leaf = (a: number, d: number, g: G3, late: number, to = PI / 2 - 0.05, over: G3[] = []) => {
        const o = new T.Group(),
          h = new T.Group();
        o.rotation.y = -a;
        h.position.x = d;
        h.add(mesh(g));
        o.add(h);
        this.root.add(o);
        const eave = over.length ? mesh(mergeGeometries(over)!) : null;
        if (eave) h.add(eave);
        this.L.push({ o, h, late, to, eave });
      };
    // ---- the walls ----
    const high = mill ? 0.66 : 1;
    for (let k = 0; k < 4; k++) {
      const long = k % 2 ? b.hx : b.hz,
        d = k % 2 ? b.hz : b.hx,
        n = max(1, round((long * 2) / 1.8)),
        G: G3[] = [],
        eaves: G3[] = [];
      for (let i = 0; i < n; i++) G.push(W.board(((long * 2) / n) * 0.96, 7.7, i, i % 4 === 1).applyMatrix4(at(0, 0, ((i + 0.5) / n - 0.5) * long * 2, PI / 2, 1, high)));
      for (const s of [-1, 1]) G.push(put(W.post(), at(0, 0, s * long, 0, 1.5, (8.4 * high) / 3.4, 1.5)));
      if (mill) {
        // the roof of the house round the mill: a slope from each wall up to the tower
        const r = 6.2,
          y0 = 5,
          y1 = 10;
        for (let i = 0; i < 5; i++) {
          const u0 = i / 5,
            u1 = (i + 1) / 5,
            q = new T.Shape(),
            w = (u: number) => (long + 1.3) * (1 - u) + r * 0.75 * u;
          q.moveTo(-w(u0), 0);
          q.lineTo(w(u0), 0);
          q.lineTo(w(u1), 1);
          q.lineTo(-w(u1), 1);
          const g = new T.ExtrudeGeometry(q, { depth: 0.6, bevelEnabled: false }),
            p = g.attributes.position,
            c = new T.Color(i % 2 ? W.INK.honey : W.INK.honey2),
            col = new Float32Array(p.count * 3);
          for (let j = 0; j < p.count; j++) {
            const u = u0 + (u1 - u0) * p.getY(j),
              e = p.getZ(j);
            p.setXYZ(j, 1.2 - (d + 1.2 - r) * u + e * 0.4, y0 + (y1 - y0) * u + e, -p.getX(j));
            col.set([c.r, c.g, c.b], j * 3);
          }
          g.deleteAttribute('uv');
          g.setAttribute('color', new T.BufferAttribute(col, 3));
          g.computeVertexNormals();
          eaves.push(g);
        }
      }
      leaf((k * PI) / 2, d, mergeGeometries(G)!, 0.1 + k * 0.07, undefined, eaves);
    }
    if (mill) {
      const s = 1.25,
        { body, sails } = W.mill();
      body.applyMatrix4(at(0, 0, 0, 0, s));
      // the cap for itself, the tower in six staves
      const six = split(body, 7, (x, y, z) => (y > 16.3 * s ? 6 : ((round((atan2(z, x) / (PI * 2)) * 6) + 6) % 6)));
      for (let k = 0; k < 6; k++) {
        const a = (k * PI) / 3;
        leaf(a, 6.6, six[k].applyMatrix4(at(0, 0, 0, a)).translate(-6.6, 0, 0), 0.16 + (k % 3) * 0.08, PI / 2 - 0.02);
      }
      six[6].translate(0, -18.4 * s, 0);
      const cap = mesh(six[6]);
      cap.position.set(0.01, 18.4 * s, 0);
      this.root.add(cap);
      this.cap.push(cap);
      this.sails = mesh(sails);
      this.sails.scale.setScalar(s);
      this.root.add(this.sails);
    } else {
      // honey-coloured: this gives way
      const n = 9,
        u = (b.hx * 2 + 3) / n;
      for (let i = 0; i < n; i++)
        for (const s of [-1, 1]) {
          const o = mesh(W.shingle(u, b.hz * 1.22, i, true));
          o.position.set(-b.hx - 1.5 + u * (i + 0.5), 11 - 0.4 * (i % 2), s * b.hz * 0.52);
          o.rotation.x = s * 0.5;
          this.root.add(o);
          this.cap.push(o);
        }
    }
    this.update(false, false, 0, 0);
  }
  /** something heavy came down on it, and it held */
  hit() {
    this.v -= 7;
  }
  renew() {
    this.t = -1;
    this.jolt = this.v = 0;
    this.update(false, false, 0, 0);
  }
  update(open: boolean, wind: boolean, dt: number, t: number) {
    if (open) this.t = this.t < 0 ? 0 : this.t + dt;
    for (let k = 0, h = min(dt, 0.05) / 3; k < 3; k++) {
      this.v += (-this.jolt * 500 - this.v * 11) * h;
      this.jolt += this.v * h;
    }
    this.root.scale.y = 1 + this.jolt * 0.3;
    for (const { o, h, late, to, eave } of this.L) {
      const k = max(0, this.t - late),
        // like a tree: slowly, then all at once, and it jumps once
        a = min(to, k * k * 4.2 + k * 0.5),
        end = (to / 4.2) ** 0.5,
        e = k > end ? 0.12 * Math.abs(sin((k - end) * 9)) * Math.exp(-(k - end) * 5) : 0;
      h.rotation.z = -(a - e);
      if (eave) eave.scale.x = max(0.04, 1 - (a / to) ** 2);
      // and later it is only grass again
      o.position.y = -4 * max(0, min(1, (this.t - 7) / 3));
      o.visible = this.t < 10;
    }
    const s = this.sails;
    if (!s) return;
    this.a += dt * (this.t >= 0 ? 16 * Math.exp(-this.t * 0.35) : wind ? 3.4 : 1);
    const u = max(0, this.t - 0.1),
      z0 = 7.6;
    s.visible = u < 6;
    // off it goes like a propeller, over the sea
    s.position.set(-10 * u - 5 * u * u, 20.7 + 17 * u - 2.4 * u * u, z0 + 9 * u);
    s.rotation.set(min(0.9, u * 0.9), 0, -this.a, 'XYZ');
    s.scale.setScalar(1.25 * (this.t < 0 ? 1 + 0.004 * sin(t * 9) : 1));
  }
}
