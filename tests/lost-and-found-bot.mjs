// Lost and Found bot: for every case, plays every one of the 21 ways to open five of the seven pockets through the
// engine's own actions, the way a careful player would (press everything, then present only an item whose caption
// visibly clashes with a statement on screen), and must win each with no wrong present. Then a careless player
// presents at random from a seeded generator, sits through recesses with the same pockets, and still wins; and an
// idle player loses nothing. Run after compiling the engine into .checks/ (npm test does).
import assert from 'node:assert/strict';
import {
  CASES, combos, startCase, openPocket, beginHearing, setSpeaker, selectStmt, pickItem, press, present, nextMove, visible, finishCase, freshSave,
  ownerOf, MAX_PATIENCE,
} from '../.checks/lost-and-found-game.js';

let games = 0, moves = 0;
const play = (ci, opened) => {
  const s = startCase(ci);
  for (const p of opened) assert.ok(openPocket(s, p));
  assert.ok(beginHearing(s));
  let guard = 0;
  while (s.phase === 'hearing' && guard++ < 200) {
    const m = nextMove(s);
    assert.ok(m, `${CASES[ci].id} pockets ${opened}: the careful player is stuck`);
    setSpeaker(s, m.who); selectStmt(s, m.i);
    if (m.kind === 'press') press(s);
    else { for (const p of m.pockets) pickItem(s, p); const e = present(s); assert.notEqual(e.kind, 'wrong'); }
    moves++;
  }
  assert.equal(s.phase, 'won', `${CASES[ci].id} pockets ${opened}: won`);
  assert.equal(s.wrongs, 0);
  assert.equal(s.broken, 1 - ownerOf(CASES[ci]), 'the thief breaks, never the owner');
  games++;
  return s;
};
let save = freshSave();
for (let ci = 0; ci < CASES.length; ci++) {
  let s;
  for (const opened of combos(7, 5)) s = play(ci, opened);
  save = finishCase(save, s);
  console.log(`case ${CASES[ci].n} (${CASES[ci].title}): all 21 five-pocket choices won with no wrong presents`);
}
assert.deepEqual(save.done, [1, 2, 3, 4, 5]); assert.deepEqual(save.stars, [1, 2, 3, 4, 5]);

// careless: random presses and presents (seeded), recesses keep the pockets, and the owner still gets the item back
let seed = 135;
const rnd = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
let recesses = 0;
for (let ci = 0; ci < CASES.length; ci++) for (const opened of combos(7, 5)) {
  const s = startCase(ci, opened);
  let guard = 0;
  while (s.phase === 'hearing' && guard++ < 5000) {
    setSpeaker(s, rnd(2)); selectStmt(s, rnd(visible(s, s.speaker).length));
    if (rnd(3) === 0) press(s);
    else { s.picked = []; pickItem(s, opened[rnd(5)]); if (rnd(2)) pickItem(s, opened[rnd(5)]); present(s); }
    assert.deepEqual(s.opened, opened, 'the pockets never change');
    assert.ok(s.patience >= 1 && s.patience <= MAX_PATIENCE);
  }
  assert.equal(s.phase, 'won', `careless ${CASES[ci].id} ${opened}`);
  assert.equal(s.broken, 1 - ownerOf(CASES[ci]));
  recesses += s.recesses;
}
assert.ok(recesses > 0, 'the careless player sat through recesses');

// idle: pressing, switching and picking without presenting never costs patience
for (let ci = 0; ci < CASES.length; ci++) {
  const s = startCase(ci, [0, 1, 2, 3, 4]);
  for (let t = 0; t < 500; t++) { setSpeaker(s, t % 2); selectStmt(s, t % 4); press(s); pickItem(s, t % 5); }
  assert.equal(s.patience, MAX_PATIENCE); assert.equal(s.phase, 'hearing');
}
console.log(`lost-and-found bot: ${games} careful games won (${moves} moves, no wrong presents); careless player won every choice through ${recesses} recesses; idle player lost nothing`);
