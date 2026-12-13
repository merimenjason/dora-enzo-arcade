// Takraw bots: a human-ish player drives the compiled engine in Node, quick matches against every club, with the same
// casual and idle logic as the prototype's browser bot (reaction delay, position noise, block timing noise, late blocks
// against fakes, random aim); touches play themselves, so the toss, the spike call and the block are its only presses. Run by `npm test` with --quick.
//   node tests/takraw-bot.mjs [--quick] [--season2] [--club 0,3] [--seeds N] [--profile casual|good|idle] [--idle]
//     [--kit mid|pro] [--venue home|voiddeck|hall|story] [--sunback 0..1] [--shoes N] [--daily [--days N] [--from YYYY-MM-DD]]
//     [--season3] [--mate tukae] [--season4 [--kuda 0..1]] [--season5 [--dive 0..1]] [--season6 [--dblock 0..1] [--dblock-drops]]
//     [--season7 [--timeout 0|1] [--clipboard 0..3]] [--season8 [--feint 0..1] [--oakley 0..3]] [--season9 [--bench 0|1] [--icebox 0..3]]
//     [--stall 0..3] [--bus 0..3]
// --daily plays the daily rally instead: one game to 11 a day for N days from a fixed date (never today, so CI is
// stable), each on the day's club, court and dice, and checks wins, minutes and coins a minute against the story.
// --season3 plays the three cup rounds as the story plays them: best of three sets to 11, at the stadium, from a save
// with both seasons won; the score printed is in sets, and each run reports the minutes and the coach's challenges met.
// --season4 plays the four weeks of the ASEAN club invitational where the story plays them (games to 21), from a save
// with the cup won. The bot serves the kuda on a share of its serves (--kuda, 1 by default): it presses Space a second
// time 12 to 15 ticks (0.10–0.125 s) after the gold ring shows, plus its usual timing noise, so a press can come early.
// --season5 plays the four weeks of the island tour where the story plays them, from a save with the invitational won.
// It serves the kuda as --season4 does, and dives on a share of the blue dive rings (--dive, 1 by default): Space 8 to
// 14 ticks (0.07–0.12 s) after the ring lights, plus its usual timing noise, so a press can come early or late.
// --season6 plays the four weeks of the World Cup where the story plays them, from a save with the island tour won. It
// serves the kuda and dives as --season5 does, and holds ↑ for the double block on a share of its blocks (--dblock, 1 by
// default), never against a soft drop Uncle Lim has called (--dblock-drops: against those too, a careless player).
// --season7 plays the four weeks of the King's Cup where the story plays them, from a save with the World Cup won. It
// serves the kuda, dives and double blocks as --season6 does, and calls its one timeout (--timeout, 1 by default) the
// first time it is three points behind, or at 12–12 or later if level or behind (no dice); --clipboard N owns the
// coach's clipboard at level N.
// --season8 plays the four weeks of the SEA Games where the story plays them, from a save with the King's Cup won. It
// does everything --season7 does, and feints on a share of the spikes their blocker commits to (--feint, .7 by
// default): it sees him jump, waits its reaction time plus its timing noise, and taps the arrow for another lane, so a
// slow tap is too late (a normal spike into his block); --oakley N owns the Oakley glasses at level N.
// --season9 plays the four weeks of the Asian Games where the story plays them (best of three sets to 11), from a save
// with the SEA Games won. It does everything --season8 does, and plays the bench as the story's dialogue says: the
// teammate for set one on court, the one for set two on the bench, and in each set break where the club changes to a
// style the bench answers, it presses the Sub button (no dice). --bench 0 plays the set-one teammate all match with no
// bench, to see what the bench is worth; --icebox N owns the ice box at level N; --mate X puts X on court, no bench.
// --kit mid plays with the kit a player has by season two (Asics, level 2 of the first five upgrades); --venue picks the
// court (`story` plays each week where the league plays it, the default with --season2); --sunback is the share of
// spike calls the bot makes with X, early enough to count. --kit pro is the end-game kit a player has once the
// league is won (Mizuno, level 3 of the first five upgrades, Tiger Balm, MILO and the headband at 1). --shoes N wears
// SHOES[N] (owned for the match: a side-grade is added to `pairs`), so each pair can be set against Mizuno. --stall N
// owns the kopi stall at level N (5% more coins a level from every match), to check coins a minute with it; --bus N
// owns the team bus (5% more a level from away matches). --kit max is everything at its top level once the King's Cup is
// won (the gold levels, training 7 with Lulu at 5, the match-day bag and the clubhouse at 3), so finals stay matches.
import assert from 'node:assert/strict';
import { createTakraw, freshSave, rng } from '../.checks/takraw-game.js';
import { ASEAN, ASIA, CLUBS as S1, CUP, ISLANDS, KINGS, SEA, WORLD, LADDER, SEASON2, SHOES, VENUE_OF } from '../.checks/takraw-data.js';
import { addDays, dailyOf, DAILY_GOALS } from '../.checks/takraw-daily.js';

