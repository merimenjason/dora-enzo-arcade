import assert from 'node:assert/strict';
import {
  ACTS,
  ATELIER_UPGRADES,
  DUAL_SCROLLS,
  INK_SEALS,
  STANCE_LIST,
  activeDualScrolls,
  dailyScrollForDate,
} from '../.checks/silkspine-data.js';
import {
  FIXED_DT,
  bossSealWorldPos,
  buyAtelierUpgrade,
  buyShopOffer,
  buyStanceOrEquip,
  continueEndlessFromVictory,
  createGameState,
  leaveShop,
  parseSave,
  pickRoute,
  selectDraftSeal,
  serializeSave,
  startNewRun,
  stepGame,
  useShrineMend as mendAtShrine,
} from '../.checks/silkspine-game.js';

const NO_INPUT = { moveX: 0, moveY: 0, tether: false, focus: false, dashTap: false };

// 1. Catalogue sanity
assert.equal(STANCE_LIST.length, 4, 'Expected 4 Silk-Stances');
assert.equal(INK_SEALS.length, 48, 'Expected 48 Ink-Seals');
assert.equal(DUAL_SCROLLS.length, 12, 'Expected 12 Dual-Scroll Evolutions');
assert.equal(ACTS.length, 4, 'Expected 4 Ukiyo-e Acts & Colossi');
assert.equal(ATELIER_UPGRADES.length, 4, 'Expected 4 Paper Atelier upgrades');

// 2. Seeded replay determinism
function runSample(seed) {
  const s = createGameState(seed);
  startNewRun(s, { mode: 'standard', seed });
  for (let i = 0; i < 160; i++) {
    stepGame(
      s,
      {
        moveX: Math.cos(i * 0.07),
        moveY: Math.sin(i * 0.08),
        tether: i % 36 < 20,
        focus: i >= 90 && i < 105,
        dashTap: i === 65,
      },
      FIXED_DT,
    );
  }
  return {
    x: s.player.x,
    y: s.player.y,
    vx: s.player.vx,
    vy: s.player.vy,
    gold: s.runGold,
    score: s.runScore,
    cleaves: s.cleavesRun,
    enemiesHp: s.enemies.map((e) => Math.round(e.hp)),
  };
}
assert.deepEqual(runSample(16442), runSample(16442), 'Same seed + inputs must produce bit-identical state');

// 3. Silk-Tether pendulum swing charges gauge & release fires Kintsugi Slingshot-Cleave
{
  const s = createGameState(16403);
  startNewRun(s, { mode: 'standard', seed: 16403 });
  const anc = s.anchors[0];
  s.player.x = anc.x - 140;
  s.player.y = anc.y + 180;
  let latched = false;
  for (let i = 0; i < 30; i++) {
    stepGame(s, { moveX: 1, moveY: -0.2, tether: true, focus: false, aimX: anc.x, aimY: anc.y }, FIXED_DT);
    if (s.player.tetherActive) latched = true;
  }
  assert.equal(latched, true, 'Holding tether near a temple lantern must latch Enzo silk rope');
  assert(s.player.cleaveCharge > 0.35, 'Swinging on silk must charge the Gold-Leaf Cleave gauge');

  // Release tether -> Slingshot-Cleave!
  stepGame(s, { moveX: 1, moveY: 0, tether: false, focus: false }, FIXED_DT);
  assert.equal(s.player.tetherActive, false);
  assert(s.player.cleaveTimer > 0.2, 'Releasing silk tether must launch Kintsugi Slingshot-Cleave');
  assert(s.cleavesRun >= 1, 'Cleave counter must increment');
}

