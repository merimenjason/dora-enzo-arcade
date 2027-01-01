// Pure deterministic simulation engine for GOLDVEIN (Game 162).
// Zero DOM dependencies — drives real-time destructible earth carving, burrow-and-breach physics,
// 24 Relics, 6 Named Duo Evolutions, 4 multi-phase Bosses, hidden buried secrets, Shop/Shrine/Vaults,
// Daily Seeded Dig, Endless Deep-Vein, and versioned save persistence (goldvein-v1).

import {
  BIOMES,
  BiomeSpec,
  CAMP_UPGRADES,
  CHASSIS_LIST,
  ChamberNodeKind,
  ChassisId,
  DuoEvolutionSpec,
  ENEMY_ARCHETYPES,
  EnemyArchetypeId,
  RELICS,
  RelicSpec,
  activeDuoEvolutions,
  chassisById,
  dailyDigForDate,
  relicById,
} from './goldvein-data.js';

export const SAVE_KEY = 'goldvein-v1';
export const FIXED_DT = 1 / 60;
export const WORLD_W = 1280;
export const WORLD_H = 760;
export const SURFACE_Y = 290;
export const CELL_SIZE = 10;
export const GRID_W = WORLD_W / CELL_SIZE; // 128
export const GRID_H = WORLD_H / CELL_SIZE; // 76

// Cell types in destructible terrain grid
export const CELL_AIR = 0;
export const CELL_SOIL = 1;
export const CELL_DENSE = 2;
export const CELL_JADE = 3;
export const CELL_AMBER = 4;

export type RunMode = 'standard' | 'daily' | 'endless';
export type GamePhase =
  | 'title'
  | 'camp'
  | 'route'
  | 'playing'
  | 'draft'
  | 'shop'
  | 'shrine'
  | 'journal'
  | 'victory'
  | 'defeat';

export interface InputState {
  steerX: number; // -1..1
  steerY: number; // -1..1
  boost: boolean; // Space / Left-Click: auger overdrive & parry
  slam: boolean; // Shift / E / Right-Click: airborne Meteor Slam or underground Drill Lunge
  aimX?: number | null; // optional world-space pointer steering
  aimY?: number | null;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  inSoil: boolean;
  wasInSoil: boolean;
  boosting: boolean;
  slamming: boolean;
  slamCd: number;
  breachSurgeTimer: number;
  overdriveHeat: number; // 0..1
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  invulnTimer: number;
  hitFlash: number;
  veinsCarved: number;
  banyanShieldCd: number;
  staticTickTimer: number;
  wakeDropTimer: number;
  hitCounter: number;
  combo: number;
  comboTimer: number;
}

export interface EnemyEntity {
  id: number;
  archetype: EnemyArchetypeId | 'boss';
  name: string;
  spriteIndex: number;
  isBoss: boolean;
  bossBiomeIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  armored: boolean;
  burrows: boolean;
  flies: boolean;
  shoots: boolean;
  phase: 1 | 2;
  aiState: 'patrol' | 'telegraph' | 'attack' | 'recover';
  aiTimer: number;
  telegraphMax: number;
  targetX: number;
  targetY: number;
  stunTimer: number;
  hitFlash: number;
  hitCooldown: number;
  score: number;
  jadeDrop: number;
  alive: boolean;
}

export interface ProjectileEntity {
  id: number;
  friendly: boolean;
  kind: 'jade' | 'lava' | 'pollen' | 'echo' | 'enemy_orb' | 'reflected';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  homing: boolean;
  gravity: boolean;
  pierce: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface EmberMine {
  id: number;
  x: number;
  y: number;
  damage: number;
  age: number;
  maxAge: number;
}

export interface BuriedSecret {
  id: number;
  kind: 'chest' | 'acorn';
  x: number;
  y: number;
  radius: number;
  found: boolean;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface ShockwaveFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  color: string;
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

export interface RouteChoice {
  kind: ChamberNodeKind;
  title: string;
  desc: string;
  icon: string;
  rewardHint: string;
}

export interface ShopOffer {
  id: string;
  kind: 'relic' | 'heal' | 'shield';
  relicId?: string;
  name: string;
  desc: string;
  icon: string;
  price: number;
  bought: boolean;
}

export interface GoldveinEvent {
  type:
    | 'breach'
    | 'dive'
    | 'slam'
    | 'hit'
    | 'crit'
    | 'ko'
    | 'boss_phase2'
    | 'boss_ko'
    | 'jade'
    | 'amber_boom'
    | 'secret'
    | 'compass_ping'
    | 'lightning'
    | 'bell'
    | 'parry'
    | 'hurt'
    | 'duo_unlock'
    | 'chamber_clear'
    | 'victory'
    | 'defeat';
  x: number;
  y: number;
  intensity: number;
  label?: string;
}

export interface CampUpgrades {
  hull: number;
  auger: number;
  compass: number;
  pouch: number;
}

export interface SaveData {
  version: 1;
  bankJade: number;
  unlockedChassis: ChassisId[];
  selectedChassis: ChassisId;
  upgrades: CampUpgrades;
  discoveredRelics: string[];
  defeatedBosses: number[]; // biome indices 0..3
  secretsFoundTotal: number;
  bestScore: number;
  bestEndlessDepth: number;
  dailyBestScores: Record<string, number>;
  runsCompleted: number;
  muted: boolean;
}

export interface GoldveinState {
  seed: number;
  rngState: number;
  mode: RunMode;
  phase: GamePhase;
  paused: boolean;
  dailyDateKey: string | null;
  chassis: ChassisId;
  biomeIndex: number; // 0..3 (wraps in Endless)
  endlessLoop: number; // 0 = standard, 1+ = endless loops
  chamberInBiome: number; // 1..4 (4 = Boss!)
  chamberKind: ChamberNodeKind;
  biome: BiomeSpec;
  // Destructible terrain grid (GRID_W * GRID_H Uint8Array)
  terrain: Uint8Array;
  terrainVersion: number; // increments when freshly generated
  carvedThisTick: { gx: number; gy: number }[];
  carvedCircles: { x: number; y: number; r: number }[];
  // Entities
  player: PlayerState;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  emberMines: EmberMine[];
  secrets: BuriedSecret[];
  lightningArcs: LightningArc[];
  shockwaves: ShockwaveFx[];
  popups: FloatingPopup[];
  // Roguelite run progression
  runJade: number;
  runScore: number;
  relics: string[];
  activeDuos: DuoEvolutionSpec[];
  draftChoices: RelicSpec[];
  routeChoices: RouteChoice[];
  shopOffers: ShopOffer[];
  shrineDone: boolean;
  // Juice & feedback
  elapsed: number;
  chamberElapsed: number;
  hitStop: number;
  slowMoTimer: number;
  cameraShake: number;
  compassPingTimer: number;
  nearestSecretDist: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  enzoLine: string;
  enzoLineTimer: number;
  nextId: number;
  // Stats for end summary
  enemiesDefeatedRun: number;
  secretsFoundRun: number;
  bestComboRun: number;
  breachesRun: number;
  save: SaveData;
  events: GoldveinEvent[];
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    bankJade: 0,
    unlockedChassis: ['badger'],
    selectedChassis: 'badger',
    upgrades: { hull: 0, auger: 0, compass: 0, pouch: 0 },
    discoveredRelics: ['jade-splinter'],
    defeatedBosses: [],
    secretsFoundTotal: 0,
    bestScore: 0,
    bestEndlessDepth: 0,
    dailyBestScores: {},
    runsCompleted: 0,
    muted: false,
  };
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const chassisIds = new Set(CHASSIS_LIST.map((c) => c.id));
  const relicIds = new Set(RELICS.map((r) => r.id));

  const unlockedChassis: ChassisId[] = ['badger'];
  if (Array.isArray(o.unlockedChassis)) {
    for (const c of o.unlockedChassis) {
      if (typeof c === 'string' && chassisIds.has(c as ChassisId) && !unlockedChassis.includes(c as ChassisId)) {
        unlockedChassis.push(c as ChassisId);
      }
    }
  }
  const selectedChassis =
    typeof o.selectedChassis === 'string' && unlockedChassis.includes(o.selectedChassis as ChassisId)
      ? (o.selectedChassis as ChassisId)
      : 'badger';

  const rawUp = o.upgrades && typeof o.upgrades === 'object' ? (o.upgrades as Record<string, unknown>) : {};
  const clampUp = (k: keyof CampUpgrades, max: number) =>
    typeof rawUp[k] === 'number' && Number.isFinite(rawUp[k]) ? Math.max(0, Math.min(max, Math.floor(rawUp[k] as number))) : 0;

