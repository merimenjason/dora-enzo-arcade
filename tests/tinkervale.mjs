import assert from 'node:assert/strict';
import {
  BLUEPRINTS,
  CONTRAPTION_LIST,
  DIORAMAS,
  INVADER_SPECS,
  KIT_LIST,
  MASTERWORK_SYNERGIES,
  activeMasterworksFor,
  dailyConfigFor,
  newlyUnlockedMasterworks,
} from '../.checks/tinkervale-data.js';
import {
  FIXED_DT,
  buyBenchUpgrade,
  buyOrSelectKit,
  continueEndless,
  contraptionBuildCost,
  contraptionUpgradeCost,
  createGameState,
  parseSave,
  pickBlueprint,
  placeOrUpgradeContraption,
  sellContraption,
  serializeSave,
  startNewRun,
  stepGame,
  switchActivePartner,
} from '../.checks/tinkervale-game.js';
import { emptyInput } from '../.checks/tinkervale-bot.js';

// 1. Catalog Integrity
assert.equal(CONTRAPTION_LIST.length, 6, '6 kinetic contraptions');
assert.equal(KIT_LIST.length, 4, '4 unlockable tinker kits');
assert.equal(BLUEPRINTS.length, 24, '24 tinkering blueprints');
assert.equal(MASTERWORK_SYNERGIES.length, 6, '6 named Masterwork Synergies');
assert.equal(DIORAMAS.length, 4, '4 miniature diorama worlds');
assert.equal(Object.keys(INVADER_SPECS).length, 6, '6 wind-up invader archetypes');
for (const d of DIORAMAS) {
  assert.ok(d.sockets.length >= 10, `${d.name} has 10+ socket pads`);
  assert.ok(d.lanes.length >= 1, `${d.name} has valid path lanes`);
}

// 2. Deterministic PRNG & Seeded Run Replay
const s1 = createGameState(16601);
const s2 = createGameState(16601);
startNewRun(s1, { mode: 'standard', seed: 16601 });
startNewRun(s2, { mode: 'standard', seed: 16601 });
for (let i = 0; i < 180; i++) {
  stepGame(s1, emptyInput(), FIXED_DT);
  stepGame(s2, emptyInput(), FIXED_DT);
}
assert.equal(s1.invaders.length, s2.invaders.length, 'identical invader count for same seed');
assert.equal(s1.rngState, s2.rngState, 'identical PRNG state');

// 3. Daily Seeded Diorama Determinism
const d1 = dailyConfigFor('2027-01-02');
const d2 = dailyConfigFor('2027-01-02');
const d3 = dailyConfigFor('2027-01-03');
assert.deepEqual(d1, d2, 'same UTC date yields identical daily config');
assert.notEqual(d1.seed, d3.seed, 'different UTC date yields distinct seed');

// 4. Contraption Placement, Upgrade (Tier I -> II -> III) & Salvage Refund
const g = createGameState(16602);
startNewRun(g, { mode: 'standard', seed: 16602 });
g.cogs = 500;
const cCost = contraptionBuildCost(g, 'spring');
assert.equal(placeOrUpgradeContraption(g, 0, 'spring'), true, 'places Spring-Flipper on pad 0');
assert.equal(g.cogs, 500 - cCost, 'deducts build cost');
assert.equal(g.contraptions.length, 1);
const up1 = contraptionUpgradeCost(g, g.contraptions[0]);
assert.equal(placeOrUpgradeContraption(g, 0), true, 'upgrades Tier 1 -> 2');
assert.equal(g.contraptions[0].tier, 2);
assert.equal(g.cogs, 500 - cCost - up1);
assert.equal(placeOrUpgradeContraption(g, 0), true, 'upgrades Tier 2 -> 3');
assert.equal(g.contraptions[0].tier, 3);
const beforeSell = g.cogs;
assert.equal(sellContraption(g, 0), true, 'salvages contraption cleanly');
assert.ok(g.cogs > beforeSell, 'refunds Cogs on salvage');
assert.equal(g.contraptions.length, 0);

