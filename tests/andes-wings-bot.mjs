import assert from 'node:assert/strict';
import {
  DT,
  EMPTY_INPUT,
  WATER_LEVEL,
  WORLDS,
  buyUpgrade,
  createDefaultSave,
  createGameState,
  getCompiledWorld,
  getTerrainHeight,
  recordRunResult,
  startFlight,
  stepFlight,
} from '../.checks/andes-wings-game.js';

const quick = process.argv.includes('--quick');
const worldsToFly = quick ? WORLDS.slice(0, 2) : WORLDS;

/**
 * Autonomous 3D Glider Autopilot:
 * - Steers cleanly toward the next unpassed Sky Ring, then glides down onto Summit Sanctuary
 * - Uses Jet-Puff Boost when climbing to high rings and pulls celebratory Barrel Rolls!
 * - Avoids low terrain gracefully while skimming scenic lines
 */
function chooseAutopilotInput(state, world) {
  const dx = state.targetX - state.x;
  const dz = state.targetZ - state.z;
  const horizDist = Math.max(1, Math.hypot(dx, dz));
  const headingToTarget = Math.atan2(dx, dz);

  let yawErr = headingToTarget - state.yaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;

  // Notice: positive roll (turnRight) decreases yaw; negative roll (turnLeft) increases yaw!
  const turnLeft = yawErr > 0.08;
  const turnRight = yawErr < -0.08;

  // Target altitude: descend smoothly onto Summit Sanctuary once all 12 rings are cleared
  const allRingsDone = state.ringsPassed === state.rings.length;
  const groundAhead = Math.max(
    WATER_LEVEL,
    getTerrainHeight(
      state.worldId,
      state.x + Math.sin(state.yaw) * 18,
      state.z + Math.cos(state.yaw) * 18,
    ),
  );
  const targetY = allRingsDone
    ? horizDist < 42
      ? world.sanctuaryPos.y + 3.0
      : Math.max(groundAhead + 12, world.sanctuaryPos.y + 18)
    : Math.max(groundAhead + 10, state.targetY);

  const desiredPitch = Math.max(
    -0.55,
    Math.min(0.45, Math.atan2(targetY - state.y, horizDist) * 1.35),
  );
  const pitchUp = desiredPitch > state.pitch + 0.05;
  const pitchDown = desiredPitch < state.pitch - 0.06;

  const needClimbBoost =
    targetY > state.y + 4 && state.boostCharge > 22 && !allRingsDone;
  const barrelRoll =
    !allRingsDone &&
    state.barrelRollCd <= 0 &&
    state.groundClearance > 18 &&
    horizDist > 45 &&
    Math.abs(yawErr) < 0.16;

  return {
    ...EMPTY_INPUT,
    pitchUp,
    pitchDown,
    turnLeft,
    turnRight,
    boost: needClimbBoost,
    barrelRoll,
  };
}

function flyWorldWithBot(worldDef, save) {
  const world = getCompiledWorld(worldDef.id);
  const st = createGameState(worldDef.id, save, 'expedition', false);
  startFlight(st, 'expedition');

  const maxTicks = 60 * 65; // 65s cap
  for (let tick = 0; tick < maxTicks && st.phase === 'flying'; tick++) {
    const inp = chooseAutopilotInput(st, world);
    stepFlight(st, inp, DT, save.bestScores[worldDef.id]);
  }

  assert.equal(
    st.phase,
    'landed',
    `Autopilot failed to land on ${worldDef.id} (rings=${st.ringsPassed}/12, dist=${st.targetDistance.toFixed(1)}m)`,
  );
  assert.ok(st.summary !== null);
  assert.equal(
    st.summary.ringsPassed,
    12,
    `Autopilot should thread all 12 rings on ${worldDef.id}`,
  );
  assert.ok(
    st.summary.score >= worldDef.silverScore,
    `Autopilot score too low on ${worldDef.id}: ${st.summary.score}`,
  );
  return st;
}

console.log(
  `Running Andes Wings automated 3D autopilot bot (${quick ? '--quick: 2 worlds' : 'FULL: 4 worlds + Zen check'})...`,
);

let save = createDefaultSave();
for (const wDef of worldsToFly) {
  const st = flyWorldWithBot(wDef, save);
  const s = st.summary;
  console.log(
    `  [${wDef.id}] score=${s.score} (${s.medal.toUpperCase()}) | rings=${s.ringsPassed}/12 | rosehips=${s.rosehipsCollected} | rolls=${s.barrelRolls} | time=${s.flightTime.toFixed(1)}s | +${s.feathersEarned} feathers`,
  );
  save = recordRunResult(save, st);
  for (const stat of ['wings', 'thermals', 'boost']) {
    const up = buyUpgrade(save, stat);
    if (up.ok) save = up.save;
  }
}

// Verify Zen Free-Flight & idle gliding behavior
if (!quick) {
  const zen = createGameState('aurora-peak', save, 'zen', true);
  for (let i = 0; i < 60 * 12; i++) {
    stepFlight(zen, { ...EMPTY_INPUT, turnRight: i % 180 < 90 }, DT);
  }
  assert.equal(zen.phase, 'flying', 'Zen mode must remain airborne forever');
  console.log(
    `  [zen-free-flight] PASS - soared 12s cleanly under Aurora skies (alt=${zen.altitudeM}m)`,
  );
}

console.log(
  `ANDES WINGS BOT PASSED! Final feathers=${save.feathers}, upgrades=${JSON.stringify(save.upgrades)}`,
);
