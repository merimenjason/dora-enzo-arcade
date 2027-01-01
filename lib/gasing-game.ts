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
  buildKey,
  coreById,
  crownById,
  dailyChallengeForDate,
  tipById,
} from './gasing-data.js';

export const SAVE_KEY = 'crown-of-the-gasing-v1';
export const FIXED_DT = 1 / 60;

export type DashAim = 'off' | 'nearby' | 'classic';
export type GameMode = 'campaign' | 'endless' | 'daily' | 'versus' | 'practice' | 'career';
export type GamePhase =
  | 'title'
  | 'career'
  | 'school'
  | 'reels'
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

export interface Bout {
  name?: string;
  style?: 'hunter' | 'trickster' | 'sentinel' | 'master';
  openingDuel?: boolean;
  difficulty?: number;
  rivalLoadout?: Loadout;
  modifier?: string;
  plus?: boolean;
}

export interface InputState {
  lean?: boolean;
  p2Lean?: boolean;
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
  pursuing: boolean;
  lean: number;
  momentum: number;
  precession: number;
  dashX: number;
  dashZ: number;
  dashCharge: number;
  dashConnected: boolean;
  whiffTimer: number;
  armor: number;
  guardTimer: number;
  heat: number;
  rimShield: boolean;
  rimTimer: number;
  rimImpulse: number;
  activeHits: number;
  carveBanked: boolean;
  attackCount: number;
  pressure: number;
  build: string;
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
  counterLead: number;
  aiPhase: 1 | 2 | 3;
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
  friendly: boolean; // Player-sourced, including P2
  owner?: string; // 'gong' is neutral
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
    | 'whiff'
    | 'guard'
    | 'break'
    | 'cut'
    | 'dodge'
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
  relics: number[]; // one trophy per defeated master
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
  bout: Bout;
  dashAim: DashAim;
  autoSteer: boolean;
  clockLimit: number;
  signature: string;
  tideAngle: number;
  tideTimer: number;
  polarity: 1 | -1;
  matchWhiffs: number;
  matchCuts: number;
  matchCarves: number;
  matchWhipBoosts: number;
  matchDodges: number;
  matchBreaks: number;
  matchMirrors: number;
  matchSurges: number;
  matchCarveHits: number;
  matchOverheats: number;
  carryRpm?: number;
  // Input taps captured during hit-stop are consumed on the next simulation tick
  buffered: InputState | null;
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
    relics: Array(ARENAS.length).fill(0),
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
    relics: arenaStars.map((stars, i) => (stars > 0 || (Array.isArray(o.relics) && o.relics[i] === 1) ? 1 : 0)),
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
      typeof o.bestCombo === 'number' && Number.isFinite(o.bestCombo) ? Math.max(0, Math.floor(o.bestCombo)) : 0,
    perfectLaunches:
      typeof o.perfectLaunches === 'number' && Number.isFinite(o.perfectLaunches)
        ? Math.max(0, Math.floor(o.perfectLaunches))
        : 0,
    totalWins:
      typeof o.totalWins === 'number' && Number.isFinite(o.totalWins) ? Math.max(0, Math.floor(o.totalWins)) : 0,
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
    dashCd: 1.06 * core.dashCdMult,
    whipCd: 5.5 * core.whipCdMult,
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

function motion(loadout: Loadout) {
  const build = buildKey(loadout.crown, loadout.core, loadout.tip);
  return {
    counterLead: 0.23,
    pursuing: false,
    lean: 0,
    momentum: 0,
    precession: 0,
    dashX: 0,
    dashZ: 0,
    dashCharge: 0,
    dashConnected: false,
    whiffTimer: 0,
    armor: 0,
    guardTimer: 0,
    heat: 0,
    attackCount: 0,
    pressure: 0,
    activeHits: 0,
    carveBanked: false,
    rimTimer: 0,
    rimImpulse: 0,
    rimShield: build === 'buffalo',
    build,
  };
}

function roundFields() {
  return {
    bout: {} as Bout,
    clockLimit: 120,
    signature: '',
    tideAngle: 0,
    tideTimer: 3.2,
    polarity: 1 as const,
    matchWhiffs: 0,
    matchCuts: 0,
    matchCarves: 0,
    matchWhipBoosts: 0,
    matchDodges: 0,
    matchBreaks: 0,
    matchMirrors: 0,
    matchSurges: 0,
    matchCarveHits: 0,
    matchOverheats: 0,
    buffered: null,
  };
}

function createPlayerTop(loadout: Loadout, arena: ArenaSpec, endless: EndlessRunState, mode: GameMode): TopEntity {
  const stats = computeLoadoutStats(loadout);
  const maxRpm = stats.maxRpm + (mode === 'endless' ? endless.maxRpmBonus : 0);
  const x = -arena.bowlRadius * 0.56;
  const z = 0.6;
  return {
    ...motion(loadout),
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
  const makeBoss = (
    twinIndex: number,
    x: number,
    z: number,
    colorOverride?: number,
    trimOverride?: number
  ): TopEntity => {
    const maxRpm = Math.round(arena.bossMaxRpm * waveScale);
    return {
      ...motion({ crown: arena.bossCrown, core: arena.bossCore, tip: arena.bossTip }),
      armor: arena.bossPattern === 'decoy' ? 3 : arena.bossPattern === 'imperial' ? 2 : 0,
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
    ...roundFields(),
    dashAim: 'off',
    autoSteer: false,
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
  prepareArena(state, arenaIndex, {
    mode: 'versus',
    seed: options?.seed ?? (state.seed + 31337 + state.versusRound * 17) >>> 0,
    skipIntro: true,
  });
  const rival = createPlayerTop(options?.p2Loadout ?? state.activeLoadout, state.arena, state.endless, 'versus');
  rival.id = 'enzo-p2';
  rival.name = 'Enzo’s Gasing (P2)';
  rival.isPlayer = false;
  rival.x = -state.player.x;
  rival.z = -state.player.z;
  rival.vx = -7.5;
  rival.vz = 1.2;
  rival.rpm = rival.maxRpm * 0.92;
  state.rivals = [rival];
  if (state.arena.hazard === 'kiln') {
    const gap = state.arena.rimGaps[0];
    state.arena = { ...state.arena, rimGaps: [gap, { ...gap, angle: gap.angle + Math.PI }] };
  }
  // Pair each puddle across the centre for mirrored starts.
  if (state.arena.hazard === 'monsoon') {
    const near = state.puddles[0],
      far = state.puddles[2];
    state.puddles = [near, far, ...[near, far].map((p) => ({ ...p, x: -p.x, z: -p.z }))];
  }
  state.signature = 'First to two wins';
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

export interface MatchOptions {
  mode?: GameMode;
  seed?: number;
  dateKey?: string;
  skipIntro?: boolean;
  carryRpm?: number;
  loadout?: Loadout;
  arena?: ArenaSpec;
  bout?: Bout;
}

export function startArenaMatch(state: GasingState, arenaIndex: number, options?: MatchOptions): void {
  if (options?.mode === 'versus') {
    startVersusMatch(state, arenaIndex, { seed: options.seed });
    return;
  }
  prepareArena(state, arenaIndex, options);
}

export function restartMatch(state: GasingState): void {
  if (state.mode === 'versus') {
    const { crown, core, tip } = state.rivals[0];
    startVersusMatch(state, state.arenaIndex, {
      p2Loadout: { crown, core, tip },
      resetSeries: state.versusP1Wins >= 2 || state.versusP2Wins >= 2,
    });
    return;
  }
  startArenaMatch(state, state.arenaIndex, {
    mode: state.mode,
    dateKey: state.dailyDateKey ?? undefined,
    skipIntro: true,
    arena: state.arena,
    bout: state.bout,
    loadout: state.activeLoadout,
    carryRpm: state.carryRpm,
  });
}

function prepareArena(state: GasingState, arenaIndex: number, options?: MatchOptions): void {
  const mode = options?.mode ?? 'campaign';
  Object.assign(state, roundFields());
  state.carryRpm = options?.carryRpm;
  state.bout = { ...options?.bout };
  state.mode = mode;
  state.paused = false;
  state.summary = null;
  state.events = [];

  let resolvedArenaIndex = Math.max(0, Math.min(ARENAS.length - 1, arenaIndex));
  let loadout: Loadout = { ...(options?.loadout ?? state.save.loadout) };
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
  state.arena = options?.arena ? { ...options.arena } : arenaByIndex(resolvedArenaIndex);
  if (state.bout.rivalLoadout) {
    const { crown, core, tip } = state.bout.rivalLoadout;
    const gear = computeLoadoutStats(state.bout.rivalLoadout);
    state.arena = {
      ...state.arena,
      bossCrown: crown,
      bossCore: core,
      bossTip: tip,
      bossMass: gear.mass,
      bossColor: gear.crown.primaryColor,
      bossTrim: gear.crown.trimColor,
      bossAccent: gear.crown.accentColor,
    };
  }
  if (state.bout.name) state.arena = { ...state.arena, bossName: state.bout.name };
  state.clockLimit = mode === 'versus' ? 90 : state.arena.bossPattern === 'imperial' ? 150 : 120;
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
  for (const rival of state.rivals) {
    rival.maxRpm = Math.round(rival.maxRpm * (state.bout.difficulty ?? 1));
    rival.rpm = rival.maxRpm;
    rival.aiTimer += nextRand(state) * 0.45;
    if (state.bout.openingDuel) {
      rival.aiTimer += 0.9;
      rival.counterLead = 0.4;
    }
    rival.vz += (nextRand(state) - 0.5) * 5;
    rival.vx += (nextRand(state) - 0.5) * 2.5;
    rival.specialCd = state.arena.bossPattern === 'twins' ? 2.8 : 3.6;
  }
  state.signature = mechanicHint(state);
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
  const s = seed ?? (state.seed + 7717) >>> 0;
  startArenaMatch(state, s % ARENAS.length, { mode: 'endless', seed: s, skipIntro: true });
}

export function applyBlessingAndAdvanceWave(state: GasingState, blessingId: string): void {
  if (
    state.mode !== 'endless' ||
    state.phase !== 'blessing' ||
    !state.endless.choices.some((c) => c.id === blessingId)
  )
    return;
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
    if (!isBlueprintUnlocked(save, spec.unlockArena)) {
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
    if (!isBlueprintUnlocked(save, spec.unlockArena)) {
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
  if (!isBlueprintUnlocked(save, spec.unlockArena)) {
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
  return (
    save.relics[unlockArena - 1] === 1 || save.arenaStars[unlockArena - 1] > 0 || save.unlockedArenas > unlockArena
  );
}

function pushEvent(state: GasingState, ev: GameEvent) {
  state.events.push(ev);
}

function spawnSparks(state: GasingState, x: number, z: number, count: number, color: number) {
  for (let i = 0; i < count; i++) {
    if (state.sparks.length >= 20) state.sparks.shift();
    // In Versus every spark gets a mirrored twin to avoid a spawn bias.
    const pair = state.mode === 'versus' && i % 2 === 1 ? state.sparks[state.sparks.length - 1] : null;
    const angle = nextRand(state) * Math.PI * 2;
    const spd = 2.6 + nextRand(state) * 4.4;
    state.sparks.push({
      id: state.nextId++,
      x,
      z,
      vx: pair ? -pair.vx : Math.cos(angle) * spd,
      vz: pair ? -pair.vz : Math.sin(angle) * spd,
      rpmValue: 32,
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
  color: number,
  owner = friendly ? state.player.id : 'rival'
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
    owner,
    hitIds: [],
  });
}

function executeLaunch(state: GasingState): void {
  const stats = computeLoadoutStats(state.activeLoadout);
  const c = state.launchCharge;
  const perfect = c >= state.launchSweetMin && c <= state.launchSweetMax;
  state.perfectLaunch = perfect;
  const power = 0.62 + 0.38 * Math.sin(Math.min(1, c) * Math.PI * 0.65);
  const launchSpeed = perfect ? 12.2 : 8.4 + power * 3.1;
  const startRpmRatio = perfect ? 1 : 0.67 + Math.min(c, 1.5 - c) * 0.33;

  const p = state.player;
  p.vx = Math.cos(state.launchAimAngle) * launchSpeed;
  p.vz = Math.sin(state.launchAimAngle) * launchSpeed;
  p.rpm = (state.carryRpm === undefined ? p.maxRpm : p.rpm) * startRpmRatio;
  p.momentum = perfect ? 0.5 : 0.1;
  if (perfect) {
    p.whipBoostTimer = 1.6;
    state.matchScore += 350;
    if (state.mode !== 'practice') state.save.perfectLaunches += 1;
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
    state.bannerSubtext = 'Half a bar of momentum banked';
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
  if (perfect) {
    spawnShockwave(state, p.x, p.z, 6.2, 11.5, perfect ? 1.1 : 0.6, true, stats.core.glowColor);
  }
}

function canDash(top: TopEntity) {
  return (
    top.alive &&
    !top.ringOut &&
    !top.spinOut &&
    !top.rimTimer &&
    top.dashCd <= 0 &&
    top.dashTimer <= 0 &&
    top.staggerTimer <= 0 &&
    top.whiffTimer <= 0 &&
    top.rpm > 40
  );
}

// Both seats use the same actions and exchange rules. Neutral aim normally commits
// to existing momentum. Assist changes direction only; the timing cost remains.
function controlTop(state: GasingState, top: TopEntity, sx: number, sz: number, dash: boolean, whip: boolean) {
  if (!top.alive || top.ringOut || top.spinOut) return;
  const stats = computeLoadoutStats(top);
  if (dash && canDash(top)) {
    let dx = sx,
      dz = sz;
    if (Math.hypot(dx, dz) <= 0.12) {
      const target = dashTarget(state, top);
      dx = target ? target.x - top.x : top.vx;
      dz = target ? target.z - top.z : top.vz;
      if (Math.hypot(dx, dz) < 0.1) {
        dx = top.isPlayer ? 1 : -1;
        dz = 0;
      }
    }
    const mag = Math.hypot(dx, dz);
    top.dashX = dx / mag;
    top.dashZ = dz / mag;
    top.dashConnected = false;
    top.dashCharge = top.momentum;
    top.carveBanked = false;
    top.momentum = 0;
    const speed = (13.5 + 3.8 * top.dashCharge) * Math.sqrt(stats.steer);
    top.vx = top.vx * 0.18 + top.dashX * speed;
    top.vz = top.vz * 0.18 + top.dashZ * speed;
    top.rpm -= 40;
    top.dashTimer = 0.31;
    top.dashCd = stats.dashCd;
    state.cameraShake = Math.max(state.cameraShake, 0.18);
  }
  if (!whip || top.whipCd > 0) return;
  const run = state.mode === 'endless' ? state.endless : null;
  const r = Math.hypot(top.x, top.z) || 1;
  const outward = (top.x * top.vx + top.z * top.vz) / r;
  const save = r > state.arena.bowlRadius * 0.72 && (outward > 0.6 || r > state.arena.bowlRadius * 0.85);
  const refill = (save ? 210 : 90) + (run?.whipBonus ?? 0) + (state.dailyModifier?.whipBoostBonus ?? 0);
  top.rpm = Math.min(top.maxRpm, top.rpm + refill);
  top.staggerTimer = top.whiffTimer = 0;
  top.precession *= 0.18;
  top.whipCd = stats.whipCd * (run?.whipCdMult ?? 1);
  top.whipBoostTimer = 0.85;
  if (save) {
    if (top.rimTimer > 0) {
      top.rimTimer = 0;
      state.bannerText = 'SAVED BY A THREAD!';
      state.bannerSubtext = '';
      state.bannerTimer = 0.88;
    }
    top.vx = (-top.x / r) * 11.2 + top.vx * 0.12;
    top.vz = (-top.z / r) * 11.2 + top.vz * 0.12;
    top.invulnTimer = 0.22;
    if (top.dashTimer > 0) top.dashConnected = true;
  } else {
    const v = Math.hypot(top.vx, top.vz);
    top.vx += (v > 1 ? top.vx / v : -top.z / r) * 4.8;
    top.vz += (v > 1 ? top.vz / v : top.x / r) * 4.8;
  }
  if (top.isPlayer) {
    state.whipVisualTimer = 0.44;
    state.whipVisualMode = save ? 'save' : 'boost';
    if (save) state.matchWhipSaves++;
    else state.matchWhipBoosts++;
    state.enzoLine = save
      ? state.matchWhipSaves % 2
        ? 'You owe me a new sleeve, Dora.'
        : 'I am running out of sleeves.'
      : state.matchWhipBoosts % 2
        ? 'Fresh spin! Point that thing away from me!'
        : 'One more lap on the house!';
    state.enzoLineTimer = 2;
  }
  pushEvent(state, {
    type: 'whip',
    x: top.x,
    y: top.y,
    z: top.z,
    intensity: save ? 1.15 : 1,
    label: (top.isPlayer ? '' : 'P2 ') + (save ? 'WHIP SAVE!' : 'SILK WHIP!'),
    isPlayer: top.isPlayer,
  });
}

// Classic uses the original whole-bowl targeting, including porcelain decoys.
// Nearby only locks onto real rivals within the current dash's reach.
function dashTarget(state: GasingState, top: TopEntity): TopEntity | null {
  if (state.dashAim === 'off') return null;
  const nearby = state.dashAim === 'nearby';
  return nearestRival(state, top, nearby ? 4.2 + top.momentum : Infinity, !nearby);
}

function nearestRival(
  state: GasingState,
  top: TopEntity,
  reach = Infinity,
  includeDecoys = false
): TopEntity | null {
  let best: TopEntity | null = null;
  let bestDist = Infinity;
  for (const rival of top.isPlayer ? state.rivals : [state.player]) {
    if (!rival.alive || rival.ringOut || rival.spinOut || (!includeDecoys && rival.isDecoy)) continue;
    const d = Math.hypot(rival.x - top.x, rival.z - top.z);
    if (d <= reach && d < bestDist) {
      bestDist = d;
      best = rival;
    }
  }
  return best;
}

// Apply pursuit only to ordinary steering. Dash direction still uses the
// original input and its own aim setting. Never overwrite a held direction.
function riderSteering(state: GasingState, top: TopEntity, x: number, z: number) {
  top.pursuing = false;
  if (!state.autoSteer || Math.hypot(x, z) > 0.02) return { x, z };
  const target = nearestRival(state, top);
  if (!target) return { x, z };

  // Lead a moving opponent slightly and correct sideways drift. Feeding the
  // velocity error through normal steering preserves inertia, grip and stuns.
  const dx = target.x - top.x;
  const dz = target.z - top.z;
  const distance = Math.hypot(dx, dz);
  const lead = Math.min(0.18, distance / 20);
  const tx = dx + lead * target.vx;
  const tz = dz + lead * target.vz;
  const speed = Math.min(10, 4 + distance);
  const scale = speed / Math.max(0.1, Math.hypot(tx, tz));
  top.pursuing = true;
  return { x: (tx * scale - top.vx) / 6, z: (tz * scale - top.vz) / 6 };
}

function eject(state: GasingState, top: TopEntity, outwardSpeed: number) {
  const r = Math.hypot(top.x, top.z) || 1;
  const nx = top.x / r,
    nz = top.z / r;
  state.koMethod = 'ringout';
  // RING OUT!!
  top.ringOut = true;
  top.vy = 3.8 + Math.min(4.0, Math.max(0, outwardSpeed * 0.25));
  top.vx = nx * Math.max(5.5, outwardSpeed * 1.15);
  top.vz = nz * Math.max(5.5, outwardSpeed * 1.15);
  state.hitStop = Math.max(state.hitStop, 0.09);
  state.slowMoTimer = Math.max(state.slowMoTimer, 0.45);
  state.cameraShake = Math.max(state.cameraShake, 0.9);
  if (!top.isPlayer && !top.isDecoy) {
    if (state.mode !== 'practice') state.save.totalRingOuts += 1;
    state.koMethod = 'ringout';
    state.matchScore += 650;
  }
  pushEvent(state, {
    type: 'ringout',
    x: top.x,
    y: bowlHeightAt(state.arena, top.x, top.z) + 0.4,
    z: top.z,
    intensity: 1.5,
    label: top.isPlayer ? 'RING OUT!' : 'RING-OUT KO!!',
    isPlayer: top.isPlayer,
  });
}

function updateTopPhysics(
  state: GasingState,
  top: TopEntity,
  dt: number,
  steerX: number,
  steerZ: number,
  leaning = false
): void {
  const arena = state.arena;
  const isPlayer = top.isPlayer;
  const human = isPlayer || state.mode === 'versus';
  const stats = computeLoadoutStats(top);
  const { core, tip } = stats;
  const endless = isPlayer && state.mode === 'endless' ? state.endless : null;
  const dailyMod = state.dailyModifier;

  top.dashCd = Math.max(0, top.dashCd - dt);
  top.pressure = Math.max(0, top.pressure - dt);
  top.guardTimer = Math.max(0, top.guardTimer - dt);
  top.whiffTimer = Math.max(0, top.whiffTimer - dt);
  if (top.dashTimer > 0 && top.dashTimer <= dt && !top.dashConnected && human) {
    top.rpm = Math.max(0, top.rpm - 90);
    top.whiffTimer = 0.48;
    top.precession = Math.min(1, top.precession + 0.45);
    if (top.build === 'thunder') top.whipCd = Math.max(1.5, top.whipCd + 0.8);
    if (top.isPlayer) {
      state.matchWhiffs++;
      state.comboTimer = state.comboStreak = 0;
    }
    pushEvent(state, {
      type: 'whiff',
      x: top.x,
      y: top.y,
      z: top.z,
      intensity: 0.55,
      label: 'MISS −90',
      isPlayer,
    });
  }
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

  if (top.rimTimer > 0) {
    top.rimTimer = Math.max(0, top.rimTimer - dt);
    top.spinAngle += (top.rpm / 60) * dt;
    if (!top.rimTimer) eject(state, top, top.rimImpulse);
    return;
  }
  const r = Math.hypot(top.x, top.z);
  const invR = r > 0.001 ? 1 / r : 0;

  // 1. Concave bowl gravitational pull toward center
  const slopeMult = (dailyMod ? dailyMod.slopeMult : 1) * tip.slopeAccelMult;
  const slopeForce = arena.bowlDepth * 5.2 * (r / arena.bowlRadius) * slopeMult;
  let ax = -top.x * invR * slopeForce;
  let az = -top.z * invR * slopeForce;

  // Bank angular travel around the spindle, not distance in a straight line.
  // Lean trades stability for grip and a quicker turn. Release to settle the top
  // before it takes a hit; excess precession diffuses steering and raises recoil.
  const steerMag = Math.hypot(steerX, steerZ);
  const driving = steerMag > 0.02 && top.staggerTimer <= 0 && top.whiffTimer <= 0 && !top.dashTimer;
  const leanTarget = leaning && driving ? 1 : 0;
  top.lean += (leanTarget - top.lean) * Math.min(1, dt * 10);
  const tangential = (top.x * top.vz - top.z * top.vx) * invR;
  const carving = driving && r > 2.2 && r < arena.bowlRadius * 0.93 && Math.abs(tangential) > 3.8;
  const spring = state.bout.modifier === 'spring' ? 1.28 : 1;
  if (carving) {
    const bank = Math.min(12, Math.abs(tangential)) * dt * (0.034 + top.lean * 0.054) * spring;
    if (isPlayer && !top.carveBanked && top.momentum + bank >= 0.65) {
      state.matchCarves++;
      top.carveBanked = true;
    }
    top.momentum = Math.min(1, top.momentum + bank);
    if (top.build === 'lotus') top.rpm = Math.min(top.maxRpm, top.rpm + 24 * dt);
  } else {
    top.momentum = Math.max(0, top.momentum - dt * 0.12);
  }
  const instability = (top.lean * (carving ? 0.46 : 0.21)) / stats.stability - 0.19;
  top.precession = Math.min(1, Math.max(0, top.precession + instability * dt));
  if (driving) {
    const sx = steerX / Math.max(1, steerMag);
    const sz = steerZ / Math.max(1, steerMag);
    const accel =
      (human ? 18.6 : 12.6) *
      stats.steer *
      (top.whipBoostTimer > 0 ? 1.22 : 1) *
      (1 + top.lean * 0.78) *
      (1 - 0.26 * top.precession) *
      spring;
    ax += sx * accel;
    az += sz * accel;
  }

  // 3. Arena-specific physics fields!
  let extraRpmDrain = 0;
  let extraDrag = 1;

  if (arena.hazard === 'whirlpool' && r > 0.6) {
    // Counterclockwise glazed whirlpool current
    const swirl = 5.4 * (1 - Math.min(0.75, r / arena.bowlRadius) * 0.45);
    ax += -top.z * invR * swirl;
    az += top.x * invR * swirl;
    if (r < 3.5 && carving) {
      top.rpm = Math.min(top.maxRpm, top.rpm + 22 * dt);
    }
  } else if (arena.hazard === 'monsoon') {
    const surge = state.tideTimer < 0.8;
    const current =
      (surge ? 16 : 3.5) * (core.hazardResist ? 0.25 : 1) * (state.mode === 'versus' && !isPlayer ? -1 : 1);
    ax += Math.cos(state.tideAngle) * current;
    az += Math.sin(state.tideAngle) * current;
    for (const pud of state.puddles) {
      if (Math.hypot(top.x - pud.x, top.z - pud.z) < pud.radius + top.radius * 0.4) {
        if (!core.hazardResist && top.dashTimer <= 0) {
          extraDrag = 1.65;
          extraRpmDrain += surge ? 85 : 38;
        }
      }
    }
  } else if (arena.hazard === 'astrolabe') {
    // Rotating inner brass ring (r between 2.3 and 6.2)
    if (r >= 2.3 && r <= 6.2) {
      const ringSpeed = 5.8;
      // Clockwise tangential impulse
      ax += top.z * invR * ringSpeed;
      az += -top.x * invR * ringSpeed;
      // Riding with the ring builds spin!
      const align = top.vx * (top.z * invR) + top.vz * (-top.x * invR);
      if (align > 3.8 && carving) {
        top.rpm = Math.min(top.maxRpm, top.rpm + 21 * dt);
      }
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

  if (state.magnetActive && isPlayer && top.dashTimer <= 0) {
    const source = state.rivals[0];
    const dx = source.x - top.x,
      dz = source.z - top.z;
    const metal = top.crown === 'astrolabe' || top.core === 'lodestone' || top.tip === 'spike';
    const force =
      ((metal ? 24 : top.crown === 'porcelain' ? 10 : 16) * state.polarity) / (Math.hypot(dx, dz) || 1);
    ax += dx * force;
    az += dz * force;
  }

  // Integrate velocity with smooth floor drag
  const baseDrag = (1.05 + top.lean * 0.91) * tip.dragMult * extraDrag;
  top.vx += ax * dt;
  top.vz += az * dt;
  const damp = Math.exp(-baseDrag * dt);
  top.vx *= damp;
  top.vz *= damp;

  const maxSpeed = 19;
  const spd = Math.hypot(top.vx, top.vz);
  if (spd > maxSpeed) {
    const s = maxSpeed / spd;
    top.vx *= s;
    top.vz *= s;
  }

  // Downhill slope carving converts inward momentum into RPM!
  const inwardVel = r > 0.4 ? -(top.x * top.vx + top.z * top.vz) * invR : 0;
  if (inwardVel > 1.2 && r > 2.2 && driving) {
    const downhillBonus = inwardVel * 5.4 * stats.downhillGain;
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
          if (tip.bounceRpmGain > 0 && vn < -4 && !top.staggerTimer && (human || carving)) {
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
    // Gaps reward lining up a shot. Elsewhere a target must be unstable
    // first. AI cannot eliminate itself by lunging through a gap at full RPM.
    const spin = top.rpm / top.maxRpm;
    const shaken = top.staggerTimer > 0 || top.whiffTimer > 0;
    const grip =
      (human ? stats.rimGrip : Math.max(1, stats.rimGrip)) *
      (top.build === 'debt' ? 0.75 + spin * 0.25 : 1) *
      (0.85 + spin * 0.62) *
      (1 - top.precession * 0.32);
    const threshold = (inGap ? 10.8 : 16.5 + arena.rimLipHeight * 3.2) * grip * (shaken ? 0.82 : 1);
    const anchored = !human && !top.isDecoy && top.aiPhase < (arena.bossPattern === 'imperial' ? 3 : 2);
    const protectedBoss = !human && (!shaken || top.armor > 0 || anchored);
    const cushioned = top.rimShield && outwardSpeed > 7;
    if (cushioned) {
      top.rimShield = false;
      top.staggerTimer = top.whiffTimer = top.precession = 0;
      pushEvent(state, {
        type: 'guard',
        x: top.x,
        y: top.y,
        z: top.z,
        intensity: 1,
        label: 'BUFFALO GUARD!',
        isPlayer,
      });
    }
    if (anchored && shaken && outwardSpeed > threshold) {
      pushEvent(state, { type: 'guard', x: top.x, y: top.y, z: top.z, intensity: 0.85, label: 'RIM GUARD' });
    }
    if (!cushioned && !protectedBoss && outwardSpeed > threshold && (inGap || shaken || spin < 0.3)) {
      if (human && top.whipCd <= 0) {
        // Freeze the skid on the lip for about 380ms in wall time. The save
        // still costs your whip, so burning it for a boost has real stakes.
        top.rimTimer = 0.105;
        top.rimImpulse = outwardSpeed;
        state.slowMoTimer = 0.4;
        state.bannerText = (state.mode === 'versus' ? (isPlayer ? 'P1 · ' : 'P2 · ') : '') + 'WHIP NOW!';
        state.bannerSubtext = 'Last chance to save';
        state.bannerTimer = 0.45;
      } else eject(state, top, outwardSpeed);
      return;
    }

    // Solid rim bounce!
    top.x = nx * rimLimit;
    top.z = nz * rimLimit;
    if (outwardSpeed > 0) {
      top.vx -= 1.68 * outwardSpeed * nx;
      top.vz -= 1.68 * outwardSpeed * nz;
      if (cushioned || (tip.bounceRpmGain > 0 && outwardSpeed > 5 && !shaken && (human || carving))) {
        top.rpm = Math.min(top.maxRpm, top.rpm + tip.bounceRpmGain);
      } else {
        top.rpm = Math.max(0, top.rpm - outwardSpeed * (shaken ? 4.8 : 2.2));
      }
    }
  }

  top.y = bowlHeightAt(arena, top.x, top.z);

  // Passive spin decay
  const decayMult =
    stats.rpmDecayMult *
    (endless?.decayMult ?? 1) *
    (state.bout.modifier === 'thin-air' ? 1.6 : 1) *
    (dailyMod ? dailyMod.rpmDecayMult : 1);
  const passiveDrain = (human ? 24 : 13) * decayMult + extraRpmDrain;
  top.rpm = Math.max(0, top.rpm - passiveDrain * dt);

  // Visual spin & gyroscopic tilt / wobble
  const angularSpeed = (top.rpm / 60) * 1.45;
  top.spinAngle = (top.spinAngle + angularSpeed * dt) % (Math.PI * 200);

  const stability = stats.stability;
  const lowSpinFactor = top.rpm < 500 ? (500 - top.rpm) / 500 : 0;
  top.wobble = top.precession * 0.34 + (lowSpinFactor * 0.55) / stability + (top.staggerTimer > 0 ? 0.35 : 0);

  const targetTiltX =
    top.vz * (0.026 + top.lean * 0.015) + Math.sin(state.elapsed * 11 + top.spinAngle * 0.05) * top.wobble;
  const targetTiltZ =
    -top.vx * (0.026 + top.lean * 0.015) + Math.cos(state.elapsed * 11 + top.spinAngle * 0.05) * top.wobble;
  top.tiltX += (targetTiltX - top.tiltX) * Math.min(1, dt * 10);
  top.tiltZ += (targetTiltZ - top.tiltZ) * Math.min(1, dt * 10);
}

// Resolve all damage sources simultaneously, including post-physics waves.
// Imperial transitions cannot be skipped even by a fully blessed Endless build.
function checkSpin(state: GasingState, top: TopEntity) {
  if (!top.alive || top.ringOut || top.spinOut) return;
  if (!top.isPlayer && state.mode !== 'versus' && state.arena.bossPattern === 'imperial' && top.aiPhase < 3) {
    top.rpm = Math.max(top.rpm, top.maxRpm * (top.aiPhase === 1 ? 0.66 : 0.33));
  }
  // Spin-out KO!
  if (top.rpm <= 1) {
    top.rpm = 0;
    top.spinOut = true;
    if (!top.isDecoy) state.koMethod = 'spinout';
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

export function counterWindow(top: TopEntity): boolean {
  if (!top.alive || top.ringOut || top.spinOut || top.isDecoy || top.staggerTimer > 0 || top.guardTimer > 0)
    return false;
  return (
    (top.aiState === 'windup' && top.aiTimer <= top.counterLead) || (top.aiState === 'lunge' && top.aiTimer >= 0.4)
  );
}

// Show a single cue even when the twins wind up together.
export function counterTarget(state: GasingState) {
  const { player } = state;
  if (state.phase !== 'duel' || state.mode === 'versus' || state.paused || !canDash(player)) return null;
  let target: TopEntity | null = null;
  let distance = Infinity;
  for (const top of state.rivals) {
    if (!counterWindow(top)) continue;
    const d = Math.hypot(top.x - player.x, top.z - player.z);
    if (d < distance) {
      distance = d;
      target = top;
    }
  }
  return target;
}

function recover(boss: TopEntity, seconds: number) {
  boss.aiState = 'recover';
  boss.aiTimer = seconds;
  boss.dashTimer = boss.guardTimer = boss.telegraphTimer = 0;
  boss.telegraphKind = 'none';
}

function heatArmor(state: GasingState, boss: TopEntity) {
  return state.arena.bossPattern === 'kilnwave' || (state.arena.bossPattern === 'imperial' && boss.aiPhase === 3);
}

function overheat(state: GasingState, boss: TopEntity) {
  recover(boss, 1.8);
  boss.heat = 1;
  boss.precession = 1;
  pushEvent(state, { type: 'break', x: boss.x, y: boss.y, z: boss.z, intensity: 1.25, label: 'OVERHEATED!' });
}

function saveCombo(state: GasingState) {
  state.comboStreak++;
  state.comboTimer = 4.2;
  state.bestMatchCombo = Math.max(state.comboStreak, state.bestMatchCombo);
  if (state.mode !== 'practice') state.save.bestCombo = Math.max(state.save.bestCombo, state.comboStreak);
  if (state.comboStreak >= 3) state.matchScore += state.comboStreak * 45;
}

// Effective damage scales independently of a master's gear. Squall and
// Kiln use low-grip tips and are vulnerable at the rim; the twins split
// incoming and outgoing pressure across two separate spindles.
const DAMAGE_SCALE: Record<ArenaSpec['bossPattern'], number> = {
  mortar: 0.79,
  decoy: 0.58,
  squall: 0.47,
  magnet: 0.92,
  kilnwave: 0.58,
  twins: 0.88,
  imperial: 0.49,
};

// Resolve a strike from a snapshot. Both sides must see the same pre-hit
// velocities, boost timers, lean, armour and RPM, even for simultaneous dashes.
function strike(state: GasingState, from: TopEntity, to: TopEntity, nx: number, nz: number, speed: number) {
  const human = from.isPlayer || state.mode === 'versus';
  const vsAI = to !== state.player && state.mode !== 'versus';
  const gear = computeLoadoutStats(from);
  const run = from.isPlayer && state.mode === 'endless' ? state.endless : null;
  const facing = from.dashX * nx + from.dashZ * nz;
  const dashing = from.dashTimer > 0 && facing > 0.6;
  const carve = dashing && from.dashCharge >= 0.65;
  const counter = vsAI && dashing && facing > 0.73 && counterWindow(to);
  const guard = vsAI && to.guardTimer > 0 && !carve;
  const committed = !human && from.aiState === 'lunge';
  const pressing = from.vx * nx + from.vz * nz;
  const active = dashing || committed || (from.whipBoostTimer > 0 && pressing > 4);
  const open = to.staggerTimer > 0 || to.whiffTimer > 0 || to.heat === 1;
  const force = Math.min(20, speed);
  const boosted = (from.blazeTimer > 0 ? 1.24 : 1) * (from.whipBoostTimer > 0 ? 1.12 : 1);
  const debt = from.build === 'debt' ? 1 + 0.55 * (1 - from.rpm / from.maxRpm) : 1;
  const charged = dashing ? 1 + 0.5 * from.dashCharge : 1;
  // Fast but badly aimed impacts deflect; only an aligned spindle drives through.
  const base = counter
    ? 185 + force * 3 + (run?.counterBonus ?? 0)
    : committed
      ? 105 + force * 4
      : dashing
        ? 42 + force * 2.8
        : 12 + Math.max(0, pressing) * 2.3 + force * 0.75;
  const plating = vsAI && (to.armor > 0 || (heatArmor(state, to) && to.heat < 1));
  const pierce = counter || carve;
  const braced = vsAI && (to.aiState === 'windup' || to.aiState === 'special');
  const resistance = guard ? 0.05 : plating ? (pierce ? 0.72 : 0.32) : braced && !pierce ? 0.38 : 1;
  const resilience = vsAI
    ? DAMAGE_SCALE[state.arena.bossPattern]
    : !human && state.arena.bossPattern === 'twins'
      ? 0.86
      : 1;
  const damage =
    (base *
      resilience *
      charged *
      boosted *
      debt *
      (run?.stealMult ?? 1) *
      gear.clashSteal *
      (open ? 1.34 : 1) *
      (1 + to.precession * 0.36) *
      resistance) /
    Math.sqrt(crownById(to.crown).stabilityBonus);
  const power =
    (committed ? 4.8 : counter ? 8.6 : dashing ? 4.2 : 0) *
    gear.knockback *
    (run?.knockbackMult ?? 1) *
    boosted *
    charged *
    (1 + to.precession * 0.28);
  const ghost = from.build === 'ghost' && dashing && facing < 0.94;
  const steal =
    active && !guard && human ? Math.min(88, damage * 0.22) + (counter ? 95 : 0) + (ghost ? 60 : 0) : 0;
  return { damage, power, steal, active, dashing, carve, counter, guard, committed, gear };
}

type Strike = ReturnType<typeof strike>;

function applyHit(
  state: GasingState,
  top: TopEntity,
  opponent: TopEntity,
  own: Strike,
  incoming: Strike,
  nx: number,
  nz: number,
  impulse: number
) {
  const isCPU = !top.isPlayer && state.mode !== 'versus';
  const deflect = own.counter || incoming.guard;
  const blocked = own.guard || incoming.counter;
  const mult = (state.dailyModifier?.knockbackMult ?? 1) * (state.bout.modifier === 'brass' ? 1.28 : 1);
  const ram = ((impulse + incoming.power + (blocked ? 6 : 0)) * mult) / top.mass;
  // Retain tangent speed on a glancing hit. A parry eliminates most recoil.
  const push = deflect ? ram * 0.46 : ram * (own.dashing && !blocked ? 0.82 : 1);
  top.vx -= nx * push;
  top.vz -= nz * push;
  // An early dash into Pip's guard still bounces off, without the extra RPM loss.
  const practiceDash = state.bout.openingDuel && own.dashing && own.guard;
  const penalty = blocked && !practiceDash ? 90 : 0;
  const loss = deflect ? 0 : (incoming.damage + penalty) * (own.dashing && !blocked ? 0.48 : 1);
  top.rpm = Math.min(top.maxRpm, Math.max(0, top.rpm + own.steal - loss));
  top.invulnTimer = 0.24;
  top.clashCount++;
  if (own.dashing || own.committed) top.dashConnected = true;
  if (own.counter && top.build === 'thunder') top.dashCd = top.dashTimer = 0;
  if (isCPU && incoming.dashing && !incoming.carve && !incoming.counter) {
    // After two rushed attacks in succession, telegraph a guard. A carved
    // attack can break through; waiting it out leaves the next lunge open.
    if (top.pressure > 0 && top.aiState === 'orbit') top.guardTimer = 1.48;
    top.pressure = 1.76;
  }
  const braced = isCPU && (top.aiState === 'windup' || top.aiState === 'special');
  if (blocked || (incoming.active && !deflect && !own.dashing && (!braced || incoming.counter))) {
    top.staggerTimer = incoming.counter ? 1.18 : blocked ? 0.64 : incoming.carve ? 0.56 : 0.27;
    top.precession = Math.min(1, top.precession + (blocked || incoming.carve ? 0.55 : 0.23));
    if (isCPU) {
      if (heatArmor(state, top) && incoming.counter) overheat(state, top);
      else if (top.heat !== 1 && (incoming.counter || incoming.carve)) recover(top, top.staggerTimer + 0.28);
    }
  }
  if (isCPU && incoming.dashing && !incoming.guard && top.armor > 0) {
    top.armor = Math.max(0, top.armor - (incoming.carve || incoming.counter ? 2 : 1));
    state.matchBreaks++;
    pushEvent(state, {
      type: 'break',
      x: top.x,
      y: top.y,
      z: top.z,
      intensity: 1.15,
      label: top.armor ? 'PLATE CRACKED' : 'CORE EXPOSED!',
    });
  }
  const core = own.gear.core;
  if (own.active) top.activeHits++;
  if (core.clashShockwaveEvery && own.active && top.activeHits % core.clashShockwaveEvery === 0) {
    spawnShockwave(
      state,
      (top.x + opponent.x) / 2,
      (top.z + opponent.z) / 2,
      7.2,
      13.5,
      1.25,
      !isCPU,
      core.glowColor,
      top.id
    );
  }
}

function resolveTopCollision(state: GasingState, a: TopEntity, b: TopEntity): void {
  if (a.rimTimer || b.rimTimer || !a.alive || !b.alive || a.ringOut || b.ringOut || a.spinOut || b.spinOut) return;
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
    player.dashConnected = true;
    player.rpm = Math.min(player.maxRpm, player.rpm + 85);
    state.matchMirrors++;
    state.matchScore += 180;
    state.cameraShake = Math.max(state.cameraShake, 0.32);
    pushEvent(state, {
      type: 'decoy_break',
      x: decoy.x,
      y: decoy.y + 0.4,
      z: decoy.z,
      intensity: 0.9,
      label: 'MIRROR SHATTER +85 RPM!',
      isPlayer: true,
    });
    return;
  }

  const speed = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (speed <= 0) return;
  const impulse = (1.68 * Math.max(3.5, speed)) / (1 / a.mass + 1 / b.mass);
  if (!a.isPlayer || a.invulnTimer > 0 || b.invulnTimer > 0 || speed < 1.2) {
    a.vx -= (nx * impulse) / a.mass;
    a.vz -= (nz * impulse) / a.mass;
    b.vx += (nx * impulse) / b.mass;
    b.vz += (nz * impulse) / b.mass;
    return;
  }
  const first = strike(state, a, b, nx, nz, speed);
  const second = strike(state, b, a, -nx, -nz, speed);
  if (first.active && b.heat === 1) state.matchOverheats++;
  applyHit(state, a, b, first, second, nx, nz, impulse);
  applyHit(state, b, a, second, first, -nx, -nz, impulse);

  const mx = (a.x + b.x) / 2,
    mz = (a.z + b.z) / 2;
  const my = bowlHeightAt(state.arena, mx, mz) + 0.45;
  if (first.active && !first.guard) {
    saveCombo(state);
    if (first.carve) state.matchCarveHits++;
    if (state.tideTimer < 0.8) state.matchSurges++;
  }
  state.matchClashes++;
  if (state.mode !== 'practice') state.save.totalClashes++;
  state.matchScore += Math.round(first.damage * 0.8);
  if (first.counter) {
    state.matchCounters++;
    if (state.mode !== 'practice') state.save.totalCounters++;
    state.matchScore += 420;
    state.slowMoTimer = 0.26;
    state.bannerText = 'CLANG COUNTER!';
    state.bannerSubtext = a.build === 'thunder' ? 'Thunder Needle · dash reset!' : 'Staggered · strike again!';
    state.bannerTimer = 0.95;
    state.enzoLine = [
      'Heard that one from the next postcode!',
      'I felt that in both whiskers.',
      'The neighbours are keeping score now.',
      'Do it again. I blinked.',
    ][(state.matchCounters - 1) % 4];
    state.enzoLineTimer = 2.2;
  }
  if (first.guard) {
    state.comboTimer = state.comboStreak = 0;
    state.enzoLine = 'See the shield? Bank a carve or hold off!';
    state.enzoLineTimer = 2;
  }
  state.hitStop = Math.max(state.hitStop, first.counter ? 0.105 : speed > 9 ? 0.055 : 0.03);
  state.cameraShake = Math.max(state.cameraShake, first.counter ? 0.82 : Math.min(0.65, speed / 18));
  if (state.arena.hazard === 'gong' && speed > 4.2) {
    spawnShockwave(state, mx, mz, state.arena.bowlRadius * 0.95, 10.5, 1, false, 0xffd257, 'gong');
    pushEvent(state, { type: 'gongwave', x: mx, y: my, z: mz, intensity: first.counter ? 1.4 : 0.9 });
  }
  if (speed > 5.2) spawnSparks(state, mx, mz, first.counter ? 4 : 2, first.counter ? 0xffe066 : 0xffaa44);
  pushEvent(state, {
    type: first.counter ? 'counter' : first.guard ? 'guard' : 'clash',
    x: mx,
    y: my,
    z: mz,
    intensity: first.counter ? 1.5 : Math.min(1.25, speed / 11),
    label: first.counter
      ? 'CLANG COUNTER!'
      : first.guard
        ? 'PARRIED!'
        : first.carve || second.carve
          ? 'CARVE STRIKE!'
          : speed > 10
            ? 'HEAVY CLASH!'
            : undefined,
    isPlayer: first.active,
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

  const pattern = arena.bossPattern;
  const imperial = pattern === 'imperial';
  const { style, difficulty = 1, plus, openingDuel } = state.bout;
  const dx = player.x - boss.x,
    dz = player.z - boss.z;
  const dist = Math.hypot(dx, dz) || 1;
  const r = Math.hypot(boss.x, boss.z) || 1;
  const centre = { steerX: -boss.x / r, steerZ: -boss.z / r };
  const wait = { steerX: 0, steerZ: 0 };
  const threshold = imperial ? (boss.aiPhase === 1 ? 0.66 : 0.33) : 0.52;
  const pace =
    (0.82 + arena.bossAggression * 0.24) *
    Math.sqrt(difficulty) *
    (plus ? 1.07 : 1) *
    (boss.aiPhase === 1 ? 1 : boss.aiPhase === 2 ? 1.1 : 1.2);
  if (boss.aiPhase < (imperial ? 3 : 2) && boss.rpm <= boss.maxRpm * threshold) {
    boss.aiPhase = boss.aiPhase === 1 ? 2 : 3;
    boss.rpm = imperial ? boss.maxRpm * (threshold + 0.09) : boss.rpm + boss.maxRpm * 0.07;
    boss.specialCd = 0.2;
    boss.armor = 0;
    boss.staggerTimer = 0;
    boss.invulnTimer = 0.52;
    boss.precession = boss.heat = 0;
    recover(boss, 0.66);
    boss.vx = centre.steerX * 6;
    boss.vz = centre.steerZ * 6;
    state.magnetActive = state.twinTetherActive = false;
    state.cameraShake = Math.max(state.cameraShake, 0.55);
    state.bannerText = imperial
      ? boss.aiPhase === 2
        ? 'II · POLES REVERSED'
        : 'III · FIRE & BRASS'
      : arena.bossName.toUpperCase() + ' AWAKENS!';
    state.bannerSubtext = boss.aiPhase === 3 ? 'Evade his charge · strike the glowing core' : arena.phase2Line;
    state.bannerTimer = 2.3;
    state.enzoLine = mechanicHint(state);
    state.enzoLineTimer = 3.2;
    if (!openingDuel) spawnShockwave(state, boss.x, boss.z, 6.8, 10, 1.1, false, boss.accentColor);
    pushEvent(state, {
      type: 'phase2',
      x: boss.x,
      y: boss.y + 0.5,
      z: boss.z,
      intensity: 1.3,
      label: boss.aiPhase === 2 ? 'PHASE II!' : 'PHASE III!',
      isPlayer: false,
    });
    return centre;
  }
  // Ordinary hitstun pauses movement. It must not refresh a missed
  // charge's vulnerable window indefinitely through a string of dashes.
  if (boss.staggerTimer > 0 && boss.heat !== 1) return wait;
  boss.aiTimer -= dt;
  boss.specialCd -= dt * (state.bout.modifier === 'flux' ? 1.55 : 1);
  boss.telegraphTimer = Math.max(0, boss.telegraphTimer - dt);
  const sentinel = pattern === 'mortar' || style === 'sentinel';
  const twin = pattern === 'twins' && state.rivals.find((t) => t !== boss && t.alive && !t.ringOut && !t.spinOut);
  const magnet = pattern === 'magnet' || (imperial && boss.aiPhase === 2);
  const fiery = heatArmor(state, boss);

  if (boss.aiState === 'orbit' && boss.specialCd <= 0) {
    boss.specialCd = (boss.aiPhase === 1 ? 6.1 : 4.8) / pace;
    if (pattern === 'decoy') {
      state.rivals = state.rivals.filter((t) => !t.isDecoy || (t.alive && !t.ringOut && !t.spinOut));
      const existingDecoys = state.rivals.filter((t) => t.isDecoy).length;
      if (existingDecoys < 2) {
        for (let k = 0; k < 2 - existingDecoys; k++) {
          let a = nextRand(state) * Math.PI * 2;
          // Avoid dropping a mirror directly on either rider or its sibling.
          for (let n = 0; n < 8; n++) {
            const x = Math.cos(a) * 4.5,
              z = Math.sin(a) * 4.5;
            if ([player, ...state.rivals].every((t) => Math.hypot(t.x - x, t.z - z) > 2.6)) break;
            a += Math.PI / 4;
          }
          const x = Math.cos(a) * 4.5;
          const z = Math.sin(a) * 4.5;
          state.rivals.push({
            ...boss,
            id: `decoy-${state.nextId++}`,
            name: 'Porcelain Mirror',
            isDecoy: true,
            armor: 0,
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
    } else if (magnet || fiery) {
      boss.aiState = 'special';
      boss.aiTimer = magnet ? 2.1 : 1.08;
      boss.telegraphKind = magnet ? 'magnet' : 'ring';
      boss.telegraphTimer = boss.telegraphMax = boss.aiTimer;
      boss.vx *= 0.2;
      boss.vz *= 0.2;
      if (magnet) {
        state.polarity = 1;
        state.magnetActive = true;
        state.magnetTimer = boss.aiTimer;
      } else boss.heat = 0.65;
      return wait;
    } else if (twin && boss.twinIndex === 0 && twin.staggerTimer <= 0 && dist > 2.2) {
      // Both ends hold station. The line is live for the full scissor tell.
      state.twinTetherActive = true;
      for (const t of [boss, twin]) {
        t.aiState = 'windup';
        t.aiTimer = t.telegraphTimer = t.telegraphMax = 1.65;
        t.telegraphKind = 'scissor';
        t.aiTargetX = player.x;
        t.aiTargetZ = player.z;
        t.guardTimer = 0;
      }
      return wait;
    } else if (pattern === 'squall') {
      state.tideTimer = 0.76;
      boss.aiTimer = 0;
    }
  }
  if (boss.aiState === 'special') {
    if (magnet && boss.aiTimer < 0.84) state.polarity = -1;
    if (boss.aiTimer <= 0) {
      state.magnetActive = false;
      const rings = fiery && boss.aiPhase > 1 ? 2 : 1;
      for (let i = 0; i < rings; i++) {
        spawnShockwave(
          state,
          boss.x,
          boss.z,
          arena.bowlRadius * 1.42,
          8.4 + i * 4.2,
          1.1,
          false,
          magnet ? 0x9b87ff : 0xff6229
        );
      }
      boss.telegraphKind = 'none';
      boss.aiState = 'orbit';
      boss.aiTimer = 0.48;
    }
    return { steerX: centre.steerX * 0.45, steerZ: centre.steerZ * 0.45 };
  }

  if (boss.aiState === 'orbit') {
    if (boss.aiTimer <= 0 || (player.whiffTimer > 0.3 && dist < 6 && !sentinel)) {
      // The timing varies with stance, pattern and phase. A committed lunge
      // stops tracking at the flash, so moving perpendicular beats it cleanly.
      boss.aiState = 'windup';
      const quick = player.whiffTimer > 0.3 || pattern === 'squall' || style === 'hunter';
      const duration = openingDuel ? 1 : (quick ? 0.58 : sentinel ? 0.94 : 0.82) / pace;
      boss.aiTimer = boss.telegraphTimer = boss.telegraphMax = duration;
      boss.telegraphKind = 'lunge';
      boss.aiTargetX = player.x + player.vx * 0.17;
      boss.aiTargetZ = player.z + player.vz * 0.17;
      boss.guardTimer = openingDuel ? 0 : Math.min(duration - 0.31, sentinel ? duration : boss.guardTimer);
      boss.attackCount++;
      return wait;
    }
    if (r > arena.bowlRadius * 0.76) return centre;
    const direction = (boss.twinIndex === 0 ? 1 : -1) * (style === 'trickster' && boss.attackCount % 2 ? -1 : 1);
    const orbit = (sentinel ? 0.54 : 0.76) * direction;
    const chase =
      style === 'hunter' || player.whiffTimer > 0 || dist > 8 ? 1 : sentinel ? (dist - 5) * 0.22 : 0.44;
    return { steerX: (dx * chase - dz * orbit) / dist, steerZ: (dz * chase + dx * orbit) / dist };
  }

  if (boss.aiState === 'windup') {
    boss.vx *= Math.exp(-6.5 * dt);
    boss.vz *= Math.exp(-6.5 * dt);
    if (boss.aiTimer > boss.counterLead) {
      boss.aiTargetX = player.x + player.vx * 0.22;
      boss.aiTargetZ = player.z + player.vz * 0.22;
    }
    if (boss.aiTimer <= 0) {
      const lx = boss.aiTargetX - boss.x,
        lz = boss.aiTargetZ - boss.z;
      const len = Math.hypot(lx, lz) || 1;
      const speed = openingDuel ? 12 : (12.8 + 2.4 * pace) * (pattern === 'squall' ? 1.18 : 1);
      boss.dashX = lx / len;
      boss.dashZ = lz / len;
      boss.vx = speed * boss.dashX;
      boss.vz = speed * boss.dashZ;
      boss.dashTimer = 0.48;
      boss.dashConnected = false;
      boss.aiState = 'lunge';
      boss.aiTimer = 0.56;
      boss.telegraphKind = 'lunge';
      boss.telegraphTimer = 0.16;
      if (fiery) boss.heat = 0.88;
    }
    return wait;
  }
  if (boss.aiState === 'lunge') {
    if (boss.aiTimer <= 0) {
      if (fiery && !boss.dashConnected) overheat(state, boss);
      else {
        boss.heat = 0;
        recover(boss, (boss.dashConnected ? 0.55 : 0.95) / pace);
      }
    }
    return wait;
  }
  if (boss.aiTimer <= 0) {
    boss.aiState = 'orbit';
    boss.aiTimer = (1.32 + nextRand(state) * 0.52) / pace;
    boss.heat = 0;
    if (sentinel || style === 'trickster' || (plus && boss.attackCount % 2 === 1)) {
      boss.guardTimer = sentinel ? boss.aiTimer * 0.75 : 0.48;
    }
  }
  return centre;
}

function mechanicHint(state: GasingState) {
  const boss = state.rivals.find((t) => !t.isDecoy && t.alive && !t.ringOut && !t.spinOut);
  if (state.mode === 'versus') return 'First to two wins';
  if (!boss) return '';
  if (state.twinTetherActive) return 'Dash through the tether!';
  if (state.magnetActive) return state.polarity === 1 ? 'Pull · steer away' : 'Push · steer inward';
  if (boss.guardTimer > 0) return 'Guard · bank a carve or wait';
  if (boss.heat === 1) return 'Core exposed · hit now!';
  if (state.rivals.some(counterWindow))
    return canDash(state.player) ? 'Flash! Dash into the strike' : 'Dodge the charge';
  if (boss.telegraphKind === 'ring') return 'Dash through the fire rings';
  if (boss.armor > 0) return 'Crack the plates · ' + boss.armor + ' left';
  if (boss.staggerTimer > 0) return 'Staggered · drive into a gap';
  if (state.tideTimer < 0.8)
    return state.arena.hazard === 'monsoon' ? 'Thunder! Cut across the current' : 'Thunder! Dodge the rush';
  if (heatArmor(state, boss)) return 'Dodge a charge to expose the core';
  switch (state.arena.bossPattern) {
    case 'kilnwave':
      return 'Dodge a charge to expose the core';
    case 'mortar':
      return state.bout.openingDuel ? 'Aim at Pip · Dash on gold' : 'Wait for the flash to counter';
    case 'decoy':
      return 'Shatter mirrors for +85 RPM';
    case 'squall':
      return state.arena.hazard === 'monsoon' ? 'Stay clear of the puddles' : 'Sidestep the rush';
    case 'magnet':
      return state.arena.hazard === 'astrolabe' ? 'Ride the brass ring clockwise' : 'Brace for a magnetic pull';
    case 'twins':
      return state.rivals.every((t) => t.alive && !t.ringOut && !t.spinOut)
        ? 'Cut the tether to stun both'
        : 'One left · drive them out';
    case 'imperial':
      return 'Polarity · brace for reversal';
  }
}

// The tether is the segment between the two moving tops. Test both a thin
// band and frame-to-frame crossings to avoid tunneling at boosted dash speeds.
function checkTether(state: GasingState, oldX: number, oldZ: number) {
  if (!state.twinTetherActive) return;
  const [a, b] = state.rivals;
  if (!a || !b || [a, b].some((t) => !t.alive || t.ringOut || t.spinOut || t.telegraphKind !== 'scissor')) {
    state.twinTetherActive = false;
    return;
  }
  const p = state.player;
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const along = ((p.x - a.x) * dx + (p.z - a.z) * dz) / len;
  const cross = ((p.x - a.x) * dz - (p.z - a.z) * dx) / len;
  const old = ((oldX - a.x) * dz - (oldZ - a.z) * dx) / len;
  if (along <= 0.5 || along >= len - 0.5 || (Math.abs(cross) > 0.3 && old * cross > 0)) return;
  if (p.dashTimer && Math.abs(p.dashX * dz - p.dashZ * dx) / len > 0.3) {
    state.twinTetherActive = false;
    for (const t of [a, b]) {
      recover(t, 2.2);
      t.staggerTimer = 1.5;
      t.precession = 0.9;
      t.rpm = Math.max(0, t.rpm - 130);
    }
    p.dashConnected = true;
    p.dashCd = 0.18;
    p.invulnTimer = 0.22;
    state.matchCuts++;
    p.rpm = Math.min(p.maxRpm, p.rpm + 125);
    state.matchScore += 500;
    state.hitStop = 0.09;
    state.slowMoTimer = 0.18;
    state.bannerText = 'TETHER CUT!';
    state.bannerSubtext = 'Both stunned · +125 RPM!';
    state.bannerTimer = 1.2;
    pushEvent(state, {
      type: 'cut',
      x: p.x,
      y: p.y,
      z: p.z,
      intensity: 1.5,
      label: 'TETHER CUT!',
      isPlayer: true,
    });
  } else if (p.invulnTimer <= 0 && !p.dashTimer) {
    p.rpm = Math.max(0, p.rpm - 85);
    p.invulnTimer = 0.45;
    p.precession = 0.75;
    p.vx += (dz / len) * Math.sign(old) * 6;
    p.vz -= (dx / len) * Math.sign(old) * 6;
  }
}

export function starCriteria(state: GasingState): [string, boolean][] {
  const pattern = state.arena.bossPattern;
  const medals: Record<ArenaSpec['bossPattern'], [string, number, number]> = {
    mortar: ['Charged hits', state.matchCarveHits, 3],
    decoy: ['Mirrors shattered', state.matchMirrors, 5],
    squall: ['Hits in thunder', state.matchSurges, 4],
    magnet: ['Charged hits', state.matchCarveHits, 5],
    kilnwave: ['Overheated core hits', state.matchOverheats, 4],
    twins: ['Tethers cut', state.matchCuts, 2],
    imperial: ['Hostile waves dodged', state.matchDodges, 3],
  };
  function progress(label: string, value: number, target: number): [string, boolean] {
    return [label + ' ' + Math.min(value, target) + '/' + target, value >= target];
  }
  return [
    ['Win the duel', state.phase === 'victory'],
    progress('Clang counters', state.matchCounters, pattern === 'imperial' ? 2 : 1),
    progress(...medals[pattern]),
  ];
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

  const localRewards = state.mode !== 'practice' && state.mode !== 'career';
  if (won) {
    if (state.mode !== 'practice') save.totalWins++;
    starsEarned =
      1 +
      starCriteria(state)
        .slice(1)
        .filter(([, achieved]) => achieved).length;
  }
  if (won && localRewards) {
    const prevStars = save.arenaStars[arena.index] ?? 0;
    shardsEarned =
      state.mode === 'daily'
        ? 85
        : prevStars === 0
          ? arena.rewardShards
          : Math.round(arena.rewardShards * 0.45) + (starsEarned > prevStars ? 25 : 0);

    save.shards += shardsEarned;

    if (state.mode === 'campaign') {
      save.relics[arena.index] = 1;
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
  } else if (localRewards) {
    // Consolation Brass Shards so every duel moves you forward!
    shardsEarned = Math.min(25, 8 + state.matchClashes * 2 + state.matchCounters * 5);
    save.shards += shardsEarned;
  }

  const totalScore =
    state.matchScore + (won ? 800 + Math.round(p.rpm * 0.5) + Math.max(0, Math.round((90 - elapsed) * 12)) : 0);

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
  state.enzoLine = won
    ? arena.winEnzoLine
    : 'Dust off the spindle, Dora—we’ll tweak the Forge and take ’em next spin!';
  state.enzoLineTimer = 6.0;
  pushEvent(state, {
    type: won ? 'victory' : 'defeat',
    x: p.x,
    y: p.y,
    z: p.z,
    intensity: 1.5,
  });
}

// Preserve the direction at the instant each seat tapped Dash. P2's
// input during the same freeze must not replace P1's committed aim.
function mergeActions(pending: InputState | null, input: InputState): InputState {
  if (!pending) return { ...input };
  return {
    ...input,
    dash: input.dash || pending.dash,
    whip: input.whip || pending.whip,
    p2Dash: input.p2Dash || pending.p2Dash,
    p2Whip: input.p2Whip || pending.p2Whip,
    steerX: pending.dash ? pending.steerX : input.steerX,
    steerZ: pending.dash ? pending.steerZ : input.steerZ,
    p2SteerX: pending.p2Dash ? pending.p2SteerX : input.p2SteerX,
    p2SteerZ: pending.p2Dash ? pending.p2SteerZ : input.p2SteerZ,
  };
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
    state.phase === 'career' ||
    state.phase === 'school' ||
    state.phase === 'reels' ||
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
    for (const r of [state.player, ...state.rivals]) {
      r.spinAngle += (r.rpm / 60) * dtBase;
      if (r.spinOut) r.tiltX = Math.min(1.3, r.tiltX + dtBase * 4.6);
      if (r.ringOut && r.y > -12) {
        r.tiltX += 4.2 * dtBase;
        r.tiltZ += 3.1 * dtBase;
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
    if (input.dash || input.whip || input.p2Dash || input.p2Whip) {
      state.buffered = mergeActions(state.buffered, input);
    }
    state.hitStop = Math.max(0, state.hitStop - dtBase);
    return;
  }

  if (state.buffered) {
    input = mergeActions(state.buffered, input);
    state.buffered = null;
  }
  let dt = dtBase;
  if (state.slowMoTimer > 0) {
    state.slowMoTimer = Math.max(0, state.slowMoTimer - dtBase);
    dt *= 0.28;
  }

  state.elapsed += dt;
  const hazardDt = dt * (state.bout.modifier === 'flux' ? 1.55 : 1);
  if (state.arena.hazard === 'monsoon' || state.arena.bossPattern === 'squall') {
    state.tideTimer -= hazardDt;
    if (state.tideTimer <= 0) {
      state.tideTimer = 3.8;
      state.tideAngle += Math.PI * (0.5 + nextRand(state) * 0.95);
    }
  }
  state.astrolabeAngle += (state.arena.hazard === 'astrolabe' ? 0.95 : 0.4) * hazardDt;
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.comboStreak = 0;
  }

  // Coaster cooldowns & Bumper flash decay
  for (const c of state.coasters) c.cd = Math.max(0, c.cd - hazardDt);
  for (const b of state.bumpers) b.flash = Math.max(0, b.flash - dt);

  // Kiln vent cycling
  if (state.arena.hazard === 'kiln' && state.kilnVents.length > 0) {
    state.kilnCycleTimer += hazardDt;
    if (state.kilnCycleTimer >= 2.8) {
      state.kilnCycleTimer = 0;
      state.kilnActiveIndex = (state.kilnActiveIndex + 1) % state.kilnVents.length;
    }
    for (let i = 0; i < state.kilnVents.length; i++) {
      state.kilnVents[i].active =
        i === state.kilnActiveIndex ||
        ((state.mode === 'versus' || state.rivals[0]?.aiPhase === 2) &&
          i === (state.kilnActiveIndex + 2) % state.kilnVents.length);
    }
  }

  // Magnet decay
  if (state.magnetActive) {
    state.magnetTimer -= dt;
    if (state.magnetTimer <= 0) state.magnetActive = false;
  }

  // Player actions
  const oldX = state.player.x,
    oldZ = state.player.z;
  controlTop(state, state.player, input.steerX, input.steerZ, input.dash, input.whip);
  if (state.mode === 'versus')
    controlTop(state, state.rivals[0], input.p2SteerX ?? 0, input.p2SteerZ ?? 0, !!input.p2Dash, !!input.p2Whip);

  // Update Enzo's position along the wooden rim so he actively tracks Dora!
  const desiredEnzoAngle = Math.atan2(state.player.z, state.player.x);
  let eDiff = desiredEnzoAngle - state.enzoAngle;
  while (eDiff > Math.PI) eDiff -= Math.PI * 2;
  while (eDiff < -Math.PI) eDiff += Math.PI * 2;
  state.enzoAngle += eDiff * Math.min(1, dt * 2.2);

  // Resolve both steering vectors before either top moves so the two
  // players see the same positions and can override pursuit independently.
  const p1 = riderSteering(state, state.player, input.steerX, input.steerZ);
  const p2 =
    state.mode === 'versus'
      ? riderSteering(state, state.rivals[0], input.p2SteerX ?? 0, input.p2SteerZ ?? 0)
      : null;
  updateTopPhysics(state, state.player, dt, p1.x, p1.z, input.lean);
  for (const rival of state.rivals) {
    if (p2 && rival.id === 'enzo-p2') {
      updateTopPhysics(state, rival, dt, p2.x, p2.z, input.p2Lean);
    } else {
      const aiSteer = updateBossAI(state, rival, dt);
      updateTopPhysics(state, rival, dt, aiSteer.steerX, aiSteer.steerZ);
    }
  }

  checkTether(state, oldX, oldZ);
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
      if (top.rimTimer || !top.alive || top.ringOut || sw.hitIds.includes(top.id)) continue;
      const dist = Math.hypot(top.x - sw.x, top.z - sw.z);
      if (Math.abs(dist - sw.radius) < 0.75) {
        sw.hitIds.push(top.id);
        const nx = dist > 0.01 ? (top.x - sw.x) / dist : 1;
        const nz = dist > 0.01 ? (top.z - sw.z) / dist : 0;
        const neutral = sw.owner === 'gong';
        const owned = sw.owner === top.id || (!sw.owner && sw.friendly && top.isPlayer);
        if (owned || (!neutral && !sw.friendly && !top.isPlayer)) continue;
        if (top.dashTimer > 0) {
          top.dashConnected = true;
          if (top.isPlayer && !neutral) state.matchDodges++;
          if (!neutral)
            pushEvent(state, {
              type: 'dodge',
              x: top.x,
              y: top.y,
              z: top.z,
              intensity: 0.6,
              isPlayer: top.isPlayer,
              label: 'WAVE SLIP!',
            });
        } else if (neutral || sw.friendly || top.invulnTimer <= 0) {
          top.vx += nx * (neutral ? 2.8 : 5.2) * sw.intensity;
          top.vz += nz * (neutral ? 2.8 : 5.2) * sw.intensity;
          top.rpm = Math.max(0, top.rpm - (neutral ? 35 : 76) * sw.intensity);
          top.invulnTimer = Math.max(top.invulnTimer, 0.19);
          state.cameraShake = Math.max(state.cameraShake, 0.28);
        }
      }
    }
  }

  // Update Collectible Spin Sparks
  const riders = state.mode === 'versus' ? [state.player, state.rivals[0]] : [state.player];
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
    let winner: TopEntity | null = null;
    let nearest = Infinity;
    for (const rider of riders) {
      if (!rider.alive || rider.ringOut || rider.spinOut || rider.rpm <= 0) continue;
      const dx = rider.x - sp.x,
        dz = rider.z - sp.z;
      const dist = Math.hypot(dx, dz);
      if (coreById(rider.core).magnetSparks && dist < 5.2 && dist > 0.01) {
        sp.vx += (dx / dist) * 18 * dt;
        sp.vz += (dz / dist) * 18 * dt;
      }
      if (dist < rider.radius + 0.55 && dist <= nearest) {
        winner = dist === nearest ? null : rider;
        nearest = dist;
      }
    }
    sp.vx *= Math.exp(-2.2 * dt);
    sp.vz *= Math.exp(-2.2 * dt);
    sp.x += sp.vx * dt;
    sp.z += sp.vz * dt;
    if (winner) {
      winner.rpm = Math.min(winner.maxRpm, winner.rpm + sp.rpmValue);
      if (winner.isPlayer) state.matchScore += 35;
      pushEvent(state, {
        type: 'spark',
        x: sp.x,
        y: bowlHeightAt(state.arena, sp.x, sp.z) + 0.3,
        z: sp.z,
        intensity: 0.5,
        isPlayer: winner.isPlayer,
      });
      state.sparks.splice(i, 1);
    }
  }

  checkSpin(state, state.player);
  for (const top of state.rivals) checkSpin(state, top);
  state.signature = mechanicHint(state);
  const living = state.rivals.filter((r) => !r.isDecoy && r.alive && !r.ringOut && !r.spinOut);
  const playerLost = !state.player.alive || state.player.ringOut || state.player.spinOut;
  const timedOut = !playerLost && living.length > 0 && state.elapsed >= state.clockLimit;
  if (timedOut) state.koMethod = 'timeout';
  if (playerLost || !living.length || timedOut) {
    // The twins share a team spin budget. Ejecting one removes its
    // remaining RPM from the numerator without shrinking the denominator.
    const capacity = state.rivals.reduce((sum, t) => sum + (t.isDecoy ? 0 : t.maxRpm), 0);
    const remaining = living.reduce((sum, t) => sum + t.rpm, 0);
    const lead = state.player.rpm / state.player.maxRpm - remaining / Math.max(1, capacity);
    if (state.mode === 'versus' && ((playerLost && !living.length) || (timedOut && Math.abs(lead) < 1e-6))) {
      restartMatch(state);
      state.bannerText = 'DRAW · REPLAY ROUND';
      return;
    }
    for (const r of state.rivals) if (r.isDecoy) r.alive = false;
    const won =
      !playerLost &&
      (!living.length ||
        (lead > 0 &&
          (state.mode === 'versus' || state.arena.bossPattern !== 'imperial' || living[0].aiPhase === 3)));
    finalizeMatch(state, won);
  }
}
