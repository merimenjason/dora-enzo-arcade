// Prismkeep • fixed-step simulation shared by the cabinet and seeded tests.
import {
  createArchon,
  prepareArena,
  archonArmor,
  updateArena,
  cutArena,
  reversed,
  frozen,
  unsafe,
  type ArchonState,
} from './prismkeep-archons.js';
import * as Builds from './prismkeep-builds.js';
import { grantShard, rollShardDraft } from './prismkeep-builds.js';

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

export type RunMode = 'standard' | 'daily' | 'endless' | 'hunt' | 'rush' | 'ascension' | 'puzzle';
export type AimMode = 'classic' | 'assisted' | 'precision';
export type Stroke = { segments: PreviewSegment[]; perfect: boolean; banks: number; hits: number; act: number };
export type WindowPrint = { seed: number; score: number; shards: string[]; bosses: number[]; paths: Stroke[]; label: string };
export interface Replay extends Stroke {
  mirrors: MirrorPillar[];
  enemies: Pick<EnemyEntity, 'x' | 'y' | 'radius' | 'spriteIndex' | 'isBoss' | 'id'>[];
  struck: number[];
  score: number;
}

export type GamePhase =
  | 'challenges'
  | 'gamble'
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
  aimHold: boolean; // Hold Left-Click / Shift -> Time-Still slow-mo + live Ricochet Preview!
  sliceRelease: boolean; // Release Left-Click OR tap Space -> Execute Surgical Prism-Slice!
  pulseTap: boolean; // Tap E / Right-Click -> Enzo drops a Prism Mirror & detonates Star-Beams!
  recall?: boolean;
  rotate?: number;
  spin?: number;
  aimX?: number | null; // Optional world-space pointer aim
  aimY?: number | null;
}

