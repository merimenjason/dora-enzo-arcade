// Fixed-step expedition simulation. No DOM, platform timers or ambient randomness during play.
import {
  freshBuild,
  buildModifiers,
  procBuild,
  tickBuild,
  giveRelic as grantRelic,
  relicDamage,
  draftRelics,
  type BuildState,
  type BuildHooks,
} from './goldvein-builds.js';
import { type CampSave, readCamp, logCamp, roleFor, ROLES } from './goldvein-camp.js';
import { createGuardian, updateGuardian, guardianDamage, type GuardianState } from './goldvein-guardians.js';
import { banter } from './goldvein-banter.js';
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

export const CELL_GRANITE = 5,
  CELL_OBSIDIAN = 6,
  CELL_WATER = 7,
  CELL_LAVA = 8,
  CELL_ROOT = 9,
  CELL_CRYSTAL = 10;
export const ROOMS = 5;
export type RunMode = 'standard' | 'daily' | 'endless' | 'prospect';
export type GamePhase =
  'title' | 'camp' | 'route' | 'playing' | 'draft' | 'shop' | 'shrine' | 'journal' | 'victory' | 'defeat';

export interface InputState {
  skill?: boolean;
  depart?: boolean;
  steerX: number; // -1..1
  steerY: number; // -1..1
  boost: boolean; // Space / Left-Click: auger overdrive & parry
  slam: boolean; // Shift / E / Right-Click: airborne Meteor Slam or underground Drill Lunge
  aimX?: number | null; // optional world-space pointer steering
  aimY?: number | null;
}

export interface PlayerState {
  lungeTimer: number;
  lungeCooldown: number;
  parryTimer: number;
  overheated: number;
  breachDepth: number;
  apex: number;
  tunnelTime: number;
  depth: number;
  bounce: number;
  heatLock: number;
  oreCd: number;
  slamTarget: number;
  lungeBuffer: number;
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
  elite?: boolean;
  modifier?: 'blitz' | 'volley' | 'magma';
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
  hits?: number[];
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
  kind: 'chest' | 'acorn' | 'fossil' | 'rescue' | 'map' | 'machine' | 'shrine' | 'gate' | 'relic';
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
  camp: CampSave;
  version: 1;
  bankJade: number;
  unlockedChassis: ChassisId[];
  selectedChassis: ChassisId;
  upgrades: CampUpgrades;
  discoveredRelics: string[];
  defeatedBosses: number[];
  secretsFoundTotal: number;
  bestScore: number;
  bestEndlessDepth: number;
  dailyBestScores: Record<string, number>;
  runsCompleted: number;
  muted: boolean;
}

export interface GoldveinState {
  build: BuildState;
  guardian: GuardianState | null;
  surface: number[];
  roots: number[];
  earthTick: number;
  exploring: boolean;
  pursuer: number;
  reducedMotion: boolean;
  mole: { x: number; y: number; vx: number; vy: number; life: number } | null;
  skillCd: number;
  skillTime: number;
  critTime: number;
  sonarTime: number;
  wave: number;
  nextWave: number;
  mapPieces: number;
  keys: number;
  keyBiomes: number[];
  trueEnding: boolean;
  banked: number;
  lastDamage: string;
  seals: number;
  trialFailed: boolean;
  counters: number;
  slams: number;
  foeName: string;
  seed: number;
  rngState: number;
  mode: RunMode;
  phase: GamePhase;
  paused: boolean;
  dailyDateKey: string | null;
  chassis: ChassisId;
  biomeIndex: number;
  endlessLoop: number; // 0 = standard, 1+ = endless loops
  chamberInBiome: number;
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
    camp: readCamp(),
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
    typeof rawUp[k] === 'number' && Number.isFinite(rawUp[k])
      ? Math.max(0, Math.min(max, Math.floor(rawUp[k] as number)))
      : 0;

