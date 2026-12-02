// Chope! bots (scripts/chope-bots.mjs). The recipe (emptiest table that ticks, special seat first, then its neighbours) clears
// stage 1 and hardly anything from stage 3, however often it starts again. Someone who reads the numbered tags and tries one more packet
// in their head, and starts again after a loss, gets through stages 3 to 10. Random packets almost never do.
import assert from 'node:assert/strict';
import { LEVELS } from '../.checks/chope-levels.js';
import { canDrop, resolve, rng, start } from '../.checks/chope-game.js';
import { reader, recipe } from '../scripts/chope-bots.mjs';
const N = process.argv.includes('--quick') ? 30 : 100, rand = (l, r) => { let s = start(l); for (;;) { const f = s.occ.map((_, i) => i).filter((i) => canDrop(l, s, i)); if (!f.length) return false; const q = resolve(l, s, f[Math.floor(r() * f.length)], true); s = q.state; if (q.over) return q.over === 'won'; } };
let beaten = 0;
for (const l of LEVELS) {
  let rec = 0, one = 0, two = 0, luck = 0; for (let k = 1; k <= N; k++) { rec += recipe(l, rng(k * 13 + 1)).won; one += reader(l, rng(k * 7 + 3), { noise: 0.1 }).won; two += reader(l, rng(k * 5 + 2), { depth: 2, noise: 0.1 }).won; luck += rand(l, rng(k)); }
  const pc = (v) => `${Math.round((v / N) * 100)}%`; console.log(`stage ${l.id + 1} ${l.name}: recipe ${pc(rec)}, reads the tags ${pc(one)}, and one packet further ${pc(two)}, random ${pc(luck)}`);
  if (l.id < 2) assert.ok(one / N >= 0.85 && (l.id || rec / N >= 0.9), `stage ${l.id + 1} is gentle`); else { if (!rec) beaten++; assert.ok(rec / N <= 0.05, `stage ${l.id + 1} beats the recipe`); assert.ok(luck / N <= 0.08, `stage ${l.id + 1} is not won by luck`); }
  assert.ok(two / N >= (l.id < 10 ? 0.35 : 0.1), `a little lookahead clears stage ${l.id + 1}`);
}
assert.ok(beaten >= Math.ceil((LEVELS.length - 2) * 0.8), 'the recipe is beaten on at least four stages in five'); console.log(`chope bots: the recipe is beaten outright on ${beaten} of ${LEVELS.length - 2} stages from the third on; all thresholds hold`);
