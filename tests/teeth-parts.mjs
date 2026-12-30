// The Road Has Teeth: what one more part is worth. The same driver, the same seeds, with and without it.
// node tests/teeth-parts.mjs [--race=3,6,9] [--n=30] [--kind=casual]
import { run } from './teeth-bot.mjs';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d,
  n = +arg('n', 30),
  kind = arg('kind', 'casual');
/** race: what is likely to be on the car by then, and the part the shelf points at (`tips` in lib/teeth-world.ts) */
const T1 = { tyres: 1 },
  T2 = { tyres: 2 },
  STEP = {
    2: [{}, { nose: 1 }],
    3: [{}, { horns: 1 }],
    4: [{ fan: 1 }, { fan: 1, horns: 1 }],
    5: [{ burner: 1 }, { burner: 1, horns: 1 }],
    6: [T1, { ...T1, horns: 1 }],
    7: [T1, { ...T1, horns: 1 }],
    8: [T1, { ...T1, keel: 1 }],
    9: [T1, { ...T1, horns: 1 }],
    10: [T1, { ...T1, spurs: 1 }],
    11: [T1, { ...T1, nose: 1 }],
    12: [T1, { ...T1, horns: 1 }],
    13: [T2, { ...T2, keel: 1 }],
    14: [T2, { ...T2, horns: 1 }],
    15: [T2, { ...T2, horns: 1 }],
    16: [T2, { ...T2, spurs: 1 }],
  };
const name = (f) =>
  Object.entries(f)
    .map(([k, v]) => k + (v > 1 ? ' II' : ''))
    .join(' + ') || 'nothing';
for (const r of arg('race', Object.keys(STEP).join(',')).split(',')) {
  const [a, b] = STEP[r].map((f) => {
    let w = 0;
    for (let s = 1; s <= n; s++) w += run(r - 1, kind, s * 13, f).g.won ? 1 : 0;
    return Math.round((w / n) * 100);
  });
  console.log(`${r.padStart(2)} ${name(STEP[r][0])}: ${a}%   ${name(STEP[r][1])}: ${b}%   ${b - a >= 0 ? '+' : ''}${b - a}`);
}
