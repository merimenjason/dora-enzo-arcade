// A Nice Quiet Hill: somebody very large with a town on the head. The town is the fixed point: the head lies exactly under it,
// and the body hangs and walks below. All measures in metres; one unit of the model is 24 of them.
import * as T from 'three/webgpu';
import { Doll, add, blend, type Eyes, type Pose } from './hill-doll.js';
import { clamp, dice, ek, mix, sm } from './hill-kit.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export const SIZE = 24;
interface Look {
  /** the sculpture, if it is not called like the one who wears it */ file?: string;
  /** the crown in the model's own measure */ crown: [number, number, number];
  eyes?: Eyes;
  /** the eyes are painted anew, so that they can be read from far away */ ball?: number;
  tint: string;
  lid?: string;
  /** how long his steps are, in degrees */ step: number;
  /** how far he was sculpted looking to his left */ turn?: number;
}
export const LOOKS: Record<string, Look> = {
  hill: { crown: [0, 0.8925, -0.02], tint: '#9aa09c', lid: '#c9742a', step: 21, ball: 1, eyes: [[-0.156, 0.66, 0.057, 0.044], [0.156, 0.66, 0.057, 0.044]] },
  bramble: { crown: [0.04, 0.895, 0], tint: '#8d9096', step: 24, turn: 0.6 },
  barnacle: { crown: [0, 0.755, -0.05], tint: '#8f979e', step: 20 },
  kettle: { crown: [0, 0.765, 0.0], tint: '#a39484', step: 20 },
  she: { file: 'valley', crown: [0, 0.888, 0], tint: '#bdb0b4', step: 22 },
  gran: { crown: [0.03, 0.825, 0.06], tint: '#8d9aa8', step: 21 },
};
// prettier-ignore
const STAND: Pose = {},
  /** sitting in the earth with the knees drawn up */
  CROUCH: Pose = { thighL: [-78, 0, 12], thighR: [-78, 0, -12], shinL: [96, 0, 0], shinR: [96, 0, 0], footL: [-18, 0, 0], footR: [-18, 0, 0], spine: [6, 0, 0] },
  IN: Pose = { head: [-26, 0, 0], spine: [-13, 0, 0], upperL: [20, -25, 0], upperR: [20, 25, 0] },
  CHOO: Pose = { head: [28, 0, 0], spine: [20, 0, 0], upperL: [48, 0, 14], upperR: [48, 0, -14] },
  SIT: Pose = { thighL: [-80, 0, 10], thighR: [-80, 0, -10], shinL: [60, 0, 0], shinR: [60, 0, 0], upperL: [-20, 0, 0], upperR: [-20, 0, 0], spine: [4, 0, 0] };
const V = new T.Vector3(),
  A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  M = new T.Matrix4(),
  Q = new T.Quaternion(),
  Q2 = new T.Quaternion();
