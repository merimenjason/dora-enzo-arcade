// Definitely Not Sheep: what only the strike of the snake reaches. It stands on a needle of rock in the middle of a hole, or lies on the
// nose of somebody asleep, and the head goes out, takes hold of it and pulls.
import { SNAKE } from './sheep-beast.js';
import type { Spot } from './sheep-field.js';
import { leap } from './sheep-flock.js';
import { COME, freed, openDoor, wrap, type Game } from './sheep-game.js';
import { ring } from './sheep-rest.js';

const { hypot, atan2, cos, sin, abs, max } = Math;
export interface HookDef extends Spot {
  /** chain: a sheep, and all that hold on to it. rope: rings that bell. lever: draws the bolt of a door. key: opens the lock of a door. shield: a whole row of them */
  kind: 'chain' | 'rope' | 'lever' | 'key' | 'shield';
  /** which bell, which door */ of?: number;
  /** a key lies on this one's nose: pack and wolf */ nose?: [number, number];
}
export interface Hook extends HookDef {
  done: boolean;
  /** seconds since the teeth closed on it */ t: number;
  /** whoever hangs on to it: the first of them, and how many */ from: number;
  n: number;
  out: number;
}
export const makeHook = (q: HookDef): Hook => ({ ...q, done: false, t: 0, from: 0, n: 0, out: 0 });
/** so far the head goes */
export const reach = (g: Game) => (7 + g.b.q!.r * 5) * (g.gear.rattle ? 1.33 : 1);
/** what the head would get now, the one it looks at first */
export function hookNear(g: Game, look = g.p.yaw, more = 0): Hook | null {
  const { b, p } = g;
  if (!g.hooks.length || !b.on || (b.kind !== SNAKE && !b.all) || b.alt > 0 || !b.q) return null;
  let d = reach(g) + b.q.r * 2 + 2 + more,
    o: Hook | null = null;
  for (const h of g.hooks) {
    if (h.done) continue;
    const e = hypot(h.x - p.x, h.z - p.z) * (1 + 0.4 * abs(wrap(atan2(h.z - p.z, h.x - p.x) - look)));
    if (e < d) {
      d = e;
      o = h;
    }
  }
  return o;
}
export function hooks(g: Game, dt: number) {
  const { a, f } = g;
  for (const h of g.hooks) {
    if (h.nose && !h.done) {
      const w = g.packs[h.nose[0]]?.w[h.nose[1]];
      if (w) Object.assign(h, { x: w.x + cos(w.yaw) * 2.6, z: w.z + sin(w.yaw) * 2.6 });
    }
    // hanging down into the hole, one at the tail of the other
    for (let i = h.out; i < h.n; i++) {
      const k = h.from + i;
      a.x[k] = h.x + (i ? 2.7 + 0.12 * sin(g.time * 1.6 + i) : 0);
      a.z[k] = h.z + (i ? 0.5 * sin(g.time * 1.3 - i * 0.5) : 0);
      a.y[k] = i ? 1.6 - i * 1.5 : 2.1;
      a.yaw[k] = i ? 0 : g.time * 0.4;
      a.go[k] = i ? 0.5 : 0;
      a.ph[k] += dt * 5;
      a.vx[k] = a.vz[k] = a.vy[k] = 0;
    }
    if (!h.done) continue;
    const was = h.t;
    h.t += dt;
    // plop, plop, plop: the whole chain comes up
    while (h.out < h.n && h.t > 0.16 + h.out * 0.11) {
      const k = h.from + h.out++;
      a.y[k] = max(0, a.y[k]);
      freed(g, k);
      a.st[k] = COME;
      leap(g, k);
      g.ev.push({ type: 'pluck', x: h.x, z: h.z, i: h.out });
    }
    if (h.kind === 'rope' && was < 0.3 && h.t >= 0.3) ring(g, h.of ?? 0, true);
    if ((h.kind === 'lever' && was < 0.45 && h.t >= 0.45) || (h.kind === 'key' && was < 0.55 && h.t >= 0.55)) {
      const o = f.doors[h.of ?? 0];
      o.bolt = false;
      g.ev.push({ type: 'unbolt', i: h.of ?? 0, x: o.x, z: o.z });
      // a lever that can be seen to do something: the whole gate goes over
      if (h.kind === 'lever' && !o.open) openDoor(g, h.of ?? 0);
    }
  }
}
