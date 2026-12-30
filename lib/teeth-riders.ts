// The Road Has Teeth: Dora and Enzo in the car. Every move of the car has a pose of theirs; the ears, the tails and the scarf follow
// on their own springs.
import { abs, clamp } from './teeth-road.js';
import type { Game } from './teeth-game.js';
import { POSES, type Pose, type carFig } from './teeth-figures.js';

const ek = (k: number, dt: number) => 1 - Math.exp(-k * dt);
export class Riders {
  pose: Pose = { ...POSES.wait };
  /** how long each of these still lasts */ knockT = 0;
  spatT = 0;
  slingT = 0;
  springT = 0;
  slingDir = 1;
  private ear = 0;
  private earV = 0;
  private side = 0;
  private pv = 0;
  draw(car: ReturnType<typeof carFig>, g: Game, dt: number, now: number, sq: number) {
    const { pose } = this,
      c = g.c;
    this.knockT = Math.max(0, this.knockT - dt);
    this.spatT = Math.max(0, this.spatT - dt);
    this.slingT = Math.max(0, this.slingT - dt);
    this.springT = Math.max(0, this.springT - dt);
    let want: Pose = POSES.drive,
      dir = g.drift || 1;
    if (g.state === 'ready') want = POSES.wait;
    else if (g.fly) want = g.won ? POSES.won : g.state === 'over' ? POSES.lost : POSES.air;
    else if (g.state === 'over') want = POSES.lost;
    else if (g.spin > 0) {
      want = POSES.spin;
      dir = g.spinDir;
    } else if (g.pit > 0) want = POSES.fall;
    else if (this.spatT > 0) want = POSES.spat;
    else if (this.knockT > 0) want = POSES.knock;
    else if (g.hop) want = POSES.hop;
    else if (g.wind) want = POSES.wind;
    else if (this.springT > 0) want = POSES.spring;
    else if (g.drift) want = g.over > 0 && !g.walled ? POSES.scream : POSES.slide;
    else if (g.h > 1.2) want = POSES.air;
    else if (this.slingT > 0) {
      want = POSES.sling;
      dir = this.slingDir;
    } else if (g.boost > 0) want = POSES.boost;
    else if (g.tow > 0.25) want = POSES.tow;
    else if (g.chase?.on && g.chase.gap < 60) want = POSES.flee;
    const st = c.steerIn,
      lean = want.lean * dir + (want === POSES.drive || want === POSES.boost ? clamp(st * 0.25, -0.25, 0.25) : 0);
    pose.lean += (lean - pose.lean) * ek(12, dt);
    pose.look += (want.look * dir - pose.look) * ek(9, dt);
    for (const k of ['crouch', 'arms', 'back', 'nod', 'float', 'shake', 'hop'] as const)
      pose[k] += (want[k] - pose[k]) * ek(k === 'back' ? 9 : 11, dt);
    const side = clamp(c.ay * 0.05, -1, 1),
      target = clamp(
        -(g.vd - this.pv) * 0.02 +
          0.35 +
          g.vd * 0.0035 +
          (g.boost > 0 ? 0.4 : 0) +
          pose.crouch * 0.5 -
          clamp(g.vh * 0.012, -0.7, 0.5) -
          (g.pit > 0 || g.hop ? 0.6 : 0),
        -0.7,
        1.35,
      );
    this.pv += (g.vd - this.pv) * 0.2;
    this.earV += ((target - this.ear) * 160 - this.earV * 9) * Math.min(dt, 0.03);
    this.ear += this.earV * Math.min(dt, 0.03);
    this.side += (side - this.side) * ek(7, dt);
    const jit = Math.sin(now * 61) * 0.05 * pose.shake,
      hop = Math.abs(Math.sin(now * 9)) * 0.22 * pose.hop;
    for (const [who, k] of [
      [car.dora, 1],
      [car.enzo, 1.25],
    ] as const) {
      who.ears.forEach((e, i) => {
        const s = i ? 1 : -1;
        e.rotation.set(
          this.ear * k + Math.sin(now * 31 + i) * 0.03 * Math.min(1, g.vd / 60) + jit * 2,
          s * -0.25,
          -s * 0.34 - this.side * 0.5,
        );
      });
      who.tail.forEach((q, i) => {
        q.rotation.set(
          -0.25 + this.ear * 0.18 + Math.sin(now * 9 - i) * 0.08 + pose.float * 0.25,
          this.side * -0.4 + Math.sin(now * 7 - i * 0.8) * (0.12 + 0.25 * pose.hop),
          0,
        );
      });
      who.arms.forEach((q, i) => {
        const s = i ? 1 : -1;
        q.rotation.set(
          -0.1 - pose.arms * (pose.arms > 0 ? 1.9 : 0.8) + Math.sin(now * 21 + i * 2) * 0.35 * Math.max(0, pose.arms),
          0,
          s * -0.35 * Math.max(0, pose.arms),
        );
      });
    }
    // the end of the scarf: a wave runs down it, faster with speed; at rest it hangs
    car.dora.scarf.forEach((q, i) => {
      const f = Math.min(1, g.vd / 45);
      q.rotation.set(
        (i ? 0.1 : -0.75) * (1 - f) + (i ? 0 : 0.18 * f) + Math.sin(now * (6 + 12 * f) - i * 1.5) * (0.12 + 0.3 * f),
        Math.sin(now * (5 + 9 * f) - i * 1.2 + 1) * 0.22 + this.side * 0.4,
        Math.sin(now * 8 - i) * 0.25,
      );
    });
    const D = car.dora,
      Z = car.enzo;
    D.h.rotation.set(-0.06 + pose.nod + pose.back * -0.25 + jit, st * 0.34 + pose.look * 0.5, -st * 0.12);
    D.b.rotation.set(pose.back * 0.22 - pose.crouch * 0.22, 0, -this.side * 0.16 + st * 0.12);
    D.b.position.y = -pose.crouch * 0.16 + hop;
    D.b.scale.set(0.92, 0.92 * (1 - pose.crouch * 0.12 + sq * 0.6), 0.92);
    // Enzo hangs out into the bend while the slide lasts, floats off the plate in the air, kicks at rivals
    const R = car.enzoRoot;
    R.position.set(
      0.34 * (1 - abs(pose.lean)) - pose.lean * 0.95,
      0.98 - abs(pose.lean) * 0.28 + pose.float * 0.34 + hop * 1.4 - pose.crouch * 0.1,
      1.12 + pose.back * 0.2,
    );
    R.rotation.set(pose.back * 0.35 - pose.crouch * 0.35 - pose.float * 0.2, pose.lean * 0.5, pose.lean * 0.98 + jit);
    Z.h.rotation.set(pose.nod * 0.8, pose.lean * 0.2 + (this.pose.look > 2 ? pose.look : pose.look * 0.3), -pose.lean * 0.5);
    Z.b.scale.set(0.86, 0.86 * (1 + sq * 0.9 + pose.float * 0.08), 0.86);
  }
}
