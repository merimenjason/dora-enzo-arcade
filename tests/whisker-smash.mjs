import assert from 'node:assert/strict';
import {
  CHAPTERS,
  DT,
  GEAR_DEFS,
  KITCHEN_DEPTH,
  MAX_GEAR_LEVEL,
  NET_X,
  VENUE_ORDER,
  advanceDialogue,
  buyGearInShop,
  computeMatchReward,
  emptyInput,
  equipGearInShop,
  freshSave,
  getEffectiveGearStats,
  getGearLevel,
  getGearUpgradeCost,
  isInKitchen,
  newGame,
  parseSave,
  recordSave,
  skipDialogue,
  startMatch,
  step,
  upgradeGearInShop,
} from '../.checks/whisker-smash-game.js';

// 1. All 5 Story Chapters & Gear definitions sanity
{
  assert.equal(CHAPTERS.length, 5);
  assert.deepEqual(VENUE_ORDER, [
    'rooftop',
    'hawker',
    'onsen',
    'bellspire',
    'skydome',
  ]);
  for (const ch of CHAPTERS) {
    assert.ok(ch.introLines.length >= 3, `${ch.id} should have intro banter`);
    assert.ok(GEAR_DEFS[ch.unlockGear], `${ch.id} unlock gear must exist`);
    const g = newGame(ch.id, 'story', 101);
    assert.equal(g.state, 'TITLE');
    startMatch(g, ch.id, 'story', 'starter', false, 202);
    assert.equal(g.state, 'STORY_INTRO');
  }
}

// 2. Story Dialogue advancement & skip transitions cleanly to SERVE
{
  const g = newGame('rooftop', 'story', 42);
  startMatch(g, 'rooftop', 'story', 'starter', false, 42);
  assert.equal(g.state, 'STORY_INTRO');
  assert.equal(g.dialogueIdx, 0);
  assert.equal(advanceDialogue(g), true);
  assert.equal(g.dialogueIdx, 1);
  skipDialogue(g);
  assert.equal(g.state, 'SERVE');
}

// 3. Serving launches ball over net into RALLY & builds Spirit on returns
{
  const g = newGame('rooftop', 'arcade', 77);
  startMatch(g, 'rooftop', 'arcade', 'starter', false, 77);
  assert.equal(g.state, 'SERVE');
  const serveInp = { ...emptyInput(), drive: true };
  step(g, serveInp, null, DT);
  assert.equal(g.state, 'RALLY');
  assert.equal(g.ball.inPlay, true);
  assert.ok(g.ball.vx > 200, 'serve should propel ball toward opponent');

  let crossedNet = false;
  for (let i = 0; i < 120; i++) {
    step(g, emptyInput(), null, DT);
    if (g.ball.x > NET_X + 20) crossedNet = true;
  }
  assert.ok(crossedNet, 'serve must cross net cleanly');
}

// 4. Non-Volley Kitchen zone helper & Kitchen Fault detection on unbounced smash
{
  assert.equal(isInKitchen('left', NET_X - 40), true);
  assert.equal(isInKitchen('left', NET_X - KITCHEN_DEPTH - 20), false);
  assert.equal(isInKitchen('right', NET_X + 40), true);

  const g = newGame('rooftop', 'arcade', 88);
  startMatch(g, 'rooftop', 'arcade', 'starter', false, 88);
  g.state = 'RALLY';
  g.dora.x = NET_X - 45;
  g.dora.y = 430;
  g.ball.inPlay = true;
  g.ball.x = g.dora.x + 12;
  g.ball.y = g.dora.y;
  g.ball.z = 38;
  g.ball.lastHitter = 'right';
  g.ball.bouncesOnSide = 0;

  step(g, { ...emptyInput(), drive: true }, null, DT);
  assert.ok(
    g.events.some((e) => e.k === 'fault' && e.label === 'KITCHEN FAULT!'),
    'unbounced drive deep inside Kitchen should trigger KITCHEN FAULT!',
  );
  assert.equal(g.scoreR, 1);
}

// 5. Dora 50% Spirit Velvet Mirage Dink cut-in & dead-drop shot
{
  const g = newGame('onsen', 'arcade', 99);
  startMatch(g, 'onsen', 'arcade', 'starter', false, 99);
  g.state = 'RALLY';
  g.activeHero = 'dora';
  g.spiritL = 65;
  g.dora.x = 340;
  g.dora.y = 400;
  g.ball.inPlay = true;
  g.ball.x = 355;
  g.ball.y = 400;
  g.ball.z = 26;
  g.ball.lastHitter = 'right';

  step(g, { ...emptyInput(), superSolo: true }, null, DT);
  assert.equal(g.state, 'CUT_IN');
  assert.equal(g.cutIn?.who, 'dora');
  assert.equal(g.spiritL, 15);

  for (let i = 0; i < 60; i++) step(g, emptyInput(), null, DT);
  assert.equal(g.state, 'RALLY');
  assert.equal(g.ball.shotKind, 'super-dora');
  assert.equal(g.ball.deadDrop, true);
}

