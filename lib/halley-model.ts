// Halley's Backhand: sculpted bodies. A model is one skin with bones in it and one picture; a doll is somebody made from it. A pose
// says how far each joint is turned about the figure's own axes (x to his left, y up, z to the front), whatever way the bone lies.
// Limbs reach for a place, and stretch a little if it is too far; feet that stand stay where they stand.
import * as T from 'three/webgpu';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a));
/** every skeleton has as many bones as the largest: then all bodies share one shader */
const BONES = 32;
interface Head {
  name: string;
  n: number;
  lo: number[];
  hi: number[];
  /** name, parent, and how it lies at rest: three rows of four */ bones: [
    string,
    number,
    ...number[],
  ][];
  /** where the eyeballs show: x, y, half as wide, half as high */ eyes: number[][];
  parts: Record<string, [number, number, number, number]>;
}
export interface Model {
  name: string;
  geo: T.BufferGeometry;
  bones: { name: string; up: number; at: T.Vector3; way: T.Quaternion }[];
  eyes: number[][];
  skin: T.Texture | null;
}
/** the file as pack.mjs wrote it */
export async function unpack(b: ArrayBuffer): Promise<Model> {
  await MeshoptDecoder.ready;
  const v = new DataView(b),
    l = v.getUint32(4, true),
    h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, l))) as Head,
    list = (k: string) => {
      const [at, len, count, stride] = h.parts[k],
        out = new Uint8Array(count * stride),
        src = new Uint8Array(b, 8 + l + at, len);
      if (k === 'index')
        MeshoptDecoder.decodeIndexBuffer(out, count, stride, src);
      else MeshoptDecoder.decodeVertexBuffer(out, count, stride, src);
      return out.buffer;
    },
    q = new Uint16Array(list('at')),
    at = new Float32Array(h.n * 3),
    g = new T.BufferGeometry();
  for (let i = 0; i < h.n; i++)
    for (let k = 0; k < 3; k++)
      at[i * 3 + k] = h.lo[k] + (q[i * 4 + k] / 65535) * (h.hi[k] - h.lo[k]);
  const n = new Int8Array(list('normal')),
    nn = new Float32Array(h.n * 3);
  for (let i = 0; i < h.n; i++)
    for (let k = 0; k < 3; k++) nn[i * 3 + k] = n[i * 4 + k] / 127;
  g.setAttribute('position', new T.BufferAttribute(at, 3));
  g.setAttribute('normal', new T.BufferAttribute(nn, 3));
  g.setAttribute(
    'uv',
    new T.BufferAttribute(new Uint16Array(list('uv')), 2, true),
  );
  g.setAttribute(
    'skinIndex',
    new T.BufferAttribute(new Uint8Array(list('joint')), 4),
  );
  g.setAttribute(
    'skinWeight',
    new T.BufferAttribute(new Uint8Array(list('weight')), 4, true),
  );
  g.setIndex(new T.BufferAttribute(new Uint32Array(list('index')), 1));
  const m = new T.Matrix4(),
    s = new T.Vector3();
  return {
    name: h.name,
    geo: g,
    eyes: h.eyes,
    skin: null,
    bones: h.bones.map(([name, up, ...r]) => {
      const p = new T.Vector3(),
        w = new T.Quaternion();
      // prettier-ignore
      m.set(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], 0, 0, 0, 1);
      m.decompose(p, w, s);
      return { name, up, at: p, way: w };
    }),
  };
}
const got = new Map<string, Model>(),
  asked = new Map<string, Promise<Model>>(),
  meshes = new Map<string, Promise<Model>>(),
  /** the same body in other colours */
  SAME: Record<string, string> = { gulp2: 'gulp', twin2: 'twin' },
  /** whose files each rival needs, where they are not simply called after him */
  NEEDS: Record<string, string[]> = {
    twins: ['twin', 'twin2'],
    tide: ['lowtide'],
  };
