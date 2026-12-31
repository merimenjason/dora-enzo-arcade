// A Nice Quiet Hill: sculpted bodies. A pose says how far each joint is turned about the figure's own axes (x to its left, y up,
// z to the front), in degrees, whatever way the bone lies.
import * as T from 'three/webgpu';
import { float, mix, positionGeometry, smoothstep, texture, uniform, uv, vec2, vec3, length, max, abs } from 'three/tsl';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const got = new Map<string, Promise<GLTF>>();
export const fetchBody = async (name: string): Promise<GLTF> => {
  let p = got.get(name);
  if (!p) {
    p = new GLTFLoader().loadAsync(`/art/hill/${name}.glb`);
    p.catch(() => got.delete(name));
    got.set(name, p);
  }
  const g = await p;
  // the sculpture itself stays as it was made: several may wear the same one
  return { ...g, scene: clone(g.scene) as T.Group } as GLTF;
};
/** where the eyes lie on a skin: middle, half as wide, half as high, in the model's own measure */
export type Eyes = [number, number, number, number][];
export type Turn = [number, number, number];
export type Pose = Record<string, Turn | undefined>;
const Q = new T.Quaternion(),
  E = new T.Euler(),
  RAD = Math.PI / 180;
interface Joint {
  bone: T.Bone;
  rest: T.Quaternion;
  /** how it lies in the figure at rest, and the way back */ way: T.Quaternion;
  back: T.Quaternion;
  p0: T.Vector3;
}
export class Doll {
  readonly root = new T.Group();
  readonly j: Record<string, Joint> = {};
  readonly mesh: T.SkinnedMesh;
  /** how far the sculpture is turned away from the front, to its left, and the way back */ readonly y1 = new T.Quaternion();
  readonly y0 = new T.Quaternion();
  /** 1 open, 0 shut */ readonly lids = uniform(1);
  /** a little gold when it wants a click */ readonly glow = uniform(0);
  constructor(
    gltf: GLTF,
    o: { tint: string; colour?: number; eyes?: Eyes; lid?: string; rough?: number; ball?: number },
  ) {
    let m: T.SkinnedMesh | null = null;
    const s = gltf.scene;
    s.updateMatrixWorld(true);
    s.traverse((x) => {
      if ((x as T.SkinnedMesh).isSkinnedMesh) m = x as T.SkinnedMesh;
      if ((x as T.Bone).isBone) {
        const b = x as T.Bone,
          way = b.getWorldQuaternion(new T.Quaternion());
        this.j[b.name] = { bone: b, rest: b.quaternion.clone(), way, back: way.clone().invert(), p0: b.position.clone() };
      }
    });
    this.mesh = m!;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    const old = this.mesh.material as T.MeshStandardMaterial,
      n = new T.MeshStandardNodeMaterial({ roughness: o.rough ?? 0.8 }),
      map = old.map!,
      t = texture(map, uv()).rgb,
      l = t.dot(vec3(0.3, 0.59, 0.11)),
      k = new T.Color(o.tint);
    let c = mix(vec3(k.r, k.g, k.b).mul(l.mul(1.5).add(0.28)), t, float(o.colour ?? 0.13));
    if (o.eyes) {
      // lids: skin over the eye from above, with a dark line where it ends
      const lk = new T.Color(o.lid ?? o.tint);
      for (const [x, y, w, h] of o.eyes) {
        const d = positionGeometry.xy.sub(vec2(x, y)).div(vec2(w, h)),
          // on the face, but not on the nose in front of it
          front = smoothstep(0.2, 0.25, positionGeometry.z).mul(smoothstep(0.43, 0.41, positionGeometry.z)),
          inside = smoothstep(1.08, 0.95, length(d)).mul(front),
          edge = mix(float(-0.75), float(1.2), this.lids),
          shut = smoothstep(edge.sub(0.06), edge.add(0.06), d.y),
          line = smoothstep(0.2, 0.05, abs(d.y.sub(edge))).mul(smoothstep(1.02, 0.8, max(abs(d.x), 0)));
        if (o.ball) {
          const e = positionGeometry.xy.sub(vec2(x * 0.94, y)).div(h),
            pupil = smoothstep(0.62, 0.54, length(e)),
            spark = smoothstep(0.2, 0.14, length(e.sub(vec2(-0.2, 0.26))));
          c = mix(c, mix(mix(vec3(0.8, 0.79, 0.74), vec3(0.03, 0.025, 0.02), pupil), vec3(1.4, 1.4, 1.3), spark), inside);
        }
        c = mix(c, vec3(lk.r, lk.g, lk.b).mul(0.75), inside.mul(shut));
        c = mix(c, vec3(0.05, 0.05, 0.06), inside.mul(line).mul(float(1).sub(this.lids.mul(0.6))));
      }
    }
    n.colorNode = c;
    n.emissiveNode = vec3(1, 0.7, 0.1).mul(this.glow);
    this.mesh.material = n;
    this.root.add(s);
  }
  bone(name: string) {
    return this.j[name].bone;
  }
  /** everything the pose names is turned; the rest lies as it was made */
  set(p: Pose) {
    for (const k in this.j) {
      const J = this.j[k],
        a = p[k];
      J.bone.quaternion.copy(J.rest);
      if (!a) continue;
      Q.setFromEuler(E.set(a[0] * RAD, a[1] * RAD, a[2] * RAD, 'YXZ'));
      J.bone.quaternion.multiply(J.back).multiply(this.y1).multiply(Q).multiply(this.y0).multiply(J.way);
    }
  }
}
/** a pose for somebody seen from the other side: what the left does the right does */
export const sides = (p: Pose): Pose => {
  const o: Pose = {};
  for (const k in p) {
    const a = p[k]!;
    if (k.endsWith('L')) {
      o[k] = a;
      o[k.slice(0, -1) + 'R'] = [a[0], -a[1], -a[2]];
    } else o[k] = a;
  }
  return o;
};
/** in between two poses */
export function blend(a: Pose, b: Pose, u: number): Pose {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const o: Pose = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? [0, 0, 0],
      y = b[k] ?? [0, 0, 0];
    o[k] = [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u, x[2] + (y[2] - x[2]) * u];
  }
  return o;
}
export const add = (a: Pose, b: Pose, u = 1): Pose => {
  const o: Pose = { ...a };
  for (const k in b) {
    const x = o[k] ?? [0, 0, 0],
      y = b[k]!;
    o[k] = [x[0] + y[0] * u, x[1] + y[1] * u, x[2] + y[2] * u];
  }
  return o;
};
