import assert from 'node:assert/strict';
import { ARENAS, BUILDS, CORES, CROWNS, TIPS, dailyChallengeForDate } from '../.checks/gasing-data.js';
import {
  FIXED_DT,
  applyBlessingAndAdvanceWave,
  beginLaunchFromIntro,
  bowlHeightAt,
  buyOrEquipPart,
  computeLoadoutStats,
  createGameState,
  counterWindow,
  counterTarget,
  isBlueprintUnlocked,
  restartMatch,
  starCriteria,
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
  assert(
    s.events.some((e) => e.type === 'launch' && e.perfect),
    'Should emit perfect launch event'
  );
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
  s.player.dashX = 1;
  b.x = 0.3;
  b.z = 0;
  b.vx = -2;
  b.vz = 0;
  b.aiState = 'windup';
  b.telegraphTimer = b.aiTimer = 0.16;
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
  assert.equal(
    buyOrEquipPart(s, 'crown', 'ironwood').ok,
    false,
    'Locked blueprint cannot be bought before clearing Arena 1'
  );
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
  assert(
    s7.events.some((e) => e.type === 'gongwave'),
    'Arena 7 clashes must ring the Floating Bronze Gong'
  );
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
    sc.player.dashX = 1;
    sc.player.dashCharge = 0.8;
    sc.player.invulnTimer = 0;
    boss.x = 0.7;
    boss.z = 0;
    boss.vx = -2;
    boss.invulnTimer = 0;
    stepGame(sc, NO_INPUT, FIXED_DT);
  }
  assert(sc.comboStreak >= 3, 'Consecutive active clashes must build Clash Streak');
  assert(sc.save.bestCombo >= 3, 'Best Clash Streak must be recorded in save ledger');
}

// These fixtures specify the instant before an exchange. The same public step
// path as a real game handles contact, damage, pickups, rewards and phase changes.
function duel(i = 0, opts = {}) {
  const s = createGameState(330 + i);
  startArenaMatch(s, i, { skipIntro: true, ...opts });
  s.phase = 'duel';
  return s;
}
function stageHit(s, { charge = 0, facing = 1, precession = 0 } = {}) {
  Object.assign(s.player, {
    x: -0.8,
    z: 0,
    vx: 10,
    vz: 0,
    dashX: facing,
    dashZ: Math.sqrt(1 - facing * facing),
    dashTimer: 0.25,
    dashCharge: charge,
    rpm: 1000,
  });
  Object.assign(s.rivals[0], { x: 0.8, z: 0, vx: -2, vz: 0, precession });
}
function tick(s, n = 1, input = NO_INPUT) {
  while (n-- > 0) stepGame(s, input);
}
function approx(a, b, tolerance = 1e-8) {
  assert(Math.abs(a - b) < tolerance, a + ' ≠ ' + b);
}
function kit(id) {
  return BUILDS.find((b) => b.id === id).kit;
}