  const discoveredRelics: string[] = ['jade-splinter'];
  if (Array.isArray(o.discoveredRelics)) {
    for (const r of o.discoveredRelics) {
      if (typeof r === 'string' && relicIds.has(r) && !discoveredRelics.includes(r)) discoveredRelics.push(r);
    }
  }
  const defeatedBosses: number[] = [];
  if (Array.isArray(o.defeatedBosses)) {
    for (const b of o.defeatedBosses) {
      if (
        typeof b === 'number' &&
        Number.isInteger(b) &&
        b >= 0 &&
        b < BIOMES.length &&
        !defeatedBosses.includes(b)
      ) {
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
    camp: readCamp(o.camp),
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
    state.surface[gx] = surfGy * CELL_SIZE;
    for (let gy = surfGy; gy < GRID_H; gy++) {
      grid[gy * GRID_W + gx] = gy > surfGy + 24 && (gx + gy) % 7 === 0 ? CELL_DENSE : CELL_SOIL;
    }
  }

  // Embed rich Jade Veins (12 clusters) and explosive Amber Sap Pockets (7 clusters)!
  const jadeClusters = state.chamberKind === 'vault' ? 18 : 11;
  for (let c = 0; c < jadeClusters; c++) {
    const cx = 10 + Math.floor(nextRand(state) * (GRID_W - 20));
    const cy =
      Math.floor(SURFACE_Y / CELL_SIZE) +
      6 +
      Math.floor(nextRand(state) * (GRID_H - Math.floor(SURFACE_Y / CELL_SIZE) - 12));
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
    const cy =
      Math.floor(SURFACE_Y / CELL_SIZE) +
      7 +
      Math.floor(nextRand(state) * (GRID_H - Math.floor(SURFACE_Y / CELL_SIZE) - 14));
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

  // Bands break up straight dives. They never block the surface or the launch pocket.
  const b = state.biomeIndex;
  const band = (material: number, x: number, y: number, w: number, h: number, slope: number) => {
    for (let i = -w; i <= w; i++) {
      const offset = Math.round(Math.sin(i * 0.22) * 1.4 + i * slope);
      const radius = Math.round(h * Math.sqrt(1 - (i / w) ** 2));
      for (let j = -radius; j <= radius; j++) {
        const u = x + i,
          v = y + j + offset;
        if (u < 3 || u > 124 || v < 37 || v > 73 || (u < 22 && v < 45)) continue;
        const idx = u + v * GRID_W;
        if (grid[idx] === CELL_SOIL || grid[idx] === CELL_DENSE) grid[idx] = material;
      }
    }
  };
  const materials = [
    [9, 5, 10],
    [7, 7, 5, 9],
    [10, 6, 9, 7],
    [8, 6, 5, 10],
    [7, 7, 10, 6],
    [8, 6, 5, 7],
    [10, 6, 8, 7, 9],
  ][b];
  for (let n = 0; n < materials.length * 2; n++) {
    const m = materials[n % materials.length];
    band(
      m,
      Math.floor(15 + nextRand(state) * 98),
      Math.floor(40 + nextRand(state) * 30),
      m === 10 ? 4 : m === 9 ? 14 : 10,
      m === 9 ? 1 : m === 7 ? 5 : 2,
      nextRand(state) * 0.8 - 0.4
    );
  }
  state.roots = [];
  state.earthTick = 0;
  grid.forEach((v, i) => {
    if (v === CELL_ROOT) state.roots.push(i);
  });
  state.terrainVersion += 1;
}

export function surfaceAt(s: GoldveinState, x: number) {
  return s.surface[Math.max(0, Math.min(127, Math.floor(x / 10)))] ?? SURFACE_Y;
}
function cell(s: GoldveinState, x: number, y: number) {
  return x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H
    ? 0
    : s.terrain[Math.floor(y / 10) * GRID_W + Math.floor(x / 10)];
}
function flow(s: GoldveinState) {
  const tick = Math.floor(s.chamberElapsed * 8);
  if (s.earthTick === tick) return;
  s.earthTick = tick;
  const grid = s.terrain;
  const put = (i: number, v: number) => {
    grid[i] = v;
    s.carvedThisTick.push({ gx: i % GRID_W, gy: Math.floor(i / GRID_W) });
  };
  // Scan bottom up. A drop can only fall once per step.
  for (let i = grid.length - GRID_W - 1; i >= 32 * GRID_W; i--) {
    const m = grid[i];
    if ((m !== CELL_WATER && m !== CELL_LAVA) || (m === CELL_LAVA && tick % 3)) continue;
    const d = i + GRID_W,
      dir = (i + tick) % 2 ? 1 : -1;
    if ((m === CELL_WATER && grid[d] === CELL_LAVA) || (m === CELL_LAVA && grid[d] === CELL_WATER)) {
      put(d, CELL_CRYSTAL);
      put(i, 0);
      continue;
    }
    const dest = !grid[d]
      ? d
      : !grid[d + dir] && !grid[i + dir]
        ? d + dir
        : !grid[d - dir] && !grid[i - dir]
          ? d - dir
          : 0;
    if (dest) {
      put(dest, m);
      put(i, 0);
    }
  }
  if (tick % 4 === 0)
    for (const i of s.roots) {
      if (
        !grid[i] &&
        (i * 13 + (tick >> 2)) % 17 === 0 &&
        Math.hypot(s.player.x - (i % GRID_W) * 10, s.player.y - Math.floor(i / GRID_W) * 10) > 70
      )
        put(i, CELL_ROOT);
    }
}

function carveCircle(
  state: GoldveinState,
  worldX: number,
  worldY: number,
  radiusPx: number,
  force = true
): {
  crystal: boolean;
  carved: number;
  jadeHit: number;
  amberPos: { x: number; y: number } | null;
} {
  const cgx = Math.floor(worldX / CELL_SIZE);
  const cgy = Math.floor(worldY / CELL_SIZE);
  const rCells = Math.ceil(radiusPx / CELL_SIZE);
  const r2 = (radiusPx / CELL_SIZE) ** 2;
  let crystal = false;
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
      if (
        val !== CELL_AIR &&
        val !== CELL_WATER &&
        val !== CELL_LAVA &&
        val !== CELL_OBSIDIAN &&
        (force || val !== CELL_GRANITE)
      ) {
        if (val === CELL_CRYSTAL) crystal = true;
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
  return { crystal, carved, jadeHit, amberPos };
}

function spawnEnemiesForChamber(state: GoldveinState): void {
  state.enemies = [];
  const biome = state.biome;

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
      armored: false,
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

    state.guardian = createGuardian(state, state.enemies[0]);
    return;
  }
  const kind = state.chamberKind;
  if (kind === 'treasure' || kind === 'pursuit') return;
  const count =
    kind === 'miniboss'
      ? 2
      : (kind === 'survive' ? 4 : 3) + Math.min(3, state.biomeIndex) + Number(state.wave > 1);
  for (let i = 0; i < count; i++) {
    const id = biome.enemyPool[Math.floor(nextRand(state) * biome.enemyPool.length)];
    spawnCreature(
      state,
      id,
      undefined,
      undefined,
      (kind === 'elite' && i < 2) || (kind === 'miniboss' && i === 0) || (kind === 'vault' && i === 0)
    );
  }
}

function spawnCreature(state: GoldveinState, archId: EnemyArchetypeId, x?: number, y?: number, elite = false) {
  if (state.enemies.filter((e) => e.alive).length >= 12) return;
  const big = elite && (state.chamberKind === 'miniboss' || (state.chamberKind === 'vault' && state.wave === 2));
  const depthScale =
    (1 + state.biomeIndex * 0.25 + state.endlessLoop * 0.4) *
    (big ? 8 : elite ? 2.2 : 1) *
    (state.chamberKind === 'combat' ? 1.08 + state.biomeIndex * 0.17 : 1);
  const modifier = (['blitz', 'volley', 'magma'] as const)[(state.biomeIndex + state.enemies.length) % 3];
  const arch = ENEMY_ARCHETYPES[archId];
  let ex = x ?? 350 + nextRand(state) * 830;
  if (x == null && Math.abs(ex - state.player.x) < 225) ex = state.player.x > 640 ? 140 : 1120;
  const ey =
    y ??
    (arch.flies
      ? 85 + nextRand(state) * (SURFACE_Y - 120)
      : arch.burrows
        ? SURFACE_Y + 80 + nextRand(state) * (WORLD_H - SURFACE_Y - 150)
        : surfaceAt(state, ex) - 26);
  const hp = Math.round(arch.hp * depthScale);
  state.enemies.push({
    id: state.nextId++,
    archetype: archId,
    elite,
    modifier: elite ? modifier : undefined,
    name: big ? 'Old Gilt • ' + arch.name : elite ? modifier + ' ' + arch.name : arch.name,
    spriteIndex: arch.spriteIndex,
    isBoss: false,
    bossBiomeIndex: -1,
    x: ex,
    y: ey,
    vx: (nextRand(state) - 0.5) * arch.speed,
    vy: 0,
    radius: arch.radius * (big ? 1.85 : elite ? 1.25 : 1),
    hp,
    maxHp: hp,
    armored: arch.armored,
    burrows: arch.burrows,
    flies: arch.flies,
    shoots: arch.shoots || (elite && modifier === 'volley'),
    phase: 1,
    aiState: 'patrol',
    aiTimer: 1.1 + nextRand(state) * 1.4,
    telegraphMax: 0.72,
    targetX: state.player.x,
    targetY: state.player.y,
    stunTimer: 0,
    hitFlash: 0,
    hitCooldown: 0,
    score: arch.score * (elite ? 4 : 1),
    jadeDrop: Math.ceil(arch.jadeDrop * (elite ? 1.3 : 0.37)),
    alive: true,
  });
}
type Secret = BuriedSecret['kind'];
function spawnBuriedSecrets(s: GoldveinState) {
  const kinds: Secret[] = [];
  const k = s.chamberKind;
  if (k === 'treasure' || k === 'pursuit') kinds.push('machine', 'machine', 'machine');
  if (k === 'vault') kinds.push('gate', 'relic');
  if (k === 'merchant') kinds.push('rescue');
  if (s.biomeIndex < 6 && s.chamberInBiome === 1) kinds.push('map');
  if (k === 'treasure') kinds.push('fossil', 'rescue');
  if (s.biomeIndex === 6) kinds.push('fossil');
  if (k !== 'pursuit' && k !== 'treasure' && k !== 'merchant')
    kinds.push(
      (['fossil', 'chest', 'machine', 'acorn', 'rescue', 'shrine'] as const)[Math.floor(nextRand(s) * 6)]
    );
  if (k === 'boss' && !s.keyBiomes.includes(s.biomeIndex) && s.biomeIndex < 6) kinds.push('gate');
  s.secrets = kinds.map((kind, i) => ({
    id: s.nextId++,
    kind,
    x: Math.round(125 + ((i + 0.2 + nextRand(s) * 0.6) * 1030) / kinds.length),
    y: Math.round(448 + nextRand(s) * 230),
    radius: 22,
    found: false,
  }));
  // A route through the numbered pumps. Scatter them across the chamber
  // in the survey rooms, and keep them ordered ahead of a cave-in.
  if (k === 'treasure') {
    const positions = [
      [0, 2, 4],
      [4, 0, 2],
      [2, 4, 0],
      [4, 2, 0],
    ][Math.floor(nextRand(s) * 4)];
    const spots = s.secrets.map(({ x, y }) => ({ x, y }));
    [...positions, 1, 3].forEach((pos, i) => Object.assign(s.secrets[i], spots[pos]));
  }
  for (const item of s.secrets) carveCircle(s, item.x, item.y, 24);
  if (k === 'treasure' || nextRand(s) < 0.14) s.mole = { x: 1130, y: 540, vx: -210, vy: 80, life: 22 };
}
function rollRelicDraft(s: GoldveinState, n: number) {
  const kind = s.chamberKind;
  return draftRelics(
    s,
    () => nextRand(s),
    n,
    kind === 'boss' || kind === 'miniboss'
      ? 'mythic'
      : ['vault', 'elite', 'survive', 'pursuit'].includes(kind) || (kind === 'trial' && !s.trialFailed)
        ? 'rare'
        : undefined
  );
}
export const PATHS: Record<ChamberNodeKind, [string, string, string]> = {
  combat: ['The wild seams', 'Break through the packs guarding the seam.', 'Relic draft'],
  shop: ['Lantern bazaar', 'Trade loose jade for repairs and relics.', 'Shop'],
  shrine: ['Banyan shrine', 'Choose a blessing or restore your hull.', 'Full repair or relic'],
  vault: ['The sealed vault', 'Excavate the seal. Wake its keeper.', 'Heart seal · rare draft'],
  boss: ['Guardian', 'Hunt the guardian of this stratum.', 'Mythic draft · recovery'],
  elite: ['Gilded swarm', 'Two champions with altered attacks.', 'Rare draft · bonus jade'],
  pursuit: ['The cave-in', 'Hit three beacons ahead of the falling roof.', 'Rare draft'],
  treasure: ['Survey site', 'Power the buried pumps in number order.', 'Fossil · rescue · jade'],
  survive: ['Last light', 'Hold out against waves for 30 seconds.', 'Rare draft'],
  trial: ['Porcelain trial', 'Clear the chamber without taking a hit.', 'Flawless earns a rare draft'],
  miniboss: ['Old Gilt', 'Hunt the colossal keeper and its escort.', 'Mythic draft'],
  merchant: ['The lost caravan', 'Free a stranded merchant to open a stall.', 'Rescue · shop'],
};
function rollRouteChoices(s: GoldveinState) {
  const offer = (kind: ChamberNodeKind): RouteChoice => {
    const [title, desc, rewardHint] = PATHS[kind];
    return {
      kind,
      title: kind === 'boss' ? s.biome.bossName : title,
      desc:
        kind === 'boss'
          ? s.biome.bossTitle
          : kind === 'combat'
            ? combatWaves(s) + ' waves of enemies in the ' + s.biome.name + '.'
            : desc,
      rewardHint,
      icon: '',
    };
  };
  if (s.chamberInBiome === ROOMS - 1) return [offer('boss')];
  const pick = (pool: ChamberNodeKind[]) => pool[Math.floor(nextRand(s) * pool.length)];
  return [
    offer(s.chamberInBiome === 3 ? 'shrine' : s.chamberInBiome === 2 ? 'shop' : 'combat'),
    offer(s.chamberInBiome === 2 ? 'vault' : pick(['trial', 'survive', 'elite', 'miniboss'])),
    offer(pick(['pursuit', 'treasure', 'merchant'])),
  ];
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
  state.enzoLine =
    state.chamberKind === 'merchant'
      ? 'You got me out. The first 25 jade are on me.'
      : 'Everything here was expertly unearthed. Some of it this morning.';
  state.enzoLineTimer = 4.0;
}

function beginChamber(state: GoldveinState, kind: ChamberNodeKind): void {
  state.chamberKind = kind;
  Object.assign(state, {
    guardian: null,
    exploring: false,
    pursuer: 0,
    mole: null,
    wave: 1,
    nextWave: 0,
    seals: 0,
    trialFailed: false,
    skillTime: 0,
    critTime: 0,
    sonarTime: 0,
    hitStop: 0,
    slowMoTimer: 0,
    cameraShake: 0,
    compassPingTimer: 0,
    nearestSecretDist: 9999,
    bannerTimer: 0,
    foeName: '',
    enemies: [],
    secrets: [],
  });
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
  Object.assign(p, engineDefaults(), { combo: 0, comboTimer: 0, hitFlash: 0, boosting: false, overdriveHeat: 0 });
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
  state.bannerText =
    kind === 'boss' ? state.biome.bossName : kind === 'combat' ? state.biome.name : PATHS[kind][0];
  state.bannerSubtext = kind === 'boss' ? state.biome.bossTitle : PATHS[kind][1];
  state.bannerTimer = 2.1;
  state.enzoLine = kind === 'boss' ? state.biome.bossIntroLine : banter(state, 'enter');
  state.enzoLineTimer = 4.4;
  procBuild(state, 'chamber', hooks);
}

function engineDefaults() {
  return {
    lungeTimer: 0,
    lungeCooldown: 0,
    parryTimer: 0,
    overheated: 0,
    breachDepth: 0,
    apex: 0,
    tunnelTime: 0,
    depth: 0,
    bounce: 0,
    heatLock: 0,
    oreCd: 0,
    slamTarget: 0,
    lungeBuffer: 0,
  };
}
export function createGameState(seed = 162162, initialSave?: SaveData): GoldveinState {
  const save = initialSave ? sanitizeSave(initialSave) : defaultSave();
  const chassis = chassisById(save.selectedChassis);
  const maxHp = chassis.maxHp + save.upgrades.hull;
  const startRelics = [chassis.startRelic];
  const state: GoldveinState = {
    seed,
    build: freshBuild(),
    guardian: null,
    surface: [],
    roots: [],
    earthTick: 0,
    exploring: false,
    pursuer: 0,
    reducedMotion: false,
    mole: null,
    skillCd: 0,
    skillTime: 0,
    critTime: 0,
    sonarTime: 0,
    wave: 1,
    nextWave: 0,
    mapPieces: 0,
    keys: 0,
    keyBiomes: [],
    trueEnding: false,
    banked: 0,
    lastDamage: '',
    seals: 0,
    trialFailed: false,
    counters: 0,
    slams: 0,
    foeName: '',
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
      ...engineDefaults(),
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
  // A new expedition must not inherit a cooldown, time dilation or an old draft.
  Object.assign(state, createGameState(state.seed, state.save), { reducedMotion: state.reducedMotion });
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
    state.seed = options?.seed ?? (state.seed + 7919) >>> 0;
  }
  state.rngState = state.seed >>> 0;
  state.chassis = chosenChassis;
  const ch = chassisById(chosenChassis);

  state.biomeIndex = 0;
  state.endlessLoop = 0;
  state.chamberInBiome = 1;
  state.biome = BIOMES[0];
  state.runJade = upgrade(state, 'pouch') * 30;
  state.runScore = 0;
  state.relics = [];
  state.activeDuos = [];
  state.elapsed = 0;
  state.enemiesDefeatedRun = 0;
  state.secretsFoundRun = 0;
  state.bestComboRun = 0;
  state.breachesRun = 0;

  const maxHp = ch.maxHp + upgrade(state, 'hull');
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

  beginChamber(state, mode === 'prospect' ? 'treasure' : 'combat');
}

export function selectDraftRelic(state: GoldveinState, relicId: string): void {
  if (state.phase !== 'draft' && state.phase !== 'shrine') return;
  if (!state.draftChoices.some((r) => r.id === relicId)) return;
  grantRelic(state, relicId);
  state.draftChoices = [];
  advanceAfterChamber(state);
}

export function repairAtShrine(state: GoldveinState): void {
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
  if (
    (offer.kind === 'heal' && state.player.hp >= state.player.maxHp) ||
    (offer.kind === 'shield' && state.player.shield >= state.player.maxShield)
  )
    return false;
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
  if (state.mode === 'prospect') return;
  state.mode = 'endless';
  state.runJade = 0;
  state.enemiesDefeatedRun = 0;
  state.keys = 0;
  state.keyBiomes = [];
  state.trueEnding = false;
  state.banked = 0;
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

function upgrade(s: GoldveinState, k: keyof CampUpgrades) {
  return s.mode === 'daily' ? 0 : s.save.upgrades[k];
}
function advanceAfterChamber(s: GoldveinState) {
  if (s.mode === 'prospect') {
    if (s.chamberInBiome === 3) {
      finalizeRun(s, true);
      return;
    }
    s.biome = BIOMES[++s.biomeIndex];
    s.chamberInBiome++;
    beginChamber(s, 'treasure');
    return;
  }
  if (s.chamberKind === 'boss') {
    if (s.biomeIndex === 6 || (s.biomeIndex === 5 && s.keys < 3)) {
      s.trueEnding = s.biomeIndex === 6;
      finalizeRun(s, true);
      return;
    }
    s.biome = BIOMES[++s.biomeIndex];
    s.chamberInBiome = s.biomeIndex === 6 ? ROOMS : 1;
    beginChamber(s, s.biomeIndex === 6 ? 'boss' : 'combat');
    return;
  }
  s.routeChoices = rollRouteChoices(s);
  s.phase = 'route';
}
export function depart(s: GoldveinState) {
  if (!s.exploring || s.phase !== 'playing') return;
  s.exploring = false;
  if (s.chamberKind === 'boss' && (s.biomeIndex === 6 || (s.biomeIndex === 5 && s.keys < 3))) {
    advanceAfterChamber(s);
    return;
  }
  s.draftChoices = rollRelicDraft(s, 3);
  if (!s.draftChoices.length) {
    advanceAfterChamber(s);
    return;
  }
  s.phase = 'draft';
}

function finalizeRun(state: GoldveinState, won: boolean) {
  if (state.phase === 'victory' || state.phase === 'defeat') return;
  const depth = state.endlessLoop * 6 + state.biomeIndex + 1;
  const survey = state.mode === 'prospect';
  state.banked =
    Math.round(state.runJade * (survey ? 0.35 : 0.55)) + (won ? (survey ? 15 : 90) : 0) + state.enemiesDefeatedRun;
  state.save.bankJade += state.banked;
  if (won && !survey) logCamp(state, 'win');
  if (state.runScore > state.save.bestScore) state.save.bestScore = state.runScore;
  if (state.mode === 'endless' && depth > state.save.bestEndlessDepth) state.save.bestEndlessDepth = depth;
  if (won && !survey) state.save.runsCompleted += 1;
  if (state.mode === 'daily' && state.dailyDateKey) {
    const prev = state.save.dailyBestScores[state.dailyDateKey] ?? 0;
    if (state.runScore > prev) state.save.dailyBestScores[state.dailyDateKey] = state.runScore;
  }
  state.phase = won ? 'victory' : 'defeat';
  addEvent(state, { type: won ? 'victory' : 'defeat', x: state.player.x, y: state.player.y, intensity: 1.5 });
}

const hooks: BuildHooks = {
  damage: damageEnemy,
  shots: spawnHomingProjectiles,
  shock: addShockwave,
  arc: triggerChainLightning,
  popup: addPopup,
};
function computeBaseDamage(state: GoldveinState) {
  const p = state.player;
  return (
    22 * (1 + upgrade(state, 'auger') * 0.1) * (p.breachSurgeTimer > 0 ? 1.25 : 1) * (1 + p.overdriveHeat * 0.24)
  );
}
function triggerChainLightning(
  state: GoldveinState,
  originX: number,
  originY: number,
  baseDmg: number,
  jumps: number,
  excludeId = -1
) {
  const extraJumps = hasRelic(state, 'monsoon-crown') ? 3 : 0;
  const shockMult = hasRelic(state, 'monsoon-crown') ? 1.4 : 1;
  const totalJumps = jumps + extraJumps;
  const hit = new Set<number>(excludeId >= 0 ? [excludeId] : []);
  let cx = originX;
  let cy = originY;

  for (let j = 0; j < totalJumps; j++) {
    let best: EnemyEntity | null = null;
    let bestD = jumps > 6 ? 1600 : 420;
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
      state.player.slamCd = Math.max(0, state.player.slamCd * 0.6);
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
  carveCircle(state, x, y, 58);
  procBuild(state, 'amber', hooks);
  // Burn a whole pocket before searching for another ignition point.
  if (hasRelic(state, 'amber-bomb')) {
    for (let j = -14; j <= 14; j++)
      for (let i = -14; i <= 14; i++) {
        if (i * i + j * j > 210 || cell(state, x + 10 * i, y + 10 * j) !== CELL_AMBER) continue;
        triggerAmberExplosion(state, x + 10 * i, y + 10 * j);
      }
  }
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
  if (!enemy.alive || depth > 4 || state.phase === 'defeat') return;
  if (enemy.hp <= 0) return;
  const p = state.player;
  const combo = hasRelic(state, 'chime-combo') ? Math.min(0.96, p.combo * 0.12) : Math.min(0.18, p.combo * 0.02);
  let dmg =
    rawDamage *
    relicDamage(state, enemy, source) *
    (hasRelic(state, 'world-root') ? 1.25 : 1) *
    (source === 'drill' && hasRelic(state, 'kiln-core') ? 1.35 : 1) *
    (1 + combo);
  if (enemy.isBoss && source !== 'drill' && source !== 'slam' && source !== 'reflect') dmg *= 0.6;
  let isCrit = false;

  // Armor mitigation (pierced by Crystal Bit, Meteor Slam, or Breach Surge!)
  if (
    enemy.armored &&
    source === 'drill' &&
    !hasRelic(state, 'crystal-drill') &&
    state.player.breachSurgeTimer <= 0
  ) {
    dmg *= 0.62;
  }
  if (allowCrit || state.critTime > 0) {
    const critChance =
      (state.critTime > 0 ? 1 : 0.08) +
      buildModifiers(state).crit +
      (hasRelic(state, 'crystal-drill') && state.player.breachSurgeTimer > 0 ? 0.3 : 0) +
      (state.player.slamming ? 0.25 : 0);
    if (nextRand(state) < critChance) {
      isCrit = true;
      dmg *= 1.75;
    }
  }

  if (enemy.isBoss) dmg = guardianDamage(state, enemy, dmg, source);
  if (dmg <= 0) return;
  const finalDmg = Math.max(1, Math.round(dmg));
  enemy.hp -= finalDmg;
  enemy.hitFlash = 0.16;

  // Combo increment & synergies
  state.player.combo += 1;
  state.player.comboTimer = 3;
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
  if (isCrit && hasRelic(state, 'imperial-jade') && allowCrit && source !== 'jade') {
    spawnHomingProjectiles(state, enemy.x, enemy.y, 5, 'jade', 9, '#3ee6a8');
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
  if (
    hasRelic(state, 'grand-carillon') &&
    source !== 'bell' &&
    depth === 0 &&
    state.player.combo > 0 &&
    state.player.combo % 5 === 0
  ) {
    addShockwave(state, state.player.x, state.player.y, 480, '#f598d8');
    addPopup(state, state.player.x, state.player.y - 44, 'GRAND CARILLON!', '#ffbaec', 1.3);
    addEvent(state, { type: 'bell', x: state.player.x, y: state.player.y, intensity: 1.4 });
    // Mark enemy shots expired safely (never replace state.projectiles mid-iteration!)
    for (const pr of state.projectiles) {
      if (!pr.friendly) pr.age = pr.maxAge + 1;
    }
    for (const o of state.enemies) {
      if (o.alive) damageEnemy(state, o, 45, false, 'bell', depth + 1);
    }
  }

  if (source === 'drill') procBuild(state, 'drill', hooks, enemy, finalDmg);
  // Enemy defeated!
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    state.enemiesDefeatedRun += 1;
    if (enemy.elite) logCamp(state, 'elite');
    if (enemy.isBoss) logCamp(state, 'boss');
    procBuild(state, 'ko', hooks, enemy);
    const shardBonus = 1 + upgrade(state, 'compass') * 0.15 + (hasRelic(state, 'geode-magnet') ? 0.4 : 0);
    const jade = Math.round(enemy.jadeDrop * shardBonus * buildModifiers(state).jade);
    state.runJade += jade;
    state.runScore += enemy.score + state.player.combo * 15;
    state.hitStop = Math.max(state.hitStop, enemy.isBoss ? 0.12 : 0.045);
    state.cameraShake = Math.max(state.cameraShake, enemy.isBoss ? 1.0 : 0.45);
    addShockwave(state, enemy.x, enemy.y, enemy.isBoss ? 220 : 85, '#ffe066');
    addEvent(state, {
      type: enemy.isBoss ? 'boss_ko' : 'ko',
      x: enemy.x,
      y: enemy.y,
      intensity: enemy.isBoss ? 1.6 : 1.0,
    });

    if (enemy.isBoss && !state.save.defeatedBosses.includes(enemy.bossBiomeIndex)) {
      state.save.defeatedBosses.push(enemy.bossBiomeIndex);
    }

    if (hasRelic(state, 'spore-cloud')) {
      spawnHomingProjectiles(state, enemy.x, enemy.y, 4, 'pollen', 13, '#9cf56e');
      if (hasDuo(state, 'emerald-garden')) {
        spawnHomingProjectiles(state, enemy.x, enemy.y, 2, 'jade', 20, '#3ee6a8');
      }
    }
  }
}

function hurtPlayer(state: GoldveinState, amount = 1, reason = state.biome.bossName): void {
  const p = state.player;
  if (p.invulnTimer > 0 || state.exploring || state.phase !== 'playing') return;
  state.lastDamage = reason;
  state.trialFailed = true;
  p.invulnTimer = hasRelic(state, 'honey-armor') ? 1.35 : 0.95;
  p.hitFlash = 0.25;
  p.combo = 0;
  p.comboTimer = 0;
  state.hitStop = Math.max(state.hitStop, 0.06);
  state.cameraShake = Math.max(state.cameraShake, 0.72);

  const wasShielded = p.shield > 0;
  if (p.shield > 0) {
    p.shield -= 1;
    addPopup(state, p.x, p.y - 30, 'SHIELD BLOCK!', '#6ef0ff', 1.2);
    addShockwave(state, p.x, p.y, 110, '#6ef0ff');
  } else {
    p.hp = Math.max(0, p.hp - amount);
    addPopup(state, p.x, p.y - 30, `-${amount} HP`, '#ff665c', 1.2);
  }
  addEvent(state, { type: 'hurt', x: p.x, y: p.y, intensity: 1.0 });

  procBuild(state, 'hurt', hooks, undefined, wasShielded ? 1 : 0);
  if (p.hp === 1 || state.enzoLineTimer <= 0) say(state, p.hp === 1 ? 'critical' : 'hurt');
  if (p.hp <= 0) {
    finalizeRun(state, false);
  }
}

export function breachSpeed(s: GoldveinState, depth: number, vy: number) {
  return (
    (340 + Math.min(410, depth) * 0.7 + Math.min(105, Math.abs(vy) * 0.14)) *
    chassisById(s.chassis).breachPower *
    buildModifiers(s).breach
  );
}
function triggerBreachEffects(state: GoldveinState): void {
  const p = state.player;
  const surgeDur = hasRelic(state, 'chronos-sap') ? 2.1 : 1.3;
  p.breachSurgeTimer = surgeDur;
  p.breachDepth = Math.min(410, p.depth);
  p.depth = 0;
  p.apex = 0;
  p.vy = -breachSpeed(state, p.breachDepth, p.vy);
  procBuild(state, 'breach', hooks);
  p.overdriveHeat = Math.max(0, p.overdriveHeat - 0.19);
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
    for (const m of state.emberMines.splice(0)) {
      addShockwave(state, m.x, m.y, 130, '#ff6b2e');
      for (const e of state.enemies) {
        if (e.alive && Math.hypot(e.x - m.x, e.y - m.y) <= 135 + e.radius) {
          damageEnemy(state, e, 45, false, 'lava');
        }
      }
    }
  }
}

function triggerMeteorSlamImpact(state: GoldveinState): void {
  const p = state.player;
  const baseRad = slamRadius(state);
  p.invulnTimer = Math.max(0.25, p.invulnTimer);
  p.overdriveHeat = Math.max(0, p.overdriveHeat - 0.32);
  state.slams++;
  logCamp(state, 'slam');

  const dmgMult = (hasRelic(state, 'solar-auger') ? 1.65 : 1.0) * (hasDuo(state, 'bell-nova') ? 1.35 : 1.0);
  const dmg = Math.round(computeBaseDamage(state) * (2.2 + p.apex / 115 + p.breachDepth / 340) * dmgMult);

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
  procBuild(state, 'slam', hooks);
  p.slamming = false;
  p.breachSurgeTimer = 0;
  p.vy = 360;
  p.apex = 0;
  p.breachDepth = 0;
  // Clear enemy projectiles in slam blast safely without replacing array mid-loop
  for (const pr of state.projectiles) {
    if (!pr.friendly && Math.hypot(pr.x - p.x, pr.y - p.y) <= baseRad * 0.9) {
      pr.age = pr.maxAge + 1;
    }
  }
}

export function slamRadius(s: GoldveinState) {
  return (
    (105 + s.player.apex * 0.21) *
    chassisById(s.chassis).slamRadius *
    buildModifiers(s).slamRadius *
    (hasRelic(s, 'bell-quake') ? 1.4 : 1)
  );
}
export function slamCooldown(s: GoldveinState) {
  return 1.65 * buildModifiers(s).slamCd;
}
export function slamLanding(s: GoldveinState) {
  const p = s.player,
    x = Math.max(26, Math.min(1254, p.x + p.vx * 0.16));
  return { x, y: surfaceAt(s, x) };
}
function counter(s: GoldveinState) {
  const p = s.player;
  if (p.lungeCooldown < 0.45) return;
  p.invulnTimer = Math.max(0.5, p.invulnTimer);
  p.lungeCooldown = 0.34;
  procBuild(s, 'counter', hooks);
  p.overdriveHeat = 0;
  p.overheated = 0;
  s.counters++;
  s.slowMoTimer = Math.max(s.slowMoTimer, 0.15);
  logCamp(s, 'counter');
  addShockwave(s, p.x, p.y, 120, '#92fdf1');
  addEvent(s, { type: 'parry', x: p.x, y: p.y, intensity: 1 });
  addPopup(s, p.x, p.y - 36, 'PERFECT', '#9cfcef', 1.35);
}

function updateEnemy(state: GoldveinState, e: EnemyEntity, dt: number): void {
  if (!e.alive) return;
  if (e.isBoss) {
    updateGuardian(state, e, dt, {
      hurt: (n) => hurtPlayer(state, n, e.name),
      damage: (n) => damageEnemy(state, e, n, false, 'drill'),
      counter: () => counter(state),
      carve: (x, y, r) => {
        carveCircle(state, x, y, r);
      },
      spawn: (id, x, y) => spawnCreature(state, id, x, y),
    });
    return;
  }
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

  if (e.aiState === 'patrol') {
    const baseSpd = ENEMY_ARCHETYPES[e.archetype as EnemyArchetypeId].speed;
    if (e.flies) {
      const desiredY = Math.min(SURFACE_Y - 52, Math.max(76, p.y - 80));
      e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 2.8);
      e.vy += ((desiredY - e.y) * 1.8 - e.vy) * Math.min(1, dt * 2.8);
    } else if (e.burrows) {
      e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 2.4);
      e.vy += ((dy / dist) * baseSpd - e.vy) * Math.min(1, dt * 2.4);
    } else {
      // Ground hopper/crawler near surface
      e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 3.0);
      e.vy += ((surfaceAt(state, e.x) - 24 - e.y) * 3.5 - e.vy) * Math.min(1, dt * 4);
    }

    if (e.aiTimer <= 0) {
      e.aiState = 'telegraph';
      e.telegraphMax = e.modifier === 'blitz' ? 0.54 : 0.85;
      e.aiTimer = e.telegraphMax;
      e.targetX = p.x;
      e.targetY = p.y;
    }
  } else if (e.aiState === 'telegraph') {
    e.vx *= Math.exp(-5 * dt);
    e.vy *= Math.exp(-5 * dt);
    if (e.aiTimer <= 0) {
      e.aiState = 'attack';
      e.aiTimer = e.elite ? 0.82 : 0.62;
      const tdx = e.targetX - e.x;
      const tdy = e.targetY - e.y;
      const td = Math.hypot(tdx, tdy) || 1;
      if (!e.shoots) {
        const lungeSpd = e.modifier === 'blitz' ? 530 : 330;
        e.vx = (tdx / td) * lungeSpd;
        e.vy = (tdy / td) * lungeSpd;
      }
      if (e.shoots) {
        const count = e.elite ? 5 : 1;
        const spread = e.elite ? 1.35 : 0;
        const baseAng = Math.atan2(tdy, tdx);
        const shotSpd = 230 * (hasRelic(state, 'chronos-sap') ? 0.62 : 1.0);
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
            radius: e.elite ? 11 : 8,
            damage: 1,
            homing: false,
            gravity: false,
            pierce: 0,
            age: 0,
            maxAge: 3.4,
            color: e.elite ? '#ff5938' : '#ff9f45',
          });
        }
      }
    }
  } else if (e.aiState === 'attack') {
    if (e.aiTimer <= 0) {
      e.aiState = 'recover';
      e.aiTimer = e.elite ? (e.phase === 2 ? 0.72 : 1.05) : 1.0;
    }
  } else {
    e.vx *= Math.exp(-3.5 * dt);
    e.vy *= Math.exp(-3.5 * dt);
    if (e.aiTimer <= 0) {
      e.aiState = 'patrol';
      e.aiTimer = e.elite ? (e.phase === 2 ? 1.15 : 1.65) : 1.4 + nextRand(state) * 1.1;
    }
  }

  if (
    e.modifier === 'magma' &&
    e.aiState === 'attack' &&
    Math.floor(e.aiTimer * 8) !== Math.floor((e.aiTimer + dt) * 8)
  ) {
    state.projectiles.push({
      id: state.nextId++,
      friendly: false,
      kind: 'lava',
      x: e.x,
      y: e.y,
      vx: 0,
      vy: 0,
      radius: 13,
      damage: 1,
      homing: false,
      gravity: false,
      pierce: 0,
      age: 0,
      maxAge: 2.5,
      color: '#ff5938',
    });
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
  const minY = e.burrows && !e.flies ? SURFACE_Y - 12 : Math.max(pad + 26, e.elite ? 160 : pad + 26);
  const maxY = e.flies && !e.burrows ? SURFACE_Y - 18 : WORLD_H - pad;
  if (e.y < minY) {
    e.y = minY;
    e.vy = Math.abs(e.vy) * 0.7;
  } else if (e.y > maxY) {
    e.y = maxY;
    e.vy = -Math.abs(e.vy) * 0.7;
  }
}
function say(s: GoldveinState, event: Parameters<typeof banter>[1]) {
  s.enzoLine = banter(s, event);
  s.enzoLineTimer = 3.8;
}
function announce(s: GoldveinState, title: string, sub: string) {
  s.bannerText = title;
  s.bannerSubtext = sub;
  s.bannerTimer = 2.5;
}
function activateSkill(s: GoldveinState) {
  const p = s.player,
    r = roleFor(s);
  if (s.skillCd > 0 || (s.exploring && r !== 'prospector')) return;
  s.skillCd = 18 * buildModifiers(s).skillCd;
  s.skillTime = 1;
  if (r === 'prospector') {
    s.sonarTime = 7;
    for (let j = -14; j <= 14; j += 2)
      for (let i = -14; i <= 14; i += 2) {
        const x = p.x + i * 10,
          y = p.y + j * 10;
        if (cell(s, x, y) === CELL_JADE) mine(s, x, y, 46, true);
        else if (cell(s, x, y) === CELL_AMBER) triggerAmberExplosion(s, x, y);
      }
    spawnHomingProjectiles(s, p.x, p.y, 5, 'jade', 15, '#6bfccd');
  } else if (r === 'engineer') {
    p.hp = Math.min(p.hp + 1, p.maxHp);
    p.shield = Math.min(p.maxShield, p.shield + 1);
  } else if (r === 'stormcaller') triggerChainLightning(s, p.x, p.y, 110, 12);
  else if (r === 'naturalist') {
    for (const e of s.enemies)
      if (e.alive) {
        if (e.isBoss && s.guardian) s.guardian.vulnerable = Math.max(s.guardian.vulnerable, 1.7);
        else e.stunTimer = 3;
      }
  } else if (r === 'gambler') s.critTime = 4;
  else {
    mine(s, p.x, p.y, 145, true);
    for (const e of s.enemies)
      if (Math.hypot(e.x - p.x, e.y - p.y) < 300 + e.radius) damageEnemy(s, e, 185, true, 'amber');
  }
  addPopup(s, p.x, p.y - 46, ROLES.find((a) => a.id === r)!.active.split(' ·')[0], '#ffd976', 1.25);
  addEvent(s, { type: 'bell', x: p.x, y: p.y, intensity: 1 });
  addShockwave(s, p.x, p.y, 300, '#fdefa6');
  say(s, 'skill');
}
function mine(s: GoldveinState, x: number, y: number, r: number, force: boolean) {
  const p = s.player;
  const result = carveCircle(s, x, y, r, force);
  if (result.amberPos) triggerAmberExplosion(s, result.amberPos.x, result.amberPos.y);
  if (result.crystal && p.heatLock <= 0) {
    p.heatLock = 0.35;
    spawnHomingProjectiles(s, x, y, 4, 'echo', 12, '#c9c8ff');
    addShockwave(s, x, y, 70, '#c6caff');
  }
  if (result.jadeHit && p.oreCd <= 0) {
    p.oreCd = 0.3;
    p.veinsCarved++;
    const jade = Math.round(
      (hasRelic(s, 'geode-magnet') ? 7 : 5) * buildModifiers(s).jade * (1 + upgrade(s, 'compass') * 0.15)
    );
    s.runJade += jade;
    if (hasRelic(s, 'geode-magnet') && p.veinsCarved % 4 === 0) p.shield = Math.min(p.maxShield, p.shield + 1);
    if (hasRelic(s, 'jade-splinter')) spawnHomingProjectiles(s, x, y, 3, 'jade', 7, '#4fffb4');
    procBuild(s, 'jade', hooks);
    addPopup(s, x, y - 28, '+' + jade + ' jade', '#83ffd2');
    addEvent(s, { type: 'jade', x, y, intensity: 0.8 });
  }
}

