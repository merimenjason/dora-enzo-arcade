// A Nice Quiet Hill: the rules. node tests/hill.mjs (npm run test:hill compiles first)
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import {
  FILL, FLY, HEAD, TICK, canLook, golden, hangs, lookAgain, presents, shelf, showMe, visit, allFull, begin, bedsOf, bell, chain, crowd, freeBeds, ifBuilt, ifMoved, over, soon, spare, today, why, build, buyUp, canSneeze, click, cost, create, dear, go, grab, crosses, hold, hush,
  luck, nose, offers, waits, wares, tonight, lure, level, brings, others, pick, price, put, ready, storey, step, stroll, swap, town, worth, wouldBe,
} from '../.checks/hill-game.js';
import { BELL_PLOT, FIRST, KINDS, OWN, PLOTS, ROWS, SHELF, STREETS, headOf, lanes, marks, roadTo, streetOf, titled } from '../.checks/hill-town.js';
import { holds } from '../.checks/hill-habits.js';
import { BELL, DAYS, LAST, UPS } from '../.checks/hill-days.js';
import { PICTURES, figure } from '../.checks/hill-love.js';
import { bridgeMove, loose, shop } from '../.checks/hill-now.js';
import * as Tie from '../.checks/hill-tie.js';
import { VOICES, said } from '../.checks/hill-voices.js';
import { missed, ringIn, settled } from '../.checks/hill-miss.js';
import { beaten, goal } from '../.checks/hill-now.js';
import { bests, freeIn, netCard, netMove } from '../.checks/hill-net.js';
const test = (name, f) => { f(); console.log('ok ' + name); };
const run = (g, secs, each) => { const ev = []; for (let i = 0; i < secs * 60; i++) { step(g); ev.push(...g.ev); each?.(g, ev); g.ev.length = 0; } return ev; };
const until = (g, f, max = 400) => { const ev = []; for (let i = 0; i < max * 60; i++) { step(g); ev.push(...g.ev); g.ev.length = 0; if (f(g, ev)) return ev; } assert.fail('never came'); };
/** a day, awake, with houses from [plot, kind] */
const at = (day, houses = []) => { const g = create(7); g.bell = g.awake = true; begin(g, day); g.enzoT = 1e9; for (const [i, k] of houses) put(g, i, k, 1); g.pops = []; g.calls = []; g.ev.length = 0; for (const h of g.houses) if (h) h.fill = 1; return g; };
const air = (g) => { g.nose.v = 99; for (let i = 0; i < 3; i++) nose(g); return until(g, (o) => o.nose.phase === 'hang', 5); };
const row = FIRST;

