// Pure deterministic simulation engine for SILKSPINE (Game 164).
// Zero DOM dependencies — drives pendulum Silk-Tether grappling, Kintsugi Slingshot-Cleaves,
// Ink-Focus bullet-time, 24 Ink-Seals, 6 Dual-Scroll Evolutions, 4 two-phase painted Colossi
// with orbiting Weak-Point Seals, hidden Origami Reliquaries, Daily Scroll, Endless Eclipse,
// and bulletproof snapshot-iteration + recursion-guarded combat.

import {
  ACTS,
  ATELIER_UPGRADES,
  ActSpec,
  DualScrollSpec,
  INK_SEALS,
  InkSealSpec,
  STANCE_LIST,
  ScrollNodeKind,
  StanceId,
  YOKAI_CATALOG,
  YokaiId,
  activeDualScrolls,
  dailyScrollForDate,
  sealById,
  stanceById,
} from './silkspine-data.js';

export const SAVE_KEY = 'silkspine-v1';
export const FIXED_DT = 1 / 60;
export const WORLD_W = 1280;
export const WORLD_H = 760;
export const FLOOR_Y = 678;

export type RunMode = 'standard' | 'daily' | 'endless';
export type GamePhase =
  | 'title'
  | 'atelier'
  | 'route'
  | 'playing'
  | 'draft'
  | 'shop'
  | 'shrine'
  | 'codex'
  | 'victory'
  | 'defeat';

export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  tether: boolean; // Space / Left-Click: fire & hold Enzo's Vermilion Silk Tether; release to Slingshot-Cleave!
  focus: boolean; // Shift / Right-Click: Ink-Focus Bullet-Time + Dash-Cleave!
  dashTap?: boolean; // Optional one-frame pulse for Dash-Cleave
  aimX?: number | null; // Optional world-space pointer aim
  aimY?: number | null;
}

export interface LanternAnchor {
  id: number;
  x: number;
  y: number;
  baseY: number;
  phase: number;
  glow: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  onFloor: boolean;
  // Silk Tether state
  tetherActive: boolean;
  prevTetherInput: boolean;
  tetherTargetKind: 'anchor' | 'enemy' | 'secret' | null;
  tetherTargetId: number;
  tetherX: number;
  tetherY: number;
  tetherLen: number;
  tetherCooldown: number;
  // Kintsugi Slingshot-Cleave & Ink-Focus
  cleaveCharge: number; // 0..1 built while swinging on silk
  cleaveTimer: number; // >0 = blazing golden-ink invulnerable cleave!
  dashCd: number;
  focusMeter: number; // 0..1 bullet-time ink reserve
  focusActive: boolean;
  focusBoostReady: boolean;
  // Vitals & Combo
  hp: number;
  maxHp: number;
  ward: number;
  maxWard: number;
  invulnTimer: number;
  hitFlash: number;
  combo: number;
  comboTimer: number;
  airCleaves: number;
  gildedLineTick: number;
  lastMonsoonCombo: number;
}

export interface EnemyEntity {
  id: number;
  yokai: YokaiId | 'boss';
  name: string;
  spriteIndex: number;
  isBoss: boolean;
  bossActIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  armored: boolean;
  shoots: boolean;
  hoverY: number;
  phase: 1 | 2;
  // Orbiting Kintsugi Weak-Point Seal on Colossi!
  sealAngle: number;
  sealCd: number;
  aiState: 'patrol' | 'telegraph' | 'attack' | 'recover';
  aiTimer: number;
  telegraphMax: number;
  targetX: number;
  targetY: number;
  stunTimer: number;
  hitFlash: number;
  hitCooldown: number;
  score: number;
  goldDrop: number;
  alive: boolean;
}

export interface ProjectileEntity {
  id: number;
  friendly: boolean;
  kind: 'silk_needle' | 'crane' | 'wave' | 'ink_bolt' | 'enemy_orb' | 'reflected';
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

export interface InkBladeEntity {
  id: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  damage: number;
  age: number;
  maxAge: number;
  tickCd: number;
}

export interface OrigamiSecret {
  id: number;
  x: number;
  y: number;
  radius: number;
  found: boolean;
  pulse: number;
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

export interface SlashRingFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  color: string;
  isStamp?: boolean;
  kanji?: string;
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
  kind: ScrollNodeKind;
  title: string;
  desc: string;
  icon: string;
  rewardHint: string;
}

export interface ShopOffer {
  id: string;
  kind: 'seal' | 'heal' | 'ward';
  sealId?: string;
  name: string;
  desc: string;
  icon: string;
  price: number;
  bought: boolean;
}

export interface SilkEvent {
  type:
    | 'tether'
    | 'cleave'
    | 'hit'
    | 'crit'
    | 'seal_shatter'
    | 'ko'
    | 'boss_phase2'
    | 'boss_ko'
    | 'parry'
    | 'lightning'
    | 'wave'
    | 'stamp'
    | 'secret'
    | 'hurt'
    | 'dual_unlock'
    | 'chamber_clear'
    | 'victory'
    | 'defeat';
  x: number;
  y: number;
  intensity: number;
  label?: string;
}

export interface AtelierUpgrades {
  vitality: number;
  brush: number;
  silk: number;
  coin: number;
}

export interface SaveData {
  version: 1;
  bankGold: number;
  unlockedStances: StanceId[];
  selectedStance: StanceId;
  upgrades: AtelierUpgrades;
  discoveredSeals: string[];
  defeatedBosses: number[];
  secretsFoundTotal: number;
  bestScore: number;
  bestEndlessAct: number;
  dailyBestScores: Record<string, number>;
  runsCompleted: number;
  muted: boolean;
}

export interface SilkspineState {
  seed: number;
  rngState: number;
  mode: RunMode;
  phase: GamePhase;
  paused: boolean;
  dailyDateKey: string | null;
  stance: StanceId;
  actIndex: number; // 0..3
  endlessLoop: number;
  chamberInAct: number; // 1..4 (4 = Colossus Boss!)
  chamberKind: ScrollNodeKind;
  act: ActSpec;
  sceneVersion: number;
  // Entities
  player: PlayerState;
  anchors: LanternAnchor[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  inkBlades: InkBladeEntity[];
  secrets: OrigamiSecret[];
  lightningArcs: LightningArc[];
  slashRings: SlashRingFx[];
  popups: FloatingPopup[];
  // Run Progression
  runGold: number;
  runScore: number;
  seals: string[];
  activeDuals: DualScrollSpec[];
  draftChoices: InkSealSpec[];
  routeChoices: RouteChoice[];
  shopOffers: ShopOffer[];
  shrineDone: boolean;
  // Feedback & Telemetry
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
  // Run Stats
  enemiesDefeatedRun: number;
  secretsFoundRun: number;
  bestComboRun: number;
  cleavesRun: number;
  sealsShatteredRun: number;
  save: SaveData;
  events: SilkEvent[];
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    bankGold: 0,
    unlockedStances: ['swallow'],
    selectedStance: 'swallow',
    upgrades: { vitality: 0, brush: 0, silk: 0, coin: 0 },
    discoveredSeals: ['vermilion-thread'],
    defeatedBosses: [],
    secretsFoundTotal: 0,
    bestScore: 0,
    bestEndlessAct: 0,
    dailyBestScores: {},
    runsCompleted: 0,
    muted: false,
  };
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const validStances = new Set(STANCE_LIST.map((s) => s.id));
  const validSeals = new Set(INK_SEALS.map((s) => s.id));

  const unlockedStances: StanceId[] = ['swallow'];
  if (Array.isArray(o.unlockedStances)) {
    for (const st of o.unlockedStances) {
      if (typeof st === 'string' && validStances.has(st as StanceId) && !unlockedStances.includes(st as StanceId)) {
        unlockedStances.push(st as StanceId);
      }
    }
  }
  const selectedStance =
    typeof o.selectedStance === 'string' && unlockedStances.includes(o.selectedStance as StanceId)
      ? (o.selectedStance as StanceId)
      : 'swallow';

  const rawUp = o.upgrades && typeof o.upgrades === 'object' ? (o.upgrades as Record<string, unknown>) : {};
  const clampUp = (k: keyof AtelierUpgrades, max: number) =>
    typeof rawUp[k] === 'number' && Number.isFinite(rawUp[k]) ? Math.max(0, Math.min(max, Math.floor(rawUp[k] as number))) : 0;