function drive(state: GoldveinState, input: InputState, dt: number) {
  const p = state.player,
    ch = chassisById(state.chassis),
    mods = buildModifiers(state);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.slamCd = Math.max(0, p.slamCd - dt);
  p.breachSurgeTimer = Math.max(0, p.breachSurgeTimer - dt);
  p.banyanShieldCd = Math.max(0, p.banyanShieldCd - dt);
  if (p.comboTimer > 0) {
    p.comboTimer = Math.max(0, p.comboTimer - dt);
    if (p.comboTimer === 0) p.combo = 0;
  }

  for (const k of [
    'lungeTimer',
    'lungeCooldown',
    'parryTimer',
    'overheated',
    'bounce',
    'heatLock',
    'oreCd',
    'lungeBuffer',
    'staticTickTimer',
    'wakeDropTimer',
  ] as const)
    p[k] = Math.max(0, p[k] - dt);
  for (const k of ['skillCd', 'skillTime', 'critTime', 'sonarTime', 'compassPingTimer'] as const)
    state[k] = Math.max(0, state[k] - dt);
  if (input.skill) activateSkill(state);
  let sx = input.steerX,
    sy = input.steerY;
  if (Math.hypot(sx, sy) < 0.1 && input.aimX != null && input.aimY != null) {
    sx = input.aimX - p.x;
    sy = input.aimY - p.y;
    if (Math.hypot(sx, sy) < 22) sx = sy = 0;
  }
  const d = Math.hypot(sx, sy);
  if (d > 1) {
    sx /= d;
    sy /= d;
  }
  const vx = Math.cos(p.angle),
    vy = Math.sin(p.angle);
  const material = cell(state, p.x + vx * 33, p.y + vy * 33),
    here = cell(state, p.x, p.y);
  const water = here === CELL_WATER || material === CELL_WATER;
  const tunnel = p.inSoil && material === 0 && cell(state, p.x + vx * 45, p.y + vy * 45) === 0;
  p.tunnelTime = tunnel ? p.tunnelTime + dt : 0;
  p.boosting = input.boost && p.overheated <= 0;
  if (p.boosting)
    p.overdriveHeat += dt * 0.29 * mods.heat * (hasRelic(state, 'kiln-core') ? 2 : 1) * (tunnel ? 0.45 : 1);
  else p.overdriveHeat -= dt * (p.overheated > 0 ? 0.72 : 0.52);
  if (water) p.overdriveHeat -= dt * 1.35;
  if (here === CELL_LAVA || material === CELL_LAVA) {
    p.overdriveHeat += dt * 1.6;
    if (p.lungeTimer <= 0 && p.overdriveHeat > 0.87) hurtPlayer(state, 1, 'Magma');
  }
  p.overdriveHeat = Math.max(0, Math.min(1, p.overdriveHeat));
  if (p.overdriveHeat >= 1 && !p.overheated) {
    p.overheated = 1.38;
    p.boosting = false;
    addPopup(state, p.x, p.y - 55, 'VENTING', '#ff9d70');
    if (state.enzoLineTimer <= 0) say(state, 'heat');
  }
  if (input.slam) p.lungeBuffer = 0.12;
  if (p.lungeBuffer > 0 && !p.slamming) {
    if (!p.inSoil && p.slamCd <= 0) {
      p.slamTarget = slamLanding(state).x;
      p.slamming = true;
      p.lungeBuffer = 0;
      p.slamCd = slamCooldown(state);
      p.lungeTimer = 0;
      p.vy = 1480;
    } else if (p.inSoil && p.lungeCooldown <= 0 && !p.overheated) {
      p.lungeTimer = 0.22;
      p.lungeCooldown = 1.15;
      p.parryTimer = 0.16;
      p.lungeBuffer = 0;
      p.vx = 960 * (d > 0.1 ? sx : vx);
      p.vy = 960 * (d > 0.1 ? sy : vy);
      p.bounce = 0;
      procBuild(state, 'lunge', hooks);
      addShockwave(state, p.x, p.y, 88, '#ffedb4');
      addEvent(state, { type: 'dive', x: p.x, y: p.y, intensity: 1 });
    }
  }
  if (p.slamming) {
    p.vx = (p.slamTarget - p.x) * Math.min(1 / dt, 1480 / Math.max(1, surfaceAt(state, p.slamTarget) - p.y));
  } else if (p.lungeTimer <= 0 && p.bounce <= 0) {
    const rate =
      1 - Math.exp(-dt * mods.turn * (p.inSoil ? (p.overdriveHeat > 0.79 && p.boosting ? 4.8 : 10) : 6));
    if (p.inSoil) {
      const speed =
        (p.overheated ? 218 : p.boosting ? 540 : 322) *
        ch.drillSpeed *
        mods.speed *
        (hasRelic(state, 'static-coil') ? 1.16 : 1) *
        (tunnel ? 1.34 : water ? 0.73 : material === CELL_DENSE || material === CELL_ROOT ? 0.8 : 1);
      p.vx += (speed * sx - p.vx) * rate;
      p.vy += (speed * sy - p.vy) * rate;
    } else {
      p.vx += (sx * (p.boosting ? 550 : 405) - p.vx) * rate * (hasRelic(state, 'nectar-dew') ? 1.25 : 1);
      p.vy += dt * (1010 + sy * 440);
    }
  }
  if (!p.slamming && Math.hypot(p.vx, p.vy) > 20) p.angle = Math.atan2(p.vy, p.vx);
  if (p.slamming) p.angle = Math.PI / 2;
  const nx = p.x + p.vx * dt,
    ny = p.y + p.vy * dt;
  const hard = cell(state, nx + Math.cos(p.angle) * 18, ny + Math.sin(p.angle) * 18);
  const force = p.lungeTimer > 0 || p.slamming || (p.boosting && p.overdriveHeat > 0.52);
  if (!p.bounce && (hard === CELL_OBSIDIAN || (hard === CELL_GRANITE && !force))) {
    p.vx *= -0.77;
    p.vy *= -0.77;
    p.bounce = 0.11;
    p.lungeTimer = 0;
    addPopup(state, p.x, p.y - 42, hard === CELL_GRANITE ? 'LUNGE' : 'RICOCHET', '#f9dda2');
    addShockwave(state, p.x, p.y, 62, '#fff8cb');
  } else {
    p.x = nx;
    p.y = ny;
  }
  if (p.x < 26 || p.x > 1254) {
    p.x = Math.max(26, Math.min(p.x, 1254));
    p.vx *= -0.57;
  }
  if (p.y < 58 || p.y > 727) {
    p.y = Math.max(58, Math.min(p.y, 727));
    p.vy *= -0.32;
  }
  p.wasInSoil = p.inSoil;
  const depth = p.y - surfaceAt(state, p.x);
  p.inSoil = depth >= (p.wasInSoil ? -4 : 3);
  if (p.inSoil) {
    p.depth = Math.max(p.depth, depth);
    if (!p.wasInSoil) addEvent(state, { type: 'dive', x: p.x, y: p.y, intensity: 0.65 });
    if (p.slamming) triggerMeteorSlamImpact(state);
    if (d > 0.1 || Math.hypot(p.vx, p.vy) > 50) mine(state, p.x, p.y, force ? 34 : 26, force);
    if (p.wakeDropTimer <= 0 && hasRelic(state, 'magma-wake') && Math.hypot(p.vx, p.vy) > 280) {
      state.emberMines.push({ id: state.nextId++, x: p.x, y: p.y, damage: 22, age: 0, maxAge: 4 });
      p.wakeDropTimer = 0.26;
    }
  } else {
    if (p.wasInSoil && p.depth >= 32 && p.vy < -70) {
      triggerBreachEffects(state);
      p.lungeTimer = 0;
    }
    p.apex = Math.max(p.apex, -depth);
  }
  if (
    p.staticTickTimer <= 0 &&
    p.boosting &&
    hasRelic(state, 'static-coil') &&
    state.enemies.some((e) => e.alive && Math.hypot(p.x - e.x, p.y - e.y) < 175)
  ) {
    triggerChainLightning(state, p.x, p.y, 17, 1);
    p.staticTickTimer = 0.45;
  }
}