/** everything one rival is made of */
export const fetchRival = (id: string) =>
  Promise.all((NEEDS[id] ?? [id]).map(fetchModel));
export const ready = (id: string) =>
  (NEEDS[id] ?? [id]).every((n) => got.has(n));
const file = (f: string) =>
    fetch(`/art/halley/${f}`).then((r) => {
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return r;
    }),
  mesh = (n: string) => {
    let p = meshes.get(n);
    if (!p) {
      p = file(`${n}.bin`)
        .then((r) => r.arrayBuffer())
        .then(unpack);
      p.catch(() => meshes.delete(n));
      meshes.set(n, p);
    }
    return p;
  };
/** fetched once; whoever asks again gets the same */
export function fetchModel(name: string): Promise<Model> {
  let p = asked.get(name);
  if (!p) {
    p = Promise.all([
      mesh(SAME[name] ?? name),
      // these two have no picture
      name === 'plume' || name === 'crowd'
        ? null
        : file(`${name}.webp`)
            .then((r) => r.blob())
            .then((b) =>
              createImageBitmap(b, {
                premultiplyAlpha: 'none',
                colorSpaceConversion: 'none',
              }),
            ),
    ]).then(([q, i]) => {
      const m = { ...q, name };
      if (i) {
        const t = new T.Texture(i);
        t.flipY = false;
        t.premultiplyAlpha = false;
        // turned into light by the coat: smaller copies in sRGB would need a step that blocks the page while it is built
        t.colorSpace = T.NoColorSpace;
        t.anisotropy = 4;
        t.needsUpdate = true;
        m.skin = t;
      }
      got.set(name, m);
      return m;
    });
    // a line that was cut may be tried again
    p.catch(() => asked.delete(name));
    asked.set(name, p);
  }
  return p;
}
export const model = (name: string) => got.get(name);

const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  D = new T.Vector3(),
  Q = new T.Quaternion(),
  E = new T.Euler();
