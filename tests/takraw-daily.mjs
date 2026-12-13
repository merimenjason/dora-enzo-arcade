// Takraw · Daily rally: run by `npm test` and `npm run test:takraw` against the compiled engine. The day's match from
// the Singapore date (same date, same match; spread over a year), the SG-midnight boundary, a game to 11, the paid go
// and practice, leaving, the streak (wins, losses, missed days, two plays a day, month and year rollover), the save
// loader and old saves, and that every other mode is untouched.
import assert from 'node:assert/strict';
import { createTakraw, freshSave, parseSave, rng } from '../.checks/takraw-game.js';
import { CLUBS } from '../.checks/takraw-data.js';
import { addDays, countdown, dailyOf, dailyRng, DAILY_CAP, DAILY_CLUBS, DAILY_GOAL, DAILY_GOALS, DAILY_LOSS, DAILY_TARGET, DAILY_VENUES, DAILY_WIN, fmtDate, freshDaily, isPaid, nextOpenAt, parseDaily, recordDay, sgDate, shareLine, streakNow, week, weekday } from '../.checks/takraw-daily.js';
const PINNED = ['2026-12-11 macaque hall drops 3511783020', '2026-12-12 otter voiddeck quick 3305956999', '2026-12-13 gecko home gunting 2690876990', '2027-01-01 macaque voiddeck drops 3000779923'];
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const run = (g, secs, f) => { for (let i = 0; i < secs * 120; i++) { g.step(1 / 120); if (f && f()) return true; } return false; };
const drain = (g) => g.events.splice(0);
const at = (iso) => Date.parse(iso);

/* dates: Singapore time, midnight rollover, whatever the machine's own time zone */
{
  eq(sgDate(at('2026-12-11T23:59:59+08:00')), '2026-12-11', '23:59:59 in Singapore is still the 11th');
  eq(sgDate(at('2026-12-12T00:00:00+08:00')), '2026-12-12', 'midnight in Singapore is the 12th');
  eq(sgDate(at('2026-12-11T15:59:59Z')), '2026-12-11', '15:59:59 UTC is still the 11th in Singapore');
  eq(sgDate(at('2026-12-11T16:00:00Z')), '2026-12-12', '16:00 UTC is already the 12th in Singapore');
  eq(sgDate(at('2026-12-11T20:00:00-05:00')), '2026-12-12', 'evening in New York is the next morning in Singapore');
  eq(nextOpenAt(at('2026-12-11T09:30:00+08:00')), at('2026-12-12T00:00:00+08:00'), 'the next daily opens at SG midnight');
  eq(nextOpenAt(at('2026-12-11T23:59:59+08:00')) - at('2026-12-11T23:59:59+08:00'), 1000, 'one second before midnight');
  eq(countdown(at('2026-12-11T18:48:00+08:00'), at('2026-12-12T00:00:00+08:00')), '5 h 12 min');
  eq(countdown(0, 750e3), '12 min 30 s'); eq(countdown(0, 40e3), '40 s'); eq(countdown(5, 0), '0 s');
  eq([addDays('2026-12-31', 1), addDays('2027-03-01', -1), addDays('2028-03-01', -1), addDays('2026-12-11', -6)], ['2027-01-01', '2027-02-28', '2028-02-29', '2026-12-05'], 'day arithmetic over months, years and a leap day');
  eq(weekday('2026-12-13'), 0, '13-12-2026 is a Sunday'); eq(fmtDate('2026-12-11'), '11-12-2026', 'dd-mm-yyyy');
  // the random stream is the house mulberry32
  const a = rng(77), b = dailyRng(77); ok(Array.from({ length: 50 }, () => a() === b()).every(Boolean), 'the daily picker uses the engine\'s mulberry32');
}

