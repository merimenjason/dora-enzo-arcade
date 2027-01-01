import { resume, suspend } from '../.checks/goldvein-save.js';
import { computeBotInput } from '../.checks/goldvein-bot.js';
import { giveRelic } from '../.checks/goldvein-builds.js';
import assert from 'node:assert/strict';
import {
  BIOMES,
  CAMP_UPGRADES,
  CHASSIS_LIST,
  DUO_EVOLUTIONS,
  RELICS,
  activeDuoEvolutions,
  dailyDigForDate,
} from '../.checks/goldvein-data.js';
import {
  CELL_AIR,
  CELL_AMBER,
  CELL_JADE,
  CELL_SIZE,
  FIXED_DT,
  GRID_W,
  SURFACE_Y,
  surfaceAt,
  buyCampUpgrade,
  buyChassisOrEquip,
  buyShopOffer,
  continueEndlessFromVictory,
  createGameState,
  isSoilAt,
  leaveShop,
  parseSave,
  pickRoute,
  selectDraftRelic,
  serializeSave,
  startNewRun,
  stepGame,
  repairAtShrine,
} from '../.checks/goldvein-game.js';

const NO_INPUT = { steerX: 0, steerY: 0, boost: false, slam: false };

// 1. Catalogue sanity
assert.equal(CHASSIS_LIST.length, 6, 'Expected 6 Auger Chassis');
assert.equal(RELICS.length, 72, 'Expected 72 Relics');
assert.equal(DUO_EVOLUTIONS.length, 20, 'Expected 20 Duo Synergy Evolutions');
assert.equal(BIOMES.length, 7, 'Expected 7 Subterranean Biomes & Bosses');
assert.equal(CAMP_UPGRADES.length, 4, 'Expected 4 Root Camp Upgrades');

// 2. Seeded replay determinism
function runDeterministicSample(seed) {
  const s = createGameState(seed);
  startNewRun(s, { mode: 'standard', seed });
  for (let i = 0; i < 180; i++) {
    stepGame(
      s,
      {
        steerX: Math.cos(i * 0.06),
        steerY: Math.sin(i * 0.09),
        boost: i % 3 !== 0,
        slam: i === 55 || i === 120,
      },
      FIXED_DT
    );
  }
  return {
    x: s.player.x,
    y: s.player.y,
    vx: s.player.vx,
    vy: s.player.vy,
    jade: s.runJade,
    score: s.runScore,
    veins: s.player.veinsCarved,
    enemiesHp: s.enemies.map((e) => Math.round(e.hp)),
  };
}
assert.deepEqual(
  runDeterministicSample(16242),
  runDeterministicSample(16242),
  'Same seed + inputs must produce bit-identical simulation state'
);

// 3. Destructible terrain carving, Jade Vein collection & Amber Sap explosion
{
  const s = createGameState(16203);
  startNewRun(s, { mode: 'standard', seed: 16203 });
  // Place deterministic jade and amber right in front of the player
  const gx = Math.floor((s.player.x + 28) / CELL_SIZE);
  const gy = Math.floor(s.player.y / CELL_SIZE);
  s.terrain[gy * GRID_W + gx] = CELL_JADE;
  s.terrain[gy * GRID_W + gx + 1] = CELL_AMBER;
  const jadeBefore = s.runJade;
  let sawAmberBoom = false;
  let carvedCount = 0;

  for (let i = 0; i < 18; i++) {
    stepGame(s, { steerX: 1, steerY: 0, boost: true, slam: false }, FIXED_DT);
    carvedCount += s.carvedThisTick.length;
    if (s.events.some((e) => e.type === 'amber_boom')) sawAmberBoom = true;
  }
  assert(carvedCount > 5, 'Drilling through soil must carve terrain cells');
  assert.equal(s.terrain[gy * GRID_W + gx], CELL_AIR, 'Carved Jade cell must turn into empty tunnel air');
  assert(s.runJade > jadeBefore, 'Carving Jade Vein must award Jade Shards');
  assert.equal(sawAmberBoom, true, 'Drilling into Amber Sap pocket must trigger Amber explosion');
}

