// Otter Defence bot. It plays every case without looking at the answers: each item carries the facts its card shows
// and each statement the claims it makes, and the bot's own table below (written from the field guide, kept here and
// not in the engine) says which facts contradict which claims. It searches everything, presses everything, compares
// every pair, then presents only where its table fires. It must clear all five cases without losing a leaf, and the
// engine must never call one of its reasoned presents wrong. Then a perfect run, and an idle player who only presses
// and compares: the idle player never loses a leaf. Run after compiling the engine into .checks/ (npm test does).
import assert from 'node:assert/strict';
import { CASES, GUIDE, LEAVES, startCase, search, startHearing, bag, canCompare, compare, visible, select, press, present, judge, accuse, gold, freshSave, finishCase } from '../.checks/otter-defence-game.js';

// claim -> the facts that prove it wrong, from the field guide pages
const CONTRA = {
  'fence-crosser:otter': ['fence-prints:claws', 'fence-prints:tail-drag', 'fence-prints:no-webbing'],   // otter: webbed, no tail drag
  'night-visitor:plain-tail': ['night-visitor:ringed-tail'],                                             // civet: ringed tail
  'culprit:macaque': ['night-visitor:ringed-tail', 'night-visitor:masked-face'],                         // macaque: plain tail
  'ledge-bird:rooster': ['ledge-bird:black'],                                                            // rooster: golden-orange
  'rooster-roost:high-tree': ['rooster-roost:low-bush'],                                                 // junglefowl: low bushes only
  'noise:rooster': ['rooster-roost:low-bush'],
  'planter-droppings:boar': ['planter-droppings:not-boar'],
  'culprit:boar': ['planter-droppings:not-boar'],
  'drumstick:flown-away': ['drumstick:under-table'],
  'culprit:black-bird': ['drumstick:fang-holes'],                                                        // a beak stabs; fangs make holes
  'drumstick:pecked': ['drumstick:fang-holes', 'drumstick:no-stabs'],
  'cat-near-table12:no': ['table12-visitor:cat-prints'],                                                 // cat: round, four toes, no claws
};
// facts that point the right way but need one more step: the engine may nudge on these, never call them wrong
const HALF = {
  'culprit:macaque': ['macaques-sleep-far'], 'night-visitor:plain-tail': ['macaques-sleep-far'],
  'ledge-bird:rooster': ['rooster:golden', 'rooster-roost:low-bush'], 'noise:rooster': ['ledge-bird:black'],
  'planter-droppings:boar': ['planter-droppings:pellets', 'boar-droppings:clumps'], 'culprit:boar': ['planter-droppings:pellets', 'boar-droppings:clumps'],
  'drumstick:pecked': ['crow-bite:stabs'], 'cat-at-stall:usually': ['table12-visitor:cat-prints'],
};
const fires = (claims, facts, table) => claims.some((cl) => (table[cl] ?? []).some((f) => facts.includes(f)));
// the culprit: the guide animal whose facts match the evidence (fangs + round four-toed prints)
const culpritFrom = (items) => { const f = items.flatMap((i) => i.facts); return f.includes('drumstick:fang-holes') && f.includes('table12-visitor:cat-prints') ? 'cat' : null; };

