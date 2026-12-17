// Takraw rules: run by `npm test` against the compiled engine. Scoring (21, the scorer serves, win by two, capped at
// 25), the serve, coins and story progress, the save loader, the kit shop and the drills passing and failing.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createTakraw, readCourt, CROWD, freshSave, parseSave, rng } from '../.checks/takraw-game.js';
import { CLUBS, DRILLS, SHOES, UPGRADES, STORY, MATES, CALL, VENUES } from '../.checks/takraw-data.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const run = (g, secs, f) => { for (let i = 0; i < secs * 120; i++) { g.step(1 / 120); if (f && f()) return true; } return false; };
const drain = (g) => g.events.splice(0);
const fresh = (seed = 3, save = freshSave()) => { const g = createTakraw({ seed, save }); return g; };
const existsSyncP = (f) => existsSync(new URL('../public' + f, import.meta.url));

/* content */
eq(CLUBS.map((c) => c.id), ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'], 'seven clubs in league order');
ok(CLUBS.every((c) => STORY[c.id] && STORY[c.id].intro.length && STORY[c.id].win.length && STORY[c.id].lose.length), 'every club has a chapter');
eq(DRILLS.map((d) => d.id), ['recv', 'move', 'spike', 'aim', 'set', 'block', 'serve'], 'seven drills, setting and the soft drop among them');
eq(MATES.length, 17); eq(MATES[5].id, 'tukae', 'the old Geckos captain is the sixth teammate'); eq(MATES[6].id, 'wichien', 'the old Siamese captain the seventh'); eq(MATES[7].id, 'batu', 'the old Leopard Cats captain the eighth'); eq(MATES[8].id, 'haneul', 'the old Water Deer captain the ninth'); eq(MATES[9].id, 'henning', 'the old Hedgehogs captain the tenth'); eq(MATES[10].id, 'bima', 'the old Komodos captain the eleventh'); eq(MATES[11].id, 'kenji', 'the old Snow Monkeys captain the twelfth'); eq(MATES[12].id, 'rafael', 'the old Macaws captain the thirteenth'); eq(MATES[13].id, 'juma', 'the old Lions captain the fourteenth'); eq(SHOES.map((s) => s.cost), [0, 30, 70, 80, 110, 110, 160, 190, 230, 280]); eq(UPGRADES.map((u) => u.costs.slice(0, 3)).slice(0, 5), [[15, 30, 50], [10, 25, 45], [20, 40, 70], [15, 35, 60], [12, 30, 55]], 'the first three levels cost what they always did');
ok(Object.values(CALL).every((a) => a.length), 'Uncle Lim has a line for everything');

/* the serve: we serve first, Enzo tosses and the teammate at the back serves */
{
  const g = fresh(); g.startMatch(CLUBS[1], false);
  eq([g.G.serve, g.G.us, g.G.them, g.G.run], ['us', 0, 0, true], 'a match starts 0–0 with our serve');
  // the toss waits for Space, and the serve plays itself: no timing
  ok(run(g, 3, () => g.snapshot().toss) && !g.snapshot().need, 'the toss waits for Space');
  const s = g.snapshot(); eq(s.ctrl, 'mate', 'the teammate serves'); ok(g.call.startsWith('Your serve: press Space to toss'), 'and the call says so');
  run(g, 1.5); ok(g.call.startsWith('Your serve'), 'the serve call stays up until the toss');
  g.keyDown('ArrowLeft'); run(g, 1); const m = g.snapshot().me; g.keyUp('ArrowLeft');
  ok(m.x === g.A.mate.x && g.snapshot().toss, 'holding an arrow to aim does not walk the server away');
  g.press(); ok(!g.snapshot().toss && g.snapshot().need?.kind === 'serve', 'Space tosses'); ok(g.call === '', 'and the serve call goes with the toss');
  ok(run(g, 2, () => !g.snapshot().need || g.snapshot().need.kind !== 'serve'), 'and the serve goes over by itself');
  ok(g.G.them === 0, 'not a fault');
  const h = fresh(4); h.startMatch(CLUBS[1], false);
  ok(run(h, 6, () => h.snapshot().need?.kind === 'serve'), 'an idle server tosses by itself after a few seconds');
  ok(run(h, 2, () => /^Too slow: a soft lob/.test(h.call)), 'and the call says it was a lob and why: ' + h.call);
  const k = fresh(6); k.startMatch(CLUBS[1], false); run(k, .8); k.point(false, 'x'); eq(k.G.serve, 'them', 'the scoring team serves');
  ok(run(k, 3, () => k.call === 'Otters serve'), 'then the Otters serve');
  ok(run(k, 4, () => k.snapshot().need?.kind === 'recv') && !k.snapshot().toss, 'to us, and no toss is left waiting');
}

/* scoring: the scorer serves, coins for our points, win by two, capped at 25 */
{
  const g = fresh(); g.startMatch(CLUBS[0], false); drain(g);
  g.point(true, 'Kill!', { kind: 'kill' }); eq([g.G.us, g.G.serve, g.P.coins, g.G.earned], [1, 'us', 2, 2], 'our point: we serve, 2 coins');
  ok(drain(g).some((e) => e.type === 'save'), 'and the coins are saved');
  g.point(false, 'It drops in', { kind: 'lost' }); eq([g.G.them, g.G.serve, g.P.coins], [1, 'them', 2], 'their point: they serve, no coins');
  ok(g.ticker && g.ticker.head === 'Uncle Lim, on the mic' && g.ticker.text, 'commentary after a point');
  while (g.G.us < 20) g.point(true, 'Kill!'); while (g.G.them < 20) g.point(false, 'x');
  ok(!g.G.over, '20–20 is not over'); ok(CALL.deuce.includes(g.ticker.text), 'deuce is called');
  g.point(true, 'Kill!'); ok(!g.G.over, '21–20 is not over: win by two'); ok(CALL.match.includes(g.ticker.text), 'match point');
  g.point(false, 'x'); g.point(false, 'x'); ok(!g.G.over, '21–22 is not over'); g.point(true, 'x'); g.point(true, 'x'); g.point(false, 'x'); g.point(false, 'x');
  eq([g.G.us, g.G.them], [23, 24]); g.point(true, 'x'); ok(!g.G.over, '24–24 plays on');
  const coins = g.P.coins + 2; g.point(true, 'x'); eq([g.G.us, g.G.them, g.G.over], [25, 24, true], 'capped at 25: 25–24 wins');
  g.point(true, 'x'); eq(g.G.us, 25, 'no points after the end'); drain(g);
  ok(run(g, 3, () => !g.G.run), 'the match ends 1.8 s later');
  const r = drain(g).find((e) => e.type === 'result'); ok(r && r.won && !r.firstWin, 'a quick-match win');
  eq(g.P.coins, coins + 10, 'quick-match win bonus 10'); eq(g.G.earned, 25 * 2 + 10);
}
{
  const g = fresh(); g.startMatch(CLUBS[2], false);
  for (let i = 0; i < 21; i++) g.point(false, 'x'); for (let i = 0; i < 19; i++) g.point(true, 'x');
  ok(g.G.over && g.G.them === 21, '21–0 wins at once (points stop counting once it is over)');
  const g2 = fresh(); g2.startMatch(CLUBS[2], false); for (let i = 0; i < 19; i++) g2.point(true, 'x'); for (let i = 0; i < 21; i++) g2.point(false, 'x');
  ok(g2.G.over && g2.G.them === 21 && g2.G.us === 19, '19–21 is over: two clear at 21');
  run(g2, 3); const r = drain(g2).find((e) => e.type === 'result'); ok(r && !r.won, 'a loss'); eq(g2.P.coins, 19 * 2 + 5, 'a loss still pays 5');
}

/* the story: a win marks the week, pays 25 and the first Gecko win is the finale */
{
  const save = { ...freshSave(), beaten: { monitor: true, otter: true, macaque: true, hornbill: true, mousedeer: true, pangolin: true } };
  const g = fresh(5, save); ok(g.chapterOpen(6) && !fresh().chapterOpen(1), 'a week opens when the one before is beaten');
  g.startMatch(CLUBS[6], true); for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3);
  const r = drain(g).find((e) => e.type === 'result'); ok(r.won && r.firstWin, 'first win over the Geckos'); ok(g.P.beaten.gecko, 'saved as beaten');
  eq(g.P.coins, 42 + 25, 'story win bonus 25');
  g.startMatch(CLUBS[6], true); for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3); ok(!drain(g).find((e) => e.type === 'result').firstWin, 'the second win is not the finale again');
}

/* determinism: one seed, one match */
{
  const play = (seed) => { const g = fresh(seed); g.startMatch(CLUBS[3], false); run(g, 60); return g.G.log.join('|'); };
  eq(play(9), play(9), 'a seed replays a match exactly'); ok(play(9) !== play(10), 'another seed plays differently');
}

/* the save loader: the prototype's rules, typeof per key, clamped numbers */
{
  eq(parseSave(null), freshSave()); eq(parseSave('not json'), freshSave(), 'garbage is a fresh save'); eq(parseSave('[1,2]').coins, 0);
  const s = parseSave(JSON.stringify({ coins: 1000 })); eq([s.coins, s.mate, s.assist, s.sound], [1000, 'tupai', true, true], 'a partial save keeps the defaults');
  const t = parseSave(JSON.stringify({ coins: -5.5, shoes: 9, shoesOn: 2.7, knees: 99, tape: -1, ball: '3', mate: 'rat', beaten: [1], drills: 'yes', assist: false, extra: 1 }));
  eq([t.coins, t.shoes, t.shoesOn, t.knees, t.tape, t.ball, t.mate, t.beaten, t.drills, t.assist], [0, 2, 2, 9, 0, 0, 'tupai', {}, false, false], 'clamped, wrong types ignored');
  ok(!('extra' in t), 'unknown keys dropped');
  eq(parseSave(JSON.stringify({ shoes: 1, shoesOn: 2 })).shoesOn, 1, 'cannot wear shoes not bought');
  // side-grade pairs (11-12-2026): owned one by one in `pairs`, added without a key bump; `shoes` stays the ladder
  for (const old of [{ coins: 40 }, { shoes: 2, shoesOn: 1, coins: 7 }, { shoes: 1, shoesOn: 1, knees: 2 }]) {
    const q = parseSave(JSON.stringify(old)); ok(!('pairs' in q) && q.shoes === (old.shoes || 0) && q.shoesOn === (old.shoesOn || 0), `an older save loads unchanged (${JSON.stringify(old)})`);
    eq(JSON.parse(JSON.stringify(q)), { ...freshSave(), ...old }, 'and saves back the same fields');
  }
  eq(parseSave(JSON.stringify({ shoes: 5, shoesOn: 5 })).shoes, 2, 'the ladder stops at Mizuno: a big shoes number owns no side pair');
  eq(parseSave(JSON.stringify({ shoes: 5, shoesOn: 5 })).shoesOn, 2, 'so it cannot be worn');
  const pq = parseSave(JSON.stringify({ shoes: 2, shoesOn: 4, pairs: ['adidas', 'rat', 'adidas', 3, 'nanyang'] }));
  eq([pq.pairs, pq.shoesOn], [['nanyang', 'adidas'], 4], 'known pairs once each, in shop order; an owned pair stays worn');
  eq(parseSave(JSON.stringify({ shoes: 2, shoesOn: 5, pairs: ['adidas'] })).shoesOn, 2, 'an unowned side pair is not worn');
  eq(parseSave(JSON.stringify({ shoes: 0, shoesOn: 3, pairs: ['nanyang'] })).shoesOn, 3, 'a side pair owned is worn whatever the ladder');
  ok(!('pairs' in parseSave(JSON.stringify({ pairs: 'vans' }))) && !('pairs' in parseSave(JSON.stringify({ pairs: [] }))), 'a broken or empty pairs field is dropped');
  eq(parseSave(JSON.stringify({ mate: 'boon', beaten: { otter: true } })).beaten, { otter: true });
}

/* the kit shop and teammates */
{
  const g = fresh(1, { ...freshSave(), coins: 1000 });
  ok(!g.shoeClick(2), 'Mizuno locked before Asics'); ok(g.shoeClick(1) && g.P.shoes === 1 && g.P.shoesOn === 1 && g.P.coins === 970, 'buy Asics');
  ok(g.shoeClick(2) && g.P.coins === 900); ok(g.shoeClick(0) && g.P.shoesOn === 0 && g.P.coins === 900, 'wear Bata again for free');
  for (const u of ['knees', 'tape', 'ball']) for (let i = 0; i < 4; i++) g.buyUpgrade(u);
  eq([g.P.knees, g.P.tape, g.P.ball, g.P.coins], [3, 3, 3, 900 - 95 - 80 - 130], 'three levels each, then the pro levels wait for the league');
  const poor = fresh(1); ok(!poor.shoeClick(1) && !poor.buyUpgrade('tape'), 'no coins, no kit');
  // the side-grades: Nanyang opens once Mizuno is owned, Adidas and Vans with the end-game kit; any order after that
  const { shoeOwned, shoeStats } = await import('../.checks/takraw-game.js');
  const h = fresh(1, { ...freshSave(), coins: 1000 });
  eq([3, 4, 5].map((i) => h.shoeState(i)), ['locked', 'locked', 'locked'], 'all three side pairs locked on a fresh save');
  ok(!h.shoeClick(3) && h.P.coins === 1000, 'Nanyang cannot be bought before Mizuno');
  h.shoeClick(1); h.shoeClick(2); eq([h.shoeState(3), h.shoeState(4)], ['buy', 'locked'], 'Mizuno opens Nanyang; Adidas waits for the league');
  ok(h.shoeClick(3) && h.P.coins === 1000 - 100 - 80 && h.P.shoesOn === 3 && h.P.shoes === 2, 'buy Nanyang for 80 and wear it; the ladder stays at Mizuno');
  eq(h.P.pairs, ['nanyang']); ok(shoeOwned(h.P, 3) && !shoeOwned(h.P, 4) && h.shoeState(3) === null, 'owned');
  ok(h.shoeClick(2) && h.P.shoesOn === 2 && h.P.coins === 820, 'swap back to Mizuno for free'); ok(h.shoeClick(3) && h.P.coins === 820, 'and Nanyang again for free');
  ok(!h.shoeClick(5), 'Vans locked before the league is won');
  h.P.beaten.gecko = true; eq([h.shoeState(4), h.shoeState(5)], ['buy', 'buy'], 'the league won: both open');
  ok(h.shoeClick(5) && h.P.coins === 710 && h.P.shoesOn === 5, 'buy Vans first, out of shop order'); ok(h.shoeClick(4) && h.P.coins === 600, 'then Adidas');
  eq(h.P.pairs, ['nanyang', 'vans', 'adidas']); eq(parseSave(JSON.stringify(h.P)).pairs, ['nanyang', 'adidas', 'vans'], 'saved and loaded back');
  ok(h.shoeClick(0) && h.P.shoesOn === 0 && h.P.coins === 600, 'and the Bata are still free');
  const tight = fresh(1, { ...freshSave(), coins: 79, shoes: 2, shoesOn: 2 }); ok(!tight.shoeClick(3) && tight.P.pairs === undefined, 'not enough coins: no Nanyang');
  h.reset(); ok(!('pairs' in h.P) && h.P.shoes === 0 && h.P.shoesOn === 0, 'reset clears the side pairs');
  // each early side-grade has one trait of its own, and none is better than Mizuno at everything; championship pairs open after Seasons 9–11
  const side = SHOES.filter((x) => x.side === 'mizuno' || x.side === 'pro');
  eq(side.map((x) => [x.look, x.side]), [['nanyang', 'mizuno'], ['adidas', 'pro'], ['vans', 'pro']], 'three league side-grades');
  eq(SHOES.filter((x) => x.side && !side.includes(x)).map((x) => [x.look, x.side]), [['feiyue', 'asia'], ['onitsuka', 'asia'], ['lining', 'tour'], ['nike', 'olympic']], 'four championship shoes');
  ok(side.every((x) => ['perf', 'dig', 'block', 'kill'].filter((k) => x[k] != null).length === 1), 'one trait each');
  ok(side.every((x) => x.spd > SHOES[2].spd ? (x.perf ?? 1) < 1 : x.spd < SHOES[2].spd), 'faster than Mizuno only with a cost; else slower');
  ok(SHOES.slice(0, 3).every((x) => x.perf == null && x.dig == null && x.block == null && x.kill == null && x.feint == null && x.meter == null), 'the ladder pairs have no trait, so nothing they did changes');
  eq(shoeStats(SHOES[3]).map((r) => r.join(' ')), ['Speed 4 +30% true', 'Jump 2  true', 'Perfect spot -1 −12% false'], 'the shop compares speed, jump and the trait');
  eq(shoeStats(SHOES[5])[2], ['Rivals dig', -1, '−30% of spikes', true], 'Vans: fewer spikes dug, shown as good');
  eq(shoeStats(SHOES[0])[0][2], null, 'Bata: no +0%');
  eq(shoeStats(SHOES[2]).map((r) => r[0]), ['Speed', 'Jump'], 'Mizuno: no trait row');
  g.setMate('boon'); eq([g.P.mate, g.G.mateNow.id], ['boon', 'boon'], 'swapping teammates off court is immediate');
  g.startMatch(CLUBS[0], false); g.setMate('kopi'); eq(g.G.mateNow.id, 'boon', 'in a match the swap waits for the next rally');
  g.point(true, 'x'); run(g, 2); eq(g.G.mateNow.id, 'kopi', 'and takes effect at the serve');
  g.setSetting('assist', false); eq(g.P.assist, false); g.reset(); eq([g.P.coins, g.P.knees, g.P.mate, g.P.beaten, g.P.assist], [0, 0, 'tupai', {}, false], 'reset erases progress and kit, not settings');
}

