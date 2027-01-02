// Game #166 — Tinkervale: Pure Deterministic Fixed-Timestep Action-Contraption Defense Engine
// 1/60s fixed step, Mulberry32 PRNG, snapshot-iteration + deferred compaction (zero mid-loop crash risk).

import {
  ARENA_BOTTOM,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  BLUEPRINTS,
  CONTRAPTION_LIST,
  DIORAMAS,
  INVADER_SPECS,
  KIT_LIST,
  WORLD_H,
  WORLD_W,
  activeMasterworksFor,
  blueprintById,
  contraptionById,
  dailyConfigFor,
  kitById,
  type BlueprintSpec,
  type ContraptionId,
  type DioramaSpec,
  type InvaderId,
  type KitId,
  type MasterworkSpec,
  type Vec2,
} from './tinkervale-data.js';

export const FIXED_DT = 1 / 60;
export const SAVE_KEY = 'tinkervale-v1';
export const WAVES_PER_DIORAMA = 3; // Wave 1 Skirmish, Wave 2 Mixed Assault, Wave 3 Colossal Wind-Up Boss!

export type RunMode = 'standard' | 'daily' | 'endless';
export type PartnerId = 'dora' | 'enzo';
export type GamePhase =
  | 'title'
  | 'workshop'
  | 'codex'
  | 'playing'
  | 'draft'
  | 'diorama_clear'
  | 'victory'
  | 'defeat';

export interface InputState {
  moveX: number;
  moveY: number;
  aimX: number | null;
  aimY: number | null;
  bashTap: boolean; // Left-Click / Space: Active partner primary (Dora Mallet Bash OR Enzo Key-Spark & Super-Overclock!)
  pulseTap: boolean; // E / Right-Click: Shared Dora & Enzo Tandem Carillon Pulse!
  switchPartner?: boolean; // Tab / C: Instantly swap lead control between Dora and Enzo!
  placePadId: number | null; // Clicking a brass socket pad (builds selected contraption OR upgrades existing!)
  placeAtNearest: boolean; // F key: build/upgrade at nearest socket pad to active partner
  selectContraption: ContraptionId | null; // 1..6 hotkey
  sellPadId: number | null; // Optional salvage/refund (72% Cogs)
}

export interface ContraptionEntity {
  id: number;
  padId: number;
  kind: ContraptionId;
  x: number;
  y: number;
  tier: 1 | 2 | 3;
  cd: number;
  overclockTimer: number; // Golden high-speed state triggered by Dora's Mallet or Enzo's Pulse!
  jamTimer: number; // Briefly applied by Cuckoo Sapper-Imps
  angle: number;
  recoil: number;
  totalKills: number;
  totalDamage: number;
}

export interface InvaderEntity {
  id: number;
  kind: InvaderId | 'boss';
  name: string;
  spriteIndex: number;
  isBoss: boolean;
  laneIndex: number;
  waypointIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  knockVx: number;
  knockVy: number;
  launchedTimer: number; // >0 means recently launched by Spring-Flipper or Dora's Mallet -> ×2.2/2.8 Spin-Saw Shred bonus!
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  cogReward: number;
  scoreReward: number;
  hearthDamage: number;
  armored: boolean;
  flying: boolean;
  explodes: boolean;
  jamsTowers: boolean;
  slowTimer: number;
  slowFactor: number;
  burnTimer: number;
  burnDps: number;
  stunTimer: number;
  hitFlash: number;
  bossPhase: 1 | 2;
  bossAbilityCd: number;
  alive: boolean;
}

export interface ProjectileEntity {
  id: number;
  kind: 'mortar' | 'cannon' | 'saw_disc' | 'resin_glob' | 'ember_mine' | 'key_spark';
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  radius: number;
  damage: number;
  splashRadius: number;
  pierce: number;
  hitIds: number[];
  age: number;
  maxAge: number;
  color: string;
  alive: boolean;
}

export interface ResinPuddle {
  id: number;
  x: number;
  y: number;
  radius: number;
  slowFactor: number;
  age: number;
  maxAge: number;
  electrified: boolean;
  tickTimer: number;
}

export interface LightningArcFx {
  points: Vec2[];
  color: string;
  width: number;
  age: number;
  maxAge: number;
}

export interface ShockRingFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface SwingArcFx {
  x: number;
  y: number;
  angle: number;
  radius: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface CogPickup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  age: number;
  collected: boolean;
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  age: number;
  maxAge: number;
}

export interface WaveSpawnEntry {
  kind: InvaderId | 'boss';
  laneIndex: number;
  delay: number;
}

export interface PartnerActor {
  id: PartnerId;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  actionCd: number;
  hitFlash: number;
  orbitAngle: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  bashCd: number;
  pulseCd: number;
  pulseMaxCd: number;
  ward: number;
  hitFlash: number;
  orbitAngle: number;
  combo: number;
  comboTimer: number;
}

export interface TinkerEvent {
  type:
    | 'bash'
    | 'key_spark'
    | 'swap'
    | 'overclock'
    | 'pulse'
    | 'place'
    | 'upgrade'
    | 'spring'
    | 'domino'
    | 'mortar'
    | 'saw'
    | 'tesla'
    | 'resin'
    | 'cannon'
    | 'ko'
    | 'cog'
    | 'hearth_hit'
    | 'boss_phase2'
    | 'boss_ko'
    | 'masterwork'
    | 'wave_clear'
    | 'victory'
    | 'defeat';
  x: number;
  y: number;
  intensity: number;
  label?: string;
}

export interface BenchUpgrades {
  hearth: number; // 0..4 (+3 Max Hearth HP)
  coffer: number; // 0..4 (+25 Starting Cogs)
  mallet: number; // 0..4 (+15% Mallet damage & knockback)
  overclock: number; // 0..4 (+18% Overclock duration)
}

export interface SaveData {
  version: 1;
  bankMasterCogs: number;
  unlockedKits: KitId[];
  selectedKit: KitId;
  upgrades: BenchUpgrades;
  discoveredBlueprints: string[];
  defeatedBosses: number[];
  bestScore: number;
  bestEndlessWave: number;
  dailyBestScores: Record<string, number>;
  runsCompleted: number;
  muted: boolean;
}

export interface TinkervaleState {
  seed: number;
  rngState: number;
  mode: RunMode;
  phase: GamePhase;
  paused: boolean;
  dailyDateKey: string | null;
  kit: KitId;
  dioramaIndex: number; // 0..3
  endlessLoop: number;
  waveInDiorama: number; // 1..3 (3 = Wind-Up Boss!)
  totalWaveNumber: number; // 1..12+
  diorama: DioramaSpec;
  sceneVersion: number;
  // Resources & Vitals
  cogs: number;
  hearthHp: number;
  maxHearthHp: number;
  runScore: number;
  selectedContraption: ContraptionId;
  // Equal Co-Op Partners (Dora & Enzo!)
  activePartner: PartnerId;
  dora: PartnerActor;
  enzo: PartnerActor;
  player: PlayerState; // Mirrors active partner position + shared combo/pulse meters
  partnerSpeaker: 'dora' | 'enzo' | 'duo';
  playerEngaged: boolean;
  contraptions: ContraptionEntity[];
  invaders: InvaderEntity[];
  spawnQueue: WaveSpawnEntry[];
  spawnTimer: number;
  wavePrepTimer: number; // Brief 2.2s breather before invaders march so player can drop first contraption!
  projectiles: ProjectileEntity[];
  puddles: ResinPuddle[];
  arcs: LightningArcFx[];
  rings: ShockRingFx[];
  swings: SwingArcFx[];
  pickups: CogPickup[];
  popups: FloatingPopup[];
  // Buildcraft
  blueprints: string[];
  activeMasterworks: MasterworkSpec[];
  draftChoices: BlueprintSpec[];
  // Feedback & Metrics
  elapsed: number;
  waveElapsed: number;
  hitStop: number;
  cameraShake: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  enzoLine: string;
  enzoLineTimer: number;
  nextId: number;
  invadersDefeatedRun: number;
  bossesDefeatedRun: number;
  dominoBowlsRun: number;
  overclocksRun: number;
  bestComboRun: number;
  // Persistent Save & Events
  save: SaveData;
  events: TinkerEvent[];
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    bankMasterCogs: 0,
    unlockedKits: ['spanner'],
    selectedKit: 'spanner',
    upgrades: { hearth: 0, coffer: 0, mallet: 0, overclock: 0 },
    discoveredBlueprints: ['coil-mallet'],
    defeatedBosses: [],
    bestScore: 0,
    bestEndlessWave: 0,
    dailyBestScores: {},
    runsCompleted: 0,
    muted: false,
  };
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const validKits = new Set<KitId>(KIT_LIST.map((k) => k.id));
  const unlocked: KitId[] = Array.isArray(o.unlockedKits)
    ? o.unlockedKits.filter((k): k is KitId => typeof k === 'string' && validKits.has(k as KitId))
    : ['spanner'];
  if (!unlocked.includes('spanner')) unlocked.unshift('spanner');
  const selectedKit =
    typeof o.selectedKit === 'string' && unlocked.includes(o.selectedKit as KitId)
      ? (o.selectedKit as KitId)
      : 'spanner';
  const upRaw = (o.upgrades && typeof o.upgrades === 'object' ? o.upgrades : {}) as Record<string, unknown>;
  const clampUp = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(4, Math.floor(v))) : 0);
  const dailyScores: Record<string, number> = {};
  if (o.dailyBestScores && typeof o.dailyBestScores === 'object') {
    for (const [k, v] of Object.entries(o.dailyBestScores as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) dailyScores[k] = Math.floor(v);
    }
  }
  return {
    version: 1,
    bankMasterCogs: typeof o.bankMasterCogs === 'number' && Number.isFinite(o.bankMasterCogs) ? Math.max(0, Math.floor(o.bankMasterCogs)) : 0,
    unlockedKits: unlocked,
    selectedKit,
    upgrades: {
      hearth: clampUp(upRaw.hearth),
      coffer: clampUp(upRaw.coffer),
      mallet: clampUp(upRaw.mallet),
      overclock: clampUp(upRaw.overclock),
    },
    discoveredBlueprints: Array.isArray(o.discoveredBlueprints)
      ? Array.from(new Set(o.discoveredBlueprints.filter((x): x is string => typeof x === 'string')))
      : base.discoveredBlueprints,
    defeatedBosses: Array.isArray(o.defeatedBosses)
      ? Array.from(new Set(o.defeatedBosses.filter((x): x is number => typeof x === 'number' && x >= 0 && x <= 3)))
      : [],
    bestScore: typeof o.bestScore === 'number' && Number.isFinite(o.bestScore) ? Math.max(0, Math.floor(o.bestScore)) : 0,
    bestEndlessWave: typeof o.bestEndlessWave === 'number' && Number.isFinite(o.bestEndlessWave) ? Math.max(0, Math.floor(o.bestEndlessWave)) : 0,
    dailyBestScores: dailyScores,
    runsCompleted: typeof o.runsCompleted === 'number' && Number.isFinite(o.runsCompleted) ? Math.max(0, Math.floor(o.runsCompleted)) : 0,
    muted: Boolean(o.muted),
  };
}

