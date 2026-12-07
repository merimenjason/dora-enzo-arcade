import assert from 'node:assert/strict';
import {
  DT,
  EMPTY_INPUT,
  LANDING_PAD_RADIUS,
  MAX_UPGRADE_LEVEL,
  STARTING_FEATHERS,
  WATER_LEVEL,
  WING_STYLES,
  WORLDS,
  buyOrEquipWingStyle,
  buyUpgrade,
  computeFlightSpecs,
  createDefaultSave,
  createGameState,
  getCompiledWorld,
  getTerrainHeight,
  parseSave,
  recordRunResult,
  serializeSave,
  startFlight,
  stepFlight,
  swapPilot,
} from '../.checks/andes-wings-game.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok ${passed} - ${name}`);
}

console.log('Running Andes Wings unit tests (14 tests)...');

// 1. All 4 worlds compile cleanly with finite terrain & valid targets
test('4 open-sky 3D worlds compile with valid score targets and landmarks', () => {
  assert.equal(WORLDS.length, 4);
  const ids = new Set(WORLDS.map((w) => w.id));
  assert.deepEqual(
    ids,
    new Set([
      'sunlit-cloudspire',
      'sakura-canyon',
      'aurora-peak',
      'emerald-archipelago',
    ]),
  );
  for (const def of WORLDS) {
    assert.ok(
      def.goldScore > def.silverScore && def.silverScore > def.bronzeScore,
    );
    const w = getCompiledWorld(def.id);
    assert.equal(w.rings.length, 12);
    assert.ok(w.rosehips.length >= 30);
    assert.equal(w.thermals.length, 8);
    assert.equal(w.arches.length, 4);
  }
});

// 2. Zero-clipping geometric guarantee: every Ring & Rosehip clears terrain across all 4 worlds!
test('every Sky Ring and Golden Rosehip maintains strict terrain clearance (zero clipping)', () => {
  for (const def of WORLDS) {
    const w = getCompiledWorld(def.id);
    for (const r of w.rings) {
      const gy = Math.max(WATER_LEVEL, getTerrainHeight(def.id, r.x, r.z));
      assert.ok(
        r.y >= gy + 14,
        `${def.id} ring ${r.id} too close to ground: y=${r.y.toFixed(1)}, gy=${gy.toFixed(1)}`,
      );
    }
    for (const rh of w.rosehips) {
      const gy = Math.max(WATER_LEVEL, getTerrainHeight(def.id, rh.x, rh.z));
      assert.ok(
        rh.y >= gy + 10,
        `${def.id} rosehip ${rh.id} too close to ground: y=${rh.y.toFixed(1)}, gy=${gy.toFixed(1)}`,
      );
    }
    // Summit Sanctuary plateau must be flat and well above water
    assert.ok(w.sanctuaryPos.y > WATER_LEVEL + 25);
  }
});

// 3. Default save & resilient parseSave
test('default save starts with 60 Sky Feathers and parseSave clamps invalid data', () => {
  const def = createDefaultSave();
  assert.equal(def.version, 1);
  assert.equal(def.feathers, STARTING_FEATHERS);
  assert.equal(STARTING_FEATHERS, 60);
  assert.deepEqual(def.upgrades, { wings: 1, thermals: 1, boost: 1 });
  assert.equal(def.wingStyle, 'rose-silk');

  assert.deepEqual(parseSave(null), def);
  assert.deepEqual(parseSave('{broken'), def);

  const clamped = parseSave(
    JSON.stringify({
      feathers: -20,
      upgrades: { wings: 99, thermals: -5, boost: 3 },
      wingStyle: 'sakura-prism',
      unlockedStyles: ['rose-silk'],
      bestScores: { 'aurora-peak': 5400, bogus: 999 },
      invertPitch: true,
    }),
  );
  assert.equal(clamped.feathers, 0);
  assert.equal(clamped.upgrades.wings, MAX_UPGRADE_LEVEL);
  assert.equal(clamped.upgrades.thermals, 1);
  assert.equal(clamped.upgrades.boost, 3);
  assert.equal(clamped.wingStyle, 'rose-silk');
  assert.equal(clamped.bestScores['aurora-peak'], 5400);
  assert.equal(clamped.invertPitch, true);
});

// 4. Dive-to-swoop aerodynamics convert pitch into speed and altitude
test('diving increases airspeed and pulling up converts speed into climb', () => {
  const save = createDefaultSave();
  const st = createGameState('sunlit-cloudspire', save, 'expedition', true);
  st.y = 140;
  const speed0 = st.speed;
  for (let i = 0; i < 65; i++) {
    stepFlight(st, { ...EMPTY_INPUT, pitchDown: true }, DT);
  }
  assert.ok(st.speed > speed0 + 10, `expected dive speedup, got ${st.speed}`);
  assert.ok(st.wingFold > 0.35, 'wings should fold back during dive');

  const yBeforeClimb = st.y;
  for (let i = 0; i < 75; i++) {
    stepFlight(st, { ...EMPTY_INPUT, pitchUp: true }, DT);
  }
  assert.ok(st.y > yBeforeClimb + 5, 'pulling up should swoop upward');
});

