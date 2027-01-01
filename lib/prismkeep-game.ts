// Pure deterministic simulation engine for PRISMKEEP (Game 165).
// Zero DOM dependencies — drives Clockwork Time-Still slow-mo aiming, multi-bounce Prism-Slice
// ricochets off Brass Mirror Pillars, domino knockback collisions, Enzo's Astrolabe Mirror Web (E),
// 24 Stained-Glass Shards, 6 Rose-Window Evolutions, 4 two-phase painted Bosses, Daily Sanctum,
// Endless Observatory, and bulletproof snapshot-iteration + recursion-guarded combat.

import {
  GLASSWORKS_UPGRADES,
  GLASS_SHARDS,
  GlassShardSpec,
  LENS_LIST,
  LensId,
  RoseEvolutionSpec,
  SANCTUMS,
  SENTINEL_CATALOG,
  SanctumNodeKind,
  SanctumSpec,
  SentinelId,
  activeRoseEvolutions,
  dailySanctumForDate,
  lensById,
  shardById,
} from './prismkeep-data.js';

export const SAVE_KEY = 'prismkeep-v1';
export const FIXED_DT = 1 / 60;
export const WORLD_W = 1280;
export const WORLD_H = 760;
export const ARENA_PAD_X = 48;
export const ARENA_TOP = 92;
export const ARENA_BOTTOM = 708;

export type RunMode = 'standard' | 'daily' | 'endless';
export type GamePhase =
  | 'title'
  | 'workshop'
  | 'route'
  | 'playing'
  | 'draft'
  | 'shop'
  | 'shrine'
  | 'gallery'
  | 'victory'
  | 'defeat';

export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  aimHold: boolean; // Hold Left-Click / Shift / Right-Click -> Time-Still slow-mo + live Ricochet Preview!
  sliceRelease: boolean; // Release Left-Click OR tap Space -> Execute Surgical Prism-Slice!
  pulseTap: boolean; // Tap E / Q -> Enzo drops a Prism Mirror & detonates Star-Beams!
  aimX?: number | null; // Optional world-space pointer aim
  aimY?: number | null;
}

export interface MirrorPillar {
  id: number;
  x: number;
  y: number;
  radius: number;
  userPlaced: boolean;
  glow: number;
  age: number;
}

export interface PreviewSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  bounced: boolean;
}

export interface BeamFx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  age: number;
  maxAge: number;
}

export interface TimeEcho {
  id: number;
  segments: PreviewSegment[];
  delay: number;
  damage: number;
  fired: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  // Time-Still & Prism-Slice tactical resources
  aiming: boolean;
  timeMeter: number; // 0..1 Clockwork Time-Still reserve
  timeSlowActive: boolean;
  timeBoostReady: boolean;
  sliceCd: number;
  sliceInvuln: number;
  pulseCd: number;
  // Vitals & Combo
  hp: number;
  maxHp: number;
  ward: number;
  maxWard: number;
  invulnTimer: number;
  hitFlash: number;
  combo: number;
  comboTimer: number;
  bankCounter: number;
  previewRay: PreviewSegment[];
}

export interface EnemyEntity {
  id: number;
  sentinel: SentinelId | 'boss';
  name: string;
  spriteIndex: number;
  isBoss: boolean;
  bossSanctumIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  armored: boolean;
  shoots: boolean;
  phase: 1 | 2;
  aiState: 'patrol' | 'telegraph' | 'attack' | 'recover';
  aiTimer: number;
  telegraphMax: number;
  targetX: number;
  targetY: number;
  stunTimer: number;
  knockbackTimer: number;
  hitFlash: number;
  score: number;
  shardDrop: number;
  alive: boolean;
}

export interface ProjectileEntity {
  id: number;
  friendly: boolean;
  kind: 'prism_ray' | 'ruby_bolt' | 'enemy_orb' | 'reflected';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  homing: boolean;
  pierce: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface GlassReliquary {
  id: number;
  x: number;
  y: number;
  radius: number;
  found: boolean;
  pulse: number;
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
  kind: SanctumNodeKind;
  title: string;
  desc: string;
  icon: string;
  rewardHint: string;
}

export interface ShopOffer {
  id: string;
  kind: 'shard' | 'heal' | 'ward';
  shardId?: string;
  name: string;
  desc: string;
  icon: string;
  price: number;
  bought: boolean;
}

export interface PrismEvent {
  type:
    | 'slice'
    | 'bank'
    | 'pulse'
    | 'domino'
    | 'hit'
    | 'crit'
    | 'ko'
    | 'boss_phase2'
    | 'boss_ko'
    | 'parry'
    | 'bell'
    | 'secret'
    | 'hurt'
    | 'rose_unlock'
    | 'chamber_clear'
    | 'victory'
    | 'defeat';
  x: number;
  y: number;
  intensity: number;
  label?: string;
}

export interface GlassworksUpgrades {
  vessel: number;
  edge: number;
  chrono: number;
  coffer: number;
}

export interface SaveData {
  version: 1;
  bankLumina: number;
  unlockedLenses: LensId[];
  selectedLens: LensId;
  upgrades: GlassworksUpgrades;
  discoveredShards: string[];
  defeatedBosses: number[];
  secretsFoundTotal: number;
  bestScore: number;
  bestEndlessSanctum: number;
  dailyBestScores: Record<string, number>;
  runsCompleted: number;
  muted: boolean;
}

export interface PrismkeepState {
  seed: number;
  rngState: number;
  mode: RunMode;
  phase: GamePhase;
  paused: boolean;
  dailyDateKey: string | null;
  lens: LensId;
  sanctumIndex: number; // 0..3
  endlessLoop: number;
  chamberInSanctum: number; // 1..4 (4 = Archon Boss!)
  chamberKind: SanctumNodeKind;
  sanctum: SanctumSpec;
  sceneVersion: number;
  // Entities
  player: PlayerState;
  mirrors: MirrorPillar[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  beams: BeamFx[];
  echoes: TimeEcho[];
  secrets: GlassReliquary[];
  shockRings: ShockRingFx[];
  popups: FloatingPopup[];
  // Run Progression
  runLumina: number;
  runScore: number;
  shards: string[];
  activeRoses: RoseEvolutionSpec[];
  draftChoices: GlassShardSpec[];
  routeChoices: RouteChoice[];
  shopOffers: ShopOffer[];
  shrineDone: boolean;
  // Feedback & Stats
  elapsed: number;
  chamberElapsed: number;
  hitStop: number;
  cameraShake: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTimer: number;
  enzoLine: string;
  enzoLineTimer: number;
  nextId: number;
  enemiesDefeatedRun: number;
  secretsFoundRun: number;
  bestComboRun: number;
  slicesRun: number;
  mirrorBanksRun: number;
  dominoSlamsRun: number;
  save: SaveData;
  events: PrismEvent[];
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    bankLumina: 0,
    unlockedLenses: ['sunfacet'],
    selectedLens: 'sunfacet',
    upgrades: { vessel: 0, edge: 0, chrono: 0, coffer: 0 },
    discoveredShards: ['prismatic-split'],
    defeatedBosses: [],
    secretsFoundTotal: 0,
    bestScore: 0,
    bestEndlessSanctum: 0,
    dailyBestScores: {},
    runsCompleted: 0,
    muted: false,
  };
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const validLenses = new Set(LENS_LIST.map((l) => l.id));
  const validShards = new Set(GLASS_SHARDS.map((s) => s.id));

  const unlockedLenses: LensId[] = ['sunfacet'];
  if (Array.isArray(o.unlockedLenses)) {
    for (const l of o.unlockedLenses) {
      if (typeof l === 'string' && validLenses.has(l as LensId) && !unlockedLenses.includes(l as LensId)) {
        unlockedLenses.push(l as LensId);
      }
    }
  }
  const selectedLens =
    typeof o.selectedLens === 'string' && unlockedLenses.includes(o.selectedLens as LensId)
      ? (o.selectedLens as LensId)
      : 'sunfacet';

  const rawUp = o.upgrades && typeof o.upgrades === 'object' ? (o.upgrades as Record<string, unknown>) : {};
  const clampUp = (k: keyof GlassworksUpgrades, max: number) =>
    typeof rawUp[k] === 'number' && Number.isFinite(rawUp[k]) ? Math.max(0, Math.min(max, Math.floor(rawUp[k] as number))) : 0;