// 4. Colossus orbiting Weak-Point Seal Shatter deals massive bonus damage & staggers boss
{
  const s = createGameState(16404);
  startNewRun(s, { mode: 'standard', seed: 16404 });
  s.chamberInAct = 3;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss', title: 'Boss', desc: 'Boss', icon: '👑', rewardHint: 'Next' }];
  pickRoute(s, 0);
  const boss = s.enemies.find((e) => e.isBoss);
  assert(boss, 'Boss chamber must spawn Act Colossus');
  const sp = bossSealWorldPos(boss);
  s.player.x = sp.x;
  s.player.y = sp.y;
  s.player.cleaveTimer = 0.3;
  const hpBefore = boss.hp;
  let sawShatter = false;
  stepGame(s, NO_INPUT, FIXED_DT);
  if (s.events.some((e) => e.type === 'seal_shatter')) sawShatter = true;
  assert.equal(sawShatter, true, 'Cleaving through Colossus orbiting Weak-Point Seal must trigger SEAL SHATTER');
  assert(hpBefore - boss.hp >= 55, 'Seal Shatter must inflict heavy critical damage');
  assert(boss.stunTimer > 0.5, 'Seal Shatter must stagger the Colossus');
  assert(s.sealsShatteredRun >= 1);
}

// 5. Ink-Focus Bullet-Time slows time & Kintsugi Cleave parries enemy shots
{
  const s = createGameState(16405);
  startNewRun(s, { mode: 'standard', seed: 16405 });
  const beforeElapsed = s.elapsed;
  stepGame(s, { moveX: 0, moveY: 0, tether: false, focus: true }, FIXED_DT);
  const focusDt = s.elapsed - beforeElapsed;
  assert(focusDt < FIXED_DT * 0.5, 'Ink-Focus must slow simulation time cleanly');
  assert(s.player.focusActive, 'Ink-Focus must flag active while meter remains');

  // Parry reflection with Riptide Deflector
  s.seals.push('riptide-parry');
  s.player.cleaveTimer = 0.3;
  s.projectiles.push({
    id: 777,
    friendly: false,
    kind: 'enemy_orb',
    x: s.player.x + 8,
    y: s.player.y,
    vx: -200,
    vy: 0,
    radius: 10,
    damage: 1,
    homing: false,
    pierce: 0,
    age: 0,
    maxAge: 3,
    color: '#ff4f3b',
  });
  stepGame(s, NO_INPUT, FIXED_DT);
  assert(
    s.projectiles.some((pr) => pr.id === 777 && pr.friendly && pr.kind === 'reflected'),
    'Cleaving an enemy orb with Riptide Deflector must reflect it as a friendly homing shot',
  );
}

// 6. Dual-Scroll Evolutions unlock automatically when holding paired elements
{
  const duals = activeDualScrolls([
    'vermilion-thread',
    'gold-fracture',
    'sumi-afterimage',
    'tidal-release',
    'folded-flock',
    'raijin-drum',
  ]);
  assert.equal(duals.length, 12, 'Six schools must offer all twelve possible pairs');

  const s = createGameState(16406);
  startNewRun(s, { mode: 'standard', seed: 16406 });
  s.phase = 'draft';
  selectDraftSeal(s, 'gold-fracture'); // pairs with starter vermilion-thread -> GILDED THREAD!
  assert(
    s.activeDuals.some((d) => d.id === 'gilded-thread'),
    'Silk + Gold must awaken GILDED THREAD',
  );
  assert(s.bannerText.includes('DUAL-SCROLL AWAKENED'), 'Awakening a Dual-Scroll must announce it in the banner');
}

// 7. Hidden Origami Reliquary discovery awards bonus Gold Leaf & heals
{
  const s = createGameState(16407);
  startNewRun(s, { mode: 'standard', seed: 16407 });
  assert(s.secrets.length >= 1, 'Scroll must hide at least one Origami Reliquary');
  const sec = s.secrets[0];
  s.player.x = sec.x;
  s.player.y = sec.y;
  s.player.hp = Math.max(1, s.player.maxHp - 2);
  const goldBefore = s.runGold;
  stepGame(s, NO_INPUT, FIXED_DT);
  assert.equal(sec.found, true, 'Reaching an Origami Reliquary must uncover it');
  assert(s.runGold > goldBefore, 'Origami Reliquary must award Gold Leaf');
  assert(s.secretsFoundRun >= 1 && s.save.secretsFoundTotal >= 1);
}

