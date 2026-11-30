// Jong bots: a perfect bot, a human-delay bot (reacts 12 to 15 ticks after landing and presses with a little noise
// round the beat) and a casual first-timer (slower, sloppier, waits about and presses jump when an order is up) dance
// each of the three stages in one and two players, with the wide and the strict timing window. Every bot clears every
// seed; with the wide window the casual player still lights lanterns; solo, Enzo never costs a stumble; the strict
// window is harder. Scores are the share of the stage's best possible score.
// `--quick` runs fewer seeds (npm test). Run after compiling the engine into .checks/.
import { playBot, STAGES } from '../.checks/jong-game.js';

const SEEDS = process.argv.includes('--quick') ? 8 : 40;
let bad = 0;
const row = (kind, o, want) => {
  let clears = 0, share = 0, stars = 0, stumbles = 0, enzo = 0, secs = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const g = playBot(kind, s, o);
    if (g.over) clears++; share += g.score / g.max * 100; stars += g.lanterns; stumbles += g.stats.stumbles; enzo += g.stats.offSync; secs += g.t / 60;
  }
  const r = { clears, share: share / SEEDS, stars: stars / SEEDS, stumbles: stumbles / SEEDS, enzo, secs: secs / SEEDS };
  const fails = [];
  if (clears < SEEDS) fails.push('not every seed cleared');
  if (want.share !== undefined && r.share < want.share) fails.push(`score under ${want.share}`);
  if (want.maxCheer !== undefined && r.share > want.maxCheer) fails.push(`score over ${want.maxCheer}`);
  if (want.stars !== undefined && r.stars < want.stars) fails.push(`lanterns under ${want.stars}`);
  if (want.noEnzo && enzo > 0) fails.push('Enzo cost a stumble solo');
  if (fails.length) bad++;
  const label = `${STAGES[o.stage].key.padEnd(8)} ${kind.padEnd(7)} ${o.twoP ? '2P' : 'solo'} ${o.assist === false ? 'strict' : 'wide  '}`;
  console.log(`  ${fails.length ? 'FAIL' : 'ok'} ${label}: ${clears}/${SEEDS} cleared, score ${r.share.toFixed(1)}%, ${r.stars.toFixed(1)} lanterns, ${r.stumbles.toFixed(1)} stumbles${o.twoP ? ` (${enzo} on Enzo)` : ''}, ${r.secs.toFixed(1)} s${fails.length ? ` (${fails.join(', ')})` : ''}`);
  return r;
};
console.log(`jong bots (${SEEDS} seeds a row)`);
// the bars drop a little stage by stage: the later stages are faster, with more leaps, wobbles and firecrackers
const easing = [0, 4, 8];
for (const st of STAGES) {
  const stage = st.id, e = easing[stage];
  row('perfect', { stage, assist: true }, { share: 100, stars: 3, noEnzo: true });
  row('perfect', { stage, assist: false, twoP: true }, { share: 100, stars: 3 });
  row('human', { stage, assist: true }, { share: 90 - e, noEnzo: true });
  row('human', { stage, assist: false }, { share: 72 - e, noEnzo: true });
  row('human', { stage, assist: false, twoP: true }, { share: 65 - e });
  const easy = row('casual', { stage, assist: true }, { share: 72 - e, noEnzo: true });
  const hard = row('casual', { stage, assist: false }, { share: 50, noEnzo: true });
  row('casual', { stage, assist: false, twoP: true }, { share: 45 });
  if (!(hard.share < easy.share - 10)) { bad++; console.log(`  FAIL ${st.key}: the strict window is not harder for a first-timer`); } else console.log(`  ok ${st.key}: the strict window is harder for a first-timer`);
}
if (bad) { console.log(`${bad} bot checks failed`); process.exit(1); }
