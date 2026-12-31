// A Nice Quiet Hill: day 8, seen from the next valley. For a few seconds one stands behind her shoulder, and the lights over there
// are a picture. While one looks the day stands still.
import * as T from 'three/webgpu';
import { mix, sm } from './hill-kit.js';
import type { Visit } from './hill-visit.js';

/** out there, and back again */
const LONG = 5.2,
  OUT = 0.95,
  BACK = 0.6;
const EYE = new T.Vector3(-44, 128, 176),
  AIM = new T.Vector3(0, 0.5, 0),
  FOV = 11.5,
  D = new T.Vector3(),
  X = new T.Vector3(),
  Y = new T.Vector3(),
  A = new T.Vector3();
export function makeLove(S: T.Scene, visit: Visit) {
  let t = 99,
    soon = false,
    // the last day: she herself comes alongside, and one sees her face from the front before she steps in beside the others
    came = 99;
  const HAIL = 3.2,
    /** first she leans in from the side, and one sees who is looking */ PEEK = 2,
    HAT = new T.Vector3();
  let peek = 9;
  const u = () => sm(0, OUT, t) * (1 - sm(LONG - BACK, LONG, t));
  return {
    get on() {
      return t < LONG || came < HAIL;
    },
    /** she is coming: seconds since, or -1 */ get hail() {
      return came < HAIL ? came : -1;
    },
    come() {
      came = 0;
    },
    /** seconds since she began to look */ get t() {
      return t;
    },
    /** her face is there: seconds since, or -1 */ get peek() {
      return peek < PEEK ? peek : -1;
    },
    look() {
      t = peek = 0;
      soon = false;
    },
    /** a click goes on, once the name has been read; one that comes sooner is remembered */
    skip() {
      soon = true;
      if (came > 1) came = HAIL;
      if (peek > 0.9) peek = PEEK;
    },
    step(dt: number) {
      if (came < HAIL) came += dt;
      if (t >= LONG) return;
      if (peek < PEEK) {
        const f = visit.foes.she;
        if (!f) return void ((peek = PEEK), visit.foe('she').catch(() => {}));
        peek += dt;
        f.g.visible = peek < PEEK;
        if (f.g.parent !== S) S.add(f.g);
        f.b.pose({ ph: 0, stride: 0, open: 1, sway: Math.sin(peek * 3) * 4, nod: 6, wave: sm(0.5, 0.9, peek) }, dt);
        return;
      }
      t += dt;
      if (soon && t > 2.6 && t < LONG - BACK) t = LONG - BACK;
      const f = visit.foes.she;
      if (!f) return void visit.foe('she').catch(() => {});
      const on = t < LONG && u() > 0.25;
      if (visit.K.name === 'she' && visit.K.on > 0.01) return;
      f.g.visible = on;
      if (!on) return;
      if (f.g.parent !== S) S.add(f.g);
      // her head stands low in the left corner of the picture, near the one who looks
      D.subVectors(AIM, EYE).normalize();
      X.crossVectors(D, Y.set(0, 1, 0)).normalize();
      Y.crossVectors(X, D);
      const far = 128,
        h = far * Math.tan((FOV * Math.PI) / 360);
      f.g.position.copy(EYE).addScaledVector(D, far).addScaledVector(X, -1.16 * h).addScaledVector(Y, -1.02 * h);
      f.g.rotation.set(0, Math.PI - 0.24, 0);
      f.b.pose({ ph: 0, stride: 0, open: 1, sway: Math.sin(t * 1.3) * 3 }, dt);
    },
    camera(cam: T.PerspectiveCamera, p: T.Vector3, l: T.Vector3) {
      const f = visit.foes.she;
      if (came < HAIL && t >= LONG && f) {
        // beside her, on the side where nobody else walks: the eye goes along with her and never through anybody. Behind her one sees
        // the others. A cut there and a cut back
        // (she has only just been put there: her place is worked out before one looks at it)
        f.g.position.copy(visit.far[3].mid).add(visit.far[3].at);
        f.g.updateWorldMatrix(true, true);
        f.hat.getWorldPosition(A);
        cam.fov = came + 0.02 >= HAIL ? 59 : 40;
        cam.updateProjectionMatrix();
        cam.position.set(A.x - 45 + came * 1.6, A.y - 3, A.z + 13);
        cam.lookAt(A.x + 2, A.y - 8, A.z);
        return;
      }
      if (peek < PEEK && f) {
        // the picture stays as it is; she comes in from the right, as large as he is
        cam.position.copy(p);
        cam.lookAt(l);
        cam.updateMatrixWorld();
        const a = sm(0, 0.45, peek) * (1 - sm(PEEK - 0.35, PEEK, peek));
        D.set(mix(1.9, 0.62, a), mix(-0.6, 0.08, a), 0.5).unproject(cam).sub(cam.position).normalize();
        f.g.updateMatrixWorld();
        f.hat.getWorldPosition(HAT).sub(f.g.position);
        A.copy(cam.position).addScaledVector(D, 46);
        f.g.position.copy(A).sub(HAT);
        f.g.rotation.set(0, Math.atan2(cam.position.x - A.x, cam.position.z - A.z) - 0.35, 0.1);
        return;
      }
      const k = u();
      cam.position.lerpVectors(p, EYE, k);
      // on the way out the picture draws together, so that he stays about as large as he was
      const fov = 2 * (180 / Math.PI) * Math.atan(1 / mix(1 / Math.tan((59 * Math.PI) / 360), 1 / Math.tan((FOV * Math.PI) / 360), k));
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      cam.lookAt(A.lerpVectors(l, AIM, k));
      if (t + 0.02 >= LONG) {
        cam.fov = 59;
        cam.updateProjectionMatrix();
      }
    },
  };
}
export type Love3D = ReturnType<typeof makeLove>;
