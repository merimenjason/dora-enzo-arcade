// Pure deterministic simulation engine for Crown of the Gasing (Game 160).
// Zero DOM / Three.js / window references — safe for Node tests, balance bots and browser runtime.

import {
  ARENAS,
  ArenaSpec,
  BLESSINGS,
  BlessingSpec,
  CORES,
  CROWNS,
  CoreId,
  CrownId,
  DailyModifier,
  Loadout,
  TIPS,
  TipId,
  arenaByIndex,
  coreById,
  crownById,
  dailyChallengeForDate,
  tipById,
} from './gasing-data.js';

export const SAVE_KEY = 'crown-of-the-gasing-v1';
export const FIXED_DT = 1 / 60;

export type GameMode = 'campaign' | 'endless' | 'daily' | 'versus';
export type GamePhase =
  | 'title'
  | 'map'
  | 'forge'
  | 'codex'
  | 'versus-setup'
  | 'intro'
  | 'launch'
  | 'duel'
  | 'blessing'
  | 'victory'
  | 'defeat';

export interface InputState {
  steerX: number; // -1..1
  steerZ: number; // -1..1
  dash: boolean; // edge or hold
  whip: boolean; // edge or hold
  launchHold: boolean;
  launchRelease: boolean;
  aimAngle?: number | null;
  // Optional Player 2 controls for Local 2P Versus (Enzo riding P2 top!)
  p2SteerX?: number;
  p2SteerZ?: number;
  p2Dash?: boolean;
  p2Whip?: boolean;
}

export interface TopEntity {
  id: string;
  name: string;
  isPlayer: boolean;
  isDecoy: boolean;
  twinIndex: number; // 0 for normal/twin A, 1 for twin B
  crown: CrownId;
  core: CoreId;
  tip: TipId;
  color: number;
  trimColor: number;
  accentColor: number;
  scale: number;
  radius: number;
  mass: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rpm: number;
  maxRpm: number;
  spinAngle: number;
  tiltX: number;
  tiltZ: number;
  wobble: number;
  dashCd: number;
  dashTimer: number;
  whipCd: number;
  whipBoostTimer: number;
  blazeTimer: number;
  staggerTimer: number;
  invulnTimer: number;
  clashCount: number;
  ringOut: boolean;
  spinOut: boolean;
  alive: boolean;
  // Boss AI fields
  aiState: 'orbit' | 'chase' | 'windup' | 'lunge' | 'special' | 'recover';
  aiTimer: number;
  aiPhase: 1 | 2;
  aiTargetX: number;
  aiTargetZ: number;
  specialCd: number;
  telegraphKind: 'none' | 'lunge' | 'magnet' | 'ring' | 'scissor' | 'decoy';
  telegraphTimer: number;
  telegraphMax: number;
}

export interface SparkOrb {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rpmValue: number;
  age: number;
  maxAge: number;
  color: number;
}

export interface ShockwaveRing {
  id: number;
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  speed: number;
  intensity: number;
  friendly: boolean; // if false, damages/pushes player unless dashing
  color: number;
  hitIds: string[];
}

export interface CoasterPad {
  x: number;
  z: number;
  radius: number;
  cd: number;
}

export interface PuddleZone {
  x: number;
  z: number;
  radius: number;
}

export interface KilnVent {
  x: number;
  z: number;
  radius: number;
  active: boolean;
}

export interface StoneBumper {
  x: number;
  z: number;
  radius: number;
  flash: number;
}

export interface GameEvent {
  type:
    | 'launch'
    | 'clash'
    | 'counter'
    | 'whip'
    | 'ringout'
    | 'spinout'
    | 'phase2'
    | 'coaster'
    | 'blaze'
    | 'spark'
    | 'bumper'
    | 'gongwave'
    | 'decoy_break'
    | 'victory'
    | 'defeat'
    | 'wave_clear';
  x: number;
  y: number;
  z: number;
  intensity: number;
  label?: string;
  perfect?: boolean;
  isPlayer?: boolean;
}

export interface SaveData {
  version: 1;
  shards: number;
  unlockedArenas: number; // 1..7
  arenaStars: number[]; // length 7, each 0..3
  ownedCrowns: CrownId[];
  ownedCores: CoreId[];
  ownedTips: TipId[];
  loadout: Loadout;
  bestEndlessWave: number;
  bestEndlessScore: number;
  dailyBestScores: Record<string, number>;
  totalClashes: number;
  totalRingOuts: number;
  totalCounters: number;
  bestCombo: number;
  perfectLaunches: number;
  totalWins: number;
  muted: boolean;
}

export interface EndlessRunState {
  wave: number;
  score: number;
  blessings: string[];
  choices: BlessingSpec[];
  knockbackMult: number;
  massMult: number;
  whipCdMult: number;
  whipBonus: number;
  stealMult: number;
  counterBonus: number;
  decayMult: number;
  maxRpmBonus: number;
}

export interface MatchSummary {
  won: boolean;
  koMethod: 'ringout' | 'spinout' | 'timeout';
  elapsed: number;
  starsEarned: number;
  shardsEarned: number;
  clashes: number;
  counters: number;
  perfectLaunch: boolean;
  whipSavesUsed: number;
  finalRpm: number;
  score: number;
  newUnlockText: string | null;
}

export interface GasingState {
  seed: number;
  rngState: number;
  mode: GameMode;
  phase: GamePhase;
  paused: boolean;
  arenaIndex: number;
  arena: ArenaSpec;
  dailyDateKey: string | null;
  dailyModifier: DailyModifier | null;
  activeLoadout: Loadout;
  // Launch mini-game state
  launchAimAngle: number;
  launchCharge: number; // 0..1
  launchChargeDir: 1 | -1;
  launchCharging: boolean;
  launchSweetMin: number;
  launchSweetMax: number;
  perfectLaunch: boolean;
  // Entities & world hazards
  player: TopEntity;
  rivals: TopEntity[];
  sparks: SparkOrb[];
  shockwaves: ShockwaveRing[];
  coasters: CoasterPad[];
  puddles: PuddleZone[];
  kilnVents: KilnVent[];
  bumpers: StoneBumper[];
  astrolabeAngle: number;
  kilnCycleTimer: number;
  kilnActiveIndex: number;
  magnetActive: boolean;
  magnetTimer: number;
  twinTetherActive: boolean;
  // Enzo rim companion state
  enzoAngle: number;
  whipVisualTimer: number;
  whipVisualMode: 'boost' | 'save';
  enzoLine: string;
  enzoLineTimer: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  // Feel & timing
  elapsed: number;
  hitStop: number;
  slowMoTimer: number;
  cameraShake: number;
  nextId: number;
  // Match stats
  matchClashes: number;
  matchCounters: number;
  matchWhipSaves: number;
  matchScore: number;
  comboStreak: number;
  comboTimer: number;
  bestMatchCombo: number;
  versusP1Wins: number;
  versusP2Wins: number;
  versusRound: number;
  versusLastWinner: 'p1' | 'p2' | null;
  koMethod: 'ringout' | 'spinout' | 'timeout';
  summary: MatchSummary | null;
  // Endless & Save
  endless: EndlessRunState;
  save: SaveData;
  events: GameEvent[];
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    shards: 0,
    unlockedArenas: 1,
    arenaStars: [0, 0, 0, 0, 0, 0, 0],
    ownedCrowns: ['teak'],
    ownedCores: ['rosin'],
    ownedTips: ['peg'],
    loadout: { crown: 'teak', core: 'rosin', tip: 'peg' },
    bestEndlessWave: 0,
    bestEndlessScore: 0,
    dailyBestScores: {},
    totalClashes: 0,
    totalRingOuts: 0,
    totalCounters: 0,
    bestCombo: 0,
    perfectLaunches: 0,
    totalWins: 0,
    muted: false,
  };
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const crownIds = new Set(CROWNS.map((c) => c.id));
  const coreIds = new Set(CORES.map((c) => c.id));
  const tipIds = new Set(TIPS.map((t) => t.id));

  const shards = typeof o.shards === 'number' && Number.isFinite(o.shards) ? Math.max(0, Math.floor(o.shards)) : 0;
  const unlockedArenas =
    typeof o.unlockedArenas === 'number' && Number.isFinite(o.unlockedArenas)
      ? Math.max(1, Math.min(ARENAS.length, Math.floor(o.unlockedArenas)))
      : 1;

  const arenaStars = base.arenaStars.slice();
  if (Array.isArray(o.arenaStars)) {
    for (let i = 0; i < ARENAS.length; i++) {
      const v = o.arenaStars[i];
      if (typeof v === 'number' && Number.isFinite(v)) {
        arenaStars[i] = Math.max(0, Math.min(3, Math.floor(v)));
      }
    }
  }

  const ownedCrowns: CrownId[] = ['teak'];
  if (Array.isArray(o.ownedCrowns)) {
    for (const c of o.ownedCrowns) {
      if (typeof c === 'string' && crownIds.has(c as CrownId) && !ownedCrowns.includes(c as CrownId)) {
        ownedCrowns.push(c as CrownId);
      }
    }
  }
  const ownedCores: CoreId[] = ['rosin'];
  if (Array.isArray(o.ownedCores)) {
    for (const c of o.ownedCores) {
      if (typeof c === 'string' && coreIds.has(c as CoreId) && !ownedCores.includes(c as CoreId)) {
        ownedCores.push(c as CoreId);
      }
    }
  }
  const ownedTips: TipId[] = ['peg'];
  if (Array.isArray(o.ownedTips)) {
    for (const t of o.ownedTips) {
      if (typeof t === 'string' && tipIds.has(t as TipId) && !ownedTips.includes(t as TipId)) {
        ownedTips.push(t as TipId);
      }
    }
  }

  const rawLoadout = o.loadout && typeof o.loadout === 'object' ? (o.loadout as Record<string, unknown>) : {};
  const crown =
    typeof rawLoadout.crown === 'string' && ownedCrowns.includes(rawLoadout.crown as CrownId)
      ? (rawLoadout.crown as CrownId)
      : 'teak';
  const core =
    typeof rawLoadout.core === 'string' && ownedCores.includes(rawLoadout.core as CoreId)
      ? (rawLoadout.core as CoreId)
      : 'rosin';
  const tip =
    typeof rawLoadout.tip === 'string' && ownedTips.includes(rawLoadout.tip as TipId)
      ? (rawLoadout.tip as TipId)
      : 'peg';

  const dailyBestScores: Record<string, number> = {};
  if (o.dailyBestScores && typeof o.dailyBestScores === 'object') {
    for (const [k, v] of Object.entries(o.dailyBestScores as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        dailyBestScores[k] = Math.floor(v);
      }
    }
  }

  return {
    version: 1,
    shards,
    unlockedArenas,
    arenaStars,
    ownedCrowns,
    ownedCores,
    ownedTips,
    loadout: { crown, core, tip },
    bestEndlessWave:
      typeof o.bestEndlessWave === 'number' && Number.isFinite(o.bestEndlessWave)
        ? Math.max(0, Math.floor(o.bestEndlessWave))
        : 0,
    bestEndlessScore:
      typeof o.bestEndlessScore === 'number' && Number.isFinite(o.bestEndlessScore)
        ? Math.max(0, Math.floor(o.bestEndlessScore))
        : 0,
    dailyBestScores,
    totalClashes:
      typeof o.totalClashes === 'number' && Number.isFinite(o.totalClashes)
        ? Math.max(0, Math.floor(o.totalClashes))
        : 0,
    totalRingOuts:
      typeof o.totalRingOuts === 'number' && Number.isFinite(o.totalRingOuts)
        ? Math.max(0, Math.floor(o.totalRingOuts))
        : 0,
    totalCounters:
      typeof o.totalCounters === 'number' && Number.isFinite(o.totalCounters)
        ? Math.max(0, Math.floor(o.totalCounters))
        : 0,
    bestCombo:
      typeof o.bestCombo === 'number' && Number.isFinite(o.bestCombo)
        ? Math.max(0, Math.floor(o.bestCombo))
        : 0,
    perfectLaunches:
      typeof o.perfectLaunches === 'number' && Number.isFinite(o.perfectLaunches)
        ? Math.max(0, Math.floor(o.perfectLaunches))
        : 0,
    totalWins:
      typeof o.totalWins === 'number' && Number.isFinite(o.totalWins)
        ? Math.max(0, Math.floor(o.totalWins))
        : 0,
    muted: Boolean(o.muted),
  };
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