test('nineteen plots, the bell in the middle, and three for every friend', () => {
  assert.equal(PLOTS.length, OWN + 12);
  assert.equal(PLOTS[BELL_PLOT].zone, 'bell');
  // everybody is his neighbour's neighbour, and nobody has the bell for one
  PLOTS.forEach((p, i) => p.near.forEach((j) => assert.ok(j !== BELL_PLOT && (i === BELL_PLOT || PLOTS[j].near.includes(i)))));
});
test('a street is three certain kinds in a straight row, in any order', () => {
  for (const s of STREETS) {
    assert.equal(new Set(s.kinds).size, 3);
    const [a, b, c] = s.kinds, n = STREETS.indexOf(s);
    for (const o of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) assert.equal(streetOf(...o), n);
  }
  const t = PLOTS.map(() => -1);
  STREETS[0].kinds.forEach((k, n) => (t[row[n]] = k));
  assert.equal(lanes(t).length, 1);
  // three neighbours round a corner are no street
  const [a] = row, [b, c] = PLOTS[a].near.filter((i) => i && i < OWN && PLOTS[i].near.some((j) => PLOTS[a].near.includes(j) && j));
  const u = PLOTS.map(() => -1);
  [u[a], u[b], u[c]] = STREETS[0].kinds;
  if (!ROWS.some((r) => [a, b, c].every((i) => r.includes(i)))) assert.equal(lanes(u).length, 0);
});
test('every kind is on the shelf some day, and every street can be built from what is there', () => {
  assert.equal(new Set(SHELF.flat()).size, KINDS.length);
  for (const s of STREETS) assert.ok(s.kinds.every((k) => SHELF.some((d) => d.includes(k))), s.name);
});
test('the first three houses, the bell, and nothing before it that gives him away', () => {
  const g = create(1);
  assert.ok(!build(g, 1), 'only the first three plots are open');
  // the third has to be rung together
  assert.ok(build(g, FIRST[0]) && build(g, FIRST[1]) && !build(g, FIRST[2]));
  g.coins = 16;
  assert.ok(build(g, FIRST[2]));
  assert.ok(g.lanes.length === 1, 'they make the first street');
  bell(g);
  assert.ok(!g.bell, 'the bell has to be paid for');
  g.coins = BELL;
  bell(g);
  assert.ok(g.bell && !g.awake);
  assert.equal(g.coins, 0);
  run(g, 0.5);
  bell(g);
  assert.equal(g.state, 'wake');
  const ev = until(g, (o) => o.day === 2, 12), names = ev.map((e) => e.type);
  for (const n of ['eyes', 'rise', 'stood', 'step', 'walk']) assert.ok(names.includes(n), n);
});
test('the times of the waking are those of the test loop', () => {
  const g = at(2);
  Object.assign(g, { day: 1, awake: true, state: 'wake', stateT: 0 });
  const t = {};
  for (let i = 0; i < 600; i++) { step(g); for (const e of g.ev) t[e.type] ??= (i + 1) * TICK; g.ev.length = 0; }
  for (const [n, s] of [['eyes', 0.95], ['rise', 2.3], ['stood', 5.3], ['step', 6.35], ['walk', 8.2]]) assert.ok(Math.abs(t[n] - s) < 0.04, n + ' ' + t[n]);
});
test('a ring runs through the street, each house pays more than the one before, and folk come', () => {
  const g = at(2, STREETS[0].kinds.map((k, n) => [row[n], k]));
  for (const i of row) g.houses[i].floor = 1;
  click(g, row[0]);
  const ev = run(g, 1.5), pops = ev.filter((e) => e.type === 'pop' && e.by === 'you');
  assert.equal(pops.length, 3);
  assert.deepEqual(pops.map((p) => p.link), [1, 2, 3]);
  assert.ok(ev.some((e) => e.type === 'lane'));
  assert.ok(g.folk > 0);
  assert.ok(!ready(g, row[0]));
  run(g, FILL + 0.2);
  assert.ok(ready(g, row[0]));
});
test('houses change places only while he sneezes, and the hand can hold one when time is up', () => {
  const g = at(2, [[13, 0], [14, 1]]);
  assert.ok(!swap(g, 13, 14));
  air(g);
  assert.ok(wouldBe(g, 13, 15) && swap(g, 13, 15));
  assert.equal(g.houses[13], null);
  hold(g, 14, 13);
  until(g, (o) => !o.nose.phase, 20);
  assert.equal(g.houses[13].kind, 1);
  assert.equal(g.houses[15].kind, 0);
});
test('the day stands still while they fly', () => {
  const g = at(2, [[13, 0]]);
  run(g, 1);
  air(g);
  const t = g.dayT;
  run(g, 3);
  assert.equal(g.dayT, t);
});
test('a street that comes true in the air rings by itself when it lands', () => {
  const k = STREETS[0].kinds, off = PLOTS.findIndex((p, i) => i > 0 && i < OWN && p.from <= 2 && !row.includes(i) && !PLOTS[row[2]].near.includes(i));
  const g = at(3, [[row[0], k[0]], [row[1], k[1]], [off, k[2]]]);
  assert.equal(g.lanes.length, 0);
  air(g);
  assert.ok(swap(g, off, row[2]));
  const ev = until(g, (o) => !o.nose.phase, 20).concat(run(g, 2));
  assert.ok(ev.some((e) => e.type === 'true' && e.first));
  assert.ok(ev.some((e) => e.type === 'pop' && e.by === 'self'));
  assert.equal(ev.filter((e) => e.type === 'landed').length, 3);
});
test('marked plots: three times as good for those who like it, shut for the others', () => {
  for (let d = 3; d <= LAST; d++) assert.ok(marks(d).length, 'day ' + d);
  const m = marks(3)[0], g = at(3, [[m.on[0], m.like[0]], [m.on[1], 2]]);
  assert.equal(luck(g, m.on[0]), 3);
  assert.equal(luck(g, m.on[1]), 0);
  until(g, (_, ev) => ev.some((e) => e.type === 'surge'), 10);
  assert.ok(ready(g, m.on[0]));
  assert.ok(!ready(g, m.on[1]));
  const v = worth(g, m.on[0]);
  g.day = 2;
  assert.ok(Math.abs(v / worth(g, m.on[0]) - 3) < 1e-9);
});
test('snow: an oven keeps its neighbours open all day, whoever touches no warmth freezes, and in the nape there is none', () => {
  // two houses that freeze by themselves, one of them beside a bakery
  const cold = KINDS.findIndex((k, i) => i !== 1 && !k.warm), g = at(6, [[13, 1], [14, cold], [11, cold]]);
  run(g, 5);
  assert.ok(PLOTS[13].near.includes(14) && !PLOTS[13].near.includes(11));
  assert.deepEqual([13, 14, 11].map((i) => luck(g, i)), [1, 1, 0]);
  assert.ok(ready(g, 13) && ready(g, 14) && !ready(g, 11));
  swap(g, 14, 11);
  assert.ok(marks(6)[0].on.every((i) => PLOTS[i].zone !== 'nape'));
});
const B = STREETS[0].kinds, street = () => at(3, B.map((k, n) => [row[n], k]));
const again = (g) => { for (const h of g.houses) if (h) Object.assign(h, { fill: 1, shut: 0 }); click(g, row[1]); return run(g, 0.6); };
test('a street rings only when all its lanterns are lit, and a click before that spends nothing', () => {
  const g = street();
  g.houses[row[2]].fill = 0.3;
  click(g, row[0]);
  assert.ok(ready(g, row[0]) && !g.pops.length);
  assert.deepEqual(g.ev.filter((e) => e.type === 'dark').map((e) => e.at), [row[2]]);
  g.houses[row[2]].fill = 1;
  click(g, row[0]);
  assert.equal(g.pops.length, 3);
});
test('folk move in until the beds are full; a full street still pays, but half, and brings nobody', () => {
  const g = street(), l = g.lanes[0], n = bedsOf(g, l).n;
  assert.equal(n, 2 * 2 + 2 + 2, 'the mill stands in the waves, the others do not like them');
  g.surge = 99;
  let first = 0, last = 0;
  for (let k = 0; k < 9; k++) { const c = g.coins; const f = freeBeds(g, l); again(g); if (f) first = g.coins - c; else last = g.coins - c; }
  assert.equal(bedsOf(g, l).in, n);
  assert.equal(crowd(g), n, 'the bar, the card and the beds count the same');
  assert.ok(last > 0 && last < first);
  assert.ok(allFull(g));
});
test('beds come back only with a change: a floor, or a street that has not stood today; there and back gives none', () => {
  const g = street(), l = () => g.lanes[0];
  g.surge = 99;
  for (let k = 0; k < 9; k++) again(g);
  g.coins = 9999;
  assert.ok(build(g, row[1], B[1]));
  assert.equal(freeBeds(g, l()), 2);
  for (let k = 0; k < 9; k++) again(g);
  // away and back in two sneezes
  const off = 17;
  for (const [i, j] of [[row[0], off], [off, row[0]]]) {
    air(g);
    if (j === row[0]) { const w = ifMoved(g, i, j).streets[0]; assert.ok(w.stood && w.beds === 0, 'the hand says so before it lets go'); }
    assert.ok(swap(g, i, j));
    until(g, (o) => !o.nose.phase, 20);
  }
  assert.equal(g.lanes.length, 1);
  assert.equal(spare(g), 0);
});
test('a street that stood there yesterday opens with one bed a house, and with all of them where the day is good for it', () => {
  const g = at(4, B.map((k, n) => [row[n], k]));
  begin(g, 4);
  assert.equal(bedsOf(g, g.lanes[0]).n, 3);
  begin(g, 3);
  assert.equal(bedsOf(g, g.lanes[0]).n, 4 + 1 + 1);
});
test('nothing that is built on free ground ever breaks a street, and one click rings every street through the house', () => {
  const g = at(2), r = (i) => (i * 7919) % 17;
  for (let n = 0; n < 18; n++) {
    const was = g.lanes.map((l) => l.s + ':' + l.at), i = [...PLOTS.keys()].find((j) => j > 0 && j < OWN && !g.houses[j]);
    put(g, i, r(n + 3) % 5);
    const now = g.lanes.map((l) => l.s + ':' + l.at);
    assert.ok(was.every((w) => now.includes(w)));
  }
  for (const h of g.houses) if (h) h.fill = 1;
  g.pops = [];
  for (const l of g.lanes) for (const i of l.at) assert.ok(chain(g, i).through.includes(l));
});
test('a lost day repeated with nothing changed: a quarter of the folk and hardly a bed', () => {
  const g = street();
  g.surge = 1e9;
  for (let k = 0; k < 9; k++) again(g);
  const n = crowd(g);
  Object.assign(g, { state: 'night', won: false, tally: n });
  go(g);
  assert.equal(crowd(g), Math.floor(n / 4));
  assert.ok(crowd(g) + spare(g) < n);
});
test('the marks of a day stay until its danger is over; until then tomorrow is only spoken of', () => {
  const g = at(3);
  g.dayT = DAYS[3].len * 0.7;
  assert.equal(today(g)[0].what, 'wave');
  assert.equal(soon(g)[0].what, marks(4)[0].what);
  g.dayT = DAYS[3].len * 0.81;
  assert.ok(over(g) && !today(g).length);
});
test('the bar and the card show one number, also while the others move in', () => {
  const g = at(2);
  g.folk = g.folk0 + 60;
  Object.assign(g, { state: 'meet', stateT: 1 });
  bell(g);
  assert.ok(g.won && g.joined > 0);
  const seen = new Set();
  until(g, (o) => { seen.add(crowd(o)); return o.state === 'night'; }, 20);
  assert.deepEqual([...seen], [60]);
});
test('the evening card knows what was missing', () => {
  const g = street();
  g.opened = 1;
  for (const b of Object.values(g.beds)) b.in = b.n;
  assert.equal(why(g).why, 'still');
  g.sneezes = 1;
  // three new streets in a whole day: that is the reason, whatever the waves did
  Object.assign(g, { opened: 3, full: 6, dull: 20 });
  assert.deepEqual([why(g).why, why(g).n], ['few', 3]);
  Object.assign(g, { opened: 11, full: 40, dull: 20 });
  assert.deepEqual([why(g).why, why(g).n], ['full', 40]);
  Object.assign(g, { full: 0, dull: 60 });
  assert.equal(why(g).why, 'barred');
  Object.assign(g, { dull: 0, flats: 3 });
  assert.equal(why(g).why, 'flat');
});
test('while the ring is gold a tickle works, whatever else he is doing; the itch and the drumming foot wait', () => {
  for (const what of ['nothing', 'itch', 'thump', 'stone', 'end']) {
    const g = at(7, [[13, 0], [14, 1], [15, 2]]);
    g.nose.v = 99;
    if (what === 'itch') g.itch = { i: 14, n: 2, need: 6, t: 1, lim: 5.5 };
    if (what === 'thump') Object.assign(g, { thump: 2, thumpT: 0.3 });
    if (what === 'stone') g.stone = { i: 14, t: 0.4, lim: FLY, hit: false };
    if (what === 'end') g.dayT = DAYS[7].len - 0.05;
    const all = [];
    for (let n = 0; n < 3; n++) { nose(g); all.push(...run(g, 0.12)); }
    assert.ok(g.nose.phase, what);
    const ev = until(g, (o) => !o.nose.phase, 30);
    assert.ok(ev.some((e) => e.type === 'choo') && !!g.itch === (what === 'itch') && !g.houses.some((h) => h?.down), what);
    if (what === 'thump') assert.equal([...all, ...ev, ...run(g, 2)].filter((e) => e.type === 'thump').length, 2);
  }
  // before that it answers in words
  const g = at(3);
  g.nose.v = 3;
  nose(g);
  assert.ok(g.ev.some((e) => e.type === 'sniff'));
});
test('the first time they fly it takes twice as long, and one house and one plot are shown that make a new street', () => {
  const g = at(2, [[13, 0], [14, 1], [9, 2]]);
  g.far = 2;
  air(g);
  assert.equal(hangs(g), 12);
  const s = showMe(g);
  assert.ok(ifMoved(g, s.i, s.j).streets.some((q) => q.beds && !q.stood));
  until(g, (o) => !o.nose.phase, 30);
  air(g);
  assert.equal(hangs(g), 6);
});
test('nothing shines that the day will shut; what tomorrow shuts is told', () => {
  const g = at(3, [[13, 0], [14, 1]]);
  // a tearoom in the waves would make a street that nobody can ring
  const wet = marks(3)[0].on;
  for (let i = 1; i < OWN; i++) for (const k of [0, 1, 2, 3, 4]) if (!g.houses[i]) { const w = ifBuilt(g, i, k); if (golden(w)) assert.ok(w.streets.some((q) => q.l.at.every((j) => !wet.includes(j) || [0, 4].includes(j === i ? k : g.houses[j].kind)))); }
  g.dayT = DAYS[3].len * 0.7;
  assert.equal(ifBuilt(g, marks(4)[0].on[0], 0).next, 0);
  assert.equal(ifBuilt(g, marks(4)[0].on[0], 1).next, 3);
});
test('a floor costs by the beds it makes', () => {
  const g = at(3, [[13, 0], [14, 1], [15, 2], [9, 0]]);
  assert.ok(g.lanes.length >= 1);
  const n = (i) => g.lanes.filter((l) => l.at.includes(i)).length, off = PLOTS.findIndex((_, i) => i > 0 && i < OWN && g.houses[i] && n(i) === 1);
  put(g, 5, 2, 1);
  for (const i of [13, 14, 15, 9]) if (n(i) > 1) assert.ok(Math.abs(storey(g, i) / n(i) - storey(g, off) / n(off)) <= 1);
  assert.ok(storey(g, off) < 48, 'less than the 48 coins of the bakery the stranger had beside it');
});
test('beyond the visitor every ten folk bring something; ten a second look, twenty-five a second present', () => {
  const g = at(4);
  Object.assign(g, { coins: 0, folk: g.folk0 + DAYS[4].folk });
  assert.deepEqual(run(g, 0.1).filter((e) => e.type === 'tens').map((e) => e.n), [0]);
  assert.equal(g.coins, 0);
  g.folk += 26;
  assert.deepEqual(run(g, 0.1).filter((e) => e.type === 'tens').map((e) => e.more), [10, 20, 25]);
  assert.ok(g.coins > 0);
  Object.assign(g, { state: 'night', won: true, tally: DAYS[4].folk + 26 });
  assert.equal(presents(g), 2);
  const a = offers(g).map((o) => o.id);
  assert.ok(canLook(g) && lookAgain(g) && !canLook(g));
  assert.notDeepEqual(offers(g).map((o) => o.id), a);
  const c = g.coins;
  assert.ok(buyUp(g, offers(g)[0].id) && buyUp(g, offers(g)[1].id) && g.coins === c && price(g) === dear(g));
});
test('a click on a street that Enzo has rung this very moment is no mistake; later it is one', () => {
  const g = at(2, [[13, 0], [14, 1], [15, 2]]);
  Object.assign(g, { enzoT: 0.01 });
  for (const h of g.houses) if (h) h.fill = 1;
  until(g, (o) => o.quick.by === 'enzo' && o.quick.at.includes(14) && !o.pops.length, 20);
  click(g, 14);
  assert.ok(g.ev.some((e) => e.type === 'quick' && e.by === 'enzo') && !g.ev.some((e) => e.type === 'dark'));
  g.enzoT = 99;
  g.ev = [];
  run(g, 1.3);
  g.houses[14].fill = 0;
  click(g, 14);
  assert.ok(g.ev.some((e) => e.type === 'dark'));
});
test('the evening bell never costs a day: it waits for those who can still come, and for nobody else', () => {
  const g = at(4, [[13, 0], [14, 1], [15, 2]]);
  run(g, 0.2);
  for (const h of g.houses) if (h) h.fill = 1;
  const b = g.beds[Object.keys(g.beds)[0]];
  Object.assign(b, { n: 9, in: 0 });
  Object.assign(g, { state: 'meet', stateT: 1, won: null, folk: g.folk0 + goal(g) - 3, enzoT: 99, pops: [], calls: [] });
  assert.equal(waits(g).more, 3);
  bell(g);
  assert.ok(g.won === null && g.ev.some((e) => e.type === 'stay' && e.more === 3), 'below the goal it only says how many');
  g.stateT = 7;
  run(g, 0.5);
  assert.equal(g.won, null, 'and it does not ring by itself');
  click(g, 14);
  until(g, (o) => o.won !== null, 20);
  assert.equal(g.won, true);
  // nobody left who could come: then it rings
  const h = at(4, [[13, 0], [14, 1], [15, 2]]);
  Object.assign(h, { state: 'meet', stateT: 1, won: null, folk: h.folk0 + 5 });
  assert.equal(waits(h), null);
  bell(h);
  assert.equal(h.won, false);
  // and nobody waits for ever
  Object.assign(g, { state: 'meet', stateT: 15.1, won: null, folk: g.folk0 + goal(g) - 1 });
  assert.equal(waits(g), null);
});
test('goal reached, more on their way for another present: a press on the bell takes nothing away', () => {
  const g = at(4, [[13, 0], [14, 1], [15, 2]]);
  run(g, 0.2);
  for (const h of g.houses) if (h) h.fill = 1;
  Object.assign(g, { state: 'meet', stateT: 1, won: null, enzoT: 99, pops: [], calls: [] });
  // as many as it takes until somebody is worth waiting for although the day is won
  let w = null;
  for (let n = goal(g); n < goal(g) + 400 && !w; n++) {
    Object.assign(Object.values(g.beds)[0], { n: 9, in: 0 });
    g.folk = g.folk0 + n;
    w = waits(g);
  }
  assert.ok(beaten(g) && w && w.what, 'there is such an evening');
  bell(g);
  assert.ok(g.won === null && g.ev.some((e) => e.type === 'stay' && e.more === w.more));
  g.stateT = 15.1;
  g.time += 1;
  bell(g);
  assert.equal(g.won, true, 'after its time it rings');
});
test('on the day of the stones every theatre and every smithy holds one, wherever it stands; no other day, no other house', () => {
  const kinds = marks(7).find((m) => m.what === 'stone').like;
  for (const i of PLOTS.keys()) {
    if (!i || i > 18) continue;
    for (const k of kinds) assert.ok(holds(at(7, [[i, k]]), i), `plot ${i}`);
    for (const k of kinds) assert.ok(!holds(at(2, [[i, k]]), i));
  }
  const plain = [0, 1, 2].filter((k) => !kinds.includes(k)), g = at(7, [[2, plain[0]]]);
  assert.ok(!holds(g, 2));
});
test('presents: as many as were promised, nothing full, a new one first, and each says its step', () => {
  for (let seed = 1; seed < 9; seed++) {
    const g = at(2);
    for (let d = 2; d < LAST; d++) {
      Object.assign(g, { day: d, far: d, looked: 0, got: [], bought: 0, state: 'day', won: null, folk0: 0, folk: DAYS[d].folk + (seed % 2 ? 30 : 12), tries: 1 });
      const said = tonight(g), l = lure(g);
      Object.assign(g, { state: 'night', won: true, tally: g.folk });
      assert.equal(Math.min(presents(g), wares(g).length), said, `day ${d}`);
      assert.ok(wares(g).length >= 2 && wares(g).every((u) => g.ups[u.id] < u.max && level(g, u) <= u.max && brings(g, u)));
      if (l?.what !== 'other presents' && !(seed % 2)) assert.equal(canLook(g), g.day > 1 && others(g));
      if (d > 3) assert.ok(wares(g).some((u) => !g.ups[u.id]) || UPS.every((u) => u.from > d || g.ups[u.id]), 'one that the town has none of');
      const three = wares(g).map((u) => u.id).join();
      for (let n = 0; n < said; n++) assert.ok(buyUp(g, offers(g)[(seed + d) % offers(g).length].id));
      assert.equal(wares(g).map((u) => u.id).join(), three, 'the shelf stays as it is while one takes from it');
    }
  }
});
test('an old day can be walked once more: the town stays, no presents, and the road goes on where it was', () => {
  const g = at(5, [[13, 0], [14, 1], [15, 2], [4, 3]]);
  g.best = { 2: 44, 3: 91 };
  g.tries = 3;
  assert.ok(!visit(g, 5) && visit(g, 3));
  assert.deepEqual([g.day, g.home], [3, 5]);
  assert.deepEqual(shelf(g), SHELF[5]);
  assert.ok(g.houses[4]);
  Object.assign(g, { state: 'night', won: true, tally: 120 });
  assert.equal(offers(g).length, 0);
  go(g);
  assert.deepEqual([g.day, g.home, g.state, g.tries], [5, 0, 'day', 3], 'and a lost day is not washed clean by the detour');
});
test('an itch: six clicks and he drums his foot, or sneezes at once in the pepper wood. Left alone he claps houses flat', () => {
  const g = at(2, STREETS[0].kinds.map((k, n) => [row[n], k]));
  until(g, (o) => o.itch, 80);
  for (let n = 0, i = g.itch.i; n < 6; n++) click(g, i);
  assert.ok(!g.itch && g.thump === 3);
  const ev = run(g, 3);
  assert.equal(ev.filter((e) => e.type === 'thump').length, 3);
  assert.ok(ev.some((e) => e.type === 'lane'));
  const p = at(4, STREETS[0].kinds.map((k, n) => [row[n], k]));
  p.nose.v = 0;
  until(p, (o) => o.itch, 80);
  for (let n = 0, i = p.itch.i; n < 6; n++) click(p, i);
  assert.ok(canSneeze(p));
  until(p, (o) => o.itch, 80);
  const ev2 = until(p, (o) => !o.itch, 12);
  const s = ev2.find((e) => e.type === 'slam');
  assert.ok(s);
  for (const i of s.hit) { for (let n = 0; n < 3; n++) click(p, i); assert.ok(!p.houses[i].down); }
});
test('the night: a quiet street sends up dreams, and each one caught is one more; too loud, and they burst, but nobody leaves', () => {
  const q = STREETS.findIndex((s) => s.kinds.reduce((n, k) => n + KINDS[k].loud, 0) <= 2), g = at(5, STREETS[q].kinds.map((k, n) => [row[n], k]));
  assert.ok(q >= 0 && g.lanes.length);
  click(g, row[0]);
  run(g, 1);
  assert.ok(g.drops.length >= 3);
  const n = crowd(g);
  for (const d of [...g.drops].slice(0, 3)) grab(g, d.id);
  assert.equal(crowd(g), n + 3);
  const loud = [4, 7, 8, 11, 12, 16, 17, 18, 13, 14], h = at(5, loud.map((i, k) => [i, k % 3 ? 5 : 3]));
  h.folk = h.folk0 + 50;
  let low = 1e9;
  const ev = run(h, 40, (o) => { loud.forEach((i) => ready(o, i) && click(o, i)); low = Math.min(low, crowd(o)); });
  assert.ok(ev.some((e) => e.type === 'grump') && low >= 50);
});
test('no town is without dreams: the first one comes within ten seconds, also over nothing but forges', () => {
  for (const k of [[5, 5, 5], [3, 5, 3], [0, 0, 0], [1, 0, 2]]) {
    const g = at(5, k.map((q, n) => [row[n], q])), ev = [];
    for (let t = 0; t < 10 * 60; t++) { step(g); ev.push(...g.ev.map((e) => e.type)); g.ev.length = 0; }
    assert.ok(ev.includes('drop'), `houses ${k}`);
    // and it waits until somebody who has never seen one has found it
    assert.ok(g.drops.some((d) => d.life - d.t > 4));
  }
  // nobody touches anything: some more come during the night
  const g = at(5, [[row[0], 5]]);
  const n = run(g, 60).filter((e) => e.type === 'drop').length;
  assert.ok(n >= 6 && n <= 9, `${n} in a minute`);
});
test('day 8: she finds a name for every picture, more for a big one that is alike on both sides, little for the same again', () => {
  const g = at(8, []);
  const lit = KINDS.findIndex((k) => k.lit), set = (on) => figure(PLOTS.map((_, i) => (on.includes(i) ? lit : -1)), []);
  for (const f of PICTURES) assert.equal(set(f.on).name, f.name);
  const a = set(PICTURES[0].on), f = a.folk;
  assert.ok(f > set(PICTURES[0].on.slice(0, 5)).folk);
  assert.ok(figure(PLOTS.map((_, i) => (PICTURES[0].on.includes(i) ? lit : -1)), [], ['A heart']).folk < f / 2);
  for (const i of PICTURES[0].on) put(g, i, lit, 1);
  const ev = run(g, DAYS[8].len);
  assert.ok(ev.filter((e) => e.type === 'look').length >= 2 && g.seen.length >= 2);
});
test('stones: too early does nothing, in time it pays, a miss knocks a house flat, always', () => {
  const g = at(7, [[13, 0], [14, 1], [15, 2]]);
  until(g, (o) => o.stone, 20);
  bell(g);
  assert.ok(g.stone);
  run(g, g.stone.lim - HEAD + 0.1);
  const c = g.coins;
  bell(g);
  assert.ok(!g.stone && g.hits === 1 && g.coins > c && crowd(g) >= 6);
  // the first ones take their time, and he aims at what it hurts
  const h = at(7, [[marks(7)[0].on[0], 0]]);
  const e = until(h, (_, ev) => ev.some((x) => x.type === 'crash'), 20).find((x) => x.type === 'crash');
  assert.deepEqual(e.hit, [e.i]);
});
test('the great walk begins with the bridges alone; waves with the first street over one, stones after that, no fish', () => {
  const walk = (g, secs) => { const seen = []; for (let i = 0; i < secs * 60; i++) { step(g); for (const e of g.ev.splice(0)) seen.push([e.type, g.dayT]); g.nose.v = 0; } return seen; };
  const g = at(9, []), quiet = walk(g, 28);
  assert.ok(!quiet.some(([t]) => ['surge', 'throw', 'drop'].includes(t)) && !g.drops.length, 'nothing comes yet');
  const e = walk(g, 60), first = (t) => e.find(([q]) => q === t)?.[1] ?? Infinity;
  assert.ok(first('surge') > 30 && first('surge') < 45);
  const h = at(9, PLOTS.flatMap((_, i) => (i > 0 && i < OWN ? [[i, [3, 4, 5, 6, 7, 8][i % 6]]] : [])));
  const f = walk(h, 90), of = (t) => f.find(([q]) => q === t)?.[1] ?? Infinity;
  assert.ok(of('surge') < of('throw') && of('throw') < 90, `${of('surge')} ${of('throw')}`);
});
test('several streets of the same houses have a name each', () => {
  const g = at(9, PLOTS.flatMap((_, i) => (i > 0 && i < OWN ? [[i, [0, 1, 2][i % 3]]] : [])));
  assert.ok(g.lanes.length > 3);
  const names = g.lanes.map((l) => titled(g.lanes, l));
  assert.equal(new Set(names).size, names.length, names.join());
  assert.equal(titled([{ s: 0, at: [13, 14, 15] }], { s: 0, at: [13, 14, 15] }), STREETS[0].name);
});
test('a card on a house of its own kind adds a floor and never destroys anything', () => {
  const g = at(3, [[13, 0]]), c = storey(g, 13);
  g.coins = c;
  assert.ok(build(g, 13, 0));
  assert.equal(g.houses[13].floor, 2);
  assert.equal(g.coins, 0);
  g.houses[13].floor = 4;
  g.coins = 9999;
  assert.ok(!build(g, 13, 0));
  assert.equal(g.coins, 9999);
});
test('no coins, no house; and each further one costs more', () => {
  const g = at(3);
  g.coins = 0;
  assert.ok(!build(g, 13, 0));
  assert.ok(g.ev.some((e) => e.type === 'poor'));
  const a = cost(g, 0);
  put(g, 13, 0);
  assert.ok(cost(g, 0) > a);
});
test('a lost day: a quarter of its folk, all houses and coins stay, and he can sneeze at once', () => {
  const g = at(3, [[13, 0], [14, 1], [15, 2]]);
  g.folk = g.folk0 = 12;
  until(g, (o) => o.state === 'meet', 200);
  g.folk = 40;
  run(g, 1);
  bell(g);
  until(g, (o) => o.state === 'night', 20);
  assert.equal(g.won, false);
  go(g);
  assert.deepEqual([g.day, g.tries, g.folk], [3, 2, 19]);
  assert.ok(g.houses[13] && canSneeze(g));
});
test('the evening: after a won day one thing is a present, the next costs what was said all day; after a lost one there is one too', () => {
  const g = at(4);
  Object.assign(g, { state: 'night', won: true, coins: 9999 });
  const o = offers(g);
  assert.equal(o.length, 3);
  assert.equal(price(g), 0);
  assert.ok(buyUp(g, o[0].id));
  assert.equal(g.coins, 9999);
  assert.equal(price(g), dear(g));
  assert.ok(buyUp(g, offers(g)[0].id));
  assert.equal(g.coins, 9999 - dear(g));
  assert.ok(price(g) > dear(g));
  const h = at(4);
  Object.assign(h, { state: 'night', won: false, coins: 9999 });
  assert.equal(price(h), 0);
  assert.ok(buyUp(h, offers(h)[0].id));
  assert.equal(price(h), dear(h), 'and only one');
});
test('after a lost day the visitor comes with a tenth fewer, after two with a fifth', () => {
  const g = at(5);
  assert.deepEqual([1, 2, 3, 4].map((t) => goal(Object.assign(g, { tries: t }))), [1, 0.9, 0.8, 0.8].map((k) => Math.round(DAYS[5].folk * k)));
  g.tries = 2;
  g.folk = g.folk0 + goal(g);
  assert.ok(beaten(g) && settled(g) === 'won');
});
test('a day that is lost for good, or won, may be ended by hand; one that is open may not', () => {
  const g = at(5, [[13, 0], [14, 1]]);
  g.stoneT = g.surge = 1e9;
  g.dayT = 10;
  assert.ok(!ringIn(g) && g.dayT === 10);
  g.dayT = DAYS[5].len * 0.6;
  g.folk = g.folk0 + 20;
  assert.equal(settled(g), 'lost');
  assert.ok(ringIn(g));
  until(g, (o) => o.state === 'meet', 5);
  g.state = 'day'; g.won = null; g.dayT = DAYS[5].len * 0.6;
  g.folk = g.folk0 + Math.round(DAYS[5].folk * 0.55);
  assert.equal(settled(g), '');
});
test('the card after a lost day names a move that was there, and keeps its word', () => {
  const g = at(4, [[13, 0], [14, 1], [6, 2], [7, 0], [3, 1]]);
  Object.assign(g, { state: 'night', won: false, coins: 0 });
  const m = missed(g);
  assert.ok(m && m.from > 0 && m.say.includes(KINDS[m.kind].name.toLowerCase().slice(1)) && m.say.includes(`${m.n} new beds`), m?.say);
  assert.equal(netMove(g, m.from, m.to, marks(4)).n, m.n);
  // the next evening it is another town, and another sentence
  const h = at(4, [[13, 2], [14, 1], [6, 0], [16, 3], [3, 2]]);
  Object.assign(h, { state: 'night', won: false, coins: 0 });
  assert.notEqual(missed(h)?.say, m.say);
  assert.equal(missed(at(4, [[13, 0]])), null);
});
test('the last day: four friends one by one, a street over each bridge, then one ring from head to head', () => {
  const ks = [3, 4, 5, 6, 7, 8], g = at(LAST, PLOTS.flatMap((_, i) => (i > 0 && i < OWN ? [[i, ks[i % 6]]] : [])));
  g.folk = 100;
  const seen = [];
  for (let n = 0; n < 4; n++) {
    // the next one is there within four seconds of the last one being tied, if not before
    if (g.heads < n + 1) seen.push(...until(g, (o) => o.heads === n + 1, n ? 1.5 : 4));
    assert.ok(headOf(n).every((i) => g.houses[i]), 'they bring a row');
    if (!crosses(n, g.lanes)) {
      air(g);
      for (let m; (m = bridgeMove(g)); ) assert.ok(swap(g, m.i, m.j));
      seen.push(...until(g, (o) => !o.nose.phase, 30), ...run(g, 2));
    }
    assert.ok(crosses(n, g.lanes));
    for (let k = 0; k < 40 && !g.ties.includes(n); k++) { for (const h of g.houses) if (h) Object.assign(h, { fill: 1, shut: 0 }); click(g, roadTo(n)[0]); seen.push(...run(g, 0.5)); }
    assert.ok(g.ties.includes(n) && g.joinedUp === g.ties.length);
  }
  assert.ok(hush(g));
  const t = g.dayT;
  run(g, 9);
  assert.equal(g.dayT, t, 'the day waits for the last ring');
  assert.equal(g.state, 'day');
  // whoever never comes to the bell hears Enzo ring it, and everything goes on as if he had been the hand
  const o = structuredClone(g),
    his = run(o, 6).find((e) => e.type === 'last');
  assert.ok(his?.by === 'enzo' && his.heads === 4 && o.state === 'end', 'after ten seconds Enzo rings');
  assert.ok(!run(o, 20).some((e) => ['bong', 'last'].includes(e.type)), 'and only once');
  bell(g);
  const last = g.ev.find((e) => e.type === 'last');
  assert.ok(last && g.state === 'end');
  assert.equal(last.heads, 4);
  assert.equal(new Set(last.at).size, g.houses.filter(Boolean).length, 'nobody is left out');
});
test('what ties a friend: every sign is true, none is left out, and one house short means one more move', () => {
  let gold = 0, near = 0;
  for (let s = 0; s < 40; s++) {
    const g = at(LAST, PLOTS.flatMap((_, i) => (i > 0 && i < OWN ? [[i, (i * 5 + s * 7 + ((i * s) % 5)) % 9]] : [])));
    until(g, (o) => o.heads >= 1 + (s % 2), 30);
    // two of the same as over there: nothing fits either of them, and it takes two moves
    if (s > 25) for (const n of Tie.open(g)) for (const i of roadTo(n)) g.houses[i].kind = g.houses[headOf(n)[0]].kind;
    const all = Tie.moves(g), ns = Tie.open(g), ends = (o) => ns.filter((n) => crosses(n, wouldBe(g, ...o)));
    for (let i = 1; i < OWN; i++) for (let j = 1; j < OWN; j++) {
      if (i === j) continue;
      const t = all.get(i * 64 + j), e = ends([i, j]);
      assert.equal(!!t && !t.left, e.length > 0, `${s}: ${i} to ${j}`);
      if (t && !t.left) { assert.ok(e.includes(t.n)); gold++; }
      if (!t?.left) continue;
      near++;
      // and from there one more move ties the same friend
      const w = g.houses.slice();
      [g.houses[i], g.houses[j]] = [g.houses[j], g.houses[i]];
      assert.ok([...Tie.moves(g).values()].some((o) => o.n === t.n && !o.left), `${s}: ${i} to ${j} is one short`);
      g.houses = w;
    }
  }
  assert.ok(gold > 100 && near > 20, `${gold} ${near}`);
  assert.deepEqual(Tie.open(at(3)), []);
  assert.deepEqual(Tie.called(3), 'her');
});
test('the last day: any friend who is here can be tied first, two at most wait at once, and the shop is shut', () => {
  const ks = [3, 4, 5, 6, 7, 8], g = at(LAST, PLOTS.flatMap((_, i) => (i > 0 && i < OWN ? [[i, ks[i % 6]]] : [])));
  assert.equal(shop(g), false);
  until(g, (o) => o.heads === 2, 30);
  assert.deepEqual(loose(g), [0, 1]);
  assert.equal(shop(g), false);
  run(g, 40);
  assert.equal(g.heads, 2, 'nobody else comes while two are waiting');
  air(g);
  for (let m; !crosses(1, g.lanes) && (m = bridgeMove(g, 1)); ) assert.ok(swap(g, m.i, m.j));
  until(g, (o) => !o.nose.phase, 30);
  for (let k = 0; k < 60 && !g.ties.includes(1); k++) { for (const h of g.houses) if (h) Object.assign(h, { fill: 1, shut: 0 }); click(g, roadTo(1)[0]); run(g, 0.5); }
  assert.deepEqual(loose(g).slice(0, 1), [0]);
  until(g, (o) => o.heads === 3, 2);
});
test('a street that hangs over the bridge ties the friend: nobody has to ring it, and it may have hung there before he came', () => {
  const ks = [3, 4, 5, 6, 7, 8], g = at(LAST, PLOTS.flatMap((_, i) => (i > 0 && i < OWN ? [[i, ks[i % 6]]] : [])));
  until(g, (o) => o.heads === 1, 25);
  if (!crosses(0, g.lanes)) { air(g); for (let m; (m = bridgeMove(g)); ) assert.ok(swap(g, m.i, m.j)); until(g, (o) => !o.nose.phase, 30); }
  // every lantern dark, every bed taken: it hangs there, and that is enough
  Object.assign(g, { ties: [], joinedUp: 0, pops: [], calls: [], enzoT: 99 });
  for (const h of g.houses) if (h) Object.assign(h, { fill: 0, shut: 9 });
  until(g, (o) => o.joinedUp === 1, 4.5);
});
test('after the end of the road any day of it can be walked again, with the town as it is', () => {
  const g = at(LAST, FIRST.map((i, k) => [i, k]));
  assert.equal(stroll(g, 4), false, 'not before the end');
  Object.assign(g, { free: true, state: 'end', best: { 4: 300 }, heads: 4, joinedUp: 4, ties: [0, 1, 2, 3] });
  for (const n of [0, 1, 2, 3]) headOf(n).forEach((i, k) => put(g, i, k, 1));
  assert.equal(stroll(g, 1), false, 'the first day comes but once');
  assert.ok(stroll(g, 4));
  assert.equal(g.day, 4);
  assert.equal(g.state, 'day');
  assert.ok(g.houses.slice(OWN).every((h) => !h), 'the friends have gone home');
  assert.deepEqual(FIRST.map((i) => g.houses[i]?.kind), [0, 1, 2]);
  assert.equal(g.best[4], 300);
});
test('an evening on the last day: friends who are tied stay for the next try', () => {
  const g = at(LAST);
  Object.assign(g, { heads: 2, joinedUp: 2, ties: [0, 1], state: 'night', won: false });
  for (const n of [0, 1]) for (const i of headOf(n)) put(g, i, 3, 3);
  go(g);
  assert.equal(g.heads, 2);
  assert.ok(headOf(1).every((i) => g.houses[i]) && !g.houses[headOf(2)[0]]);
});
test('the same seed and the same hand give the same day; a saved state goes on as if nothing had been', () => {
  const play = (cut) => { let g = at(4, STREETS[0].kinds.map((k, n) => [row[n], k])); for (let i = 0; i < 3000; i++) { if (i % 50 === 0) click(g, row[(i / 50) % 3]); step(g); g.ev.length = 0; if (i === cut) g = JSON.parse(JSON.stringify(g)); } return JSON.stringify(g); };
  assert.equal(play(-1), play(-1));
  assert.equal(play(-1), play(1234));
});
test('no day is under a minute, and there is something to beat on every evening but the last', () => {
  for (let d = 2; d <= LAST; d++) assert.ok(DAYS[d].len >= 60 && (d === LAST || DAYS[d].folk > 0));
});
test('no rules file knows the browser, or is too long', () => {
  for (const n of ['town', 'beds', 'days', 'state', 'now', 'ring', 'sneeze', 'habits', 'game', 'bot', 'tie']) {
    const s = readFileSync(new URL(`../lib/hill-${n}.ts`, import.meta.url), 'utf8');
    assert.ok(s.split('\n').length <= 800, n);
    assert.ok(!/\b(document|window|localStorage)\b|Math\.random\(\)|Date\.now/.test(s), n);
  }
});
test('the number on a plot is what the town has more, or less, once everybody is down', () => {
  // a town by chance on every day, and every legal move of three in a row: the promise against the beds that are there after it
  const die = (() => { let a = 11; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  let lost = 0, shut = 0, seen = 0;
  for (let day = 2; day < LAST; day++) for (let n = 0; n < 8; n++) {
    const g = at(day), kinds = SHELF[day];
    for (let i = 1; i < OWN; i++) if (die() < 0.75 && PLOTS[i].from <= day) put(g, i, kinds[Math.floor(die() * kinds.length)], 1 + Math.floor(die() * 3));
    // a part of the guests is there already
    for (const k in g.beds) g.beds[k].in = Math.floor(die() * (g.beds[k].n + 1));
    g.pops = []; g.calls = []; g.stoneT = g.surge = 1e9; g.itches = 9;
    air(g);
    let hope = freeIn(g);
    for (let m = 0; m < 3; m++) {
      const all = g.houses.flatMap((h, i) => (h && i && i < OWN ? PLOTS.flatMap((_, j) => (j && j < OWN && j !== i && PLOTS[j].from <= day ? [[i, j]] : [])) : [])), [i, j] = all[Math.floor(die() * all.length)], w = netMove(g, i, j);
      if (w.shut) shut++;
      if (w.n < 0) lost++;
      hope += w.n;
      assert.ok(swap(g, i, j));
      assert.equal(freeIn(g), hope, `day ${day}: the bar says at once what will be free`);
    }
    // down they come; what rings by itself then is counted back
    nose(g);
    let came = 0;
    for (let q = 0; q < 600 && g.nose.phase; q++) { step(g); for (const e of g.ev) if (e.type === 'lane') came += e.n; g.ev.length = 0; }
    if (!over(g)) { assert.equal(freeIn(g) + came, hope, `day ${day}: and that is what is there`); seen++; }
    // the same for a card
    g.coins = 9999;
    for (const i of [1, 5, 9, 14]) {
      const k = kinds[Math.floor(die() * kinds.length)], was = freeIn(g), w = PLOTS[i].from <= day && !g.nose.phase ? netCard(g, i, k).n : null;
      if (w === null || !build(g, i, k)) continue;
      assert.equal(freeIn(g), was + w, 'a card keeps its word too');
    }
  }
  assert.ok(lost > 20 && shut > 5 && seen > 40, `${lost} ${shut} ${seen}`);
});
test('the best place for a house is the largest of its numbers', () => {
  const g = at(3, [[13, 0], [14, 1], [6, 2], [7, 0]]);
  air(g);
  const b = bests(g);
  assert.equal(b[0], null);
  for (const o of b) if (o) assert.equal(netMove(g, o.i, o.j).n, o.n);
  assert.equal(b[6].n, Math.max(...PLOTS.flatMap((_, j) => (j && j < OWN && j !== 6 && PLOTS[j].from <= 3 ? [netMove(g, 6, j).n] : []))));
});
test('every voice has its file and its moment, and no file lies there for nothing', () => {
  const dir = 'public/hill/voice/',
    names = Object.keys(VOICES),
    heard = new Set();
  for (const n of names) assert.ok(existsSync(`${dir}${n}.mp3`), n);
  assert.deepEqual(readdirSync(dir).sort(), names.map((n) => `${n}.mp3`).sort());
  assert.ok(names.reduce((s, n) => s + statSync(`${dir}${n}.mp3`).size, 0) < 1e6);
  const moments = ['eyes', 'rise', 'inhale', 'choo', 'itch', 'bliss', 'grump', 'crash', 'dawn', 'look', 'filled', 'throw', 'header', 'join', 'ring', ...['answer', 'rise', 'see', 'rest'].map((s) => ['gran', { s }]), ['tickle', { n: 1 }], ['night', { won: true }], ['enzo', { s: 1 }]];
  // some are left to chance
  for (let k = 0; k < 60; k++) for (const m of moments) for (let day = 1; day <= 10; day++) for (const q of said({ type: Array.isArray(m) ? m[0] : m, ...(Array.isArray(m) ? m[1] : {}) }, { day })) heard.add(q.name);
  assert.deepEqual([...heard].sort(), names.sort());
  // he says nothing while she looks at him
  for (const s of ['answer', 'eyes', 'rise', 'stand', 'stood', 'see', 'hand', 'lift', 'set', 'sit', 'rest']) for (const q of said({ type: 'gran', s })) assert.ok(q.name.startsWith('gran'));
});
