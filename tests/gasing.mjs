import assert from 'node:assert/strict';
import { ARENAS, CORES, CROWNS, TIPS, dailyChallengeForDate } from '../.checks/gasing-data.js';
import {
  FIXED_DT,
  applyBlessingAndAdvanceWave,
  beginLaunchFromIntro,
  bowlHeightAt,
  buyOrEquipPart,
  computeLoadoutStats,
  createGameState,
  parseSave,
  serializeSave,
  startArenaMatch,
  startEndlessRun,
  startVersusMatch,
  stepGame,
} from '../.checks/gasing-game.js';

const NO_INPUT = {
  steerX: 0,
  steerZ: 0,
  dash: false,
  whip: false,
  launchHold: false,
  launchRelease: false,
};

// 1. Catalogue sanity
assert.equal(ARENAS.length, 7, 'Expected 7 handcrafted diorama arenas');
assert.equal(CROWNS.length, 5, 'Expected 5 forged Crowns');
assert.equal(CORES.length, 5, 'Expected 5 forged Cores');
assert.equal(TIPS.length, 5, 'Expected 5 forged Tips');

// 2. Seeded replay determinism
function runSample(seed) {
  const s = createGameState(seed);
  startArenaMatch(s, 0, { mode: 'campaign', seed, skipIntro: true });
  for (let i = 0; i < 40; i++) {
    stepGame(s, { ...NO_INPUT, launchHold: i < 34, launchRelease: i === 34 }, FIXED_DT);
  }
  for (let i = 0; i < 180; i++) {
    stepGame(
      s,
      {
        steerX: Math.cos(i * 0.08),
        steerZ: Math.sin(i * 0.08),
        dash: i === 25 || i === 110,
        whip: i === 70,
        launchHold: false,
        launchRelease: false,
      },
      FIXED_DT
    );
  }
  return {
    px: s.player.x,
    pz: s.player.z,
    prpm: s.player.rpm,
    rx: s.rivals[0].x,
    rrpm: s.rivals[0].rpm,
    clashes: s.matchClashes,
  };
}
assert.deepEqual(runSample(424242), runSample(424242), 'Same seed + inputs must replay identically');

// 3. Perfect Whip Launch sweet-spot boosts starting RPM and emits perfect launch event
{
  const s = createGameState(160);
  startArenaMatch(s, 0, { mode: 'campaign', seed: 160, skipIntro: false });
  assert.equal(s.phase, 'intro');
  beginLaunchFromIntro(s);
  assert.equal(s.phase, 'launch');
  s.launchCharging = true;
  s.launchCharge = (s.launchSweetMin + s.launchSweetMax) * 0.5;
  stepGame(s, { ...NO_INPUT, launchRelease: true }, FIXED_DT);
  assert.equal(s.phase, 'duel');
  assert.equal(s.perfectLaunch, true, 'Releasing inside sweet spot must award Perfect Whip');
  assert(s.player.rpm >= s.player.maxRpm * 0.99, 'Perfect Whip should start at full RPM');
  assert(s.events.some((e) => e.type === 'launch' && e.perfect), 'Should emit perfect launch event');
}

// 4. Concave bowl height curvature & downhill slope carving builds RPM
{
  const arena = ARENAS[0];
  assert(bowlHeightAt(arena, 0, 0) < bowlHeightAt(arena, 5, 0), 'Bowl must curve upward toward rim');
  const s = createGameState(777);
  startArenaMatch(s, 0, { mode: 'campaign', seed: 777, skipIntro: true });
  s.phase = 'duel';
  s.rivals = []; // isolate player slope physics
  s.player.x = 7.5;
  s.player.z = 0;
  s.player.vx = -10.5;
  s.player.vz = 0;
  s.player.rpm = 900;
  stepGame(s, { ...NO_INPUT, steerX: -1 }, FIXED_DT);
  assert(s.player.rpm > 900, 'Carving downhill at speed should gain RPM');
}