  const discoveredShards: string[] = ['prismatic-split'];
  if (Array.isArray(o.discoveredShards)) {
    for (const id of o.discoveredShards) {
      if (typeof id === 'string' && validShards.has(id) && !discoveredShards.includes(id)) discoveredShards.push(id);
    }
  }
  const defeatedBosses: number[] = [];
  if (Array.isArray(o.defeatedBosses)) {
    for (const b of o.defeatedBosses) {
      if (typeof b === 'number' && Number.isInteger(b) && b >= 0 && b < SANCTUMS.length && !defeatedBosses.includes(b)) {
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
    bankLumina: num(o.bankLumina),
    unlockedLenses,
    selectedLens,
    upgrades: {
      vessel: clampUp('vessel', 4),
      edge: clampUp('edge', 4),
      chrono: clampUp('chrono', 4),
      coffer: clampUp('coffer', 3),
    },
    discoveredShards,
    defeatedBosses,
    secretsFoundTotal: num(o.secretsFoundTotal),
    bestScore: num(o.bestScore),
    bestEndlessSanctum: num(o.bestEndlessSanctum),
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

export function nextRand(state: PrismkeepState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function hasShard(state: PrismkeepState, id: string): boolean {
  return state.shards.includes(id);
}

export function hasRose(state: PrismkeepState, id: string): boolean {
  return state.activeRoses.some((r) => r.id === id);
}

function addEvent(state: PrismkeepState, ev: PrismEvent) {
  state.events.push(ev);
}

function addPopup(state: PrismkeepState, x: number, y: number, text: string, color: string, scale = 1) {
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
    maxAge: 0.92,
  });
}

function addShockRing(state: PrismkeepState, x: number, y: number, maxRadius: number, color: string) {
  if (state.shockRings.length >= 18) state.shockRings.shift();
  state.shockRings.push({
    x,
    y,
    radius: 14,
    maxRadius,
    age: 0,
    maxAge: 0.36,
    color,
  });
}

function addBeam(state: PrismkeepState, x1: number, y1: number, x2: number, y2: number, color: string, width = 10, maxAge = 0.32) {
  if (state.beams.length >= 48) state.beams.shift();
  state.beams.push({ x1, y1, x2, y2, color, width, age: 0, maxAge });
}

function distPointToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const l2 = vx * vx + vy * vy;
  if (l2 < 1e-4) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / l2));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

// Compute live geometric Prism-Slice ray with Mirror Pillar bank-shots!
export function computeRicochetRay(
  state: PrismkeepState,
  startX: number,
  startY: number,
  dirX: number,
  dirY: number
): { segments: PreviewSegment[]; endX: number; endY: number; bankCount: number; hitMirrors: MirrorPillar[] } {
  const lens = lensById(state.lens);
  const maxBounces = lens.maxBounces + (hasShard(state, 'mirror-cascade') ? 1 : 0);
  const segLen = 350 * (hasShard(state, 'eternal-dial') ? 1.25 : 1.0);
  let len = Math.hypot(dirX, dirY);
  let dx = len > 0.05 ? dirX / len : Math.cos(state.player.angle);
  let dy = len > 0.05 ? dirY / len : Math.sin(state.player.angle);

  let cx = startX;
  let cy = startY;
  const segments: PreviewSegment[] = [];
  const hitMirrors: MirrorPillar[] = [];
  const usedMirrorIds = new Set<number>();
  let bankCount = 0;

  for (let bounce = 0; bounce <= maxBounces; bounce++) {
    let bestT = segLen;
    let hitMirror: MirrorPillar | null = null;
    let wallNormalX = 0;
    let wallNormalY = 0;

    // Check arena walls
    if (dx < -1e-4) {
      const t = (ARENA_PAD_X + 18 - cx) / dx;
      if (t > 8 && t < bestT) {
        bestT = t;
        wallNormalX = 1;
        wallNormalY = 0;
      }
    } else if (dx > 1e-4) {
      const t = (WORLD_W - ARENA_PAD_X - 18 - cx) / dx;
      if (t > 8 && t < bestT) {
        bestT = t;
        wallNormalX = -1;
        wallNormalY = 0;
      }
    }
    if (dy < -1e-4) {
      const t = (ARENA_TOP + 18 - cy) / dy;
      if (t > 8 && t < bestT) {
        bestT = t;
        wallNormalX = 0;
        wallNormalY = 1;
      }
    } else if (dy > 1e-4) {
      const t = (ARENA_BOTTOM - 18 - cy) / dy;
      if (t > 8 && t < bestT) {
        bestT = t;
        wallNormalX = 0;
        wallNormalY = -1;
      }
    }

    // Check Mirror Pillars along ray!
    for (const m of state.mirrors) {
      if (usedMirrorIds.has(m.id)) continue;
      const ocx = cx - m.x;
      const ocy = cy - m.y;
      const b = ocx * dx + ocy * dy;
      const hitR = m.radius + 18;
      const c = ocx * ocx + ocy * ocy - hitR * hitR;
      const disc = b * b - c;
      if (disc >= 0) {
        const t = -b - Math.sqrt(disc);
        if (t > 12 && t < bestT) {
          bestT = t;
          hitMirror = m;
          wallNormalX = 0;
          wallNormalY = 0;
        }
      }
    }

    const ex = Math.max(ARENA_PAD_X + 18, Math.min(WORLD_W - ARENA_PAD_X - 18, cx + dx * bestT));
    const ey = Math.max(ARENA_TOP + 18, Math.min(ARENA_BOTTOM - 18, cy + dy * bestT));
    segments.push({ x1: cx, y1: cy, x2: ex, y2: ey, bounced: bounce > 0 });
    cx = ex;
    cy = ey;

    if (hitMirror && bounce < maxBounces) {
      usedMirrorIds.add(hitMirror.id);
      hitMirrors.push(hitMirror);
      bankCount++;
      // Smart refraction: aim cleanly toward the nearest alive enemy from the mirror (feels AMAZING & tactical!),
      // or reflect geometrically if no enemies remain!
      let target: EnemyEntity | null = null;
      let bestD = 780;
      for (const e of state.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d < bestD && d > 20) {
          bestD = d;
          target = e;
        }
      }
      if (target) {
        const td = Math.hypot(target.x - cx, target.y - cy) || 1;
        dx = (target.x - cx) / td;
        dy = (target.y - cy) / td;
      } else {
        const nx = (cx - hitMirror.x) / (Math.hypot(cx - hitMirror.x, cy - hitMirror.y) || 1);
        const ny = (cy - hitMirror.y) / (Math.hypot(cx - hitMirror.x, cy - hitMirror.y) || 1);
        const dot = dx * nx + dy * ny;
        dx = dx - 2 * dot * nx;
        dy = dy - 2 * dot * ny;
      }
    } else if ((wallNormalX !== 0 || wallNormalY !== 0) && bounce < 1 && maxBounces >= 2) {
      // One crisp wall bounce allowed when slicing into a cathedral wall!
      const dot = dx * wallNormalX + dy * wallNormalY;
      dx = dx - 2 * dot * wallNormalX;
      dy = dy - 2 * dot * wallNormalY;
      len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
    } else {
      break;
    }
  }

