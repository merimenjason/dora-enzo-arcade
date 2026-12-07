import assert from 'node:assert/strict';
import {
  FIGHTER_BY_ID,
  FIGHTER_DEFS,
  RIVAL_WAVES,
  SNACK_DEFS,
  buySnackForSlot,
  buyUnitToSlot,
  computeSynergies,
  continueEndless,
  createUnitFromDef,
  finishBattleRound,
  freshSave,
  maxShopTierForRound,
  newGame,
  parseSave,
  recordSave,
  rerollShop,
  sellSquadUnit,
  startBattleRound,
  startRun,
  swapOrMergeSquadSlots,
  toggleFreezeSnack,
  toggleFreezeUnit,
} from '../.checks/critter-cup-game.js';

// 1. Roster, Snacks, and 10 Rival Waves completeness
{
  assert.equal(
    FIGHTER_DEFS.length,
    24,
    'should have 24 unique fighters across 6 tiers',
  );
  assert.equal(
    SNACK_DEFS.length,
    12,
    'should have 12 snacks & perks across 6 tiers',
  );
  assert.equal(RIVAL_WAVES.length, 10, 'should have 10 tournament waves');
  for (let tier = 1; tier <= 6; tier++) {
    assert.equal(
      FIGHTER_DEFS.filter((f) => f.tier === tier).length,
      4,
      `tier ${tier} should have 4 fighters`,
    );
    assert.equal(
      SNACK_DEFS.filter((s) => s.tier === tier).length,
      2,
      `tier ${tier} should have 2 snacks`,
    );
  }
  assert.equal(maxShopTierForRound(1), 1);
  assert.equal(maxShopTierForRound(2), 2);
  assert.equal(maxShopTierForRound(4), 3);
  assert.equal(maxShopTierForRound(6), 4);
  assert.equal(maxShopTierForRound(8), 5);
  assert.equal(maxShopTierForRound(10), 6);
}

// 2. startRun gives Dora & Enzo starter duo + 7 Acorns in PREP
{
  const g = newGame(101);
  assert.equal(g.phase, 'TITLE');
  startRun(g, 101);
  assert.equal(g.phase, 'PREP');
  assert.equal(g.squad[0]?.defId, 'enzo-brawler');
  assert.equal(g.squad[1]?.defId, 'dora-velvet');
  assert.equal(g.acorns, 7);
  const syns = computeSynergies(g.squad);
  assert.equal(syns.find((s) => s.id === 'chinchilla')?.active, true);
}

// 3. Buying unit into empty slot, selling unit & rerolling with Freeze preservation
{
  const g = newGame(202);
  startRun(g, 202);
  const firstShop = g.shopUnits[0].unit;
  assert.ok(firstShop);
  const res = buyUnitToSlot(g, 0, 2);
  assert.equal(res.ok, true);
  assert.equal(res.merged, false);
  assert.equal(g.squad[2]?.uid, firstShop.uid);
  assert.equal(g.acorns, 4);

  // Freeze slot 1 unit & slot 0 snack, then reroll
  const frozenUnitId = g.shopUnits[1].unit?.uid;
  const frozenSnackId = g.shopSnacks[0].snack?.id;
  assert.equal(toggleFreezeUnit(g, 1), true);
  assert.equal(toggleFreezeSnack(g, 0), true);
  assert.equal(rerollShop(g), true);
  assert.equal(g.shopUnits[1].unit?.uid, frozenUnitId);
  assert.equal(g.shopUnits[1].frozen, true);
  assert.equal(g.shopSnacks[0].snack?.id, frozenSnackId);
  assert.equal(g.shopSnacks[0].frozen, true);

  // Sell slot 2 unit refunds +1 Acorn
  const beforeSell = g.acorns;
  assert.equal(sellSquadUnit(g, 2), true);
  assert.equal(g.squad[2], null);
  assert.equal(g.acorns, beforeSell + 1);
}

