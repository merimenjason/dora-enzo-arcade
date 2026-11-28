// Jong bots: a perfect bot, a human-delay bot (reacts 12 to 15 ticks after landing and presses with a little noise
// round the beat) and a casual first-timer (slower, sloppier, picks any pole, waits and shows off) dance the stage in
// one and two players, with the wide and the strict timing window, on each of the three stages. With the wide window every bot clears every seed
// and the casual player still earns a good cheer; solo, Enzo never costs a stumble; the strict window is harder.
// `--quick` runs fewer seeds (npm test). Run after compiling the engine into .checks/.
import { playBot, STAGES } from '../.checks/jong-game.js';

const SEEDS = process.argv.includes('--quick') ? 8 : 40;
let bad = 0;
const row = (kind, o, want) => {
  let clears = 0, cheer = 0, stars = 0, stumbles = 0, enzo = 0, secs = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const g = playBot(kind, s, o);
    if (g.over) clears++; cheer += g.cheer; stars += g.stars; stumbles += g.stats.stumbles; enzo += g.stats.offSync; secs += g.t / 60;
  }
  const r = { clears, cheer: cheer / SEEDS, stars: stars / SEEDS, stumbles: stumbles / SEEDS, enzo, secs: secs / SEEDS };
  const fails = [];
  if (clears < SEEDS) fails.push('not every seed cleared');
  if (want.cheer !== undefined && r.cheer < want.cheer) fails.push(`cheer under ${want.cheer}`);
  if (want.maxCheer !== undefined && r.cheer > want.maxCheer) fails.push(`cheer over ${want.maxCheer}`);
  if (want.noEnzo && enzo > 0) fails.push('Enzo cost a stumble solo');
  if (fails.length) bad++;
  const label = `${STAGES[o.stage].key.padEnd(8)} ${kind.padEnd(7)} ${o.twoP ? '2P' : 'solo'} ${o.assist === false ? 'strict' : 'wide  '}`;
  console.log(`  ${fails.length ? 'FAIL' : 'ok'} ${label}: ${clears}/${SEEDS} cleared, cheer ${r.cheer.toFixed(1)}, ${r.stars.toFixed(1)} lanterns, ${r.stumbles.toFixed(1)} stumbles${o.twoP ? ` (${enzo} on Enzo)` : ''}, ${r.secs.toFixed(1)} s${fails.length ? ` (${fails.join(', ')})` : ''}`);
  return r;
};
console.log(`jong bots (${SEEDS} seeds a row)`);
// the bars drop a little stage by stage: the later stages are faster, with more leaps, wobbles and firecrackers
const easing = [0, 4, 8];
for (const st of STAGES) {
  const stage = st.id, e = easing[stage];
  row('perfect', { stage, assist: true }, { cheer: 99, noEnzo: true });
  row('perfect', { stage, assist: false, twoP: true }, { cheer: 99 });
  row('human', { stage, assist: true }, { cheer: 90 - e, noEnzo: true });
  row('human', { stage, assist: false }, { cheer: 72 - e, noEnzo: true });
  row('human', { stage, assist: false, twoP: true }, { cheer: 65 - e });
  const easy = row('casual', { stage, assist: true }, { cheer: 72 - e, noEnzo: true });
  const hard = row('casual', { stage, assist: false }, { cheer: 25, noEnzo: true });
  row('casual', { stage, assist: false, twoP: true }, { cheer: 20 });
  if (!(hard.cheer < easy.cheer - 10)) { bad++; console.log(`  FAIL ${st.key}: the strict window is not harder for a first-timer`); } else console.log(`  ok ${st.key}: the strict window is harder for a first-timer`);
}
if (bad) { console.log(`${bad} bot checks failed`); process.exit(1); }