// 6. Enzo 50% Spirit Dust-Storm Meteor cut-in & court crater
{
  const g = newGame('hawker', 'arcade', 105);
  startMatch(g, 'hawker', 'arcade', 'starter', false, 105);
  g.state = 'RALLY';
  g.activeHero = 'enzo';
  g.dora.human = false;
  g.enzo.human = true;
  g.spiritL = 60;
  g.enzo.x = 310;
  g.enzo.y = 440;
  g.rival.y = 265;
  g.ball.inPlay = true;
  g.ball.x = 325;
  g.ball.y = 440;
  g.ball.z = 36;
  g.ball.lastHitter = 'right';

  step(g, { ...emptyInput(), superSolo: true }, null, DT);
  assert.equal(g.state, 'CUT_IN');
  assert.equal(g.cutIn?.who, 'enzo');

  let sawCrater = false;
  for (let i = 0; i < 120; i++) {
    step(g, emptyInput(), null, DT);
    if (g.craters.length > 0) sawCrater = true;
  }
  assert.ok(
    sawCrater,
    'Enzo Dust-Storm Meteor should crack the court with a crater',
  );
}

// 7. 100% Spirit Twin Whisker Nova Duo Overdrive cut-in
{
  const g = newGame('skydome', 'arcade', 111);
  startMatch(g, 'skydome', 'arcade', 'starter', false, 111);
  g.state = 'RALLY';
  g.spiritL = 100;
  g.dora.x = 330;
  g.dora.y = 420;
  g.ball.inPlay = true;
  g.ball.x = 345;
  g.ball.y = 420;
  g.ball.z = 34;
  g.ball.lastHitter = 'right';

  step(g, { ...emptyInput(), superDuo: true }, null, DT);
  assert.equal(g.state, 'CUT_IN');
  assert.equal(g.cutIn?.who, 'duo');
  assert.equal(g.spiritL, 0);
  for (let i = 0; i < 70; i++) step(g, emptyInput(), null, DT);
  assert.equal(g.ball.shotKind, 'super-duo');
}

// 8. Just-Frame Clash Parry returns opponent Superpower & awards +32 Spirit
{
  const g = newGame('skydome', 'arcade', 222);
  startMatch(g, 'skydome', 'arcade', 'starter', false, 222);
  g.state = 'RALLY';
  g.spiritL = 20;
  g.dora.x = 320;
  g.dora.y = 420;
  g.ball.inPlay = true;
  g.ball.isSuper = true;
  g.ball.shotKind = 'super-boss';
  g.ball.lastHitter = 'right';
  g.ball.x = 340;
  g.ball.y = 420;
  g.ball.z = 26;
  g.ball.vx = -420;

  step(g, { ...emptyInput(), drive: true }, null, DT);
  assert.ok(
    g.events.some((e) => e.k === 'parry'),
    'should trigger Clash Parry',
  );
  assert.equal(g.parryCount, 1);
  assert.ok(
    g.spiritL >= 52,
    `parry should boost Spirit >= 52, got ${g.spiritL}`,
  );
}

// 9. Active hero swap in 1P & Velvet Hop Dash
{
  const g = newGame('rooftop', 'arcade', 333);
  startMatch(g, 'rooftop', 'arcade', 'starter', false, 333);
  assert.equal(g.activeHero, 'dora');
  step(g, { ...emptyInput(), swap: true, dash: true }, null, DT);
  assert.equal(g.activeHero, 'enzo');
  assert.ok(g.enzo.dashTimer > 0, 'Velvet Hop should activate dashTimer');
}

// 10. Local 2P Co-op Doubles & 1v1 Versus inputs move second player independently
{
  const g = newGame('bellspire', 'versus', 444);
  startMatch(g, 'bellspire', 'versus', 'starter', false, 444);
  const startRy = g.rival.y;
  for (let i = 0; i < 15; i++) {
    step(g, emptyInput(), { ...emptyInput(), up: true }, DT);
  }
  assert.ok(
    g.rival.y < startRy - 30,
    'P2 should move right-side athlete in Versus',
  );
}

// 11. Save parsing, gear unlock recording & invalid JSON resilience
{
  assert.equal(parseSave(null), null);
  assert.equal(parseSave('{bad'), null);
  const g = newGame('onsen', 'story', 555);
  startMatch(g, 'onsen', 'story', 'starter', false, 555);
  g.longestRally = 18;
  g.parryCount = 3;
  const saved = recordSave(freshSave(), g, true);
  assert.ok(saved.clearedChapters.includes('onsen'));
  assert.ok(saved.unlockedGear.includes('yuzu-grip'));
  assert.equal(saved.equippedGear, 'yuzu-grip');
  assert.deepEqual(parseSave(JSON.stringify(saved)), saved);
}