// 13. No automatic targeting by default. Missing loses 40+90, incurs recovery,
// and a key press during hit stop is buffered rather than swallowed.
{
  const s = duel();
  s.player.vz = 2;
  s.player.vx = 0;
  const before = s.player.rpm;
  s.hitStop = 0.01;
  stepGame(s, { ...NO_INPUT, dash: true });
  assert.equal(s.player.dashTimer, 0);
  stepGame(s, NO_INPUT);
  approx(s.player.dashX, 0);
  approx(s.player.dashZ, 1);
  tick(s, 19);
  assert.equal(s.matchWhiffs, 1);
  assert(s.player.whiffTimer > 0 && s.player.precession > 0.4);
  assert(s.player.rpm <= before - 130);
  const assist = duel();
  assist.dashAim = 'nearby';
  assist.rivals[0].x = assist.player.x + 4;
  assist.player.vz = 2;
  stepGame(assist, { ...NO_INPUT, dash: true });
  assert(assist.player.dashX > 0.96);
  const far = duel();
  far.dashAim = 'nearby';
  far.player.vz = 2;
  stepGame(far, { ...NO_INPUT, dash: true });
  approx(far.player.dashZ, 1);
  restartMatch(assist);
  assert(assist.dashAim === 'nearby' && !assist.matchWhiffs);

  // Classic aims across the bowl at the nearer twin. Steering always wins.
  const classic = duel(5);
  classic.dashAim = 'classic';
  Object.assign(classic.player, { x: -5, z: 0, vx: 0, vz: -2 });
  Object.assign(classic.rivals[0], { x: 5, z: 0 });
  Object.assign(classic.rivals[1], { x: 1, z: 4 });
  stepGame(classic, { ...NO_INPUT, dash: true });
  approx(classic.player.dashX, 6 / Math.hypot(6, 4));
  approx(classic.player.dashZ, 4 / Math.hypot(6, 4));
  restartMatch(classic);
  assert.equal(classic.dashAim, 'classic');
  classic.phase = 'duel';
  stepGame(classic, { ...NO_INPUT, steerX: -1, dash: true });
  approx(classic.player.dashX, -1);

  const pair = createGameState();
  pair.dashAim = 'classic';
  startVersusMatch(pair, 0);
  const [enzo] = pair.rivals;
  Object.assign(pair.player, { x: -5, z: 0, vx: 0, vz: 1 });
  Object.assign(enzo, { x: 5, z: 0, vx: 0, vz: -1 });
  stepGame(pair, { ...NO_INPUT, dash: true, p2Dash: true });
  approx(pair.player.dashX, 1);
  approx(enzo.dashX, -1);
}

// 14. A deliberate arc banks far more than a straight traverse. Wobble
// increases incoming damage. Banking pays off on the next strike.
{
  const free = duel(),
    lean = duel();
  for (const s of [free, lean]) {
    Object.assign(s.player, { x: -5, z: 0, vx: 0, vz: 7 });
    tick(s, 26, { ...NO_INPUT, steerX: 0.25, steerZ: 0.84, lean: s === lean });
  }
  assert(lean.player.momentum > free.player.momentum * 1.5);
  assert(lean.player.precession > free.player.precession && lean.player.lean > 0.9);
  const bank = lean.player.momentum;
  stepGame(lean, { ...NO_INPUT, dash: true, steerX: 1 });
  approx(lean.player.dashCharge, bank);
  assert.equal(lean.player.momentum, 0);
  function loss(options) {
    const s = duel();
    stageHit(s, options);
    tick(s);
    return s.rivals[0].maxRpm - s.rivals[0].rpm;
  }
  assert(loss({ charge: 1 }) > loss({}) * 1.35);
  assert(loss({ precession: 1 }) > loss({}) * 1.25);
}

// 15. Both timing and facing matter, even though the tell is visible.
// Repeated reckless approaches cause a parry. A charged dash pierces it.
{
  function attack(timer, facing = 1, guard = 0, charge = 0) {
    const s = duel();
    stageHit(s, { facing, charge });
    Object.assign(s.rivals[0], { aiTimer: timer, aiState: 'windup', guardTimer: guard, telegraphTimer: timer });
    tick(s);
    return s;
  }
  assert.equal(attack(0.45).matchCounters, 0);
  assert.equal(attack(0.12, -1).matchCounters, 0);
  assert.equal(attack(0.12).matchCounters, 1);
  const guard = attack(0.45, 1, 0.23);
  assert(guard.player.staggerTimer > 0 && guard.events.some((e) => e.type === 'guard'));
  assert.equal(attack(0.45, 1, 0.23, 0.8).player.staggerTimer, 0);
  const fight = duel();
  const lunge = fight.rivals[0];
  Object.assign(lunge, { aiTimer: 0.5, aiState: 'lunge' });
  assert(counterWindow(lunge));
  assert.equal(counterTarget(fight), lunge);
  for (const key of ['dashCd', 'dashTimer', 'rimTimer', 'staggerTimer', 'whiffTimer']) {
    fight.player[key] = 0.1;
    assert.equal(counterTarget(fight), null, key);
    fight.player[key] = 0;
  }
  assert.equal(counterTarget({ ...fight, paused: true }), null);
  assert.equal(counterTarget({ ...fight, mode: 'versus' }), null);
  assert.equal(counterTarget({ ...fight, phase: 'victory' }), null);
  assert.equal(counterTarget({ ...fight, rivals: [{ ...lunge, isDecoy: true }] }), null);
  lunge.aiTimer = 0.35;
  assert(!counterWindow(lunge));
  assert.equal(counterTarget(fight), null);
}

