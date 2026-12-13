// Takraw · Sepak raga circle rules: run by `npm test` against the compiled engine. The touch (the match's ring and
// perfect spot), the pick (only a fresh arrow after the touch, a held one spent until let go, no pick = a safe pass),
// the points (near 1, far 3, times the combo), the drop and the result, coins, the `raga` save field and determinism.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createTakraw, freshSave, parseSave } from '../.checks/takraw-game.js';
import { COMBO_STEP, JUGGLE, MEMBERS, MIN_PASS, RAGA_ART, WATCHERS, coinsFor, createRaga } from '../.checks/takraw-raga.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const run = (g, secs, f) => { for (let i = 0; i < secs * 120; i++) { g.step(1 / 120); if (f && f()) return true; } return false; };
const fresh = (seed = 3, save = freshSave()) => createRaga({ seed, save });
/** stand Dora on the ball's spot (dx metres off the middle) and wait for the touch */
const touchAt = (g, dx = 0) => { ok(run(g, 5, () => g.snapshot().need), 'a ball comes to Dora'); const s = g.snapshot(); g.A.dora.x = s.need.x + dx; g.A.dora.z = s.need.z; ok(run(g, 3, () => g.snapshot().pick), 'and she plays it'); };

/* content: the ring, the keys and every painting */
eq(MEMBERS.map((m) => m.k), ['dora', 'enzo', 'rider', 'uncle', 'auntie', 'mate'], 'six in the ring');
eq(Object.fromEntries(MEMBERS.filter((m) => m.key).map((m) => [m.key, m.k])), { ArrowRight: 'enzo', ArrowUp: 'uncle', ArrowLeft: 'mate' }, '← the teammate, ↑ Uncle across, → Enzo');
ok(MEMBERS.every((m) => m.front === ['rider', 'uncle', 'auntie'].includes(m.k)), 'the far side faces us; Dora, Enzo and the teammate are seen from behind');
for (const [k, ps] of Object.entries(RAGA_ART)) for (const p of ps) ok(existsSync(`public/takraw/raga-${k}-${p}.webp`), `raga-${k}-${p} painted`);
ok(existsSync('public/takraw/raga-voiddeck.jpg'), 'the void deck painted');
for (const k of WATCHERS) ok(existsSync(`public/takraw/crowd-${k}-watch.webp`), `${k} watches`);

/* the touch is the match's: the same reach and perfect spot, with assist and ankle tape */
for (const save of [freshSave(), { ...freshSave(), assist: false }, { ...freshSave(), tape: 3 }]) {
  const g = fresh(1, save), m = createTakraw({ seed: 1, save });
  ok(Math.abs(g.perfR() - m.perfR('recv')) < 1e-9, `the perfect spot matches the match (${g.perfR()})`);
}
ok(fresh().reach() === .72 && fresh(1, { ...freshSave(), assist: false }).reach() === .66, 'reach 0.72 m with assist, 0.66 without');

/* a round: Uncle starts it, a centre touch is perfect, the pick, the pass */
{
  const g = fresh(); g.start();
  ok(g.R.run && g.call.startsWith('Uncle starts it'), 'Uncle starts it');
  touchAt(g, 0);
  eq([g.R.touches, g.R.perfect, g.R.combo], [1, 1, 1], 'a centre touch is perfect and starts the combo');
  ok(g.call === 'Pick a pass: ← ↑ →', 'and the call says to pick');
  const x0 = g.A.dora.x; g.keyDown('ArrowUp'); run(g, MIN_PASS / 2);
  ok(g.R.score === 0 && g.snapshot().pick, 'a pass waits until the touch has read');
  g.keyUp('ArrowUp');   // a quick tap still counts
  ok(run(g, 1, () => !g.snapshot().pick) && g.R.score === 3 && g.R.far === 1, '↑ passes across to Uncle for 3');
  ok(g.A.dora.x === x0, 'and the arrow never moved her');
  touchAt(g, .45);
  eq([g.R.touches, g.R.perfect, g.R.combo], [2, 1, 0], 'a touch in the ring but off the middle is good, and ends the combo');
  g.keyDown('ArrowLeft'); ok(run(g, 1, () => !g.snapshot().pick) && g.R.score === 4 && g.R.near === 1, '← passes to the teammate for 1');
  ok(g.call.startsWith('To Tupai'), 'by name');
  // the arrow that picked is still held: it is spent, so Dora stays put until it is let go
  const x1 = g.A.dora.x; ok(run(g, 5, () => g.snapshot().need), 'the next one comes'); run(g, .3);
  ok(g.A.dora.x === x1, 'a held picking arrow does not run Dora');
  g.keyUp('ArrowLeft'); g.keyDown('ArrowLeft'); run(g, .2); ok(g.A.dora.x < x1, 'pressed again, it runs her'); g.keyUp('ArrowLeft');
  // an arrow held from before the touch does not pick: no pick means a safe near pass when the time runs out
  const g2 = fresh(9); g2.start(); g2.keyDown('ArrowRight'); run(g2, 5, () => g2.snapshot().need); const s = g2.snapshot(); g2.A.dora.x = s.need.x; g2.A.dora.z = s.need.z;
  ok(run(g2, 3, () => g2.snapshot().pick), 'touched while holding →');
  const xh = g2.A.dora.x; run(g2, JUGGLE * .8); ok(g2.snapshot().pick && g2.A.dora.x === xh, 'the held arrow neither picks nor moves her while she juggles');
  ok(run(g2, 1, () => !g2.snapshot().pick) && g2.R.near === 1 && /^No pick: a safe pass to (Enzo|Tupai) · \+1$/.test(g2.call), 'no pick: a safe pass, said on screen: ' + g2.call);
}