const season2 = process.argv.includes('--season2'), season3 = process.argv.includes('--season3'), season4 = process.argv.includes('--season4'), season5 = process.argv.includes('--season5'), season6 = process.argv.includes('--season6'), season7 = process.argv.includes('--season7'), season8 = process.argv.includes('--season8'), season9 = process.argv.includes('--season9'), CLUBS = season9 ? ASIA : season8 ? SEA : season7 ? KINGS : season6 ? WORLD : season5 ? ISLANDS : season4 ? ASEAN : season3 ? CUP : season2 ? SEASON2 : S1;
/** the kit a player has by season two: Asics and level 2 of the first five upgrades, about 260 coins of the 500 or so season one pays */
export const KITS = { none: {}, mid: { shoes: 1, shoesOn: 1, knees: 2, tape: 2, ball: 2, sleeves: 2, drink: 2 },
  pro: { shoes: 2, shoesOn: 2, knees: 3, tape: 3, ball: 3, sleeves: 3, drink: 3, balm: 1, milo: 1, band: 1 },
  /** everything at its top level before the King's Cup gear (levels 5 and 3, training 5, the home court and the season kit at 3) */
  top5: { shoes: 2, shoesOn: 2, knees: 5, tape: 5, ball: 5, sleeves: 5, drink: 5, balm: 3, milo: 3, band: 3, leds: 3, stand: 3, stall: 3, pads: 3, gloves: 3, clipboard: 3,
    train: { tupai: 5, kopi: 5, mochi: 5, lulu: 5, boon: 5, tukae: 5, wichien: 5, batu: 5, haneul: 5 } },
  /** everything at its top level once the King's Cup is won: the gold levels 6 and 7, training 7 (Lulu 5), the match-day bag and the clubhouse at 3 */
  max: { shoes: 2, shoesOn: 2, knees: 7, tape: 5, ball: 7, sleeves: 7, drink: 7, balm: 3, milo: 3, band: 3, leds: 3, stand: 3, stall: 3, pads: 3, gloves: 3, clipboard: 3,
    patches: 3, watch: 3, towel: 3, gym: 3, physio: 3, bus: 3, oakley: 3, icebox: 3, train: { tupai: 7, kopi: 7, mochi: 7, lulu: 5, boon: 7, tukae: 7, wichien: 7, batu: 7, haneul: 7, henning: 7, bima: 7 } } };
/** season nine's bench as the story's dialogue plays it: [on court, on the bench, the sets a sub opens with] */
export const S9_PLAN = { markhor: ['batu', 'wichien', [2, 3]], loris: ['henning', 'kopi', [2, 3]], goldmonkey: ['bima', 'haneul', [2, 3]], snowmonkey: ['wichien', 'batu', [2]] };
/* `--plan court,bench,2+3` tries another court and bench pair for the club (for tuning) */
if (process.argv.includes('--plan')) { const [m, b, ss] = process.argv[process.argv.indexOf('--plan') + 1].split(','); const c = Object.keys(S9_PLAN)[+(process.argv[process.argv.indexOf('--club') + 1] || 0)]; S9_PLAN[c] = [m, b, ss.split('+').map(Number)]; }
/** the save fields that wear SHOES[i] (and own it) */
export const wear = (i) => i == null || Number.isNaN(i) ? {} : i < LADDER ? { shoes: i, shoesOn: i } : { shoes: LADDER - 1, shoesOn: i, pairs: [SHOES[i].look] };

export const PROF = { casual: { react: .35, sd: .085, pos: .35, lateBlock: .6 }, good: { react: .22, sd: .045, pos: .2, lateBlock: .85 }, idle: null };

