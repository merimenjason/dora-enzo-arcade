// Compile lib/gasing-career.ts alongside lib/gasing-game.ts into .checks first.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  available,
  beginBout,
  careerFace,
  finishBout,
  freshCareer,
  loaner,
  nextBout,
  parseCareer,
  readCareer,
  switchCircuit,
} from '../.checks/gasing-career.js';
import { ARENAS, BUILDS, buildKey } from '../.checks/gasing-data.js';
import {
  counterWindow,
  createGameState,
  FIXED_DT,
  isBlueprintUnlocked,
  restartMatch,
  stepGame,
} from '../.checks/gasing-game.js';
import { SPINNERS, JOURNAL, DISTRICTS } from '../.checks/gasing-ledger.js';

const state = createGameState(160);
const starter = structuredClone(state.save.loadout);
const arenasBefore = structuredClone(ARENAS);
const input = { steerX: 0, steerZ: 0, dash: false, whip: false, launchHold: false, launchRelease: false };
const roundTrip = (c) => parseCareer(JSON.parse(JSON.stringify(c)));

assert.equal(SPINNERS.length, 28);
assert.equal(DISTRICTS.length, 7);
assert.equal(JOURNAL.length, 8);
for (const field of ['name', 'top', 'order', 'line', 'grudge', 'winLine', 'lossLine']) {
  assert.equal(new Set(SPINNERS.map((r) => r[field])).size, 28, 'duplicate ' + field);
}
for (let i = 0; i < 28; i++) {
  assert.ok(existsSync(new URL('../public' + careerFace(i), import.meta.url)), careerFace(i));
  if (i % 4 === 3) assert.equal(SPINNERS[i].name, ARENAS[i >> 2].bossName);
}
assert.equal(new Set(SPINNERS.map((_, i) => careerFace(i))).size, 28);
assert.deepEqual(readCareer(), freshCareer()); // Node without window
assert.deepEqual(parseCareer(null), freshCareer());
assert.deepEqual(parseCareer({ season: 2, focus: 28, wins: [-1, 0.1, NaN, 1], last: [{}] }), freshCareer());
assert.deepEqual(
  parseCareer({ signed: 0, focus: 27, wins: [-1, 0.1, NaN, 1], contracts: [true] }),
  freshCareer(),
);
assert.equal(switchCircuit(freshCareer()).season, 1);
assert.throws(() => nextBout(freshCareer(), 0, true, starter), /Locked/);
assert.throws(() => nextBout(freshCareer(), 3, false, starter), /Locked/);
assert.throws(() => nextBout(freshCareer(), 4, false, starter), /Locked/);
assert.equal(available(freshCareer(), -1), false);
assert.equal(available(freshCareer(), 1.5), false);

// Use an actual engine result for each settlement. Only the final KO and
// conditions are scripted so combat tuning never makes this test flaky.
function duel(c, id, { win = true, contract = false, bad = false } = {}) {
  const before = structuredClone(c);
  const shards = state.save.shards;
  const b = nextBout(c, id, contract, starter);
  beginBout(state, b);
  assert.equal(state.mode, 'career');
  assert.equal(state.phase, 'launch');
  assert.equal(state.arenaIndex, id >> 2);
  assert.equal(state.arena.bossName, b.name);
  assert.equal(state.bout.plus, c.season === 2);
  const opening = c.season === 1 && id === 0 && !contract && c.wins[0] === 0;
  assert.equal(state.bout.openingDuel, opening);
  assert.equal(state.rivals[0].counterLead, opening ? 0.4 : 0.23);
  assert.deepEqual(state.activeLoadout, b.loadout);
  assert.deepEqual(state.save.loadout, starter);
  if (contract) {
    assert.equal(b.toWin, 1);
    assert.deepEqual(b.loadout, SPINNERS[id].kit);
    assert.ok(b.modifier && b.condition);
  }
  if (c.season === 2) {
    assert.ok(b.modifier);
    assert.notEqual(b.rivalLoadout.core, SPINNERS[id].kit.core);
    assert.ok(b.top.endsWith('Mk II'));
  }
  state.phase = 'duel';
  state.player.rpm = 1400;
  if (win) for (const t of state.rivals) t.spinOut = true;
  else state.player.spinOut = true;
  stepGame(state, input, FIXED_DT);
  const m = state.summary;
  assert.equal(m.won, win);
  assert.equal(state.save.shards, shards, 'engine paid a career bonus');
  if (contract) {
    const goal = SPINNERS[id].goal;
    m.perfectLaunch = !bad;
    m.counters = bad ? 0 : 1;
    m.clashes = bad ? 2 : 3;
    m.elapsed = bad ? 45 : 44.9;
    m.finalRpm = bad ? 599 : 600;
    m.koMethod = bad ? 'timeout' : goal === 'edge' ? 'ringout' : 'spinout';
    state.matchCarves = bad ? 0 : 1;
    state.matchWhiffs = bad ? 1 : 0;
    state.matchWhipBoosts = goal === 'dry' ? Number(bad) : Number(!bad);
  }
  const result = finishBout(state, c, b);
  assert.deepEqual(c, before, 'mutated previous career');
  assert.equal(result.played[id], c.played[id] + 1);
  assert.equal(m.shardsEarned, win && !bad && (contract || b.you + 1 === b.toWin) ? b.reward : 0);
  assert.equal(state.save.shards, shards + m.shardsEarned);
  assert.equal(finishBout(state, result, b), result, 'duplicate settlement on new save');
  assert.equal(finishBout(state, c, b), c, 'duplicate settlement on stale save');
  assert.equal(state.save.shards, shards + m.shardsEarned);
  assert.deepEqual(roundTrip(result), result);
  return result;
}