// 4. Duplicate merging to Lv.2 ★★ & Lv.3 ★★★ spawns bonus next-tier recruit
{
  const g = newGame(303);
  startRun(g, 303);
  g.acorns = 30;
  // Inject matching Dora into shop slot 0 twice to reach Lv.2 (xp 0 -> 1 -> 2)
  g.shopUnits[0] = {
    unit: createUnitFromDef(g, FIGHTER_BY_ID['dora-velvet'], 1),
    frozen: false,
  };
  const m1 = buyUnitToSlot(g, 0, 1);
  assert.equal(m1.ok, true);
  assert.equal(m1.merged, true);
  assert.equal(m1.leveledUp, false);
  assert.equal(g.squad[1]?.xp, 1);

  g.shopUnits[0] = {
    unit: createUnitFromDef(g, FIGHTER_BY_ID['dora-velvet'], 1),
    frozen: false,
  };
  const m2 = buyUnitToSlot(g, 0, 1);
  assert.equal(m2.ok, true);
  assert.equal(m2.merged, true);
  assert.equal(m2.leveledUp, true);
  assert.equal(g.squad[1]?.lv, 2);
  assert.ok(
    g.shopUnits.some((s) => s.bonus && s.unit && s.unit.tier === 2),
    'leveling up on Round 1 should spawn a Tier 2 bonus recruit',
  );
}

// 5. Squad-to-squad reordering AND squad-to-squad merging
{
  const g = newGame(404);
  startRun(g, 404);
  const swapRes = swapOrMergeSquadSlots(g, 0, 1);
  assert.equal(swapRes.ok, true);
  assert.equal(swapRes.merged, false);
  assert.equal(g.squad[0]?.defId, 'dora-velvet');
  assert.equal(g.squad[1]?.defId, 'enzo-brawler');

  // Put another Enzo in slot 2 and merge into slot 1
  g.squad[2] = createUnitFromDef(g, FIGHTER_BY_ID['enzo-brawler'], 1);
  const mergeRes = swapOrMergeSquadSlots(g, 2, 1);
  assert.equal(mergeRes.ok, true);
  assert.equal(mergeRes.merged, true);
  assert.equal(g.squad[2], null);
  assert.equal(g.squad[1]?.xp, 1);
}

// 6. Snacks: stat boost, perk equip, team-wide tea, and Star Cookie XP evolution
{
  const g = newGame(505);
  startRun(g, 505);
  g.acorns = 30;
  const baseAtk = g.squad[0].atk;
  g.shopSnacks[0] = {
    snack: SNACK_DEFS.find((s) => s.id === 'yuzu-citrus'),
    frozen: false,
  };
  assert.equal(buySnackForSlot(g, 0, 0), true);
  assert.equal(g.squad[0]?.atk, baseAtk + 2);

  g.shopSnacks[0] = {
    snack: SNACK_DEFS.find((s) => s.id === 'cedar-shield'),
    frozen: false,
  };
  assert.equal(buySnackForSlot(g, 0, 0), true);
  assert.equal(g.squad[0]?.perk, 'shield');

  g.shopSnacks[0] = {
    snack: SNACK_DEFS.find((s) => s.id === 'star-cookie'),
    frozen: false,
  };
  assert.equal(buySnackForSlot(g, 0, 0), true);
  assert.equal(
    g.squad[0]?.lv,
    2,
    'Star Cookie +2 XP should evolve Lv.1 -> Lv.2',
  );

  const doraHp = g.squad[1].hp;
  g.shopSnacks[0] = {
    snack: SNACK_DEFS.find((s) => s.id === 'golden-gourd'),
    frozen: false,
  };
  assert.equal(buySnackForSlot(g, 0, 0), true);
  assert.equal(g.squad[1]?.hp, doraHp + 2, 'Gourd Tea should buff whole team');
}

// 7. Battle resolution emits choreographed steps (synergy, skill, clash, outcome)
{
  const g = newGame(606);
  startRun(g, 606);
  const rec = startBattleRound(g);
  assert.ok(rec);
  assert.equal(g.phase, 'BATTLE');
  assert.ok(rec.steps.some((s) => s.kind === 'synergy'));
  assert.ok(rec.steps.some((s) => s.kind === 'clash'));
  assert.equal(rec.steps[rec.steps.length - 1].kind, 'outcome');
  const fin = finishBattleRound(g);
  assert.equal(fin.winner, rec.winner);
  assert.equal(g.phase, 'PREP');
  assert.equal(g.round, 2);
}