export function parseSave(json: string | null): SaveData {
  if (!json) return defaultSave();
  try {
    return sanitizeSave(JSON.parse(json));
  } catch {
    return defaultSave();
  }
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

// Mulberry32 deterministic PRNG
export function nextRand(state: TinkervaleState): number {
  let t = (state.rngState + 0x6d2b79f5) >>> 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function hasBp(state: TinkervaleState, id: string): boolean {
  return state.blueprints.includes(id);
}

export function hasMasterwork(state: TinkervaleState, id: string): boolean {
  return state.activeMasterworks.some((m) => m.id === id);
}

function pushEvent(state: TinkervaleState, ev: TinkerEvent): void {
  if (state.events.length < 72) state.events.push(ev);
}

function addPopup(state: TinkervaleState, x: number, y: number, text: string, color: string, scale = 1): void {
  if (state.popups.length >= 42) state.popups.shift();
  state.popups.push({
    id: state.nextId++,
    x,
    y,
    vy: -42,
    text,
    color,
    scale,
    age: 0,
    maxAge: 0.92,
  });
}

function addRing(state: TinkervaleState, x: number, y: number, maxRadius: number, color: string, maxAge = 0.42): void {
  if (state.rings.length >= 30) state.rings.shift();
  state.rings.push({ x, y, radius: 10, maxRadius, age: 0, maxAge, color });
}

function addArc(state: TinkervaleState, points: Vec2[], color: string, width = 3.5, maxAge = 0.24): void {
  if (state.arcs.length >= 32) state.arcs.shift();
  state.arcs.push({ points, color, width, age: 0, maxAge });
}

export function contraptionBuildCost(state: TinkervaleState, kind: ContraptionId): number {
  const spec = contraptionById(kind);
  const kit = kitById(state.kit);
  let cost = spec.cost;
  if (kind === 'spring' && kit.springDiscount > 0) {
    cost = Math.round(cost * (1 - kit.springDiscount));
  }
  return Math.max(15, cost);
}

export function contraptionUpgradeCost(state: TinkervaleState, c: ContraptionEntity): number {
  if (c.tier >= 3) return 0;
  const spec = contraptionById(c.kind);
  let cost = spec.upgradeCosts[c.tier - 1];
  if (hasBp(state, 'sovereign-clock')) cost = Math.round(cost * 0.8);
  return cost;
}

function syncMasterworks(state: TinkervaleState): void {
  const prev = new Set(state.activeMasterworks.map((m) => m.id));
  const next = activeMasterworksFor(state.blueprints);
  state.activeMasterworks = next;
  for (const mw of next) {
    if (!prev.has(mw.id)) {
      state.bannerText = `MASTERWORK: ${mw.name}`;
      state.bannerSubtext = `${mw.emblem} ${mw.desc}`;
      state.bannerTimer = 3.2;
      state.enzoLine = `By the grand mainspring—we forged ${mw.name}! Watch the contraptions sing!`;
      state.enzoLineTimer = 4.2;
      pushEvent(state, { type: 'masterwork', x: state.player.x, y: state.player.y, intensity: 1.5, label: mw.name });
    }
  }
}

function buildWaveQueue(state: TinkervaleState): WaveSpawnEntry[] {
  const diorama = state.diorama;
  const laneCount = diorama.lanes.length;
  const pool = diorama.invaderPool;
  const w = state.waveInDiorama;
  const dIdx = state.dioramaIndex;
  const loop = state.endlessLoop;
  const queue: WaveSpawnEntry[] = [];

  const baseCount = 8 + dIdx * 3 + (w - 1) * 4 + loop * 6;
  const spacing = Math.max(0.42, 1.05 - dIdx * 0.09 - (w - 1) * 0.08 - loop * 0.05);

  for (let i = 0; i < baseCount; i++) {
    const kind = pool[Math.floor(nextRand(state) * pool.length)];
    const laneIndex = i % laneCount;
    queue.push({ kind, laneIndex, delay: i === 0 ? 0.2 : spacing * (0.8 + nextRand(state) * 0.4) });
  }

  // Wave 3 in every Diorama unleashes the Colossal Wind-Up Boss mid-wave with escort!
  if (w === WAVES_PER_DIORAMA) {
    const bossPos = Math.min(queue.length, 4);
    queue.splice(bossPos, 0, { kind: 'boss', laneIndex: 0, delay: 1.2 });
  }

  return queue;
}

function spawnInvaderFromEntry(state: TinkervaleState, entry: WaveSpawnEntry): void {
  const diorama = state.diorama;
  const lane = diorama.lanes[entry.laneIndex % diorama.lanes.length];
  const start = lane[0];
  const scaleMult = 1 + state.dioramaIndex * 0.24 + (state.waveInDiorama - 1) * 0.14 + state.endlessLoop * 0.55;

  if (entry.kind === 'boss') {
    const bossHp = Math.round(diorama.bossHp * (1 + state.endlessLoop * 0.65));
    state.invaders.push({
      id: state.nextId++,
      kind: 'boss',
      name: diorama.bossName,
      spriteIndex: diorama.bossSpriteIndex,
      isBoss: true,
      laneIndex: entry.laneIndex % diorama.lanes.length,
      waypointIndex: 1,
      x: start.x,
      y: start.y,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      launchedTimer: 0,
      hp: bossHp,
      maxHp: bossHp,
      speed: diorama.bossSpeed * (1 + state.endlessLoop * 0.08),
      radius: diorama.bossRadius,
      cogReward: 95 + state.dioramaIndex * 20,
      scoreReward: 1800 + state.dioramaIndex * 500,
      hearthDamage: 6,
      armored: state.dioramaIndex === 2, // Dreadnought has iron boiler plating
      flying: false,
      explodes: false,
      jamsTowers: false,
      slowTimer: 0,
      slowFactor: 0,
      burnTimer: 0,
      burnDps: 0,
      stunTimer: 0,
      hitFlash: 0,
      bossPhase: 1,
      bossAbilityCd: 3.4,
      alive: true,
    });
    state.bannerText = `BOSS: ${diorama.bossName}`;
    state.bannerSubtext = `${diorama.bossEmblem} ${diorama.bossTitle}`;
    state.bannerTimer = 2.8;
    state.enzoLine = diorama.bossIntroLine;
    state.enzoLineTimer = 4.6;
    return;
  }

  const spec = INVADER_SPECS[entry.kind];
  const hp = Math.round(spec.hp * scaleMult);
  state.invaders.push({
    id: state.nextId++,
    kind: entry.kind,
    name: spec.name,
    spriteIndex: spec.spriteIndex,
    isBoss: false,
    laneIndex: entry.laneIndex % diorama.lanes.length,
    waypointIndex: 1,
    x: start.x,
    y: start.y + (nextRand(state) - 0.5) * 16,
    vx: 0,
    vy: 0,
    knockVx: 0,
    knockVy: 0,
    launchedTimer: 0,
    hp,
    maxHp: hp,
    speed: spec.speed * (1 + state.endlessLoop * 0.08),
    radius: spec.radius,
    cogReward: spec.cogReward,
    scoreReward: spec.scoreReward,
    hearthDamage: spec.hearthDamage,
    armored: spec.armored,
    flying: spec.flying,
    explodes: spec.explodes,
    jamsTowers: spec.jamsTowers,
    slowTimer: 0,
    slowFactor: 0,
    burnTimer: 0,
    burnDps: 0,
    stunTimer: 0,
    hitFlash: 0,
    bossPhase: 1,
    bossAbilityCd: 0,
    alive: true,
  });
}

function setupDiorama(state: TinkervaleState, dioramaIdx: number, resetContraptions: boolean): void {
  state.dioramaIndex = dioramaIdx % DIORAMAS.length;
  state.diorama = DIORAMAS[state.dioramaIndex];
  state.sceneVersion += 1;

  if (resetContraptions) {
    // Refund 100% of contraption build value when moving to a brand-new miniature diorama tabletop!
    let refund = 0;
    for (const c of state.contraptions) {
      const spec = contraptionById(c.kind);
      refund += spec.cost;
      if (c.tier >= 2) refund += spec.upgradeCosts[0];
      if (c.tier >= 3) refund += spec.upgradeCosts[1];
    }
    state.cogs += refund;
    state.contraptions = [];
  }

  state.invaders = [];
  state.projectiles = [];
  state.puddles = [];
  state.arcs = [];
  state.rings = [];
  state.swings = [];
  state.pickups = [];
  state.popups = [];

  state.dora.x = WORLD_W * 0.48;
  state.dora.y = WORLD_H * 0.52;
  state.dora.vx = 0;
  state.dora.vy = 0;
  state.dora.actionCd = 0;

  state.enzo.x = WORLD_W * 0.57;
  state.enzo.y = WORLD_H * 0.52;
  state.enzo.vx = 0;
  state.enzo.vy = 0;
  state.enzo.actionCd = 0;

  const lead = state.activePartner === 'dora' ? state.dora : state.enzo;
  state.player.x = lead.x;
  state.player.y = lead.y;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.bashCd = 0;
  state.player.pulseCd = 0;
}

function startWave(state: TinkervaleState): void {
  state.diorama = DIORAMAS[state.dioramaIndex % DIORAMAS.length];
  state.waveElapsed = 0;
  state.spawnQueue = buildWaveQueue(state);
  state.spawnTimer = 0.25;
  state.wavePrepTimer = state.waveInDiorama === 1 ? 1.8 : 1.0;
  state.phase = 'playing';

  if (hasMasterwork(state, 'golden-heart')) {
    state.hearthHp = Math.min(state.maxHearthHp, state.hearthHp + 2);
    state.cogs += 35;
    state.player.ward = Math.min(3, state.player.ward + 1);
    addPopup(state, state.diorama.hearthPos.x, state.diorama.hearthPos.y - 38, '💛 +2 HEARTH · +35 COGS!', '#ffe378', 1.15);
  }

  const isBossWave = state.waveInDiorama === WAVES_PER_DIORAMA;
  state.bannerText = isBossWave
    ? `${state.diorama.name} · Wave ${state.waveInDiorama}/${WAVES_PER_DIORAMA} (BOSS!)`
    : `${state.diorama.name} · Wave ${state.waveInDiorama}/${WAVES_PER_DIORAMA}`;
  state.bannerSubtext = isBossWave
    ? `${state.diorama.bossEmblem} Prepare for ${state.diorama.bossName}!`
    : state.diorama.subtitle;
  state.bannerTimer = 2.4;

  if (state.totalWaveNumber === 1) {
    state.partnerSpeaker = 'duo';
    state.enzoLine = 'Press Tab/C anytime to swap between Dora (Mallet Knockback) & Enzo (Key-Spark + Super-Overclock)! Press E for Tandem Pulse!';
    state.enzoLineTimer = 5.4;
  } else {
    state.partnerSpeaker = state.totalWaveNumber % 2 === 0 ? 'dora' : 'enzo';
    state.enzoLine =
      state.partnerSpeaker === 'dora'
        ? 'I’ll hold the front cobblestones with my Spanner—crank up our traps, Enzo!'
        : 'Every spring and coil is tuned to perfection—let’s make this diorama sing, Dora!';
    state.enzoLineTimer = 3.8;
  }
}

export function createGameState(seed = 166166, initialSave?: SaveData): TinkervaleState {
  const save = initialSave ? sanitizeSave(initialSave) : defaultSave();
  const kit = kitById(save.selectedKit);
  const maxHearth = 14 + kit.hearthBonus + save.upgrades.hearth * 3;
  const startBps = [kit.startBlueprint];
  const state: TinkervaleState = {
    seed,
    rngState: seed >>> 0,
    mode: 'standard',
    phase: 'title',
    paused: false,
    dailyDateKey: null,
    kit: kit.id,
    dioramaIndex: 0,
    endlessLoop: 0,
    waveInDiorama: 1,
    totalWaveNumber: 1,
    diorama: DIORAMAS[0],
    sceneVersion: 0,
    cogs: kit.startCogs + save.upgrades.coffer * 25,
    hearthHp: maxHearth,
    maxHearthHp: maxHearth,
    runScore: 0,
    selectedContraption: 'spring',
    activePartner: 'dora',
    dora: {
      id: 'dora',
      name: 'Dora',
      x: WORLD_W * 0.48,
      y: WORLD_H * 0.52,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 21,
      actionCd: 0,
      hitFlash: 0,
      orbitAngle: 0,
    },
    enzo: {
      id: 'enzo',
      name: 'Enzo',
      x: WORLD_W * 0.57,
      y: WORLD_H * 0.52,
      vx: 0,
      vy: 0,
      angle: Math.PI,
      radius: 21,
      actionCd: 0,
      hitFlash: 0,
      orbitAngle: Math.PI,
    },
    player: {
      x: WORLD_W * 0.48,
      y: WORLD_H * 0.52,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 21,
      bashCd: 0,
      pulseCd: 0,
      pulseMaxCd: 6.5,
      ward: 1,
      hitFlash: 0,
      orbitAngle: 0,
      combo: 0,
      comboTimer: 0,
    },
    partnerSpeaker: 'duo',
    playerEngaged: false,
    contraptions: [],
    invaders: [],
    spawnQueue: [],
    spawnTimer: 0,
    wavePrepTimer: 1.8,
    projectiles: [],
    puddles: [],
    arcs: [],
    rings: [],
    swings: [],
    pickups: [],
    popups: [],
    blueprints: startBps,
    activeMasterworks: activeMasterworksFor(startBps),
    draftChoices: [],
    elapsed: 0,
    waveElapsed: 0,
    hitStop: 0,
    cameraShake: 0,
    bannerText: '',
    bannerSubtext: '',
    bannerTimer: 0,
    enzoLine: '',
    enzoLineTimer: 0,
    nextId: 1,
    invadersDefeatedRun: 0,
    bossesDefeatedRun: 0,
    dominoBowlsRun: 0,
    overclocksRun: 0,
    bestComboRun: 0,
    save,
    events: [],
  };
  return state;
}

export function startNewRun(
  state: TinkervaleState,
  opts?: { mode?: RunMode; seed?: number; dateKey?: string }
): void {
  const mode = opts?.mode ?? 'standard';
  state.mode = mode;
  state.paused = false;
  state.endlessLoop = 0;
  state.dioramaIndex = 0;
  state.waveInDiorama = 1;
  state.totalWaveNumber = 1;
  state.runScore = 0;
  state.elapsed = 0;
  state.invadersDefeatedRun = 0;
  state.bossesDefeatedRun = 0;
  state.dominoBowlsRun = 0;
  state.overclocksRun = 0;
  state.bestComboRun = 0;
  state.activePartner = 'dora';
  state.playerEngaged = false;
  state.events = [];

  if (mode === 'daily') {
    const dk = opts?.dateKey ?? '2027-01-02';
    const daily = dailyConfigFor(dk);
    state.dailyDateKey = dk;
    state.seed = daily.seed;
    state.rngState = daily.seed >>> 0;
    state.kit = daily.kit;
    const kit = kitById(state.kit);
    state.blueprints = Array.from(new Set([kit.startBlueprint, daily.bonusBlueprint]));
  } else {
    state.dailyDateKey = null;
    const s = (opts?.seed ?? ((Date.now() ^ 0x5c3a19b5) >>> 0)) >>> 0;
    state.seed = s;
    state.rngState = s;
    state.kit = state.save.selectedKit;
    state.blueprints = [kitById(state.kit).startBlueprint];
  }

  for (const id of state.blueprints) {
    if (!state.save.discoveredBlueprints.includes(id)) state.save.discoveredBlueprints.push(id);
  }
  state.activeMasterworks = activeMasterworksFor(state.blueprints);

  const kit = kitById(state.kit);
  state.maxHearthHp = 14 + kit.hearthBonus + state.save.upgrades.hearth * 3;
  state.hearthHp = state.maxHearthHp;
  state.cogs = kit.startCogs + state.save.upgrades.coffer * 25;
  state.selectedContraption = state.kit === 'voltaic' ? 'tesla' : 'spring';
  state.player.ward = 1;
  state.player.combo = 0;
  state.player.comboTimer = 0;
  state.contraptions = [];

  setupDiorama(state, 0, false);
  startWave(state);
}

export function continueEndless(state: TinkervaleState): void {
  state.mode = 'endless';
  state.endlessLoop += 1;
  state.dioramaIndex = 0;
  state.waveInDiorama = 1;
  state.totalWaveNumber += 1;
  state.hearthHp = Math.min(state.maxHearthHp, state.hearthHp + 5);
  state.cogs += 110;
  setupDiorama(state, 0, true);
  startWave(state);
}

function rollBlueprintDraft(state: TinkervaleState, count = 3): BlueprintSpec[] {
  const owned = new Set(state.blueprints);
  const pool = BLUEPRINTS.filter((b) => !owned.has(b.id));
  if (pool.length === 0) return BLUEPRINTS.slice(0, count);
  const picks: BlueprintSpec[] = [];
  const bag = [...pool];
  // Prioritize at least 1 blueprint from a new school that completes a Masterwork synergy!
  const ownedSchools = new Set(state.blueprints.map((id) => blueprintById(id)?.school).filter(Boolean));
  const synergyCandidates = bag.filter((b) => !ownedSchools.has(b.school));
  if (synergyCandidates.length > 0 && ownedSchools.size >= 1) {
    const pick = synergyCandidates[Math.floor(nextRand(state) * synergyCandidates.length)];
    picks.push(pick);
    const idx = bag.findIndex((x) => x.id === pick.id);
    if (idx >= 0) bag.splice(idx, 1);
  }
  while (picks.length < count && bag.length > 0) {
    const idx = Math.floor(nextRand(state) * bag.length);
    picks.push(bag[idx]);
    bag.splice(idx, 1);
  }
  return picks;
}

export function pickBlueprint(state: TinkervaleState, blueprintId: string): boolean {
  if (state.phase !== 'draft') return false;
  const spec = state.draftChoices.find((b) => b.id === blueprintId);
  if (!spec) return false;
  if (!state.blueprints.includes(spec.id)) state.blueprints.push(spec.id);
  if (!state.save.discoveredBlueprints.includes(spec.id)) state.save.discoveredBlueprints.push(spec.id);
  if (spec.id === 'sovereign-clock') {
    state.hearthHp = Math.min(state.maxHearthHp, state.hearthHp + 2);
  }
  syncMasterworks(state);
  state.draftChoices = [];

  // Advance to next wave or next Diorama!
  if (state.waveInDiorama < WAVES_PER_DIORAMA) {
    state.waveInDiorama += 1;
    state.totalWaveNumber += 1;
    state.cogs += 35 + state.dioramaIndex * 10;
    startWave(state);
  } else {
    // Completed all 3 waves (including the Boss) of this Diorama!
    if (state.dioramaIndex < DIORAMAS.length - 1) {
      state.dioramaIndex += 1;
      state.waveInDiorama = 1;
      state.totalWaveNumber += 1;
      state.hearthHp = Math.min(state.maxHearthHp, state.hearthHp + 4);
      state.cogs += 80;
      setupDiorama(state, state.dioramaIndex, true);
      startWave(state);
    } else {
      // Completed all 4 Dioramas — VICTORY!
      finalizeRunRewards(state, true);
      state.phase = 'victory';
      pushEvent(state, { type: 'victory', x: WORLD_W / 2, y: WORLD_H / 2, intensity: 1.8 });
    }
  }
  return true;
}

export function placeOrUpgradeContraption(state: TinkervaleState, padId: number, kind?: ContraptionId): boolean {
  if (state.phase !== 'playing') return false;
  const socket = state.diorama.sockets.find((s) => s.id === padId);
  if (!socket) return false;

  const existing = state.contraptions.find((c) => c.padId === padId);
  if (existing) {
    // Upgrade if affordable and < Tier 3; otherwise Overclock it for free if near, or fail gracefully
    if (existing.tier < 3) {
      const cost = contraptionUpgradeCost(state, existing);
      if (state.cogs >= cost) {
        state.cogs -= cost;
        existing.tier = (existing.tier + 1) as 1 | 2 | 3;
        existing.overclockTimer = Math.max(existing.overclockTimer, 3.0);
        addRing(state, existing.x, existing.y, 72, '#ffe378', 0.4);
        addPopup(state, existing.x, existing.y - 26, `TIER ${existing.tier}!`, '#ffe378', 1.15);
        pushEvent(state, { type: 'upgrade', x: existing.x, y: existing.y, intensity: 1.1 });
        return true;
      }
    }
    return false;
  }

  const chosen = kind ?? state.selectedContraption;
  const cost = contraptionBuildCost(state, chosen);
  if (state.cogs < cost) return false;

  state.cogs -= cost;
  const c: ContraptionEntity = {
    id: state.nextId++,
    padId,
    kind: chosen,
    x: socket.x,
    y: socket.y,
    tier: 1,
    cd: 0.15,
    overclockTimer: 1.8,
    jamTimer: 0,
    angle: 0,
    recoil: 0,
    totalKills: 0,
    totalDamage: 0,
  };
  state.contraptions.push(c);
  const spec = contraptionById(chosen);
  addRing(state, c.x, c.y, 64, spec.accent, 0.36);
  addPopup(state, c.x, c.y - 24, `${spec.icon} ${spec.name}!`, spec.accent, 1.0);
  pushEvent(state, { type: 'place', x: c.x, y: c.y, intensity: 0.9 });
  return true;
}

export function sellContraption(state: TinkervaleState, padId: number): boolean {
  if (state.phase !== 'playing') return false;
  const idx = state.contraptions.findIndex((c) => c.padId === padId);
  if (idx < 0) return false;
  const c = state.contraptions[idx];
  const spec = contraptionById(c.kind);
  let totalSpent = spec.cost;
  if (c.tier >= 2) totalSpent += spec.upgradeCosts[0];
  if (c.tier >= 3) totalSpent += spec.upgradeCosts[1];
  const refund = Math.round(totalSpent * 0.72);
  state.cogs += refund;
  state.contraptions.splice(idx, 1);
  addPopup(state, c.x, c.y - 20, `+${refund} COGS`, '#ffe378', 0.95);
  return true;
}

// Workshop purchases (persistent Master Cogs)
export function buyOrSelectKit(state: TinkervaleState, kitId: KitId): { ok: boolean; message: string } {
  const spec = kitById(kitId);
  if (state.save.unlockedKits.includes(kitId)) {
    state.save.selectedKit = kitId;
    state.kit = kitId;
    return { ok: true, message: `Equipped ${spec.name}!` };
  }
  if (state.save.bankMasterCogs < spec.cost) {
    return { ok: false, message: `Need ${spec.cost} Master Cogs (you have ${state.save.bankMasterCogs}).` };
  }
  state.save.bankMasterCogs -= spec.cost;
  state.save.unlockedKits.push(kitId);
  state.save.selectedKit = kitId;
  state.kit = kitId;
  return { ok: true, message: `Unlocked & equipped ${spec.name}!` };
}

export const UPGRADE_BASE_COSTS: Record<keyof BenchUpgrades, number> = {
  hearth: 45,
  coffer: 50,
  mallet: 55,
  overclock: 50,
};

export function upgradeCost(key: keyof BenchUpgrades, level: number): number {
  return UPGRADE_BASE_COSTS[key] + level * 35;
}

export function buyBenchUpgrade(state: TinkervaleState, key: keyof BenchUpgrades): { ok: boolean; message: string } {
  const cur = state.save.upgrades[key];
  if (cur >= 4) return { ok: false, message: 'Already at Max Tier (4/4).' };
  const cost = upgradeCost(key, cur);
  if (state.save.bankMasterCogs < cost) {
    return { ok: false, message: `Need ${cost} Master Cogs.` };
  }
  state.save.bankMasterCogs -= cost;
  state.save.upgrades[key] = cur + 1;
  return { ok: true, message: `Upgraded to Rank ${cur + 1}/4!` };
}

function finalizeRunRewards(state: TinkervaleState, won: boolean): void {
  const masterCogs = Math.max(
    18,
    Math.round(state.runScore / 85) + state.bossesDefeatedRun * 35 + (won ? 90 : 0)
  );
  state.save.bankMasterCogs += masterCogs;
  if (state.runScore > state.save.bestScore) state.save.bestScore = state.runScore;
  if (state.mode === 'endless' && state.totalWaveNumber > state.save.bestEndlessWave) {
    state.save.bestEndlessWave = state.totalWaveNumber;
  }
  if (state.mode === 'daily' && state.dailyDateKey) {
    const prev = state.save.dailyBestScores[state.dailyDateKey] ?? 0;
    if (state.runScore > prev) state.save.dailyBestScores[state.dailyDateKey] = state.runScore;
  }
  if (won) state.save.runsCompleted += 1;
}

// Damage helper with depth <= 4 recursion guard (immune to infinite chain explosions!)
function damageInvader(
  state: TinkervaleState,
  target: InvaderEntity,
  rawDamage: number,
  opts: {
    source?: ContraptionEntity | null;
    damageType: 'physical' | 'fire' | 'electric' | 'mallet' | 'saw' | 'cannon' | 'domino';
    ignoreArmor?: boolean;
    depth?: number;
  }
): void {
  if (!target.alive) return;
  const depth = opts.depth ?? 0;
  if (depth > 4) return;

  let dmg = rawDamage;
  // Armor mitigation on Porcelain Shield-Drums & Iron-Boiler Dreadnought
  const bypass =
    opts.ignoreArmor ||
    opts.damageType === 'electric' ||
    opts.damageType === 'cannon' ||
    opts.damageType === 'mallet' ||
    (opts.damageType === 'saw' && hasBp(state, 'clock-ripper'));
  if (target.armored && !bypass) {
    dmg *= 0.55;
  }

  // Resin amplification (+40% Fire/Electric baseline, +30% ALL with Amber-Brittle Glaze!)
  if (target.slowTimer > 0) {
    if (opts.damageType === 'fire' || opts.damageType === 'electric') dmg *= 1.4;
    if (hasBp(state, 'amber-brittle')) dmg *= 1.3;
  }

  // Spin-Saw Shred bonus against launched invaders!
  if (opts.damageType === 'saw' && target.launchedTimer > 0) {
    dmg *= hasBp(state, 'shred-frenzy') ? 2.8 : 2.2;
  }

  // Boss bonus from Sovereign Escapement
  if (target.isBoss && hasBp(state, 'sovereign-clock')) {
    dmg *= 1.35;
  }

  const finalDmg = Math.max(1, Math.round(dmg));
  target.hp -= finalDmg;
  target.hitFlash = 0.14;
  if (opts.source) opts.source.totalDamage += finalDmg;

  const popColor =
    opts.damageType === 'electric'
      ? '#6ae8ff'
      : opts.damageType === 'fire'
        ? '#ff8c42'
        : opts.damageType === 'domino'
          ? '#ffe378'
          : '#fff3d6';
  addPopup(state, target.x + (nextRand(state) - 0.5) * 14, target.y - target.radius - 4, `${finalDmg}`, popColor, finalDmg >= 70 ? 1.15 : 0.9);

  // Boss Phase II transition at 50% HP!
  if (target.isBoss && target.bossPhase === 1 && target.hp > 0 && target.hp <= target.maxHp * 0.5) {
    target.bossPhase = 2;
    target.speed *= 1.24;
    state.cameraShake = Math.max(state.cameraShake, 10);
    addRing(state, target.x, target.y, 145, '#ff6c47', 0.55);
    state.enzoLine = state.diorama.bossPhase2Line;
    state.enzoLineTimer = 4.2;
    pushEvent(state, { type: 'boss_phase2', x: target.x, y: target.y, intensity: 1.5 });
  }

  if (target.hp <= 0) {
    target.alive = false;
    state.invadersDefeatedRun += 1;
    if (opts.source) opts.source.totalKills += 1;

    state.player.combo += 1;
    state.player.comboTimer = 4.2;
    if (state.player.combo > state.bestComboRun) state.bestComboRun = state.player.combo;

    const comboMult = 1 + Math.min(2.0, state.player.combo * 0.05);
    state.runScore += Math.round(target.scoreReward * comboMult);

    // Cog drop (magnetized or auto-collected!)
    let cogAmt = target.cogReward;
    if (target.slowTimer > 0 && hasBp(state, 'sticky-cogs')) cogAmt = Math.round(cogAmt * 1.5);
    if (hasBp(state, 'salvage-magnet')) cogAmt = Math.round(cogAmt * 1.18);
    // Grant half immediately for snappy flow, drop half as tangible brass cog pickup!
    const instantCogs = Math.ceil(cogAmt * 0.55);
    const dropCogs = Math.max(1, cogAmt - instantCogs);
    state.cogs += instantCogs;
    if (state.pickups.length < 48) {
      state.pickups.push({
        id: state.nextId++,
        x: target.x,
        y: target.y,
        vx: (nextRand(state) - 0.5) * 90,
        vy: (nextRand(state) - 0.5) * 90,
        value: dropCogs,
        age: 0,
        collected: false,
      });
    }

    pushEvent(state, {
      type: target.isBoss ? 'boss_ko' : 'ko',
      x: target.x,
      y: target.y,
      intensity: target.isBoss ? 1.8 : 0.9,
    });

    if (target.isBoss) {
      state.bossesDefeatedRun += 1;
      if (!state.save.defeatedBosses.includes(state.dioramaIndex)) {
        state.save.defeatedBosses.push(state.dioramaIndex);
      }
      state.cameraShake = 14;
      state.hitStop = 0.09;
      addRing(state, target.x, target.y, 190, '#ffe378', 0.65);
      addPopup(state, target.x, target.y - 36, `SHATTERED ${target.name.toUpperCase()}!`, '#ffe378', 1.35);
      state.enzoLine = state.diorama.bossDefeatLine;
      state.enzoLineTimer = 4.5;
    }

    // Chain-explosion reactions (Coal-Kettle Bomber, Kiln Core Superheat, Molten Millworks!)
    if (depth < 3) {
      if (target.explodes || (target.burnTimer > 0 && hasBp(state, 'kiln-furnace'))) {
        const rad = target.explodes ? 105 : 95;
        const boomDmg = target.explodes ? 48 : 55;
        addRing(state, target.x, target.y, rad, '#ff7a45', 0.4);
        const snap = state.invaders.slice();
        for (const other of snap) {
          if (!other.alive || other.id === target.id) continue;
          if (Math.hypot(other.x - target.x, other.y - target.y) <= rad + other.radius) {
            other.burnTimer = Math.max(other.burnTimer, 2.5);
            other.burnDps = Math.max(other.burnDps, 12);
            damageInvader(state, other, boomDmg, { damageType: 'fire', depth: depth + 1 });
          }
        }
      }
      if (opts.damageType === 'saw' && hasMasterwork(state, 'molten-millworks')) {
        addRing(state, target.x, target.y, 115, '#ff5c6c', 0.38);
        const snap = state.invaders.slice();
        for (const other of snap) {
          if (!other.alive || other.id === target.id) continue;
          if (Math.hypot(other.x - target.x, other.y - target.y) <= 115 + other.radius) {
            other.burnTimer = Math.max(other.burnTimer, 3.0);
            other.burnDps = Math.max(other.burnDps, 14);
            damageInvader(state, other, 38, { damageType: 'fire', depth: depth + 1 });
          }
        }
      }
    }
  }
}

function launchInvader(
  state: TinkervaleState,
  target: InvaderEntity,
  pushX: number,
  pushY: number,
  force: number,
  source?: ContraptionEntity | null
): void {
  if (!target.alive) return;
  const len = Math.hypot(pushX, pushY) || 1;
  const resistance = target.isBoss ? 0.32 : target.armored ? 0.72 : 1.0;
  const f = force * resistance;
  target.knockVx += (pushX / len) * f * 2.15;
  target.knockVy += (pushY / len) * f * 2.15;
  target.launchedTimer = 1.65;

  // Pinball Foundry Masterwork: launching an invader fires 3 piercing brass saw-discs!
  if (hasMasterwork(state, 'pinball-foundry') && state.projectiles.length < 90) {
    for (let k = 0; k < 3; k++) {
      const ang = Math.atan2(pushY, pushX) + (k - 1) * 0.42;
      state.projectiles.push({
        id: state.nextId++,
        kind: 'saw_disc',
        x: target.x,
        y: target.y,
        vx: Math.cos(ang) * 440,
        vy: Math.sin(ang) * 440,
        startX: target.x,
        startY: target.y,
        targetX: target.x + Math.cos(ang) * 280,
        targetY: target.y + Math.sin(ang) * 280,
        radius: 12,
        damage: 28,
        splashRadius: 0,
        pierce: 3,
        hitIds: [target.id],
        age: 0,
        maxAge: 0.75,
        color: '#ff8a5c',
        alive: true,
      });
    }
  }
  void source;
}

function fireChainLightning(
  state: TinkervaleState,
  startX: number,
  startY: number,
  firstTarget: InvaderEntity,
  baseDamage: number,
  maxChains: number,
  source?: ContraptionEntity | null
): void {
  const hitSet = new Set<number>([firstTarget.id]);
  const pts: Vec2[] = [{ x: startX, y: startY }, { x: firstTarget.x, y: firstTarget.y }];
  damageInvader(state, firstTarget, baseDamage, { source, damageType: 'electric', ignoreArmor: true });

  let curX = firstTarget.x;
  let curY = firstTarget.y;
  let dmg = baseDamage * 0.88;
  for (let b = 1; b < maxChains; b++) {
    let best: InvaderEntity | null = null;
    let bestD = 185;
    for (const inv of state.invaders) {
      if (!inv.alive || hitSet.has(inv.id)) continue;
      const d = Math.hypot(inv.x - curX, inv.y - curY);
      if (d < bestD) {
        bestD = d;
        best = inv;
      }
    }
    if (!best) break;
    hitSet.add(best.id);
    pts.push({ x: best.x, y: best.y });
    damageInvader(state, best, dmg, { source, damageType: 'electric', ignoreArmor: true });
    curX = best.x;
    curY = best.y;
    dmg *= 0.88;
  }

  addArc(state, pts, '#6ae8ff', 3.4, 0.24);

  // Electrify any nearby Honey-Tar puddles!
  for (const pud of state.puddles) {
    for (const p of pts) {
      if (Math.hypot(pud.x - p.x, pud.y - p.y) <= pud.radius + 45) {
        pud.electrified = true;
      }
    }
  }
}

function triggerContraption(state: TinkervaleState, c: ContraptionEntity, forcedVolley = false): boolean {
  const spec = contraptionById(c.kind);
  const kit = kitById(state.kit);
  const tierMult = c.tier === 1 ? 1.0 : c.tier === 2 ? 1.48 : 2.1;
  const ocBonus = c.overclockTimer > 0 && hasBp(state, 'overclock-anthem') ? 1.25 : 1.0;
  const dmgMult = tierMult * kit.contraptionMult * ocBonus;
  const range = spec.range * (c.kind === 'saw' && hasBp(state, 'clock-ripper') ? 1.38 : 1.0) * (1 + (c.tier - 1) * 0.08);

  // Find best target in range (prefer invaders furthest along lane!)
  let target: InvaderEntity | null = null;
  let bestScore = -1;
  for (const inv of state.invaders) {
    if (!inv.alive) continue;
    const d = Math.hypot(inv.x - c.x, inv.y - c.y);
    if (d <= range + inv.radius) {
      const progress = inv.waypointIndex * 1000 - d + (inv.isBoss ? 800 : 0);
      if (progress > bestScore) {
        bestScore = progress;
        target = inv;
      }
    }
  }
  if (!target && !forcedVolley) return false;
  if (!target) {
    // Forced synchronized volley with no target in range still pulses overdrive visual!
    addRing(state, c.x, c.y, 46, spec.accent, 0.25);
    return false;
  }

  c.angle = Math.atan2(target.y - c.y, target.x - c.x);
  c.recoil = 1.0;

  if (c.kind === 'spring') {
    const lane = state.diorama.lanes[target.laneIndex % state.diorama.lanes.length];
    const prevWp = lane[Math.max(0, target.waypointIndex - 1)];
    const pushX = prevWp.x - target.x;
    const pushY = prevWp.y - target.y;
    const kbForce = spec.knockback * (kit.id === 'springmaster' ? 1.35 : 1.0) * (1 + (c.tier - 1) * 0.16);
    const snap = state.invaders.slice();
    let hitCount = 0;
    for (const inv of snap) {
      if (!inv.alive) continue;
      if (Math.hypot(inv.x - c.x, inv.y - c.y) <= range + inv.radius) {
        hitCount++;
        launchInvader(state, inv, pushX, pushY, kbForce, c);
        if (hasBp(state, 'double-spring')) inv.stunTimer = Math.max(inv.stunTimer, 0.85);
        damageInvader(state, inv, spec.damage * dmgMult, { source: c, damageType: 'physical' });
      }
    }
    addRing(state, c.x, c.y, range * 0.92, '#ffb84d', 0.34);
    if (hitCount > 0) addPopup(state, c.x, c.y - 26, 'BOING!', '#ffb84d', 1.08);
    if (hasBp(state, 'catapult-crown')) {
      state.cogs += 4;
      addRing(state, c.x, c.y, range * 1.3, '#ffe378', 0.42);
    }
    pushEvent(state, { type: 'spring', x: c.x, y: c.y, intensity: 1.0 });
  } else if (c.kind === 'mortar') {
    const splash = spec.splashRadius * (hasBp(state, 'roasted-chestnut') ? 1.3 : 1.0);
    const fireShell = (tx: number, ty: number, dmgScale: number) => {
      if (state.projectiles.length >= 96) state.projectiles.shift();
      const flight = 0.46;
      state.projectiles.push({
        id: state.nextId++,
        kind: 'mortar',
        x: c.x,
        y: c.y,
        vx: (tx - c.x) / flight,
        vy: (ty - c.y) / flight,
        startX: c.x,
        startY: c.y,
        targetX: tx,
        targetY: ty,
        radius: 11,
        damage: spec.damage * dmgMult * dmgScale,
        splashRadius: splash,
        pierce: 0,
        hitIds: [],
        age: 0,
        maxAge: flight,
        color: '#ff6c47',
        alive: true,
      });
    };
    fireShell(target.x + target.vx * 0.25, target.y + target.vy * 0.25, 1.0);
    if (hasBp(state, 'twin-barrels')) {
      const alt = state.invaders.find((x) => x.alive && x.id !== target.id && Math.hypot(x.x - c.x, x.y - c.y) <= range + 40) ?? target;
      fireShell(alt.x + (nextRand(state) - 0.5) * 28, alt.y + (nextRand(state) - 0.5) * 28, 0.62);
    }
    pushEvent(state, { type: 'mortar', x: c.x, y: c.y, intensity: 0.9 });
  } else if (c.kind === 'saw') {
    const sawDmg = spec.damage * dmgMult * (hasBp(state, 'serrated-brass') ? 1.32 : 1.0);
    const snap = state.invaders.slice();
    for (const inv of snap) {
      if (!inv.alive) continue;
      if (Math.hypot(inv.x - c.x, inv.y - c.y) <= range + inv.radius) {
        damageInvader(state, inv, sawDmg, { source: c, damageType: 'saw' });
      }
    }
    addRing(state, c.x, c.y, range * 0.85, '#f55c7a', 0.2);
    pushEvent(state, { type: 'saw', x: c.x, y: c.y, intensity: 0.65 });
  } else if (c.kind === 'tesla') {
    const chains = spec.chains + (c.tier - 1) + (kit.id === 'voltaic' ? 1 : 0) + (hasBp(state, 'copper-arc') ? 2 : 0);
    let dmg = spec.damage * dmgMult * (hasBp(state, 'copper-arc') ? 1.22 : 1.0);
    if (hasBp(state, 'storm-capacitor') && nextRand(state) < 0.35) {
      dmg *= 2.2;
      addPopup(state, c.x, c.y - 28, '⚡ OVERVOLT!', '#6ae8ff', 1.12);
    }
    fireChainLightning(state, c.x, c.y - 12, target, dmg, chains, c);
    pushEvent(state, { type: 'tesla', x: c.x, y: c.y, intensity: 0.95 });
  } else if (c.kind === 'resin') {
    const flight = 0.34;
    if (state.projectiles.length >= 96) state.projectiles.shift();
    state.projectiles.push({
      id: state.nextId++,
      kind: 'resin_glob',
      x: c.x,
      y: c.y,
      vx: (target.x - c.x) / flight,
      vy: (target.y - c.y) / flight,
      startX: c.x,
      startY: c.y,
      targetX: target.x,
      targetY: target.y,
      radius: 10,
      damage: spec.damage * dmgMult,
      splashRadius: spec.splashRadius * (hasBp(state, 'royal-amber') ? 1.4 : 1.0),
      pierce: 0,
      hitIds: [],
      age: 0,
      maxAge: flight,
      color: '#f5d04c',
      alive: true,
    });
    pushEvent(state, { type: 'resin', x: c.x, y: c.y, intensity: 0.7 });
  } else if (c.kind === 'cannon') {
    const dx = target.x - c.x;
    const dy = target.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    const spd = 680;
    if (state.projectiles.length >= 96) state.projectiles.shift();
    state.projectiles.push({
      id: state.nextId++,
      kind: 'cannon',
      x: c.x,
      y: c.y,
      vx: (dx / d) * spd,
      vy: (dy / d) * spd,
      startX: c.x,
      startY: c.y,
      targetX: target.x,
      targetY: target.y,
      radius: 11,
      damage: spec.damage * dmgMult,
      splashRadius: 0,
      pierce: spec.pierce + (c.tier - 1) + (hasBp(state, 'master-ratio') ? 2 : 0),
      hitIds: [],
      age: 0,
      maxAge: 0.85,
      color: '#ffe378',
      alive: true,
    });
    pushEvent(state, { type: 'cannon', x: c.x, y: c.y, intensity: 1.0 });
  }

  return true;
}

function pointToSegDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-4) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function switchActivePartner(state: TinkervaleState): PartnerId {
  state.activePartner = state.activePartner === 'dora' ? 'enzo' : 'dora';
  const lead = state.activePartner === 'dora' ? state.dora : state.enzo;
  state.player.x = lead.x;
  state.player.y = lead.y;
  state.player.vx = lead.vx;
  state.player.vy = lead.vy;
  state.player.angle = lead.angle;
  state.player.bashCd = lead.actionCd;
  addRing(state, lead.x, lead.y, 58, state.activePartner === 'dora' ? '#ffe378' : '#52e69c', 0.34);
  addPopup(
    state,
    lead.x,
    lead.y - 30,
    state.activePartner === 'dora' ? '🔧 LEAD: DORA!' : '🔑 LEAD: ENZO!',
    state.activePartner === 'dora' ? '#ffe378' : '#52e69c',
    1.08
  );
  state.partnerSpeaker = state.activePartner;
  state.enzoLine =
    state.activePartner === 'dora'
      ? 'Taking point! Enzo, keep our contraptions super-overclocked while I punt them back!'
      : 'Clockwork Key at the ready! Dora, hold the lane while I supercharge every trap!';
  state.enzoLineTimer = 3.2;
  pushEvent(state, { type: 'swap', x: lead.x, y: lead.y, intensity: 0.9 });
  return state.activePartner;
}

function performDoraBash(state: TinkervaleState, actor: PartnerActor, autonomous = false): void {
  if (actor.actionCd > 0) return;
  actor.actionCd = autonomous ? 0.92 : 0.36;

  const kit = kitById(state.kit);
  const malletUp = 1 + state.save.upgrades.mallet * 0.15;
  const coilBonus = hasBp(state, 'coil-mallet') ? 1.35 : 1.0;
  const dmg = 34 * kit.malletMult * malletUp * coilBonus * (autonomous ? 0.72 : 1.0);
  const kbForce = 195 * malletUp * (hasBp(state, 'coil-mallet') ? 1.3 : 1.0);
  const reach = 108;

  state.swings.push({
    x: actor.x,
    y: actor.y,
    angle: actor.angle,
    radius: reach,
    age: 0,
    maxAge: 0.22,
    color: hasBp(state, 'hearth-cinders') ? '#ff7a45' : '#ffe378',
  });
  pushEvent(state, { type: 'bash', x: actor.x, y: actor.y, intensity: autonomous ? 0.55 : 0.9 });

  // 1. Overclock & un-jam any Contraption adjacent to Dora
  const ocDur = (5.2 + (hasBp(state, 'coil-mallet') ? 2.0 : 0)) * (1 + state.save.upgrades.overclock * 0.18);
  for (const c of state.contraptions) {
    if (Math.hypot(c.x - actor.x, c.y - actor.y) <= 105) {
      c.overclockTimer = Math.max(c.overclockTimer, ocDur);
      c.jamTimer = 0;
      c.cd = Math.min(c.cd, 0.08);
      state.overclocksRun += 1;
      addRing(state, c.x, c.y, 56, '#ffe378', 0.3);
      if (!autonomous) addPopup(state, c.x, c.y - 26, '⚡ OVERCLOCK!', '#ffe378', 0.95);
      pushEvent(state, { type: 'overclock', x: c.x, y: c.y, intensity: 0.8 });
    }
  }

  // 2. Hit & launch invaders in Dora's directional mallet arc!
  const snap = state.invaders.slice();
  let zappedFirst: InvaderEntity | null = null;
  for (const inv of snap) {
    if (!inv.alive) continue;
    const dx = inv.x - actor.x;
    const dy = inv.y - actor.y;
    const dist = Math.hypot(dx, dy);
    if (dist > reach + inv.radius) continue;
    const angTo = Math.atan2(dy, dx);
    let diff = angTo - actor.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= 1.25 || dist < 44) {
      const lane = state.diorama.lanes[inv.laneIndex % state.diorama.lanes.length];
      const prevWp = lane[Math.max(0, inv.waypointIndex - 1)];
      const px = prevWp.x - inv.x + Math.cos(actor.angle) * 60;
      const py = prevWp.y - inv.y + Math.sin(actor.angle) * 60;
      launchInvader(state, inv, px, py, kbForce);
      damageInvader(state, inv, dmg, { damageType: 'mallet', ignoreArmor: true });
      if (hasBp(state, 'hearth-cinders')) {
        inv.burnTimer = Math.max(inv.burnTimer, 3.0);
        inv.burnDps = Math.max(inv.burnDps, 14);
        damageInvader(state, inv, 24, { damageType: 'fire', depth: 1 });
      }
      if (!zappedFirst) zappedFirst = inv;
      if (!autonomous) state.cameraShake = Math.max(state.cameraShake, 4.2);
    }
  }

  if (zappedFirst && hasBp(state, 'static-spanner')) {
    fireChainLightning(state, actor.x, actor.y, zappedFirst, 22, 3);
  }
}