// 4. Surface Breach erupts from soil into sky with Breach Surge
{
  const s = createGameState(16204);
  startNewRun(s, { mode: 'standard', seed: 16204 });
  s.player.x = 400;
  s.player.y = surfaceAt(s, 400) + 65;
  s.player.vx = 60;
  s.player.vy = -340;
  s.player.inSoil = true;
  s.player.wasInSoil = true;
  let sawBreach = false;
  for (let i = 0; i < 35; i++) {
    stepGame(s, { steerX: 0.2, steerY: -1, boost: true, slam: false }, FIXED_DT);
    if (s.events.some((e) => e.type === 'breach')) sawBreach = true;
  }
  assert.equal(sawBreach, true, 'Launching upward through the soil surface must emit a Breach event');
  assert(s.breachesRun >= 1, 'Breach counter should increment');
  assert(s.player.breachSurgeTimer > 0 || s.player.y < SURFACE_Y, 'Breach must propel pod into sky with surge');
}

// 5. Airborne Meteor Slam craters terrain and damages enemies in radius
{
  const s = createGameState(16205);
  startNewRun(s, { mode: 'standard', seed: 16205 });
  s.player.x = 640;
  s.player.y = 95;
  s.player.vx = 0;
  s.player.vy = 0;
  s.player.inSoil = false;
  s.player.wasInSoil = false;
  s.player.slamCd = 0;
  const target = s.enemies[0];
  target.x = 640;
  target.y = SURFACE_Y + 12;
  const hpBefore = target.hp;

  let sawSlam = false;
  for (let i = 0; i < 45; i++) {
    stepGame(s, { steerX: 0, steerY: 1, boost: true, slam: i === 0 }, FIXED_DT);
    if (s.events.some((e) => e.type === 'slam')) sawSlam = true;
  }
  assert.equal(sawSlam, true, 'Airborne Meteor Slam impact must emit slam event');
  assert(target.hp < hpBefore || !target.alive, 'Meteor Slam shockwave must damage nearby enemies');
  assert.equal(isSoilAt(s, 640, SURFACE_Y + 15), false, 'Meteor Slam must crater surface soil');
}

// 6. Relic & Duo Synergy Evolutions unlock and fire combat procs
{
  const duos = activeDuoEvolutions(['magma-wake', 'amber-bomb', 'jade-splinter', 'breach-bolt', 'bell-quake']);
  assert(
    duos.some((d) => d.id === 'lava-breach'),
    'Molten + Amber relics must activate Kiln Geiser Duo'
  );
  assert(
    duos.some((d) => d.id === 'storm-vein'),
    'Jade + Storm relics must activate Jade Thunderhead Duo'
  );
  assert(
    duos.some((d) => d.id === 'bell-nova'),
    'Molten + Bell relics must activate Crimson Carillon Duo'
  );
  assert(
    duos.some((d) => d.id === 'golden-typhoon'),
    'Storm + Bell relics must activate Monsoon Resonance Duo'
  );

  const s = createGameState(16206);
  startNewRun(s, { mode: 'standard', seed: 16206 });
  s.phase = 'draft';
  s.draftChoices = [RELICS.find((r) => r.id === 'breach-bolt')];
  selectDraftRelic(s, 'breach-bolt');
  assert(
    s.activeDuos.some((d) => d.id === 'storm-vein'),
    'Drafting Storm with starter Jade must activate Jade Thunderhead Duo'
  );
  assert(s.bannerText.includes('DUO EVOLUTION'), 'Unlocking a Duo must announce it in the banner');
}