  const discoveredRelics: string[] = ['jade-splinter'];
  if (Array.isArray(o.discoveredRelics)) {
    for (const r of o.discoveredRelics) {
      if (typeof r === 'string' && relicIds.has(r) && !discoveredRelics.includes(r)) discoveredRelics.push(r);
    }
  }
  const defeatedBosses: number[] = [];
  if (Array.isArray(o.defeatedBosses)) {
    for (const b of o.defeatedBosses) {
      if (typeof b === 'number' && Number.isInteger(b) && b >= 0 && b < BIOMES.length && !defeatedBosses.includes(b)) {
        defeatedBosses.push(b);
      }
    }
  }
  const dailyBestScores: Record<string, number> = {};
  if (o.dailyBestScores && typeof o.dailyBestScores === 'object') {
    for (const [k, v] of Object.entries(o.dailyBestScores as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        dailyBestScores[k] = Math.floor(v);
      }
    }
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

  return {
    version: 1,
    bankJade: num(o.bankJade),
    unlockedChassis,
    selectedChassis,
    upgrades: {
      hull: clampUp('hull', 4),
      auger: clampUp('auger', 4),
      compass: clampUp('compass', 4),
      pouch: clampUp('pouch', 3),
    },
    discoveredRelics,
    defeatedBosses,
    secretsFoundTotal: num(o.secretsFoundTotal),
    bestScore: num(o.bestScore),
    bestEndlessDepth: num(o.bestEndlessDepth),
    dailyBestScores,
    runsCompleted: num(o.runsCompleted),
    muted: Boolean(o.muted),
  };
}

export function serializeSave(s: SaveData): string {
  return JSON.stringify(s);
}

export function parseSave(raw: string | null): SaveData {
  if (!raw) return defaultSave();
  try {
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

export function nextRand(state: GoldveinState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function hasRelic(state: GoldveinState, id: string): boolean {
  return state.relics.includes(id);
}

export function hasDuo(state: GoldveinState, id: string): boolean {
  return state.activeDuos.some((d) => d.id === id);
}

function addPopup(state: GoldveinState, x: number, y: number, text: string, color: string, scale = 1) {
  if (state.popups.length >= 28) state.popups.shift();
  state.popups.push({
    id: state.nextId++,
    x,
    y,
    vy: -54,
    text,
    color,
    scale,
    age: 0,
    maxAge: 0.9,
  });
}

function addShockwave(state: GoldveinState, x: number, y: number, maxRadius: number, color: string) {
  if (state.shockwaves.length >= 16) state.shockwaves.shift();
  state.shockwaves.push({
    x,
    y,
    radius: 16,
    maxRadius,
    age: 0,
    maxAge: 0.36,
    color,
  });
}

function addEvent(state: GoldveinState, ev: GoldveinEvent) {
  state.events.push(ev);
}

export function isSoilAt(state: GoldveinState, x: number, y: number): boolean {
  const gx = Math.floor(x / CELL_SIZE);
  const gy = Math.floor(y / CELL_SIZE);
  if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
  return state.terrain[gy * GRID_W + gx] !== CELL_AIR;
}

export function generateChamberTerrain(state: GoldveinState): void {
  const grid = state.terrain;
  grid.fill(CELL_AIR);

  // Rolling organic surface hill profile using seeded sine harmonics
  const p1 = nextRand(state) * Math.PI * 2;
  const p2 = nextRand(state) * Math.PI * 2;
  for (let gx = 0; gx < GRID_W; gx++) {
    const wave = Math.sin(gx * 0.08 + p1) * 2.6 + Math.cos(gx * 0.17 + p2) * 1.4;
    const surfGy = Math.round(SURFACE_Y / CELL_SIZE + wave);
    for (let gy = surfGy; gy < GRID_H; gy++) {
      grid[gy * GRID_W + gx] = gy > surfGy + 24 && (gx + gy) % 7 === 0 ? CELL_DENSE : CELL_SOIL;
    }
  }

  // Embed rich Jade Veins (12 clusters) and explosive Amber Sap Pockets (7 clusters)!
  const jadeClusters = state.chamberKind === 'vault' ? 18 : 11;
  for (let c = 0; c < jadeClusters; c++) {
    const cx = 10 + Math.floor(nextRand(state) * (GRID_W - 20));
    const cy = Math.floor(SURFACE_Y / CELL_SIZE) + 6 + Math.floor(nextRand(state) * (GRID_H - Math.floor(SURFACE_Y / CELL_SIZE) - 12));
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy <= 5) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 2 && nx < GRID_W - 2 && ny >= 2 && ny < GRID_H - 2 && grid[ny * GRID_W + nx] !== CELL_AIR) {
            grid[ny * GRID_W + nx] = CELL_JADE;
          }
        }
      }
    }
  }

  const amberClusters = state.biomeIndex === 2 ? 11 : 7;
  for (let c = 0; c < amberClusters; c++) {
    const cx = 12 + Math.floor(nextRand(state) * (GRID_W - 24));
    const cy = Math.floor(SURFACE_Y / CELL_SIZE) + 7 + Math.floor(nextRand(state) * (GRID_H - Math.floor(SURFACE_Y / CELL_SIZE) - 14));
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy <= 4) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 2 && nx < GRID_W - 2 && ny >= 2 && ny < GRID_H - 2 && grid[ny * GRID_W + nx] !== CELL_AIR) {
            grid[ny * GRID_W + nx] = CELL_AMBER;
          }
        }
      }
    }
  }

  // Carve 2 natural subterranean grotto pockets so underground combat has exhilarating rhythm
  for (let g = 0; g < 2; g++) {
    const cx = 24 + Math.floor(nextRand(state) * (GRID_W - 48));
    const cy = Math.floor(SURFACE_Y / CELL_SIZE) + 16 + Math.floor(nextRand(state) * 18);
    const rx = 7 + Math.floor(nextRand(state) * 4);
    const ry = 4 + Math.floor(nextRand(state) * 3);
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 2 && nx < GRID_W - 2 && ny >= 2 && ny < GRID_H - 2) {
            grid[ny * GRID_W + nx] = CELL_AIR;
          }
        }
      }
    }
  }

  state.terrainVersion += 1;
}

function carveCircle(state: GoldveinState, worldX: number, worldY: number, radiusPx: number): {
  carved: number;
  jadeHit: number;
  amberPos: { x: number; y: number } | null;
} {
  const cgx = Math.floor(worldX / CELL_SIZE);
  const cgy = Math.floor(worldY / CELL_SIZE);
  const rCells = Math.ceil(radiusPx / CELL_SIZE);
  const r2 = (radiusPx / CELL_SIZE) ** 2;
  let carved = 0;
  let jadeHit = 0;
  let amberPos: { x: number; y: number } | null = null;

  for (let dy = -rCells; dy <= rCells; dy++) {
    const gy = cgy + dy;
    if (gy < 1 || gy >= GRID_H - 1) continue;
    for (let dx = -rCells; dx <= rCells; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const gx = cgx + dx;
      if (gx < 1 || gx >= GRID_W - 1) continue;
      const idx = gy * GRID_W + gx;
      const val = state.terrain[idx];
      if (val !== CELL_AIR) {
        if (val === CELL_JADE) jadeHit += 1;
        if (val === CELL_AMBER && !amberPos) amberPos = { x: gx * CELL_SIZE + 5, y: gy * CELL_SIZE + 5 };
        state.terrain[idx] = CELL_AIR;
        state.carvedThisTick.push({ gx, gy });
        carved += 1;
      }
    }
  }
  if (carved > 0) {
    if (state.carvedCircles.length >= 420) state.carvedCircles.shift();
    state.carvedCircles.push({ x: worldX, y: worldY, r: radiusPx });
  }
  return { carved, jadeHit, amberPos };
}

function grantRelic(state: GoldveinState, relicId: string): void {
  if (!relicById(relicId)) return;
  const beforeDuos = new Set(state.activeDuos.map((d) => d.id));
  if (!state.relics.includes(relicId)) {
    state.relics.push(relicId);
  }
  if (!state.save.discoveredRelics.includes(relicId)) {
    state.save.discoveredRelics.push(relicId);
  }
  if (relicId === 'honey-armor') {
    state.player.maxHp += 2;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
  }
  state.activeDuos = activeDuoEvolutions(state.relics);
  for (const duo of state.activeDuos) {
    if (!beforeDuos.has(duo.id)) {
      state.bannerText = `DUO EVOLUTION: ${duo.name}!`;
      state.bannerSubtext = duo.desc;
      state.bannerTimer = 3.2;
      addEvent(state, { type: 'duo_unlock', x: state.player.x, y: state.player.y, intensity: 1.5, label: duo.name });
    }
  }
}

