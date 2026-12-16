// Takraw · doubles: the draw, the rounds, the cup's life and its save, and the engine with two a side: who is on court,
// who may touch the ball, who covers, what is switched off without a third teammate, and the booking.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DUO, createTakraw, freshSave, parseSave, rng } from '../.checks/takraw-game.js';
import { ALL_CLUBS, RALLY_CALL, SEASONS, VOICE } from '../.checks/takraw-data.js';
import { CLUB_TALK, MOMENTUM, STAT_TALK, BANTER, COLOUR } from '../.checks/takraw-talk.js';
import { animal, draw } from '../.checks/takraw-open.js';
import { CUP, QUICK_PAY, ROUNDS, bookCup, cupRival, cupState, duoClub, duoFits, duoScouting, freshDuo, lossesOf, parseDuo, playedIn, roundOf, startCup } from '../.checks/takraw-doubles.js';
import { duoBot } from './takraw-doubles-bot.mjs';
import { OPEN_KITS } from './takraw-open-bot.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const clubs = SEASONS.flatMap((s) => s.clubs), won = (id) => Object.fromEntries(clubs.slice(0, clubs.findIndex((c) => c.id === id) + 1).map((c) => [c.id, true])), all = won('muskox');

/* the draw and the rounds */
for (const stage of ['heron', 'siamese', 'elephant', 'muskox']) { const b = won(stage); let last = []; const d = freshDuo();
  for (let i = 0; i < 60; i++) { const c = startCup(d, b), ks = c.rivals.map((id) => ALL_CLUBS.find((x) => x.id === id)); assert.ok(ks.length === 4 && ks.every((k) => b[k.id]) && new Set(ks.map(animal)).size === 4, 'four beaten clubs, four animals'); assert.notDeepEqual(c.rivals, last, 'a fresh draw'); last = c.rivals; } n++; }
eq(draw(3, all, [], 'takraw-doubles'), draw(3, all, [], 'takraw-doubles'), 'the same cup number, the same draw'); ok([1, 2, 3, 4, 5].some((i) => draw(i, all, [], 'takraw-doubles').join() !== draw(i, all).join()), 'not the Open’s draw');
for (const c of ALL_CLUBS) for (let r = 0; r < 4; r++) { const k = duoClub(c, r), f = ROUNDS[r].floor; assert.ok(k.p.dig >= f.dig && k.p.spikeT <= f.spikeT && k.p.spikeT >= ROUNDS[r].cap.spikeT && k.p.power === undefined && !k.p.twoHitters && !k.sets && !k.quick, `${c.id} in round ${r}`); assert.ok(duoFits(k.twist) && !/↑ as you press Space|two go up|Either player/.test(k.twist), `${c.id}: ${k.twist}`); } n++;
ok(ALL_CLUBS.every((c) => duoScouting(c).length === 2), 'every club has a style and an answer');
{ const lines = [...Object.values(CLUB_TALK), ...Object.values(MOMENTUM), ...Object.values(COLOUR), BANTER, Object.values(STAT_TALK)].flat().map((t) => t.line).filter(duoFits); ok(lines.length > 100 && !lines.some((l) => /double block|bench|third teammate|substitut/i.test(l)), 'no line left names a bench or a double block'); }

/* the cup: one second chance */
{
  const d = freshDuo(), c = startCup(d, all), W = { us: 11, them: 5 }, L = { us: 9, them: 11 };
  eq([roundOf(c), lossesOf(c), cupState(c), cupRival(c).id], [0, 0, 'on', c.rivals[0]]); bookCup(d, W); bookCup(d, L); eq([roundOf(c), lossesOf(c), cupState(c), cupRival(c).id], [1, 1, 'on', c.rivals[1]], 'a loss: the round again'); eq(playedIn(c, 1), [L]);
  bookCup(d, W); eq(playedIn(c, 1), [L, W]); bookCup(d, W); const b = bookCup(d, W); ok(cupState(c) === 'won' && b.trophy === CUP.coins && d.won === 1, 'four wins is the trophy');
  const c2 = startCup(d, all); bookCup(d, L); bookCup(d, L); ok(cupState(c2) === 'lost' && roundOf(c2) === 0 && d.won === 1 && d.n === 2, 'a second loss ends it');
}
/* the save */
{
  const d = freshDuo(), c = startCup(d, all); bookCup(d, { us: 13, them: 12 }); bookCup(d, { us: 10, them: 12 }); d.told.card = true; d.won = 3;
  const back = (v) => parseSave(JSON.stringify({ ...freshSave(), beaten: all, doubles: v })).doubles; eq(back(d), JSON.parse(JSON.stringify(d)), 'a cup half played comes back as it was');
  eq(parseSave('{}').doubles, undefined, 'an old save has none'); eq(parseDuo([]), undefined); eq(parseDuo('x'), undefined);
  for (const bad of [{ rivals: ['otter'] }, { rivals: ['otter', 'otter', 'boar', 'heron'] }, { rivals: ['otter', 'nobody', 'boar', 'heron'] }, { res: [{ us: 11, them: 10 }] }, { res: [{ us: 40, them: 2 }] }, { res: 'no' }, { res: Array(5).fill({ us: 11, them: 1 }) }, { res: Array(3).fill({ us: 1, them: 11 }) }]) { const r = back({ ...d, cur: { ...c, ...bad } }); assert.ok(r && !r.cur && r.won === 3 && r.told.card, `a broken cup is dropped, the trophies kept (${JSON.stringify(bad).slice(0, 50)})`); } n++;
}

