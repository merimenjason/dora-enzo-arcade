// Court Clerk bot: plays all ten days through the engine's own actions the way a careful player would (ask every
// witness, send Enzo when he is there, read the excuse), choosing each gate with the rule-based solver from only what
// it has revealed. It must clear every day with no wrong sends. Then an idle player sits through every case and
// sends nothing: the frown never moves. Run after compiling the engine into .checks/ (npm test does).
import assert from 'node:assert/strict';
import { DAYS, startDay, current, ask, sendEnzo, pick, stamp, next, solve, freshSave, finishDay, canSendEnzo } from '../.checks/court-clerk-game.js';

let save = freshSave(), sends = 0;
for (const d of DAYS) {
  const s = startDay(d.n);
  let guard = 0;
  while (s.phase !== 'dayDone' && guard++ < 100) {
    const c = current(s);
    c.witnesses.forEach((_, i) => ask(s, i));
    if (canSendEnzo(s)) sendEnzo(s);
    // the solver sees only what was revealed: unasked witnesses and an unfetched scroll are left out
    const seen = { ...c, witnesses: c.witnesses.filter((_, i) => s.asked[i]), scroll: s.scroll ? c.scroll : undefined };
    const g = solve(seen, s.day);
    assert.equal(g.length, 1, `day ${d.n} case ${c.id}: one gate fits after asking everything`);
    pick(s, g[0]); const v = stamp(s); sends++;
    assert.ok(v.ok, `day ${d.n} case ${c.id}: the bot's send is right (${v.line})`);
    next(s);
  }
  assert.equal(s.phase, 'dayDone'); assert.equal(s.frown, 0);
  save = finishDay(save, s);
  console.log(`day ${d.n} (${d.title}): ${d.cases} cases, no wrong sends, star`);
}
assert.deepEqual(save.done, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); assert.deepEqual(save.stars, save.done);

// idle: nothing pressed, or only the free actions, for a long while: the frown never moves
for (const d of DAYS) {
  const s = startDay(d.n);
  for (let t = 0; t < 1000; t++) { if (t % 7 === 0) ask(s, t % 3); if (t % 11 === 0) sendEnzo(s); stamp(s); }
  assert.equal(s.frown, 0, `day ${d.n}: an idle player never moves the frown`);
  assert.equal(s.phase, 'case');
}
console.log(`court-clerk bot: all 10 days cleared with ${sends} sends and no wrong ones; idle player never frowned`);