/** what somebody large is doing just now; every number from 0 to 1 unless it says otherwise */
export interface Mood {
  /** steps so far; a whole number is a foot coming down */ ph: number;
  stride: number;
  crouch?: number;
  sit?: number;
  inhale?: number;
  choo?: number;
  /** a foot that drums: how far it is up */ drum?: number;
  open: number;
  /** where a hand is to be, in the town's measure */ handL?: T.Vector3 | null;
  handR?: T.Vector3 | null;
  handU?: number;
  sway?: number;
  /** nod, in degrees, for others than him */ nod?: number;
  wave?: number;
}
export class Giant {
  readonly doll: Doll;
  readonly look: Look;
  private rest = new T.Matrix4();
  private rests: Record<string, T.Matrix4> = {};
  private frame = new T.Matrix4();
  private soles: number;
  private rnd: () => number;
  private blink = 2;
  private lid = 0;
  /** how high the crown is above the lower foot, in metres */ high = 43;
  constructor(
    gltf: GLTF,
    readonly name: string,
  ) {
    this.look = LOOKS[name];
    this.doll = new Doll(gltf, { colour: 1, rough: 0.5, tint: this.look.tint, eyes: this.look.eyes, lid: this.look.lid, ball: this.look.ball });
    this.rnd = dice(name.length * 131 + 7);
    const [x, y, z] = this.look.crown;
    const a = this.look.turn ?? 0;
    this.doll.y1.setFromAxisAngle(V.set(0, 1, 0), a);
    this.doll.y0.copy(this.doll.y1).invert();
    this.frame.makeScale(SIZE, SIZE, SIZE).multiply(M.makeRotationY(-a)).multiply(M.makeTranslation(-x, -y, -z));
    this.doll.root.updateMatrixWorld(true);
    this.rest.copy(this.doll.bone('head').matrixWorld);
    for (const k in this.doll.j) this.rests[k] = this.doll.bone(k).matrixWorld.clone();
    this.doll.root.matrixAutoUpdate = false;
    const geo = this.doll.mesh.geometry;
    geo.computeBoundingBox();
    this.soles = V.setFromMatrixPosition(this.doll.bone('footL').matrixWorld).y - geo.boundingBox!.min.y;
  }
  static file(name: string) {
    return LOOKS[name].file ?? name;
  }
  /** a place on a bone, in metres from the crown as he stands at rest, that goes with it: for the towns of others, a kettle on a
   *  back, a whole country */
  pin(bone: string) {
    const g = new T.Group();
    g.matrixAutoUpdate = false;
    g.matrix.copy(this.rests[bone]).invert().multiply(M.copy(this.frame).invert());
    this.doll.bone(bone).add(g);
    return g;
  }
  pose(s: Mood, dt: number) {
    const L = this.look.step * s.stride,
      p: Pose = {},
      leg = (k: 'L' | 'R', c: number) => {
        // on the ground it goes back at an even pace; in the air it swings forward with a bent knee
        const u = c - 1,
          a = c < 1 ? L * (2 * c - 1) : L * (1 - 2 * u * u * (3 - 2 * u)),
          up = c < 1 ? 0 : Math.sin(u * Math.PI) * s.stride;
        p['thigh' + k] = [a - up * 20, 0, 0];
        p['shin' + k] = [up * 46, 0, 0];
        p['foot' + k] = [-a * 0.8 - up * 8, 0, 0];
      },
      ph = ((s.ph % 2) + 2) % 2,
      sw = Math.sin((ph + 0.5) * Math.PI) * s.stride;
    leg('L', (ph + 1) % 2);
    leg('R', ph);
    p.spine = [3 * s.stride, sw * 6, (s.sway ?? 0) + sw * 2.5];
    p.head = [-2 * s.stride, -sw * 5, -sw * 2.5];
    p.upperL = [-sw * 26, 0, -34];
    p.upperR = [sw * 26, 0, 34];
    p.foreL = [-8 - Math.max(0, sw) * 14, 0, 0];
    p.foreR = [-8 - Math.max(0, -sw) * 14, 0, 0];
    let q: Pose = blend(p, STAND, 0);
    if (s.crouch) q = blend(q, CROUCH, s.crouch);
    if (s.sit) q = blend(q, SIT, s.sit);
    if (s.inhale) q = add(q, IN, s.inhale);
    if (s.choo) q = add(q, CHOO, s.choo);
    if (s.nod) q = add(q, { head: [s.nod, 0, 0] });
    if (s.wave) q = add(q, { upperR: [-150 * s.wave, 0, 10], foreR: [-20, 0, Math.sin(performance.now() / 110) * 26 * s.wave] });
    if (s.drum !== undefined) q = add(q, { thighR: [-34 * s.drum, 0, 0], shinR: [36 * s.drum, 0, 0], footR: [2 * s.drum, 0, 0], thighL: [2, 0, 0], spine: [2, 0, 3 * s.drum] });
    this.doll.set(q);
    this.place();
    if (s.handL) this.reach('L', s.handL, s.handU ?? 1);
    if (s.handR) this.reach('R', s.handR, s.handU ?? 1);
    if (s.handL || s.handR) this.doll.root.updateMatrixWorld(true);
    // lids
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 1.8 + this.rnd() * 3.6;
    const open = s.open * (this.blink < 0 ? 0 : 1);
    this.lid += (open - this.lid) * ek(open > this.lid ? 15 : 28, dt);
    this.doll.lids.value = this.lid;
  }
  /** lays the body so that the head is where the town is, and sees how far down the feet are */
  private place() {
    const r = this.doll.root,
      P = r.parent;
    r.matrix.identity();
    r.matrixWorld.identity();
    r.parent = null;
    r.updateMatrixWorld(true);
    const h = this.doll.bone('head').matrixWorld;
    r.matrix.copy(this.frame).multiply(this.rest).multiply(M.copy(h).invert());
    let low = 1e9;
    for (const k of ['footL', 'footR']) low = Math.min(low, V.setFromMatrixPosition(this.doll.bone(k).matrixWorld).applyMatrix4(r.matrix).y);
    this.high = this.soles * SIZE - low;
    r.parent = P;
    r.updateMatrixWorld(true);
  }
  /** two bones reach for a place in the town's measure; the elbow goes outwards */
  private reach(k: 'L' | 'R', to: T.Vector3, u: number) {
    const J = this.doll.j,
      up = J['upper' + k],
      fo = J['fore' + k],
      ha = J['hand' + k],
      r = this.doll.root,
      s = k === 'L' ? 1 : -1,
      inv = M.copy(r.matrixWorld).invert(),
      goal = A.copy(to).applyMatrix4(r.parent!.matrixWorld).applyMatrix4(inv),
      sh = B.setFromMatrixPosition(up.bone.matrixWorld).applyMatrix4(inv),
      a = fo.p0.length(),
      b = ha.p0.length() + 0.07,
      way = C.subVectors(goal, sh),
      d = clamp(way.length(), Math.abs(a - b) + 0.02, a + b - 0.004);
    way.normalize();
    const side = V.set(s, 0.25, -0.35);
    side.addScaledVector(way, -side.dot(way)).normalize();
    const c = (a * a + d * d - b * b) / (2 * a * d),
      e = Math.sqrt(Math.max(0, 1 - c * c)),
      elbow = sh.clone().addScaledVector(way, a * c).addScaledVector(side, a * e),
      hand = sh.clone().addScaledVector(way, d);
    const turn = (j: typeof up, end: T.Vector3, from: T.Vector3) => {
      // bones lie along their own y
      const world = Q.setFromUnitVectors(V.set(0, 1, 0).applyQuaternion(j.way), end.clone().sub(from).normalize()).multiply(j.way),
        par = j.bone.parent!;
      Q2.setFromRotationMatrix(new T.Matrix4().extractRotation(new T.Matrix4().copy(inv).multiply(par.matrixWorld))).invert();
      j.bone.quaternion.slerp(Q2.multiply(world), u);
      j.bone.updateMatrixWorld(true);
    };
    turn(up, elbow, sh);
    turn(fo, hand, elbow);
  }
}
/** how far he is out of the earth, by the test loop's clock */
export const rising = (t: number) => sm(2.3, 5.2, t);
export const settle = (a: number, b: number, k: number, dt: number) => mix(a, b, ek(k, dt));