// 8. Shop, Shrine & Branching Scroll Route flow
{
  const s = createGameState(16408);
  startNewRun(s, { mode: 'standard', seed: 16408 });
  for (const e of s.enemies) e.alive = false;
  stepGame(s, NO_INPUT, FIXED_DT);
  assert.equal(s.phase, 'draft');
  assert.equal(s.draftChoices.length, 3);
  selectDraftSeal(s, s.draftChoices[0].id);
  assert.equal(s.phase, 'route');

  s.routeChoices = [{ kind: 'shop', title: 'Cart', desc: 'Shop', icon: '🛒', rewardHint: 'Seals' }];
  s.runGold = 300;
  pickRoute(s, 0);
  assert.equal(s.phase, 'shop');
  assert.equal(buyShopOffer(s, s.shopOffers[0].id), true);
  leaveShop(s);
  assert.equal(s.phase, 'route');

  s.routeChoices = [{ kind: 'shrine', title: 'Shrine', desc: 'Mend', icon: '⛩️', rewardHint: 'Heal' }];
  s.player.hp = 2;
  pickRoute(s, 0);
  assert.equal(s.phase, 'shrine');
  mendAtShrine(s);
  assert.equal(s.player.hp, s.player.maxHp);
}

// 9. Paper Atelier Stance unlocks & permanent upgrades
{
  const s = createGameState(16409);
  s.save.bankGold = 500;
  assert.equal(buyAtelierUpgrade(s, 'vitality').ok, true);
  assert.equal(s.save.upgrades.vitality, 1);
  assert.equal(buyStanceOrEquip(s, 'crane').ok, true);
  assert.equal(s.save.selectedStance, 'crane');
  assert(s.save.unlockedStances.includes('crane'));
}

// 10. Colossus Phase II Awakening at <= 52% HP
{
  const s = createGameState(16410);
  startNewRun(s, { mode: 'standard', seed: 16410 });
  s.chamberInAct = 3;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss', title: 'Boss', desc: 'Boss', icon: '👑', rewardHint: 'Next' }];
  pickRoute(s, 0);
  const boss = s.enemies.find((e) => e.isBoss);
  boss.hp = boss.maxHp * 0.5;
  s.player.x = boss.x;
  s.player.y = boss.y;
  s.player.cleaveTimer = 0.3;
  let sawPhase2 = false;
  for (let i = 0; i < 6; i++) {
    stepGame(s, NO_INPUT, FIXED_DT);
    if (s.events.some((e) => e.type === 'boss_phase2')) sawPhase2 = true;
  }
  assert.equal(boss.phase, 2);
  assert.equal(sawPhase2, true);
}

// 11. Daily Seeded Scroll determinism & Endless Eclipse continuation
{
  const d1 = dailyScrollForDate('2027-01-01');
  const d2 = dailyScrollForDate('2027-01-01');
  const d3 = dailyScrollForDate('2027-01-02');
  assert.deepEqual(d1, d2);
  assert.notEqual(d1.seed, d3.seed);

  const s = createGameState(16411);
  startNewRun(s, { mode: 'daily', dateKey: '2027-01-01' });
  assert.equal(s.mode, 'daily');
  assert.equal(s.stance, d1.stance);
  assert(s.seals.includes(d1.bonusSealId));

  s.phase = 'victory';
  continueEndlessFromVictory(s);
  assert.equal(s.mode, 'endless');
  assert.equal(s.endlessLoop, 1);
  assert.equal(s.phase, 'playing');
}