/* today's match: the same date gives the same match; over a year every club, court and goal turns up */
{
  const d1 = dailyOf('2026-12-11'), d2 = dailyOf('2026-12-11');
  eq([d1.club.id, d1.venue, d1.goal.stat, d1.seed], [d2.club.id, d2.venue, d2.goal.stat, d2.seed], 'one date, one match');
  // pinned, so a later change (new clubs, courts or goals) can never move a day that is already set
  const pin = ['2026-12-11', '2026-12-12', '2026-12-13', '2027-01-01'].map((d) => { const x = dailyOf(d); return `${d} ${x.club.id} ${x.venue} ${x.goal.stat} ${x.seed}`; });
  eq(pin, PINNED, 'pinned days keep their match');
  const days = Array.from({ length: 365 }, (_, i) => dailyOf(addDays('2027-01-01', i)));
  const count = (f) => days.reduce((m, d) => { const k = f(d); m[k] = (m[k] || 0) + 1; return m; }, {});
  const clubs = count((d) => d.club.id), venues = count((d) => d.venue), goals = count((d) => d.goal.stat), seeds = new Set(days.map((d) => d.seed));
  console.log('365 days:', JSON.stringify(clubs), JSON.stringify(venues), JSON.stringify(goals));
  eq(Object.keys(clubs).sort(), [...DAILY_CLUBS, 'gecko'].sort(), 'all seven season-one clubs turn up');
  ok(Object.values(clubs).every((c) => c >= 51 && c <= 53), 'no club is starved or bunched: 51 to 53 days a year each (the year starts and ends mid-week)');
  for (let w = 0; w < 50; w++) { const mon = addDays('2027-01-04', w * 7); eq(new Set(Array.from({ length: 7 }, (_, i) => dailyOf(addDays(mon, i)).club.id)).size, 7, `every club once in the week of ${mon}`); }
  eq(clubs.gecko, days.filter((d) => weekday(d.date) === 0).length, 'the Geckos are the Sunday final, and only on Sundays');
  ok(days.every((d) => (weekday(d.date) === 0) === (d.club.id === 'gecko')), 'every Sunday and no other day');
  ok(DAILY_VENUES.every((v) => venues[v] >= 121 && venues[v] <= 122), 'every court a third of the days');
  ok(DAILY_GOALS.every((g) => goals[g.stat] >= 25), 'every goal turns up (25+ days a year each; high sets give way under the hall roof)');
  ok(!days.some((d) => d.venue === 'hall' && d.goal.stat === 'high'), 'no high-set goal under the hall\'s low roof');
  ok(seeds.size >= 360, 'the dice differ from day to day');
  const month = Array.from({ length: 30 }, (_, i) => dailyOf(addDays('2026-12-01', i)));
  ok(new Set(month.map((d) => d.club.id)).size >= 6 && new Set(month.map((d) => d.venue)).size === 3, 'a month sees most clubs and every court');
}

const day = dailyOf('2026-12-14');   // a Monday
const fin = (g) => { run(g, 3); return drain(g).find((e) => e.type === 'result'); };

/* a game to 11, win by two, capped at 13; every other mode keeps 21 and 25 */
{
  const g = createTakraw({ seed: 3 }); g.startMatch(day.club, false, undefined, day); drain(g);
  eq([g.G.club.id, g.G.venue, g.G.story, g.G.daily.paid], [day.club.id, day.venue, false, true], 'the daily plays the day\'s club at the day\'s court, and the first go pays');
  ok(g.P.daily.started === day.date, 'the go counts from the start');
  while (g.G.us < 10) g.point(true, 'x'); while (g.G.them < 10) g.point(false, 'x');
  ok(!g.G.over && g.ticker.text === 'Ten all. Must win by two!', '10–10 is deuce');
  g.point(true, 'x'); ok(!g.G.over, '11–10 is not over');
  g.point(false, 'x'); g.point(true, 'x'); g.point(false, 'x'); eq([g.G.us, g.G.them, g.G.over], [12, 12, false], '12–12 plays on');
  g.point(true, 'x'); eq([g.G.us, g.G.them, g.G.over], [DAILY_CAP, 12, true], 'capped at 13: 13–12 wins');
  const h = createTakraw({ seed: 3 }); h.startMatch(day.club, false, undefined, day); for (let i = 0; i < 11; i++) h.point(true, 'x');
  ok(h.G.over && h.G.us === DAILY_TARGET, '11–0 is over');
  const q = createTakraw({ seed: 3 }); q.startMatch(CLUBS[0], false); for (let i = 0; i < 11; i++) q.point(true, 'x');
  ok(!q.G.over && q.G.daily === null, 'a quick match still goes to 21');
}

