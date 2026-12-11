// Otter Defence engine suite: the case data is whole and fair (every item is reachable, every hidden statement sits
// behind a press, every testimony can break, every nudge names its next step, no wrong line is generic), each case
// adds exactly one new thing, the costs (a wrong present takes one leaf; press, nudge and compare are free), the
// hornbill's fig break restarting the hearing with the evidence kept, determinism and the save loader.
// Run after compiling the engine into .checks/ (npm test does).
import assert from 'node:assert/strict';
import {
  CASES, GUIDE, WITNESS, LEAVES, SAVE_KEY, startCase, search, allFound, startHearing, guidePages, itemDef, bag, canCompare, compare,
  testimony, visible, select, press, judge, present, accuse, gold, parseSave, freshSave, toCur, resume, finishCase, caseOpen,
} from '../.checks/otter-defence-game.js';

let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
eq(SAVE_KEY, 'otter-defence-v1', 'save key');
eq(CASES.length, 5, 'five cases');

/** a case with every hotspot searched, in the hearing */
const inHearing = (n) => { const c = startCase(n); CASES[n - 1].hotspots.forEach((_, i) => search(c, i)); ok(startHearing(c), `case ${n}: hearing opens`); return c; };
const pressAll = (c) => { for (let i = 0; i < visible(c).length; i++) press(c, i); };
const compareAll = (c) => { const b = bag(c).map((i) => i.id); for (const a of b) for (const x of b) if (a < x) compare(c, a, x); };

// ---------------------------------------------------------------- the data is whole
for (const d of CASES) {
  const where = `case ${d.n}`;
  const itemIds = new Set(d.items.map((i) => i.id)), made = new Set(d.compares.map((k) => k.make.id));
  eq(d.hotspots.length, d.items.length, `${where}: one hotspot per item`);
  for (const h of d.hotspots) { ok(itemIds.has(h.item), `${where}: hotspot ${h.label} gives a real item`); if (h.guide) ok(GUIDE[h.guide], `${where}: guide page ${h.guide}`); ok(h.x > 0 && h.x < 1536 && h.y > 0 && h.y < 1024, `${where}: hotspot on stage`); }
  for (const k of d.compares) ok(itemIds.has(k.a) && itemIds.has(k.b), `${where}: compare uses found items`);
  for (const it of [...d.items, ...d.compares.map((k) => k.make)]) { ok(/^The /.test(it.shows) && it.shows.endsWith('.'), `${where}: ${it.id} says what it shows`); ok(it.card.length > 20, `${where}: ${it.id} has a card`); }
  ok(d.testimonies.length >= 1, `${where}: a testimony`);
  d.testimonies.forEach((ts, ti) => {
    ok(WITNESS[ts.who], `${where} t${ti}: a real witness`);
    const ids = ts.statements.map((s) => s.id);
    for (const s of ts.statements) {
      ok(s.text && s.press && s.topic, `${where} t${ti} ${s.id}: text, press and topic`);
      if (s.hidden) ok(ts.statements.some((r) => r.reveals === s.id && !r.hidden), `${where} t${ti}: hidden ${s.id} is behind a press of a visible statement`);
      if (s.reveals) { ok(ids.includes(s.reveals), `${where}: reveals a real statement`); eq(ids.indexOf(s.reveals), ids.indexOf(s.id) + 1, `${where}: a revealed statement sits right after its revealer`); }
    }
    ok(ts.breaks.length >= 1, `${where} t${ti}: something breaks it`);
    for (const b of ts.breaks) { ok(ids.includes(b.s), `${where}: break on a real statement`); ok(itemIds.has(b.item) || made.has(b.item), `${where}: break item ${b.item} is reachable`); ok(b.line.length > 30, `${where}: break line`); }
    for (const n of ts.nudges) {
      ok(ids.includes(n.s) && (itemIds.has(n.item) || made.has(n.item)), `${where}: nudge on real things`);
      ok(/press|compare|show|keep listening|picture|what was/i.test(n.line), `${where} t${ti}: nudge "${n.line}" names its next step`);
      ok(!ts.breaks.some((b) => b.s === n.s && b.item === n.item) || n.whileHidden, `${where}: a nudge only shadows a break while the statement is hidden`);
    }
    ok(ts.after && ts.intro, `${where} t${ti}: intro and after lines`);
  });
  ok(d.reveal && d.free && d.teach && d.newThing && d.news, `${where}: story lines`);
}

// ---------------------------------------------------------------- one new thing per case
const hasHidden = (d) => d.testimonies.some((t) => t.statements.some((s) => s.hidden));
const firstCase = (f) => CASES.find(f)?.n;
eq(firstCase(hasHidden), 2, 'pressing to reveal is new in case 2');
eq(firstCase((d) => d.testimonies.length > 1), 3, 'a second witness is new in case 3');
eq(firstCase((d) => d.compares.length > 0), 4, 'comparing is new in case 4');
eq(firstCase((d) => !!d.culprit), 5, 'naming the culprit is new in case 5');
const c1 = CASES[0]; ok(!hasHidden(c1) && c1.testimonies.length === 1 && !c1.compares.length && !c1.culprit, 'case 1 teaches press and present only');
eq(CASES.map((d) => new Set(d.items.map((i) => i.kind)).size > 0 && d.items[0].kind), ['tracks', 'photo', 'feather', 'droppings', 'bite'], 'each case leads with its new kind of evidence');
ok(!canCompare(startCase(3)) && canCompare(startCase(4)) && canCompare(startCase(5)), 'Compare appears in case 4 and stays');