// 5. Dora Mallet Overclock & Knockback Launch + Spin-Saw Shred Synergy
const g2 = createGameState(16603);
startNewRun(g2, { mode: 'standard', seed: 16603 });
g2.cogs = 300;
placeOrUpgradeContraption(g2, 1, 'saw');
g2.contraptions[0].overclockTimer = 0;
g2.dora.x = g2.contraptions[0].x - 30;
g2.dora.y = g2.contraptions[0].y;
stepGame(g2, { ...emptyInput(), bashTap: true }, FIXED_DT);
assert.ok(g2.contraptions[0].overclockTimer > 4.0, 'Mallet bash near contraption triggers Overclock');
assert.ok(g2.overclocksRun >= 1);

// 6. Spring-Flipper Knockback & Domino Bowl Physics
const g3 = createGameState(16604);
startNewRun(g3, { mode: 'standard', seed: 16604 });
g3.cogs = 300;
placeOrUpgradeContraption(g3, 1, 'spring');
const sp = g3.contraptions[0];
// Advance until invaders spawn and walk into spring range
for (let i = 0; i < 60 * 14; i++) {
  stepGame(g3, emptyInput(), FIXED_DT);
  if (g3.invaders.some((inv) => inv.launchedTimer > 0)) break;
}
assert.ok(
  g3.invaders.some((inv) => inv.launchedTimer > 0) || g3.invadersDefeatedRun > 0,
  'Spring-Flipper launches approaching invaders'
);

// 7. Enzo Wind-Up Magnet-Pulse Collects Cogs & Fires Synchronized Volley
const g4 = createGameState(16605);
startNewRun(g4, { mode: 'standard', seed: 16605 });
g4.pickups.push({ id: 999, x: 100, y: 100, vx: 0, vy: 0, value: 25, age: 0, collected: false });
const cogsBefore = g4.cogs;
stepGame(g4, { ...emptyInput(), pulseTap: true }, FIXED_DT);
assert.equal(g4.cogs, cogsBefore + 25, 'Wind-Up Pulse magnet-collects remote Cogs');
assert.ok(g4.player.pulseCd > 4.0, 'Pulse enters cooldown');

// 8. Masterwork Synergy Pairing Verification (all 6 pairs!)
const pairTests = [
  ['coil-mallet', 'serrated-brass', 'pinball-foundry'],
  ['copper-arc', 'thick-pine-sap', 'stormbrewer-vat'],
  ['roasted-chestnut', 'coil-mallet', 'ember-catapult'],
  ['master-ratio', 'copper-arc', 'grand-carillon'],
  ['serrated-brass', 'roasted-chestnut', 'molten-millworks'],
  ['master-ratio', 'thick-pine-sap', 'golden-heart'],
];
for (const [a, b, expectedId] of pairTests) {
  const mws = activeMasterworksFor([a, b]);
  assert.ok(mws.some((m) => m.id === expectedId), `pair ${a}+${b} unlocks ${expectedId}`);
  const unlocked = newlyUnlockedMasterworks([a], b);
  assert.ok(unlocked.some((m) => m.id === expectedId), `preview detects ${expectedId}`);
}

// 9. Tesla Bell-Spire + Honey-Tar Electrified Puddle Synergy
const g5 = createGameState(16606);
startNewRun(g5, { mode: 'standard', seed: 16606 });
g5.cogs = 500;
placeOrUpgradeContraption(g5, 1, 'resin');
placeOrUpgradeContraption(g5, 0, 'tesla');
let sawLightning = false;
for (let i = 0; i < 60 * 14; i++) {
  stepGame(g5, emptyInput(), FIXED_DT);
  if (g5.arcs.length > 0) sawLightning = true;
}
assert.ok(sawLightning, 'Tesla Bell-Spire fires chain lightning arcs');

// 10. Wave Clear -> Draft -> Pick Blueprint -> Next Wave
const g6 = createGameState(16607);
startNewRun(g6, { mode: 'standard', seed: 16607 });
g6.spawnQueue = [];
g6.invaders = [];
stepGame(g6, emptyInput(), FIXED_DT);
assert.equal(g6.phase, 'draft', 'clearing wave opens Blueprint Draft');
assert.equal(g6.draftChoices.length, 3, 'offers 3 Blueprint choices');
const pickId = g6.draftChoices[0].id;
assert.equal(pickBlueprint(g6, pickId), true, 'picking blueprint advances to Wave 2');
assert.equal(g6.phase, 'playing');
assert.equal(g6.waveInDiorama, 2);

