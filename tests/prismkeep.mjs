import assert from 'node:assert/strict';
import {
  GLASSWORKS_UPGRADES,
  GLASS_SHARDS,
  LENS_LIST,
  ROSE_EVOLUTIONS,
  SANCTUMS,
  activeRoseEvolutions,
  dailySanctumForDate,
} from '../.checks/prismkeep-data.js';
import {
  FIXED_DT,
  buyGlassworksUpgrade,
  buyLensOrEquip,
  buyShopOffer,
  computeRicochetRay,
  continueEndlessFromVictory,
  createGameState,
  leaveShop,
  parseSave,
  pickRoute,
  selectDraftShard,
  serializeSave,
  startNewRun,
  stepGame,
  useShrineRestore as restore,
} from '../.checks/prismkeep-game.js';

const NO_INPUT = { moveX: 0, moveY: 0, aimHold: false, sliceRelease: false, pulseTap: false };

// 1. Catalogue sanity
assert.equal(LENS_LIST.length, 8, 'Expected 8 Prism Lenses');
assert.equal(GLASS_SHARDS.length, 60, 'Expected 60 Stained-Glass Shards');
assert.equal(ROSE_EVOLUTIONS.length, 20, 'Expected 20 Rose-Window Evolutions');
assert.equal(SANCTUMS.length, 4, 'Expected 4 Cathedral Sanctums & Archons');
assert.equal(GLASSWORKS_UPGRADES.length, 4, 'Expected 4 Glassworks Upgrades');

// 2. Seeded replay determinism
function runSample(seed) {
  const s = createGameState(seed);
  startNewRun(s, { mode: 'standard', seed });
  for (let i = 0; i < 150; i++) {
    stepGame(
      s,
      {
        moveX: Math.cos(i * 0.06),
        moveY: Math.sin(i * 0.08),
        aimHold: i % 30 >= 10 && i % 30 < 20,
        sliceRelease: i % 30 === 20,
        pulseTap: i === 45,
      },
      FIXED_DT,
    );
  }
  return {
    x: s.player.x,
    y: s.player.y,
    lumina: s.runLumina,
    score: s.runScore,
    slices: s.slicesRun,
    enemiesHp: s.enemies.map((e) => Math.round(e.hp)),
  };
}
assert.deepEqual(runSample(16542), runSample(16542), 'Same seed + inputs must produce bit-identical state');

// 3. Clockwork Time-Still slow-mo & multi-bounce Mirror Pillar ricochet slice!
{
  const s = createGameState(16503);
  startNewRun(s, { mode: 'standard', seed: 16503 });
  const m = s.mirrors[0];
  s.player.x = m.x - 160;
  s.player.y = m.y;

  const beforeT = s.elapsed;
  stepGame(s, { moveX: 0, moveY: 0, aimHold: true, sliceRelease: false, pulseTap: false, aimX: m.x, aimY: m.y }, FIXED_DT);
  assert(s.elapsed - beforeT < FIXED_DT * 0.3, 'Holding aim must engage Clockwork Time-Still slow-mo');
  assert(s.player.previewRay.length >= 2, 'Aiming at a Brass Mirror Pillar must compute a multi-bounce ricochet preview ray');

  // Release -> execute surgical Mirror Bank Prism-Slice!
  stepGame(s, { moveX: 0, moveY: 0, aimHold: false, sliceRelease: true, pulseTap: false, aimX: m.x, aimY: m.y }, FIXED_DT);
  assert(s.slicesRun >= 1);
  assert(s.mirrorBanksRun >= 1, 'Slicing into a Mirror Pillar must count as a Mirror Bank-Shot');
  assert(s.beams.length >= 2, 'Mirror bank slice must emit multi-segment laser beams');
}

// 4. Domino Knockback Wall-Shatter & Enemy-into-Enemy Crash
{
  const s = createGameState(16504);
  startNewRun(s, { mode: 'standard', seed: 16504 });
  s.shards.push('lead-impact', 'domino-chain');
  const e1 = s.enemies[0];
  const e2 = s.enemies[1];
  e1.x = 600;
  e1.y = 380;
  e2.x = 665;
  e2.y = 380;
  s.player.x = 520;
  s.player.y = 380;
  const hp2Before = e2.hp;
  stepGame(s, { moveX: 0, moveY: 0, aimHold: false, sliceRelease: true, pulseTap: false, aimX: 600, aimY: 380 }, FIXED_DT);
  for (let i = 0; i < 18; i++) stepGame(s, NO_INPUT, FIXED_DT);
  assert(e2.hp < hp2Before || !e2.alive, 'Domino knockback must slam and damage enemies cleanly');
}