/* the paid go: 2 a point, a win bonus and the goal bonus, booked at the last point; practice pays nothing */
{
  const P = freshSave(), g = createTakraw({ seed: 4, save: P });
  g.startMatch(day.club, false, undefined, day); drain(g);
  for (let i = 0; i < 11; i++) g.point(true, 'x');
  ok(P.daily.days[day.date] && P.daily.started === '', 'booked the moment the last point lands');
  const r = fin(g); ok(r.won && r.daily.paid, 'a paid win');
  const goal = day.goal.stat === 'margin';   // 11–0 meets a win-by goal; nothing else was played
  eq(r.daily.goal, goal, 'the goal is checked'); eq(P.coins, 22 + DAILY_WIN + (goal ? DAILY_GOAL : 0), 'points, the win bonus and the goal bonus');
  eq([r.daily.streak, r.daily.best], [1, 1], 'a streak of one');
  eq(P.daily.days[day.date], { r: 'won', us: 11, them: 0, goal, coins: P.coins }, 'the day\'s result');
  ok(!P.bests[day.club.id] && !P.beaten[day.club.id], 'a daily sets no club bests and no league progress');
  // a second go the same day is practice: no coins at all, the day's result stays, the day's best still counts
  const c0 = P.coins; g.startMatch(day.club, false, undefined, day); drain(g); ok(!g.G.daily.paid, 'the second go is practice');
  for (let i = 0; i < 11; i++) g.point(false, 'x'); const r2 = fin(g);
  ok(!r2.won && !r2.daily.paid && r2.daily.coins === 0 && P.coins === c0, 'practice pays nothing, win or lose');
  eq(P.daily.days[day.date].r, 'won', 'and does not change the day');
  // a loss on the paid go pays the points and a little
  const Q = freshSave(), l = createTakraw({ seed: 5, save: Q }); l.startMatch(day.club, false, undefined, day);
  for (let i = 0; i < 4; i++) l.point(true, 'x'); for (let i = 0; i < 11; i++) l.point(false, 'x');
  const rl = fin(l); ok(!rl.won && rl.daily.paid, 'a paid loss'); eq(Q.coins, 8 + DAILY_LOSS, 'points and the loss bonus');
  eq([Q.daily.days[day.date].r, Q.daily.streak], ['lost', 0], 'booked as lost');
  // the goal mid-match and its ticker
  const gm = createTakraw({ seed: 6 }); gm.startMatch(day.club, false, undefined, { ...day, goal: DAILY_GOALS.find((x) => x.stat === 'aces') });
  for (let i = 0; i < 3; i++) gm.point(true, 'Ace!', { kind: 'ace' }); run(gm, 1.8);
  eq(gm.ticker.text, 'Today\'s goal done!', 'the ticker cheers the goal');
  eq(gm.snapshot().daily.got, 3, 'and the snapshot counts it');
}

/* leaving: the paid go burns (booked as left, a loss) whether from the pause menu or by closing the page */
{
  const P = freshSave(), g = createTakraw({ seed: 7, save: P }); g.startMatch(day.club, false, undefined, day);
  g.point(true, 'x'); g.leave();
  eq(P.daily.days[day.date], { r: 'left', us: 1, them: 0, goal: false, coins: 2 }, 'Leave books the go as left');
  ok(!isPaid(P.daily, day.date), 'and the next go that day is practice');
  const S = freshSave(), h = createTakraw({ seed: 8, save: S }); h.startMatch(day.club, false, undefined, day); h.point(true, 'x');
  const loaded = parseSave(JSON.stringify(S));   // the page closed mid-match: the save still says a go is in progress
  eq([loaded.daily.days[day.date]?.r, loaded.daily.started, loaded.coins], ['left', '', 2], 'a reload books it as left; the points already won are kept');
  const T = freshSave(), k = createTakraw({ seed: 9, save: T }); k.startMatch(day.club, false, undefined, day); k.leave(); k.startMatch(day.club, false, undefined, day); k.leave();
  eq(Object.keys(T.daily.days), [day.date], 'leaving practice books nothing new');
}