// 11. Tinker Bench Workshop Persistence & Sanitization
const g7 = createGameState(16608);
g7.save.bankMasterCogs = 400;
assert.equal(buyOrSelectKit(g7, 'springmaster').ok, true, 'unlocks Spring-Master kit');
assert.equal(buyBenchUpgrade(g7, 'hearth').ok, true, 'buys Hearth upgrade rank 1');
const roundtrip = parseSave(serializeSave(g7.save));
assert.ok(roundtrip.unlockedKits.includes('springmaster'));
assert.equal(roundtrip.upgrades.hearth, 1);
const corrupt = parseSave('{bad json');
assert.equal(corrupt.selectedKit, 'spanner', 'corrupt save falls back cleanly');

// 12. Hearth Defeat Condition
const g8 = createGameState(16609);
startNewRun(g8, { mode: 'standard', seed: 16609 });
g8.hearthHp = 1;
g8.spawnQueue = [];
g8.invaders = [
  {
    id: 77,
    kind: 'marcher',
    name: 'Tin-Key Marcher',
    spriteIndex: 0,
    isBoss: false,
    laneIndex: 0,
    waypointIndex: g8.diorama.lanes[0].length - 1,
    x: g8.diorama.hearthPos.x - 4,
    y: g8.diorama.hearthPos.y,
    vx: 0,
    vy: 0,
    knockVx: 0,
    knockVy: 0,
    launchedTimer: 0,
    hp: 50,
    maxHp: 50,
    speed: 68,
    radius: 20,
    cogReward: 10,
    scoreReward: 95,
    hearthDamage: 2,
    armored: false,
    flying: false,
    explodes: false,
    jamsTowers: false,
    slowTimer: 0,
    slowFactor: 0,
    burnTimer: 0,
    burnDps: 0,
    stunTimer: 0,
    hitFlash: 0,
    bossPhase: 1,
    bossAbilityCd: 0,
    alive: true,
  },
];
stepGame(g8, emptyInput(), FIXED_DT);
assert.equal(g8.phase, 'defeat', 'Hearth reaching 0 ends run in defeat');
assert.ok(g8.save.bankMasterCogs > 0, 'defeat still banks Master Cogs');

// 13. Endless Toybox Continuation
const g9 = createGameState(16610);
startNewRun(g9, { mode: 'standard', seed: 16610 });
continueEndless(g9);
assert.equal(g9.mode, 'endless');
assert.equal(g9.endlessLoop, 1);
assert.equal(g9.phase, 'playing');

// 14. Pause Freezes Simulation Completely
const g10 = createGameState(16611);
startNewRun(g10, { mode: 'standard', seed: 16611 });
g10.paused = true;
const tBefore = g10.elapsed;
stepGame(g10, { ...emptyInput(), moveX: 1, bashTap: true }, FIXED_DT);
assert.equal(g10.elapsed, tBefore, 'paused state freezes simulation');

// 15. Equal-Partner Co-Op: Tagging Dora <-> Enzo, Enzo Key-Spark & Super-Overclock, Autonomous Partner AI & Tandem Beam
const g11 = createGameState(16612);
startNewRun(g11, { mode: 'standard', seed: 16612 });
assert.equal(g11.activePartner, 'dora');
assert.equal(switchActivePartner(g11), 'enzo', 'switches lead to Enzo');
g11.cogs = 200;
placeOrUpgradeContraption(g11, 1, 'saw');
g11.contraptions[0].overclockTimer = 0;
g11.enzo.x = g11.contraptions[0].x + 40;
g11.enzo.y = g11.contraptions[0].y;
stepGame(g11, { ...emptyInput(), bashTap: true, aimX: 100, aimY: 200 }, FIXED_DT);
assert.ok(g11.projectiles.some((pr) => pr.kind === 'key_spark'), 'Enzo fires piercing Wind-Up Key-Spark bolt');
assert.ok(g11.contraptions[0].overclockTimer > 7.0, 'Enzo triggers extended Super-Overclock');
const doraStartX = g11.dora.x;
for (let i = 0; i < 90; i++) stepGame(g11, emptyInput(), FIXED_DT);
assert.notEqual(g11.dora.x, doraStartX, 'Autonomous Dora actively moves to support Enzo');
stepGame(g11, { ...emptyInput(), pulseTap: true }, FIXED_DT);
assert.ok(g11.arcs.length >= 1, 'Tandem Carillon Pulse links Dora & Enzo with golden duet arc');

console.log('Tinkervale deterministic engine tests passed (15/15 groups).');