function spawnEnemiesForChamber(state: GoldveinState): void {
  state.enemies = [];
  const biome = state.biome;
  const depthScale = 1 + state.biomeIndex * 0.16 + state.endlessLoop * 0.32;

  if (state.chamberKind === 'boss') {
    const bossHp = Math.round(biome.bossHp * (1 + state.endlessLoop * 0.42));
    state.enemies.push({
      id: state.nextId++,
      archetype: 'boss',
      name: biome.bossName,
      spriteIndex: biome.bossSpriteIndex,
      isBoss: true,
      bossBiomeIndex: biome.index,
      x: WORLD_W * 0.74,
      y: SURFACE_Y + 12,
      vx: -60,
      vy: 0,
      radius: biome.bossRadius,
      hp: bossHp,
      maxHp: bossHp,
      armored: biome.index === 0 || biome.index === 3,
      burrows: biome.index === 1 || biome.index === 3,
      flies: biome.index === 2 || biome.index === 3,
      shoots: true,
      phase: 1,
      aiState: 'patrol',
      aiTimer: 1.3,
      telegraphMax: 0.9,
      targetX: state.player.x,
      targetY: state.player.y,
      stunTimer: 0,
      hitFlash: 0,
      hitCooldown: 0,
      score: 1200 + biome.index * 450,
      jadeDrop: 55 + biome.index * 20,
      alive: true,
    });
    return;
  }

  const count = (state.chamberKind === 'vault' ? 6 : 4) + Math.min(4, state.chamberInBiome + state.biomeIndex);
  for (let i = 0; i < count; i++) {
    const archId = biome.enemyPool[Math.floor(nextRand(state) * biome.enemyPool.length)];
    const arch = ENEMY_ARCHETYPES[archId];
    const ex = 360 + nextRand(state) * (WORLD_W - 460);
    const ey = arch.flies
      ? 85 + nextRand(state) * (SURFACE_Y - 120)
      : arch.burrows
        ? SURFACE_Y + 80 + nextRand(state) * (WORLD_H - SURFACE_Y - 150)
        : SURFACE_Y - 26;
    const hp = Math.round(arch.hp * depthScale);
    state.enemies.push({
      id: state.nextId++,
      archetype: archId,
      name: arch.name,
      spriteIndex: arch.spriteIndex,
      isBoss: false,
      bossBiomeIndex: -1,
      x: ex,
      y: ey,
      vx: (nextRand(state) - 0.5) * arch.speed,
      vy: 0,
      radius: arch.radius,
      hp,
      maxHp: hp,
      armored: arch.armored,
      burrows: arch.burrows,
      flies: arch.flies,
      shoots: arch.shoots,
      phase: 1,
      aiState: 'patrol',
      aiTimer: 1.1 + nextRand(state) * 1.4,
      telegraphMax: 0.72,
      targetX: state.player.x,
      targetY: state.player.y,
      stunTimer: 0,
      hitFlash: 0,
      hitCooldown: 0,
      score: arch.score,
      jadeDrop: arch.jadeDrop,
      alive: true,
    });
  }
}

function spawnBuriedSecrets(state: GoldveinState): void {
  state.secrets = [];
  const count = state.chamberKind === 'vault' ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const sx = 220 + nextRand(state) * (WORLD_W - 360);
    const sy = SURFACE_Y + 180 + nextRand(state) * (WORLD_H - SURFACE_Y - 250);
    state.secrets.push({
      id: state.nextId++,
      kind: i === 0 && state.chamberInBiome % 2 === 1 ? 'acorn' : 'chest',
      x: sx,
      y: sy,
      radius: 28,
      found: false,
    });
  }
}