function discover(s: GoldveinState, dt: number) {
  const p = s.player,
    k = s.chamberKind;
  s.nearestSecretDist = 9999;
  if (s.mole) {
    const m = s.mole;
    m.life -= dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.x < 70 || m.x > 1210) m.vx = m.x < 70 ? 235 : -235;
    if (m.y < 400 || m.y > 700) m.vy = m.y < 400 ? 130 : -130;
    if (Math.hypot(m.x - p.x, m.y - p.y) < 53) {
      s.runJade += 80;
      s.runScore += 840;
      s.mole = null;
      logCamp(s, 'mole');
      announce(s, 'Golden Mole', 'He paid 80 jade to keep that tunnel private.');
      say(s, 'mole');
    } else if (m.life <= 0) s.mole = null;
  }
  if (k === 'pursuit' && !s.exploring) {
    s.pursuer = Math.max(0, (s.chamberElapsed - 1.75) * (100 + 9 * s.biomeIndex));
    if (p.x < s.pursuer + 16 || s.pursuer > s.secrets[s.seals]?.x + 40) {
      hurtPlayer(s, 1, 'Cave-in');
      s.chamberElapsed = Math.max(0, s.chamberElapsed - 5);
    }
  }
  for (const a of s.secrets) {
    if (a.found) continue;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    s.nearestSecretDist = Math.min(s.nearestSecretDist, d);
    if (d > p.radius + a.radius + 8) continue;
    let msg = '',
      reward = 15;
    if (a.kind === 'machine' && (k === 'pursuit' || k === 'treasure')) {
      if (s.secrets[s.seals] !== a) {
        if (!s.compassPingTimer) {
          addPopup(s, a.x, a.y - 25, 'FOLLOW THE NUMBERS', '#ffd180');
          s.compassPingTimer = 0.8;
        }
        continue;
      }
      s.seals++;
      msg = 'Pump ' + s.seals + ' / 3';
    } else if (a.kind === 'gate') {
      if (!s.keyBiomes.includes(s.biomeIndex)) {
        s.keyBiomes.push(s.biomeIndex);
        s.keys++;
        msg = 'Heart seal ' + s.keys + ' / 3';
      }
    } else if (a.kind === 'map') {
      s.mapPieces++;
      msg = 'Treasure map ' + s.mapPieces + ' / 3';
      if (s.mapPieces >= 3) {
        reward = 110;
        s.mapPieces = 0;
        const relic = draftRelics(s, () => nextRand(s), 1, 'mythic')[0];
        if (relic) {
          grantRelic(s, relic.id);
          msg = 'Lost hoard · ' + relic.name;
        }
      }
    } else if (a.kind === 'relic') {
      const relic = draftRelics(s, () => nextRand(s), 1, 'rare')[0];
      if (relic) {
        msg = relic.name;
        grantRelic(s, relic.id);
      }
    } else if (a.kind === 'machine') {
      s.skillCd = 0;
      p.shield = Math.min(p.maxShield, p.shield + 1);
      msg = 'Refuelled';
    } else if (a.kind === 'shrine' || a.kind === 'acorn') {
      p.hp = Math.min(p.maxHp, p.hp + 2);
      msg = 'Hull repair';
    } else if (a.kind === 'fossil' || a.kind === 'rescue')
      msg = logCamp(s, a.kind) ?? (a.kind === 'rescue' ? 'Safe passage' : 'Fossil');
    else reward = 35;
    a.found = true;
    s.secretsFoundRun++;
    s.save.secretsFoundTotal++;
    s.runScore += 180;
    logCamp(s, 'secret');
    if (hasRelic(s, 'compass-fortune')) {
      reward *= 2;
      p.hp = Math.min(p.hp + 1, p.maxHp);
    }
    reward = Math.round(reward * buildModifiers(s).jade * (1 + 0.15 * upgrade(s, 'compass')));
    s.runJade += reward;
    addEvent(s, { type: 'secret', x: a.x, y: a.y, intensity: 1.3, label: msg });
    addPopup(s, a.x, a.y - 48, msg || '+' + reward + ' jade', '#ffea79', 1.15);
    addShockwave(s, a.x, a.y, 95, '#ffd371');
    procBuild(s, 'secret', hooks);
    if (a.kind === 'gate')
      announce(
        s,
        msg,
        s.keys >= 3 ? 'The Heart will open beyond the sixth guardian.' : 'Find seals in three different strata.'
      );
    if (s.enzoLineTimer <= 0) say(s, 'secret');
  }
  if (!s.compassPingTimer && s.nearestSecretDist < 150 + upgrade(s, 'compass') * 35 + buildModifiers(s).sonar) {
    s.compassPingTimer = 0.45 + s.nearestSecretDist * 0.004;
    addEvent(s, { type: 'compass_ping', x: p.x, y: p.y, intensity: Math.max(0.1, 1 - s.nearestSecretDist / 400) });
  }
}
export function combatWaves(s: GoldveinState) {
  return s.biomeIndex > 1 ? 3 : 2;
}
function progress(s: GoldveinState) {
  if (s.phase !== 'playing' || s.exploring) return;
  const k = s.chamberKind,
    p = s.player;
  const alive = s.enemies.some((e) => e.alive);
  if (k === 'merchant') {
    if (alive || s.secrets.some((a) => a.kind === 'rescue' && !a.found)) return;
    s.projectiles = [];
    s.enemies = [];
    s.runJade += 25;
    logCamp(s, 'chamber');
    procBuild(s, 'clear', hooks);
    openShopForChamber(s);
    return;
  }
  if (k === 'pursuit' || k === 'treasure') {
    if (s.seals < 3) return;
  } else if (k === 'survive') {
    if (s.chamberElapsed < 30) {
      if (s.chamberElapsed > s.wave * 7) {
        s.wave++;
        spawnCreature(s, s.biome.enemyPool[0], p.x < 640 ? 1050 : 180, 430, true);
      }
      if (!alive) {
        s.wave++;
        spawnEnemiesForChamber(s);
      }
      return;
    }
  } else if (k === 'boss') {
    if (s.enemies.some((e) => e.isBoss && e.alive)) return;
  } else if (alive) return;
  else if (k === 'vault' && s.wave === 1) {
    const seal = s.secrets.find((a) => a.kind === 'gate');
    if (seal && !seal.found) {
      if (!s.nextWave) {
        announce(s, 'Vault unlocked', 'Excavate the pink seal to wake the keeper.');
        s.nextWave = 1;
      }
      return;
    }
    s.wave = 2;
    s.nextWave = 0;
    spawnCreature(s, 'sentinel', p.x < 640 ? 1030 : 210, 300, true);
    announce(s, 'The vault keeper', 'Something was sleeping on that gold.');
    return;
  } else if ((k === 'combat' && s.wave < combatWaves(s)) || (s.wave === 1 && k === 'elite')) {
    if (!s.nextWave) {
      s.nextWave = s.chamberElapsed + 1.4;
      announce(
        s,
        s.wave === 1 ? 'Second wave' : 'Last wave',
        s.wave === 1 ? 'Cool down before the next pack.' : 'A gilded champion approaches.'
      );
    }
    if (s.chamberElapsed >= s.nextWave) {
      s.wave++;
      spawnEnemiesForChamber(s);
      if (s.wave === 3) spawnCreature(s, s.biome.enemyPool[0], p.x < 640 ? 1070 : 200, 360, true);
      s.nextWave = 0;
    }
    return;
  }
  s.exploring = true;
  s.pursuer = 0;
  s.guardian = null;
  s.enemies = [];
  s.emberMines = [];
  s.projectiles = [];
  if (k === 'boss') {
    p.hp = Math.min(p.maxHp, p.hp + 3);
    p.shield = Math.max(1, p.shield);
  }
  if (k === 'elite' || k === 'treasure') s.runJade += 35;
  if (hasRelic(s, 'nectar-dew')) p.hp = Math.min(p.maxHp, p.hp + 1);
  s.runScore += k === 'boss' ? 900 : 250;
  logCamp(s, 'chamber');
  procBuild(s, 'clear', hooks);
  announce(
    s,
    k === 'boss' ? s.biome.bossName + ' falls' : 'Chamber clear',
    k === 'boss' ? s.biome.bossDefeatLine : 'The rest of this seam is yours.'
  );
  addEvent(s, { type: 'chamber_clear', x: p.x, y: p.y, intensity: 1.2 });
  say(s, 'clear');
}