// 16. Teo's coasters and Lim's three layers, decoys and spin payout
{
  const s = duel();
  Object.assign(s.player, { x: s.coasters[0].x, z: s.coasters[0].z, rpm: 900 });
  tick(s);
  assert(s.player.rpm > 1049 && s.player.rpm <= 1050 && s.coasters[0].cd > 0);
  const lim = duel(1);
  assert.equal(lim.rivals[0].armor, 3);
  stageHit(lim, { charge: 1 });
  tick(lim);
  assert.equal(lim.rivals[0].armor, 1);
  assert(lim.events.some((e) => e.type === 'break'));
  const mirrors = duel(1);
  mirrors.rivals[0].specialCd = 0;
  tick(mirrors);
  const decoy = mirrors.rivals.find((t) => t.isDecoy);
  assert(decoy);
  Object.assign(mirrors.player, { x: decoy.x + 0.25, z: decoy.z, vx: 0, vz: 0, rpm: 800 });
  tick(mirrors);
  assert.equal(mirrors.matchMirrors, 1);
  assert(mirrors.player.rpm > 880);
}

// 17. Monsoon surge and reversible magnetic field. Metal builds feel it more.
{
  const calm = duel(2),
    thunder = duel(2);
  thunder.tideTimer = 0.5;
  tick(calm);
  tick(thunder);
  assert(thunder.player.vx > calm.player.vx);
  function pull(polarity, loadout) {
    const s = duel(3, { loadout });
    s.magnetActive = true;
    s.magnetTimer = 1;
    s.polarity = polarity;
    Object.assign(s.player, { x: -1, z: 0, vx: 0, vz: 0 });
    tick(s);
    return s.player.vx;
  }
  assert(pull(1) > 0 && pull(-1) < 0);
  assert(pull(1, kit('lotus')) > pull(1));
  const s = duel(3);
  s.rivals[0].specialCd = 0;
  tick(s);
  assert(s.magnetActive && s.polarity === 1);
  tick(s, 81);
  assert(s.magnetActive && s.polarity === -1);
}

// 18. Missed Kiln rush exposes the hot core. A clean cut stuns both twins.
{
  const s = duel(4);
  Object.assign(s.rivals[0], { aiState: 'lunge', aiTimer: 0.01, dashConnected: false });
  tick(s);
  assert.equal(s.rivals[0].heat, 1);
  stageHit(s);
  tick(s);
  assert.equal(s.matchOverheats, 1);
  const twins = duel(5);
  const [a, b] = twins.rivals;
  Object.assign(a, { x: 0, z: -3.5, specialCd: 0 });
  Object.assign(b, { x: 0, z: 3.5 });
  tick(twins);
  assert(twins.twinTetherActive);
  Object.assign(twins.player, { x: -0.4, z: 0 });
  stepGame(twins, { ...NO_INPUT, dash: true, steerX: 1 });
  assert.equal(twins.matchCuts, 1);
  assert(!twins.twinTetherActive && a.staggerTimer > 1 && b.staggerTimer > 1);
  assert(twins.events.some((e) => e.type === 'cut'));
  assert(twins.player.dashConnected);
}

