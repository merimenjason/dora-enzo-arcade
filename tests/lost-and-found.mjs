// Lost and Found engine checks (docs/lost-and-found.md, "Checks the tests must make"): the fact rules, no item or pair
// contradicting a true statement, every fib having a breaker and enough of them that every five-pocket choice keeps one,
// a generated line for every wrong present, press reveals, white cracks and story rounds, patience and the recess
// (which keeps the pockets), the progression, the save loader and determinism. Run after compiling the engine into
// .checks/ (npm test does).
import assert from 'node:assert/strict';
import {
  CASES, SAVE_KEY, MAX_PATIENCE, POCKETS_TO_OPEN, factsOf, judge, wrongLine, shownLine, startCase, openPocket, beginHearing, visible,
  selected, setSpeaker, selectStmt, pickItem, press, present, canPair, starEarned, ownerOf, parseSave, freshSave, notePockets, finishCase,
  caseOpen, combos, pocketsLeft,
} from '../.checks/lost-and-found-game.js';

let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

eq(SAVE_KEY, 'lost-and-found-v1');
eq(CASES.length, 5, 'five cases');
eq(CASES.map((c) => c.n), [1, 2, 3, 4, 5]);
eq(CASES.map((c) => c.stage), ['counter', 'counter', 'counter', 'counter', 'bridge'], 'cases 1 to 4 at the counter, case 5 on the bridge');
eq(POCKETS_TO_OPEN, 5); eq(MAX_PATIENCE, 4);

/** every set of opened pockets a player could present: singles, and pairs from case 3 */
const sets = (c, opened) => { const out = opened.map((p) => [p]); if (c.n >= 3) for (const a of opened) for (const b of opened) if (a < b) out.push([a, b]); return out; };
const all = (c) => sets(c, c.pockets.map((_, i) => i));
const allStmts = (c) => c.claimants.flatMap((cl, who) => cl.stories.flatMap((story, r) => story.map((st) => ({ st, who, r, cl }))));

const ids = new Set();
for (const c of CASES) {
  ok(!ids.has(c.id), 'unique case id ' + c.id); ids.add(c.id);
  eq(c.pockets.length, 7, `${c.id}: seven pockets`);
  ok(c.teach.length > 30 && c.teach.length < 150, `${c.id}: the intro is one short line`);
  eq(c.claimants.filter((cl) => cl.owner).length, 1, `${c.id}: exactly one owner`);
  ok(new Set(c.pockets.map((p) => p.id)).size === 7 && new Set(c.pockets.map((p) => p.pocket)).size === 7, `${c.id}: pockets and items are distinct`);
  for (const p of c.pockets) ok(p.caption.length > 10 && p.cue.length > 4, `${c.id}/${p.id}: has a caption and a cue`);
  // pairs: halves show nothing alone, the pair shows its picture
  for (const q of c.pairs) {
    const a = c.pockets.findIndex((p) => p.id === q.a), b = c.pockets.findIndex((p) => p.id === q.b);
    ok(a >= 0 && b >= 0 && c.pockets[a].half === q.id && c.pockets[b].half === q.id, `${c.id}: pair ${q.id} halves exist`);
    eq(Object.keys(c.pockets[a].shows).length + Object.keys(c.pockets[b].shows).length, 0, `${c.id}: halves of ${q.id} show nothing alone`);
    eq(factsOf(c, [a, b]).facts, q.shows, `${c.id}: the pair ${q.id} shows its picture`);
    eq(factsOf(c, [b, a]).facts, q.shows, `${c.id}: either order`);
  }
  const owner = c.claimants[ownerOf(c)], thief = c.claimants[1 - ownerOf(c)];
  for (const { st, cl } of allStmts(c)) {
    ok(st.text.length > 8 && st.press.length > 4, `${c.id}/${st.id}: text and press line`);
    if (st.kind && !st.attr) assert.fail(`${c.id}/${st.id}: a fib needs a fact`);
    const breakers = all(c).filter((ps) => judge(c, st, ps) === 'caught');
    if (!st.kind) {
      // a true statement: nothing in the luggage contradicts it
      eq(breakers.length, 0, `${c.id}/${st.id}: nothing contradicts a true statement`);
    } else {
      ok(breakers.length > 0, `${c.id}/${st.id}: every fib has a breaker`);
      if (st.kind === 'white') ok(cl.owner, `${c.id}/${st.id}: only the owner tells white fibs`);
      else ok(!cl.owner, `${c.id}/${st.id}: only the thief tells break and story fibs`);
    }
    // every wrong present gets a generated line naming what the item shows or doesn't
    for (const ps of all(c)) {
      const v = judge(c, st, ps);
      if (v === 'caught') { ok(shownLine(c, ps).length > 10, `${c.id}/${st.id}: a caught present shows its caption`); continue; }
      const line = wrongLine(c, cl, st, ps);
      ok(line.length > 20 && !line.includes('undefined') && !line.includes('{who}'), `${c.id}/${st.id} vs ${ps}: wrong line "${line}"`);
    }
  }
  ok(owner.stories.length === 1 && owner.breakLine === '', `${c.id}: the owner tells one story`);
  ok(thief.breakLine.length > 10, `${c.id}: the thief has a line when caught`);
  // every five-pocket choice keeps a breaker for each round the thief needs breaking (pairs only count whole)
  for (const opened of combos(7, 5)) {
    for (const story of thief.stories) {
      const can = story.some((st) => (st.kind === 'break' || st.kind === 'story') && sets(c, opened).some((ps) => judge(c, st, ps) === 'caught'));
      ok(can, `${c.id}: pockets ${opened} still catch a fib in every round`);
    }
  }
}
eq(combos(7, 5).length, 21, 'C(7,5) = 21');

