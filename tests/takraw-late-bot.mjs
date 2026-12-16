// Takraw balance, seasons ten to fourteen: the human-ish bot of tests/takraw-bot.mjs plays every club where the story
// plays it, with kits a player can own by then. These are the seasons where rivals scout what we repeat (`SCOUT`), so
// the gates are: a strong kit is not a walkover, a light one is not a wall, mixing the moves beats repeating them, and
// more kit is never worse. Run by `npm test` with --quick.
//   node tests/takraw-late-bot.mjs [--quick] [--seeds N] [--seasons 13,14]
// `mix` double-blocks and kudas half the time; `rep` does both every time.
import assert from 'node:assert/strict';
import { SCOUT, createTakraw, freshSave, rng } from '../.checks/takraw-game.js';
import { SEASONS, VENUE_OF } from '../.checks/takraw-data.js';
import { KITS, PROF, makeBot } from './takraw-bot.mjs';

const arg = (k, d) => { const e = process.argv.find((x) => x.startsWith(k + '=')); if (e) return e.slice(k.length + 1); const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const quick = process.argv.includes('--quick'), N = +arg('--seeds', quick ? 6 : 20), seasons = arg('--seasons', '10,11,12,13,14').split(',').map(Number);
const all = SEASONS.flatMap((s) => s.clubs.map((c) => ({ n: s.n, c })));
/** level 5 in the core kit with three teammates trained: about 5,000 coins of the 8,700 the story has paid by season 13 */
const own = { ...KITS.top5, train: { tupai: 5, kopi: 5, mochi: 5 } };

function run(kit, profile, share, n) {
  const r = { won: 0, games: 0, us: 0, them: 0, sets: 0, rally: 0 };
  all.forEach(({ n: sn, c }, i) => {
    if (sn !== n) return;
    const beaten = Object.fromEntries(all.slice(0, i).map((x) => [x.c.id, true]));
    for (let seed = 1; seed <= N; seed++) {
      const g = createTakraw({ seed, save: { ...freshSave(), ...structuredClone(kit), beaten, mate: 'tupai' } });
      if (PROF[profile]) g.beforeStep = makeBot(g, PROF[profile], rng(seed * 7919 + 17), 0, share, 1, share, false, 1, .7, null);
      g.startMatch(c, true, VENUE_OF[c.id]);
      let done = false; for (let k = 0; k < 120 * 60 * 60 && !done; k++) { g.step(1 / 120); for (const e of g.events) if (e.type === 'result') done = true; g.events.length = 0; }
      assert.ok(done, `${c.id} seed ${seed} finishes`);
      r.games++; if (g.G.bo3 ? g.G.won.us > g.G.won.them : g.G.us > g.G.them) r.won++;
      for (const [a, b] of g.G.bo3 ? g.G.scores : [[g.G.us, g.G.them]]) { r.us += a; r.them += b; r.sets++; }
      r.rally += g.G.st.longest;
    }
  });
  return { win: r.won / r.games, share: r.them / (r.us + r.them), us: r.us / r.sets, them: r.them / r.sets, rally: r.rally / r.games };
}
assert.ok(SEASONS.filter((s) => s.n >= 10).every((s) => SCOUT.by[s.n] > 0), 'every season from ten on scouts: add a new one to SCOUT.by');
const show = (t, r) => console.log(`${t.padEnd(30)} won ${(r.win * 100).toFixed(0).padStart(3)}%  average ${r.us.toFixed(1)}–${r.them.toFixed(1)}  longest rally ${r.rally.toFixed(0)}`);
for (const n of seasons) {
  const R = {};
  for (const [k, kit, p, s] of [['light casual rep', KITS.mid, 'casual', 1], ['level 5 casual mix', own, 'casual', .5], ['level 5 good mix', own, 'good', .5], ['level 5 good rep', own, 'good', 1], ['gold good mix', KITS.max, 'good', .5], ['light idle', KITS.mid, 'idle', 0]]) { R[k] = run(kit, p, s, n); show(`S${n} ${k}`, R[k]); }
  assert.ok(R['light casual rep'].win >= .4, `S${n}: a casual player with a light kit is not walled`);
  assert.ok(R['level 5 casual mix'].win >= .6, `S${n}: a casual player with a level 5 kit usually wins`);
  assert.ok(R['level 5 good mix'].win >= .85, `S${n}: good, varied play wins`);
  assert.ok(R['level 5 good mix'].share >= (n === 10 ? .15 : .2), `S${n}: and is not a walkover (they take ${(R['level 5 good mix'].share * 100).toFixed(0)}% of the points)`);
  assert.ok(R['level 5 good rep'].share > R['level 5 good mix'].share, `S${n}: repeating the same moves gives away more points than mixing them`);
  assert.ok(R['gold good mix'].win >= R['level 5 good mix'].win - .1, `S${n}: more kit is not worse`);
  assert.equal(R['light idle'].win, 0, `S${n}: standing still loses`);
}
console.log('takraw late bots: thresholds hold');