// 5. Clang Counter against wind-up boss staggers boss and steals RPM
{
  const s = createGameState(888);
  startArenaMatch(s, 0, { mode: 'campaign', seed: 888, skipIntro: true });
  s.phase = 'duel';
  const b = s.rivals[0];
  s.player.x = -1.2;
  s.player.z = 0;
  s.player.vx = 10;
  s.player.vz = 0;
  s.player.rpm = 1200;
  s.player.dashTimer = 0.25;
  b.x = 0.3;
  b.z = 0;
  b.vx = -2;
  b.vz = 0;
  b.aiState = 'windup';
  b.telegraphTimer = 0.4;
  const bossBefore = b.rpm;
  stepGame(s, NO_INPUT, FIXED_DT);
  assert(s.matchCounters >= 1, 'Dashing into telegraphing boss must trigger Clang Counter');
  assert(b.staggerTimer > 1.0, 'Clang Counter must stagger the boss');
  assert(b.rpm < bossBefore - 180, 'Clang Counter must deal heavy RPM damage');
  assert(s.player.rpm > 1200, 'Clang Counter must steal RPM for Dora');
}

// 6. Enzo Silk Whip Rim-Save yanks Dora inward and restores RPM
{
  const s = createGameState(999);
  startArenaMatch(s, 2, { mode: 'campaign', seed: 999, skipIntro: true });
  s.phase = 'duel';
  s.player.x = s.arena.bowlRadius * 0.84;
  s.player.z = 0;
  s.player.vx = 4.5;
  s.player.vz = 0;
  s.player.rpm = 700;
  stepGame(s, { ...NO_INPUT, whip: true }, FIXED_DT);
  assert.equal(s.whipVisualMode, 'save', 'Whipping near rim while sliding out must trigger Rim Save');
  assert(s.player.vx < 0, 'Rim Save must pull Dora sharply back toward center');
  assert(s.player.rpm > 850, 'Silk Whip must boost RPM');
  assert.equal(s.matchWhipSaves, 1);
}

// 7. Forge blueprints, purchasing, equipping & stat changes
{
  const s = createGameState(555);
  assert.equal(buyOrEquipPart(s, 'crown', 'ironwood').ok, false, 'Locked blueprint cannot be bought before clearing Arena 1');
  s.save.arenaStars[0] = 2;
  s.save.unlockedArenas = 2;
  assert.equal(buyOrEquipPart(s, 'crown', 'ironwood').ok, false, 'Cannot buy without enough Brass Shards');
  s.save.shards = 200;
  assert.equal(buyOrEquipPart(s, 'crown', 'ironwood').ok, true, 'Should buy & equip Ironwood Crown');
  assert.equal(s.save.loadout.crown, 'ironwood');
  assert.equal(s.save.shards, 140);
  const baseStats = computeLoadoutStats({ crown: 'teak', core: 'rosin', tip: 'peg' });
  const heavyStats = computeLoadoutStats(s.save.loadout);
  assert(heavyStats.mass > baseStats.mass && heavyStats.knockback > baseStats.knockback);
}

// 8. Arena 6 spawns Twin Aces, Arena 7 emits Gong waves on clash
{
  const s6 = createGameState(606);
  startArenaMatch(s6, 5, { mode: 'campaign', seed: 606, skipIntro: true });
  assert.equal(s6.rivals.length, 2, 'Arena 6 Void Deck must spawn both Twin Aces');
  assert.equal(s6.bumpers.length, 4, 'Arena 6 must spawn 4 stone stool bumpers');

  const s7 = createGameState(707);
  startArenaMatch(s7, 6, { mode: 'campaign', seed: 707, skipIntro: true });
  s7.phase = 'duel';
  s7.player.x = -0.8;
  s7.player.z = 0;
  s7.player.vx = 10;
  s7.rivals[0].x = 0.8;
  s7.rivals[0].z = 0;
  s7.rivals[0].vx = -4;
  stepGame(s7, NO_INPUT, FIXED_DT);
  assert(s7.events.some((e) => e.type === 'gongwave'), 'Arena 7 clashes must ring the Floating Bronze Gong');
}