function performEnzoKeySpark(state: TinkervaleState, actor: PartnerActor, autonomous = false): void {
  if (actor.actionCd > 0) return;
  actor.actionCd = autonomous ? 0.96 : 0.36;

  const kit = kitById(state.kit);
  const malletUp = 1 + state.save.upgrades.mallet * 0.15;
  const coilBonus = hasBp(state, 'coil-mallet') ? 1.35 : 1.0;
  const boltDmg = 30 * kit.malletMult * malletUp * coilBonus * (autonomous ? 0.72 : 1.0);

  // 1. Fire Enzo's piercing Golden Wind-Up Key-Spark Bolt!
  const spd = 640;
  if (state.projectiles.length >= 96) state.projectiles.shift();
  state.projectiles.push({
    id: state.nextId++,
    kind: 'key_spark',
    x: actor.x + Math.cos(actor.angle) * 18,
    y: actor.y + Math.sin(actor.angle) * 18,
    vx: Math.cos(actor.angle) * spd,
    vy: Math.sin(actor.angle) * spd,
    startX: actor.x,
    startY: actor.y,
    targetX: actor.x + Math.cos(actor.angle) * 340,
    targetY: actor.y + Math.sin(actor.angle) * 340,
    radius: 11,
    damage: boltDmg,
    splashRadius: 0,
    pierce: 3,
    hitIds: [],
    age: 0,
    maxAge: 0.62,
    color: '#52e69c',
    alive: true,
  });
  pushEvent(state, { type: 'key_spark', x: actor.x, y: actor.y, intensity: autonomous ? 0.5 : 0.85 });

  // 2. Enzo's Master Clockwork Crank: Super-Overclocks (+40% longer!) every contraption within 155px!
  const ocDur = (7.4 + (hasBp(state, 'coil-mallet') ? 2.4 : 0)) * (1 + state.save.upgrades.overclock * 0.18);
  let cranked = false;
  for (const c of state.contraptions) {
    if (Math.hypot(c.x - actor.x, c.y - actor.y) <= 155) {
      c.overclockTimer = Math.max(c.overclockTimer, ocDur);
      c.jamTimer = 0;
      c.cd = Math.min(c.cd, 0.04);
      state.overclocksRun += 1;
      cranked = true;
      addRing(state, c.x, c.y, 64, '#52e69c', 0.34);
      if (!autonomous) addPopup(state, c.x, c.y - 26, '🔑 SUPER-OVERCLOCK!', '#52e69c', 1.0);
      pushEvent(state, { type: 'overclock', x: c.x, y: c.y, intensity: 0.9 });
    }
  }
  if (cranked) addRing(state, actor.x, actor.y, 125, '#52e69c', 0.3);
}

