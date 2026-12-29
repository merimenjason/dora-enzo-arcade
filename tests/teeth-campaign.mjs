// The Road Has Teeth: a bot plays it from the first race to the last with one save, buying as it goes, and going again when it
// loses. How long does the whole road take? node tests/teeth-campaign.mjs [--kind=casual] [--n=3] [--seed=1] [--wear=new: never thinks, leaves the newest two parts on]
import { MAIN, PARTS, RACES, buy, create, easeOf, fitOf, fitPart, freshSave, settle } from '../.checks/teeth-game.js';
import { step } from '../.checks/teeth-game.js';
import { bot } from '../.checks/teeth-bot.js';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d,
  kind = arg('kind', 'casual'),
  N = +arg('n', 3),
  s0 = +arg('seed', 1),
  NEW = arg('wear', 'best') === 'new';
/** what a player would put on for this road */
const LIKE = [
  ['burner'],
  ['nose', 'burner'],
  ['fan', 'burner'],
  ['burner', 'nose'],
  ['nose', 'horns'],
  ['burner', 'horns'],
  ['tyres', 'keel'],
  ['spurs', 'tyres'],
  ['fan', 'tyres'],
  ['keel', 'burner'],
  ['horns', 'nose'],
  ['tyres', 'burner'],
];
for (let k = s0; k < s0 + N; k++) {
  const s = freshSave(),
    tries = [];
  let time = 0,
    seed = k * 100;
  for (let i = 0; i < MAIN; i++) {
    let t = 0;
    for (;;) {
      for (const id of ['burner', 'nose', 'tyres', 'horns'])
        if (!s.own[id]) {
          if (buy(s, id) && NEW && !s.fit.includes(id)) fitPart(s, id);
          break;
        }
      if (PARTS.filter((p) => !p.from).every((p) => s.own[p.id])) for (const p of PARTS) if (s.own[p.id] === 1 && buy(s, p.id)) break;
      if (!NEW) s.fit = [];
      for (const id of NEW ? [] : [...LIKE[i], 'burner', 'tyres', 'nose', 'horns'])
        if (s.own[id] && s.fit.length < 2 && !s.fit.includes(id)) fitPart(s, id);
      const g = create(++seed, i, fitOf(s), easeOf(s, i)),
        b = bot(kind, seed);
      for (let q = 0; q < 60 * 300 && g.state !== 'over'; q++) {
        step(g, b(g));
        g.ev.length = 0;
      }
      t++;
      time += g.time + 5 + 8;
      settle(s, g);
      if (g.won || t >= 12) break;
    }
    tries.push(t);
  }
  console.log(
    `${kind} ${k}: ${(time / 60).toFixed(1)} min with 13 s between races, tries ${tries.join(' ')} (${tries.reduce((a, b) => a + b, 0)}), coins left ${s.coins}, parts ${Object.entries(
      s.own,
    )
      .map(([a, b]) => a + (b > 1 ? '2' : ''))
      .join(' ')}`,
  );
}
void RACES;