interface Joint {
  name: string;
  bone: T.Bone;
  up: Joint | null;
  /** at rest, in the figure's space */ at0: T.Vector3;
  way0: T.Quaternion;
  back0: T.Quaternion;
  /** at rest, against its parent */ p0: T.Vector3;
  q0: T.Quaternion;
  /** what the pose asks for, about the figure's axes */ q: T.Quaternion;
  v: T.Vector3;
  s: T.Vector3;
  /** where it is now, in the figure's space */ at: T.Vector3;
  way: T.Quaternion;
}
export class Doll {
  /** the figure's space: 1.8 across, feet at `foot` */
  readonly frame = new T.Group();
  readonly mesh: T.SkinnedMesh;
  readonly j: Record<string, Joint> = {};
  private list: Joint[] = [];
  /** the lowest corner of the figure at rest */ readonly foot: number;
  constructor(
    readonly m: Model,
    mat: T.Material,
  ) {
    const bones: T.Bone[] = [],
      inv: T.Matrix4[] = [];
    this.mesh = new T.SkinnedMesh(m.geo, mat);
    for (const q of m.bones) {
      const bone = new T.Bone(),
        up = q.up < 0 ? null : this.list[q.up],
        back = q.way.clone().invert(),
        J: Joint = {
          name: q.name,
          bone,
          up,
          at0: q.at,
          way0: q.way,
          back0: back,
          p0: q.at.clone(),
          q0: q.way.clone(),
          q: new T.Quaternion(),
          v: new T.Vector3(),
          s: new T.Vector3(1, 1, 1),
          at: q.at.clone(),
          way: q.way.clone(),
        };
      if (up) {
        J.p0.sub(up.at0).applyQuaternion(up.back0);
        J.q0.premultiply(up.back0);
      }
      bone.name = q.name;
      (up ? up.bone : this.mesh).add(bone);
      bone.position.copy(J.p0);
      bone.quaternion.copy(J.q0);
      bones.push(bone);
      inv.push(
        new T.Matrix4().compose(q.at, q.way, new T.Vector3(1, 1, 1)).invert(),
      );
      this.list.push(J);
      this.j[q.name] = J;
    }
    while (bones.length < BONES) {
      bones.push(bones[0]);
      inv.push(inv[0]);
    }
    this.mesh.bind(new T.Skeleton(bones, inv), new T.Matrix4());
    this.mesh.castShadow = true;
    // it goes where its bones go: the box of the standing figure says nothing
    this.mesh.frustumCulled = false;
    this.frame.add(this.mesh);
    m.geo.computeBoundingBox();
    this.foot = m.geo.boundingBox!.min.y;
  }
  /** something to put on: whatever is added goes with that joint, and is placed in the space of the figure at rest */
  hang(n: string) {
    const J = this.j[n],
      g = new T.Group();
    g.quaternion.copy(J.back0);
    g.position.copy(J.at0).negate().applyQuaternion(J.back0);
    J.bone.add(g);
    return g;
  }
  /** everything back to rest, before a pose is laid on */
  rest() {
    for (const J of this.list) {
      J.q.identity();
      J.v.set(0, 0, 0);
      J.s.set(1, 1, 1);
    }
    return this;
  }
  /** turned about the figure's axes, on top of what it has already */
  turn(n: string, x: number, y = 0, z = 0) {
    const J = this.j[n];
    if (J) J.q.premultiply(Q.setFromEuler(E.set(x, y, z, 'YXZ')));
    return this;
  }
  move(n: string, x: number, y: number, z: number) {
    const J = this.j[n];
    if (J) J.v.add(A.set(x, y, z));
    return this;
  }
  /** larger: across, along the bone, and the third way */
  size(n: string, x: number, y = x, z = x) {
    this.j[n]?.s.set(x, y, z);
    return this;
  }
  /** the pose is given to the bones, and every joint knows where it is */
  apply() {
    for (const J of this.list) this.lay(J);
    return this;
  }
  private lay(J: Joint) {
    const b = J.bone;
    b.quaternion
      .copy(J.way0)
      .premultiply(J.q)
      .premultiply(J.back0)
      .premultiply(J.q0);
    // q0 · R⁻¹ · Q · R
    b.position.copy(J.v);
    if (J.up) b.position.applyQuaternion(J.up.back0);
    b.position.add(J.p0);
    b.scale.copy(J.s);
    this.know(J);
  }
  private know(J: Joint) {
    const b = J.bone;
    if (J.up) {
      J.at.copy(b.position).applyQuaternion(J.up.way).add(J.up.at);
      J.way.copy(J.up.way).multiply(b.quaternion);
    } else {
      J.at.copy(b.position);
      J.way.copy(b.quaternion);
    }
  }
  /** a joint swung so that the next one lies that way; its twist stays as it was */
  private aim(J: Joint, next: Joint, to: T.Vector3, long: number) {
    C.copy(next.p0).applyQuaternion(J.way);
    const l = C.length() || 1;
    D.copy(to).sub(J.at);
    Q.setFromUnitVectors(C.divideScalar(l), D.normalize());
    J.way.premultiply(Q);
    J.bone.quaternion.copy(J.way);
    if (J.up) J.bone.quaternion.premultiply(Q.copy(J.up.way).invert());
    next.bone.position.copy(next.p0).multiplyScalar(long);
    next.at.copy(next.bone.position).applyQuaternion(J.way).add(J.at);
  }
  /** a limb of two or three joints: its end to a place in the figure's space. `bend`: the way the elbow or the knee goes. Gives back how
   *  far short it falls */
  limb(
    names: readonly string[],
    to: T.Vector3,
    bend: T.Vector3,
    most = 1.35,
    /** how the end lies, about the figure's axes; else it goes with the limb */ end?: T.Quaternion,
  ) {
    const [a, b, c] = names.map((n) => this.j[n]),
      last = c ?? b;
    A.copy(to).sub(a.at);
    const d = A.length() || 0.001,
      l1 = b.p0.length(),
      l2 = c ? c.p0.length() : 0,
      s = clamp(d / ((l1 + l2) * (c ? 0.985 : 1)), c ? 1 : 0.6, most),
      far = Math.min(d, (l1 + l2) * s * 0.999);
    A.divideScalar(d);
    const goal = B.copy(a.at).addScaledVector(A, far);
    if (c) {
      const x = (far * far + (l1 * s) ** 2 - (l2 * s) ** 2) / (2 * far),
        h = Math.sqrt(Math.max(0, (l1 * s) ** 2 - x * x)),
        g = goal.clone(),
        e = bend.clone().addScaledVector(A, -bend.dot(A));
      if (e.lengthSq() < 1e-6) e.set(0, 0, -1);
      e.normalize().multiplyScalar(h).addScaledVector(A, x).add(a.at);
      this.aim(a, b, e, s);
      this.sit(b);
      this.aim(b, c, g, s);
    } else this.aim(a, b, goal.clone(), s);
    if (end) {
      last.way.copy(last.way0).premultiply(end);
      last.bone.quaternion
        .copy(last.way)
        .premultiply(Q.copy(last.up!.way).invert());
    } else this.sit(last);
    this.after(last);
    return d - far;
  }
  /** it lies against its parent as the pose had it */
  private sit(J: Joint) {
    J.way.copy(J.up!.way).multiply(J.bone.quaternion);
  }
  /** whatever hangs on it follows */
  private after(J: Joint) {
    for (const q of this.list)
      if (q.up === J) {
        this.know(q);
        this.after(q);
      }
  }
}

