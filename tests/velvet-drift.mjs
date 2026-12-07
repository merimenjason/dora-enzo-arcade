import assert from 'node:assert/strict';
import {
  DT,
  EMPTY_INPUT,
  LIVERIES,
  MAX_GHOST_SAMPLES,
  MAX_UPGRADE_LEVEL,
  STARTING_COINS,
  TRACKS,
  buyOrEquipLivery,
  buyUpgrade,
  computeCarSpecs,
  createDefaultSave,
  createGameState,
  getCompiledTrack,
  getUpcomingTurn,
  parseSave,
  recordRunResult,
  sampleGhostAtTime,
  sampleTrackAt,
  serializeSave,
  startRace,
  stepGame,
  trackToWorld,
} from '../.checks/velvet-drift-game.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok ${passed} - ${name}`);
}

console.log('Running Velvet Drift unit tests (12 tests)...');

// 1. All 4 circuits compile with valid 3D downhill splines
test('4 circuits compile with valid 3D downhill splines & target times', () => {
  assert.equal(TRACKS.length, 4);
  const ids = new Set(TRACKS.map((t) => t.id));
  assert.deepEqual(
    ids,
    new Set(['andes-pass', 'marina-night', 'bamboo-ridge', 'cloud-summit']),
  );
  for (const def of TRACKS) {
    assert.ok(def.goldTime < def.silverTime && def.silverTime < def.bronzeTime);
    const compiled = getCompiledTrack(def.id);
    assert.ok(compiled.samples.length > 500);
    const start = sampleTrackAt(compiled, 0);
    const finish = sampleTrackAt(compiled, def.length);
    assert.ok(finish.y < start.y - 30, `${def.id} must descend downhill`);
    const world = trackToWorld(compiled, def.length * 0.5, 3.0);
    assert.ok(
      Number.isFinite(world.x) &&
        Number.isFinite(world.y) &&
        Number.isFinite(world.z),
    );
    // Ensure non-adjacent track sections never loop back and clip their cliff aprons
    for (let i = 0; i < compiled.samples.length; i += 4) {
      const a = compiled.samples[i];
      for (let j = i + 45; j < compiled.samples.length; j += 4) {
        const b = compiled.samples[j];
        const xz = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(
          xz >= 45,
          `${def.id} spline self-overlap at s=${a.s} & s=${b.s} (xz=${xz.toFixed(1)}m)`,
        );
      }
    }
  }
});

// 2. Default save & resilient parseSave
test('default save starts with 80 coins and parseSave handles bad input', () => {
  const def = createDefaultSave();
  assert.equal(def.version, 1);
  assert.equal(def.coins, STARTING_COINS);
  assert.equal(STARTING_COINS, 80);
  assert.deepEqual(def.upgrades, { tires: 1, turbo: 1, suspension: 1 });
  assert.equal(def.livery, 'rose-chinchilla');

  assert.deepEqual(parseSave(null), def);
  assert.deepEqual(parseSave('{not-json'), def);

  const clamped = parseSave(
    JSON.stringify({
      coins: -50,
      upgrades: { tires: 99, turbo: -2, suspension: 3 },
      livery: 'neon-sakura',
      unlockedLiveries: ['rose-chinchilla'],
      bestTimes: { 'andes-pass': 28.45, bogus: 12 },
    }),
  );
  assert.equal(clamped.coins, 0);
  assert.equal(clamped.upgrades.tires, MAX_UPGRADE_LEVEL);
  assert.equal(clamped.upgrades.turbo, 1);
  assert.equal(clamped.upgrades.suspension, 3);
  // Locked livery falls back to rose-chinchilla
  assert.equal(clamped.livery, 'rose-chinchilla');
  assert.equal(clamped.bestTimes['andes-pass'], 28.45);
});

// 3. Longitudinal acceleration, gear shifts, and braking
test('acceleration builds speed/gears cleanly and braking slows car', () => {
  const save = createDefaultSave();
  const st = createGameState('andes-pass', save, true);
  for (let i = 0; i < 180; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true }, DT);
  }
  assert.ok(st.speed > 35, `expected speed > 35, got ${st.speed}`);
  assert.ok(st.gear >= 3, `expected gear >= 3, got ${st.gear}`);
  assert.ok(st.speedKmh > 125);

  const peakSpeed = st.speed;
  for (let i = 0; i < 60; i++) {
    stepGame(st, { ...EMPTY_INPUT, brake: true }, DT);
  }
  assert.ok(st.speed < peakSpeed - 15, 'braking must decelerate strongly');
});

// 4. Handbrake drift initiates slip angle, earns points, charges nitro
test('handbrake + steer initiates touge drift and charges Nitro', () => {
  const save = createDefaultSave();
  const st = createGameState('andes-pass', save, true);
  // Build speed on opening straight
  for (let i = 0; i < 120; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true }, DT);
  }
  const nitroBefore = st.nitroCharge;
  // Initiate right handbrake drift
  for (let i = 0; i < 45; i++) {
    stepGame(
      st,
      { ...EMPTY_INPUT, accel: true, steerRight: true, handbrake: true },
      DT,
    );
  }
  assert.equal(st.isDrifting, true);
  assert.ok(
    st.driftAngle > 0.25,
    `expected positive driftAngle, got ${st.driftAngle}`,
  );
  assert.ok(
    st.driftBankPoints > 100,
    'drift should accumulate live drift points',
  );
  assert.ok(st.nitroCharge > nitroBefore + 3, 'drifting must charge Nitro bar');
});

