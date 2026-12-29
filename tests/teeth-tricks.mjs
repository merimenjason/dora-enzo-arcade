// The Road Has Teeth: what a race's own trick is worth. The good driver, the same seeds, with it and never thinking of it.
// node tests/teeth-tricks.mjs [--race=3,4,9] [--n=30] [--kind=good]
import { RACES } from '../.checks/teeth-world.js';
import { SKIP } from '../.checks/teeth-bot.js';
import { run } from './teeth-bot.mjs';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d,
  n = +arg('n', 30),
  kind = arg('kind', 'good');
/** race: the trick it teaches, and what is likely to be on the car by then */
const OWN = {
  2: ['wake', { burner: 1 }],
  3: ['spring', { nose: 1 }],
  4: ['coins', { fan: 1, burner: 1 }],
  6: ['feint', { burner: 1, horns: 1 }],
  7: ['vein', { tyres: 1, keel: 1 }],
  8: ['wall', { tyres: 1, horns: 1 }],
  9: ['side', { tyres: 2, burner: 1 }],
  10: ['plate', { tyres: 2, burner: 1 }],
};
for (const r of arg('race', Object.keys(OWN).join(',')).split(',')) {
  const [trick, fit] = OWN[r],
    T = [[], []],
    won = [0, 0];
  for (const skip of [0, 1]) {
    SKIP.clear();
    if (skip) SKIP.add(trick);
    for (let s = 1; s <= n; s++) {
      const { g } = run(r - 1, kind, s * 5, fit);
      T[skip].push(g.time);
      won[skip] += g.won ? 1 : 0;
    }
  }
  const d = T[1].map((t, i) => t - T[0][i]),
    m = d.reduce((a, b) => a + b) / n,
    e = 2 * Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) / n);
  console.log(
    `${r.padStart(2)} ${RACES[r - 1].name.padEnd(22)} ${trick.padEnd(6)} saves ${m.toFixed(1)} s (±${e.toFixed(1)}), won ${won.map((w) => Math.round((100 * w) / n)).join('% against ')}% without`,
  );
}
