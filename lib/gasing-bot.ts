// Deterministic AI playtest bot for Crown of the Gasing.
// Used by tests/gasing-bot.mjs to verify campaign balance, idle-loss, forge progression and endless waves.

import {
  FIXED_DT,
  GasingState,
  InputState,
  applyBlessingAndAdvanceWave,
  beginLaunchFromIntro,
  buyOrEquipPart,
  createGameState,
  startArenaMatch,
  startEndlessRun,
  stepGame,
} from './gasing-game.js';
import { ARENAS, CORES, CROWNS, TIPS } from './gasing-data.js';

export function computeBotInput(state: GasingState, idle = false): InputState {
  if (idle) {
    if (state.phase === 'launch') {
      return {
        steerX: 0,
        steerZ: 0,
        dash: false,
        whip: false,
        launchHold: false,
        launchRelease: true,
      };
    }
    return {
      steerX: 0,
      steerZ: 0,
      dash: false,
      whip: false,
      launchHold: false,
      launchRelease: false,
    };
  }

  if (state.phase === 'launch') {
    const sweetMid = (state.launchSweetMin + state.launchSweetMax) * 0.5;
    const readyToRelease = state.launchCharging && state.launchCharge >= sweetMid - 0.03;
    return {
      steerX: 1,
      steerZ: -0.05,
      dash: false,
      whip: false,
      launchHold: !readyToRelease,
      launchRelease: readyToRelease,
      aimAngle: -0.06,
    };
  }

  const p = state.player;
  const r = Math.hypot(p.x, p.z);
  const arena = state.arena;

  // Find primary rival (or nearby decoy if blocking)
  const mainRivals = state.rivals.filter((rv) => !rv.isDecoy && rv.alive && !rv.ringOut);
  const target = mainRivals[0] ?? state.rivals.find((rv) => rv.alive && !rv.ringOut) ?? null;

  let steerX = 0;
  let steerZ = 0;
  let dash = false;
  let whip = false;

  // Rim safety first!
  if (r > arena.bowlRadius * 0.72) {
    steerX = -p.x / (r || 1);
    steerZ = -p.z / (r || 1);
    if (r > arena.bowlRadius * 0.8 && p.whipCd <= 0) {
      whip = true;
    }
  } else if (target) {
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const dist = Math.hypot(dx, dz) || 1;

    // Counter-clash right when boss telegraphs or lunges!
    if ((target.aiState === 'windup' || target.aiState === 'lunge') && dist < 4.6 && p.dashCd <= 0) {
      steerX = dx / dist;
      steerZ = dz / dist;
      dash = true;
    } else if (p.rpm < p.maxRpm * 0.48 && p.whipCd <= 0) {
      // Low RPM? Use Enzo's whip boost!
      whip = true;
      steerX = -p.x / (r || 1);
      steerZ = -p.z / (r || 1);
    } else if (state.arena.hazard === 'coasters' && p.rpm < p.maxRpm * 0.72) {
      const readyPad = state.coasters.find((c) => c.cd <= 0);
      if (readyPad) {
        const cx = readyPad.x - p.x;
        const cz = readyPad.z - p.z;
        const cd = Math.hypot(cx, cz) || 1;
        steerX = cx / cd;
        steerZ = cz / cd;
      } else {
        steerX = dx / dist;
        steerZ = dz / dist;
      }
    } else if (state.arena.hazard === 'kiln' && p.blazeTimer <= 0.3) {
      const vent = state.kilnVents.find((v) => v.active);
      if (vent && Math.hypot(vent.x - p.x, vent.z - p.z) < 4.2) {
        const vx = vent.x - p.x;
        const vz = vent.z - p.z;
        const vd = Math.hypot(vx, vz) || 1;
        steerX = vx / vd;
        steerZ = vz / vd;
      } else {
        steerX = dx / dist;
        steerZ = dz / dist;
      }
    } else {
      // Aggressively hunt and push boss toward rim!
      steerX = dx / dist;
      steerZ = dz / dist;
      if (dist < 3.6 && p.dashCd <= 0 && p.rpm > 450) {
        dash = true;
      }
      if (p.whipCd <= 0 && p.rpm < p.maxRpm * 0.8 && r < arena.bowlRadius * 0.6) {
        whip = true;
      }
    }
  }

  // Dodge hostile shockwaves with dash!
  for (const sw of state.shockwaves) {
    if (!sw.friendly) {
      const d = Math.hypot(p.x - sw.x, p.z - sw.z);
      if (Math.abs(d - sw.radius) < 1.35 && p.dashCd <= 0) {
        dash = true;
      }
    }
  }

  return {
    steerX,
    steerZ,
    dash,
    whip,
    launchHold: false,
    launchRelease: false,
  };
}

