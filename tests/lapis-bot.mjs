// Lapis bots: a casual and a greedy player beat the first three rivals at least 60% of the time, a thoughtful one wins at
// least 70% overall, and from the fourth rival thinking clearly beats grabbing. `--quick` plays fewer slabs.
import assert from 'node:assert/strict';
import { LapisGame, STAGES, friendStage, open, rng } from '../.checks/lapis-game.js';
import { playGame, settle, takeTurn, preview, noteLook, notePeel } from '../.checks/lapis-ai.js';
const N = process.argv.includes('--quick') ? 60 : 240, pc = (x) => `${Math.round(x * 100)}%`; let all = 0;
for (const st of STAGES) {
  const win = Object.fromEntries(['random', 'casual', 'greedy', 'planner'].map((m) => [m, Array.from({ length: N }, (_, i) => playGame(new LapisGame(st, i + 1), m, i + 1)).filter((g) => g.winner === 0).length / N])); all += win.planner / STAGES.length;
  console.log(`${st.id + 1} ${st.name}:`, Object.entries(win).map(([k, v]) => `${k} ${pc(v)}`).join(', '));
  if (st.id < 3) { assert.ok(win.casual >= 0.6, `casual beats ${st.name}`); assert.ok(win.greedy >= 0.6, `greedy beats ${st.name}`); } else assert.ok(win.planner - win.greedy >= 0.12, `thinking beats grabbing against ${st.name}`);
  if (st.id === 0) {
    // someone new: the sheet with most pieces every turn, ties by chance, no look at the tag
    let w = 0; for (let i = 1; i <= N; i++) { const g = new LapisGame(st, i), r = rng(i * 31); settle(g); while (!g.over) { if (g.turn) { takeTurn(g); continue; } const o = open(g), m = Math.max(...o.map((x) => x.cells.length)), t = o.filter((x) => x.cells.length === m); g.peel(t[(r() * t.length) | 0].cells[0]); } if (g.winner === 0) w++; }
    console.log(`  a beginner who takes the biggest every turn: ${pc(w / N)}`); assert.ok(w / N >= 0.75 && win.casual >= (N > 100 ? 0.88 : 0.8) && win.greedy >= 0.88, 'the first rival lets a beginner win');
  }
  if (st.id === 3) assert.ok(win.casual >= 0.52, 'the otters are not a wall');
  assert.ok(win.planner >= 0.55, `${st.name} can be beaten by thinking`);
}
// looking pays: the slabs of rivals 2 and 3 set a trap under the biggest sheet, and a greedy player who looks under it first does better
for (const st of STAGES.slice(1, 3)) {
  const M = 60; let blind = 0, looked = 0, trap = 0, saved = 0;
  for (let i = 1; i <= M; i++) for (const looks of [false, true]) { const g = new LapisGame(st, i), s = { uncovered: 0, blind: false, saved: 0, looked: [] }; settle(g); let k = 0; while (!g.over && k++ < 300) { if (g.turn) { takeTurn(g); continue; } let v = g.view(0), o = open(g).sort((a, z) => z.pts - a.pts), pick = o[0]; if (looks && g.lifts[0] && preview(v, pick, st.rival).hidden && !g.canLift(pick.cells[0])) { noteLook(s, pick.cells); g.lift(pick.cells[0]); v = g.view(0); const val = (x) => x.pts - preview(v, x, st.rival).reply; pick = o.slice(0, 5).sort((a, z) => val(z) - val(a))[0]; } notePeel(s, g, pick.cells[0]); g.peel(pick.cells[0]); } if (looks) { looked += g.winner === 0; saved += s.saved >= 3; } else { blind += g.winner === 0; trap += s.uncovered > 0; } }
  console.log(`${st.name}: grabbing ${pc(blind / M)}, looking first ${pc(looked / M)}, walks into the trap ${pc(trap / M)}, a look saves 3 or more ${pc(saved / M)}`); assert.ok(looked > blind && trap / M >= 0.9 && saved / M >= 0.7, `a look pays against ${st.name}`);
}
console.log(`planner overall ${pc(all)}`); assert.ok(all >= 0.7);
for (const size of [0, 1, 2]) { const who = [0, 1].map((f) => Array.from({ length: N }, (_, i) => playGame(new LapisGame(friendStage(size, f), i + 1, true), 'greedy', i + 1, 'greedy')).filter((g) => g.winner === f).length / N), w = (who[0] + who[1]) / 2; console.log(`two players, size ${size}: the one who starts wins ${pc(w)}`); assert.ok(w > 0.3 && w < 0.7, 'starting does not decide a friendly match'); }