// 7. Buried Secret discovery & Enzo Compass proximity tracking
{
  const s = createGameState(16207);
  startNewRun(s, { mode: 'standard', seed: 16207 });
  assert(s.secrets.length >= 1, 'Combat chamber must hide at least one buried secret');
  const sec = s.secrets[0];
  s.player.x = sec.x - 10;
  s.player.y = sec.y;
  const jadeBefore = s.runJade;
  let sawSecret = false;
  for (let i = 0; i < 6; i++) {
    stepGame(s, { steerX: 1, steerY: 0, boost: true, slam: false }, FIXED_DT);
    if (s.events.some((e) => e.type === 'secret')) sawSecret = true;
  }
  assert.equal(sec.found, true, 'Tunneling onto a buried secret must uncover it');
  assert.equal(sawSecret, true, 'Uncovering a secret must emit a secret event');
  assert(s.runJade > jadeBefore, 'Uncovering a secret must grant bonus Jade Shards');
  assert(s.secretsFoundRun >= 1 && s.save.secretsFoundTotal >= 1, 'Secret counters must update');
}

// 8. Shop, Shrine, and Branching Route flow
{
  const s = createGameState(16208);
  startNewRun(s, { mode: 'standard', seed: 16208 });
  // Defeat all enemies to enter Relic Draft -> Route
  for (const e of s.enemies) e.alive = false;
  stepGame(s, NO_INPUT, FIXED_DT);
  assert(s.nextWave > s.chamberElapsed);
  for (let i = 0; i < 95; i++) stepGame(s, NO_INPUT);
  assert.equal(s.wave, 2);
  for (const e of s.enemies) e.alive = false;
  stepGame(s, NO_INPUT);
  assert(s.exploring);
  assert.equal(s.phase, 'playing');
  stepGame(s, { ...NO_INPUT, depart: true });
  assert.equal(s.phase, 'draft', 'Departing a cleared chamber opens the draft');
  assert.equal(s.draftChoices.length, 3, 'Draft must offer 3 Relics');
  selectDraftRelic(s, s.draftChoices[0].id);
  assert.equal(s.phase, 'route', 'Selecting draft relic must present branching Route choices');
  assert(s.routeChoices.length >= 1, 'Route must provide tunnel choices');

  // Force a shop choice to verify purchases & leaving shop
  s.routeChoices = [{ kind: 'shop', title: 'Shop', desc: 'Test', icon: '🛒', rewardHint: 'Relics' }];
  s.runJade = 300;
  pickRoute(s, 0);
  assert.equal(s.phase, 'shop', 'Picking shop node must enter Enzo Outpost');
  const firstOffer = s.shopOffers[0];
  assert.equal(buyShopOffer(s, firstOffer.id), true, 'Player with enough Jade must be able to buy shop relic');
  assert.equal(firstOffer.bought, true);
  leaveShop(s);
  assert.equal(s.phase, 'route', 'Leaving shop must return to Route choices');

  // Force a shrine choice to verify healing
  s.routeChoices = [{ kind: 'shrine', title: 'Shrine', desc: 'Test', icon: '⛩️', rewardHint: 'Heal' }];
  s.player.hp = 2;
  pickRoute(s, 0);
  assert.equal(s.phase, 'shrine');
  repairAtShrine(s);
  assert.equal(s.player.hp, s.player.maxHp, 'Shrine heal must restore full hull HP');
}

// 9. Root Camp chassis unlocks and permanent upgrades
{
  const s = createGameState(16209);
  s.save.bankJade = 500;
  const up = buyCampUpgrade(s, 'hull');
  assert.equal(up.ok, true, 'Buying hull upgrade with sufficient Banked Jade must succeed');
  assert.equal(s.save.upgrades.hull, 1);

  const ch = buyChassisOrEquip(s, 'dragonfang');
  assert.equal(ch.ok, true, 'Unlocking Dragon-Fang Drill chassis must succeed');
  assert.equal(s.save.selectedChassis, 'dragonfang');
  assert(s.save.unlockedChassis.includes('dragonfang'));
}