  return { segments, endX: cx, endY: cy, bankCount, hitMirrors };
}

function grantShard(state: PrismkeepState, shardId: string): void {
  if (!shardById(shardId)) return;
  const before = new Set(state.activeRoses.map((r) => r.id));
  if (!state.shards.includes(shardId)) state.shards.push(shardId);
  if (!state.save.discoveredShards.includes(shardId)) state.save.discoveredShards.push(shardId);
  if (shardId === 'heart-rose') {
    state.player.maxHp += 2;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
  }
  state.activeRoses = activeRoseEvolutions(state.shards);
  for (const r of state.activeRoses) {
    if (!before.has(r.id)) {
      state.bannerText = `ROSE-WINDOW AWAKENED: ${r.name} ${r.emblem}`;
      state.bannerSubtext = r.desc;
      state.bannerTimer = 3.1;
      addEvent(state, { type: 'rose_unlock', x: state.player.x, y: state.player.y, intensity: 1.5, label: r.name });
    }
  }
}

function spawnMirrorPillars(state: PrismkeepState): void {
  state.mirrors = [];
  const coords = [
    { x: 340, y: 230 },
    { x: 640, y: 200 },
    { x: 940, y: 230 },
    { x: 380, y: 545 },
    { x: 900, y: 545 },
  ];
  for (const pt of coords) {
    state.mirrors.push({
      id: state.nextId++,
      x: pt.x + (nextRand(state) - 0.5) * 40,
      y: pt.y + (nextRand(state) - 0.5) * 32,
      radius: 26,
      userPlaced: false,
      glow: 0,
      age: 0,
    });
  }
}

function spawnSentinelsForChamber(state: PrismkeepState): void {
  state.enemies = [];
  const sanctum = state.sanctum;
  const scale = 1 + state.sanctumIndex * 0.16 + state.endlessLoop * 0.34;

  if (state.chamberKind === 'boss') {
    const hp = Math.round(sanctum.bossHp * (1 + state.endlessLoop * 0.42));
    state.enemies.push({
      id: state.nextId++,
      sentinel: 'boss',
      name: sanctum.bossName,
      spriteIndex: sanctum.bossSpriteIndex,
      isBoss: true,
      bossSanctumIndex: sanctum.index,
      x: WORLD_W * 0.74,
      y: WORLD_H * 0.5,
      vx: -30,
      vy: 0,
      radius: sanctum.bossRadius,
      hp,
      maxHp: hp,
      armored: sanctum.index === 1 || sanctum.index === 3,
      shoots: true,
      phase: 1,
      aiState: 'patrol',
      aiTimer: 1.2,
      telegraphMax: 0.9,
      targetX: state.player.x,
      targetY: state.player.y,
      stunTimer: 0,
      knockbackTimer: 0,
      hitFlash: 0,
      score: 1450 + sanctum.index * 500,
      shardDrop: 65 + sanctum.index * 25,
      alive: true,
    });
    return;
  }

  const count = (state.chamberKind === 'vault' ? 6 : 4) + Math.min(4, state.chamberInSanctum + state.sanctumIndex);
  for (let i = 0; i < count; i++) {
    const sid = sanctum.sentinelPool[Math.floor(nextRand(state) * sanctum.sentinelPool.length)];
    const spec = SENTINEL_CATALOG[sid];
    const ex = 440 + nextRand(state) * (WORLD_W - 540);
    const ey = ARENA_TOP + 65 + nextRand(state) * (ARENA_BOTTOM - ARENA_TOP - 130);
    const hp = Math.round(spec.hp * scale);
    state.enemies.push({
      id: state.nextId++,
      sentinel: sid,
      name: spec.name,
      spriteIndex: spec.spriteIndex,
      isBoss: false,
      bossSanctumIndex: -1,
      x: ex,
      y: ey,
      vx: (nextRand(state) - 0.5) * spec.speed,
      vy: (nextRand(state) - 0.5) * spec.speed,
      radius: spec.radius,
      hp,
      maxHp: hp,
      armored: spec.armored,
      shoots: spec.shoots,
      phase: 1,
      aiState: 'patrol',
      aiTimer: 1.1 + nextRand(state) * 1.4,
      telegraphMax: 0.78,
      targetX: state.player.x,
      targetY: state.player.y,
      stunTimer: 0,
      knockbackTimer: 0,
      hitFlash: 0,
      score: spec.score,
      shardDrop: spec.shardDrop,
      alive: true,
    });
  }
}

function spawnReliquaries(state: PrismkeepState): void {
  state.secrets = [];
  const count = state.chamberKind === 'vault' ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const sx = i === 0 ? 180 + nextRand(state) * 220 : 920 + nextRand(state) * 220;
    const sy = ARENA_TOP + 70 + nextRand(state) * (ARENA_BOTTOM - ARENA_TOP - 140);
    state.secrets.push({
      id: state.nextId++,
      x: sx,
      y: sy,
      radius: 26,
      found: false,
      pulse: nextRand(state) * Math.PI * 2,
    });
  }
}

function rollShardDraft(state: PrismkeepState, count = 3): GlassShardSpec[] {
  const unowned = GLASS_SHARDS.filter((s) => !state.shards.includes(s.id));
  const pool = unowned.length >= count ? unowned.slice() : GLASS_SHARDS.slice();
  const out: GlassShardSpec[] = [];
  while (out.length < count && pool.length > 0) {
    out.push(pool.splice(Math.floor(nextRand(state) * pool.length), 1)[0]);
  }
  return out;
}

function rollRouteChoices(state: PrismkeepState): RouteChoice[] {
  const nextChamber = state.chamberInSanctum + 1;
  if (nextChamber >= 4) {
    return [
      {
        kind: 'boss',
        title: `Sanctum Archon: ${state.sanctum.bossName}`,
        desc: state.sanctum.bossIntroLine,
        icon: '👑',
        rewardHint: 'Mythic Glass Shard + Next Sanctum',
      },
    ];
  }
  const pool: RouteChoice[] = [
    {
      kind: 'combat',
      title: 'Refraction Cloister',
      desc: 'Brass Mirror Pillars, sentinel formations & a hidden Golden Rose Reliquary.',
      icon: '💠',
      rewardHint: 'Glass Shard Draft + Lumina',
    },
    {
      kind: 'shop',
      title: 'Enzo’s Glazier Cart',
      desc: 'Spend Lumina Shards on curated Stained-Glass Shards, vessel repairs & Wards.',
      icon: '🛒',
      rewardHint: '3 Shards + Repairs',
    },
    {
      kind: 'shrine',
      title: 'Rose-Window Altar',
      desc: 'Claim a free Stained-Glass blessing or restore full HP + Ward before the Archon.',
      icon: '⛪',
      rewardHint: 'Free Blessing',
    },
    {
      kind: 'vault',
      title: 'Prismatic Treasury Vault',
      desc: 'Dense sentinel patrol guarding TWO hidden Rose Reliquaries and extra Lumina!',
      icon: '✨',
      rewardHint: '2 Reliquaries + Rich Loot',
    },
  ];
  const a = pool.splice(Math.floor(nextRand(state) * pool.length), 1)[0];
  const b = pool.splice(Math.floor(nextRand(state) * pool.length), 1)[0];
  return [a, b];
}

function openShopForChamber(state: PrismkeepState): void {
  const picks = rollShardDraft(state, 3);
  state.shopOffers = [
    ...picks.map((s) => ({
      id: `shop-${s.id}`,
      kind: 'shard' as const,
      shardId: s.id,
      name: s.name,
      desc: s.shortDesc,
      icon: s.icon,
      price: s.price,
      bought: false,
    })),
    {
      id: 'shop-heal',
      kind: 'heal',
      name: 'Sun-Annealed Elixir',
      desc: 'Restore +3 HP immediately.',
      icon: '❤️',
      price: 28,
      bought: false,
    },
    {
      id: 'shop-ward',
      kind: 'ward',
      name: 'Leaded Gold Ward',
      desc: 'Add +2 protective Gilded Ward pips.',
      icon: '🛡️',
      price: 26,
      bought: false,
    },
  ];
  state.phase = 'shop';
  state.enzoLine = 'Fresh stained-glass facets! Check which ones awaken a Rose-Window Evolution!';
  state.enzoLineTimer = 4.0;
}

function beginChamber(state: PrismkeepState, kind: SanctumNodeKind): void {
  state.sanctum = SANCTUMS[state.sanctumIndex % SANCTUMS.length];
  state.chamberKind = kind;
  state.chamberElapsed = 0;
  state.projectiles = [];
  state.beams = [];
  state.echoes = [];
  state.shockRings = [];
  state.popups = [];
  state.sceneVersion += 1;

  if (kind === 'shop') {
    openShopForChamber(state);
    return;
  }
  if (kind === 'shrine') {
    state.shrineDone = false;
    state.draftChoices = rollShardDraft(state, 3);
    state.phase = 'shrine';
    state.enzoLine = 'A luminous Rose-Window Altar! Claim a Glass Shard or mend our vessel!';
    state.enzoLineTimer = 4.0;
    return;
  }

  spawnMirrorPillars(state);
  const p = state.player;
  p.x = 190;
  p.y = WORLD_H * 0.5;
  p.vx = 0;
  p.vy = 0;
  p.angle = 0;
  p.aiming = false;
  p.timeMeter = 1.0;
  p.timeSlowActive = false;
  p.timeBoostReady = false;
  p.sliceCd = 0;
  p.sliceInvuln = 0;
  p.pulseCd = 0;
  p.invulnTimer = 0.85;
  p.previewRay = [];

  spawnSentinelsForChamber(state);
  spawnReliquaries(state);
  state.phase = 'playing';
  state.bannerText =
    kind === 'boss'
      ? `ARCHON: ${state.sanctum.bossName}`
      : `${state.sanctum.name} · Chamber ${state.chamberInSanctum}`;
  state.bannerSubtext =
    kind === 'boss'
      ? `${state.sanctum.bossEmblem} ${state.sanctum.bossTitle}`
      : kind === 'vault'
        ? 'Prismatic Treasury Vault · 2 Hidden Reliquaries!'
        : state.sanctum.subtitle;
  state.bannerTimer = 2.3;
  state.enzoLine =
    kind === 'boss'
      ? state.sanctum.bossIntroLine
      : 'Hold Left-Click/Shift to aim in Time-Still slow-mo, release (or Space) to Prism-Slice off Mirrors, E for Astrolabe Web!';
  state.enzoLineTimer = 4.4;
}