/* a quick tap let go before the pass plays still picks, and the arrow is free again afterwards; WASD works like the arrows */
{
  const g = fresh(4); g.start(); touchAt(g, 0);
  g.keyDown('ArrowUp'); run(g, MIN_PASS / 3); g.keyUp('ArrowUp');
  ok(run(g, 1, () => !g.snapshot().pick) && g.R.far === 1, 'a tap let go before the pass plays still picks it');
  ok(run(g, 5, () => g.snapshot().need), 'the next one comes');
  g.A.dora.z = -2.6; const z0 = g.A.dora.z; g.keyDown('ArrowUp'); run(g, .15); g.keyUp('ArrowUp'); ok(g.A.dora.z > z0, 'and that arrow runs Dora again');
  touchAt(g, 0); g.keyDown('ArrowUp'); ok(run(g, 1, () => !g.snapshot().pick) && g.R.far === 2, 'and picks again'); g.keyUp('ArrowUp');
  // a tap that goes down and up between two steps (a fast key press, or a quick D-pad tap) still picks
  touchAt(g, 0); g.keyDown('ArrowLeft'); g.keyUp('ArrowLeft'); ok(run(g, 1, () => !g.snapshot().pick) && g.R.near === 1, 'a tap between two steps still picks');
  const w = fresh(4); w.start(); ok(run(w, 5, () => w.snapshot().need), 'WASD: a ball comes');
  w.A.dora.x = 0; const x0 = w.A.dora.x; w.keyDown('KeyD'); run(w, .15); w.keyUp('KeyD'); ok(w.A.dora.x > x0, 'D runs Dora right');
  touchAt(w, 0); w.keyDown('KeyW'); ok(run(w, 1, () => !w.snapshot().pick) && w.R.far === 1, 'W passes across to Uncle'); w.keyUp('KeyW');
  touchAt(w, 0); w.keyDown('KeyA'); ok(run(w, 1, () => !w.snapshot().pick) && w.R.near === 1 && w.call.startsWith('To Tupai'), 'A passes to the teammate'); w.keyUp('KeyA');
}

/* the combo: every 4 perfect touches in a row add 1 to the multiplier */
{
  const g = fresh(5); g.start();
  for (let i = 0; i < COMBO_STEP; i++) { touchAt(g, 0); if (i < COMBO_STEP - 1) { g.keyDown('ArrowRight'); run(g, 1, () => !g.snapshot().pick); g.keyUp('ArrowRight'); } }
  eq([g.R.combo, g.R.mult], [4, 2], 'four perfect in a row: ×2');
  ok(g.call === 'Combo ×2!' && g.crowd().mood === 'cheer', 'called, and the watchers cheer');
  const before = g.R.score; g.keyDown('ArrowUp'); run(g, 1, () => !g.snapshot().pick); g.keyUp('ArrowUp');
  eq(g.R.score - before, 6, 'the far pass is now worth 6');
}