// 19. Keng's three phases must occur in order. An overkill hit can't skip
// the transition. Early knockback hits the rim guard rather than ejecting.
{
  const s = duel(6),
    b = s.rivals[0];
  const gap = s.arena.rimGaps[0].angle;
  const x = Math.cos(gap),
    z = Math.sin(gap);
  const radius = s.arena.bowlRadius - b.radius * 0.45 - 0.03;
  Object.assign(b, { x: x * radius, z: z * radius, vx: x * 19, vz: z * 19, staggerTimer: 1, armor: 0 });
  tick(s);
  assert(!b.ringOut);
  b.rpm = 0;
  tick(s);
  assert.equal(b.aiPhase, 2);
  assert.equal(s.phase, 'duel');
  tick(s, 44);
  assert(s.magnetActive);
  b.rpm = 0;
  tick(s);
  assert.equal(b.aiPhase, 3);
  assert(!s.magnetActive);
  tick(s, 45);
  assert.equal(b.telegraphKind, 'ring');
  tick(s, 67);
  assert(s.shockwaves.some((w) => !w.friendly));
}

// 20. Last chance rescue, ejection, and the Buffalo's one-use cushion.
{
  function danger(loadout) {
    const s = duel(0, { loadout });
    Object.assign(s.player, { x: -8.78, z: 0, vx: -19, vz: 0, rpm: 600, precession: 1 });
    tick(s);
    return s;
  }
  const s = danger();
  assert(s.player.rimTimer > 0 && s.phase === 'duel');
  stepGame(s, { ...NO_INPUT, whip: true });
  assert(s.player.vx > 0 && !s.player.rimTimer && s.matchWhipSaves === 1);
  const dropped = danger();
  tick(dropped, 32);
  assert(dropped.player.ringOut && dropped.summary.koMethod === 'ringout' && !dropped.summary.won);
  const buffalo = danger(kit('buffalo'));
  assert(!buffalo.player.rimTimer && !buffalo.player.rimShield && buffalo.player.vx > 0);
}

// 21. Forge synergies activate in live combat, including equipment with
// trade-offs. Compare the same strike under a single changed build bonus.
{
  const thunder = duel(0, { loadout: kit('thunder') });
  stageHit(thunder);
  thunder.player.dashCd = 1;
  Object.assign(thunder.rivals[0], { aiState: 'windup', aiTimer: 0.1 });
  tick(thunder);
  assert.equal(thunder.player.dashCd, 0);
  for (const name of ['ghost', 'debt', 'lotus']) {
    const a = duel(0, { loadout: kit(name) }),
      b = duel(0, { loadout: kit(name) });
    b.player.build = '';
    for (const s of [a, b]) {
      if (name === 'lotus') {
        Object.assign(s.player, { x: -5, z: 0, vx: 0, vz: 6, rpm: 800 });
        tick(s, 20, { ...NO_INPUT, steerZ: 1, lean: true });
      } else {
        stageHit(s, { facing: 0.8 });
        tick(s);
      }
    }
    if (name === 'ghost') approx(a.player.rpm - b.player.rpm, 60);
    if (name === 'debt') assert(a.rivals[0].rpm < b.rivals[0].rpm);
    if (name === 'lotus') approx(a.player.rpm - b.player.rpm, 8);
  }
}
// 22. Mirrored inputs must produce mirrored states in every bowl, including
// opposed currents, hazards, gong waves, autonomous spark attraction and ties.
{
  for (let i = 0; i < ARENAS.length; i++) {
    const s = duel(i, { mode: 'versus' });
    for (let t = 0; t < 360; t++) {
      const x = Math.cos(t * 0.11),
        z = Math.sin(t * 0.11);
      const dash = t % 97 === 40,
        whip = t % 270 === 160,
        lean = t % 110 < 55;
      stepGame(s, {
        ...NO_INPUT,
        steerX: x,
        steerZ: z,
        p2SteerX: -x,
        p2SteerZ: -z,
        dash,
        p2Dash: dash,
        whip,
        p2Whip: whip,
        lean,
        p2Lean: lean,
      });
      const p = s.player,
        b = s.rivals[0];
      for (const key of ['x', 'z', 'vx', 'vz']) approx(p[key], -b[key], 1e-5);
      for (const key of ['rpm', 'maxRpm', 'mass', 'momentum', 'dashCd', 'whipCd', 'precession'])
        approx(p[key], b[key], 1e-5);
    }
    assert.equal(s.versusP1Wins + s.versusP2Wins, 0);
  }
  const s = duel(6, { mode: 'versus' });
  const [p, b] = [s.player, s.rivals[0]];
  Object.assign(p, { x: -0.8, z: 0, vx: 9, vz: 0 });
  Object.assign(b, { x: 0.8, z: 0, vx: -9, vz: 0 });
  tick(s);
  assert(s.events.some((e) => e.type === 'gongwave'));
  approx(p.rpm, b.rpm);
  assert(p.rpm < p.maxRpm * 0.92);
  s.hitStop = 0;
  b.rpm = p.rpm = 0;
  tick(s);
  assert.equal(s.versusRound, 1);
  assert.equal(s.versusLastWinner, null);
  assert.equal(s.rivals[0].id, 'enzo-p2');
}

