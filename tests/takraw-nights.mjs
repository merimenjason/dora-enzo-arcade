// Takraw · Captain's nights: the twelve, the unlock, the star and its one-time coins, the save, and the engine with a
// night on: first to 7, no Sepak meter, no coins a point, each rule's call when it bites, and leaving for free.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createTakraw, freshSave, parseSave, rng } from '../.checks/takraw-game.js';
import { ALL_CLUBS, CLUBS, RALLY_CALL, VOICE, seasonOf } from '../.checks/takraw-data.js';
import { NIGHT, NIGHTS, NIGHTS_OPEN, RULE_NAME, bookNight, freshNights, nightClub, nightClubOf, nightOf, nightOpen, nightsOpen, parseNights } from '../.checks/takraw-nights.js';
import { night, nightBot } from './takraw-nights-bot.mjs';
import { wonTo } from './takraw-open-bot.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

/* the twelve */
eq(NIGHTS.length, 12, 'twelve nights');
eq(new Set(NIGHTS.map((x) => x.id)).size, 12, 'twelve captains'); eq(new Set(NIGHTS.map((x) => x.rule)).size, 12, 'twelve rules: one new thing a night');
ok(NIGHTS.every((x) => ALL_CLUBS.some((c) => c.id === x.id)), 'every night is a real club');
ok(NIGHTS.every((x, i) => i === 0 || seasonOf(x.id) >= seasonOf(NIGHTS[i - 1].id)), 'in the order the captains are met');
ok(NIGHTS_OPEN === CLUBS[0].id, 'the first night is the first club of the story');
for (const x of NIGHTS) {
  ok(/^[A-Z].*\.$/.test(x.txt) && x.txt.length <= 110 && (x.txt.match(/\. /g) ?? []).length === 0, `${x.id}: the rule is one plain sentence`);
  ok(x.foul.length > 8 && x.why.length > 8 && RULE_NAME[x.rule], `${x.id}: a call, a captain's line and a short name`);
  const c = nightClub(nightClubOf(x), x), f = NIGHT.floor;
  ok(c.twist === x.txt && !c.sets && !c.quick && c.p.dig >= Math.min(f.dig, x.p.dig ?? 1) && c.p.err <= Math.max(f.err, x.p.err ?? 0), `${x.id}: the club plays at night strength with the rule as its twist`);
}

/* the unlock */
ok(!nightsOpen({}) && !nightOpen({}, NIGHTS_OPEN), 'nothing open on a new save');
ok(nightsOpen({ [NIGHTS_OPEN]: true }) && nightOpen({ [NIGHTS_OPEN]: true }, NIGHTS_OPEN) && !nightOpen({ [NIGHTS_OPEN]: true }, NIGHTS[1].id), 'the first captain opens the first night only');
ok(NIGHTS.every((x) => nightOpen(wonTo(x.id), x.id)), 'each night opens when its captain is beaten');
ok(!nightOpen({ nobody: true }, 'nobody') && !nightOf('nobody'), 'no night for a club without one');

/* the star and its coins */
{
  const d = freshNights();
  eq(bookNight(d, 'monitor', false), { star: false, first: false, coins: 0, all: false }, 'a loss: no star, no coins');
  eq(bookNight(d, 'monitor', true), { star: true, first: true, coins: NIGHT.coins, all: false }, 'the first star pays once');
  eq(bookNight(d, 'monitor', true), { star: true, first: false, coins: 0, all: false }, 'a replay pays nothing');
  for (const x of NIGHTS.slice(1, -1)) bookNight(d, x.id, true);
  eq(bookNight(d, NIGHTS[11].id, true).all, true, 'the twelfth star is all of them'); eq(d.stars.length, 12);
}