/* the drop: out of the ring ends the round; coins, the best and the result */
{
  const save = freshSave(), g = fresh(7, save); g.start();
  touchAt(g, 0); g.keyDown('ArrowUp'); run(g, 1, () => !g.snapshot().pick); g.keyUp('ArrowUp');
  ok(run(g, 5, () => g.snapshot().need), 'the return comes');
  const s = g.snapshot(); g.A.dora.x = s.need.x > 0 ? s.need.x - 1.2 : s.need.x + 1.2; g.A.dora.z = s.need.z;
  ok(run(g, 3, () => g.R.over) && /^Too far from the ring|^Just outside the ring/.test(g.call), 'out of the ring: dropped');
  ok(g.view().actors.find((a) => a.k === 'uncle').pose === 'groan' && g.view().actors.find((a) => a.k === 'dora').pose === 'sad', 'the ring groans, Dora is sad');
  let r = null; run(g, 3, () => { const e = g.events.find((x) => x.type === 'result'); if (e) r = e.r; return !!r; });
  ok(r && !g.R.run, 'the result comes 1.6 s later');
  eq([r.score, r.touches, r.perfect, r.far, r.coins, r.first, r.newBest], [3, 1, 1, 1, coinsFor(3), true, false], 'the first round sets the best without calling it new');
  eq(save.raga, { score: 3, touches: 1, combo: 1 }, 'the best is in the save');
  ok(g.events.some((e) => e.type === 'save'), 'and saved');
  // a second, better round is a new best; a worse one keeps the best
  g.events.length = 0; g.start();
  for (let i = 0; i < 3; i++) { touchAt(g, 0); g.keyDown('ArrowUp'); run(g, 1, () => !g.snapshot().pick); g.keyUp('ArrowUp'); }
  run(g, 5, () => g.snapshot().need); const s2 = g.snapshot(); g.A.dora.x = s2.need.x > 0 ? s2.need.x - 1.2 : s2.need.x + 1.2; g.A.dora.z = s2.need.z;
  r = null; run(g, 6, () => { const e = g.events.find((x) => x.type === 'result'); if (e) r = e.r; return !!r; });
  ok(r.newBest && !r.first && r.score === 9 && save.raga.score === 9 && save.raga.touches === 3, 'a better round is a new best');
  ok(save.coins === coinsFor(3) + coinsFor(9), 'coins add up: ' + save.coins);
}

/* coins: sublinear, nothing for a touch or two */
eq([0, 1, 3, 4, 100, 400].map(coinsFor), [0, 0, 1, 1, 13, 28], 'coins for a score');

/* the save: field by field, no key bump; Reset clears it */
{
  eq(parseSave(null), freshSave(), 'a fresh save has no raga field');
  eq(parseSave(JSON.stringify({ coins: 4 })).raga, undefined, 'an older save loads without one');
  eq(parseSave(JSON.stringify({ raga: { score: '9', touches: 1e9, combo: 3.7 } })).raga, { score: 0, touches: 99999, combo: 3 }, 'each field is checked and clamped');
  eq(parseSave(JSON.stringify({ raga: [1] })).raga, undefined, 'a broken field is dropped');
  const back = parseSave(JSON.stringify({ coins: 5, raga: { score: 40, touches: 22, combo: 6 } }));
  eq([back.coins, back.raga], [5, { score: 40, touches: 22, combo: 6 }], 'and survives a reload');
  const m = createTakraw({ seed: 1, save: back }); m.reset(); ok(!('raga' in m.P), 'Reset clears it');
}

/* determinism: the same seed and the same inputs give the same round */
{
  const play = (seed) => { const g = fresh(seed); g.start(); const log = []; for (let i = 0; i < 6; i++) { if (!run(g, 5, () => g.snapshot().need)) break; const s = g.snapshot(); log.push(s.need.x.toFixed(4)); g.A.dora.x = s.need.x + .1; g.A.dora.z = s.need.z; run(g, 3, () => g.snapshot().pick); g.keyDown(i % 2 ? 'ArrowUp' : 'ArrowLeft'); run(g, 1, () => !g.snapshot().pick); g.keyUp('ArrowUp'); g.keyUp('ArrowLeft'); } return log.join() + '|' + g.R.score; };
  eq(play(11), play(11), 'a seed replays a round exactly'); ok(play(11) !== play(12), 'and another seed plays differently');
}
{ const proR = createRaga({ seed: 1, save: { ...freshSave(), ball: 1 } }); proR.start(); ok(proR.view().ball.pro === true, 'raga shows the competition ball when owned');
  const plainR = createRaga({ seed: 1, save: freshSave() }); plainR.start(); ok(plainR.view().ball.pro === false, 'and the plain ball otherwise'); }
console.log(`takraw raga rules: ${n} checks passed`);
