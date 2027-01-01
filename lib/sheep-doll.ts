// Definitely Not Sheep: the sculpted figures, fetched once, and how one of them is moved. A pose says how far each joint is turned
// about the figure's own axes, in degrees: x to its left (plus: what is up goes forward), y up, z to the front.
import * as T from 'three/webgpu';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const NAMES = ['dora', 'enzo', 'wolf', 'sheep-eyes', 'sheep-near', 'sheep-far'] as const;
export type Cast = Record<(typeof NAMES)[number], T.Object3D>;
let got: Promise<Cast> | null = null;
/** all of them; the next game finds them still there. A failure may be tried again */
export function fetchCast(): Promise<Cast> {
  if (!got) {
    const L = new GLTFLoader();
    got = Promise.all(NAMES.map((n) => L.loadAsync(`/sheep/${n}.glb`))).then((A: GLTF[]) => Object.fromEntries(A.map((g, i) => [NAMES[i], g.scene])) as unknown as Cast);
    got.catch(() => {
      got = null;
    });
  }
  return got;
}
export type Turn = [number, number, number];
export type Pose = Record<string, Turn>;
interface Joint {
  bone: T.Bone;
  rest: T.Quaternion;
  /** how it lies in the figure at rest, and the way back */ way: T.Quaternion;
  back: T.Quaternion;
}
const Q = new T.Quaternion(),
  E = new T.Euler(),
  RAD = Math.PI / 180;
export class Doll {
  /** looks along +x, feet at 0, as tall as it was made */ readonly root = new T.Group();
  readonly body: T.Object3D;
  readonly j: Record<string, Joint> = {};
  readonly skins: T.SkinnedMesh[] = [];
  constructor(from: T.Object3D, mat: (m: T.MeshStandardMaterial) => T.Material) {
    const s = (this.body = clone(from));
    s.position.set(0, 0, 0);
    s.updateMatrixWorld(true);
    let low = 9;
    s.traverse((x) => {
      if ((x as T.SkinnedMesh).isSkinnedMesh) {
        const m = x as T.SkinnedMesh;
        m.geometry.computeBoundingBox();
        low = Math.min(low, m.geometry.boundingBox!.min.y);
        m.material = mat(m.material as T.MeshStandardMaterial);
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        this.skins.push(m);
      }
      if ((x as T.Bone).isBone) {
        const way = x.getWorldQuaternion(new T.Quaternion());
        this.j[x.name.replace('.', '')] = { bone: x as T.Bone, rest: x.quaternion.clone(), way, back: way.clone().invert() };
      }
    });
    s.position.y = -low;
    s.rotation.y = Math.PI / 2;
    this.root.add(s);
  }
  bone(n: string) {
    return this.j[n].bone;
  }
  /** turns what the pose names; the rest lies as it was made */
  set(p: Pose) {
    for (const k in this.j) {
      const J = this.j[k],
        a = p[k];
      J.bone.quaternion.copy(J.rest);
      if (a) J.bone.quaternion.multiply(J.back).multiply(Q.setFromEuler(E.set(a[0] * RAD, a[1] * RAD, a[2] * RAD, 'YXZ'))).multiply(J.way);
    }
  }
}
/** what the left does, the right does too */
export const both = (p: Pose): Pose => {
  const o: Pose = {};
  for (const k in p) {
    const a = p[k];
    o[k] = a;
    if (k.endsWith('L')) o[k.slice(0, -1) + 'R'] = [a[0], -a[1], -a[2]];
  }
  return o;
};
/** as much of b on top of a */
export function add(a: Pose, b: Pose, u = 1): Pose {
  if (u)
    for (const k in b) {
      const x = (a[k] ??= [0, 0, 0]),
        y = b[k];
      a[k] = [x[0] + y[0] * u, x[1] + y[1] * u, x[2] + y[2] * u];
    }
  return a;
}
/** from a towards b. What b does not name goes to rest */
export function mix(a: Pose, b: Pose, u: number): Pose {
  if (u <= 0) return a;
  const o: Pose = {};
  for (const k in a) o[k] = [a[k][0] * (1 - u), a[k][1] * (1 - u), a[k][2] * (1 - u)];
  return add(o, b, u);
}