// 12. Determinism across identical seeds
{
  const runOnce = () => {
    const g = newGame('rooftop', 'arcade', 2026);
    startMatch(g, 'rooftop', 'arcade', 'starter', false, 2026);
    for (let i = 0; i < 180; i++) {
      const inp = i === 1 ? { ...emptyInput(), drive: true } : emptyInput();
      step(g, inp, null, DT);
    }
    return {
      scoreL: g.scoreL,
      scoreR: g.scoreR,
      bx: Math.round(g.ball.x),
      by: Math.round(g.ball.y),
      spiritL: Math.round(g.spiritL),
    };
  };
  assert.deepEqual(
    runOnce(),
    runOnce(),
    'identical seeds must be deterministic',
  );
}

// 13. Golden Acorns match rewards & legacy save migration
{
  const g = newGame('hawker', 'story', 606);
  startMatch(g, 'hawker', 'story', 'starter', false, 606);
  g.scoreL = 7;
  g.scoreR = 4;
  g.parryCount = 2;
  g.longestRally = 12;
  const winRew = computeMatchReward(g, true);
  assert.equal(winRew.base, 85); // 60 + chIdx(1)*25
  assert.equal(winRew.parryBonus, 16); // 2 * 8
  assert.equal(winRew.rallyBonus, 24); // 12 * 2
  assert.equal(winRew.total, 125);

  const loseRew = computeMatchReward(g, false);
  assert.equal(loseRew.base, 55); // 20 + scoreL(7)*5
  assert.equal(loseRew.total, 55 + 16 + 24);

  const startSave = freshSave();
  assert.equal(startSave.acorns, 45);
  const afterWin = recordSave(startSave, g, true);
  assert.equal(afterWin.acorns, 45 + winRew.total);

  // Legacy save without acorns/gearLevels migrates cleanly
  const legacy = parseSave(
    JSON.stringify({
      clearedChapters: ['rooftop'],
      unlockedGear: ['starter', 'cedar-spin'],
      equippedGear: 'cedar-spin',
      wins: 3,
      bestStreak: 14,
      parries: 5,
    }),
  );
  assert.ok(legacy);
  assert.equal(legacy.acorns, 45 + 3 * 40);
  assert.equal(getGearLevel(legacy, 'cedar-spin'), 1);
}

// 14. Pro Shop early unlock, Lv.1->Lv.5 upgrades & live gameplay stat scaling
{
  let s = { ...freshSave(), acorns: 800 };
  // Cannot upgrade locked gear
  assert.equal(upgradeGearInShop(s, 'cedar-spin'), null);

  // Buy cedar-spin early in shop
  const bought = buyGearInShop(s, 'cedar-spin');
  assert.ok(bought);
  assert.equal(bought.acorns, 800 - GEAR_DEFS['cedar-spin'].buyCost);
  assert.ok(bought.unlockedGear.includes('cedar-spin'));
  assert.equal(bought.equippedGear, 'cedar-spin');
  // Buying again returns null
  assert.equal(buyGearInShop(bought, 'cedar-spin'), null);

  // Upgrade cedar-spin all the way from Lv.1 to Lv.5 MAX
  s = bought;
  for (let lv = 1; lv < MAX_GEAR_LEVEL; lv++) {
    const cost = getGearUpgradeCost('cedar-spin', lv);
    assert.ok(cost !== null && cost > 0);
    const next = upgradeGearInShop(s, 'cedar-spin');
    assert.ok(next, `upgrade to Lv.${lv + 1} should succeed`);
    assert.equal(next.acorns, s.acorns - cost);
    assert.equal(getGearLevel(next, 'cedar-spin'), lv + 1);
    s = next;
  }
  assert.equal(getGearUpgradeCost('cedar-spin', MAX_GEAR_LEVEL), null);
  assert.equal(upgradeGearInShop(s, 'cedar-spin'), null);

  // Equip starter and verify Lv.5 gear scales speed & power over Lv.1 in simulation
  const eq = equipGearInShop(s, 'starter');
  assert.ok(eq && eq.equippedGear === 'starter');
  const st1 = getEffectiveGearStats('cedar-spin', 1);
  const st5 = getEffectiveGearStats('cedar-spin', 5);
  assert.ok(st5.speedMul > st1.speedMul);
  assert.ok(st5.powerMul > st1.powerMul);
  assert.ok(st5.parryBonus > st1.parryBonus);
  assert.ok(st5.spiritBonus > st1.spiritBonus);

  const g1 = newGame('rooftop', 'arcade', 707, 'cedar-spin', false, 1);
  const g5 = newGame('rooftop', 'arcade', 707, 'cedar-spin', false, 5);
  startMatch(g1, 'rooftop', 'arcade', 'cedar-spin', false, 707, 1);
  startMatch(g5, 'rooftop', 'arcade', 'cedar-spin', false, 707, 5);
  for (let i = 0; i < 15; i++) {
    step(g1, { ...emptyInput(), right: true }, null, DT);
    step(g5, { ...emptyInput(), right: true }, null, DT);
  }
  assert.ok(
    g5.dora.x > g1.dora.x + 6,
    `Lv.5 gear should move Dora faster (${g5.dora.x.toFixed(1)} vs ${g1.dora.x.toFixed(1)})`,
  );
}

console.log(
  'whisker-smash.mjs: all 14 deterministic anime pickleball tests passed.',
);
