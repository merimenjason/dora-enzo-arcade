// Takraw, the Toa Payoh Open: the draw, the schedule and table, the energy, the divisions, the memory and the save
// (lib/takraw-open.ts), and the engine's side of it: a game to 11 booked only at the end, the lineup, tired teammates,
// pairs, the standing read, and nothing of it outside the Open.
import assert from 'node:assert/strict';
import { createTakraw, freshSave, parseSave, rng } from '../.checks/takraw-game.js';
import { ALL_CLUBS, MATES, RALLY_CALL, SEASONS, VOICE, seasonOf } from '../.checks/takraw-data.js';
import { existsSync } from 'node:fs';
import { PROF, makeBot } from './takraw-bot.mjs';
import { DIVISIONS, OPEN, OPEN_ART, PAIRS, PERK, TRAIT, animal, book, draw, freshHabits, freshOpen, knownFor, knownLines, knownShort, openMates, others, pairOf, parseOpen, pool, raise, recall, rivalAt, scouting, setSquad, spend, startLeague, suggestLineup, suggestSquad, table, tired, traits } from '../.checks/takraw-open.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const won = (id) => Object.fromEntries(ALL_CLUBS.slice(0, id ? ALL_CLUBS.findIndex((c) => c.id === id) + 1 : ALL_CLUBS.length).map((c) => [c.id, true])), all = won();

/* the draw */
{
  for (const stage of ['heron', 'siamese', 'sunbear', 'gaur', 'worldxi', '']) { const b = won(stage); let last = []; const seen = new Set(); let same = 0;
    for (let k = 1; k <= 120; k++) { const r = draw(k, b, last), cs = r.map((id) => ALL_CLUBS.find((c) => c.id === id)); 
      assert.ok(r.length === 4 && cs.every((c) => b[c.id]), `league ${k} draws beaten clubs`);
      assert.equal(new Set(cs.map(animal)).size, 4, `league ${k}: four animals`); assert.equal(new Set(cs.map((c) => c.name)).size, 4);
      assert.equal(new Set(cs.map((c) => traits(c.p)[0])).size, 4, `league ${k} after ${stage || 'everything'}: four styles`);
      assert.ok(ALL_CLUBS.indexOf(cs[0]) < ALL_CLUBS.indexOf(cs[3]), 'in story order'); same += r.filter((x) => last.includes(x)).length; last = r; r.forEach((x) => seen.add(x)); }
    ok(seen.size >= pool(b).length * .7, `after ${stage || 'everything'}, 120 leagues meet most of the ${pool(b).length} clubs (${seen.size})`);
    if (pool(b).length > 14) ok(same < 12, `and rarely the same rival twice running (${same} of 476)`); }
  eq(draw(7, all), draw(7, all), 'the same league number draws the same four');
  ok(new Set([1, 2, 3, 4, 5, 6].map((k) => draw(k, all).join())).size === 6, 'and another league another four');
  const four = draw(3, all).map((id) => seasonOf(id)); ok(four[3] - four[0] >= 6, `a spread of seasons (${four})`);
  ok(!pool(all).some((c) => c.id === 'macaque') && pool(all).some((c) => c.id === 'macaque2'), 'a club beaten twice is drawn once, as it last played');
}
/* the scouting card */
for (const c of ALL_CLUBS) { const s = scouting(c); assert.ok(s.length >= 1 && s.length <= 2 && s.every((x) => x[0] && x[1]), `${c.id} has something to know`); for (const t of traits(c.p)) assert.ok(TRAIT[t]); } n++;
/* the floors */
for (const c of ALL_CLUBS) for (let d = 0; d < 3; d++) { const r = raise(c, d), f = DIVISIONS[d].floor; assert.ok(r.p.dig >= f.dig && r.p.dig >= c.p.dig && r.p.spikeT <= f.spikeT && r.p.err <= f.err && r.p.aim >= f.aim && r.p.spd >= f.spd && r.p.stuff >= f.stuff && r.p.guess >= f.guess && r.p.srv >= f.srv); assert.equal(r.id, c.id); assert.equal(r.p.fake, c.p.fake); assert.equal(r.sets, undefined); } n++;
for (let d = 1; d < 3; d++) ok(DIVISIONS[d].floor.dig > DIVISIONS[d - 1].floor.dig && DIVISIONS[d].floor.spikeT < DIVISIONS[d - 1].floor.spikeT && DIVISIONS[d].scout > DIVISIONS[d - 1].scout && DIVISIONS[d].cup > DIVISIONS[d - 1].cup, `${DIVISIONS[d].name} is harder and pays more than ${DIVISIONS[d - 1].name}`);