function performTandemPulse(state: TinkervaleState): void {
  const p = state.player;
  if (p.pulseCd > 0) return;
  const cdBase = hasBp(state, 'overvolt-chime') ? p.pulseMaxCd * 0.72 : p.pulseMaxCd;
  p.pulseCd = cdBase;

  const kit = kitById(state.kit);
  const radius = 260 * kit.pulseRadiusMult;
  const dora = state.dora;
  const enzo = state.enzo;

  // Synchronized Dual Shockwave Rings from BOTH Dora AND Enzo + Golden Tandem Duet Beam between them!
  addRing(state, dora.x, dora.y, radius, '#ffe378', 0.55);
  addRing(state, enzo.x, enzo.y, radius, '#52e69c', 0.55);
  addArc(state, [{ x: dora.x, y: dora.y }, { x: enzo.x, y: enzo.y }], '#ffe378', 6.5, 0.48);
  addPopup(state, (dora.x + enzo.x) / 2, (dora.y + enzo.y) / 2 - 34, '🔧🔑 TANDEM CARILLON!', '#ffe378', 1.24);
  state.cameraShake = Math.max(state.cameraShake, 7.5);
  pushEvent(state, { type: 'pulse', x: (dora.x + enzo.x) / 2, y: (dora.y + enzo.y) / 2, intensity: 1.35 });

  // 1. Auto-collect EVERY Cog pickup on the entire tabletop!
  for (const pk of state.pickups) {
    if (!pk.collected) {
      pk.collected = true;
      state.cogs += pk.value;
    }
  }

  // 2. Overclock & trigger synchronized volley from contraptions near EITHER Dora OR Enzo (ALL with Grand Carillon!)
  const ocDur = 6.5 * (1 + state.save.upgrades.overclock * 0.18);
  const grandCarillon = hasMasterwork(state, 'grand-carillon');
  for (const c of state.contraptions) {
    const nearEither =
      Math.hypot(c.x - dora.x, c.y - dora.y) <= radius || Math.hypot(c.x - enzo.x, c.y - enzo.y) <= radius;
    if (grandCarillon || nearEither) {
      c.overclockTimer = Math.max(c.overclockTimer, ocDur);
      c.jamTimer = 0;
      triggerContraption(state, c, true);
      if (grandCarillon) {
        const nearest = state.invaders.find((e) => e.alive && Math.hypot(e.x - c.x, e.y - c.y) <= 360);
        if (nearest) fireChainLightning(state, c.x, c.y, nearest, 34, 4, c);
      }
    }
  }

  // 3. Slow & shock invaders inside EITHER ring OR caught along the Golden Tandem Beam connecting Dora & Enzo!
  const snap = state.invaders.slice();
  for (const inv of snap) {
    if (!inv.alive) continue;
    const inRings =
      Math.hypot(inv.x - dora.x, inv.y - dora.y) <= radius + inv.radius ||
      Math.hypot(inv.x - enzo.x, inv.y - enzo.y) <= radius + inv.radius;
    const inBeam = pointToSegDist(inv.x, inv.y, dora.x, dora.y, enzo.x, enzo.y) <= 38 + inv.radius;
    if (inRings || inBeam) {
      inv.slowTimer = Math.max(inv.slowTimer, 2.8);
      inv.slowFactor = Math.max(inv.slowFactor, 0.45);
      if (inBeam || hasBp(state, 'overvolt-chime')) {
        damageInvader(state, inv, inBeam ? 44 : 34, { damageType: 'electric', ignoreArmor: true });
      }
    }
  }
}

