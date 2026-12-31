// A Nice Quiet Hill: Dora and Enzo, and the folk. The two go where the hand goes: a leap from roof to roof, a swing of the mallet
// on what is rung, hanging on for dear life while the houses fly. Every deed has a movement of its own.
import * as T from 'three/webgpu';
import { output, vec4 } from 'three/tsl';
import { Doll, add, blend, type Pose } from './hill-doll.js';
import { flock } from './hill-goat.js';
import { clamp, ek, mix, sm } from './hill-kit.js';
import { AZ } from './hill-world.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export type Deed =
  | 'idle' | 'leap' | 'land' | 'ring' | 'build' | 'pull' | 'tickle' | 'scratch' | 'mend' | 'catch' | 'fly' | 'hold' | 'fright' | 'cheer' | 'sad' | 'wave' | 'sit' | 'duck' | 'dare' | 'ride' | 'pose' | 'awe';
/** how long each lasts before they stand easy again; 0: until something else happens */
const LONG: Record<Deed, number> = {
  idle: 0, leap: 0, land: 0.22, ring: 0.34, build: 0.42, pull: 0.6, tickle: 0.4, scratch: 0.2, mend: 0.25, catch: 0.5,
  fly: 0, hold: 0, fright: 1.6, cheer: 1.7, sad: 2, wave: 2.2, sit: 0, duck: 1.5, dare: 1.6, ride: 1.6, pose: 2.6, awe: 3.2,
};
/** how fast they jump for joy, and how high */
const HOP = 9.2,
  high = (d: Deed, t: number) => (d === 'cheer' ? 0.75 * Math.abs(Math.sin(t * HOP)) * sm(LONG.cheer, LONG.cheer - 0.2, t) : 0);