function rollRelicDraft(state: GoldveinState, count = 3): RelicSpec[] {
  const unowned = RELICS.filter((r) => !state.relics.includes(r.id));
  const pool = unowned.length >= count ? unowned.slice() : RELICS.slice();
  const out: RelicSpec[] = [];
  while (out.length < count && pool.length > 0) {
    const idx = Math.floor(nextRand(state) * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

function rollRouteChoices(state: GoldveinState): RouteChoice[] {
  const nextChamber = state.chamberInBiome + 1;
  if (nextChamber >= 4) {
    return [
      {
        kind: 'boss',
        title: `Boss Chamber: ${state.biome.bossName}`,
        desc: state.biome.bossIntroLine,
        icon: '👑',
        rewardHint: 'Mythic Relic Draft + Next Depth',
      },
    ];
  }
  const pool: RouteChoice[] = [
    {
      kind: 'combat',
      title: 'Jade Vein Tunnel',
      desc: 'Dense subterranean monsters guarding rich emerald veins and a buried secret.',
      icon: '⛏️',
      rewardHint: 'Relic Draft + Jade Shards',
    },
    {
      kind: 'shop',
      title: 'Enzo’s Tinker Outpost',
      desc: 'Spend Jade Shards on curated Relics, hull repairs, and crystal shields.',
      icon: '🛒',
      rewardHint: '3 Relics + Repairs',
    },
    {
      kind: 'shrine',
      title: 'Ancient Banyan Shrine',
      desc: 'Claim a free Relic blessing or restore full hull HP before the boss.',
      icon: '⛩️',
      rewardHint: 'Free Blessing',
    },
    {
      kind: 'vault',
      title: 'Cursed Geode Vault',
      desc: 'High-risk chamber teeming with elites, double buried secrets & bonus shards!',
      icon: '💎',
      rewardHint: '2 Secrets + Rare Relic',
    },
  ];
  const aIdx = Math.floor(nextRand(state) * pool.length);
  const first = pool.splice(aIdx, 1)[0];
  const bIdx = Math.floor(nextRand(state) * pool.length);
  const second = pool.splice(bIdx, 1)[0];
  return [first, second];
}

function openShopForChamber(state: GoldveinState): void {
  const discount = hasRelic(state, 'compass-fortune') ? 0.78 : 1.0;
  const picks = rollRelicDraft(state, 3);
  state.shopOffers = [
    ...picks.map((r) => ({
      id: `shop-${r.id}`,
      kind: 'relic' as const,
      relicId: r.id,
      name: r.name,
      desc: r.shortDesc,
      icon: r.icon,
      price: Math.round(r.price * discount),
      bought: false,
    })),
    {
      id: 'shop-heal',
      kind: 'heal',
      name: 'Banyan Nectar Repair',
      desc: 'Restore +3 Hull HP immediately.',
      icon: '❤️',
      price: Math.round(28 * discount),
      bought: false,
    },
    {
      id: 'shop-shield',
      kind: 'shield',
      name: 'Jade Crystal Ward',
      desc: 'Add +2 protective Crystal Shield pips.',
      icon: '🛡️',
      price: Math.round(24 * discount),
      bought: false,
    },
  ];
  state.phase = 'shop';
  state.enzoLine = 'Welcome to my underground stall, Dora! Check out these synergies!';
  state.enzoLineTimer = 4.0;
}

function beginChamber(state: GoldveinState, kind: ChamberNodeKind): void {
  state.chamberKind = kind;
  state.chamberElapsed = 0;
  state.projectiles = [];
  state.emberMines = [];
  state.lightningArcs = [];
  state.shockwaves = [];
  state.popups = [];
  state.carvedThisTick = [];
  state.carvedCircles = [];

  if (kind === 'shop') {
    openShopForChamber(state);
    return;
  }
  if (kind === 'shrine') {
    state.shrineDone = false;
    state.draftChoices = rollRelicDraft(state, 3);
    state.phase = 'shrine';
    state.enzoLine = 'An ancient Banyan Shrine! Take a Relic blessing or mend the hull!';
    state.enzoLineTimer = 4.0;
    return;
  }

  generateChamberTerrain(state);
  const p = state.player;
  p.x = 155;
  p.y = SURFACE_Y + 75;
  p.vx = 250;
  p.vy = 0;
  p.angle = 0;
  p.inSoil = true;
  p.wasInSoil = true;
  p.slamming = false;
  p.slamCd = 0;
  p.breachSurgeTimer = 0;
  p.invulnTimer = 0.8;
  carveCircle(state, p.x, p.y, 34);

  spawnEnemiesForChamber(state);
  spawnBuriedSecrets(state);
  state.phase = 'playing';
  state.bannerText = kind === 'boss' ? `BOSS: ${state.biome.bossName}` : `${state.biome.name} · Chamber ${state.chamberInBiome}`;
  state.bannerSubtext = kind === 'boss' ? state.biome.bossTitle : kind === 'vault' ? 'Cursed Geode Vault · 2 Buried Secrets!' : state.biome.subtitle;
  state.bannerTimer = 2.5;
  state.enzoLine =
    kind === 'boss'
      ? state.biome.bossIntroLine
      : 'Hold Space to boost through soil, erupt upward to Breach, Shift to Meteor Slam!';
  state.enzoLineTimer = 4.2;
}

export function createGameState(seed = 162162, initialSave?: SaveData): GoldveinState {
  const save = initialSave ? sanitizeSave(initialSave) : defaultSave();
  const chassis = chassisById(save.selectedChassis);
  const maxHp = chassis.maxHp + save.upgrades.hull;
  const startRelics = [chassis.startRelic];
  const state: GoldveinState = {
    seed,
    rngState: seed >>> 0,
    mode: 'standard',
    phase: 'title',
    paused: false,
    dailyDateKey: null,
    chassis: chassis.id,
    biomeIndex: 0,
    endlessLoop: 0,
    chamberInBiome: 1,
    chamberKind: 'combat',
    biome: BIOMES[0],
    terrain: new Uint8Array(GRID_W * GRID_H),
    terrainVersion: 0,
    carvedThisTick: [],
    carvedCircles: [],
    player: {
      x: 220,
      y: SURFACE_Y + 80,
      vx: 220,
      vy: 0,
      angle: 0,
      radius: 22,
      inSoil: true,
      wasInSoil: true,
      boosting: false,
      slamming: false,
      slamCd: 0,
      breachSurgeTimer: 0,
      overdriveHeat: 0,
      hp: maxHp,
      maxHp,
      shield: 1,
      maxShield: 3,
      invulnTimer: 0,
      hitFlash: 0,
      veinsCarved: 0,
      banyanShieldCd: 0,
      staticTickTimer: 0,
      wakeDropTimer: 0,
      hitCounter: 0,
      combo: 0,
      comboTimer: 0,
    },
    enemies: [],
    projectiles: [],
    emberMines: [],
    secrets: [],
    lightningArcs: [],
    shockwaves: [],
    popups: [],
    runJade: save.upgrades.pouch * 30,
    runScore: 0,
    relics: startRelics,
    activeDuos: activeDuoEvolutions(startRelics),
    draftChoices: [],
    routeChoices: [],
    shopOffers: [],
    shrineDone: false,
    elapsed: 0,
    chamberElapsed: 0,
    hitStop: 0,
    slowMoTimer: 0,
    cameraShake: 0,
    compassPingTimer: 0,
    nearestSecretDist: 9999,
    bannerText: '',
    bannerSubtext: '',
    bannerTimer: 0,
    enzoLine: 'Ready to dig beneath the banyan, Dora?',
    enzoLineTimer: 4,
    nextId: 1,
    enemiesDefeatedRun: 0,
    secretsFoundRun: 0,
    bestComboRun: 0,
    breachesRun: 0,
    save,
    events: [],
  };
  generateChamberTerrain(state);
  return state;
}

export function startNewRun(
  state: GoldveinState,
  options?: { mode?: RunMode; seed?: number; dateKey?: string; chassis?: ChassisId }
): void {
  const mode = options?.mode ?? 'standard';
  state.mode = mode;
  state.paused = false;
  state.events = [];
  state.dailyDateKey = null;

  let chosenChassis = options?.chassis ?? state.save.selectedChassis;
  let bonusRelic: string | null = null;

  if (mode === 'daily') {
    const dk = options?.dateKey ?? '2027-01-01';
    const d = dailyDigForDate(dk);
    state.dailyDateKey = dk;
    state.seed = options?.seed ?? d.seed;
    chosenChassis = d.chassis;
    bonusRelic = d.bonusRelicId;
  } else {
    state.seed = options?.seed ?? ((state.seed + 7919) >>> 0);
  }
  state.rngState = state.seed >>> 0;
  state.chassis = chosenChassis;
  const ch = chassisById(chosenChassis);

  state.biomeIndex = 0;
  state.endlessLoop = 0;
  state.chamberInBiome = 1;
  state.biome = BIOMES[0];
  state.runJade = state.save.upgrades.pouch * 30;
  state.runScore = 0;
  state.relics = [];
  state.activeDuos = [];
  state.elapsed = 0;
  state.enemiesDefeatedRun = 0;
  state.secretsFoundRun = 0;
  state.bestComboRun = 0;
  state.breachesRun = 0;

  const maxHp = ch.maxHp + state.save.upgrades.hull;
  state.player.maxHp = maxHp;
  state.player.hp = maxHp;
  state.player.shield = 1;
  state.player.maxShield = 3;
  state.player.veinsCarved = 0;
  state.player.combo = 0;
  state.player.comboTimer = 0;
  state.player.overdriveHeat = 0;
  state.player.hitCounter = 0;

  grantRelic(state, ch.startRelic);
  if (bonusRelic) grantRelic(state, bonusRelic);

  beginChamber(state, 'combat');
}

export function selectDraftRelic(state: GoldveinState, relicId: string): void {
  if (state.phase !== 'draft' && state.phase !== 'shrine') return;
  grantRelic(state, relicId);
  state.draftChoices = [];
  advanceAfterChamber(state);
}

export function useShrineHeal(state: GoldveinState): void {
  if (state.phase !== 'shrine') return;
  state.player.hp = state.player.maxHp;
  state.player.shield = Math.min(state.player.maxShield, state.player.shield + 1);
  state.shrineDone = true;
  advanceAfterChamber(state);
}

export function buyShopOffer(state: GoldveinState, offerId: string): boolean {
  if (state.phase !== 'shop') return false;
  const offer = state.shopOffers.find((o) => o.id === offerId);
  if (!offer || offer.bought || state.runJade < offer.price) return false;
  state.runJade -= offer.price;
  offer.bought = true;
  if (offer.kind === 'relic' && offer.relicId) {
    grantRelic(state, offer.relicId);
  } else if (offer.kind === 'heal') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 3);
  } else if (offer.kind === 'shield') {
    state.player.shield = Math.min(state.player.maxShield, state.player.shield + 2);
  }
  return true;
}

export function leaveShop(state: GoldveinState): void {
  if (state.phase !== 'shop') return;
  advanceAfterChamber(state);
}

export function pickRoute(state: GoldveinState, index: number): void {
  if (state.phase !== 'route') return;
  const choice = state.routeChoices[index] ?? state.routeChoices[0];
  if (!choice) return;
  state.chamberInBiome += 1;
  beginChamber(state, choice.kind);
}

export function continueEndlessFromVictory(state: GoldveinState): void {
  if (state.phase !== 'victory') return;
  state.mode = 'endless';
  state.endlessLoop += 1;
  state.biomeIndex = 0;
  state.chamberInBiome = 1;
  state.biome = BIOMES[0];
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
  beginChamber(state, 'combat');
}

export function buyChassisOrEquip(state: GoldveinState, id: ChassisId): { ok: boolean; reason?: string } {
  const ch = chassisById(id);
  if (state.save.unlockedChassis.includes(id)) {
    state.save.selectedChassis = id;
    state.chassis = id;
    return { ok: true };
  }
  if (state.save.bankJade < ch.cost) return { ok: false, reason: `Need ${ch.cost} Jade Shards` };
  state.save.bankJade -= ch.cost;
  state.save.unlockedChassis.push(id);
  state.save.selectedChassis = id;
  state.chassis = id;
  return { ok: true };
}

export function buyCampUpgrade(state: GoldveinState, id: keyof CampUpgrades): { ok: boolean; reason?: string } {
  const spec = CAMP_UPGRADES.find((u) => u.id === id);
  if (!spec) return { ok: false, reason: 'Unknown upgrade' };
  const rank = state.save.upgrades[id];
  if (rank >= spec.maxRank) return { ok: false, reason: 'Max rank reached' };
  const cost = spec.baseCost + rank * spec.stepCost;
  if (state.save.bankJade < cost) return { ok: false, reason: `Need ${cost} Jade Shards` };
  state.save.bankJade -= cost;
  state.save.upgrades[id] += 1;
  return { ok: true };
}

function advanceAfterChamber(state: GoldveinState): void {
  if (state.chamberKind === 'boss') {
    if (state.biomeIndex + 1 < BIOMES.length) {
      state.biomeIndex += 1;
      state.biome = BIOMES[state.biomeIndex];
      state.chamberInBiome = 1;
      if (hasRelic(state, 'nectar-dew')) {
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
      }
      beginChamber(state, 'combat');
      return;
    }
    // Cleared Biome 4 Clay Dragon!
    finalizeRun(state, true);
    return;
  }

  if (hasRelic(state, 'nectar-dew')) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
  }
  state.routeChoices = rollRouteChoices(state);
  state.phase = 'route';
}

function finalizeRun(state: GoldveinState, won: boolean): void {
  const depth = state.endlessLoop * 4 + state.biomeIndex + 1;
  const bankEarned = Math.round(state.runJade * 0.65) + (won ? 90 : 15) + state.enemiesDefeatedRun * 2;
  state.save.bankJade += bankEarned;
  if (state.runScore > state.save.bestScore) state.save.bestScore = state.runScore;
  if (depth > state.save.bestEndlessDepth) state.save.bestEndlessDepth = depth;
  if (won) state.save.runsCompleted += 1;
  if (state.mode === 'daily' && state.dailyDateKey) {
    const prev = state.save.dailyBestScores[state.dailyDateKey] ?? 0;
    if (state.runScore > prev) state.save.dailyBestScores[state.dailyDateKey] = state.runScore;
  }
  state.phase = won ? 'victory' : 'defeat';
  addEvent(state, { type: won ? 'victory' : 'defeat', x: state.player.x, y: state.player.y, intensity: 1.5 });
}

function computeBaseDamage(state: GoldveinState): number {
  const p = state.player;
  const upMult = 1 + state.save.upgrades.auger * 0.1;
  const heatMult = hasRelic(state, 'kiln-core') ? 1.35 + p.overdriveHeat * 0.35 : 1 + p.overdriveHeat * 0.25;
  const worldRootMult = hasRelic(state, 'world-root') ? 1.25 : 1;
  const comboMult = hasRelic(state, 'chime-combo') ? 1 + Math.min(0.96, p.combo * 0.12) : 1 + Math.min(0.35, p.combo * 0.04);
  const surgeMult = p.breachSurgeTimer > 0 ? 1.32 : 1;
  return 28 * upMult * heatMult * worldRootMult * comboMult * surgeMult;
}

