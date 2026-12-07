import assert from 'node:assert/strict';
import {
  DT,
  EMPTY_INPUT,
  TRACKS,
  buyUpgrade,
  createDefaultSave,
  createGameState,
  getCompiledTrack,
  recordRunResult,
  sampleTrackAt,
  startRace,
  stepGame,
} from '../.checks/velvet-drift-game.js';

const quick = process.argv.includes('--quick');
const tracksToRun = quick ? TRACKS.slice(0, 2) : TRACKS;

/**
 * Automated Touge Drift Driver Policy:
 * - Reads road curvature ahead along the 3D spline
 * - Aims for the inner apex line through curves to trigger Apex Clip 2x sparks
 * - Taps handbrake into sharp corners/hairpins to chain drifts & build Nitro
 * - Fires Nitro Surge on straightaways and corner exits!
 */
function chooseBotInput(state, track) {
  const spNow = sampleTrackAt(track, state.s);
  const spNear = sampleTrackAt(track, state.s + 22);
  const spMid = sampleTrackAt(track, state.s + 46);
  const lookCurv =
    spNow.curvature * 0.4 + spNear.curvature * 0.4 + spMid.curvature * 0.2;

  // Target inner apex on corners, centerline on straights
  const hw = track.def.roadHalfWidth;
  let targetLat = 0;
  if (Math.abs(lookCurv) > 0.008) {
    targetLat =
      Math.sign(lookCurv) * Math.min(hw * 0.56, Math.abs(lookCurv) * 230);
  }

  // PD lateral controller compensated for curvature
  const latErr = targetLat - state.lateral;
  const steerCmd = latErr * 0.38 - state.vLat * 0.14 + lookCurv * 58;

  const steerRight = steerCmd > 0.18;
  const steerLeft = steerCmd < -0.18;

  // Tap handbrake when entering sharp turns at speed to trigger touge drift & Nitro charge
  const sharpTurn = Math.abs(spNear.curvature) >= 0.0155;
  const handbrake =
    sharpTurn &&
    !state.isDrifting &&
    state.speed > 26 &&
    Math.abs(steerCmd) > 0.45 &&
    Math.abs(state.lateral) < hw * 0.72;

  // Fire Nitro on straights or gentle curves when charged!
  const straightEnough =
    Math.abs(spNow.curvature) < 0.012 && Math.abs(spNear.curvature) < 0.013;
  const nitro = state.nitroCharge >= 42 && straightEnough && state.speed > 25;

  return {
    accel: true,
    brake: false,
    steerLeft,
    steerRight,
    handbrake,
    nitro,
  };
}

function runCircuitWithBot(trackDef, save) {
  const track = getCompiledTrack(trackDef.id);
  const state = createGameState(trackDef.id, save, false);
  startRace(state, true);

  const maxTicks = 60 * 75; // 75s safety cap
  for (let tick = 0; tick < maxTicks && state.phase === 'racing'; tick++) {
    const input = chooseBotInput(state, track);
    stepGame(state, input, DT, save.bestTimes[trackDef.id]);
  }

  assert.equal(
    state.phase,
    'finished',
    `Bot failed to finish ${trackDef.id} (reached s=${state.s.toFixed(1)}/${trackDef.length})`,
  );
  assert.ok(state.summary !== null);
  assert.ok(
    state.summary.finishTime <= trackDef.silverTime,
    `Bot too slow on ${trackDef.id}: ${state.summary.finishTime.toFixed(2)}s > Silver ${trackDef.silverTime}s`,
  );
  assert.ok(
    state.summary.driftScore > 500,
    `Bot should earn substantial drift score on ${trackDef.id} (got ${state.summary.driftScore})`,
  );
  assert.ok(
    state.recordedGhost.length >= 40,
    `Ghost recording should have >= 40 samples on ${trackDef.id}`,
  );

  return state;
}

console.log(
  `Running Velvet Drift automated bot (${quick ? '--quick: 2 circuits' : 'FULL: 4 circuits + idle fail check'})...`,
);

let save = createDefaultSave();

for (const trackDef of tracksToRun) {
  const st = runCircuitWithBot(trackDef, save);
  const sum = st.summary;
  console.log(
    `  [${trackDef.id}] time=${sum.finishTime.toFixed(2)}s (Gold ${trackDef.goldTime}s) | medal=${sum.medal.toUpperCase()} | drift=${sum.driftScore} | apex=${sum.apexClips} | maxCombo=x${sum.maxCombo} | top=${sum.topSpeedKmh}km/h | wallHits=${sum.wallHits} | +${sum.coinsEarned} coins`,
  );
  save = recordRunResult(save, st);
  // Upgrade garage between races with earned coins!
  for (const stat of ['turbo', 'tires', 'suspension']) {
    const up = buyUpgrade(save, stat);
    if (up.ok) save = up.save;
  }
}

// Verify idle / no-input car fails to reach finish (proves race requires active driving!)
if (!quick) {
  const idleState = createGameState('andes-pass', createDefaultSave(), false);
  startRace(idleState, true);
  for (let tick = 0; tick < 60 * 35; tick++) {
    stepGame(idleState, EMPTY_INPUT, DT);
  }
  assert.notEqual(
    idleState.phase,
    'finished',
    'Idle car with no throttle must NOT finish the circuit',
  );
  assert.ok(
    idleState.s < 600,
    `Idle car coasted unexpectedly far: s=${idleState.s.toFixed(1)}`,
  );
  console.log(
    `  [idle-fail-check] PASS - idle car stopped at s=${idleState.s.toFixed(1)}m / 1480m`,
  );
}

console.log(
  `VELVET DRIFT BOT PASSED! Final garage coins=${save.coins}, upgrades=${JSON.stringify(save.upgrades)}`,
);
