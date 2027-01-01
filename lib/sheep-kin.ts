// Definitely Not Sheep: three thousand of them in one draw call. Rolled up each is a tuft of dark fur and nothing else; stretched out it is
// itself. The one who stands before the others has joints, for one looks it in the face.
import * as T from 'three/webgpu';
import { attribute, cos, cross, float, max, mix, normalGeometry, positionGeometry, sin, smoothstep, step, transformNormalToView, varying, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { skin } from './sheep-actors.js';
import { Doll, add, both, mix as blend, type Pose } from './sheep-doll.js';
import { at, ball, cyl, part } from './sheep-figures.js';
import type { High, Mob } from './sheep-high.js';
import { CALLS, HUSH, SITS } from './sheep-high.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { sin: Sn, cos: Cs, sqrt, min, max: Mx, PI, exp } = Math;
/** those of the last place, and nobody asks for them before */
export type Kin = { far: T.Object3D; near: T.Object3D; one: T.Object3D };
let got: Promise<Kin> | null = null;
export function fetchKin(): Promise<Kin> {
  if (!got) {
    const L = new GLTFLoader();
    got = Promise.all(['far', 'near', 'one'].map((n) => L.loadAsync(`/sheep/high-${n}.glb`))).then(([a, b, c]) => ({ far: a.scene, near: b.scene, one: c.scene }));
    got.catch(() => {
      got = null;
    });
  }
  return got;
}
/** so much larger than it was made */
const SIZE = 1.62;
/** turned to look along +x; ear = how much of an ear each corner is, leg = which leg and how much of one */
function turned(from: T.Object3D): T.BufferGeometry {
  let m: T.Mesh | null = null;
  from.traverse((x) => {
    if ((x as T.Mesh).isMesh) m = x as T.Mesh;
  });
  const g0 = (m as unknown as T.Mesh).geometry,
    g = g0.index ? g0.toNonIndexed() : g0.clone(),
    p = g.attributes.position,
    q = g.attributes.normal,
    c = g.attributes.color,
    n = p.count,
    C = new Float32Array(n * 3),
    K = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      nx = q.getX(i);
    C.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
    // the ears stand out wide of the head; the feet are below the belly, left and right
    const ear = min(1, Mx(0, (Math.abs(x) - 0.14) / 0.1)) * min(1, Mx(0, (y - 0.62) / 0.06)),
      foot = y < 0.16 ? 1 - y / 0.16 : 0;
    K.set([ear, foot, x > 0 ? 1 : -1], i * 3);
    p.setXYZ(i, z * SIZE, y * SIZE, -x * SIZE);
    q.setXYZ(i, q.getZ(i), q.getY(i), -nx);
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', p);
  o.setAttribute('normal', q);
  o.setAttribute('color', new T.BufferAttribute(C, 3));
  o.setAttribute('kin', new T.BufferAttribute(K, 3));
  return o;
}
const TURN = (v: N, q: N): N => {
  const t: N = cross(q.xyz, v).mul(2);
  return v.add(t.mul(q.w)).add(cross(q.xyz, t));
};
export class Many {
  readonly mesh: T.Mesh;
  n = 0;
  private A: T.InstancedBufferAttribute[] = [];
  private P: Float32Array;
  private Q: Float32Array;
  private R: Float32Array;
  private geo = new T.InstancedBufferGeometry();
  constructor(
    from: T.Object3D,
    readonly cap: number,
  ) {
    const base = turned(from),
      g = this.geo;
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const put = (name: string) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
      this.A.push(a);
      return a.array as Float32Array;
    };
    this.P = put('iP');
    this.Q = put('iQ');
    this.R = put('iR');
    g.instanceCount = 0;
    const m = new T.MeshStandardNodeMaterial({ roughness: 0.95 }),
      P: N = attribute('iP', 'vec4'),
      Q: N = attribute('iQ', 'vec4'),
      R: N = attribute('iR', 'vec4'),
      k: N = attribute('kin', 'vec3'),
      p: N = positionGeometry,
      fur: N = R.z,
      // rolled up: no ears, no feet, broad below and with a point above
      head = vec3(0.05 * SIZE, 0.72 * SIZE, 0),
      p0: N = mix(p, head as N, k.x.mul(fur).mul(0.96)),
      up: N = max(p0.y.div(SIZE), 0),
      tuft: N = vec3(p0.x.mul(float(1.95).sub(up.mul(1.05))).sub(up.mul(up).mul(0.75)), p0.y.mul(1.12), p0.z.mul(float(1.95).sub(up.mul(1.05)))),
      // and as itself it runs on two legs, leaning forward, with its ears flying
      s: N = sin(R.x.add(k.z.mul(1.57))).mul(R.y),
      lift: N = max(0, cos(R.x.add(k.z.mul(1.57)))).mul(R.y),
      run: N = vec3(
        p0.x.add(k.y.mul(s).mul(0.5)).add(p0.y.mul(R.y).mul(0.2)).sub(k.x.mul(R.y).mul(0.24)),
        p0.y.add(k.y.mul(lift).mul(0.42)).add(sin(R.x.mul(2)).abs().mul(R.y).mul(0.12)),
        p0.z.add(sin(R.x).mul(R.y).mul(p0.y).mul(0.07)),
      );
    m.positionNode = TURN(mix(run, tuft, fur), Q)
      .mul(P.w)
      .add(P.xyz);
    m.normalNode = (transformNormalToView(varying(TURN(normalGeometry, Q))) as N).normalize();
    const tip: N = varying(smoothstep(0.3, 1.05, up)),
      f: N = varying(fur),
      pale: N = varying(R.w),
      dark: N = mix(vec3(0.021, 0.028, 0.055), vec3(0.085, 0.105, 0.175), tip),
      light: N = mix(vec3(0.19, 0.17, 0.17), vec3(0.5, 0.46, 0.43), tip),
      own: N = vertexColor().rgb,
      // (all together on one beast their own colours sink into one dull blue: there they are warm and light)
      col: N = mix(mix(own, own.mul(1.25).add(vec3(0.2, 0.135, 0.1)), pale), mix(dark, light, step(0.5, pale)), f);
    m.colorNode = col;
    m.emissiveNode = col.mul(mix(0.16, 0.1, f));
    this.mesh = new T.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  begin() {
    this.n = 0;
  }
  add(m: Mob, i: number, u: number, pale: number) {
    const k = this.n;
    if (k >= this.cap) return;
    this.n++;
    const o = k * 4,
      { P, Q, R } = this,
      s = m.size[i];
    P[o] = m.px[i] + (m.x[i] - m.px[i]) * u;
    P[o + 1] = m.py[i] + (m.y[i] - m.py[i]) * u;
    P[o + 2] = m.pz[i] + (m.z[i] - m.pz[i]) * u;
    P[o + 3] = s;
    let ux = m.ux[i],
      uz = m.uz[i],
      l = ux * ux + uz * uz;
    if (l > 0.98) {
      l = sqrt(0.98 / l);
      ux *= l;
      uz *= l;
      l = 0.98;
    }
    const uy = sqrt(1 - l),
      e = 1 / sqrt((1 + uy) * 2),
      ax = uz * e,
      az = -ux * e,
      aw = (1 + uy) * e,
      yaw = m.yaw[i],
      by = -Sn(yaw / 2),
      bw = Cs(yaw / 2),
      cx = ax * bw - az * by,
      cy = aw * by,
      cz = az * bw + ax * by,
      cw = aw * bw,
      sr = Sn(m.roll[i] / 2),
      cr = Cs(m.roll[i] / 2);
    Q[o] = cx * cr + cy * sr;
    Q[o + 1] = cy * cr - cx * sr;
    Q[o + 2] = cz * cr + cw * sr;
    Q[o + 3] = cw * cr - cz * sr;
    R[o] = m.ph[i];
    R[o + 1] = m.go[i];
    R[o + 2] = m.fur[i];
    R[o + 3] = pale;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of this.A) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
}
/** What they wore before their faces: somebody has made a wolf out of a pot, with much love. Two pointed ears, painted eyes under a
 *  painted frown, a snout with teeth of paper, and the string that holds it on. It looks along +x and sits on a head at 0 */
export const mask = () =>
  mergeGeometries([
    part(ball(1), '#46506a', at(0, 0.02, 0, 0.32, 0.42, 0.48)),
    // cheeks
    part(ball(1), '#c9b9a6', at(0.09, -0.13, 0, 0.29, 0.26, 0.44)),
    // upper jaw, lower jaw, nose
    part(cyl(0.11, 0.21, 0.56, 8), '#8f98ad', at(0.46, 0.0, 0, 1, 1, 1.15, 0, 0, -1.6)),
    part(cyl(0.07, 0.15, 0.42, 7), '#c9b9a6', at(0.4, -0.23, 0, 1, 1, 1.15, 0, 0, -1.78)),
    part(ball(1), '#17181d', at(0.76, 0.03, 0, 0.1, 0.09, 0.13)),
    ...[-1, 1].flatMap((s) => [
      part(new T.ConeGeometry(0.2, 0.56, 4), '#323b56', at(-0.06, 0.55, s * 0.31, 0.62, 1, 1, 0, 0, 0.1)),
      part(new T.ConeGeometry(0.12, 0.38, 4), '#d79a9a', at(0.03, 0.51, s * 0.31, 0.5, 1, 1, 0, 0, 0.1)),
      part(ball(1), '#ffc21c', at(0.255, 0.16, s * 0.19, 0.06, 0.12, 0.115)),
      part(ball(0), '#17181d', at(0.305, 0.15, s * 0.175, 0.03, 0.085, 0.04)),
      part(new T.BoxGeometry(0.07, 0.055, 0.27), '#1d2233', at(0.29, 0.29, s * 0.19, 1, 1, 1, s * -0.42, 0, 0)),
      ...[0, 1, 2, 3].map((i) => part(new T.ConeGeometry(0.035, 0.12, 4), '#fffaf0', at(0.36 + i * 0.1, -0.14, s * (0.19 - i * 0.026), 1, 1, 1, PI, 0, 0))),
    ]),
    // the string, round the back of the head
    part(new T.TorusGeometry(0.47, 0.022, 4, 14, PI).rotateX(PI / 2).rotateY(PI / 2), '#e8dcc0', at(-0.02, 0.06, 0, 1.05, 1, 1)),
  ])!;
const HOLDS = both({ spine: [10, 0, 0], head: [8, 0, 0], upperL: [-40, 0, -26], foreL: [-62, -34, 0], ear1L: [24, 0, 18], ear2L: [18, 0, 0] }),
  SAYS = both({ spine: [-6, 0, 0], head: [-6, 0, 0], upperL: [-20, 0, 10], foreL: [-50, -10, 0], ear1L: [-14, 0, -8] }),
  GLAD = both({ spine: [-8, 0, 0], head: [-14, 0, 0], upperL: [-10, 0, 104], foreL: [0, 0, 16], ear1L: [-8, 0, -10] });
/** first its mask falls, then it is quiet for so long, then it says it */
const LATE = 0.35;
/** The first of them */
export class First {
  readonly root = new T.Group();
  private d: Doll;
  private m: T.Mesh;
  private k = { hold: 1, say: 0, glad: 0, sit: 0 };
  constructor(from: T.Object3D, vc: T.Material) {
    this.d = new Doll(from, skin(0.12));
    this.root.add(this.d.root);
    this.m = new T.Mesh(mask(), vc);
    this.m.castShadow = true;
    this.m.frustumCulled = false;
    this.root.add(this.m);
  }
  draw(h: High, u: number, dt: number, t: number) {
    const i = h.first,
      { mob: m, k } = { mob: h.mob, k: this.k },
      on = h.stage >= HUSH && h.stage <= CALLS + 1;
    this.root.visible = on;
    if (!on) return;
    const to = (v: number, w: number, r: number) => v + (w - v) * (1 - exp(-dt * r)),
      said = h.woof > LATE && h.woof < LATE + 0.75 ? 1 : 0,
      run = m.go[i],
      near = h.stage >= CALLS && h.t > 1.2;
    k.hold = to(k.hold, said || near ? 0 : 1, 9);
    k.say = to(k.say, said, 16);
    k.glad = to(k.glad, near && run < 0.2 && h.t < 7 ? 1 : 0, 8);
    k.sit = to(k.sit, h.stage === SITS ? 0.4 : 0, 4);
    const c = Sn(m.ph[i]),
      shake = k.hold * (h.stage === SITS ? 0.6 : 1),
      p: Pose = { thighL: [-50 * c * run, 0, 0], thighR: [50 * c * run, 0, 0], upperL: [50 * c * run, 0, -8], upperR: [-50 * c * run, 0, 8], spine: [12 * run, 0, 0], tail1: [0, Sn(t * 3) * 20, 0], tail2: [0, Sn(t * 3 - 1) * 24, 0] };
    let q = blend(p, HOLDS, k.hold * (1 - run));
    q = blend(q, SAYS, k.say);
    q = blend(q, GLAD, k.glad);
    add(q, { spine: [0, Sn(t * 46) * 1.6 * shake, 0], head: [0, Sn(t * 43 + 1) * 2.2 * shake + Sn(t * 0.9) * 8, 0], ear1L: [Sn(t * 39) * 3 * shake, 0, 0], ear1R: [Sn(t * 41) * 3 * shake, 0, 0] });
    if (k.glad > 0.02) add(q, { upperL: [0, 0, Sn(t * 16) * 18], upperR: [0, 0, -Sn(t * 16 + 1) * 18] }, k.glad);
    this.d.set(q);
    const s = SIZE * m.size[i] * (h.stage < CALLS ? 1.3 : 1.3 - 0.24 * min(1, h.t)),
      x = m.px[i] + (m.x[i] - m.px[i]) * u,
      z = m.pz[i] + (m.z[i] - m.pz[i]) * u,
      y = m.py[i] + (m.y[i] - m.py[i]) * u;
    this.root.position.set(x, y + 0.16 * k.say * Sn(min(1, Mx(0, h.woof - LATE) / 0.3) * PI), z);
    this.root.rotation.y = -m.yaw[i];
    // the figure was made about 1 high; the mask hangs before its face, then beside it, then it lies in the grass
    this.d.root.scale.setScalar(s * 0.62);
    const v = h.stage === HUSH ? min(1, Mx(0, (h.t - 0.8) / 1.6)) : 1,
      f = min(1, h.woof / 0.45);
    this.m.visible = h.stage < CALLS || h.t < 1.2;
    this.m.position.set(0.32 * s + 0.6 * f, (0.72 - 0.1 * v) * s * (1 - f * f) + 0.3 * f, 0.1 * v * s + 0.9 * f);
    this.m.rotation.set(0.75 * v + 1.2 * f, 0, -0.25 * v - 0.9 * f);
    this.m.scale.setScalar(0.62 * s);
  }
}