export function createGameState(seed = 165165, initialSave?: SaveData): PrismkeepState {
  const save = initialSave ? sanitizeSave(initialSave) : defaultSave();
  const lens = lensById(save.selectedLens);
  const maxHp = lens.maxHp + save.upgrades.vessel;
  const startShards = [lens.startShard];
  const state: PrismkeepState = {
    seed,
    rngState: seed >>> 0,
    mode: 'standard',
    phase: 'title',
    paused: false,
    dailyDateKey: null,
    lens: lens.id,
    sanctumIndex: 0,
    endlessLoop: 0,
    chamberInSanctum: 1,
    chamberKind: 'combat',
    sanctum: SANCTUMS[0],
    sceneVersion: 0,
    player: {
      x: 240,
      y: WORLD_H * 0.5,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 22,
      aiming: false,
      timeMeter: 1,
      timeSlowActive: false,
      timeBoostReady: false,
      sliceCd: 0,
      sliceInvuln: 0,
      pulseCd: 0,
      hp: maxHp,
      maxHp,
      ward: 1,
      maxWard: 3,
      invulnTimer: 0,
      hitFlash: 0,
      combo: 0,
      comboTimer: 0,
      bankCounter: 0,
      previewRay: [],
    },
    mirrors: [],
    enemies: [],
    projectiles: [],
    beams: [],
    echoes: [],
    secrets: [],
    shockRings: [],
    popups: [],
    runLumina: save.upgrades.coffer * 35,
    runScore: 0,
    shards: startShards,
    activeRoses: activeRoseEvolutions(startShards),
    draftChoices: [],
    routeChoices: [],
    shopOffers: [],
    shrineDone: false,
    elapsed: 0,
    chamberElapsed: 0,
    hitStop: 0,
    cameraShake: 0,
    bannerText: '',
    bannerSubtext: '',
    bannerTimer: 0,
    enzoLine: 'The astrolabe is aligned, Dora. Ready to fracture time?',
    enzoLineTimer: 4,
    nextId: 1,
    enemiesDefeatedRun: 0,
    secretsFoundRun: 0,
    bestComboRun: 0,
    slicesRun: 0,
    mirrorBanksRun: 0,
    dominoSlamsRun: 0,
    save,
    events: [],
  };
  spawnMirrorPillars(state);
  return state;
}

export function startNewRun(
  state: PrismkeepState,
  options?: { mode?: RunMode; seed?: number; dateKey?: string; lens?: LensId }
): void {
  const mode = options?.mode ?? 'standard';
  state.mode = mode;
  state.paused = false;
  state.events = [];
  state.dailyDateKey = null;

  let chosenLens = options?.lens ?? state.save.selectedLens;
  let bonusShard: string | null = null;

  if (mode === 'daily') {
    const dk = options?.dateKey ?? '2027-01-02';
    const d = dailySanctumForDate(dk);
    state.dailyDateKey = dk;
    state.seed = options?.seed ?? d.seed;
    chosenLens = d.lens;
    bonusShard = d.bonusShardId;
  } else {
    state.seed = options?.seed ?? ((state.seed + 7919) >>> 0);
  }
  state.rngState = state.seed >>> 0;
  state.lens = chosenLens;
  const ln = lensById(chosenLens);

  state.sanctumIndex = 0;
  state.endlessLoop = 0;
  state.chamberInSanctum = 1;
  state.sanctum = SANCTUMS[0];
  state.runLumina = state.save.upgrades.coffer * 35;
  state.runScore = 0;
  state.shards = [];
  state.activeRoses = [];
  state.elapsed = 0;
  state.enemiesDefeatedRun = 0;
  state.secretsFoundRun = 0;
  state.bestComboRun = 0;
  state.slicesRun = 0;
  state.mirrorBanksRun = 0;
  state.dominoSlamsRun = 0;

  const maxHp = ln.maxHp + state.save.upgrades.vessel;
  state.player.maxHp = maxHp;
  state.player.hp = maxHp;
  state.player.ward = 1;
  state.player.maxWard = 3;
  state.player.combo = 0;
  state.player.comboTimer = 0;
  state.player.bankCounter = 0;

  grantShard(state, ln.startShard);
  if (bonusShard) grantShard(state, bonusShard);

  beginChamber(state, 'combat');
}

export function selectDraftShard(state: PrismkeepState, shardId: string): void {
  if (state.phase !== 'draft' && state.phase !== 'shrine') return;
  grantShard(state, shardId);
  state.draftChoices = [];
  advanceAfterChamber(state);
}

export function useShrineRestore(state: PrismkeepState): void {
  if (state.phase !== 'shrine') return;
  state.player.hp = state.player.maxHp;
  state.player.ward = Math.min(state.player.maxWard, state.player.ward + 1);
  state.shrineDone = true;
  advanceAfterChamber(state);
}

export function buyShopOffer(state: PrismkeepState, offerId: string): boolean {
  if (state.phase !== 'shop') return false;
  const offer = state.shopOffers.find((o) => o.id === offerId);
  if (!offer || offer.bought || state.runLumina < offer.price) return false;
  state.runLumina -= offer.price;
  offer.bought = true;
  if (offer.kind === 'shard' && offer.shardId) {
    grantShard(state, offer.shardId);
  } else if (offer.kind === 'heal') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 3);
  } else if (offer.kind === 'ward') {
    state.player.ward = Math.min(state.player.maxWard, state.player.ward + 2);
  }
  return true;
}

export function leaveShop(state: PrismkeepState): void {
  if (state.phase !== 'shop') return;
  advanceAfterChamber(state);
}

export function pickRoute(state: PrismkeepState, index: number): void {
  if (state.phase !== 'route') return;
  const choice = state.routeChoices[index] ?? state.routeChoices[0];
  if (!choice) return;
  state.chamberInSanctum += 1;
  beginChamber(state, choice.kind);
}

export function continueEndlessFromVictory(state: PrismkeepState): void {
  if (state.phase !== 'victory') return;
  state.mode = 'endless';
  state.endlessLoop += 1;
  state.sanctumIndex = 0;
  state.chamberInSanctum = 1;
  state.sanctum = SANCTUMS[0];
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
  beginChamber(state, 'combat');
}

export function buyLensOrEquip(state: PrismkeepState, id: LensId): { ok: boolean; reason?: string } {
  const ln = lensById(id);
  if (state.save.unlockedLenses.includes(id)) {
    state.save.selectedLens = id;
    state.lens = id;
    return { ok: true };
  }
  if (state.save.bankLumina < ln.cost) return { ok: false, reason: `Need ${ln.cost} Lumina` };
  state.save.bankLumina -= ln.cost;
  state.save.unlockedLenses.push(id);
  state.save.selectedLens = id;
  state.lens = id;
  return { ok: true };
}

export function buyGlassworksUpgrade(state: PrismkeepState, id: keyof GlassworksUpgrades): { ok: boolean; reason?: string } {
  const spec = GLASSWORKS_UPGRADES.find((u) => u.id === id);
  if (!spec) return { ok: false, reason: 'Unknown upgrade' };
  const rank = state.save.upgrades[id];
  if (rank >= spec.maxRank) return { ok: false, reason: 'Max rank reached' };
  const cost = spec.baseCost + rank * spec.stepCost;
  if (state.save.bankLumina < cost) return { ok: false, reason: `Need ${cost} Lumina` };
  state.save.bankLumina -= cost;
  state.save.upgrades[id] += 1;
  return { ok: true };
}

function advanceAfterChamber(state: PrismkeepState): void {
  if (hasShard(state, 'heart-rose')) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
  }
  if (hasShard(state, 'gilded-ward') && state.player.ward < state.player.maxWard) {
    state.player.ward += 1;
  }

  if (state.chamberKind === 'boss') {
    if (state.sanctumIndex + 1 < SANCTUMS.length) {
      state.sanctumIndex += 1;
      state.sanctum = SANCTUMS[state.sanctumIndex];
      state.chamberInSanctum = 1;
      beginChamber(state, 'combat');
      return;
    }
    finalizeRun(state, true);
    return;
  }

  state.routeChoices = rollRouteChoices(state);
  state.phase = 'route';
}

function finalizeRun(state: PrismkeepState, won: boolean): void {
  const depth = state.endlessLoop * 4 + state.sanctumIndex + 1;
  const banked = Math.round(state.runLumina * 0.65) + (won ? 105 : 18) + state.enemiesDefeatedRun * 3;
  state.save.bankLumina += banked;
  if (state.runScore > state.save.bestScore) state.save.bestScore = state.runScore;
  if (depth > state.save.bestEndlessSanctum) state.save.bestEndlessSanctum = depth;
  if (won) state.save.runsCompleted += 1;
  if (state.mode === 'daily' && state.dailyDateKey) {
    const prev = state.save.dailyBestScores[state.dailyDateKey] ?? 0;
    if (state.runScore > prev) state.save.dailyBestScores[state.dailyDateKey] = state.runScore;
  }
  state.phase = won ? 'victory' : 'defeat';
  addEvent(state, { type: won ? 'victory' : 'defeat', x: state.player.x, y: state.player.y, intensity: 1.5 });
}