/* the schedule and the table */
const league = (o, scores) => { const L = startLeague(o, all); setSquad(L, ['tupai', 'kopi', 'mochi', 'lulu', 'boon']); for (const [us, them] of scores) book(o, { us, them, start: L.squad[L.res.length % 5], sub: '', h: freshHabits() }); return L; };
{
  const L = league(freshOpen(), Array(8).fill([11, 5]));
  eq([0, 1, 2, 3, 4, 5, 6, 7].map((i) => rivalAt(L, i).id), [...L.rivals, ...L.rivals], 'four rivals, met twice, in the same order');
  for (const leg of [0, 4]) { const t = table(L, leg + 4); ok(t.every((r) => r.p === leg + 4), `after match ${leg + 4} everyone has played ${leg + 4}`); }
  const pairs = new Map(); for (let i = 0; i < 8; i++) for (const x of others(L, i)) { const k = [x.a, x.b].sort().join(); pairs.set(k, (pairs.get(k) || 0) + 1); const hi = Math.max(x.sa, x.sb), lo = Math.min(x.sa, x.sb); assert.ok((hi === 11 && lo <= 9) || (hi === 12 && lo === 10) || (hi === 13 && lo === 11), `${hi}–${lo} is a score`); }
  ok(pairs.size === 6 && [...pairs.values()].every((v) => v === 2), 'every pair of rivals meets twice');
  eq(others(L, 2), others(L, 2), 'the other results come from the league, not from the dice');
  const t = table(L); ok(t.reduce((s, r) => s + r.d, 0) === 0 && t.reduce((s, r) => s + r.pts, 0) === 60 && t.reduce((s, r) => s + r.w, 0) === 20, 'twenty matches, sixty points, and the differences cancel out');
  ok(t[0].id === 'us' && t[0].pts === 24, 'eight wins top the table');
  for (let i = 1; i < 5; i++) ok(t[i - 1].pts > t[i].pts || (t[i - 1].pts === t[i].pts && t[i - 1].d >= t[i].d), 'points first, then points difference');
  const tops = (w) => { let t = 0; for (let k = 0; k < 200; k++) { const o = { ...freshOpen(), n: k }; league(o, Array.from({ length: 8 }, (_, i) => (i * 5 % 8 < w ? [11, 7] : [8, 11]))); if (o.cur.closed.place === 1) t++; } return t / 200; };
  const T = [4, 5, 6, 7].map(tops); console.log(`title with 4, 5, 6 and 7 wins of 8: ${T.map((x) => Math.round(x * 100) + '%').join(', ')}`);
  ok(T[0] < .1 && T[1] > .02 && T[1] < .6 && T[2] > .5 && T[3] > .95, 'six wins of eight usually take the trophy, five sometimes');
}
/* up and down */
{
  const o = freshOpen(), W = Array(8).fill([11, 3]), X = Array(8).fill([3, 11]);
  league(o, W); ok(o.div === 1 && o.cups[0] === 1 && o.cur.closed.moved === 1 && o.cur.closed.cup === DIVISIONS[0].cup, 'top of Community goes up, with the trophy');
  league(o, W); ok(o.div === 2 && o.cups[1] === 1, 'and National'); league(o, W); ok(o.div === 2 && o.cups[2] === 1 && o.cur.closed.moved === 0, 'World repeats'); league(o, W); ok(o.cups[2] === 2 && o.n === 4, 'and counts its trophies');
  league(o, X); ok(o.div === 1 && o.cur.closed.place === 5 && o.cur.closed.cup === 0, 'the bottom goes down'); league(o, X); league(o, X); ok(o.div === 0 && o.cur.closed.moved === 0, 'never below Community');
}
/* energy */
{
  eq(spend({ a: 3, b: 3, c: 1, d: 3, e: 0 }, 'a', 'b'), { a: 1, b: 2, c: 2, d: 3, e: 1 }, 'starting costs 2, coming on 1, a match off gives 1 back, up to 3');
  eq(spend({ a: 0, b: 0 }, 'a', 'b'), { a: 0, b: 0 }, 'and never below 0: the tired may still play');
  const L = startLeague(freshOpen(), all); setSquad(L, ['tupai', 'wichien', 'mochi', 'tukae', 'boon']); let worst = 0;
  for (let i = 0; i < 8; i++) { const [a, b] = suggestLineup(L, {}); assert.ok(a !== b && L.squad.includes(a) && L.squad.includes(b)); if (tired(L, a)) worst++; L.energy = spend(L.energy, a, b); } ok(worst === 0, 'a squad of five lasts the league when the freshest play');
  eq(suggestLineup({ ...L, energy: Object.fromEntries(L.squad.map((id) => [id, 3])) }, { tukae: 5 }), ['tukae', 'wichien'], 'the card opens with the best trained of the fresh, and a partner');
  const ids = openMates(all); ok(ids.length === MATES.length - 1 && !ids.includes('marsey'), 'the squad is picked from everyone unlocked'); eq(openMates(won('heron')), ['tupai', 'kopi', 'mochi', 'lulu', 'boon', 'tukae'], 'six of them after the cup');
  const s = suggestSquad(ids, 'bima', { eira: 4 }); ok(s.length === 5 && s[0] === 'bima' && s[1] === 'eira', 'the suggestion starts with the teammate on court, then the best trained');
}
/* pairs and perks */
ok(PAIRS.length >= 8 && PAIRS.length <= 10 && PAIRS.every((p) => MATES.some((m) => m.id === p.a) && MATES.some((m) => m.id === p.b) && p.a !== p.b && p.name && p.why), 'eight to ten pairs of teammates'); ok(pairOf('wichien', 'tukae') === pairOf('tukae', 'wichien') && !pairOf('tukae', 'mochi'), 'a pair works both ways');
ok(MATES.every((m) => PERK[m.id]), 'every teammate has a short perk');

