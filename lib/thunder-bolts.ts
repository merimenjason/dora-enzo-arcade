// Lend Me Your Thunder: everything made of lightning, and everything written on the ground: jagged ribbons, rings, numbers.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U } from './thunder-land.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** danger, and nothing else */
export const DANGER = '#ff2fd0';
const { attribute, color, vec2, vec3, mix, smoothstep, abs, length, uv, pow, texture } = TSL as N;
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
interface Arc {
  a: number[];
  b: number[];
  w: number;
  /** how long it fades, and how long it stands before that */ d: number;
  hold: number;
  t: number;
  seg: number;
  amp: number;
  hop: number;
  branch: number;
  /** out of the sky */ bolt: boolean;
  seed: number;
  core: number;
}
const QN = 7000,
  DN = 380,
  GN = 40;
export class Bolts {
  private p = new Float32Array(QN * 12);
  private v = new Float32Array(QN * 12);
  private geo = new THREE.BufferGeometry();
  private pa: THREE.BufferAttribute;
  private va: THREE.BufferAttribute;
  private mesh: THREE.Mesh;
  private n = 0;
  private arcs: Arc[] = [];
  private discs: THREE.InstancedMesh;
  private dA: THREE.InstancedBufferAttribute;
  private dn = 0;
  private digs: THREE.InstancedMesh;
  private gA: THREE.InstancedBufferAttribute;
  private gn = 0;
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private P = new THREE.Vector3();
  private Sc = new THREE.Vector3();
  private A = new THREE.Vector3();
  constructor(
    S: THREE.Scene,
    private cam: THREE.PerspectiveCamera,
  ) {
    const ix = new Uint32Array(QN * 6);
    for (let i = 0; i < QN; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
    this.pa = new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage);
    this.va = new THREE.BufferAttribute(this.v, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.pa);
    this.geo.setAttribute('aV', this.va);
    this.geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }),
      v = attribute('aV', 'vec3'),
      a = abs(v.x),
      bad = color(DANGER);
    // the third number: 1 is lightning with a white heart, 0 a thin line of light, 2 a plain white one, 3 danger
    m.colorNode = mix(mix(mix(U.hot.mul(1.25), vec3(2.3, 2.4, 2), smoothstep(0.42, 0.12, a).mul(v.z)), vec3(1.1), smoothstep(1.5, 2, v.z)), bad.mul(1.15), smoothstep(2.5, 3, v.z));
    m.opacityNode = mix(smoothstep(1, 0.2, a), smoothstep(1, 0.42, a).mul(0.45).mul(U.soft.mul(0.85).oneMinus()).add(smoothstep(0.5, 0.34, a).mul(U.soft.mul(0.4).oneMinus()).mul(0.55)), v.z.min(1)).mul(v.y);
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    // ---- rings and pools of light on the ground
    const flat = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      inst = (g: THREE.BufferGeometry, k: N, n: number, order: number) => {
        const q = new THREE.InstancedMesh(g, k, n);
        q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        q.frustumCulled = false;
        q.count = 0;
        q.renderOrder = order;
        S.add(q);
        return q;
      },
      attr = (g: THREE.BufferGeometry, name: string, n: number) => {
        const q = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        q.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, q);
        return q;
      },
      dm: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
      r = attribute('aR', 'vec4'),
      d = length(uv().sub(0.5)).mul(2),
      thin = r.z;
    // x how strong; y 0 a ring, 1 a soft pool, 2 a full disc; z how thick the ring is; w 1 for the bolt's colour, 0 white, -1 black, 2 danger
    dm.colorNode = mix(mix(mix(vec3(1), U.hot.mul(1.35), r.w.clamp(0, 1)), vec3(0.004), smoothstep(-0.2, -0.9, r.w)), bad, smoothstep(1.4, 1.9, r.w));
    dm.opacityNode = mix(
      mix(smoothstep(thin.oneMinus().sub(0.05), thin.oneMinus(), d).mul(smoothstep(1, 0.96, d)), pow(smoothstep(1, 0, d), 1.6), r.y.clamp(0, 1)),
      smoothstep(1, 0.97, d),
      r.y.sub(1).clamp(0, 1),
    ).mul(r.x);
    this.discs = inst(flat(), dm, DN, 3);
    this.dA = attr(this.discs.geometry, 'aR', DN);
    // ---- numbers
    const cv = document.createElement('canvas');
    cv.width = 1536;
    cv.height = 160;
    const c = cv.getContext('2d')!;
    c.font = '900 138px "Avenir Next","Arial Black","Helvetica Neue",Arial,sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    for (let i = 0; i < 10; i++) {
      c.lineWidth = 34;
      c.strokeStyle = '#000';
      c.strokeText(String(i), 64 + i * 128, 86);
      c.fillStyle = '#fff';
      c.fillText(String(i), 64 + i * 128, 86);
    }
    // a lamp that is still to be lit, and one that burns
    for (let i = 10; i < 12; i++) {
      // flat bars, like those at the top of the screen: round ones under a number looked like a face with glasses
      c.beginPath();
      c.roundRect(64 + i * 128 - 50, 58, 100, 44, 12);
      c.lineWidth = 26;
      c.strokeStyle = '#000';
      c.stroke();
      c.fillStyle = i > 10 ? '#fff' : '#000';
      c.fill();
      if (i < 11) {
        c.lineWidth = 11;
        c.strokeStyle = '#fff';
        c.stroke();
        c.fillStyle = '#fff';
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.NoColorSpace;
    const nm: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }),
      g = attribute('aD', 'vec4'),
      tx = texture(tex, vec2(uv().x.add(g.x).div(12), uv().y));
    nm.colorNode = mix(vec3(0.006), mix(vec3(0.95), U.hot.mul(1.1), g.z), tx.r);
    nm.opacityNode = tx.a.mul(g.y);
    this.digs = inst(new THREE.PlaneGeometry(0.8, 1), nm, GN, 9);
    this.gA = attr(this.digs.geometry, 'aD', GN);
    S.add(this.mesh);
  }
  begin() {
    this.n = this.dn = this.gn = 0;
  }
  /** a flat ribbon that faces the eye. core: 1 lightning, 0 a line, 2 white, 3 danger */
  quad(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w0: number, w1: number, a: number, core: number) {
    if (this.n >= QN) return;
    const e = this.cam.position,
      dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      ex = e.x - ax,
      ey = e.y - ay,
      ez = e.z - az;
    let sx = dy * ez - dz * ey,
      sy = dz * ex - dx * ez,
      sz = dx * ey - dy * ex;
    const l = Math.hypot(sx, sy, sz) || 1;
    sx /= l;
    sy /= l;
    sz /= l;
    const o = this.n * 12,
      p = this.p,
      v = this.v;
    p[o] = ax - sx * w0;
    p[o + 1] = ay - sy * w0;
    p[o + 2] = az - sz * w0;
    p[o + 3] = ax + sx * w0;
    p[o + 4] = ay + sy * w0;
    p[o + 5] = az + sz * w0;
    p[o + 6] = bx - sx * w1;
    p[o + 7] = by - sy * w1;
    p[o + 8] = bz - sz * w1;
    p[o + 9] = bx + sx * w1;
    p[o + 10] = by + sy * w1;
    p[o + 11] = bz + sz * w1;
    for (let i = 0; i < 4; i++) {
      v[o + i * 3] = i % 2 ? 1 : -1;
      v[o + i * 3 + 1] = a;
      v[o + i * 3 + 2] = core;
    }
    this.n++;
  }
  /** the points of a ribbon that is being made, and how wide it is at each */
  private pt = new Float64Array(3 * 96);
  private wd = new Float64Array(96);
  /** a ribbon through n points that faces the eye. Two pieces share the edge between them, so no corner opens and none is seen */
  private strip(n: number, wide: number, al: number, core: number) {
    const { pt: q, wd, p, v } = this,
      e = this.cam.position;
    let lx = 0,
      ly = 0,
      lz = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3,
        f = Math.max(0, i - 1) * 3,
        t = Math.min(n - 1, i + 1) * 3,
        dx = q[t] - q[f],
        dy = q[t + 1] - q[f + 1],
        dz = q[t + 2] - q[f + 2],
        ex = e.x - q[o],
        ey = e.y - q[o + 1],
        ez = e.z - q[o + 2];
      let sx = dy * ez - dz * ey,
        sy = dz * ex - dx * ez,
        sz = dx * ey - dy * ex;
      const l = (wd[i] * wide) / (Math.hypot(sx, sy, sz) || 1);
      sx *= l;
      sy *= l;
      sz *= l;
      if (i && this.n < QN) {
        const k = this.n++ * 12,
          h = o - 3;
        p[k] = q[h] - lx;
        p[k + 1] = q[h + 1] - ly;
        p[k + 2] = q[h + 2] - lz;
        p[k + 3] = q[h] + lx;
        p[k + 4] = q[h + 1] + ly;
        p[k + 5] = q[h + 2] + lz;
        p[k + 6] = q[o] - sx;
        p[k + 7] = q[o + 1] - sy;
        p[k + 8] = q[o + 2] - sz;
        p[k + 9] = q[o] + sx;
        p[k + 10] = q[o + 1] + sy;
        p[k + 11] = q[o + 2] + sz;
        for (let j = 0; j < 4; j++) {
          v[k + j * 3] = j % 2 ? 1 : -1;
          v[k + j * 3 + 1] = al;
          v[k + j * 3 + 2] = core;
        }
      }
      lx = sx;
      ly = sy;
      lz = sz;
    }
  }
  /** a jagged line */
  jag(a: ArrayLike<number>, b: ArrayLike<number>, w: number, al: number, seed: number, segs: number, amp: number, taper = 0, hop = 0, core = 1) {
    const q = this.pt;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs,
        e = !i || i === segs ? 0 : amp;
      q[i * 3] = a[0] + (b[0] - a[0]) * u + hash(seed + i * 3.1) * e;
      q[i * 3 + 1] = a[1] + (b[1] - a[1]) * u + hash(seed + i * 5.7) * e * 0.8 + hop * Math.sin(u * Math.PI);
      q[i * 3 + 2] = a[2] + (b[2] - a[2]) * u + hash(seed + i * 9.3) * e;
      this.wd[i] = w * (1 - taper * u) * (e ? 0.86 + 0.24 * hash(seed + i * 2.3) : 1);
    }
    this.strip(segs + 1, 1, al, core);
  }
  /** THE bolt, out of the sky: some fifty pieces, none as long as the next, that wander in large bends and small ones; as thick as an arm
   *  here and as a finger there; a soft light round it, a white heart, and side branches that fork again and end in nothing */
  private strike(a: number[], b: number[], w: number, al: number, seed: number, arms: number) {
    const N = 52,
      q = this.pt,
      size = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 44,
      // bends that go straight from one knee to the next
      knee = (t: number, f: number, k: number) => {
        const i = Math.floor(t * f),
          r = t * f - i;
        return hash(seed + k + i * 7.7) * (1 - r) + hash(seed + k + (i + 1) * 7.7) * r;
      };
    let sum = 0;
    const at: number[] = [0];
    for (let i = 1; i < N; i++) at.push((sum += 0.3 + Math.pow(Math.abs(hash(seed + i * 4.9)), 1.6) * 1.9));
    const main: number[][] = [];
    for (let i = 0; i < N; i++) {
      const t = at[i] / sum,
        // it starts where it likes, and ends on the point of the rod
        e = Math.min(1, (1 - t) * 6) * size;
      main.push([
        a[0] + (b[0] - a[0]) * t + (knee(t, 5, 0) * 3 + knee(t, 15, 50) * 1.15 + hash(seed + i * 3.3) * 0.3) * e,
        a[1] + (b[1] - a[1]) * t + hash(seed + i * 6.1) * 0.25 * e,
        a[2] + (b[2] - a[2]) * t + (knee(t, 6, 90) * 1.6 + hash(seed + i * 8.3) * 0.25) * e,
      ]);
    }
    const lay = (wide: (i: number) => number) => {
      main.forEach((m, i) => {
        q[i * 3] = m[0];
        q[i * 3 + 1] = m[1];
        q[i * 3 + 2] = m[2];
        this.wd[i] = wide(i);
      });
    };
    lay((i) => w * (0.62 + 0.55 * Math.abs(knee(at[i] / sum, 11, 130)) + 0.2 * Math.abs(hash(seed + i * 1.9))));
    this.strip(N, 3.1, al * 0.2, 0);
    this.strip(N, 1.05, al, 1);
    this.strip(N, 0.36, al, 2);
    const limb = (from: number[], side: number, long: number, wide: number, sd: number, deep: number) => {
      const n = 10,
        k: number[][] = [from];
      let [x, y, z] = from,
        run = 0.75 + 0.5 * hash(sd);
      for (let i = 1; i < n; i++) {
        const l = (long / n) * (0.45 + 1.1 * Math.abs(hash(sd + i * 2.7)));
        run += hash(sd + i * 5.1) * 0.5;
        x += side * Math.cos(run) * l * 0.85;
        y -= Math.abs(Math.sin(run)) * l + l * 0.25;
        z += hash(sd + i * 9.1) * l * 0.4;
        k.push([x, y, z]);
      }
      k.forEach((m, i) => {
        q[i * 3] = m[0];
        q[i * 3 + 1] = m[1];
        q[i * 3 + 2] = m[2];
        this.wd[i] = wide * (1 - i / (n - 1)) * (0.8 + 0.3 * hash(sd + i));
      });
      this.strip(n, 2.6, al * 0.13, 0);
      this.strip(n, 1, al * 0.9, 1);
      if (deep) for (const j of [3, 6]) limb(k[j], j === 3 ? -side : side, long * 0.4, wide * 0.5, sd + j * 13, 0);
    };
    for (let i = 0; i < arms; i++) limb(main[Math.floor(N * (0.08 + (0.8 * (i + 0.5 * Math.abs(hash(seed + i)))) / arms))], i % 2 ? 1 : -1, (6 + 6 * Math.abs(hash(seed + i * 17))) * size, w * 0.34, seed + i * 31, 1);
  }
  /** a smooth hop from one to the next: where the bolt is going to go */
  hop(a: ArrayLike<number>, b: ArrayLike<number>, w: number, al: number, up: number, core = 0, segs = 6) {
    let px = a[0],
      py = a[1],
      pz = a[2];
    for (let i = 1; i <= segs; i++) {
      const u = i / segs,
        x = a[0] + (b[0] - a[0]) * u,
        y = a[1] + (b[1] - a[1]) * u + up * Math.sin(u * Math.PI),
        z = a[2] + (b[2] - a[2]) * u;
      this.quad(px, py, pz, x, y, z, w, w, al, core);
      px = x;
      py = y;
      pz = z;
    }
  }
  /** how much is left, as an arc that stands round a point and faces the eye */
  dial(x: number, y: number, z: number, r: number, left: number, w: number, a: number) {
    const n = 30,
      at = (u: number) => this.A.set(Math.sin(u * 6.2832) * r, Math.cos(u * 6.2832) * r, 0).applyQuaternion(this.cam.quaternion);
    for (let i = 0; i < n * left; i++) {
      const p = at(i / n),
        px = p.x,
        py = p.y,
        pz = p.z,
        q = at(Math.min(left, (i + 1.05) / n));
      this.quad(x + px, y + py, z + pz, x + q.x, y + q.y, z + q.z, w, w, a, 0);
    }
  }
  /** a ring on the ground that draws itself closed: so much of it stands already */
  closing(x: number, z: number, r: number, u: number, w: number, a: number) {
    const n = 40;
    for (let i = 0; i < n * u; i++) {
      const p = (i / n) * 6.2832 - 1.5708,
        q = (Math.min(u, (i + 1.05) / n) * 6.2832) - 1.5708;
      this.quad(x + Math.cos(p) * r, 0.14, z + Math.sin(p) * r, x + Math.cos(q) * r, 0.14, z + Math.sin(q) * r, w, w, a, 2);
    }
  }
  arc(a: number[], b: number[], o: Partial<Arc> = {}) {
    if (this.arcs.length < 260) this.arcs.push({ a, b, w: 0.3, d: 0.3, t: 0, seg: 6, amp: 0.45, hop: 0.3, branch: 0, bolt: false, seed: rnd(1000), hold: 0, core: 1, ...o });
  }
  /** the end of a bolt that found nothing: it splits, looks for a way into the ground, and dies there in threads. `d` is where it was going */
  dies(a: number[], d: [number, number], hold: number, low: number) {
    const l = Math.hypot(d[0], d[1]) || 1,
      way = Math.atan2(d[1] / l, d[0] / l);
    for (let i = 0; i < 4; i++) {
      const w = way + (i - 1.5) * 0.62 + rnd(0.2, -0.2),
        r = 1.5 + rnd(1.3),
        b = [a[0] + Math.cos(w) * r, low, a[2] + Math.sin(w) * r];
      this.arc(a, b, { w: 0.13 - i * 0.012, hold: hold + 0.05 * i, d: 0.3, seg: 5, amp: 0.5, hop: 0.35 });
      for (const s of [-1, 1]) {
        const v = w + s * (0.35 + rnd(0.4)),
          q = 0.8 + rnd(1.1);
        this.arc(b, [b[0] + Math.cos(v) * q, low, b[2] + Math.sin(v) * q], { w: 0.055, hold: hold + 0.05 * i, d: 0.36, seg: 4, amp: 0.45, hop: 0 });
      }
    }
  }
  /** kind: 0 ring, 1 pool of light, 2 full disc. hot: 1 the bolt's colour, 0 white, -1 black */
  disc(x: number, z: number, r: number, a: number, kind = 0, hot = 1, thick = 0.2, y = 0.05) {
    if (this.dn >= DN) return;
    this.M.compose(this.P.set(x, y + (this.dn % 50) * 0.0005, z), this.Q.identity(), this.Sc.set(r, 1, r));
    this.discs.setMatrixAt(this.dn, this.M);
    (this.dA.array as Float32Array).set([a, kind, thick, hot], this.dn * 4);
    this.dn++;
  }
  /** a number, or lamps: o is one still to be lit, x one that burns. dx and dy: so far to the right and up, as the eye sees it */
  num(v: number | string, x: number, y: number, z: number, s: number, hot: number, a = 1, dx = 0, dy = 0) {
    const t = String(v),
      w = 0.62;
    for (let i = 0; i < t.length && this.gn < GN; i++) {
      this.A.set((i - (t.length - 1) / 2) * w * s + dx, dy, 0).applyQuaternion(this.cam.quaternion);
      this.M.compose(this.P.set(x, y, z).add(this.A), this.cam.quaternion, this.Sc.setScalar(s));
      this.digs.setMatrixAt(this.gn, this.M);
      (this.gA.array as Float32Array).set([t[i] === 'o' ? 10 : t[i] === 'x' ? 11 : +t[i], a, t[i] === 'o' ? 0 : hot, 0], this.gn * 4);
      this.gn++;
    }
  }
  /** what is still in the air, and then all of it to the picture. slow: how fast the world runs just now */
  end(dt: number, now: number, slow: number) {
    let k = 0;
    for (const a of this.arcs) {
      if (a.hold > 0) a.hold -= dt * slow;
      else a.t += dt;
      if (a.t >= a.d) continue;
      const u = 1 - a.t / a.d,
        sd = a.seed + (a.hold > 0 ? Math.floor(now * 18) * 1.7 : 0);
      if (a.bolt) {
        this.strike(a.a, a.b, a.w * (0.35 + 0.65 * u), Math.min(1, u * 1.6), sd, a.branch);
        this.arcs[k++] = a;
        continue;
      }
      this.jag(a.a, a.b, a.w * (0.35 + 0.65 * u), Math.min(1, u * 1.6), sd, a.seg, a.amp, 0, a.hop, a.core);
      if (a.branch && u > 0.35)
        for (let i = 0; i < a.branch; i++) {
          const q = 0.15 + (0.75 * (i + 0.5)) / a.branch,
            s = [0, 1, 2].map((j) => a.a[j] + (a.b[j] - a.a[j]) * q);
          this.jag(s, [s[0] + hash(sd + i * 4) * 9, s[1] - 6 - Math.abs(hash(sd + i)) * 6, s[2] + hash(sd + i * 2) * 3], a.w * 0.4 * u, 0.8 * u, sd + i * 31, 6, 0.9, 0.9);
        }
      this.arcs[k++] = a;
    }
    this.arcs.length = k;
    this.geo.setDrawRange(0, this.n * 6);
    // only what is used goes to the card: there is room for much more than most frames need
    for (const q of [this.pa, this.va]) {
      q.clearUpdateRanges();
      q.addUpdateRange(0, Math.max(1, this.n) * 12);
    }
    this.pa.needsUpdate = this.va.needsUpdate = true;
    this.mesh.visible = this.n > 0;
    this.discs.count = this.dn;
    this.discs.visible = this.dn > 0;
    this.discs.instanceMatrix.needsUpdate = this.dA.needsUpdate = true;
    this.digs.count = this.gn;
    this.digs.visible = this.gn > 0;
    this.digs.instanceMatrix.needsUpdate = this.gA.needsUpdate = true;
  }
  clear() {
    this.arcs = [];
  }
}