function computeSliceDamage(state: PrismkeepState, bankCount: number): number {
  const ln = lensById(state.lens);
  const upMult = 1 + state.save.upgrades.edge * 0.1;
  const roseMult = hasShard(state, 'heart-rose') ? 1.25 : 1.0;
  const comboMult = hasShard(state, 'cathedral-chime')
    ? 1 + Math.min(0.9, state.player.combo * 0.1)
    : 1 + Math.min(0.36, state.player.combo * 0.04);
  const bankMult = 1 + bankCount * (hasShard(state, 'mirror-cascade') ? 0.28 : 0.16);
  const chronoMult = state.player.timeBoostReady && hasShard(state, 'chrono-slip') ? 1.28 : 1.0;
  return 38 * ln.sliceDamage * upMult * roseMult * comboMult * bankMult * chronoMult;
}

function spawnPrismRays(state: PrismkeepState, x: number, y: number, count: number, baseDmg: number, color = '#45e6a4'): void {
  const boosted = hasShard(state, 'veridian-crown');
  const dmg = Math.round(baseDmg * (boosted ? 1.45 : 1.0));
  for (let i = 0; i < count; i++) {
    if (state.projectiles.length >= 96) state.projectiles.shift();
    const a = (i / Math.max(1, count)) * Math.PI * 2 + nextRand(state) * 0.45;
    state.projectiles.push({
      id: state.nextId++,
      friendly: true,
      kind: 'prism_ray',
      x,
      y,
      vx: Math.cos(a) * 520,
      vy: Math.sin(a) * 520,
      radius: 9,
      damage: dmg,
      homing: true,
      pierce: boosted ? 3 : 1,
      age: 0,
      maxAge: 2.1,
      color,
    });
  }
}

function triggerCathedralBellNova(state: PrismkeepState, x: number, y: number, dmg: number, label = 'ROSE BELL NOVA!'): void {
  addShockRing(state, x, y, 255, '#ffe073');
  addPopup(state, x, y - 40, label, '#ffe880', 1.32);
  addEvent(state, { type: 'bell', x, y, intensity: 1.4 });
  // Expire nearby enemy shots safely (deferred compaction!)
  for (const pr of state.projectiles) {
    if (!pr.friendly && Math.hypot(pr.x - x, pr.y - y) <= 255) {
      pr.age = pr.maxAge + 1;
    }
  }
  for (const o of state.enemies) {
    if (o.alive && Math.hypot(o.x - x, o.y - y) <= 255 + o.radius) {
      damageEnemy(state, o, dmg, false, 'bell', 1);
    }
  }
}

function damageEnemy(
  state: PrismkeepState,
  enemy: EnemyEntity,
  rawDamage: number,
  allowCrit: boolean,
  source: 'slice' | 'domino' | 'prism' | 'beam' | 'echo' | 'bell' | 'reflect',
  depth = 0
): void {
  if (!enemy.alive || depth > 4) return;
  let dmg = rawDamage;
  let isCrit = false;

  if (enemy.armored && source === 'slice' && !hasShard(state, 'colossus-breaker')) {
    dmg *= 0.68;
  }
  if (enemy.isBoss && hasShard(state, 'colossus-breaker')) {
    dmg *= 1.38;
  }
  if (allowCrit) {
    const critChance =
      0.14 +
      (hasShard(state, 'gilded-edge') ? 0.25 : 0) +
      (hasShard(state, 'starlight-lens') ? 0.15 : 0) +
      (state.lens === 'starrefract' ? 0.12 : 0);
    if (nextRand(state) < critChance) {
      isCrit = true;
      dmg *= 1.75;
    }
  }

  const finalDmg = Math.max(5, Math.round(dmg));
  enemy.hp -= finalDmg;
  enemy.hitFlash = 0.16;

  state.player.combo += 1;
  state.player.comboTimer = 3.8;
  if (state.player.combo > state.bestComboRun) state.bestComboRun = state.player.combo;

  if (isCrit && hasShard(state, 'gilded-edge')) {
    state.runLumina += 8;
  }

  addPopup(
    state,
    enemy.x + (nextRand(state) - 0.5) * 26,
    enemy.y - enemy.radius * 0.78,
    isCrit ? `✦ ${finalDmg}!` : `${finalDmg}`,
    isCrit ? '#ffe866' : source === 'domino' ? '#ffae3d' : source === 'beam' ? '#d29eff' : source === 'prism' ? '#45e6a4' : '#fff6e4',
    isCrit ? 1.38 : 1.0
  );
  addEvent(state, { type: isCrit ? 'crit' : 'hit', x: enemy.x, y: enemy.y, intensity: isCrit ? 1.25 : 0.75 });

  // Rose-Kiln Shrapnel or CATHEDRAL SUPERNOVA on Crits!
  if (isCrit && depth === 0) {
    if (hasRose(state, 'cathedral-supernova')) {
      triggerCathedralBellNova(state, enemy.x, enemy.y, 48, 'CATHEDRAL SUPERNOVA!');
    } else if (hasShard(state, 'kiln-shrapnel')) {
      addShockRing(state, enemy.x, enemy.y, 140, '#ff5266');
      for (const o of state.enemies) {
        if (o.alive && o.id !== enemy.id && Math.hypot(o.x - enemy.x, o.y - enemy.y) <= 140 + o.radius) {
          damageEnemy(state, o, 34, false, 'bell', depth + 1);
        }
      }
    }
  }

  // The Great Rose Bell: every 4th combo hit rings a 260px golden bell nova!
  if (hasShard(state, 'great-rose-bell') && source !== 'bell' && depth === 0 && state.player.combo > 0 && state.player.combo % 4 === 0) {
    triggerCathedralBellNova(state, enemy.x, enemy.y, 58, 'GREAT ROSE BELL!');
  }

  // Boss Phase II Awakening at <= 52% HP!
  if (enemy.isBoss && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.52) {
    enemy.phase = 2;
    enemy.aiState = 'patrol';
    enemy.aiTimer = 0.6;
    state.hitStop = Math.max(state.hitStop, 0.085);
    state.cameraShake = Math.max(state.cameraShake, 0.88);
    state.bannerText = `${enemy.name.toUpperCase()} — PHASE II`;
    state.bannerSubtext = state.sanctum.bossPhase2Line;
    state.bannerTimer = 2.5;
    addShockRing(state, enemy.x, enemy.y, 265, state.sanctum.accent);
    addEvent(state, { type: 'boss_phase2', x: enemy.x, y: enemy.y, intensity: 1.45 });
  }

  // Enemy / Archon KO!
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    state.enemiesDefeatedRun += 1;
    // Instant tactical Prism-Slice cooldown reset on KO!
    state.player.sliceCd = 0;
    state.player.timeMeter = Math.min(1, state.player.timeMeter + 0.25);

    const luminaMult = 1 + state.save.upgrades.chrono * 0.15;
    state.runLumina += Math.round(enemy.shardDrop * luminaMult);
    state.runScore += enemy.score + state.player.combo * 18;
    state.hitStop = Math.max(state.hitStop, enemy.isBoss ? 0.12 : 0.045);
    state.cameraShake = Math.max(state.cameraShake, enemy.isBoss ? 1.0 : 0.45);
    addShockRing(state, enemy.x, enemy.y, enemy.isBoss ? 245 : 95, '#ffe073');
    addEvent(state, { type: enemy.isBoss ? 'boss_ko' : 'ko', x: enemy.x, y: enemy.y, intensity: enemy.isBoss ? 1.6 : 1.0 });

    if (enemy.isBoss && !state.save.defeatedBosses.includes(enemy.bossSanctumIndex)) {
      state.save.defeatedBosses.push(enemy.bossSanctumIndex);
    }

    if (hasShard(state, 'refract-bloom')) {
      spawnPrismRays(state, enemy.x, enemy.y, 4, 22, '#45e6a4');
    }
  }
}

function hurtPlayer(state: PrismkeepState, amount = 1): void {
  const p = state.player;
  if (p.invulnTimer > 0 || p.sliceInvuln > 0) return;
  p.invulnTimer = 1.05;
  p.hitFlash = 0.25;
  p.combo = 0;
  p.comboTimer = 0;
  state.hitStop = Math.max(state.hitStop, 0.06);
  state.cameraShake = Math.max(state.cameraShake, 0.72);

  if (p.ward > 0) {
    p.ward -= 1;
    addPopup(state, p.x, p.y - 32, 'GILDED WARD!', '#ffe073', 1.2);
    addShockRing(state, p.x, p.y, 115, '#ffe073');
  } else {
    p.hp = Math.max(0, p.hp - amount);
    addPopup(state, p.x, p.y - 32, `-${amount} HP`, '#ff5266', 1.22);
  }
  addEvent(state, { type: 'hurt', x: p.x, y: p.y, intensity: 1.0 });

  if (p.hp <= 0) {
    finalizeRun(state, false);
  }
}

