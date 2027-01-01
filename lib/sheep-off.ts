// Definitely Not Sheep: off the end of a place that lies on an island. There is no road, only a board to jump from: everybody runs out on to
// it, becomes the crane by itself, and glides over the sea to the next mountain. Nobody steers and nobody can fall short.
import { CRANE, smooth } from './sheep-beast.js';
import type { Spot } from './sheep-field.js';
import { COME, HERD, LEAP, NONE, form, pour, type Game, type Input } from './sheep-game.js';

const { sin, cos, min, max, sqrt, PI } = Math;
export interface Off extends Spot {
  r: number;
}
/** how long they run up, how long they are in the air, and how long they stand there before the card comes */
const RUN = 1.25,
  AIR = 4.6,
  REST = 1.2;
export const OFF = RUN + AIR + REST;
/** how far one has got through the air, 0 to 1; -1 = not in it */
export const gone = (g: Game) => (g.place.off && g.out > RUN && g.out < RUN + AIR ? (g.out - RUN) / AIR : -1);
/** One tick of it. The way is a line from where the board ends to the middle of the other island, and the height an arc over it */
export function off(g: Game, dt: number): Input {
  const { a, b, p, f } = g,
    to = g.place.off!,
    e = f.gate,
    was = g.out;
  g.out += dt;
  f.gate.pass = true;
  if (g.out < RUN) return { ...NONE, x: e.ux, z: e.uz + (e.z - p.z) * 0.12, hold: false };
  if (was < RUN) {
    // whoever is still on the way is with them now
    for (let i = 0; i < a.n; i++)
      if (a.st[i] === COME || a.st[i] === LEAP) {
        a.st[i] = HERD;
        a.mine[i] = 1;
        a.tag[i] = 0;
      }
    Object.assign(g, { kind: CRANE, offx: p.x, offz: p.z, spent: false });
    if (b.on && b.kind !== CRANE) pour(g);
    if (!b.on) form(g, CRANE);
    b.deed = CRANE + 1;
    b.dt = 0;
    g.ev.push({ type: 'flap', n: g.count });
  }
  const u = min(1, (g.out - RUN) / AIR);
  if (u < 1) return { ...NONE, x: 1, hold: true };
  if (was < RUN + AIR) {
    Object.assign(b, { deed: 0, alt: 0, altv: 0, gust: 0, cool: 0.3, sqv: -8 });
    g.safe = { x: to.x, z: to.z };
    g.ev.push({ type: 'touch', n: b.n });
  }
  if (was < OFF && g.out >= OFF) g.ev.push({ type: 'gate' });
  return { ...NONE, hold: true };
}
/** and what the bird does meanwhile */
export function glide(g: Game, dt: number) {
  const { b, p } = g,
    to = g.place.off!,
    u = min(1, max(0, (g.out - RUN) / AIR)),
    // away at once, and slowly down at the end
    k = u + 0.12 * sin(u * PI) * (1 - u),
    x = g.offx + (to.x - g.offx) * k,
    z = g.offz + (to.z - g.offz) * k,
    vx = (x - p.x) / dt,
    vz = (z - p.z) / dt;
  Object.assign(p, { x, z, vx, vz, yaw: Math.atan2(to.z - g.offz, to.x - g.offx) });
  b.alt = 17 * sqrt(max(0, sin(min(1, u * 1.04) * PI))) * (1 - 0.35 * smooth(u)) + 1.4 * sin(g.out * 2.2) * sin(u * PI);
  b.altv = 0;
  // three great beats, a long glide, and it brakes before the ground
  b.P.beat = u < 0.34 ? cos(u * 8.8 * PI) : u > 0.86 ? sin(g.out * 17) * 0.8 : 0.14 + 0.14 * sin(g.out * 3);
}
