// Definitely Not Sheep: the pens of the camp. No beast opens them: the flock keeps still, and Enzo goes in on tiptoe and lifts the latch
// from inside. Whoever moves calls him back.
import { SNAKE } from './sheep-beast.js';
import { place, type Door, type Field } from './sheep-field.js';
import { awake } from './sheep-sleep.js';
import { openDoor, type Game } from './sheep-game.js';

const { hypot, min } = Math;
export interface Sneak {
  /** which door */ i: number;
  t: number;
  T: number;
  x: number;
  y: number;
  z: number;
}
/** the nearest latch that is still shut, and how far off */
export function latchNear(g: Pick<Game, 'f' | 'p'>): { i: number; d: number } | null {
  let o: { i: number; d: number } | null = null;
  g.f.doors.forEach((q, i) => {
    const d = hypot(q.x - g.p.x, q.z - g.p.z);
    if (q.how === 'latch' && !q.open && !q.bolt && (!o || d < o.d)) o = { i, d };
  });
  return o;
}
/** from so near he goes */
export const reachOf = (g: Game) => (g.b.on ? 19 : g.R + 13);
/** where he stands to lift it */
export const inside = (f: Field, o: Door) => {
  const b = f.barns.find((q) => f.doors[q.door] === o)!;
  return place(b, b.hx - 2.4, 0);
};
export function latch(g: Game, dt: number) {
  const { p, b } = g,
    quiet = hypot(p.vx, p.vz) < 2.5 && !g.inp.x && !g.inp.z && g.drop <= 0 && !g.out && !g.road.fell && (!b.on || (b.kind === SNAKE && !b.deed && b.t > b.T));
  g.still = quiet ? g.still + dt : 0;
  const s = g.sneak;
  if (s) {
    s.t += dt;
    // not while one of them looks on
    const ok = quiet && !awake(g, g.f.doors[s.i].x, g.f.doors[s.i].z, 30);
    if (ok && s.t < s.T) return;
    if (ok) openDoor(g, s.i);
    g.sneak = null;
    // back up to where he sits
    g.enzo.up = 0;
    return;
  }
  if (g.still < 0.3) return;
  const o = latchNear(g);
  if (!o || o.d > reachOf(g) || awake(g, g.f.doors[o.i].x, g.f.doors[o.i].z, 30)) return;
  const e = g.enzo,
    to = inside(g.f, g.f.doors[o.i]);
  g.sneak = { i: o.i, t: 0, T: Math.max(2, min(2.5, 1.3 + hypot(to.x - e.x, to.z - e.z) / 18)), x: e.x, y: e.y, z: e.z };
  g.ev.push({ type: 'sneak', i: o.i });
}
/** what he makes of it, at each pen something else: over the top, under it, stuck on top of it, the key in his mouth, asleep inside */
export type How = 'over' | 'under' | 'stuck' | 'key' | 'nap';
const TURNS: How[] = ['over', 'under', 'stuck', 'nap', 'key'];
/** where he is on his way in: down from where he sat, on tiptoe, and then his own way through the wall */
export function tiptoe(g: Game): { x: number; y: number; z: number; yaw: number; how: How; /** 0..1 of what is special about it */ k: number } {
  const s = g.sneak!,
    o = g.f.doors[s.i],
    how = TURNS[s.i % TURNS.length],
    // with a key one goes to the door like anybody else
    to = how === 'key' ? { x: o.x + Math.cos(o.yaw) * 2.6, z: o.z + Math.sin(o.yaw) * 2.6 } : inside(g.f, o),
    far = hypot(to.x - s.x, to.z - s.z) || 1,
    // so far along stands the wall
    at = Math.max(0.3, 1 - 2.6 / far),
    t = s.t / s.T,
    down = 1 - min(1, s.t / 0.45),
    hop = Math.abs(Math.sin(s.t * 11)) * 0.35,
    part = (a: number, b: number) => min(1, Math.max(0, (t - a) / (b - a)));
  let u = part(0, 0.8),
    y = hop,
    k = 0;
  if (how === 'under') {
    // flat on his belly, and for a moment there is only a bump in the grass
    u = part(0, 0.42) * (at - 2.4 / far) + part(0.42, 0.86) * (1 - at + 2.4 / far);
    k = Math.sin(part(0.36, 0.92) * Math.PI);
    y = hop * (1 - k) - 3.4 * min(1, k * 1.5);
  } else if (how === 'stuck') {
    // up he gets; on top he hangs over it and kicks
    u = part(0, 0.4) * at + part(0.8, 0.95) * (1 - at);
    k = part(0.36, 0.42) * (1 - part(0.8, 0.86));
    y = t < 0.8 ? hop * (1 - part(0.28, 0.4)) + 4.4 * Math.sin((part(0.26, 0.4) * Math.PI) / 2) + k * 0.25 * Math.sin(s.t * 26) : 4.4 * (1 - part(0.8, 0.95) ** 2);
  } else if (how === 'over' || how === 'nap') {
    u = part(0, how === 'nap' ? 0.55 : 0.8);
    const over = min(1, Math.max(0, (u - 0.62) / 0.34));
    if (over > 0 && over < 1) y = Math.sin(over * Math.PI) * 5.6;
    // so warm in there
    if (how === 'nap') k = part(0.56, 0.62);
  } else k = 1;
  return { x: s.x + (to.x - s.x) * u, z: s.z + (to.z - s.z) * u, y: y + s.y * down * down, yaw: Math.atan2(to.z - s.z, to.x - s.x), how, k };
}
