// Durian Runtuh: bots for tuning. They see what a player sees, through a reaction delay, and walk with some slop.
import { LORRY, MAX_PILE, TPS, rng, type DurianGame, type Input } from './durian-game.js';
/** `delay`: ticks before it notices; `greed`: the pile it takes back; `skill`: 0 to 1, how often it dodges and throws; `slop`: aim error in metres */
export interface Mind { delay: number; greed: number; skill: number; slop: number }
export const MINDS: Record<'casual' | 'steady' | 'sharp', Mind> = {
  casual: { delay: 30, greed: 4, skill: 0.45, slop: 0.7 }, steady: { delay: 18, greed: 7, skill: 0.8, slop: 0.35 }, sharp: { delay: 10, greed: 11, skill: 1, slop: 0.12 },
};
export function makeBot(m: Mind, seed: number) {
  const r = rng(seed * 31 + 5); let goal: { id: number; x: number; z: number } | null = null, think = 0; const mind = new Map<string, boolean>();
  const will = (k: string) => { if (!mind.has(k)) mind.set(k, r() < m.skill); return mind.get(k)!; };
  return (g: DurianGame): Input => {
    let act = false; const left = g.night.secs - g.t / TPS;
    for (const a of g.macs) if (a.state === 'chase' && a.t > m.delay && g.pile.length && Math.hypot(a.x - g.x, a.z - g.z) < 4 && will('m' + a.id)) act = g.target() !== null && g.t % 20 === 0;
    const head = (x: number, z: number): Input => { const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz); return d < 0.15 ? { x: 0, z: 0, act } : { x: dx / d, z: dz / d, act }; };
    for (const b of g.boars) if (Math.abs(b.z - g.z) < 1.2 && (b.state === 'warn' ? b.t > m.delay : b.state === 'charge') && will('b' + b.id)) return { x: 0, z: g.z >= b.z && g.z < 3.6 ? 1 : -1, act };
    for (const c of g.drops) if (c.kind === 'coconut' && c.t > m.delay && c.warn - c.t < 70 && Math.hypot(c.x - g.x, c.z - g.z) < 1.1 && will('c' + c.id)) return head(g.x + (g.x - c.x || 0.1) * 9, g.z + (g.z - c.z || 0.1) * 9);
    const home = Math.hypot(LORRY.x - g.x, LORRY.z - g.z) / 4.4;
    if (g.giving || g.pile.length >= Math.min(MAX_PILE, m.greed) || (g.pile.length && left < home + 2.5)) return head(LORRY.x + 0.9, LORRY.z + 0.9);
    if (--think <= 0 || (goal && !g.drops.some((d) => d.id === goal!.id))) {
      think = m.delay; goal = null; let bd = Infinity;
      for (const d of g.drops) {
        if (d.kind === 'coconut' || d.t < m.delay) continue; const dist = Math.hypot(d.x - g.x, d.z - g.z), time = (d.warn - d.t) / TPS;
        if (dist / 4.6 > time + 0.15) continue; const cost = d.warn - d.t - (d.kind === 'gold' ? 90 : 0) + dist * 3;
        if (cost < bd) { bd = cost; goal = { id: d.id, x: d.x + (r() - 0.5) * 2 * m.slop, z: d.z + (r() - 0.5) * 2 * m.slop }; }
      }
    }
    return goal ? head(goal.x, goal.z) : { x: 0, z: 0, act };
  };
}
export function playNight(make: (o: { seed: number; night: number; assist: boolean }) => DurianGame, m: Mind, seed: number, night: number, assist = true) {
  const g = make({ seed, night, assist }), b = makeBot(m, seed); while (!g.over) g.step(b(g)); return g;
}