// 23. Restart preserves the series, P2 equipment, daily identity and mode.
// Timer compares remaining spin fraction, independent of gear capacity.
{
  const s = createGameState();
  startVersusMatch(s, 5, { p2Loadout: kit('debt') });
  s.versusP1Wins = 1;
  s.versusRound = 2;
  s.paused = true;
  restartMatch(s);
  assert.equal(s.phase, 'duel');
  assert.equal(s.rivals.length, 1);
  assert.equal(s.rivals[0].id, 'enzo-p2');
  assert.equal(s.rivals[0].build, 'debt');
  assert.equal(s.versusRound, 2);
  assert.equal(s.versusP1Wins, 1);
  assert(!s.paused);
  s.elapsed = s.clockLimit;
  s.player.rpm = 1400;
  s.rivals[0].rpm = 1375;
  tick(s);
  assert.equal(s.versusLastWinner, 'p2');
  assert.equal(s.summary.koMethod, 'timeout');
  assert.equal(s.versusP2Wins, 1);
  startArenaMatch(s, 3, { mode: 'daily', dateKey: '2031-05-01' });
  const old = [s.seed, s.activeLoadout, s.arenaIndex];
  restartMatch(s);
  assert.equal(s.dailyDateKey, '2031-05-01');
  assert.deepEqual([s.seed, s.activeLoadout, s.arenaIndex], old);
}

// 24. Practice never writes the ledger. Career leaves rewards to the
// tournament. The original single-duel campaign records genuine skill stars.
{
  for (const mode of ['practice', 'career', 'campaign']) {
    const s = createGameState();
    const before = serializeSave(s.save);
    startArenaMatch(s, 0, { mode, skipIntro: true });
    s.launchCharge = 0.78;
    stepGame(s, { ...NO_INPUT, launchRelease: true });
    s.matchCarveHits = 2;
    stageHit(s, { charge: 1 });
    Object.assign(s.rivals[0], { aiState: 'windup', aiTimer: 0.15 });
    tick(s);
    s.hitStop = 0;
    s.rivals[0].alive = false;
    tick(s);
    assert.equal(s.phase, 'victory');
    assert.equal(s.summary.starsEarned, 3);
    assert(starCriteria(s).every(([, done]) => done));
    if (mode === 'practice') assert.equal(serializeSave(s.save), before);
    else assert(s.save.totalWins === 1 && s.save.totalCounters === 1);
    if (mode === 'campaign') {
      assert.equal(s.save.relics[0], 1);
      assert.equal(s.save.arenaStars[0], 3);
      assert.equal(s.save.shards, s.arena.rewardShards);
    } else {
      assert.equal(s.save.relics[0], 0);
      assert.equal(s.summary.shardsEarned, 0);
      assert.equal(s.save.unlockedArenas, 1);
    }
  }
  const s = duel();
  s.rivals[0].alive = false;
  tick(s);
  assert.equal(s.summary.starsEarned, 1, 'Fast wins alone must not earn mastery stars');
  const old = parseSave(JSON.stringify({ arenaStars: [3, 1, 0, 0, 0, 0, 1] }));
  assert.deepEqual(old.relics, [1, 1, 0, 0, 0, 0, 1]);
  assert(isBlueprintUnlocked(old, 7));
  const migrated = createGameState(123, old);
  migrated.save.shards = 500;
  assert(buyOrEquipPart(migrated, 'tip', 'diamond').ok);
}