/* the save */
{
  eq(parseSave('{}').nights, undefined, 'an old save has none');
  const old = { ...freshSave(), coins: 77, beaten: { monitor: true } }; eq(parseSave(JSON.stringify(old)), parseSave(JSON.stringify(old)), 'an old save loads the same');
  ok(!('nights' in parseSave(JSON.stringify(old))), 'and gains no nights field');
  const d = { stars: ['monitor', 'heron'], told: true }; eq(parseSave(JSON.stringify({ ...old, nights: d })).nights, d, 'stars and the told flag come back');
  for (const bad of [null, 3, 'x', [], true]) eq(parseNights(bad), undefined, `a bad field is dropped (${JSON.stringify(bad)})`);
  eq(parseNights({ stars: ['monitor', 'monitor', 'nobody', 4, null, 'lynx'], told: 'yes' }), { stars: ['monitor', 'lynx'], told: false }, 'unknown, repeated and odd stars are dropped');
  eq(parseNights({}), freshNights());
}

/* ---------- the engine ---------- */
const make = (beaten = { monitor: true }, o = {}) => { const save = { ...freshSave(), beaten, coins: 100, ...o }; return { save, g: createTakraw({ seed: 9, save }) }; };
{
  const { g } = make({});
  ok(!g.startNight('monitor') && !g.nightsOpen() && g.G.night === null, 'a locked night does not start');
  const m = make(); ok(!m.g.startNight('heron') && !m.g.startNight('nobody'), 'nor another captain’s');
  ok(m.g.nightsOpen() && m.g.startNight('monitor') && m.g.G.night?.id === 'monitor' && m.g.G.venue === 'voiddeck', 'the first night starts at the void deck');
  ok(!m.g.startNight('monitor'), 'not twice at once');
}
{ const { g } = make(); g.startMatch(ALL_CLUBS[0], false, 'home'); ok(g.G.night === null, 'a quick match has no night'); }
{ /* first to 7, no deuce, no coins a point, no meter */
  const { g, save } = make(); g.startNight('monitor'); const c0 = save.coins;
  ok(g.G.meter === 0, 'no Sepak meter at night');
  for (let i = 0; i < 6; i++) { g.point(true, 'x'); g.point(false, 'y'); }
  ok(g.G.us === 6 && g.G.them === 6 && !g.G.over && g.matchPoint(), '6–6 is match point for both');
  eq(save.coins, c0, 'no coins for points at night');
  g.point(true, 'x'); let r = null; for (let k = 0; k < 120 * 20 && !r; k++) { g.step(1 / 120); for (const e of g.events) if (e.type === 'result') r = e; g.events.length = 0; }
  ok(r && r.night && g.G.us === 7 && g.G.them === 6, '7–6 wins it: first to 7, no deuce');
  eq([r.night.star, r.night.first, r.night.coins, save.coins - c0, save.nights.stars], [true, true, NIGHT.coins, NIGHT.coins, ['monitor']], 'the star and its coins, booked');
  ok(!r.stall && !r.bus && !r.trophy && r.newBest.length === 0, 'nothing else is booked');
  ok(g.G.night && g.G.night.id === 'monitor', 'the result card still knows the night');
  g.toMenu(); ok(g.G.night === null, 'the menu clears it');
  g.startNight('monitor'); for (let i = 0; i < 7; i++) g.point(true, 'x'); r = null; for (let k = 0; k < 120 * 20 && !r; k++) { g.step(1 / 120); for (const e of g.events) if (e.type === 'result') r = e; g.events.length = 0; }
  eq([r.night.star, r.night.first, r.night.coins, save.coins - c0], [true, false, 0, NIGHT.coins], 'a replay wins again and pays nothing');
}
{ /* a loss */
  const { g, save } = make(); g.startNight('monitor'); const c0 = save.coins; for (let i = 0; i < 7; i++) g.point(false, 'y'); let r = null;
  for (let k = 0; k < 120 * 20 && !r; k++) { g.step(1 / 120); for (const e of g.events) if (e.type === 'result') r = e; g.events.length = 0; }
  eq([r.won, r.night.star, r.night.coins, save.coins - c0, save.nights?.stars ?? []], [false, false, 0, 0, []], 'a loss books no star and no coins');
}
{ /* leaving costs nothing */
  const { g, save } = make(); g.startNight('monitor'); g.point(true, 'x'); g.point(true, 'x'); const c0 = save.coins; g.leave();
  ok(g.G.night === null && save.coins === c0 && !(save.nights?.stars.length), 'leaving a night books nothing');
}
{ /* the told flag, and Reset */
  const { g, save } = make(); g.markNights(); eq(save.nights, { stars: [], told: true }, 'the first night is explained once');
  g.startNight('monitor'); g.reset(); ok(g.G.night === null && g.P.nights === undefined, 'Reset clears the nights');
}
/* each rule bites: a bot ignoring it breaks it, the referee calls it, and the point is theirs */
for (const x of NIGHTS) {
  let m = null; for (let s = 1; s <= 8 && !(m && m.fouls); s++) m = night(x.id, 'ignore', s);
  ok(m.fouls > 0 && m.log.some((l) => l.startsWith('-') && l.includes(x.foul)), `${x.id}: the ${x.rule} rule bites with its call`);
}
{ /* the call, the whistle and the strip's data when it bites */
  const save = { ...freshSave(), beaten: { monitor: true }, coins: 0 }, g = createTakraw({ seed: 3, save }); g.startNight('monitor'); g.beforeStep = nightBot(g, 'noBlock', 'ignore', 'casual', rng(3));
  const calls = new Set(), sfx = new Set(), voice = new Set(g.events.filter((e) => e.type === 'voice').map((e) => e.line)); let fouls = 0;
  for (let k = 0; k < 120 * 60 * 6 && !fouls; k++) { g.step(1 / 120); if (g.call) calls.add(g.call); for (const e of g.events) { if (e.type === 'sfx') sfx.add(e.n); if (e.type === 'voice') voice.add(e.line); } g.events.length = 0; fouls = g.G.night?.fouls ?? 0; }
  for (let k = 0; k < 120 * 2; k++) { g.step(1 / 120); if (g.call) calls.add(g.call); for (const e of g.events) { if (e.type === 'voice') voice.add(e.line); } g.events.length = 0; }
  ok(fouls === 1 && [...calls].some((c) => c.includes(nightOf('monitor').foul)) && sfx.has('whistle'), 'a block at the no-blocking night: the whistle and the call');
  ok(voice.has(RALLY_CALL.nightOpen[0]) && g.snapshot().night?.fouls === 1, 'Uncle Lim opens the night, and the snapshot counts the broken rule');
}
{ /* nothing on court talks about what a night switches off */
  const told = new Set(); let meter = 0;
  for (const x of NIGHTS.slice(0, 4)) { const save = { ...freshSave(), beaten: wonTo(x.id) }, g = createTakraw({ seed: 4, save }); g.startNight(x.id); g.beforeStep = nightBot(g, x.rule, 'play', 'casual', rng(4)); let done = false;
    for (let k = 0; k < 120 * 60 * 8 && !done; k++) { g.step(1 / 120); meter = Math.max(meter, g.G.meter); if (g.call) told.add(g.call); if (g.ticker?.text) told.add(g.ticker.text); for (const e of g.events) { if (e.type === 'result') done = true; if (e.type === 'voice') told.add(e.line); } g.events.length = 0; } }
  eq([...told].filter((t) => /Gunting|Sepak meter|deuce|win by two|\bsub\b|undefined/i.test(t)), [], 'no call, tip or line names the meter, the Gunting, deuce or a sub'); eq(meter, 0, 'and the meter stays empty');
}
/* Uncle Lim's night lines are recorded */
for (const k of ['nightOpen', 'nightRule', 'nightStar', 'nightAll']) {
  ok(RALLY_CALL[k]?.length >= 1, `${k}: lines`);
  for (let i = 0; i < RALLY_CALL[k].length; i++) { const f = VOICE[`r-${k}-${i}`] ?? `/takraw/voice/r-${k}-${i}.mp3`; ok(existsSync('public' + f), `${k} ${i}: recorded`); }
}
console.log(`takraw nights: ${n} checks passed`);
