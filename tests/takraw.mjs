// Takraw rules: run by `npm test` against the compiled engine. Scoring (21, the scorer serves, win by two, capped at
// 25), the serve, coins and story progress, the save loader, the kit shop and the drills passing and failing.
import assert from 'node:assert/strict';
import { createTakraw, CROWD, freshSave, parseSave, rng } from '../.checks/takraw-game.js';
import { CLUBS, DRILLS, SHOES, UPGRADES, STORY, MATES, CALL } from '../.checks/takraw-data.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const run = (g, secs, f) => { for (let i = 0; i < secs * 120; i++) { g.step(1 / 120); if (f && f()) return true; } return false; };
const drain = (g) => g.events.splice(0);
const fresh = (seed = 3, save = freshSave()) => { const g = createTakraw({ seed, save }); return g; };

/* content */
eq(CLUBS.map((c) => c.id), ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin', 'gecko'], 'seven clubs in league order');
ok(CLUBS.every((c) => STORY[c.id] && STORY[c.id].intro.length && STORY[c.id].win.length && STORY[c.id].lose.length), 'every club has a chapter');
eq(DRILLS.map((d) => d.id), ['recv', 'move', 'spike', 'aim', 'block', 'serve'], 'six drills');
eq(MATES.length, 5); eq(SHOES.map((s) => s.cost), [0, 30, 70]); eq(UPGRADES.map((u) => u.costs.slice(0, 3)).slice(0, 5), [[15, 30, 50], [10, 25, 45], [20, 40, 70], [15, 35, 60], [12, 30, 55]], 'the first three levels cost what they always did');
ok(Object.values(CALL).every((a) => a.length), 'Uncle Lim has a line for everything');

/* the serve: we serve first, Enzo tosses and the teammate at the back serves */
{
  const g = fresh(); g.startMatch(CLUBS[1], false);
  eq([g.G.serve, g.G.us, g.G.them, g.G.run], ['us', 0, 0, true], 'a match starts 0–0 with our serve');
  // the toss waits for Space, and the serve plays itself: no timing
  ok(run(g, 3, () => g.snapshot().toss) && !g.snapshot().need, 'the toss waits for Space');
  const s = g.snapshot(); eq(s.ctrl, 'mate', 'the teammate serves'); ok(g.call.startsWith('Your serve: Space to toss'), 'and the call says so');
  g.keyDown('ArrowLeft'); run(g, 1); const m = g.snapshot().me; g.keyUp('ArrowLeft');
  ok(m.x === g.A.mate.x && g.snapshot().toss, 'holding an arrow to aim does not walk the server away');
  g.press(); ok(!g.snapshot().toss && g.snapshot().need?.kind === 'serve', 'Space tosses');
  ok(run(g, 2, () => !g.snapshot().need || g.snapshot().need.kind !== 'serve'), 'and the serve goes over by itself');
  ok(g.G.them === 0, 'not a fault');
  const h = fresh(4); h.startMatch(CLUBS[1], false);
  ok(run(h, 6, () => h.snapshot().need?.kind === 'serve'), 'an idle server tosses by itself after a few seconds');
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
  const t = parseSave(JSON.stringify({ coins: -5.5, shoes: 9, shoesOn: 2.7, knees: 7, tape: -1, ball: '3', mate: 'rat', beaten: [1], drills: 'yes', assist: false, extra: 1 }));
  eq([t.coins, t.shoes, t.shoesOn, t.knees, t.tape, t.ball, t.mate, t.beaten, t.drills, t.assist], [0, 2, 2, 5, 0, 0, 'tupai', {}, false, false], 'clamped, wrong types ignored');
  ok(!('extra' in t), 'unknown keys dropped');
  eq(parseSave(JSON.stringify({ shoes: 1, shoesOn: 2 })).shoesOn, 1, 'cannot wear shoes not bought');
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
  g.setMate('boon'); eq([g.P.mate, g.G.mateNow.id], ['boon', 'boon'], 'swapping teammates off court is immediate');
  g.startMatch(CLUBS[0], false); g.setMate('kopi'); eq(g.G.mateNow.id, 'boon', 'in a match the swap waits for the next rally');
  g.point(true, 'x'); run(g, 2); eq(g.G.mateNow.id, 'kopi', 'and takes effect at the serve');
  g.setSetting('assist', false); eq(g.P.assist, false); g.reset(); eq([g.P.coins, g.P.knees, g.P.mate, g.P.beaten, g.P.assist], [0, 0, 'tupai', {}, false], 'reset erases progress and kit, not settings');
}

/* drills: standing in the ring passes, running away fails, three passes finish the drill */
{
  const g = fresh(7); g.startDrills(0); g.drillsReady(0);
  ok(drain(g).some((e) => e.type === 'drillIntro' && e.i === 0), 'drill 1 introduces itself'); eq(g.G.drill.id, 'recv');
  g.drillStart();
  const hit = () => { const got = g.G.drill.got; ok(run(g, 5, () => g.G.drill.got > got), 'standing in the ring plays the ball by itself'); };
  hit(); eq(g.G.drill.got, 1, 'no button: a pass'); eq(g.call, 'Perfect touch!', 'dead centre of the ring is a perfect touch');
  ok(run(g, 4, () => g.snapshot().need), 'the next ball');
  g.keyDown('ArrowRight'); ok(run(g, 4, () => g.call === 'Too far from the ring'), 'running away: it drops, and the call says why'); g.keyUp('ArrowRight');
  ok(run(g, 3, () => g.call.endsWith('Try again.')), 'the drill says try again'); eq(g.G.drill.got, 1, 'a miss does not count');
  g.events.length = 0; hit(); hit(); eq(g.G.drill.got, 3);
  ok(g.events.some((e) => e.type === 'drillComplete' && e.i === 0) && !g.G.run, 'three passes finish the drill');
  g.drillDone(0); eq(g.G.drill.id, 'move', 'and the next one is set up');
  // standing still when the ball lands away from you is a miss with a reason
  g.drillStart(); ok(run(g, 5, () => /ring/.test(g.call)) && /^(Too far from|Just outside) the ring$/.test(g.call), 'a ball out of reach says how far');
  // the edge of the ring is a good touch, the middle a perfect one
  { const e = fresh(21); e.startDrills(0); e.drillsReady(0); e.drillStart(); run(e, 4, () => e.snapshot().need);
    e.A.enzo.x = e.snapshot().need.x + .6; e.A.enzo.tx = e.A.enzo.x; ok(run(e, 4, () => e.G.drill.got === 1) && e.call === 'Good touch.', 'the edge of the ring is a good touch'); }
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
  const b = fresh(14); b.startDrills(4); b.drillsReady(4); b.drillStart();
  ok(run(b, 6, () => b.snapshot().threat && b.marks().threat?.now), 'the lane turns gold');
  const t = b.snapshot().threat; ok(t.Ts - b.clock > .4, 'well before the kick'); b.A.dora.x = t.x; b.A.dora.tx = t.x; b.press();
  ok(run(b, 3, () => b.G.drill.got === 1) && b.call === 'Stuffed it!', 'a block pressed as soon as it turns gold stuffs it');
}
/* finishing all six drills by playing them pays 15 coins once */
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
  const sprs = ['dora', 'enzo', ...MATES.map((m) => m.spr), ...CLUBS.map((c) => c.spr)];
  const missing = sprs.flatMap((s) => [...POSES, ...(EXTRA_POSES[s] || [])].map((p) => `${s}-${p}`)).filter((f) => !existsSync(new URL(`../public/takraw/${f}.webp`, import.meta.url)));
  eq(missing, [], 'every sprite has every pose');
  const { CROWD_POSES } = await import('../.checks/takraw-game.js');
  eq(CROWD.flatMap((k) => CROWD_POSES.map((p) => `crowd-${k}-${p}`)).filter((f) => !existsSync(new URL(`../public/takraw/${f}.webp`, import.meta.url))), [], 'every spectator has all three poses');
  // the kit looks: Dora and Enzo have every pose of theirs painted in the club and pro kit too
  const { LOOKS, PROPS } = await import('../.checks/takraw-data.js');
  const { posesOf } = await import('../.checks/takraw-game.js');
  eq(LOOKS, ['club', 'pro'], 'two kit looks besides the training kit');
  const lookFiles = ['dora', 'enzo'].flatMap((k) => LOOKS.flatMap((l) => posesOf(k).map((p) => `${k}-${l}-${p}`)));
  eq(lookFiles.length, 66, '66 kit-look frames: Dora 16 poses and Enzo 17, in two looks');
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
      if (g.ticker && /hold ↑ as the ball reaches you for a high set/.test(g.ticker.text)) told = true;
    }
    ok(g.G.sets[kind] > 3 && Object.entries(g.G.sets).every(([k, v]) => k === kind || v === 0), `holding ${hold || 'nothing'} plays ${kind} sets`);
    ok(Ts.length > 3 && Ts.every((t) => Math.abs(t - SETS[kind].T) < .02), `${kind} sets reach Dora in ${SETS[kind].T} s`);
    ok(told, 'the first set of a match explains the choice');
  }
  eq(SETS.normal, { T: 1.05, peak: 3.2, read: 1, stuff: 1, dig: 1 }, 'the normal set is the old set');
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
  const blockAt = (sleeves) => { const b = fresh(14, { ...freshSave(), sleeves }); b.startDrills(4); b.drillsReady(4); b.drillStart();
    run(b, 6, () => b.snapshot().threat && b.marks().threat?.now); const t = b.snapshot().threat;
    b.A.dora.x = t.x + (t.x > 3 ? -.75 : .75); b.A.dora.tx = b.A.dora.x; b.press(); run(b, 3, () => b.G.drill.got === 1 || /^(Press Space as|Get Dora|Jumped)/.test(b.call)); return b.G.drill.got; };
  eq([blockAt(0), blockAt(1)], [0, 1], '0.75 m from the lane: a miss without sleeves, a block with one level');
  for (const drink of [0, 3]) { const g = fresh(2, { ...freshSave(), drink }); g.startMatch(CLUBS[0], false); eq(g.G.meter, drink * .6, `100PLUS level ${drink}: the meter starts at ${drink * .6}`); }
  const g = fresh(1, { ...freshSave(), coins: 1000 }); for (let i = 0; i < 4; i++) { g.buyUpgrade('sleeves'); g.buyUpgrade('drink'); }
  eq([g.P.sleeves, g.P.drink, g.P.coins], [3, 3, 1000 - 110 - 97], 'three levels each');
  const t = parseSave(JSON.stringify({ sleeves: 9, drink: -2 })); eq([t.sleeves, t.drink], [5, 0], 'clamped on load');
  eq(parseSave(JSON.stringify({ coins: 5 })).sleeves, 0, 'an older save loads without them');
}
/* the coach's challenge: one per story week, checked on a win, a star and a bonus the first time */
{
  const { CHALLENGES, ALL_CLUBS } = await import('../.checks/takraw-data.js');
  ok(ALL_CLUBS.every((c) => CHALLENGES[c.id] && CHALLENGES[c.id].txt && CHALLENGES[c.id].n > 0), 'every story week has a challenge');
  const keys = new Set(['margin', 'normal', 'high', 'quick', 'touches', 'perfect', 'digs', 'misses', 'kills', 'drops', 'aces', 'stuffs', 'gunting', 'longest']);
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
  eq(UPGRADES.map((u) => u.id), ['knees', 'tape', 'ball', 'sleeves', 'drink', 'balm', 'milo', 'band']);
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
  eq(UPGRADES.map((u) => h.P[u.id]), UPGRADES.map((u) => u.costs.length), 'every item to its top level, no further');
  for (const m of MATES) for (let i = 0; i < 5; i++) h.trainMate(m.id);
  eq(MATES.map((m) => h.P.train[m.id]), MATES.map(() => TRAIN_COSTS.length), 'every teammate trained three times, no more');
  const all = UPGRADES.reduce((a, u) => a + u.costs.reduce((x, y) => x + y, 0), 0) + MATES.length * TRAIN_COSTS.reduce((x, y) => x + y, 0);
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
  eq(parseSave(JSON.stringify({ train: { tupai: 9, rat: 2, kopi: 'x', mochi: 1.6 }, milo: 7 })).train, { tupai: 3, mochi: 1 }, 'training is validated on load');
  eq(parseSave(JSON.stringify({ milo: 7 })).milo, 3, 'and so are the new items');
  h.reset(); eq([h.P.balm, h.P.milo, h.P.band, h.P.knees, h.P.train], [0, 0, 0, 0, {}], 'reset clears the end-game kit');
}
/* away courts: two season-two weeks are played away, and each court changes one thing */
{
  const { VENUES, VENUE_OF, SEASON2, CHALLENGES } = await import('../.checks/takraw-data.js');
  const { ROOF } = await import('../.checks/takraw-game.js');
  eq(Object.keys(VENUES), ['home', 'voiddeck', 'hall']); eq(VENUES.home.flight, 1); ok(!VENUES.home.lowRoof && !VENUES.voiddeck.lowRoof && VENUES.hall.lowRoof, 'only the hall has a low roof');
  ok(Object.keys(VENUE_OF).every((id) => SEASON2.some((c) => c.id === id)), 'only season-two weeks go away');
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
/* the RNG is the house mulberry32 */
{ const r = rng(1), a = [r(), r(), r()]; ok(a.every((x) => x >= 0 && x < 1) && new Set(a).size === 3); }
console.log(`takraw: ${n} checks passed`);