/* drills: standing in the ring passes, running away fails, three passes finish the drill */
{
  const g = fresh(7); g.startDrills(0); g.drillsReady(0);
  ok(drain(g).some((e) => e.type === 'drillIntro' && e.i === 0), 'drill 1 introduces itself'); eq(g.G.drill.id, 'recv');
  eq([g.call, g.ticker], ['', null], 'a drill card starts with no old banner or ticker');
  g.drillStart(); eq(g.snapshot().ctrl, 'enzo', 'the marker is on Enzo from the first frame');
  // even drill 1 lands a step away: the player has to move
  ok(run(g, 4, () => g.snapshot().need && g.clock >= g.snapshot().need.showAt), 'the first ball');
  { const s = g.snapshot(); const d = Math.hypot(s.need.x - s.me.x, s.need.z - s.me.z); ok(d > g.reachOf('recv') + .1, `drill 1's ring is out of reach of Enzo's start (${d.toFixed(2)} m)`); }
  ok(run(g, 4, () => /ring/.test(g.call)) && g.G.drill.got === 0, 'so standing still does not pass drill 1: ' + g.call);
  // step into the ring (the test puts Enzo on the spot) and it plays itself
  const hit = () => { const got = g.G.drill.got; run(g, 5, () => g.snapshot().need && g.clock >= g.snapshot().need.showAt && g.snapshot().need.Tc - g.clock > .5); const n = g.snapshot().need; g.A.enzo.x = g.A.enzo.tx = n.x; g.A.enzo.z = g.A.enzo.tz = n.z;
    ok(run(g, 5, () => g.G.drill.got > got), 'standing in the ring plays the ball by itself'); };
  hit(); eq(g.G.drill.got, 1, 'no button: a pass'); eq(g.call, 'Perfect touch!', 'dead centre of the ring is a perfect touch');
  ok(run(g, 4, () => g.snapshot().need), 'the next ball');
  { const n = g.snapshot().need; g.A.enzo.x = g.A.enzo.tx = n.x; g.A.enzo.z = g.A.enzo.tz = n.z; }
  g.keyDown(g.snapshot().need.x > 3 ? 'ArrowLeft' : 'ArrowRight'); ok(run(g, 4, () => g.call === 'Too far from the ring'), 'running away: it drops, and the call says why'); g.keyUp('ArrowLeft'); g.keyUp('ArrowRight');
  ok(run(g, 3, () => g.call.endsWith('Try again.')), 'the drill says try again'); eq(g.G.drill.got, 1, 'a miss does not count');
  g.events.length = 0; hit(); hit(); eq(g.G.drill.got, 3);
  ok(g.events.some((e) => e.type === 'drillComplete' && e.i === 0) && !g.G.run, 'three passes finish the drill');
  g.drillDone(0); eq(g.G.drill.id, 'move', 'and the next one is set up');
  // standing still when the ball lands away from you is a miss with a reason
  g.drillStart(); ok(run(g, 5, () => /ring/.test(g.call)) && /^(Too far from|Just outside) the ring$/.test(g.call), 'a ball out of reach says how far');
  // the edge of the ring is a good touch, the middle a perfect one
  { const e = fresh(21); e.startDrills(0); e.drillsReady(0); e.drillStart(); run(e, 4, () => e.snapshot().need);
    e.A.enzo.x = e.snapshot().need.x + .6; e.A.enzo.tx = e.A.enzo.x; e.A.enzo.z = e.A.enzo.tz = e.snapshot().need.z; ok(run(e, 4, () => e.G.drill.got === 1) && e.call === 'Good touch.', 'the edge of the ring is a good touch'); }
  // skipping to the end gives no coins and does not mark training done
  const h = fresh(8); h.startDrills(0); h.drillsReady(0); for (let i = 0; i < DRILLS.length; i++) h.drillSkip(i);
  const done = drain(h).find((e) => e.type === 'drillsDone'); ok(done && done.skipped && !done.first && !h.P.drills && h.P.coins === 0, 'skipped training pays nothing');
}
/* the aim goes with the Space press: an arrow tapped just after it still aims; the block counts from the gold, before the kick */
{
  const g = fresh(13); g.startDrills(3); g.drillsReady(3); g.drillStart();
  ok(run(g, 4, () => { const s = g.snapshot(); return s.need && s.need.kind === 'spike' && g.clock >= s.need.showAt; }), 'the set comes');
  const key = g.G.drill.target < 3 ? 'ArrowLeft' : 'ArrowRight';
  g.press(); run(g, .1); g.keyDown(key); run(g, 1 / 60); g.keyUp(key);
  ok(run(g, 3, () => g.G.drill.got === 1), 'an arrow tapped 0.1 s after Space aims the spike: ' + g.call);
  const b = fresh(14); b.startDrills(5); b.drillsReady(5); b.drillStart(); eq(b.G.drill.id, 'block');
  ok(run(b, 6, () => b.snapshot().threat) && /into the red lane, Space on the gold/.test(b.call), 'the block drill says the whole rule before the gold: ' + b.call);
  ok(run(b, 6, () => b.snapshot().threat && b.marks().threat?.now), 'the lane turns gold');
  const t = b.snapshot().threat; ok(t.Ts - b.clock > .4, 'well before the kick'); b.A.dora.x = t.x; b.A.dora.tx = t.x; b.press();
  ok(run(b, 3, () => b.G.drill.got === 1) && b.call === 'Stuffed it!', 'a block pressed as soon as it turns gold stuffs it');
}
/* finishing all seven drills by playing them pays 15 coins once */
{
  const g = fresh(11); g.startDrills(0); g.drillsReady(0); drain(g);
  for (let i = 0; i < DRILLS.length; i++) {
    g.drillStart(); let guard = 0;
    while (g.G.run && guard++ < 120 * 120) {
      const s = g.snapshot();
      // a perfect player: walk to the ring, call the spike aiming at the glowing corner, toss the serve aiming, block on the kick
      g.keyUp('ArrowLeft'); g.keyUp('ArrowRight'); g.keyUp('ArrowUp'); g.keyUp('ArrowDown');
      const aim = s.drill.target == null ? null : s.drill.target < 3 ? 'ArrowLeft' : 'ArrowRight';
      if (s.toss) { g.keyDown(aim, true); g.press(); }
      else if (s.need && s.need.want) { if (s.need.Tc - g.clock < .3) g.keyDown(s.need.want === 'high' ? 'ArrowUp' : 'ArrowDown'); }
      else if (s.need && s.need.kind === 'spike' && s.drill.id === 'set') { if (!s.need.swung && g.clock >= s.need.showAt) { g.keyDown('ArrowDown'); g.press(); } }
      else if (s.need && s.need.kind === 'serve') g.keyDown(aim, true);
      else if (s.need && s.me && g.clock >= s.need.showAt) {
        if (s.need.x - s.me.x > .1) g.keyDown('ArrowRight', true); else if (s.me.x - s.need.x > .1) g.keyDown('ArrowLeft', true);
        if (s.need.z - s.me.z > .1) g.keyDown('ArrowUp', true); else if (s.me.z - s.need.z > .1) g.keyDown('ArrowDown', true);
        if (s.need.kind === 'spike' && !s.need.swung) { if (aim) { g.keyUp('ArrowLeft'); g.keyUp('ArrowRight'); g.keyDown(aim); } g.press(); }
      } else if (s.threat && !s.threat.jumped && s.me) {
        if (s.threat.x - s.me.x > .1) g.keyDown('ArrowRight', true); else if (s.me.x - s.threat.x > .1) g.keyDown('ArrowLeft', true);
        if (g.clock >= s.threat.Ts - 1 / 240) g.press();
      }
      g.step(1 / 120);
    }
    ok(g.G.drill.got >= g.G.drill.goal, `a perfect player passes ${DRILLS[i].id}`);
    g.drillDone(i);
  }
  const done = drain(g).find((e) => e.type === 'drillsDone'); ok(done && done.first && g.P.drills && g.P.coins === 15, 'training done: 15 coins');
}
/* match stats and per-club bests: a bot match fills the sheet, the result names new bests, the save keeps them */
{
  const { makeBot, PROF } = await import('./takraw-bot.mjs');
  const g = fresh(5); g.beforeStep = makeBot(g, PROF.casual, rng(99)); g.startMatch(CLUBS[0], false);
  const poses = { ours: new Set(), theirs: new Set() }, rps = [];
  let res = null;
  for (let i = 0; i < 120 * 60 * 30 && !res; i++) {
    g.step(1 / 120);
    if (i % 3 === 0) for (const a of g.viewNow().actors) poses[a.k[0] === 'o' ? 'theirs' : 'ours'].add(a.pose);
    for (const e of drain(g)) { if (e.type === 'result') res = e; if (e.type === 'replay') rps.push({ ...e, at: g.clock }); }
  }
  ok(res, 'the bot match ends');
  ok(rps.length > 0 && rps.every((r) => r.label && r.from < r.at && r.at - r.from < 9), 'replays carry a label and start before the point, inside the 10 s history');
  ok(rps.some((r) => r.label.startsWith('Great dig') || r.label.startsWith('Long rally')), 'good play that is not a winner gets a replay: ' + [...new Set(rps.map((r) => r.label))].join(', '));
  ok(g.hist.length <= 600, 'the replay history stays 10 s deep');
  const st = g.G.st, wins = st.kills + st.drops + st.aces + st.stuffs + st.gunting;
  ok(st.touches > 20 && st.perfect > 0 && st.perfect <= st.touches, 'touches and perfect touches are counted');
  ok(st.longest >= 3, 'the longest rally is counted');
  ok(wins > 0 && wins <= g.G.us, 'winning shots are a share of our points');
  eq(g.G.log.filter((l) => l === '+ Ace!').length, st.aces, 'aces match the point log');
  eq(res.newBest, [], 'the first match against a club sets bests, not new bests');
  eq(g.P.bests.monitor, { margin: g.G.us - g.G.them, rally: st.longest, perfect: st.perfect }, 'the first match is the best so far');
  for (const p of ['run1', 'run2', 'run3', 'run4', 'serve', 'set', 'land', 'feed', 'toss', 'spike', 'cheer']) ok(poses.ours.has(p), `our side shows the ${p} pose`);
  for (const p of ['run1', 'run2', 'run3', 'run4', 'serve', 'set', 'land', 'spike', 'block']) ok(poses.theirs.has(p), `their side shows the ${p} pose`);
  // a weaker match next time keeps the old bests and names none; a better one names what improved
  g.P.bests.monitor = { margin: -3, rally: 2, perfect: 0 };
  g.startMatch(CLUBS[0], false); g.beforeStep = makeBot(g, PROF.casual, rng(7)); res = null;
  for (let i = 0; i < 120 * 60 * 30 && !res; i++) { g.step(1 / 120); for (const e of drain(g)) if (e.type === 'result') res = e; }
  ok(res && res.newBest.includes('perfect') && res.newBest.includes('rally'), 'better numbers are new bests');
  ok(g.P.bests.monitor.perfect === g.G.st.perfect && g.P.bests.monitor.rally >= 2, 'bests keep the higher numbers');
  g.startMatch(CLUBS[0], false); eq(g.G.st.touches, 0, 'a new match starts a clean sheet');
  // the save: bests are validated field by field, unknown clubs dropped, and Reset clears them
  const b = parseSave(JSON.stringify({ bests: { monitor: { margin: 40, rally: 12.7, perfect: 'x' }, nope: { margin: 1 }, otter: 5 } })).bests;
  eq(b, { monitor: { margin: 25, rally: 12, perfect: 0 } }, 'bests are clamped and unknown clubs dropped');
  eq(parseSave(JSON.stringify({ bests: [1] })).bests, {}, 'a broken bests field is ignored');
  eq(parseSave(JSON.stringify({ coins: 40 })).bests, {}, 'an older save without bests still loads');
  g.reset(); eq(g.P.bests, {}, 'reset clears the bests');
}
/* every sprite has every pose painted (and Enzo his toss), so no pose falls back to the standing picture */
{
  const { existsSync } = await import('node:fs');
  const { POSES, EXTRA_POSES } = await import('../.checks/takraw-game.js');
  const { CUP, ASEAN, ISLANDS, WORLD, KINGS, SEA } = await import('../.checks/takraw-data.js');
  const sprs = ['dora', 'enzo', 'marseycats', ...MATES.map((m) => m.spr), ...CLUBS.map((c) => c.spr), ...CUP.map((c) => c.spr), ...ASEAN.map((c) => c.spr), ...ISLANDS.map((c) => c.spr), ...WORLD.map((c) => c.spr), ...KINGS.map((c) => c.spr), ...SEA.map((c) => c.spr)];
  ok(['hedgehog', 'snowleopard', 'persian', 'elephant', 'haneul'].every((x) => sprs.includes(x)), 'the King\u2019s Cup sides and Haneul are in the pose check');
  ok([...KINGS.map((c) => c.capImg), '/takraw/venue-chiangmai.webp', '/takraw/finale-kingscup.jpg', '/takraw/mate-haneul.webp', '/takraw/clipboard.webp', '/takraw/cap-waterdeer.jpg'].every((f) => existsSync(new URL(`../public${f}`, import.meta.url))), 'the King\u2019s Cup captains, the Chiang Mai arena, the finale, Haneul and the clipboard are painted');
  ok(['saola', 'komodo', 'douc', 'gaur', 'henning'].every((x) => sprs.includes(x)), 'the SEA Games sides and Henning are in the pose check');
  ok([...SEA.map((c) => c.capImg), '/takraw/venue-expo.webp', '/takraw/venue-national.webp', '/takraw/finale-national.jpg', '/takraw/mate-henning.webp', '/takraw/oakley.webp', '/takraw/cap-hedgehog.jpg'].every((f) => existsSync(new URL(`../public${f}`, import.meta.url))), 'the SEA Games captains, the Expo hall, the National Stadium, the finale, Henning and the Oakleys are painted');
  ok(['tanuki', 'redpanda', 'waterdeer', 'sunbear', 'batu'].every((x) => sprs.includes(x)) && MATES.every((m) => (EXTRA_POSES[m.spr] || []).includes('dblock')), 'the World Cup sides and Batu are in the pose check, and every teammate has a double-block pose');
  ok([...WORLD.map((c) => c.capImg), '/takraw/venue-tampines.webp', '/takraw/venue-ocbc.webp', '/takraw/finale-kallang.jpg', '/takraw/mate-batu.webp', '/takraw/gloves.webp'].every((f) => existsSync(new URL(`../public${f}`, import.meta.url))), 'the World Cup captains, both halls, the finale, Batu and the gloves are painted');
  ok(['junglefowl', 'hawksbill', 'leopardcat', 'peacock', 'wichien'].every((x) => sprs.includes(x)) && ['dora', 'enzo', ...MATES.map((m) => m.spr)].every((s) => (EXTRA_POSES[s] || []).includes('dive')), 'the island clubs and Wichien are in the pose check, and Dora, Enzo and every teammate have a dive pose');
  ok([...ISLANDS.map((c) => c.capImg), ...['ubin', 'kusu', 'tekong', 'sentosa'].map((v) => `/takraw/venue-${v}.webp`), '/takraw/finale-islands.jpg', '/takraw/mate-wichien.webp', '/takraw/pads.webp'].every((f) => existsSync(new URL(`../public${f}`, import.meta.url))), 'the island captains, the four courts, the finale, Wichien and the pads are painted');
  ok(['tarsier', 'tiger', 'orangutan', 'siamese'].every((x) => sprs.includes(x)) && MATES.every((m) => (EXTRA_POSES[m.spr] || []).includes('kuda')), 'the invitational clubs are in the pose check, and every teammate has a kuda pose');
  ok([...ASEAN.map((c) => c.capImg), '/takraw/venue-kuching.webp', '/takraw/venue-bangkok.webp', '/takraw/finale-asean.jpg'].every((f) => existsSync(new URL(`../public${f}`, import.meta.url))), 'the invitational captains, Kuching, Bangkok and the finale are painted');
  ok(['boar', 'colugo', 'heron', 'tukae'].every((x) => sprs.includes(x)), 'the cup clubs and Tukae are in the pose check');
  ok([...CUP.map((c) => c.capImg), '/takraw/mate-tukae.webp', '/takraw/venue-stadium.webp', '/takraw/finale-cup.jpg'].every((f) => existsSync(new URL(`../public${f}`, import.meta.url))), 'the cup captains, Tukae, the stadium and the cup finale are painted');
  const { LOOKS, PROPS, SPR_STYLE, STYLED_LOOKS, ALL_CLUBS: opponents } = await import('../.checks/takraw-data.js');
  ok(opponents.every(c => !SPR_STYLE[c.spr]?.filter && !c.capFilter), 'opponents and captains keep their painted colours');
  ok(!SPR_STYLE.rafael && !SPR_STYLE.macaw, 'Rafael and his rivals use painted macaw poses');
  ok(!SPR_STYLE.juma && !SPR_STYLE.lion && opponents.find(c => c.id === 'lion').capImg === '/takraw/cap-lion.jpg', 'Nairobi and Juma use dedicated lion artwork');
  ok(['kenji', 'puma', 'kangaroo', 'panda', 'bison', 'rooster', 'phoenix', 'eagle', 'dragon', 'garuda', 'worldxi'].every((s) => !SPR_STYLE[s]) && ['puma', 'kangaroo', 'panda', 'bison', 'rooster', 'phoenix', 'eagle', 'dragon', 'garuda', 'worldxi'].every((s) => opponents.find((c) => c.spr === s).capImg === `/takraw/cap-${s}.jpg`) && existsSync(new URL('../public/takraw/cap-kenji.jpg', import.meta.url)), 'Kenji, the Pumas, the Kangaroos, the Pandas, the Bison, the Roosters, the All-Stars, the Eagles, the KL Legends, the Garudas and the World Legends have their own paintings');
  ok(MATES.every(m => m.img.startsWith('/takraw/mate-') && existsSync(new URL('../public' + m.img, import.meta.url))), 'all teammates use their own roster cutouts');
  ok(Object.values(STYLED_LOOKS).every(s => !s.filter), 'shoe upgrades preserve natural player colours');
  const missing = sprs.flatMap((s) => { const real = SPR_STYLE[s]?.base ?? s; return [...POSES, ...(EXTRA_POSES[s] || [])].map((p) => `${real}-${p}`); }).filter((f) => !existsSync(new URL(`../public/takraw/${f}.webp`, import.meta.url)));
  eq(missing, [], 'every sprite (or its styled base) has every pose');
  const { CROWD_POSES } = await import('../.checks/takraw-game.js');
  eq(CROWD.flatMap((k) => CROWD_POSES.map((p) => `crowd-${k}-${p}`)).filter((f) => !existsSync(new URL(`../public/takraw/${f}.webp`, import.meta.url))), [], 'every spectator has all three poses');
  // the kit looks: Dora and Enzo have every pose of theirs painted in the club and pro kit too
  const { posesOf } = await import('../.checks/takraw-game.js');
  eq(LOOKS, ['club', 'pro', 'nanyang', 'adidas', 'vans'], 'five painted kit looks besides the training kit');
  eq(SHOES.slice(1).map((x) => x.look), [...LOOKS, ...Object.keys(STYLED_LOOKS)], 'every pair but the Bata has its own look (painted or styled)');
  const lookFiles = ['dora', 'enzo'].flatMap((k) => LOOKS.flatMap((l) => posesOf(k).map((p) => `${k}-${l}-${p}`)));
  eq(lookFiles.length, 185, '185 kit-look frames: Dora 18 poses and Enzo 19, in five looks');
  ok(SHOES.every((x) => existsSync(new URL(`../public${x.img}`, import.meta.url))), 'every pair has its shop painting');
  eq(lookFiles.filter((f) => !existsSync(new URL(`../public/takraw/${f}.webp`, import.meta.url))), [], 'every pose of Dora and Enzo in every kit look');
  ok(existsSync(new URL('../public/takraw/ballpro.webp', import.meta.url)) && PROPS.every((k) => existsSync(new URL(`../public/takraw/${k}.webp`, import.meta.url))), 'the competition ball and the bench props are painted');
}
/* the kit shows on court: Dora and Enzo wear the look of the shoes they have on, the ball upgrade brings the
   competition ball, and every view records both, so a replay shows what was worn. Teammates and rivals keep theirs */
{
  const g = fresh(4); g.P.coins = 500;
  const sprs = () => Object.fromEntries(g.viewNow().actors.map((a) => [a.k, a.spr]));
  eq([sprs().dora, sprs().enzo, g.viewNow().ball.pro], ['dora', 'enzo', false], 'Bata: the training kit and the plain ball');
  ok(g.shoeClick(1), 'buy Asics'); eq([sprs().dora, sprs().enzo], ['dora-club', 'enzo-club'], 'Asics: the club kit');
  eq(g.snapshot().sprs, { dora: 'dora-club', enzo: 'enzo-club' }, 'the snapshot names the look'); eq(g.snapshot().look, 'club', 'and the look');
  ok(g.shoeClick(2), 'buy Mizuno'); eq([sprs().dora, sprs().enzo], ['dora-pro', 'enzo-pro'], 'Mizuno: the pro kit');
  eq(sprs().mate, g.mateSel().spr, 'the teammate keeps their sprite');
  g.startMatch(CLUBS[1], false); ok(sprs().o1 === CLUBS[1].spr, 'the rivals keep theirs');
  for (let i = 0; i < 120 * 3; i++) g.advance(1 / 120);
  ok(g.hist.length > 0 && g.hist.every((v) => v.actors.find((a) => a.k === 'dora').spr === 'dora-pro'), 'replays record the look');
  ok(g.buyUpgrade('ball'), 'buy the competition ball'); ok(g.viewNow().ball.pro, 'level 1 puts it on court');
  ok(g.shoeClick(0), 'back to the Bata'); eq(sprs().dora, 'dora', 'and the training kit again');
}
/* the side-grades' looks on court: a bot match in each new look draws Dora and Enzo only in that look's frames, all
   painted, and shows every pose a match shows; the trait numbers reach the engine, and the ladder's are unchanged */
{
  const { existsSync } = await import('node:fs');
  const { makeBot, PROF, wear } = await import('./takraw-bot.mjs');
  const { posesOf } = await import('../.checks/takraw-game.js');
  const want = (look) => [...['ready', 'run1', 'run2', 'run3', 'run4', 'kick', 'set', 'land', 'spike', 'block', 'dig', 'cheer', 'sad', 'sunback'].map((p) => `dora-${look}-${p}`), ...['ready', 'run1', 'run2', 'run3', 'run4', 'kick', 'set', 'land', 'spike', 'cheer', 'sad', 'feed', 'toss'].map((p) => `enzo-${look}-${p}`)];
  for (const i of [3, 4, 5]) {
    // up to three matches (a single match can pass without, say, Enzo kicking), all in the look
    const look = SHOES[i].look, drawn = new Set(); let done = false;
    for (let m = 0; m < 3; m++) {
      const g = fresh(21 + m, { ...freshSave(), ...wear(i), beaten: Object.fromEntries(CLUBS.map((c) => [c.id, true])) });
      g.beforeStep = makeBot(g, PROF.casual, rng(31 + m), .4); g.startMatch(CLUBS[3], false); done = false;
      for (let k = 0; k < 120 * 60 * 8 && !done; k++) { g.step(1 / 120); if (drain(g).some((e) => e.type === 'result')) done = true; if (k % 3 === 0) for (const a of g.viewNow().actors) if (a.k === 'dora' || a.k === 'enzo') drawn.add(`${a.spr}-${a.pose}`); }
      ok(done, `a ${look} match finishes`);
      if (want(look).every((f) => drawn.has(f))) break;
    }
    ok([...drawn].every((f) => f.startsWith(`dora-${look}-`) || f.startsWith(`enzo-${look}-`)), `${look}: Dora and Enzo are drawn only in the ${look} look`);
    eq([...drawn].filter((f) => !existsSync(new URL(`../public/takraw/${f}.webp`, import.meta.url))), [], `${look}: every frame drawn is painted`);
    eq(want(look).filter((f) => !drawn.has(f)), [], `${look}: the match shows every pose Dora and Enzo play in`);
    ok(posesOf(`dora-${look}`).length === 18 && posesOf(`enzo-${look}`).length === 19, `${look}: the same pose sets as the plain sprites`);
  }
  // the traits reach the engine: block width, dig reach and the perfect spot read the pair worn
  const at = (i, save = {}) => fresh(1, { ...freshSave(), ...wear(i), ...save });
  const miz = at(2), nan = at(3), adi = at(4), van = at(5);
  ok(Math.abs(nan.perfR('recv') - miz.perfR('recv') * .88) < 1e-12 && Math.abs(nan.perfR('dig') - miz.perfR('dig') * .88) < 1e-12, 'Nanyang: a 12% smaller perfect spot');
  ok(nan.speedOf(nan.A.dora) > miz.speedOf(miz.A.dora) && adi.speedOf(adi.A.dora) < miz.speedOf(miz.A.dora), 'Nanyang runs faster than Mizuno, Adidas slower');
  ok(Math.abs(adi.blockReach() - miz.blockReach() - .3) < 1e-12 && adi.perfR('recv') === miz.perfR('recv'), 'Adidas: the block 0.3 m wider, the spot unchanged');
  ok(van.reachOf('dig') === miz.reachOf('dig') && van.blockReach() === miz.blockReach(), 'Vans: no change to reach or block');
  // Vans' trait is in the rivals' dig odds: kills per point played, over ten matches each against the Hornbills and the
  // Pangolins (who dig everything), are far higher with the odds at 0, where every spike past the block and the net is a
  // kill (the 0.7 the Vans use is a plain factor on the same line, too small an effect to order reliably in 20 matches)
  const kills = (kill) => { const was = SHOES[5].kill; SHOES[5].kill = kill; let n = 0, pts = 0;
    for (const c of [3, 5]) for (let seed = 1; seed <= 10; seed++) { const g = fresh(seed, { ...freshSave(), ...wear(5) }); g.beforeStep = makeBot(g, PROF.casual, rng(seed)); g.startMatch(CLUBS[c], false);
      for (let k = 0; k < 120 * 60 * 6 && g.G.run; k++) { g.step(1 / 120); drain(g); } n += g.G.st.kills; pts += g.G.us + g.G.them; }
    SHOES[5].kill = was; return n / pts; };
  const k0 = kills(0), k1 = kills(1);
  ok(k0 > k1 * 1.15, `the Vans factor reaches the rivals' dig odds: more kills a point (${k0.toFixed(3)} against ${k1.toFixed(3)})`);
}
/* set selection: press ↑ once your feet plant for a high set, ↓ for a quick one; nothing (or an arrow held from running in) is the old set */
{
  const { makeBot, PROF } = await import('./takraw-bot.mjs');
  const { SETS } = await import('../.checks/takraw-game.js');
  for (const [hold, kind] of [[null, 'normal'], ['KeyW', 'high'], ['KeyS', 'quick']]) {   // W and S: the bot runs on the arrows
    const g = fresh(11), bot = makeBot(g, PROF.casual, rng(5));
    // the set is chosen by the arrow held as the ball reaches the setter (feet planted, so it only aims)
    let mine = false;
    g.beforeStep = () => { bot(); const s = g.snapshot(); const on = hold && s.need && s.need.kind === 'recv' && s.need.Tc - s.clock < .3 && Math.hypot(s.me.x - s.need.x, s.me.z - s.need.z) <= .78; if (on && !mine && s.need.Tc - s.clock < .2) { g.keyUp(hold); g.keyDown(hold); mine = true; } else if (!on && mine) { g.keyUp(hold); mine = false; } };
    g.startMatch(CLUBS[5], false);
    const Ts = []; let was = null, told = false;
    for (let i = 0; i < 120 * 60 * 4; i++) {
      g.step(1 / 120); drain(g);
      const s = g.snapshot(); if (s.need && s.need.kind === 'spike' && s.need.Tc !== was) { was = s.need.Tc; Ts.push(s.need.Tc - s.clock); }
      if (g.ticker && /tap ↑ as the ball reaches your setter for a high set, ↓ for a quick set/.test(g.ticker.text)) told = true;
    }
    ok(g.G.sets[kind] > 3 && Object.entries(g.G.sets).every(([k, v]) => k === kind || v === 0), `holding ${hold || 'nothing'} plays ${kind} sets`);
    ok(Ts.length > 3 && Ts.every((t) => Math.abs(t - SETS[kind].T) < .02), `${kind} sets reach Dora in ${SETS[kind].T} s`);
    ok(told, 'the first set of a match explains the choice');
  }
  eq(SETS.normal, { T: 1.05, peak: 3.2, read: 1, stuff: 1, dig: 1 }, 'the normal set is the old set');
}
/* one rule per action, worded the same everywhere: a tap of ↑ or ↓ as the ball reaches the setter picks the set (let go
 *  before the touch, it still counts), and ↓ held as Space calls the spike is a soft drop; under the set, the arrows
 *  never run the spiker out of the ring */
{
  const { HINT, CHALLENGES } = await import('../.checks/takraw-data.js');
  const { DAILY_GOALS } = await import('../.checks/takraw-daily.js');
  ok(CHALLENGES.monitor.txt.includes(HINT.drop) && DAILY_GOALS.find((d) => d.stat === 'drops').txt.includes(HINT.drop), 'the challenge and the daily goal say the soft drop the same way');
  ok(DAILY_GOALS.find((d) => d.stat === 'quick').txt.includes(HINT.quick) && DAILY_GOALS.find((d) => d.stat === 'high').txt.includes(HINT.high), 'and the sets');
  ok(DRILLS.find((d) => d.id === 'set').txt.includes('hold ↓ as you press Space to spike'), 'the set drill teaches the same soft drop');
  // the set drill: tap (and let go of) ↑ for the high set, then ↓ + Space as Dora, already in her ring
  const g = fresh(17); g.startDrills(4); g.drillsReady(4); g.drillStart(); eq([g.G.drill.id, g.snapshot().ctrl], ['set', 'enzo'], 'drill 5 starts as Enzo, the setter');
  ok(run(g, 4, () => g.snapshot().need?.want === 'high' && g.snapshot().need.Tc - g.clock < .25), 'the coach asks for a high set');
  ok(/^Enzo sets: tap ↑ for a high set/.test(g.call), 'the set call names the setter, once his feet plant: ' + g.call);
  g.keyDown('ArrowUp'); run(g, 1 / 30); g.keyUp('ArrowUp');
  ok(run(g, 1, () => g.snapshot().need?.kind === 'spike'), 'a tap let go before the touch still sets');
  eq([g.snapshot().need.Tc - g.clock > 1.3, g.snapshot().ctrl], [true, 'dora'], 'a high set, and now you are Dora');
  ok(run(g, 2, () => g.clock >= g.snapshot().need.showAt && Math.hypot(g.A.dora.x - g.snapshot().need.x, g.A.dora.z - g.snapshot().need.z) <= g.reachOf('spike')), 'Dora is in her ring');
  const at = { x: 0, z: 0 }, inRing = (a, n) => Math.hypot(a.x - n.x, a.z - n.z) <= g.reachOf('spike');
  g.keyDown('ArrowDown'); run(g, .5); g.press();
  ok(inRing(g.A.dora, g.snapshot().need), 'holding ↓ in the ring before Space does not run Dora off it');
  ok(run(g, 3, () => g.G.drill.got === 1) && g.call === 'Soft drop. Lovely.', 'and Space plays the soft drop: ' + g.call); g.keyUp('ArrowDown');
  // the same rule in a match: Dora planted under the set, ↓ then Space is a drop that wins a point as a drop
  const m = fresh(19); m.startMatch(CLUBS[0], false); let ph = 0, still = true, Tc = 0, who = 'dora', tries = 0;
  m.beforeStep = () => { const s = m.snapshot(), n = s.need;
    if (s.toss) m.press();
    if (n && n.kind !== 'spike' && n.kind !== 'serve' && m.clock >= n.showAt) { const a = m.A[n.who]; a.x = a.tx = n.x; a.z = a.tz = n.z; }
    if (n && n.kind === 'spike' && n.Tc !== Tc && m.clock >= n.showAt) { Tc = n.Tc; ph = 1; who = n.who; const a = m.A[who]; a.x = a.tx = n.x; a.z = a.tz = n.z; at.x = a.x; at.z = a.z; return; }
    if (ph === 1) { m.keyDown('ArrowDown'); ph = 2; return; }   // ↓ pressed once she is in the ring
    if (ph >= 2 && ph < 50 && n && n.kind === 'spike') { if (Math.hypot(m.A[who].x - n.x, m.A[who].z - n.z) > m.reachOf('spike')) still = false; if (++ph === 50) { m.press(); tries++; } return; }
    if (ph >= 50 && (!n || n.kind !== 'spike')) { m.keyUp('ArrowDown'); ph = 0; } };
  run(m, 90, () => m.G.st.drops >= 1 && tries >= 3);
  ok(m.G.st.drops >= 1 && tries >= 3 && still, `↓ held in the ring before Space calls the spike plays soft drops in a match (${m.G.st.drops} won in ${tries} calls) and never runs the spiker out of the ring`);
  // the aim drill: in the ring, a held → does not move Dora at all, though she can still step in to the gold; a missed
  // corner stays the target; the serve drill waits for Space
  const r = fresh(13); r.startDrills(3); r.drillsReady(3); r.drillStart();
  ok(run(r, 4, () => r.snapshot().need?.kind === 'spike' && r.clock >= r.snapshot().need.showAt), 'the aim drill set');
  { const n0 = r.snapshot().need; r.A.dora.x = r.A.dora.tx = n0.x - .3; r.A.dora.z = r.A.dora.tz = n0.z; run(r, 1 / 60);
    r.keyDown('ArrowLeft'); run(r, .3); ok(Math.abs(r.A.dora.x - (n0.x - .3)) < .01, 'an arrow held in the ring under the set does not move Dora away from its middle'); r.keyUp('ArrowLeft');
    r.keyDown('ArrowRight'); run(r, 1 / 15); ok(r.A.dora.x > n0.x - .3 + .05, 'but she can still step in toward the gold'); r.keyUp('ArrowRight'); }
  const tg = r.G.drill.target; r.press(); run(r, 3, () => r.G.drill.got === 1 || /corner/.test(r.call));
  if (r.G.drill.got === 0) { run(r, 3, () => r.snapshot().need?.kind === 'spike'); eq(r.G.drill.target, tg, 'a missed corner stays the target'); }
  { const v = fresh(14); v.startDrills(6); v.drillsReady(6); v.drillStart();
    ok(run(v, 2, () => v.snapshot().toss), 'the serve drill: Enzo holds the ball for the toss');
    run(v, 12); ok(v.snapshot().toss && v.G.drill.got === 0 && !/corner\./.test(v.call), 'and waits for Space, never serving (and missing) by itself'); }
}
/* season two: the same seven clubs come back sharper once the Geckos are beaten, pays 35, keeps its own bests */
{
  const { SEASON2, ALL_CLUBS } = await import('../.checks/takraw-data.js');
  eq(SEASON2.map((c) => c.id), CLUBS.map((c) => c.id + '2'), 'season two is the same seven clubs, in order');
  ok(SEASON2.every((c) => STORY[c.id] && STORY[c.id].intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && STORY[c.id].title.startsWith('Season two')), 'every season two week has a chapter');
  ok(SEASON2.every((c, i) => c.twist !== CLUBS[i].twist && c.spr === CLUBS[i].spr), 'new twists, same players');
  const known = new Set(CLUBS.flatMap((c) => Object.keys(c.p)));
  ok(SEASON2.every((c) => Object.keys(c.p).every((k) => known.has(k))), 'no new rules: only tricks season one already taught');
  const pre = { ...freshSave(), beaten: Object.fromEntries(CLUBS.slice(0, 6).map((c) => [c.id, true])) };
  ok(!fresh(5, pre).chapterOpen(7), 'season two is locked until the Geckos are beaten');
  const save = { ...pre, beaten: { ...pre.beaten, gecko: true } }, g = fresh(5, save);
  ok(g.chapterOpen(7) && !g.chapterOpen(8), 'beating the Geckos opens season two week 1, and only that');
  eq(ALL_CLUBS[7].id, 'monitor2');
  g.startMatch(SEASON2[0], true); for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3);
  const r = drain(g).find((e) => e.type === 'result'); ok(r.won && r.firstWin && g.P.beaten.monitor2, 'a season two win is its own week');
  eq(g.P.coins, 42 + 35, 'season two win bonus 35'); ok(g.chapterOpen(8), 'and opens the next one');
  const back = parseSave(JSON.stringify(g.P)); ok(back.bests.monitor2 && back.beaten.monitor2, 'season two bests and wins survive a reload');
}
/* the gamepad stands in for the keys: stick or D-pad for arrows, A for Space, B for Back, Start for Esc */
{
  const { padCodes } = await import('../.checks/takraw-game.js');
  const btn = (...on) => Array.from({ length: 17 }, (_, i) => on.includes(i));
  eq(padCodes([0, 0], btn()), [], 'a resting pad presses nothing');
  eq(padCodes([.3, -.4], btn()), [], 'a stick inside the dead zone presses nothing');
  eq(padCodes([-.9, -.8], btn()), ['ArrowUp', 'ArrowLeft'], 'the stick is the arrows, diagonals included');
  eq(padCodes([0, 0], btn(13, 15, 0)), ['ArrowDown', 'ArrowRight', 'Space'], 'so is the D-pad, and A is Space');
  eq(padCodes([0, 0], btn(1, 9)), ['PadBack', 'Escape'], 'B is Back and Start is Esc');
}
/* new kit: compression sleeves widen Dora's block, 100PLUS starts the Sepak meter fuller */
{
  const blockAt = (sleeves) => { const b = fresh(14, { ...freshSave(), sleeves }); b.startDrills(5); b.drillsReady(5); b.drillStart();
    run(b, 6, () => b.snapshot().threat && b.marks().threat?.now); const t = b.snapshot().threat;
    b.A.dora.x = t.x + (t.x > 3 ? -.75 : .75); b.A.dora.tx = b.A.dora.x; b.press(); run(b, 3, () => b.G.drill.got === 1 || /^(Press Space as|Get Dora|Jumped)/.test(b.call)); return b.G.drill.got; };
  eq([blockAt(0), blockAt(1)], [0, 1], '0.75 m from the lane: a miss without sleeves, a block with one level');
  for (const drink of [0, 3]) { const g = fresh(2, { ...freshSave(), drink }); g.startMatch(CLUBS[0], false); eq(g.G.meter, drink * .6, `100PLUS level ${drink}: the meter starts at ${drink * .6}`); }
  const g = fresh(1, { ...freshSave(), coins: 1000 }); for (let i = 0; i < 4; i++) { g.buyUpgrade('sleeves'); g.buyUpgrade('drink'); }
  eq([g.P.sleeves, g.P.drink, g.P.coins], [3, 3, 1000 - 110 - 97], 'three levels each');
  const t = parseSave(JSON.stringify({ sleeves: 99, drink: -2 })); eq([t.sleeves, t.drink], [9, 0], 'clamped on load');
  eq(parseSave(JSON.stringify({ coins: 5 })).sleeves, 0, 'an older save loads without them');
}
/* the coach's challenge: one per story week, checked on a win, a star and a bonus the first time */
{
  const { CHALLENGES, ALL_CLUBS } = await import('../.checks/takraw-data.js');
  ok(ALL_CLUBS.every((c) => CHALLENGES[c.id] && CHALLENGES[c.id].txt && CHALLENGES[c.id].n > 0), 'every story week has a challenge');
  const keys = new Set(['sets', 'margin', 'normal', 'high', 'quick', 'touches', 'perfect', 'digs', 'misses', 'kills', 'drops', 'aces', 'stuffs', 'gunting', 'longest', 'kudas', 'dives', 'dblocks', 'feints', 'curves', 'counters']);
  ok(Object.values(CHALLENGES).every((c) => keys.has(c.stat)), 'every challenge counts something the match records');
  const play = (g, club, win, f) => { g.startMatch(club, true); drain(g); if (f) f(g); for (let i = 0; i < 21; i++) g.point(win, win ? 'Soft drop' : 'x', { kind: win ? 'drop' : undefined }); run(g, 3); return drain(g).find((e) => e.type === 'result'); };
  const g = fresh(3); const coins0 = g.P.coins;
  let r = play(g, CLUBS[0], true);   // 21 soft drops: the Monitors' challenge (3 drops)
  ok(r.challenge && r.challenge.done && r.challenge.first && r.challenge.bonus === 15 && g.P.stars.monitor, 'done: a star and 15 coins');
  eq(g.P.coins - coins0, 42 + 25 + 15, 'points, story win and challenge bonus');
  r = play(g, CLUBS[0], true); ok(r.challenge.done && !r.challenge.first && r.challenge.bonus === 0, 'the bonus is paid once');
  const h = fresh(3); r = play(h, CLUBS[1], true); ok(!r.challenge.done && !h.P.stars.otter && r.challenge.got === 0 && r.challenge.n === 3, 'not done: no star, progress shown');
  const l = fresh(3); r = play(l, CLUBS[0], false); ok(!r.challenge.done, 'a loss never completes a challenge');
  const s2 = fresh(3, { ...freshSave(), beaten: Object.fromEntries(CLUBS.map((c) => [c.id, true])) });
  const { SEASON2 } = await import('../.checks/takraw-data.js');
  r = play(s2, SEASON2[6], true); ok(r.challenge.done && r.challenge.bonus === 20, 'season two: win by 6 pays 20');
  const q = fresh(3); q.startMatch(CLUBS[0], false); for (let i = 0; i < 21; i++) q.point(true, 'x', { kind: 'drop' }); run(q, 3); ok(drain(q).find((e) => e.type === 'result').challenge === null && !q.P.stars.monitor, 'quick matches have no challenge');
  // the ticker names it, and says when it is done mid-match
  const m = fresh(3); m.startMatch(CLUBS[0], true); ok(run(m, 6, () => m.ticker && m.ticker.text.startsWith("Coach's challenge")), 'the ticker names the challenge');
  for (let i = 0; i < 3; i++) m.point(true, 'Soft drop', { kind: 'drop' }); ok(run(m, 2.5, () => /^Coach's challenge done!/.test(m.ticker?.text || '')), 'and cheers when it is done: ' + m.ticker?.text);
  ok(m.challengeGot('drops') === 3, 'the scorebug can count it');
  { const { chShown } = await import('../.checks/takraw-data.js');
    m.point(true, 'Soft drop', { kind: 'drop' }); eq(m.challengeGot('drops'), 4, 'the count goes on past the target');
    eq(chShown('drops', m.challengeGot('drops'), 3), 3, 'but the scorebug shows 3/3 ✓, never 4/3 ✓'); eq(chShown('aces', 1, 8), 1, 'and counts up to it as before');
    eq(chShown('margin', 9, 5), 9, 'the lead is shown as it is'); eq(chShown('margin', -2, 5), -2, 'even behind'); }
  // the win, star and coins are saved at the final point, before the replay and result
  const k = fresh(3); k.startMatch(CLUBS[0], true); drain(k); for (let i = 0; i < 21; i++) k.point(true, 'Soft drop', { kind: 'drop' });
  const ev = drain(k);
  ok(k.G.over && ev.some((e) => e.type === 'save') && !ev.some((e) => e.type === 'result') && k.P.beaten.monitor && k.P.stars.monitor, 'closing during the replay keeps the win and the star');
  run(k, 3); ok(drain(k).some((e) => e.type === 'result'), 'and the result still follows');
  eq(parseSave(JSON.stringify({ stars: { monitor: true, nope: true, otter: 'yes' } })).stars, { monitor: true }, 'stars are validated on load');
  g.reset(); eq([g.P.stars, g.P.sleeves, g.P.drink], [{}, 0, 0], 'reset clears stars and the new kit');
}
/* the crowd: the void deck cat watches the drills, the story crowd grows a week at a time, and they react to points */
{
  const g = fresh(); g.startDrills(0); eq(g.crowd().n, 1, 'only the cat watches training');
  CLUBS.forEach((c, i) => { const h = fresh(); h.startMatch(c, true); eq(h.crowd().n, Math.min(CROWD.length, 2 + i), `week ${i + 1} crowd`); });
  const q = fresh(); q.startMatch(CLUBS[3], false); eq([q.crowd().n, q.crowd().mood], [CROWD.length, 'watch'], 'quick play: everyone, watching');
  run(q, .5); q.point(true, 'Kill!'); eq(q.crowd().mood, 'cheer', 'our point: they cheer');
  run(q, 2); eq(q.crowd().mood, 'watch', 'then settle');
  q.point(false, 'x'); eq(q.crowd().mood, 'groan', 'their point: a groan');
  const w = fresh(); w.startMatch(CLUBS[0], false); for (let i = 0; i < 21; i++) w.point(true, 'x'); run(w, 6);
  ok(w.G.over && w.crowd().mood === 'cheer', 'the winning point keeps them cheering through the result');
  const r = fresh(); r.startMatch(CLUBS[0], false); r.point(false, 'x'); r.startMatch(CLUBS[0], false); eq(r.crowd().mood, 'watch', 'a new match starts calm');
}
/* end-game kit: winning the night league opens pro levels 4 and 5, three new items and teammate training */
{
  const { TRAIN_COSTS } = await import('../.checks/takraw-data.js');
  eq(UPGRADES.map((u) => u.id), ['knees', 'tape', 'ball', 'sleeves', 'drink', 'balm', 'milo', 'band', 'leds', 'stand', 'stall', 'pads', 'gloves', 'clipboard', 'oakley', 'patches', 'watch', 'towel', 'gym', 'physio', 'bus', 'icebox', 'chalk', 'socks', 'icebath', 'tablet', 'trophy']);
  const kit = UPGRADES.filter((u) => !u.opens), home = UPGRADES.filter((u) => u.opens === 'cup');   // the home court waits for the cup; the diving pads (opens: 'siamese') for the island tour
  ok(UPGRADES.every((u) => u.costs.every((c, i) => i === 0 || c > u.costs[i - 1])), 'every level costs more than the last');
  const champs = { ...freshSave(), coins: 5000, beaten: Object.fromEntries(CLUBS.map((c) => [c.id, true])) };
  // before the Geckos: level 3 is the cap, the new items and training are shut
  const g = fresh(1, { ...freshSave(), coins: 5000, beaten: { monitor: true } });
  ok(!g.proOpen(), 'not open before the final');
  for (let i = 0; i < 5; i++) g.buyUpgrade('knees');
  ok(g.P.knees === 3 && !g.buyUpgrade('balm') && !g.buyUpgrade('milo') && !g.buyUpgrade('band') && !g.trainMate('tupai'), 'level 3 cap, no new kit, no training');
  const spent = 5000 - g.P.coins; eq(spent, 95, 'only the first three levels were paid for');
  // after: five levels, the new items, three training levels a teammate
  const h = fresh(1, champs); ok(h.proOpen(), 'open once the Geckos are beaten');
  for (const u of UPGRADES) for (let i = 0; i < 7; i++) h.buyUpgrade(u.id);
  eq(kit.map((u) => h.P[u.id]), kit.map((u) => u.gold ?? u.costs.length), 'every item to its top level, no further (the gold levels wait for the King\u2019s Cup)'); eq([h.P.pads, h.P.gloves, h.P.clipboard, h.P.oakley], [0, 0, 0, 0], 'not the diving pads, the gloves, the clipboard or the Oakleys yet');
  eq(home.map((u) => h.P[u.id]), home.map(() => 0), 'the home court upgrades wait for the cup');
  for (const m of MATES) for (let i = 0; i < 7; i++) h.trainMate(m.id);
  const five = MATES.slice(0, 5);   // original five league teammates; Tukae..Juma join in later seasons
  eq(five.map((m) => h.P.train[m.id]), five.map(() => 3), 'every teammate trained three times, no more before the cup'); ok(!h.P.train.tukae && !h.P.train.wichien && !h.P.train.batu && !h.P.train.haneul && !h.P.train.henning && !h.P.train.bima, 'not Tukae before the cup, nor Wichien before the islands, nor Batu before the World Cup, nor Haneul before the King\u2019s Cup');
  const all = kit.reduce((a, u) => a + u.costs.slice(0, u.gold).reduce((x, y) => x + y, 0), 0) + five.length * TRAIN_COSTS.slice(0, 3).reduce((x, y) => x + y, 0);
  eq(5000 - h.P.coins, all, 'paid exactly the price list');
  ok(!fresh(1, { ...champs, coins: 20 }).buyUpgrade('milo'), 'no coins, no MILO');
  // the effects
  const at = (save, mate = 'tupai') => { const k = fresh(1, { ...freshSave(), ...save, mate }); k.startMatch(CLUBS[0], false); return k; };
  ok(at({ knees: 5 }).perfR('dig') > at({ knees: 3 }).perfR('dig'), 'pro knee guards: a bigger dig spot');
  ok(at({ sleeves: 5 }).blockReach() > at({ sleeves: 3 }).blockReach(), 'pro sleeves: a wider block');
  for (const drink of [4, 5]) eq(at({ drink }).G.meter, drink * .6, `100PLUS pro level ${drink}`);
  const b = at({ balm: 3 }), b0 = at({ balm: 0 }); const even = b.perfR('kick');
  b.point(false, 'x'); b0.point(false, 'x');
  ok(Math.abs(even - b0.perfR('kick')) < 1e-9 && b.perfR('kick') > b0.perfR('kick') * 1.29, 'Tiger Balm only works while behind, 10% a level');
  b.point(true, 'x'); ok(Math.abs(b.perfR('kick') - even) < 1e-9, 'and stops once level');
  eq([at({ band: 0 }, 'kopi').servePerf(), at({ band: 3 }, 'kopi').servePerf()].map((x) => +x.toFixed(2)), [.35, .56], 'the headband: +7% perfect serves a level');
  const t3 = { train: { tupai: 3, kopi: 3, mochi: 3, boon: 3 } };
  ok(at(t3, 'tupai').servePerf() > at({}, 'tupai').servePerf(), 'trained Tupai serves perfect more often');
  ok(at(t3, 'kopi').blockReach() > at({}, 'kopi').blockReach(), 'trained Kopi: a wider block');
  ok(at(t3, 'mochi').perfR('dig') > at({}, 'mochi').perfR('dig'), 'trained Mochi: a bigger dig spot');
  ok(at(t3, 'boon').speedOf(at(t3, 'boon').A.dora) > at({}, 'boon').speedOf(at({}, 'boon').A.dora), 'trained Ah Boon slows the team less');
  ok(at(t3, 'kopi').servePerf() === at({}, 'kopi').servePerf(), 'training only helps the teammate on court');
  // MILO: after a Gunting the meter keeps 0.8 a level instead of emptying
  const { makeBot, PROF } = await import('./takraw-bot.mjs');
  for (const milo of [0, 3]) {
    const m = fresh(7, { ...freshSave(), milo, ball: 3, tape: 3, drink: 3 }); m.beforeStep = makeBot(m, PROF.casual, rng(5)); m.startMatch(CLUBS[0], false);
    let prev = 0, after = null;
    for (let i = 0; i < 120 * 60 * 30 && after === null && !m.G.over; i++) { m.step(1 / 120); if (prev >= 5 && m.G.meter < 5) after = m.G.meter; prev = m.G.meter; }
    ok(after !== null && Math.abs(after - milo * .8) < 1e-9, `MILO level ${milo}: the meter keeps ${milo * .8} after a Gunting (${after})`);
  }
  // saves
  const back = parseSave(JSON.stringify(h.P)); eq([back.balm, back.milo, back.band, back.knees, back.train], [3, 3, 3, 5, h.P.train], 'the new kit and training survive a reload');
  eq(parseSave(JSON.stringify({ coins: 5 })).train, {}, 'an older save loads with no training');
  eq(parseSave(JSON.stringify({ train: { tupai: 99, rat: 2, kopi: 'x', mochi: 1.6, lulu: 9 }, milo: 7 })).train, { tupai: 9, mochi: 1, lulu: 5 }, 'training is validated on load (Lulu stops at 5)');
  eq(parseSave(JSON.stringify({ milo: 7 })).milo, 3, 'and so are the new items');
  h.reset(); eq([h.P.balm, h.P.milo, h.P.band, h.P.knees, h.P.train], [0, 0, 0, 0, {}], 'reset clears the end-game kit');
}
/* the Toa Payoh CC home court upgrades and training levels 4 and 5: they open once the cup is won (the Herons beaten) */
{
  const { TRAIN_COSTS, TRAIN_CUP, STAND_CROWD, CUP, SEASON2 } = await import('../.checks/takraw-data.js');
  const { play } = await import('./takraw-bot.mjs');
  eq(TRAIN_COSTS.slice(0, 5), [30, 60, 90, 120, 150], 'training levels 4 and 5 continue the step of 30'); eq(TRAIN_CUP, 3);
  const home = UPGRADES.filter((u) => u.group === 'home');
  eq(home.map((u) => [u.id, u.costs]), [['leds', [60, 100, 150]], ['stand', [50, 90, 140]], ['stall', [80, 130, 190]]], 'three home court upgrades, three levels each');
  ok(home.every((u) => u.opens === 'cup' && u.img.startsWith('/takraw/') && u.txt), 'each opens with the cup and has its painting and its line');
  eq(STAND_CROWD.length, 3, 'one more neighbour a stand level');
  const cupWon = Object.fromEntries([...CLUBS, ...SEASON2, ...CUP].map((c) => [c.id, true]));
  const before = { ...freshSave(), coins: 9000, beaten: Object.fromEntries([...CLUBS, ...SEASON2].map((c) => [c.id, true])), train: Object.fromEntries(MATES.map((m) => [m.id, 3])) };
  const g = fresh(1, before); ok(!g.aseanOpen(), 'the cup not won yet');
  ok(home.every((u) => !g.buyUpgrade(u.id)) && MATES.every((m) => !g.trainMate(m.id)) && g.P.coins === 9000, 'before the cup: no home court upgrades, no training past level 3');
  const h = fresh(1, { ...before, beaten: cupWon }); ok(h.aseanOpen());
  for (const u of home) for (let i = 0; i < 5; i++) h.buyUpgrade(u.id);
  const cupMates = MATES.slice(0, 6);   // original five + Tukae; Wichien..Juma join in later seasons
  for (const m of MATES) for (let i = 0; i < 5; i++) h.trainMate(m.id);
  eq([h.P.leds, h.P.stand, h.P.stall], [3, 3, 3], 'three levels each, no further');
  eq(cupMates.map((m) => h.P.train[m.id]), cupMates.map(() => 5), 'every teammate trained to level 5, no further'); eq(h.P.train.wichien, 3, 'not Wichien before the islands'); eq(h.P.train.batu, 3, 'nor Batu before the World Cup'); eq(h.P.train.haneul, 3, 'nor Haneul before the King\u2019s Cup');
  const paid = home.reduce((a, u) => a + u.costs.reduce((x, y) => x + y, 0), 0) + cupMates.length * (120 + 150);
  eq(9000 - h.P.coins, paid, `paid exactly the price list (${paid})`);
  ok(!fresh(1, { ...before, beaten: cupWon, coins: 59 }).buyUpgrade('leds'), 'no coins, no lights');
  // LED lights: 4% a level on every perfect spot, at home only
  const at = (save, venue = 'home', mate = 'tupai') => { const k = fresh(1, { ...freshSave(), ...save, mate }); k.startMatch(CLUBS[0], false, venue); return k; };
  for (const kind of ['kick', 'dig', 'serve']) ok(Math.abs(at({ leds: 3 }).perfR(kind) / at({}).perfR(kind) - 1.12) < 1e-9, `LED lights level 3: the ${kind} spot 12% bigger at home`);
  ok(Math.abs(at({ leds: 1 }).perfR('kick') / at({}).perfR('kick') - 1.04) < 1e-9, 'level 1: 4%');
  for (const v of ['voiddeck', 'hall', 'stadium']) eq(at({ leds: 3 }, v).perfR('kick'), at({}, v).perfR('kick'), `no lights away (${v})`);
  // the stand: after a lost point, at home, a perfect spot 5% bigger a level; it stacks with Tukae's calm
  { const s = at({ stand: 3 }), s0 = at({}); eq(s.perfR('kick'), s0.perfR('kick'), 'the stand changes nothing before a lost point');
    s.point(false, 'x'); s0.point(false, 'x'); ok(Math.abs(s.perfR('kick') / s0.perfR('kick') - 1.15) < 1e-9, 'after a lost point, 15% bigger at level 3');
    s.point(true, 'x'); s0.point(true, 'x'); eq(s.perfR('kick'), s0.perfR('kick'), 'and gone after a won point');
    const a = at({ stand: 3 }, 'voiddeck'), a0 = at({}, 'voiddeck'); a.point(false, 'x'); a0.point(false, 'x'); eq(a.perfR('kick'), a0.perfR('kick'), 'no stand away');
    const t = at({ stand: 2 }, 'home', 'tukae'), t0 = at({}, 'home', 'tukae'); t.point(false, 'x'); t0.point(false, 'x'); ok(Math.abs(t.perfR('kick') / t0.perfR('kick') - 1.1) < 1e-9, 'it stacks with Tukae'); }
  // the kopi stall: 5% a level of everything a match pays, booked once at the end; a story week and a daily too
  { const r0 = play(0, 'casual', 2), r3 = play(0, 'casual', 2, { stall: 3 });
    eq(r3.log, r0.log, 'the stall changes no point'); eq(r3.coins, r0.coins + Math.floor(r0.coins * .15), `level 3 pays 15% more (${r0.coins} → ${r3.coins})`);
    const r1 = play(0, 'casual', 2, { stall: 1 }); eq(r1.coins, r0.coins + Math.floor(r0.coins * .05), 'level 1 pays 5% more');
    const k = fresh(3, { ...freshSave(), stall: 2 }); k.startMatch(CLUBS[0], false); for (let i = 0; i < 21; i++) k.point(true, 'x'); run(k, 3);
    const ev = drain(k).filter((e) => e.type === 'result');
    eq(ev.length, 1); eq([ev[0].stall, k.G.earned, k.P.coins], [5, 42 + 10 + 5, 42 + 10 + 5], 'a quick match: the stall shows on the result, 10% of 52 is 5'); }
  { const { dailyOf } = await import('../.checks/takraw-daily.js'); const day = { ...dailyOf('2026-12-20'), paid: true };
    const k = fresh(3, { ...freshSave(), stall: 3 }); k.startMatch(day.club, false, undefined, day); for (let i = 0; i < 11; i++) k.point(true, 'x'); run(k, 3);
    const e = drain(k).find((x) => x.type === 'result');
    ok(e && e.daily && e.daily.stall === Math.floor((e.daily.coins - e.daily.stall) * .15) && e.daily.stall > 0 && e.daily.coins === 22 + e.daily.bonus + e.daily.goalBonus + e.daily.stall, `the daily's paid go: the stall is its own line (${e && e.daily.stall})`); }
  eq(at({}).G.earned, 0); { const p = fresh(1, { ...freshSave(), stall: 3 }); p.startMatch(CLUBS[0], false); eq(p.P.stall, 3); }
  // training levels 4 and 5 continue each perk; Lulu's error and Ah Boon's slowness stop short of turning round
  const tr = (mate, lv) => at({ train: { [mate]: lv } }, 'home', mate), dora = (k) => k.speedOf(k.A.dora);
  ok([3, 4, 5].every((l, i, a) => i === 0 || tr('kopi', l).blockReach() > tr('kopi', a[i - 1]).blockReach()), 'Kopi: wider again at 4 and 5');
  ok([3, 4, 5].every((l, i, a) => i === 0 || tr('mochi', l).perfR('dig') > tr('mochi', a[i - 1]).perfR('dig')), 'Mochi: a bigger dig spot at 4 and 5');
  { const t = tr('tukae', 5), t3 = tr('tukae', 3); t.point(false, 'x'); t3.point(false, 'x'); ok(t.perfR('kick') > t3.perfR('kick'), "Tukae: the calm spot bigger at 5"); }
  ok(tr('tupai', 5).servePerf() > tr('tupai', 3).servePerf() && at({ band: 3, train: { tupai: 5 } }).servePerf() <= .95, 'Tupai: more perfect serves at 5, never certain');
  ok(tr('boon', 5).blockReach() > tr('boon', 3).blockReach() && dora(tr('boon', 5)) === dora(tr('boon', 3)) && dora(tr('boon', 5)) < dora(at({}, 'home', 'kopi')), 'Ah Boon: a wider block at 5, the team still a little slower');
  eq([0, 1, 2, 3, 4, 5].map((l) => +tr('lulu', l).setErr().toFixed(2)), [.3, .23, .16, .09, .06, .03], "Lulu: the sets' error keeps falling at 4 and 5, and stays above 0");
  // saves and reset
  const back = parseSave(JSON.stringify(h.P)); eq([back.leds, back.stand, back.stall, back.train.lulu], [3, 3, 3, 5], 'the home court and training to 5 survive a reload');
  eq(['leds', 'stand', 'stall'].map((k) => parseSave(JSON.stringify({ coins: 5 }))[k]), [0, 0, 0], 'an older save loads without them');
  eq(['leds', 'stand', 'stall'].map((k) => parseSave(JSON.stringify({ leds: 9, stand: -1, stall: '2' }))[k]), [3, 0, 0], 'clamped on load');
  h.reset(); eq([h.P.leds, h.P.stand, h.P.stall, h.P.train], [0, 0, 0, {}], 'reset clears the home court');
}
/* the King's Cup gear (13-12-2026): the gold levels 6 and 7, the match-day bag and the clubhouse, once the Elephants are beaten */
{
  const { TRAIN_COSTS, TRAIN_KINGS, TRAIN_ASIA, TRAIN_MAX, trainMax, GEAR, KINGS, WORLD, ISLANDS, ASEAN, CUP, SEASON2 } = await import('../.checks/takraw-data.js');
  const { DIVE } = await import('../.checks/takraw-game.js');
  const { play, KITS } = await import('./takraw-bot.mjs');
  eq(TRAIN_COSTS.slice(0, 7), [30, 60, 90, 120, 150, 180, 210], 'training levels 6 and 7 continue the step of 30'); eq(TRAIN_KINGS, 5); eq(TRAIN_ASIA, 7); eq(TRAIN_MAX, { lulu: 5 }); eq([trainMax('lulu'), trainMax('kopi')], [5, 9]);
  const gold = UPGRADES.filter((u) => u.gold != null);
  eq(gold.map((u) => [u.id, u.gold, u.costs.slice(5, 7)]), [['knees', 5, [140, 180]], ['ball', 5, [170, 220]], ['sleeves', 5, [150, 190]], ['drink', 5, [130, 170]]], 'gold levels for the knee guards, the ball, the sleeves and 100PLUS only');
  ok(!UPGRADES.find((u) => u.id === 'tape').gold && UPGRADES.find((u) => u.id === 'tape').costs.length === 5, 'not the ankle tape: the perfect spot is stacked already');
  const bag = UPGRADES.filter((u) => u.group === 'bag' && u.opens === 'elephant'), club = UPGRADES.filter((u) => u.group === 'club' && u.opens === 'elephant');
  eq(bag.map((u) => [u.id, u.costs]), [['patches', [60, 100, 150]], ['watch', [70, 120, 180]], ['towel', [50, 90, 130]]], 'the match-day bag: three King’s Cup items, three levels each');
  eq(club.map((u) => [u.id, u.costs]), [['gym', [100, 160, 230]], ['physio', [90, 150, 220]], ['bus', [120, 180, 250]]], 'the clubhouse: three King’s Cup items, three levels each');
  ok([...bag, ...club].every((u) => u.opens === 'elephant' && /King’s Cup/.test(u.note) && u.img.startsWith('/takraw/') && u.txt && u.pro === 0), 'each opens with the King’s Cup, with its painting, its line and its locked note');
  { const { existsSync } = await import('node:fs'); ok([...bag, ...club].every((u) => existsSync(new URL(`../public${u.img}`, import.meta.url))), 'the six paintings are in public/takraw'); }
  const worldWon = Object.fromEntries([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD].map((c) => [c.id, true])), kingsWon = { ...worldWon, ...Object.fromEntries(KINGS.map((c) => [c.id, true])) };
  const t5 = Object.fromEntries(MATES.map((m) => [m.id, 5]));
  const before = { ...freshSave(), coins: 20000, beaten: { ...kingsWon, elephant: false }, knees: 5, ball: 5, sleeves: 5, drink: 5, tape: 5, balm: 3, milo: 3, band: 3, leds: 3, stand: 3, stall: 3, pads: 3, gloves: 3, clipboard: 3, train: { ...t5 } };
  const g = fresh(1, before); ok(!g.kingsWon(), 'the King’s Cup not won yet');
  ok([...gold, ...bag, ...club].every((u) => !g.buyUpgrade(u.id)) && MATES.every((m) => !g.trainMate(m.id)) && g.P.coins === 20000, 'before it: no gold levels, no bag, no clubhouse, no training past 5');
  const h = fresh(1, { ...before, beaten: kingsWon, train: { ...t5 } }); ok(h.kingsWon());
  for (const u of UPGRADES) for (let i = 0; i < 9; i++) h.buyUpgrade(u.id);
  for (const m of MATES) for (let i = 0; i < 9; i++) h.trainMate(m.id);
  eq(gold.map((u) => h.P[u.id]), gold.map(() => 7), 'the gold levels bought to 7, no further before Asian Games'); eq(h.P.tape, 5);
  eq([...bag, ...club].map((u) => h.P[u.id]), [...bag, ...club].map(() => 3), 'the bag and the clubhouse to 3, no further');
  const lockedLate = new Set(['bima', 'kenji', 'rafael', 'juma', 'marsey', 'pip', 'eira']);
  eq(MATES.map((m) => h.P.train[m.id]), MATES.map((m) => m.id === 'lulu' || lockedLate.has(m.id) ? 5 : 7), 'every open teammate trained to 7, Lulu stopping at 5');
  const paid = gold.reduce((a, u) => a + u.costs[5] + u.costs[6], 0) + [...bag, ...club].reduce((a, u) => a + u.costs.reduce((x, y) => x + y, 0), 0) + (MATES.length - lockedLate.size - 1) * (180 + 210) + [100, 150, 210].reduce((x, y) => x + y, 0);   // and the Oakleys (season eight), which the King's Cup opens too
  eq(20000 - h.P.coins, paid, `paid exactly the price list (${paid})`); eq(h.P.oakley, 3, 'the Oakleys to 3, no further');
  // every new item is x1 or +0 at level 0: the helpers equal the old numbers
  const at = (save, venue = 'home', mate = 'tupai') => { const k = fresh(1, { ...freshSave(), ...save, mate }); k.startMatch(CLUBS[0], false, venue); return k; };
  const z = at({}); eq([z.diveUp(), z.netOdds(), z.stuffBy(), z.meterGain(), z.reachOf('recv')], [DIVE.up, .05, 1, .45, .72], 'at level 0 nothing changes');
  // the gold levels: the same steps, but the knee guards add reach only and Tupai's gold levels only make serves harder
  ok(Math.abs(at({ ball: 7 }).meterGain() - (.45 + .84)) < 1e-9, 'the ball at 7: the meter step of 0.12 a level');
  ok(Math.abs(at({ sleeves: 7 }).blockReach() - at({ sleeves: 5 }).blockReach() - .24) < 1e-9, 'sleeves at 7: 0.24 m wider than at 5');
  eq(at({ drink: 7 }).G.meter, 7 * .6, '100PLUS at 7: the meter starts at 4.2'); ok(at({ drink: 7 }).G.meter < 5, 'and still not full');
  eq(at({ knees: 7 }).perfR('dig'), at({ knees: 5 }).perfR('dig'), 'knee guards at 7: no bigger dig spot than at 5');
  ok(Math.abs(at({ knees: 7 }).reachOf('dig') - at({ knees: 5 }).reachOf('dig') - .3) < 1e-9, 'but 0.3 m more dig reach');
  const tr = (mate, lv, o = {}) => at({ ...o, train: { [mate]: lv } }, 'home', mate), dora = (k) => k.speedOf(k.A.dora);
  ok(Math.abs(tr('kopi', 7).blockReach() - tr('kopi', 5).blockReach() - .2) < 1e-9, 'Kopi at 7: the block 0.2 m wider than at 5');
  ok(Math.abs(tr('mochi', 7).perfR('dig') / tr('mochi', 5).perfR('dig') - (1 + .3 + .7) / (1 + .3 + .5)) < 1e-9, 'Mochi at 7: the dig spot 10% a level');
  ok(Math.abs(tr('boon', 7).blockReach() - tr('boon', 5).blockReach() - .16) < 1e-9 && dora(tr('boon', 7)) === dora(tr('boon', 5)), 'Ah Boon at 7: the block 0.08 m a level only');
  eq(tr('tupai', 7).servePerf(), tr('tupai', 5).servePerf(), 'Tupai at 7: no more perfect serves than at 5'); ok(tr('tupai', 7, { band: 3 }).servePerf() <= .95, 'the 95% cap stays');
  { const t = tr('tukae', 7), t5 = tr('tukae', 5); t.point(false, 'x'); t5.point(false, 'x'); ok(Math.abs(t.perfR('kick') / t5.perfR('kick') - (1.2 + .56) / (1.2 + .4)) < 1e-9, 'Tukae at 7: the calm spot 8% a level'); }
  ok(Math.abs(tr('batu', 7).nightEyes() - tr('batu', 5).nightEyes() - .04) < 1e-9, 'Batu at 7: his tells 0.02 s a level sooner');
  ok(Math.abs(dora(tr('haneul', 7)) / dora(tr('haneul', 5)) - (1.06 + .14) / (1.06 + .1)) < 1e-9, 'Haneul at 7: speed by the same step');
  eq(+tr('lulu', 5).setErr().toFixed(2), .03, 'Lulu stops at 5, her error 0.03');
  // the bag: Salonpas, the Polar watch, the towel
  eq(+at({ patches: 3 }).diveUp().toFixed(2), .85, 'Salonpas at 3: a dive save pops up to a teammate 85% of the time (55%)');
  eq(+at({ towel: 3 }).netOdds().toFixed(3), .005, 'the towel at 3: a non-perfect spike into the net 0.5% of the time (5%)');
  { const w = at({ watch: 3 }); eq(w.meterGain(), .45, 'the watch does nothing early in a game');
    for (let i = 0; i < 15; i++) w.point(i % 2 === 0, 'x'); ok(!w.late() && w.meterGain() === .45, 'nor at 8–7');
    for (let i = 0; i < 9; i++) w.point(true, 'x'); ok(w.late() && Math.abs(w.meterGain() - .9) < 1e-9, `from 16 points: 0.45 more a perfect touch at level 3 (${w.G.us}–${w.G.them})`);
    const { dailyOf } = await import('../.checks/takraw-daily.js'); const d = fresh(3, { ...freshSave(), watch: 1 }), day = { ...dailyOf('2026-12-20'), paid: false }; d.startMatch(day.club, false, undefined, day);
    for (let i = 0; i < 5; i++) d.point(true, 'x'); ok(!d.late(), 'a game to 11: not late at 5'); d.point(false, 'x'); d.point(true, 'x'); ok(d.late() && Math.abs(d.meterGain() - .6) < 1e-9, 'late from 6'); }
  // the clubhouse: the gym, the physio room, the bus
  eq(+at({ gym: 3 }).stuffBy().toFixed(2), .76, 'the gym at 3: their stuffs 24% less likely');
  ok(Math.abs(at({ physio: 3 }).reachOf('recv') - at({}).reachOf('recv') - .15) < 1e-9 && at({ physio: 3 }).reachOf('spike') > at({}).reachOf('spike') && at({ physio: 3 }).reachOf('dig') === at({}).reachOf('dig'), 'the physio room at 3: 0.15 m more reach on every touch but a dig');
  // each one reaches a played match: the same seed's points change once it is owned (the bus never changes a point)
  const base = [1, 2, 3, 4, 5, 6].map((sd) => play(5, 'casual', sd).log.join());
  for (const k of ['towel', 'gym', 'watch', 'physio']) ok([1, 2, 3, 4, 5, 6].some((sd, i) => play(5, 'casual', sd, { gear: { [k]: 3 } }).log.join() !== base[i]), `${k} changes a played match`);
  { const r0 = play(0, 'casual', 2, { venue: 'voiddeck' }), r3 = play(0, 'casual', 2, { venue: 'voiddeck', bus: 3 }), rh = play(0, 'casual', 2, { bus: 3 }), h0 = play(0, 'casual', 2);
    eq(r3.log, r0.log, 'the bus changes no point'); eq(r3.coins, r0.coins + Math.floor(r0.coins * .15), `away, level 3 pays 15% more (${r0.coins} → ${r3.coins})`); eq(rh.coins, h0.coins, 'at home it pays nothing');
    const s3 = play(0, 'casual', 2, { venue: 'voiddeck', bus: 3, stall: 3 }); eq(s3.coins, r0.coins + 2 * Math.floor(r0.coins * .15), 'with the stall, both pay on the match’s own coins');
    const k = fresh(3, { ...freshSave(), bus: 2 }); k.startMatch(CLUBS[0], false, 'hall'); for (let i = 0; i < 21; i++) k.point(true, 'x'); run(k, 3);
    const ev = drain(k).filter((e) => e.type === 'result'); eq([ev[0].bus, ev[0].stall, k.G.earned], [5, 0, 57], 'a quick match away: the bus shows on the result, 10% of 52 is 5'); }
  { const { dailyOf, addDays } = await import('../.checks/takraw-daily.js'); let date = '2026-12-20'; while (dailyOf(date).venue === 'home') date = addDays(date, 1);
    const day = { ...dailyOf(date), paid: true }, k = fresh(3, { ...freshSave(), bus: 3 }); k.startMatch(day.club, false, undefined, day); for (let i = 0; i < 11; i++) k.point(true, 'x'); run(k, 3);
    const e = drain(k).find((x) => x.type === 'result');
    ok(k.G.venue !== 'home' && e && e.daily && e.daily.bus > 0 && e.daily.bus === Math.floor((e.daily.coins - e.daily.bus) * .15) && e.bus === e.daily.bus, `the daily's paid go: the bus is its own line (${e && e.daily.bus}, ${k.G.venue})`); }
  // the maxed kit for the bots: every item at its top
  eq(KITS.max.knees, 7); eq(KITS.max.train.lulu, 5); ok(['patches', 'watch', 'towel', 'gym', 'physio', 'bus'].every((k) => KITS.max[k] === 3), 'the maxed kit owns the bag and the clubhouse');
  // saves and reset
  const back = parseSave(JSON.stringify(h.P)); eq([back.knees, back.ball, back.patches, back.watch, back.towel, back.gym, back.physio, back.bus, back.train.kopi, back.train.lulu], [7, 7, 3, 3, 3, 3, 3, 3, 7, 5], 'the gold levels, the bag, the clubhouse and training to 7 survive a reload');
  eq(['patches', 'watch', 'towel', 'gym', 'physio', 'bus'].map((k) => parseSave(JSON.stringify({ coins: 5 }))[k]), [0, 0, 0, 0, 0, 0], 'an older save loads without them');
  eq(['patches', 'watch', 'towel', 'gym', 'physio', 'bus', 'knees'].map((k) => parseSave(JSON.stringify({ patches: 9, watch: -1, towel: '2', gym: 2.7, physio: null, bus: 3, knees: 12 }))[k]), [3, 0, 0, 2, 0, 3, 9], 'clamped on load');
  h.reset(); eq(['patches', 'watch', 'towel', 'gym', 'physio', 'bus', 'knees'].map((k) => h.P[k]), [0, 0, 0, 0, 0, 0, 0], 'reset clears them'); eq(h.P.train, {});
}
/* away courts: two season-two weeks are played away, and each court changes one thing */
{
  const { VENUES, VENUE_OF, SEASON2, CHALLENGES } = await import('../.checks/takraw-data.js');
  const { ROOF } = await import('../.checks/takraw-game.js');
  eq(Object.keys(VENUES), ['home', 'voiddeck', 'hall', 'stadium', 'kuching', 'bangkok', 'ubin', 'kusu', 'tekong', 'sentosa', 'tampines', 'ocbc', 'chiangmai', 'expo', 'national', 'nagoya', 'igarena', 'rio', 'paris', 'la', 'olympic', 'voidfest', 'legends', 'harbour', 'aurora']); eq(VENUES.stadium.flight, 1); ok(!VENUES.stadium.lowRoof, 'the stadium plays like home'); eq(VENUES.home.flight, 1); ok(!VENUES.home.lowRoof && !VENUES.voiddeck.lowRoof && VENUES.hall.lowRoof, 'only the hall has a low roof');
  const { CUP: cup, ASEAN: asean, ISLANDS: isl, WORLD: world, KINGS: kings, SEA: sea, ASIA: asia, TOUR: tour, OLYMPIC: oly, LEGENDS: leg, HARBOUR, AURORA } = await import('../.checks/takraw-data.js');
  ok(Object.keys(VENUE_OF).every((id) => (HARBOUR.some(c => c.id === id) && VENUE_OF[id] === 'harbour') || (AURORA.some(c => c.id === id) && VENUE_OF[id] === 'aurora') || SEASON2.some((c) => c.id === id) || (cup.some((c) => c.id === id) && VENUE_OF[id] === 'stadium') || (asean.some((c) => c.id === id) && ['kuching', 'bangkok'].includes(VENUE_OF[id])) || (isl.some((c) => c.id === id) && ['ubin', 'kusu', 'tekong', 'sentosa'].includes(VENUE_OF[id])) || (world.some((c) => c.id === id) && ['tampines', 'ocbc'].includes(VENUE_OF[id])) || (kings.some((c) => c.id === id) && ['bangkok', 'chiangmai'].includes(VENUE_OF[id])) || (sea.some((c) => c.id === id) && ['expo', 'national'].includes(VENUE_OF[id])) || (asia.some((c) => c.id === id) && ['nagoya', 'igarena'].includes(VENUE_OF[id])) || (tour.some((c) => c.id === id) && ['rio', 'paris'].includes(VENUE_OF[id])) || (oly.some((c) => c.id === id) && ['la', 'olympic'].includes(VENUE_OF[id])) || (leg.some((c) => c.id === id) && ['voidfest', 'legends'].includes(VENUE_OF[id]))), 'every venue mapping matches its season');
  ok(!VENUE_OF.hornbill2 && !VENUE_OF.gecko2 && !VENUE_OF.monitor2, 'not the Hornbills (steep serves, a high-set challenge), not the rematch, not the week the sunback comes in');
  ok(Object.entries(VENUE_OF).every(([id, v]) => !(VENUES[v].lowRoof && CHALLENGES[id].stat === 'high')), 'no low roof on a high-set challenge');
  const s2 = { ...freshSave(), beaten: Object.fromEntries(CLUBS.map((c) => [c.id, true])) };
  const at = (club, story, v) => { const g = fresh(4, s2); g.startMatch(club, story, v); return g; };
  eq(at(SEASON2[2], true).G.venue, VENUE_OF[SEASON2[2].id], 'a story week plays where the league says');
  eq(at(SEASON2[3], true).G.venue, 'home'); eq(at(CLUBS[2], false).G.venue, 'home', 'a quick match is at home by default');
  eq(at(CLUBS[2], false, 'hall').G.venue, 'hall', 'or where the player picked');
  { const g = at(CLUBS[2], false, 'voiddeck'); ok(/^Away tonight, at .*void deck/.test(g.ticker.text), 'the ticker names the court'); ok(g.snapshot().venue === 'voiddeck', 'and the test hook');
    run(g, 6); ok(g.ticker.text.startsWith(CLUBS[2].name), 'then the club'); g.leave(); eq(g.G.venue, 'home', 'the menu is back at home'); }
  // rain: every flight is 10% shorter, ours and theirs
  const flights = (v) => { const g = at(CLUBS[1], false, v), { makeBot, PROF } = globalThis.__bot; g.beforeStep = makeBot(g, PROF.casual, rng(3)); const out = {}; let was = null;
    for (let i = 0; i < 120 * 60 * 2; i++) { g.step(1 / 120); drain(g); const s = g.snapshot(); if (s.need && s.need.Tc !== was) { was = s.need.Tc; (out[s.need.kind] ||= []).push(+(s.need.Tc - s.clock).toFixed(3)); } }
    return out; };
  globalThis.__bot = await import('./takraw-bot.mjs');
  const dry = flights('home'), wet = flights('voiddeck');
  ok(dry.serve.every((t) => Math.abs(t - 1) < .01) && wet.serve.every((t) => Math.abs(t - .9) < .01), 'the toss to our server: 1.0 s at home, 0.9 s in the rain');
  ok(wet.spike.every((t) => Math.abs(t - 1.05 * .9) < .01), 'the set to Dora: 0.945 s in the rain');
  // the low roof: ↑ is a normal set, with a call, and no ball goes higher than the roof
  const g = at(CLUBS[5], false, 'hall'), bot = globalThis.__bot.makeBot(g, globalThis.__bot.PROF.casual, rng(5));
  let mine = false, called = false, top = 0;
  g.beforeStep = () => { bot(); const s = g.snapshot(); const on = s.need && s.need.kind === 'recv' && s.need.Tc - s.clock < .3 && Math.hypot(s.me.x - s.need.x, s.me.z - s.need.z) <= .78; if (on && !mine && s.need.Tc - s.clock < .2) { g.keyUp('KeyW'); g.keyDown('KeyW'); mine = true; } else if (!on && mine) { g.keyUp('KeyW'); mine = false; } };
  for (let i = 0; i < 120 * 60 * 3; i++) { g.step(1 / 120); drain(g); if (g.call === 'Low roof: no high sets') called = true; top = Math.max(top, g.ball.h); if (g.ticker && /no high sets tonight/.test(g.ticker.text)) called = called || false; }
  ok(g.G.sets.high === 0 && g.G.sets.normal > 3 && called, `under a low roof ↑ plays a normal set, and says so (${g.G.sets.normal} sets)`);
  ok(top <= ROOF + 1.76, `nothing flies above the roof (${top.toFixed(2)} m)`);
  { const h = at(CLUBS[5], false, 'home'); let hi = 0; h.beforeStep = globalThis.__bot.makeBot(h, globalThis.__bot.PROF.casual, rng(5)); for (let i = 0; i < 120 * 60; i++) { h.step(1 / 120); drain(h); hi = Math.max(hi, h.ball.h); } ok(hi > ROOF + 1.76, `at home it does (${hi.toFixed(2)} m)`); }
}
/* the sunback: X while the set is up, called early; harder to read; the blockers learn from the mix */
{
  const { SPIKES } = await import('../.checks/takraw-game.js');
  const { makeBot, PROF } = await import('./takraw-bot.mjs');
  ok(SPIKES.sunback.read < 1 && SPIKES.sunback.stuff < 1 && SPIKES.sunback.early >= .45, 'harder to read and stuff, and called early');
  const champ0 = { ...freshSave(), beaten: Object.fromEntries(CLUBS.map((c) => [c.id, true])) }, champ = () => structuredClone(champ0);
  const L = fresh(1, champ()); L.startMatch(CLUBS[0], false);
  eq([L.learn('normal'), L.learn('sunback')], [1, .4], 'before any spike, the blockers read a normal spike as ever');
  L.G.spikes = { normal: 3, sunback: 1 }; eq([+L.learn('normal').toFixed(3), +L.learn('sunback').toFixed(3)], [.85, .55], 'each read grows with its share');
  L.G.spikes = { normal: 9, sunback: 0 }; eq(L.learn('normal'), 1, 'normal spikes only: exactly as before');
  // reach a set in the air with Dora under it, and press X `early` s before contact
  const setUp = (save, early) => { const g = fresh(21, save); const bot = makeBot(g, PROF.good, rng(2)); let pressed = false;
    g.beforeStep = () => { const s = g.snapshot(); if (!pressed && s.need && s.need.kind === 'spike' && s.need.who === 'dora' && !s.need.swung && s.clock >= s.need.showAt) { if (s.need.Tc - s.clock <= early) { g.keyDown('KeyX'); g.keyUp('KeyX'); pressed = true; } return; } if (!pressed) bot(); };
    g.startMatch(CLUBS[0], false); ok(run(g, 120, () => pressed), 'a set reaches Dora'); return g; };
  { const g = setUp(freshSave(), .8); ok(!g.snapshot().need?.swung, 'before season two, X does nothing'); }
  { const g = setUp(champ(), .8); const n = g.snapshot().need; ok(n.swung && n.sun && g.call === 'Sunback!', 'called early: the sunback'); ok(g.P.sunback, 'and the save remembers it was found'); }
  { const g = setUp(champ(), .3); const n = g.snapshot().need; ok(n.swung && !n.sun && /^Too late for the sunback/.test(g.call), 'called late: a normal spike, and the call says why'); }
  // a match of sunbacks: Dora's own pose, the stats sheet, the replay label, the crowd on its feet
  const g = fresh(8, champ()); g.beforeStep = makeBot(g, PROF.casual, rng(9), 1); g.startMatch(CLUBS[2], false);
  const poses = new Set(), moods = new Set(), labels = new Set(); let told = false, stoodAfterSun = false;
  for (let i = 0; i < 120 * 60 * 30 && !g.G.over; i++) { g.step(1 / 120); for (const e of drain(g)) if (e.type === 'replay') labels.add(e.label);
    if (i % 3 === 0) { for (const a of g.viewNow().actors) if (a.k === 'dora') poses.add(a.pose); const c = g.snapshot().crowd; moods.add(c.mood); if (c.mood === 'stand' && /^\+ Sunback/.test(g.G.log.at(-1))) stoodAfterSun = true; }
    if (g.ticker && /the sunback\. Press X early/.test(g.ticker.text)) told = true; }
  ok(g.G.spikes.sunback > 5 && g.G.st.sunbacks > 0, `sunbacks called (${g.G.spikes.sunback}) and scored (${g.G.st.sunbacks})`);
  eq(g.G.log.filter((l) => l === '+ Sunback! Over the top').length, g.G.st.sunbacks, 'sunbacks on the sheet match the point log');
  ok(poses.has('sunback'), 'Dora shows her sunback pose'); ok(labels.has('Sunback'), 'a sunback point gets its own replay label');
  ok(stoodAfterSun && moods.has('clap'), 'the crowd stands for a sunback and claps a long rally');
  ok(!told, 'the ticker does not explain the sunback to someone already using it');
  { const t = fresh(8, champ()); t.beforeStep = makeBot(t, PROF.casual, rng(9)); t.startMatch(CLUBS[2], false); let seen = false;
    for (let i = 0; i < 120 * 60 * 4 && !seen; i++) { t.step(1 / 120); drain(t); if (t.ticker && /the sunback\. Press X early/.test(t.ticker.text)) seen = true; } ok(seen, 'a season-two player who has not found it is told in the ticker'); }
  // a full Sepak meter still makes it a Gunting
  const m = fresh(3, { ...champ(), drink: 5, ball: 5, tape: 5 }); m.beforeStep = makeBot(m, PROF.good, rng(4), 1); m.startMatch(CLUBS[0], false);
  ok(run(m, 600, () => m.G.st.gunting > 0), 'a sunback called on a full meter is a Gunting');
  eq(parseSave(JSON.stringify({ coins: 3 })).sunback, false, 'an older save has not found it'); m.reset(); eq(m.P.sunback, false, 'reset forgets it');
  const { padCodes } = await import('../.checks/takraw-game.js');
  eq(padCodes([0, 0], Array.from({ length: 17 }, (_, i) => i === 2)), ['KeyX'], 'the pad\'s left face button is X');
}
/* the crowd's new moods: clapping a long rally while the ball is in play, standing for a Gunting */
{
  const q = fresh(); q.startMatch(CLUBS[3], false); run(q, 1);
  ok('crowd' in q.snapshot() && q.snapshot().crowd.mood === 'watch', 'the test hook reads the crowd');
  q.point(true, 'Gunting! Unstoppable', { kind: 'gunting' }); eq(q.crowd().mood, 'stand', 'a Gunting point: on their feet');
  run(q, 2); q.point(true, 'Kill!', { kind: 'kill' }); eq(q.crowd().mood, 'cheer', 'an ordinary point: a cheer');
}
/* season three: the cup. Best of three sets to 11 (win by two, 13 caps it), the serve alternating each set, a break
   between sets, the challenges counted over the match, Tukae locked until it opens, more coins, and the save */
{
  const { CUP, SEASON2, STORY, CHALLENGES, VENUE_OF, MATE_OPENS, WIN_BONUS, CH_BONUS, seasonOf, CUP_INVITE } = await import('../.checks/takraw-data.js');
  const { BO3 } = await import('../.checks/takraw-game.js');
  eq(CUP.map((c) => c.id), ['boar', 'colugo', 'heron'], 'three cup rounds: quarter-final, semi-final, final');
  ok(CUP.every((c) => STORY[c.id]?.intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && CHALLENGES[c.id] && c.twist && VENUE_OF[c.id] === 'stadium'), 'each round has its chapter, twist, challenge and the stadium');
  const known = new Set(CLUBS.flatMap((c) => Object.keys(c.p)));
  ok(CUP.every((c) => Object.keys(c.p).every((k) => known.has(k))), 'no new club rules in the cup');
  ok(/best of three sets/.test(STORY.boar.intro.at(-1)[1]) && STORY.boar.intro.at(-1)[0] === 'coach', 'Cikgu Salleh explains sets on the last line of the quarter-final intro');
  eq([seasonOf('otter'), seasonOf('otter2'), seasonOf('heron')], [1, 2, 3]); ok(WIN_BONUS[3] > WIN_BONUS[2] && CH_BONUS[3] > CH_BONUS[2], 'the cup pays more than season two');
  eq(BO3, { to: 11, cap: 13, need: 2, brk: 3.2 });
  const s3 = () => ({ ...freshSave(), beaten: Object.fromEntries([...CLUBS, ...SEASON2].map((c) => [c.id, true])) });
  // sets: 11 wins a set, the score resets, the other side serves the next set, two sets win the match
  { const g = fresh(4, s3()); g.startMatch(CUP[0], true); ok(g.G.bo3 && g.G.set === 1 && g.G.serve === 'us', 'a cup match is best of three, and we serve set one');
    for (let i = 0; i < 10; i++) g.point(true, 'x'); eq(g.G.won.us, 0, '10 is not a set');
    ok(/^Set point|^A reminder|Set point!/.test(g.call + g.ticker.text) || /point/.test(g.ticker.text), 'the ticker calls set point');
    ok(/cup sets are first to 11/.test(g.ticker.text), 'and reminds once what a set is, at the first set point');
    g.point(true, 'x'); eq([g.G.won.us, g.G.won.them, g.G.scores], [1, 0, [[11, 0]]], 'set one to Toa Payoh 11–0');
    ok(/^Set 1 to Toa Payoh/.test(g.ticker.text), 'the ticker says so');
    run(g, 2.2); const b = g.snapshot().brk; ok(b && b.n === 1 && b.us && b.next === 'them', 'the break between sets: set 1 to us, they serve next');
    ok(drain(g).some((e) => e.type === 'hud'), 'the break tells the page');
    run(g, 3.5); ok(!g.snapshot().brk && g.G.set === 2 && g.G.us === 0 && g.G.them === 0 && g.G.serve === 'them', 'set two starts at 0–0 with their serve');
    for (let i = 0; i < 10; i++) g.point(false, 'x'); for (let i = 0; i < 10; i++) g.point(true, 'x');
    ok(/^Ten all|Must win by two, up to 13/.test(g.ticker.text) || /up to 13/.test(g.ticker.text), 'ten all: win by two, up to 13');
    g.point(true, 'x'); g.point(false, 'x'); g.point(true, 'x'); g.point(false, 'x'); eq([g.G.us, g.G.them, g.G.won.us, g.G.won.them], [12, 12, 1, 0], '12–12 plays on');
    g.point(false, 'x'); eq([g.G.won.them, g.G.scores[1]], [1, [12, 13]], '13 caps the set');
    run(g, 6); eq([g.G.set, g.G.serve], [3, 'us'], 'set three: we serve first again');
    for (let i = 0; i < 10; i++) g.point(true, 'x'); ok(/Match point/.test(g.ticker.text), 'one set each: match point');
    g.point(true, 'x'); const r = drain(g).concat((run(g, 2.5), drain(g))).find((e) => e.type === 'result');
    ok(r && r.won && g.G.over && g.P.beaten.boar, 'two sets win the match and the round');
    eq(g.P.bests.boar.margin, 11 + 12 + 11 - (0 + 13 + 0), 'the best margin counts points over every set');
    ok(g.P.coins >= WIN_BONUS[3], 'the cup bonus is paid'); }
  // the coach's challenge counts over the whole match
  { const g = fresh(4, s3()); g.startMatch(CUP[1], true); eq(CHALLENGES.colugo.stat, 'sets'); for (let i = 0; i < 11; i++) g.point(true, 'x'); run(g, 6); eq(g.challengeGot('sets'), 1);
    for (let i = 0; i < 11; i++) g.point(true, 'x'); run(g, 2.5); const r = drain(g).find((e) => e.type === 'result'); ok(r.challenge.done && r.challenge.first && r.challenge.bonus === CH_BONUS[3], 'straight sets: the challenge, with the cup bonus'); }
  { const g = fresh(4, s3()); g.startMatch(CUP[0], true); for (let i = 0; i < 11; i++) g.point(true, 'x'); run(g, 6); g.G.st.stuffs = 3;
    for (let i = 0; i < 11; i++) g.point(true, 'x'); run(g, 2.5); g.G.st.stuffs = 3; eq(g.challengeGot('stuffs'), 3, 'stuffs count across sets'); }
  // quick matches and the league stay single games to 21, even against cup clubs and at the stadium
  { const g = fresh(4, s3()); g.startMatch(CUP[2], false, 'stadium'); ok(!g.G.bo3 && g.G.venue === 'stadium', 'quick match at the stadium is one game');
    for (let i = 0; i < 11; i++) g.point(true, 'x'); eq(g.G.won.us, 0); eq(g.G.us, 11, 'no sets'); }
  { const g = fresh(4, s3()); g.startMatch(SEASON2[0], true); ok(!g.G.bo3, 'the league is not best of three'); }
  // Tukae: locked until the season-two Geckos are beaten; then picked, trained and saved
  { const g = fresh(4); ok(!g.mateOpen('tukae') && !g.cupOpen(), 'the cup and Tukae are closed on a new save'); g.setMate('tukae'); eq(g.P.mate, 'tupai', 'a locked teammate cannot be picked');
    eq(parseSave(JSON.stringify({ mate: 'tukae' })).mate, 'tupai', 'a save cannot pick him early either');
    eq(MATE_OPENS.tukae.club, 'gecko2');
    const h = fresh(4, { ...s3(), beaten: { ...s3().beaten, gecko2: true }, coins: 200 }); ok(h.cupOpen() && h.mateOpen('tukae'), 'beating the Geckos again opens both');
    h.setMate('tukae'); eq(h.P.mate, 'tukae'); ok(h.trainMate('tukae') && h.P.train.tukae === 1, 'and he trains like the others');
    eq(parseSave(JSON.stringify(h.P)).mate, 'tukae', 'the save keeps him'); }
  // his perk: after a lost point the perfect spot is bigger for the next rally
  { const h = fresh(4, { ...s3(), beaten: { ...s3().beaten, gecko2: true }, mate: 'tukae' }); h.startMatch(CUP[0], true); run(h, 1);
    const r0 = h.perfR('dig'); h.point(false, 'x'); const r1 = h.perfR('dig'); ok(r1 > r0 * 1.15, `a lost point steadies the team (${r0.toFixed(3)} → ${r1.toFixed(3)})`);
    h.point(true, 'x'); ok(Math.abs(h.perfR('dig') - r0) < 1e-9, 'and a won point ends it'); }
  // a bot plays each cup round with Tukae: every new sprite shows every pose it has (the rivals all fifteen; Tukae what a teammate plays, as the others: he never sets, spikes or blocks)
  { const { makeBot, PROF } = globalThis.__bot, seen = {};
    const { POSES } = await import('../.checks/takraw-game.js');
    // a second match for a club whose rarest pose (the heron's header serve, every other point it serves) did not come up
    for (const [i, c] of CUP.entries()) for (let j = 0; j < 3 && (j === 0 || POSES.some((p) => !seen[c.spr].has(p))); j++) { const t = fresh(20 + i + 10 * j, { ...s3(), beaten: { ...s3().beaten, gecko2: true }, mate: 'tukae', shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2 }); t.beforeStep = makeBot(t, PROF.casual, rng(31 + i + 10 * j)); t.startMatch(c, true);
      for (let k = 0; k < 120 * 60 * 12 && t.G.run; k++) { t.step(1 / 120); drain(t); if (k % 6 === 0) for (const a of t.viewNow().actors) if (['boar', 'colugo', 'heron', 'tukae'].includes(a.spr)) (seen[a.spr] ||= new Set()).add(a.pose); } }
    const mateSeen = new Set(seen.tukae);
    for (const sp of ['boar', 'colugo', 'heron']) eq(POSES.filter((p) => !seen[sp].has(p)), [], `the ${sp} shows every pose in a bot match`);
    ok(['ready', 'run1', 'run2', 'run3', 'run4', 'kick', 'serve', 'dig', 'cheer', 'sad'].every((p) => mateSeen.has(p)), 'Tukae shows his poses: ' + [...mateSeen].join(' ')); }
  // the invitation, and older saves load with nothing new needed
  ok(CUP_INVITE.some(([w]) => w === 'tukae'), 'Tukae speaks in the invitation');
  { const old = parseSave(JSON.stringify({ coins: 99, beaten: { gecko2: true, boar: true }, stars: { boar: true, nope: true }, bests: { heron: { margin: 22, rally: 9, perfect: 40 } } }));
    ok(old.beaten.boar && old.stars.boar && !old.stars.nope && old.bests.heron.margin === 22, 'cup progress, stars and bests load'); }
  // the side-grade shoes in the cup, with Tukae on the team: the look on court, the traits in the engine, a match that
  // plays to a result in sets, and Tukae's steadying still stacking with the Nanyang's smaller spot
  { const { makeBot, PROF, wear } = await import('./takraw-bot.mjs');
    for (const i of [3, 4, 5]) {
      const look = SHOES[i].look, sv = { ...s3(), ...wear(i), beaten: { ...s3().beaten, gecko2: true }, mate: 'tukae' };
      const g = fresh(7, sv), m = fresh(7, { ...sv, ...wear(2) }); g.startMatch(CUP[0], true); m.startMatch(CUP[0], true);
      ok(g.G.bo3 && g.G.mateNow.id === 'tukae' && g.viewNow().actors.find((a) => a.k === 'dora').spr === `dora-${look}` && g.viewNow().actors.find((a) => a.k === 'enzo').spr === `enzo-${look}`, `${look}: a cup match with Tukae, Dora and Enzo in the ${look} look`);
      ok(i !== 4 || Math.abs(g.blockReach() - m.blockReach() - .3) < 1e-12, 'Adidas: the block 0.3 m wider in the cup too');
      g.G.lostLast = m.G.lostLast = true; ok(i !== 3 || Math.abs(g.perfR('recv') - m.perfR('recv') * .88) < 1e-12, 'Nanyang: Tukae\'s steadying and the smaller spot stack');
      g.beforeStep = makeBot(g, PROF.good, rng(5)); let done = false;
      for (let k = 0; k < 120 * 60 * 15 && !done; k++) { g.step(1 / 120); if (drain(g).some((e) => e.type === 'result')) done = true; }
      ok(done && g.G.won.us + g.G.won.them >= 2, `${look}: the cup match plays out in sets (${g.G.won.us}–${g.G.won.them})`);
    } }
}
/* season four: the ASEAN club invitational. Opens with the cup won; four weeks to 21, two of them away; the one new
   thing is the kuda serve (Space again while the serve ring is gold), its coach's card and its own drill; more coins */
{
  const { ASEAN, CUP, SEASON2, STORY, CHALLENGES, VENUE_OF, VENUES, WIN_BONUS, CH_BONUS, seasonOf, ASEAN_INVITE, ASEAN_WEEKS, KUDA_CARD, KUDA_DRILL, ALL_CLUBS, HINT } = await import('../.checks/takraw-data.js');
  const { KUDA } = await import('../.checks/takraw-game.js');
  eq(ASEAN.map((c) => c.id), ['tarsier', 'tiger', 'orangutan', 'siamese'], 'four invitational weeks: Bohol, Kuala Lumpur, Kuching, Bangkok');
  eq(ASEAN_WEEKS, ['Week 1', 'Week 2', 'Week 3', 'Final']);
  eq(ALL_CLUBS.slice(17, 21).map((c) => c.id), ASEAN.map((c) => c.id), 'the invitational comes after the cup on the ladder');
  ok(ASEAN.every((c) => STORY[c.id]?.intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && CHALLENGES[c.id] && c.twist && c.cap && c.capImg), 'each week has its chapter, captain, twist and challenge');
  const known = new Set([...CLUBS, ...SEASON2, ...CUP].flatMap((c) => Object.keys(c.p)));
  ok(ASEAN.every((c) => Object.keys(c.p).every((k) => known.has(k))), 'no new club rules: the kuda is the one new thing');
  eq([VENUE_OF.tarsier, VENUE_OF.tiger, VENUE_OF.orangutan, VENUE_OF.siamese], [undefined, undefined, 'kuching', 'bangkok'], 'two weeks at home, then Kuching and Bangkok');
  ok(VENUES.kuching.lowRoof && !VENUES.bangkok.lowRoof && VENUES.bangkok.courtside && VENUES.bangkok.flight === 1, 'Kuching has a low roof; Bangkok plays like home, with the neighbours courtside');
  ok(CHALLENGES.orangutan.stat !== 'high', 'no high-set challenge under the low roof');
  eq(ASEAN.map((c) => seasonOf(c.id)), [4, 4, 4, 4]); ok(WIN_BONUS[4] > WIN_BONUS[3] && CH_BONUS[4] > CH_BONUS[3], 'the invitational pays more than the cup');
  eq([WIN_BONUS[4], CH_BONUS[4]], [60, 30]);
  eq([CHALLENGES.tarsier.stat, CHALLENGES.tarsier.n], ['kudas', 5], 'week one: serve five kudas');
  ok(ASEAN_INVITE.some(([w]) => w === 'tukae') && KUDA_CARD.every(([w]) => w === 'coach') && /gold/.test(KUDA_CARD[1][1]), 'the invitation, then the coach\'s card for the kuda');
  ok(KUDA_DRILL.goal === 3 && /gold/.test(HINT.kuda) && /gold/.test(STORY.tarsier.intro.at(-1)[1]), 'the drill, the help bar and week one all say the same: Space again on the gold ring');
  eq(KUDA, { win: .7, T: .74, peak: .7, odds: .85 });
  const s4 = (more = {}) => ({ ...freshSave(), beaten: Object.fromEntries([...CLUBS, ...SEASON2, ...CUP].map((c) => [c.id, true])), mate: 'tupai', ...more });
  // unlock: the cup final opens it, the weeks in order
  { const g = fresh(4, { ...s4(), beaten: { ...s4().beaten, heron: false } }); ok(!g.aseanOpen() && !g.chapterOpen(ALL_CLUBS.indexOf(ASEAN[0])), 'closed until the cup final is won');
    const h = fresh(4, s4()); ok(h.aseanOpen() && h.chapterOpen(ALL_CLUBS.indexOf(ASEAN[0])) && !h.chapterOpen(ALL_CLUBS.indexOf(ASEAN[1])), 'the cup won: week one opens, week two waits');
    const k = fresh(4, s4({ beaten: { ...s4().beaten, tarsier: true, tiger: true } })); ok(k.chapterOpen(ALL_CLUBS.indexOf(ASEAN[2])) && !k.chapterOpen(ALL_CLUBS.indexOf(ASEAN[3])), 'one week opens the next'); }
  // the save: older saves load without the new fields; the new fields load and reset
  { const old = parseSave(JSON.stringify({ coins: 120, beaten: { heron: true, tarsier: true }, stars: { tarsier: true } }));
    ok(old.beaten.tarsier && old.stars.tarsier && old.kuda === false && old.kudaDrill === false, 'an older save loads, the invitational progress kept, the kuda not yet served');
    const nw = parseSave(JSON.stringify({ ...s4(), kuda: true, kudaDrill: true })); ok(nw.kuda && nw.kudaDrill, 'the kuda and its drill are saved');
    eq(parseSave(JSON.stringify({ kuda: 'yes', kudaDrill: 1 })).kuda, false, 'a broken kuda field is ignored');
    const g = fresh(4, nw); g.reset(); ok(!g.P.kuda && !g.P.kudaDrill, 'reset clears them'); }
  // the kuda: toss, then Space while the ring is gold. Returns the game once the serve is away
  const serve = (g, wait) => { ok(run(g, 6, () => g.snapshot().toss), 'our toss waits'); g.press(); ok(g.snapshot().need?.kind === 'serve', 'tossed');
    if (wait != null) { run(g, wait); g.press(); } const n = { ...g.snapshot().need }; run(g, 1.2, () => g.snapshot().need?.kind !== 'serve'); return n; };
  { const g = fresh(5, s4()); g.startMatch(ASEAN[0], true); ok(g.kudaOpen(), 'the kuda is open in an invitational match');
    run(g, 6, () => g.snapshot().toss); g.press(); const m0 = g.marks().kuda; ok(m0 && !m0.open, 'the gold ring waits, dim, after the toss');
    run(g, .35); ok(g.marks().kuda?.open, 'then opens 0.7 s before the kick'); g.press(); const n = g.snapshot().need; ok(n.kuda && !n.early && /^Kuda/.test(g.call), 'Space on the gold ring calls the kuda');
    let pose = false; run(g, 1.2, () => (pose ||= g.viewNow().actors.some((a) => a.pose === 'kuda'), false));
    ok(pose, 'the teammate kicks the kuda pose'); eq(g.G.st.kudas, 1, 'and it counts'); ok(g.P.kuda, 'the save remembers a kuda was served'); }
  { const g = fresh(5, s4()); g.startMatch(ASEAN[0], true); const n = serve(g, .05); ok(n.early && !n.kuda, 'Space straight after the toss is too early'); ok(g.G.st.kudas === 0 && !g.P.kuda, 'a normal serve, no kuda');
  }
  { const g = fresh(5, s4()); g.startMatch(ASEAN[0], true); const n = serve(g, null); ok(!n.kuda && !n.early && g.G.st.kudas === 0, 'no second Space: a normal serve'); }
  { const g = fresh(5, s4({ beaten: { ...s4().beaten, heron: false } })); g.startMatch(CUP[2], false); ok(!g.kudaOpen(), 'not before the cup is won'); const n = serve(g, .4); ok(!n.kuda && !n.early && !g.marks().kuda, 'Space after the toss does nothing then'); }
  { const g = fresh(6, s4()); g.startMatch(ASEAN[0], true); run(g, 6, () => h0(g)); function h0(x) { return x.snapshot().need?.kind === 'serve' && x.snapshot().need.lob; }
    const n = g.snapshot().need; ok(n?.lob, 'an idle server lobs'); run(g, .3); g.press(); ok(!g.snapshot().need?.kuda && !g.marks().kuda, 'and a lob cannot be a kuda'); }
  // the ticker teaches it once, at our serve, until one is served
  { const g = fresh(5, s4()); g.startMatch(ASEAN[1], true); ok(run(g, 6, () => /kuda/i.test(g.ticker?.text || '')), 'the ticker teaches the kuda');
    const h = fresh(5, s4({ kuda: true })); h.startMatch(ASEAN[1], true); ok(!run(h, 6, () => /New: the kuda/.test(h.ticker?.text || '')), 'not once a kuda has been served'); }
  // a kuda ace counts as an ace and a kuda ace, with its replay and the crowd on its feet
  { const g = fresh(5, s4()); g.startMatch(ASEAN[0], true); g.point(true, 'Kuda ace!', { kind: 'kuda' }); eq([g.G.st.aces, g.G.st.kudaAces], [1, 1], 'a kuda ace is both'); }
  // the week-one challenge: five kudas; the bonuses
  { const g = fresh(5, s4()); const c0 = g.P.coins; g.startMatch(ASEAN[0], true); drain(g); g.G.st.kudas = 5; eq(g.challengeGot('kudas'), 5);
    for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3); const r = drain(g).find((e) => e.type === 'result');
    ok(r && r.won && r.challenge.done && r.challenge.first && r.challenge.bonus === 30 && g.P.stars.tarsier && g.P.beaten.tarsier, 'five kudas and a win: the star and 30 coins');
    ok(g.P.coins - c0 >= 60 + 30, 'and the 60-coin week bonus'); ok(!g.G.bo3, 'invitational weeks are single games to 21'); }
  // the kuda drill: on its own, after the seven; three kudas complete it; the seven drills and their coins untouched
  { const g = fresh(9, s4()); eq(DRILLS.length, 7, 'still seven drills'); g.startDrills(DRILLS.length); g.drillsReady(DRILLS.length); g.drillStart(); eq(g.G.drill.id, 'kuda'); ok(g.kudaOpen(), 'the drill opens the kuda');
    const c0 = g.P.coins; let n = 0;
    for (let k = 0; k < 6 && g.G.drill.got < 3; k++) { ok(run(g, 6, () => g.snapshot().toss), 'the drill waits for the toss'); g.press(); run(g, .4); g.press(); run(g, 3, () => drain(g).some((e) => e.type === 'drillComplete') || g.snapshot().toss); n++; }
    eq([g.G.drill.got, n], [3, 3], 'three kudas, three tries'); g.drillDone(DRILLS.length); const e = drain(g).find((x) => x.type === 'kudaDrillDone');
    ok(e && e.first && g.P.kudaDrill && !g.P.drills && g.P.coins === c0, 'the kuda drill done: saved, no coins, the main drills untouched'); }
  { const g = fresh(9); g.startDrills(DRILLS.length); g.drillsReady(DRILLS.length); g.drillStart(); ok(g.kudaOpen(), 'the drill teaches the kuda whatever the save');
    run(g, 6, () => g.snapshot().toss); g.press(); g.press(); ok(/Too early for the kuda/.test(g.call), 'an early press says so: ' + g.call);
    ok(run(g, 3, () => /^Too early: wait for the gold ring/.test(g.call)) && g.G.drill.got === 0, 'and fails the try, saying why'); }
  // a bot plays each week: every new sprite shows every pose it has
  { const { makeBot, PROF } = globalThis.__bot, seen = {};
    const { POSES } = await import('../.checks/takraw-game.js');
    for (const [i, c] of ASEAN.entries()) for (let j = 0; j < 3 && (j === 0 || POSES.some((p) => !seen[c.spr].has(p))); j++) { const t = fresh(40 + i + 10 * j, s4({ shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2 })); t.beforeStep = makeBot(t, PROF.casual, rng(51 + i + 10 * j), 0, 1); t.startMatch(c, true);
      for (let k = 0; k < 120 * 60 * 12 && t.G.run; k++) { t.step(1 / 120); drain(t); if (k % 6 === 0) for (const a of t.viewNow().actors) if (ASEAN.some((x) => x.spr === a.spr) || a.pose === 'kuda') (seen[a.spr] ||= new Set()).add(a.pose); } }
    for (const c of ASEAN) eq(POSES.filter((p) => !seen[c.spr].has(p)), [], `the ${c.spr} shows every pose in a bot match`);
    ok(seen.squirrel?.has('kuda'), 'the teammate kicks the kuda in a bot match'); }
}
/* season five: the island tour. Opens with the invitational won; four weeks to 21 on four island courts; the one new
   thing is the dive save (Space while the blue ring is lit, when their spike lands out of reach), its coach's card and
   its own drill; Wichien joins; diving pads widen the window; more coins */
{
  const { ISLANDS, ASEAN, CUP, SEASON2, STORY, CHALLENGES, VENUE_OF, VENUES, WIN_BONUS, CH_BONUS, seasonOf, ISLAND_INVITE, ISLAND_WEEKS, DIVE_CARD, DIVE_DRILL, ALL_CLUBS, HINT, MATE_OPENS, UPGRADES } = await import('../.checks/takraw-data.js');
  const { DIVE } = await import('../.checks/takraw-game.js');
  eq(ISLANDS.map((c) => c.id), ['junglefowl', 'hawksbill', 'leopardcat', 'peacock'], 'four island weeks: Ubin, Kusu, Tekong, Sentosa');
  eq(ISLAND_WEEKS, ['Week 1', 'Week 2', 'Week 3', 'Final']);
  eq(ALL_CLUBS.slice(21, 25).map((c) => c.id), ISLANDS.map((c) => c.id), 'the island tour comes after the invitational on the ladder');
  ok(ISLANDS.every((c) => STORY[c.id]?.intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && CHALLENGES[c.id] && c.twist && c.cap && c.capImg), 'each week has its chapter, captain, twist and challenge');
  const known = new Set([...CLUBS, ...SEASON2, ...CUP, ...ASEAN].flatMap((c) => Object.keys(c.p)));
  ok(ISLANDS.every((c) => Object.keys(c.p).every((k) => known.has(k))), 'no new club rules: the dive save is the one new thing');
  eq(ISLANDS.map((c) => VENUE_OF[c.id]), ['ubin', 'kusu', 'tekong', 'sentosa'], 'every week on its own island');
  ok(VENUES.tekong.lowRoof && !VENUES.ubin.lowRoof && !VENUES.kusu.lowRoof && !VENUES.sentosa.lowRoof && ['ubin', 'kusu', 'tekong', 'sentosa'].every((v) => VENUES[v].flight === 1), 'only Tekong has a low roof; the ball flies as at home');
  ok(CHALLENGES.leopardcat.stat !== 'high', 'no high-set challenge under the low roof');
  eq(ISLANDS.map((c) => seasonOf(c.id)), [5, 5, 5, 5]); eq([WIN_BONUS[5], CH_BONUS[5]], [70, 35], 'the island tour pays more than the invitational');
  eq([CHALLENGES.junglefowl.stat, CHALLENGES.junglefowl.n], ['dives', 3], 'week one: three dive saves');
  ok(ISLAND_INVITE.some(([w]) => w === 'wichien') && DIVE_CARD.every(([w]) => w === 'coach') && DIVE_CARD.some(([, t]) => /blue/.test(t)), 'the invitation brings Wichien, then the coach\'s card for the dive');
  ok(DIVE_DRILL.goal === 3 && /lights up blue/.test(HINT.dive) && /lights up blue/.test(DIVE_DRILL.txt), 'the drill and the help bar say the same: Space as the ring lights up blue');
  eq(DIVE, { pre: .14, pad: .05, post: .2, up: .55, react: .2 });
  eq(MATE_OPENS.wichien.club, 'siamese', 'Wichien joins once the Siamese are beaten');
  const pads = UPGRADES.find((u) => u.id === 'pads'); eq([pads.costs, pads.opens], [[60, 100, 150], 'siamese'], 'the diving pads: three levels, opened by the invitational');
  const s5 = (more = {}) => ({ ...freshSave(), beaten: Object.fromEntries([...CLUBS, ...SEASON2, ...CUP, ...ASEAN].map((c) => [c.id, true])), mate: 'tupai', ...more });
  // unlock: the invitational final opens it, the weeks in order; Wichien and the pads with it
  { const g = fresh(4, { ...s5(), beaten: { ...s5().beaten, siamese: false } }); ok(!g.islandsOpen() && !g.chapterOpen(ALL_CLUBS.indexOf(ISLANDS[0])) && !g.mateOpen('wichien'), 'closed until the invitational final is won');
    const c0 = g.P.coins = 500; ok(!g.buyUpgrade('pads') && g.P.pads === 0 && g.P.coins === c0, 'the pads cannot be bought yet');
    const h = fresh(4, s5()); ok(h.islandsOpen() && h.chapterOpen(ALL_CLUBS.indexOf(ISLANDS[0])) && !h.chapterOpen(ALL_CLUBS.indexOf(ISLANDS[1])) && h.mateOpen('wichien'), 'the invitational won: week one opens, week two waits, Wichien joins');
    h.P.coins = 500; h.buyUpgrade('pads'); eq([h.P.pads, h.P.coins], [1, 440], 'then the pads cost 60');
    const k = fresh(4, s5({ beaten: { ...s5().beaten, junglefowl: true, hawksbill: true } })); ok(k.chapterOpen(ALL_CLUBS.indexOf(ISLANDS[2])) && !k.chapterOpen(ALL_CLUBS.indexOf(ISLANDS[3])), 'one week opens the next'); }
  // the save: older saves load without the new fields; the new fields load and reset
  { const old = parseSave(JSON.stringify({ coins: 120, beaten: { siamese: true, junglefowl: true }, stars: { junglefowl: true } }));
    ok(old.beaten.junglefowl && old.stars.junglefowl && old.dive === false && old.diveDrill === false && old.pads === 0, 'an older save loads, the island progress kept, no dive yet, no pads');
    const nw = parseSave(JSON.stringify({ ...s5(), dive: true, diveDrill: true, pads: 2 })); ok(nw.dive && nw.diveDrill && nw.pads === 2, 'the dive, its drill and the pads are saved');
    const bad = parseSave(JSON.stringify({ dive: 'yes', diveDrill: 1, pads: 9 })); ok(bad.dive === false && bad.diveDrill === false && bad.pads <= 3, 'broken fields are ignored or clamped');
    const g = fresh(4, nw); g.reset(); ok(!g.P.dive && !g.P.diveDrill && g.P.pads === 0, 'reset clears them'); }
  // the dive: wait for a blue ring, then press at `at` seconds after it shows (null: no press)
  const ring = (g) => { ok(run(g, 60, () => { drain(g); return g.snapshot().need?.dive; }), 'a blue ring shows when their spike lands out of reach'); return { ...g.snapshot().need, t0: g.clock }; };
  { const g = fresh(1, s5()); g.startMatch(ISLANDS[0], true); ok(g.diveOpen(), 'the dive is open in an island match'); const n = ring(g);
    ok(g.marks().dive && !g.marks().dive.lit, 'the ring waits, dim'); run(g, n.diveAt - g.clock + .02); ok(g.marks().dive?.lit, 'then lights up');
    const st0 = g.G.st.dives; g.press(); ok(g.snapshot().need?.dove || g.G.st.dives === st0 + 1, 'Space on the lit ring dives');
    let pose = false, said = false; run(g, 1.2, () => (pose ||= g.viewNow().actors.some((a) => a.pose === 'dive'), said ||= /^Dive save/.test(g.call), false));
    ok(pose, 'the diver shows the dive pose'); eq(g.G.st.dives, st0 + 1, 'the dive save counts'); ok(g.P.dive && said, 'the save remembers it; the call says so'); }
  { const g = fresh(1, s5()); g.startMatch(ISLANDS[0], true); const n = ring(g); run(g, .02); g.press(); ok(!g.snapshot().need?.diveEarly && !g.snapshot().need?.dove, 'a press as the ring shows is a late block press, ignored');
    run(g, n.diveAt - .03 - g.clock); g.press(); ok(!g.snapshot().need?.diveEarly && !g.marks().dive?.early && !g.snapshot().need?.dove, 'in a match any press before it lights is taken as a block, ignored');
    run(g, n.diveAt + .02 - g.clock); g.press(); run(g, 1.2); eq(g.G.st.dives, 1, 'so Space on the light still dives'); }
  { const g = fresh(1, s5()); g.startMatch(ISLANDS[0], true); const n = ring(g); const t0 = g.G.them; run(g, 2, () => g.G.them > t0); eq(g.G.st.dives, 0, 'no press: no dive');
    ok(g.G.them === t0 + 1 && !g.P.dive, 'and their spike scores, as before'); }
  { const g = fresh(1, s5()); g.startMatch(ISLANDS[0], true); const n = ring(g); run(g, n.Tc - g.clock + .05); ok(g.snapshot().need?.dive || g.G.st.misses, 'falling'); g.press();
    ok(g.G.st.dives === 1 || !g.snapshot().need, 'a dive as it falls still saves (within ' + DIVE.post + ' s)'); }
  { const g = fresh(1, s5({ pads: 3 })); g.startMatch(ISLANDS[0], true); const n = ring(g); const h = fresh(1, s5()); h.startMatch(ISLANDS[0], true); const m = ring(h);
    ok(Math.abs(n.Tc - m.Tc) < 1e-9 && n.diveAt < m.diveAt && n.diveTo === m.diveTo, 'the same spike: full pads light the ring sooner, and it goes out at the same time'); }
  { const g = fresh(1, s5({ beaten: { ...s5().beaten, siamese: false } })); g.startMatch(ASEAN[3], true); ok(!g.diveOpen(), 'not before the invitational is won');
    ok(!run(g, 40, () => { drain(g); return g.snapshot().need?.dive || g.marks().dive; }), 'no blue rings then'); }
  // the ticker teaches it once, at the first ring, until one is made
  { const g = fresh(1, s5()); g.startMatch(ISLANDS[1], true); ring(g); ok(/New: the dive save/.test(g.ticker?.text || ''), 'the ticker teaches the dive');
    const h = fresh(1, s5({ dive: true })); h.startMatch(ISLANDS[1], true); ring(h); ok(!/New: the dive/.test(h.ticker?.text || ''), 'not once a dive has been made'); }
  // a point after a dive gets its own call and replay
  { const { CALL } = await import('../.checks/takraw-data.js');
    const g = fresh(1, s5()); g.startMatch(ISLANDS[0], true); const n = ring(g); run(g, n.diveAt - g.clock + .02); g.press(); run(g, .8); drain(g); g.point(true, 'Kill!', { kind: 'kill' }); const ev = drain(g);
    ok(ev.some((e) => e.type === 'voice' && CALL.dive.includes(e.line)), 'a point won after a dive gets a dive call: ' + ev.filter((e) => e.type === 'voice').map((e) => e.line));
    ok(ev.some((e) => e.type === 'replay' && e.label === 'Dive save, then the point'), 'and its own replay'); }
  // the week-one challenge: three dives; the bonuses
  { const g = fresh(5, s5()); const c0 = g.P.coins; g.startMatch(ISLANDS[0], true); drain(g); g.G.st.dives = 3; eq(g.challengeGot('dives'), 3);
    for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3); const r = drain(g).find((e) => e.type === 'result');
    ok(r && r.won && r.challenge.done && r.challenge.first && r.challenge.bonus === 35 && g.P.stars.junglefowl && g.P.beaten.junglefowl, 'three dives and a win: the star and 35 coins');
    ok(g.P.coins - c0 >= 70 + 35, 'and the 70-coin week bonus'); ok(!g.G.bo3, 'island weeks are single games to 21'); }
  // the dive drill: on its own, after the kuda drill; three dives complete it; the seven drills and their coins untouched
  { const g = fresh(9, s5()); g.startDrills(DRILLS.length + 1); g.drillsReady(DRILLS.length + 1); g.drillStart(); eq(g.G.drill.id, 'dive'); ok(g.diveOpen(), 'the drill opens the dive');
    const c0 = g.P.coins; let n = 0;
    for (let k = 0; k < 6 && g.G.drill.got < 3; k++) { ok(run(g, 8, () => g.snapshot().need?.dive), 'the drill spikes out of reach'); const d = g.snapshot().need; run(g, d.diveAt - g.clock + .03); g.press(); run(g, 3, () => drain(g).some((e) => e.type === 'drillComplete') || (g.snapshot().need?.dive && g.snapshot().need.Tc !== d.Tc)); n++; }
    eq([g.G.drill.got, n], [3, 3], 'three dives, three tries'); g.drillDone(DRILLS.length + 1); const e = drain(g).find((x) => x.type === 'diveDrillDone');
    ok(e && e.first && g.P.diveDrill && !g.P.drills && g.P.coins === c0, 'the dive drill done: saved, no coins, the main drills untouched'); }
  { const g = fresh(9); g.startDrills(DRILLS.length + 1); g.drillsReady(DRILLS.length + 1); g.drillStart(); ok(g.diveOpen(), 'the drill teaches the dive whatever the save');
    run(g, 8, () => g.snapshot().need?.dive); ok(run(g, 3, () => /^Out of reach: press Space as the ring lights up blue/.test(g.call)) && g.G.drill.got === 0, 'no press fails the try, saying why: ' + g.call); }
  { const g = fresh(9); g.startDrills(DRILLS.length + 1); g.drillsReady(DRILLS.length + 1); g.drillStart(); const d = (run(g, 8, () => g.snapshot().need?.dive), g.snapshot().need);
    g.press(); ok(g.snapshot().need?.diveEarly && g.marks().dive?.early && /Too early/.test(g.call), 'in the drill a press as the ring shows is too early, at once');
    run(g, d.diveAt + .02 - g.clock); g.press(); ok(run(g, 3, () => /^Too early: wait for the ring to light up blue/.test(g.call)) && g.G.drill.got === 0, 'no second chance, and the try says why: ' + g.call); }
  { const g = fresh(9); g.startDrills(DRILLS.length + 1); g.drillsReady(DRILLS.length + 1); g.drillStart(); const d = (run(g, 8, () => g.snapshot().need?.dive), g.snapshot().need);
    run(g, d.diveTo + .03 - g.clock); if (g.snapshot().need) g.press(); ok(run(g, 3, () => /^Too late: press Space as soon as the ring lights up blue/.test(g.call)) && g.G.drill.got === 0, 'a press after the light says too late: ' + g.call); }
  // a bot plays each week: every new sprite shows every pose it has, and a teammate dives
  { const { makeBot, PROF } = globalThis.__bot, seen = {};
    const { POSES } = await import('../.checks/takraw-game.js');
    const uses = (c) => POSES.filter((p) => !(c.p.header && ['kick', 'set', 'spike'].includes(p)));
    for (const [i, c] of ISLANDS.entries()) for (let j = 0; j < 3 && (j === 0 || uses(c).some((p) => !seen[c.spr].has(p))); j++) { const t = fresh(60 + i + 10 * j, s5({ shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: i === 3 ? 'wichien' : 'tupai' })); t.beforeStep = makeBot(t, PROF.casual, rng(71 + i + 10 * j), 0, 1, 1); t.startMatch(c, true);
      for (let k = 0; k < 120 * 60 * 12 && t.G.run; k++) { t.step(1 / 120); drain(t); if (k % 6 === 0) for (const a of t.viewNow().actors) if (ISLANDS.some((x) => x.spr === a.spr) || a.pose === 'dive' || a.spr === 'wichien') (seen[a.spr] ||= new Set()).add(a.pose); } }
    // a header club heads every touch, so it never kicks, sets or spikes (those frames are painted all the same)
    for (const c of ISLANDS) eq(POSES.filter((p) => !seen[c.spr].has(p) && !(c.p.header && ['kick', 'set', 'spike'].includes(p))), [], `the ${c.spr} shows every pose it uses in a bot match`);
    ok(['dora', 'enzo', 'squirrel', 'wichien'].some((s) => seen[s]?.has('dive')), 'someone dives in a bot match: ' + Object.keys(seen).filter((s) => seen[s].has('dive'))); }
}
/* season six: the World Cup at Kallang. Opens with the island tour won; four weeks to 21 in two halls; the one new thing
   is the double block (↑ held as Space blocks: the teammate jumps beside Dora, twice as wide, its gold later; never
   against a soft drop), its coach's card and its own drill; the World Cup sides' power spikes are hard to stuff alone;
   Batu joins; grip gloves stuff more; more coins */
{
  const { WORLD, ISLANDS, ASEAN, CUP, SEASON2, STORY, CHALLENGES, VENUE_OF, VENUES, WIN_BONUS, CH_BONUS, seasonOf, WORLD_INVITE, WORLD_WEEKS, DBLOCK_CARD, DBLOCK_DRILL, ALL_CLUBS, HINT, MATE_OPENS, UPGRADES, CALL, RALLY_CALL, VOICE } = await import('../.checks/takraw-data.js');
  const { DBLOCK, BLOCK_EARLY } = await import('../.checks/takraw-game.js');
  eq(WORLD.map((c) => c.id), ['tanuki', 'redpanda', 'waterdeer', 'sunbear'], 'four World Cup weeks: Tokyo, Imphal, Seoul, Yangon');
  eq(WORLD_WEEKS, ['Group week 1', 'Group week 2', 'Group week 3', 'Final']);
  eq(ALL_CLUBS.slice(25, 29).map((c) => c.id), WORLD.map((c) => c.id), 'the World Cup comes after the island tour on the ladder');
  ok(WORLD.every((c) => STORY[c.id]?.intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && CHALLENGES[c.id] && c.twist && c.cap && c.capImg), 'each week has its chapter, captain, twist and challenge');
  const known = new Set([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS].flatMap((c) => Object.keys(c.p)));
  eq([...new Set(WORLD.flatMap((c) => Object.keys(c.p)).filter((k) => !known.has(k)))], ['power'], 'no new club tricks; only the power spike, the reason for the double block');
  ok(WORLD.every((c) => c.p.power < .5) && DBLOCK_CARD.some(([, t]) => /one blocker/.test(t)), 'every World Cup side spikes hard enough that one blocker mostly just touches it, and the card says so');
  eq(WORLD.map((c) => VENUE_OF[c.id]), ['tampines', 'tampines', 'tampines', 'ocbc'], 'the group weeks at Tampines, the final at OCBC Arena');
  ok(['tampines', 'ocbc'].every((v) => VENUES[v].flight === 1 && !VENUES[v].lowRoof && VENUES[v].courtside), 'both halls play like home, the neighbours courtside');
  eq(WORLD.map((c) => seasonOf(c.id)), [6, 6, 6, 6]); eq([WIN_BONUS[6], CH_BONUS[6]], [80, 40], 'the World Cup pays more than the island tour');
  eq([CHALLENGES.tanuki.stat, CHALLENGES.tanuki.n], ['dblocks', 5], 'week one: five double-block stuffs');
  ok(WORLD_INVITE.some(([w]) => w === 'batu') && DBLOCK_CARD.every(([w]) => w === 'coach') && DBLOCK_CARD.some(([, t]) => /hold ↑/i.test(t)), 'the invitation brings Batu, then the coach\'s card for the double block');
  ok(DBLOCK_DRILL.goal === 3 && /hold ↑/.test(HINT.dblock) && /hold ↑/i.test(DBLOCK_DRILL.txt), 'the drill and the help bar say the same: hold ↑ as you press Space');
  eq(DBLOCK, { wide: .8, read: .3, stuff: .5, glove: .08 }); ok(DBLOCK.read < BLOCK_EARLY, 'its gold starts later than the single block\'s');
  eq(MATE_OPENS.batu.club, 'peacock', 'Batu joins once the Peacocks are beaten');
  const gl = UPGRADES.find((u) => u.id === 'gloves'); eq([gl.costs, gl.opens], [[70, 110, 160], 'peacock'], 'the grip gloves: three levels, opened by the island tour');
  ok([...CALL.dblock, ...RALLY_CALL.dblock].every((t) => VOICE[t]), 'Uncle Lim has a clip for every double-block call');
  const s6 = (more = {}) => ({ ...freshSave(), beaten: Object.fromEntries([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS].map((c) => [c.id, true])), mate: 'tupai', sunback: true, kuda: true, dive: true, ...more });   // the earlier moves made, as by then they would be
  // unlock: the island final opens it, the weeks in order; Batu and the gloves with it
  { const g = fresh(4, { ...s6(), beaten: { ...s6().beaten, peacock: false } }); ok(!g.worldOpen() && !g.chapterOpen(ALL_CLUBS.indexOf(WORLD[0])) && !g.mateOpen('batu'), 'closed until the island final is won');
    const c0 = g.P.coins = 500; ok(!g.buyUpgrade('gloves') && g.P.gloves === 0 && g.P.coins === c0, 'the gloves cannot be bought yet');
    const h = fresh(4, s6()); ok(h.worldOpen() && h.chapterOpen(ALL_CLUBS.indexOf(WORLD[0])) && !h.chapterOpen(ALL_CLUBS.indexOf(WORLD[1])) && h.mateOpen('batu'), 'the island tour won: week one opens, week two waits, Batu joins');
    h.P.coins = 500; h.buyUpgrade('gloves'); eq([h.P.gloves, h.P.coins], [1, 430], 'then the gloves cost 70'); }
  // the save
  { const old = parseSave(JSON.stringify({ coins: 120, beaten: { peacock: true, tanuki: true }, stars: { tanuki: true } }));
    ok(old.beaten.tanuki && old.stars.tanuki && old.dblock === false && old.dblockDrill === false && old.gloves === 0, 'an older save loads, the World Cup progress kept, no double block yet, no gloves');
    const nw = parseSave(JSON.stringify({ ...s6(), dblock: true, dblockDrill: true, gloves: 2 })); ok(nw.dblock && nw.dblockDrill && nw.gloves === 2, 'the double block, its drill and the gloves are saved');
    const bad = parseSave(JSON.stringify({ dblock: 'yes', dblockDrill: 1, gloves: 9 })); ok(bad.dblock === false && bad.dblockDrill === false && bad.gloves <= 3, 'broken fields are ignored or clamped');
    const g = fresh(4, nw); g.reset(); ok(!g.P.dblock && !g.P.dblockDrill && g.P.gloves === 0, 'reset clears them'); }
  // a spike (or, with drop, a soft drop) coming, well before the kick; Dora put `off` metres from its lane
  // a good bot plays the rally until one comes, then lets go of the keys
  const lane = (g, drop = false) => { let t = null; if (g.G.mode === 'match') g.beforeStep = globalThis.__bot.makeBot(g, globalThis.__bot.PROF.good, rng(5));
    const got = run(g, 400, () => { drain(g); const s = g.snapshot().threat; if (s && !s.done && !s.jumped && s.drop === drop && s.Ts - g.clock > .45 && !s.fake) t = s; return !!t || !g.G.run; }) && t;
    if (!quiet) ok(got, drop ? 'a soft drop comes' : 'a spike comes'); g.beforeStep = null; g.releaseKeys(); return t; };
  let quiet = false;
  const put = (g, t, off) => { g.A.dora.x = g.A.dora.tx = t.x + off; };
  const dbl = (g, t, at) => { run(g, t.Ts - at - g.clock); g.keyDown('ArrowUp'); g.press(); g.keyUp('ArrowUp'); };
  // the double block: wider, with the teammate in the dblock pose beside Dora
  { const g = fresh(1, s6()); g.startMatch(WORLD[1], true); ok(g.dblockOpen(), 'open in a World Cup match'); const t = lane(g); put(g, t, .7);
    ok(g.blockReach() <= .7 && g.dblockReach() > .7, 'Dora is out of a single block\'s reach but inside the double block\'s');
    g.keyDown('ArrowUp'); ok(g.marks().threat?.wide, 'holding ↑ draws the lane twice as wide'); run(g, t.Ts - DBLOCK.read - .05 - g.clock); ok(!g.marks().threat?.now, 'still red just before its later gold');
    run(g, .1); ok(g.marks().threat?.now, 'then gold'); g.press(); g.keyUp('ArrowUp'); ok(g.snapshot().threat?.dbl, 'Space with ↑ held is the double block');
    let pose = false; const u0 = g.G.them; run(g, .8, () => (pose ||= g.viewNow().actors.some((a) => a.pose === 'dblock'), false));
    ok(pose, 'the teammate jumps in the double-block pose'); ok(g.G.them === u0, 'the spike does not get through'); ok(g.P.dblock, 'the save remembers it'); }
  { let st = 0, tc = 0; for (let s = 1; s <= 12; s++) { const g = fresh(s, s6()); g.startMatch(WORLD[1], true); const t = lane(g); put(g, t, 0); dbl(g, t, .1); const u0 = g.G.us, th = g.G.them; run(g, .8);
      if (g.G.st.dblocks) st++; else if (g.G.them === th) tc++; }
    ok(st >= 3 && tc >= 3 && st + tc === 12, `in reach it stuffs or touches, never lets it through (${st} stuffs, ${tc} touches of 12)`); }
  { let st = 0; for (let s = 1; s <= 12; s++) { const g = fresh(s, s6({ gloves: 3 })); g.startMatch(WORLD[1], true); const t = lane(g); put(g, t, 0); dbl(g, t, .1); run(g, .8); if (g.G.st.dblocks) st++; }
    ok(st >= 7, `full grip gloves stuff more (${st} of 12)`); }
  { const g = fresh(1, s6()); g.startMatch(WORLD[1], true); const t = lane(g); put(g, t, 0); const th = g.G.them; dbl(g, t, .42); run(g, 2, () => g.G.them > th);
    ok(g.G.them === th + 1 && /saw the wall/.test(g.G.log.at(-1)), 'up before its gold: their hitter tips it over the wall'); }
  { let g, t = null; quiet = true; for (let s = 1; s <= 12 && !t; s++) { g = fresh(s, s6()); g.startMatch(WORLD[0], true); t = lane(g, true); } quiet = false; ok(t, 'a soft drop comes'); put(g, t, 0); const th = g.G.them; dbl(g, t, .1); run(g, 2, () => g.G.them > th);
    ok(g.G.them === th + 1 && /Soft drop over the double block/.test(g.G.log.at(-1)), 'a soft drop falls behind a double block'); }
  { const g = fresh(1, s6()); g.startMatch(WORLD[1], true); const t = lane(g); put(g, t, .7); run(g, t.Ts - .1 - g.clock); g.press(); ok(!g.snapshot().threat?.dbl, 'Space alone is the single block, as always'); }
  { const g = fresh(1, { ...s6(), beaten: { ...s6().beaten, peacock: false } }); g.startMatch(ISLANDS[3], true); ok(!g.dblockOpen(), 'not before the island tour is won');
    const t = lane(g); g.keyDown('ArrowUp'); ok(!g.marks().threat?.wide, 'no wide lane then'); run(g, t.Ts - .1 - g.clock); g.press(); g.keyUp('ArrowUp'); ok(!g.snapshot().threat?.dbl, 'and ↑ with Space is the single block'); }
  // the ticker teaches it once, at the first spike, until one is made
  { const first = (g) => { g.beforeStep = globalThis.__bot.makeBot(g, globalThis.__bot.PROF.good, rng(5)); run(g, 400, () => { drain(g); const s = g.snapshot().threat; return s && !s.drop; }); return g.ticker?.text || ''; };
    const g = fresh(1, s6()); g.startMatch(WORLD[1], true); ok(/New: the double block/.test(first(g)) && g.G.dblockTold, 'the ticker teaches the double block at the first spike');
    const h = fresh(1, s6({ dblock: true })); h.startMatch(WORLD[1], true); ok(!/New: the double block/.test(first(h)), 'not once one has been made'); }
  // Batu's night eyes: fakes and drifting lanes move sooner with him on court
  { const g = fresh(1, s6({ mate: 'batu' })); g.startMatch(WORLD[0], true); eq(g.G.mateNow.id, 'batu'); ok(Math.abs(g.nightEyes() - .1) < 1e-9, 'a tenth of a second sooner');
    const h = fresh(1, s6({ mate: 'batu', train: { batu: 2 } })); h.startMatch(WORLD[0], true); ok(Math.abs(h.nightEyes() - .14) < 1e-9, 'and more with training');
    const k = fresh(1, s6()); k.startMatch(WORLD[0], true); eq(k.nightEyes(), 0, 'nobody else has them'); }
  // Wichien's Thai eye says on court when it beats a blocker who would have read the spike; nobody else's does
  { const { makeBot, PROF } = await import('./takraw-bot.mjs');
    const match = (mate) => { const g = fresh(2, s6({ mate })); g.beforeStep = makeBot(g, PROF.casual, rng(11)); g.startMatch(CLUBS[2], false); let said = false, res = null;
      for (let i = 0; i < 120 * 60 * 20 && !res; i++) { g.step(1 / 120); if (/read their block!/.test(g.ticker?.text || '')) said = true; for (const e of drain(g)) if (e.type === 'result') res = e; }
      return { n: g.eyeReads, said, res }; };
    const w = match('wichien'), t = match('tupai');
    ok(w.res && w.n > 0 && w.said, `with Wichien on court Uncle Lim's ticker says "Wichien read their block!" (${w.n} times)`); ok(t.res && t.n === 0 && !t.said, 'never with anyone else'); }
  ok(MATES.every((m) => m.best && m.best.length > 10), 'every teammate card says when to pick them');
  ok(CALL.dive.every((t) => /point/.test(t) && !/win it/.test(t)) && new Set(CALL.dive).size === CALL.dive.length, 'the dive calls are about the point, never "win it", which sounds like the match');
  // the week-one challenge and the bonuses
  { const g = fresh(5, s6()); const c0 = g.P.coins; g.startMatch(WORLD[0], true); drain(g); g.G.st.dblocks = 5; eq(g.challengeGot('dblocks'), 5);
    for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3); const r = drain(g).find((e) => e.type === 'result');
    ok(r && r.won && r.challenge.done && r.challenge.first && r.challenge.bonus === 40 && g.P.stars.tanuki && g.P.beaten.tanuki, 'five double blocks and a win: the star and 40 coins');
    ok(g.P.coins - c0 >= 80 + 40, 'and the 80-coin week bonus'); ok(!g.G.bo3, 'World Cup weeks are single games to 21'); }
  // a double-block stuff is a stuff block too, with its own call and replay
  { let ev = null; for (let s = 1; s <= 12 && !ev; s++) { const g = fresh(s, s6()); g.startMatch(WORLD[1], true); const t = lane(g); put(g, t, 0); dbl(g, t, .1); run(g, .8); const e = drain(g); if (g.G.st.dblocks) { ev = e; ok(g.G.st.stuffs === 1, 'it counts as a stuff block'); } }
    ok(ev && ev.some((e) => e.type === 'voice' && CALL.dblock.includes(e.line)), 'a double-block point gets its own call'); ok(ev.some((e) => e.type === 'replay' && e.label === 'Double block'), 'and its own replay'); }
  // the drill: on its own, after the dive drill; three double blocks complete it; a single block does not count
  { const g = fresh(9, s6()); g.startDrills(DRILLS.length + 2); g.drillsReady(DRILLS.length + 2); g.drillStart(); eq(g.G.drill.id, 'dblock'); ok(g.dblockOpen(), 'the drill opens the double block');
    const c0 = g.P.coins; let n = 0;
    for (let k = 0; k < 6 && g.G.drill.got < 3; k++) { const t = lane(g); put(g, t, .6); dbl(g, t, .1); run(g, 3, () => !g.snapshot().threat); n++; }
    eq([g.G.drill.got, n], [3, 3], 'three double blocks, three tries'); g.drillDone(DRILLS.length + 2); const e = drain(g).find((x) => x.type === 'dblockDrillDone');
    ok(e && e.first && g.P.dblockDrill && !g.P.drills && g.P.coins === c0, 'the drill done: saved, no coins, the main drills untouched'); }
  { const g = fresh(9); g.startDrills(DRILLS.length + 2); g.drillsReady(DRILLS.length + 2); g.drillStart(); ok(g.dblockOpen(), 'the drill teaches it whatever the save');
    const t = lane(g); put(g, t, 0); run(g, t.Ts - .1 - g.clock); g.press(); ok(run(g, 3, () => /^A single block/.test(g.call)) && g.G.drill.got === 0, 'a single block fails the try, saying why: ' + g.call); }
  { const g = fresh(9); g.startDrills(DRILLS.length + 2); g.drillsReady(DRILLS.length + 2); g.drillStart(); const t = lane(g); put(g, t, 0); dbl(g, t, .42);
    ok(run(g, 3, () => /^Too early/.test(g.call)) && g.G.drill.got === 0, 'too early says so: ' + g.call); }
  // a bot plays each week: every new sprite shows every pose it has, and the teammate double-blocks
  { const { makeBot, PROF } = globalThis.__bot, seen = {};
    const { POSES } = await import('../.checks/takraw-game.js');
    for (const [i, c] of WORLD.entries()) for (let j = 0; j < 3 && (j === 0 || POSES.some((p) => !seen[c.spr].has(p))); j++) { const t = fresh(80 + i + 10 * j, s6({ shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: i % 2 ? 'batu' : 'wichien' })); t.beforeStep = makeBot(t, PROF.casual, rng(91 + i + 10 * j), 0, 1, 1, 1); t.startMatch(c, true);
      for (let k = 0; k < 120 * 60 * 12 && t.G.run; k++) { t.step(1 / 120); drain(t); if (k % 6 === 0) for (const a of t.viewNow().actors) if (WORLD.some((x) => x.spr === a.spr) || a.spr === 'batu' || a.spr === 'wichien') (seen[a.spr] ||= new Set()).add(a.pose); } }
    for (const c of WORLD) eq(POSES.filter((p) => !seen[c.spr].has(p)), [], `the ${c.spr} shows every pose in a bot match`);
    ok(seen.batu?.has('dblock') && seen.wichien?.has('dblock'), 'Batu and Wichien double-block in bot matches'); }
}
/* season seven: the King's Cup, Thailand. Opens with the World Cup won; three weeks in the Bangkok hall and the final in
   Chiang Mai, to 21; the one new thing is the timeout (T or the button, once a match: for a few rallies the perfect
   spots grow and their blockers read us afresh), taught by a coach's card and on the ticker in the first match; Haneul
   joins; the coach's clipboard makes the timeout last longer; more coins */
{
  const { KINGS, WORLD, ISLANDS, ASEAN, CUP, SEASON2, STORY, CHALLENGES, VENUE_OF, VENUES, WIN_BONUS, CH_BONUS, seasonOf, KINGS_INVITE, KINGS_WEEKS, TIMEOUT_CARD, TIMEOUT_TALK, WON_SG, ALL_CLUBS, HINT, MATE_OPENS, UPGRADES, CALL, RALLY_CALL, VOICE } = await import('../.checks/takraw-data.js');
  const { TIMEOUT } = await import('../.checks/takraw-game.js');
  eq(KINGS.map((c) => c.id), ['hedgehog', 'snowleopard', 'persian', 'elephant'], 'four King’s Cup weeks: Bremen, Kathmandu, Tehran, Chiang Mai');
  eq(KINGS_WEEKS, ['Week 1', 'Week 2', 'Week 3', 'Final']);
  eq(ALL_CLUBS.slice(29, 33).map((c) => c.id), KINGS.map((c) => c.id), 'the King’s Cup comes after the World Cup on the ladder');
  ok(KINGS.every((c) => STORY[c.id]?.intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && CHALLENGES[c.id] && c.twist && c.cap && c.capImg), 'each week has its chapter, captain, twist and challenge');
  const known = new Set([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD].flatMap((c) => Object.keys(c.p)));
  eq([...new Set(KINGS.flatMap((c) => Object.keys(c.p)).filter((k) => !known.has(k)))], [], 'no new club tricks: the timeout is the one new thing');
  eq(KINGS.map((c) => VENUE_OF[c.id]), ['bangkok', 'bangkok', 'bangkok', 'chiangmai'], 'three weeks in the Bangkok hall, the final in Chiang Mai');
  ok(VENUES.chiangmai.flight === 1 && !VENUES.chiangmai.lowRoof && VENUES.chiangmai.courtside, 'the Chiang Mai arena plays like home, the neighbours courtside');
  eq(KINGS.map((c) => seasonOf(c.id)), [7, 7, 7, 7]); eq([WIN_BONUS[7], CH_BONUS[7]], [90, 45], 'the King’s Cup pays more than the World Cup');
  ok(KINGS_INVITE.some(([w]) => w === 'haneul') && TIMEOUT_CARD.every(([w]) => w === 'coach') && TIMEOUT_CARD.some(([, t]) => /press T/i.test(t)), 'the invitation brings Haneul, then the coach\'s card for the timeout');
  ok(/press T/.test(HINT.timeout) && TIMEOUT_TALK.length >= 2, 'the help bar says press T');
  eq(TIMEOUT, { rallies: 3, clip: 1, perf: 1.3, read: .6 });
  eq(MATE_OPENS.haneul.club, 'sunbear', 'Haneul joins once the Sun Bears are beaten');
  const cb = UPGRADES.find((u) => u.id === 'clipboard'); eq([cb.costs, cb.opens], [[90, 140, 200], 'sunbear'], 'the clipboard: three levels, opened by the World Cup');
  ok([...CALL.timeout, ...RALLY_CALL.timeout, WON_SG].every((t) => VOICE[t]), 'Uncle Lim has a clip for every timeout call and the Singapore match win');
  // each week's coaching names the thing its challenge asks for
  ok(/long rall/i.test(STORY.hedgehog.intro.map(([, t]) => t).join(' ')) && /stuff/i.test(STORY.snowleopard.intro.map(([, t]) => t).join(' ')) && /perfect/i.test(STORY.persian.intro.map(([, t]) => t).join(' ')), 'the coaching matches the challenge');
  const s7 = (more = {}) => ({ ...freshSave(), beaten: Object.fromEntries([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD].map((c) => [c.id, true])), mate: 'tupai', sunback: true, kuda: true, dive: true, dblock: true, ...more });
  // unlock: the World Cup final opens it, the weeks in order; Haneul and the clipboard with it
  { const g = fresh(4, { ...s7(), beaten: { ...s7().beaten, sunbear: false } }); ok(!g.kingsOpen() && !g.chapterOpen(ALL_CLUBS.indexOf(KINGS[0])) && !g.mateOpen('haneul'), 'closed until the World Cup final is won');
    const c0 = g.P.coins = 500; ok(!g.buyUpgrade('clipboard') && g.P.clipboard === 0 && g.P.coins === c0, 'the clipboard cannot be bought yet');
    g.startMatch(WORLD[3], true); ok(!g.timeoutOpen() && !g.timeout() && !g.G.toUsed, 'no timeout before the World Cup is won');
    g.keyDown('KeyT'); ok(!g.G.toUsed && g.G.toLeft === 0, 'and T does nothing');
    const h = fresh(4, s7()); ok(h.kingsOpen() && h.chapterOpen(ALL_CLUBS.indexOf(KINGS[0])) && !h.chapterOpen(ALL_CLUBS.indexOf(KINGS[1])) && h.mateOpen('haneul'), 'the World Cup won: week one opens, week two waits, Haneul joins');
    h.P.coins = 500; h.buyUpgrade('clipboard'); eq([h.P.clipboard, h.P.coins], [1, 410], 'then the clipboard costs 90'); }
  // the save
  { const old = parseSave(JSON.stringify({ coins: 120, beaten: { sunbear: true, hedgehog: true }, stars: { hedgehog: true } }));
    ok(old.beaten.hedgehog && old.stars.hedgehog && old.timeout === false && old.kingsTold === false && old.clipboard === 0, 'an older save loads, the King’s Cup progress kept, no timeout yet, no clipboard');
    const nw = parseSave(JSON.stringify({ ...s7(), timeout: true, kingsTold: true, clipboard: 2 })); ok(nw.timeout && nw.kingsTold && nw.clipboard === 2, 'the timeout, the invitation shown and the clipboard are saved');
    const bad = parseSave(JSON.stringify({ timeout: 'yes', kingsTold: 1, clipboard: 9 })); ok(bad.timeout === false && bad.kingsTold === false && bad.clipboard <= 3, 'broken fields are ignored or clamped');
    const g = fresh(4, nw); g.markKings(); g.reset(); ok(!g.P.timeout && !g.P.kingsTold && g.P.clipboard === 0, 'reset clears them');
    const k = fresh(4, s7()); ok(!k.P.kingsTold); k.markKings(); ok(k.P.kingsTold && drain(k).some((e) => e.type === 'save'), 'the invitation, once shown, is saved'); }
  // the timeout: once a match; bigger perfect spots and the blockers' reads reset for three rallies; T or the button
  { const g = fresh(2, s7()); g.startMatch(KINGS[0], true); drain(g); ok(g.timeoutOpen(), 'open in a King’s Cup match');
    const r0 = g.perfR('kick'); g.G.spikes = { normal: 5, sunback: 3 }; const l0 = g.learn('sunback');
    g.keyDown('KeyT'); g.keyUp('KeyT'); const e = drain(g);
    ok(g.G.toUsed && g.G.toLeft === 3 && g.P.timeout, 'T calls it: three rallies, and the save remembers');
    ok(Math.abs(g.perfR('kick') / r0 - 1.3) < 1e-9, 'every perfect spot is 30% bigger'); ok(g.G.spikes.normal === 0 && g.G.spikes.sunback === 0 && g.learn('sunback') < l0, 'what they learnt about our spikes starts over');
    ok(e.some((x) => x.type === 'voice' && RALLY_CALL.timeout.includes(x.line)) && /^Timeout/.test(g.ticker.head), 'Uncle Lim calls it and the coach talks on the ticker');
    ok(!g.timeout() && g.G.toLeft === 3, 'once a match: a second call does nothing');
    g.point(true, 'x'); eq(g.G.toLeft, 2); ok(drain(g).some((x) => x.type === 'voice' && CALL.timeout.includes(x.line)), 'the first point it wins gets its own call');
    g.point(false, 'x'); g.point(true, 'x'); eq(g.G.toLeft, 0, 'three points later it is over'); ok(Math.abs(g.perfR('kick') - r0) < 1e-9, 'and the spots are back to normal');
    let seen = 0; run(g, 8, () => { if (/timeout is over/i.test(g.ticker?.text || '')) seen++; return false; }); ok(seen >= 120, `the ticker says so, until the next point at least (${seen / 120} s)`);
    g.startMatch(KINGS[1], true); ok(!g.G.toUsed && g.G.toLeft === 0 && g.timeout(), 'a new match, a new timeout'); }
  { const g = fresh(2, s7({ clipboard: 2 })); g.startMatch(KINGS[0], true); g.timeout(); eq(g.G.toLeft, 5, 'the clipboard at level 2: two rallies more'); }
  { const g = fresh(2, s7()); g.startMatch(WORLD[0], false); ok(g.timeoutOpen() && g.timeout(), 'it works in Quick match too, once the World Cup is won'); }
  { const g = fresh(2, s7()); g.startDrills(0); ok(!g.timeoutOpen() && !g.timeout(), 'not in the drills'); }
  { const g = fresh(2, s7()); g.startMatch(KINGS[0], true); g.setPaused(true); ok(!g.timeout(), 'not while paused'); }
  // the ticker teaches it once we fall two behind, until it is first called
  { const g = fresh(2, s7()); g.startMatch(KINGS[0], true); g.point(false, 'x'); g.point(false, 'x'); run(g, 4); ok(/New: the timeout/.test(g.ticker?.text || '') && g.G.toTold, 'two behind: the ticker teaches the timeout');
    const h = fresh(2, s7({ timeout: true })); h.startMatch(KINGS[0], true); h.point(false, 'x'); h.point(false, 'x'); run(h, 4); ok(!/New: the timeout/.test(h.ticker?.text || ''), 'not once it has been called'); }
  // the match win: at the World Cup and the King's Cup they play for Singapore
  { const g = fresh(5, s7()); g.startMatch(KINGS[0], true); drain(g); for (let i = 0; i < 21; i++) g.point(true, 'x'); ok(drain(g).some((e) => e.type === 'voice' && e.line === WON_SG), 'a King’s Cup win is for Singapore');
    const h = fresh(5, s7()); h.startMatch(KINGS[0], false); drain(h); for (let i = 0; i < 21; i++) h.point(true, 'x'); ok(drain(h).some((e) => e.type === 'voice' && e.line === 'Game, set and match to Toa Payoh!'), 'a Quick match is still for Toa Payoh'); }
  // Haneul counts the steps: the player we control runs faster with him on court
  { const g = fresh(1, s7({ mate: 'haneul' })); g.startMatch(KINGS[0], true); const k = fresh(1, s7()); k.startMatch(KINGS[0], true);
    ok(Math.abs(g.speedOf(g.A.dora) / k.speedOf(k.A.dora) - 1.06) < 1e-9, '6% faster');
    const h = fresh(1, s7({ mate: 'haneul', train: { haneul: 2 } })); h.startMatch(KINGS[0], true); ok(Math.abs(h.speedOf(h.A.dora) / k.speedOf(k.A.dora) - 1.1) < 1e-9, 'and more with training'); }
  // the week-one challenge and the bonuses
  { const g = fresh(5, s7()); const c0 = g.P.coins; g.startMatch(KINGS[0], true); drain(g); g.G.st.longest = 16; eq(g.challengeGot('longest'), 16);
    for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3); const r = drain(g).find((e) => e.type === 'result');
    ok(r && r.won && r.challenge.done && r.challenge.first && r.challenge.bonus === 45 && g.P.stars.hedgehog && g.P.beaten.hedgehog, 'a 16-touch rally and a win: the star and 45 coins');
    ok(g.P.coins - c0 >= 90 + 45, 'and the 90-coin week bonus'); ok(!g.G.bo3, 'King’s Cup weeks are single games to 21'); }
  // a bot plays each week: every new sprite shows every pose it has, and Haneul dives, double-blocks and serves the kuda
  { const { makeBot, PROF } = globalThis.__bot, seen = {};
    const { POSES } = await import('../.checks/takraw-game.js');
    const uses = (c) => POSES.filter((p) => !(c.p.header && ['kick', 'set', 'spike'].includes(p)));   // a header club heads every touch
    for (const [i, c] of KINGS.entries()) for (let j = 0; j < 3 && (j === 0 || uses(c).some((p) => !seen[c.spr].has(p))); j++) { const t = fresh(70 + i + 10 * j, s7({ shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'haneul' })); t.beforeStep = makeBot(t, PROF.casual, rng(71 + i + 10 * j), 0, 1, 1, 1, false, 1); t.startMatch(c, true);
      for (let k = 0; k < 120 * 60 * 12 && t.G.run; k++) { t.step(1 / 120); drain(t); if (k % 6 === 0) for (const a of t.viewNow().actors) if (KINGS.some((x) => x.spr === a.spr) || a.spr === 'haneul') (seen[a.spr] ||= new Set()).add(a.pose); } }
    for (const c of KINGS) eq(uses(c).filter((p) => !seen[c.spr].has(p)), [], `the ${c.spr} shows every pose it uses in a bot match`);
    ok(['kuda', 'dblock'].every((p) => seen.haneul?.has(p)), 'Haneul serves the kuda and double-blocks in bot matches: ' + [...(seen.haneul || [])].join(' ')); }
}
/* season eight: the SEA Games, Singapore. Opens with the King's Cup won; three group weeks at Singapore Expo and the
   final in the National Stadium, to 21; the one new thing is the feint (their greedy blockers commit to the lane our spike
   is shaped for, and a late ← or → switches it past them), taught by a coach's card, a drill and the ticker; Henning
   joins; the Oakleys open the feint window sooner; more coins */
{
  const { SEA, KINGS, WORLD, ISLANDS, ASEAN, CUP, SEASON2, STORY, CHALLENGES, VENUE_OF, VENUES, WIN_BONUS, CH_BONUS, seasonOf, SEA_INVITE, SEA_WEEKS, FEINT_CARD, FEINT_DRILL, ALL_CLUBS, HINT, MATE_OPENS, UPGRADES, CALL, RALLY_CALL, VOICE } = await import('../.checks/takraw-data.js');
  const { FEINT, EXTRA_POSES } = await import('../.checks/takraw-game.js');
  eq(SEA.map((c) => c.id), ['saola', 'komodo', 'douc', 'gaur'], 'four SEA Games weeks: Hanoi, Jakarta, Vientiane, Kelantan');
  eq(SEA.map((c) => c.cap), ['Minh', 'Bima', 'Khamla', 'Awang']); eq(SEA_WEEKS, ['Group week 1', 'Group week 2', 'Group week 3', 'Final']);
  eq(ALL_CLUBS.slice(33, 37).map((c) => c.id), SEA.map((c) => c.id), 'the SEA Games come after the King’s Cup on the ladder');
  ok(SEA.every((c) => STORY[c.id]?.intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && CHALLENGES[c.id] && c.twist && c.cap && c.capImg), 'each week has its chapter, captain, twist and challenge');
  const known = new Set([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS].flatMap((c) => Object.keys(c.p)));
  eq([...new Set(SEA.flatMap((c) => Object.keys(c.p)).filter((k) => !known.has(k)))], ['commit'], 'one new club trick, the early blockers the feint beats');
  ok(SEA.every((c) => c.p.commit) && ![...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS].some((c) => c.p.commit), 'only the SEA Games sides commit early');
  eq(SEA.map((c) => VENUE_OF[c.id]), ['expo', 'expo', 'expo', 'national'], 'three weeks at Singapore Expo, the final in the National Stadium');
  ok(['expo', 'national'].every((v) => VENUES[v].flight === 1 && !VENUES[v].lowRoof && VENUES[v].courtside), 'both play like home, the neighbours courtside');
  eq(SEA.map((c) => seasonOf(c.id)), [8, 8, 8, 8]); eq([WIN_BONUS[8], CH_BONUS[8]], [100, 50], 'the SEA Games pay more than the King’s Cup');
  ok(SEA_INVITE.some(([w]) => w === 'henning') && FEINT_CARD.every(([w]) => w === 'coach') && FEINT_CARD.some(([, t]) => /other arrow/.test(t)), 'the call-up brings Henning, then the coach’s card for the feint');
  ok(/other arrow/.test(HINT.feint) && /Space/.test(HINT.feint) && FEINT_DRILL.goal === 3 && /other arrow/.test(FEINT_DRILL.txt), 'the drill and the help bar say the same: Space, then the other arrow');
  ok(/feint/i.test(CHALLENGES.saola.txt) && CHALLENGES.saola.stat === 'feints', 'week one’s challenge is the feint');
  eq(FEINT, { lead: .5, glass: .08, close: .04, slow: 1.15, dig: .25 });
  eq(MATE_OPENS.henning.club, 'elephant', 'Henning joins once the Elephants are beaten');
  const oak = UPGRADES.find((u) => u.id === 'oakley'); eq([oak.costs, oak.opens], [[100, 150, 210], 'elephant'], 'the Oakleys: three levels, opened by the King’s Cup');
  ok(['dora', 'enzo', ...MATES.map((m) => m.spr)].every((x) => EXTRA_POSES[x]?.includes('feint')) && ['kuda', 'dive', 'dblock', 'feint'].every((x) => EXTRA_POSES.henning.includes(x)), 'everyone who spikes has a feint pose; Henning has the late poses too');
  ok([...CALL.feint, ...RALLY_CALL.feint].every((t) => VOICE[t]), 'Uncle Lim has a clip for every feint call');
  ok(/rall/i.test(STORY.komodo.intro.map(([, t]) => t).join(' ')) && /double block/i.test(STORY.douc.intro.map(([, t]) => t).join(' ') + STORY.douc.lose.map(([, t]) => t).join(' ')) && /feint/i.test(STORY.saola.intro.map(([, t]) => t).join(' ')), 'the coaching matches the challenge');
  const s8 = (more = {}) => ({ ...freshSave(), beaten: Object.fromEntries([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS].map((c) => [c.id, true])), mate: 'tupai', sunback: true, kuda: true, dive: true, dblock: true, timeout: true, ...more });
  // unlock: the King's Cup final opens it, the weeks in order; Henning and the Oakleys with it
  { const g = fresh(4, { ...s8(), beaten: { ...s8().beaten, elephant: false } }); ok(!g.seaOpen() && !g.chapterOpen(ALL_CLUBS.indexOf(SEA[0])) && !g.mateOpen('henning'), 'closed until the King’s Cup final is won');
    const c0 = g.P.coins = 500; ok(!g.buyUpgrade('oakley') && g.P.oakley === 0 && g.P.coins === c0, 'the Oakleys cannot be bought yet');
    g.startMatch(KINGS[3], true); ok(!g.feintOpen(), 'no feint before the King’s Cup is won');
    const h = fresh(4, s8()); ok(h.seaOpen() && h.chapterOpen(ALL_CLUBS.indexOf(SEA[0])) && !h.chapterOpen(ALL_CLUBS.indexOf(SEA[1])) && h.mateOpen('henning'), 'the King’s Cup won: week one opens, week two waits, Henning joins');
    h.P.coins = 500; h.buyUpgrade('oakley'); eq([h.P.oakley, h.P.coins], [1, 400], 'then the Oakleys cost 100');
    ok(Math.abs(h.feintLead() - (FEINT.lead + FEINT.glass)) < 1e-9 && Math.abs(fresh(4, s8()).feintLead() - FEINT.lead) < 1e-9, 'each level opens the window 0.08 s sooner, +0 at level 0'); }
  // the save
  { const old = parseSave(JSON.stringify({ coins: 120, beaten: { elephant: true, saola: true }, stars: { saola: true } }));
    ok(old.beaten.saola && old.stars.saola && old.feint === false && old.feintDrill === false && old.seaTold === false && old.oakley === 0, 'an older save loads, the SEA Games progress kept, no feint yet, no Oakleys');
    const nw = parseSave(JSON.stringify({ ...s8(), feint: true, feintDrill: true, seaTold: true, oakley: 2 })); ok(nw.feint && nw.feintDrill && nw.seaTold && nw.oakley === 2, 'the feint, its drill, the call-up shown and the Oakleys are saved');
    const bad = parseSave(JSON.stringify({ feint: 'yes', feintDrill: 1, seaTold: 'no', oakley: 9 })); ok(bad.feint === false && bad.feintDrill === false && bad.seaTold === false && bad.oakley <= 3, 'broken fields are ignored or clamped');
    const g = fresh(4, nw); g.reset(); ok(!g.P.feint && !g.P.feintDrill && !g.P.seaTold && g.P.oakley === 0, 'reset clears them');
    const k = fresh(4, s8()); ok(!k.P.seaTold); k.markSea(); ok(k.P.seaTold && drain(k).some((e) => e.type === 'save'), 'the call-up, once shown, is saved'); }
  // the feint drill: Enzo sets to Dora; Space calls the spike, their blocker commits, and the other arrow switches it
  const toSpike = (g) => { ok(run(g, 5, () => { const n = g.snapshot().need; return n && n.kind === 'spike' && g.clock >= n.showAt; }), 'the feint drill sets');
    const n = g.snapshot().need; g.A.dora.x = g.A.dora.tx = n.x; g.A.dora.z = g.A.dora.tz = n.z; run(g, 1 / 60); return n; };
  const drill = (seed, save = s8()) => { const g = fresh(seed, save); g.startDrills(DRILLS.length + 3); g.drillsReady(DRILLS.length + 3); g.drillStart(); return g; };
  { const g = drill(21); eq(g.G.drill.id, 'feint'); const n = toSpike(g); g.press();
    ok(run(g, 2, () => g.snapshot().need?.cmt), 'Space, and their blocker commits to the lane we shaped'); const c = g.snapshot().need.cmt;
    ok(g.A[c.k].h > 0 || run(g, .2, () => g.A[c.k].h > 0), 'and jumps there'); ok(g.marks().feint?.open, 'the cue shows the window open');
    const dir = c.ax <= 0 ? 1 : -1; g.keyDown(dir < 0 ? 'ArrowLeft' : 'ArrowRight'); g.keyUp(dir < 0 ? 'ArrowLeft' : 'ArrowRight');
    eq(g.snapshot().need.feint, dir, 'the other arrow switches the lane'); ok(run(g, 1, () => g.viewNow().actors.find((x) => x.k === 'dora')?.pose === 'feint'), 'Dora kicks it in the feint pose');
    ok(run(g, 3, () => g.G.drill.got === 1), 'and the drill counts it'); ok(!g.P.feint, 'a drill feint is not a match feint'); }
  { const g = drill(22); toSpike(g); g.press(); g.keyDown('ArrowRight'); g.keyUp('ArrowRight'); ok(g.snapshot().need?.feintEarly && !g.snapshot().need.cmt, 'an arrow before he commits is only aim');
    ok(run(g, 3, () => /Too early/.test(g.call) || g.G.drill.got > 0) && g.G.drill.got === 0, 'and the drill says too early: ' + g.call); }
  { const g = drill(23); toSpike(g); g.press(); run(g, 2, () => g.snapshot().need?.cmt); const c = g.snapshot().need.cmt;
    run(g, 2, () => g.clock > g.snapshot().need.Tc - FEINT.close + 1e-6 || !g.snapshot().need); const dir = c.ax <= 0 ? 1 : -1;
    if (g.snapshot().need) { g.keyDown(dir < 0 ? 'ArrowLeft' : 'ArrowRight'); g.keyUp(dir < 0 ? 'ArrowLeft' : 'ArrowRight'); ok(g.snapshot().need.feint == null && g.snapshot().need.feintLate, 'too late: a normal spike'); }
    ok(run(g, 3, () => /Too late/.test(g.call) || g.G.drill.got > 0) && g.G.drill.got === 0, 'and the drill says too late: ' + g.call); }
  { const g = drill(24); const c = g.snapshot(); toSpike(g); g.press(); run(g, 2, () => g.snapshot().need?.cmt); const n = g.snapshot().need;
    g.keyDown('ArrowDown'); g.keyDown(n.cmt.ax <= 0 ? 'ArrowRight' : 'ArrowLeft'); ok(g.snapshot().need.feint == null, 'not with ↓ held: that is the soft drop'); g.releaseKeys(); }
  { const g = drill(25); for (let i = 0; i < 3; i++) { toSpike(g); g.press(); run(g, 2, () => g.snapshot().need?.cmt); const d = g.snapshot().need.cmt.ax <= 0 ? 'ArrowRight' : 'ArrowLeft'; g.keyDown(d); g.keyUp(d); run(g, 3, () => g.G.drill.got > i); }
    eq(g.G.drill.got, 3, 'three feints'); ok(drain(g).some((e) => e.type === 'drillComplete'), 'pass the drill'); g.drillDone(DRILLS.length + 3); const e = drain(g).find((x) => x.type === 'feintDrillDone');
    ok(e && e.first && g.P.feintDrill, 'and the save remembers'); }
  // only the SEA Games sides commit: an old club never does, even with the feint open and the arrows pressed
  { const { makeBot, PROF } = globalThis.__bot; const g = fresh(31, s8()); g.beforeStep = makeBot(g, PROF.casual, rng(31), 0, 1, 1, 1, false, 1, 1); g.startMatch(KINGS[3], true);
    let cm = 0; for (let k = 0; k < 120 * 90 && g.G.run; k++) { g.step(1 / 120); drain(g); if (g.snapshot().need?.cmt) cm++; } ok(cm === 0 && g.G.st.feints === 0, 'the Elephants never commit early, so there is nothing to feint');
    ok(g.feintOpen(), 'though the feint is open'); }
  // a match: the bot feints; the first match teaches it on the ticker; Uncle Lim calls it; the point gets its replay
  { const { makeBot, PROF } = globalThis.__bot; const g = fresh(32, s8()); g.beforeStep = makeBot(g, PROF.good, rng(32), 0, 1, 1, 1, false, 1, 1); g.startMatch(SEA[0], true);
    let taught = false, called = false, replay = false; for (let k = 0; k < 120 * 60 * 12 && g.G.run; k++) { g.step(1 / 120); if (/New: the feint/.test(g.ticker?.text || '')) taught = true;
      for (const e of drain(g)) { if (e.type === 'voice' && [...CALL.feint, ...RALLY_CALL.feint].includes(e.line)) called = true; } if (g.G.log.some((l) => /^\+ Feint/.test(l)) && g.replayOf?.('Feint')) replay = true; }
    ok(g.G.st.feints > 0 && g.P.feint, `the bot feints in a SEA Games match (${g.G.st.feints}), and the save remembers`); ok(taught, 'the ticker teaches the feint in the first match'); ok(called, 'Uncle Lim calls it');
    ok(g.G.log.some((l) => /^\+ Feint! The blocker went up the wrong lane/.test(l)), 'a feint that lands is its own kind of point'); }
  // Henning's notebook: their spikes aim at our gaps less often, more with training; anyone else ×1
  { const g = fresh(1, s8({ mate: 'henning' })); g.startMatch(SEA[0], true); const k = fresh(1, s8()); k.startMatch(SEA[0], true);
    ok(Math.abs(g.notebook() - .75) < 1e-9 && k.notebook() === 1, 'a quarter less often with Henning, unchanged without him');
    const h = fresh(1, s8({ mate: 'henning', train: { henning: 7 } })); h.startMatch(SEA[0], true); ok(Math.abs(h.notebook() - (.75 - 7 * .03)) < 1e-9, 'and less again at training 7'); }
  // the week-one challenge and the bonuses
  { const g = fresh(5, s8()); const c0 = g.P.coins; g.startMatch(SEA[0], true); drain(g); g.G.st.feints = 4; eq(g.challengeGot('feints'), 4);
    for (let i = 0; i < 21; i++) g.point(true, 'x'); run(g, 3); const r = drain(g).find((e) => e.type === 'result');
    ok(r && r.won && r.challenge.done && r.challenge.first && r.challenge.bonus === 50 && g.P.stars.saola && g.P.beaten.saola, 'four feints and a win: the star and 50 coins');
    ok(g.P.coins - c0 >= 100 + 50, 'and the 100-coin week bonus'); ok(!g.G.bo3, 'SEA Games weeks are single games to 21'); }
  // a bot plays each week: every new sprite shows every pose it has, and Henning serves the kuda, double-blocks and feints
  { const { makeBot, PROF } = globalThis.__bot, seen = {};
    const { POSES } = await import('../.checks/takraw-game.js');
    const uses = (c) => POSES.filter((p) => !(c.p.header && ['kick', 'set', 'spike'].includes(p)));
    for (const [i, c] of SEA.entries()) for (let j = 0; j < 3 && (j === 0 || uses(c).some((p) => !seen[c.spr].has(p))); j++) { const t = fresh(80 + i + 10 * j, s8({ shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: 'henning' })); t.beforeStep = makeBot(t, PROF.casual, rng(81 + i + 10 * j), 0, 1, 1, 1, false, 1, .7); t.startMatch(c, true);
      for (let k = 0; k < 120 * 60 * 12 && t.G.run; k++) { t.step(1 / 120); drain(t); if (k % 6 === 0) for (const a of t.viewNow().actors) if (SEA.some((x) => x.spr === a.spr) || a.spr === 'henning' || a.spr.startsWith('dora') || a.spr.startsWith('enzo')) (seen[a.spr] ||= new Set()).add(a.pose); } }
    for (const c of SEA) eq(uses(c).filter((p) => !seen[c.spr].has(p)), [], `the ${c.spr} shows every pose it uses in a bot match`);
    ok(['kuda', 'dblock'].every((p) => seen.henning?.has(p)), 'Henning serves the kuda and double-blocks in bot matches: ' + [...(seen.henning || [])].join(' '));
    ok(Object.entries(seen).some(([k, v]) => /^(dora|enzo)/.test(k) && v.has('feint')), 'and Dora or Enzo shows the feint pose'); }
}
/* season nine: the Asian Games, Aichi–Nagoya. Opens with the SEA Games won; three group weeks in the Nagoya hall and the
   final at IG Arena, each best of three sets to 11, and each club changes its style between sets (`sets`); the one new
   thing is the bench (a second teammate, subbed in once a set from the next rally), taught by a coach's card and the
   ticker; Bima joins; the ice box sharpens a fresh sub; more coins */
{
  const { ASIA, SEA, KINGS, WORLD, ISLANDS, ASEAN, CUP, SEASON2, STORY, CHALLENGES, VENUE_OF, VENUES, WIN_BONUS, CH_BONUS, seasonOf, ASIA_INVITE, ASIA_WEEKS, BENCH_CARD, BIMA, ICE, ALL_CLUBS, HINT, MATE_OPENS, UPGRADES, CALL, RALLY_CALL, VOICE, trainMax } = await import('../.checks/takraw-data.js');
  const { EXTRA_POSES, BENCH_OPENS } = await import('../.checks/takraw-game.js');
  const { makeBot, PROF } = globalThis.__bot;
  eq(ASIA.map((c) => c.id), ['markhor', 'loris', 'goldmonkey', 'snowmonkey'], 'four Asian Games weeks: Lahore, Colombo, Hangzhou, Nagoya');
  eq(ASIA.map((c) => c.cap), ['Zaman', 'Nimal', 'Jin', 'Kenji']); eq(ASIA_WEEKS, ['Group week 1', 'Group week 2', 'Group week 3', 'Final']);
  eq(ALL_CLUBS.slice(37, 41).map((c) => c.id), ASIA.map((c) => c.id), 'the Asian Games come after the SEA Games on the ladder');
  ok(ASIA.every((c) => STORY[c.id]?.intro.length && STORY[c.id].win.length && STORY[c.id].lose.length && CHALLENGES[c.id] && c.twist && c.cap && c.capImg), 'each week has its chapter, captain, twist and challenge');
  ok(ASIA.every((c) => seasonOf(c.id) === 9 && WIN_BONUS[9] === 110 && CH_BONUS[9] === 55), 'season nine pays 110 a win and 55 a challenge');
  eq(ASIA.map((c) => VENUE_OF[c.id]), ['nagoya', 'nagoya', 'nagoya', 'igarena'], 'three weeks in the Nagoya hall, the final at IG Arena');
  ok(['nagoya', 'igarena'].every((v) => VENUES[v]?.short && VENUES[v].flight === 1), 'both courts play like home');
  // the styles: every set's style only mixes tricks the league already taught, and each club changes between sets
  const known = new Set([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS, ...SEA].flatMap((c) => Object.keys(c.p)));
  eq([...new Set(ASIA.flatMap((c) => [c.p, ...c.sets.map((x) => x.p)].flatMap((p) => Object.keys(p))).filter((k) => !known.has(k)))], [], 'no new club tricks: only what the league taught');
  ok(ASIA.every((c) => c.sets?.length && c.sets.every((x) => x.txt && JSON.stringify(x.p) !== JSON.stringify(c.p))), 'each club has a different style for set two, with a line that says so');
  ok(ASIA.every((c) => /set two/i.test(c.twist)), 'each twist says what set two brings');
  // the plan in the dialogue: each week tells the player whom to put on court and whom on the bench, and the "Pick when" lines agree
  const pickOf = (id) => MATES.find((m) => m.id === id).best;
  ok(/fakes|drift/.test(pickOf('batu')) && /stuff/.test(pickOf('wichien')) && /gaps/.test(pickOf('henning')) && /Dora at the net/.test(pickOf('kopi')) && /step too late/.test(pickOf('haneul')), 'the court and bench pairs answer to the teammates’ Pick when lines');
  for (const [c, a, b] of [['markhor', 'Batu', 'Wichien'], ['loris', 'Henning', 'Kopi'], ['goldmonkey', 'Bima', 'Haneul'], ['snowmonkey', 'Wichien', 'Batu']]) { const t = STORY[c].intro.map(([w, x]) => `${w}: ${x}`).join(' ').toLowerCase(); ok(t.includes(a.toLowerCase()) && t.includes(b.toLowerCase()) && /bench/.test(t), `the ${c} week names ${a} on court and ${b} on the bench`); }
  // the call-up, the card, the help line, Uncle Lim
  ok(ASIA_INVITE.some(([w]) => w === 'bima') && BENCH_CARD.every(([w]) => w === 'coach') && BENCH_CARD.some(([, t]) => /Teammate tab/.test(t) && /bench/.test(t)) && BENCH_CARD.some(([, t]) => /press B/.test(t) && /Sub button/.test(t)), 'the call-up brings Bima, then the coach’s card: the Teammate tab, then B or the Sub button');
  ok(/press B/.test(HINT.sub) && /Sub button/.test(HINT.sub) && /once a set/.test(HINT.sub) && /next rally/.test(HINT.sub), 'the help line: B or the Sub button, once a set, from the next rally');
  ok(CALL.sub.length === 2 && RALLY_CALL.sub.length === 2 && [...CALL.sub, ...RALLY_CALL.sub].every((t) => VOICE[t]), 'Uncle Lim has a clip for every sub call');
  ok(['dora', 'enzo'].every((x) => !EXTRA_POSES[x]?.includes('subin')) && MATES.every((m) => EXTRA_POSES[m.spr]?.includes('subin')), 'every teammate has the sub-in pose');
  ok(['kuda', 'dblock', 'feint', 'subin'].every((x) => EXTRA_POSES.bima.includes(x)), 'and Bima has every pose the others have');
  // Bima: a perk no one else has, trained to 7, with a Pick when line
  { const bima = MATES.find((m) => m.id === 'bima'); ok(bima && bima.perk && bima.best && bima.train && /long rally/.test(bima.perk) && /Sepak meter/.test(bima.perk), 'Bima’s perk: a long rally fills the Sepak meter');
    ok(MATES.filter((m) => m.id !== 'bima').every((m) => !/Sepak meter/.test(m.perk)) && UPGRADES.every((u) => !/long rall/.test(u.txt)), 'no other teammate or kit item fills the meter from long rallies');
    eq(trainMax('bima'), 9, 'he trains to level 9'); eq(MATE_OPENS.bima.club, 'gaur', 'he joins with the SEA Games won'); eq(BENCH_OPENS, 'gaur', 'and so does the bench');
    ok(existsSyncP(bima.img) && existsSyncP('/takraw/bima-subin.webp') && existsSyncP('/takraw/cap-komodo.jpg'), 'his card, his sub-in pose and his portrait are on disk'); }
  const s9 = (more = {}) => ({ ...freshSave(), beaten: Object.fromEntries([...CLUBS, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS, ...SEA].map((c) => [c.id, true])), mate: 'tupai', sunback: true, kuda: true, dive: true, dblock: true, timeout: true, feint: true, ...more });
  // unlock: the SEA Games final opens it; the weeks in order; Bima, the bench and the ice box with it
  { const g = fresh(4, { ...s9(), beaten: { ...s9().beaten, gaur: false } }); ok(!g.asiaOpen() && !g.benchOpen() && !g.chapterOpen(ALL_CLUBS.indexOf(ASIA[0])) && !g.mateOpen('bima'), 'closed until the SEA Games final is won');
    g.P.coins = 500; ok(!g.buyUpgrade('icebox') && g.P.icebox === 0 && g.P.coins === 500, 'the ice box cannot be bought yet'); ok(!g.setBench('wichien') && g.P.bench === '', 'nor a bench picked');
    const h = fresh(4, s9()); ok(h.asiaOpen() && h.chapterOpen(ALL_CLUBS.indexOf(ASIA[0])) && !h.chapterOpen(ALL_CLUBS.indexOf(ASIA[1])) && h.mateOpen('bima'), 'the SEA Games won: week one opens, week two waits, Bima joins');
    h.P.coins = 1000; h.buyUpgrade('icebox'); eq([h.P.icebox, h.P.coins], [1, 890], 'then the ice box costs 110'); for (let i = 0; i < 5; i++) h.buyUpgrade('icebox'); eq(h.P.icebox, 3, 'three levels, no further');
    h.P.coins = 9000; for (let i = 0; i < 9; i++) h.trainMate('bima'); eq(h.P.train.bima, 7, 'Bima trains to 7');
    h.startMatch(ASIA[0], true); ok(h.G.bo3 && h.G.club.p === ASIA[0].p, 'Asian Games weeks are best of three sets, in the set-one style');
    const q = fresh(4, s9()); q.startMatch(ASIA[0], false); ok(!q.G.bo3, 'a quick match against them is one game to 21'); }
  // the bench picker
  { const g = fresh(4, s9({ mate: 'wichien' })); ok(!g.setBench('wichien') && g.P.bench === '', 'never the teammate on court');
    ok(!g.setBench('nobody') && !fresh(4, { ...s9(), beaten: { ...s9().beaten, elephant: false, gaur: true } }).setBench('henning'), 'only a known teammate who has joined');
    ok(g.setBench('batu') && g.P.bench === 'batu' && drain(g).some((e) => e.type === 'save'), 'Batu on the bench, saved');
    g.setMate('batu'); eq([g.P.mate, g.P.bench], ['batu', 'wichien'], 'putting the bench teammate on court swaps the two');
    g.startMatch(ASIA[0], true); ok(g.benchLocked() && (g.setMate('tupai'), g.P.mate === 'batu') && !g.setBench('kopi') && g.P.bench === 'wichien', 'mid-match the picks wait: the sub is the way to swap');
    ok(g.setBench('') === false, 'nor cleared mid-match'); const k = fresh(4, s9({ mate: 'batu', bench: 'wichien' })); ok(k.setBench('') && k.P.bench === '', 'cleared between matches'); }
  // the save
  { const old = parseSave(JSON.stringify({ coins: 120, beaten: { gaur: true, markhor: true }, stars: { markhor: true } }));
    ok(old.beaten.markhor && old.stars.markhor && old.bench === '' && old.sub === false && old.asiaTold === false && old.icebox === 0, 'an older save loads, the Asian Games progress kept, no bench, no ice box');
    const nw = parseSave(JSON.stringify({ ...s9({ mate: 'batu' }), bench: 'wichien', sub: true, asiaTold: true, icebox: 2 })); ok(nw.bench === 'wichien' && nw.sub && nw.asiaTold && nw.icebox === 2, 'the bench, the first sub, the call-up shown and the ice box are saved');
    const bad = parseSave(JSON.stringify({ ...s9({ mate: 'batu' }), bench: 'batu', sub: 'yes', asiaTold: 1, icebox: 9 })); ok(bad.bench === '' && bad.sub === false && bad.asiaTold === false && bad.icebox <= 3, 'broken fields are ignored or clamped, and the bench is never the one on court');
    ok(parseSave(JSON.stringify({ ...s9(), bench: 'ghost' })).bench === '' && parseSave(JSON.stringify({ beaten: { elephant: true }, bench: 'henning' })).bench === '', 'nor a teammate who does not exist, nor a bench before the SEA Games');
    const g = fresh(4, nw); g.reset(); ok(g.P.bench === '' && !g.P.sub && !g.P.asiaTold && g.P.icebox === 0, 'reset clears them');
    const k = fresh(4, s9()); ok(!k.P.asiaTold); k.markAsia(); ok(k.P.asiaTold && drain(k).some((e) => e.type === 'save'), 'the call-up, once shown, is saved'); }
  // a bench picked but never used plays exactly as no bench, with the ice box too: in a story week, a quick match and a SEA Games week
  { const play = (save, club, story) => { const g = fresh(41, save); g.beforeStep = makeBot(g, PROF.casual, rng(41), 0, 1, 1, 1, false, 1, .7); g.startMatch(club, story);
      for (let k = 0; k < 120 * 60 * 20 && g.G.run; k++) { g.step(1 / 120); drain(g); } return [g.G.us, g.G.them, g.G.scores.join('|'), g.G.log.join('|'), g.P.mate]; };
    for (const [club, story] of [[ASIA[0], true], [ASIA[3], false], [SEA[3], true]]) eq(play(s9({ mate: 'wichien', bench: 'batu', icebox: 3 }), club, story), play(s9({ mate: 'wichien' }), club, story), `a bench never subbed changes nothing against the ${club.short}${story ? '' : ' (quick match)'}`); }
  // the sub: once a set, from the next rally; the one who went off sits on the bench
  { const g = fresh(5, s9({ mate: 'batu', bench: 'wichien' })); ok(!g.sub(), 'no sub before a match'); g.startMatch(ASIA[0], true); drain(g);
    ok(g.subOpen() && g.sub() && g.G.subNext && g.G.mateNow.id === 'batu' && g.P.mate === 'batu', 'the sub is called, and waits for the next rally'); ok(!g.sub(), 'only once'); ok(/Wichien comes on for Batu/.test(g.ticker?.text || ''), 'the ticker says who comes on');
    g.point(true, 'x'); const said = []; ok(run(g, 4, () => { for (const e of drain(g)) if (e.type === 'voice') said.push(e.line); return g.G.mateNow.id === 'wichien'; }), 'from the next rally Wichien plays');
    eq([g.G.mateNow.id, g.benchMate()?.id, g.P.mate, g.P.bench, g.P.sub, g.G.subNext, g.G.subUsed], ['wichien', 'batu', 'batu', 'wichien', true, false, true], 'Wichien is on court and Batu on the bench for this match, while the saved starting lineup stays intact');
    ok(said.some((l) => RALLY_CALL.sub.includes(l)), 'Uncle Lim calls the substitution'); ok(g.viewNow().actors.find((a) => a.k === 'mate')?.pose === 'subin', 'Wichien comes on in the sub-in pose');
    ok(!g.sub(), 'no second sub in the set');
    for (let i = 0; i < 10; i++) g.point(true, 'x'); run(g, 2.2); ok(g.G.brk && g.G.set === 1, 'set one won: the break');
    ok(/Set two/.test(g.ticker?.text || '') && /Set two/.test(g.G.brk.nextStyle || ''), 'the break and banner both say what set two brings: ' + g.ticker?.text);
    ok(g.sub() && g.G.subNext, 'in the break, the next set’s sub'); run(g, 5); ok(g.G.set === 2 && g.G.subUsed, 'which counts for set two');
    ok(/Set two/.test(g.G.setStyle), 'active set style is kept on G.setStyle for the pause screen');
    eq(g.G.club.p, ASIA[0].sets[0].p, 'set two plays the set-two style'); ok(g.G.club.id === 'markhor' && g.G.club.name === ASIA[0].name, 'and it is still the Markhor');
    ok(run(g, 4, () => g.G.mateNow.id === 'batu'), 'Batu back on from its first rally');
    // finishing a match in set two restores G.club to set one's style and keeps the saved starting lineup for retries
    for (let i = 0; i < 11; i++) g.point(true, 'x'); run(g, 3);
    eq(g.G.club.p, ASIA[0].p, 'after a set-two finish, G.club is restored to the set-one style');
    eq([g.P.mate, g.P.bench, g.G.mateNow.id, g.benchMate()?.id], ['batu', 'wichien', 'batu', 'wichien'], 'and the saved starting lineup is unchanged after the match');
    g.startMatch(g.G.club, true); eq(g.G.club.p, ASIA[0].p, 'retrying from G.club starts set one with set-one stats');
    // Season 9 set-won call uses Singapore; Quick match optional Bo3 toggle works
    for (let i = 0; i < 11; i++) g.point(true, 'x'); ok(/^Set 1 to Singapore/.test(g.ticker?.text || ''), 'Season 9 set-won call says Singapore');
    const qbo3 = fresh(5, s9()); qbo3.startMatch(CLUBS[0], false, 'home', undefined, true); ok(qbo3.G.bo3, 'Quick match can opt into best-of-three sets');
    // voice setting defaults true, persists, and survives reset
    const vs = parseSave(JSON.stringify({ voice: false })); ok(vs.voice === false, 'voice setting loads from save');
    const vg = fresh(5, vs); vg.reset(); ok(vg.P.voice === false, 'reset preserves the voice preference'); }
  // B and the shoulder button call the sub any time; S stays purely ↓ (never accidentally subs); with no bench, nothing
  { const g = fresh(6, s9({ mate: 'batu', bench: 'wichien' })); g.beforeStep = makeBot(g, PROF.casual, rng(6), 0, 1, 1, 1, false, 1, .7); g.startMatch(ASIA[1], false);
    ok(run(g, 30, () => g.G.rally >= 2), 'a rally under way'); g.keyDown('KeyS'); g.keyUp('KeyS'); ok(!g.G.subNext, 'S mid-rally is only ↓');
    g.keyDown('KeyB'); g.keyUp('KeyB'); ok(g.G.subNext, 'B calls the sub mid-rally');
    const h = fresh(6, s9({ mate: 'batu', bench: 'wichien' })); h.startMatch(ASIA[1], false); h.keyDown('KeyS'); h.keyUp('KeyS'); ok(!h.G.subNext, 'S between points never accidentally subs');
    h.keyDown('KeyB'); h.keyUp('KeyB'); ok(h.G.subNext, 'B between points calls it');
    const pad = fresh(6, s9({ mate: 'batu', bench: 'wichien' })); pad.startMatch(ASIA[1], false); pad.keyDown('PadSub'); pad.keyUp('PadSub'); ok(pad.G.subNext, 'the shoulder button calls the sub');
    const n = fresh(6, s9()); n.startMatch(ASIA[1], false); ok(!n.subOpen() && !n.sub() && (n.keyDown('KeyB'), !n.G.subNext), 'no bench, no sub'); }
  // rival serves play the kick sfx
  { const g = fresh(6, s9()); g.startMatch(CLUBS[1], false); g.point(false, 'x'); drain(g);
    let kicked = false;
    for (let k = 0; k < 120 * 4 && !kicked; k++) { g.step(1 / 120); if (drain(g).some((e) => e.type === 'sfx' && e.n === 'kick')) kicked = true; }
    ok(kicked, 'a rival serve emits the kick sfx'); }
  // the guided first use: the first Asian Games match teaches the sub at the set-one break, and a match to 21 after 12 points
  { const g = fresh(7, s9({ mate: 'batu', bench: 'wichien' })); g.startMatch(ASIA[0], true); for (let i = 0; i < 11; i++) g.point(true, 'x'); run(g, 2.2); ok(/New: the sub\. Wichien is on your bench/.test(g.ticker?.text || ''), 'the break teaches the sub: ' + g.ticker?.text);
    const n = fresh(7, s9()); n.startMatch(ASIA[0], true); for (let i = 0; i < 11; i++) n.point(true, 'x'); run(g, 2.2); run(n, 2.2); ok(/New: the bench\. Pick a second teammate/.test(n.ticker?.text || ''), 'with no bench, it says to pick one');
    const q = fresh(7, s9({ mate: 'batu', bench: 'wichien' })); q.startMatch(SEA[0], false); let t = false; for (let i = 0; i < 12; i++) { q.point(i % 2 === 0, 'x'); } for (let k = 0; k < 120 * 6; k++) { q.step(1 / 120); if (/New: the sub/.test(q.ticker?.text || '')) t = true; } ok(t, 'a match to 21 teaches it after 12 points');
    const d = fresh(7, s9({ mate: 'batu', bench: 'wichien', sub: true })); d.startMatch(ASIA[0], true); for (let i = 0; i < 11; i++) d.point(true, 'x'); run(d, 2.2); ok(!/New: the sub/.test(d.ticker?.text || ''), 'not once a sub has been made'); }
  // the ice box: a fresh sub plays 3 rallies a level, a training level stronger; nothing at level 0
  { const lv = (ice) => { const g = fresh(8, s9({ mate: 'tupai', bench: 'haneul', icebox: ice, train: { haneul: 2 } })); g.startMatch(ASIA[2], false); g.sub(); g.point(true, 'x'); run(g, 4, () => g.G.mateNow.id === 'haneul'); return g; };
    const z = lv(0); ok(z.G.iceLeft === 0 && z.tr('haneul') === 2, 'no ice box: Haneul plays at his own level');
    const two = lv(2); ok(two.G.iceLeft === 6 && two.tr('haneul') === 2 + ICE.step, 'level 2: six rallies a level up'); for (let i = 0; i < 5; i++) two.point(false, 'x'); ok(two.tr('haneul') === 3, 'still after five'); two.point(false, 'x'); ok(two.tr('haneul') === 2 && two.G.iceLeft === 0, 'and back to his own level after six');
    ok(two.tr('tupai') === 0, 'the teammate on the bench plays no part');
    const lu = fresh(8, s9({ mate: 'tupai', bench: 'lulu', icebox: 1, train: { lulu: 5 } })); lu.startMatch(ASIA[2], false); ok(lu.setErr() === 1, 'Lulu on the bench does nothing'); lu.sub(); lu.point(true, 'x'); run(lu, 4, () => lu.G.mateNow.id === 'lulu');
    ok(lu.setErr() === 0, 'Lulu at 5 with the ice box: her sets never miss, and never below zero'); }
  // Bima: after a long rally, won or lost, the meter fills by a fifth, a little more with training; anyone else, nothing
  { const at = (mate, train = 0, n = 9) => { const g = fresh(9, s9({ mate, train: { bima: train } })); g.startMatch(ASIA[2], false); g.G.rally = n; g.point(false, 'x'); return g.G.meter; };
    ok(at('bima') === BIMA.fill && at('bima', 0, BIMA.long) === BIMA.fill && at('bima', 0, BIMA.long - 1) === 0, 'a rally of 8 touches or more fills a fifth, 7 does not');
    ok(Math.abs(at('bima', 7) - (BIMA.fill + 7 * BIMA.step)) < 1e-9, 'more at training 7'); ok(at('tupai') === 0 && at('wichien') === 0, 'nobody else fills it');
    const won = fresh(9, s9({ mate: 'bima' })); won.startMatch(ASIA[2], false); won.G.rally = 12; won.point(true, 'x'); ok(won.G.meter === BIMA.fill, 'a long rally won counts too'); }
  // the week-one challenge (straight sets) and the bonuses
  { const g = fresh(5, s9()); const c0 = g.P.coins; g.startMatch(ASIA[0], true); drain(g);
    for (let s = 0; s < 2; s++) { for (let i = 0; i < 11; i++) g.point(true, 'x'); run(g, 6); } const r = drain(g).find((e) => e.type === 'result');
    ok(r && r.won && r.challenge.done && r.challenge.first && r.challenge.bonus === 55 && g.P.stars.markhor && g.P.beaten.markhor, 'straight sets: the star and 55 coins');
    ok(g.P.coins - c0 >= 110 + 55, 'and the 110-coin week bonus'); ok(g.chapterOpen(ALL_CLUBS.indexOf(ASIA[1])), 'week two opens'); }
  // a bot plays each week with its bench plan: every new sprite shows every pose it uses, and each sub comes on in the sub-in pose
  { const { S9_PLAN } = globalThis.__bot, seen = {}; const { POSES } = await import('../.checks/takraw-game.js');
    const uses = (c) => POSES.filter((p) => !(c.p.header && ['kick', 'set', 'spike'].includes(p)));
    for (const [i, c] of ASIA.entries()) for (let j = 0; j < 3 && (j === 0 || uses(c).some((p) => !seen[c.spr].has(p))); j++) { const [m, b, ss] = S9_PLAN[c.id];
      const t = fresh(90 + i + 10 * j, s9({ shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2, mate: m, bench: b, icebox: 1 })); t.beforeStep = makeBot(t, PROF.casual, rng(91 + i + 10 * j), 0, 1, 1, 1, false, 1, .7, ss); t.startMatch(c, true);
      for (let k = 0; k < 120 * 60 * 20 && t.G.run; k++) { t.step(1 / 120); drain(t); if (k % 6 === 0) for (const a of t.viewNow().actors) (seen[a.spr] ||= new Set()).add(a.pose); }
      ok(t.P.sub, `the bot subs in the ${c.short} week`); }
    for (const c of ASIA) eq(uses(c).filter((p) => !seen[c.spr].has(p)), [], `the ${c.spr} shows every pose it uses in a bot match`);
    ok(['wichien', 'kopi', 'haneul', 'batu'].some((s) => seen[s]?.has('subin')), 'a sub comes on in the sub-in pose'); ok(seen.bima?.size >= 6, 'Bima plays: ' + [...(seen.bima || [])].join(' ')); }
}
/* the announcer's voice (12-12-2026): every CALL line has a recorded clip, and every clip listed is on disk */
{ const { VOICE } = await import('../.checks/takraw-data.js'); const { existsSync } = await import('node:fs');
  for (const t of [...Object.values(CALL).flat(), 'Game, set and match to Toa Payoh!', 'Game, set and match to Singapore!']) ok(VOICE[t], `a clip for "${t}"`);
  for (const f of Object.values(VOICE)) ok(existsSync(new URL('../public' + f, import.meta.url)), `the clip ${f} is on disk`); }