  const discoveredSeals: string[] = ['vermilion-thread'];
  if (Array.isArray(o.discoveredSeals)) {
    for (const id of o.discoveredSeals) {
      if (typeof id === 'string' && validSeals.has(id) && !discoveredSeals.includes(id)) discoveredSeals.push(id);
    }
  }
  const defeatedBosses: number[] = [];
  if (Array.isArray(o.defeatedBosses)) {
    for (const b of o.defeatedBosses) {
      if (typeof b === 'number' && Number.isInteger(b) && b >= 0 && b < ACTS.length && !defeatedBosses.includes(b)) {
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
    bankGold: num(o.bankGold),
    unlockedStances,
    selectedStance,
    upgrades: {
      vitality: clampUp('vitality', 4),
      brush: clampUp('brush', 4),
      silk: clampUp('silk', 4),
      coin: clampUp('coin', 3),
    },
    discoveredSeals,
    defeatedBosses,
    secretsFoundTotal: num(o.secretsFoundTotal),
    bestScore: num(o.bestScore),
    bestEndlessAct: num(o.bestEndlessAct),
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

export function nextRand(state: SilkspineState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function hasSeal(state: SilkspineState, id: string): boolean {
  return state.seals.includes(id);
}

export function hasDual(state: SilkspineState, id: string): boolean {
  return state.activeDuals.some((d) => d.id === id);
}

export function bossSealWorldPos(boss: EnemyEntity): { x: number; y: number } {
  const orbitR = boss.radius * 0.92;
  return {
    x: boss.x + Math.cos(boss.sealAngle) * orbitR,
    y: boss.y + Math.sin(boss.sealAngle) * orbitR,
  };
}

function addEvent(state: SilkspineState, ev: SilkEvent) {
  state.events.push(ev);
}

function addPopup(state: SilkspineState, x: number, y: number, text: string, color: string, scale = 1) {
  if (state.popups.length >= 28) state.popups.shift();
  state.popups.push({
    id: state.nextId++,
    x,
    y,
    vy: -56,
    text,
    color,
    scale,
    age: 0,
    maxAge: 0.92,
  });
}

function addSlashRing(
  state: SilkspineState,
  x: number,
  y: number,
  maxRadius: number,
  color: string,
  isStamp = false,
  kanji?: string
) {
  if (state.slashRings.length >= 18) state.slashRings.shift();
  state.slashRings.push({
    x,
    y,
    radius: 14,
    maxRadius,
    age: 0,
    maxAge: isStamp ? 0.55 : 0.34,
    color,
    isStamp,
    kanji,
  });
}

function distPointToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const l2 = vx * vx + vy * vy;
  if (l2 < 1e-4) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / l2));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function grantSeal(state: SilkspineState, sealId: string): void {
  if (!sealById(sealId)) return;
  const before = new Set(state.activeDuals.map((d) => d.id));
  if (!state.seals.includes(sealId)) state.seals.push(sealId);
  if (!state.save.discoveredSeals.includes(sealId)) state.save.discoveredSeals.push(sealId);
  if (sealId === 'lucky-lotus') {
    state.player.maxHp += 2;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
  }
  state.activeDuals = activeDualScrolls(state.seals);
  for (const d of state.activeDuals) {
    if (!before.has(d.id)) {
      state.bannerText = `DUAL-SCROLL AWAKENED: ${d.name} (${d.kanji})`;
      state.bannerSubtext = d.desc;
      state.bannerTimer = 3.1;
      addEvent(state, { type: 'dual_unlock', x: state.player.x, y: state.player.y, intensity: 1.5, label: d.name });
    }
  }
}

function spawnLanternAnchors(state: SilkspineState): void {
  state.anchors = [];
  const positions = [
    { x: 240, y: 215 },
    { x: 470, y: 170 },
    { x: 700, y: 205 },
    { x: 930, y: 172 },
    { x: 1110, y: 235 },
    { x: 585, y: 375 },
  ];
  for (let i = 0; i < positions.length; i++) {
    const jitterX = (nextRand(state) - 0.5) * 44;
    const jitterY = (nextRand(state) - 0.5) * 28;
    const baseY = positions[i].y + jitterY;
    state.anchors.push({
      id: state.nextId++,
      x: Math.max(130, Math.min(WORLD_W - 130, positions[i].x + jitterX)),
      y: baseY,
      baseY,
      phase: nextRand(state) * Math.PI * 2,
      glow: 0,
    });
  }
}

function spawnYokaiForChamber(state: SilkspineState): void {
  state.enemies = [];
  const act = state.act;
  const scale = 1 + state.actIndex * 0.16 + state.endlessLoop * 0.34;

  if (state.chamberKind === 'boss') {
    const hp = Math.round(act.bossHp * (1 + state.endlessLoop * 0.42));
    state.enemies.push({
      id: state.nextId++,
      yokai: 'boss',
      name: act.bossName,
      spriteIndex: act.bossSpriteIndex,
      isBoss: true,
      bossActIndex: act.index,
      x: WORLD_W * 0.74,
      y: 350,
      vx: -40,
      vy: 0,
      radius: act.bossRadius,
      hp,
      maxHp: hp,
      armored: act.index === 1 || act.index === 3,
      shoots: true,
      hoverY: 0.48,
      phase: 1,
      sealAngle: Math.PI,
      sealCd: 0,
      aiState: 'patrol',
      aiTimer: 1.25,
      telegraphMax: 0.88,
      targetX: state.player.x,
      targetY: state.player.y,
      stunTimer: 0,
      hitFlash: 0,
      hitCooldown: 0,
      score: 1400 + act.index * 500,
      goldDrop: 60 + act.index * 25,
      alive: true,
    });
    return;
  }

  const count = (state.chamberKind === 'vault' ? 6 : 4) + Math.min(4, state.chamberInAct + state.actIndex);
  for (let i = 0; i < count; i++) {
    const yid = act.yokaiPool[Math.floor(nextRand(state) * act.yokaiPool.length)];
    const spec = YOKAI_CATALOG[yid];
    const ex = 430 + nextRand(state) * (WORLD_W - 520);
    const ey = Math.max(150, Math.min(FLOOR_Y - 70, spec.hoverY * WORLD_H + (nextRand(state) - 0.5) * 140));
    const hp = Math.round(spec.hp * scale);
    state.enemies.push({
      id: state.nextId++,
      yokai: yid,
      name: spec.name,
      spriteIndex: spec.spriteIndex,
      isBoss: false,
      bossActIndex: -1,
      x: ex,
      y: ey,
      vx: (nextRand(state) - 0.5) * spec.speed,
      vy: (nextRand(state) - 0.5) * 40,
      radius: spec.radius,
      hp,
      maxHp: hp,
      armored: spec.armored,
      shoots: spec.shoots,
      hoverY: spec.hoverY,
      phase: 1,
      sealAngle: 0,
      sealCd: 0,
      aiState: 'patrol',
      aiTimer: 1.1 + nextRand(state) * 1.4,
      telegraphMax: 0.72,
      targetX: state.player.x,
      targetY: state.player.y,
      stunTimer: 0,
      hitFlash: 0,
      hitCooldown: 0,
      score: spec.score,
      goldDrop: spec.goldDrop,
      alive: true,
    });
  }
}

function spawnOrigamiSecrets(state: SilkspineState): void {
  state.secrets = [];
  const count = state.chamberKind === 'vault' ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const sx = i === 0 ? 150 + nextRand(state) * 260 : 880 + nextRand(state) * 280;
    const sy = 155 + nextRand(state) * 190;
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

function rollSealDraft(state: SilkspineState, count = 3): InkSealSpec[] {
  const unowned = INK_SEALS.filter((s) => !state.seals.includes(s.id));
  const pool = unowned.length >= count ? unowned.slice() : INK_SEALS.slice();
  const out: InkSealSpec[] = [];
  while (out.length < count && pool.length > 0) {
    const idx = Math.floor(nextRand(state) * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

function rollRouteChoices(state: SilkspineState): RouteChoice[] {
  const nextChamber = state.chamberInAct + 1;
  if (nextChamber >= 4) {
    return [
      {
        kind: 'boss',
        title: `Colossus Scroll: ${state.act.bossName}`,
        desc: state.act.bossIntroLine,
        icon: '👑',
        rewardHint: 'Mythic Ink-Seal + Next Act',
      },
    ];
  }
  const pool: RouteChoice[] = [
    {
      kind: 'combat',
      title: 'Yokai Lantern Corridor',
      desc: 'Swing across hanging temple lanterns, cleave yokai & find a hidden Origami Reliquary.',
      icon: '🏮',
      rewardHint: 'Ink-Seal Draft + Gold Leaf',
    },
    {
      kind: 'shop',
      title: 'Enzo’s Ink-Peddler Cart',
      desc: 'Trade Gold Leaf for curated Ink-Seals, haori mending, and golden Wards.',
      icon: '🛒',
      rewardHint: '3 Seals + Mending',
    },
    {
      kind: 'shrine',
      title: 'Kintsugi Wayfarer Shrine',
      desc: 'Receive a free Ink-Seal blessing or restore full HP + Ward before the Colossus.',
      icon: '⛩️',
      rewardHint: 'Free Blessing',
    },
    {
      kind: 'vault',
      title: 'Cursed Origami Vault',
      desc: 'Dense yokai ambush with two hidden Origami Reliquaries and bonus Gold Leaf!',
      icon: '🦢',
      rewardHint: '2 Secrets + Rich Loot',
    },
  ];
  const a = pool.splice(Math.floor(nextRand(state) * pool.length), 1)[0];
  const b = pool.splice(Math.floor(nextRand(state) * pool.length), 1)[0];
  return [a, b];
}

function openShopForChamber(state: SilkspineState): void {
  const picks = rollSealDraft(state, 3);
  state.shopOffers = [
    ...picks.map((s) => ({
      id: `shop-${s.id}`,
      kind: 'seal' as const,
      sealId: s.id,
      name: s.name,
      desc: s.shortDesc,
      icon: s.icon,
      price: s.price,
      bought: false,
    })),
    {
      id: 'shop-heal',
      kind: 'heal',
      name: 'Warm Matcha Tea',
      desc: 'Restore +3 HP immediately.',
      icon: '🍵',
      price: 28,
      bought: false,
    },
    {
      id: 'shop-ward',
      kind: 'ward',
      name: 'Gilded Paper Ward',
      desc: 'Add +2 protective Kintsugi Ward pips.',
      icon: '🛡️',
      price: 26,
      bought: false,
    },
  ];
  state.phase = 'shop';
  state.enzoLine = 'Fresh gold leaf and rare seals! Spot any Dual-Scroll combos, Dora?';
  state.enzoLineTimer = 4.0;
}

function beginChamber(state: SilkspineState, kind: ScrollNodeKind): void {
  state.chamberKind = kind;
  state.chamberElapsed = 0;
  state.projectiles = [];
  state.inkBlades = [];
  state.lightningArcs = [];
  state.slashRings = [];
  state.popups = [];
  state.sceneVersion += 1;

  if (kind === 'shop') {
    openShopForChamber(state);
    return;
  }
  if (kind === 'shrine') {
    state.shrineDone = false;
    state.draftChoices = rollSealDraft(state, 3);
    state.phase = 'shrine';
    state.enzoLine = 'A quiet Kintsugi Shrine! Claim an Ink-Seal or mend our cloak!';
    state.enzoLineTimer = 4.0;
    return;
  }

  spawnLanternAnchors(state);
  const p = state.player;
  p.x = 180;
  p.y = FLOOR_Y - 80;
  p.vx = 180;
  p.vy = -120;
  p.angle = -0.25;
  p.onFloor = false;
  p.tetherActive = false;
  p.prevTetherInput = false;
  p.tetherTargetKind = null;
  p.tetherTargetId = -1;
  p.cleaveCharge = 0;
  p.cleaveTimer = 0;
  p.dashCd = 0;
  p.focusMeter = 1.0;
  p.focusActive = false;
  p.focusBoostReady = false;
  p.invulnTimer = 0.85;
  p.airCleaves = 0;

  spawnYokaiForChamber(state);
  spawnOrigamiSecrets(state);
  state.phase = 'playing';
  state.bannerText =
    kind === 'boss'
      ? `COLOSSUS: ${state.act.bossName}`
      : `${state.act.name} · Scroll ${state.chamberInAct}`;
  state.bannerSubtext =
    kind === 'boss'
      ? `${state.act.bossKanji} · ${state.act.bossTitle}`
      : kind === 'vault'
        ? 'Cursed Origami Vault · 2 Hidden Reliquaries!'
        : state.act.subtitle;
  state.bannerTimer = 2.4;
  state.enzoLine =
    kind === 'boss'
      ? state.act.bossIntroLine
      : 'Hold Space/Click to swing on Lanterns, release to Kintsugi Cleave, Shift for Bullet-Time Dash!';
  state.enzoLineTimer = 4.2;
}

export function createGameState(seed = 164164, initialSave?: SaveData): SilkspineState {
  const save = initialSave ? sanitizeSave(initialSave) : defaultSave();
  const stance = stanceById(save.selectedStance);
  const maxHp = stance.maxHp + save.upgrades.vitality;
  const startSeals = [stance.startSeal];
  const state: SilkspineState = {
    seed,
    rngState: seed >>> 0,
    mode: 'standard',
    phase: 'title',
    paused: false,
    dailyDateKey: null,
    stance: stance.id,
    actIndex: 0,
    endlessLoop: 0,
    chamberInAct: 1,
    chamberKind: 'combat',
    act: ACTS[0],
    sceneVersion: 0,
    player: {
      x: 240,
      y: 440,
      vx: 160,
      vy: 0,
      angle: 0,
      radius: 22,
      onFloor: false,
      tetherActive: false,
      prevTetherInput: false,
      tetherTargetKind: null,
      tetherTargetId: -1,
      tetherX: 470,
      tetherY: 170,
      tetherLen: 260,
      tetherCooldown: 0,
      cleaveCharge: 0,
      cleaveTimer: 0,
      dashCd: 0,
      focusMeter: 1,
      focusActive: false,
      focusBoostReady: false,
      hp: maxHp,
      maxHp,
      ward: 1,
      maxWard: 3,
      invulnTimer: 0,
      hitFlash: 0,
      combo: 0,
      comboTimer: 0,
      airCleaves: 0,
      gildedLineTick: 0,
      lastMonsoonCombo: 0,
    },
    anchors: [],
    enemies: [],
    projectiles: [],
    inkBlades: [],
    secrets: [],
    lightningArcs: [],
    slashRings: [],
    popups: [],
    runGold: save.upgrades.coin * 35,
    runScore: 0,
    seals: startSeals,
    activeDuals: activeDualScrolls(startSeals),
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
    enzoLine: 'Ready to paint the sky in gold leaf, Dora?',
    enzoLineTimer: 4,
    nextId: 1,
    enemiesDefeatedRun: 0,
    secretsFoundRun: 0,
    bestComboRun: 0,
    cleavesRun: 0,
    sealsShatteredRun: 0,
    save,
    events: [],
  };
  spawnLanternAnchors(state);
  return state;
}

export function startNewRun(
  state: SilkspineState,
  options?: { mode?: RunMode; seed?: number; dateKey?: string; stance?: StanceId }
): void {
  const mode = options?.mode ?? 'standard';
  state.mode = mode;
  state.paused = false;
  state.events = [];
  state.dailyDateKey = null;

  let chosenStance = options?.stance ?? state.save.selectedStance;
  let bonusSeal: string | null = null;

  if (mode === 'daily') {
    const dk = options?.dateKey ?? '2027-01-01';
    const d = dailyScrollForDate(dk);
    state.dailyDateKey = dk;
    state.seed = options?.seed ?? d.seed;
    chosenStance = d.stance;
    bonusSeal = d.bonusSealId;
  } else {
    state.seed = options?.seed ?? ((state.seed + 7919) >>> 0);
  }
  state.rngState = state.seed >>> 0;
  state.stance = chosenStance;
  const st = stanceById(chosenStance);

  state.actIndex = 0;
  state.endlessLoop = 0;
  state.chamberInAct = 1;
  state.act = ACTS[0];
  state.runGold = state.save.upgrades.coin * 35;
  state.runScore = 0;
  state.seals = [];
  state.activeDuals = [];
  state.elapsed = 0;
  state.enemiesDefeatedRun = 0;
  state.secretsFoundRun = 0;
  state.bestComboRun = 0;
  state.cleavesRun = 0;
  state.sealsShatteredRun = 0;

  const maxHp = st.maxHp + state.save.upgrades.vitality;
  state.player.maxHp = maxHp;
  state.player.hp = maxHp;
  state.player.ward = 1;
  state.player.maxWard = 3;
  state.player.combo = 0;
  state.player.comboTimer = 0;
  state.player.lastMonsoonCombo = 0;

  grantSeal(state, st.startSeal);
  if (bonusSeal) grantSeal(state, bonusSeal);

  beginChamber(state, 'combat');
}

export function selectDraftSeal(state: SilkspineState, sealId: string): void {
  if (state.phase !== 'draft' && state.phase !== 'shrine') return;
  grantSeal(state, sealId);
  state.draftChoices = [];
  advanceAfterChamber(state);
}

export function useShrineMend(state: SilkspineState): void {
  if (state.phase !== 'shrine') return;
  state.player.hp = state.player.maxHp;
  state.player.ward = Math.min(state.player.maxWard, state.player.ward + 1);
  state.shrineDone = true;
  advanceAfterChamber(state);
}

export function buyShopOffer(state: SilkspineState, offerId: string): boolean {
  if (state.phase !== 'shop') return false;
  const offer = state.shopOffers.find((o) => o.id === offerId);
  if (!offer || offer.bought || state.runGold < offer.price) return false;
  state.runGold -= offer.price;
  offer.bought = true;
  if (offer.kind === 'seal' && offer.sealId) {
    grantSeal(state, offer.sealId);
  } else if (offer.kind === 'heal') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 3);
  } else if (offer.kind === 'ward') {
    state.player.ward = Math.min(state.player.maxWard, state.player.ward + 2);
  }
  return true;
}

export function leaveShop(state: SilkspineState): void {
  if (state.phase !== 'shop') return;
  advanceAfterChamber(state);
}

export function pickRoute(state: SilkspineState, index: number): void {
  if (state.phase !== 'route') return;
  const choice = state.routeChoices[index] ?? state.routeChoices[0];
  if (!choice) return;
  state.chamberInAct += 1;
  beginChamber(state, choice.kind);
}

export function continueEndlessFromVictory(state: SilkspineState): void {
  if (state.phase !== 'victory') return;
  state.mode = 'endless';
  state.endlessLoop += 1;
  state.actIndex = 0;
  state.chamberInAct = 1;
  state.act = ACTS[0];
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 2);
  beginChamber(state, 'combat');
}

export function buyStanceOrEquip(state: SilkspineState, id: StanceId): { ok: boolean; reason?: string } {
  const st = stanceById(id);
  if (state.save.unlockedStances.includes(id)) {
    state.save.selectedStance = id;
    state.stance = id;
    return { ok: true };
  }
  if (state.save.bankGold < st.cost) return { ok: false, reason: `Need ${st.cost} Gold Leaf` };
  state.save.bankGold -= st.cost;
  state.save.unlockedStances.push(id);
  state.save.selectedStance = id;
  state.stance = id;
  return { ok: true };
}

export function buyAtelierUpgrade(state: SilkspineState, id: keyof AtelierUpgrades): { ok: boolean; reason?: string } {
  const spec = ATELIER_UPGRADES.find((u) => u.id === id);
  if (!spec) return { ok: false, reason: 'Unknown upgrade' };
  const rank = state.save.upgrades[id];
  if (rank >= spec.maxRank) return { ok: false, reason: 'Max rank reached' };
  const cost = spec.baseCost + rank * spec.stepCost;
  if (state.save.bankGold < cost) return { ok: false, reason: `Need ${cost} Gold Leaf` };
  state.save.bankGold -= cost;
  state.save.upgrades[id] += 1;
  return { ok: true };
}

function advanceAfterChamber(state: SilkspineState): void {
  if (hasSeal(state, 'sea-mist')) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
  }
  if (hasSeal(state, 'kintsugi-ward') && state.player.ward < state.player.maxWard) {
    state.player.ward += 1;
  }

  if (state.chamberKind === 'boss') {
    if (state.actIndex + 1 < ACTS.length) {
      state.actIndex += 1;
      state.act = ACTS[state.actIndex];
      state.chamberInAct = 1;
      beginChamber(state, 'combat');
      return;
    }
    finalizeRun(state, true);
    return;
  }

  state.routeChoices = rollRouteChoices(state);
  state.phase = 'route';
}

function finalizeRun(state: SilkspineState, won: boolean): void {
  const actDepth = state.endlessLoop * 4 + state.actIndex + 1;
  const banked = Math.round(state.runGold * 0.65) + (won ? 100 : 18) + state.enemiesDefeatedRun * 3;
  state.save.bankGold += banked;
  if (state.runScore > state.save.bestScore) state.save.bestScore = state.runScore;
  if (actDepth > state.save.bestEndlessAct) state.save.bestEndlessAct = actDepth;
  if (won) state.save.runsCompleted += 1;
  if (state.mode === 'daily' && state.dailyDateKey) {
    const prev = state.save.dailyBestScores[state.dailyDateKey] ?? 0;
    if (state.runScore > prev) state.save.dailyBestScores[state.dailyDateKey] = state.runScore;
  }
  state.phase = won ? 'victory' : 'defeat';
  addEvent(state, { type: won ? 'victory' : 'defeat', x: state.player.x, y: state.player.y, intensity: 1.5 });
}

function computeCleaveDamage(state: SilkspineState): number {
  const st = stanceById(state.stance);
  const upMult = 1 + state.save.upgrades.brush * 0.1;
  const comboMult = hasSeal(state, 'sky-chime')
    ? 1 + Math.min(0.9, state.player.combo * 0.1)
    : 1 + Math.min(0.36, state.player.combo * 0.04);
  const focusMult = state.player.focusBoostReady ? (hasSeal(state, 'focus-well') ? 1.4 : 1.18) : 1.0;
  const speedMult = 1 + Math.min(0.45, Math.hypot(state.player.vx, state.player.vy) / 1400);
  return 34 * st.cleavePower * upMult * comboMult * focusMult * speedMult;
}

function spawnCranes(state: SilkspineState, x: number, y: number, count: number, baseDmg: number, gold = false): void {
  const boosted = hasSeal(state, 'celestial-crane');
  const dmg = Math.round(baseDmg * (boosted ? 1.45 : 1.0));
  const spd = boosted ? 540 : 410;
  for (let i = 0; i < count; i++) {
    if (state.projectiles.length >= 96) state.projectiles.shift();
    const a = (i / Math.max(1, count)) * Math.PI * 2 + nextRand(state) * 0.45;
    state.projectiles.push({
      id: state.nextId++,
      friendly: true,
      kind: 'crane',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: gold ? 11 : 9,
      damage: dmg,
      homing: true,
      pierce: boosted || gold ? 2 : 0,
      age: 0,
      maxAge: 2.3,
      color: gold ? '#ffe066' : '#ff9ec7',
    });
  }
}

function spawnWave(state: SilkspineState, x: number, y: number, angle: number, baseDmg: number, inkWave = false): void {
  const big = hasSeal(state, 'abyssal-surge');
  const spd = inkWave ? 540 : 460;
  if (state.projectiles.length >= 96) state.projectiles.shift();
  state.projectiles.push({
    id: state.nextId++,
    friendly: true,
    kind: 'wave',
    x,
    y,
    vx: Math.cos(angle) * spd,
    vy: Math.sin(angle) * spd,
    radius: (inkWave ? 28 : 20) * (big ? 1.45 : 1.0),
    damage: Math.round(baseDmg * (inkWave ? 1.35 : 1.0)),
    homing: false,
    pierce: 4,
    age: 0,
    maxAge: 1.35,
    color: inkWave ? '#7c6bff' : '#4fd2ff',
  });
  addEvent(state, { type: 'wave', x, y, intensity: inkWave ? 1.2 : 0.8 });
  if (hasDual(state, 'paper-monsoon')) {
    spawnCranes(state, x, y, 2, 18, false);
  }
}

function triggerThunderChain(
  state: SilkspineState,
  originX: number,
  originY: number,
  baseDmg: number,
  jumps: number,
  excludeId = -1,
  depth = 0
): void {
  if (depth > 3) return;
  const totalJumps = jumps + (hasSeal(state, 'eclipse-raijin') ? 3 : 0);
  const hit = new Set<number>(excludeId >= 0 ? [excludeId] : []);
  let cx = originX;
  let cy = originY;
  let jumped = 0;

  for (let j = 0; j < totalJumps; j++) {
    let best: EnemyEntity | null = null;
    let bestD = 390;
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
    jumped++;
    state.lightningArcs.push({
      x1: cx,
      y1: cy,
      x2: best.x,
      y2: best.y,
      age: 0,
      maxAge: 0.28,
      color: '#ffe866',
    });
    damageEnemy(state, best, baseDmg, false, 'thunder', depth + 1);
    if (!best.isBoss) best.stunTimer = Math.max(best.stunTimer, 0.45);
    if (hasSeal(state, 'eclipse-raijin')) {
      state.player.focusMeter = Math.min(1, state.player.focusMeter + 0.2);
    }
    cx = best.x;
    cy = best.y;
  }
  if (jumped > 0) addEvent(state, { type: 'lightning', x: originX, y: originY, intensity: 0.95 });
}

function damageEnemy(
  state: SilkspineState,
  enemy: EnemyEntity,
  rawDamage: number,
  allowCrit: boolean,
  source: 'cleave' | 'silk' | 'crane' | 'wave' | 'ink' | 'thunder' | 'stamp' | 'reflect',
  depth = 0
): void {
  if (!enemy.alive || depth > 4) return;
  let dmg = rawDamage;
  let isCrit = false;

  if (enemy.armored && source === 'cleave' && !hasSeal(state, 'gold-fracture')) {
    dmg *= 0.65;
  }
  if (allowCrit) {
    const critChance = 0.14 + (hasSeal(state, 'gilded-edge') ? 0.28 : 0) + (state.stance === 'eclipse' ? 0.14 : 0);
    if (nextRand(state) < critChance) {
      isCrit = true;
      dmg *= 1.75;
    }
  }

  const finalDmg = Math.max(5, Math.round(dmg));
  enemy.hp -= finalDmg;
  enemy.hitFlash = 0.16;

  state.player.combo += 1;
  state.player.comboTimer = 3.6;
  if (state.player.combo > state.bestComboRun) state.bestComboRun = state.player.combo;

  if (isCrit && hasSeal(state, 'gilded-edge')) {
    state.runGold += 6;
  }

  // Paper Monsoon Dual-Scroll: mend +1 Ward every 12 combo!
  if (
    hasDual(state, 'paper-monsoon') &&
    state.player.combo >= state.player.lastMonsoonCombo + 12 &&
    state.player.ward < state.player.maxWard
  ) {
    state.player.lastMonsoonCombo = state.player.combo;
    state.player.ward += 1;
    addPopup(state, state.player.x, state.player.y - 44, '+1 MONSOON WARD', '#ff9ec7', 1.1);
  }

  addPopup(
    state,
    enemy.x + (nextRand(state) - 0.5) * 26,
    enemy.y - enemy.radius * 0.78,
    isCrit ? `極 ${finalDmg}!` : `${finalDmg}`,
    isCrit ? '#ffe866' : source === 'thunder' ? '#fff080' : source === 'wave' ? '#5be0ff' : source === 'crane' ? '#ffb3d4' : '#fff5e0',
    isCrit ? 1.38 : 1.0
  );
  addEvent(state, { type: isCrit ? 'crit' : 'hit', x: enemy.x, y: enemy.y, intensity: isCrit ? 1.25 : 0.75 });

  // THOUSAND GOLD CRANES Dual-Scroll: Crits burst 5 gilded piercing cranes!
  if (isCrit && hasDual(state, 'thousand-gold-cranes') && source !== 'crane') {
    spawnCranes(state, enemy.x, enemy.y, 5, 22, true);
  }

  // Imperial Gold Hanko: every 4th combo hit stamps a vermilion-gold seal AoE!
  if (hasSeal(state, 'imperial-hanko') && source !== 'stamp' && state.player.combo > 0 && state.player.combo % 4 === 0) {
    addSlashRing(state, enemy.x, enemy.y, 240, '#ffd257', true, '極');
    addEvent(state, { type: 'stamp', x: enemy.x, y: enemy.y, intensity: 1.35, label: 'IMPERIAL HANKO!' });
    // Expire nearby enemy shots safely (deferred compaction!)
    for (const pr of state.projectiles) {
      if (!pr.friendly && Math.hypot(pr.x - enemy.x, pr.y - enemy.y) <= 240) {
        pr.age = pr.maxAge + 1;
      }
    }
    for (const o of state.enemies) {
      if (o.alive && Math.hypot(o.x - enemy.x, o.y - enemy.y) <= 240 + o.radius) {
        damageEnemy(state, o, 55, false, 'stamp', depth + 1);
      }
    }
  }

  // Colossus Phase II Awakening at <= 52% HP!
  if (enemy.isBoss && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.52) {
    enemy.phase = 2;
    enemy.aiState = 'patrol';
    enemy.aiTimer = 0.65;
    state.hitStop = Math.max(state.hitStop, 0.085);
    state.cameraShake = Math.max(state.cameraShake, 0.88);
    state.bannerText = `${enemy.name.toUpperCase()} — PHASE II`;
    state.bannerSubtext = state.act.bossPhase2Line;
    state.bannerTimer = 2.6;
    addSlashRing(state, enemy.x, enemy.y, 270, state.act.accent, true, '破');
    addEvent(state, { type: 'boss_phase2', x: enemy.x, y: enemy.y, intensity: 1.45 });
  }

  // Yokai / Colossus Defeated!
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    state.enemiesDefeatedRun += 1;
    const goldMult = 1 + state.save.upgrades.silk * 0.15;
    state.runGold += Math.round(enemy.goldDrop * goldMult);
    state.runScore += enemy.score + state.player.combo * 18;
    state.hitStop = Math.max(state.hitStop, enemy.isBoss ? 0.12 : 0.045);
    state.cameraShake = Math.max(state.cameraShake, enemy.isBoss ? 1.0 : 0.45);
    addSlashRing(state, enemy.x, enemy.y, enemy.isBoss ? 250 : 95, '#ff5247', true, enemy.isBoss ? '斬' : undefined);
    addEvent(state, { type: enemy.isBoss ? 'boss_ko' : 'ko', x: enemy.x, y: enemy.y, intensity: enemy.isBoss ? 1.6 : 1.0 });

    if (enemy.isBoss && !state.save.defeatedBosses.includes(enemy.bossActIndex)) {
      state.save.defeatedBosses.push(enemy.bossActIndex);
    }

    if (hasSeal(state, 'paper-bloom')) {
      spawnCranes(state, enemy.x, enemy.y, 4, 22, false);
    }
  }
}

function hurtPlayer(state: SilkspineState, amount = 1): void {
  const p = state.player;
  if (p.invulnTimer > 0 || p.cleaveTimer > 0) return;
  p.invulnTimer = 1.05;
  p.hitFlash = 0.25;
  p.combo = 0;
  p.comboTimer = 0;
  p.lastMonsoonCombo = 0;
  state.hitStop = Math.max(state.hitStop, 0.06);
  state.cameraShake = Math.max(state.cameraShake, 0.72);

  if (p.ward > 0) {
    p.ward -= 1;
    addPopup(state, p.x, p.y - 32, 'WARD BLOCK!', '#ffe066', 1.2);
    addSlashRing(state, p.x, p.y, 110, '#ffe066');
  } else {
    p.hp = Math.max(0, p.hp - amount);
    addPopup(state, p.x, p.y - 32, `-${amount} HP`, '#ff5247', 1.22);
  }
  addEvent(state, { type: 'hurt', x: p.x, y: p.y, intensity: 1.0 });

  if (p.hp <= 0) {
    finalizeRun(state, false);
  }
}

function findBestTetherTarget(
  state: SilkspineState,
  aimDirX: number,
  aimDirY: number
): { kind: 'anchor' | 'enemy' | 'secret'; id: number; x: number; y: number } | null {
  const p = state.player;
  const st = stanceById(state.stance);
  const maxRange =
    st.tetherRange * (1 + state.save.upgrades.silk * 0.08) * (hasSeal(state, 'silk-whip') ? 1.2 : 1.0);
  const hasAim = Math.hypot(aimDirX, aimDirY) > 0.12;

  let best: { kind: 'anchor' | 'enemy' | 'secret'; id: number; x: number; y: number } | null = null;
  let bestScore = Infinity;

  const evaluate = (kind: 'anchor' | 'enemy' | 'secret', id: number, tx: number, ty: number, bonus: number) => {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 48 || dist > maxRange) return;
    let alignPenalty = 0;
    if (hasAim) {
      const dot = (dx * aimDirX + dy * aimDirY) / dist;
      alignPenalty = (1 - dot) * 260;
    }
    const score = dist + alignPenalty - bonus;
    if (score < bestScore) {
      bestScore = score;
      best = { kind, id, x: tx, y: ty };
    }
  };

  for (const a of state.anchors) evaluate('anchor', a.id, a.x, a.y, 40);
  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (e.isBoss && e.sealCd <= 0) {
      const sp = bossSealWorldPos(e);
      evaluate('enemy', e.id, sp.x, sp.y, 125);
    } else {
      evaluate('enemy', e.id, e.x, e.y, e.isBoss ? 90 : 55);
    }
  }
  for (const s of state.secrets) {
    if (!s.found) evaluate('secret', s.id, s.x, s.y, 75);
  }
  return best;
}

function launchKintsugiCleave(state: SilkspineState, dirX: number, dirY: number, powerMult = 1.0): void {
  const p = state.player;
  const len = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / len;
  const ny = dirY / len;
  const spdBonus = hasSeal(state, 'loom-sovereign') ? 1.32 : 1.0;
  const launchSpd = (690 + p.cleaveCharge * 250) * powerMult * spdBonus;
  p.vx = nx * launchSpd;
  p.vy = ny * launchSpd;
  p.angle = Math.atan2(ny, nx);
  p.cleaveTimer = (0.34 + (hasSeal(state, 'loom-sovereign') ? 0.18 : 0)) * Math.max(0.85, powerMult);
  p.cleaveCharge = 0;
  p.invulnTimer = Math.max(p.invulnTimer, p.cleaveTimer + 0.08);
  state.cleavesRun += 1;

  addSlashRing(state, p.x, p.y, 118, '#ffd257', false, '斬');
  addEvent(state, { type: 'cleave', x: p.x, y: p.y, intensity: 1.15 });

  // Sumi Afterimage: leave lingering calligraphy blade!
  if (hasSeal(state, 'sumi-afterimage')) {
    if (state.inkBlades.length >= 12) state.inkBlades.shift();
    state.inkBlades.push({
      id: state.nextId++,
      x: p.x,
      y: p.y,
      angle: p.angle,
      radius: hasSeal(state, 'calligraphy-nova') ? 68 : 48,
      damage: 24,
      age: 0,
      maxAge: 2.2,
      tickCd: 0,
    });
  }

  // Crimson Knot: 3 piercing vermilion needles
  if (hasSeal(state, 'crimson-knot')) {
    for (let i = -1; i <= 1; i++) {
      if (state.projectiles.length >= 96) state.projectiles.shift();
      const ang = p.angle + i * 0.22;
      state.projectiles.push({
        id: state.nextId++,
        friendly: true,
        kind: 'silk_needle',
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * 620,
        vy: Math.sin(ang) * 620,
        radius: 8,
        damage: 22,
        homing: true,
        pierce: 1,
        age: 0,
        maxAge: 1.6,
        color: '#ff5247',
      });
    }
  }

  // Hokusai Crest / Ink Tsunami Dual-Scroll!
  if (hasDual(state, 'ink-tsunami')) {
    spawnWave(state, p.x, p.y, p.angle, 34, true);
  } else if (hasSeal(state, 'tidal-release')) {
    spawnWave(state, p.x, p.y, p.angle, 26, false);
  }

  // Spider-Loom Whip pulls nearby small yokai into the slash path
  if (hasSeal(state, 'silk-whip')) {
    for (const e of state.enemies) {
      if (!e.alive || e.isBoss) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < 260 && d > 1) {
        e.vx += ((p.x - e.x) / d) * 210;
        e.vy += ((p.y - e.y) / d) * 210;
      }
    }
  }
}