/** the prototype's bot, called at the start of every sim step like window.__tkBot */
export function makeBot(g, P, random, sun = 0, kuda = 0, dive = 0, dblock = 0, drops = false, timeout = 0, feint = 0, subSets = null) {
  const st = { key: null, seen: 0, pressAt: null, held: {}, off: [0, 0], waitSwitch: false, dbl: false, fk: null, fAt: null, fDir: 0 };
  const down = (c) => { if (!st.held[c]) { st.held[c] = 1; g.keyDown(c); } };
  const up = (c) => { if (st.held[c]) { st.held[c] = 0; g.keyUp(c); } };
  const gs = () => { const u = random() + random() + random() - 1.5; return u * 2; };
  return () => {
    const s = g.snapshot(); if (!s.run) return;
    // the timeout: three behind, or 12–12 or later and not ahead; no dice, so the bot's other draws are unchanged
    if (timeout && s.to.open && !s.to.used && (s.them - s.us >= 3 || (s.us + s.them >= 24 && s.them >= s.us))) { g.keyDown('KeyT'); g.keyUp('KeyT'); }
    // the sub (season nine): in the break before a set the plan names, the Sub button; no dice
    if (subSets && s.brk && subSets.includes(s.brk.n + 1) && s.sub.open && !s.sub.next) g.sub();
    let key = null, tx = null, tz = null, T = null;
    if (s.toss) { key = 'toss'; T = s.clock; }
    else if (s.need && s.clock >= s.need.showAt && !s.need.swung) { key = 'n' + s.need.Tc; tx = s.need.x; tz = s.need.z; T = s.need.Tc; }
    else if (s.threat && !s.threat.done && !s.threat.jumped) { key = 't' + s.threat.Ts + (s.threat.switched ? 's' : ''); tx = s.threat.x; tz = null; T = s.threat.Ts; }
    if (key !== st.key) {
      st.key = key; st.seen = s.clock;
      // touches play themselves: Space is only the spike call (some time after reacting, while the set is up) and the block
      st.pressAt = T == null ? null : key === 'toss' ? s.clock + P.react + random() * .6 : key[0] === 't' ? T + gs() * P.sd : s.need.kind === 'spike' ? Math.min(T - (sun ? .5 : .12), s.clock + P.react + random() * .35) : null;
      // the kuda: Space again 12–15 ticks after the gold ring shows, with timing noise (its own draws only when asked)
      if (kuda && key && key[0] === 'n' && s.need.kind === 'serve' && s.kudaOpen && !s.need.lob && random() < kuda) st.pressAt = s.need.kudaAt + (12 + random() * 3) / 120 + gs() * P.sd;
      // the dive save: Space 8–14 ticks after the blue ring lights, with timing noise (its own draws only when asked)
      if (dive && key && key[0] === 'n' && s.need.dive && random() < dive) st.pressAt = s.need.diveAt + (8 + random() * 6) / 120 + gs() * P.sd;
      // the double block: ↑ held as Space blocks, on a share of the lanes (its own draws only when asked). Its block press
      // already aims at the spike itself, the end of the gold, so the double block's later gold needs no change
      st.dbl = false;
      if (dblock && key && key[0] === 't' && key !== 'toss' && s.threat.dblOpen && (drops || !s.threat.drop) && random() < dblock) st.dbl = true;
      st.off = [gs() * P.pos, gs() * P.pos];
      if (s.threat && key && key[0] === 't' && s.threat.fake && !s.threat.switched && random() < P.lateBlock) st.waitSwitch = true; else st.waitSwitch = false;
    }
    const mv = key && s.me && s.clock - st.seen > P.react && !st.waitSwitch;
    let ax = 0, az = 0;
    if (mv) { const dx = tx + st.off[0] - s.me.x; if (Math.abs(dx) > .12) ax = Math.sign(dx);
      if (tz != null) { const dz = tz + st.off[1] - s.me.z; if (Math.abs(dz) > .12) az = Math.sign(dz); } }
    ax > 0 ? down('ArrowRight') : up('ArrowRight'); ax < 0 ? down('ArrowLeft') : up('ArrowLeft');
    az > 0 ? down('ArrowUp') : up('ArrowUp'); az < 0 ? down('ArrowDown') : up('ArrowDown');
    // the feint: once their blocker has committed to our spike, on a share of them, the arrow for another lane after the
    // bot's reaction time and timing noise (its own draws only when asked, so the default bot is unchanged)
    if (feint && s.need && s.need.kind === 'spike' && s.need.cmt && s.need.feint == null && s.feintOpen) {
      const fk = 'f' + s.need.Tc;
      if (fk !== st.fk) { st.fk = fk; st.fAt = null; if (random() < feint) { const ax = s.need.cmt.ax; st.fDir = ax === 0 ? (random() < .5 ? -1 : 1) : -ax; st.fAt = s.need.cmt.at + P.react + Math.abs(gs()) * P.sd; } }
      if (st.fAt != null && s.clock >= st.fAt) { st.fAt = null; down(st.fDir < 0 ? 'ArrowLeft' : 'ArrowRight'); }
    }
    if (key && st.pressAt != null && s.clock >= st.pressAt && !st.waitSwitch) {
      st.pressAt = null;
      // random aim when spiking or serving
      if (key === 'toss' || (s.need && s.need.kind === 'spike')) { const r = random(); if (r < .3) down('ArrowLeft'); else if (r < .6) down('ArrowRight'); }
      // the sunback: X instead of Space, on a share of spike calls (its own draw only when asked, so the default bot is unchanged)
      if (sun && s.need && s.need.kind === 'spike' && random() < sun) { g.keyDown('KeyX'); g.keyUp('KeyX'); }
      else if (st.dbl && s.threat) { g.keyDown('ArrowUp'); g.keyDown('Space'); g.keyUp('Space'); g.keyUp('ArrowUp'); }
      else { g.keyDown('Space'); g.keyUp('Space'); }
    }
  };
}

