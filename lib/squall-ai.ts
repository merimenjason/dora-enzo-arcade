// Squall: the bots that play Dora for tests/squall-bot.mjs. They press only what a player could press (they return a
// Pad) and find their way with the engine's own `plan`, so they go exactly where the marker says. No DOM.
import { CARRY_MAX, T_CLIMB, T_HOP, T_LONG, T_STEP, idlePad, type Pad, type SquallGame } from './squall-game.js';

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

/** shortest times from Dora's cell to every cell, and the first key towards each */
export function doraPaths(g: SquallGame) {
  const W = g.lv.bays, n = W * (g.lv.floors + 1), key = (b: number, f: number) => f * W + b, d = g.dora;
  const cost = new Array<number>(n).fill(Infinity), first = new Array<Pad | null>(n).fill(null), done = new Array<boolean>(n).fill(false);
  cost[key(d.b, d.f)] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && cost[i] < best) { best = cost[i]; u = i; }
    if (u < 0) break;
    done[u] = true;
    for (const [dx, dy] of DIRS) {
      const p = g.plan(dx, dy, { b: u % W, f: Math.floor(u / W) }); if (!p) continue;
      const c = cost[u] + (p.how === 'step' ? T_STEP : p.how === 'climb' ? T_CLIMB : p.how === 'hop' ? T_HOP : T_LONG) + 1, v = key(p.b, p.f);
      if (c < cost[v]) { cost[v] = c; first[v] = u === key(d.b, d.f) ? { ...idlePad(), left: dx < 0, right: dx > 0, up: dy > 0, down: dy < 0, jump: p.how === 'long' } : first[u]; }
    }
  }
  return { cost: (b: number, f: number) => cost[key(b, f)] ?? Infinity, first: (b: number, f: number) => first[key(b, f)] };
}

/** what Dora should press now: get under falling washing, take an armful to Enzo, or go for the most urgent washing */
export function doraPad(g: SquallGame): Pad {
  const d = g.dora, e = g.enzo;
  if (g.over || d.state !== 'idle') return idlePad();
  const paths = doraPaths(g);
  let pad: Pad | null = null, best = Infinity;
  const consider = (b: number, f: number, s: number) => { const c = paths.cost(b, f); if (c < Infinity && c + s < best && c > 0) { best = c + s; pad = paths.first(b, f); } };
  // the rain ends the round: with just time enough to reach Enzo, go
  const left = (g.lv.bays + 0.6 - g.front) / Math.max(1e-6, g.frontSpeed), home = paths.cost(e.b, e.f);
  if (d.carried.length) consider(e.b, e.f, d.carried.length >= CARRY_MAX ? -9999 : left < home * 2 + 240 ? -5000 : 60 * (CARRY_MAX - d.carried.length) + 40);
  if (d.carried.length < CARRY_MAX) for (const p of g.piecesOut()) {
    const f = p.state === 'falling' ? Math.max(0, Math.round(p.y - 0.5)) : p.f, t = (p.b - g.front) / Math.max(1e-6, g.frontSpeed);
    if (paths.cost(p.b, f) > t - 20) continue;
    consider(p.b, f, p.state === 'falling' ? -60 : 0.1 * t);
  }
  return pad ?? idlePad();
}

/** a human player in the bot: decides from what is on screen, presses `delay` ticks later, one thing at a time, and
 *  now and then presses the wrong way */
export class HumanDora {
  private queue: { at: number; pad: Pad }[] = [];
  constructor(private rnd: () => number, private delay: [number, number], private noise: number) {}
  pad(g: SquallGame): Pad {
    if (this.queue.length) return this.queue[0].at <= g.tick ? this.queue.shift()!.pad : idlePad();
    const out = idlePad(); if (g.dora.state !== 'idle') return out;
    let p = doraPad(g);
    if (!(p.left || p.right || p.up || p.down)) return out;
    if (this.rnd() < this.noise) p = p.left || p.right ? { ...p, left: !p.left, right: !p.right, jump: false } : { ...p, up: !p.up, down: !p.down };
    this.queue.push({ at: g.tick + this.delay[0] + Math.floor(this.rnd() * (this.delay[1] - this.delay[0] + 1)), pad: p });
    return out;
  }
}
