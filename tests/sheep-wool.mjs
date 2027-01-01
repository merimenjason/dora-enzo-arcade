// Definitely Not Sheep: what wool buys, and when. Whoever hurries through can pay for one more thing after each place; whoever looks
// round has everything by the end of place 9. Nothing pays twice. node tests/sheep-wool.mjs [--n=2] [--short: each place once, and two of them again]
import assert from 'node:assert/strict';
import { create, step } from '../.checks/sheep-game.js';
import { PLACES } from '../.checks/sheep-places.js';
import { HIDDEN } from '../.checks/sheep-road.js';
import { WARES, beasts, blank, buy, finish, gearOf, hidden, late, nextDoor, read } from '../.checks/sheep-save.js';
import { walker } from '../.checks/sheep-walker.js';

const N = Number(process.argv.find((a) => a.startsWith('--n='))?.slice(4) ?? 2),
  SHORT = process.argv.includes('--short'),
  BUILT = PLACES.length - 1;
const play = (s, id, who, seed) => {
  const g = create(seed, { place: PLACES[id], start: Math.max(PLACES[id].from ?? 120, s.from[id] ?? 120), gear: gearOf(s), kinds: beasts(s), paid: s.paid[id] }),
    bot = walker(who, seed);
  let seen = 0;
  while (g.time < 420 && !(g.out > 7.4)) {
    g.ev = [];
    step(g, bot(g));
    for (const e of g.ev) if (e.type === 'wool') seen += e.n;
    else if (e.type === 'munch') seen++;
  }
  assert.ok(g.out, `${who} ${seed} does not get out of place ${id}`);
  assert.equal(seen, g.road.wool, 'the purse and what one sees of it differ');
  return g;
};
let least = [];
const games = [];
for (let seed = 1; seed <= N; seed++) {
  const s = blank(),
    got = [];
  for (let id = 1; id <= BUILT; id++) {
    const g = (games[id] = play(s, id, 'casual', seed)),
      n = finish(s, id, g.count, g.road, 120, 0);
    got.push(n);
    // the cheapest thing on the shelf, after every place
    const w = WARES.filter((q) => !late(s, q) && !s.got.includes(q.id)).sort((a, b) => a.cost - b.cost)[0];
    assert.ok(w, 'the shelf is empty');
    assert.ok(buy(s, w.id), `after place ${id} there are ${s.wool} wool, and the cheapest thing costs ${w.cost} (${got.join(', ')})`);
  }
  least.push(got);
  console.log(`casual ${seed}: ${got.join(', ')} wool, bought ${s.got.join(', ')}, ${s.wool} left`);
}
// everything there is: clover, big moments, hidden flocks
{
  const s = blank();
  let all = 0;
  for (let id = 1; id <= BUILT; id++) {
    const g = SHORT ? games[id] : play(s, id, 'casual', 9),
      eaten = Object.entries(g.road.paid).filter(([k]) => k.startsWith('c')).reduce((n, [, v]) => n + v, 0),
      rest = g.road.patch.reduce((n, q) => n + q.max, 0) - eaten + (hidden(id) ? HIDDEN : 0);
    all += g.road.wool + rest;
    const before = finish(s, id, g.count, g.road, 120, hidden(id)?.n ?? 0);
    assert.ok(before > 0);
    if (SHORT && id !== 2 && id !== 5) continue;
    // the same place once more: only what was left the first time
    const again = play(s, id, 'casual', 9);
    assert.ok(again.road.wool <= rest + 12, `place ${id} pays ${again.road.wool} the second time`);
    console.log(`place ${id}: ${before} in passing, ${before + rest} for whoever looks round; once more: ${again.road.wool}`);
  }
  const total = WARES.reduce((n, w) => n + w.cost, 0);
  assert.ok((all / BUILT) * 9 >= total, `all wares cost ${total}, and nine places give about ${Math.round((all / BUILT) * 9)}`);
  console.log(`all wares cost ${total}; nine places like these give ${Math.round((all / BUILT) * 9)}`);
}
// what is bought does what it says
{
  const s = blank();
  s.wool = 999;
  s.far = 10;
  const g = create(1, { place: PLACES[1], start: 120 }),
    need = nextDoor(1).need;
  assert.equal(need, 120);
  assert.ok(buy(s, 'horns'));
  g.gear = gearOf(s);
  assert.ok(g.gear.horns);
  for (const w of WARES) if (w.id !== 'horns' && !late(s, w)) assert.ok(buy(s, w.id), w.id);
  assert.equal(s.hat, WARES.filter((w) => w.hat && !late(s, w)).at(-1).hat, 'a hat is put on at once');
  const back = read(JSON.stringify(s));
  assert.deepEqual(back.got.sort(), [...s.got].sort());
  assert.equal(read('{"paid":[null,{"c0":7,"x y":3,"break1":"no"}],"wool":-4,"hid":[0,24]}').paid[1].c0, 7);
  assert.equal(read('{"paid":[null,{"c0":7,"x y":3}]}').paid[1]['x y'], undefined);
  assert.equal(read('{"far":9,"from":[0,120,1500]}').from[2], 1500, 'more than 1,200 come along');
}
console.log('wool is worth something');