export function parseSave(rawText: string | null): SaveData {
  if (!rawText) return defaultSave();
  try {
    return sanitizeSave(JSON.parse(rawText));
  } catch {
    return defaultSave();
  }
}

export function nextRand(state: GasingState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function bowlHeightAt(arena: ArenaSpec, x: number, z: number): number {
  const r = Math.hypot(x, z);
  const ratio = Math.min(1.15, r / arena.bowlRadius);
  return arena.bowlDepth * ratio * ratio;
}

export function isInRimGap(arena: ArenaSpec, angle: number): boolean {
  const norm = Math.atan2(Math.sin(angle), Math.cos(angle));
  for (const gap of arena.rimGaps) {
    let diff = norm - gap.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= gap.halfWidth) return true;
  }
  return false;
}

export function computeLoadoutStats(loadout: Loadout) {
  const crown = crownById(loadout.crown);
  const core = coreById(loadout.core);
  const tip = tipById(loadout.tip);
  return {
    crown,
    core,
    tip,
    maxRpm: 1850 + crown.maxRpmBonus,
    mass: crown.mass,
    knockback: crown.knockback,
    clashSteal: crown.clashSteal,
    steer: crown.steerBonus,
    stability: crown.stabilityBonus,
    dashCd: 0.85 * core.dashCdMult,
    whipCd: 3.2 * core.whipCdMult,
    downhillGain: core.downhillGainMult * tip.slopeAccelMult,
    rpmDecayMult: tip.rpmDecayMult,
    rimGrip: tip.rimGripBonus,
    bounceRpmGain: tip.bounceRpmGain,
    sweetSpotHalf: 0.1 + tip.sweetSpotBonus,
  };
}

function defaultEndlessState(): EndlessRunState {
  return {
    wave: 1,
    score: 0,
    blessings: [],
    choices: [],
    knockbackMult: 1,
    massMult: 1,
    whipCdMult: 1,
    whipBonus: 0,
    stealMult: 1,
    counterBonus: 0,
    decayMult: 1,
    maxRpmBonus: 0,
  };
}

function createPlayerTop(loadout: Loadout, arena: ArenaSpec, endless: EndlessRunState, mode: GameMode): TopEntity {
  const stats = computeLoadoutStats(loadout);
  const maxRpm = stats.maxRpm + (mode === 'endless' ? endless.maxRpmBonus : 0);
  const x = -arena.bowlRadius * 0.56;
  const z = 0.6;
  return {
    id: 'dora',
    name: 'Dora’s Gasing',
    isPlayer: true,
    isDecoy: false,
    twinIndex: 0,
    crown: loadout.crown,
    core: loadout.core,
    tip: loadout.tip,
    color: stats.crown.primaryColor,
    trimColor: stats.crown.trimColor,
    accentColor: stats.crown.accentColor,
    scale: 1.0,
    radius: 0.88,
    mass: stats.mass * (mode === 'endless' ? endless.massMult : 1),
    x,
    y: bowlHeightAt(arena, x, z),
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    rpm: maxRpm * 0.88,
    maxRpm,
    spinAngle: 0,
    tiltX: 0,
    tiltZ: 0,
    wobble: 0,
    dashCd: 0,
    dashTimer: 0,
    whipCd: 0,
    whipBoostTimer: 0,
    blazeTimer: 0,
    staggerTimer: 0,
    invulnTimer: 0,
    clashCount: 0,
    ringOut: false,
    spinOut: false,
    alive: true,
    aiState: 'orbit',
    aiTimer: 0,
    aiPhase: 1,
    aiTargetX: 0,
    aiTargetZ: 0,
    specialCd: 0,
    telegraphKind: 'none',
    telegraphTimer: 0,
    telegraphMax: 1,
  };
}

function createRivalsForArena(
  arena: ArenaSpec,
  mode: GameMode,
  wave: number,
  nextIdFn: () => number
): TopEntity[] {
  const waveScale = mode === 'endless' ? 1 + (wave - 1) * 0.14 : 1;
  const makeBoss = (twinIndex: number, x: number, z: number, colorOverride?: number, trimOverride?: number): TopEntity => {
    const maxRpm = Math.round(arena.bossMaxRpm * waveScale * (arena.bossPattern === 'twins' ? 1 : 1));
    return {
      id: `boss-${nextIdFn()}`,
      name:
        arena.bossPattern === 'twins'
          ? twinIndex === 0
            ? 'Mei’s Jade Top'
            : 'Kai’s Coral Top'
          : arena.bossTopName,
      isPlayer: false,
      isDecoy: false,
      twinIndex,
      crown: arena.bossCrown,
      core: arena.bossCore,
      tip: arena.bossTip,
      color: colorOverride ?? arena.bossColor,
      trimColor: trimOverride ?? arena.bossTrim,
      accentColor: arena.bossAccent,
      scale: arena.bossScale * (mode === 'endless' ? Math.min(1.25, 1 + (wave - 1) * 0.03) : 1),
      radius: 0.9 * arena.bossScale,
      mass: arena.bossMass * (mode === 'endless' ? 1 + (wave - 1) * 0.05 : 1),
      x,
      y: bowlHeightAt(arena, x, z),
      z,
      vx: twinIndex === 0 ? -1.8 : 1.2,
      vy: 0,
      vz: twinIndex === 0 ? 2.4 : -2.6,
      rpm: maxRpm,
      maxRpm,
      spinAngle: 0,
      tiltX: 0,
      tiltZ: 0,
      wobble: 0,
      dashCd: 0.8,
      dashTimer: 0,
      whipCd: 0,
      whipBoostTimer: 0,
      blazeTimer: 0,
      staggerTimer: 0,
      invulnTimer: 0,
      clashCount: 0,
      ringOut: false,
      spinOut: false,
      alive: true,
      aiState: 'orbit',
      aiTimer: 1.1 + twinIndex * 0.65,
      aiPhase: 1,
      aiTargetX: 0,
      aiTargetZ: 0,
      specialCd: 4.5 + twinIndex * 1.4,
      telegraphKind: 'none',
      telegraphTimer: 0,
      telegraphMax: 1,
    };
  };

  if (arena.bossPattern === 'twins') {
    return [
      makeBoss(0, arena.bowlRadius * 0.44, -2.5, 0x1c8c64, 0x9cf7cc),
      makeBoss(1, arena.bowlRadius * 0.44, 2.5, 0xd94c42, 0xffd07a),
    ];
  }
  return [makeBoss(0, arena.bowlRadius * 0.48, -0.5)];
}

function buildArenaHazards(arena: ArenaSpec) {
  const coasters: CoasterPad[] = [];
  const puddles: PuddleZone[] = [];
  const kilnVents: KilnVent[] = [];
  const bumpers: StoneBumper[] = [];

  if (arena.hazard === 'coasters') {
    coasters.push({ x: -3.5, z: -2.2, radius: 1.55, cd: 0 });
    coasters.push({ x: 3.5, z: 2.2, radius: 1.55, cd: 0 });
  } else if (arena.hazard === 'monsoon') {
    puddles.push({ x: -3.2, z: -2.6, radius: 1.85 });
    puddles.push({ x: 3.4, z: 2.1, radius: 1.95 });
    puddles.push({ x: 0.4, z: -3.8, radius: 1.65 });
  } else if (arena.hazard === 'kiln') {
    const r = 4.4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      kilnVents.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, radius: 1.45, active: i === 0 });
    }
  } else if (arena.hazard === 'voiddeck') {
    const r = 5.4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      bumpers.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, radius: 0.92, flash: 0 });
    }
  }
  return { coasters, puddles, kilnVents, bumpers };
}

export function createGameState(seed = 160160, initialSave?: SaveData): GasingState {
  const save = initialSave ? sanitizeSave(initialSave) : defaultSave();
  const arena = arenaByIndex(0);
  const endless = defaultEndlessState();
  let idSeq = 1;
  const nextIdFn = () => idSeq++;
  const player = createPlayerTop(save.loadout, arena, endless, 'campaign');
  const rivals = createRivalsForArena(arena, 'campaign', 1, nextIdFn);
  const hazards = buildArenaHazards(arena);
  const stats = computeLoadoutStats(save.loadout);

  return {
    seed,
    rngState: seed >>> 0,
    mode: 'campaign',
    phase: 'title',
    paused: false,
    arenaIndex: 0,
    arena,
    dailyDateKey: null,
    dailyModifier: null,
    activeLoadout: { ...save.loadout },
    launchAimAngle: -0.08,
    launchCharge: 0.15,
    launchChargeDir: 1,
    launchCharging: false,
    launchSweetMin: 0.78 - stats.sweetSpotHalf,
    launchSweetMax: 0.78 + stats.sweetSpotHalf,
    perfectLaunch: false,
    player,
    rivals,
    sparks: [],
    shockwaves: [],
    ...hazards,
    astrolabeAngle: 0,
    kilnCycleTimer: 0,
    kilnActiveIndex: 0,
    magnetActive: false,
    magnetTimer: 0,
    twinTetherActive: false,
    enzoAngle: Math.PI * 0.88,
    whipVisualTimer: 0,
    whipVisualMode: 'boost',
    enzoLine: arena.introEnzoLine,
    enzoLineTimer: 4,
    bannerText: '',
    bannerSubtext: '',
    bannerTimer: 0,
    elapsed: 0,
    hitStop: 0,
    slowMoTimer: 0,
    cameraShake: 0,
    nextId: idSeq,
    matchClashes: 0,
    matchCounters: 0,
    matchWhipSaves: 0,
    matchScore: 0,
    comboStreak: 0,
    comboTimer: 0,
    bestMatchCombo: 0,
    versusP1Wins: 0,
    versusP2Wins: 0,
    versusRound: 1,
    versusLastWinner: null,
    koMethod: 'spinout',
    summary: null,
    endless,
    save,
    events: [],
  };
}