/* the streak: wins in a row, a loss, a missed day, two plays a day, month and year rollover */
{
  const d = freshDaily(), W = (date) => recordDay(d, date, { r: 'won', us: 11, them: 3, goal: false, coins: 30 }), L = (date) => recordDay(d, date, { r: 'lost', us: 3, them: 11, goal: false, coins: 9 });
  W('2026-12-29'); W('2026-12-30'); W('2026-12-31'); W('2027-01-01');
  eq([d.streak, d.best, d.last], [4, 4, '2027-01-01'], 'four in a row over the new year');
  ok(!W('2027-01-01') && d.streak === 4, 'a second booking of a day changes nothing');
  eq(streakNow(d, '2027-01-02'), 4, 'still alive the next day, before it is played');
  eq(streakNow(d, '2027-01-03'), 0, 'a missed day breaks it');
  W('2027-01-03'); eq([d.streak, d.best], [1, 4], 'and the next win starts again at 1');
  L('2027-01-04'); eq([d.streak, streakNow(d, '2027-01-04'), d.best], [0, 0, 4], 'a loss ends it; the best stays');
  W('2027-01-05'); W('2027-01-06'); eq(d.streak, 2, 'a new run');
  const m = freshDaily(); for (const date of ['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-28', '2027-03-01']) recordDay(m, date, { r: 'won', us: 11, them: 0, goal: true, coins: 35 });
  eq([m.streak, m.best], [2, 3], 'month ends: 30, 31 January and 1 February run on; 28 February and 1 March run on');
  const row = week(d, '2027-01-07');
  eq(row.map((c) => c.r), ['won', 'missed', 'won', 'lost', 'won', 'won', 'open'], 'the 7-day row: won, lost, missed, and today still open');
  eq(row.map((c) => c.wd), ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu']);
  eq(week(freshDaily(), '2027-01-07').map((c) => c.r).join(), 'none,none,none,none,none,none,open', 'a new player has nothing missed');
  eq(week(m, '2027-03-04').map((c) => c.r).join(), 'missed,missed,won,won,missed,missed,open', 'after the first go, days without one are missed');
  const old = freshDaily(); for (let i = 0; i < 90; i++) recordDay(old, addDays('2026-01-01', i), { r: 'won', us: 11, them: 0, goal: false, coins: 1 });
  ok(Object.keys(old.days).length <= 61 && old.streak === 90, 'old days are pruned, the streak is kept as a number');
  // the engine books the streak too, across two days, with a practice go in between
  const P = freshSave(), g = createTakraw({ seed: 10, save: P });
  for (const date of ['2026-12-14', '2026-12-14', '2026-12-15']) { const x = dailyOf(date); g.startMatch(x.club, false, undefined, x); for (let i = 0; i < 11; i++) g.point(true, 'x'); fin(g); }
  eq([P.daily.streak, P.daily.best, Object.keys(P.daily.days).length], [2, 2, 2], 'two days, three plays: a streak of two');
  eq(shareLine(dailyOf('2026-12-15'), P.daily.days['2026-12-15'], 2), `Takraw daily 15-12-2026 · ${dailyOf('2026-12-15').club.short} · won 11–0 · goal ${P.daily.days['2026-12-15'].goal ? '✓' : '✗'} · streak 2`, 'the share line');
}

/* a match in progress at midnight belongs to the day it started */
{
  const P = freshSave(), g = createTakraw({ seed: 11, save: P }); const x = dailyOf('2026-12-14');
  g.startMatch(x.club, false, undefined, x); for (let i = 0; i < 5; i++) g.point(true, 'x');
  // (the page passes the day in at the start; it never asks the engine for the date again)
  for (let i = 0; i < 6; i++) g.point(true, 'x'); fin(g);
  ok(P.daily.days['2026-12-14'] && !P.daily.days['2026-12-15'], 'booked on the day it started');
  ok(isPaid(P.daily, '2026-12-15'), 'and the next day\'s go is still fresh');
}

/* the same dice for everyone: a daily replays exactly, even after other matches on the same engine */
{
  const bot = (g) => { const r = rng(5); g.beforeStep = () => { const s = g.snapshot(); if (s.toss && r() < .02) g.press(); if (s.need && s.need.kind === 'spike' && !s.need.swung && r() < .05) g.press(); }; };
  const play = (pre) => { const g = createTakraw({ seed: pre ? 99 : 1 });
    if (pre) { g.startMatch(CLUBS[3], false, 'voiddeck'); run(g, 40); g.leave(); g.keyDown('ArrowLeft'); }
    bot(g); g.startMatch(day.club, false, undefined, day); run(g, 90); return g.G.log.join('|') + ' ' + g.G.us + '-' + g.G.them; };
  const a = play(false), b = play(true);
  ok(a.length > 20, 'some points were played'); eq(a, b, 'a daily plays the same after another match on the engine');
  const c = (() => { const g = createTakraw({ seed: 1 }); bot(g); const o = dailyOf('2026-12-15'); g.startMatch(o.club, false, undefined, o); run(g, 90); return g.G.log.join('|'); })();
  ok(c !== a.split(' ')[0], 'another day plays differently');
}

/* the save: old saves load unchanged, the daily field is read field by field */
{
  const old = { coins: 40, beaten: { monitor: true }, bests: {} };
  const P = parseSave(JSON.stringify(old)); ok(!('daily' in P) && P.coins === 40, 'an old save loads with no daily');
  eq(parseSave(JSON.stringify({ ...old, daily: 'nonsense' })).daily, undefined, 'a broken daily field is ignored');
  const d = parseDaily({ days: { '2026-12-10': { r: 'won', us: 11, them: 4, goal: true, coins: 35 }, 'bad': { r: 'won' }, '2026-02-30': { r: 'won' }, '2026-12-09': { r: 'maybe' } }, streak: 3.7, last: '2026-12-10', best: 1, started: '', top: { date: '2026-12-10', us: 11, them: 4 } });
  eq(Object.keys(d.days), ['2026-12-10'], 'only real dates with a known result are kept');
  eq([d.streak, d.best], [3, 3], 'numbers floored, and the best is at least the streak');
  eq(parseDaily({ streak: 5 }).streak, 0, 'a streak with no last win is no streak');
  const g = createTakraw({ save: parseSave(JSON.stringify({ ...old, daily: d })) }); g.reset(); ok(!('daily' in g.P), 'Reset clears the daily');
  ok(DAILY_GOALS.every((x) => x.txt && x.short && x.n > 0), 'every goal has words');
}

/* Champions daily (endgame, Seasons 3–9): separate save & streak, deterministic, standard daily untouched */
{
  const { CHAMP_CLUBS, CHAMP_GOALS, CHAMP_GOAL, CHAMP_VENUES, CHAMP_WIN, champDailyOf } = await import('../.checks/takraw-daily.js');
  const cd = champDailyOf('2026-12-14');
  ok(cd.tier === 'champions' && CHAMP_CLUBS.includes(cd.club.id) && CHAMP_VENUES.includes(cd.venue) && CHAMP_GOALS.includes(cd.goal), 'Champions daily picks from Seasons 3–9 clubs, arenas and pro goals');
  eq(cd, champDailyOf('2026-12-14'), 'same date gives the same Champions daily');
  const P = freshSave(), g = createTakraw({ seed: 3, save: P });
  g.startMatch(cd.club, false, undefined, cd);
  for (let i = 0; i < 11; i++) g.point(true, 'x', { kind: 'gunting' });
  const r = fin(g);
  ok(r && r.won && r.daily?.tier === 'champions' && r.daily.bonus === CHAMP_WIN, 'Champions daily pays its win bonus');
  ok(P.champDaily?.days['2026-12-14']?.r === 'won' && !P.daily, 'Champions daily books to P.champDaily without touching P.daily');
  ok(shareLine(cd, P.champDaily.days['2026-12-14'], 1).startsWith('Takraw champions daily 14-12-2026'), 'Champions share line has its own prefix');
  const reloaded = parseSave(JSON.stringify(P));
  ok(reloaded.champDaily?.days['2026-12-14']?.r === 'won', 'P.champDaily survives save/reload');
  const gr = createTakraw({ save: reloaded }); gr.reset(); ok(!('champDaily' in gr.P), 'Reset clears champDaily');
  ok(CHAMP_GOAL > DAILY_GOAL && CHAMP_GOALS.every((x) => x.stat !== 'high' && x.stat !== 'feints'), 'Champions goals work on every club and roof');
}

console.log(`takraw daily: ${n} checks passed`);