// 8. Shield block, Velvet Dodge, Thorns reflect & Chili Splash trigger properly
{
  const g = newGame(707);
  startRun(g, 707);
  g.squad[0] = createUnitFromDef(g, FIGHTER_BY_ID['spike-kit'], 2);
  g.squad[0].perk = 'chili';
  g.squad[1] = createUnitFromDef(g, FIGHTER_BY_ID['yuzu-pup'], 2);
  const rec = startBattleRound(g);
  assert.ok(rec);
  assert.ok(
    rec.steps.some(
      (s) => s.kind === 'projectile' && s.projectileStyle === 'quill',
    ),
    'Pygmy Spike should reflect quill thorns',
  );
  assert.ok(
    rec.steps.some(
      (s) => s.kind === 'projectile' && s.projectileStyle === 'acorn',
    ),
    'Chili Pepper should splash behind target',
  );
}

// 9. Backline Sugar Glider snipe & End-of-Prep Mochi Hop bonus acorns
{
  const g = newGame(808);
  startRun(g, 808);
  g.squad[2] = createUnitFromDef(g, FIGHTER_BY_ID['glider-dart'], 1);
  g.squad[3] = createUnitFromDef(g, FIGHTER_BY_ID['mochi-hop'], 2);
  const rec = startBattleRound(g);
  assert.ok(rec);
  assert.ok(
    rec.steps.some(
      (s) => s.kind === 'projectile' && s.projectileStyle === 'frost',
    ),
    'Sugar Glider should fire frost dart at backline',
  );
  assert.equal(
    g.acorns,
    12,
    'Lv.2 Mochi Hop should add +2 bonus Acorns for next round',
  );
}

// 10. 10-Win Cup Victory & Endless Champion Mode transition
{
  const g = newGame(909);
  startRun(g, 909);
  g.wins = 9;
  g.round = 10;
  // Overpowered champion squad guarantees Round 10 win
  g.squad = [
    createUnitFromDef(g, FIGHTER_BY_ID['apex-enzo'], 3),
    createUnitFromDef(g, FIGHTER_BY_ID['golden-dora'], 3),
    createUnitFromDef(g, FIGHTER_BY_ID['sky-condor'], 3),
    createUnitFromDef(g, FIGHTER_BY_ID['marmot-paladin'], 3),
    createUnitFromDef(g, FIGHTER_BY_ID['onsen-elder'], 3),
  ];
  for (const u of g.squad) {
    u.atk += 30;
    u.hp += 30;
    u.maxHp = u.hp;
  }
  const rec = startBattleRound(g);
  assert.equal(rec?.winner, 'player');
  const fin = finishBattleRound(g);
  assert.equal(fin.cupCleared, true);
  assert.equal(g.phase, 'CUP_WIN');
  assert.equal(continueEndless(g), true);
  assert.equal(g.endless, true);
  assert.equal(g.phase, 'PREP');
  assert.equal(g.round, 11);
}

// 11. Save persistence, Trophy Codex recording & invalid JSON resilience
{
  assert.equal(parseSave(null), null);
  assert.equal(parseSave('{bad'), null);
  const g = newGame(1010);
  startRun(g, 1010);
  g.wins = 10;
  g.squad[0].lv = 3;
  const saved = recordSave(freshSave(), g, true);
  assert.equal(saved.cupsWon, 1);
  assert.equal(saved.bestWins, 10);
  assert.ok(saved.goldenCodex.includes('enzo-brawler'));
  assert.ok(saved.championCodex.includes('dora-velvet'));
  assert.deepEqual(parseSave(JSON.stringify(saved)), saved);
}

// 12. Identical seeds produce identical shop & battle choreography
{
  const runOnce = () => {
    const g = newGame(2026);
    startRun(g, 2026);
    buyUnitToSlot(g, 0, 2);
    buyUnitToSlot(g, 1, 3);
    const rec = startBattleRound(g);
    return {
      shop: g.shopUnits.map((s) => s.unit?.defId ?? null),
      winner: rec?.winner,
      stepCount: rec?.steps.length,
    };
  };
  assert.deepEqual(
    runOnce(),
    runOnce(),
    'identical seeds must be deterministic',
  );
}

console.log('critter-cup.mjs: all 12 deterministic auto-battler tests passed.');