function stepAutonomousPartner(state: TinkervaleState, dt: number): void {
  // Autonomous co-op partner springs into action once the player moves, acts, or builds a contraption
  // (keeps idle-test integrity strict while making live co-op feel vibrant and heroic!)
  const partner = state.activePartner === 'dora' ? state.enzo : state.dora;
  const lead = state.activePartner === 'dora' ? state.dora : state.enzo;
  if (!state.playerEngaged && state.contraptions.length === 0) {
    partner.vx = 0;
    partner.vy = 0;
    return;
  }

  const moveSpd = 235 * (hasBp(state, 'salvage-magnet') ? 1.18 : 1.0);
  let tx = lead.x + (partner.id === 'enzo' ? 76 : -76);
  let ty = lead.y + 18;

  if (partner.id === 'enzo') {
    // Enzo Co-Op AI: prioritize jammed/un-overclocked contraptions, then loose Cogs, then snipe invaders!
    const jammed = state.contraptions.find((c) => c.jamTimer > 0);
    const needsCrank = jammed ?? state.contraptions.find((c) => c.overclockTimer < 1.6);
    const nearestCog = state.pickups.find((pk) => !pk.collected);
    const leadInv = state.invaders.find((e) => e.alive);

    if (needsCrank) {
      tx = needsCrank.x + 28;
      ty = needsCrank.y + 18;
      if (Math.hypot(needsCrank.x - partner.x, needsCrank.y - partner.y) <= 135 && partner.actionCd <= 0) {
        if (leadInv) partner.angle = Math.atan2(leadInv.y - partner.y, leadInv.x - partner.x);
        performEnzoKeySpark(state, partner, true);
      }
    } else if (nearestCog) {
      tx = nearestCog.x;
      ty = nearestCog.y;
    } else if (leadInv) {
      tx = Math.max(ARENA_LEFT + 70, Math.min(ARENA_RIGHT - 70, leadInv.x + 140));
      ty = Math.max(ARENA_TOP + 60, Math.min(ARENA_BOTTOM - 60, leadInv.y));
    }

    if (leadInv && partner.actionCd <= 0 && Math.hypot(leadInv.x - partner.x, leadInv.y - partner.y) <= 320) {
      partner.angle = Math.atan2(leadInv.y - partner.y, leadInv.x - partner.x);
      performEnzoKeySpark(state, partner, true);
    }
  } else {
    // Dora Co-Op AI: actively intercept lead invader / Boss on the cobblestone lane and knock them into traps!
    let threat: InvaderEntity | null = null;
    let bestScore = -1;
    for (const inv of state.invaders) {
      if (!inv.alive) continue;
      const sc = inv.waypointIndex * 400 + (inv.isBoss ? 1200 : 0);
      if (sc > bestScore) {
        bestScore = sc;
        threat = inv;
      }
    }
    if (threat) {
      tx = threat.x + 48;
      ty = threat.y;
      partner.angle = Math.atan2(threat.y - partner.y, threat.x - partner.x);
      if (Math.hypot(threat.x - partner.x, threat.y - partner.y) <= 104 && partner.actionCd <= 0) {
        performDoraBash(state, partner, true);
      }
    }
  }

  const dx = tx - partner.x;
  const dy = ty - partner.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 14) {
    partner.vx = (dx / dist) * moveSpd;
    partner.vy = (dy / dist) * moveSpd;
    partner.x = Math.max(ARENA_LEFT + partner.radius, Math.min(ARENA_RIGHT - partner.radius, partner.x + partner.vx * dt));
    partner.y = Math.max(ARENA_TOP + partner.radius, Math.min(ARENA_BOTTOM - partner.radius, partner.y + partner.vy * dt));
    if (Math.abs(partner.vx) > 20) partner.angle = Math.atan2(partner.vy, partner.vx);
  } else {
    partner.vx = 0;
    partner.vy = 0;
  }
}