const both = (a: number, b: number, c: number): Pose => ({ upperL: [a, b, c], upperR: [a, -b, -c] });
/** t: seconds into it, w: the clock */
function pose(d: Deed, t: number, w: number): Pose {
  const s = Math.sin,
    u = clamp(t / (LONG[d] || 1), 0, 1);
  switch (d) {
    case 'leap':
      return { ...both(-150, 0, 18), thighL: [-50, 0, 0], thighR: [38, 0, 0], footL: [20, 0, 0], footR: [30, 0, 0], spine: [14, 0, 0], head: [-12, 0, 0], earL: [-34, 0, -10], earR: [-34, 0, 10] };
    case 'land':
      return { ...both(-30, 0, 50 * (1 - u)), thighL: [-52 * (1 - u), 0, 8], thighR: [-52 * (1 - u), 0, -8], spine: [24 * (1 - u), 0, 0], earL: [28 * (1 - u), 0, 0], earR: [28 * (1 - u), 0, 0] };
    case 'ring': {
      // up with both arms, down with all of her
      const k = u < 0.35 ? sm(0, 0.35, u) : 1 - sm(0.35, 0.55, u);
      return { upperL: [-60 - 110 * k, 0, 16], upperR: [-60 - 110 * k, 0, -16], foreL: [-20 * k, 0, 0], foreR: [-20 * k, 0, 0], spine: [26 - 44 * k, 0, 0], head: [10 - 20 * k, 0, 0], earL: [30 * k - 12, 0, 0], earR: [30 * k - 12, 0, 0],
        // a step into the blow
        thighL: [22 * k - 40 * (1 - k), 0, 8], footL: [30 * (1 - k) - 10 * k, 0, 0], thighR: [30 * (1 - k) - 12 * k, 0, -8], footR: [-14 * (1 - k), 0, 0] };
    }
    case 'build': {
      const k = Math.abs(s(t * 15));
      return { upperR: [-40 - 90 * k, 0, 0], foreR: [-50 * k, 0, 0], upperL: [-40, 0, 20], spine: [22 - 10 * k, 12, 0], head: [8, 0, 0], thighL: [-22, 0, 0], thighR: [14, 0, 0] };
    }
    case 'pull': {
      // hanging on the rope of the bell
      const k = s(clamp(t / 0.6, 0, 1) * Math.PI);
      return { ...both(-172 + 60 * k, 0, 10), spine: [-10 + 34 * k, 0, 0], thighL: [-60 * k, 0, 6], thighR: [-60 * k, 0, -6], earL: [-30 * k, 0, 0], earR: [-30 * k, 0, 0] };
    }
    case 'tickle':
      return { upperR: [-92, 0, s(w * 38) * 24], foreR: [-20, 0, s(w * 38 + 1) * 30], upperL: [-30, 0, 40], spine: [34, 0, 0], head: [-16, 0, s(w * 19) * 8], thighL: [20, 0, 0], thighR: [-26, 0, 0] };
    case 'scratch':
      return { upperL: [-70 + s(w * 44) * 40, 0, 0], upperR: [-70 - s(w * 44) * 40, 0, 0], spine: [44, 0, 0], head: [-24, 0, 0], earL: [s(w * 44) * 18, 0, 0], earR: [-s(w * 44) * 18, 0, 0], thighL: [-20, 0, 6], thighR: [-20, 0, -6] };
    case 'mend':
      return { ...both(-110 + 80 * u, 0, 14), spine: [30 * u, 0, 0], thighL: [-30 * u, 0, 6], thighR: [-30 * u, 0, -6] };
    case 'catch':
      return { upperL: [-165, 0, -8], upperR: [-165, 0, 8], head: [-22, 0, 0], thighL: [-30, 0, 0], thighR: [20, 0, 0], earL: [20, 0, 0], earR: [20, 0, 0] };
    case 'fly':
      // the mouse goes with the house: hands on the roof, legs in the air
      return { ...both(-25, 0, 10), thighL: [-10 + s(w * 9) * 30, 0, 14], thighR: [-10 - s(w * 9) * 30, 0, -14], spine: [30, 0, s(w * 5) * 10], head: [-30, 0, 0], earL: [-70 + s(w * 23) * 12, 0, -10], earR: [-70 - s(w * 23) * 12, 0, 10] };
    case 'hold':
      return { ...both(-168, 0, 4), head: [-30, 0, 0], thighL: [s(w * 11) * 34, 0, 8], thighR: [-s(w * 11) * 34, 0, -8], earL: [-40, 0, 0], earR: [-40, 0, 0] };
    case 'fright':
      return { ...both(-130, 0, 40 + s(w * 30) * 10), spine: [-10, 0, s(w * 26) * 4], head: [-18, 0, 0], earL: [-46, 0, -20], earR: [-46, 0, 20], thighL: [-6, 0, 10], thighR: [-6, 0, -10] };
    case 'cheer':
      // jumps, one leg kicked out and then the other: see high() for how far up
      return { ...both(-158 + s(w * 16) * 14, 0, 6 + s(w * 16) * 8), head: [-12, 0, s(w * 8) * 8], thighL: [-46 * Math.max(0, s(t * HOP)) + 14 * Math.max(0, -s(t * HOP)), 0, 8 + 20 * Math.abs(s(t * HOP))], thighR: [-46 * Math.max(0, -s(t * HOP)) + 14 * Math.max(0, s(t * HOP)), 0, -8 - 20 * Math.abs(s(t * HOP))], earL: [s(w * 16) * 16, 0, 0], earR: [s(w * 16) * 16, 0, 0] };
    case 'sad':
      return { head: [26, 0, s(w * 2) * 5], earL: [24, 0, 40], earR: [24, 0, -40], spine: [12, 0, 0] };
    case 'wave':
      return { upperR: [-150, 0, -14 + s(w * 12) * 24], foreR: [0, 0, s(w * 12) * 26], upperL: [0, 0, 14], head: [-8, 0, 8], spine: [0, 0, -5] };
    case 'duck':
      // both paws over the head, down on her knees, and one look up between them
      return { ...both(-168, 0, -14), foreL: [-60, 0, 0], foreR: [-60, 0, 0], thighL: [-74, 0, 12], thighR: [-74, 0, -12], spine: [38, 0, s(w * 34) * 2], head: [16 - 30 * sm(0.6, 0.9, u), 0, 0], earL: [40, 0, 0], earR: [40, 0, 0] };
    case 'dare':
      // chest out, one fist up at whoever throws
      return { upperR: [-140 + s(w * 20) * 22, 0, -16], foreR: [-50, 0, 0], upperL: [24, 0, 34], spine: [-12, -16, 0], head: [-10, 14, 0], thighL: [-24, 0, 8], thighR: [18, 0, -6], earL: [-14, 0, 0], earR: [-14, 0, 0] };
    case 'ride':
      // like somebody on a swing: arms wide, legs out in front
      return { ...both(-20, 0, 84 + s(w * 9) * 10), thighL: [-66 + s(w * 8) * 14, 0, 8], thighR: [-66 - s(w * 8) * 14, 0, -8], spine: [-16, 0, s(w * 6) * 9], head: [-20, 0, 0], earL: [-50 + s(w * 21) * 9, 0, -8], earR: [-50 - s(w * 21) * 9, 0, 8] };
    case 'pose':
      // paws folded, very straight, one ear a little off
      return { upperL: [-46, 0, -20], upperR: [-46, 0, 20], foreL: [-48, 0, -34], foreR: [-48, 0, 34], spine: [-6, 0, 0], head: [-6, s(w * 1.6) * 12, 7], earL: [4, 0, -6], earR: [26, 0, 16] };
    case 'awe':
      // both paws go to her cheeks, slowly, and her head goes back
      return { upperL: [-96 * sm(0, 0.35, u), 0, 26], upperR: [-96 * sm(0, 0.35, u), 0, -26], foreL: [-78 * sm(0.05, 0.4, u), 0, 24], foreR: [-78 * sm(0.05, 0.4, u), 0, -24], head: [-16 * sm(0.2, 0.6, u), s(w * 1.3) * 5, 0], spine: [-5, 0, 0], earL: [-22 * sm(0.3, 0.5, u) + s(w * 3) * 3, 0, -8], earR: [-22 * sm(0.3, 0.5, u) - s(w * 3) * 3, 0, 8] };
    case 'sit':
      return { thighL: [-78, 0, 8], thighR: [-78, 0, -8], ...both(28, 0, 14), spine: [-10, 0, 0], head: [6 + s(w * 0.8) * 5, s(w * 0.5) * 16, 0], earL: [s(w * 1.7) * 6, 0, 0], earR: [-s(w * 1.9) * 6, 0, 0] };
    default:
      return { ...both(0, 0, 10 + s(w * 2.2) * 3), spine: [s(w * 2.2) * 2, s(w * 0.7) * 6, 0], head: [s(w * 1.1) * 4, s(w * 0.6) * 14, 0], earL: [s(w * 2.2) * 5, 0, 0], earR: [s(w * 2.2 + 0.6) * 5, 0, 0] };
  }
}
export class Mouse {
  readonly g = new T.Group();
  private doll: Doll;
  private from = new T.Vector3();
  readonly to = new T.Vector3();
  private t = 9;
  private dur = 0.2;
  private deed: Deed = 'idle';
  private next: Deed = 'idle';
  private dt = 0;
  private now: Pose = {};
  private sq = 1;
  private sv = 0;
  private yaw = AZ;
  private aim = AZ;
  /** where it waits: beside the town, never in front of a lantern */ home: [number, number] = [0, 9.9];
  /** something is in the hand: it stays off the roofs, only the bell is still rung */ off = false;
  /** the plot it stands on: the roof there moves, and the mouse with it; -1: the ground */ on = -1;
  constructor(gltf: GLTF, tint: string, p: T.Object3D, x: number, z: number) {
    this.doll = new Doll(gltf, { tint, colour: 1, rough: 0.5 });
    this.doll.root.position.y = 0.9 * 1.02;
    const b = new T.Group();
    b.add(this.doll.root);
    this.g.add(b);
    b.scale.setScalar(1.57);
    mark(this.doll);
    p.add(this.g);
    this.from.set(x, 0, z);
    this.to.set(x, 0, z);
  }
  /** goes there in a bound and then does it */
  leap(i: number, then: Deed, dur = 0.18, x = 0, z = 0) {
    if (this.off && i > 0) [i, x, z] = [-1, ...this.home];
    // it stands there already: no bound on the spot
    if (i < 0 && this.on < 0 && Math.hypot(x - this.g.position.x, z - this.g.position.z) < 0.2 && then !== 'idle') return this.do(then);
    if (i === this.on && i >= 0 && this.t >= this.dur) return this.do(then);
    this.from.copy(this.g.position);
    this.on = i;
    if (i < 0) this.to.set(x, 0, z);
    this.t = 0;
    this.dur = dur;
    this.do('leap');
    this.next = then;
  }
  do(d: Deed) {
    this.deed = d;
    this.dt = 0;
  }
  get doing() {
    return this.deed;
  }
  /** roof: how high the place under it lies now */
  step(dt: number, now: number, roof: (i: number) => T.Vector3 | null, ground: (x: number, z: number) => number, air: boolean) {
    const f = this.g;
    this.t += dt;
    this.dt += dt;
    const p = this.on >= 0 ? roof(this.on) : null;
    if (p) this.to.copy(p);
    // the hill is round: neither foot is to go under
    else this.to.y = Math.max(ground(this.to.x, this.to.z), ground(this.to.x - 0.55, this.to.z), ground(this.to.x + 0.55, this.to.z), ground(this.to.x, this.to.z - 0.4)) + 0.05;
    const u = clamp(this.t / this.dur, 0, 1),
      px = f.position.x,
      pz = f.position.z,
      d = Math.hypot(this.to.x - this.from.x, this.to.z - this.from.z);
    f.position.lerpVectors(this.from, this.to, u);
    f.position.y += 4 * (0.9 + d * 0.16) * u * (1 - u) + high(this.deed, this.dt);
    if (u >= 1 && this.deed === 'leap') {
      this.do(this.next === 'idle' ? 'land' : this.next);
      this.sv -= 7;
    }
    if (air && this.on > 0 && u >= 1 && this.deed !== 'fly') this.do('fly');
    if (!air && this.deed === 'fly') this.do('land');
    if (LONG[this.deed] && this.dt > LONG[this.deed]) this.do('idle');
    if (this.off && this.on > 0 && !air && u >= 1) this.leap(-1, 'idle', 0.3, ...this.home);
    // home again when there is nothing to do, from a roof or from wherever it was
    if ((this.on >= 0 || Math.hypot(this.to.x - this.home[0], this.to.z - this.home[1]) > 0.1) && !air && u >= 1 && this.deed === 'idle' && this.dt > 0.45) this.leap(-1, 'idle', 0.34, ...this.home);
    this.sv += (-(this.sq - (u < 1 ? 1.14 : 1)) * 380 - this.sv * 16) * dt;
    this.sq = clamp(this.sq + this.sv * dt, 0.6, 1.4);
    f.scale.set(1 / Math.sqrt(this.sq), this.sq, 1 / Math.sqrt(this.sq));
    const mx = f.position.x - px,
      mz = f.position.z - pz;
    if (u < 1 && Math.hypot(mx, mz) > 0.02) this.aim = Math.atan2(mx, mz);
    else if (this.t > 0.5) this.aim = AZ;
    let a = this.aim - this.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    this.yaw += a * ek(14, dt);
    f.rotation.y = this.yaw;
    const want = pose(this.deed, this.dt, now);
    this.now = blend(this.now, want, ek(this.deed === 'ring' || this.deed === 'scratch' ? 40 : 18, dt));
    this.doll.set(add(this.now, {}));
  }
}
/** the two of them are marked in the picture itself; hill-ink lays one smooth line round whatever is marked */
function mark(d: Doll) {
  const m = d.mesh.material as T.MeshStandardNodeMaterial;
  m.blending = T.NoBlending;
  m.outputNode = vec4(output.rgb, 0);
}
interface Folk {
  /** which cloth */ c?: number;
  /** 0 indoors, 1 out */ s: number;
  x: number; z: number; y: number; tx: number; tz: number; ph: number; wait: number; run: number; h: number; up: number;
  /** on the way over from another head: seconds, below 0 still waiting */ leap?: number;
  from?: T.Vector3;
}
/** where they stand in front of their own house, to the right and towards the eye */
const DOOR = [[-1.15, 1.35], [1.2, 1.25], [0.05, 1.75]] as const;
const CAP = 240,
  MM = new T.Matrix4(),
  QQ = new T.Quaternion(),
  EE = new T.Euler(),
  AA = new T.Vector3(),
  CC = new T.Vector3();