export function stepGame(state: GoldveinState, input: InputState, rawDt = FIXED_DT): void {
  state.events = [];
  state.carvedThisTick = [];
  if (state.paused || state.phase !== 'playing') return;

  const dtBase = Math.min(0.05, Math.max(0.001, rawDt));
  state.bannerTimer = Math.max(0, state.bannerTimer - dtBase);
  state.enzoLineTimer = Math.max(0, state.enzoLineTimer - dtBase);
  state.cameraShake = Math.max(0, state.cameraShake - dtBase * 2.4);

  if (input.depart && state.exploring) {
    depart(state);
    return;
  }
  if (input.slam) state.player.lungeBuffer = 0.16;
  if (state.hitStop > 0) {
    if (input.skill) activateSkill(state);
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

  drive(state, input, dt);
  if (state.phase !== 'playing') return;
  flow(state);
  tickBuild(state, dt, hooks);
  discover(state, dt);
  if (state.phase !== 'playing') return;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    updateEnemy(state, e, dt);
    if (state.phase !== 'playing') return;
    if (!e.alive) continue;
    const dx = e.x - p.x,
      dy = e.y - p.y,
      dist = Math.hypot(dx, dy);
    if (dist > p.radius + e.radius) continue;
    const front = dx * Math.cos(p.angle) + dy * Math.sin(p.angle) > -0.15 * dist;
    const danger =
      e.aiState === 'attack' &&
      e.stunTimer <= 0 &&
      (!e.isBoss || (!!state.guardian?.route.length && !state.guardian.vulnerable));
    if (p.slamming) {
      triggerMeteorSlamImpact(state);
      continue;
    }
    if (danger && p.parryTimer > 0) {
      counter(state);
      if (!e.isBoss) e.stunTimer = 1.25;
      damageEnemy(state, e, 74, true, 'reflect');
      e.hitCooldown = 0.32;
      continue;
    }
    const surge = p.breachSurgeTimer > 0 || p.lungeTimer > 0;
    const moving = Math.hypot(p.vx, p.vy);
    if (danger && !surge) {
      hurtPlayer(state, 1, e.name);
      continue;
    }
    if ((surge || (front && moving > 160)) && e.hitCooldown <= 0) {
      const damage =
        computeBaseDamage(state) * (p.lungeTimer > 0 ? 2.1 : p.boosting ? 1.24 : 1) * (p.overheated ? 0.65 : 1);
      e.hitCooldown = 0.36;
      damageEnemy(state, e, damage, true, 'drill');
      if (hasRelic(state, 'jade-splinter')) spawnHomingProjectiles(state, e.x, e.y, 3, 'jade', 5, '#79ffd3');
      if (!surge) {
        p.vx = (-dx * 290) / (dist || 1);
        p.vy = (-dy * 290) / (dist || 1);
        p.bounce = 0.075;
        if (!e.isBoss) {
          e.vx -= p.vx * 0.7;
          e.vy -= p.vy * 0.7;
        }
      }
    } else if (
      !surge &&
      !e.isBoss &&
      !front &&
      e.hitCooldown <= 0 &&
      e.aiState === 'patrol' &&
      e.stunTimer <= 0 &&
      !state.guardian?.vulnerable
    )
      hurtPlayer(state, 1, e.name);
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
        if (!e.alive || pr.hits?.includes(e.id)) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
          damageEnemy(
            state,
            e,
            pr.damage,
            pr.kind === 'echo' || pr.kind === 'reflected',
            pr.kind === 'lava'
              ? 'lava'
              : pr.kind === 'jade'
                ? 'jade'
                : pr.kind === 'reflected'
                  ? 'reflect'
                  : 'pollen'
          );
          // JADE THUNDERHEAD Duo Evolution: Jade needles chain lightning!
          if (pr.kind === 'jade' && hasDuo(state, 'storm-vein')) {
            triggerChainLightning(state, e.x, e.y, 18, 1, e.id);
          }
          if (pr.pierce > 0) {
            (pr.hits ??= []).push(e.id);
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
        if (p.parryTimer > 0 || (p.boosting && hasRelic(state, 'parry-spark'))) {
          if (p.parryTimer > 0) counter(state);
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
          hurtPlayer(state, pr.damage, 'Enemy fire');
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

  progress(state);
}

// Preserve the original public engine API.
export { repairAtShrine as useShrineHeal };