export function startVersusMatch(
  state: GasingState,
  arenaIndex: number,
  options?: { seed?: number; p2Loadout?: Loadout; resetSeries?: boolean }
): void {
  if (options?.resetSeries !== false) {
    state.versusP1Wins = 0;
    state.versusP2Wins = 0;
    state.versusRound = 1;
    state.versusLastWinner = null;
  }
  startArenaMatch(state, arenaIndex, {
    mode: 'versus',
    seed: options?.seed ?? ((state.seed + 31337 + state.versusRound * 17) >>> 0),
    skipIntro: true,
  });
  const p2Load: Loadout = options?.p2Loadout ?? {
    crown: state.arena.bossCrown,
    core: state.arena.bossCore,
    tip: state.arena.bossTip,
  };
  const p2Stats = computeLoadoutStats(p2Load);
  const p2X = state.arena.bowlRadius * 0.56;
  const p2Z = -0.6;
  state.rivals = [
    {
      id: 'enzo-p2',
      name: 'Enzo’s Gasing (P2)',
      isPlayer: false,
      isDecoy: false,
      twinIndex: 0,
      crown: p2Load.crown,
      core: p2Load.core,
      tip: p2Load.tip,
      color: p2Stats.crown.primaryColor,
      trimColor: p2Stats.crown.trimColor,
      accentColor: p2Stats.crown.accentColor,
      scale: 1.0,
      radius: 0.88,
      mass: p2Stats.mass,
      x: p2X,
      y: bowlHeightAt(state.arena, p2X, p2Z),
      z: p2Z,
      vx: -7.5,
      vy: 0,
      vz: 1.2,
      rpm: p2Stats.maxRpm * 0.92,
      maxRpm: p2Stats.maxRpm,
      spinAngle: 0,
      tiltX: 0,
      tiltZ: 0,
      wobble: 0,
      dashCd: 0,
      dashTimer: 0,
      whipCd: 0,
      whipBoostTimer: 0,
      blazeTimer: 0,
      staggerTimer: 0,
      invulnTimer: 0,
      clashCount: 0,
      ringOut: false,
      spinOut: false,
      alive: true,
      aiState: 'orbit',
      aiTimer: 0,
      aiPhase: 1,
      aiTargetX: 0,
      aiTargetZ: 0,
      specialCd: 999,
      telegraphKind: 'none',
      telegraphTimer: 0,
      telegraphMax: 1,
    },
  ];
  // Start Versus directly in live duel after brief launch burst so both P1 and P2 move right away!
  state.player.vx = 7.5;
  state.player.vz = -1.2;
  state.player.rpm = state.player.maxRpm * 0.92;
  state.phase = 'duel';
  state.bannerText = `ROUND ${state.versusRound} · DORA vs ENZO!`;
  state.bannerSubtext = `First to 2 · P1 WASD+Space · P2 Arrows+Enter`;
  state.bannerTimer = 2.2;
  state.enzoLine = 'No holding back, Dora! My turn to ride the saddle!';
  state.enzoLineTimer = 3.0;
}

export function startArenaMatch(
  state: GasingState,
  arenaIndex: number,
  options?: { mode?: GameMode; seed?: number; dateKey?: string; skipIntro?: boolean; carryRpm?: number }
): void {
  const mode = options?.mode ?? 'campaign';
  state.mode = mode;
  state.paused = false;
  state.summary = null;
  state.events = [];

  let resolvedArenaIndex = Math.max(0, Math.min(ARENAS.length - 1, arenaIndex));
  let loadout: Loadout = { ...state.save.loadout };
  state.dailyDateKey = null;
  state.dailyModifier = null;

  if (mode === 'daily') {
    const dateKey = options?.dateKey ?? '2027-01-01';
    const daily = dailyChallengeForDate(dateKey);
    state.dailyDateKey = daily.dateKey;
    state.dailyModifier = daily.modifier;
    resolvedArenaIndex = daily.arenaIndex;
    loadout = { ...daily.loadout };
    state.seed = options?.seed ?? daily.seed;
    state.rngState = state.seed >>> 0;
  } else if (options?.seed !== undefined) {
    state.seed = options.seed;
    state.rngState = state.seed >>> 0;
  } else {
    state.seed = (state.seed + 1013 + resolvedArenaIndex * 97) >>> 0;
    state.rngState = state.seed >>> 0;
  }

  state.arenaIndex = resolvedArenaIndex;
  state.arena = arenaByIndex(resolvedArenaIndex);
  state.activeLoadout = loadout;

  const stats = computeLoadoutStats(loadout);
  state.launchAimAngle = -0.06;
  state.launchCharge = 0.12;
  state.launchChargeDir = 1;
  state.launchCharging = false;
  state.launchSweetMin = Math.max(0.55, 0.78 - stats.sweetSpotHalf);
  state.launchSweetMax = Math.min(0.96, 0.78 + stats.sweetSpotHalf);
  state.perfectLaunch = false;

  const wave = mode === 'endless' ? state.endless.wave : 1;
  state.player = createPlayerTop(loadout, state.arena, state.endless, mode);
  if (options?.carryRpm !== undefined) {
    state.player.rpm = Math.min(state.player.maxRpm, Math.max(950, options.carryRpm));
  }
  state.rivals = createRivalsForArena(state.arena, mode, wave, () => state.nextId++);
  state.sparks = [];
  state.shockwaves = [];
  const hazards = buildArenaHazards(state.arena);
  state.coasters = hazards.coasters;
  state.puddles = hazards.puddles;
  state.kilnVents = hazards.kilnVents;
  state.bumpers = hazards.bumpers;
  state.astrolabeAngle = 0;
  state.kilnCycleTimer = 0;
  state.kilnActiveIndex = 0;
  state.magnetActive = false;
  state.magnetTimer = 0;
  state.twinTetherActive = false;
  state.enzoAngle = Math.atan2(state.player.z, state.player.x);
  state.whipVisualTimer = 0;
  state.enzoLine = state.arena.introEnzoLine;
  state.enzoLineTimer = 4.5;
  state.bannerText = state.arena.name;
  state.bannerSubtext =
    mode === 'endless'
      ? `Endless Wave ${wave} · vs ${state.arena.bossName}`
      : mode === 'daily' && state.dailyModifier
        ? `Daily Gong · ${state.dailyModifier.name}`
        : `vs ${state.arena.bossName} · ${state.arena.bossTopName}`;
  state.bannerTimer = 2.6;
  state.elapsed = 0;
  state.hitStop = 0;
  state.slowMoTimer = 0;
  state.cameraShake = 0;
  state.matchClashes = 0;
  state.matchCounters = 0;
  state.matchWhipSaves = 0;
  state.matchScore = 0;
  state.comboStreak = 0;
  state.comboTimer = 0;
  state.bestMatchCombo = 0;
  state.koMethod = 'spinout';

  state.phase = options?.skipIntro ? 'launch' : 'intro';
}

export function startEndlessRun(state: GasingState, seed?: number): void {
  state.endless = defaultEndlessState();
  const s = seed ?? ((state.seed + 7717) >>> 0);
  startArenaMatch(state, s % ARENAS.length, { mode: 'endless', seed: s, skipIntro: true });
}

export function applyBlessingAndAdvanceWave(state: GasingState, blessingId: string): void {
  if (state.mode !== 'endless') return;
  const e = state.endless;
  e.blessings.push(blessingId);
  let carryRpm = state.player.rpm + 300;
  if (blessingId === 'rosin-surge') {
    e.maxRpmBonus += 140;
    carryRpm += 520;
  } else if (blessingId === 'heavy-rim') {
    e.knockbackMult *= 1.22;
    e.massMult *= 1.15;
  } else if (blessingId === 'silk-snap') {
    e.whipCdMult *= 0.75;
    e.whipBonus += 90;
  } else if (blessingId === 'spark-siphon') {
    e.stealMult *= 1.35;
  } else if (blessingId === 'gong-chord') {
    e.counterBonus += 220;
  } else if (blessingId === 'teak-polish') {
    e.decayMult *= 0.78;
  }
  e.wave += 1;
  e.choices = [];
  const nextArena = (state.arenaIndex + 1 + Math.floor(nextRand(state) * 2)) % ARENAS.length;
  startArenaMatch(state, nextArena, {
    mode: 'endless',
    seed: (state.seed + e.wave * 313) >>> 0,
    skipIntro: true,
    carryRpm,
  });
}

export function beginLaunchFromIntro(state: GasingState): void {
  if (state.phase === 'intro') {
    state.phase = 'launch';
    state.enzoLine = 'Hold SPACE or click to wind the silk cord—release in the gold arc!';
    state.enzoLineTimer = 4.0;
  }
}

export function buyOrEquipPart(
  state: GasingState,
  slot: 'crown' | 'core' | 'tip',
  id: string
): { ok: boolean; reason?: string } {
  const save = state.save;
  if (slot === 'crown') {
    const spec = CROWNS.find((c) => c.id === id);
    if (!spec) return { ok: false, reason: 'Unknown crown' };
    if (save.ownedCrowns.includes(spec.id)) {
      save.loadout.crown = spec.id;
      state.activeLoadout.crown = spec.id;
      return { ok: true };
    }
    if (save.unlockedArenas <= spec.unlockArena && spec.unlockArena > 0 && save.arenaStars[spec.unlockArena - 1] === 0) {
      return { ok: false, reason: `Clear Arena ${spec.unlockArena} to unlock blueprint` };
    }
    if (save.shards < spec.cost) return { ok: false, reason: `Need ${spec.cost} Brass Shards` };
    save.shards -= spec.cost;
    save.ownedCrowns.push(spec.id);
    save.loadout.crown = spec.id;
    state.activeLoadout.crown = spec.id;
    return { ok: true };
  }
  if (slot === 'core') {
    const spec = CORES.find((c) => c.id === id);
    if (!spec) return { ok: false, reason: 'Unknown core' };
    if (save.ownedCores.includes(spec.id)) {
      save.loadout.core = spec.id;
      state.activeLoadout.core = spec.id;
      return { ok: true };
    }
    if (save.unlockedArenas <= spec.unlockArena && spec.unlockArena > 0 && save.arenaStars[spec.unlockArena - 1] === 0) {
      return { ok: false, reason: `Clear Arena ${spec.unlockArena} to unlock blueprint` };
    }
    if (save.shards < spec.cost) return { ok: false, reason: `Need ${spec.cost} Brass Shards` };
    save.shards -= spec.cost;
    save.ownedCores.push(spec.id);
    save.loadout.core = spec.id;
    state.activeLoadout.core = spec.id;
    return { ok: true };
  }
  const spec = TIPS.find((t) => t.id === id);
  if (!spec) return { ok: false, reason: 'Unknown tip' };
  if (save.ownedTips.includes(spec.id)) {
    save.loadout.tip = spec.id;
    state.activeLoadout.tip = spec.id;
    return { ok: true };
  }
  if (save.unlockedArenas <= spec.unlockArena && spec.unlockArena > 0 && save.arenaStars[spec.unlockArena - 1] === 0) {
    return { ok: false, reason: `Clear Arena ${spec.unlockArena} to unlock blueprint` };
  }
  if (save.shards < spec.cost) return { ok: false, reason: `Need ${spec.cost} Brass Shards` };
  save.shards -= spec.cost;
  save.ownedTips.push(spec.id);
  save.loadout.tip = spec.id;
  state.activeLoadout.tip = spec.id;
  return { ok: true };
}

export function isBlueprintUnlocked(save: SaveData, unlockArena: number): boolean {
  if (unlockArena <= 0) return true;
  return save.arenaStars[unlockArena - 1] > 0 || save.unlockedArenas > unlockArena;
}

function pushEvent(state: GasingState, ev: GameEvent) {
  state.events.push(ev);
}

function spawnSparks(state: GasingState, x: number, z: number, count: number, color: number) {
  for (let i = 0; i < count; i++) {
    if (state.sparks.length >= 20) state.sparks.shift();
    const angle = nextRand(state) * Math.PI * 2;
    const spd = 2.6 + nextRand(state) * 4.4;
    state.sparks.push({
      id: state.nextId++,
      x,
      z,
      vx: Math.cos(angle) * spd,
      vz: Math.sin(angle) * spd,
      rpmValue: 48,
      age: 0,
      maxAge: 6.5,
      color,
    });
  }
}

function spawnShockwave(
  state: GasingState,
  x: number,
  z: number,
  maxRadius: number,
  speed: number,
  intensity: number,
  friendly: boolean,
  color: number
) {
  state.shockwaves.push({
    id: state.nextId++,
    x,
    z,
    radius: 0.6,
    maxRadius,
    speed,
    intensity,
    friendly,
    color,
    hitIds: [],
  });
}