export interface MirrorPillar {
  twist?: number;
  // Puzzles use flat mirror faces. A curved surface twice in a row can
  // squeeze a valid solution below the resolution of a mouse pointer.
  facet?: number;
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
  charge: number;
  spin: number;
  powered: boolean;
  exhausted: boolean;
  recallCd: number;
  forecast: ReturnType<typeof emptyForecast>;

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
  phase: 1 | 2 | 3;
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
  struck?: number[];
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
    | 'perfect'
    | 'warning'
    | 'recall'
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
  aim: AimMode;
  parts: number[];
  achievements: string[];
  windows: WindowPrint[];
  records: Record<string, number>;
  reducedMotion: boolean;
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

function emptyForecast() {
  return { hits: 0, kills: 0, banks: 0, damage: 0, slams: 0, danger: false };
}
export interface PrismkeepState extends Builds.BuildState {
  rank: number;
  startAct: number;
  archon: ArchonState;
  broken: number[];
  shotBanks: number;
  perfect: boolean;
  runTime: number;
  wave: number;
  waves: number;
  perfects: number;
  recalls: number;
  lastShot: PreviewSegment[];
  replay: Replay | null;
  strokes: Stroke[];
  beaten: number[];
  queued: Partial<InputState>;
  wager: boolean;
  guard: number;
  storm: number;
  puzzleTries: number;
  puzzleHint: number;
  treasureShots: number;
  payout: number;
  chain: number;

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
    aim: 'assisted',
    parts: Array(8).fill(0),
    achievements: [],
    records: {},
    windows: [],
    reducedMotion: false,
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

function validPrint(w: WindowPrint) {
  return (
    w &&
    typeof w.label === 'string' &&
    Number.isFinite(w.score) &&
    Number.isFinite(w.seed) &&
    Array.isArray(w.shards) &&
    w.shards.every((id) => !!shardById(id)) &&
    Array.isArray(w.bosses) &&
    w.bosses.every((i) => Number.isInteger(i) && i >= 0 && i < 4) &&
    Array.isArray(w.paths) &&
    w.paths.length <= 36 &&
    w.paths.every(
      (p) =>
        p &&
        Number.isFinite(p.banks) &&
        Number.isFinite(p.hits) &&
        Array.isArray(p.segments) &&
        p.segments.length < 90 &&
        p.segments.every((l) => l && [l.x1, l.x2, l.y1, l.y2].every(Number.isFinite)),
    )
  );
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
    aim: o.aim === 'classic' || o.aim === 'precision' ? o.aim : 'assisted',
    parts: Array.from({ length: 8 }, (_, i) => (Array.isArray(o.parts) ? num(o.parts[i]) : 0)),
    achievements: Array.isArray(o.achievements)
      ? o.achievements.filter((v): v is string => typeof v === 'string').slice(0, 20)
      : [],
    records: Object.fromEntries(
      Object.entries(o.records && typeof o.records === 'object' ? o.records : {})
        .filter(([k]) => /^(hunt|rush|ascension|puzzle)-[\d-]+$/.test(k))
        .map(([k, v]) => [k, num(v)]),
    ),
    windows: Array.isArray(o.windows) ? o.windows.filter(validPrint).slice(0, 8) : [],
    reducedMotion: o.reducedMotion === true,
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

function addBeam(
  state: PrismkeepState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 10,
  maxAge = 0.32,
) {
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
export function computeRicochetRay(state: PrismkeepState, startX: number, startY: number, dirX: number, dirY: number) {
  const p = state.player,
    puzzle = state.chamberKind === 'puzzle';
  const aim = puzzle ? 'precision' : state.save.aim;
  const perfect = p.charge >= 0.66 && p.charge <= 0.9;
  const max = puzzle ? 2 : lensById(state.lens).maxBounces + Number(hasShard(state, 'mirror-cascade')) + Number(perfect);
  const reach = puzzle ? 510 : (p.charge < 0.4 ? 350 : perfect ? 600 : 480) * (hasShard(state, 'eternal-dial') ? 1.25 : 1);
  const sections: PreviewSegment[] = [],
    mirrors: MirrorPillar[] = [];
  let angle = Math.hypot(dirX, dirY) > 0.01 ? Math.atan2(dirY, dirX) : p.angle;
  let x = Math.max(70, Math.min(1210, startX)),
    y = Math.max(114, Math.min(686, startY));
  const curve = puzzle ? 0 : p.spin;
  // Short chords approximate the curved shot. A bounce restores a full segment of travel.
  let remaining = reach,
    banks = 0;
  while (remaining > 0.01 && sections.length < 84) {
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    let step = Math.min(remaining, Math.abs(curve) > 0.01 ? 44 : Infinity);
    const horizontal = dx > 0 ? (1210 - x) / dx : dx < 0 ? (70 - x) / dx : Infinity;
    const vertical = dy > 0 ? (686 - y) / dy : dy < 0 ? (114 - y) / dy : Infinity;
    let wall = Math.min(horizontal, vertical) <= step;
    if (wall) step = Math.max(0, Math.min(horizontal, vertical));
    let struck: MirrorPillar | undefined;
    for (const m of state.mirrors) {
      if (mirrors.includes(m) || frozen(state, m.id)) continue;
      const ox = x - m.x,
        oy = y - m.y,
        b = dx * ox + dy * oy;
      if (m.facet != null) {
        const nx = Math.cos(m.facet),
          ny = Math.sin(m.facet);
        const v = dx * nx + dy * ny;
        if (Math.abs(v) < 0.0001) continue;
        const d = (-(m.radius + 18) - ox * nx - oy * ny) / v;
        if (d > 0.01 && d <= step && Math.abs((ox + dx * d) * ny - (oy + dy * d) * nx) < 42) {
          step = d;
          struck = m;
          wall = false;
        }
        continue;
      }
      const disc = b * b - ox * ox - oy * oy + (m.radius + 18) ** 2;
      if (disc < 0) continue;
      const d = -b - Math.sqrt(disc);
      if (d > 0.01 && d <= step) {
        step = d;
        struck = m;
        wall = false;
      }
    }
    const ex = x + step * dx,
      ey = y + step * dy;
    if (step > 0.001) sections.push({ x1: x, y1: y, x2: ex, y2: ey, bounced: banks > 0 });
    x = ex;
    y = ey;
    remaining -= step;
    if (!struck && !wall) {
      angle += curve * step * 0.002;
      continue;
    }
    if (banks >= max) break;
    if (wall) {
      angle = Math.atan2(vertical <= horizontal ? -dy : dy, horizontal <= vertical ? -dx : dx);
    } else if (struck) {
      mirrors.push(struck);
      const normal = struck.facet ?? Math.atan2(y - struck.y, x - struck.x);
      angle = 2 * normal - angle + Math.PI;
      if (aim !== 'precision') {
        let best = Infinity,
          guide = angle;
        for (const e of state.enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - x, e.y - y),
            a = Math.atan2(e.y - y, e.x - x);
          if (d < 18 || d > reach + e.radius) continue;
          const off = Math.acos(Math.max(-1, Math.min(1, Math.cos(angle - a))));
          if (aim === 'assisted' && off > 0.42) continue;
          const cost = aim === 'classic' ? d : d + off * 530;
          if (cost < best) {
            best = cost;
            guide = a;
          }
        }
        angle = guide;
      }
      angle += (struck.twist || 0) + (reversed(state) ? Math.PI : 0);
    }
    banks++;
    remaining = reach;
  }
  return { segments: sections, endX: x, endY: y, bankCount: banks, hitMirrors: mirrors };
}

type Ray = ReturnType<typeof computeRicochetRay>;
function forecast(s: PrismkeepState, ray: Ray) {
  const f = emptyForecast();
  f.banks = ray.bankCount;
  f.danger =
    unsafe(s, ray.endX, ray.endY) || s.projectiles.some((o) => !o.friendly && Math.hypot(o.x - ray.endX, o.y - ray.endY) < 90);
  for (const e of s.enemies) {
    if (!e.alive) continue;
    const line = ray.segments.find((l) => distPointToSegment(e.x, e.y, l.x1, l.y1, l.x2, l.y2) <= e.radius + 28);
    if (line) {
      const damage =
        s.chamberKind === 'puzzle'
          ? 1
          : Math.max(
              1,
              Math.round(baseDamage(s, e, computeSliceDamage(s, ray.bankCount) + (hasShard(s, 'ruby-wake') ? 24 : 0), 'slice')),
            );
      f.hits++;
      f.damage += damage;
      if (damage >= e.hp) {
        f.kills++;
        continue;
      }
      const a = Math.atan2(line.y2 - line.y1, line.x2 - line.x1);
      const x = e.x + Math.cos(a) * 115,
        y = e.y + Math.sin(a) * 115;
      if (
        !e.isBoss &&
        (x < 48 + e.radius ||
          x > 1232 - e.radius ||
          y < 92 + e.radius ||
          y > 708 - e.radius ||
          s.enemies.some((o) => o !== e && o.alive && distPointToSegment(o.x, o.y, e.x, e.y, x, y) < e.radius + o.radius))
      )
        f.slams++;
    }
    if (
      Math.hypot(e.x - ray.endX, e.y - ray.endY) < e.radius + 42 ||
      (e.aiState === 'telegraph' && distPointToSegment(ray.endX, ray.endY, e.x, e.y, e.targetX, e.targetY) < 60)
    )
      f.danger = true;
  }
  return f;
}

function setupPuzzle(s: PrismkeepState) {
  // Construct two exact reflecting surfaces from a guaranteed three-leg solution.
  const flip = nextRand(s) < 0.5 ? 1 : -1,
    y = (v: number) => 380 + flip * (v + nextRand(s) * 82 - 41);
  const pts = [
    [190, 380],
    [492, y(-165)],
    [811, y(145)],
    [1130, y(-80)],
  ];
  const angle = (i: number) => Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
  s.puzzleHint = angle(0);
  s.mirrors = s.mirrors.slice(0, 2);
  s.mirrors.forEach((m, i) => {
    const a = (angle(i) + angle(i + 1) - Math.PI) / 2;
    const sign = Math.cos(a - angle(i)) > 0 ? 1 : -1;
    m.facet = sign === 1 ? a : a + Math.PI;
    m.x = pts[i + 1][0] + sign * 44 * Math.cos(a);
    m.y = pts[i + 1][1] + sign * 44 * Math.sin(a);
  });
  s.secrets = [];
  s.enemies = s.enemies.slice(0, 3);
  s.enemies.forEach((e, i) =>
    Object.assign(e, {
      x: pts[i][0] * 0.27 + pts[i + 1][0] * 0.73,
      y: pts[i][1] * 0.27 + pts[i + 1][1] * 0.73,
      vx: 0,
      vy: 0,
      hp: 1,
      maxHp: 1,
      radius: 20,
      shoots: false,
    }),
  );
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
    const hp = Math.round(
      [2300, 3150, 4300, 5600][state.sanctumIndex] *
        (1 + state.endlessLoop * 0.42 + state.rank * 0.18) *
        (state.mode === 'rush' ? 0.82 : 1) *
        (state.wager ? 1.4 : 1),
    );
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

  const elite = state.chamberKind === 'elite';
  const count = elite ? 3 : state.chamberKind === 'puzzle' ? 3 : 4 + Math.min(4, state.sanctumIndex + state.wave - 1);
  for (let i = 0; i < count; i++) {
    const champion = elite && i === 0;
    const sid = champion
      ? 'golem'
      : state.chamberKind === 'defence' && i % 2 === 0
        ? 'censer'
        : sanctum.sentinelPool[Math.floor(nextRand(state) * sanctum.sentinelPool.length)];
    const spec = SENTINEL_CATALOG[sid];
    const raw = state.wave === 1 ? 440 + nextRand(state) * (WORLD_W - 540) : 130 + nextRand(state) * 1020;
    const ex = Math.abs(raw - state.player.x) < 180 ? (raw < 640 ? raw + 420 : raw - 420) : raw;
    const ey = ARENA_TOP + 65 + nextRand(state) * (ARENA_BOTTOM - ARENA_TOP - 130);
    const hp = Math.round(spec.hp * scale * (champion ? 4.4 : 1.28) * (1 + state.rank * 0.15 + (state.wager ? 0.4 : 0)));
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
      radius: spec.radius * (champion ? 1.85 : 1),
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
      shardDrop: Math.round(spec.shardDrop * 0.52) + (champion ? 105 : 0),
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
  pool.push(
    {
      kind: 'elite',
      title: 'Bell tower duel',
      desc: 'A giant gilded golem and two attendants. Cut its guard with a perfect bank.',
      rewardHint: '105 Lumina bounty',
      icon: '♜',
    },
    {
      kind: 'storm',
      title: 'Fracture storm',
      desc: 'The safe circle closes as you fight. Finish inside the glass.',
      rewardHint: 'Extra redraw',
      icon: '◎',
    },
    {
      kind: 'defence',
      title: 'The last light',
      desc: 'Protect the central lantern. Intercept volleys before they reach it.',
      rewardHint: 'Up to 125 Lumina',
      icon: '☼',
    },
    {
      kind: 'gamble',
      title: 'Gambler’s chapel',
      desc: 'Enzo has found a merchant who trades in terrible ideas. Stake a piece of your vessel.',
      rewardHint: 'Choose a wager',
      icon: '♢',
    },
    {
      kind: 'puzzle',
      title: 'The perfect line',
      desc: 'Thread three targets with one geometric shot. No time limit.',
      rewardHint: 'Solve for 90 Lumina',
      icon: '△',
    },
  );
  const safe = (c: RouteChoice) => ['puzzle', 'shrine', 'shop', 'gamble'].includes(c.kind);
  const a = pool.splice(Math.floor(nextRand(state) * pool.length), 1)[0];
  const b = pool.splice(Math.floor(nextRand(state) * pool.length), 1)[0];
  const options = [a, b, ...pool],
    roads = options.filter((c) => !safe(c));
  if (['shop', 'shrine', 'puzzle', 'gamble'].includes(state.chamberKind)) return roads.slice(0, 2);
  if (state.player.hp <= state.player.maxHp * 0.5) return [roads[0], options.find((c) => c.kind === 'shrine')!];
  return safe(a) && safe(b) ? [a, roads[0]] : [a, b];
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
  state.wave = 1;
  state.guard = 5;
  state.storm = 0;
  state.treasureShots = 0;
  state.chain = 0;
  state.waves =
    kind === 'boss' || kind === 'puzzle' || kind === 'elite' || (!state.sanctumIndex && state.chamberInSanctum === 1)
      ? 1
      : state.sanctumIndex >= 2 || kind === 'vault'
        ? 3
        : 2;
  state.lastShot = [];
  state.queued = {};
  state.archon = createArchon();
  state.hitStop = state.cameraShake = state.shotBanks = 0;
  state.perfect = false;
  if (kind === 'gamble') {
    state.phase = 'gamble';
    return;
  }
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
  p.charge = p.spin = p.recallCd = p.hitFlash = 0;
  p.exhausted = p.powered = false;
  p.forecast = emptyForecast();
  p.combo = p.comboTimer = 0;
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
  if (kind === 'puzzle') {
    state.puzzleTries = 0;
    setupPuzzle(state);
  } else {
    prepareArena(state);
    Builds.beginRoom(state);
  }
  state.phase = 'playing';
  state.bannerText =
    kind === 'boss' ? `ARCHON: ${state.sanctum.bossName}` : `${state.sanctum.name} · Chamber ${state.chamberInSanctum}`;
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
      : kind === 'storm'
        ? 'The floor is coming apart. Stay in the circle!'
        : kind === 'defence'
          ? 'Keep those shots off my lamp. It’s rented.'
          : kind === 'puzzle'
            ? 'One shot, three targets. Trace the reflections.'
            : kind === 'vault'
              ? 'Two reliquaries, five slices. No pressure, except the entire ceiling.'
              : state.sanctumIndex === 0 && state.chamberInSanctum === 1
                ? 'Hold to aim. Release on gold. Try a shot through a mirror.'
                : [
                    'Try the pulse. I’ve been polishing these mirrors for hours.',
                    'Dora, that window cost more than our house.',
                    'A bell tower is just a very tall drum.',
                    'If anyone asks, it was like this when we got here.',
                  ][state.sanctumIndex];
  state.enzoLineTimer = 4.4;
}

function runDefaults() {
  return {
    rank: 0,
    startAct: 0,
    archon: createArchon(),
    broken: [],
    shotBanks: 0,
    perfect: false,
    runTime: 0,
    wave: 1,
    waves: 1,
    perfects: 0,
    recalls: 0,
    lastShot: [],
    replay: null,
    strokes: [],
    beaten: [],
    queued: {},
    wager: false,
    guard: 5,
    storm: 0,
    puzzleTries: 0,
    puzzleHint: 0,
    treasureShots: 0,
    payout: 0,
    chain: 0,
  };
}
function upgrade(s: PrismkeepState, k: keyof GlassworksUpgrades) {
  return s.mode === 'puzzle' || s.mode === 'daily' ? 0 : s.save.upgrades[k];
}
export function createGameState(seed = 165165, initialSave?: SaveData): PrismkeepState {
  const save = initialSave ? sanitizeSave(initialSave) : defaultSave();
  const lens = lensById(save.selectedLens);
  const maxHp = lens.maxHp + save.upgrades.vessel;
  const startShards = [lens.startShard];
  const state: PrismkeepState = {
    ...Builds.createBuild(),
    ...runDefaults(),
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
      charge: 0,
      spin: 0,
      powered: false,
      exhausted: false,
      recallCd: 0,
      forecast: emptyForecast(),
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
  options?: { act?: number; rank?: number; mode?: RunMode; seed?: number; dateKey?: string; lens?: LensId },
): void {
  const mode = options?.mode ?? 'standard';
  Object.assign(state, runDefaults(), Builds.createBuild());
  state.mode = mode;
  state.nextId = 1;
  state.draftChoices = [];
  state.routeChoices = [];
  state.shopOffers = [];
  state.shrineDone = false;
  state.startAct = mode === 'hunt' ? Math.min(3, Math.max(0, Math.floor(options?.act ?? 0))) : 0;
  state.rank = ['ascension', 'rush', 'hunt'].includes(mode)
    ? Math.min(3, Math.max(mode === 'ascension' ? 1 : 0, Math.floor(options?.rank ?? 0)))
    : 0;
  state.paused = false;
  state.events = [];
  state.dailyDateKey = null;

  let chosenLens = options?.lens ?? state.save.selectedLens;
  let bonusShard: string | null = null;

  if (mode === 'daily' || mode === 'puzzle') {
    const dk = options?.dateKey ?? '2027-01-02';
    const d = dailySanctumForDate(dk);
    state.dailyDateKey = dk;
    state.seed = options?.seed ?? d.seed;
    chosenLens = mode === 'daily' ? d.lens : 'sunfacet';
    bonusShard = mode === 'daily' ? d.bonusShardId : null;
  } else {
    state.seed = options?.seed ?? (state.seed + 7919) >>> 0;
  }
  state.rngState = state.seed >>> 0;
  state.lens = chosenLens;
  const ln = lensById(chosenLens);

  state.sanctumIndex = state.startAct;
  state.endlessLoop = 0;
  state.chamberInSanctum = 1;
  state.sanctum = SANCTUMS[state.startAct];
  state.runLumina = upgrade(state, 'coffer') * 35;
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

  const maxHp = ln.maxHp + upgrade(state, 'vessel');
  state.player.maxHp = maxHp;
  state.player.hp = maxHp;
  state.player.ward = 1;
  state.player.maxWard = 3;
  state.player.combo = 0;
  state.player.comboTimer = 0;
  state.player.bankCounter = 0;

  grantShard(state, ln.startShard);
  if (bonusShard) grantShard(state, bonusShard);

  if (mode === 'hunt' || mode === 'rush') {
    grantShard(state, 'colossus-breaker');
    state.chamberInSanctum = 4;
    beginChamber(state, 'boss');
  } else beginChamber(state, mode === 'puzzle' ? 'puzzle' : 'combat');
}

export function selectDraftShard(state: PrismkeepState, shardId: string, replaceId?: string): void {
  if (state.phase !== 'draft' && state.phase !== 'shrine') return;
  if (!grantShard(state, shardId, replaceId)) return;
  state.draftChoices = [];
  advanceAfterChamber(state);
}

export function skipDraft(s: PrismkeepState) {
  if (s.phase !== 'draft') return;
  s.runLumina += 25;
  s.draftChoices = [];
  advanceAfterChamber(s);
}
export function bargain(s: PrismkeepState, risk: 0 | 1 | 2) {
  if (s.phase !== 'gamble' || s.player.hp <= risk) return;
  s.player.hp -= risk;
  if (!risk) {
    s.runLumina += 30;
    advanceAfterChamber(s);
    return;
  }
  s.wager = true;
  if (risk === 1) {
    s.runLumina += 145;
    advanceAfterChamber(s);
    return;
  }
  s.phase = 'draft';
  s.rerolls++;
  s.draftChoices = rollShardDraft(s);
  const mythic = GLASS_SHARDS.filter(
    (k) => k.rarity === 'mythic' && ![...s.shards, ...s.banished, ...s.draftChoices.map((c) => c.id)].includes(k.id),
  );
  if (mythic.length) s.draftChoices[0] = mythic[Math.floor(nextRand(s) * mythic.length)];
}
export function useShrineRestore(state: PrismkeepState): void {
  if (state.phase !== 'shrine') return;
  state.player.hp = state.player.maxHp;
  state.player.ward = Math.min(state.player.maxWard, state.player.ward + 1);
  state.shrineDone = true;
  advanceAfterChamber(state);
}

export function buyShopOffer(state: PrismkeepState, offerId: string, replaceId?: string): boolean {
  if (state.phase !== 'shop') return false;
  const offer = state.shopOffers.find((o) => o.id === offerId);
  if (!offer || offer.bought || state.runLumina < offer.price) return false;
  if (
    (offer.kind === 'heal' && state.player.hp >= state.player.maxHp) ||
    (offer.kind === 'ward' && state.player.ward >= state.player.maxWard)
  )
    return false;
  if (offer.kind === 'shard' && (!offer.shardId || !grantShard(state, offer.shardId, replaceId))) return false;
  state.runLumina -= offer.price;
  offer.bought = true;
  if (offer.kind === 'heal') {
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
  if (state.phase !== 'victory' || !['standard', 'ascension', 'daily', 'endless'].includes(state.mode)) return;
  state.mode = 'endless';
  state.rank = 0;
  state.broken = [];
  state.runLumina = 0;
  state.enemiesDefeatedRun = 0;
  state.payout = 0;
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
  if (ln.recipe) {
    const ok = Builds.craftLens(state.save, id);
    if (ok) state.lens = id;
    return { ok, reason: ok ? 'Forged and equipped' : 'Recover both parts first' };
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

  if (!['shop', 'shrine', 'gamble'].includes(state.chamberKind)) state.player.ward = Math.max(1, state.player.ward);
  if (state.chamberKind === 'boss') {
    if (state.sanctumIndex + 1 < SANCTUMS.length) {
      state.sanctumIndex += 1;
      state.sanctum = SANCTUMS[state.sanctumIndex];
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 3);
      if (state.mode === 'rush') {
        state.chamberInSanctum = 4;
        beginChamber(state, 'boss');
        return;
      }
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

export function printOf(s: PrismkeepState): WindowPrint {
  return {
    seed: s.seed,
    score: s.runScore,
    shards: [...s.shards],
    bosses: [...s.beaten],
    paths: s.strokes.slice(-36),
    label: s.sanctum.name,
  };
}
export const awards = [
  ['perfect', 'Glass cutter', 'Make ten perfect cuts in a run'],
  ['prism', 'Through the glass', 'Bank three times in one shot'],
  ['master', 'Master glazier', 'Defeat all four Archons'],
  ['clean', 'Untouched', 'Win a hunt at full health'],
  ['line', 'First light', 'Solve a daily puzzle in one shot'],
  ['echo', 'There and back', 'Recall five shots in one run'],
];
function medal(s: PrismkeepState, id: string) {
  if (!s.save.achievements.includes(id)) {
    s.save.achievements.push(id);
    s.enzoLine = 'Honour earned · ' + awards.find((a) => a[0] === id)?.[1] + '! New glass in the Rose Gallery.';
    s.enzoLineTimer = 3;
  }
}
export function recordKey(mode: RunMode, act: number, rank: number, date: string | null = null) {
  return mode === 'puzzle' ? 'puzzle-' + date : [mode, act, rank].join('-');
}
function finalizeRun(state: PrismkeepState, won: boolean): void {
  if (state.phase === 'defeat' || state.phase === 'victory') return;
  const key = recordKey(state.mode, state.startAct, state.rank, state.dailyDateKey);
  if (won && ['hunt', 'rush', 'ascension', 'puzzle'].includes(state.mode)) {
    const stat = state.mode === 'puzzle' ? state.puzzleTries : Math.round(state.runTime * 100);
    state.save.records[key] = Math.min(state.save.records[key] || Infinity, stat);
  }
  if (state.mode === 'puzzle') {
    if (state.puzzleTries === 1) medal(state, 'line');
    state.phase = 'victory';
    addEvent(state, { type: 'victory', x: 640, y: 380, intensity: 1 });
    return;
  }
  if (won && state.mode === 'hunt' && state.player.hp === state.player.maxHp) medal(state, 'clean');
  if (won && state.beaten.length === 4) medal(state, 'master');
  const depth = state.endlessLoop * 4 + state.sanctumIndex + 1;
  const banked = Math.round(state.runLumina * 0.65) + (won ? 105 : 18) + state.enemiesDefeatedRun * 3;
  state.payout = banked;
  state.save.bankLumina += banked;
  if (state.runScore > state.save.bestScore) state.save.bestScore = state.runScore;
  if (state.mode === 'endless' && depth > state.save.bestEndlessSanctum) state.save.bestEndlessSanctum = depth;
  if (won && ['daily', 'standard', 'ascension'].includes(state.mode)) state.save.runsCompleted += 1;
  if (state.mode === 'daily' && state.dailyDateKey) {
    const prev = state.save.dailyBestScores[state.dailyDateKey] ?? 0;
    if (state.runScore > prev) state.save.dailyBestScores[state.dailyDateKey] = state.runScore;
  }
  state.phase = won ? 'victory' : 'defeat';
  addEvent(state, { type: won ? 'victory' : 'defeat', x: state.player.x, y: state.player.y, intensity: 1.5 });
}

function computeSliceDamage(state: PrismkeepState, bankCount: number): number {
  const ln = lensById(state.lens);
  const upMult = 1 + upgrade(state, 'edge') * 0.1;
  const roseMult = hasShard(state, 'heart-rose') ? 1.25 : 1.0;
  const comboMult = hasShard(state, 'cathedral-chime')
    ? 1 + Math.min(0.9, state.player.combo * 0.1)
    : 1 + Math.min(0.36, state.player.combo * 0.04);
  const bankMult = 1 + bankCount * (hasShard(state, 'mirror-cascade') ? 0.28 : 0.16);
  const chronoMult = state.player.timeBoostReady && hasShard(state, 'chrono-slip') ? 1.28 : 1.0;
  const power = state.perfect ? 78 : state.player.powered ? 54 : 23;
  return (
    power * (state.save.aim === 'precision' ? 1.14 : 1) * ln.sliceDamage * upMult * roseMult * comboMult * bankMult * chronoMult
  );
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

function baseDamage(s: PrismkeepState, e: EnemyEntity, raw: number, source: Parameters<typeof damageEnemy>[4]) {
  let dmg = raw * Builds.power(s, e, source);
  if (e.isBoss) {
    dmg *= archonArmor(s, source);
    if (hasShard(s, 'colossus-breaker')) dmg *= 1.38;
  }
  if (e.armored && source === 'slice' && !hasShard(s, 'colossus-breaker') && !s.perfect) dmg *= 0.68;
  if (s.chamberKind === 'elite' && e === s.enemies[0] && !(s.perfect && s.shotBanks)) dmg *= 0.54;
  return dmg;
}

function damageEnemy(
  state: PrismkeepState,
  enemy: EnemyEntity,
  rawDamage: number,
  allowCrit: boolean,
  source: 'slice' | 'domino' | 'prism' | 'beam' | 'echo' | 'bell' | 'reflect',
  depth = 0,
): void {
  if (!enemy.alive || depth > 4) return;
  let dmg = baseDamage(state, enemy, rawDamage, source);
  let isCrit = false;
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

  const finalDmg = Math.max(1, Math.round(dmg));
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
    isCrit
      ? '#ffe866'
      : source === 'domino'
        ? '#ffae3d'
        : source === 'beam'
          ? '#d29eff'
          : source === 'prism'
            ? '#45e6a4'
            : '#fff6e4',
    isCrit ? 1.38 : 1.0,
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
  if (
    hasShard(state, 'great-rose-bell') &&
    source !== 'bell' &&
    depth === 0 &&
    state.player.combo > 0 &&
    state.player.combo % 4 === 0
  ) {
    triggerCathedralBellNova(state, enemy.x, enemy.y, 58, 'GREAT ROSE BELL!');
  }

  // Boss Phase II Awakening at <= 52% HP!
  if (enemy.isBoss && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.52) {
    enemy.phase = 2;

    state.hitStop = Math.max(state.hitStop, 0.085);
    state.cameraShake = Math.max(state.cameraShake, 0.88);
    state.bannerText = `${enemy.name.toUpperCase()} — PHASE II`;
    state.bannerSubtext = state.sanctum.bossPhase2Line;
    state.bannerTimer = 2.5;
    addShockRing(state, enemy.x, enemy.y, 265, state.sanctum.accent);
    addEvent(state, { type: 'boss_phase2', x: enemy.x, y: enemy.y, intensity: 1.45 });
  }

  if (enemy.isBoss && state.sanctumIndex === 3 && enemy.phase === 2 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.27) {
    enemy.phase = 3;
    state.bannerText = 'The cathedral falls';
    state.bannerTimer = 2;
    state.enzoLine = 'Stay on solid glass. I am very attached to gravity.';
    state.enzoLineTimer = 3;
    addEvent(state, { type: 'boss_phase2', x: enemy.x, y: enemy.y, intensity: 1.5 });
  }
  // Enemy / Archon KO!
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    if (enemy.isBoss && !state.beaten.includes(state.sanctumIndex)) state.beaten.push(state.sanctumIndex);
    Builds.onKO(state, enemy, damageEnemy);
    state.enemiesDefeatedRun += 1;
    if (state.perfect || state.shotBanks || source === 'domino') state.player.sliceCd = 0;
    state.player.timeMeter = Math.min(1, state.player.timeMeter + 0.25);

    const luminaMult = 1 + upgrade(state, 'chrono') * 0.15;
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

  Builds.onHurt(state);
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
  color: string,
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
        if (e.isBoss) continue;
        const kbForce = (hasShard(state, 'lead-impact') ? 760 : 475) * (state.perfect ? 1.35 : 1);
        e.vx = snx * kbForce;
        e.vy = sny * kbForce;
        e.knockbackTimer = 0.31;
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
  state.perfect = p.charge >= 0.66 && p.charge <= 0.9;
  state.shotBanks = ray.bankCount;
  const dmg = computeSliceDamage(state, ray.bankCount);
  const struck = state.enemies.filter(
    (e) => e.alive && ray.segments.some((l) => distPointToSegment(e.x, e.y, l.x1, l.y1, l.x2, l.y2) <= e.radius + 28),
  );
  const stroke: Stroke = {
    segments: ray.segments,
    act: state.sanctumIndex,
    perfect: state.perfect,
    banks: ray.bankCount,
    hits: struck.length,
  };
  const score = stroke.hits * 3 + stroke.banks * 2 + Number(stroke.perfect) * 3 + Number(struck.some((e) => e.isBoss));
  if (!state.replay || score > state.replay.score)
    state.replay = {
      ...stroke,
      score,
      mirrors: state.mirrors.map((m) => ({ ...m })),
      enemies: state.enemies.filter((e) => e.alive).map((e) => ({ ...e })),
      struck: struck.map((e) => e.id),
    };
  if (state.strokes.length >= 36) state.strokes.shift();
  state.strokes.push(stroke);
  if (state.chamberKind === 'puzzle') {
    state.puzzleTries++;
    for (const l of ray.segments) addBeam(state, l.x1, l.y1, l.x2, l.y2, '#ffde80', 9, 0.55);
    if (struck.length === state.enemies.length) {
      state.runScore += Math.max(100, 1200 - 100 * (state.puzzleTries - 1));
      state.runLumina += 90;
      if (state.mode === 'puzzle') finalizeRun(state, true);
      else advanceAfterChamber(state);
    } else {
      state.enzoLine = struck.length + ' / 3. Try a different angle. All three must fall in one cut.';
      state.enzoLineTimer = 3;
      p.sliceCd = 0.28;
    }
    return;
  }
  if (state.chamberKind === 'vault' && ++state.treasureShots === 6) state.secrets = [];
  state.lastShot = ray.segments;
  if (state.perfect) {
    state.perfects++;
    if (state.perfects === 10) medal(state, 'perfect');
    addEvent(state, { type: 'perfect', x: p.x, y: p.y, intensity: 1 });
    if (struck.length) p.timeMeter = Math.min(1, p.timeMeter + 0.07);
  }
  if (ray.bankCount >= 3) medal(state, 'prism');
  if (struck.length && ray.bankCount) state.chain++;
  else state.chain = 0;
  if (state.chain > 0 && state.chain % 3 === 0) {
    p.ward = Math.min(p.maxWard, p.ward + 1);
    addPopup(state, p.x, p.y - 40, 'TRIPLE BANK · WARD', '#79eed7', 1.1);
  }
  if (struck.length >= 3) {
    state.enzoLine = 'You meant to do that, right?';
    state.enzoLineTimer = 2.4;
  }
  cutArena(state, ray.segments, ray.hitMirrors);

  state.slicesRun += 1;
  state.mirrorBanksRun += ray.bankCount;
  p.x = ray.endX;
  p.y = ray.endY;
  const lastSeg = ray.segments[ray.segments.length - 1];
  if (lastSeg) {
    p.angle = Math.atan2(lastSeg.y2 - lastSeg.y1, lastSeg.x2 - lastSeg.x1);
  }
  p.sliceInvuln = state.perfect ? 0.36 : p.powered ? 0.22 : 0.1;
  p.invulnTimer = Math.max(p.invulnTimer, p.sliceInvuln);
  p.sliceCd =
    ray.bankCount > 0 && hasShard(state, 'pendulum-haste')
      ? 0.08
      : state.perfect && ray.bankCount
        ? 0.14
        : p.powered
          ? 0.35
          : 0.54;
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
    const nearM = [...state.mirrors].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const target = state.enemies.find((e) => e.alive);
    if (target) {
      addBeam(state, nearM.x, nearM.y, target.x, target.y, '#c48aff', 9, 0.34);
      damageEnemy(state, target, 32, false, 'beam', 1);
    }
  }
  Builds.afterSlice(state, ray.segments, ray.hitMirrors, dmg, damageEnemy);
}

function recall(s: PrismkeepState) {
  const p = s.player;
  if (p.recallCd > 0 || !s.lastShot.length) return;
  const lines = [...s.lastShot].reverse().map((l) => ({ x1: l.x2, y1: l.y2, x2: l.x1, y2: l.y1, bounced: l.bounced }));
  const end = lines[lines.length - 1];
  p.x = end.x2;
  p.y = end.y2;
  p.vx = p.vy = 0;
  p.recallCd = 3;
  p.invulnTimer = Math.max(0.24, p.invulnTimer);
  s.lastShot = [];
  s.recalls++;
  if (s.recalls === 5) medal(s, 'echo');
  applySliceSegments(s, lines, computeSliceDamage(s, s.shotBanks) * 0.64, 'echo', '#91e1ff');
  addEvent(s, { type: 'recall', x: p.x, y: p.y, intensity: 0.9 });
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

  const crossings = new Map<number, number>();
  for (const [a, b] of links) {
    a.glow = 1.0;
    b.glow = 1.0;
    addBeam(state, a.x, a.y, b.x, b.y, webAll ? '#ffe073' : '#c48aff', 10, 0.45);
    for (const e of state.enemies) {
      if (e.alive && distPointToSegment(e.x, e.y, a.x, a.y, b.x, b.y) <= e.radius + beamWidth) {
        const n = crossings.get(e.id) ?? 0;
        if (n < 3) damageEnemy(state, e, beamDmg * (n ? 0.45 : 1), true, 'beam', 1);
        crossings.set(e.id, n + 1);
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
  Builds.afterPulse(state, damageEnemy);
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
          o.knockbackTimer = 0.27;
          o.vx = e.vx * 0.73;
          o.vy = e.vy * 0.73;
          e.vx *= -0.18;
          e.vy *= -0.18;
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
        const defend = state.chamberKind === 'defence' && e.shoots;
        e.targetX = defend ? 640 : p.x;
        e.targetY = defend ? 380 : p.y;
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

  if (state.phase !== 'playing') return;
  state.runTime += dtBase;
  if (state.hitStop > 0) {
    if (input.sliceRelease) state.queued = { ...state.queued, sliceRelease: true, aimX: input.aimX, aimY: input.aimY };
    if (input.recall) state.queued.recall = true;
    if (input.pulseTap) state.queued.pulseTap = true;
    if (input.rotate) state.queued.rotate = input.rotate;
    state.hitStop = Math.max(0, state.hitStop - dtBase);
    return;
  }
  input = { ...input, ...state.queued };
  state.queued = {};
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
  const firingPreview = p.aiming && input.sliceRelease;
  // Hybrid Clockwork Time-Still Slow-Mo when holding Aim!
  const reserveMult = ln.timeReserve * (1 + upgrade(state, 'chrono') * 0.15);
  const drainRate = 0.52 / reserveMult;
  const regenRate = (hasShard(state, 'pendulum-haste') ? 0.44 : 0.28) * reserveMult;
  const puzzle = state.chamberKind === 'puzzle';
  if (input.aimHold && p.timeMeter <= 0.05) p.exhausted = true;
  const released = p.aiming && input.sliceRelease && p.timeSlowActive;
  if (!input.aimHold && p.timeMeter > 0.22) p.exhausted = false;
  const wantsSlow = input.aimHold && !p.exhausted;
  p.aiming = input.aimHold;
  p.timeSlowActive = wantsSlow || released;
  if (wantsSlow) {
    if (!puzzle) p.timeMeter = Math.max(0, p.timeMeter - drainRate * dtBase);
    p.timeBoostReady = true;
  } else if (!input.aimHold) p.timeMeter = Math.min(1, p.timeMeter + regenRate * dtBase);
  if (input.aimHold && !firingPreview) {
    p.charge = Math.min(1, p.charge + dtBase * 1.18);
    if (!puzzle) p.spin = Math.min(1, Math.max(-1, p.spin + (input.spin || 0) * dtBase * 2));
  } else if (!input.sliceRelease) {
    p.charge = p.spin = 0;
    p.timeBoostReady = false;
  }
  p.powered = p.charge >= 0.4;
  if (input.rotate && !puzzle) {
    const tx = input.aimX ?? p.x,
      ty = input.aimY ?? p.y;
    const m = state.mirrors
      .filter((m) => !frozen(state, m.id))
      .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0];
    if (m) {
      m.twist = ((m.twist ?? 0) + (Math.sign(input.rotate) * Math.PI) / 12) % (Math.PI * 2);
      m.glow = 1;
      addEvent(state, { type: 'bank', x: m.x, y: m.y, intensity: 0.4 });
    }
  }
  p.recallCd = Math.max(0, p.recallCd - dtBase);
  const worldDt = wantsSlow ? dtBase * 0.14 : dtBase;
  state.elapsed += worldDt;
  state.chamberElapsed += worldDt;

  p.invulnTimer = Math.max(0, p.invulnTimer - dtBase);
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
  const moveSpd = puzzle ? 0 : wantsSlow ? 148 : 310;
  if (input.aimHold && input.aimX != null && input.spin) {
    mx = 0;
  }
  if (!firingPreview) {
    p.vx += (mx * moveSpd - p.vx) * Math.min(1, dtBase * 14);
    p.vy += (my * moveSpd - p.vy) * Math.min(1, dtBase * 14);
    p.x = Math.max(ARENA_PAD_X + p.radius, Math.min(WORLD_W - ARENA_PAD_X - p.radius, p.x + p.vx * dtBase));
    p.y = Math.max(ARENA_TOP + p.radius, Math.min(ARENA_BOTTOM - p.radius, p.y + p.vy * dtBase));
  }
  if (!firingPreview || (input.aimX != null && input.aimY != null)) {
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
    if (puzzle && input.aimX == null) {
      p.angle += mx * dtBase * (input.aimHold ? 0.36 : 1.05);
    } else if (Math.hypot(aimDx, aimDy) > 0.1) {
      p.angle = Math.atan2(aimDy, aimDx);
    }
  }
  // Resolve exactly the ray shown to the player. For a held release, keep the
  // previous frame's charge and slow-time flags through all the release effects.
  if (input.recall && !puzzle) recall(state);
  if (input.sliceRelease) {
    // Accept the final few frames of a follow-up shot to account for input latency.
    if (p.sliceCd > 0 && p.sliceCd <= 0.075 && !puzzle) {
      state.queued = { sliceRelease: true, aimX: input.aimX, aimY: input.aimY };
      p.aiming = true;
    } else {
      if (p.sliceCd <= 0) executePrismSlice(state, Math.cos(p.angle), Math.sin(p.angle));
      p.timeSlowActive = wantsSlow;
      p.charge = p.spin = 0;
      p.powered = false;
      p.timeBoostReady = false;
    }
  }
  if (state.phase !== 'playing') return;
  if (input.pulseTap && p.pulseCd <= 0 && !puzzle) executeAstrolabePulse(state);
  if (!puzzle) {
    Builds.stepBuild(state, worldDt);
    updateArena(
      state,
      worldDt,
      () => hurtPlayer(state),
      (e, d) => damageEnemy(state, e, d, false, 'domino', 1),
    );
    if (state.chamberKind === 'storm') {
      state.storm = Math.min(1, state.chamberElapsed / 28);
      if (state.chamberElapsed > 2 && Math.hypot(p.x - 640, p.y - 380) > 330 - state.storm * 200) hurtPlayer(state);
    }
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
    if (puzzle) continue;
    if (!e.isBoss) updateEnemy(state, e, worldDt);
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
        if (pr.struck?.includes(e.id)) continue;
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
        if (pr.struck?.includes(e.id)) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
          (pr.struck ??= []).push(e.id);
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
    } else if (state.chamberKind === 'defence' && state.guard > 0 && Math.hypot(pr.x - 640, pr.y - 380) < 37) {
      pr.age = pr.maxAge;
      state.guard--;
      addPopup(state, 640, 320, '−25 LUMINA', '#ff886b', 1.1);
    }
  }
  if (p.aiming || p.sliceCd <= 0.05) {
    const ray = computeRicochetRay(state, p.x, p.y, Math.cos(p.angle), Math.sin(p.angle));
    p.previewRay = ray.segments;
    const prev = state.perfect,
      n = state.shotBanks;
    state.perfect = p.charge >= 0.66 && p.charge <= 0.9;
    state.shotBanks = ray.bankCount;
    p.forecast = forecast(state, ray);
    state.perfect = prev;
    state.shotBanks = n;
  } else {
    p.previewRay = [];
    p.forecast = emptyForecast();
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
    if (state.wave < state.waves) {
      state.wave++;
      state.projectiles = state.projectiles.filter((pr) => pr.friendly);
      spawnSentinelsForChamber(state);
      state.enzoLine = state.wave === 2 ? 'Fresh glass, straight from the kiln!' : 'Last wave. I can see the door.';
      state.enzoLineTimer = 1.8;
      return;
    }
    const wasBoss = state.chamberKind === 'boss';
    if (state.chamberKind === 'storm') state.rerolls++;
    if (state.chamberKind === 'defence') state.runLumina += state.guard * 25;
    state.wager = false;
    state.runScore += wasBoss ? 1150 : 290;
    addEvent(state, { type: 'chamber_clear', x: p.x, y: p.y, intensity: 1.2 });

    if (wasBoss && (state.mode === 'hunt' || state.sanctumIndex === SANCTUMS.length - 1)) {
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