// 5. Drift banking & chaining increments combo multiplier
test('exiting drift banks points and chaining escalates drift combo', () => {
  const save = createDefaultSave();
  const st = createGameState('andes-pass', save, true);
  for (let i = 0; i < 110; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true }, DT);
  }
  // Drift #1 (right)
  for (let i = 0; i < 40; i++) {
    stepGame(
      st,
      { ...EMPTY_INPUT, accel: true, steerRight: true, handbrake: true },
      DT,
    );
  }
  assert.ok(st.driftBankPoints > 0);
  // Counter-steer out to bank drift #1
  for (let i = 0; i < 30; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true, steerLeft: true }, DT);
  }
  assert.equal(st.isDrifting, false);
  assert.ok(
    st.driftTotalPoints > 50,
    'drift bank should commit to total score',
  );
  assert.ok(st.driftChainTimer > 0.5, 'chain window should stay open');

  // Drift #2 within chain window -> combo jumps to 2x!
  let sawComboUp = false;
  for (let i = 0; i < 20; i++) {
    stepGame(
      st,
      { ...EMPTY_INPUT, accel: true, steerLeft: true, handbrake: true },
      DT,
    );
    if (st.events.some((e) => e.k === 'combo-up')) sawComboUp = true;
  }
  assert.equal(st.driftCombo, 2);
  assert.equal(sawComboUp, true);
});

// 6. Apex Clip Bonus triggers near inner curb of a curve
test('Apex Clip Bonus triggers on inner curb of a corner', () => {
  const save = createDefaultSave();
  const st = createGameState('andes-pass', save, true);
  // Place car mid-way through first right corner (s ~ 210, curvature > 0) near right inner curb
  st.s = 210;
  st.speed = 38;
  st.lateral = 5.2;
  st.isDrifting = true;
  st.driftDir = 1;
  st.driftAngle = 0.42;

  let sawApex = false;
  for (let i = 0; i < 15; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true, steerRight: true }, DT);
    if (st.events.some((e) => e.k === 'apex')) sawApex = true;
  }
  assert.equal(sawApex, true, 'should emit apex event near inner curb');
  assert.ok(st.apexClips >= 1);
});

// 7. Nitro Surge boosts speed above base cap and drains cleanly
test('Nitro Surge boosts speed above base maxSpeed and drains charge', () => {
  const save = createDefaultSave();
  const st = createGameState('andes-pass', save, true);
  st.speed = st.specs.maxSpeed;
  st.nitroCharge = 60;

  let sawNitroEvent = false;
  for (let i = 0; i < 90; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true, nitro: i < 5 }, DT);
    if (st.events.some((e) => e.k === 'nitro-start')) sawNitroEvent = true;
  }
  assert.equal(sawNitroEvent, true);
  assert.ok(
    st.topSpeedKmh > Math.round(st.specs.maxSpeed * 3.6) + 20,
    `Nitro should push top speed well above base max (${st.topSpeedKmh} km/h)`,
  );
  assert.ok(st.nitroCharge < 25, 'Nitro charge should drain while active');
});

// 8. Guardrail bounce prevents sticking and clamps road bounds
test('guardrail collision bounces inward cleanly with zero sticking', () => {
  const save = createDefaultSave();
  const st = createGameState('andes-pass', save, true);
  st.speed = 40;
  st.lateral = 6.9;
  st.vLat = 9.0;

  let sawWallHit = false;
  for (let i = 0; i < 20; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true, steerRight: true }, DT);
    if (st.events.some((e) => e.k === 'wall-hit')) sawWallHit = true;
  }
  assert.equal(sawWallHit, true);
  assert.ok(Math.abs(st.lateral) <= 7.8, 'lateral must stay inside guardrails');
  assert.ok(st.speed > 20, 'car must keep forward momentum after rail bounce');
  assert.ok(st.s > 8, 'car must never get stuck on guardrail');
});

// 9. Ghost recording & interpolation
test('live Ghost records every 0.1s and sampleGhostAtTime interpolates smoothly', () => {
  const save = createDefaultSave();
  const st = createGameState('andes-pass', save, true);
  for (let i = 0; i < 120; i++) {
    stepGame(st, { ...EMPTY_INPUT, accel: true }, DT);
  }
  assert.ok(
    st.recordedGhost.length >= 18 &&
      st.recordedGhost.length <= MAX_GHOST_SAMPLES,
    `unexpected ghost sample count: ${st.recordedGhost.length}`,
  );
  const ghost = {
    time: 2.0,
    livery: st.livery,
    samples: st.recordedGhost,
  };
  const mid = sampleGhostAtTime(ghost, 1.05);
  assert.ok(mid !== null && mid.s > 0 && !mid.finished);
  const past = sampleGhostAtTime(ghost, 99);
  assert.ok(past !== null && past.finished);
});