function executeLaunch(state: GasingState): void {
  const stats = computeLoadoutStats(state.activeLoadout);
  const c = state.launchCharge;
  const perfect = c >= state.launchSweetMin && c <= state.launchSweetMax;
  state.perfectLaunch = perfect;
  const power = 0.62 + 0.38 * Math.sin(Math.min(1, c) * Math.PI * 0.65);
  const launchSpeed = (perfect ? 12.2 : 8.4 + power * 3.1);
  const startRpmRatio = perfect ? 1.0 : 0.78 + power * 0.16;

  const p = state.player;
  p.vx = Math.cos(state.launchAimAngle) * launchSpeed;
  p.vz = Math.sin(state.launchAimAngle) * launchSpeed;
  p.rpm = Math.min(p.maxRpm, Math.max(p.rpm * 0.9, p.maxRpm * startRpmRatio));
  if (perfect) {
    p.whipBoostTimer = 1.6;
    state.matchScore += 350;
    state.save.perfectLaunches += 1;
  }

  state.whipVisualTimer = 0.45;
  state.whipVisualMode = 'boost';
  state.phase = 'duel';
  state.cameraShake = Math.max(state.cameraShake, perfect ? 0.55 : 0.28);
  state.enzoLine = perfect
    ? 'PERFECT WHIP!! Listen to that brass sing, Dora!'
    : 'Clean release! Carve downhill for spin and dash on clashes!';
  state.enzoLineTimer = 3.2;
  if (perfect) {
    state.bannerText = 'PERFECT WHIP!';
    state.bannerSubtext = '+100% Spin Surge';
    state.bannerTimer = 1.25;
  }
  pushEvent(state, {
    type: 'launch',
    x: p.x,
    y: p.y,
    z: p.z,
    intensity: perfect ? 1.4 : 0.85,
    perfect,
    isPlayer: true,
    label: perfect ? 'PERFECT WHIP!' : 'LAUNCH!',
  });
  if (perfect || state.arena.hazard === 'gong') {
    spawnShockwave(state, p.x, p.z, 6.2, 11.5, perfect ? 1.1 : 0.6, true, stats.core.glowColor);
  }
}

function triggerPlayerDash(state: GasingState, input: InputState): void {
  const p = state.player;
  if (p.dashCd > 0 || p.staggerTimer > 0 || !p.alive || p.ringOut) return;
  const stats = computeLoadoutStats(state.activeLoadout);

  let dx = input.steerX;
  let dz = input.steerZ;
  const mag = Math.hypot(dx, dz);
  if (mag > 0.12) {
    dx /= mag;
    dz /= mag;
  } else {
    // Smart default: dash toward nearest living rival!
    const target = findNearestLivingRival(state, p.x, p.z);
    if (target) {
      const tx = target.x - p.x;
      const tz = target.z - p.z;
      const dist = Math.hypot(tx, tz) || 1;
      dx = tx / dist;
      dz = tz / dist;
    } else {
      const vmag = Math.hypot(p.vx, p.vz) || 1;
      dx = p.vx / vmag;
      dz = p.vz / vmag;
    }
  }

  const impulse = (11.5 + (p.crown === 'dragon' ? 2.4 : 0)) * stats.steer;
  p.vx = p.vx * 0.35 + dx * impulse;
  p.vz = p.vz * 0.35 + dz * impulse;
  p.rpm = Math.max(120, p.rpm - 48);
  p.dashCd = stats.dashCd;
  p.dashTimer = 0.29;
  state.cameraShake = Math.max(state.cameraShake, 0.2);
}

function triggerRivalVersusDash(state: GasingState, top: TopEntity, sx: number, sz: number): void {
  if (top.dashCd > 0 || top.staggerTimer > 0 || !top.alive || top.ringOut) return;
  const stats = computeLoadoutStats({ crown: top.crown, core: top.core, tip: top.tip });
  let dx = sx;
  let dz = sz;
  const mag = Math.hypot(dx, dz);
  if (mag > 0.12) {
    dx /= mag;
    dz /= mag;
  } else {
    const tx = state.player.x - top.x;
    const tz = state.player.z - top.z;
    const d = Math.hypot(tx, tz) || 1;
    dx = tx / d;
    dz = tz / d;
  }
  const impulse = (11.5 + (top.crown === 'dragon' ? 2.4 : 0)) * stats.steer;
  top.vx = top.vx * 0.35 + dx * impulse;
  top.vz = top.vz * 0.35 + dz * impulse;
  top.rpm = Math.max(120, top.rpm - 48);
  top.dashCd = stats.dashCd;
  top.dashTimer = 0.29;
  state.cameraShake = Math.max(state.cameraShake, 0.2);
}

function triggerRivalVersusWhip(state: GasingState, top: TopEntity): void {
  if (top.whipCd > 0 || !top.alive || top.ringOut) return;
  const stats = computeLoadoutStats({ crown: top.crown, core: top.core, tip: top.tip });
  const r = Math.hypot(top.x, top.z);
  const outwardDot = r > 0.01 ? (top.x * top.vx + top.z * top.vz) / r : 0;
  const isDangerRim = r > state.arena.bowlRadius * 0.72 && (outwardDot > 0.6 || r > state.arena.bowlRadius * 0.85);
  top.rpm = Math.min(top.maxRpm, top.rpm + 225);
  top.staggerTimer = 0;
  top.wobble *= 0.25;
  top.whipCd = stats.whipCd;
  top.whipBoostTimer = 0.75;
  if (isDangerRim) {
    const inv = 1 / (r || 1);
    top.vx = -top.x * inv * 10.2 + top.vx * 0.2;
    top.vz = -top.z * inv * 10.2 + top.vz * 0.2;
  } else {
    const vmag = Math.hypot(top.vx, top.vz) || 1;
    top.vx += (top.vx / vmag) * 6.4;
    top.vz += (top.vz / vmag) * 6.4;
  }
  pushEvent(state, {
    type: 'whip',
    x: top.x,
    y: top.y,
    z: top.z,
    intensity: 1.0,
    label: isDangerRim ? 'P2 WHIP SAVE!' : 'P2 WHIP BOOST!',
    isPlayer: false,
  });
}

function triggerEnzoWhip(state: GasingState): void {
  const p = state.player;
  if (p.whipCd > 0 || !p.alive || p.ringOut) return;
  const stats = computeLoadoutStats(state.activeLoadout);
  const endless = state.mode === 'endless' ? state.endless : null;
  const dailyMod = state.dailyModifier;

  const r = Math.hypot(p.x, p.z);
  const outwardDot = r > 0.01 ? (p.x * p.vx + p.z * p.vz) / r : 0;
  const isDangerRim = r > state.arena.bowlRadius * 0.72 && (outwardDot > 0.6 || r > state.arena.bowlRadius * 0.85);

  const whipBoost = 225 + (endless ? endless.whipBonus : 0) + (dailyMod ? dailyMod.whipBoostBonus : 0);
  p.rpm = Math.min(p.maxRpm, p.rpm + whipBoost);
  p.staggerTimer = 0;
  p.wobble *= 0.25;
  p.whipCd = stats.whipCd * (endless ? endless.whipCdMult : 1);
  p.whipBoostTimer = 0.75;
  state.whipVisualTimer = 0.44;

  if (isDangerRim) {
    // Rim-Save Yank! Pull Dora safely back toward center!
    const inv = 1 / (r || 1);
    p.vx = -p.x * inv * 10.2 + p.vx * 0.2;
    p.vz = -p.z * inv * 10.2 + p.vz * 0.2;
    state.whipVisualMode = 'save';
    state.matchWhipSaves += 1;
    state.enzoLine = 'WHOA—caught your spindle! Pull back into the dish, Dora!';
    state.enzoLineTimer = 2.6;
  } else {
    // Orbital Whip-Slingshot Boost!
    const vmag = Math.hypot(p.vx, p.vz);
    let tx: number;
    let tz: number;
    if (vmag > 1.2) {
      tx = p.vx / vmag;
      tz = p.vz / vmag;
    } else {
      const target = findNearestLivingRival(state, p.x, p.z);
      if (target) {
        const d = Math.hypot(target.x - p.x, target.z - p.z) || 1;
        tx = (target.x - p.x) / d;
        tz = (target.z - p.z) / d;
      } else {
        tx = -p.z / (r || 1);
        tz = p.x / (r || 1);
      }
    }
    p.vx += tx * 6.8;
    p.vz += tz * 6.8;
    state.whipVisualMode = 'boost';
    state.enzoLine = 'SNAP-WHIP BOOST! Tear right through ’em!';
    state.enzoLineTimer = 2.3;
  }

  pushEvent(state, {
    type: 'whip',
    x: p.x,
    y: p.y,
    z: p.z,
    intensity: isDangerRim ? 1.0 : 1.15,
    label: isDangerRim ? 'WHIP SAVE!' : 'SILK WHIP +RPM!',
    isPlayer: true,
  });
}