/* the memory */
{
  const h = { serves: { kuda0: 6, plain2: 2, curve1: 1 }, guns: [0, 1, 3], blocks: [1, 5] }, k = recall(h);
  eq(Object.keys(k).sort(), ['block', 'gun'], 'the two strongest habits are remembered'); const s = recall({ ...h, guns: [1, 1, 1] });
  eq(s.serve, { kind: 'kuda', lane: 0, n: 6, of: 9 }, 'the kuda to the left, 6 of 9'); ok(knownLines(s).some((x) => x[0] === 'You served the kuda to the left 6 times out of 9.' && x[1] === 'They’ll be waiting there.'), 'said in plain words');
  eq(recall({ serves: { kuda0: 2, kuda1: 2, plain2: 2, curve1: 2 }, guns: [1, 1, 0], blocks: [3, 3] }), {}, 'varied play leaves nothing to remember'); eq(recall(freshHabits()), {}, 'nor does nothing at all');
  ok(!recall({ ...freshHabits(), blocks: [9, 0] }, false).block, 'with no double block yet, single blocks are no habit'); ok(/single block/.test(knownShort(recall({ ...freshHabits(), blocks: [9, 0] }))), 'with one, they are');
}
/* the save */
{
  const o = freshOpen(), L = league(o, [[11, 5], [12, 10], [11, 13]]); L.res[0].h = { serves: { kuda0: 6 }, guns: [1, 0, 2], blocks: [2, 3] }; o.told.card = true;
  const back = (v) => parseSave(JSON.stringify({ ...freshSave(), beaten: all, open: v })).open;
  eq(back(o), JSON.parse(JSON.stringify(o)), 'a league half played comes back as it was');
  const done = freshOpen(); league(done, Array(8).fill([11, 4])); eq(back(done), JSON.parse(JSON.stringify(done)), 'and a finished one');
  eq(parseSave('{}').open, undefined, 'an old save has no Open'); eq(parseOpen('x', all), undefined); eq(parseOpen([], all), undefined);
  for (const bad of [{ rivals: ['otter'] }, { rivals: ['otter', 'otter', 'boar', 'heron'] }, { squad: ['tupai'] }, { res: [{ us: 50, them: -4 }] }, { res: [{ us: 11, them: 10 }] }, { res: Array(9).fill({ us: 11, them: 1 }) }, { squad: [] }]) { const r = back({ ...o, div: 1, cups: [2, 0, 0], cur: { ...L, ...bad } }); assert.ok(r && !r.cur && r.div === 1 && r.cups[0] === 2, `a broken league is dropped, the division and trophies kept (${JSON.stringify(bad).slice(0, 40)})`); } n++;
  const odd = back({ n: 'x', div: 9, cups: 'no', cur: { ...L, energy: { tupai: 99, kopi: 'a' }, bench: 'nobody' } }); ok(odd.n === 0 && odd.div === 2 && odd.cups.join() === '0,0,0' && odd.cur.energy.tupai === 3 && odd.cur.energy.kopi === 3 && odd.cur.bench === '', 'odd numbers are put in range');
  ok(!parseSave(JSON.stringify({ ...freshSave(), beaten: won('heron'), open: { ...o, cur: { ...L, squad: ['tupai', 'kopi', 'mochi', 'lulu', 'eira'] } } })).open.cur, 'nobody plays who has not joined');
}

