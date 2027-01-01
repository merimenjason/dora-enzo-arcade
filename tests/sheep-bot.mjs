// Definitely Not Sheep: does each place really need its beast? node tests/sheep-bot.mjs [--n=8] [--secs=240]   (npm run bot:sheep compiles first)
import assert from 'node:assert/strict';
import { NAMES, player } from '../.checks/sheep-bot.js';
import { create, step } from '../.checks/sheep-game.js';

const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d),
  N = arg('n', 8),
  SECS = arg('secs', 240),
  res = {};
for (const name of NAMES) {
  const rows = [];
  for (let seed = 1; seed <= N; seed++) {
    const g = create(seed),
      p = player(name, seed);
    while (!g.at && g.time < SECS) {
      step(g, p(g));
      g.ev.length = 0;
    }
    rows.push({ t: g.at ? g.time : SECS, done: g.at, bells: g.bells.map((b) => (b.rung ? 1 : 0)).join(''), n: g.count, lost: g.stats.lost, forms: g.stats.forms });
  }
  const mean = (f) => rows.reduce((s, r) => s + f(r), 0) / N;
  res[name] = { done: rows.filter((r) => r.done).length, t: mean((r) => r.t), bells: [...new Set(rows.map((r) => r.bells))] };
  console.log(
    `${name.padEnd(7)} bells and gate ${res[name].done}/${N}, ${res[name].done ? `${mean((r) => r.t).toFixed(0)} s` : `not in ${SECS} s`}; rung (barn, rock, island) ${res[name].bells.join(' ')}; sheep ${mean((r) => r.n).toFixed(0)}, lost ${mean((r) => r.lost).toFixed(0)}, changes ${mean((r) => r.forms).toFixed(0)}`,
  );
}
assert.equal(res.good.done, N, 'the good one always gets there');
assert.ok(res.casual.done >= N * 0.8, 'the casual one nearly always');
for (const [k, only] of [
  ['bull', '100'],
  ['snake', '010'],
  ['crane', '001'],
  ['lazy', '100'],
  ['loose', '000'],
])
  assert.deepEqual(res[k].bells, [only], `${k} alone rings its own bell and no other`);
assert.ok(res.random.t >= res.good.t * 1.5, 'any keys take far longer');
console.log('each place needs its beast');