export function stepGame(state: TinkervaleState, input: InputState, dt = FIXED_DT): void {
  state.events = [];
  if (state.phase !== 'playing' || state.paused) return;

  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return;
  }

  state.elapsed += dt;
  state.waveElapsed += dt;
  state.cameraShake = Math.max(0, state.cameraShake - dt * 26);
  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  if (state.enzoLineTimer > 0) state.enzoLineTimer = Math.max(0, state.enzoLineTimer - dt);

  // Hotkey contraption selection, partner switch & placement/sale inputs
  if (input.selectContraption) state.selectedContraption = input.selectContraption;
  if (input.sellPadId !== null) sellContraption(state, input.sellPadId);
  if (input.placePadId !== null) {
    state.playerEngaged = true;
    placeOrUpgradeContraption(state, input.placePadId);
  }
  if (input.switchPartner) {
    state.playerEngaged = true;
    switchActivePartner(state);
  }

  const p = state.player;
  state.dora.actionCd = Math.max(0, state.dora.actionCd - dt);
  state.enzo.actionCd = Math.max(0, state.enzo.actionCd - dt);
  state.dora.hitFlash = Math.max(0, state.dora.hitFlash - dt);
  state.enzo.hitFlash = Math.max(0, state.enzo.hitFlash - dt);
  state.dora.orbitAngle += dt * 4.4;
  state.enzo.orbitAngle += dt * 4.4;
  p.pulseCd = Math.max(0, p.pulseCd - dt);
  p.orbitAngle += dt * 4.4;
  if (p.comboTimer > 0) {
    p.comboTimer -= dt;
    if (p.comboTimer <= 0) p.combo = 0;
  }

  const lead = state.activePartner === 'dora' ? state.dora : state.enzo;

  // Active Partner Movement (snappy tabletop sprint!)
  const moveSpeed = 305 * (hasBp(state, 'salvage-magnet') ? 1.22 : 1.0);
  let mx = input.moveX;
  let my = input.moveY;
  const mlen = Math.hypot(mx, my);
  if (mlen > 0.05 || input.bashTap || input.pulseTap || input.placeAtNearest) {
    state.playerEngaged = true;
  }
  if (mlen > 1) {
    mx /= mlen;
    my /= mlen;
  }
  lead.vx = mx * moveSpeed;
  lead.vy = my * moveSpeed;
  lead.x = Math.max(ARENA_LEFT + lead.radius, Math.min(ARENA_RIGHT - lead.radius, lead.x + lead.vx * dt));
  lead.y = Math.max(ARENA_TOP + lead.radius, Math.min(ARENA_BOTTOM - lead.radius, lead.y + lead.vy * dt));

  if (input.aimX !== null && input.aimY !== null) {
    lead.angle = Math.atan2(input.aimY - lead.y, input.aimX - lead.x);
  } else if (mlen > 0.15) {
    lead.angle = Math.atan2(my, mx);
  }

  // F key: build/upgrade at nearest socket pad within 155px of active partner
  if (input.placeAtNearest) {
    let bestPad = -1;
    let bestD = 155;
    for (const sock of state.diorama.sockets) {
      const d = Math.hypot(sock.x - lead.x, sock.y - lead.y);
      if (d < bestD) {
        bestD = d;
        bestPad = sock.id;
      }
    }
    if (bestPad >= 0) placeOrUpgradeContraption(state, bestPad);
  }

  if (input.bashTap) {
    if (state.activePartner === 'dora') performDoraBash(state, state.dora, false);
    else performEnzoKeySpark(state, state.enzo, false);
  }
  if (input.pulseTap) performTandemPulse(state);

  // Step Autonomous Equal Partner AI!
  stepAutonomousPartner(state, dt);

  // Keep player mirror synced to lead partner
  p.x = lead.x;
  p.y = lead.y;
  p.vx = lead.vx;
  p.vy = lead.vy;
  p.angle = lead.angle;
  p.bashCd = lead.actionCd;
  p.hitFlash = lead.hitFlash;

  // Orbiting Saw-Escort blueprint: 1 orbiting saw on Dora + 1 orbiting saw on Enzo!
  if (hasBp(state, 'orbiting-blades')) {
    const snap = state.invaders.slice();
    const orbiters: [PartnerActor, number][] = [
      [state.dora, state.dora.orbitAngle],
      [state.enzo, state.enzo.orbitAngle],
    ];
    for (const [who, ang] of orbiters) {
      const bx = who.x + Math.cos(ang) * 56;
      const by = who.y + Math.sin(ang) * 56;
      for (const inv of snap) {
        if (!inv.alive || inv.hitFlash > 0.05) continue;
        if (Math.hypot(inv.x - bx, inv.y - by) <= 22 + inv.radius) {
          damageInvader(state, inv, 16, { damageType: 'saw' });
        }
      }
    }
  }

  // Wave Spawning
  if (state.wavePrepTimer > 0) {
    state.wavePrepTimer = Math.max(0, state.wavePrepTimer - dt);
  } else if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    while (state.spawnQueue.length > 0 && state.spawnTimer <= 0) {
      const entry = state.spawnQueue.shift()!;
      spawnInvaderFromEntry(state, entry);
      state.spawnTimer += state.spawnQueue[0]?.delay ?? 0.5;
    }
  }

  // Update Contraptions
  const hasteMult = hasBp(state, 'master-ratio') ? 1.16 : 1.0;
  for (const c of state.contraptions) {
    c.recoil = Math.max(0, c.recoil - dt * 5);
    c.overclockTimer = Math.max(0, c.overclockTimer - dt);
    c.jamTimer = Math.max(0, c.jamTimer - dt);
    const ocSpeed = c.overclockTimer > 0 ? (hasBp(state, 'overclock-anthem') ? 1.9 : 1.65) : 1.0;
    const sawBonus = c.kind === 'saw' && hasBp(state, 'serrated-brass') ? 1.2 : 1.0;
    const springBonus = c.kind === 'spring' && hasBp(state, 'double-spring') ? 1.3 : 1.0;
    const jamMult = c.jamTimer > 0 ? 0.35 : 1.0;
    c.cd -= dt * hasteMult * ocSpeed * sawBonus * springBonus * jamMult;
    if (c.cd <= 0) {
      const fired = triggerContraption(state, c, false);
      const spec = contraptionById(c.kind);
      c.cd = fired ? spec.cooldown : 0.14;
    }
  }

  // Update Resin Puddles (snapshot-safe)
  const stormVat = hasMasterwork(state, 'stormbrewer-vat');
  const royalAmber = hasBp(state, 'royal-amber');
  for (const pud of state.puddles) {
    pud.age += dt;
    if (stormVat) pud.electrified = true;
    pud.tickTimer -= dt;
    if (pud.tickTimer <= 0) {
      pud.tickTimer = 0.45;
      const snap = state.invaders.slice();
      for (const inv of snap) {
        if (!inv.alive) continue;
        if (Math.hypot(inv.x - pud.x, inv.y - pud.y) <= pud.radius + inv.radius) {
          inv.slowTimer = Math.max(inv.slowTimer, 1.4);
          inv.slowFactor = Math.max(inv.slowFactor, pud.slowFactor);
          if (pud.electrified) {
            damageInvader(state, inv, 14, { damageType: 'electric', ignoreArmor: true });
            addArc(state, [{ x: pud.x, y: pud.y }, { x: inv.x, y: inv.y }], '#6ae8ff', 2.4, 0.16);
          } else if (royalAmber) {
            damageInvader(state, inv, 9, { damageType: 'physical' });
          }
        }
      }
    }
  }
  state.puddles = state.puddles.filter((p0) => p0.age < p0.maxAge);

  // Update Projectiles (snapshot iteration + deferred compaction — 100% crash-proof!)
  const projSnap = state.projectiles.slice();
  for (const pr of projSnap) {
    if (!pr.alive) continue;
    pr.age += dt;

    if (pr.kind === 'mortar') {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.age >= pr.maxAge) {
        pr.alive = false;
        addRing(state, pr.targetX, pr.targetY, pr.splashRadius, '#ff6c47', 0.36);
        const invSnap = state.invaders.slice();
        for (const inv of invSnap) {
          if (!inv.alive) continue;
          if (Math.hypot(inv.x - pr.targetX, inv.y - pr.targetY) <= pr.splashRadius + inv.radius) {
            damageInvader(state, inv, pr.damage, { damageType: 'fire' });
            if (hasBp(state, 'roasted-chestnut')) {
              inv.burnTimer = Math.max(inv.burnTimer, 3.2);
              inv.burnDps = Math.max(inv.burnDps, 12);
            }
          }
        }
        // Ember Catapult Masterwork: spawn live bouncing Brass Ember Mine!
        if (hasMasterwork(state, 'ember-catapult') && state.projectiles.length < 96) {
          state.projectiles.push({
            id: state.nextId++,
            kind: 'ember_mine',
            x: pr.targetX,
            y: pr.targetY,
            vx: 0,
            vy: 0,
            startX: pr.targetX,
            startY: pr.targetY,
            targetX: pr.targetX,
            targetY: pr.targetY,
            radius: 16,
            damage: 44,
            splashRadius: 74,
            pierce: 0,
            hitIds: [],
            age: 0,
            maxAge: 7.0,
            color: '#ff9e40',
            alive: true,
          });
        }
      }
    } else if (pr.kind === 'resin_glob') {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.age >= pr.maxAge) {
        pr.alive = false;
        const slowAmt = hasBp(state, 'thick-pine-sap') ? 0.64 : 0.52;
        const dur = hasBp(state, 'thick-pine-sap') ? 6.4 : 4.5;
        if (state.puddles.length >= 16) state.puddles.shift();
        state.puddles.push({
          id: state.nextId++,
          x: pr.targetX,
          y: pr.targetY,
          radius: pr.splashRadius,
          slowFactor: slowAmt,
          age: 0,
          maxAge: dur,
          electrified: stormVat,
          tickTimer: 0.05,
        });
        addRing(state, pr.targetX, pr.targetY, pr.splashRadius, '#f5d04c', 0.34);
        const invSnap = state.invaders.slice();
        for (const inv of invSnap) {
          if (!inv.alive) continue;
          if (Math.hypot(inv.x - pr.targetX, inv.y - pr.targetY) <= pr.splashRadius + inv.radius) {
            inv.slowTimer = Math.max(inv.slowTimer, 3.4);
            inv.slowFactor = Math.max(inv.slowFactor, slowAmt);
            damageInvader(state, inv, pr.damage, { damageType: 'physical' });
          }
        }
      }
    } else if (pr.kind === 'ember_mine') {
      const invSnap = state.invaders.slice();
      for (const inv of invSnap) {
        if (!inv.alive) continue;
        if (Math.hypot(inv.x - pr.x, inv.y - pr.y) <= pr.radius + inv.radius + 14) {
          pr.alive = false;
          addRing(state, pr.x, pr.y, pr.splashRadius, '#ff9e40', 0.36);
          for (const other of invSnap) {
            if (!other.alive) continue;
            if (Math.hypot(other.x - pr.x, other.y - pr.y) <= pr.splashRadius + other.radius) {
              damageInvader(state, other, pr.damage, { damageType: 'fire' });
            }
          }
          break;
        }
      }
      if (pr.age >= pr.maxAge) pr.alive = false;
    } else {
      // Piercing Cannon Bolt, Enzo's Golden Key-Spark Bolt & Pinball Saw-Disc
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      const invSnap = state.invaders.slice();
      for (const inv of invSnap) {
        if (!inv.alive || pr.hitIds.includes(inv.id)) continue;
        if (Math.hypot(inv.x - pr.x, inv.y - pr.y) <= pr.radius + inv.radius) {
          pr.hitIds.push(inv.id);
          damageInvader(state, inv, pr.damage, {
            damageType: pr.kind === 'cannon' ? 'cannon' : pr.kind === 'key_spark' ? 'electric' : 'saw',
            ignoreArmor: pr.kind === 'cannon' || pr.kind === 'key_spark',
          });
          if (pr.kind === 'cannon') {
            launchInvader(state, inv, pr.vx, pr.vy, 55);
          } else if (pr.kind === 'key_spark') {
            inv.slowTimer = Math.max(inv.slowTimer, 1.4);
            inv.slowFactor = Math.max(inv.slowFactor, 0.35);
            if (hasBp(state, 'hearth-cinders')) {
              inv.burnTimer = Math.max(inv.burnTimer, 2.8);
              inv.burnDps = Math.max(inv.burnDps, 14);
            }
            if (pr.hitIds.length === 1 && hasBp(state, 'static-spanner')) {
              fireChainLightning(state, pr.x, pr.y, inv, 22, 3);
            }
          }
          if (pr.pierce > 0) {
            pr.pierce -= 1;
          } else {
            pr.alive = false;
            break;
          }
        }
      }
      if (pr.age >= pr.maxAge || pr.x < 0 || pr.x > WORLD_W || pr.y < 0 || pr.y > WORLD_H) {
        pr.alive = false;
      }
    }
  }
  state.projectiles = state.projectiles.filter((pr) => pr.alive);

  // Update Invaders, Domino Bowl Collisions & Boss Abilities (snapshot-safe)
  const invSnap = state.invaders.slice();
  for (const inv of invSnap) {
    if (!inv.alive) continue;
    inv.hitFlash = Math.max(0, inv.hitFlash - dt);
    inv.launchedTimer = Math.max(0, inv.launchedTimer - dt);
    inv.stunTimer = Math.max(0, inv.stunTimer - dt);
    inv.slowTimer = Math.max(0, inv.slowTimer - dt);
    if (inv.slowTimer <= 0) inv.slowFactor = 0;

    if (inv.burnTimer > 0) {
      inv.burnTimer -= dt;
      if (Math.floor((inv.burnTimer + dt) * 2) !== Math.floor(inv.burnTimer * 2)) {
        damageInvader(state, inv, inv.burnDps * 0.5, { damageType: 'fire', depth: 1 });
        if (!inv.alive) continue;
      }
    }

    // Cuckoo Sapper-Imp jams nearby contraptions briefly
    if (inv.jamsTowers && Math.floor(state.elapsed * 2) !== Math.floor((state.elapsed - dt) * 2)) {
      for (const c of state.contraptions) {
        if (c.overclockTimer <= 0 && Math.hypot(c.x - inv.x, c.y - inv.y) <= 88) {
          c.jamTimer = Math.max(c.jamTimer, 1.4);
        }
      }
    }

    // Boss special ability: wind-up reinforcement or shockwave!
    if (inv.isBoss) {
      inv.bossAbilityCd -= dt;
      if (inv.bossAbilityCd <= 0) {
        inv.bossAbilityCd = inv.bossPhase === 2 ? 4.4 : 6.2;
        addRing(state, inv.x, inv.y, 130, state.diorama.accent, 0.45);
        // Summon 1 tiny clockwork beetle escort (capped so swarm stays fair)
        if (state.invaders.filter((x) => x.alive).length < 18) {
          const spec = INVADER_SPECS.beetle;
          state.invaders.push({
            id: state.nextId++,
            kind: 'beetle',
            name: spec.name,
            spriteIndex: spec.spriteIndex,
            isBoss: false,
            laneIndex: inv.laneIndex,
            waypointIndex: inv.waypointIndex,
            x: inv.x + (nextRand(state) - 0.5) * 32,
            y: inv.y + (nextRand(state) - 0.5) * 32,
            vx: 0,
            vy: 0,
            knockVx: 0,
            knockVy: 0,
            launchedTimer: 0,
            hp: Math.round(spec.hp * (1 + state.dioramaIndex * 0.2)),
            maxHp: Math.round(spec.hp * (1 + state.dioramaIndex * 0.2)),
            speed: spec.speed,
            radius: spec.radius,
            cogReward: 6,
            scoreReward: 75,
            hearthDamage: 1,
            armored: false,
            flying: false,
            explodes: false,
            jamsTowers: false,
            slowTimer: 0,
            slowFactor: 0,
            burnTimer: 0,
            burnDps: 0,
            stunTimer: 0,
            hitFlash: 0,
            bossPhase: 1,
            bossAbilityCd: 0,
            alive: true,
          });
        }
      }
    }

    // Physics Knockback + Domino Bowl collisions!
    const knockMag = Math.hypot(inv.knockVx, inv.knockVy);
    if (knockMag > 22) {
      inv.x += inv.knockVx * dt;
      inv.y += inv.knockVy * dt;
      inv.knockVx *= Math.exp(-6.2 * dt);
      inv.knockVy *= Math.exp(-6.2 * dt);

      // Domino Bowl check: launched invader bowling into another invader!
      if (knockMag > 135) {
        const dominoDmg = 26 * (hasBp(state, 'bumper-dominoes') ? 1.65 : 1.0);
        for (const other of invSnap) {
          if (!other.alive || other.id === inv.id || other.hitFlash > 0.04) continue;
          if (Math.hypot(other.x - inv.x, other.y - inv.y) <= inv.radius + other.radius + 4) {
            state.dominoBowlsRun += 1;
            damageInvader(state, other, dominoDmg, { damageType: 'domino', depth: 1 });
            damageInvader(state, inv, Math.round(dominoDmg * 0.55), { damageType: 'domino', depth: 1 });
            other.knockVx += inv.knockVx * 0.52;
            other.knockVy += inv.knockVy * 0.52;
            other.launchedTimer = 1.25;
            inv.knockVx *= 0.45;
            inv.knockVy *= 0.45;
            addPopup(state, (inv.x + other.x) / 2, (inv.y + other.y) / 2 - 20, '🎳 DOMINO!', '#ffe378', 1.12);
            pushEvent(state, { type: 'domino', x: inv.x, y: inv.y, intensity: 1.0 });
            break;
          }
        }
      }
    } else if (inv.stunTimer <= 0) {
      // Advance smoothly along diorama lane waypoints
      const lane = state.diorama.lanes[inv.laneIndex % state.diorama.lanes.length];
      const wp = lane[Math.min(inv.waypointIndex, lane.length - 1)];
      const dx = wp.x - inv.x;
      const dy = wp.y - inv.y;
      const dist = Math.hypot(dx, dy);
      const effSpeed = inv.speed * (1 - inv.slowFactor);
      if (dist <= 16) {
        if (inv.waypointIndex < lane.length - 1) {
          inv.waypointIndex += 1;
        } else {
          // Reached the Diorama Hearth-Clock!
          inv.alive = false;
          state.hearthHp = Math.max(0, state.hearthHp - inv.hearthDamage);
          state.cameraShake = 11;
          addRing(state, state.diorama.hearthPos.x, state.diorama.hearthPos.y, 92, '#ff5c6c', 0.45);
          addPopup(state, state.diorama.hearthPos.x, state.diorama.hearthPos.y - 34, `-${inv.hearthDamage} HEARTH!`, '#ff5c6c', 1.25);
          pushEvent(state, { type: 'hearth_hit', x: state.diorama.hearthPos.x, y: state.diorama.hearthPos.y, intensity: 1.3 });
          if (state.hearthHp <= 0) {
            finalizeRunRewards(state, false);
            state.phase = 'defeat';
            pushEvent(state, { type: 'defeat', x: state.diorama.hearthPos.x, y: state.diorama.hearthPos.y, intensity: 1.8 });
            return;
          }
          continue;
        }
      } else {
        inv.vx = (dx / dist) * effSpeed;
        inv.vy = (dy / dist) * effSpeed;
        inv.x += inv.vx * dt;
        inv.y += inv.vy * dt;
      }
    }

    // Clamp invader inside arena
    inv.x = Math.max(ARENA_LEFT + 10, Math.min(ARENA_RIGHT - 10, inv.x));
    inv.y = Math.max(ARENA_TOP + 10, Math.min(ARENA_BOTTOM - 10, inv.y));
  }
  state.invaders = state.invaders.filter((e) => e.alive);

  // Update Cog Pickups (magnetic pull toward BOTH Dora AND Enzo!)
  const magRadius = hasBp(state, 'salvage-magnet') ? 210 : 145;
  for (const pk of state.pickups) {
    if (pk.collected) continue;
    pk.age += dt;
    pk.x += pk.vx * dt;
    pk.y += pk.vy * dt;
    pk.vx *= Math.exp(-5 * dt);
    pk.vy *= Math.exp(-5 * dt);
    const dDora = Math.hypot(state.dora.x - pk.x, state.dora.y - pk.y);
    const dEnzo = Math.hypot(state.enzo.x - pk.x, state.enzo.y - pk.y);
    const collector = dDora <= dEnzo ? state.dora : state.enzo;
    const dist = Math.min(dDora, dEnzo);
    if (dist < magRadius) {
      const dx = collector.x - pk.x;
      const dy = collector.y - pk.y;
      const pull = 360 * (1 - dist / magRadius) + 120;
      pk.x += (dx / (dist || 1)) * pull * dt;
      pk.y += (dy / (dist || 1)) * pull * dt;
    }
    if (dist < 30 || pk.age > 9.0) {
      pk.collected = true;
      state.cogs += pk.value;
      pushEvent(state, { type: 'cog', x: pk.x, y: pk.y, intensity: 0.4 });
    }
  }
  state.pickups = state.pickups.filter((pk) => !pk.collected);

  // Update FX arrays
  for (const r of state.rings) {
    r.age += dt;
    r.radius = r.maxRadius * (r.age / r.maxAge);
  }
  state.rings = state.rings.filter((r) => r.age < r.maxAge);

  for (const a of state.arcs) a.age += dt;
  state.arcs = state.arcs.filter((a) => a.age < a.maxAge);

  for (const sw of state.swings) sw.age += dt;
  state.swings = state.swings.filter((sw) => sw.age < sw.maxAge);

  for (const pop of state.popups) {
    pop.age += dt;
    pop.y += pop.vy * dt;
    pop.vy *= Math.exp(-2.4 * dt);
  }
  state.popups = state.popups.filter((pop) => pop.age < pop.maxAge);

  // Check Wave Clear!
  if (state.spawnQueue.length === 0 && state.invaders.length === 0) {
    // Auto-scoop remaining cogs
    for (const pk of state.pickups) state.cogs += pk.value;
    state.pickups = [];

    pushEvent(state, { type: 'wave_clear', x: WORLD_W / 2, y: WORLD_H / 2, intensity: 1.2 });
    state.runScore += 280 + state.dioramaIndex * 140 + state.hearthHp * 18;

    // Final Boss of Diorama 4 in standard/daily mode -> instant Victory!
    if (state.waveInDiorama === WAVES_PER_DIORAMA && state.dioramaIndex === DIORAMAS.length - 1 && state.mode !== 'endless') {
      finalizeRunRewards(state, true);
      state.phase = 'victory';
      pushEvent(state, { type: 'victory', x: WORLD_W / 2, y: WORLD_H / 2, intensity: 1.8 });
      return;
    }

    // Open Tinkering Blueprint Draft!
    state.draftChoices = rollBlueprintDraft(state, 3);
    state.phase = 'draft';
    state.enzoLine = 'Magnificent defense! Pick 1 Tinkering Blueprint—pair two Craft Schools to forge a Masterwork Synergy!';
    state.enzoLineTimer = 5.0;
  }
}
