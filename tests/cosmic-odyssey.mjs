// Chinchilla Cosmic Odyssey: The Great Hay-Heist engine test suite.
// Drives the deterministic engine compiled into .checks/cosmic-odyssey-game.js.
import assert from 'node:assert/strict';
import {
  BOSS_PELLET_QUOTA,
  DT,
  NO_INPUT,
  SECTORS,
  buyUpgrade,
  canBuyUpgrade,
  closeVaultHack,
  computeMissionRank,
  freshSave,
  getBeamRange,
  hoverSector,
  isSectorUnlocked,
  newGame,
  openGalaxyMap,
  openVaultHack,
  parseSave,
  recordVictory,
  retryCurrentStage,
  selectSector,
  startGame,
  step,
  triggerVaultLock,
} from '../.checks/cosmic-odyssey-game.js';

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    failures.push(name);
    console.error(
      `FAIL ${name}\n  ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function advance(g, input = {}, seconds = 1) {
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i++) {
    step(g, { ...NO_INPUT, ...input }, DT);
  }
}

test('initial state is TITLE with Sector 1 unlocked and others locked', () => {
  const g = newGame(42);
  assert.equal(g.state, 'TITLE');
  assert.equal(SECTORS.length, 4);
  assert.equal(isSectorUnlocked(g, 'hay-field'), true);
  assert.equal(isSectorUnlocked(g, 'crate-urn'), false);
  assert.equal(isSectorUnlocked(g, 'dust-bunny-moon'), false);
  assert.equal(isSectorUnlocked(g, 'meowthra-hoard'), false);
});

test('TITLE -> GALAXY_MAP -> EXPLORING transitions work and locked sectors reject selection', () => {
  const g = newGame(42);
  startGame(g);
  assert.equal(g.state, 'GALAXY_MAP');

  hoverSector(g, 'crate-urn');
  assert.equal(g.hoveredSector, 'crate-urn');
  assert.equal(selectSector(g, 'crate-urn'), false);
  assert.equal(g.state, 'GALAXY_MAP');

  assert.equal(selectSector(g, 'hay-field'), true);
  assert.equal(g.state, 'EXPLORING');
  assert.equal(g.currentSector, 'hay-field');
  assert.ok(g.pellets.length >= 15);
  assert.ok(g.hazards.length >= 12);
  assert.ok(g.vault !== null);
});

test('3D flight movement, banking roll, and field boundaries work deterministically', () => {
  const g = newGame(7);
  startGame(g);
  selectSector(g, 'hay-field');
  g.hazards = [];
  const x0 = g.ship.x;
  const z0 = g.ship.z;
  advance(g, { steerX: 1, thrustZ: 1, climbY: 1 }, 0.6);
  assert.ok(g.ship.x > x0 + 3, 'ship moves right');
  assert.ok(g.ship.z < z0 - 3, 'ship thrusts forward toward -Z');
  assert.ok(g.ship.y > 2, 'ship climbs vertically');
  assert.ok(g.ship.roll < -0.1, 'ship banks when steering right');
});

test('Tractor Beam locks onto nearby glowing hay pellets, reels them in, and awards score', () => {
  const g = newGame(11);
  startGame(g);
  selectSector(g, 'hay-field');
  g.hazards = [];
  const target = g.pellets[0];
  target.x = g.ship.x;
  target.y = g.ship.y;
  target.z = g.ship.z - 12;
  target.vx = target.vy = target.vz = 0;

  step(g, { ...NO_INPUT, beam: true }, DT);
  assert.equal(g.ship.beamActive, true);
  assert.equal(g.ship.beamTargetKind, 'pellet');
  assert.equal(g.ship.beamTargetId, target.id);

  advance(g, { beam: true }, 1.2);
  assert.equal(target.collected, true);
  assert.ok(g.sectorPellets >= target.value);
  assert.ok(g.totalPellets >= target.value);
  assert.ok(g.score >= 100);
});

test('asteroid collision damages shields, grants invulnerability frames, and triggers GAME_OVER at 0 HP', () => {
  const g = newGame(19);
  startGame(g);
  selectSector(g, 'hay-field');
  const h = g.hazards[0];
  h.x = g.ship.x;
  h.y = g.ship.y;
  h.z = g.ship.z;
  const hp0 = g.ship.hp;

  step(g, NO_INPUT, DT);
  assert.ok(g.ship.hp < hp0, 'collision reduces shields');
  assert.ok(g.ship.invuln > 0.5, 'invulnerability frames granted');
  const hpAfterFirst = g.ship.hp;

  // Immediate second overlap does not deal damage during i-frames
  h.x = g.ship.x;
  h.y = g.ship.y;
  h.z = g.ship.z;
  step(g, NO_INPUT, DT);
  assert.equal(g.ship.hp, hpAfterFirst);

  // Depleting remaining HP leads to GAME_OVER and retry restores shields
  g.ship.hp = 10;
  g.ship.invuln = 0;
  h.x = g.ship.x;
  h.y = g.ship.y;
  h.z = g.ship.z;
  step(g, NO_INPUT, DT);
  assert.equal(g.state, 'GAME_OVER');

  retryCurrentStage(g);
  assert.equal(g.state, 'EXPLORING');
  assert.equal(g.ship.hp, g.ship.maxHp);
});

test('2D Data-Vault minigame pauses 3D flight, unlocks rewards on 3 hits, and resumes 3D play', () => {
  const g = newGame(23);
  startGame(g);
  selectSector(g, 'hay-field');
  g.hazards = [];
  assert.ok(g.vault);
  g.ship.x = g.vault.x;
  g.ship.y = g.vault.y;
  g.ship.z = g.vault.z + 3;
  g.ship.hp = 60;

  assert.equal(openVaultHack(g), true);
  assert.ok(g.vaultHack !== null);

  // Mission clock & ship position stay frozen while 2D minigame is active
  const tBefore = g.time;
  const xBefore = g.ship.x;
  advance(g, { steerX: 1 }, 0.3);
  assert.equal(g.time, tBefore);
  assert.equal(g.ship.x, xBefore);

  // Crack all 3 stages by positioning needle inside the sweet spot
  for (let s = 0; s < 3; s++) {
    assert.ok(g.vaultHack);
    g.vaultHack.cursor = (g.vaultHack.zoneStart + g.vaultHack.zoneEnd) * 0.5;
    const res = triggerVaultLock(g);
    assert.equal(res, s < 2 ? 'hit' : 'win');
  }
  assert.equal(g.vault.hacked, true);
  assert.equal(g.vaultHack.completed, true);
  assert.equal(g.sectorPellets, 6);
  assert.equal(g.stats.vaultsHacked, 1);
  assert.equal(g.ship.hp, 95);

  closeVaultHack(g);
  assert.equal(g.vaultHack, null);
});

test('collecting pellets clears Sector 1, unlocks Crate-urn, and unlocks Meowthra Hoard at quota', () => {
  const g = newGame(31);
  startGame(g);
  selectSector(g, 'hay-field');
  g.hazards = [];

  // Pull every pellet right onto the ship one by one until boss unlocks
  for (const p of g.pellets) {
    if (g.totalPellets >= BOSS_PELLET_QUOTA) break;
    p.x = g.ship.x;
    p.y = g.ship.y;
    p.z = g.ship.z;
    step(g, NO_INPUT, DT);
  }

  assert.equal(g.sectorComplete, true);
  assert.equal(isSectorUnlocked(g, 'crate-urn'), true);
  assert.equal(isSectorUnlocked(g, 'meowthra-hoard'), true);

  // Clearing Crate-urn unlocks Dust Bunny Moon and boosts Seed-Blaster power
  openGalaxyMap(g);
  assert.equal(selectSector(g, 'crate-urn'), true);
  g.hazards = [];
  for (const p of g.pellets) {
    p.x = g.ship.x;
    p.y = g.ship.y;
    p.z = g.ship.z;
    step(g, NO_INPUT, DT);
  }
  assert.equal(isSectorUnlocked(g, 'dust-bunny-moon'), true);
  assert.ok(g.ship.blasterPower > 10, 'Crate-urn clear upgrades blaster power');
});

test('Meowthra Boss Fight supports Phase 1 armor stripping (blaster + tractor beam), Phase 2 weak points, and VICTORY', () => {
  const g = newGame(99);
  startGame(g);
  g.unlockedSectors.push('meowthra-hoard');
  assert.equal(selectSector(g, 'meowthra-hoard'), true);
  assert.equal(g.state, 'BOSS_FIGHT');
  assert.ok(g.boss !== null);
  assert.equal(g.boss.phase, 1);
  assert.equal(g.boss.plates.length, 4);

  // Crack the chest armor plate via Seed-Blaster, then rip it off with Tractor Beam
  const chest = g.boss.plates[0];
  chest.hp = Math.floor(chest.maxHp * 0.45);
  chest.cracked = true;
  g.ship.invuln = 999; // keep test deterministic while testing boss loop

  advance(g, { beam: true }, 0.9);
  assert.equal(
    chest.detached,
    true,
    'tractor beam rips off cracked crate armor plate',
  );
  assert.equal(g.stats.armorPlatesRipped, 1);
  assert.ok(g.pellets.length >= 2, 'ripped armor drops healing pellets');

  // Drive boss below 50% HP to trigger Phase 2 & activate weak points
  let safety = 0;
  while (g.state === 'BOSS_FIGHT' && g.boss.phase === 1 && safety++ < 900) {
    g.ship.x = g.boss.x;
    g.ship.y = g.boss.y;
    step(g, { ...NO_INPUT, fire: true }, DT);
  }
  assert.equal(g.boss.phase, 2, 'boss transitions to Phase 2');
  assert.ok(
    g.boss.weakPoints.every((wp) => wp.active),
    'Phase 2 activates glowing weak points',
  );

  // Finish off Meowthra -> VICTORY + Galactic Hay-Master achievement
  safety = 0;
  while (g.state === 'BOSS_FIGHT' && safety++ < 1200) {
    g.ship.x = g.boss.x;
    g.ship.y = g.boss.y;
    step(g, { ...NO_INPUT, fire: true }, DT);
  }
  assert.equal(g.state, 'VICTORY');
  assert.equal(g.unlockedAchievement, true);
  assert.ok(g.stats.totalScore >= 2000);
});

test('save serialization persists Galactic Hay-Master achievement and mission records safely', () => {
  const g = newGame(55);
  g.stats.pelletsCollected = 24;
  g.stats.totalScore = 4850;
  g.stats.timeSeconds = 112.5;
  g.stats.damageTaken = 18;
  g.stats.vaultsHacked = 1;
  g.clearedSectors = ['hay-field', 'crate-urn', 'meowthra-hoard'];
  g.unlockedSectors = [
    'hay-field',
    'crate-urn',
    'dust-bunny-moon',
    'meowthra-hoard',
  ];

  assert.equal(computeMissionRank(g.stats), 'A');

  const updated = recordVictory(freshSave(), g);
  assert.equal(updated.achievementGalacticHayMaster, true);
  assert.equal(updated.bestScore, 4850);
  assert.equal(updated.victories, 1);

  const roundTrip = parseSave(JSON.stringify(updated));
  assert.deepEqual(roundTrip, updated);
  assert.equal(parseSave('corrupted{{{'), null);
  assert.equal(parseSave(JSON.stringify({ version: 999 })), null);
});

test('same seed produces identical sector layout and simulation trajectory', () => {
  const a = newGame(777);
  const b = newGame(777);
  startGame(a);
  startGame(b);
  selectSector(a, 'hay-field');
  selectSector(b, 'hay-field');
  assert.deepEqual(a.pellets, b.pellets);
  assert.deepEqual(a.hazards, b.hazards);
  advance(a, { steerX: -0.6, thrustZ: 0.8, beam: true }, 1.5);
  advance(b, { steerX: -0.6, thrustZ: 0.8, beam: true }, 1.5);
  assert.deepEqual(a.ship, b.ship);
  assert.equal(a.score, b.score);
});

test('Hangar Upgrade Workshop spends pelletCurrency without reducing boss quota and upgrades blaster, beam, shields, and boost', () => {
  const g = newGame(88);
  startGame(g);
  selectSector(g, 'hay-field');
  g.hazards = [];
  g.totalPellets = 14;
  g.pelletCurrency = 40;

  // Upgrade Seed-Blaster Lv1 -> Lv2 -> Lv3 (single -> twin -> tri-spread bolts)
  assert.equal(buyUpgrade(g, 'blaster'), true);
  assert.equal(g.upgrades.blaster, 2);
  assert.equal(
    g.totalPellets,
    14,
    'spending currency never reduces boss quota total',
  );
  step(g, { ...NO_INPUT, fire: true }, DT);
  assert.equal(g.projectiles.length, 2, 'Lv 2 blaster fires twin bolts');

  g.projectiles = [];
  g.ship.fireCd = 0;
  assert.equal(buyUpgrade(g, 'blaster'), true);
  assert.equal(g.upgrades.blaster, 3);
  step(g, { ...NO_INPUT, fire: true }, DT);
  assert.equal(g.projectiles.length, 3, 'Lv 3 blaster fires tri-spread bolts');

  // Upgrade Tractor Beam to Lv 3 -> longer range & dual simultaneous pellet reeling
  assert.equal(buyUpgrade(g, 'beam'), true);
  assert.equal(buyUpgrade(g, 'beam'), true);
  assert.equal(g.upgrades.beam, 3);
  assert.ok(getBeamRange(g.upgrades) >= 38);
  g.pellets[0].x = g.ship.x - 4;
  g.pellets[0].y = g.ship.y;
  g.pellets[0].z = g.ship.z - 14;
  g.pellets[1].x = g.ship.x + 4;
  g.pellets[1].y = g.ship.y;
  g.pellets[1].z = g.ship.z - 15;
  step(g, { ...NO_INPUT, beam: true }, DT);
  assert.ok(
    g.ship.beamTargetId !== null && g.ship.beamSecondaryId !== null,
    'Lv 3 beam locks two pellets at once',
  );

  // Upgrade Shields -> raises maxHp and enables passive out-of-combat shield regen
  assert.equal(buyUpgrade(g, 'shields'), true);
  assert.ok(g.ship.maxHp >= 145);
  g.ship.hp = 90;
  g.ship.sinceHit = 4;
  advance(g, {}, 1.0);
  assert.ok(g.ship.hp > 92, 'Lv 2+ shields regenerate out of combat');

  // Repair patch works when damaged and disables at full HP
  assert.equal(canBuyUpgrade(g, 'repair'), true);
  assert.equal(buyUpgrade(g, 'repair'), true);
  assert.equal(g.ship.hp, g.ship.maxHp);
  assert.equal(canBuyUpgrade(g, 'repair'), false);

  // Boost Dash grants brief invulnerability & cooldown
  assert.equal(buyUpgrade(g, 'thrusters'), true);
  step(g, { ...NO_INPUT, boost: true }, DT);
  assert.ok(g.ship.boostTimer > 0 && g.ship.boostCd > 0 && g.ship.invuln > 0);
});

if (failures.length > 0) {
  console.error(
    `\ncosmic-odyssey: ${passed} passed, ${failures.length} failed (${failures.join(', ')})`,
  );
  process.exit(1);
}
console.log(`cosmic-odyssey: all ${passed} checks passed.`);