// 9. Endless wave transition & Daily deterministic seed
{
  const s = createGameState(303);
  startEndlessRun(s, 303);
  assert.equal(s.mode, 'endless');
  assert.equal(s.endless.wave, 1);
  // Simulate clearing wave 1
  s.phase = 'duel';
  for (const r of s.rivals) {
    r.alive = false;
    r.ringOut = true;
  }
  stepGame(s, NO_INPUT, FIXED_DT);
  assert.equal(s.phase, 'blessing', 'Clearing an Endless wave must open the Workshop Blessing picker');
  assert.equal(s.endless.choices.length, 3);
  applyBlessingAndAdvanceWave(s, s.endless.choices[0].id);
  assert.equal(s.endless.wave, 2);
  assert.equal(s.phase, 'launch');

  const d1 = dailyChallengeForDate('2027-01-01');
  const d2 = dailyChallengeForDate('2027-01-01');
  assert.deepEqual(d1, d2, 'Daily challenge must be deterministic for a date');
}

// 10. Save serialization & corrupt save resilience
{
  const s = createGameState(101);
  s.save.shards = 321;
  s.save.unlockedArenas = 4;
  s.save.arenaStars = [3, 2, 1, 0, 0, 0, 0];
  const parsed = parseSave(serializeSave(s.save));
  assert.equal(parsed.shards, 321);
  assert.equal(parsed.unlockedArenas, 4);
  assert.deepEqual(parsed.arenaStars, [3, 2, 1, 0, 0, 0, 0]);

  const corrupt = parseSave('{not valid json!!');
  assert.equal(corrupt.shards, 0);
  assert.equal(corrupt.unlockedArenas, 1);
  const clamped = parseSave(JSON.stringify({ shards: -99, unlockedArenas: 999, ownedCrowns: ['fake'] }));
  assert.equal(clamped.shards, 0);
  assert.equal(clamped.unlockedArenas, 7);
  assert.deepEqual(clamped.ownedCrowns, ['teak']);
}

// 11. Local 2-Player Versus (Dora vs Enzo Best-of-3 series, P2 controls & series progression)
{
  const sv = createGameState(1212);
  startVersusMatch(sv, 3, { seed: 1212, resetSeries: true });
  assert.equal(sv.mode, 'versus');
  assert.equal(sv.phase, 'duel');
  assert.equal(sv.rivals.length, 1);
  assert.equal(sv.rivals[0].id, 'enzo-p2');
  // Drive P2 dash & whip directly!
  stepGame(sv, { ...NO_INPUT, p2SteerX: -1, p2SteerZ: 0, p2Dash: true, p2Whip: true }, FIXED_DT);
  assert(sv.rivals[0].dashCd > 0, 'P2 Dash must activate in Versus mode');
  assert(sv.rivals[0].whipCd > 0, 'P2 Whip must activate in Versus mode');
  // Round 1 win by Dora
  sv.rivals[0].alive = false;
  sv.rivals[0].ringOut = true;
  stepGame(sv, NO_INPUT, FIXED_DT);
  assert.equal(sv.versusP1Wins, 1);
  assert.equal(sv.versusRound, 2);
  assert.equal(sv.phase, 'victory');
  // Round 2 win by Dora completes Best-of-3 series!
  startVersusMatch(sv, 3, { seed: 1213, resetSeries: false });
  sv.rivals[0].alive = false;
  sv.rivals[0].ringOut = true;
  stepGame(sv, NO_INPUT, FIXED_DT);
  assert.equal(sv.versusP1Wins, 2);
  assert(sv.summary.newUnlockText.includes('Dora wins'), 'Completing 2 wins must declare series winner');
}

// 12. Clash Combo Streak increments on active clashes and records bestCombo
{
  const sc = createGameState(1313);
  startArenaMatch(sc, 0, { mode: 'campaign', seed: 1313, skipIntro: true });
  sc.phase = 'duel';
  const boss = sc.rivals[0];
  for (let hit = 0; hit < 3; hit++) {
    sc.hitStop = 0;
    sc.player.x = -0.8;
    sc.player.z = 0;
    sc.player.vx = 10;
    sc.player.dashTimer = 0.25;
    boss.x = 0.7;
    boss.z = 0;
    boss.vx = -2;
    boss.invulnTimer = 0;
    stepGame(sc, NO_INPUT, FIXED_DT);
  }
  assert(sc.comboStreak >= 3, 'Consecutive active clashes must build Clash Streak');
  assert(sc.save.bestCombo >= 3, 'Best Clash Streak must be recorded in save ledger');
}

console.log('Crown of the Gasing engine suite: all 12 deterministic test groups passed.');
