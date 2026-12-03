// Skyline Guardians bots: a casual player, reacting a quarter of a second late with shaky aim, clears all five stages,
// with help on and with it off; a steady one too, faster. A bot that never dodges still beats the crane-mech with help on
// but is knocked out with help off, so the red warnings matter. --quick runs fewer seeds (npm test).
import assert from 'node:assert/strict';
import { MINDS, RECKLESS, playRun } from '../.checks/skyline-ai.js';
import { STAGES, HERO_CLIPS } from '../.checks/skyline-game.js';
const N = process.argv.includes('--quick') ? 5 : 20;
const poses = new Set();
for (const assist of [true, false]) for (const [k, m] of Object.entries(MINDS)) {
  const rs = Array.from({ length: N }, (_, i) => playRun(m, i + 1, { assist })); rs.forEach((r) => r.seenPoses.forEach((p) => poses.add(p)));
  const wins = rs.filter((r) => r.won).length, secs = rs.map((r) => r.ticks / 60), fails = rs.reduce((a, r) => a + r.fails, 0);
  const per = STAGES.map((_, s) => Math.round(rs.reduce((a, r) => a + (r.stageTicks[s] ?? 0), 0) / N / 60));
  console.log(`${assist ? 'help on ' : 'help off'} ${k.padEnd(7)} wins ${wins}/${N} fails ${fails} avg ${Math.round(secs.reduce((a, b) => a + b) / N)}s worst ${Math.round(Math.max(...secs))}s per stage ${per.join('/')}s`);
  assert.equal(wins, N, `${k} (help ${assist ? 'on' : 'off'}) clears all five stages every time`);
  assert.ok(Math.max(...secs) < 6 * 60, `${k}: a run takes under six minutes`);
  if (k === 'steady') assert.ok(per.every((s) => s >= 5), 'every stage takes some doing');
}
const on = playRun(RECKLESS, 1, { assist: true, stage: 4 }, 400), off = playRun(RECKLESS, 1, { assist: false, stage: 4 }, 400);
console.log(`never dodging the crane-mech: help on won ${on.won} (hit ${on.hits}), help off won ${off.won} (hit ${off.hits}, ${off.fails} knock-outs)`);
assert.ok(on.won && on.hits > 0, 'with help on, a player who never dodges still wins, bruised');
assert.ok(!off.won && off.fails > 0, 'with help off, never dodging gets you knocked out');
// a first-timer who sees each red warning most of a second late (45 to 50 ticks) still beats the crane-mech with help on
const SLOW = { name: 'slow', delay: [45, 50], noise: 0.3, tap: 30, beam: false, boost: false };
const slow = Array.from({ length: N }, (_, i) => playRun(SLOW, i + 1, { assist: true, stage: 4 }, 400));
console.log(`a slow first-timer against the crane-mech (help on): won ${slow.filter((r) => r.won).length}/${N}, knock-outs ${slow.map((r) => r.fails).join(',')}, hits ${slow.map((r) => r.hits).join(',')}`);
assert.ok(slow.every((r) => r.won && r.fails === 0), 'a slow first-timer beats the crane-mech with help on, first try');
const missing = Object.keys(HERO_CLIPS).filter((p) => !poses.has(p) && !['back', 'strafeL', 'strafeR', 'switch', 'ko', 'recover', 'hurt'].includes(p));
assert.deepEqual(missing, [], 'the bots use every flying pose');
console.log('skyline bot: casual and steady clear every stage');