let save = freshSave(), presents = 0, nudges = 0;
for (const d of CASES) {
  const c = startCase(d.n);
  d.hotspots.forEach((_, i) => search(c, i));
  assert.ok(startHearing(c));
  if (canCompare(c)) { const b = bag(c).map((i) => i.id); for (const a of b) for (const x of b) if (a < x) compare(c, a, x); }
  let guard = 0;
  while (c.stage === 'hearing' && guard++ < 50) {
    for (let i = 0; i < visible(c).length; i++) press(c, i);
    const v = visible(c), items = bag(c);
    let done = false;
    for (let i = 0; i < v.length && !done; i++) for (const it of items) {
      if (!fires(v[i].claims, it.facts, CONTRA)) continue;
      select(c, i); const r = present(c, it.id); presents++;
      assert.notEqual(r.kind, 'wrong', `case ${d.n}: the engine called a reasoned present wrong: "${v[i].text}" vs ${it.name}: ${r.line}`);
      if (r.kind === 'nudge') { nudges++; continue; }
      done = true; break;
    }
    assert.ok(done, `case ${d.n}: the bot found nothing to present in testimony ${c.t + 1}`);
  }
  if (c.stage === 'culprit') { const who = culpritFrom(bag(c)); assert.ok(who && GUIDE[who]); assert.equal(accuse(c, who).kind, 'won'); }
  assert.equal(c.stage, 'won', `case ${d.n} won`); assert.equal(c.leaves, LEAVES); assert.ok(gold(c));
  save = finishCase(save, c);
  console.log(`case ${d.n} (${d.title}): cleared by reasoning, ${d.testimonies.length} testimon${d.testimonies.length > 1 ? 'ies' : 'y'}, no leaf lost`);
}
assert.deepEqual(save.done, [1, 2, 3, 4, 5]); assert.deepEqual(save.gold, [1, 2, 3, 4, 5]);

// the engine never calls a half-right present wrong, in any testimony, before or after pressing
for (const d of CASES) {
  const c = startCase(d.n); d.hotspots.forEach((_, i) => search(c, i)); startHearing(c);
  if (canCompare(c)) { const b = bag(c).map((i) => i.id); for (const a of b) for (const x of b) if (a < x) compare(c, a, x); }
  for (let t = 0; t < d.testimonies.length; t++) {
    c.t = t;
    for (let pass = 0; pass < 2; pass++) {
      if (pass) for (let i = 0; i < visible(c).length; i++) press(c, i);
      for (const st of visible(c)) for (const it of bag(c)) {
        if (!fires(st.claims, it.facts, CONTRA) && !fires(st.claims, it.facts, HALF)) continue;
        assert.notEqual(judge(c, st.id, it.id).kind, 'wrong', `case ${d.n} t${t + 1}: "${st.text}" vs ${it.name} reads as a contradiction but costs a leaf`);
      }
    }
  }
}

// a perfect run along the intended path: press only to reveal the statement that breaks
for (const d of CASES) {
  const c = startCase(d.n); d.hotspots.forEach((_, i) => search(c, i)); startHearing(c);
  if (canCompare(c)) for (const k of d.compares) compare(c, k.a, k.b);
  for (const ts of d.testimonies) {
    const b = ts.breaks.find((x) => ts.statements.find((s) => s.id === x.s).hidden) ?? ts.breaks[0]; // the intended path: press, then present
    const st = ts.statements.find((s) => s.id === b.s);
    if (st.hidden) press(c, visible(c).findIndex((s) => s.reveals === st.id));
    select(c, visible(c).findIndex((s) => s.id === b.s)); const r = present(c, b.item);
    assert.ok(r.kind === 'break' || r.kind === 'won', `case ${d.n}: perfect run`);
  }
  if (d.culprit) accuse(c, d.culprit.answer);
  assert.ok(gold(c), `case ${d.n}: perfect run earns the gold leaf`);
}

// idle: only presses, compares and selects, for a long while: never a leaf lost
for (const d of CASES) {
  const c = startCase(d.n); d.hotspots.forEach((_, i) => search(c, i)); startHearing(c);
  const ids = bag(c).map((i) => i.id);
  for (let t = 0; t < 500; t++) { select(c, t); press(c); if (canCompare(c)) compare(c, ids[t % ids.length], ids[(t + 1) % ids.length]); }
  assert.equal(c.leaves, LEAVES, `case ${d.n}: an idle player never loses a leaf`); assert.equal(c.t, 0);
}
console.log(`otter-defence bot: all 5 cases cleared by reasoning with ${presents} presents (${nudges} nudges) and no leaf lost; perfect runs gold; idle never lost a leaf`);
