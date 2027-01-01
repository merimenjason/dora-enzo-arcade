// Definitely Not Sheep: the world is a hill. One looks down on the flock, and yet there are sky and mountains at the top of the picture:
// behind the flock the ground bends down, so its horizon comes near. Only the picture does that. Light, shadows, windows and the rules
// know nothing of it, and round the flock everything is as flat as ever.
import * as T from 'three/webgpu';
import { max, modelWorldMatrix, positionLocal, uniform, vec4, cameraViewMatrix } from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { tan, atan, sin, cos, sqrt, min } = Math;
/** where it begins to bend (north of there), and how much */
const from = uniform(0),
  bend = uniform(0);
/** a point of the world as the camera sees it */
export const bowed = (w: N): N => {
  const d: N = max((from as N).sub(w.z), 0);
  return (cameraViewMatrix as N).mul(vec4(w.x, w.y.sub(d.mul(d).mul(bend)), w.z, 1)).xyz;
};
const done = new WeakSet<object>();
/** everything under this bends with the world */
export function bow(root: T.Object3D) {
  root.traverse((o) => {
    if (o.userData.flat) return;
    const m = (o as T.Mesh).material;
    for (const q of Array.isArray(m) ? m : m ? [m] : []) {
      if (done.has(q)) continue;
      done.add(q);
      (q as N).setupPositionView = () => bowed((modelWorldMatrix as N).mul(positionLocal).xyz);
      q.needsUpdate = true;
    }
    // what is above the picture on a flat meadow may well be in it on a hill
    o.frustumCulled = false;
  });
}
/** how far a point sinks. What lies behind the horizon counts as if it stood on it: for the marks on the screen */
export function sinks(z: number, far = 1e9) {
  const d = min(far, Math.max(0, from.value - z));
  return d * d * bend.value;
}
export interface Look {
  /** the camera: how steeply it looks down, how far away it is, how high and where its middle is */
  pit: number;
  D: number;
  y: number;
  z: number;
  ground: number;
  fov: number;
}
/** The horizon where it belongs: a fifth below the top edge. Returns how far behind the middle of the picture it lies, and the slope of
 *  the ray to the horizon of ground that lies so much lower */
export function horizon(o: Look, deep = 0): { d: number; t: number } {
  const t = tan(o.pit - atan(0.6 * tan(o.fov / 2))),
    H = o.y + sin(o.pit) * o.D,
    X = cos(o.pit) * o.D * 1.3;
  from.value = o.z - cos(o.pit) * o.D * 0.3;
  // looking down steeply (in a crack, over a dam) the meadow stays flat, and there is no horizon to be seen
  const k = min(1, Math.max(0, (0.8 - o.pit) / 0.14)),
    R = t > 0.03 ? Math.max(40, (2 * (H - t * X)) / (t * t)) : 1e5;
  bend.value = (k * k) / (2 * R);
  const r = R / Math.max(1e-4, k * k),
    h = H + deep;
  return { d: r * Math.max(0.01, t), t: (sqrt(X * X + 2 * r * h) - X) / r };
}