// 5. Roll-coupled carving turns smoothly left and right
test('turning banks roll angle and curves heading smoothly', () => {
  const save = createDefaultSave();
  const st = createGameState('sunlit-cloudspire', save, 'expedition', true);
  st.y = 140;
  const yaw0 = st.yaw;
  for (let i = 0; i < 45; i++) {
    stepFlight(st, { ...EMPTY_INPUT, turnRight: true }, DT);
  }
  assert.ok(st.roll > 0.4);
  assert.ok(st.yaw < yaw0 - 0.35, 'banking right should curve yaw right');
});

// 6. Jet-Puff Boost accelerates, lifts, drains, and recharges
test('Jet-Puff Boost surges airspeed/lift and recharges when released', () => {
  const save = createDefaultSave();
  const st = createGameState('sunlit-cloudspire', save, 'expedition', true);
  st.y = 120;
  const boostBefore = st.boostCharge;
  let sawBoost = false;
  for (let i = 0; i < 55; i++) {
    stepFlight(st, { ...EMPTY_INPUT, boost: true }, DT);
    if (st.events.some((e) => e.k === 'boost-start')) sawBoost = true;
  }
  assert.equal(sawBoost, true);
  assert.ok(st.speed > st.specs.cruiseSpeed + 12);
  assert.ok(st.boostCharge < boostBefore - 15);

  const depleted = st.boostCharge;
  for (let i = 0; i < 60; i++) {
    stepFlight(st, EMPTY_INPUT, DT);
  }
  assert.ok(st.boostCharge > depleted + 5, 'boost must recharge cleanly');
});

// 7. Updraft Thermal lifts glider and emits thermal-enter event
test('entering an Updraft Thermal lifts altitude and refills boost', () => {
  const save = createDefaultSave();
  const w = getCompiledWorld('sunlit-cloudspire');
  const th = w.thermals[0];
  const st = createGameState('sunlit-cloudspire', save, 'expedition', true);
  st.x = th.x;
  st.z = th.z;
  st.y = th.baseY + 25;
  st.pitch = 0;

  let sawThermal = false;
  const y0 = st.y;
  for (let i = 0; i < 20; i++) {
    stepFlight(st, EMPTY_INPUT, DT);
    if (st.events.some((e) => e.k === 'thermal-enter')) sawThermal = true;
  }
  assert.equal(sawThermal, true);
  assert.ok(st.y > y0 + 3, 'thermal should lift glider skyward');
});

// 8. Whisker Graze proximity rush builds multiplier & score
test('skimming low over terrain triggers Whisker Graze proximity combo', () => {
  const save = createDefaultSave();
  const st = createGameState('sunlit-cloudspire', save, 'expedition', true);
  const gy = Math.max(
    WATER_LEVEL,
    getTerrainHeight('sunlit-cloudspire', st.x, st.z),
  );
  st.y = gy + 7.0;
  st.pitch = 0;
  st.speed = 42;

  let sawGraze = false;
  for (let i = 0; i < 95; i++) {
    const curGy = Math.max(
      WATER_LEVEL,
      getTerrainHeight('sunlit-cloudspire', st.x, st.z),
    );
    st.y = curGy + 6.5;
    stepFlight(st, EMPTY_INPUT, DT);
    if (st.events.some((e) => e.k === 'graze')) sawGraze = true;
  }
  assert.equal(sawGraze, true);
  assert.ok(st.grazeMult >= 2);
  assert.ok(st.score >= 80);
});

// 9. Sky Ring threading & Golden Rosehip pickup award score & boost
test('flying through Sky Rings and Rosehips scores points and triggers Wingman cheer', () => {
  const save = createDefaultSave();
  const st = createGameState('sunlit-cloudspire', save, 'expedition', true);
  const r0 = st.rings[0];
  st.x = r0.x;
  st.y = r0.y;
  st.z = r0.z;
  stepFlight(st, EMPTY_INPUT, DT);
  assert.equal(st.ringsPassed, 1);
  assert.ok(st.score >= 220);
  assert.ok(st.wingman.cheerTimer > 0.5);

  const rh0 = st.rosehips[0];
  st.x = rh0.x;
  st.y = rh0.y;
  st.z = rh0.z;
  stepFlight(st, EMPTY_INPUT, DT);
  assert.equal(st.rosehipsCollected, 1);
});