// Play the opening duel with starter gear, reacting to gold after a quarter
// second. No whips, carves, perfect launch or scripted KO required.
{
  const lesson = createGameState();
  beginBout(lesson, nextBout(freshCareer(), 0, false, starter));
  restartMatch(lesson);
  lesson.autoSteer = true;
  lesson.dashAim = 'classic';
  lesson.launchCharging = true;
  lesson.launchCharge = 0.62;
  stepGame(lesson, { ...input, launchRelease: true });
  const pip = lesson.rivals[0];
  let wasGold = false;
  let dashFrame = -1;
  let firstWarning = false;
  for (let frame = 0; frame < 60 / FIXED_DT && lesson.phase === 'duel'; frame++) {
    if (!firstWarning && pip.aiState === 'windup') {
      assert.ok(lesson.elapsed >= 1.9);
      assert.ok(pip.telegraphMax >= 1);
      assert.equal(pip.guardTimer, 0);
      firstWarning = true;
    }
    const gold = counterWindow(pip);
    if (gold && !wasGold) dashFrame = frame + Math.round(0.25 / FIXED_DT);
    wasGold = gold;
    stepGame(lesson, { ...input, dash: frame === dashFrame });
  }
  assert.ok(firstWarning);
  assert.ok(lesson.matchCounters > 0);
  assert.ok(lesson.summary?.won);
}

let c = duel(freshCareer(), 2);
assert.equal(c.you[2], 1);
assert.equal(c.wins[2], 0);
assert.equal(nextBout(c, 2, false, starter).rivalLoadout.core, 'ember');
c = duel(c, 2, { win: false });
assert.equal(c.them[2], 1);
assert.match(nextBout(c, 2, false, { ...starter, crown: 'ironwood' }).line, /Ironwood/);
c = duel(c, 2, { win: false });
assert.equal(c.losses[2], 1);
assert.equal(c.you[2] + c.them[2], 0);
assert.equal(c.focus, 2);
c = duel(c, 0, { win: false });
c = duel(roundTrip(c), 0); // Losing and reloading must keep the gentler opener.
c = duel(c, 0); // a real rematch cannot count as a second local rival
assert.equal(c.wins[0], 2);
assert.equal(available(c, 3), false);
assert.equal(available(c, 4), false);
assert.equal(state.save.unlockedArenas, 1);
assert.equal(state.save.relics[0], 0);
assert.equal(c.contracts[0], false);
c = duel(c, 0, { contract: true, win: false });
assert.equal(c.contracts[0], false);
c = duel(c, 0, { contract: true });
assert.equal(c.contracts[0], true);
c = duel(c, 0, { contract: true });
assert.equal(state.summary.shardsEarned, 0);
c = duel({ ...c, borrow: true, signed: 0 }, 1);
assert.deepEqual(state.activeLoadout, SPINNERS[0].kit);
assert.notDeepEqual(state.activeLoadout, state.save.loadout);
assert.equal(
  new Set(
    DISTRICTS.map((_, i) => {
      const { crown, core, tip } = loaner(freshCareer(), i * 4);
      return buildKey(crown, core, tip);
    }),
  ).size,
  BUILDS.length,
);

function runRoute(start) {
  let save = start;
  let rounds = 0;
  for (let id = 0; id < 28; id++) {
    const district = id >> 2;
    assert.equal(save.focus, id);
    assert.ok(available(save, id));
    assert.equal(nextBout(save, id, false, starter).toWin, [1, 2, 2, 3][id % 4]);
    const oldRelics = [...state.save.relics];
    while (!save.wins[id]) {
      if (id % 4 < 3) assert.equal(available(save, district * 4 + 3), false);
      assert.equal(available(save, district * 4 + 4), false);
      assert.deepEqual(state.save.relics, oldRelics);
      save = duel(save, id);
      rounds++;
    }
    if (id % 4 === 3) {
      assert.equal(state.save.relics[district], 1);
      assert.ok(state.save.arenaStars[district] > 0);
      assert.ok(isBlueprintUnlocked(state.save, district + 1));
    }
    // Fail every distinct condition on a winning duel, then fulfil it.
    const focus = save.focus;
    const wins = save.wins.slice();
    save = duel(save, id, { contract: true, bad: true });
    assert.equal(save.contracts[id], false, SPINNERS[id].goal);
    save = duel(save, id, { contract: true });
    assert.equal(save.contracts[id], true);
    assert.deepEqual(save.wins, wins);
    save.focus = focus;
  }
  assert.equal(rounds, 56);
  assert.equal(save.ceremony, true);
  assert.ok(save.contracts.every(Boolean));
  assert.equal(state.save.unlockedArenas, 7);
  return save;
}
state.save.arenaStars[0] = 3; // imported tournament progress
const original = runRoute(freshCareer());
assert.equal(state.save.arenaStars[0], 3);
const after = switchCircuit(original);
assert.equal(after.season, 2);
assert.equal(after.ceremony, false);
assert.equal(after.focus, 0);
assert.equal(available(after, 27), false);
const afterRound = duel(after, 1);
const back = switchCircuit(roundTrip(afterRound));
assert.deepEqual(back.wins, original.wins);
assert.deepEqual(back.contracts, original.contracts);
assert.equal(back.ceremony, false);
assert.deepEqual(switchCircuit(back), afterRound);
const champions = runRoute(after);
assert.deepEqual(roundTrip(champions), champions);
assert.deepEqual(ARENAS, arenasBefore, 'career contaminated the tournament');
assert.deepEqual(state.save.loadout, starter);
console.log(
  'Gasing career passed · 2 circuits, 112 series rounds, 56 contracts, rematches, resets, save integrity and Forge progression.',
);