// 5. Enzo's Astrolabe Mirror Pulse (E) drops a mirror & links Zodiac Pentagram beams!
{
  const s = createGameState(16505);
  startNewRun(s, { mode: 'standard', seed: 16505 });
  s.shards.push('astrolabe-star', 'prismatic-split');
  s.activeRoses = activeRoseEvolutions(s.shards);
  assert(
    s.activeRoses.some((r) => r.id === 'zodiac-pentagram'),
    'Emerald + Amethyst must awaken ZODIAC PENTAGRAM',
  );
  const mirrorsBefore = s.mirrors.length;
  stepGame(s, { moveX: 0, moveY: 0, aimHold: false, sliceRelease: false, pulseTap: true }, FIXED_DT);
  assert.equal(s.mirrors.length, mirrorsBefore + 1, 'Astrolabe Pulse must place a living Prism Mirror');
  assert(s.beams.length >= 3, 'Zodiac Pentagram pulse must weave star-beams across mirrors');
}

// 6. All 6 Rose-Window Evolutions activate & announce cleanly
{
  const roses = activeRoseEvolutions([
    'lead-impact',
    'prismatic-split',
    'pendulum-haste',
    'ruby-wake',
    'astrolabe-star',
    'gilded-edge',
  ]);
  assert.equal(roses.length, 7, 'Holding the original six spectrums unlocks 7 Rose-Window Evolutions');

  const s = createGameState(16506);
  startNewRun(s, { mode: 'standard', seed: 16506 });
  s.phase = 'draft';
  selectDraftShard(s, 'lead-impact'); // pairs with starter prismatic-split -> SOLAR KALEIDOSCOPE!
  assert(s.activeRoses.some((r) => r.id === 'solar-kaleidoscope'));
  assert(s.events.some((e) => e.type === 'rose_unlock' && e.label === 'SOLAR KALEIDOSCOPE'));
}

// 7. Hidden Golden Rose Reliquary discovery
{
  const s = createGameState(16507);
  startNewRun(s, { mode: 'standard', seed: 16507 });
  assert(s.secrets.length >= 1);
  const sec = s.secrets[0];
  s.player.x = sec.x;
  s.player.y = sec.y;
  const lumBefore = s.runLumina;
  stepGame(s, NO_INPUT, FIXED_DT);
  assert.equal(sec.found, true);
  assert(s.runLumina > lumBefore);
  assert(s.secretsFoundRun >= 1 && s.save.secretsFoundTotal >= 1);
}

// 8. Shop, Shrine & Branching Cloister Route flow
{
  const s = createGameState(16508);
  startNewRun(s, { mode: 'standard', seed: 16508 });
  for (const e of s.enemies) e.alive = false;
  stepGame(s, NO_INPUT, FIXED_DT);
  assert.equal(s.phase, 'draft');
  assert.equal(s.draftChoices.length, 3);
  selectDraftShard(s, s.draftChoices[0].id);
  assert.equal(s.phase, 'route');

  s.routeChoices = [{ kind: 'shop', title: 'Cart', desc: 'Shop', icon: '🛒', rewardHint: 'Shards' }];
  s.runLumina = 300;
  pickRoute(s, 0);
  assert.equal(s.phase, 'shop');
  assert.equal(buyShopOffer(s, s.shopOffers[0].id), true);
  leaveShop(s);
  assert.equal(s.phase, 'route');

  s.routeChoices = [{ kind: 'shrine', title: 'Altar', desc: 'Heal', icon: '⛪', rewardHint: 'Heal' }];
  s.player.hp = 2;
  pickRoute(s, 0);
  assert.equal(s.phase, 'shrine');
  restore(s);
  assert.equal(s.player.hp, s.player.maxHp);
}

// 9. Glassworks Lens unlocks & permanent upgrades
{
  const s = createGameState(16509);
  s.save.bankLumina = 500;
  assert.equal(buyGlassworksUpgrade(s, 'vessel').ok, true);
  assert.equal(s.save.upgrades.vessel, 1);
  assert.equal(buyLensOrEquip(s, 'starrefract').ok, true);
  assert.equal(s.save.selectedLens, 'starrefract');
  assert(s.save.unlockedLenses.includes('starrefract'));
}

// 10. Archon Boss Phase II Awakening at <= 52% HP
{
  const s = createGameState(16510);
  startNewRun(s, { mode: 'standard', seed: 16510 });
  s.chamberInSanctum = 3;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss', title: 'Archon', desc: 'Boss', icon: '👑', rewardHint: 'Next' }];
  pickRoute(s, 0);
  const boss = s.enemies.find((e) => e.isBoss);
  boss.hp = boss.maxHp * 0.5;
  s.player.x = boss.x - 120;
  s.player.y = boss.y;
  let sawPhase2 = false;
  stepGame(s, { moveX: 0, moveY: 0, aimHold: false, sliceRelease: true, pulseTap: false, aimX: boss.x, aimY: boss.y }, FIXED_DT);
  if (s.events.some((e) => e.type === 'boss_phase2')) sawPhase2 = true;
  assert.equal(boss.phase, 2);
  assert.equal(sawPhase2, true);
}