// ---------------------------------------------------------------- every cell is classified, every wrong line is its own
for (const d of CASES) {
  const c = inHearing(d.n);
  compareAll(c);
  for (let ti = 0; ti < d.testimonies.length; ti++) {
    c.t = ti;
    for (const phase of ['before', 'after']) {
      if (phase === 'after') pressAll(c);
      for (const st of visible(c)) for (const it of bag(c)) {
        const j = judge(c, st.id, it.id);
        ok(['break', 'nudge', 'wrong'].includes(j.kind), `case ${d.n}: classified`);
        if (j.kind === 'wrong') { ok(j.line.startsWith(it.shows) && j.line.includes(st.topic), `case ${d.n} t${ti} ${st.id}/${it.id}: wrong line built from the item and the statement`); ok(!/doesn't contradict|good clue/i.test(j.line), 'no generic line'); }
      }
    }
  }
}

// ---------------------------------------------------------------- investigation
{
  const c = startCase(1);
  ok(!startHearing(c), 'no hearing before searching');
  eq(search(c, 0).id, 'fenceCast', 'search gives the item'); eq(search(c, 0), null, 'a hotspot gives once');
  eq(guidePages(c), ['monitor'], 'the fence opens the monitor lizard page');
  ok(!allFound(c) && !startHearing(c), 'still not all found');
  search(c, 1); search(c, 2); ok(allFound(c) && startHearing(c), 'all found: the hearing opens');
  eq(c.stage, 'hearing'); eq(search(c, 0), null, 'no searching in the hearing');
  eq(bag(c).map((i) => i.id), ['fenceCast', 'holtCast', 'scale'], 'the bag, in hotspot order');
}

// ---------------------------------------------------------------- costs
{
  const c = inHearing(1);
  pressAll(c); eq(c.leaves, LEAVES, 'pressing is free');
  select(c, 0); let r = present(c, 'scale'); eq(r.kind, 'wrong'); eq(c.leaves, LEAVES - 1, 'a wrong present costs one leaf'); ok(r.line.includes('koi scale'), 'and says what the item shows');
  ok(select(c, -1) && c.sel === visible(c).length - 1, 'selection wraps');
  select(c, 2); r = present(c, 'fenceCast'); eq(r.kind, 'won', 'case 1 breaks on the fence cast'); ok(r.line.includes('webbed'));
  eq(c.stage, 'won'); ok(!gold(c), 'no gold leaf after a wrong present');
}
{
  const c = inHearing(2); select(c, 2);
  let r = present(c, 'photo'); eq(r.kind, 'nudge', 'photo on 3 before pressing is a nudge'); ok(/Press her/.test(r.line)); eq(c.leaves, LEAVES, 'nudges are free');
  eq(visible(c).length, 4, 'four cards before pressing');
  const p = press(c, 2); ok(p.revealed && p.revealed.id === 'c2', 'pressing 3 adds 3b'); eq(visible(c).length, 5); eq(visible(c)[3].id, 'c2', 'right after it');
  eq(press(c, 2).revealed, null, 'only once');
  select(c, 3); r = present(c, 'photo'); eq(r.kind, 'won'); ok(gold(c), 'gold leaf with no leaf lost');
}
{
  const c = inHearing(3); select(c, 2);
  let r = present(c, 'ledgeFeather'); eq(r.kind, 'break'); eq(c.t, 1, 'the second witness takes the stand'); eq(testimony(c).who, 'robin'); eq(c.stage, 'hearing'); ok(r.next.includes('Mrs Murai'));
  select(c, 1); r = present(c, 'roostFeather'); eq(r.kind, 'won');
}
{
  const c = inHearing(4); select(c, 2);
  let r = present(c, 'planterJar'); eq(r.kind, 'nudge'); ok(/Compare/.test(r.line)); eq(c.leaves, LEAVES);
  eq(compare(c, 'planterJar', 'poster').made, null, 'a pair that says nothing'); ok(/don't make a new clue together/.test(compare(c, 'poster', 'planterJar').line));
  eq(compare(c, 'planterJar', 'planterJar').made, null, 'not with itself');
  const k = compare(c, 'wallowJar', 'planterJar'); eq(k.made.id, 'sideBySide', 'either order makes the side-by-side card'); eq(c.leaves, LEAVES, 'comparing is free');
  eq(compare(c, 'planterJar', 'wallowJar').made, null, 'only once'); eq(bag(c).at(-1).id, 'sideBySide', 'it goes in the bag');
  r = present(c, 'sideBySide'); eq(r.kind, 'won');
}
{
  const c = inHearing(5);
  pressAll(c); select(c, 3); let r = present(c, 'drumstick'); eq(r.kind, 'break'); eq(testimony(c).who, 'cat');
  select(c, 1); r = present(c, 'drumstick'); eq(r.kind, 'break'); eq(c.t, 2);
  select(c, 1); r = present(c, 'chilli'); eq(r.kind, 'break'); eq(c.stage, 'culprit', 'then name the culprit');
  eq(accuse(c, 'pigeon'), null, 'only the gallery');
  r = accuse(c, 'crow'); eq(r.kind, 'wrong'); ok(/V-shaped/.test(r.line)); eq(c.leaves, LEAVES - 1);
  r = accuse(c, 'cat'); eq(r.kind, 'won'); eq(c.stage, 'won'); ok(!gold(c));
}

// ---------------------------------------------------------------- the fig break
{
  const c = inHearing(5); pressAll(c); select(c, 3); present(c, 'drumstick');
  press(c, 0); compare(c, 'drumstick', 'chilli');
  const keepFound = [...c.found], keepRevealed = [...c.revealed];
  let r;
  for (let i = 0; i < LEAVES; i++) { select(c, 2); r = present(c, 'stall'); }
  eq(r.kind, 'adjourn', 'the fifth wrong present adjourns'); eq(c.t, 0, 'the hearing starts again'); eq(c.leaves, LEAVES, 'with every leaf');
  eq(c.stage, 'hearing', 'not the investigation'); eq(c.found, keepFound, 'evidence kept'); eq(c.revealed, keepRevealed, 'revealed statements kept'); eq(c.lost, LEAVES); eq(c.restarts, 1);
  const c4 = inHearing(4); compare(c4, 'planterJar', 'wallowJar'); for (let i = 0; i < LEAVES; i++) { select(c4, 0); present(c4, 'poster'); }
  ok(c4.made.includes('sideBySide'), 'a compared item survives the fig break');
}

// ---------------------------------------------------------------- determinism
{
  const run = () => { const c = inHearing(5); pressAll(c); select(c, 1); present(c, 'crust'); select(c, 3); present(c, 'drumstick'); press(c, 1); select(c, 1); present(c, 'chilli'); return JSON.stringify(c); };
  eq(run(), run(), 'the same moves give the same state');
}

// ---------------------------------------------------------------- save
{
  eq(parseSave(null), freshSave()); eq(parseSave('nope'), freshSave()); eq(parseSave('{"v":0,"done":[1]}'), freshSave(), 'an old version is ignored');
  const sv = parseSave(JSON.stringify({ v: 1, done: [1, 2, 2, 9, 'x'], gold: [2, 3], sound: false, cur: null }));
  eq(sv.done, [1, 2]); eq(sv.gold, [2], 'gold only on done cases'); eq(sv.sound, false);
  ok(caseOpen(sv, 3) && !caseOpen(sv, 4) && caseOpen(freshSave(), 1), 'cases open in order');
  // mid-case resume keeps everything, including the leaves lost
  const c = inHearing(2); press(c, 2); select(c, 0); present(c, 'bag');
  const saved = parseSave(JSON.stringify({ ...freshSave(), done: [1], cur: toCur(c) }));
  const r = resume(saved.cur);
  eq([r.n, r.stage, r.found, r.t, r.revealed, r.leaves, r.lost], [2, 'hearing', c.found, 0, ['0:c2'], LEAVES - 1, 1], 'a reload resumes the case exactly');
  select(r, 3); present(r, 'photo'); ok(r.stage === 'won' && !gold(r), 'a reload cannot earn a gold leaf');
  eq(parseSave(JSON.stringify({ ...freshSave(), cur: toCur(c) })).cur, null, 'a case not yet open is not resumed');
  eq(parseSave(JSON.stringify({ ...freshSave(), cur: { n: 1, stage: 'hearing', found: ['fenceCast'], leaves: 99 } })).cur.stage, 'investigate', 'a hearing without all the evidence goes back to searching');
  const c5 = inHearing(5); pressAll(c5); select(c5, 3); present(c5, 'drumstick'); select(c5, 1); present(c5, 'drumstick'); select(c5, 1); present(c5, 'chilli');
  const r5 = resume(parseSave(JSON.stringify({ ...freshSave(), done: [1, 2, 3, 4], cur: toCur(c5) })).cur); eq(r5.stage, 'culprit'); eq(accuse(r5, 'cat').kind, 'won', 'the culprit pick resumes');
  let s2 = finishCase(freshSave(), r); eq([s2.done, s2.gold, s2.cur], [[2], [], null]);
  const w = inHearing(1); select(w, 2); present(w, 'fenceCast'); s2 = finishCase(s2, w); eq([s2.done, s2.gold], [[1, 2], [1]]);
  eq(toCur(w), null, 'a won case leaves nothing in progress');
}

console.log(`otter-defence: ${checks} checks passed`);