// 25. Remixed rivals keep their arena, AI and rule after a retry. Modifiers
// affect physical outcomes on both sides without modifying shared constants.
{
  const bowl = { ...ARENAS[2], bossPattern: 'magnet' };
  const bout = {
    name: 'Test rival',
    rivalLoadout: kit('lotus'),
    style: 'hunter',
    difficulty: 1.18,
    modifier: 'flux',
    plus: true,
  };
  const s = duel(2, { mode: 'career', arena: bowl, bout, loadout: kit('ghost') });
  restartMatch(s);
  assert.equal(s.player.build, 'ghost');
  assert.equal(s.rivals[0].build, 'lotus');
  assert.equal(s.rivals[0].maxRpm, Math.round(bowl.bossMaxRpm * 1.18));
  assert.equal(s.arena.hazard, 'monsoon');
  assert.equal(s.arena.bossPattern, 'magnet');
  assert.equal(s.bout.name, bout.name);
  assert.equal(ARENAS[2].bossPattern, 'squall');
  s.phase = 'duel';
  const calm = duel(2);
  tick(s);
  tick(calm);
  assert(s.tideTimer < calm.tideTimer);
  const normal = duel(),
    thin = duel(0, { bout: { modifier: 'thin-air' } }),
    brass = duel(0, { bout: { modifier: 'brass' } }),
    spring = duel(0, { bout: { modifier: 'spring' } });
  for (const t of [normal, thin, spring]) tick(t, 1, { ...NO_INPUT, steerX: 1 });
  assert(thin.player.rpm < normal.player.rpm && thin.rivals[0].rpm < normal.rivals[0].rpm);
  assert(spring.player.vx > normal.player.vx);
  stageHit(normal);
  stageHit(brass);
  tick(normal);
  tick(brass);
  assert(brass.rivals[0].vx > normal.rivals[0].vx);
}

// 26. Endless rewards can only be claimed once and damage carries across
// waves even when the next launch is perfectly timed.
{
  const s = createGameState();
  startEndlessRun(s, 920);
  s.phase = 'duel';
  s.player.rpm = 400;
  for (const r of s.rivals) r.alive = false;
  tick(s);
  const id = s.endless.choices.find((c) => c.id !== 'rosin-surge').id;
  applyBlessingAndAdvanceWave(s, id);
  applyBlessingAndAdvanceWave(s, id);
  assert.equal(s.endless.wave, 2);
  const carried = s.player.rpm;
  s.launchCharge = 0.78;
  stepGame(s, { ...NO_INPUT, launchRelease: true });
  assert.equal(s.player.rpm, carried);
  assert(carried < s.player.maxRpm);
}
// 27. Independent local controls during a freeze and role-neutral damage,
// pickups and core pulses. Swapping the attacking seat preserves the exchange.
{
  const buffered = duel(0, { mode: 'versus' });
  buffered.hitStop = 0.025;
  stepGame(buffered, { ...NO_INPUT, dash: true, steerZ: 1 });
  stepGame(buffered, { ...NO_INPUT, p2Dash: true, p2SteerZ: -1 });
  tick(buffered);
  approx(buffered.player.dashZ, 1);
  approx(buffered.rivals[0].dashZ, -1);
  function attack(p1) {
    const s = createGameState();
    s.save.loadout = kit('debt');
    startVersusMatch(s, 0);
    const attacker = p1 ? s.player : s.rivals[0],
      other = p1 ? s.rivals[0] : s.player;
    const sign = p1 ? 1 : -1;
    Object.assign(attacker, {
      x: -0.8 * sign,
      z: 0,
      vx: 10 * sign,
      vz: 0,
      rpm: 1100,
      dashX: sign,
      dashTimer: 0.25,
      activeHits: 2,
    });
    Object.assign(other, { x: 0.8 * sign, z: 0, vx: -2 * sign, vz: 0, rpm: 1100 });
    tick(s);
    assert(s.shockwaves.some((w) => w.owner === attacker.id));
    assert(other.rpm < attacker.rpm);
    return [attacker.rpm, other.rpm, attacker.vx * sign, other.vx * sign];
  }
  assert.deepEqual(attack(true), attack(false));
}