function findNearestLivingRival(state: GasingState, x: number, z: number): TopEntity | null {
  let best: TopEntity | null = null;
  let bestDist = Infinity;
  for (const r of state.rivals) {
    if (!r.alive || r.ringOut) continue;
    const d = Math.hypot(r.x - x, r.z - z);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

function updateTopPhysics(
  state: GasingState,
  top: TopEntity,
  dt: number,
  steerX: number,
  steerZ: number
): void {
  const arena = state.arena;
  const isPlayer = top.isPlayer;
  const stats = isPlayer ? computeLoadoutStats(state.activeLoadout) : null;
  const core = coreById(top.core);
  const tip = tipById(top.tip);
  const endless = isPlayer && state.mode === 'endless' ? state.endless : null;
  const dailyMod = state.dailyModifier;

  top.dashCd = Math.max(0, top.dashCd - dt);
  top.dashTimer = Math.max(0, top.dashTimer - dt);
  top.whipCd = Math.max(0, top.whipCd - dt);
  top.whipBoostTimer = Math.max(0, top.whipBoostTimer - dt);
  top.blazeTimer = Math.max(0, top.blazeTimer - dt);
  top.staggerTimer = Math.max(0, top.staggerTimer - dt);
  top.invulnTimer = Math.max(0, top.invulnTimer - dt);

  if (!top.alive) return;

  // Ring-out airborne tumble!
  if (top.ringOut) {
    top.vy -= 26 * dt;
    top.x += top.vx * dt;
    top.y += top.vy * dt;
    top.z += top.vz * dt;
    top.spinAngle += (top.rpm / 60) * 0.6 * dt;
    top.tiltX += 4.2 * dt;
    top.tiltZ += 3.1 * dt;
    if (top.y < -8.5) {
      top.alive = false;
    }
    return;
  }

  // Spin-out topple
  if (top.spinOut) {
    top.vx *= Math.pow(0.25, dt);
    top.vz *= Math.pow(0.25, dt);
    top.x += top.vx * dt;
    top.z += top.vz * dt;
    top.y = bowlHeightAt(arena, top.x, top.z);
    top.tiltX = Math.min(1.25, top.tiltX + 3.6 * dt);
    top.alive = false;
    return;
  }

  const r = Math.hypot(top.x, top.z);
  const invR = r > 0.001 ? 1 / r : 0;

  // 1. Concave bowl gravitational pull toward center
  const slopeMult = (dailyMod ? dailyMod.slopeMult : 1) * (stats ? stats.tip.slopeAccelMult : tip.slopeAccelMult);
  const slopeForce = arena.bowlDepth * 5.2 * (r / arena.bowlRadius) * slopeMult;
  let ax = -top.x * invR * slopeForce;
  let az = -top.z * invR * slopeForce;

  // 2. Active steering / carving
  const steerMag = Math.hypot(steerX, steerZ);
  if (steerMag > 0.02 && top.staggerTimer <= 0) {
    const sx = steerX / Math.max(1, steerMag);
    const sz = steerZ / Math.max(1, steerMag);
    const carveAccel = (isPlayer ? 15.8 * (stats?.steer ?? 1) : 12.6) * (top.whipBoostTimer > 0 ? 1.24 : 1);
    ax += sx * carveAccel;
    az += sz * carveAccel;
  }

  // 3. Arena-specific physics fields!
  let extraRpmDrain = 0;
  let extraDrag = 1;

  if (arena.hazard === 'whirlpool' && r > 0.6) {
    // Counterclockwise glazed whirlpool current
    const swirl = 5.4 * (1 - Math.min(0.75, r / arena.bowlRadius) * 0.45);
    ax += (-top.z * invR) * swirl;
    az += (top.x * invR) * swirl;
    if (r < 2.5) {
      top.rpm = Math.min(top.maxRpm, top.rpm + 34 * dt);
    }
  } else if (arena.hazard === 'monsoon') {
    for (const pud of state.puddles) {
      if (Math.hypot(top.x - pud.x, top.z - pud.z) < pud.radius + top.radius * 0.4) {
        if (!core.hazardResist && top.dashTimer <= 0) {
          extraDrag = 1.65;
          extraRpmDrain += 72;
        }
      }
    }
  } else if (arena.hazard === 'astrolabe') {
    // Rotating inner brass ring (r between 2.3 and 6.2)
    if (r >= 2.3 && r <= 6.2) {
      const ringSpeed = 5.8;
      // Clockwise tangential impulse
      ax += (top.z * invR) * ringSpeed;
      az += (-top.x * invR) * ringSpeed;
      // Riding with the ring builds spin!
      const align = (top.vx * (top.z * invR) + top.vz * (-top.x * invR));
      if (align > 1.5) {
        top.rpm = Math.min(top.maxRpm, top.rpm + 45 * dt);
      }
    }
    if (state.magnetActive && top.isPlayer) {
      const pull = 12.5;
      ax += -top.x * invR * pull;
      az += -top.z * invR * pull;
    }
  } else if (arena.hazard === 'kiln') {
    for (const vent of state.kilnVents) {
      if (vent.active && Math.hypot(top.x - vent.x, top.z - vent.z) < vent.radius + top.radius * 0.35) {
        if (top.blazeTimer < 2.4) {
          top.blazeTimer = 3.2;
          pushEvent(state, {
            type: 'blaze',
            x: top.x,
            y: top.y,
            z: top.z,
            intensity: 0.9,
            label: isPlayer ? 'BLAZE CLASH!' : undefined,
            isPlayer,
          });
        }
        if (!core.hazardResist) {
          extraRpmDrain += 22;
        }
      }
    }
  }

  // Integrate velocity with smooth floor drag
  const baseDrag = 0.92 * tip.dragMult * extraDrag;
  top.vx += ax * dt;
  top.vz += az * dt;
  const damp = Math.exp(-baseDrag * dt);
  top.vx *= damp;
  top.vz *= damp;

  const maxSpeed = isPlayer ? 17.5 : 15.8;
  const spd = Math.hypot(top.vx, top.vz);
  if (spd > maxSpeed) {
    const s = maxSpeed / spd;
    top.vx *= s;
    top.vz *= s;
  }

  // Downhill slope carving converts inward momentum into RPM!
  const inwardVel = r > 0.4 ? -(top.x * top.vx + top.z * top.vz) * invR : 0;
  if (inwardVel > 1.2 && r > 2.2) {
    const downhillBonus = inwardVel * 12.5 * (stats ? stats.downhillGain : core.downhillGainMult);
    top.rpm = Math.min(top.maxRpm, top.rpm + downhillBonus * dt);
  }

  top.x += top.vx * dt;
  top.z += top.vz * dt;

  // Coaster pads (Arena 1)
  if (arena.hazard === 'coasters') {
    for (const pad of state.coasters) {
      if (pad.cd <= 0 && Math.hypot(top.x - pad.x, top.z - pad.z) < pad.radius + top.radius * 0.4) {
        pad.cd = 3.8;
        top.rpm = Math.min(top.maxRpm, top.rpm + 150);
        pushEvent(state, {
          type: 'coaster',
          x: pad.x,
          y: bowlHeightAt(arena, pad.x, pad.z),
          z: pad.z,
          intensity: 0.8,
          label: isPlayer ? '+150 RPM!' : undefined,
          isPlayer,
        });
      }
    }
  }

  // Void Deck stone stool bumpers (Arena 6)
  if (arena.hazard === 'voiddeck') {
    for (const b of state.bumpers) {
      const dx = top.x - b.x;
      const dz = top.z - b.z;
      const dist = Math.hypot(dx, dz);
      const minDist = top.radius + b.radius;
      if (dist < minDist && dist > 0.0001) {
        const nx = dx / dist;
        const nz = dz / dist;
        top.x = b.x + nx * minDist;
        top.z = b.z + nz * minDist;
        const vn = top.vx * nx + top.vz * nz;
        if (vn < 0) {
          top.vx -= 1.88 * vn * nx;
          top.vz -= 1.88 * vn * nz;
          b.flash = 0.35;
          if (tip.bounceRpmGain > 0) {
            top.rpm = Math.min(top.maxRpm, top.rpm + tip.bounceRpmGain);
          }
          pushEvent(state, {
            type: 'bumper',
            x: b.x + nx * b.radius,
            y: top.y + 0.3,
            z: b.z + nz * b.radius,
            intensity: Math.min(1.2, Math.abs(vn) / 8),
            isPlayer,
          });
        }
      }
    }
  }

  // Rim check & Ring-Out!
  const nr = Math.hypot(top.x, top.z);
  const rimLimit = arena.bowlRadius - top.radius * 0.45;
  if (nr >= rimLimit) {
    const angle = Math.atan2(top.z, top.x);
    const nx = top.x / nr;
    const nz = top.z / nr;
    const outwardSpeed = top.vx * nx + top.vz * nz;
    const inGap = isInRimGap(arena, angle);
    const grip = isPlayer ? (stats?.rimGrip ?? 1) : 1.0;
    const rpmStability = 0.56 + 1.02 * (top.rpm / Math.max(1, top.maxRpm));
    const phase1Shield = !top.isPlayer && !top.isDecoy && state.mode !== 'versus' && top.aiPhase === 1 && top.rpm > top.maxRpm * 0.58 ? 1.38 : 1.0;
    const ringOutSpeedThreshold = inGap
      ? 7.8 * grip * rpmStability * phase1Shield * (top.staggerTimer > 0 ? 0.5 : 1.0)
      : (12.8 + arena.rimLipHeight * 4.6) * grip * rpmStability * phase1Shield * (top.staggerTimer > 0 ? 0.54 : 1.0);

    if (
      nr > arena.bowlRadius + 0.55 ||
      (outwardSpeed > ringOutSpeedThreshold && (inGap || top.staggerTimer > 0 || top.rpm < top.maxRpm * 0.45))
    ) {
      // RING OUT!!
      top.ringOut = true;
      top.vy = 3.8 + Math.min(4.0, Math.max(0, outwardSpeed * 0.25));
      top.vx = nx * Math.max(5.5, outwardSpeed * 1.15);
      top.vz = nz * Math.max(5.5, outwardSpeed * 1.15);
      state.hitStop = Math.max(state.hitStop, 0.09);
      state.slowMoTimer = Math.max(state.slowMoTimer, 0.45);
      state.cameraShake = Math.max(state.cameraShake, 0.9);
      if (!top.isPlayer && !top.isDecoy) {
        state.save.totalRingOuts += 1;
        state.koMethod = 'ringout';
        state.matchScore += 650;
      }
      pushEvent(state, {
        type: 'ringout',
        x: top.x,
        y: bowlHeightAt(arena, top.x, top.z) + 0.4,
        z: top.z,
        intensity: 1.5,
        label: top.isPlayer ? 'RING OUT!' : 'RING-OUT KO!!',
        isPlayer: top.isPlayer,
      });
      return;
    }

    // Solid rim bounce!
    top.x = nx * rimLimit;
    top.z = nz * rimLimit;
    if (outwardSpeed > 0) {
      top.vx -= 1.68 * outwardSpeed * nx;
      top.vz -= 1.68 * outwardSpeed * nz;
      if (tip.bounceRpmGain > 0 && outwardSpeed > 2.2) {
        top.rpm = Math.min(top.maxRpm, top.rpm + tip.bounceRpmGain * 0.65);
      } else {
        top.rpm = Math.max(0, top.rpm - outwardSpeed * 5.2);
      }
    }
  }

  top.y = bowlHeightAt(arena, top.x, top.z);

  // Passive spin decay
  const decayMult =
    (isPlayer ? (stats?.rpmDecayMult ?? 1) * (endless ? endless.decayMult : 1) : 0.85) *
    (dailyMod ? dailyMod.rpmDecayMult : 1);
  const passiveDrain = (isPlayer ? 22 : 16) * decayMult + extraRpmDrain;
  top.rpm = Math.max(0, top.rpm - passiveDrain * dt);

  // Visual spin & gyroscopic tilt / wobble
  const angularSpeed = (top.rpm / 60) * 1.45;
  top.spinAngle = (top.spinAngle + angularSpeed * dt) % (Math.PI * 200);

  const stability = isPlayer ? (stats?.stability ?? 1) : 1.0;
  const lowSpinFactor = top.rpm < 500 ? (500 - top.rpm) / 500 : 0;
  top.wobble = (lowSpinFactor * 0.55) / stability + (top.staggerTimer > 0 ? 0.35 : 0);

  const targetTiltX = (top.vz * 0.032) + Math.sin(state.elapsed * 11 + top.spinAngle * 0.05) * top.wobble;
  const targetTiltZ = (-top.vx * 0.032) + Math.cos(state.elapsed * 11 + top.spinAngle * 0.05) * top.wobble;
  top.tiltX += (targetTiltX - top.tiltX) * Math.min(1, dt * 10);
  top.tiltZ += (targetTiltZ - top.tiltZ) * Math.min(1, dt * 10);

  // Spin-out KO!
  if (top.rpm <= 1) {
    top.rpm = 0;
    top.spinOut = true;
    state.hitStop = Math.max(state.hitStop, 0.07);
    state.slowMoTimer = Math.max(state.slowMoTimer, 0.32);
    state.cameraShake = Math.max(state.cameraShake, 0.65);
    if (!top.isPlayer && !top.isDecoy) {
      state.koMethod = 'spinout';
      state.matchScore += 450;
    }
    pushEvent(state, {
      type: 'spinout',
      x: top.x,
      y: top.y + 0.3,
      z: top.z,
      intensity: 1.3,
      label: top.isPlayer ? 'SPUN OUT!' : 'SPIN-OUT KO!',
      isPlayer: top.isPlayer,
    });
  }
}

function resolveTopCollision(state: GasingState, a: TopEntity, b: TopEntity): void {
  if (!a.alive || !b.alive || a.ringOut || b.ringOut || a.spinOut || b.spinOut) return;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  const minDist = a.radius + b.radius;
  if (dist >= minDist || dist < 0.0001) return;

  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minDist - dist;
  const totalMass = a.mass + b.mass;
  a.x -= nx * overlap * (b.mass / totalMass);
  a.z -= nz * overlap * (b.mass / totalMass);
  b.x += nx * overlap * (a.mass / totalMass);
  b.z += nz * overlap * (a.mass / totalMass);

  // Decoy instant shatter!
  if ((a.isPlayer && b.isDecoy) || (b.isPlayer && a.isDecoy)) {
    const decoy = a.isDecoy ? a : b;
    const player = a.isPlayer ? a : b;
    decoy.alive = false;
    decoy.rpm = 0;
    player.rpm = Math.min(player.maxRpm, player.rpm + 145);
    state.matchScore += 180;
    state.cameraShake = Math.max(state.cameraShake, 0.32);
    pushEvent(state, {
      type: 'decoy_break',
      x: decoy.x,
      y: decoy.y + 0.4,
      z: decoy.z,
      intensity: 0.9,
      label: 'MIRROR SHATTER +145 RPM!',
      isPlayer: true,
    });
    return;
  }

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const relNormal = rvx * nx + rvz * nz;
  if (relNormal > 0) return;

  const playerInvolved = a.isPlayer || b.isPlayer;
  const player = a.isPlayer ? a : b.isPlayer ? b : null;
  const rival = a.isPlayer ? b : b.isPlayer ? a : null;

  const pStats = player ? computeLoadoutStats(state.activeLoadout) : null;
  const endless = player && state.mode === 'endless' ? state.endless : null;
  const dailyMod = state.dailyModifier;

  // Check CLANG COUNTER! Player dashing into a telegraphing/lunging boss!
  const isCounter = Boolean(
    player &&
      rival &&
      player.dashTimer > 0 &&
      (rival.aiState === 'windup' || rival.aiState === 'lunge' || rival.telegraphTimer > 0)
  );

  // Compute directional attack power
  const aPower =
    (a.dashTimer > 0 ? 1.55 : 1.0) *
    (a.whipBoostTimer > 0 ? 1.25 : 1.0) *
    (a.blazeTimer > 0 ? 1.4 : 1.0) *
    (a.isPlayer && pStats ? pStats.knockback * (endless ? endless.knockbackMult : 1) : 1.0) *
    (0.75 + 0.45 * (a.rpm / Math.max(1, a.maxRpm)));

  const bPower =
    (b.dashTimer > 0 ? 1.55 : 1.0) *
    (b.whipBoostTimer > 0 ? 1.25 : 1.0) *
    (b.blazeTimer > 0 ? 1.4 : 1.0) *
    (b.isPlayer && pStats ? pStats.knockback * (endless ? endless.knockbackMult : 1) : 1.0) *
    (0.75 + 0.45 * (b.rpm / Math.max(1, b.maxRpm)));

  const impactSpeed = Math.max(4.5, -relNormal);
  const knockMult = dailyMod ? dailyMod.knockbackMult : 1;
  const restitution = isCounter ? 1.38 : 1.12;
  const baseJ = (-(1 + restitution) * Math.min(-3.8, relNormal)) / (1 / a.mass + 1 / b.mass);

  const pushOnA = (baseJ / a.mass) * (bPower / Math.max(0.6, aPower)) * knockMult * (isCounter && a.isPlayer ? 0.42 : 1);
  const pushOnB = (baseJ / b.mass) * (aPower / Math.max(0.6, bPower)) * knockMult * (isCounter && b.isPlayer ? 0.42 : 1);

  const maxPush = isCounter ? 16.5 : 12.2;
  a.vx -= nx * Math.min(maxPush, pushOnA * (isCounter && !a.isPlayer ? 1.55 : 1));
  a.vz -= nz * Math.min(maxPush, pushOnA * (isCounter && !a.isPlayer ? 1.55 : 1));
  b.vx += nx * Math.min(maxPush, pushOnB * (isCounter && !b.isPlayer ? 1.55 : 1));
  b.vz += nz * Math.min(maxPush, pushOnB * (isCounter && !b.isPlayer ? 1.55 : 1));

  // RPM damage & steal!
  if (player && rival && pStats) {
    const stealMult = pStats.clashSteal * (endless ? endless.stealMult : 1);
    if (isCounter) {
      const dmg = (260 + impactSpeed * 10) * stealMult + (endless ? endless.counterBonus : 0);
      rival.rpm = Math.max(0, rival.rpm - dmg);
      rival.staggerTimer = 1.45;
      rival.invulnTimer = 0.28;
      rival.aiState = 'recover';
      rival.aiTimer = 1.4;
      rival.telegraphKind = 'none';
      rival.telegraphTimer = 0;
      player.rpm = Math.min(player.maxRpm, player.rpm + 210 + (endless ? endless.counterBonus * 0.5 : 0));
      player.invulnTimer = 0.3;
      state.matchCounters += 1;
      state.save.totalCounters += 1;
      state.matchScore += 420;
      state.hitStop = 0.105;
      state.slowMoTimer = 0.26;
      state.cameraShake = 0.82;
      state.bannerText = 'CLANG COUNTER!!';
      state.bannerSubtext = `Staggered ${state.arena.bossName}!`;
      state.bannerTimer = 1.15;
      state.enzoLine = 'WHAT A CLANG COUNTER!! Send ’em over the rim, Dora!';
      state.enzoLineTimer = 2.6;
    } else if (rival.invulnTimer <= 0) {
      const pDmg =
        player.invulnTimer > 0
          ? 0
          : Math.max(
              24,
              (52 + impactSpeed * 6.2) *
                (rival.aiState === 'lunge' ? 1.85 : 1.05) *
                (player.dashTimer > 0 ? 0.42 : 1.15)
            );
      const rDmg = Math.max(
        18,
        (player.dashTimer > 0 || player.whipBoostTimer > 0
          ? (78 + impactSpeed * 7.2) * (player.dashTimer > 0 ? 1.35 : 1.12)
          : (24 + impactSpeed * 2.6) * (rival.aiState === 'lunge' ? 0.45 : 0.72)) *
          (player.blazeTimer > 0 ? 1.38 : 1.0) *
          stealMult
      );
      player.rpm = Math.max(0, player.rpm - pDmg);
      rival.rpm = Math.max(0, rival.rpm - rDmg);
      rival.invulnTimer = 0.24;
      player.invulnTimer = 0.2;
      const stolen = Math.min(95, rDmg * 0.34 * stealMult);
      if (player.dashTimer > 0 || player.whipBoostTimer > 0) {
        player.rpm = Math.min(player.maxRpm, player.rpm + stolen);
      }
      if (player.dashTimer > 0 && impactSpeed > 8.5) {
        rival.staggerTimer = Math.max(rival.staggerTimer, 0.42);
      }
      state.hitStop = Math.max(state.hitStop, impactSpeed > 9 ? 0.055 : 0.032);
      state.cameraShake = Math.max(state.cameraShake, Math.min(0.65, impactSpeed / 18));
      state.matchScore += Math.round(rDmg * 0.8);
    }

    // Combo Clash Streak! Consecutive active hits build a fiery multiplier!
    if (isCounter || player.dashTimer > 0 || player.whipBoostTimer > 0) {
      state.comboStreak += 1;
      state.comboTimer = 4.2;
      if (state.comboStreak > state.bestMatchCombo) state.bestMatchCombo = state.comboStreak;
      if (state.comboStreak > state.save.bestCombo) state.save.bestCombo = state.comboStreak;
      if (state.comboStreak >= 3) {
        state.matchScore += state.comboStreak * 45;
      }
    }

    player.clashCount += 1;
    state.matchClashes += 1;
    state.save.totalClashes += 1;

    // Ember Resonance Core: every 3rd clash triggers a golden gong shockwave!
    if (pStats.core.clashShockwaveEvery > 0 && player.clashCount % pStats.core.clashShockwaveEvery === 0) {
      spawnShockwave(state, (a.x + b.x) * 0.5, (a.z + b.z) * 0.5, 7.2, 13.5, 1.35, true, pStats.core.glowColor);
    }
  }

  const mx = (a.x + b.x) * 0.5;
  const mz = (a.z + b.z) * 0.5;
  const my = bowlHeightAt(state.arena, mx, mz) + 0.45;

  // Arena 7 Floating Gong rings on EVERY solid clash!
  if (state.arena.hazard === 'gong' && impactSpeed > 4.2) {
    spawnShockwave(state, mx, mz, state.arena.bowlRadius * 0.95, 10.5, isCounter ? 1.5 : 1.0, true, 0xffd257);
    pushEvent(state, { type: 'gongwave', x: mx, y: my, z: mz, intensity: isCounter ? 1.4 : 0.9 });
  }

  // Scatter collectible golden Spin Sparks on hard clashes
  if (playerInvolved && impactSpeed > 5.2) {
    spawnSparks(state, mx, mz, isCounter ? 5 : 3, isCounter ? 0xffe066 : 0xffaa44);
  }

  pushEvent(state, {
    type: isCounter ? 'counter' : 'clash',
    x: mx,
    y: my,
    z: mz,
    intensity: isCounter ? 1.5 : Math.min(1.25, impactSpeed / 11),
    label: isCounter ? 'CLANG COUNTER!' : impactSpeed > 10 ? 'HEAVY CLASH!' : undefined,
    isPlayer: playerInvolved,
  });
}

function updateBossAI(state: GasingState, boss: TopEntity, dt: number): { steerX: number; steerZ: number } {
  if (!boss.alive || boss.ringOut || boss.spinOut) return { steerX: 0, steerZ: 0 };

  const player = state.player;
  const arena = state.arena;

  // Decoy behavior: simple shimmering orbit around boss/center
  if (boss.isDecoy) {
    const angle = Math.atan2(boss.z, boss.x) + 1.4 * dt;
    const targetR = 4.2;
    const tx = Math.cos(angle) * targetR;
    const tz = Math.sin(angle) * targetR;
    const d = Math.hypot(tx - boss.x, tz - boss.z) || 1;
    return { steerX: (tx - boss.x) / d, steerZ: (tz - boss.z) / d };
  }

  // Phase 2 Awakening check (< 52% RPM!)
  if (boss.aiPhase === 1 && boss.rpm < boss.maxRpm * 0.52) {
    boss.aiPhase = 2;
    boss.rpm = Math.min(boss.maxRpm, boss.rpm + boss.maxRpm * 0.12);
    boss.specialCd = 0.6;
    state.cameraShake = Math.max(state.cameraShake, 0.55);
    state.bannerText = `${arena.bossName.toUpperCase()} AWAKENS!`;
    state.bannerSubtext = arena.phase2Line;
    state.bannerTimer = 2.6;
    state.enzoLine = 'Watch out, Dora—Phase Two! Time your Dash for a Clang Counter!';
    state.enzoLineTimer = 3.2;
    spawnShockwave(state, boss.x, boss.z, 6.8, 10.0, 1.1, false, boss.accentColor);
    pushEvent(state, {
      type: 'phase2',
      x: boss.x,
      y: boss.y + 0.5,
      z: boss.z,
      intensity: 1.3,
      label: 'PHASE II!',
      isPlayer: false,
    });
  }

  if (boss.staggerTimer > 0) {
    boss.telegraphKind = 'none';
    boss.telegraphTimer = 0;
    return { steerX: 0, steerZ: 0 };
  }

  boss.aiTimer -= dt;
  boss.specialCd -= dt;
  if (boss.telegraphTimer > 0) {
    boss.telegraphTimer = Math.max(0, boss.telegraphTimer - dt);
  }

  const dx = player.x - boss.x;
  const dz = player.z - boss.z;
  const distToPlayer = Math.hypot(dx, dz) || 1;
  const aggr = arena.bossAggression * (boss.aiPhase === 2 ? 1.2 : 1.0);

  // Stay away from falling off edge if near rim
  const bossR = Math.hypot(boss.x, boss.z);
  if (bossR > arena.bowlRadius * 0.78 && boss.aiState !== 'lunge') {
    return { steerX: -boss.x / bossR, steerZ: -boss.z / bossR };
  }

  // Trigger special signature attack!
  if (boss.aiState === 'orbit' && boss.specialCd <= 0) {
    boss.specialCd = (boss.aiPhase === 2 ? 4.4 : 6.2) / aggr;
    const pat = arena.bossPattern;
    if (pat === 'decoy') {
      const existingDecoys = state.rivals.filter((r) => r.isDecoy && r.alive).length;
      if (existingDecoys < 2) {
        for (let k = 0; k < 2 - existingDecoys; k++) {
          const a = nextRand(state) * Math.PI * 2;
          const x = Math.cos(a) * 4.5;
          const z = Math.sin(a) * 4.5;
          state.rivals.push({
            ...boss,
            id: `decoy-${state.nextId++}`,
            name: 'Porcelain Mirror',
            isDecoy: true,
            scale: 0.78,
            radius: 0.7,
            mass: 0.5,
            x,
            y: bowlHeightAt(arena, x, z),
            z,
            vx: -Math.sin(a) * 5,
            vz: Math.cos(a) * 5,
            rpm: 680,
            maxRpm: 700,
            staggerTimer: 0,
            telegraphKind: 'none',
            telegraphTimer: 0,
          });
        }
        boss.telegraphKind = 'decoy';
        boss.telegraphTimer = 0.65;
        boss.telegraphMax = 0.65;
      }
    } else if (pat === 'magnet') {
      state.magnetActive = true;
      state.magnetTimer = 1.9;
      boss.aiState = 'special';
      boss.aiTimer = 1.9;
      boss.telegraphKind = 'magnet';
      boss.telegraphTimer = 1.9;
      boss.telegraphMax = 1.9;
      return { steerX: -boss.x / (bossR || 1), steerZ: -boss.z / (bossR || 1) };
    } else if (pat === 'kilnwave' || pat === 'imperial') {
      boss.aiState = 'special';
      boss.aiTimer = 1.1;
      boss.telegraphKind = 'ring';
      boss.telegraphTimer = 0.85;
      boss.telegraphMax = 0.85;
      return { steerX: 0, steerZ: 0 };
    } else if (pat === 'twins') {
      state.twinTetherActive = true;
      boss.aiState = 'windup';
      boss.aiTimer = 0.72;
      boss.telegraphKind = 'scissor';
      boss.telegraphTimer = 0.72;
      boss.telegraphMax = 0.72;
      boss.aiTargetX = player.x;
      boss.aiTargetZ = player.z;
      return { steerX: 0, steerZ: 0 };
    }
  }

  if (boss.aiState === 'special') {
    if (boss.aiTimer <= 0) {
      if (arena.bossPattern === 'magnet') {
        state.magnetActive = false;
        spawnShockwave(state, boss.x, boss.z, 7.6, 11.5, 1.2, false, 0x9b87ff);
      } else if (arena.bossPattern === 'kilnwave' || arena.bossPattern === 'imperial') {
        const rings = boss.aiPhase === 2 ? 2 : 1;
        for (let i = 0; i < rings; i++) {
          spawnShockwave(
            state,
            boss.x,
            boss.z,
            arena.bowlRadius * 0.95,
            8.2 + i * 3.2,
            1.2,
            false,
            arena.bossPattern === 'imperial' ? 0xffd257 : 0xff6229
          );
        }
      }
      boss.telegraphKind = 'none';
      boss.aiState = 'orbit';
      boss.aiTimer = 1.3;
    }
    return { steerX: -boss.x / (bossR || 1) * 0.5, steerZ: -boss.z / (bossR || 1) * 0.5 };
  }

  if (boss.aiState === 'orbit') {
    if (boss.aiTimer <= 0) {
      boss.aiState = 'windup';
      const windupDur = boss.aiPhase === 2 ? 0.62 : 0.82;
      boss.aiTimer = windupDur;
      boss.telegraphKind = 'lunge';
      boss.telegraphTimer = windupDur;
      boss.telegraphMax = windupDur;
      boss.aiTargetX = player.x + player.vx * 0.22;
      boss.aiTargetZ = player.z + player.vz * 0.22;
      return { steerX: 0, steerZ: 0 };
    }
    // Orbit around player while subtly circling center
    const orbitDir = boss.twinIndex === 0 ? 1 : -1;
    const tx = (-dz / distToPlayer) * orbitDir * 0.72 + (dx / distToPlayer) * 0.42;
    const tz = (dx / distToPlayer) * orbitDir * 0.72 + (dz / distToPlayer) * 0.42;
    return { steerX: tx, steerZ: tz };
  }

  if (boss.aiState === 'windup') {
    // Pause & spin up with glowing telegraph ring! (Prime Clang Counter window!)
    boss.vx *= Math.exp(-5.5 * dt);
    boss.vz *= Math.exp(-5.5 * dt);
    boss.aiTargetX = player.x + player.vx * 0.16;
    boss.aiTargetZ = player.z + player.vz * 0.16;
    if (boss.aiTimer <= 0) {
      const lx = boss.aiTargetX - boss.x;
      const lz = boss.aiTargetZ - boss.z;
      const ld = Math.hypot(lx, lz) || 1;
      const lungeSpeed = (10.8 + aggr * 3.6) * (arena.bossPattern === 'squall' ? 1.15 : 1.0);
      boss.vx = (lx / ld) * lungeSpeed;
      boss.vz = (lz / ld) * lungeSpeed;
      boss.dashTimer = 0.34;
      boss.aiState = 'lunge';
      boss.aiTimer = 0.56;
      boss.telegraphKind = 'lunge';
      boss.telegraphTimer = 0.35;
    }
    return { steerX: 0, steerZ: 0 };
  }

  if (boss.aiState === 'lunge') {
    if (boss.aiTimer <= 0) {
      boss.aiState = 'recover';
      boss.aiTimer = boss.aiPhase === 2 ? 0.55 : 0.85;
      boss.telegraphKind = 'none';
      state.twinTetherActive = false;
    }
    return { steerX: (dx / distToPlayer) * 0.25, steerZ: (dz / distToPlayer) * 0.25 };
  }

  // recover
  if (boss.aiTimer <= 0) {
    boss.aiState = 'orbit';
    boss.aiTimer = (boss.aiPhase === 2 ? 1.15 : 1.65) + nextRand(state) * 0.7;
  }
  return { steerX: -boss.x / (bossR || 1) * 0.55, steerZ: -boss.z / (bossR || 1) * 0.55 };
}

function finalizeMatch(state: GasingState, won: boolean): void {
  const arena = state.arena;
  const save = state.save;
  const p = state.player;
  const elapsed = state.elapsed;

  // Local 2-Player Versus (Best-of-3 series!)
  if (state.mode === 'versus') {
    if (won) {
      state.versusP1Wins += 1;
      state.versusLastWinner = 'p1';
    } else {
      state.versusP2Wins += 1;
      state.versusLastWinner = 'p2';
    }
    const seriesOver = state.versusP1Wins >= 2 || state.versusP2Wins >= 2;
    if (!seriesOver) {
      state.versusRound += 1;
      state.summary = {
        won,
        koMethod: state.koMethod,
        elapsed,
        starsEarned: 0,
        shardsEarned: 15,
        clashes: state.matchClashes,
        counters: state.matchCounters,
        perfectLaunch: state.perfectLaunch,
        whipSavesUsed: state.matchWhipSaves,
        finalRpm: Math.round(p.rpm),
        score: state.matchScore,
        newUnlockText: `Series Score: Dora ${state.versusP1Wins} – ${state.versusP2Wins} Enzo (First to 2)`,
      };
      save.shards += 15;
      state.phase = won ? 'victory' : 'defeat';
      pushEvent(state, { type: won ? 'victory' : 'defeat', x: p.x, y: p.y, z: p.z, intensity: 1.4 });
      return;
    }
    save.shards += 35;
    state.summary = {
      won: state.versusP1Wins >= 2,
      koMethod: state.koMethod,
      elapsed,
      starsEarned: 3,
      shardsEarned: 35,
      clashes: state.matchClashes,
      counters: state.matchCounters,
      perfectLaunch: state.perfectLaunch,
      whipSavesUsed: state.matchWhipSaves,
      finalRpm: Math.round(p.rpm),
      score: state.matchScore,
      newUnlockText:
        state.versusP1Wins >= 2
          ? `Dora wins the 2P Bowl Series ${state.versusP1Wins}–${state.versusP2Wins}!`
          : `Enzo wins the 2P Bowl Series ${state.versusP2Wins}–${state.versusP1Wins}!`,
    };
    state.phase = state.versusP1Wins >= 2 ? 'victory' : 'defeat';
    pushEvent(state, { type: 'victory', x: p.x, y: p.y, z: p.z, intensity: 1.5 });
    return;
  }

  if (state.mode === 'endless' && won) {
    // Endless wave cleared! Offer 3 random Workshop Blessings!
    const waveScore = 600 + state.endless.wave * 250 + Math.round(p.rpm * 0.4) + state.matchCounters * 200;
    state.endless.score += waveScore;
    state.matchScore += waveScore;
    if (state.endless.wave > save.bestEndlessWave) save.bestEndlessWave = state.endless.wave;
    if (state.endless.score > save.bestEndlessScore) save.bestEndlessScore = state.endless.score;
    save.shards += 25 + state.endless.wave * 10;

    // Pick 3 distinct blessings deterministically
    const pool = BLESSINGS.slice();
    const choices: BlessingSpec[] = [];
    while (choices.length < 3 && pool.length > 0) {
      const idx = Math.floor(nextRand(state) * pool.length);
      choices.push(pool.splice(idx, 1)[0]);
    }
    state.endless.choices = choices;
    state.phase = 'blessing';
    state.bannerText = `WAVE ${state.endless.wave} CLEARED!`;
    state.bannerSubtext = 'Choose a Workshop Blessing';
    state.bannerTimer = 2.0;
    pushEvent(state, { type: 'wave_clear', x: p.x, y: p.y, z: p.z, intensity: 1.3 });
    return;
  }

  let starsEarned = 0;
  let shardsEarned = 0;
  let newUnlockText: string | null = null;

  if (won) {
    save.totalWins += 1;
    starsEarned = 1;
    if (elapsed <= 55 || state.matchWhipSaves === 0) starsEarned += 1;
    if (p.rpm >= p.maxRpm * 0.45 || state.matchCounters >= 2 || state.koMethod === 'ringout') starsEarned += 1;
    starsEarned = Math.min(3, starsEarned);

    const prevStars = save.arenaStars[arena.index] ?? 0;
    shardsEarned =
      state.mode === 'daily'
        ? 85
        : prevStars === 0
          ? arena.rewardShards
          : Math.round(arena.rewardShards * 0.45) + (starsEarned > prevStars ? 25 : 0);

    save.shards += shardsEarned;

    if (state.mode === 'campaign') {
      if (starsEarned > prevStars) save.arenaStars[arena.index] = starsEarned;
      if (arena.index + 1 >= save.unlockedArenas && save.unlockedArenas < ARENAS.length) {
        save.unlockedArenas = arena.index + 2;
      }
      if (prevStars === 0) {
        const unlockedParts = [
          ...CROWNS.filter((c) => c.unlockArena === arena.index + 1).map((c) => `${c.name} Crown`),
          ...CORES.filter((c) => c.unlockArena === arena.index + 1).map((c) => `${c.name} Core`),
          ...TIPS.filter((t) => t.unlockArena === arena.index + 1).map((t) => `${t.name} Tip`),
        ];
        if (unlockedParts.length > 0) {
          newUnlockText = `Forge Blueprints Unlocked: ${unlockedParts.join(' & ')}`;
        }
      }
    }
  } else {
    // Consolation Brass Shards so every duel moves you forward!
    shardsEarned = Math.min(25, 8 + state.matchClashes * 2 + state.matchCounters * 5);
    save.shards += shardsEarned;
  }

  const totalScore =
    state.matchScore +
    (won ? 800 + Math.round(p.rpm * 0.5) + Math.max(0, Math.round((90 - elapsed) * 12)) : 0);

  if (state.mode === 'daily' && state.dailyDateKey && won) {
    const prev = save.dailyBestScores[state.dailyDateKey] ?? 0;
    if (totalScore > prev) save.dailyBestScores[state.dailyDateKey] = totalScore;
  }
  if (state.mode === 'endless' && !won) {
    const finalEndlessScore = state.endless.score + state.matchScore;
    if (state.endless.wave - 1 > save.bestEndlessWave) save.bestEndlessWave = state.endless.wave - 1;
    if (finalEndlessScore > save.bestEndlessScore) save.bestEndlessScore = finalEndlessScore;
  }

  state.summary = {
    won,
    koMethod: state.koMethod,
    elapsed,
    starsEarned,
    shardsEarned,
    clashes: state.matchClashes,
    counters: state.matchCounters,
    perfectLaunch: state.perfectLaunch,
    whipSavesUsed: state.matchWhipSaves,
    finalRpm: Math.round(p.rpm),
    score: totalScore,
    newUnlockText,
  };
  state.phase = won ? 'victory' : 'defeat';
  state.enzoLine = won ? arena.winEnzoLine : 'Dust off the spindle, Dora—we’ll tweak the Forge and take ’em next spin!';
  state.enzoLineTimer = 6.0;
  pushEvent(state, {
    type: won ? 'victory' : 'defeat',
    x: p.x,
    y: p.y,
    z: p.z,
    intensity: 1.5,
  });
}

export function stepGame(state: GasingState, input: InputState, rawDt = FIXED_DT): void {
  state.events = [];
  if (state.paused) return;

  const dtBase = Math.min(0.05, Math.max(0.001, rawDt));
  state.bannerTimer = Math.max(0, state.bannerTimer - dtBase);
  state.enzoLineTimer = Math.max(0, state.enzoLineTimer - dtBase);
  state.whipVisualTimer = Math.max(0, state.whipVisualTimer - dtBase);
  state.cameraShake = Math.max(0, state.cameraShake - dtBase * 2.2);

  // Idle title/map/forge ambient spin for background diorama
  if (
    state.phase === 'title' ||
    state.phase === 'map' ||
    state.phase === 'forge' ||
    state.phase === 'codex' ||
    state.phase === 'versus-setup' ||
    state.phase === 'intro'
  ) {
    state.player.spinAngle += 14 * dtBase;
    for (const r of state.rivals) r.spinAngle += 12 * dtBase;
    state.astrolabeAngle += 0.45 * dtBase;
    return;
  }

  // Launch phase: aim & wind silk whip-cord!
  if (state.phase === 'launch') {
    state.player.spinAngle += (8 + state.launchCharge * 22) * dtBase;
    for (const r of state.rivals) r.spinAngle += 15 * dtBase;
    state.astrolabeAngle += 0.55 * dtBase;

    if (input.aimAngle !== undefined && input.aimAngle !== null && Number.isFinite(input.aimAngle)) {
      state.launchAimAngle = input.aimAngle;
    } else if (Math.abs(input.steerX) > 0.1 || Math.abs(input.steerZ) > 0.1) {
      const targetAngle = Math.atan2(input.steerZ, input.steerX);
      let diff = targetAngle - state.launchAimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.launchAimAngle += diff * Math.min(1, dtBase * 8);
    }

    if (input.launchHold) {
      state.launchCharging = true;
      state.launchCharge += state.launchChargeDir * dtBase * 1.18;
      if (state.launchCharge >= 1) {
        state.launchCharge = 1;
        state.launchChargeDir = -1;
      } else if (state.launchCharge <= 0.08) {
        state.launchCharge = 0.08;
        state.launchChargeDir = 1;
      }
    } else if (state.launchCharging || input.launchRelease || input.dash) {
      executeLaunch(state);
    }
    return;
  }

  if (state.phase !== 'duel') {
    // Still animate falling/spinning tops slightly on victory/defeat
    state.player.spinAngle += (state.player.rpm / 60) * dtBase;
    for (const r of state.rivals) {
      if (r.ringOut && r.y > -12) {
        r.vy -= 24 * dtBase;
        r.x += r.vx * dtBase;
        r.y += r.vy * dtBase;
        r.z += r.vz * dtBase;
      }
    }
    return;
  }

  // Hit-stop freeze frame!
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dtBase);
    return;
  }

  let dt = dtBase;
  if (state.slowMoTimer > 0) {
    state.slowMoTimer = Math.max(0, state.slowMoTimer - dtBase);
    dt *= 0.28;
  }

  state.elapsed += dt;
  state.astrolabeAngle += (state.arena.hazard === 'astrolabe' ? 0.95 : 0.4) * dt;
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.comboStreak = 0;
  }

  // Coaster cooldowns & Bumper flash decay
  for (const c of state.coasters) c.cd = Math.max(0, c.cd - dt);
  for (const b of state.bumpers) b.flash = Math.max(0, b.flash - dt);

  // Kiln vent cycling
  if (state.arena.hazard === 'kiln' && state.kilnVents.length > 0) {
    state.kilnCycleTimer += dt;
    if (state.kilnCycleTimer >= 2.8) {
      state.kilnCycleTimer = 0;
      state.kilnActiveIndex = (state.kilnActiveIndex + 1) % state.kilnVents.length;
    }
    for (let i = 0; i < state.kilnVents.length; i++) {
      state.kilnVents[i].active =
        i === state.kilnActiveIndex || (state.rivals[0]?.aiPhase === 2 && i === (state.kilnActiveIndex + 2) % state.kilnVents.length);
    }
  }

  // Magnet decay
  if (state.magnetActive) {
    state.magnetTimer -= dt;
    if (state.magnetTimer <= 0) state.magnetActive = false;
  }

  // Player actions
  if (input.dash) triggerPlayerDash(state, input);
  if (input.whip) triggerEnzoWhip(state);

  // Update Enzo's position along the wooden rim so he actively tracks Dora!
  const desiredEnzoAngle = Math.atan2(state.player.z, state.player.x);
  let eDiff = desiredEnzoAngle - state.enzoAngle;
  while (eDiff > Math.PI) eDiff -= Math.PI * 2;
  while (eDiff < -Math.PI) eDiff += Math.PI * 2;
  state.enzoAngle += eDiff * Math.min(1, dt * 2.2);

  // Update Player & Rival Physics (in Versus mode, Player 2 controls Enzo's rival top directly!)
  updateTopPhysics(state, state.player, dt, input.steerX, input.steerZ);
  for (const rival of state.rivals) {
    if (state.mode === 'versus' && rival.id === 'enzo-p2') {
      const p2sx = input.p2SteerX ?? 0;
      const p2sz = input.p2SteerZ ?? 0;
      if (input.p2Dash) triggerRivalVersusDash(state, rival, p2sx, p2sz);
      if (input.p2Whip) triggerRivalVersusWhip(state, rival);
      updateTopPhysics(state, rival, dt, p2sx, p2sz);
    } else {
      const aiSteer = updateBossAI(state, rival, dt);
      updateTopPhysics(state, rival, dt, aiSteer.steerX, aiSteer.steerZ);
    }
  }

  // Resolve Top-to-Top Collisions
  for (let i = 0; i < state.rivals.length; i++) {
    resolveTopCollision(state, state.player, state.rivals[i]);
    for (let j = i + 1; j < state.rivals.length; j++) {
      resolveTopCollision(state, state.rivals[i], state.rivals[j]);
    }
  }

  // Update Expanding Shockwave Rings
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.radius += sw.speed * dt;
    if (sw.radius >= sw.maxRadius) {
      state.shockwaves.splice(i, 1);
      continue;
    }
    const allTops = [state.player, ...state.rivals];
    for (const top of allTops) {
      if (!top.alive || top.ringOut || sw.hitIds.includes(top.id)) continue;
      const dist = Math.hypot(top.x - sw.x, top.z - sw.z);
      if (Math.abs(dist - sw.radius) < 0.75) {
        sw.hitIds.push(top.id);
        const nx = dist > 0.01 ? (top.x - sw.x) / dist : 1;
        const nz = dist > 0.01 ? (top.z - sw.z) / dist : 0;
        if (sw.friendly) {
          if (top.isPlayer) {
            // Riding a friendly gong wave boosts spin & speed!
            top.rpm = Math.min(top.maxRpm, top.rpm + 65);
          } else {
            top.vx += nx * 7.8 * sw.intensity;
            top.vz += nz * 7.8 * sw.intensity;
            top.rpm = Math.max(0, top.rpm - 110 * sw.intensity);
          }
        } else if (top.isPlayer && top.dashTimer <= 0 && top.invulnTimer <= 0) {
          // Hostile ember/imperial shockwave (dash through to dodge!)
          top.vx += nx * 6.4;
          top.vz += nz * 6.4;
          top.rpm = Math.max(0, top.rpm - 95);
          top.invulnTimer = 0.25;
          state.cameraShake = Math.max(state.cameraShake, 0.35);
        }
      }
    }
  }

  // Update Collectible Spin Sparks
  const playerCore = coreById(state.activeLoadout.core);
  for (let i = state.sparks.length - 1; i >= 0; i--) {
    const sp = state.sparks[i];
    sp.age += dt;
    if (sp.age >= sp.maxAge) {
      state.sparks.splice(i, 1);
      continue;
    }
    // Gentle pull toward center of bowl
    const sr = Math.hypot(sp.x, sp.z) || 1;
    sp.vx += (-sp.x / sr) * 2.2 * dt;
    sp.vz += (-sp.z / sr) * 2.2 * dt;
    // Lodestone magnet pull toward Dora!
    const pdx = state.player.x - sp.x;
    const pdz = state.player.z - sp.z;
    const pdist = Math.hypot(pdx, pdz);
    if (playerCore.magnetSparks && pdist < 5.2 && pdist > 0.01) {
      sp.vx += (pdx / pdist) * 18 * dt;
      sp.vz += (pdz / pdist) * 18 * dt;
    }
    sp.vx *= Math.exp(-2.2 * dt);
    sp.vz *= Math.exp(-2.2 * dt);
    sp.x += sp.vx * dt;
    sp.z += sp.vz * dt;
    if (pdist < state.player.radius + 0.55 && state.player.alive && !state.player.ringOut) {
      state.player.rpm = Math.min(state.player.maxRpm, state.player.rpm + sp.rpmValue);
      state.matchScore += 35;
      pushEvent(state, { type: 'spark', x: sp.x, y: bowlHeightAt(state.arena, sp.x, sp.z) + 0.3, z: sp.z, intensity: 0.5 });
      state.sparks.splice(i, 1);
    }
  }

  // Check Win / Loss!
  const anyMainRivalAlive = state.rivals.some((r) => !r.isDecoy && r.alive && !r.ringOut && !r.spinOut);
  const playerLost = !state.player.alive || state.player.ringOut || state.player.spinOut;

  if (!anyMainRivalAlive) {
    // Also shatter remaining decoys cleanly
    for (const r of state.rivals) {
      if (r.isDecoy) r.alive = false;
    }
    finalizeMatch(state, true);
  } else if (playerLost) {
    finalizeMatch(state, false);
  }
}