export function autoUpgradeLoadout(state: GasingState): void {
  // Greedily buy & equip strongest unlocked parts we can afford
  for (const c of [...CROWNS].reverse()) {
    if (c.id !== state.save.loadout.crown) {
      const res = buyOrEquipPart(state, 'crown', c.id);
      if (res.ok) break;
    } else break;
  }
  for (const c of [...CORES].reverse()) {
    if (c.id !== state.save.loadout.core) {
      const res = buyOrEquipPart(state, 'core', c.id);
      if (res.ok) break;
    } else break;
  }
  for (const t of [...TIPS].reverse()) {
    if (t.id !== state.save.loadout.tip) {
      const res = buyOrEquipPart(state, 'tip', t.id);
      if (res.ok) break;
    } else break;
  }
}

export function runBotArena(
  state: GasingState,
  arenaIndex: number,
  options?: { seed?: number; idle?: boolean; maxSeconds?: number }
): { won: boolean; elapsed: number; clashes: number; counters: number; koMethod: string } {
  startArenaMatch(state, arenaIndex, { mode: 'campaign', seed: options?.seed ?? 1600 + arenaIndex * 31, skipIntro: false });
  beginLaunchFromIntro(state);
  const maxSteps = Math.round((options?.maxSeconds ?? 120) / FIXED_DT);
  for (let i = 0; i < maxSteps; i++) {
    if (state.phase === 'victory' || state.phase === 'defeat') break;
    stepGame(state, computeBotInput(state, options?.idle ?? false), FIXED_DT);
  }
  return {
    won: state.phase === 'victory',
    elapsed: state.elapsed,
    clashes: state.matchClashes,
    counters: state.matchCounters,
    koMethod: state.koMethod,
  };
}

export function runBotCampaign(seed = 16001) {
  const state = createGameState(seed);
  const results: { arena: string; won: boolean; attempts: number; elapsed: number; koMethod: string }[] = [];
  for (let i = 0; i < ARENAS.length; i++) {
    autoUpgradeLoadout(state);
    let won = false;
    let attempts = 0;
    let last = { won: false, elapsed: 0, clashes: 0, counters: 0, koMethod: 'spinout' };
    while (!won && attempts < 4) {
      attempts++;
      last = runBotArena(state, i, { seed: seed + i * 97 + attempts * 13 });
      won = last.won;
      autoUpgradeLoadout(state);
    }
    results.push({ arena: ARENAS[i].name, won, attempts, elapsed: last.elapsed, koMethod: last.koMethod });
  }
  return { state, results };
}

export function runBotEndless(seed = 9090, targetWaves = 3) {
  const state = createGameState(seed);
  // Equip mid-tier parts for endless check
  state.save.shards = 400;
  state.save.unlockedArenas = 5;
  state.save.arenaStars = [3, 3, 3, 3, 0, 0, 0];
  autoUpgradeLoadout(state);
  startEndlessRun(state, seed);

  let cleared = 0;
  for (let step = 0; step < 26000; step++) {
    if (state.phase === 'defeat') break;
    if (state.phase === 'blessing') {
      cleared = state.endless.wave;
      if (cleared >= targetWaves) break;
      const pick = state.endless.choices[0]?.id ?? 'rosin-surge';
      applyBlessingAndAdvanceWave(state, pick);
      continue;
    }
    stepGame(state, computeBotInput(state, false), FIXED_DT);
  }
  return { cleared, score: state.endless.score };
}