function triggerStainedAegisCheck(state: PrismkeepState, x: number, y: number): void {
  state.player.bankCounter += 1;
  if (hasRose(state, 'stained-aegis') && state.player.bankCounter % 3 === 0) {
    if (state.player.ward < state.player.maxWard) state.player.ward += 1;
    addShockRing(state, x, y, 165, '#ffe073');
    addPopup(state, x, y - 36, 'STAINED AEGIS +1 WARD', '#ffe073', 1.15);
    for (const e of state.enemies) {
      if (e.alive && Math.hypot(e.x - x, e.y - y) <= 165 + e.radius) {
        damageEnemy(state, e, 28, false, 'bell', 1);
      }
    }
  }
}

function applySliceSegments(
  state: PrismkeepState,
  segments: PreviewSegment[],
  dmg: number,
  source: 'slice' | 'echo',
  color: string
): boolean {
  let hitAny = false;
  const hitIds = new Set<number>();

  for (const seg of segments) {
    addBeam(state, seg.x1, seg.y1, seg.x2, seg.y2, color, source === 'echo' ? 7 : 13, source === 'echo' ? 0.28 : 0.36);
    if (hasShard(state, 'ruby-wake') && source === 'slice') {
      addBeam(state, seg.x1, seg.y1, seg.x2, seg.y2, '#ff5266', 18, 0.45);
    }

    const sdx = seg.x2 - seg.x1;
    const sdy = seg.y2 - seg.y1;
    const slen = Math.hypot(sdx, sdy) || 1;
    const snx = sdx / slen;
    const sny = sdy / slen;

    // Slice enemies along each ricochet segment + apply Domino Knockback!
    for (const e of state.enemies) {
      if (!e.alive || hitIds.has(e.id)) continue;
      if (distPointToSegment(e.x, e.y, seg.x1, seg.y1, seg.x2, seg.y2) <= e.radius + 28) {
        hitIds.add(e.id);
        hitAny = true;
        damageEnemy(state, e, dmg + (hasShard(state, 'ruby-wake') && source === 'slice' ? 24 : 0), true, source);
        const kbForce = (hasShard(state, 'lead-impact') ? 540 : 340) * (e.isBoss ? 0.22 : 1.0);
        e.vx = snx * kbForce;
        e.vy = sny * kbForce;
        e.knockbackTimer = e.isBoss ? 0.15 : 0.48;
      }
    }

    // Slice & Deflect enemy projectiles crossing the Prism-Slice ray!
    for (const pr of state.projectiles) {
      if (pr.friendly || pr.age >= pr.maxAge) continue;
      if (distPointToSegment(pr.x, pr.y, seg.x1, seg.y1, seg.x2, seg.y2) <= pr.radius + 24) {
        if (hasShard(state, 'flare-parry') || hasRose(state, 'astral-freeze')) {
          pr.friendly = true;
          pr.kind = 'reflected';
          pr.vx = -pr.vx * 2.2;
          pr.vy = -pr.vy * 2.2;
          pr.damage = 58;
          pr.homing = true;
          pr.color = '#ff5266';
          addPopup(state, pr.x, pr.y - 24, '♦ DEFLECT!', '#ff7084', 1.2);
          addEvent(state, { type: 'parry', x: pr.x, y: pr.y, intensity: 1.15 });
        } else {
          pr.age = pr.maxAge + 1;
          addPopup(state, pr.x, pr.y - 18, 'SHATTER', '#ffe073', 0.95);
          addEvent(state, { type: 'parry', x: pr.x, y: pr.y, intensity: 0.75 });
        }
      }
    }

    // Open any hidden Rose Reliquary crossed by the Prism-Slice!
    for (const sec of state.secrets) {
      if (sec.found) continue;
      if (distPointToSegment(sec.x, sec.y, seg.x1, seg.y1, seg.x2, seg.y2) <= sec.radius + 26) {
        collectReliquary(state, sec);
      }
    }
  }
  return hitAny;
}

function collectReliquary(state: PrismkeepState, sec: GlassReliquary): void {
  if (sec.found) return;
  sec.found = true;
  state.secretsFoundRun += 1;
  state.save.secretsFoundTotal += 1;
  const bonus = 50;
  state.runLumina += bonus;
  state.runScore += 520;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
  if (hasShard(state, 'gilded-ward') && state.player.ward < state.player.maxWard) state.player.ward += 1;
  addShockRing(state, sec.x, sec.y, 145, '#ffe073');
  addPopup(state, sec.x, sec.y - 26, `ROSE RELIQUARY! +${bonus} LUMINA`, '#ffe875', 1.25);
  state.enzoLine = 'A hidden Rose Reliquary! Pure cathedral lumina and warmth!';
  state.enzoLineTimer = 3.2;
  addEvent(state, { type: 'secret', x: sec.x, y: sec.y, intensity: 1.35 });
}

function executePrismSlice(state: PrismkeepState, dirX: number, dirY: number): void {
  const p = state.player;
  const ray = computeRicochetRay(state, p.x, p.y, dirX, dirY);
  const dmg = computeSliceDamage(state, ray.bankCount);

  state.slicesRun += 1;
  state.mirrorBanksRun += ray.bankCount;
  p.x = ray.endX;
  p.y = ray.endY;
  const lastSeg = ray.segments[ray.segments.length - 1];
  if (lastSeg) {
    p.angle = Math.atan2(lastSeg.y2 - lastSeg.y1, lastSeg.x2 - lastSeg.x1);
  }
  p.sliceInvuln = 0.28;
  p.invulnTimer = Math.max(p.invulnTimer, 0.3);
  p.sliceCd = ray.bankCount > 0 && hasShard(state, 'pendulum-haste') ? 0.08 : 0.42;
  p.timeBoostReady = false;
  state.hitStop = Math.max(state.hitStop, ray.bankCount > 0 ? 0.055 : 0.036);
  state.cameraShake = Math.max(state.cameraShake, 0.45 + ray.bankCount * 0.22);

  addEvent(state, { type: 'slice', x: p.x, y: p.y, intensity: 1.0 + ray.bankCount * 0.25 });

  // Mirror Bank-Shot Synergies!
  for (const m of ray.hitMirrors) {
    m.glow = 1.0;
    addShockRing(state, m.x, m.y, 92, '#45e6a4');
    addEvent(state, { type: 'bank', x: m.x, y: m.y, intensity: 1.1 });
    if (hasRose(state, 'solar-kaleidoscope')) {
      spawnPrismRays(state, m.x, m.y, 4, 24, '#ffd257');
    } else if (hasShard(state, 'prismatic-split')) {
      spawnPrismRays(state, m.x, m.y, 2, 20, '#45e6a4');
    }
    triggerStainedAegisCheck(state, m.x, m.y);
  }

  // ASTRAL FREEZE-FRAME: releasing from Time-Still converts nearby enemy shots into friendly homing crystals!
  if (p.timeSlowActive && hasRose(state, 'astral-freeze')) {
    for (const pr of state.projectiles) {
      if (!pr.friendly && Math.hypot(pr.x - p.x, pr.y - p.y) <= 360) {
        pr.friendly = true;
        pr.kind = 'prism_ray';
        pr.homing = true;
        pr.damage = 32;
        pr.color = '#c48aff';
      }
    }
  }

  // Eternal Sundial: releasing from Time-Still freezes non-boss foes!
  if (p.timeSlowActive && hasShard(state, 'eternal-dial')) {
    for (const e of state.enemies) {
      if (e.alive && !e.isBoss) e.stunTimer = Math.max(e.stunTimer, 0.8);
    }
  }

  const beamColor = ray.bankCount > 0 ? '#ffe073' : state.sanctum.beamColor;
  applySliceSegments(state, ray.segments, dmg, 'slice', beamColor);

  // Sun-Glass Crater at landing spot
  if (hasShard(state, 'amber-crater')) {
    addShockRing(state, p.x, p.y, 135, '#ffae3d');
    for (const e of state.enemies) {
      if (e.alive && Math.hypot(e.x - p.x, e.y - p.y) <= 135 + e.radius) {
        damageEnemy(state, e, 30, false, 'domino', 1);
      }
    }
  }

  // Time-Echo / CHRONO-MIRAGE replays the entire geometric slash 0.35s later!
  if (hasRose(state, 'chrono-mirage') || hasShard(state, 'time-echo')) {
    if (state.echoes.length >= 6) state.echoes.shift();
    state.echoes.push({
      id: state.nextId++,
      segments: ray.segments.map((s) => ({ ...s })),
      delay: 0.35,
      damage: Math.round(dmg * (hasRose(state, 'chrono-mirage') ? 0.95 : 0.65)),
      fired: false,
    });
  }

  // Grand Orrery: nearest mirror fires an orbital amethyst beam!
  if (hasShard(state, 'celestial-orrery') && state.mirrors.length > 0) {
    const nearM = state.mirrors[0];
    const target = state.enemies.find((e) => e.alive);
    if (target) {
      addBeam(state, nearM.x, nearM.y, target.x, target.y, '#c48aff', 9, 0.34);
      damageEnemy(state, target, 32, false, 'beam', 1);
    }
  }
}