/** one quick match from a fresh save; returns the score and the point log */
export function play(ci, profile = 'casual', seed = 1, o = {}) {
  const save = { ...freshSave(), ...KITS[o.kit || 'none'], ...wear(o.shoes), ...(o.stall ? { stall: o.stall } : {}), ...(o.bus ? { bus: o.bus } : {}), ...(o.gear || {}), ...(season2 ? { beaten: Object.fromEntries(S1.map((c) => [c.id, true])) } : {}),
    ...(season3 ? { beaten: Object.fromEntries([...S1, ...SEASON2].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(season4 ? { beaten: Object.fromEntries([...S1, ...SEASON2, ...CUP].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(season5 || o.open5 ? { beaten: Object.fromEntries([...S1, ...SEASON2, ...CUP, ...ASEAN].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(season6 || o.open6 ? { beaten: Object.fromEntries([...S1, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(season7 || o.open7 ? { beaten: Object.fromEntries([...S1, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(o.open8 ? { beaten: Object.fromEntries([...S1, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(season9 || o.open10 ? { beaten: Object.fromEntries([...S1, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS, ...SEA].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(season9 && !o.open10 ? (() => { const pl = S9_PLAN[CLUBS[ci].id]; return o.mate && o.mate !== 'tupai' ? { mate: o.mate } : { mate: pl[0], bench: o.bench === 0 ? '' : pl[1] }; })() : {}),
    ...(o.icebox ? { icebox: o.icebox } : {}),
    ...(season8 && !season9 || o.open9 ? { beaten: Object.fromEntries([...S1, ...SEASON2, ...CUP, ...ASEAN, ...ISLANDS, ...WORLD, ...KINGS].map((c) => [c.id, true])), mate: o.mate || 'tupai' } : {}),
    ...(o.clipboard ? { clipboard: o.clipboard } : {}), ...(o.oakley ? { oakley: o.oakley } : {}),
    ...(o.gloves ? { gloves: o.gloves } : {}) };
  const g = createTakraw({ seed, save }), P = PROF[profile];
  const s8 = season8 || season9, subSets = season9 && !o.open10 && save.bench ? S9_PLAN[CLUBS[ci].id][2] : null;
  if (P) g.beforeStep = makeBot(g, P, rng(seed * 7919 + 17), o.sun || 0, season4 || season5 || season6 || season7 || s8 ? o.kuda ?? 1 : 0, season5 || season6 || season7 || s8 ? o.dive ?? 1 : 0, season6 || season7 || s8 ? o.dblock ?? 1 : 0, !!o.drops, season7 || s8 ? o.timeout ?? 1 : 0, s8 ? o.feint ?? .7 : o.feint ?? 0, subSets);
  const v = o.venue === 'story' ? VENUE_OF[CLUBS[ci].id] : o.venue;
  if (o.daily) g.startMatch(o.daily.club, false, undefined, o.daily); else g.startMatch(CLUBS[ci], o.story ?? (season3 || season4 || season5 || season6 || season7 || season8 || season9), v || 'home');
  let steps = 0, done = false, daily = null, ch = null;
  while (!done && steps < 120 * 60 * 60) { g.step(1 / 120); steps++; for (const e of g.events) if (e.type === 'result') { done = true; daily = e.daily || null; ch = e.challenge; } g.events.length = 0; }
  // a cup match is scored in sets (`setScores` holds each set); a quick, league or daily match in points
  const to = g.G.toUsed;
  if (g.G.bo3) return { us: g.G.won.us, them: g.G.won.them, setScores: g.G.scores, log: g.G.log, st: g.G.st, sets: g.G.sets, minutes: steps / 120 / 60, done, ch, coins: g.P.coins, to, subs: g.P.sub, mateEnd: g.P.mate };
  return { us: g.G.us, them: g.G.them, log: g.G.log, st: g.G.st, sets: g.G.sets, minutes: steps / 120 / 60, done, daily, ch, coins: g.P.coins, to };
}

// `--kit mid` or `--kit=mid` (the CI sharder only splits flags written the second way)
const arg = (k, d) => { const e = process.argv.find((x) => x.startsWith(k + '=')); if (e) return e.slice(k.length + 1); const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
/** the daily rally from a fresh save, `days` days from `from`; the bot's own dice come from the date's seed */
export function playDailies(from, days, profile = 'casual', o = {}) {
  const rows = [];
  for (let i = 0; i < days; i++) { const day = dailyOf(addDays(from, i)); rows.push({ day, ...play(0, profile, day.seed % 100000 + 1, { ...o, daily: day }) }); }
  return rows;
}
if (import.meta.url === `file://${process.argv[1]}` && process.argv.includes('--daily')) {
  const quick = process.argv.includes('--quick'), profile = process.argv.includes('--idle') ? 'idle' : arg('--profile', 'casual');
  const from = arg('--from', '2026-12-14'), days = +arg('--days', quick ? 14 : 56), kit = arg('--kit', 'none'), stall = +arg('--stall', 0), bus = +arg('--bus', 0);
  const rows = playDailies(from, days, profile, { kit, stall, bus });
  for (const r of rows) assert.ok(r.done && Math.max(r.us, r.them) >= 11 && Math.max(r.us, r.them) <= 13, `${r.day.date} finished to 11 (${r.us}–${r.them})`);
  const won = rows.filter((r) => r.us > r.them), mean = (a, f) => a.reduce((s, r) => s + f(r), 0) / Math.max(1, a.length);
  const mins = mean(rows, (r) => r.minutes), coins = mean(rows, (r) => r.coins), goals = rows.filter((r) => r.daily.goal).length;
  console.log(`daily ${profile}${kit !== 'none' ? ' kit ' + kit : ''}${stall ? ' kopi stall ' + stall : ''}${bus ? ' team bus ' + bus : ''} ${from} +${days} days: won ${won.length}/${rows.length}, mean ${mean(rows, (r) => r.us).toFixed(1)}–${mean(rows, (r) => r.them).toFixed(1)}, ${mins.toFixed(2)} min a daily (play only), goal met ${goals}/${rows.length}, ${coins.toFixed(1)} coins a paid go, ${(coins / mins).toFixed(2)} coins a minute`);
  const by = {}; for (const r of rows) { const k = r.day.club.id; by[k] ??= [0, 0]; by[k][1]++; if (r.us > r.them) by[k][0]++; }
  console.log('  by club: ' + Object.entries(by).map(([k, [w, n]]) => `${k} ${w}/${n}`).join(', '));
  const bg = {}; for (const r of rows) { const k = r.day.goal.stat; bg[k] ??= [0, 0]; bg[k][1]++; if (r.daily.goal) bg[k][0]++; }
  console.log('  goals met: ' + Object.entries(bg).map(([k, [w, n]]) => `${k} ${w}/${n}`).join(', '));
  if (profile === 'casual' && kit === 'none') {
    assert.ok(won.length / rows.length >= .75, `a casual player wins most dailies (${won.length}/${rows.length})`);
    assert.ok(mins >= 1.5 && mins <= 3.5, `a daily is short (${mins.toFixed(2)} min of play)`);
    // a week of the night league for the same player, to compare coins a minute: the daily must not beat it
    // (the league's coins as season one pays them, plus the kopi stall's 5% a level as the engine books it)
    const story = S1.slice(0, 6).map((c, i) => play(i, 'casual', i + 1)), sMin = mean(story, (r) => r.minutes), base = (r) => r.us * 2 + (r.us > r.them ? 25 : 5), sCoins = mean(story, (r) => base(r) + Math.floor(base(r) * stall * .05));
    console.log(`  night league, season one weeks 1–6: ${(sCoins / sMin).toFixed(2)} coins a minute`);
    assert.ok(coins / mins < sCoins / sMin, `the daily pays less a minute than the league (${(coins / mins).toFixed(2)} < ${(sCoins / sMin).toFixed(2)})`);
  }
  if (profile === 'idle') for (const r of rows) assert.ok(r.them > r.us, `standing still loses the daily (${r.us}–${r.them})`);
  console.log(`takraw bots: daily ${profile} thresholds hold`);
  process.exit(0);
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const quick = process.argv.includes('--quick'), profile = process.argv.includes('--idle') ? 'idle' : arg('--profile', 'casual'), seeds = +arg('--seeds', quick ? 3 : 8);
  const o = { stall: +arg('--stall', 0), bus: +arg('--bus', 0), kit: arg('--kit', 'none'), dive: +arg('--dive', 1), dblock: +arg('--dblock', 1), drops: process.argv.includes('--dblock-drops'), gloves: +arg('--gloves', 0), timeout: +arg('--timeout', 1), clipboard: +arg('--clipboard', 0), feint: +arg('--feint', season8 || season9 ? .7 : 0), oakley: +arg('--oakley', 0), bench: +arg('--bench', 1), icebox: +arg('--icebox', 0), venue: arg('--venue', season2 || season3 || season4 || season5 || season6 || season7 || season8 || season9 ? 'story' : 'home'), sun: +arg('--sunback', 0), mate: arg('--mate', 'tupai'), shoes: arg('--shoes', null) == null ? null : +arg('--shoes'), kuda: +arg('--kuda', 1) };
  const clubs = arg('--club', null)?.split(',').map(Number) ?? CLUBS.map((_, i) => i);
  const res = {};
  for (const ci of clubs) {
    const rows = []; for (let s = 1; s <= seeds; s++) rows.push(play(ci, profile, s, o));
    res[CLUBS[ci].id] = rows;
    const won = rows.filter((r) => r.us > r.them).length, mean = (k) => (rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(1);
    console.log(`${CLUBS[ci].id.padEnd(10)} ${profile}${o.kit !== 'none' ? ' kit ' + o.kit : ''}${o.sun ? ' sunback ' + o.sun : ''}${season4 || season5 || season6 || season7 || season8 || season9 ? ' kuda ' + o.kuda : ''}${season5 || season6 || season7 || season8 || season9 ? ' dive ' + o.dive : ''}${season6 || season7 || season8 || season9 ? ' dblock ' + o.dblock + (o.drops ? ' (drops too)' : '') : ''}${season7 || season8 || season9 ? ' timeout ' + o.timeout + (o.clipboard ? ' clipboard ' + o.clipboard : '') : ''}${season8 || season9 ? ' feint ' + o.feint + (o.oakley ? ' oakley ' + o.oakley : '') : ''}${season9 ? (o.mate !== 'tupai' ? ' mate ' + o.mate + ', no bench' : o.bench ? ` bench ${S9_PLAN[CLUBS[ci].id][0]}→${S9_PLAN[CLUBS[ci].id][1]}` : ` ${S9_PLAN[CLUBS[ci].id][0]}, no bench`) + (o.icebox ? ' icebox ' + o.icebox : '') : ''}${o.gloves ? ' gloves ' + o.gloves : ''}${o.shoes != null ? ' ' + SHOES[o.shoes].n : ''}${o.stall ? ' kopi stall ' + o.stall : ''} @${(o.venue === 'story' ? VENUE_OF[CLUBS[ci].id] : o.venue) || 'home'}: ${rows.map((r) => `${r.us}–${r.them}`).join('  ')}   won ${won}/${rows.length}, mean ${mean('us')}–${mean('them')}, ${mean('minutes')} min a match, ${(rows.reduce((a, r) => a + r.coins, 0) / rows.reduce((a, r) => a + r.minutes, 0)).toFixed(2)} coins a minute`);
    for (const r of rows) assert.ok(r.done, `${CLUBS[ci].id} seed match finished`);
    if (season9) { const w = rows.filter((r) => r.us > r.them), chal = w.filter((r) => r.ch && r.ch.done).length, subbed = rows.filter((r) => r.subs).length, sum = (k) => rows.reduce((a, r) => a + r.st[k], 0);
      console.log(`           sets ${rows.map((r) => r.setScores.map(([a, b]) => `${a}-${b}`).join(',')).join('  ')}\n           subs made in ${subbed}/${rows.length} matches, feints ${sum('feints')}, double blocks ${sum('dblocks')}, longest rally ${Math.max(...rows.map((r) => r.st.longest))}; coach's challenge met in ${chal}/${w.length} wins`); }
    if (season8) { const w = rows.filter((r) => r.us > r.them), chal = w.filter((r) => r.ch && r.ch.done).length, sum = (k) => rows.reduce((a, r) => a + r.st[k], 0), stuffed = rows.reduce((a, r) => a + r.log.filter((l) => /^- Stuffed/.test(l)).length, 0), fp = rows.reduce((a, r) => a + r.log.filter((l) => /^\+ Feint/.test(l)).length, 0);
      console.log(`           feints played ${sum('feints')} (${fp} won the point), kills ${sum('kills')}, our spikes stuffed for their point ${stuffed}, double blocks ${sum('dblocks')}; coach's challenge met in ${chal}/${w.length} wins`); }
    if (season7) { const w = rows.filter((r) => r.us > r.them), chal = w.filter((r) => r.ch && r.ch.done).length, sum = (k) => rows.reduce((a, r) => a + r.st[k], 0), tc = rows.filter((r) => r.to).length;
      console.log(`           timeouts called ${tc}/${rows.length}, all stuffs ${sum('stuffs')}, double blocks ${sum('dblocks')}, dive saves ${sum('dives')}; coach's challenge met in ${chal}/${w.length} wins`); }
    if (season6) { const w = rows.filter((r) => r.us > r.them), chal = w.filter((r) => r.ch && r.ch.done).length, sum = (k) => rows.reduce((a, r) => a + r.st[k], 0), tips = rows.reduce((a, r) => a + r.log.filter((l) => /over the double block|tipped it over/.test(l)).length, 0);
      console.log(`           double-block stuffs ${sum('dblocks')}, all stuffs ${sum('stuffs')}, tipped over the double block ${tips}, dive saves ${sum('dives')}; coach's challenge met in ${chal}/${w.length} wins`); }
    if (season5) { const w = rows.filter((r) => r.us > r.them), chal = w.filter((r) => r.ch && r.ch.done).length, sum = (k) => rows.reduce((a, r) => a + r.st[k], 0);
      console.log(`           dive saves ${sum('dives')}, misses ${sum('misses')}, kuda serves ${sum('kudas')}; coach's challenge met in ${chal}/${w.length} wins`); }
    if (season4) { const w = rows.filter((r) => r.us > r.them), chal = w.filter((r) => r.ch && r.ch.done).length, sum = (k) => rows.reduce((a, r) => a + r.st[k], 0);
      console.log(`           kuda serves ${sum('kudas')} (${sum('kudaAces')} aces), all aces ${sum('aces')}; coach's challenge met in ${chal}/${w.length} wins`); }
    if (season3) { const w = rows.filter((r) => r.us > r.them), chal = w.filter((r) => r.ch && r.ch.done).length;
      console.log(`           sets ${rows.map((r) => r.setScores.map(([a, b]) => `${a}-${b}`).join(',')).join('  ')}\n           coach's challenge met in ${chal}/${w.length} wins`); }
  }
  // the prototype's baseline: a casual player beats the first six clubs and finds the Geckos close; standing still loses
  // the cup: the quarter-final is won most of the time, the semi about half, the final less; the good bot wins them all.
  // Tuned for a season-two champion's kit (`--kit mid`): by the cup a player has won 14 weeks of coins
  if (season3 && profile === 'casual' && !quick && o.kit === 'mid') for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length, [lo, hi] = { boar: [.6, 1], colugo: [.3, .8], heron: [.2, .65] }[id];
    assert.ok(won >= lo && won <= hi, `the cup's ${id} round for a casual player: ${won} not in ${lo}–${hi}`);
  }
  // season four: the first week is won nearly always, each week a little harder, the final about as hard as the cup's
  if (season4 && profile === 'casual' && !quick && o.kit === 'mid' && o.kuda === 1) for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length, [lo, hi] = { tarsier: [.8, 1], tiger: [.6, 1], orangutan: [.5, 1], siamese: [.2, .8] }[id];
    assert.ok(won >= lo && won <= hi, `season four's ${id} week for a casual player: ${won} not in ${lo}–${hi}`);
  }
  // season five, the same shape: the first island nearly always, each a little harder, Sentosa about as hard as Bangkok
  if (season5 && profile === 'casual' && !quick && o.kit === 'mid' && o.kuda === 1 && o.dive === 1) for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length, [lo, hi] = { junglefowl: [.8, 1], hawksbill: [.6, 1], leopardcat: [.5, 1], peacock: [.2, .8] }[id];
    assert.ok(won >= lo && won <= hi, `season five's ${id} week for a casual player: ${won} not in ${lo}–${hi}`);
  }
  if (season5 && profile === 'casual' && quick) for (const [id, rows] of Object.entries(res)) assert.ok(rows.some((r) => r.us > r.them) || id === 'peacock', `a casual player can win season five's ${id} week`);
  if (season5 && profile === 'good') for (const [id, rows] of Object.entries(res)) assert.ok(rows.filter((r) => r.us > r.them).length / rows.length >= (quick ? .6 : .75), `a good player wins season five's ${id} week`);
  if (season4 && profile === 'casual' && quick) for (const [id, rows] of Object.entries(res)) assert.ok(rows.some((r) => r.us > r.them) || id === 'siamese', `a casual player can win season four's ${id} week`);
  if (season4 && profile === 'good') for (const [id, rows] of Object.entries(res)) assert.ok(rows.filter((r) => r.us > r.them).length / rows.length >= (quick ? .6 : .75), `a good player wins season four's ${id} week`);
  if (season3 && profile === 'good') for (const [id, rows] of Object.entries(res)) assert.ok(rows.filter((r) => r.us > r.them).length / rows.length >= (quick ? .6 : .75), `a good player wins the cup's ${id} round`);
  if (season3 && profile === 'casual' && quick) for (const [id, rows] of Object.entries(res)) assert.ok(rows.some((r) => r.us > r.them) || id === 'heron', `a casual player can win the cup's ${id} round`);
  // season six, the same shape: the first group week nearly always, each a little harder, the final close
  if (season6 && profile === 'casual' && !quick && o.kit === 'mid' && o.kuda === 1 && o.dive === 1 && o.dblock === 1 && !o.drops && !o.gloves) for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length, [lo, hi] = { tanuki: [.8, 1], redpanda: [.6, 1], waterdeer: [.5, 1], sunbear: [.2, .8] }[id];
    assert.ok(won >= lo && won <= hi, `season six's ${id} week for a casual player: ${won} not in ${lo}–${hi}`);
  }
  if (season6 && profile === 'casual' && quick) for (const [id, rows] of Object.entries(res)) assert.ok(rows.some((r) => r.us > r.them) || id === 'sunbear', `a casual player can win season six's ${id} week`);
  if (season6 && profile === 'good') for (const [id, rows] of Object.entries(res)) assert.ok(rows.filter((r) => r.us > r.them).length / rows.length >= (quick ? .6 : .75), `a good player wins season six's ${id} week`);
  // season seven, the same shape, with the timeout called: the first week nearly always, each a little harder, the final close
  if (season7 && profile === 'casual' && !quick && o.kit === 'mid' && o.kuda === 1 && o.dive === 1 && o.dblock === 1 && o.timeout === 1 && !o.drops && !o.gloves && !o.clipboard) for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length, [lo, hi] = { hedgehog: [.8, 1], snowleopard: [.6, 1], persian: [.5, 1], elephant: [.2, .8] }[id];
    assert.ok(won >= lo && won <= hi, `season seven's ${id} week for a casual player: ${won} not in ${lo}–${hi}`);
  }
  if (season7 && profile === 'casual' && quick) for (const [id, rows] of Object.entries(res)) assert.ok(rows.some((r) => r.us > r.them) || id === 'elephant', `a casual player can win season seven's ${id} week`);
  if (season7 && profile === 'good') for (const [id, rows] of Object.entries(res)) assert.ok(rows.filter((r) => r.us > r.them).length / rows.length >= (quick ? .6 : .75), `a good player wins season seven's ${id} week`);
  // season eight, the same shape, with the feint: the first week nearly always, each a little harder, the final close
  if (season8 && profile === 'casual' && !quick && o.kit === 'mid' && o.kuda === 1 && o.dive === 1 && o.dblock === 1 && o.timeout === 1 && o.feint === .7 && !o.drops && !o.gloves && !o.clipboard && !o.oakley) for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length, [lo, hi] = { saola: [.8, 1], komodo: [.6, 1], douc: [.5, 1], gaur: [.2, .8] }[id];
    assert.ok(won >= lo && won <= hi, `season eight's ${id} week for a casual player: ${won} not in ${lo}–${hi}`);
  }
  if (season8 && profile === 'casual' && quick) for (const [id, rows] of Object.entries(res)) assert.ok(rows.some((r) => r.us > r.them) || id === 'gaur', `a casual player can win season eight's ${id} week`);
  if (season8 && profile === 'good') for (const [id, rows] of Object.entries(res)) assert.ok(rows.filter((r) => r.us > r.them).length / rows.length >= (quick ? .6 : .75), `a good player wins season eight's ${id} week`);
  // season nine, best of three sets with the bench played: the first week nearly always, each a little harder, the final close
  if (season9 && profile === 'casual' && !quick && o.kit === 'mid' && o.kuda === 1 && o.dive === 1 && o.dblock === 1 && o.timeout === 1 && o.feint === .7 && o.bench === 1 && o.mate === 'tupai' && !o.drops && !o.gloves && !o.clipboard && !o.oakley && !o.icebox) for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length, [lo, hi] = { markhor: [.8, 1], loris: [.6, 1], goldmonkey: [.5, 1], snowmonkey: [.2, .8] }[id];
    assert.ok(won >= lo && won <= hi, `season nine's ${id} week for a casual player: ${won} not in ${lo}–${hi}`);
  }
  if (season9 && profile === 'casual' && quick) for (const [id, rows] of Object.entries(res)) assert.ok(rows.some((r) => r.us > r.them) || id === 'snowmonkey', `a casual player can win season nine's ${id} week`);
  if (season9 && profile === 'casual' && o.bench === 1 && o.mate === 'tupai') for (const [id, rows] of Object.entries(res)) assert.ok(rows.every((r) => r.subs || r.setScores.length < 2 || !r.done), `the bench is played in season nine's ${id} week`);
  if (season9 && profile === 'good') for (const [id, rows] of Object.entries(res)) assert.ok(rows.filter((r) => r.us > r.them).length / rows.length >= (quick ? .6 : .75), `a good player wins season nine's ${id} week`);
  if (!season3 && !season4 && !season5 && !season6 && !season7 && !season8 && !season9 && profile === 'casual') for (const [id, rows] of Object.entries(res)) {
    const won = rows.filter((r) => r.us > r.them).length / rows.length;
    // three quick seeds are too few for a win rate near a half (all three lost about one run in seven), so the quick
    // sweep also takes a close loss, within 6 points on average, and a clean sweep of close wins (they average 14 or
    // more). The 12-12-2026 rule that keeps the spiker in her ring helps a little: over 12 seeds the casual bot beats
    // season one's Geckos 9 times (7 before), over 40 season two's 22 times (19 before)
    const margin = rows.reduce((n, r) => n + r.them - r.us, 0) / rows.length, close = quick && Math.abs(margin) <= 7;
    if (id.startsWith('gecko')) assert.ok((won >= .2 || close) && (won <= .95 || close), `the Geckos are close for a casual player (${won})`);
    else assert.ok(won >= (quick ? .5 : .75), `a casual player beats the ${id} (${won})`);
  }
  if (profile === 'idle' && (season3 || season9)) for (const [id, rows] of Object.entries(res)) for (const r of rows) assert.ok(r.them === 2 && r.us === 0 && r.setScores.every(([a]) => a <= 8), `standing still loses ${season9 ? "season nine's" : "the cup's"} ${id} ${season9 ? 'week' : 'round'} in straight sets`);
  if (profile === 'idle' && !season3 && !season9) for (const [id, rows] of Object.entries(res)) for (const r of rows) assert.ok(r.them > r.us && r.us <= 10, `standing still loses to the ${id} (${r.us}–${r.them})`);   // touches play themselves, so balls hit straight at a still player and rival errors still score
  console.log(`takraw bots: ${profile} thresholds hold`);
}
