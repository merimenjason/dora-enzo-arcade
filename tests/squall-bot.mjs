// Squall bots: Dora played the way people play her (HumanDora in lib/squall-ai.ts: 12-15 ticks of reaction time before
// every press, one press at a time, wrong ones now and then), on all four stages. Three players:
//  * casual: the assist on (the default), 8% wrong presses and a 12-tick dither between moves. Must earn a star in
//    every round of every stage, whatever the seed.
//  * steady: the assist on, 3% wrong presses, no dither. Saves at least as much as casual.
//  * no-assist: casual hands with the assist off. Must save less than with it on, across the stages.
// And a round with nobody at the keys, which saves nothing.
// Three stars are always in reach of steady hands. `--quick` runs fewer seeds.
// Run after compiling the engine into .checks/ (npm run bot:squall).
import assert from 'node:assert/strict';
import { SquallGame, rng, idlePad, LEVELS } from '../.checks/squall-game.js';
import { HumanDora } from '../.checks/squall-ai.js';

const SEEDS = process.argv.includes('--quick') ? 8 : 30;
function play(seed, kind, level) {
  const g = new SquallGame(seed, { assist: kind !== 'no-assist', level });
  const bot = kind === 'idle' ? null : new HumanDora(rng(seed * 31 + 7), kind === 'steady' ? [12, 15] : [24, 27], kind === 'steady' ? 0.03 : 0.08);
  const n = {};
  for (let t = 0; t < 120 * 60 && !g.over; t++) { g.step(bot ? bot.pad(g) : idlePad()); for (const e of g.events) n[e.k] = (n[e.k] ?? 0) + 1; }
  return { over: g.over, ...g.tally, share: g.tally.saved / g.tally.total, stars: g.stars, n, secs: g.tick / 60 };
}
const avg = (rs, f) => rs.reduce((a, r) => a + f(r), 0) / rs.length;
let on = 0, off = 0;
for (let level = 0; level < LEVELS.length; level++) {
  const lv = LEVELS[level], rep = {};
  console.log(`${level + 1} ${lv.name}, ${lv.place}`);
  for (const kind of ['casual', 'steady', 'no-assist', 'idle']) {
    const rs = []; for (let s = 1; s <= SEEDS; s++) rs.push(play(s, kind, level));
    rep[kind] = rs;
    const ev = (k) => avg(rs, (r) => r.n[k] ?? 0).toFixed(1);
    console.log(`  ${kind.padEnd(9)} saved ${(avg(rs, (r) => r.share) * 100).toFixed(0)}% (worst ${(Math.min(...rs.map((r) => r.share)) * 100).toFixed(0)}%) of ${rs[0].total}  stars ${[0, 1, 2, 3].map((k) => rs.filter((r) => r.stars === k).length).join('/')}  in arms at the end ${avg(rs, (r) => r.carried).toFixed(1)}  long jumps ${ev('long')}  gusts ${ev('gust')} catches ${ev('catch')}  crows ${ev('crow')} pegs ${ev('crow-peg')}  ${avg(rs, (r) => r.secs).toFixed(0)}s`);
  }
  for (const k in rep) assert.ok(rep[k].every((r) => r.over), `${lv.name}: ${k} finishes every round`);
  assert.ok(rep.casual.every((r) => r.stars >= 1), `${lv.name}: casual earns a star on every seed`);
  assert.ok(avg(rep.steady, (r) => r.share) >= avg(rep.casual, (r) => r.share), `${lv.name}: steadier hands save at least as much`);
  assert.ok(rep.steady.some((r) => r.stars === 3), `${lv.name}: three stars can be earned`);
  assert.ok(rep.idle.every((r) => r.saved === 0 && r.stars === 0), `${lv.name}: nobody at the keys saves nothing`);
  if (level === 1) assert.ok(avg(rep.casual, (r) => r.n.long ?? 0) >= 2, 'the long jump is used');
  if (level >= 2) assert.ok(avg(rep.casual, (r) => r.n.gust ?? 0) >= 1, `${lv.name}: gusts come`);
  if (level === 3) assert.ok(avg(rep.casual, (r) => r.n.crow ?? 0) >= 1, 'crows come');
  on += avg(rep.casual, (r) => r.share); off += avg(rep['no-assist'], (r) => r.share);
}
assert.ok(off < on - 0.1, `the assist helps (${(on / 4 * 100).toFixed(0)}% with it, ${(off / 4 * 100).toFixed(0)}% without)`);
console.log('\nSquall bot: PASS');