/* the announcer in the rally (12-12-2026): mid-rally lines, spoken only, spaced out, from no dice; every one has a clip */
{ const { VOICE, RALLY_CALL } = await import('../.checks/takraw-data.js'); const { makeBot, PROF } = await import('./takraw-bot.mjs');
  for (const t of Object.values(RALLY_CALL).flat()) ok(VOICE[t], `a clip for the rally line "${t}"`);
  const play = (talk) => { const g = fresh(11); g.startMatch(CLUBS[1], false); g.beforeStep = makeBot(g, PROF.good, rng(3)); const lows = []; let t = 0, done = false;
    for (let k = 0; k < 120 * 60 * 15 && !done; k++) { g.step(1 / 120); t += 1 / 120; for (const e of drain(g)) { if (e.type === 'result') done = true; if (talk && e.type === 'voice' && e.low) lows.push({ t, line: e.line, clips: e.clips }); } }
    return { lows, us: g.G.us, them: g.G.them, log: g.G.log.join('|') }; };
  const a = play(true), b = play(false), kinds = new Set(a.lows.map((x) => Object.keys(RALLY_CALL).find((k) => RALLY_CALL[k].includes(x.line))).filter(Boolean));
  ok(a.lows.length >= 15 && kinds.size >= 5, `he talks through the rallies: ${a.lows.length} lines of ${kinds.size} kinds (${[...kinds].join(', ')})`);
  ok(a.lows.every((x, i) => i === 0 || x.t - a.lows[i - 1].t >= 2 - 1e-9), 'never two rally lines within 2 s');
  ok(a.lows[0]?.t < .1 && RALLY_CALL.open.includes(a.lows[0].line), 'he opens the match');
  ok(a.us === b.us && a.them === b.them && a.log === b.log, 'and the talk takes no dice: the same seed plays the same match');
  const d = fresh(11); d.startDrills(0); d.drillsReady(0); d.drillStart(); let dv = 0; for (let k = 0; k < 120 * 30; k++) { d.step(1 / 120); dv += drain(d).filter((e) => e.type === 'voice' && e.low).length; }
  ok(dv === 0, 'no rally talk in training');
  /* between the points (12-12-2026): the score, runs and comebacks, stats, the club, the court and Auntie Rosnah */
  const { TALK_CLIPS, CORE_TALK_CLIPS, matchTalkClips, MOMENTUM, STAT_TALK, CLUB_TALK, COLOUR, BANTER, scoreTalk } = await import('../.checks/takraw-talk.js'); const { existsSync } = await import('node:fs');
  for (const f of TALK_CLIPS) ok(existsSync(new URL('../public' + f, import.meta.url)), `the talk clip ${f} is on disk`);
  for (const [k, l] of [...Object.entries(CLUB_TALK), ...Object.entries(COLOUR)]) ok(l.every((t) => t.clips.length), `every line about ${k} is recorded`);
  ok(CORE_TALK_CLIPS.length < TALK_CLIPS.length && matchTalkClips('markhor', 'nagoya').length === 4, 'club & venue clips load per match instead of all upfront');
  for (const c of [...CLUBS, ...(await import('../.checks/takraw-data.js')).ALL_CLUBS]) ok(CLUB_TALK[c.id.replace(/2$/, '')]?.length === 2, `two lines about the ${c.name}`);
  for (const v of Object.keys(VENUES)) ok(COLOUR[v]?.length === 2, `two lines of colour at ${v}`);
  eq(scoreTalk(12, 9).clips.map((f) => f.split('/').at(-1)), ['n-a-12.mp3', 'n-b-9.mp3'], 'a score is two numbers, server first'); eq(scoreTalk(17, 17).line, 'seventeen all', 'a tie is one clip'); eq(scoreTalk(0, 0), null, 'nothing at love all');
  ok(BANTER.every((t) => t.clips.length === 2 && /-lim\.mp3$/.test(t.clips[0]) && /-ros\.mp3$/.test(t.clips[1])), 'banter is Uncle Lim, then Auntie Rosnah');
  const talk = a.lows.filter((x) => x.clips), score = talk.filter((x) => /^[a-z-]+(, [a-z-]+| all)$/.test(x.line));
  ok(score.length >= 12, `he calls the score between points (${score.length} times)`);
  const other = talk.filter((x) => !score.includes(x));
  ok(other.some((x) => CLUB_TALK.otter.some((t) => t.line === x.line)) && other.some((x) => BANTER.some((t) => t.line === x.line)) && other.some((x) => COLOUR.home.some((t) => t.line === x.line)),
    `and talks about the club, banters and adds colour: ${other.map((x) => x.line.slice(0, 24)).join(' | ')}`);
  ok(new Set(other.map((x) => x.line)).size === other.length || other.every((x) => Object.values(MOMENTUM).flat().some((t) => t.line === x.line) || other.filter((y) => y.line === x.line).length === 1), 'a club, court or banter line at most once a match');
  ok(talk.every((x, i) => !talk[i - 1] || x.t - talk[i - 1].t >= 2 - 1e-9), 'never two lines between points within 2 s');
  /* a run and a stat, in a match the test scripts: five points in a row and a third block call their lines */
  { const g = fresh(11); g.startMatch(CLUBS[1], false); const said = [];
    const pt = (us, kind) => { g.point(us, 'test', { kind }); for (let k = 0; k < 120 * 3; k++) { g.step(1 / 120); for (const e of drain(g)) if (e.type === 'voice' && e.clips) said.push(e.line); } };
    for (let i = 0; i < 3; i++) pt(true, 'stuff');
    ok(said.includes(STAT_TALK['stuffs-3'].line), 'the third block is noticed, ahead of the run of three: ' + said.join(' | '));
    pt(true, 'kill'); pt(true, 'kill'); ok(said.some((l) => MOMENTUM.run5.some((t) => t.line === l)), 'five in a row');
    for (let i = 0; i < 9; i++) pt(false, 'lost'); ok(said.some((l) => MOMENTUM.them3.some((t) => t.line === l)), 'three in a row against us');
    for (let i = 0; i < 4; i++) pt(true, 'kill'); ok(said.some((l) => MOMENTUM.level.some((t) => t.line === l)), 'level after four behind: ' + said.slice(-3).join(' | ')); }
  }