function triggerChainLightning(state: GoldveinState, originX: number, originY: number, baseDmg: number, jumps: number, excludeId = -1) {
  const extraJumps = hasRelic(state, 'monsoon-crown') ? 3 : 0;
  const shockMult = hasRelic(state, 'monsoon-crown') ? 1.4 : 1;
  const totalJumps = jumps + extraJumps;
  const hit = new Set<number>(excludeId >= 0 ? [excludeId] : []);
  let cx = originX;
  let cy = originY;

  for (let j = 0; j < totalJumps; j++) {
    let best: EnemyEntity | null = null;
    let bestD = 360;
    for (const e of state.enemies) {
      if (!e.alive || hit.has(e.id)) continue;
      const d = Math.hypot(e.x - cx, e.y - cy);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) break;
    hit.add(best.id);
    state.lightningArcs.push({
      x1: cx,
      y1: cy,
      x2: best.x,
      y2: best.y,
      age: 0,
      maxAge: 0.26,
      color: '#78ecff',
    });
    damageEnemy(state, best, Math.round(baseDmg * shockMult), false, 'storm');
    if (hasRelic(state, 'monsoon-crown') && !best.isBoss) {
      best.stunTimer = Math.max(best.stunTimer, 0.55);
    }
    if (hasDuo(state, 'golden-typhoon')) {
      state.player.combo += 2;
      state.player.comboTimer = 3.6;
      state.player.slamCd = Math.max(0, state.player.slamCd - 0.55);
    }
    cx = best.x;
    cy = best.y;
  }
  addEvent(state, { type: 'lightning', x: originX, y: originY, intensity: 0.9 });
}

function spawnHomingProjectiles(
  state: GoldveinState,
  x: number,
  y: number,
  count: number,
  kind: 'jade' | 'pollen' | 'echo',
  damage: number,
  color: string
) {
  for (let i = 0; i < count; i++) {
    if (state.projectiles.length >= 90) state.projectiles.shift();
    const a = (i / Math.max(1, count)) * Math.PI * 2 + nextRand(state) * 0.4;
    const spd = kind === 'echo' ? 560 : 410;
    state.projectiles.push({
      id: state.nextId++,
      friendly: true,
      kind,
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: kind === 'echo' ? 14 : 8,
      damage,
      homing: true,
      gravity: false,
      pierce: kind === 'echo' ? 2 : 0,
      age: 0,
      maxAge: 2.0,
      color,
    });
  }
}

function triggerAmberExplosion(state: GoldveinState, x: number, y: number): void {
  const rad = hasRelic(state, 'amber-bomb') ? 165 : 110;
  const dmg = hasRelic(state, 'amber-bomb') ? 52 : 28;
  carveCircle(state, x, y, rad * 0.42);
  addShockwave(state, x, y, rad, '#ffbe3d');
  state.cameraShake = Math.max(state.cameraShake, 0.55);
  addEvent(state, { type: 'amber_boom', x, y, intensity: 1.15, label: 'AMBER BLAST!' });

  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (Math.hypot(e.x - x, e.y - y) <= rad + e.radius) {
      damageEnemy(state, e, dmg, false, 'amber');
    }
  }
  if (hasDuo(state, 'sun-grove')) {
    spawnHomingProjectiles(state, x, y, 4, 'pollen', 20, '#9cf56e');
    if (state.player.shield < state.player.maxShield) state.player.shield += 1;
  }
}

function damageEnemy(
  state: GoldveinState,
  enemy: EnemyEntity,
  rawDamage: number,
  allowCrit: boolean,
  source: 'drill' | 'slam' | 'jade' | 'storm' | 'amber' | 'lava' | 'pollen' | 'bell' | 'reflect',
  depth = 0
): void {
  if (!enemy.alive || depth > 4) return;
  let dmg = rawDamage;
  let isCrit = false;

  // Armor mitigation (pierced by Crystal Bit, Meteor Slam, or Breach Surge!)
  if (enemy.armored && source === 'drill' && !hasRelic(state, 'crystal-drill') && state.player.breachSurgeTimer <= 0) {
    dmg *= 0.62;
  }
  if (allowCrit) {
    const critChance =
      0.1 +
      (hasRelic(state, 'crystal-drill') && state.player.breachSurgeTimer > 0 ? 0.35 : 0) +
      (state.player.slamming ? 0.25 : 0);
    if (nextRand(state) < critChance) {
      isCrit = true;
      dmg *= 1.75;
    }
  }

  const finalDmg = Math.max(4, Math.round(dmg));
  enemy.hp -= finalDmg;
  enemy.hitFlash = 0.16;

  // Combo increment & synergies
  state.player.combo += 1;
  state.player.comboTimer = 3.5;
  if (state.player.combo > state.bestComboRun) state.bestComboRun = state.player.combo;
  state.player.hitCounter += 1;

  addPopup(
    state,
    enemy.x + (nextRand(state) - 0.5) * 24,
    enemy.y - enemy.radius * 0.8,
    isCrit ? `${finalDmg}!` : `${finalDmg}`,
    isCrit ? '#ffe866' : source === 'storm' ? '#70e8ff' : source === 'jade' ? '#4ef2b0' : '#fff4d6',
    isCrit ? 1.35 : 1.0
  );
  addEvent(state, { type: isCrit ? 'crit' : 'hit', x: enemy.x, y: enemy.y, intensity: isCrit ? 1.2 : 0.7 });

  // Imperial Jade Prism: Crits refract 5 piercing jade shards!
  if (isCrit && hasRelic(state, 'imperial-jade') && source !== 'jade') {
    spawnHomingProjectiles(state, enemy.x, enemy.y, 5, 'jade', 22, '#3ee6a8');
  }

  // Banyan Thorn-Whip: every 3rd hit lashes nearby foes
  if (source === 'drill' && hasRelic(state, 'banyan-thorn') && state.player.hitCounter % 3 === 0) {
    addShockwave(state, enemy.x, enemy.y, 115, '#8de85c');
    for (const o of state.enemies) {
      if (o.alive && o.id !== enemy.id && Math.hypot(o.x - enemy.x, o.y - enemy.y) < 125 + o.radius) {
        damageEnemy(state, o, 24, false, 'pollen', depth + 1);
      }
    }
    if (hasDuo(state, 'emerald-garden')) {
      spawnHomingProjectiles(state, enemy.x, enemy.y, 3, 'jade', 18, '#3ee6a8');
    }
  }

  // Grand Carillon: every 5th combo hit rings a screen-wide chime!
  if (hasRelic(state, 'grand-carillon') && source !== 'bell' && state.player.combo > 0 && state.player.combo % 5 === 0) {
    addShockwave(state, state.player.x, state.player.y, 480, '#f598d8');
    addPopup(state, state.player.x, state.player.y - 44, 'GRAND CARILLON!', '#ffbaec', 1.3);
    addEvent(state, { type: 'bell', x: state.player.x, y: state.player.y, intensity: 1.4 });
    // Mark enemy shots expired safely (never replace state.projectiles mid-iteration!)
    for (const pr of state.projectiles) {
      if (!pr.friendly) pr.age = pr.maxAge + 1;
    }
    for (const o of state.enemies) {
      if (o.alive) damageEnemy(state, o, 42, false, 'bell', depth + 1);
    }
  }

  // Boss Phase II Awakening at <= 52% HP!
  if (enemy.isBoss && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.52) {
    enemy.phase = 2;
    enemy.aiState = 'patrol';
    enemy.aiTimer = 0.6;
    state.hitStop = Math.max(state.hitStop, 0.08);
    state.cameraShake = Math.max(state.cameraShake, 0.85);
    state.bannerText = `${enemy.name.toUpperCase()} — PHASE II!`;
    state.bannerSubtext = state.biome.bossPhase2Line;
    state.bannerTimer = 2.6;
    addShockwave(state, enemy.x, enemy.y, 260, state.biome.accent);
    addEvent(state, { type: 'boss_phase2', x: enemy.x, y: enemy.y, intensity: 1.4 });
  }

  // Enemy defeated!
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    state.enemiesDefeatedRun += 1;
    const shardBonus = 1 + state.save.upgrades.compass * 0.15 + (hasRelic(state, 'geode-magnet') ? 0.4 : 0);
    const jade = Math.round(enemy.jadeDrop * shardBonus);
    state.runJade += jade;
    state.runScore += enemy.score + state.player.combo * 15;
    state.hitStop = Math.max(state.hitStop, enemy.isBoss ? 0.12 : 0.045);
    state.cameraShake = Math.max(state.cameraShake, enemy.isBoss ? 1.0 : 0.45);
    addShockwave(state, enemy.x, enemy.y, enemy.isBoss ? 220 : 85, '#ffe066');
    addEvent(state, { type: enemy.isBoss ? 'boss_ko' : 'ko', x: enemy.x, y: enemy.y, intensity: enemy.isBoss ? 1.6 : 1.0 });

    if (enemy.isBoss && !state.save.defeatedBosses.includes(enemy.bossBiomeIndex)) {
      state.save.defeatedBosses.push(enemy.bossBiomeIndex);
    }

    if (hasRelic(state, 'spore-cloud')) {
      spawnHomingProjectiles(state, enemy.x, enemy.y, 4, 'pollen', 22, '#9cf56e');
      if (hasDuo(state, 'emerald-garden')) {
        spawnHomingProjectiles(state, enemy.x, enemy.y, 2, 'jade', 20, '#3ee6a8');
      }
    }
  }
}