/* ---------- the engine ---------- */
const make = (o = {}, beaten = all) => { const save = { ...freshSave(), beaten, mate: 'kopi', bench: 'lulu', train: { tupai: 5, kopi: 5 }, coins: 100, icebox: 3, ...o }; return { save, g: createTakraw({ seed: 5, save }) }; };
const end = (g, us = true, to = 11) => { let r = null; g.events.length = 0; for (let i = 0; i < to; i++) g.point(us, 'test'); for (let i = 0; i < 1200 && !r; i++) { g.step(1 / 120); r = g.events.find((e) => e.type === 'result'); } return r; };
{
  const l = make({}, won('colugo')); ok(!l.g.duoOpen() && !l.g.startDoubles('otter'), 'locked until the national cup is won'); const h = make({}, won('heron')); ok(h.g.duoOpen() && !h.g.startDoubles('tiger') && !h.g.startDoubles('nobody') && !h.g.startDoubles(), 'then any beaten club, and a cup once it is drawn');
  const { g, save } = make(); ok(g.startDoubles('tiger') && !g.startDoubles('tiger'), 'one match at a time'); eq(Object.keys(g.A), ['dora', 'enzo', 'o1', 'o2'], 'two a side');
  ok(g.G.mateNow.id === '' && g.G.benchNow === '' && !g.subOpen() && !g.dblockOpen() && !g.G.story && !g.G.bo3 && g.G.venue === 'home', 'no teammate, no bench, no double block'); ok(!g.sub() && g.benchLocked(), 'B does nothing');
  const a = createTakraw({ seed: 1, save: { ...freshSave(), beaten: all, mate: 'kopi', train: { kopi: 5 } } }); a.startDoubles('tiger'); const b = createTakraw({ seed: 1, save: { ...freshSave(), beaten: all, mate: 'mochi', train: { mochi: 5 } } }); b.startDoubles('tiger');
  eq([a.blockReach(), a.perfR('dig'), a.setErr(), a.servePerf()], [b.blockReach(), b.perfR('dig'), b.setErr(), b.servePerf()], 'and nobody’s perk');
  for (let i = 0; i < 10; i++) g.point(true, 'test'); ok(!g.G.over && g.matchPoint() && save.coins === 100, '10–0 is match point, and nothing is paid yet'); g.leave();
  ok(save.coins === 100 && !g.G.dbl && Object.keys(g.A).length === 6 && g.mateSel().id === 'kopi', 'leaving costs nothing, and three a side is back');
  g.startDoubles('tiger'); const r = end(g); ok(r.won && r.duo && !r.duo.cup && save.coins === 100 + 22 + QUICK_PAY.win && !save.bests.tiger, 'a quick one pays once, and is not one of the club’s bests'); g.toMenu();
  g.startMatch(clubs[0], true); ok(Object.keys(g.A).length === 6 && g.G.mateNow.id === 'kopi' && g.dblockOpen(), 'the next story match has its teammate and everything else');
}
{
  const { g, save } = make({ stall: 0 }); save.doubles = freshDuo(); const c = startCup(save.doubles, all); ok(g.startDoubles() && g.G.dbl.round === 0 && g.G.club.id === c.rivals[0], 'the cup’s first round'); g.leave(); ok(c.res.length === 0, 'left: not counted');
  g.startDoubles(); let r = end(g, false); ok(!r.won && r.duo.state === 'on' && lossesOf(c) === 1, 'a first loss'); g.toMenu(); g.startDoubles(); ok(g.G.dbl.round === 0 && g.G.dbl.again, 'the same round again');
  for (let i = 0; i < 4; i++) { if (i) { g.toMenu(); assert.ok(g.startDoubles()); assert.equal(g.G.dbl.round, i); if (i === 3) assert.ok(g.events.some((e) => e.type === 'voice' && RALLY_CALL.duoFinal.includes(e.line)), 'Uncle Lim opens the final'); } const c0 = save.coins; r = end(g); assert.equal(save.coins, c0 + 22 + ROUNDS[i].win + (i === 3 ? CUP.coins : 0)); }
  ok(r.duo.state === 'won' && r.duo.trophy === CUP.coins && save.doubles.won === 1 && g.events.some((e) => e.type === 'voice' && RALLY_CALL.duoTrophy.includes(e.line)), 'the trophy'); g.toMenu(); ok(!g.startDoubles(), 'and no fifth round');
  g.reset(); ok(!save.doubles, 'Reset clears it');
}
/* whole matches with the bot: nobody plays the ball twice running, nothing names what is not there, and you keep the kicker */
{
  const poses = new Set(), seen = new Set(), told = new Set(); let spikes = 0, covers = 0, back = 0;
  for (const [i, id] of ['tiger', 'sunbear', 'rooster', 'muskox', 'otter', 'gecko', 'komodo', 'puma'].entries()) {
    const save = { ...freshSave(), ...structuredClone(OPEN_KITS.top5), beaten: all, bench: 'kopi', mate: 'tupai' }, g = createTakraw({ seed: i + 1, save }); g.startDoubles(id); const bot = duoBot(g, 'casual', rng(i + 9)); let done = false, last = null, was = null;
    g.beforeStep = bot;
    for (let k = 0; k < 120 * 1200 && !done; k++) {
      const a = g.snapshot(); g.step(1 / 120); const b = g.snapshot();
      for (const t of [b.need ? '' : '', g.call, g.ticker?.text ?? '']) if (t) told.add(t);
      for (const v of g.viewNow().actors) if (!v.k.startsWith('o')) poses.add(`${v.k} ${v.pose}`); else seen.add(v.pose);
      if (b.threat && !was) { last = null; spikes++; assert.equal(b.ctrl, 'dora', 'Dora blocks'); if (b.dbl.enzo.z < DUO.gap) back++; } was = b.threat;
      if (b.run && !b.need && !b.threat && a.need) last = null;
      if (b.need && a.need && b.need.who !== a.need.who) last = a.need.who; if (b.need && a.need && b.need.Tc !== a.need.Tc) assert.notEqual(b.need.who, a.need.who, 'never twice running');
      if (b.dbl?.cover && !a.dbl?.cover) { covers++; assert.ok(b.ctrl === b.dbl.cover.k && (!a.need || b.ctrl === a.need.who), 'whoever kicked it over is still yours'); }
      for (const e of g.events) { if (e.type === 'result') done = true; if (e.type === 'voice') told.add(e.line); if (e.type === 'replay') told.add(e.label); } g.events.length = 0;
    }
    assert.ok(done, `${id}: the match ends`);
  }
  ok(spikes > 60 && covers > 100 && back / spikes > .8, `a player who runs back is mostly there by the time they set (${back} of ${spikes})`);
  const bad = [...told].filter((t) => /double block|\bbench\b|\bsub\b|undefined|hold ↑,|two go up|third (player|teammate)/i.test(t) || /Tupai|Kopi |Teammate tab/.test(t)); eq(bad, [], 'no call, tip or line names a hidden move or a third player');
  for (const p of ['enzo feed', 'enzo toss', 'enzo serve', 'enzo spike', 'dora set', 'enzo set', 'dora spike', 'dora block', 'enzo dig', 'enzo dive', 'dora dig']) ok(poses.has(p), `${p} is played`); ok(![...poses].some((p) => /kuda|dblock|subin/.test(p)), 'and no pose Dora and Enzo do not have');
}
/* a greedy blocker (the SEA Games sides on) is the one up at the net, never the one at the back; and the feint goes past him */
{
  let cmts = 0, feints = 0; for (const [i, id] of ['saola', 'gaur', 'rooster', 'wombat'].entries()) { const g = createTakraw({ seed: i + 2, save: { ...freshSave(), ...structuredClone(OPEN_KITS.top5), beaten: all } }); g.startDoubles(id); g.beforeStep = duoBot(g, 'casual', rng(i + 40)); let at = 0;
    for (let k = 0; k < 120 * 900 && !g.G.over; k++) { g.step(1 / 120); const c = g.snapshot().need?.cmt; if (c && c.at !== at) { at = c.at; cmts++; const b = g.A[c.k], o = g.A[c.k === 'o1' ? 'o2' : 'o1']; assert.ok(b.z <= o.z, `${id}: the one at the net commits`); } g.events.length = 0; } feints += g.G.st.feints; }
  ok(cmts > 10 && feints > 3, `their blocker commits (${cmts}) and is feinted (${feints})`);
}
/* the lesson: with Enzo left at the net their spike goes deep, and it is said why it dropped */
{
  let told = 0, marks = 0; for (let s = 1; s <= 12 && told < 2; s++) { const g = createTakraw({ seed: s, save: { ...freshSave(), beaten: s % 2 ? won('heron') : all } }); g.startDoubles('otter'); g.beforeStep = duoBot(g, 'casual', rng(s), 'stay'); for (let k = 0; k < 120 * 600 && !g.G.over; k++) { g.step(1 / 120); if (/Nobody at the back/.test(g.call)) { told++; break; } const m = g.marks(); if (m.cover) marks++; g.events.length = 0; } } ok(told > 1 && marks > 0, 'the COVER ring shows, and the empty back court is named');
}
const lines = ['duoOpen', 'duoGap', 'duoFinal', 'duoTrophy'].flatMap((k) => RALLY_CALL[k]); ok(lines.length === 6 && lines.every((t) => VOICE[t] && existsSync('public' + VOICE[t])), 'every new line of Uncle Lim’s is recorded'); ok(existsSync('public/takraw/doubles-trophy.webp'), 'the trophy is painted');
console.log(`takraw doubles: ${n} checks passed`);