/* the crowd (12-12-2026): real CC0 recordings, every clip the sound player loads is on disk */
{ const { readFileSync, existsSync } = await import('node:fs'); const src = readFileSync(new URL('../app/takraw/sound.ts', import.meta.url), 'utf8');
  const names = [...src.matchAll(/'((?:cheer|groan)-\d|roar|murmur)'/g)].map((m) => m[1]);
  ok(names.length >= 7, `the sound player lists the crowd clips (${names.join(', ')})`);
  for (const n of names) ok(existsSync(new URL(`../public/takraw/crowd/${n}.mp3`, import.meta.url)), `the crowd clip ${n}.mp3 is on disk`); }
/* SEASONS registry covers all 14 seasons and every club in ALL_CLUBS in order */
{ const { ALL_CLUBS, SEASONS, SEASON_BY_N, WON_SG, TOUR, OLYMPIC, LEGENDS, CAP_RALLY, TOUR_GEAR, KENJI } = await import('../.checks/takraw-data.js');
  eq(SEASONS.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], 'SEASONS lists seasons 1 to 14');
  eq(SEASONS.flatMap((s) => s.clubs.map((c) => c.id)), ALL_CLUBS.map((c) => c.id), 'SEASONS clubs match ALL_CLUBS in order');
  ok(SEASONS.every((s) => SEASON_BY_N[s.n] === s && s.title && s.header && s.desc), 'every season entry has title, header and desc');
  /* team-name consistency: Seasons 6–11 story = Singapore (never Toa Payoh); Season 12 Homecoming & Quick Match / Seasons 1–5 = Toa Payoh */
  const runVoice = (clubId, story, venue, bo3) => {
    const club = ALL_CLUBS.find((c) => c.id === clubId);
    const g = fresh(29);
    g.P.beaten.sunbear = true; g.P.beaten.gaur = true; g.P.beaten.peacock = true; g.P.beaten.elephant = true;
    g.P.beaten.snowmonkey = true; g.P.beaten.bison = true; g.P.beaten.lion = true;
    g.P.mate = 'tupai'; g.P.bench = 'kopi';
    g.startMatch(club, story, venue, null, bo3);
    const lines = [];
    const collect = () => { for (const e of drain(g)) if (e.type === 'voice') lines.push(e.line); };
    const step = (sec) => { for (let k = 0; k < Math.round(120 * sec); k++) { g.step(1 / 120); collect(); } };
    step(2); g.timeout(); step(0.5); g.sub();
    for (let i = 0; i < 6; i++) { g.point(true, 'test', { kind: 'kill' }); step(3.5); }
    for (let i = 0; i < 4; i++) { g.point(false, 'test', { kind: 'lost' }); step(3.5); }
    for (let i = 0; i < 25 && !g.G.over; i++) { g.point(true, 'test', { kind: 'kill' }); step(3.5); }
    return lines;
  };
  const sgWorld = runVoice('sunbear', true, 'ocbc');
  const sgAsia = runVoice('markhor', true, 'nagoya');
  const sgTour = runVoice('macaw', true, 'rio');
  const tpHomecoming = runVoice('worldxi', true, 'legends');
  ok(sgWorld.includes(WON_SG) && sgAsia.includes(WON_SG) && sgTour.includes(WON_SG), 'Seasons 6–11 story wins call Singapore');
  ok(tpHomecoming.includes('Game, set and match to Toa Payoh!'), 'Season 12 Homecoming wins call Toa Payoh');
  ok(sgWorld.every((l) => !/\bToa Payoh\b/.test(l)), 'World Cup story match never says Toa Payoh');
  ok(sgAsia.every((l) => !/\bToa Payoh\b/.test(l)), 'Asian Games story match never says Toa Payoh');
  ok(sgTour.every((l) => !/\bToa Payoh\b/.test(l)), 'World Tour story match never says Toa Payoh');
  ok(tpHomecoming.every((l) => !/\bSingapore\b(?! Expo)/.test(l)), 'Season 12 Homecoming never calls us Singapore');
  const qNat = runVoice('saola', false, 'national', true);
  const qNag = runVoice('loris', false, 'nagoya', false);
  ok(qNat.includes('Game, set and match to Toa Payoh!') && qNag.includes('Game, set and match to Toa Payoh!'), 'Quick Match wins always call Toa Payoh');
  ok(qNat.every((l) => !/\bSingapore\b(?! Expo)/.test(l)), 'Quick Match at National Stadium never calls us Singapore');
  ok(qNag.every((l) => !/\bSingapore\b(?! Expo)/.test(l)), 'Quick Match at Nagoya never calls us Singapore');

  /* Seasons 10–12: unlocks, shoes, platinum levels 8–9, new bag/clubhouse gear, teammates & mechanics */
  eq(TOUR.map((c) => c.id), ['macaw', 'puma', 'rooster', 'bison'], 'Season 10 World Tour clubs');
  eq(OLYMPIC.map((c) => c.id), ['kangaroo', 'eagle', 'panda', 'lion'], 'Season 11 Olympic Exhibition clubs');
  eq(LEGENDS.map((c) => c.id), ['dragon', 'garuda', 'phoenix', 'worldxi'], 'Season 12 World Legends Homecoming clubs');
  const allBeaten = Object.fromEntries(ALL_CLUBS.map((c) => [c.id, true]));
  const s = freshSave(); s.coins = 50000; s.beaten = { ...allBeaten };
  const g = fresh(7, s);
  ok(g.tourOpen() && g.olympicOpen() && g.legendsOpen(), 'Seasons 10–12 open once prior finals are beaten');
  ok(g.mateOpen('kenji') && g.mateOpen('rafael') && g.mateOpen('juma'), 'Kenji, Rafael and Juma open with Seasons 10–12');
  // Buy ladder + all 4 new shoes (Feiyue, Onitsuka, Li-Ning, Nike) and verify traits
  for (let i = 1; i < SHOES.length; i++) ok(g.shoeClick(i), `buy shoe ${SHOES[i].n}`);
  g.shoeClick(6); ok(Math.abs(g.feintLead() - (0.5 + 0.14)) < 1e-9, 'Feiyue adds +140ms feint window');
  g.shoeClick(7); ok(Math.abs(g.meterGain() - 0.45 * 1.22) < 1e-9, 'Onitsuka adds +22% Sepak meter gain');
  g.shoeClick(8); ok(Math.abs(g.reachOf('dig') - (0.66 + 0.06 + 0.1 + 0.25)) < 1e-9 && Math.abs(g.blockReach() - 0.6) < 1e-9, 'Li-Ning adds dig reach + block width');
  g.shoeClick(9); ok(g.perfR('kick') > 0.24 * 1.07, 'Nike Air Zoom Hyperace boosts perfect spot');
  // Buy Platinum upgrade levels 8–9, new bag/clubhouse upgrades, and Platinum teammate training 8–9
  for (const u of UPGRADES) for (let k = 0; k < 10; k++) g.buyUpgrade(u.id);
  for (const m of MATES) for (let k = 0; k < 10; k++) g.trainMate(m.id);
  eq([g.P.knees, g.P.ball, g.P.sleeves, g.P.drink], [9, 9, 9, 9], 'Platinum levels bought to 9');
  eq([g.P.chalk, g.P.socks, g.P.icebath, g.P.tablet, g.P.trophy], [3, 3, 3, 3, 3], 'new bag & clubhouse items bought to 3');
  eq([g.P.train.kenji, g.P.train.rafael, g.P.train.juma, g.P.train.lulu], [9, 9, 9, 5], 'Platinum teammate training to 9, Lulu still capped at 5');
  // Mechanics: Curve serve (C), Captain's Rally (R), Kenji long-rally calm, Ice bath between sets, Trophy coin bonus
  g.setMate('kenji');
  g.startMatch(TOUR[0], true);
  ok(g.G.meter <= 4.5, '100PLUS platinum starting meter stays safely under 5');
  ok(run(g, 3, () => g.snapshot().toss), 'toss ready in World Tour');
  g.press();
  ok(run(g, 2, () => g.marks().kuda?.open), 'gold serve ring opens');
  g.curveServe();
  ok(g.snapshot().need?.kind === 'serve', 'curve serve called on gold ring');
  ok(run(g, 2, () => g.G.st.curves === 1), 'curve serve executed and tracked in stats');
  const spdBefore = g.speedOf(g.A.dora), mgBefore = g.meterGain();
  ok(g.capRally(), 'Captain’s Rally activates once');
  ok(!g.capRally(), 'Captain’s Rally cannot activate twice in one match');
  eq(g.G.rallyLeft, CAP_RALLY.rallies + 3 * CAP_RALLY.trophy, 'Trophy cabinet extends Captain’s Rally duration');
  ok(Math.abs(g.speedOf(g.A.dora) / spdBefore - CAP_RALLY.spd) < 1e-9, 'Captain’s Rally boosts squad speed by 15%');
  ok(Math.abs(g.meterGain() / mgBefore - CAP_RALLY.meter) < 1e-9, 'Captain’s Rally boosts Sepak meter gain by 40%');
  g.G.rally = KENJI.at;
  ok(g.perfR('kick') > 0.24 * (1 + KENJI.perf), 'Kenji boosts perfect spot once rally hits 6 touches');
  // Save round-trip preserves new upgrades, shoes, and flags
  const saved = parseSave(JSON.stringify(g.P));
  eq([saved.chalk, saved.tablet, saved.socks, saved.icebath, saved.trophy, saved.ball], [3, 3, 3, 3, 3, 9], 'parseSave preserves platinum and new upgrades');
  ok(saved.pairs?.includes('feiyue') && saved.pairs?.includes('onitsuka') && saved.pairs?.includes('lining') && saved.pairs?.includes('nike'), 'parseSave preserves all 4 new shoes');
  // Season 11/12 Bo3 set break applies Recovery Ice Bath meter boost
  const g2 = fresh(9, saved); g2.startMatch(LEGENDS[3], true);
  ok(g2.G.bo3, 'Season 12 Homecoming plays Best of 3 sets');
  for (let i = 0; i < 11; i++) g2.point(true, 'test', { kind: 'kill' });
  g2.G.meter = 0;
  ok(run(g2, 7, () => g2.G.set === 2), 'advances to set 2');
  ok(Math.abs(g2.G.meter - 3 * TOUR_GEAR.icebath) < 1e-9, 'Recovery ice bath fills Sepak meter entering set 2'); }