// the new things arrive one case at a time
const kinds = (c) => new Set(allStmts(c).map((x) => x.st.kind).filter(Boolean));
const hasHidden = (c) => allStmts(c).some((x) => x.st.hidden);
eq([...kinds(CASES[0])], ['break'], 'case 1: break fibs only'); ok(!hasHidden(CASES[0]) && !CASES[0].pairs.length, 'case 1: no press reveals, no pairs');
ok(hasHidden(CASES[1]) && !CASES[1].pairs.length && !kinds(CASES[1]).has('white'), 'case 2 adds press reveals only');
ok(CASES[2].pairs.length === 3 && !kinds(CASES[2]).has('white'), 'case 3 adds pairs');
ok(kinds(CASES[3]).has('white') && !kinds(CASES[3]).has('story'), 'case 4 adds white fibs');
ok(kinds(CASES[4]).has('story') && CASES[4].claimants.some((cl) => cl.stories.length === 2), 'case 5 adds a new story');
// case 2: every catchable fib is behind a press (the opening statements are vague)
for (const cl of CASES[1].claimants.filter((x) => !x.owner)) for (const st of cl.stories[0]) ok(!st.kind || st.hidden, `t2/${st.id}: Harry's fibs only come out when pressed`);
// case 3: every fib needs a pair, no single item breaks one
for (const { st } of allStmts(CASES[2])) if (st.kind) ok(CASES[2].pockets.every((_, p) => judge(CASES[2], st, [p]) !== 'caught'), `t3/${st.id}: one item alone never breaks it`);

