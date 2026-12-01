// Still Warm: bots for tuning. They see only what the picture shows (prints inside the circle, and a hiding place's own warmth when close), through a reaction delay and noise.
import { H, RANGE, TPS, W, rng, type Input, type Pt, type Spot, type StillWarmGame } from './still-warm-game.js';
/** delay: ticks before it acts on what it sees; noise: how badly it judges a colour; pause: share of the time it stands and looks; lamp: seconds without progress before it asks Enzo */
export interface Mind { delay: number; noise: number; pause: number; lamp: number }
export const MINDS: Record<'fumbler' | 'casual' | 'steady' | 'sharp', Mind> = { fumbler: { delay: 20, noise: 0.5, pause: 0.9, lamp: 40 }, casual: { delay: 15, noise: 0.22, pause: 0.5, lamp: 30 }, steady: { delay: 13, noise: 0.12, pause: 0.22, lamp: 60 }, sharp: { delay: 12, noise: 0.04, pause: 0.03, lamp: 999 } };
export function makeBot(m: Mind, seed: number) {
  const r = rng(seed * 977 + 5); let think = 0, look = 0, path: Pt[] = [], goal: Spot | null = null, act = 0, since = 0, team = 0; const tried = new Map<Spot, number>(), been: { x: number; y: number; t: number }[] = [];
  return (g: StillWarmGame): Input => {
    const done = g.home + g.following.length; if (done !== team) { team = done; since = g.t; goal = null; path = []; tried.clear(); look = g.t + m.delay; }
    if (g.pose) return {}; if (act && g.t >= act) { act = 0; if (goal) tried.set(goal, g.t); goal = null; path = []; return { act: true }; } if (act) return {};
    const hint = g.t - since > m.lamp * TPS && g.t % (TPS * 5) === 0 && !g.hintWait; if (g.hint) { const s = [...g.spots].sort((a, b) => Math.hypot(a.x - g.hint!.x, a.y - g.hint!.y) - Math.hypot(b.x - g.hint!.x, b.y - g.hint!.y))[0]; if (s !== goal && !s.decoy && g.t > g.hint.t + m.delay && !g.following.length) { goal = s; path = g.path(g, g.door(s)); } }
    if (g.t >= think) {
      think = g.t + m.delay + Math.floor(r() * 20); if (r() < m.pause * 0.4) look = g.t + Math.floor(r() * 80 * m.pause) + m.delay;
      const left = g.animals.length - g.home - g.following.length; if (g.following.length && (!left || m.noise > 0.1)) { path = g.path(g, { x: g.gate.x, y: g.gateY }); goal = null; }
      else if (!goal) {
        // a hiding place in the camera's range that looks used: try it. Otherwise follow the brightest prints, or wander.
        let best: Spot | null = null, bv = 0.1; for (const s of g.spots) { const d = Math.hypot(s.x - g.x, s.y - g.y); if (d > RANGE || g.t - (tried.get(s) ?? -1e9) < 14 * TPS) continue; const v = evidence(g, s) + (r() - 0.5) * 2 * m.noise * 0.6 - d / 2500 - (s.decoy && m.noise < 0.2 ? 0.6 : 0); if (v > bv) { bv = v; best = s; } } 
        let hot = 0.12, hp: Pt | null = null; for (let a = 0; a < 40; a++) { const q = { x: g.x + (r() - 0.5) * 2 * RANGE, y: g.y + (r() - 0.5) * 2 * RANGE }, d = Math.hypot(q.x - g.x, q.y - g.y); if (d > RANGE || d < 24 || q.x < 20 || q.y < 20 || q.x > W - 20 || q.y > H - 30 || g.hits(q.x, q.y, 6) || [...been].some((b) => g.t - b.t < 8 * TPS && Math.hypot(b.x - q.x, b.y - q.y) < 30) || g.animals.some((f) => f.state === 'follow' && Math.hypot(f.x - q.x, f.y - q.y) < 30)) continue; const v = g.seen(q.x, q.y, 5) + (r() - 0.5) * m.noise; if (v > hot) { hot = v; hp = q; } }
        if (best && (!hp || bv >= hot - 0.25)) { goal = best; path = g.path(g, g.door(best)); } else if (hp) path = g.path(g, hp);
        else if (!path.length) path = g.path(g, { x: 60 + r() * (W - 120), y: 50 + r() * (H - 110) });
      }
      been.push({ x: g.x, y: g.y, t: g.t }); if (been.length > 60) been.shift();
    }
    if (g.t < look) return { hint }; if (goal && g.near() === goal && m.noise < 0.4 && !goal.decoy && (g.stage.cold ? g.glow(goal) > 0.6 : g.stage.warmTrees ? !goal.who : g.glow(goal) < 0.3)) { tried.set(goal, g.t); goal = null; path = []; think = g.t + m.delay; return {}; } if (goal && g.near() === goal) { act = g.t + m.delay; return {}; }
    while (path.length && Math.hypot(path[0].x - g.x, path[0].y - g.y) < 3) path.shift(); if (!path.length) { if (goal && g.near() !== goal) { tried.set(goal, g.t); goal = null; } return { hint }; } return { x: path[0].x - g.x, y: path[0].y - g.y, hint };
  };
}
function evidence(g: StillWarmGame, s: Spot) { const d = g.door(s), v = Math.max(g.seen(d.x, d.y, 12), g.seen(s.x - 24, s.y, 5), g.seen(s.x + 24, s.y, 5)); if (s.spent) return 0; if (g.stage.cold && s.kind === 'stone') { if (Math.hypot(s.x - g.x, s.y - g.y) > 96) return v; const c = Math.max(0, -g.seen(s.x, s.y + 12, 16)); return c * 2 + (c ? 0.3 : 0) + (s.heat < 0.3 ? 0.2 : 0); }
  // a place that is stone cold shows dark, and the line beside Dora says so
  return !g.stage.warmTrees && !g.stage.cold && g.close(s) > 0.8 && g.glow(s) < 0.12 && !s.decoy ? 0 : g.close(s) > 0.8 && g.stage.warmTrees && s.kind === 'tree' ? (s.who ? 1.2 : v * 0.3) : v + (s.decoy ? 0 : g.glow(s) * 0.6); }
/** knows where everything is: used only to prove a stage can be won */
export function solver() { let path: Pt[] = []; return (g: StillWarmGame): Input => { const a = g.animals.find((q) => q.state !== 'follow' && q.state !== 'home'); if (g.pose) return {}; if (a?.spot && a.state === 'hide') { if (g.near() === a.spot) return { act: true }; if (g.t % 20 === 0 || !path.length) path = g.path(g, g.door(a.spot)); } else if (!a) { if (g.t % 20 === 0 || !path.length) path = g.path(g, { x: g.gate.x, y: g.gateY }); } else path = []; while (path.length && Math.hypot(path[0].x - g.x, path[0].y - g.y) < 3) path.shift(); return path.length ? { x: path[0].x - g.x, y: path[0].y - g.y } : {}; }; }
export function play(g: StillWarmGame, bot: (g: StillWarmGame) => Input) { while (!g.over) { const i = bot(g), d = Math.hypot(i.x ?? 0, i.y ?? 0) || 1; g.step({ ...i, x: (i.x ?? 0) / d, y: (i.y ?? 0) / d }); } return g; }
