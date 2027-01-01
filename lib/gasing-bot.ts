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
  const r = Math.hypot(p.x, p.z) || 1;
  const outward = (p.x * p.vx + p.z * p.vz) / r;
  const danger = r > state.arena.bowlRadius * 0.7 && outward > 2;
  const input = {
    steerX: 0,
    steerZ: 0,
    dash: false,
    lean: false,
    whip: false,
    launchHold: false,
    launchRelease: false,
  };
  // Aim with modest lead; when moving, subtract some of our present velocity
  // so the bot must line up the shot rather than continuously crash the rim.
  function go(x: number, z: number, dash = false, lean = false) {
    const d = Math.hypot(x, z) || 1;
    input.steerX = x / d;
    input.steerZ = z / d;
    input.dash = dash;
    input.lean = lean;
    return input;
  }
  const canDash = p.dashCd <= 0 && p.whiffTimer <= 0 && p.staggerTimer <= 0 && p.rpm > 40;
  input.whip = p.whipCd <= 0 && (p.rimTimer > 0 || danger || (p.rpm < p.maxRpm * 0.7 && p.precession > 0.3));

  const rivals = state.rivals.filter((t) => t.alive && !t.isDecoy && !t.ringOut && !t.spinOut);
  const distance = (x: number, z: number) => Math.hypot(x - p.x, z - p.z);
  rivals.sort((a, b) => distance(a.x, a.z) - distance(b.x, b.z));
  const target = rivals[0];
  if (!target) return input;
  if (state.twinTetherActive && rivals.length === 2) {
    const [a, b] = rivals;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const t = Math.max(0.35, Math.min(0.65, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (len * len)));
    const tx = a.x + dx * t - p.x,
      tz = a.z + dz * t - p.z;
    const gap = Math.hypot(tx, tz);
    if (canDash && gap < 3.6) return go(tx, tz, true);
    return go(tx - p.vx * 0.09, tz - p.vz * 0.09, false, true);
  }
  const dx = target.x - p.x,
    dz = target.z - p.z;
  const dist = Math.hypot(dx, dz) || 1;
  const range = p.radius + target.radius;
  const travel = Math.max(0, (dist - range) / 15);
  const windup = target.aiState === 'windup';
  const charging = target.aiState === 'lunge';
  const flash = (windup && target.aiTimer < 0.15 + travel) || (charging && target.aiTimer > 0.4);
  const opportunity = target.aiState === 'recover' || target.staggerTimer > 0 || target.heat === 1;
  const charge = p.momentum >= 0.65;
  const shielded = target.guardTimer > 0 || target.aiState === 'special';
  const dodge = state.shockwaves.some(
    (sw) => !sw.friendly && !sw.hitIds.includes(p.id) && Math.abs(distance(sw.x, sw.z) - sw.radius) < 1.35
  );
  if (
    canDash &&
    ((flash && dist < 6.4) ||
      dodge ||
      (dist < 4.9 && !windup && !charging && !shielded && (charge || opportunity || target.armor > 0)))
  ) {
    const lead = charging || windup ? 0 : Math.min(0.2, travel);
    return go(dx + target.vx * lead, dz + target.vz * lead, true);
  }
  if (danger || r > state.arena.bowlRadius * 0.83) return go(-p.x, -p.z, false, true);
  if (windup || charging) {
    if (!canDash && p.dashCd > target.aiTimer) return go(-dz, dx, false, true);
    const offset = (dist - 4.2) / dist;
    return go(dx * offset - p.vx * 0.2, dz * offset - p.vz * 0.2, false, true);
  }
  if (shielded || (!charge && !opportunity && !target.armor)) {
    // Follow a clockwise arc around the bowl, correcting for radial drift.
    const radial = (5.1 - r) * 0.5 - outward * 0.16;
    return go((p.z + p.x * radial) / r, (p.z * radial - p.x) / r, false, p.precession < 0.5);
  }
  if (p.rpm < p.maxRpm * 0.7 && p.whipCd <= 0 && !shielded && dist < 6) input.whip = true;
  return go(dx - p.vx * 0.18, dz - p.vz * 0.18, false, true);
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

export type Policy = 'idle' | 'perfect-idle' | 'mash' | 'assist' | 'rush' | 'keyboard' | 'expert';

// Fixed policies make balance regressions reproducible. Keyboard uses only
// eight directions and updates five times a second. The expert gets analog
// input every tick. None of the policies changes the running simulation.
function controller(policy: Policy) {
  let held: InputState | undefined;
  return (s: GasingState, frame: number): InputState => {
    const mash = policy === 'mash' || policy === 'assist';
    if (policy === 'idle' || (policy === 'perfect-idle' && s.phase === 'duel')) return computeBotInput(s, true);
    if (mash) return { ...computeBotInput(s, true), dash: frame % 12 === 0 };
    if (policy === 'rush' && s.phase === 'duel') {
      const target = s.rivals.find((t) => t.alive && !t.ringOut && !t.spinOut && !t.isDecoy) ?? s.rivals[0];
      return {
        ...computeBotInput(s, true),
        steerX: Math.sign(target.x - s.player.x),
        steerZ: Math.sign(target.z - s.player.z),
        dash: frame % 12 === 0,
        whip: frame % 12 === 1,
      };
    }
    if (policy === 'keyboard' && s.phase === 'duel') {
      if (held && frame % 12 !== 0) return { ...held, dash: false, whip: false };
      const action = computeBotInput(s);
      held = { ...action, steerX: Math.round(action.steerX), steerZ: Math.round(action.steerZ) };
      return held;
    }
    return computeBotInput(s);
  };
}

export function runBotArena(
  state: GasingState,
  arenaIndex: number,
  options?: { seed?: number; idle?: boolean; policy?: Policy; maxSeconds?: number }
): { won: boolean; elapsed: number; clashes: number; counters: number; koMethod: string } {
  startArenaMatch(state, arenaIndex, {
    mode: 'campaign',
    seed: options?.seed ?? 1600 + arenaIndex * 31,
    skipIntro: false,
  });
  beginLaunchFromIntro(state);
  const policy = options?.policy ?? (options?.idle ? 'idle' : 'expert');
  const input = controller(policy);
  const savedAim = state.dashAim;
  state.dashAim = policy === 'assist' ? 'nearby' : 'off';
  const maxSteps = Math.round((options?.maxSeconds ?? 200) / FIXED_DT);
  for (let i = 0; i < maxSteps; i++) {
    if (state.phase === 'victory' || state.phase === 'defeat') break;
    stepGame(state, input(state, i), FIXED_DT);
  }
  state.dashAim = savedAim;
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