/** feet that stand where they were put. Running, each comes down ahead and stays there until the body has gone over it; standing, it only
 *  steps when it has been left behind */
export interface Foot {
  x: number;
  z: number;
  /** above the floor */ y: number;
  /** 0 on the floor, else how far through the step */ u: number;
  on: boolean;
  fx: number;
  fz: number;
  tx: number;
  tz: number;
  /** comes down with a little weight */ land: number;
}
export class Feet {
  readonly l: Foot[];
  /** 0 to 1: once round is both feet */ phase = 0;
  /** 0 to 1: how much of a run it is */ run = 0;
  private px = 0;
  private pz = 0;
  private dx = 0;
  private dz = 1;
  constructor(
    /** where each stands when he stands: to his left, to the front */ public home: [
      number,
      number,
    ][],
    /** once round, in units of the court */ private far: number,
    /** the share of it that a foot is down */ private down: number,
    private lift: number,
    /** both at once */ private hop = false,
    /** more than two: when each comes down */ private beat?: number[],
  ) {
    this.l = home.map(() => ({
      x: 0,
      z: 0,
      y: 0,
      u: 0,
      on: false,
      fx: 0,
      fz: 0,
      tx: 0,
      tz: 0,
      land: 0,
    }));
  }
  private stand(i: number, x: number, z: number, yaw: number, wide = 1) {
    const [a, b] = this.home[i],
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    return [x + a * wide * c + b * s, z - a * wide * s + b * c];
  }
  /** the height of the body over a run: low over a standing foot, high between two */
  get bob() {
    const m = this.down / 2,
      n = this.hop ? 1 : 2;
    return (
      this.run * (0.5 - 0.5 * Math.cos((this.phase - m) * n * Math.PI * 2))
    );
  }
  update(
    dt: number,
    x: number,
    z: number,
    yaw: number,
    /** off the ground: they hang, and come down where he does */ air: boolean,
    /** set wider apart, or one before the other */ wide = 1,
    fore = 0,
  ) {
    const mx = x - this.px,
      mz = z - this.pz,
      d = Math.hypot(mx, mz),
      jump = d > 1.6,
      v = dt > 0 ? d / dt : 0;
    this.px = x;
    this.pz = z;
    this.run +=
      (clamp((v - 0.7) / 2.4, 0, 1) - this.run) * (1 - Math.exp(-16 * dt));
    const go = v > 0.9 && !jump;
    if (go) {
      this.dx += (mx / d - this.dx) * 0.4;
      this.dz += (mz / d - this.dz) * 0.4;
      this.phase = (this.phase + d / this.far) % 1;
    }
    const n = this.l.length;
    this.l.forEach((f, i) => {
      const [hx, hz] = this.stand(i, x, z, yaw, wide);
      const side = (i % 2 ? 1 : -1) * fore,
        sx = hx + Math.sin(yaw) * side,
        sz = hz + Math.cos(yaw) * side;
      f.land = Math.max(0, f.land - dt * 6);
      if (air || jump) {
        f.x = sx;
        f.z = sz;
        f.y = 0;
        f.on = false;
        f.u = 0;
        return;
      }
      if (go) {
        const p =
          (this.phase + (this.beat?.[i] ?? (this.hop ? i * 0.03 : i / n))) % 1;
        if (p < this.down) {
          if (!f.on) f.land = 1;
          f.on = true;
          f.y = 0;
          f.u = 0;
          return;
        }
        const u = (p - this.down) / (1 - this.down);
        if (f.on || !f.u) {
          f.fx = f.x;
          f.fz = f.z;
        }
        f.on = false;
        f.u = Math.max(u, 0.001);
        // where the body will be when it comes down, and half a stand further
        const left = (1 - u) * (1 - this.down) * this.far,
          to = left + (this.down * this.far) / 2;
        f.tx = hx + this.dx * to;
        f.tz = hz + this.dz * to;
        const e = u * u * (3 - 2 * u);
        f.x = f.fx + (f.tx - f.fx) * e;
        f.z = f.fz + (f.tz - f.fz) * e;
        f.y = this.lift * Math.sin(Math.PI * Math.pow(u, 0.8));
        return;
      }
      // standing: one foot at a time goes to where it belongs
      if (f.on) {
        f.y = 0;
        const off = Math.hypot(sx - f.x, sz - f.z),
          free =
            this.hop ||
            this.l.every(
              (q, k) =>
                q === f || q.on || (this.beat && this.beat[k] === this.beat[i]),
            );
        if (off > 0.16 && free) {
          f.on = false;
          f.u = 0.001;
          f.fx = f.x;
          f.fz = f.z;
        } else return;
      }
      if (!f.u) {
        f.on = true;
        f.x = sx;
        f.z = sz;
        return;
      }
      f.u = Math.min(1, f.u + dt / 0.17);
      const e = f.u * f.u * (3 - 2 * f.u);
      f.x = f.fx + (sx - f.fx) * e;
      f.z = f.fz + (sz - f.fz) * e;
      f.y = this.lift * 0.45 * Math.sin(Math.PI * f.u);
      if (f.u >= 1) {
        f.on = true;
        f.u = 0;
        f.y = 0;
        f.land = 0.7;
      }
    });
  }
}
/** values that swing after what they are told, each under its own name: ears, bellies, tails, weight going up a spine */
export class Swing {
  private m = new Map<string, [number, number]>();
  to(k: string, v: number, w: number, z: number, dt: number) {
    let q = this.m.get(k);
    if (!q) this.m.set(k, (q = [v, 0]));
    const n = Math.max(1, Math.ceil(dt / 0.008)),
      d = dt / n;
    for (let i = 0; i < n; i++) {
      q[1] += ((v - q[0]) * w * w - 2 * z * w * q[1]) * d;
      q[0] += q[1] * d;
    }
    return q[0];
  }
  push(k: string, v: number) {
    const q = this.m.get(k);
    if (q) q[1] += v;
  }
  clear() {
    this.m.clear();
  }
}