// 10. Boss Phase II awakening at 50% HP
{
  const s = createGameState(16210);
  startNewRun(s, { mode: 'standard', seed: 16210 });
  s.chamberInBiome = 3;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss', title: 'Boss', desc: 'Boss', icon: '👑', rewardHint: 'Next' }];
  pickRoute(s, 0);
  assert.equal(s.phase, 'playing');
  const boss = s.enemies.find((e) => e.isBoss);
  assert(boss, 'Boss chamber must spawn biome boss');
  assert.equal(boss.phase, 1);
  // Drop boss below 50% HP and hit via collision/projectile or direct step
  boss.hp = boss.maxHp * 0.48;
  s.player.x = boss.x;
  s.player.y = boss.y;
  s.player.vx = 400;
  s.player.boosting = true;
  let sawPhase2 = false;
  for (let i = 0; i < 10; i++) {
    stepGame(s, { steerX: 1, steerY: 0, boost: true, slam: false }, FIXED_DT);
    if (s.events.some((e) => e.type === 'boss_phase2')) sawPhase2 = true;
  }
  assert.equal(boss.phase, 2, 'Boss below 50% HP must awaken Phase II');
  assert.equal(sawPhase2, true, 'Phase II transition must emit boss_phase2 event');
}

// 11. Daily Dig determinism & Endless Deep-Vein continuation
{
  const d1 = dailyDigForDate('2027-01-01');
  const d2 = dailyDigForDate('2027-01-01');
  const d3 = dailyDigForDate('2027-01-02');
  assert.deepEqual(d1, d2, 'Same UTC date must produce identical Daily Dig seed & modifiers');
  assert.notEqual(d1.seed, d3.seed, 'Different UTC dates should produce distinct Daily Dig seeds');

  const s = createGameState(16211);
  startNewRun(s, { mode: 'daily', dateKey: '2027-01-01' });
  assert.equal(s.mode, 'daily');
  assert.equal(s.chassis, d1.chassis);
  assert(s.relics.includes(d1.bonusRelicId), 'Daily Dig must grant the date bonus relic');

  // Verify Endless continuation from Victory
  s.phase = 'victory';
  continueEndlessFromVictory(s);
  assert.equal(s.mode, 'endless');
  assert.equal(s.endlessLoop, 1);
  assert.equal(s.phase, 'playing');
}

// 12. Save serialization & corrupt save recovery
{
  const s = createGameState(16212);
  s.save.bankJade = 420;
  s.save.unlockedChassis.push('eel');
  s.save.selectedChassis = 'eel';
  s.save.upgrades.auger = 3;
  s.save.defeatedBosses = [0, 1];
  const raw = serializeSave(s.save);
  const restored = parseSave(raw);
  assert.equal(restored.bankJade, 420);
  assert.equal(restored.selectedChassis, 'eel');
  assert.equal(restored.upgrades.auger, 3);
  assert.deepEqual(restored.defeatedBosses, [0, 1]);

  const recovered = parseSave('{not valid json!!!');
  assert.equal(recovered.selectedChassis, 'badger', 'Corrupt save JSON must safely recover to defaults');
  const clamped = parseSave(
    JSON.stringify({ bankJade: -999, upgrades: { hull: 99 }, selectedChassis: 'invalid' })
  );
  assert.equal(clamped.bankJade, 0);
  assert.equal(clamped.upgrades.hull, 4);
  assert.equal(clamped.selectedChassis, 'badger');
}