export function makeFolk(p: T.Object3D, ground: (x: number, z: number) => number) {
  const m = flock(CAP),
    l: Folk[] = [],
    cloth = m.geometry.attributes.aK as T.InstancedBufferAttribute;
  let born = 0;
  cloth.setUsage(T.DynamicDrawUsage);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  p.add(m);
  const spot = (x: number, z: number): [number, number] => {
    const a = Math.random() * 6.283,
      r = 1.75 + Math.random() * 0.35,
      X = x + Math.cos(a) * r,
      Z = z + Math.sin(a) * r,
      d = Math.hypot(X / 10, Z / 8.8);
    return d > 1 ? [X / d, Z / d] : [X, Z];
  };
  return {
    l,
    /** n of them come out of the house that stands there */
    come(n: number, x: number, z: number) {
      for (let j = 0; j < n && l.length < CAP; j++) {
        const s = spot(x, z);
        l.push({ x: x + (s[0] - x) * 0.5, z: z + (s[1] - z) * 0.5, y: 0, tx: s[0], tz: s[1], ph: Math.random() * 6, wait: 0, run: 1.2 + Math.random(), up: 3 + Math.random() * 3, h: 0.3, s: 0.3 });
      }
    },
    /** n of them jump over from another head, one after the other */
    over(n: number, from: T.Vector3, homes: [number, number][]) {
      for (let j = 0; j < n && l.length < CAP && homes.length; j++) {
        const h = homes[(Math.random() * homes.length) | 0],
          s = spot(h[0], h[1]);
        l.push({ x: 0, z: 0, y: 0, tx: s[0], tz: s[1], ph: Math.random() * 6, wait: 0, run: 0, up: 0, h: 0, s: 1, leap: -0.3 - Math.random() * 2.2, from: from.clone().add(AA.set((Math.random() - 0.5) * 7, 1, (Math.random() - 0.5) * 7)) });
      }
    },
    hop(v: number) {
      for (const f of l)
        if (!f.h && f.leap === undefined) {
          f.up = v * (0.6 + Math.random() * 0.6);
          f.h = 0.02;
        }
    },
    /** gives back how many landed just now */
    step(dt: number, now: number, homes: [number, number][], trail: (x: number, y: number, z: number, r: number) => void, show = 2) {
      let k = 0,
        down = 0;
      for (const [j, f] of l.entries()) {
        // everybody keeps the cloth they came in
        cloth.setX(k, (f.c ??= born++ % 6));
        if (f.leap !== undefined && f.from) {
          f.leap += dt;
          if (f.leap < 0) continue;
          const u = clamp(f.leap / 1.45, 0, 1),
            y = mix(f.from.y, ground(f.tx, f.tz), u) + 26 * u * (1 - u);
          f.x = mix(f.from.x, f.tx, u);
          f.z = mix(f.from.z, f.tz, u);
          if (u >= 1) {
            f.leap = undefined;
            down++;
          }
          MM.compose(AA.set(f.x, y, f.z), QQ.setFromEuler(EE.set(u * 12.5, 0, 0)), CC.setScalar(mix(2.4, 1.3, Math.sqrt(u))));
          if (u < 1 && Math.random() < 0.13) trail(f.x, y, f.z, mix(0.4, 0.2, u));
          m.setMatrixAt(k++, MM);
          continue;
        }
        // show: 0 all are indoors, 1 three at every door and in front of its tile, 2 everybody is out and about
        const at = homes[j % (homes.length || 1)],
          slot = show === 1 && at ? DOOR[(j / homes.length) | 0] : undefined;
        f.s += ((show === 2 || slot ? 1 : 0) - f.s) * ek(show === 2 ? 7 : 16, dt);
        if (show < 2 && at) {
          if (slot) [f.tx, f.tz] = [at[0] + slot[0] * Math.cos(AZ) + slot[1] * Math.sin(AZ), at[1] - slot[0] * Math.sin(AZ) + slot[1] * Math.cos(AZ)];
          // whoever goes in is gone at the door
          if (f.s < 0.08) {
            [f.x, f.z] = at;
            f.h = f.up = 0;
            if (!slot) {
              f.wait = 0;
              [f.tx, f.tz] = at;
              continue;
            }
          }
          f.run = Math.max(f.run, slot && Math.hypot(f.tx - f.x, f.tz - f.z) > 1 ? 0.2 : 0);
        }
        const dx = f.tx - f.x,
          dz = f.tz - f.z,
          d = Math.hypot(dx, dz),
          v = f.run > 0 ? 4.6 : 1.35;
        f.run = Math.max(0, f.run - dt);
        if (d < 0.15 && show === 2) {
          f.wait -= dt;
          if (f.wait < 0) {
            f.wait = 0.4 + Math.random() * 2.5;
            if (homes.length) {
              const h = homes[(Math.random() * homes.length) | 0];
              [f.tx, f.tz] = spot(h[0], h[1]);
            }
          }
        } else if (!f.h && d > 0.05) {
          f.x += (dx / d) * v * dt;
          f.z += (dz / d) * v * dt;
        }
        f.up -= 26 * dt;
        f.h = Math.max(0, f.h + f.up * dt);
        if (!f.h) f.up = 0;
        const hop = d > 0.15 && !f.h ? Math.abs(Math.sin(now * (f.run ? 14 : 8) + f.ph)) * (f.run ? 0.34 : 0.12) : 0;
        MM.compose(AA.set(f.x, ground(f.x, f.z) + f.h + hop, f.z), QQ.setFromEuler(EE.set(f.h > 1 ? now * 6 + f.ph : 0, d > 0.15 ? Math.atan2(dx, dz) : AZ + Math.sin(now * 0.7 + f.ph) * 0.5, 0)), CC.setScalar(1.3 * f.s));
        m.setMatrixAt(k++, MM);
      }
      m.count = k;
      m.instanceMatrix.needsUpdate = cloth.needsUpdate = true;
      return down;
    },
  };
}