// 28. Eliminated twins contribute zero RPM at timeout. Neither the surviving
// twin alone nor any number of mirror decoys determines the team's spin.
{
  const s = duel(5);
  s.player.rpm = s.player.maxRpm * 0.7;
  s.rivals[0].alive = false;
  s.rivals[0].ringOut = true;
  s.elapsed = s.clockLimit;
  tick(s);
  assert(s.summary.won && s.summary.koMethod === 'timeout');
}
// 29. Pursuit uses the steering physics and yields instantly to either seat.
{
  const s = duel();
  Object.assign(s.player, { x: 0, z: 0, vx: 0, vz: 0 });
  Object.assign(s.rivals[0], { x: 6, z: 0, vx: 0, vz: 0 });
  const manual = structuredClone(s);
  assert.equal(s.autoSteer, false);
  s.autoSteer = true;
  // Even a small stick deflection must override tracking, without blending.
  for (const state of [manual, s]) stepGame(state, { ...NO_INPUT, steerX: -0.08, steerZ: 0.06 });
  assert.deepEqual(s.player, manual.player);
  assert(!s.player.pursuing);
  stepGame(s, NO_INPUT);
  assert(s.player.pursuing && s.player.vx > 0);
  assert.equal(s.player.dashCd, 0);
  assert.equal(s.player.whipCd, 0);
  stepGame(s, { ...NO_INPUT, steerX: -1 });
  assert(!s.player.pursuing && s.player.vx < 0);
  stepGame(s, NO_INPUT);
  assert(s.player.pursuing && s.player.vx > 0);
  restartMatch(s);
  assert(s.autoSteer && s.dashAim === 'off');

  const twins = duel(5);
  twins.autoSteer = true;
  Object.assign(twins.player, { x: 0, z: 0, vx: 0, vz: 0 });
  Object.assign(twins.rivals[0], { x: -6, z: 0, vx: 0, vz: 0 });
  Object.assign(twins.rivals[1], { x: 4, z: 0, vx: 0, vz: 0 });
  twins.rivals.push({ ...twins.rivals[0], id: 'mirror', x: -2, isDecoy: true });
  stepGame(twins, NO_INPUT);
  assert(twins.player.vx > 0, 'Track the nearer twin and ignore the closer mirror');
  twins.rivals[1].ringOut = true;
  const vx = twins.player.vx;
  stepGame(twins, NO_INPUT);
  assert(twins.player.vx < vx, 'Switch targets when a rival falls');

  const pair = createGameState();
  pair.autoSteer = true;
  startVersusMatch(pair, 0);
  stepGame(pair, { ...NO_INPUT, steerZ: 1 });
  assert(!pair.player.pursuing && pair.rivals[0].pursuing);
  stepGame(pair, { ...NO_INPUT, p2SteerX: 1 });
  assert(pair.player.pursuing && !pair.rivals[0].pursuing);
  stepGame(pair, NO_INPUT);
  assert(pair.player.pursuing && pair.rivals[0].pursuing);

  // Automatic pursuit must never turn a neutral dash into an aimed dash.
  const free = duel();
  free.autoSteer = true;
  Object.assign(free.player, { vx: 0, vz: 2 });
  stepGame(free, { ...NO_INPUT, dash: true });
  approx(free.player.dashX, 0);
  approx(free.player.dashZ, 1);
}
console.log('Crown of the Gasing engine suite passed all 29 deterministic test groups.');