// 13. Regression: Grand Carillon clearing enemy orbs while friendly projectiles hit boss must never crash!
{
  const s = createGameState(16213);
  startNewRun(s, { mode: 'standard', seed: 16213 });
  s.chamberInBiome = 3;
  s.phase = 'route';
  s.routeChoices = [{ kind: 'boss', title: 'Boss', desc: 'Boss', icon: '👑', rewardHint: 'Next' }];
  pickRoute(s, 0);
  s.relics.push('grand-carillon', 'imperial-jade', 'spore-cloud', 'banyan-thorn', 'breach-bolt');
  s.activeDuos = activeDuoEvolutions(s.relics);
  s.player.combo = 74; // Next hit reaches 75 -> triggers Grand Carillon!
  s.player.comboTimer = 3.5;
  const boss = s.enemies.find((e) => e.isBoss);
  assert(boss, 'Boss must be present');

  // Seed 4 enemy orbs + 4 friendly jade projectiles hitting the boss on the same frame
  for (let i = 0; i < 4; i++) {
    s.projectiles.push({
      id: 900 + i,
      friendly: false,
      kind: 'enemy_orb',
      x: 400 + i * 25,
      y: 260,
      vx: -100,
      vy: 40,
      radius: 11,
      damage: 1,
      homing: false,
      gravity: false,
      pierce: 0,
      age: 0,
      maxAge: 3,
      color: '#ff5938',
    });
  }
  for (let i = 0; i < 4; i++) {
    s.projectiles.push({
      id: 950 + i,
      friendly: true,
      kind: 'jade',
      x: boss.x,
      y: boss.y,
      vx: 200,
      vy: 0,
      radius: 8,
      damage: 18,
      homing: true,
      gravity: false,
      pierce: 0,
      age: 0,
      maxAge: 2,
      color: '#3ee6a8',
    });
  }
  // Must step cleanly without throwing TypeError on undefined projectile
  stepGame(s, NO_INPUT, FIXED_DT);
  stepGame(s, NO_INPUT, FIXED_DT);
  assert(s.player.combo >= 75, 'Grand Carillon combo tick must complete cleanly');
  assert.equal(
    s.projectiles.some((pr) => !pr.friendly),
    false,
    'Grand Carillon must clear all enemy projectiles safely'
  );
}