// 10. Save progression & ghost persistence on run finish
test('recordRunResult awards coins, updates PB ghost, and round-trips save JSON', () => {
  const save0 = createDefaultSave();
  const st = createGameState('andes-pass', save0, true);
  // Fast-forward near finish line with realistic time & score
  st.s = 1479.5;
  st.time = 29.2;
  st.speed = 50;
  st.driftTotalPoints = 4200;
  st.apexClips = 4;
  st.recordedGhost = [
    [0, 0, 0],
    [350, 1.2, 0.25],
    [700, -1.5, -0.3],
    [1050, 1.8, 0.35],
    [1400, 0.2, 0.05],
  ];

  stepGame(
    st,
    { ...EMPTY_INPUT, accel: true },
    DT,
    save0.bestTimes['andes-pass'],
  );
  assert.equal(st.phase, 'finished');
  assert.ok(st.summary !== null);
  assert.equal(st.summary.medal, 'gold');
  assert.ok(st.summary.coinsEarned > 80);

  const save1 = recordRunResult(save0, st);
  assert.equal(save1.coins, save0.coins + st.summary.coinsEarned);
  assert.equal(save1.medals['andes-pass'], 'gold');
  assert.ok(save1.ghosts['andes-pass'] !== undefined);

  const reparsed = parseSave(serializeSave(save1));
  assert.equal(reparsed.coins, save1.coins);
  assert.equal(reparsed.bestTimes['andes-pass'], save1.bestTimes['andes-pass']);
  assert.equal(
    reparsed.ghosts['andes-pass']?.samples.length,
    save1.ghosts['andes-pass']?.samples.length,
  );
});

// 11. Enzo's Garage upgrades & paint liveries
test('Enzo Garage upgrades scale car specs and unlock/equip all 4 liveries', () => {
  let save = createDefaultSave();
  assert.equal(LIVERIES.length, 4);

  // Starting 80 coins can afford 1 Lv.2 upgrade (50 coins)
  const up1 = buyUpgrade(save, 'turbo');
  assert.equal(up1.ok, true);
  save = up1.save;
  assert.equal(save.upgrades.turbo, 2);
  assert.equal(save.coins, 30);

  // Cannot afford second upgrade with 30 coins
  const failUp = buyUpgrade(save, 'tires');
  assert.equal(failUp.ok, false);

  // Grant coins and max out turbo + buy all liveries
  save = { ...save, coins: 2000 };
  for (let i = 0; i < 3; i++) {
    const r = buyUpgrade(save, 'turbo');
    assert.equal(r.ok, true);
    save = r.save;
  }
  assert.equal(save.upgrades.turbo, 5);
  assert.equal(buyUpgrade(save, 'turbo').ok, false);

  const baseSpecs = computeCarSpecs({ tires: 1, turbo: 1, suspension: 1 });
  const tunedSpecs = computeCarSpecs(save.upgrades);
  assert.ok(tunedSpecs.maxSpeed > baseSpecs.maxSpeed + 8);
  assert.ok(tunedSpecs.nitroSpeedBonus > baseSpecs.nitroSpeedBonus + 4);

  for (const liv of LIVERIES) {
    const res = buyOrEquipLivery(save, liv.id);
    assert.equal(res.ok, true);
    save = res.save;
    assert.equal(save.livery, liv.id);
    assert.ok(save.unlockedLiveries.includes(liv.id));
  }
});

// 12. Countdown flow, upcoming turns, and deterministic replay
test('countdown transitions cleanly to racing and simulation is 100% deterministic', () => {
  const save = createDefaultSave();
  const stA = createGameState('marina-night', save, false);
  const stB = createGameState('marina-night', save, false);
  startRace(stA, false);
  startRace(stB, false);

  const countdownEvents = [];
  for (let i = 0; i < 240; i++) {
    const inp = {
      ...EMPTY_INPUT,
      accel: true,
      steerLeft: i > 160 && i < 200,
      handbrake: i > 165 && i < 185,
    };
    stepGame(stA, inp, DT);
    stepGame(stB, inp, DT);
    for (const ev of stA.events) {
      if (ev.k === 'countdown') countdownEvents.push(ev.value);
    }
  }

  assert.deepEqual(countdownEvents, [3, 2, 1, 'GO']);
  assert.equal(stA.phase, 'racing');
  assert.equal(stA.s, stB.s);
  assert.equal(stA.lateral, stB.lateral);
  assert.equal(stA.driftAngle, stB.driftAngle);
  assert.equal(stA.driftTotalPoints, stB.driftTotalPoints);

  const track = getCompiledTrack('marina-night');
  const turn = getUpcomingTurn(track, 110);
  assert.ok(turn !== null && turn.dir === 'left');
});

console.log(`ALL ${passed}/12 VELVET DRIFT UNIT TESTS PASSED!`);