// 12. Save serialization & corrupt save recovery
{
  const s = createGameState(16412);
  s.save.bankGold = 480;
  s.save.unlockedStances.push('eclipse');
  s.save.selectedStance = 'eclipse';
  s.save.upgrades.brush = 3;
  s.save.defeatedBosses = [0, 1, 2];
  const restored = parseSave(serializeSave(s.save));
  assert.equal(restored.bankGold, 480);
  assert.equal(restored.selectedStance, 'eclipse');
  assert.equal(restored.upgrades.brush, 3);
  assert.deepEqual(restored.defeatedBosses, [0, 1, 2]);

  const bad = parseSave('{{{corrupted!!!');
  assert.equal(bad.selectedStance, 'swallow');
  const clamped = parseSave(JSON.stringify({ bankGold: -100, upgrades: { vitality: 99 }, selectedStance: 'nope' }));
  assert.equal(clamped.bankGold, 0);
  assert.equal(clamped.upgrades.vitality, 4);
  assert.equal(clamped.selectedStance, 'swallow');
}

// 13. Gilded Thread Dual-Scroll slices enemy orbs touching the taut silk rope
{
  const s = createGameState(16413);
  startNewRun(s, { mode: 'standard', seed: 16413 });
  s.seals.push('gold-fracture');
  s.activeDuals = activeDualScrolls(s.seals);
  const anc = s.anchors[0];
  s.player.x = anc.x - 160;
  s.player.y = anc.y + 160;
  s.player.tetherActive = true;
  s.player.prevTetherInput = true;
  s.player.tetherTargetKind = 'anchor';
  s.player.tetherTargetId = anc.id;
  s.player.tetherX = anc.x;
  s.player.tetherY = anc.y;
  s.player.tetherLen = 230;
  s.player.gildedLineTick = 0;
  s.projectiles.push({
    id: 888,
    friendly: false,
    kind: 'enemy_orb',
    x: (s.player.x + anc.x) * 0.5,
    y: (s.player.y + anc.y) * 0.5,
    vx: 0,
    vy: 0,
    radius: 10,
    damage: 1,
    homing: false,
    pierce: 0,
    age: 0,
    maxAge: 3,
    color: '#ff4f3b',
  });
  stepGame(s, { moveX: 0, moveY: 0, tether: true, focus: false }, FIXED_DT);
  assert.equal(
    s.projectiles.some((pr) => pr.id === 888),
    false,
    'Gilded Thread must slice enemy orbs crossing the rope',
  );
}

// 14. Stress regression: simultaneous Imperial Gold Hanko + all 6 Dual-Scrolls + enemy orbs + homing cranes on boss!
{
  const s = createGameState(16414);
  startNewRun(s, { mode: 'standard', seed: 16414 });
  s.chamberInAct = 3;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss', title: 'Boss', desc: 'Boss', icon: '👑', rewardHint: 'Next' }];
  pickRoute(s, 0);
  s.seals.push(
    'imperial-hanko',
    'gold-fracture',
    'folded-flock',
    'paper-bloom',
    'raijin-drum',
    'sumi-afterimage',
    'tidal-release',
    'eclipse-raijin',
  );
  s.activeDuals = activeDualScrolls(s.seals);
  s.player.combo = 75;
  s.player.comboTimer = 3.5;
  const boss = s.enemies.find((e) => e.isBoss);
  for (let i = 0; i < 6; i++) {
    s.projectiles.push({
      id: 900 + i,
      friendly: false,
      kind: 'enemy_orb',
      x: boss.x - 40 + i * 15,
      y: boss.y,
      vx: -90,
      vy: 0,
      radius: 11,
      damage: 1,
      homing: false,
      pierce: 0,
      age: 0,
      maxAge: 3,
      color: '#ff4f3b',
    });
    s.projectiles.push({
      id: 950 + i,
      friendly: true,
      kind: 'crane',
      x: boss.x,
      y: boss.y,
      vx: 220,
      vy: 0,
      radius: 10,
      damage: 22,
      homing: true,
      pierce: 2,
      age: 0,
      maxAge: 2,
      color: '#ffe066',
    });
  }
  for (let t = 0; t < 15; t++) {
    stepGame(s, NO_INPUT, FIXED_DT);
  }
  assert(s.player.combo >= 76, 'Simultaneous Imperial Hanko + Dual-Scroll projectile hits must never crash');
}

console.log('Silkspine deterministic engine tests passed (14/14 groups).');