function fixture(kind, biome = 0) {
  const s = createGameState(16214);
  startNewRun(s, { seed: 16214 });
  s.biome = BIOMES[biome];
  s.biomeIndex = biome;
  s.phase = 'route';
  s.routeChoices = [{ kind }];
  pickRoute(s, 0);
  return s;
}
function dig(s, a) {
  Object.assign(s.player, { x: a.x, y: a.y, vx: 0, vy: 0 });
  s.hitStop = 0;
  stepGame(s, NO_INPUT);
}
// 14. A paused guardian replay continues on the same RNG stream, including pending shots.
{
  const s = fixture('boss', 3);
  giveRelic(s, 'breach-bolt');
  for (let n = 0; n < 254; n++) stepGame(s, computeBotInput(s));
  const raw = suspend(s);
  const copy = resume(raw, parseSave(serializeSave(s.save)));
  assert(copy);
  assert(copy.terrain instanceof Uint8Array);
  assert.deepEqual(copy.terrain, s.terrain);
  assert.equal(copy.biome, s.biome);
  assert.equal(copy.activeDuos[0], s.activeDuos[0]);
  for (let n = 0; n < 360; n++) {
    const intent = computeBotInput(s);
    stepGame(s, intent);
    stepGame(copy, intent);
  }
  for (const k of [
    'player',
    'terrain',
    'rngState',
    'guardian',
    'enemies',
    'runScore',
    'build',
    'secrets',
    'projectiles',
  ])
    assert.deepEqual(copy[k], s[k], k);
  const bad = JSON.parse(raw);
  bad.run.terrain.pop();
  assert.equal(resume(JSON.stringify(bad), s.save), null);
  assert.equal(resume('broken', s.save), null);
}
// 15. Heat lock, timed counters and manual overrides.
{
  const s = fixture('combat');
  s.enemies.forEach((e) => (e.stunTimer = 15));
  for (let n = 0; n < 215; n++) stepGame(s, { ...NO_INPUT, boost: true });
  assert(s.player.overheated > 0);
  assert(!s.player.boosting);
  for (let n = 0; n < 95; n++) stepGame(s, NO_INPUT);
  assert.equal(s.player.overheated, 0);
  const p = s.player;
  p.x = 340;
  p.y = 425;
  s.projectiles.push({
    kind: 'enemy_orb',
    id: 123,
    age: 0,
    maxAge: 2,
    x: p.x + 18,
    y: p.y,
    radius: 8,
    damage: 1,
    friendly: false,
    vx: -20,
    vy: 0,
  });
  stepGame(s, { ...NO_INPUT, slam: true, steerX: 1 });
  assert.equal(s.counters, 1);
  assert(s.projectiles.some((pr) => pr.kind === 'reflected'));
  assert(p.vx > 0);
}
// 16. Pump ordering, peaceful expeditions, survival, merchant rescue and vault keeper.
{
  for (const kind of ['treasure', 'pursuit']) {
    const s = fixture(kind);
    dig(s, s.secrets[2]);
    assert(!s.secrets[2].found);
    for (const a of s.secrets.slice(0, 3)) dig(s, a);
    assert(s.exploring);
    assert.equal(s.seals, 3);
    assert.equal(s.pursuer, 0);
  }
  const survey = createGameState();
  startNewRun(survey, { mode: 'prospect', seed: 16221 });
  for (let i = 0; i < 3; i++) {
    assert.equal(survey.enemies.length, 0);
    for (const a of survey.secrets) dig(survey, a);
    stepGame(survey, { ...NO_INPUT, depart: true });
    selectDraftRelic(survey, survey.draftChoices[0].id);
  }
  assert.equal(survey.phase, 'victory');
  assert.equal(survey.save.runsCompleted, 0);
  continueEndlessFromVictory(survey);
  assert.equal(survey.phase, 'victory');
  const vault = fixture('vault');
  vault.enemies = [];
  stepGame(vault, NO_INPUT);
  assert(!vault.exploring);
  dig(
    vault,
    vault.secrets.find((a) => a.kind === 'gate')
  );
  assert(vault.enemies.some((e) => e.elite));
  assert.equal(vault.keys, 1);
  const caravan = fixture('merchant');
  caravan.enemies = [];
  dig(caravan, caravan.secrets[0]);
  assert.equal(caravan.phase, 'shop');
  assert.equal(caravan.save.camp.rescued.length, 1);
  const last = fixture('survive');
  last.chamberElapsed = 29.9;
  stepGame(last, NO_INPUT);
  assert(!last.exploring);
  for (let n = 0; n < 12; n++) stepGame(last, NO_INPUT);
  assert(last.exploring);
}
// 17. Daily scores do not require the local calendar after suspension.
// Continuing a win spends the settled pouch exactly once.
{
  const s = fixture('boss', 5);
  s.mode = 'daily';
  s.dailyDateKey = '2027-01-02';
  s.enemies = [];
  s.runJade = 200;
  s.enemiesDefeatedRun = 100;
  stepGame(s, NO_INPUT);
  stepGame(s, { ...NO_INPUT, depart: true });
  assert.equal(s.phase, 'victory');
  assert.equal(s.save.dailyBestScores[s.dailyDateKey], s.runScore);
  const bank = s.save.bankJade;
  assert(bank > 0);
  continueEndlessFromVictory(s);
  assert.equal(s.runJade, 0);
  s.player.hp = 1;
  s.player.shield = 0;
  s.player.invulnTimer = 0;
  s.projectiles.push({
    kind: 'enemy_orb',
    id: 555,
    age: 0,
    maxAge: 2,
    x: s.player.x,
    y: s.player.y,
    radius: 23,
    damage: 1,
    friendly: false,
    vx: 0,
    vy: 0,
  });
  stepGame(s, NO_INPUT);
  assert.equal(s.phase, 'defeat');
  assert.equal(s.save.bankJade, bank);
  assert.equal(suspend(s), null);
}
console.log('Goldvein simulation, expedition, recovery and economy passed (17 groups).');
