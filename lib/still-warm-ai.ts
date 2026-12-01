// Still Warm: bots for tuning. They see only what the picture shows (prints inside the circle, and a hiding place's own warmth within reach), through a reaction delay and noise.
import { H, RANGE, REACH, TPS, W, rng, type Input, type Print, type Pt, type Spot, type StillWarmGame } from './still-warm-game.js';
/** delay: ticks before it acts on what it sees; noise: how badly it judges a colour or a toe; pause: share of the time it stands and looks; lamp: seconds without progress before it asks Enzo */
export interface Mind { delay: number; noise: number; pause: number; lamp: number }
export const MINDS: Record<'fumbler' | 'casual' | 'steady' | 'sharp', Mind> = { fumbler: { delay: 20, noise: 0.5, pause: 0.9, lamp: 40 }, casual: { delay: 15, noise: 0.22, pause: 0.5, lamp: 30 }, steady: { delay: 13, noise: 0.12, pause: 0.22, lamp: 60 }, sharp: { delay: 12, noise: 0.04, pause: 0.03, lamp: 999 } };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
/** walks a path, and gives up on it if it makes no headway */
function walker() { let path: Pt[] = []; return { get on() { return path.length > 0; }, stop() { path = []; }, to(g: StillWarmGame, p: Pt) { path = g.path(g, p); }, move(g: StillWarmGame): Pt | null { while (path.length && dist(path[0], g) < 3) path.shift(); return path.length ? { x: path[0].x - g.x, y: path[0].y - g.y } : null; } }; }
/** the tracker: picks the newest trail in the circle, follows its toes from print to print, and knocks where it ends if the place there shows somebody. With no trail in sight it looks into the nearest place it has not seen. */
export function makeBot(m: Mind, seed: number) {
  const r = rng(seed * 977 + 5), feet = walker(); let think = 0, look = 0, act: { at: number; s: Spot } | null = null, since = 0, team = 0, cur: Print | null = null, hinted: Spot | null = null, beyond: Pt | null = null, searching: Pt | null = null, lost = 0;
  const checked = new Set<Spot>(), bad = new Map<Print, number>(), done = new Set<Print>(), tried = new Map<Spot, number>(), seenAt = new Map<number, number>();
  // a colour once misjudged stays misjudged: it commits to its mistakes as people do
  const warm = (p: Print) => { let n = bad.get(p); if (n === undefined) { n = (r() - 0.5) * m.noise; bad.set(p, n); } return p.v + n; };
  const ahead = (p: Print, q: Print) => { const d = dist(p, q); return d > 1 && d < 62 ? ((q.x - p.x) * Math.sin(p.a) - (q.y - p.y) * Math.cos(p.a)) / d : -2; };
  // newest prints at a door point away from it: it slept here and went on
  const left0 = (s: Spot, vis: Print[]) => { const by = vis.filter((p) => p.k === 'paw' && dist(p, { x: s.x, y: s.y + 12 }) < 58), v = Math.max(0, ...by.map((p) => p.v)), top = by.filter((p) => p.v > v - 0.07); if (!top.length) return false; let out = 0; for (const p of top) { const d = dist(p, { x: s.x, y: s.y + 12 }) || 1; out += ((p.x - s.x) * Math.sin(p.a) - (p.y - s.y - 12) * Math.cos(p.a)) / d; } return out / top.length > 0.15; };
  const drop = (p: Print | null) => { if (!p) return; const line = [p]; done.add(p); while (line.length) { const q = line.pop()!; for (const o of bad.keys()) if (!done.has(o) && dist(o, q) < 40 && q.v - o.v > -0.02 && q.v - o.v < 0.09 && ahead(o, q) > 0.1) { done.add(o); line.push(o); } } };
  return (g: StillWarmGame): Input => {
    const n = g.home + g.following.length; if (n !== team) { team = n; since = g.t; if (cur && g.spots.some((q) => q.spent && dist(q, cur!) < 70 && dist(q, g) < 80)) drop(cur); cur = null; hinted = null; beyond = null; searching = null; feet.stop(); look = g.t + m.delay + 10; }
    if (g.pose) return {}; if (act && g.t >= act.at) { const s = act.s; act = null; if (g.near() === s) { tried.set(s, g.t); feet.stop(); if (!s.who) { drop(cur); cur = null; } return { act: true }; } } if (act) return {};
    const hint = g.t - since > m.lamp * TPS && g.t % (TPS * 5) === 0 && !g.hintWait && n < g.animals.length; if (g.hint && g.t > g.hint.t + m.delay) { const s = [...g.spots].sort((a, b) => dist(a, g.hint!) - dist(b, g.hint!))[0]; if (!s.decoy && s !== hinted && n < g.animals.length) { hinted = s; tried.delete(s); feet.to(g, g.door(s)); } }
    if (g.t >= think) {
      think = g.t + m.delay + Math.floor(r() * 10); if (r() < m.pause * 0.3) look = g.t + Math.floor(r() * 80 * m.pause) + m.delay;
      seenAt.set(Math.floor(g.x / 60) * 100 + Math.floor(g.y / 60), g.t);
      for (const q of g.spots) if (g.close(q) && (!g.shows(q) || (g.stage.glide && left0(q, g.prints.filter((p) => dist(p, g) < RANGE))))) checked.add(q); else if (g.close(q) && g.near() !== q) checked.delete(q); if (r() < 0.002) checked.clear(); const open = (q: Spot) => !q.decoy && !q.spent && !checked.has(q) && !tried.has(q) && !g.close(q);
      const vis = g.prints.filter((p) => p.v > 0.06 && dist(p, g) < RANGE), left = g.animals.length - n; vis.forEach(warm); const s = g.near();
      if (!left) feet.to(g, { x: g.gate.x, y: g.gateY });
      else if (hinted) { if (s === hinted) act = { at: g.t + m.delay, s: hinted }; else if (!feet.on) feet.to(g, g.door(hinted)); if (act || tried.has(hinted)) hinted = null; }
      else {
        const fit = (q: Print) => { const k = ahead(cur!, q), drip = cur!.k === 'drip' || q.k === 'drip'; return k > -2 && !done.has(q) && q !== cur && (drip ? q.v > cur!.v - 0.01 : k > 0.25 && q.v > cur!.v - (g.stage.rain ? 0.6 : 0.14) || q.v > cur!.v + 0.012 && k > -0.8) ? warm(q) - dist(q, cur!) / 400 + Math.max(0, k) * 0.15 : -9; };
        if (cur && r() < m.noise * 0.12) { cur = null; }
        if (!cur) { let b: Print | null = null, bv = 0.12; for (const p of vis) if (!done.has(p) && warm(p) - dist(p, g) / 1500 > bv) { bv = warm(p) - dist(p, g) / 1500; b = p; } if (b) { cur = b; beyond = null; searching = null; } }
        // step along the toes as far as the circle shows
        let end = false; if (cur) { for (let k = 0; k < 40; k++) { let b: Print | null = null, bv = -1; for (const q of vis) { const f = fit(q); if (f > bv) { bv = f; b = q; } } if (!b) { end = true; break; } done.add(cur); cur = b; if (dist(cur, g) > RANGE - 20) break; } }
        if (cur) {
          const near = dist(cur, g) < 34; const c = cur;
          if (end && near && s && !s.decoy && g.shows(s) && dist(s, c) < 62 && (r() < m.noise * 0.4 || g.stage.cold || cur.k === 'drip' || !left0(s, vis)) && g.t - (tried.get(s) ?? -1e9) > 14 * TPS) act = { at: g.t + m.delay, s };
          else if (g.stage.glide && near && s && g.shows(s) && dist(s, c) < 80 && left0(s, vis)) { // slept in and left: remember the tree, then walk the way its newest toes point
            const by = vis.filter((p) => dist(p, { x: s.x, y: s.y + 12 }) < 85).sort((a, b) => b.v - a.v), p = by[0]; by.forEach((q) => { if (q.v > 0.06) done.add(q); }); checked.add(s); cur = null; const t = g.spots.filter((q) => q !== s && !tried.has(q)).map((q) => ({ q, k: ((q.x - s.x) * Math.sin(p.a) - (q.y - s.y) * Math.cos(p.a)) / dist(q, s) })).filter((o) => o.k > 0.9).sort((a, b) => dist(a.q, s) - dist(b.q, s))[0]; if (t) { beyond = g.door(t.q); feet.to(g, beyond); } else feet.stop(); }
          else if (end && near) { // look into the place it ends at, or cross the water, or find the tree the toes point to
            const at = g.spots.filter((q) => !q.decoy && !q.spent && dist(q, c) < 66 && g.gap(q) > REACH && !tried.has(q)).sort((a, b) => dist(a, c) - dist(b, c))[0];
            if (at) { if (!feet.on || lost !== g.spots.indexOf(at)) { lost = g.spots.indexOf(at); feet.to(g, g.door(at)); if (!feet.on) tried.set(at, g.t); } }
            else { drop(c); cur = null; if (g.stage.glide) { const dx = Math.sin(c.a), dy = -Math.cos(c.a); const t = g.spots.filter((q) => !tried.has(q) && dist(q, c) > 60).map((q) => ({ q, k: ((q.x - c.x) * dx + (q.y - c.y) * dy) / dist(q, c) })).filter((o) => o.k > 0.94).sort((a, b) => dist(a.q, c) - dist(b.q, c))[0]; if (t && c.v > 0.3) beyond = g.door(t.q); } else if (g.map.some((l) => l.includes('~'))) beyond = { x: Math.max(40, Math.min(W - 40, c.x + Math.sin(c.a) * 150)), y: Math.max(40, Math.min(H - 60, c.y - Math.cos(c.a) * 150)) }; if (beyond) feet.to(g, beyond); }
          } else feet.to(g, c);
        } else if (s && !s.decoy && g.shows(s) && g.t - (tried.get(s) ?? -1e9) > 14 * TPS && (r() < m.noise * 0.05 || (!g.stage.cold && !left0(s, vis)))) act = { at: g.t + m.delay, s };
        else if (!feet.on && g.spots.some(open) && r() > 0.2) feet.to(g, g.door(g.spots.filter(open).sort((a, b) => dist(a, g) - dist(b, g))[0]));
        else if (!feet.on) { // nothing in the circle: walk to ground she has not seen
          if (searching && dist(searching, g) < 50) { searching = null; } let bd = 1e9; for (let x = 60; x < W; x += 60) for (let y = 60; y < H - 40; y += 60) { if (g.hits(x, y, 8)) continue; let at = -1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) at = Math.max(at, seenAt.get((Math.floor(x / 60) + i) * 100 + Math.floor(y / 60) + j) ?? -1e9); const d = dist({ x, y }, g) + Math.max(0, 30 * TPS - (g.t - at)) * 0.5 + r() * 60; if (d < bd) { bd = d; searching = { x, y }; } } if (searching) feet.to(g, searching); }
      }
    }
    if (g.t < look) return { hint }; const d = feet.move(g); return d ? { ...d, hint } : { hint };
  };
}
/** the bot the game has to beat: it never looks at the ground. It walks to the nearest place it has not checked, looks for the sign that somebody is in, knocks, and goes round again if it has seen them all. */
export function nearestHole(m: Mind, seed: number) {
  const r = rng(seed * 977 + 5), feet = walker(), seen = new Set<Spot>(); let think = 0, look = 0, goal: Spot | null = null, act = 0, team = 0;
  return (g: StillWarmGame): Input => {
    const n = g.home + g.following.length; if (n !== team) { team = n; goal = null; look = g.t + m.delay + 10; } if (g.pose) return {}; if (act && g.t >= act) { act = 0; if (goal && g.near() === goal) { seen.add(goal); goal = null; return { act: true }; } goal = null; } if (act) return {};
    if (g.t >= think) {
      think = g.t + m.delay + Math.floor(r() * 10); if (r() < m.pause * 0.3) look = g.t + Math.floor(r() * 80 * m.pause) + m.delay;
      if (n === g.animals.length) feet.to(g, { x: g.gate.x, y: g.gateY });
      else {
        // anything in reach that shows somebody is worth a knock, wherever it was going
        for (const s of g.spots) if ((!s.decoy || s.kind === 'stone') && !seen.has(s) && g.close(s)) { if (g.shows(s) && g.near() === s) { goal = s; act = g.t + m.delay; break; } if (!g.shows(s)) { seen.add(s); if (goal === s) goal = null; } }
        if (!act) { if (!goal || seen.has(goal)) { let list = g.spots.filter((s) => (!s.decoy || s.kind === 'stone') && !s.spent && !seen.has(s)); if (!list.length) { seen.clear(); list = g.spots.filter((s) => (!s.decoy || s.kind === 'stone') && !s.spent); } goal = list.map((s) => { let d = 0, p: Pt = g; for (const q of g.path(g, g.door(s))) { d += dist(p, q); p = q; } return { s, d }; }).sort((a, b) => a.d - b.d)[0]?.s ?? null; if (goal) feet.to(g, g.door(goal)); } else if (!feet.on) { if (g.near() !== goal && g.close(goal)) seen.add(goal); else if (!g.close(goal)) seen.add(goal); else { act = g.t + m.delay; } } }
      }
    }
    if (g.t < look) return {}; return feet.move(g) ?? {};
  };
}
/** knows where everything is: used only to prove a stage can be won */
export function solver() { let path: Pt[] = []; return (g: StillWarmGame): Input => { const a = g.animals.find((q) => q.state !== 'follow' && q.state !== 'home'); if (g.pose) return {}; if (a?.spot && a.state === 'hide') { if (g.near() === a.spot) return { act: true }; if (g.t % 20 === 0 || !path.length) path = g.path(g, g.door(a.spot)); } else if (!a) { if (g.t % 20 === 0 || !path.length) path = g.path(g, { x: g.gate.x, y: g.gateY }); } else path = []; while (path.length && Math.hypot(path[0].x - g.x, path[0].y - g.y) < 3) path.shift(); return path.length ? { x: path[0].x - g.x, y: path[0].y - g.y } : {}; }; }
export function play(g: StillWarmGame, bot: (g: StillWarmGame) => Input) { while (!g.over) { const i = bot(g), d = Math.hypot(i.x ?? 0, i.y ?? 0) || 1; g.step({ ...i, x: (i.x ?? 0) / d, y: (i.y ?? 0) / d }); } return g; }