function hurtPlayer(state: GoldveinState, amount = 1): void {
  const p = state.player;
  if (p.invulnTimer > 0) return;
  p.invulnTimer = hasRelic(state, 'honey-armor') ? 1.35 : 0.95;
  p.hitFlash = 0.25;
  p.combo = 0;
  p.comboTimer = 0;
  state.hitStop = Math.max(state.hitStop, 0.06);
  state.cameraShake = Math.max(state.cameraShake, 0.72);

  if (p.shield > 0) {
    p.shield -= 1;
    addPopup(state, p.x, p.y - 30, 'SHIELD BLOCK!', '#6ef0ff', 1.2);
    addShockwave(state, p.x, p.y, 110, '#6ef0ff');
  } else {
    p.hp = Math.max(0, p.hp - amount);
    addPopup(state, p.x, p.y - 30, `-${amount} HP`, '#ff665c', 1.2);
  }
  addEvent(state, { type: 'hurt', x: p.x, y: p.y, intensity: 1.0 });

  if (p.hp <= 0) {
    finalizeRun(state, false);
  }
}

function triggerBreachEffects(state: GoldveinState): void {
  const p = state.player;
  const ch = chassisById(state.chassis);
  const surgeDur = hasRelic(state, 'chronos-sap') ? 2.1 : 1.3;
  p.breachSurgeTimer = surgeDur;
  p.vy = Math.min(-420, p.vy * 1.28 - 140) * ch.breachPower;
  p.vx *= 1.12;
  state.breachesRun += 1;
  state.hitStop = Math.max(state.hitStop, 0.036);
  state.cameraShake = Math.max(state.cameraShake, 0.48);
  addShockwave(state, p.x, p.y, 125, state.biome.accent);
  addPopup(state, p.x, p.y - 32, 'BREACH!', '#ffe675', 1.15);
  addEvent(state, { type: 'breach', x: p.x, y: p.y, intensity: 1.15 });

  // Cinder Eruption: 4 arcing lava bombs
  if (hasRelic(state, 'cinder-breach')) {
    for (let i = 0; i < 4; i++) {
      const spread = -1.1 + (i / 3) * 2.2;
      state.projectiles.push({
        id: state.nextId++,
        friendly: true,
        kind: 'lava',
        x: p.x,
        y: p.y,
        vx: Math.sin(spread) * 280 + p.vx * 0.25,
        vy: -360 - nextRand(state) * 90,
        radius: 11,
        damage: 28,
        homing: false,
        gravity: true,
        pierce: 0,
        age: 0,
        maxAge: 2.1,
        color: '#ff6629',
      });
    }
  }
  // Breach Lightning
  if (hasRelic(state, 'breach-bolt')) {
    triggerChainLightning(state, p.x, p.y, 30, 2);
  }
  // Golden Echo Drill
  if (hasRelic(state, 'echo-afterimage')) {
    spawnHomingProjectiles(state, p.x, p.y, 1, 'echo', 38, '#ffd95e');
  }
  // Heart of the Banyan shield sustain
  if (hasRelic(state, 'world-root') && p.banyanShieldCd <= 0 && p.shield < p.maxShield) {
    p.shield += 1;
    p.banyanShieldCd = 10;
    addPopup(state, p.x, p.y - 54, '+1 ROOT SHIELD', '#8de85c', 1.05);
  }
  // KILN GEISER Duo Evolution: Breach detonates all active ember mines in blazing pillars!
  if (hasDuo(state, 'lava-breach') && state.emberMines.length > 0) {
    for (const m of state.emberMines) {
      addShockwave(state, m.x, m.y, 130, '#ff6b2e');
      for (const e of state.enemies) {
        if (e.alive && Math.hypot(e.x - m.x, e.y - m.y) <= 135 + e.radius) {
          damageEnemy(state, e, 45, false, 'lava');
        }
      }
    }
    state.emberMines = [];
  }
}

function triggerMeteorSlamImpact(state: GoldveinState): void {
  const p = state.player;
  const ch = chassisById(state.chassis);
  p.slamming = false;
  const baseRad = 128 * ch.slamRadius * (hasRelic(state, 'bell-quake') ? 1.4 : 1);
  const dmgMult = (hasRelic(state, 'solar-auger') ? 1.65 : 1.0) * (hasDuo(state, 'bell-nova') ? 1.35 : 1.0);
  const dmg = Math.round(computeBaseDamage(state) * 1.65 * dmgMult);

  carveCircle(state, p.x, p.y + 12, 46);
  addShockwave(state, p.x, p.y, baseRad, hasRelic(state, 'solar-auger') ? '#ff6a26' : '#f598d8');
  if (hasDuo(state, 'bell-nova')) {
    addShockwave(state, p.x, p.y, baseRad * 1.35, '#ffe066');
  }
  state.hitStop = Math.max(state.hitStop, 0.068);
  state.cameraShake = Math.max(state.cameraShake, 0.85);
  addPopup(state, p.x, p.y - 34, 'METEOR SLAM!', '#ffae52', 1.3);
  addEvent(state, { type: 'slam', x: p.x, y: p.y, intensity: 1.4 });

  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) <= baseRad + e.radius) {
      damageEnemy(state, e, dmg, true, 'slam');
      if (hasRelic(state, 'bell-quake') && !e.isBoss) {
        e.stunTimer = Math.max(e.stunTimer, 1.1);
      }
    }
  }
  // Clear enemy projectiles in slam blast safely without replacing array mid-loop
  for (const pr of state.projectiles) {
    if (!pr.friendly && Math.hypot(pr.x - p.x, pr.y - p.y) <= baseRad * 0.9) {
      pr.age = pr.maxAge + 1;
    }
  }
}

function updateEnemy(state: GoldveinState, e: EnemyEntity, dt: number): void {
  if (!e.alive) return;
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  e.hitCooldown = Math.max(0, e.hitCooldown - dt);
  if (e.stunTimer > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.vx *= Math.exp(-5 * dt);
    e.vy *= Math.exp(-5 * dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    return;
  }

  const p = state.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  e.aiTimer -= dt;

  const speedMult = e.isBoss ? (e.phase === 2 ? 1.34 : 1.05) : 1.0;

  if (e.aiState === 'patrol') {
    const baseSpd = e.isBoss ? 155 * speedMult : ENEMY_ARCHETYPES[e.archetype as EnemyArchetypeId].speed;
    if (e.flies) {
      const desiredY = Math.min(SURFACE_Y - 52, Math.max(76, p.y - 80));
      e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 2.8);
      e.vy += (((desiredY - e.y) * 1.8) - e.vy) * Math.min(1, dt * 2.8);
    } else if (e.burrows) {
      e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 2.4);
      e.vy += ((dy / dist) * baseSpd - e.vy) * Math.min(1, dt * 2.4);
    } else {
      // Ground hopper/crawler near surface
      e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 3.0);
      e.vy += ((SURFACE_Y - 24 - e.y) * 3.5 - e.vy) * Math.min(1, dt * 4);
    }

    if (e.aiTimer <= 0) {
      e.aiState = 'telegraph';
      e.telegraphMax = e.isBoss ? (e.phase === 2 ? 0.65 : 0.85) : 0.72;
      e.aiTimer = e.telegraphMax;
      e.targetX = p.x;
      e.targetY = p.y;
    }
  } else if (e.aiState === 'telegraph') {
    e.vx *= Math.exp(-5 * dt);
    e.vy *= Math.exp(-5 * dt);
    if (e.aiTimer <= 0) {
      e.aiState = 'attack';
      e.aiTimer = e.isBoss ? 0.82 : 0.55;
      const tdx = e.targetX - e.x;
      const tdy = e.targetY - e.y;
      const td = Math.hypot(tdx, tdy) || 1;
      if (e.isBoss || !e.shoots) {
        const lungeSpd = e.isBoss ? (e.phase === 2 ? 430 : 340) : 290;
        e.vx = (tdx / td) * lungeSpd;
        e.vy = (tdy / td) * lungeSpd;
      }
      if (e.shoots) {
        const count = e.isBoss ? (e.phase === 2 ? 7 : 4) : 1;
        const spread = e.isBoss ? 1.5 : 0;
        const baseAng = Math.atan2(tdy, tdx);
        const shotSpd = (e.isBoss ? 255 : 220) * (hasRelic(state, 'chronos-sap') ? 0.62 : 1.0);
        for (let k = 0; k < count; k++) {
          const ang = count === 1 ? baseAng : baseAng - spread / 2 + (k / (count - 1)) * spread;
          state.projectiles.push({
            id: state.nextId++,
            friendly: false,
            kind: 'enemy_orb',
            x: e.x,
            y: e.y,
            vx: Math.cos(ang) * shotSpd,
            vy: Math.sin(ang) * shotSpd,
            radius: e.isBoss ? 11 : 8,
            damage: 1,
            homing: false,
            gravity: false,
            pierce: 0,
            age: 0,
            maxAge: 3.4,
            color: e.isBoss ? '#ff5938' : '#ff9f45',
          });
        }
      }
    }
  } else if (e.aiState === 'attack') {
    if (e.aiTimer <= 0) {
      e.aiState = 'recover';
      e.aiTimer = e.isBoss ? (e.phase === 2 ? 0.72 : 1.05) : 1.0;
    }
  } else {
    e.vx *= Math.exp(-3.5 * dt);
    e.vy *= Math.exp(-3.5 * dt);
    if (e.aiTimer <= 0) {
      e.aiState = 'patrol';
      e.aiTimer = e.isBoss ? (e.phase === 2 ? 1.15 : 1.65) : 1.4 + nextRand(state) * 1.1;
    }
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Keep neatly inside arena bounds
  const pad = e.radius + 16;
  if (e.x < pad) {
    e.x = pad;
    e.vx = Math.abs(e.vx) * 0.7;
  } else if (e.x > WORLD_W - pad) {
    e.x = WORLD_W - pad;
    e.vx = -Math.abs(e.vx) * 0.7;
  }
  const minY = e.burrows && !e.flies ? SURFACE_Y - 12 : Math.max(pad + 26, e.isBoss ? 160 : pad + 26);
  const maxY = e.flies && !e.burrows ? SURFACE_Y - 18 : WORLD_H - pad;
  if (e.y < minY) {
    e.y = minY;
    e.vy = Math.abs(e.vy) * 0.7;
  } else if (e.y > maxY) {
    e.y = maxY;
    e.vy = -Math.abs(e.vy) * 0.7;
  }

  // Bosses that burrow carve glowing craters as they swim!
  if (e.isBoss && e.burrows && e.y > SURFACE_Y + 12) {
    carveCircle(state, e.x, e.y, e.radius * 0.65);
  }
}