// Reads depend on the last five attacks. A new match clears the scouting board.
{
  eq(readCourt([0, 3, 0, 4, 5]), { lean: -1, forward: true });
  eq(readCourt([0, 2, 2, 1, 5]), { lean: 1, forward: false });
  eq(readCourt([0, 1, 2]), { lean: 0, forward: false });
  const g = fresh();
  g.P.beaten.sunbear = true;
  g.startMatch(CLUBS[0], false);
  const reach = g.reachOf('dig');
  g.report.recent.push(0, 0, 0);
  ok(g.timeout(), 'a tactical timeout opens');
  eq(g.report.recent, []);
  g.choosePlan('cover');
  g.choosePlan('fast');
  eq(g.report.plan, 'cover');
  ok(Math.abs(g.reachOf('dig') - reach - .18) < 1e-9, 'Defend deep extends dig reach by 18 cm');
  for (let i=0; i<3; i++) g.point(true, 'test');
  eq(g.reachOf('dig'), reach);
  g.startMatch(CLUBS[0], false);
  eq(g.report.plan, null);
  g.G.us = 20; ok(g.matchPoint());
  g.G.them = 20; ok(!g.matchPoint());
  g.G.them = g.G.us = 24; ok(g.matchPoint());
  g.startMatch(CLUBS[0], false, 'home', undefined, true);
  g.G.us = 10; ok(!g.matchPoint());
  g.G.won.us = 1; ok(g.matchPoint());
}
// Standalone late-season practice uses real contacts without consuming match achievements.
{
  const { TRAINING, SKILL_DRILLS } = await import('../.checks/takraw-data.js');
  for (const skill of SKILL_DRILLS) {
    const i = TRAINING.indexOf(skill), g = fresh(41, { ...freshSave(), beaten: { snowmonkey: true, bison: true, lion: true } });
    g.startDrills(i); g.drillsReady(i); g.drillStart();
    const state = () => g.snapshot(), next = kind => ok(run(g, 5, () => state().need?.kind === kind), skill.id + ' reaches ' + kind);
    const centre = () => { const a = state().need, p = g.A[a.who]; p.x = p.tx = a.x; p.z = p.tz = a.z; };
    if (skill.id === 'curve') {
      run(g, 2, () => state().toss); g.press(); g.curveServe(); run(g, 1.4); eq(g.G.drill.got, 0, 'an early curve misses');
    } else if (skill.id === 'rally') {
      run(g, 2); ok(!state().need && g.capRally() && !g.capRally(), 'wait for the call and reject a second call');
      next('recv'); centre(); run(g, 2);
      eq(g.G.drill.got, 1);
      ok(run(g, 16, () => !g.G.rallyUsed), 'miss the remaining balls to exhaust the boost');
      eq(g.G.drill.got, 0); eq(g.G.meter, 0);
      run(g, 2); ok(!state().need && g.capRally(), 'a fresh call starts a fresh round');
    } else {
      next('dig'); centre(); next('recv'); centre(); next('spike'); centre(); run(g, 1.5);
      eq(g.G.drill.got, 0, 'a safe return is not a counter');
    }
    for (let j = 1; j <= skill.goal; j++) {
      if (skill.id === 'curve') {
        ok(run(g, 4, () => state().toss)); g.press();
        ok(run(g, 2, () => g.marks().kuda?.open)); g.curveServe();
      } else if (skill.id === 'counter') {
        next('dig'); centre(); next('recv'); ok(g.G.counterReady); centre(); next('spike'); centre(); g.press();
      } else { next('recv'); centre(); }
      ok(run(g, 3, () => g.G.drill.got === j), skill.id + ' earns rep ' + j);
    }
    ok(!g.G.run && drain(g).some(e => e.type === 'drillComplete'));
    g.drillDone(i);
    ok(parseSave(JSON.stringify(g.P))[skill.id + 'Drill'] && !g.P[skill.id], 'practice progress is separate from match achievements');
    eq(g.P.coins, 0); eq(g.G.rallyLeft, 0);
  }
}
{
  const { MARSEY_CATS, ALL_CLUBS } = await import('../.checks/takraw-data.js');
  ok(!ALL_CLUBS.includes(MARSEY_CATS) && existsSyncP(MARSEY_CATS.capImg));
  const g = fresh(); g.setMate('marsey'); ok(!g.mateOpen('marsey') && g.P.mate !== 'marsey');
  g.startMatch(MARSEY_CATS, false); g.G.them = 20; g.point(false, 'ace'); ok(!g.mateOpen('marsey'));
  g.startMatch(MARSEY_CATS, false); g.G.us = 20; g.point(true, 'ace'); ok(g.mateOpen('marsey'));
  g.setMate('marsey');
  const h = fresh(1, parseSave(JSON.stringify(g.P))); h.startMatch(CLUBS[0], false);
  eq(h.G.mateNow.id, 'marsey'); eq(h.snapshot().sub.mate, 'marsey');
  ok(Math.abs(h.reachOf('dig') - fresh().reachOf('dig') - .2) < .001);
  h.reset(); ok(!h.mateOpen('marsey'));
}
/* The two tours continue a completed World Legends save. */
{
  const { ALL_CLUBS, HARBOUR, AURORA, seasonOf, SPR_STYLE } = await import('../.checks/takraw-data.js');
  const start = ALL_CLUBS.indexOf(HARBOUR[0]);
  const g = fresh(7, { ...freshSave(), beaten: Object.fromEntries(ALL_CLUBS.slice(0, start).map(c => [c.id, true])) });
  ok(!g.mateOpen('pip') && !g.mateOpen('eira'));
  for (const c of [...HARBOUR, ...AURORA]) {
    const i = ALL_CLUBS.indexOf(c);
    ok(g.chapterOpen(i) && (i === ALL_CLUBS.length - 1 || !g.chapterOpen(i + 1)));
    eq(seasonOf(c.id), HARBOUR.includes(c) ? 13 : 14);
    ok(!SPR_STYLE[c.spr] && existsSyncP(c.capImg) && g.POSES.every(p => existsSyncP('/takraw/' + c.spr + '-' + p + '.webp')));
    g.startMatch(c, true);
    ok(g.G.bo3 && existsSyncP(VENUES[g.G.venue].img));
    g.G.won.us = 1; g.G.set = 2; g.G.us = 10; g.point(true, 'ace');
    ok(g.P.beaten[c.id]);
    eq(g.mateOpen('pip'), true);
    eq(g.mateOpen('eira'), i >= ALL_CLUBS.indexOf(AURORA[2]));
  }
  for (const id of ['pip', 'eira']) {
    g.setMate(id); ok(g.trainMate(id));
    const h = fresh(8, parseSave(JSON.stringify(g.P)));
    h.startMatch(AURORA[3], true);
    eq(h.G.mateNow.id, id); eq(h.tr(id), 1);
    if (id === 'pip') {
      h.G.rally = 4; const early = h.meterGain();
      h.G.rally = 5; ok(Math.abs(early / h.meterGain() - 1.35) < .001);
    } else {
      const normal = h.speedOf(h.A.dora);
      h.G.them = 10; ok(Math.abs(h.speedOf(h.A.dora) / normal - 1.14) < .001);
    }
  }
}
/* the RNG is the house mulberry32 */
{ const r = rng(1), a = [r(), r(), r()]; ok(a.every((x) => x >= 0 && x < 1) && new Set(a).size === 3); }
console.log(`takraw: ${n} checks passed`);
