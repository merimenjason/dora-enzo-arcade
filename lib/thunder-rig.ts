// Lend Me Your Thunder: joints. Every character is a tree of named joints with its pivots in one table, and a pose sets joints and nothing
// else. A sculpted body brings its own table; the ones here stand in for it until it has come, and name the parts that are no bones.
import * as THREE from 'three/webgpu';
export type Row = [name: string, parent: string, x: number, y: number, z: number];
export class Rig {
  root = new THREE.Group();
  j: Record<string, THREE.Object3D> = {};
  /** where every joint is at rest */ base: Record<string, THREE.Vector3>;
  constructor(public rows: Row[]) {
    for (const [name, parent, x, y, z] of rows) {
      const o = new THREE.Object3D();
      o.name = name;
      o.position.set(x, y, z);
      o.rotation.order = 'YXZ';
      (parent ? this.j[parent] : this.root).add(o);
      this.j[name] = o;
    }
    this.base = this.places();
  }
  /** back to how it was made */
  rest() {
    for (const [name, , x, y, z] of this.rows) {
      this.j[name].position.set(x, y, z);
      this.j[name].rotation.set(0, 0, 0);
    }
  }
  /** where every joint is at rest, in the figure's space */
  places() {
    const out: Record<string, THREE.Vector3> = {};
    for (const [name, parent, x, y, z] of this.rows) out[name] = new THREE.Vector3(x, y, z).add(parent ? out[parent] : new THREE.Vector3());
    return out;
  }
  at(name: string, out = new THREE.Vector3()) {
    return out.setFromMatrixPosition(this.j[name].matrixWorld);
  }
}
const both = (rows: Row[]): Row[] =>
  rows.flatMap((r): Row[] => (r[0].endsWith('*') ? ['L', 'R'].map((s): Row => [r[0].replace('*', s), r[1].replace('*', s), s === 'L' ? -r[2] : r[2], r[3], r[4]]) : [r]));

// ---------------------------------------------------------------- pivots, in world units, feet on zero, looking along +z
/** 22 high at the antlers, 27 across them */
export const ELK: Row[] = both([
  ['hips', '', 0, 14, -7],
  ['spine', 'hips', 0, 0.8, 5],
  ['chest', 'spine', 0, 0, 5],
  ['neck1', 'chest', 0, 1.2, 2.2],
  ['neck2', 'neck1', 0, 0.8, 2.6],
  ['head', 'neck2', 0, -0.4, 2.4],
  ['muzzle', 'head', 0, -1.6, 2.6],
  ['ear*', 'head', 1.2, 0.8, -0.4],
  ['antler1*', 'head', 0.7, 1.3, -0.3],
  ['antler2*', 'antler1*', 4.2, 1.4, -0.6],
  ['antler3*', 'antler2*', 4.6, 0.9, 0.4],
  ['antler4*', 'antler3*', 2.2, 2.6, 0.6],
  ['tineA*', 'antler2*', -0.4, 2.6, 1.2],
  ['tineB*', 'antler3*', -0.8, 2.6, 1.2],
  ['fore1*', 'chest', 2.7, -1.2, 1],
  ['fore2*', 'fore1*', 0, -8.2, 0],
  ['fore3*', 'fore2*', 0, -8.2, 0],
  ['hind1*', 'hips', 2.7, -1, 0],
  ['hind2*', 'hind1*', 0, -7.8, 0],
  ['hind3*', 'hind2*', 0, -7.8, 0],
  ['tail', 'hips', 0, 1, -3],
]);
/** 21 high; the dome 15 across. Its strings are placed bead by bead, from the rules */
export const BELL: Row[] = [
  ['dome', '', 0, 12.5, 0],
  ['heart', 'dome', 0, 1.2, 2.6],
  ['rib1', 'dome', 0, 4.4, 5],
  ['crown', 'dome', 0, 7.4, 0],
  ['rib2', 'dome', -5, 4.6, 1],
  ['rib3', 'dome', 5, 4.6, 1],
  ...[0, 1, 2].flatMap((l) => [0, 1, 2, 3, 4].map((k): Row => [`string${l}${k}`, '', (l - 1) * 6, 1 + k * 2.4, 3])),
];
/** 23 high with the neck up, 20 across with the wings open */
export const HERON: Row[] = both([
  ['hips', '', 0, 12, 0],
  ['spine', 'hips', 0, 0.9, 3],
  ['neck1', 'spine', 0, 2.1, 1.6],
  ['neck2', 'neck1', 0, 3, -0.6],
  ['neck3', 'neck2', 0, 2.6, 0.8],
  ['head', 'neck3', 0, 1.4, 1.4],
  ['beak', 'head', 0, -0.5, 6],
  ['crest', 'head', 0, 0.9, -3.4],
  ['wing1*', 'spine', 2, 0.6, -0.6],
  ['wing2*', 'wing1*', 1, -0.8, -4.2],
  ['wing3*', 'wing2*', 0.2, -1, -4.4],
  ['leg1*', 'hips', 1, -0.6, 0],
  ['leg2*', 'leg1*', 0, -6.2, 0],
  ['leg3*', 'leg2*', 0, -6.2, 0],
  ['tail', 'hips', 0, 0.2, -3.4],
]);
export const COILS = 26;
/** 3 thick, 50 long: a head and its coils, each placed on the rim by the rules' angle */
export const EEL: Row[] = [['head', '', 0, 1.6, 0], ['jaw', 'head', 0, -0.8, 2], ...Array.from({ length: COILS }, (_, i): Row => [`coil${i}`, '', 0, 1, -2 * i - 2])];
export const SPOUT = 7,
  CLOUDS = 12;
