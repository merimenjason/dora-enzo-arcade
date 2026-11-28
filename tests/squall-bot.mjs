// Squall bots: Dora played the way people play her, through tests/../lib/squall-ai.ts's HumanDora (she sees the
// facade 12-15 ticks late, a human's reaction time, makes one move at a time, and fumbles a step or a jump now and
// then), with Enzo as the in-game helper, the way solo play works. Three players:
//  * casual: the assist on (the default), 8% fumbles. Must finish every round and save at least 40% of the washing on
//    average, and never under 25% in a round. (Tuned for people: about 80% on the afternoon block, so a first-timer
//    playing by hand lands somewhere around 55-60%.)
//  * steady: the assist on, 3% fumbles. Saves more than casual.
//  * no-assist: the assist off, 8% fumbles. Must still finish every round, and saves less than casual: the assist's
//    longer reach is worth something.
// Also a round with nobody at the keys (Dora idle, Enzo helping) to show the washing is not saved without her. Both
// rounds are played: the afternoon block and the evening block (more washing, stronger gusts), which must still be
// winnable by the casual player but come out a little harder than the afternoon.
// Run after compiling the engine into .checks/ (npm run bot:squall). `--quick` runs fewer seeds.
import assert from 'node:assert/strict';
import { SquallGame, rng, idlePad, ROUND_TICKS, LEVELS } from '../.checks/squall-game.js';
import { HumanDora, enzoPad } from '../.checks/squall-ai.js';

const QUICK = process.argv.includes('--quick');
const SEEDS = QUICK ? 8 : 24;

function play(seed, kind, level) {
  const g = new SquallGame(seed, { assist: kind !== 'no-assist', level });
  const noise = kind === 'steady' ? 0.03 : 0.08;
  const bot = kind === 'idle' ? null : new HumanDora(rng(seed * 31 + 7), [12, 15], noise);
  let misses = 0, catches = 0, jumps = 0;
  for (let t = 0; t < ROUND_TICKS + 600 && !g.over; t++) {
    g.step(bot ? bot.pad(g) : idlePad(), enzoPad(g));
    for (const e of g.events) { if (e.k === 'miss') misses++; if (e.k === 'catch') catches++; if (e.k === 'jump') jumps++; }
  }
  return { over: g.over, ...g.tally, stars: g.stars, misses, catches, jumps, secs: g.tick / 60 };
}

const all = [];
for (let level = 0; level < LEVELS.length; level++) {
  console.log(`${LEVELS[level].name}, ${LEVELS[level].place}`);
  const report = {};
  for (const kind of ['casual', 'steady', 'no-assist', 'idle']) {
    const rs = [];
    for (let s = 1; s <= SEEDS; s++) rs.push(play(s, kind, level));
    const avg = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
    const min = Math.min(...rs.map((r) => r.share));
    report[kind] = { rs, avg: avg('share'), min };
    console.log(`  ${kind.padEnd(9)} finished ${rs.filter((r) => r.over).length}/${rs.length}  saved ${(avg('share') * 100).toFixed(0)}% (worst ${(min * 100).toFixed(0)}%)  of ${avg('total').toFixed(0)} pieces  dry ${avg('dry').toFixed(1)} damp ${avg('damp').toFixed(1)}  stars ${avg('stars').toFixed(2)}  jumps ${avg('jumps').toFixed(0)} misses ${avg('misses').toFixed(1)} air-catches ${avg('catches').toFixed(1)}  ${avg('secs').toFixed(0)}s`);
  }
  const n = LEVELS[level].name;
  for (const k of ['casual', 'steady', 'no-assist']) assert.ok(report[k].rs.every((r) => r.over), `${n}: ${k} finishes every round`);
  assert.ok(report.casual.avg >= 0.4, `${n}: casual saves at least 40% on average (${(report.casual.avg * 100).toFixed(0)}%)`);
  assert.ok(report.casual.min >= 0.25, `${n}: casual never saves under 25% (${(report.casual.min * 100).toFixed(0)}%)`);
  assert.ok(report.steady.avg >= report.casual.avg - 0.02, `${n}: steadier hands save at least as much`);
  assert.ok(report.idle.avg < report.casual.avg / 2, `${n}: without Dora most of the washing is lost`);
  assert.ok(report['no-assist'].avg < report.casual.avg - 0.03, `${n}: the assist helps (no-assist saves less than casual)`);
  all.push(report);
}
assert.ok(all[1].casual.avg < all[0].casual.avg, 'the evening block is harder than the afternoon one');
console.log('\nSquall bot: PASS');
