import assert from 'node:assert/strict';
import {
  MAX_SQUAD,
  ROLL_COST,
  UNIT_COST,
  buySnackForSlot,
  buyUnitToSlot,
  finishBattleRound,
  newGame,
  rerollShop,
  sellSquadUnit,
  startBattleRound,
  startRun,
  swapOrMergeSquadSlots,
} from '../.checks/critter-cup-game.js';

const quick = process.argv.includes('--quick');
const seeds = quick ? [12401, 12402] : [12401, 12402, 12403, 12404];

function smartDraftTurn(g) {
  let safety = 0;
  while (g.acorns >= 2 && safety++ < 20) {
    let acted = false;

    // 1. Always merge matching duplicates if affordable!
    for (let si = 0; si < g.shopUnits.length && !acted; si++) {
      const su = g.shopUnits[si].unit;
      if (!su || g.acorns < UNIT_COST) continue;
      const matchIdx = g.squad.findIndex(
        (u) => u && u.defId === su.defId && u.lv < 3,
      );
      if (matchIdx >= 0) {
        buyUnitToSlot(g, si, matchIdx);
        acted = true;
      }
    }
    if (acted) continue;

    // 2. Fill empty squad slots with strongest available recruits
    const emptyIdx = g.squad.findIndex((u) => u === null);
    if (emptyIdx >= 0 && g.acorns >= UNIT_COST) {
      let bestSi = -1;
      let bestScore = -1;
      for (let si = 0; si < g.shopUnits.length; si++) {
        const su = g.shopUnits[si].unit;
        if (!su) continue;
        const score = su.tier * 4 + su.atk + su.hp;
        if (score > bestScore) {
          bestScore = score;
          bestSi = si;
        }
      }
      if (bestSi >= 0) {
        buyUnitToSlot(g, bestSi, emptyIdx);
        acted = true;
        continue;
      }
    }

    // 3. Upgrade weaker early Tier-1 unit when Tier 4+ powerhouse appears!
    if (emptyIdx === -1 && g.acorns >= UNIT_COST && g.round >= 5) {
      let weakestIdx = -1;
      let weakestScore = 999;
      for (let i = 0; i < MAX_SQUAD; i++) {
        const u = g.squad[i];
        if (!u) continue;
        const sc = u.tier * 4 + u.atk + u.hp + u.lv * 3;
        if (sc < weakestScore) {
          weakestScore = sc;
          weakestIdx = i;
        }
      }
      let bestSi = -1;
      let bestScore = -1;
      for (let si = 0; si < g.shopUnits.length; si++) {
        const su = g.shopUnits[si].unit;
        if (!su) continue;
        const sc = su.tier * 5 + su.atk + su.hp;
        if (sc > bestScore) {
          bestScore = sc;
          bestSi = si;
        }
      }
      if (bestSi >= 0 && weakestIdx >= 0 && bestScore > weakestScore + 4) {
        sellSquadUnit(g, weakestIdx);
        buyUnitToSlot(g, bestSi, weakestIdx);
        acted = true;
        continue;
      }
    }

    // 4. Buy high-value snacks & battle perks for our frontliners!
    for (let i = 0; i < g.shopSnacks.length && !acted; i++) {
      const sn = g.shopSnacks[i].snack;
      if (!sn || g.acorns < sn.cost) continue;
      const targetIdx =
        sn.kind === 'perk'
          ? g.squad.findIndex((u) => u && !u.perk)
          : g.squad.findIndex((u) => u !== null);
      if (targetIdx >= 0) {
        buySnackForSlot(g, i, targetIdx);
        acted = true;
      }
    }
    if (acted) continue;

    // 5. Reroll if we still have >= 4 acorns to hunt merges/snacks
    if (g.acorns >= 4 && g.acorns >= ROLL_COST) {
      rerollShop(g);
      continue;
    }
    break;
  }

  // Order squad cleanly: highest HP/shield tank in Slot 0 (Frontline), support/snipers behind!
  for (let i = 0; i < MAX_SQUAD; i++) {
    for (let j = i + 1; j < MAX_SQUAD; j++) {
      const a = g.squad[i];
      const b = g.squad[j];
      const score = (u) => {
        if (!u) return -999;
        const tankBias =
          u.trigger === 'hurt-thorns' || u.trigger === 'front-fortify' ? 8 : 0;
        const backBias =
          u.trigger === 'ally-ahead-heal' ||
          u.trigger === 'start-buff-ahead' ||
          u.trigger === 'start-snipe-back'
            ? -8
            : 0;
        return u.hp + tankBias + backBias + (u.perk === 'shield' ? 6 : 0);
      };
      if (score(b) > score(a)) {
        swapOrMergeSquadSlots(g, i, j);
      }
    }
  }
}

let cupWins = 0;
for (const seed of seeds) {
  const g = newGame(seed);
  startRun(g, seed);
  let guard = 0;
  while (g.phase === 'PREP' && guard++ < 25) {
    smartDraftTurn(g);
    const rec = startBattleRound(g);
    assert.ok(rec, `seed ${seed} round ${g.round} should produce a battle`);
    finishBattleRound(g);
  }
  console.log(
    `[bot:seed=${seed}] phase=${g.phase} | wins=${g.wins}/10 | round=${g.round} | hearts=${g.hearts} | merges=${g.mergesThisRun}`,
  );
  assert.ok(
    g.wins >= 6 || g.phase === 'CUP_WIN',
    `bot on seed ${seed} should perform competitively (got ${g.wins} wins)`,
  );
  if (g.phase === 'CUP_WIN') cupWins++;
}
assert.ok(
  cupWins >= 1,
  'automated bot must win at least one full 10-trophy Critter Cup!',
);

// Verify un-upgraded weak squad loses cleanly to RUN_OVER (game isn't trivial!)
{
  const g = newGame(9999);
  startRun(g, 9999);
  sellSquadUnit(g, 0);
  // Leave only Dora Lv.1 with zero purchases
  let rounds = 0;
  while (g.phase === 'PREP' && rounds++ < 15) {
    startBattleRound(g);
    finishBattleRound(g);
  }
  assert.equal(
    g.phase,
    'RUN_OVER',
    'neglected 1-unit squad must lose to RUN_OVER',
  );
}

console.log(
  `critter-cup-bot.mjs: verified ${seeds.length} runs (${cupWins} full 10-trophy Cup wins) + neglected squad defeat.`,
);