function executeAstrolabePulse(state: PrismkeepState): void {
  const p = state.player;
  p.pulseCd = hasShard(state, 'astral-reach') ? 2.1 : 3.2;

  // Enzo drops a fresh living Prism Mirror (keep at most 3 user mirrors)
  const userMirrors = state.mirrors.filter((m) => m.userPlaced);
  if (userMirrors.length >= 3) {
    const oldest = userMirrors[0];
    const idx = state.mirrors.findIndex((m) => m.id === oldest.id);
    if (idx >= 0) state.mirrors.splice(idx, 1);
  }
  const placed: MirrorPillar = {
    id: state.nextId++,
    x: p.x,
    y: p.y,
    radius: 24,
    userPlaced: true,
    glow: 1.0,
    age: 0,
  };
  state.mirrors.push(placed);
  addShockRing(state, p.x, p.y, 130, '#c48aff');
  addEvent(state, { type: 'pulse', x: p.x, y: p.y, intensity: 1.25 });

  // Connect placed mirror to nearby mirrors (or ALL mirrors with ZODIAC PENTAGRAM!)
  const webAll = hasRose(state, 'zodiac-pentagram');
  const beamDmg = hasShard(state, 'astrolabe-star') ? 44 : 32;
  const beamWidth = state.lens === 'chronospire' ? 28 : 22;

  const links: [MirrorPillar, MirrorPillar][] = [];
  if (webAll) {
    for (let i = 0; i < state.mirrors.length; i++) {
      for (let j = i + 1; j < state.mirrors.length; j++) {
        if (Math.hypot(state.mirrors[i].x - state.mirrors[j].x, state.mirrors[i].y - state.mirrors[j].y) < 620) {
          links.push([state.mirrors[i], state.mirrors[j]]);
        }
      }
    }
  } else {
    const others = state.mirrors
      .filter((m) => m.id !== placed.id)
      .sort((a, b) => Math.hypot(a.x - placed.x, a.y - placed.y) - Math.hypot(b.x - placed.x, b.y - placed.y))
      .slice(0, hasShard(state, 'astral-reach') ? 4 : 2);
    for (const o of others) links.push([placed, o]);
  }

  for (const [a, b] of links) {
    a.glow = 1.0;
    b.glow = 1.0;
    addBeam(state, a.x, a.y, b.x, b.y, webAll ? '#ffe073' : '#c48aff', 10, 0.45);
    for (const e of state.enemies) {
      if (e.alive && distPointToSegment(e.x, e.y, a.x, a.y, b.x, b.y) <= e.radius + beamWidth) {
        damageEnemy(state, e, beamDmg, true, 'beam', 1);
      }
    }
    if (hasShard(state, 'starlight-lens') || webAll) {
      for (const pr of state.projectiles) {
        if (!pr.friendly && distPointToSegment(pr.x, pr.y, a.x, a.y, b.x, b.y) <= pr.radius + beamWidth) {
          pr.age = pr.maxAge + 1;
        }
      }
    }
  }
}