/* ---------- the engine ---------- */
const set = (o = {}, beaten = all) => { const save = { ...freshSave(), beaten, mate: 'mochi', bench: 'lulu', train: { tupai: 5, kopi: 5 }, coins: 100, ...o }, g = createTakraw({ seed: 5, save }); save.open ??= freshOpen(); const L = startLeague(save.open, beaten); setSquad(L, ['tupai', 'kopi', 'mochi', 'lulu', 'boon']); return { g, save, L }; };
const end = (g, us = true, to = 11) => { let r = null; g.events.length = 0; for (let i = 0; i < to; i++) g.point(us, 'test'); for (let i = 0; i < 1200 && !r; i++) { g.step(1 / 120); r = g.events.find((e) => e.type === 'result'); } return r; };
{
  const { g, save, L } = set(); ok(g.startOpen('tupai', 'kopi'), 'a match starts'); ok(g.G.open && g.G.mateNow.id === 'tupai' && g.G.benchNow === 'kopi' && !g.G.bo3 && g.G.venue === 'home' && !g.G.story, 'with its own lineup, at home, one game');
  ok(save.mate === 'mochi' && save.bench === 'lulu', 'the side panel’s picks are left alone'); ok(g.benchLocked(), 'and wait until the match is over'); g.setMate('boon'); ok(save.mate === 'mochi', 'a swap there does nothing');
  ok(g.G.club.id === L.rivals[0] && g.G.club.p.dig >= DIVISIONS[0].floor.dig, 'the first rival, raised to the division'); ok(!g.startOpen('tupai', 'kopi'), 'one match at a time');
  for (let i = 0; i < 10; i++) g.point(true, 'test'); ok(!g.G.over && g.matchPoint() && g.late(), '10–0 is match point'); eq(save.coins, 100, 'no coins yet');
  g.leave(); ok(save.coins === 100 && L.res.length === 0 && L.energy.tupai === 3 && !g.G.open && !save.bests[L.rivals[0]], 'leaving costs nothing and records nothing'); eq(g.mateSel().id, 'mochi', 'and the panel’s teammate is back');
  g.startOpen('tupai', 'kopi'); const r = end(g); ok(r && r.won && r.open, 'the match is booked'); eq([L.res.length, L.res[0].us, L.res[0].them, L.res[0].start, L.res[0].sub], [1, 11, 0, 'tupai', '']);
  eq(save.coins, 100 + 22 + DIVISIONS[0].win, '2 coins a point and the win, once'); eq(r.open.coins, 22 + DIVISIONS[0].win); ok(L.energy.tupai === 1 && L.energy.kopi === 3 && !g.G.open, 'starting cost 2; the bench stayed on it');
  ok(!save.bests[L.rivals[0]], 'a game to 11 is not a best');
}
{ // win by two, the cap, the deuce call
  const { g, L } = set(); g.startOpen('tupai', ''); ok(g.G.benchNow === '', 'nobody on the bench is fine'); for (let i = 0; i < 10; i++) { g.point(true, 'a'); g.point(false, 'b'); } eq(g.ticker.text, 'Ten all. Must win by two!'); g.point(true, 'a'); ok(!g.G.over, '11–10 is not over'); g.point(false, 'b'); g.point(true, 'a'); ok(!g.G.over); g.point(false, 'b'); g.point(false, 'b'); ok(g.G.over, '13 ends it'); eq([L.res[0].us, L.res[0].them], [12, 13]); }
{ // fresh from the cup: nothing is held against a player who has no other way, and no tip names a move still locked
  const tips = new Set(); let plays = 0;
  for (let seed = 1; seed <= 12; seed++) { const save = { ...freshSave(), beaten: won('heron'), knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, mate: 'tupai', open: freshOpen() }, g = createTakraw({ seed, save }); setSquad(startLeague(save.open, save.beaten), ['tupai', 'kopi', 'mochi', 'lulu', 'boon']); g.startOpen('tupai', '');
    g.beforeStep = makeBot(g, PROF.good, rng(seed), 0, 1, 0, 0, false, 0, 0, null); let end = false; for (let i = 0; i < 120 * 900 && !end; i++) { g.step(1 / 120); if (g.ticker) tips.add(g.ticker.text); end = g.events.some((e) => e.type === 'result'); g.events.length = 0; } plays += g.G.log.filter((l) => /Off our block/.test(l)).length; }
  ok(plays === 0, 'single blocks are not played off our hands before the double block opens'); const bad = [...tips].filter((t) => /curve|counter|double block|feint|timeout|\bsub\b|dive/i.test(t)); eq(bad, [], 'no locked move is named'); ok([...tips].some((t) => /read that serve/.test(t)), 'the tips were seen'); }
{ // the bench opens with season nine; before it there is none
  const { g } = set({}, won('heron')); g.startOpen('tupai', 'kopi'); ok(g.G.benchNow === '' && !g.subOpen(), 'no bench before the SEA Games are won'); }
{ // tired, pairs and the ice box
  const { g, save, L } = set({ icebox: 3 }); L.energy.kopi = 0; g.startOpen('tupai', 'kopi'); ok(g.G.open.pair?.name === 'Treetop neighbours' && g.G.open.tired.includes('kopi'), 'Tupai and Kopi are a pair, and Kopi is tired');
  const single = () => g.blockReach(); ok(g.tr('tupai') === 5, 'a fresh starter’s training counts'); g.sub(); for (let i = 0; i < 200; i++) g.step(1 / 120); ok(g.G.mateNow.id === 'kopi' && g.G.open.subbed === 'kopi', 'Kopi comes on');
  eq(g.tr('kopi'), 2, 'tired: none of the training, but the ice box and the pair still give a step each'); const a = single(); for (let i = 0; i < 3; i++) { g.point(true, 'x'); for (let k = 0; k < 260; k++) g.step(1 / 120); } ok(g.G.open.pairLeft === 0 && g.tr('kopi') === 1 && single() < a, 'the pair lasts three rallies; the ice box its nine');
  end(g, true, 8); ok(L.energy.tupai === 1 && L.energy.kopi === 0 && L.energy.mochi === 3 && L.res[0].sub === 'kopi', 'coming on is booked'); ok(save.train.kopi === 5, 'the training itself is never lost'); g.toMenu(); g.startOpen('mochi', 'lulu'); ok(!g.G.open.pair && g.G.open.pairLeft === 0, 'no pair, no step'); }
{ // the standing read: only in the return leg, from what was recorded
  const { g, L } = set(); for (let i = 0; i < 4; i++) { g.startOpen('tupai', 'kopi'); ok(g.G.open.known === null, `match ${i + 1}: nothing to remember yet`); if (i === 0) g.G.open.h = { serves: { kuda0: 6, plain2: 3 }, guns: [0, 0, 3], blocks: [1, 1] }; const r = end(g); if (i === 0) eq(r.open.noted, recall(L.res[0].h), 'the result says what they noted'); g.toMenu(); }
  eq(knownFor(L, 4), { serve: { kind: 'kuda', lane: 0, n: 6, of: 9 }, gun: { lane: 2, n: 3, of: 3 } }); g.startOpen('lulu', 'boon'); eq(g.G.open.known, knownFor(L, 4), 'match 5: the engine reads what the card says');
  for (let i = 0; i < 200; i++) g.step(1 / 120); ok(g.A.o3.x < 2, `their back player stands where we served (${g.A.o3.x.toFixed(1)} m)`); const r = end(g); ok(r.open.noted === null, 'a return leg is not noted again'); }
{ // the last match: the trophy, the division, the voice
  const { g, save, L } = set(); for (let i = 0; i < 7; i++) { g.startOpen('tupai', ''); end(g); g.events.length = 0; g.toMenu(); } const c0 = save.coins; g.startOpen('tupai', ''); const r = end(g);
  ok(r.open.cup === DIVISIONS[0].cup && save.coins === c0 + 22 + DIVISIONS[0].win + r.open.cup && L.closed.place === 1 && save.open.div === 1, 'the trophy pays and the division is up'); ok(g.events.some((e) => e.type === 'voice' && RALLY_CALL.openTrophy.includes(e.line)), 'Uncle Lim calls the trophy'); g.toMenu(); ok(!g.startOpen('tupai', ''), 'a finished league has no ninth match');
  g.reset(); eq(save.open, undefined, 'Reset clears the Open');
  const q = set(); q.g.startOpen('tupai', 'kopi'); q.g.reset(); ok(!q.g.G.run && !q.g.G.open && q.g.G.mode === 'menu' && !q.save.open, 'and ends a match of it, with nothing booked'); }
{ // nothing of it anywhere else
  const { g } = set(); g.startMatch(SEASONS[0].clubs[0], false, 'home'); ok(!g.G.open && g.G.mateNow.id === 'mochi' && g.snapshot().open === undefined, 'a quick match knows nothing of the Open'); for (let i = 0; i < 11; i++) g.point(true, 'x'); ok(!g.G.over, 'and still goes to 21'); g.leave(); }
const lines = ['openLeague', 'openReturn', 'openKnown', 'openTrophy'].flatMap((k) => RALLY_CALL[k]); ok(lines.length >= 6 && lines.length <= 8 && lines.every((t) => VOICE[t] && existsSync('public' + VOICE[t])), 'every new line of Uncle Lim’s is recorded');
ok([OPEN_ART.trophy, OPEN_ART.banner].every((f) => !f || existsSync('public' + f)), 'the paintings the cards show exist');
console.log(`takraw open: ${n} checks passed`);