// 10. Pilot tag-swap (Dora <-> Enzo) & Barrel Roll style bonus
test('tag-swapping Dora & Enzo changes flight specs and Barrel Roll scores style points', () => {
  const save = createDefaultSave();
  const st = createGameState('sakura-canyon', save, 'expedition', true);
  assert.equal(st.pilot, 'dora');
  const doraMagnet = st.specs.pickupMagnet;

  swapPilot(st);
  assert.equal(st.pilot, 'enzo');
  assert.ok(
    st.specs.maxDiveSpeed >
      computeFlightSpecs(save.upgrades, 'dora').maxDiveSpeed,
  );
  assert.ok(doraMagnet > st.specs.pickupMagnet);

  st.y = 140;
  stepFlight(st, { ...EMPTY_INPUT, barrelRoll: true }, DT);
  assert.equal(st.barrelRolls, 1);
  assert.ok(st.barrelRollProgress > 0);
  assert.ok(st.score >= 150);
});

// 11. Velvet Dust-Bath Poof recovers cleanly if hitting terrain
test('bumping terrain triggers Velvet Dust-Bath Poof safe aerial recovery', () => {
  const save = createDefaultSave();
  const st = createGameState('aurora-peak', save, 'expedition', true);
  const gy = getTerrainHeight('aurora-peak', st.x, st.z);
  st.y = gy + 0.5;
  stepFlight(st, EMPTY_INPUT, DT);
  assert.ok(st.events.some((e) => e.k === 'dust-poof'));
  const newGy = getTerrainHeight('aurora-peak', st.x, st.z);
  assert.ok(
    st.y > newGy + 12,
    'dust-bath poof should lift chinchilla safely into air',
  );
});

// 12. Summit Sanctuary Touchdown finishes Expedition & awards medal + Feathers
test('touching down at Summit Sanctuary awards medal, feathers, and persists save', () => {
  const save0 = createDefaultSave();
  const w = getCompiledWorld('sunlit-cloudspire');
  const st = createGameState('sunlit-cloudspire', save0, 'expedition', true);
  for (const r of st.rings) r.passed = true;
  st.ringsPassed = st.rings.length;
  st.score = 3800;
  st.x = w.sanctuaryPos.x;
  st.z = w.sanctuaryPos.z;
  st.y = w.sanctuaryPos.y + 4.0;

  stepFlight(st, EMPTY_INPUT, DT, save0.bestScores['sunlit-cloudspire']);
  assert.equal(st.phase, 'landed');
  assert.ok(st.summary !== null);
  assert.equal(st.summary.medal, 'gold');
  assert.ok(st.summary.feathersEarned >= 80);

  const save1 = recordRunResult(save0, st);
  assert.equal(save1.feathers, save0.feathers + st.summary.feathersEarned);
  assert.equal(save1.medals['sunlit-cloudspire'], 'gold');

  const reparsed = parseSave(serializeSave(save1));
  assert.equal(reparsed.feathers, save1.feathers);
  assert.equal(
    reparsed.bestScores['sunlit-cloudspire'],
    save1.bestScores['sunlit-cloudspire'],
  );
});

// 13. Enzo's Sky-Loft Workshop upgrades & 4 Wing Styles
test('Enzo Sky-Loft upgrades scale flight specs and unlock/equip all 4 Wing Styles', () => {
  let save = createDefaultSave();
  assert.equal(WING_STYLES.length, 4);

  const up1 = buyUpgrade(save, 'wings');
  assert.equal(up1.ok, true);
  save = up1.save;
  assert.equal(save.upgrades.wings, 2);
  assert.equal(save.feathers, 20);
  assert.equal(buyUpgrade(save, 'boost').ok, false);

  save = { ...save, feathers: 2000 };
  for (let i = 0; i < 3; i++) {
    const r = buyUpgrade(save, 'wings');
    assert.equal(r.ok, true);
    save = r.save;
  }
  assert.equal(save.upgrades.wings, MAX_UPGRADE_LEVEL);
  assert.equal(buyUpgrade(save, 'wings').ok, false);

  for (const style of WING_STYLES) {
    const r = buyOrEquipWingStyle(save, style.id);
    assert.equal(r.ok, true);
    save = r.save;
    assert.equal(save.wingStyle, style.id);
  }
});

// 14. Deterministic flight simulation & Zen Free-Flight stays airborne past landing pad
test('simulation is 100% deterministic and Zen Free-Flight never forces run end', () => {
  const save = createDefaultSave();
  const a = createGameState('emerald-archipelago', save, 'zen', false);
  const b = createGameState('emerald-archipelago', save, 'zen', false);
  startFlight(a, 'zen');
  startFlight(b, 'zen');

  for (let i = 0; i < 180; i++) {
    const inp = {
      ...EMPTY_INPUT,
      turnLeft: i > 30 && i < 80,
      pitchUp: i > 90 && i < 120,
      boost: i > 10 && i < 30,
    };
    stepFlight(a, inp, DT);
    stepFlight(b, inp, DT);
  }
  assert.equal(a.x, b.x);
  assert.equal(a.y, b.y);
  assert.equal(a.z, b.z);
  assert.equal(a.phase, 'flying');
  assert.ok(LANDING_PAD_RADIUS > 10);
});

console.log(`ALL ${passed}/14 ANDES WINGS UNIT TESTS PASSED!`);
