// Still Warm bots: they see only what the picture shows. A fumbler never loses the first six, a casual player finishes every stage, a steady one earns two stars, a sharp one three.
import assert from 'node:assert/strict';
import { StillWarmGame, STAGES } from '../.checks/still-warm-game.js';
import { MINDS, makeBot, play } from '../.checks/still-warm-ai.js';
const N = process.argv.includes('--quick') ? 8 : 24, med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const st of STAGES) {
  const row = {}; for (const [k, m] of Object.entries(MINDS)) { const gs = Array.from({ length: N }, (_, i) => play(new StillWarmGame({ stage: st.id, seed: i + 1 }), makeBot(m, i + 1))); row[k] = { won: gs.filter((g) => g.over === 'win').length / N, two: gs.filter((g) => g.stars >= 2).length / N, three: gs.filter((g) => g.stars === 3).length / N, secs: med(gs.map((g) => g.seconds)), wrong: gs.reduce((s, g) => s + g.stats.wrong, 0) / N }; }
  console.log(`stage ${st.id + 1} ${st.place}:`, Object.entries(row).map(([k, r]) => `${k} won ${Math.round(r.won * 100)}% stars2 ${Math.round(r.two * 100)}% stars3 ${Math.round(r.three * 100)}% median ${r.secs.toFixed(0)}s wrong ${r.wrong.toFixed(1)}`).join(' | '));
  if (!process.argv.includes('--report')) { if (st.id < 6) assert.equal(row.fumbler.won, 1, `nobody loses stage ${st.id + 1} by fumbling`); assert.ok(row.fumbler.three < 0.5, `a fumble is not three stars on stage ${st.id + 1}`); assert.ok(row.casual.won >= 0.95, `casual finishes stage ${st.id + 1}`); assert.ok(row.steady.two >= 0.6, `steady two-stars stage ${st.id + 1}`); assert.ok(row.sharp.three >= 0.5, `sharp three-stars stage ${st.id + 1}`); }
}
