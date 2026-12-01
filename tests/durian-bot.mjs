// Durian Runtuh bots: a casual player earns at least a star on every night, a steady one two, and a sharp one three.
import assert from 'node:assert/strict';
import { DurianGame, NIGHTS } from '../.checks/durian-game.js';
import { MINDS, playNight } from '../.checks/durian-ai.js';
const N = process.argv.includes('--quick') ? 24 : 80;
for (const n of NIGHTS) {
  const row = {};
  for (const [k, m] of Object.entries(MINDS)) { const gs = Array.from({ length: N }, (_, i) => playNight((o) => new DurianGame(o), m, i + 1, n.id)); row[k] = { score: gs.map((g) => g.score).sort((a, b) => a - b)[N >> 1], star: [1, 2, 3].map((s) => gs.filter((g) => g.stars >= s).length / N), st: gs.reduce((s, g) => s + g.stats.bonks + g.stats.stolen, 0) / N, splat: gs.reduce((s, g) => s + g.stats.splat, 0) / N }; }
  console.log(`night ${n.id + 1} ${n.name}:`, Object.entries(row).map(([k, r]) => `${k} median ${r.score} stars ${r.star.map((x) => Math.round(x * 100)).join('/')}% trouble ${r.st.toFixed(1)} missed ${r.splat.toFixed(0)}`).join(' | '));
  if (!process.argv.includes('--report')) { assert.ok(row.casual.star[0] >= 0.9, `casual clears night ${n.id + 1}`); assert.ok(row.steady.star[1] >= 0.6, `steady two-stars night ${n.id + 1}`); assert.ok(row.sharp.star[2] >= 0.5, `sharp three-stars night ${n.id + 1}`); assert.ok(row.casual.star[2] <= 0.35, `night ${n.id + 1} leaves casual something to reach for`); }
}