// ---- the state machine
{
  const s = startCase(0);
  eq(s.phase, 'pockets'); eq(pocketsLeft(s), 5);
  ok(!beginHearing(s), 'the hearing waits for five pockets');
  ok(!press(s) && !present(s), 'no press or present before the hearing');
  ok(openPocket(s, 1) && !openPocket(s, 1), 'a pocket opens once');
  for (const p of [0, 2, 3, 4]) openPocket(s, p);
  ok(!openPocket(s, 5), 'only five pockets');
  ok(beginHearing(s)); eq(s.phase, 'hearing');
  eq(visible(s, 0).length, 4); eq(selected(s).id, 'f1');
  // pressing is free
  const ev = press(s); eq(ev.kind, 'press'); eq(s.patience, MAX_PATIENCE);
  // a fit: the pineapple tarts against Ping's grandma line
  setSpeaker(s, 1); selectStmt(s, 1); pickItem(s, 2);
  let e = present(s); eq(e.kind, 'wrong'); eq(s.patience, 3); ok(/fit/.test(e.line), 'a fit says it fits: ' + e.line);
  // nothing: the tarts say nothing about where Flora flew in from
  setSpeaker(s, 0); selectStmt(s, 0); pickItem(s, 2);
  e = present(s); ok(/says nothing about where Flora flew in from/.test(e.line), e.line); eq(s.patience, 2);
  // vague
  selectStmt(s, 3); pickItem(s, 3); e = present(s); ok(/too vague/.test(e.line), e.line); eq(s.patience, 1);
  // the recess: patience runs out, the hearing restarts, the pockets stay
  selectStmt(s, 3); pickItem(s, 3); e = present(s); eq(e.kind, 'recess'); eq(s.patience, MAX_PATIENCE); eq(s.opened, [1, 0, 2, 3, 4], 'the recess keeps the pockets');
  eq(s.phase, 'hearing'); eq(s.recesses, 1); eq(s.speaker, 0); eq(s.sel, 0);
  // the catch: the boarding pass against the Alps
  pickItem(s, 3); e = present(s); eq(e.kind, 'break'); eq(s.phase, 'won'); eq(s.broken, 0); ok(/Ping gets the suitcase back/.test(e.judge), e.judge);
  ok(!starEarned(s), 'no star after wrong presents');
  ok(!present(s) && !openPocket(s, 6), 'nothing after the verdict');
}
{
  // case 1 cannot pair two items
  const s = startCase(0, [0, 1, 2, 3, 4]); eq(s.phase, 'hearing', 'five saved pockets go straight to the hearing');
  pickItem(s, 0); pickItem(s, 1); eq(s.picked, [1], 'case 1 picks one item at a time'); ok(!canPair(s));
  pickItem(s, 1); eq(s.picked, [], 'picking again drops it');
  ok(!pickItem(s, 6), 'an unopened pocket cannot be picked');
}
{
  // case 2: press reveals the detail, which then breaks
  const s = startCase(1, [0, 1, 2, 3, 4]);
  setSpeaker(s, 1); eq(visible(s, 1).map((x) => x.id), ['h1', 'h2', 'h3']);
  pickItem(s, 0); let e = present(s); ok(/too vague/.test(e.line) && /Press him/.test(e.line), e.line);
  e = press(s); eq(e.kind, 'reveal'); eq(visible(s, 1).map((x) => x.id), ['h1', 'h1b', 'h2', 'h3']);
  e = press(s); eq(e.kind, 'press', 'pressing again does not reveal twice');
  selectStmt(s, 1); pickItem(s, 0); e = present(s); eq(e.kind, 'break'); eq(s.broken, 1);
}
{
  // case 3: pairs
  const s = startCase(2, [0, 1, 2, 3, 6]);
  setSpeaker(s, 1); selectStmt(s, 2); // Kopi has never met that tapir
  pickItem(s, 0); let e = present(s); ok(/Half a photo/.test(e.line), e.line);
  pickItem(s, 0); pickItem(s, 2); e = present(s); eq(e.kind, 'wrong', 'two halves that do not match are not a pair');
  selectStmt(s, 3); pickItem(s, 6); e = present(s); ok(/fits that/.test(e.line), 'the lettuce fits: ' + e.line);
  eq(s.patience, 1);
  selectStmt(s, 2); pickItem(s, 0); pickItem(s, 1); eq(s.picked, [0, 1]);
  e = present(s); eq(e.kind, 'break'); ok(/birthday/.test(e.shown), e.shown);
}
{
  // case 4: the white fib cracks the owner and the hearing goes on; Mac's fib breaks him
  const s = startCase(3, [0, 3, 4, 5, 6]);
  setSpeaker(s, 1); selectStmt(s, 2); pickItem(s, 3);
  let e = present(s); eq(e.kind, 'crack'); eq(s.crack, [false, true]); eq(s.phase, 'hearing'); ok(/ate ONE/.test(e.line)); ok(/not broken/.test(e.judge));
  eq(s.patience, MAX_PATIENCE, 'a catch costs no patience');
  selectStmt(s, 2); pickItem(s, 4); ok(!present(s), 'a caught statement cannot be presented again');
  setSpeaker(s, 0); selectStmt(s, 0); pickItem(s, 0); e = present(s); eq(e.kind, 'break'); eq(s.broken, 0); ok(/Auntie Musang gets the durians back/.test(e.judge), e.judge);
  ok(starEarned(s), 'a clean case earns a star');
}
{
  // case 5: the first story cracks and a new one replaces it
  const s = startCase(4, [1, 2, 3, 5, 6]);
  setSpeaker(s, 1); eq(visible(s, 1).map((x) => x.id), ['q1', 'q2', 'q3']);
  selectStmt(s, 1); pickItem(s, 1); let e = present(s); eq(e.kind, 'story'); eq(s.round, [0, 1]); eq(s.crack, [false, true]);
  eq(visible(s, 1).map((x) => x.id), ['r1', 'r2', 'r3']); eq(s.sel, 0);
  selectStmt(s, 2); pickItem(s, 2); e = present(s); eq(e.kind, 'break');
  // a recess mends the crack and starts the first story again
  const t = startCase(4, [1, 2, 3, 5, 6]); setSpeaker(t, 1); selectStmt(t, 1); pickItem(t, 1); present(t); eq(t.round, [0, 1]);
  for (let i = 0; i < MAX_PATIENCE; i++) { selectStmt(t, 0); pickItem(t, 5); present(t); }
  eq(t.last.kind, 'recess'); eq(t.round, [0, 0]); eq(t.crack, [false, false]); eq(t.opened, [1, 2, 3, 5, 6]);
}