function updateEnemy(state: PrismkeepState, e: EnemyEntity, dt: number): void {
  if (!e.alive) return;
  e.hitFlash = Math.max(0, e.hitFlash - dt);

  // Resolve high-velocity Domino Knockback & Wall-Shatter collisions!
  if (e.knockbackTimer > 0) {
    e.knockbackTimer = Math.max(0, e.knockbackTimer - dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vx *= Math.exp(-3.6 * dt);
    e.vy *= Math.exp(-3.6 * dt);

    // Wall-Shatter Slam!
    const padX = ARENA_PAD_X + e.radius;
    const hitWall = e.x <= padX || e.x >= WORLD_W - padX || e.y <= ARENA_TOP + e.radius || e.y >= ARENA_BOTTOM - e.radius;
    if (hitWall && Math.hypot(e.vx, e.vy) > 160) {
      e.knockbackTimer = 0;
      e.vx *= -0.4;
      e.vy *= -0.4;
      e.stunTimer = Math.max(e.stunTimer, 0.65);
      state.dominoSlamsRun += 1;
      const slamDmg = hasShard(state, 'lead-impact') ? 42 : 24;
      damageEnemy(state, e, slamDmg, false, 'domino', 1);
      addShockRing(state, e.x, e.y, 105, '#ffae3d');
      addPopup(state, e.x, e.y - 30, 'WALL SHATTER!', '#ffae3d', 1.2);
      addEvent(state, { type: 'domino', x: e.x, y: e.y, intensity: 1.15 });
      if (hasShard(state, 'colossus-breaker')) {
        state.player.timeMeter = Math.min(1, state.player.timeMeter + 0.12);
      }
      if (hasRose(state, 'cathedral-supernova')) {
        triggerCathedralBellNova(state, e.x, e.y, 44, 'CATHEDRAL SUPERNOVA!');
      }
      triggerStainedAegisCheck(state, e.x, e.y);
    } else if (Math.hypot(e.vx, e.vy) > 180) {
      // Enemy-into-Enemy Domino Collision!
      for (const o of state.enemies) {
        if (!o.alive || o.id === e.id) continue;
        if (Math.hypot(o.x - e.x, o.y - e.y) <= o.radius + e.radius + 6) {
          e.knockbackTimer = 0;
          state.dominoSlamsRun += 1;
          const domDmg = hasShard(state, 'domino-chain') ? 38 : 20;
          damageEnemy(state, o, domDmg, false, 'domino', 1);
          damageEnemy(state, e, Math.round(domDmg * 0.6), false, 'domino', 1);
          if (hasShard(state, 'domino-chain')) {
            if (!o.isBoss) o.stunTimer = Math.max(o.stunTimer, 0.75);
            if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer, 0.75);
          }
          addShockRing(state, (e.x + o.x) * 0.5, (e.y + o.y) * 0.5, 95, '#ffae3d');
          addPopup(state, o.x, o.y - 30, 'DOMINO CRASH!', '#ffae3d', 1.18);
          addEvent(state, { type: 'domino', x: o.x, y: o.y, intensity: 1.1 });
          triggerStainedAegisCheck(state, o.x, o.y);
          break;
        }
      }
    }
  } else if (e.stunTimer > 0) {
    e.stunTimer = Math.max(0, e.stunTimer - dt);
    e.vx *= Math.exp(-5 * dt);
    e.vy *= Math.exp(-5 * dt);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  } else {
    const p = state.player;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    e.aiTimer -= dt;
    const spdMult = e.isBoss ? (e.phase === 2 ? 1.32 : 1.05) : 1.0;

    if (e.aiState === 'patrol') {
      const baseSpd = e.isBoss ? 145 * spdMult : SENTINEL_CATALOG[e.sentinel as SentinelId].speed;
      e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 2.6);
      e.vy += ((dy / dist) * baseSpd - e.vy) * Math.min(1, dt * 2.6);

      if (e.aiTimer <= 0) {
        e.aiState = 'telegraph';
        e.telegraphMax = e.isBoss ? (e.phase === 2 ? 0.68 : 0.9) : 0.78;
        e.aiTimer = e.telegraphMax;
        e.targetX = p.x;
        e.targetY = p.y;
      }
    } else if (e.aiState === 'telegraph') {
      e.vx *= Math.exp(-5 * dt);
      e.vy *= Math.exp(-5 * dt);
      if (e.aiTimer <= 0) {
        e.aiState = 'attack';
        e.aiTimer = e.isBoss ? 0.8 : 0.56;
        const tdx = e.targetX - e.x;
        const tdy = e.targetY - e.y;
        const td = Math.hypot(tdx, tdy) || 1;
        if (e.isBoss || !e.shoots) {
          const lunge = e.isBoss ? (e.phase === 2 ? 410 : 325) : 300;
          e.vx = (tdx / td) * lunge;
          e.vy = (tdy / td) * lunge;
        }
        if (e.shoots) {
          const count = e.isBoss ? (e.phase === 2 ? 7 : 4) : 1;
          const spread = e.isBoss ? 1.55 : 0;
          const baseAng = Math.atan2(tdy, tdx);
          const shotSpd = (e.isBoss ? 250 : 220) * (hasShard(state, 'chrono-slip') ? 0.7 : 1.0);
          for (let k = 0; k < count; k++) {
            if (state.projectiles.length >= 96) state.projectiles.shift();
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
              pierce: 0,
              age: 0,
              maxAge: 3.6,
              color: e.isBoss ? '#ff4f66' : '#ff9848',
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
  }

  // Clamp cleanly inside cathedral nave bounds
  const padX = ARENA_PAD_X + e.radius;
  if (e.x < padX) {
    e.x = padX;
    e.vx = Math.abs(e.vx) * 0.65;
  } else if (e.x > WORLD_W - padX) {
    e.x = WORLD_W - padX;
    e.vx = -Math.abs(e.vx) * 0.65;
  }
  const minY = e.isBoss ? Math.max(ARENA_TOP + e.radius, 180) : ARENA_TOP + e.radius;
  const maxY = ARENA_BOTTOM - e.radius;
  if (e.y < minY) {
    e.y = minY;
    e.vy = Math.abs(e.vy) * 0.65;
  } else if (e.y > maxY) {
    e.y = maxY;
    e.vy = -Math.abs(e.vy) * 0.65;
  }
}

export function stepGame(state: PrismkeepState, input: InputState, rawDt = FIXED_DT): void {
  state.events = [];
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

  const p = state.player;
  const ln = lensById(state.lens);

  // Compute aim direction (pointer or movement keys)
  let mx = input.moveX;
  let my = input.moveY;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }
  let aimDx = mx;
  let aimDy = my;
  if (input.aimX != null && input.aimY != null) {
    const adx = input.aimX - p.x;
    const ady = input.aimY - p.y;
    const ad = Math.hypot(adx, ady);
    if (ad > 12) {
      aimDx = adx / ad;
      aimDy = ady / ad;
    }
  }
  if (Math.hypot(aimDx, aimDy) > 0.1) {
    p.angle = Math.atan2(aimDy, aimDx);
  }

  // Hybrid Clockwork Time-Still Slow-Mo when holding Aim!
  const reserveMult = ln.timeReserve * (1 + state.save.upgrades.chrono * 0.15);
  const drainRate = 0.52 / reserveMult;
  const regenRate = (hasShard(state, 'pendulum-haste') ? 0.44 : 0.28) * reserveMult;
  const wantsSlow = Boolean(input.aimHold) && p.timeMeter > 0.05;
  p.aiming = Boolean(input.aimHold);
  p.timeSlowActive = wantsSlow;
  if (wantsSlow) {
    p.timeMeter = Math.max(0, p.timeMeter - drainRate * dtBase);
    p.timeBoostReady = true;
  } else {
    p.timeMeter = Math.min(1, p.timeMeter + regenRate * dtBase);
  }

  // Live geometric Ricochet Preview Ray while aiming (or anytime slice is ready)!
  if (p.aiming || p.sliceCd <= 0.05) {
    p.previewRay = computeRicochetRay(state, p.x, p.y, Math.cos(p.angle), Math.sin(p.angle)).segments;
  } else {
    p.previewRay = [];
  }

  const worldDt = wantsSlow ? dtBase * 0.14 : dtBase;
  state.elapsed += worldDt;
  state.chamberElapsed += worldDt;

  p.invulnTimer = Math.max(0, p.invulnTimer - worldDt);
  p.sliceInvuln = Math.max(0, p.sliceInvuln - dtBase);
  p.hitFlash = Math.max(0, p.hitFlash - dtBase);
  p.sliceCd = Math.max(0, p.sliceCd - dtBase);
  p.pulseCd = Math.max(0, p.pulseCd - dtBase);
  if (p.comboTimer > 0) {
    p.comboTimer = Math.max(0, p.comboTimer - worldDt);
    if (p.comboTimer === 0) p.combo = 0;
  }

  for (const m of state.mirrors) {
    m.age += dtBase;
    m.glow = Math.max(0, m.glow - dtBase * 2.2);
  }

  // Crisp top-down movement (slips smoothly even during Time-Still!)
  const moveSpd = wantsSlow ? 165 : 310;
  p.vx += (mx * moveSpd - p.vx) * Math.min(1, dtBase * 14);
  p.vy += (my * moveSpd - p.vy) * Math.min(1, dtBase * 14);
  p.x = Math.max(ARENA_PAD_X + p.radius, Math.min(WORLD_W - ARENA_PAD_X - p.radius, p.x + p.vx * dtBase));
  p.y = Math.max(ARENA_TOP + p.radius, Math.min(ARENA_BOTTOM - p.radius, p.y + p.vy * dtBase));

  // Execute Surgical Prism-Slice on release / Space!
  if (input.sliceRelease && p.sliceCd <= 0) {
    executePrismSlice(state, Math.cos(p.angle), Math.sin(p.angle));
  }

  // Execute Enzo's Astrolabe Mirror Pulse (E / Q)!
  if (input.pulseTap && p.pulseCd <= 0) {
    executeAstrolabePulse(state);
  }

  // Hidden Rose Reliquaries pickup
  for (const sec of state.secrets) {
    if (sec.found) continue;
    sec.pulse += dtBase * 4;
    if (Math.hypot(p.x - sec.x, p.y - sec.y) <= p.radius + sec.radius + 10) {
      collectReliquary(state, sec);
    }
  }

  // Fire delayed Time-Echoes (snapshot iteration!)
  const echoSnap = state.echoes.slice();
  for (const ec of echoSnap) {
    ec.delay -= dtBase;
    if (ec.delay <= 0 && !ec.fired) {
      ec.fired = true;
      applySliceSegments(state, ec.segments, ec.damage, 'echo', '#58bfff');
    }
  }
  state.echoes = state.echoes.filter((ec) => !ec.fired);

  // Update Sentinels & Archon Bosses
  for (const e of state.enemies) {
    if (!e.alive) continue;
    updateEnemy(state, e, worldDt);
    if (!e.alive) continue;
    if (Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius - 4) {
      hurtPlayer(state, 1);
    }
  }

  // Update Projectiles (snapshot iteration + deferred compaction = ZERO crash bugs!)
  const projSnap = state.projectiles.slice();
  for (const pr of projSnap) {
    if (!pr || pr.age >= pr.maxAge) continue;
    const stepDt = pr.friendly ? dtBase : worldDt;
    pr.age += stepDt;
    if (pr.age >= pr.maxAge || pr.x < -60 || pr.x > WORLD_W + 60 || pr.y < -60 || pr.y > WORLD_H + 60) {
      pr.age = pr.maxAge + 1;
      continue;
    }

    if (pr.homing && pr.friendly) {
      let target: EnemyEntity | null = null;
      let bestD = 640;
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
        const spd = Math.hypot(pr.vx, pr.vy) || 480;
        pr.vx += (Math.cos(ang) * spd - pr.vx) * Math.min(1, stepDt * 9);
        pr.vy += (Math.sin(ang) * spd - pr.vy) * Math.min(1, stepDt * 9);
      }
    }

    pr.x += pr.vx * stepDt;
    pr.y += pr.vy * stepDt;

    if (pr.friendly) {
      for (const e of state.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
          damageEnemy(state, e, pr.damage, pr.kind === 'reflected', pr.kind === 'reflected' ? 'reflect' : 'prism');
          if (pr.pierce > 0) {
            pr.pierce -= 1;
          } else {
            pr.age = pr.maxAge + 1;
            break;
          }
        }
      }
    } else if (Math.hypot(p.x - pr.x, p.y - pr.y) <= p.radius + pr.radius) {
      pr.age = pr.maxAge + 1;
      hurtPlayer(state, pr.damage);
    }
  }
  state.projectiles = state.projectiles.filter((pr) => pr.age < pr.maxAge);

  // Age visual FX
  for (let i = state.beams.length - 1; i >= 0; i--) {
    state.beams[i].age += dtBase;
    if (state.beams[i].age >= state.beams[i].maxAge) state.beams.splice(i, 1);
  }
  for (let i = state.shockRings.length - 1; i >= 0; i--) {
    const r = state.shockRings[i];
    r.age += dtBase;
    r.radius = 14 + (r.maxRadius - 14) * (r.age / r.maxAge);
    if (r.age >= r.maxAge) state.shockRings.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.age += dtBase;
    pop.y += pop.vy * dtBase;
    pop.vy *= Math.exp(-2.8 * dtBase);
    if (pop.age >= pop.maxAge) state.popups.splice(i, 1);
  }

  // Check Chamber Clear!
  if (state.phase === 'playing' && state.enemies.every((e) => !e.alive)) {
    const wasBoss = state.chamberKind === 'boss';
    state.runScore += wasBoss ? 1150 : 290;
    addEvent(state, { type: 'chamber_clear', x: p.x, y: p.y, intensity: 1.2 });

    if (wasBoss && state.sanctumIndex === SANCTUMS.length - 1) {
      finalizeRun(state, true);
      return;
    }

    state.draftChoices = rollShardDraft(state, 3);
    state.phase = 'draft';
    state.bannerText = wasBoss ? `${state.sanctum.bossName} SHATTERED!` : 'SANCTUM CLEARED!';
    state.bannerSubtext = wasBoss ? state.sanctum.bossDefeatLine : 'Claim a Stained-Glass Shard';
    state.bannerTimer = 2.5;
  }
}