// 11. Daily Seeded Sanctum determinism & Endless Observatory continuation
{
  const d1 = dailySanctumForDate('2027-01-02');
  const d2 = dailySanctumForDate('2027-01-02');
  const d3 = dailySanctumForDate('2027-01-03');
  assert.deepEqual(d1, d2);
  assert.notEqual(d1.seed, d3.seed);

  const s = createGameState(16511);
  startNewRun(s, { mode: 'daily', dateKey: '2027-01-02' });
  assert.equal(s.mode, 'daily');
  assert.equal(s.lens, d1.lens);
  assert(s.shards.includes(d1.bonusShardId));

  s.phase = 'victory';
  continueEndlessFromVictory(s);
  assert.equal(s.mode, 'endless');
  assert.equal(s.endlessLoop, 1);
  assert.equal(s.phase, 'playing');
}

// 12. Save serialization & corrupt save recovery
{
  const s = createGameState(16512);
  s.save.bankLumina = 520;
  s.save.unlockedLenses.push('chronospire');
  s.save.selectedLens = 'chronospire';
  s.save.upgrades.edge = 3;
  s.save.defeatedBosses = [0, 1, 2];
  const restored = parseSave(serializeSave(s.save));
  assert.equal(restored.bankLumina, 520);
  assert.equal(restored.selectedLens, 'chronospire');
  assert.equal(restored.upgrades.edge, 3);
  assert.deepEqual(restored.defeatedBosses, [0, 1, 2]);

  const bad = parseSave('not-json{{');
  assert.equal(bad.selectedLens, 'sunfacet');
  const clamped = parseSave(JSON.stringify({ bankLumina: -50, upgrades: { vessel: 99 }, selectedLens: 'bogus' }));
  assert.equal(clamped.bankLumina, 0);
  assert.equal(clamped.upgrades.vessel, 4);
  assert.equal(clamped.selectedLens, 'sunfacet');
}

// 13. Chrono-Mirage Time-Echo replays Prism-Slice 0.35s later
{
  const s = createGameState(16513);
  startNewRun(s, { mode: 'standard', seed: 16513 });
  s.shards.push('pendulum-haste', 'ruby-wake');
  s.activeRoses = activeRoseEvolutions(s.shards);
  assert(s.activeRoses.some((r) => r.id === 'chrono-mirage'));
  const target = s.enemies[0];
  target.x = s.player.x + 150;
  target.y = s.player.y;
  target.hp = 500;
  stepGame(
    s,
    { moveX: 0, moveY: 0, aimHold: false, sliceRelease: true, pulseTap: false, aimX: target.x, aimY: target.y },
    FIXED_DT,
  );
  assert.equal(s.echoes.length, 1, 'Chrono-Mirage must queue a Time-Echo');
  const hpAfterFirst = target.hp;
  // Advance 0.4s so Time-Echo fires!
  for (let i = 0; i < 26; i++) stepGame(s, NO_INPUT, FIXED_DT);
  assert.equal(s.echoes.length, 0, 'Time-Echo must fire and clean up cleanly');
  assert(target.hp < hpAfterFirst, 'Time-Echo must deal follow-up damage along the slice path');
}

// 14. Stress regression: simultaneous Great Rose Bell + Cathedral Supernova + all 6 Rose Evolutions + enemy orbs!
{
  const s = createGameState(16514);
  startNewRun(s, { mode: 'standard', seed: 16514 });
  s.chamberInSanctum = 3;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss', title: 'Archon', desc: 'Boss', icon: '👑', rewardHint: 'Next' }];
  pickRoute(s, 0);
  s.shards.push(
    'great-rose-bell',
    'ruby-wake',
    'gilded-edge',
    'lead-impact',
    'prismatic-split',
    'pendulum-haste',
    'astrolabe-star',
    'flare-parry',
  );
  s.activeRoses = activeRoseEvolutions(s.shards);
  s.player.combo = 75;
  s.player.comboTimer = 3.8;
  const boss = s.enemies.find((e) => e.isBoss);
  for (let i = 0; i < 6; i++) {
    s.projectiles.push({
      id: 900 + i,
      friendly: false,
      kind: 'enemy_orb',
      x: boss.x - 45 + i * 16,
      y: boss.y,
      vx: -95,
      vy: 0,
      radius: 11,
      damage: 1,
      homing: false,
      pierce: 0,
      age: 0,
      maxAge: 3,
      color: '#ff4f66',
    });
    s.projectiles.push({
      id: 950 + i,
      friendly: true,
      kind: 'prism_ray',
      x: boss.x,
      y: boss.y,
      vx: 240,
      vy: 0,
      radius: 9,
      damage: 24,
      homing: true,
      pierce: 2,
      age: 0,
      maxAge: 2,
      color: '#45e6a4',
    });
  }
  const rayCheck = computeRicochetRay(s, s.player.x, s.player.y, 1, 0);
  assert(rayCheck.segments.length >= 1);
  for (let t = 0; t < 15; t++) stepGame(s, NO_INPUT, FIXED_DT);
  assert(s.player.combo >= 76, 'Simultaneous Great Rose Bell + Rose Evolutions + enemy orbs must never crash');
}

console.log('Prismkeep deterministic engine tests passed (14/14 groups).');