/** an eye 5 across in a ring of cloud 24 across, 15 up, and two spouts that come down from it */
export const STORM: Row[] = [
  ['eye', '', 0, 14.5, 0],
  ['pupil', 'eye', 0, 0, 2.2],
  ['lidT', 'eye', 0, 0, 0],
  ['lidB', 'eye', 0, 0, 0],
  ...Array.from({ length: CLOUDS }, (_, i): Row => [`cloud${i}`, 'eye', Math.cos((i / CLOUDS) * 6.283) * 9, Math.sin((i / CLOUDS) * 6.283) * 3.6, -1]),
  ...[0, 1].flatMap((l) => Array.from({ length: SPOUT }, (_, k): Row => [`spout${l}${k}`, '', l ? 6 : -6, k * 2, 3])),
];
/** the way the bolt climbs: from where it touches the ground to the top, joint by joint */
export function climbOf(kind: string, spot: number, stand = 'L'): string[] {
  const s = spot ? 'R' : 'L';
  if (kind === 'elk') return [`fore3${s}`, `fore2${s}`, `fore1${s}`, 'chest', 'neck1', 'neck2', 'head', `antler1${s}`, `antler2${s}`, `antler3${s}`];
  if (kind === 'bell') return ['heart', 'rib2', 'rib1', 'rib3', 'crown'];
  if (kind === 'heron') return [`leg3${stand}`, `leg2${stand}`, `leg1${stand}`, 'hips', 'spine', 'neck1', 'neck2', 'neck3', 'head', 'beak'];
  if (kind === 'eel') return ['head', ...Array.from({ length: 12 }, (_, i) => `coil${i * 2}`)];
  if (spot === 2) return ['eye', 'cloud9', 'cloud0', 'cloud3', 'cloud6', 'cloud10', 'cloud1', 'cloud5', 'pupil'];
  return [...Array.from({ length: SPOUT }, (_, k) => `spout${spot}${k}`), 'eye', 'pupil'];
}

