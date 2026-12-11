// Court Clerk engine checks (docs/court-clerk.md, "Checks the tests must make"): every case has exactly one open gate
// consistent with the clues the player can see (the solver never reads the blotted pictogram or a witness's `wrong`
// flag), every clue it needs is behind an action that exists that day, every open wrong gate has a line naming a clue,
// each day opens exactly its gates and its first case uses that day's new thing, the frown moves only on wrong sends,
// three wrong sends adjourn and restart the day, the save loader, and determinism. Run after compiling the engine into
// .checks/ (npm test does).
import assert from 'node:assert/strict';
import {
  CASES, DAYS, GATES, WHEEL, FIBS, MAX_FROWN, SAVE_KEY, SENSE, CULPRITS, SOULS, deedOf, openGates, casesFor, solve, shown, whyLine,
  startDay, current, ask, sendEnzo, pick, stamp, next, parseSave, freshSave, finishDay, dayOpen, excuseLine, witnessLine, scrollLine,
} from '../.checks/court-clerk-game.js';

let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

// ---- days and gates
eq(DAYS.length, 10, 'ten days');
eq(SAVE_KEY, 'court-clerk-v1');
const TABLE = { 1: [1, 2], 2: [3], 3: [4], 4: [5], 5: [6], 6: [7], 7: [8], 8: [9, 10], 9: [], 10: [] };
const CASECOUNT = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 4, 6: 4, 7: 4, 8: 5, 9: 5, 10: 3 };
for (const d of DAYS) {
  const before = d.n === 1 ? [] : openGates(d.n - 1), now = openGates(d.n);
  eq(now.filter((g) => !before.includes(g)), TABLE[d.n], `day ${d.n} opens exactly its gates`);
  eq(d.gates, TABLE[d.n], `day ${d.n} lists its gates`);
  eq(casesFor(d.n).length, CASECOUNT[d.n], `day ${d.n} has ${CASECOUNT[d.n]} cases`);
  eq(d.cases, CASECOUNT[d.n]);
  ok(d.teach.length > 20 && d.teach.length < 140, `day ${d.n} intro is one short line`);
}
eq(openGates(9), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'all ten gates open by day 9');
eq(GATES.map((g) => g.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

// ---- every case: uniqueness, wrong lines, reachability
const ids = new Set();
for (const c of CASES) {
  ok(!ids.has(c.id), 'unique id ' + c.id); ids.add(c.id);
  ok(SOULS[c.soul], `${c.id}: soul ${c.soul} exists`);
  const sol = solve(c);
  eq(sol, [c.answer], `${c.id}: exactly one open gate fits the shown clues, and it is the answer`);
  ok(openGates(c.day).includes(c.answer), `${c.id}: the answer gate is open`);
  // the solver reads only what is shown: hiding the wrong flags and the blot changes nothing it could see
  const sh = shown(c);
  ok(c.blot == null || !sh.ledger.includes(c.ledger[c.blot]) || c.ledger.filter((p) => p === c.ledger[c.blot]).length > 1, `${c.id}: the blot hides its pictogram`);
  ok(sh.witnesses.every((w) => !('wrong' in w)), `${c.id}: wrong flags are not shown`);
  // reachability: witnesses from day 2 (click the statue), the scroll from day 3 (Send Enzo), excuses from day 8
  if (c.day < 2) ok(c.witnesses.length === 0 && c.blot == null, `${c.id}: no witness or blot on day 1`);
  if (c.day < 3) ok(!c.scroll, `${c.id}: no scroll before day 3`);
  if (c.day < 8) ok(!c.excuse, `${c.id}: no excuse before day 8`);
  ok(c.witnesses.length <= 3, `${c.id}: one to three witnesses`);
  // without the day's actions (nothing clicked) the case must not be solvable by luck alone when it uses a blot
  if (c.blot != null) {
    const bare = { ...c, witnesses: [], scroll: undefined };
    ok(solve(bare).length !== 1 || solve(bare)[0] !== c.answer || bare.ledger.filter((_, i) => i !== c.blot).some((p) => deedOf(p)), `${c.id}: the blotted case needs its clue`);
  }
  // wrong lines: every open wrong gate has a line, and it names a clue (ledger, a witness, Enzo's scroll or the excuse)
  for (const g of openGates(c.day)) {
    if (g === c.answer) { ok(!c.why[g], `${c.id}: no why line for the answer`); continue; }
    const line = c.why[g];
    ok(typeof line === 'string' && line.length > 30, `${c.id}: gate ${g} has a why line`);
    ok(line.startsWith(`The ${GATES[g - 1].name.replace(/^The /, '')} sends`), `${c.id}: gate ${g} line names the gate: ${line}`);
    ok(/ledger|saw|heard|smelled|scroll|says/.test(line), `${c.id}: gate ${g} line names the clue that pointed elsewhere: ${line}`);
    eq(whyLine(c, g), line, `${c.id}: the line is built the same way every time`);
  }
  eq(Object.keys(c.why).length, openGates(c.day).length - 1, `${c.id}: a line for every wrong open gate`);
  ok(excuseLine(c).length === 0 || c.excuse, `${c.id}: excuse line only with an excuse`);
  for (const w of c.witnesses) ok(witnessLine(w, SOULS[c.soul]).length > 10, `${c.id}: witness line`);
  ok(scrollLine(c).length > 10, `${c.id}: scroll line`);
}

// ---- each day's first case uses its new thing
const first = (d) => casesFor(d)[0];
const deeds = (pics) => pics.map(deedOf).filter(Boolean);
ok(deeds(first(1).ledger).length === 1 && first(1).witnesses.length === 0, 'day 1 opens with a plain ledger match');
ok(first(2).blot != null && first(2).witnesses.length === 1 && !first(2).scroll, 'day 2 opens with a blot and one witness');
ok(first(3).scroll && first(3).blot != null && first(3).witnesses.length === 0, 'day 3 opens with only the scroll to read');
{ const w = first(4).witnesses.map((x) => deeds(x.saw)[0]); ok(w.length === 2 && w[0] !== w[1] && first(4).scroll, 'day 4 opens with two witnesses who disagree, and the scroll'); }
ok(first(5).answer === WHEEL && first(5).scroll.some((p) => p in CULPRITS), 'day 5 opens with a mistaken soul');
ok(first(6).witnesses.some((w) => w.saw.some((p) => SENSE[p])) && first(6).answer === 7, 'day 6 opens with a sound, a loud phone');
ok(deeds(first(7).ledger).length === 2 && first(7).scroll, 'day 7 opens with two deeds and the scroll');
ok(first(8).excuse && first(8).answer === FIBS, 'day 8 opens with an excuse that is a fib');
ok(casesFor(10).some((c) => c.soul === 'king') && casesFor(10).every((c) => c.soul === 'king' || c.scroll?.includes('king')), 'day 10: every clue points at the King');
ok(casesFor(9).some((c) => c.answer === WHEEL) && casesFor(9).some((c) => c.answer === FIBS), 'day 9 mixes everything');

// ---- play: frown, adjourn, restart
{
  const s = startDay(1);
  eq(s.frown, 0); eq(stamp(s), null, 'nothing to stamp before a gate is picked');
  ok(!pick(s, 5), 'a locked gate cannot be picked'); ok(!ask(s, 0), 'no witnesses on day 1'); ok(!sendEnzo(s), 'no Enzo on day 1');
  const wrong = openGates(1).find((g) => g !== current(s).answer);
  pick(s, wrong); const v = stamp(s);
  ok(!v.ok && v.line === current(s).why[wrong], 'a wrong send says which clue pointed elsewhere');
  eq(s.frown, 1, 'a wrong send frowns one notch'); eq(s.phase, 'wrong');
  next(s); eq(s.phase, 'case'); eq(s.ci, 0, 'the soul is sent back to the same desk');
  pick(s, wrong); stamp(s); next(s); eq(s.frown, 2);
  pick(s, wrong); stamp(s); eq(s.phase, 'adjourned', 'three wrong sends adjourn the court'); eq(s.frown, MAX_FROWN);
  next(s); eq([s.ci, s.frown, s.wrongs, s.phase], [0, 0, 0, 'case'], 'an adjournment restarts the day with no other loss');
  pick(s, current(s).answer); const r = stamp(s);
  ok(r.ok && r.sentence.length > 10, 'a right send plays its comic sentence'); eq(s.frown, 0, 'a right send never moves the frown');
}
{ // asking and fetching cost nothing
  const s = startDay(4); ask(s, 0); ask(s, 1); sendEnzo(s); eq(s.frown, 0); ok(s.asked.every(Boolean) && s.scroll);
  ok(!ask(s, 7), 'no such witness');
}

// ---- determinism: two runs of the same choices give the same states
const run = () => { const out = []; for (const d of DAYS) { const s = startDay(d.n); let i = 0; while (s.phase !== 'dayDone' && i++ < 50) { const c = current(s); pick(s, i % 3 === 0 ? openGates(d.n).find((g) => g !== c.answer) : c.answer); out.push(JSON.stringify(stamp(s))); next(s); } } return out; };
eq(run(), run(), 'the same choices replay the same');

// ---- save
eq(parseSave(null), freshSave()); eq(parseSave('{bad'), freshSave()); eq(parseSave(JSON.stringify({ v: 0, done: [1] })), freshSave(), 'another version is ignored');
eq(parseSave(JSON.stringify({ v: 1, done: [2, 1, 1, 99, 'x'], stars: [1, 3], sound: false })), { v: 1, done: [1, 2], stars: [1], sound: false }, 'the loader cleans the save');
{
  let sv = freshSave(); ok(dayOpen(sv, 1) && !dayOpen(sv, 2), 'only day 1 is open at first');
  const s = startDay(1); for (const c of casesFor(1)) { pick(s, c.answer); stamp(s); next(s); }
  eq(s.phase, 'dayDone'); sv = finishDay(sv, s); eq(sv.done, [1]); eq(sv.stars, [1], 'a clean day earns a star'); ok(dayOpen(sv, 2));
  const t = startDay(2); pick(t, openGates(2).find((g) => g !== current(t).answer)); stamp(t); next(t);
  for (const c of casesFor(2)) { pick(t, c.answer); stamp(t); next(t); }
  sv = finishDay(sv, t); eq(sv.done, [1, 2]); eq(sv.stars, [1], 'a day with a wrong send gets its stamp but no star');
  eq(parseSave(JSON.stringify(sv)), sv, 'the save round-trips');
}

console.log(`court-clerk: ${CASES.length} cases, ${checks} checks passed`);
