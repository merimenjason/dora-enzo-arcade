// Definitely Not Sheep: the way home, over every place there has been. From cloud to cloud: behind each of them lies the next place, and
// one crosses it from the end to the beginning. The arrows lean it a little to all sides; nobody can fall, nobody can miss.
import { clamp, smooth } from './sheep-beast.js';
import type { Game, Input } from './sheep-game.js';
import type { Body } from './sheep-high.js';

const { sin, cos, min, max, hypot, atan2, exp, PI } = Math;
/** over this place, from here to there, in so many seconds */
interface Leg {
  id: number;
  a: [number, number];
  b: [number, number];
  T: number;
  /** slowly at first: there is somebody to be seen */ slow?: number;
  /** so high the ground is there, at the beginning and at the end */ h?: [number, number];
}
export const LEGS: Leg[] = [
  { id: 10, a: [0, 0], b: [10, -150], T: 5.4 },
  // (from the gate, where one of them is still holding a door)
  { id: 9, a: [2, -236], b: [14, 60], T: 6.2, slow: 0.62 },
  { id: 8, a: [-14, 150], b: [12, -150], T: 5.4, h: [-16, 46] },
  { id: 7, a: [150, 34], b: [-150, 6], T: 5.4 },
  { id: 6, a: [142, 14], b: [-142, 30], T: 5.2 },
  { id: 5, a: [150, 10], b: [-150, 26], T: 5.2 },
  { id: 4, a: [96, 62], b: [-96, -30], T: 4.8 },
  { id: 3, a: [10, 130], b: [-10, -130], T: 5, h: [36, 0] },
  { id: 2, a: [146, 24], b: [-146, 10], T: 5 },
  // (it comes down where nothing stands for as far as it is wide)
  { id: 1, a: [136, -14], b: [10, 32], T: 7.4 },
];
export interface Flight {
  leg: number;
  /** seconds over this place */ t: number;
  /** all of it, 0..1 */ u: number;
  /** leaned to the side, and up */ x: number;
  y: number;
  vx: number;
  vy: number;
  /** X: it dips one wing and then the other; seconds since then */ wave: number;
  /** where it left the ground */ x0: number;
  z0: number;
}
export const makeFlight = (x: number, z: number): Flight => ({ leg: 0, t: 0, u: 0, x: 0, y: 0, vx: 0, vy: 0, wave: 9, x0: x, z0: z });
/** the ground below it */
export function below(q: Flight): number {
  const { h, T } = LEGS[q.leg];
  return h ? h[0] + (h[1] - h[0]) * min(1, q.t / T) : 0;
}
/** so high it goes, and so far before a cloud everything is white */
const HIGH = 30;
export const CLOUD = 0.42;
/** how white it is: 1 = nothing else to be seen */
export function white(q: Flight): number {
  const { T } = LEGS[q.leg],
    last = q.leg === LEGS.length - 1;
  return max(q.leg ? 1 - smooth((q.t - 0.12) / CLOUD) : 0, last ? 0 : smooth((q.t - T + CLOUD + 0.08) / CLOUD));
}
/** over the one with the door it stays low, and one looks at both of them */
const close = (q: Flight) => (LEGS[q.leg].slow ? 1 - smooth((q.t - 2) / 1.6) : 0);
export function steer(q: Flight, o: Body, inp: Input, dt: number, g: Game) {
  const last = LEGS.length - 1;
  q.t += dt;
  if (q.t >= LEGS[q.leg].T && q.leg < last) {
    q.leg++;
    q.t = 0;
    g.ev.push({ type: 'cloud', i: LEGS[q.leg].id });
  }
  q.wave += dt;
  if (inp.deed && q.wave > 0.9) q.wave = 0;
  const { a, b, T, slow = 0 } = LEGS[q.leg],
    home = q.leg === last,
    first = !q.leg,
    u = min(1, q.t / T),
    // away slowly, and down slowly
    k = first ? u * u : home ? 1 - (1 - u) ** 1.8 : u * (1 - slow * (1 - u)),
    ax = first ? q.x0 : a[0],
    az = first ? q.z0 : a[1],
    dx = b[0] - ax,
    dz = b[1] - az,
    l = hypot(dx, dz) || 1,
    down = home ? 1 - smooth((u - 0.55) / 0.45) : 1,
    e = 1 - exp(-dt * 3.2),
    // to the right on the screen is right, whichever way it flies
    side = Math.abs(dx) > Math.abs(dz) ? inp.z : inp.x,
    up = Math.abs(dx) > Math.abs(dz) ? 0 : -inp.z * 0.5;
  q.vx += (side * 26 - q.vx) * e;
  q.vy += (up * 22 - q.vy) * e;
  q.x = clamp(q.x + q.vx * dt, -30, 30) * (home ? 1 - 0.03 * (1 - down) : 1);
  q.y = clamp(q.y + q.vy * dt, -10, 12) * down;
  const wide = Math.abs(dx) > Math.abs(dz),
    P = o.P;
  P.x = ax + dx * k + (wide ? 0 : q.x * down);
  P.z = az + dz * k + (wide ? q.x * down : 0);
  P.yaw = atan2(dz, dx) + (wide ? -Math.sign(dx) : 1) * q.vx * 0.004 * (wide ? -1 : 1);
  // (an arrow dips a wing, and X dips both)
  const dip = q.wave < 1.5 ? 0.5 * sin((q.wave / 1.5) * 2 * PI) * down : 0;
  P.roll = -q.vx * 0.016 * (wide ? -Math.sign(dx) : 1) + dip;
  P.y = below(q) + (first ? HIGH * smooth(u * 1.25) : HIGH * (1 - 0.3 * close(q))) * down + q.y + 1.8 * sin(g.time * 1.9) * down;
  P.fly = first ? smooth(u * 3) : home ? smooth(down * 3) : 1;
  // great slow beats, and between them it glides
  const c = (g.time * 0.62) % 1;
  P.beat = first && u < 0.6 ? cos(g.time * 5.2) : home && u > 0.6 ? 0.7 * sin(g.time * 8) * down : c < 0.62 ? cos((c / 0.62) * 2 * PI) * 0.8 : 0.8 - 0.55 * sin(((c - 0.62) / 0.38) * PI);
  P.pitch = first ? 0.22 * sin(u * PI) : home ? 0.16 * sin(clamp((u - 0.5) * 2, 0, 1) * PI) : 0.03 * sin(g.time);
  P.head = 0.12 * sin(g.time * 0.9);
  // it looks down at whoever stands there
  P.look = 0.35 * sin(g.time * 0.7);
  q.u = (q.leg + u) / LEGS.length;
}
export function flightAt(q: Flight, o: Body, tall: number) {
  const { a, b } = LEGS[q.leg],
    wide = q.leg > 0 && Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]),
    home = q.leg === LEGS.length - 1 ? smooth((q.t / LEGS[q.leg].T - 0.5) * 2) : 0,
    { P } = o;
  const H = below(q),
    c = close(q);
  // (away from the camera it would be nothing but a back: so one goes round to its side)
  const turn = wide ? 0 : 0.95 * (q.leg ? 1 : smooth(q.t / 2.2));
  // (and a little of what lies ahead)
  const on = wide ? -8 : 16 * Math.sign(b[1] - a[1]);
  return { turn, x: P.x + (wide ? -12 * (1 - home) : 0) + 7 * c, y: (H + (P.y - H) * 0.62 + tall * 0.22) * (1 - 0.06 * c), low: H, z: P.z + on * (1 - home) - 22 * c, half: tall * (0.72 - 0.16 * c) + 26 - 10 * home - 9 * c, pit: 0.4 - 0.12 * home, k: q.t < 0.1 ? 60 : 3 };
}