// ---------------------------------------------------------------- two bones that reach for a place, by turning only
const A = new THREE.Vector3(),
  T = new THREE.Vector3(),
  P = new THREE.Vector3(),
  D = new THREE.Vector3(),
  E = new THREE.Vector3(),
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3(),
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  W = new THREE.Quaternion();
/** the same for a sculpted leg, whose bones do not hang straight at rest: the end of it, joint c, comes to x, y, z, and what hangs on c
 *  (a hoof, a claw) stays level, turned by `yaw`, its tip down by `curl` */
export function step(r: Rig, a: string, b: string, c: string, x: number, y: number, z: number, px: number, py: number, pz: number, curl = 0, yaw = 0) {
  const [A0, B0, C0] = [r.base[a], r.base[b], r.base[c]],
    l1 = A0.distanceTo(B0),
    l2 = B0.distanceTo(C0),
    down = Y.set(0, -1, 0).clone(),
    fa = new THREE.Quaternion().setFromUnitVectors(B0.clone().sub(A0).normalize(), down),
    fb = new THREE.Quaternion().setFromUnitVectors(C0.clone().sub(B0).normalize(), down);
  reach(r, a, b, l1, l2, x, y, z, px, py, pz);
  // as `reach` leaves them the bones hang from straight ones: first the turn that makes the sculpted bone straight
  const qa = r.j[a].quaternion.clone(),
    qb = r.j[b].quaternion.clone();
  r.j[a].quaternion.copy(qa).multiply(fa);
  r.j[b].quaternion.copy(fa.clone().invert()).multiply(qb).multiply(fb);
  r.j[a].parent!.getWorldQuaternion(W);
  W.multiply(r.j[a].quaternion).multiply(r.j[b].quaternion).invert();
  r.j[c].quaternion.copy(W).multiply(Q.setFromEuler(new THREE.Euler(curl, yaw, 0, 'YXZ')));
}
/** turn joint a and joint b (which hangs l1 below a) so that the end, l2 below b, comes to x, y, z. The knee goes towards px, py, pz */
export function reach(r: Rig, a: string, b: string, l1: number, l2: number, x: number, y: number, z: number, px: number, py: number, pz: number) {
  const ja = r.j[a],
    jb = r.j[b];
  ja.parent!.updateWorldMatrix(true, false);
  // x, y, z are in the space the rig stands in: that may itself be moved, or made small
  const up = r.root.parent,
    s = r.root.getWorldScale(D).x;
  A.copy(ja.position).applyMatrix4(ja.parent!.matrixWorld);
  T.set(x, y, z);
  if (up) T.applyMatrix4(up.matrixWorld);
  T.sub(A);
  const d = Math.min(T.length(), (l1 + l2) * s * 0.999),
    k = clampy((l1 * l1 * s * s + d * d - l2 * l2 * s * s) / (2 * l1 * s * d));
  T.normalize();
  P.set(px, py, pz).addScaledVector(T, -P.dot(T)).normalize();
  D.copy(T).multiplyScalar(k).addScaledVector(P, Math.sqrt(1 - k * k));
  E.copy(T)
    .multiplyScalar(d)
    .addScaledVector(D, -l1 * s)
    .normalize();
  // both bones lie in the plane of the bend and share its axis, so the lower one is a hinge and never wrings the skin at the knee
  ja.parent!.getWorldQuaternion(W);
  X.crossVectors(T, P).normalize();
  if (X.dot(Y.set(1, 0, 0).applyQuaternion(W)) < 0) X.negate();
  frame(D, Q);
  ja.quaternion.copy(W.invert()).multiply(Q);
  Q.invert();
  frame(E, W);
  jb.quaternion.copy(Q).multiply(W);
}
/** the turn that lays a bone along d, with its hinge along X */
function frame(d: THREE.Vector3, out: THREE.Quaternion) {
  Y.copy(d).negate();
  Z.crossVectors(X, Y);
  out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
const clampy = (v: number) => Math.max(-0.999, Math.min(0.999, v));