export function stepGame(state: GoldveinState, input: InputState, rawDt = FIXED_DT): void {
  state.events = [];
  state.carvedThisTick = [];
  if (state.paused) return;

  const dtBase = Math.min(0.05, Math.max(0.001, rawDt));
  state.bannerTimer = Math.max(0, state.bannerTimer - dtBase);
  state.enzoLineTimer = Math.max(0, state.enzoLineTimer - dtBase);
  state.cameraShake = Math.max(0, state.cameraShake - dtBase * 2.4);

  if (state.phase !== 'playing') {
    state.elapsed += dtBase;
    return;
  }

  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dtBase);
    return;
  }

  let dt = dtBase;
  if (state.slowMoTimer > 0) {
    state.slowMoTimer = Math.max(0, state.slowMoTimer - dtBase);
    dt *= 0.35;
  }

  state.elapsed += dt;
  state.chamberElapsed += dt;

  const p = state.player;
  const ch = chassisById(state.chassis);

  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.slamCd = Math.max(0, p.slamCd - dt);
  p.breachSurgeTimer = Math.max(0, p.breachSurgeTimer - dt);
  p.banyanShieldCd = Math.max(0, p.banyanShieldCd - dt);
  if (p.comboTimer > 0) {
    p.comboTimer = Math.max(0, p.comboTimer - dt);
    if (p.comboTimer === 0) p.combo = 0;
  }

  // Compute desired steering vector (WASD/Arrows or optional mouse pointer)
  let sx = input.steerX;
  let sy = input.steerY;
  if (Math.hypot(sx, sy) < 0.08 && input.aimX != null && input.aimY != null) {
    const adx = input.aimX - p.x;
    const ady = input.aimY - p.y;
    const ad = Math.hypot(adx, ady);
    if (ad > 28) {
      sx = adx / ad;
      sy = ady / ad;
    }
  }
  const steerMag = Math.hypot(sx, sy);
  if (steerMag > 1) {
    sx /= steerMag;
    sy /= steerMag;
  }

  p.boosting = Boolean(input.boost);
  p.wasInSoil = p.inSoil;
  const groundAtPlayer = p.y >= SURFACE_Y - 4 && (isSoilAt(state, p.x, p.y) || p.y > SURFACE_Y + 26);
  p.inSoil = groundAtPlayer;

  // Trigger Slam (airborne Meteor Slam) OR Underground Drill Lunge!
  if (input.slam && p.slamCd <= 0) {
    const slamCdBase = hasDuo(state, 'golden-typhoon') ? 1.15 : 1.85;
    p.slamCd = slamCdBase;
    if (!p.inSoil) {
      p.slamming = true;
      p.vx *= 0.25;
      p.vy = 880;
    } else {
      // Underground Drill Lunge!
      const lx = steerMag > 0.1 ? sx : Math.cos(p.angle);
      const ly = steerMag > 0.1 ? sy : Math.sin(p.angle);
      p.vx = lx * 580;
      p.vy = ly * 580;
      p.invulnTimer = Math.max(p.invulnTimer, 0.28);
      addShockwave(state, p.x, p.y, 76, '#ffd257');
    }
  }

  // Transition: Soil -> Sky = BREACH!!
  if (p.wasInSoil && !p.inSoil && p.vy < -130) {
    triggerBreachEffects(state);
  }
  // Transition: Sky -> Soil
  if (!p.wasInSoil && p.inSoil) {
    if (p.slamming) {
      triggerMeteorSlamImpact(state);
    } else if (p.vy > 140) {
      addEvent(state, { type: 'dive', x: p.x, y: p.y, intensity: 0.7 });
      state.cameraShake = Math.max(state.cameraShake, 0.22);
    }
  }

  // Player Movement Physics
  const speedBonus = (hasRelic(state, 'static-coil') ? 1.16 : 1.0) * ch.drillSpeed;
  if (p.inSoil) {
    const targetSpd = (p.boosting ? 455 : 325) * speedBonus;
    if (steerMag > 0.08) {
      const targetAng = Math.atan2(sy, sx);
      let diff = targetAng - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += diff * Math.min(1, dt * (p.boosting ? 11.5 : 9.5));
    }
    const desiredVx = Math.cos(p.angle) * targetSpd;
    const desiredVy = Math.sin(p.angle) * targetSpd;
    // Diving downward gives crisp momentum boost!
    const diveBonus = Math.sin(p.angle) > 0.25 ? 110 * Math.sin(p.angle) : 0;
    p.vx += (desiredVx - p.vx) * Math.min(1, dt * 8.5);
    p.vy += (desiredVy + diveBonus - p.vy) * Math.min(1, dt * 8.5);

    const heatRate = hasRelic(state, 'kiln-core') ? 0.65 : 0.34;
    p.overdriveHeat = Math.min(1, p.overdriveHeat + (p.boosting ? heatRate : 0.14) * dt);

    // Real-time destructible tunnel carving!
    const carveRes = carveCircle(state, p.x, p.y, p.boosting ? 29 : 24);
    if (carveRes.jadeHit > 0) {
      p.veinsCarved += carveRes.jadeHit;
      const mult = 1 + state.save.upgrades.compass * 0.15 + (hasRelic(state, 'geode-magnet') ? 0.4 : 0);
      state.runJade += Math.max(1, Math.round(carveRes.jadeHit * 1.4 * mult));
      state.runScore += carveRes.jadeHit * 14;
      addEvent(state, { type: 'jade', x: p.x, y: p.y, intensity: 0.7 });
      if (hasRelic(state, 'jade-splinter')) {
        spawnHomingProjectiles(state, p.x, p.y, 2, 'jade', 18, '#3ee6a8');
      }
      if (hasRelic(state, 'geode-magnet') && p.veinsCarved % 12 === 0 && p.shield < p.maxShield) {
        p.shield += 1;
        addPopup(state, p.x, p.y - 30, '+1 JADE SHIELD', '#3ee6a8', 1.1);
      }
    }
    if (carveRes.amberPos) {
      triggerAmberExplosion(state, carveRes.amberPos.x, carveRes.amberPos.y);
    }

    // Magma Wake ember mines
    if (hasRelic(state, 'magma-wake')) {
      p.wakeDropTimer -= dt;
      if (p.wakeDropTimer <= 0) {
        p.wakeDropTimer = 0.45;
        if (state.emberMines.length >= 16) state.emberMines.shift();
        state.emberMines.push({ id: state.nextId++, x: p.x, y: p.y, damage: 24, age: 0, maxAge: 5.5 });
      }
    }
  } else {
    // Open sky parabolic arc with snappy aerial steer!
    const airGravity = p.slamming ? 1200 : 760;
    const airSteer = (hasRelic(state, 'nectar-dew') ? 540 : 420) * speedBonus;
    if (!p.slamming) {
      p.vx += sx * airSteer * dt;
      p.vy += (airGravity + sy * 180) * dt;
      p.vx *= Math.exp(-0.55 * dt);
    } else {
      p.vy = Math.min(960, p.vy + airGravity * dt);
    }
    p.overdriveHeat = Math.max(0, p.overdriveHeat - 0.12 * dt);
    if (Math.hypot(p.vx, p.vy) > 25) {
      p.angle = Math.atan2(p.vy, p.vx);
    }
  }

  // Static Coil shock aura while boosting
  if (hasRelic(state, 'static-coil') && p.boosting) {
    p.staticTickTimer -= dt;
    if (p.staticTickTimer <= 0) {
      p.staticTickTimer = 0.46;
      for (const e of state.enemies) {
        if (e.alive && Math.hypot(e.x - p.x, e.y - p.y) < 135 + e.radius) {
          triggerChainLightning(state, p.x, p.y, 16, 1);
          break;
        }
      }
    }
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Arena bounds clamping with bouncy walls
  const margin = p.radius + 8;
  if (p.x < margin) {
    p.x = margin;
    p.vx = Math.abs(p.vx) * 0.72;
  } else if (p.x > WORLD_W - margin) {
    p.x = WORLD_W - margin;
    p.vx = -Math.abs(p.vx) * 0.72;
  }
  if (p.y < margin + 12) {
    p.y = margin + 12;
    p.vy = Math.abs(p.vy) * 0.45;
  } else if (p.y > WORLD_H - margin) {
    p.y = WORLD_H - margin;
    p.vy = -Math.abs(p.vy) * 0.55;
    if (p.slamming) triggerMeteorSlamImpact(state);
  }

  // Buried Secrets & Enzo's Compass Bell!
  let closestSecret = 9999;
  for (const sec of state.secrets) {
    if (sec.found) continue;
    const d = Math.hypot(p.x - sec.x, p.y - sec.y);
    if (d < closestSecret) closestSecret = d;
    if (d < p.radius + sec.radius + 10) {
      sec.found = true;
      state.secretsFoundRun += 1;
      state.save.secretsFoundTotal += 1;
      const bonus = (hasRelic(state, 'compass-fortune') ? 2 : 1) * (sec.kind === 'acorn' ? 35 : 48);
      state.runJade += bonus;
      state.runScore += 450;
      p.hp = Math.min(p.maxHp, p.hp + 1);
      if (hasRelic(state, 'compass-fortune') && p.shield < p.maxShield) p.shield += 1;
      addShockwave(state, sec.x, sec.y, 130, '#ffe36e');
      addPopup(
        state,
        sec.x,
        sec.y - 24,
        sec.kind === 'acorn' ? `GOLDEN ACORN! +${bonus} JADE` : `BURIED CACHE! +${bonus} JADE`,
        '#ffe875',
        1.25
      );
      state.enzoLine = 'DING-DING! My compass found a buried secret—nice digging, Dora!';
      state.enzoLineTimer = 3.2;
      addEvent(state, { type: 'secret', x: sec.x, y: sec.y, intensity: 1.3 });
    }
  }
  state.nearestSecretDist = closestSecret;
  const detectRange = 280 + state.save.upgrades.compass * 45 + (hasRelic(state, 'compass-fortune') ? 100 : 0);
  if (closestSecret < detectRange) {
    state.compassPingTimer -= dt;
    const interval = Math.max(0.32, (closestSecret / detectRange) * 1.1);
    if (state.compassPingTimer <= 0) {
      state.compassPingTimer = interval;
      addEvent(state, { type: 'compass_ping', x: p.x, y: p.y, intensity: 1 - closestSecret / detectRange });
    }
  }

  // Update Enemies & Resolve Drill Collisions!
  for (const e of state.enemies) {
    if (!e.alive) continue;
    updateEnemy(state, e, dt);
    if (!e.alive) continue;

    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    if (dist < p.radius + e.radius) {
      const attacking = p.boosting || p.slamming || p.breachSurgeTimer > 0 || Math.hypot(p.vx, p.vy) > 250;
      if (p.slamming) {
        triggerMeteorSlamImpact(state);
      } else if (attacking && e.hitCooldown <= 0) {
        const dmg = computeBaseDamage(state) * (p.boosting ? 1.2 : 1.0);
        damageEnemy(state, e, dmg, true, 'drill');
        e.hitCooldown = 0.24;
        if (hasRelic(state, 'jade-splinter')) {
          spawnHomingProjectiles(state, e.x, e.y, 3, 'jade', 16, '#3ee6a8');
        }
        // Satisfying rebound impulse!
        const nx = (p.x - e.x) / (dist || 1);
        const ny = (p.y - e.y) / (dist || 1);
        p.vx = nx * 240 + p.vx * 0.45;
        p.vy = ny * 240 + p.vy * 0.45;
        e.vx -= nx * (e.isBoss ? 70 : 220);
        e.vy -= ny * (e.isBoss ? 70 : 220);
        p.invulnTimer = Math.max(p.invulnTimer, 0.24);
      } else if (!attacking) {
        hurtPlayer(state, 1);
      }
    }
  }

  // Update Ember Mines (iterate over snapshot so detonation synergies never corrupt indices)
  const minesSnap = state.emberMines.slice();
  for (const m of minesSnap) {
    m.age += dt;
    if (m.age >= m.maxAge) continue;
    for (const e of state.enemies) {
      if (e.alive && Math.hypot(e.x - m.x, e.y - m.y) < e.radius + 26) {
        m.age = m.maxAge + 1;
        damageEnemy(state, e, m.damage, false, 'lava');
        addShockwave(state, m.x, m.y, 75, '#ff6b35');
        break;
      }
    }
  }
  state.emberMines = state.emberMines.filter((m) => m.age < m.maxAge);

  // Update Projectiles (iterate over snapshot so Grand Carillon / homing spawns never corrupt indices!)
  const projSnap = state.projectiles.slice();
  for (const pr of projSnap) {
    if (!pr || pr.age >= pr.maxAge) continue;
    pr.age += dt;
    if (pr.age >= pr.maxAge || pr.x < -40 || pr.x > WORLD_W + 40 || pr.y < -40 || pr.y > WORLD_H + 40) {
      pr.age = pr.maxAge + 1;
      continue;
    }

    if (pr.gravity) pr.vy += 680 * dt;
    if (pr.homing && pr.friendly) {
      let target: EnemyEntity | null = null;
      let bestD = 560;
      for (const e of state.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - pr.x, e.y - pr.y);
        if (d < bestD) {
          bestD = d;
          target = e;
        }
      }
      if (target) {
        const ang = Math.atan2(target.y - pr.y, target.x - pr.x);
        const spd = Math.hypot(pr.vx, pr.vy) || 380;
        pr.vx += (Math.cos(ang) * spd - pr.vx) * Math.min(1, dt * 8.5);
        pr.vy += (Math.sin(ang) * spd - pr.vy) * Math.min(1, dt * 8.5);
      }
    }

    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    if (pr.friendly) {
      for (const e of state.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
          damageEnemy(
            state,
            e,
            pr.damage,
            pr.kind === 'echo' || pr.kind === 'reflected',
            pr.kind === 'lava' ? 'lava' : pr.kind === 'jade' ? 'jade' : pr.kind === 'reflected' ? 'reflect' : 'pollen'
          );
          // JADE THUNDERHEAD Duo Evolution: Jade needles chain lightning!
          if (pr.kind === 'jade' && hasDuo(state, 'storm-vein')) {
            triggerChainLightning(state, e.x, e.y, 18, 1, e.id);
          }
          if (pr.pierce > 0) {
            pr.pierce -= 1;
          } else {
            pr.age = pr.maxAge + 1;
            break;
          }
        }
      }
    } else {
      // Enemy projectile hits player (or PARRY-DEFLECT with Boost + Thunder Deflector!)
      if (Math.hypot(p.x - pr.x, p.y - pr.y) <= p.radius + pr.radius + (p.boosting ? 8 : 0)) {
        if (p.boosting && hasRelic(state, 'parry-spark')) {
          pr.friendly = true;
          pr.kind = 'reflected';
          pr.vx = -pr.vx * 1.9;
          pr.vy = -pr.vy * 1.9;
          pr.damage = 55;
          pr.homing = true;
          pr.color = '#78f0ff';
          state.hitStop = Math.max(state.hitStop, 0.04);
          addPopup(state, p.x, p.y - 34, 'PARRY SPARK!', '#78f0ff', 1.25);
          addEvent(state, { type: 'parry', x: p.x, y: p.y, intensity: 1.2 });
          triggerChainLightning(state, p.x, p.y, 26, 2);
        } else {
          pr.age = pr.maxAge + 1;
          hurtPlayer(state, pr.damage);
        }
      }
    }
  }
  state.projectiles = state.projectiles.filter((pr) => pr.age < pr.maxAge);

  // Age visual FX
  for (let i = state.lightningArcs.length - 1; i >= 0; i--) {
    state.lightningArcs[i].age += dt;
    if (state.lightningArcs[i].age >= state.lightningArcs[i].maxAge) state.lightningArcs.splice(i, 1);
  }
  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.age += dt;
    sw.radius = 16 + (sw.maxRadius - 16) * (sw.age / sw.maxAge);
    if (sw.age >= sw.maxAge) state.shockwaves.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.age += dt;
    pop.y += pop.vy * dt;
    pop.vy *= Math.exp(-2.8 * dt);
    if (pop.age >= pop.maxAge) state.popups.splice(i, 1);
  }

  // Check Chamber Clear!
  if (state.phase === 'playing' && state.enemies.every((e) => !e.alive)) {
    const wasBoss = state.chamberKind === 'boss';
    state.runScore += wasBoss ? 900 : 250;
    addEvent(state, { type: 'chamber_clear', x: p.x, y: p.y, intensity: 1.2 });

    if (wasBoss && state.biomeIndex === BIOMES.length - 1) {
      finalizeRun(state, true);
      return;
    }

    state.draftChoices = rollRelicDraft(state, 3);
    state.phase = 'draft';
    state.bannerText = wasBoss ? `${state.biome.bossName} VANQUISHED!` : 'CHAMBER CLEARED!';
    state.bannerSubtext = wasBoss ? state.biome.bossDefeatLine : 'Choose a Relic Synergy';
    state.bannerTimer = 2.6;
  }
}