function updateEnemy(state: SilkspineState, e: EnemyEntity, dt: number): void {
  if (!e.alive) return;
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  e.hitCooldown = Math.max(0, e.hitCooldown - dt);
  if (e.isBoss) {
    e.sealAngle += dt * (e.phase === 2 ? 1.85 : 1.15);
    e.sealCd = Math.max(0, e.sealCd - dt);
  }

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

  const speedMult = e.isBoss ? (e.phase === 2 ? 1.32 : 1.05) : 1.0;

  if (e.aiState === 'patrol') {
    const baseSpd = e.isBoss ? 150 * speedMult : YOKAI_CATALOG[e.yokai as YokaiId].speed;
    const prefY = e.isBoss ? 270 + Math.sin(state.elapsed * 1.4) * 105 : e.hoverY * WORLD_H;
    e.vx += ((dx / dist) * baseSpd - e.vx) * Math.min(1, dt * 2.5);
    e.vy += (((prefY - e.y) * 1.7 + (dy / dist) * 55) - e.vy) * Math.min(1, dt * 2.5);

    if (e.aiTimer <= 0) {
      e.aiState = 'telegraph';
      e.telegraphMax = e.isBoss ? (e.phase === 2 ? 0.68 : 0.88) : 0.74;
      e.aiTimer = e.telegraphMax;
      e.targetX = p.x;
      e.targetY = p.y;
    }
  } else if (e.aiState === 'telegraph') {
    e.vx *= Math.exp(-5 * dt);
    e.vy *= Math.exp(-5 * dt);
    if (e.aiTimer <= 0) {
      e.aiState = 'attack';
      e.aiTimer = e.isBoss ? 0.82 : 0.56;
      const tdx = e.targetX - e.x;
      const tdy = e.targetY - e.y;
      const td = Math.hypot(tdx, tdy) || 1;
      if (e.isBoss || !e.shoots) {
        const lungeSpd = e.isBoss ? (e.phase === 2 ? 420 : 335) : 300;
        e.vx = (tdx / td) * lungeSpd;
        e.vy = (tdy / td) * lungeSpd;
      }
      if (e.shoots) {
        const count = e.isBoss ? (e.phase === 2 ? 7 : 4) : 1;
        const spread = e.isBoss ? 1.55 : 0;
        const baseAng = Math.atan2(tdy, tdx);
        const shotSpd = (e.isBoss ? 255 : 225) * (hasSeal(state, 'abyssal-surge') ? 0.68 : 1.0);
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
            maxAge: 3.5,
            color: e.isBoss ? '#ff4f3b' : '#ff9840',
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
  const pad = e.radius + 18;
  if (e.x < pad) {
    e.x = pad;
    e.vx = Math.abs(e.vx) * 0.7;
  } else if (e.x > WORLD_W - pad) {
    e.x = WORLD_W - pad;
    e.vx = -Math.abs(e.vx) * 0.7;
  }
  const minY = e.isBoss ? 175 : 120;
  const maxY = FLOOR_Y - e.radius - 10;
  if (e.y < minY) {
    e.y = minY;
    e.vy = Math.abs(e.vy) * 0.7;
  } else if (e.y > maxY) {
    e.y = maxY;
    e.vy = -Math.abs(e.vy) * 0.7;
  }
}

export function stepGame(state: SilkspineState, input: InputState, rawDt = FIXED_DT): void {
  state.events = [];
  if (state.paused) return;

  const dtBase = Math.min(0.05, Math.max(0.001, rawDt));
  state.bannerTimer = Math.max(0, state.bannerTimer - dtBase);
  state.enzoLineTimer = Math.max(0, state.enzoLineTimer - dtBase);
  state.cameraShake = Math.max(0, state.cameraShake - dtBase * 2.4);

  if (state.phase !== 'playing') {
    state.elapsed += dtBase;
    for (const a of state.anchors) {
      a.y = a.baseY + Math.sin(state.elapsed * 2.1 + a.phase) * 8;
    }
    return;
  }

  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dtBase);
    return;
  }

  const p = state.player;
  const st = stanceById(state.stance);

  // Ink-Focus Bullet-Time (Shift / Right-Click)
  const focusDrain = hasSeal(state, 'focus-well') ? 0.55 : 0.85;
  const focusRegen = (state.stance === 'crane' ? 0.34 : 0.24) * (hasDual(state, 'calligraphy-tempest') ? 1.85 : 1.0);
  const wantsFocus = Boolean(input.focus) && p.focusMeter > 0.08;
  p.focusActive = wantsFocus;
  if (wantsFocus) {
    p.focusMeter = Math.max(0, p.focusMeter - focusDrain * dtBase);
    p.focusBoostReady = true;
  } else {
    p.focusMeter = Math.min(1, p.focusMeter + focusRegen * dtBase);
  }

  const dt = wantsFocus ? dtBase * 0.35 : dtBase;
  state.elapsed += dt;
  state.chamberElapsed += dt;

  // Bob floating temple lanterns
  for (const a of state.anchors) {
    a.y = a.baseY + Math.sin(state.elapsed * 2.2 + a.phase) * 8;
    a.glow = Math.max(0, a.glow - dt * 2.5);
  }

  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.tetherCooldown = Math.max(0, p.tetherCooldown - dt);
  p.cleaveTimer = Math.max(0, p.cleaveTimer - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  if (p.comboTimer > 0) {
    p.comboTimer = Math.max(0, p.comboTimer - dt);
    if (p.comboTimer === 0) {
      p.combo = 0;
      p.lastMonsoonCombo = 0;
    }
  }

  // Compute steering / aim direction
  let mx = input.moveX;
  let my = input.moveY;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }
  let aimX = mx;
  let aimY = my;
  if (input.aimX != null && input.aimY != null) {
    const adx = input.aimX - p.x;
    const ady = input.aimY - p.y;
    const ad = Math.hypot(adx, ady);
    if (ad > 16) {
      aimX = adx / ad;
      aimY = ady / ad;
    }
  }

  // Dash-Cleave tap (instant Kintsugi lunge even without a swing!)
  if (input.dashTap && p.dashCd <= 0) {
    p.dashCd = 1.25;
    p.tetherActive = false;
    const dx = Math.hypot(aimX, aimY) > 0.1 ? aimX : Math.cos(p.angle);
    const dy = Math.hypot(aimX, aimY) > 0.1 ? aimY : Math.sin(p.angle);
    launchKintsugiCleave(state, dx, dy, 0.96);
    if (hasSeal(state, 'thunder-stamp')) {
      triggerThunderChain(state, p.x, p.y, 32, 2);
    }
  }

  // Fire Silk Tether on press!
  if (input.tether && !p.prevTetherInput && !p.tetherActive && p.tetherCooldown <= 0) {
    const target = findBestTetherTarget(state, aimX, aimY);
    if (target) {
      p.tetherActive = true;
      p.tetherTargetKind = target.kind;
      p.tetherTargetId = target.id;
      p.tetherX = target.x;
      p.tetherY = target.y;
      p.tetherLen = Math.max(85, Math.min(340, Math.hypot(p.x - target.x, p.y - target.y)));
      p.cleaveCharge = Math.max(p.cleaveCharge, 0.28);
      addEvent(state, { type: 'tether', x: target.x, y: target.y, intensity: 0.95 });

      if (target.kind === 'anchor') {
        const anc = state.anchors.find((a) => a.id === target.id);
        if (anc) anc.glow = 1;
      }
      if (hasSeal(state, 'vermilion-thread')) {
        addSlashRing(state, target.x, target.y, 92, '#ff5247');
        for (const e of state.enemies) {
          if (e.alive && Math.hypot(e.x - target.x, e.y - target.y) <= 95 + e.radius) {
            damageEnemy(state, e, 20, false, 'silk');
          }
        }
      }
      if (hasDual(state, 'storm-lantern')) {
        state.lightningArcs.push({
          x1: p.x,
          y1: p.y,
          x2: target.x,
          y2: target.y,
          age: 0,
          maxAge: 0.25,
          color: '#ffe866',
        });
        triggerThunderChain(state, target.x, target.y, 26, 2);
      }
    }
  }

  // Release Silk Tether -> SLINGSHOT KINTSUGI CLEAVE!!
  if (!input.tether && p.tetherActive) {
    p.tetherActive = false;
    p.tetherCooldown = 0.08;
    // Aim slingshot toward nearest enemy if moving loosely, else along momentum + aim!
    let lx = p.vx * 0.65 + aimX * 360;
    let ly = p.vy * 0.65 + aimY * 360;
    if (Math.hypot(lx, ly) < 40) {
      lx = p.tetherX - p.x;
      ly = p.tetherY - p.y;
    }
    launchKintsugiCleave(state, lx, ly, 0.95 + p.cleaveCharge * 0.3);
  }
  p.prevTetherInput = input.tether;

  // Player Movement Physics: Pendulum Swing OR Free Aerial Arc
  if (p.tetherActive) {
    // Track moving enemy/boss/lantern target smoothly
    if (p.tetherTargetKind === 'enemy') {
      const te = state.enemies.find((e) => e.id === p.tetherTargetId && e.alive);
      if (te) {
        const pt = te.isBoss && te.sealCd <= 0 ? bossSealWorldPos(te) : { x: te.x, y: te.y };
        p.tetherX = pt.x;
        p.tetherY = pt.y;
      } else {
        p.tetherActive = false;
      }
    } else if (p.tetherTargetKind === 'anchor') {
      const ta = state.anchors.find((a) => a.id === p.tetherTargetId);
      if (ta) {
        p.tetherX = ta.x;
        p.tetherY = ta.y;
      }
    }

    if (p.tetherActive) {
      const rx = p.x - p.tetherX;
      const ry = p.y - p.tetherY;
      const dist = Math.hypot(rx, ry) || 1;
      const nx = rx / dist;
      const ny = ry / dist;
      // Gently reel inward & build kinetic swing charge!
      p.tetherLen = Math.max(76, Math.min(p.tetherLen, dist) - 165 * dt);
      p.vy += 680 * dt;
      // Tangential swing pump from directional steering!
      const tx = -ny;
      const ty = nx;
      const steerTang = mx * tx + my * ty;
      const pump = (Math.abs(steerTang) > 0.1 ? steerTang : p.vx >= 0 ? 0.6 : -0.6) * 860 * st.swingAccel;
      p.vx += (tx * pump - nx * 320) * dt;
      p.vy += (ty * pump - ny * 320) * dt;

      // Enforce taut silk rope constraint (pure pendulum feel!)
      if (dist > p.tetherLen) {
        p.x = p.tetherX + nx * p.tetherLen;
        p.y = p.tetherY + ny * p.tetherLen;
        const radialVel = p.vx * nx + p.vy * ny;
        if (radialVel > 0) {
          p.vx -= radialVel * nx;
          p.vy -= radialVel * ny;
        }
      }
      const speed = Math.hypot(p.vx, p.vy);
      p.cleaveCharge = Math.min(1, p.cleaveCharge + (0.65 + speed / 900) * dt);
      if (speed > 20) p.angle = Math.atan2(p.vy, p.vx);

      // GILDED THREAD Dual-Scroll: glowing golden rope slices foes & shots touching the line!
      if (hasDual(state, 'gilded-thread')) {
        p.gildedLineTick -= dt;
        if (p.gildedLineTick <= 0) {
          p.gildedLineTick = 0.22;
          for (const e of state.enemies) {
            if (e.alive && distPointToSegment(e.x, e.y, p.x, p.y, p.tetherX, p.tetherY) <= e.radius + 12) {
              damageEnemy(state, e, 24, false, 'silk');
            }
          }
          for (const pr of state.projectiles) {
            if (!pr.friendly && distPointToSegment(pr.x, pr.y, p.x, p.y, p.tetherX, p.tetherY) <= pr.radius + 12) {
              pr.age = pr.maxAge + 1;
            }
          }
        }
      }
    }
  } else {
    // Free aerial & deck movement
    const grav = p.cleaveTimer > 0 ? 180 : 820;
    const accel = p.cleaveTimer > 0 ? 340 : 620 * st.swingAccel;
    p.vx += mx * accel * dt;
    p.vy += (grav + my * 240) * dt;
    p.vx *= Math.exp((p.cleaveTimer > 0 ? -0.35 : -1.1) * dt);
    if (Math.hypot(p.vx, p.vy) > 25) p.angle = Math.atan2(p.vy, p.vx);
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Arena bounds + springy wooden temple eaves floor
  const pad = p.radius + 8;
  if (p.x < pad) {
    p.x = pad;
    p.vx = Math.abs(p.vx) * 0.78;
  } else if (p.x > WORLD_W - pad) {
    p.x = WORLD_W - pad;
    p.vx = -Math.abs(p.vx) * 0.78;
  }
  if (p.y < pad + 56) {
    p.y = pad + 56;
    p.vy = Math.abs(p.vy) * 0.5;
  }
  if (p.y >= FLOOR_Y - p.radius) {
    p.y = FLOOR_Y - p.radius;
    p.onFloor = true;
    // Springy tatami/sea-mist launch if moving downward or pressing Up!
    if (my < -0.25 || p.vy > 280) {
      p.vy = hasSeal(state, 'sea-mist') ? -520 : -430;
      p.onFloor = false;
    } else {
      p.vy = 0;
    }
  } else {
    p.onFloor = false;
  }

  // Hidden Origami Reliquaries (Secrets!)
  for (const sec of state.secrets) {
    if (sec.found) continue;
    sec.pulse += dt * 4;
    if (Math.hypot(p.x - sec.x, p.y - sec.y) <= p.radius + sec.radius + 14) {
      sec.found = true;
      state.secretsFoundRun += 1;
      state.save.secretsFoundTotal += 1;
      const bonus = (hasSeal(state, 'lucky-lotus') ? 2 : 1) * 48;
      state.runGold += bonus;
      state.runScore += 500;
      p.hp = Math.min(p.maxHp, p.hp + 1);
      if (hasSeal(state, 'lucky-lotus') && p.ward < p.maxWard) p.ward += 1;
      addSlashRing(state, sec.x, sec.y, 135, '#ffe066', true, '宝');
      addPopup(state, sec.x, sec.y - 26, `ORIGAMI RELIQUARY! +${bonus} GOLD`, '#ffe875', 1.24);
      state.enzoLine = 'An origami reliquary! Look at all that pure gold leaf, Dora!';
      state.enzoLineTimer = 3.2;
      addEvent(state, { type: 'secret', x: sec.x, y: sec.y, intensity: 1.35 });
    }
  }

  // Update Yokai & Colossi + Resolve Kintsugi Cleave Hits!
  const cleaveRadiusBonus = hasSeal(state, 'calligraphy-nova') ? 1.38 : 1.0;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    updateEnemy(state, e, dt);
    if (!e.alive) continue;

    const cleaving = p.cleaveTimer > 0 || (p.tetherActive && Math.hypot(p.vx, p.vy) > 420);
    const hitRange = (p.radius + e.radius) * (cleaving ? cleaveRadiusBonus : 1.0);
    const dist = Math.hypot(p.x - e.x, p.y - e.y);

    // Check Colossus Orbiting Weak-Point Seal first!
    if (e.isBoss && cleaving && e.sealCd <= 0) {
      const sp = bossSealWorldPos(e);
      if (Math.hypot(p.x - sp.x, p.y - sp.y) <= p.radius + 32 * cleaveRadiusBonus) {
        const sealBonus = hasSeal(state, 'gold-fracture') ? 2.5 : 2.1;
        const dmg = computeCleaveDamage(state) * sealBonus;
        damageEnemy(state, e, dmg, true, 'cleave');
        e.sealCd = 1.65;
        e.stunTimer = Math.max(e.stunTimer, 0.85);
        state.sealsShatteredRun += 1;
        state.hitStop = Math.max(state.hitStop, 0.075);
        state.cameraShake = Math.max(state.cameraShake, 0.9);
        addSlashRing(state, sp.x, sp.y, 175, '#ffe066', true, '破');
        addPopup(state, sp.x, sp.y - 34, '破 SEAL SHATTER!', '#ffe866', 1.45);
        addEvent(state, { type: 'seal_shatter', x: sp.x, y: sp.y, intensity: 1.5 });
        if (hasSeal(state, 'kintsugi-ward') && p.ward < p.maxWard) p.ward += 1;
        if (hasDual(state, 'thousand-gold-cranes')) spawnCranes(state, sp.x, sp.y, 5, 22, true);
        if (hasDual(state, 'paper-monsoon')) spawnWave(state, sp.x, sp.y, p.angle, 30, false);
        // Glorious upward bounce reset so Dora can chain right back onto a lantern!
        p.vy = Math.min(-340, -Math.abs(p.vy) * 0.5 - 240);
        p.focusBoostReady = false;
        p.tetherCooldown = 0;
        continue;
      }
    }

    if (dist < hitRange) {
      if (cleaving && e.hitCooldown <= 0) {
        const dmg = computeCleaveDamage(state);
        damageEnemy(state, e, dmg, true, 'cleave');
        e.hitCooldown = 0.24;
        p.focusBoostReady = false;
        p.tetherCooldown = 0;
        p.airCleaves += 1;
        state.hitStop = Math.max(state.hitStop, 0.042);

        if (hasSeal(state, 'folded-flock')) {
          spawnCranes(state, e.x, e.y, 2, 18, false);
        }
        if (hasSeal(state, 'raijin-drum')) {
          triggerThunderChain(state, e.x, e.y, 26, 2, e.id);
        }

        // Crisp upward aerial rebound so players chain effortlessly in midair!
        const nx = (p.x - e.x) / (dist || 1);
        const ny = (p.y - e.y) / (dist || 1);
        p.vx = nx * 260 + p.vx * 0.4;
        p.vy = Math.min(-260, ny * 220 - 160);
        e.vx -= nx * (e.isBoss ? 65 : 220);
        e.vy -= ny * (e.isBoss ? 65 : 220);
        p.invulnTimer = Math.max(p.invulnTimer, 0.28);
      } else if (!cleaving) {
        hurtPlayer(state, 1);
      }
    }
  }

  // Update Hovering Sumi-e Ink Blades (snapshot iteration!)
  const bladeSnap = state.inkBlades.slice();
  for (const b of bladeSnap) {
    b.age += dt;
    b.tickCd = Math.max(0, b.tickCd - dt);
    if (b.age >= b.maxAge) continue;
    if (b.tickCd <= 0) {
      let hitAny = false;
      for (const e of state.enemies) {
        if (e.alive && Math.hypot(e.x - b.x, e.y - b.y) <= e.radius + b.radius) {
          damageEnemy(state, e, b.damage, false, 'ink');
          hitAny = true;
          if (hasDual(state, 'calligraphy-tempest')) {
            triggerThunderChain(state, b.x, b.y, 22, 1, e.id);
          }
        }
      }
      if (hitAny) b.tickCd = 0.42;
    }
  }
  state.inkBlades = state.inkBlades.filter((b) => b.age < b.maxAge);

  // Update Projectiles (snapshot iteration + deferred compaction = ZERO mid-loop crash bugs!)
  const projSnap = state.projectiles.slice();
  for (const pr of projSnap) {
    if (!pr || pr.age >= pr.maxAge) continue;
    pr.age += dt;
    if (pr.age >= pr.maxAge || pr.x < -60 || pr.x > WORLD_W + 60 || pr.y < -60 || pr.y > WORLD_H + 60) {
      pr.age = pr.maxAge + 1;
      continue;
    }

    if (pr.homing && pr.friendly) {
      let target: EnemyEntity | null = null;
      let bestD = 620;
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
        const spd = Math.hypot(pr.vx, pr.vy) || 420;
        pr.vx += (Math.cos(ang) * spd - pr.vx) * Math.min(1, dt * 8.8);
        pr.vy += (Math.sin(ang) * spd - pr.vy) * Math.min(1, dt * 8.8);
      }
    }

    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    if (pr.friendly) {
      for (const e of state.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius) {
          const src =
            pr.kind === 'wave'
              ? 'wave'
              : pr.kind === 'crane'
                ? 'crane'
                : pr.kind === 'reflected'
                  ? 'reflect'
                  : pr.kind === 'ink_bolt'
                    ? 'ink'
                    : 'silk';
          damageEnemy(state, e, pr.damage, pr.kind === 'reflected' || pr.kind === 'ink_bolt', src);
          if (pr.pierce > 0) {
            pr.pierce -= 1;
          } else {
            pr.age = pr.maxAge + 1;
            break;
          }
        }
      }
    } else {
      // Enemy Orb vs Dora (Kintsugi Cleave PARRIES / ERASES shots!)
      const cleaveParry = p.cleaveTimer > 0;
      const hitR = p.radius + pr.radius + (cleaveParry ? 18 : 0);
      if (Math.hypot(p.x - pr.x, p.y - pr.y) <= hitR) {
        if (cleaveParry) {
          if (hasSeal(state, 'riptide-parry') || p.focusActive) {
            pr.friendly = true;
            pr.kind = 'reflected';
            pr.vx = -pr.vx * 2.1;
            pr.vy = -pr.vy * 2.1;
            pr.damage = 58;
            pr.homing = true;
            pr.color = '#5be0ff';
            state.hitStop = Math.max(state.hitStop, 0.045);
            addPopup(state, p.x, p.y - 36, '返 KINTSUGI PARRY!', '#5be0ff', 1.3);
            addEvent(state, { type: 'parry', x: p.x, y: p.y, intensity: 1.25 });
          } else {
            pr.age = pr.maxAge + 1;
            addPopup(state, pr.x, pr.y - 20, '斬 CUT', '#ffd257', 0.95);
            addEvent(state, { type: 'parry', x: pr.x, y: pr.y, intensity: 0.7 });
          }
          if (hasSeal(state, 'void-scroll')) {
            for (let b = 0; b < 2; b++) {
              if (state.projectiles.length >= 96) state.projectiles.shift();
              state.projectiles.push({
                id: state.nextId++,
                friendly: true,
                kind: 'ink_bolt',
                x: p.x,
                y: p.y,
                vx: Math.cos(p.angle + (b - 0.5) * 0.35) * 640,
                vy: Math.sin(p.angle + (b - 0.5) * 0.35) * 640,
                radius: 10,
                damage: 44,
                homing: true,
                pierce: 2,
                age: 0,
                maxAge: 1.8,
                color: '#c4b8ff',
              });
            }
          }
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
  for (let i = state.slashRings.length - 1; i >= 0; i--) {
    const r = state.slashRings[i];
    r.age += dt;
    r.radius = 14 + (r.maxRadius - 14) * (r.age / r.maxAge);
    if (r.age >= r.maxAge) state.slashRings.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.age += dt;
    pop.y += pop.vy * dt;
    pop.vy *= Math.exp(-2.8 * dt);
    if (pop.age >= pop.maxAge) state.popups.splice(i, 1);
  }

  // Check Scroll Clear!
  if (state.phase === 'playing' && state.enemies.every((e) => !e.alive)) {
    const wasBoss = state.chamberKind === 'boss';
    state.runScore += wasBoss ? 1100 : 280;
    addEvent(state, { type: 'chamber_clear', x: p.x, y: p.y, intensity: 1.2 });

    if (wasBoss && state.actIndex === ACTS.length - 1) {
      finalizeRun(state, true);
      return;
    }

    state.draftChoices = rollSealDraft(state, 3);
    state.phase = 'draft';
    state.bannerText = wasBoss ? `${state.act.bossName} VANQUISHED!` : 'SCROLL CLEARED!';
    state.bannerSubtext = wasBoss ? state.act.bossDefeatLine : 'Claim an Ink-Seal Synergy';
    state.bannerTimer = 2.6;
  }
}