// ---- save
{
  eq(parseSave(null), freshSave()); eq(parseSave('nonsense'), freshSave()); eq(parseSave('{"v":2,"done":[1]}'), freshSave());
  eq(parseSave(JSON.stringify({ v: 1, done: [1, 2, 9, 2, 'x'], stars: [2, 3], sound: false, open: { t3: [0, 1, 2], t4: [0, 1, 2, 3, 4, 5], bridge: [0, 9], zz: [1] } })),
    { v: 1, done: [1, 2], stars: [2], sound: false, open: { t3: [0, 1, 2] } }, 'the loader drops bad entries');
  let sv = freshSave();
  ok(caseOpen(sv, 1) && !caseOpen(sv, 2));
  const s = startCase(0); openPocket(s, 0); openPocket(s, 3);
  sv = notePockets(sv, s); eq(sv.open.t1, [0, 3]);
  const back = startCase(0, parseSave(JSON.stringify(sv)).open.t1); eq(back.opened, [0, 3]); eq(back.phase, 'pockets');
  for (const p of [1, 2, 4]) openPocket(back, p); beginHearing(back); setSpeaker(back, 0); selectStmt(back, 0); pickItem(back, 3); present(back);
  sv = finishCase(sv, back); eq(sv.done, [1]); eq(sv.stars, [1]); eq(sv.open.t1, undefined, 'a won case forgets its pockets');
  ok(caseOpen(sv, 2) && !caseOpen(sv, 3));
}

// ---- determinism: the same moves give the same states
{
  const run = () => { const s = startCase(4, [0, 1, 2, 3, 4]); const log = []; for (let i = 0; i < 30; i++) { setSpeaker(s, i % 2); selectStmt(s, i % 3); pickItem(s, s.opened[i % 5]); log.push(JSON.stringify(present(s)), JSON.stringify(press(s))); } return log.join('|') + JSON.stringify(s); };
  eq(run(), run(), 'deterministic');
}

console.log(`lost-and-found: ${checks} checks passed`);
