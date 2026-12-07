/**
 * Game 126 · Bullet Slice — Pure Deterministic Zero-DOM Action Engine
 * Katana ZERO × Superhot 1-hit slow-mo dash-slash & bullet-deflection action.
 * 15 hand-crafted neon rooftop rooms across 3 acts, Dora & Enzo hero swap,
 * shatterable glass, pulsing laser gates, 3-phase Samurai Iron-Beak Boss,
 * automatic 1× real-time cinema replay recorder, and `bullet-slice-v1` persistence.
 */

export const WORLD_W = 960;
export const WORLD_H = 540;
export const DT = 1 / 60;
export const SLOW_MO_SCALE = 0.12;
export const FOCUS_MAX = 100;
export const FOCUS_DRAIN_PER_SEC = 58;
export const DEFLECT_FOCUS_REFUND = 40;
export const KILL_FOCUS_REFUND = 20;
export const DEFLECT_HIT_STOP = 0.085;
export const KILL_HIT_STOP = 0.045;
export const BOSS_PHASE_HIT_STOP = 0.11;
export const PLAYER_RADIUS = 13;
export const SAVE_KEY = 'bullet-slice-v1';

export type HeroId = 'dora' | 'enzo';
export type Rank = 'S' | 'A' | 'B';
export type GamePhase = 'TITLE' | 'PLAYING' | 'DEAD' | 'REPLAY' | 'VICTORY';
export type ActNumber = 1 | 2 | 3;

export type EnemyKind =
  | 'pistol'
  | 'shotgun'
  | 'sniper'
  | 'turret'
  | 'shield'
  | 'boss';

export type BossAttackState = 'idle' | 'telegraph' | 'lunge' | 'volley';

export interface HeroStats {
  id: HeroId;
  name: string;
  title: string;
  dashRange: number;
  deflectRadius: number;
  slashWidth: number;
  focusRegen: number;
  moveSpeed: number;
  dashCooldown: number;
  breaksShield: boolean;
  dualShockwave: boolean;
  shockwaveRadius: number;
}

export const HERO_STATS: Record<HeroId, HeroStats> = {
  dora: {
    id: 'dora',
    name: 'Dora',
    title: 'Rose-Silk Katana',
    dashRange: 340,
    deflectRadius: 56,
    slashWidth: 34,
    focusRegen: 34,
    moveSpeed: 295,
    dashCooldown: 0.16,
    breaksShield: false,
    dualShockwave: false,
    shockwaveRadius: 0,
  },
  enzo: {
    id: 'enzo',
    name: 'Enzo',
    title: 'Azure Twin-Blade',
    dashRange: 275,
    deflectRadius: 42,
    slashWidth: 38,
    focusRegen: 52,
    moveSpeed: 310,
    dashCooldown: 0.14,
    breaksShield: true,
    dualShockwave: true,
    shockwaveRadius: 64,
  },
};

export interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GlassPane {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  shattered: boolean;
}

export interface LaserGate {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  period: number;
  duty: number; // fraction of period ON (e.g. 0.5)
  phase: number; // initial offset in seconds
  isOn: boolean;
  warning: boolean;
}

export interface EnemySpec {
  kind: EnemyKind;
  x: number;
  y: number;
  facing?: number;
}

export interface StageDef {
  number: number; // 1..15
  act: ActNumber;
  actName: string;
  name: string;
  subtitle: string;
  parS: number;
  parA: number;
  playerStart: { x: number; y: number };
  walls: WallRect[];
  glass: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  lasers: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    period: number;
    duty: number;
    phase: number;
  }>;
  enemies: EnemySpec[];
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  hero: HeroId;
  alive: boolean;
  focus: number;
  dashCd: number;
  aiming: boolean;
  aimX: number;
  aimY: number;
  scarf: Array<{ x: number; y: number }>;
  afterimages: Array<{
    x: number;
    y: number;
    facing: number;
    hero: HeroId;
    life: number;
    maxLife: number;
  }>;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facing: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  alertDelay: number;
  fireCd: number;
  aimCharge: number; // 0..1 telegraph
  aimDuration: number;
  burstLeft: number;
  burstTimer: number;
  shieldBroken: boolean;
  invulnTimer: number;
  bossPhase: number; // 1..3
  bossAttackState: BossAttackState;
  bossStateTimer: number;
  bossLungeVx: number;
  bossLungeVy: number;
  bossPatternIdx: number;
  hitFlash: number;
}

export interface BulletState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  team: 'enemy' | 'player';
  kind: 'pistol' | 'shotgun' | 'sniper' | 'turret' | 'feather';
  deflected: boolean;
  shooterId: number;
  life: number;
  trail: Array<{ x: number; y: number }>;
}

export interface SlashArc {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  hero: HeroId;
  shockwave: boolean;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  kind: 'spark' | 'shard' | 'ring' | 'blood' | 'callout';
  text?: string;
  life: number;
  maxLife: number;
}

export interface ReplayEnemySnap {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  facing: number;
  alive: boolean;
  hp: number;
  maxHp: number;
  aimCharge: number;
  shieldBroken: boolean;
  bossPhase: number;
  bossAttackState: BossAttackState;
  hitFlash: number;
}

export interface ReplayBulletSnap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  team: 'enemy' | 'player';
  kind: BulletState['kind'];
  deflected: boolean;
}

export interface ReplaySlashSnap {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  hero: HeroId;
  shockwave: boolean;
  life: number;
  maxLife: number;
}

export interface ReplayParticleSnap {
  x: number;
  y: number;
  size: number;
  color: string;
  kind: Particle['kind'];
  text?: string;
  life: number;
  maxLife: number;
}

export interface ReplayFrame {
  simTime: number;
  px: number;
  py: number;
  pFacing: number;
  pHero: HeroId;
  pAlive: boolean;
  enemies: ReplayEnemySnap[];
  bullets: ReplayBulletSnap[];
  slashes: ReplaySlashSnap[];
  glassShattered: boolean[];
  lasersOn: boolean[];
  particles: ReplayParticleSnap[];
}

export interface DashPreview {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  blockedByWall: boolean;
  hitsActiveLaser: boolean;
  enemyIds: number[];
  deflectBulletIds: number[];
  glassIds: number[];
}

export type GameEvent =
  | { k: 'slowmo_in' }
  | { k: 'slowmo_out' }
  | { k: 'dash_slash'; hero: HeroId; dist: number }
  | { k: 'deflect'; count: number }
  | { k: 'glass_shatter'; count: number }
  | { k: 'enemy_kill'; kind: EnemyKind; combo: number }
  | { k: 'shield_clang' }
  | { k: 'shield_break' }
  | { k: 'laser_zap' }
  | { k: 'gunshot'; kind: BulletState['kind'] }
  | { k: 'boss_phase'; phase: number }
  | { k: 'player_die'; cause: 'bullet' | 'laser' | 'boss' }
  | { k: 'stage_clear'; rank: Rank; stageNumber: number }
  | { k: 'hero_swap'; hero: HeroId };

export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  aimX: number;
  aimY: number;
  aimHold: boolean;
  slashTap: boolean;
  swapHero: boolean;
  restart: boolean;
}

export interface StageRecord {
  cleared: boolean;
  bestTime: number;
  bestRank: Rank;
}

export interface BulletSliceSave {
  version: 1;
  unlockedStage: number;
  stages: Record<number, StageRecord>;
  totalDeflects: number;
  totalKills: number;
  preferredHero: HeroId;
}

export interface BulletSliceGame {
  phase: GamePhase;
  stageIndex: number; // 0..14
  stage: StageDef;
  seed: number;
  rngState: number;
  realTime: number;
  simTime: number;
  timeScale: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeMag: number;
  flashAlpha: number;
  flashColor: string;
  deathTimer: number;
  deathCause: 'bullet' | 'laser' | 'boss' | null;
  player: PlayerState;
  walls: WallRect[];
  glass: GlassPane[];
  lasers: LaserGate[];
  enemies: EnemyState[];
  bullets: BulletState[];
  slashes: SlashArc[];
  particles: Particle[];
  nextId: number;
  killsThisStage: number;
  deflectsThisStage: number;
  combo: number;
  comboTimer: number;
  lastRank: Rank | null;
  prevAimHold: boolean;
  prevSwap: boolean;
  prevRestart: boolean;
  // Automatic 1x Real-Time Replay Recorder
  replayFrames: ReplayFrame[];
  replaySimAccum: number;
  replayIndex: number;
  replayTime: number;
  replayHoldTimer: number;
  // Transient per-step events for audio/UI
  events: GameEvent[];
}

// ============================================================================
// 15 Hand-Crafted Neon Rooftop Rooms across 3 Acts
// ============================================================================

const BORDER_T = 24;

function borderWalls(): WallRect[] {
  return [
    { x: 0, y: 0, w: WORLD_W, h: BORDER_T },
    { x: 0, y: WORLD_H - BORDER_T, w: WORLD_W, h: BORDER_T },
    { x: 0, y: BORDER_T, w: BORDER_T, h: WORLD_H - BORDER_T * 2 },
    {
      x: WORLD_W - BORDER_T,
      y: BORDER_T,
      w: BORDER_T,
      h: WORLD_H - BORDER_T * 2,
    },
  ];
}

export const STAGES: StageDef[] = [
  // ================= ACT I · NEON ALLEYS (Stages 1-5) =================
  {
    number: 1,
    act: 1,
    actName: 'Act I · Neon Alleys',
    name: 'Wet Asphalt',
    subtitle: 'Hold to slow time. Release to dash-slice.',
    parS: 3.5,
    parA: 6.5,
    playerStart: { x: 140, y: 270 },
    walls: [
      { x: 380, y: 120, w: 36, h: 110 },
      { x: 380, y: 310, w: 36, h: 110 },
    ],
    glass: [],
    lasers: [],
    enemies: [
      { kind: 'pistol', x: 650, y: 165, facing: Math.PI },
      { kind: 'pistol', x: 650, y: 375, facing: Math.PI },
    ],
  },
  {
    number: 2,
    act: 1,
    actName: 'Act I · Neon Alleys',
    name: 'Glass Partition',
    subtitle: 'Slice straight through neon glass walls.',
    parS: 4.0,
    parA: 7.5,
    playerStart: { x: 120, y: 270 },
    walls: [
      { x: 340, y: 24, w: 26, h: 150 },
      { x: 340, y: 366, w: 26, h: 150 },
      { x: 610, y: 195, w: 26, h: 150 },
    ],
    glass: [
      { x1: 353, y1: 174, x2: 353, y2: 366 },
      { x1: 623, y1: 24, x2: 623, y2: 195 },
      { x1: 623, y1: 345, x2: 623, y2: 516 },
    ],
    lasers: [],
    enemies: [
      { kind: 'pistol', x: 485, y: 270, facing: Math.PI },
      { kind: 'pistol', x: 780, y: 125, facing: Math.PI },
      { kind: 'pistol', x: 780, y: 415, facing: Math.PI },
    ],
  },
  {
    number: 3,
    act: 1,
    actName: 'Act I · Neon Alleys',
    name: 'Dual Crossfire',
    subtitle: 'Slash incoming bullets to parry them back.',
    parS: 4.5,
    parA: 8.5,
    playerStart: { x: 480, y: 445 },
    walls: [
      { x: 425, y: 220, w: 110, h: 100 },
      { x: 210, y: 160, w: 28, h: 110 },
      { x: 722, y: 160, w: 28, h: 110 },
    ],
    glass: [
      { x1: 238, y1: 270, x2: 425, y2: 270 },
      { x1: 535, y1: 270, x2: 722, y2: 270 },
    ],
    lasers: [],
    enemies: [
      { kind: 'pistol', x: 130, y: 120, facing: 0.4 },
      { kind: 'pistol', x: 830, y: 120, facing: Math.PI - 0.4 },
      { kind: 'pistol', x: 140, y: 380, facing: 0 },
      { kind: 'pistol', x: 820, y: 380, facing: Math.PI },
    ],
  },
  {
    number: 4,
    act: 1,
    actName: 'Act I · Neon Alleys',
    name: 'Turret Corridor',
    subtitle: 'Weave between turret bursts or deflect them home.',
    parS: 5.0,
    parA: 9.0,
    playerStart: { x: 115, y: 270 },
    walls: [
      { x: 270, y: 170, w: 110, h: 30 },
      { x: 270, y: 340, w: 110, h: 30 },
      { x: 540, y: 24, w: 30, h: 140 },
      { x: 540, y: 376, w: 30, h: 140 },
    ],
    glass: [{ x1: 555, y1: 164, x2: 555, y2: 376 }],
    lasers: [],
    enemies: [
      { kind: 'turret', x: 440, y: 110, facing: Math.PI },
      { kind: 'turret', x: 440, y: 430, facing: Math.PI },
      { kind: 'pistol', x: 760, y: 160, facing: Math.PI },
      { kind: 'pistol', x: 760, y: 380, facing: Math.PI },
    ],
  },
  {
    number: 5,
    act: 1,
    actName: 'Act I · Neon Alleys',
    name: 'Sniper Balcony',
    subtitle: 'Watch the white-hot laser lock. Deflect sniper fire!',
    parS: 5.5,
    parA: 9.5,
    playerStart: { x: 110, y: 430 },
    walls: [
      { x: 260, y: 310, w: 32, h: 120 },
      { x: 470, y: 150, w: 32, h: 170 },
      { x: 670, y: 280, w: 32, h: 120 },
    ],
    glass: [
      { x1: 292, y1: 310, x2: 470, y2: 310 },
      { x1: 502, y1: 220, x2: 670, y2: 220 },
    ],
    lasers: [],
    enemies: [
      { kind: 'sniper', x: 845, y: 105, facing: Math.PI },
      { kind: 'sniper', x: 845, y: 435, facing: Math.PI },
      { kind: 'pistol', x: 370, y: 130, facing: Math.PI * 0.7 },
      { kind: 'pistol', x: 585, y: 390, facing: Math.PI },
    ],
  },

  // ================= ACT II · SKY-RAIL EXPRESS (Stages 6-10) =================
  {
    number: 6,
    act: 2,
    actName: 'Act II · Sky-Rail Express',
    name: 'Express Car 04',
    subtitle: 'Shotgun Owls fire 5-pellet fans — prime parry fuel.',
    parS: 5.0,
    parA: 9.0,
    playerStart: { x: 110, y: 270 },
    walls: [
      { x: 24, y: 24, w: 912, h: 66 },
      { x: 24, y: 450, w: 912, h: 66 },
      { x: 350, y: 90, w: 24, h: 115 },
      { x: 620, y: 335, w: 24, h: 115 },
    ],
    glass: [
      { x1: 362, y1: 205, x2: 362, y2: 450 },
      { x1: 632, y1: 90, x2: 632, y2: 335 },
    ],
    lasers: [],
    enemies: [
      { kind: 'shotgun', x: 485, y: 185, facing: Math.PI },
      { kind: 'shotgun', x: 495, y: 365, facing: Math.PI },
      { kind: 'shotgun', x: 810, y: 270, facing: Math.PI },
    ],
  },
  {
    number: 7,
    act: 2,
    actName: 'Act II · Sky-Rail Express',
    name: 'Laser Coupling',
    subtitle: 'Time your dash when the pulsing laser gate drops.',
    parS: 6.0,
    parA: 10.5,
    playerStart: { x: 110, y: 270 },
    walls: [
      { x: 310, y: 24, w: 28, h: 146 },
      { x: 310, y: 370, w: 28, h: 146 },
      { x: 610, y: 24, w: 28, h: 146 },
      { x: 610, y: 370, w: 28, h: 146 },
    ],
    glass: [],
    lasers: [
      { x1: 324, y1: 170, x2: 324, y2: 370, period: 2.2, duty: 0.45, phase: 0 },
      {
        x1: 624,
        y1: 170,
        x2: 624,
        y2: 370,
        period: 2.2,
        duty: 0.45,
        phase: 1.1,
      },
    ],
    enemies: [
      { kind: 'turret', x: 470, y: 100, facing: Math.PI * 0.7 },
      { kind: 'pistol', x: 470, y: 425, facing: Math.PI },
      { kind: 'sniper', x: 830, y: 145, facing: Math.PI },
      { kind: 'pistol', x: 800, y: 390, facing: Math.PI },
    ],
  },
  {
    number: 8,
    act: 2,
    actName: 'Act II · Sky-Rail Express',
    name: 'Iron Phalanx',
    subtitle:
      'Armored Shields block frontal slices. Flank, deflect, or [Q] Enzo!',
    parS: 6.0,
    parA: 10.5,
    playerStart: { x: 120, y: 270 },
    walls: [
      { x: 390, y: 175, w: 34, h: 190 },
      { x: 680, y: 95, w: 34, h: 110 },
      { x: 680, y: 335, w: 34, h: 110 },
    ],
    glass: [
      { x1: 407, y1: 24, x2: 407, y2: 175 },
      { x1: 407, y1: 365, x2: 407, y2: 516 },
    ],
    lasers: [],
    enemies: [
      { kind: 'shield', x: 540, y: 185, facing: Math.PI },
      { kind: 'shield', x: 540, y: 355, facing: Math.PI },
      { kind: 'pistol', x: 820, y: 145, facing: Math.PI },
      { kind: 'pistol', x: 820, y: 395, facing: Math.PI },
    ],
  },
  {
    number: 9,
    act: 2,
    actName: 'Act II · Sky-Rail Express',
    name: 'Ricochet Ambush',
    subtitle: 'Surrounded in the observation lounge. Turn their fire around.',
    parS: 6.5,
    parA: 11.5,
    playerStart: { x: 480, y: 270 },
    walls: [
      { x: 255, y: 150, w: 32, h: 90 },
      { x: 255, y: 300, w: 32, h: 90 },
      { x: 673, y: 150, w: 32, h: 90 },
      { x: 673, y: 300, w: 32, h: 90 },
    ],
    glass: [
      { x1: 287, y1: 150, x2: 673, y2: 150 },
      { x1: 287, y1: 390, x2: 673, y2: 390 },
    ],
    lasers: [],
    enemies: [
      { kind: 'shotgun', x: 135, y: 120, facing: 0.3 },
      { kind: 'shotgun', x: 825, y: 420, facing: Math.PI + 0.3 },
      { kind: 'sniper', x: 830, y: 105, facing: Math.PI - 0.3 },
      { kind: 'sniper', x: 130, y: 435, facing: -0.3 },
      { kind: 'shield', x: 480, y: 80, facing: Math.PI * 0.5 },
    ],
  },
  {
    number: 10,
    act: 2,
    actName: 'Act II · Sky-Rail Express',
    name: 'Sky-Rail Rush',
    subtitle:
      'Clear the locomotive before the express reaches Penthouse Tower.',
    parS: 7.5,
    parA: 13.0,
    playerStart: { x: 95, y: 270 },
    walls: [
      { x: 24, y: 24, w: 912, h: 44 },
      { x: 24, y: 472, w: 912, h: 44 },
      { x: 300, y: 68, w: 26, h: 120 },
      { x: 300, y: 352, w: 26, h: 120 },
      { x: 600, y: 190, w: 26, h: 160 },
    ],
    glass: [
      { x1: 613, y1: 68, x2: 613, y2: 190 },
      { x1: 613, y1: 350, x2: 613, y2: 472 },
    ],
    lasers: [
      {
        x1: 313,
        y1: 188,
        x2: 313,
        y2: 352,
        period: 2.3,
        duty: 0.42,
        phase: 0.2,
      },
    ],
    enemies: [
      { kind: 'pistol', x: 215, y: 135, facing: Math.PI },
      { kind: 'shotgun', x: 455, y: 165, facing: Math.PI },
      { kind: 'shield', x: 465, y: 365, facing: Math.PI },
      { kind: 'turret', x: 750, y: 125, facing: Math.PI },
      { kind: 'sniper', x: 845, y: 270, facing: Math.PI },
      { kind: 'shotgun', x: 755, y: 405, facing: Math.PI },
    ],
  },

  // ================= ACT III · IRON-BEAK'S PENTHOUSE (Stages 11-15) =================
  {
    number: 11,
    act: 3,
    actName: "Act III · Iron-Beak's Penthouse",
    name: 'Elite Crossfire',
    subtitle: 'Penthouse foyer. Zero cover stays safe for long.',
    parS: 7.0,
    parA: 12.5,
    playerStart: { x: 110, y: 270 },
    walls: [
      { x: 280, y: 135, w: 50, h: 50 },
      { x: 280, y: 355, w: 50, h: 50 },
      { x: 560, y: 235, w: 50, h: 70 },
    ],
    glass: [
      { x1: 330, y1: 160, x2: 560, y2: 235 },
      { x1: 330, y1: 380, x2: 560, y2: 305 },
    ],
    lasers: [],
    enemies: [
      { kind: 'shotgun', x: 440, y: 115, facing: Math.PI },
      { kind: 'shotgun', x: 440, y: 425, facing: Math.PI },
      { kind: 'turret', x: 730, y: 120, facing: Math.PI },
      { kind: 'turret', x: 730, y: 420, facing: Math.PI },
      { kind: 'sniper', x: 855, y: 195, facing: Math.PI },
      { kind: 'sniper', x: 855, y: 345, facing: Math.PI },
    ],
  },
  {
    number: 12,
    act: 3,
    actName: "Act III · Iron-Beak's Penthouse",
    name: 'Glass Labyrinth',
    subtitle: 'Shatter the entire hall in one seamless chain.',
    parS: 7.5,
    parA: 13.0,
    playerStart: { x: 105, y: 115 },
    walls: [
      { x: 270, y: 170, w: 28, h: 28 },
      { x: 270, y: 342, w: 28, h: 28 },
      { x: 520, y: 170, w: 28, h: 28 },
      { x: 520, y: 342, w: 28, h: 28 },
      { x: 730, y: 256, w: 28, h: 28 },
    ],
    glass: [
      { x1: 284, y1: 24, x2: 284, y2: 170 },
      { x1: 284, y1: 198, x2: 284, y2: 342 },
      { x1: 284, y1: 370, x2: 284, y2: 516 },
      { x1: 534, y1: 24, x2: 534, y2: 170 },
      { x1: 534, y1: 198, x2: 534, y2: 342 },
      { x1: 534, y1: 370, x2: 534, y2: 516 },
    ],
    lasers: [],
    enemies: [
      { kind: 'pistol', x: 170, y: 430, facing: 0 },
      { kind: 'shotgun', x: 405, y: 120, facing: Math.PI },
      { kind: 'shield', x: 405, y: 270, facing: Math.PI },
      { kind: 'pistol', x: 405, y: 430, facing: Math.PI },
      { kind: 'shield', x: 645, y: 185, facing: Math.PI },
      { kind: 'shotgun', x: 645, y: 375, facing: Math.PI },
      { kind: 'pistol', x: 840, y: 270, facing: Math.PI },
    ],
  },
  {
    number: 13,
    act: 3,
    actName: "Act III · Iron-Beak's Penthouse",
    name: 'Laser Gauntlet',
    subtitle: 'Three staggered security beams guard the inner vault.',
    parS: 8.0,
    parA: 14.0,
    playerStart: { x: 95, y: 270 },
    walls: [
      { x: 255, y: 24, w: 26, h: 140 },
      { x: 255, y: 376, w: 26, h: 140 },
      { x: 485, y: 24, w: 26, h: 140 },
      { x: 485, y: 376, w: 26, h: 140 },
      { x: 705, y: 24, w: 26, h: 140 },
      { x: 705, y: 376, w: 26, h: 140 },
    ],
    glass: [],
    lasers: [
      { x1: 268, y1: 164, x2: 268, y2: 376, period: 2.2, duty: 0.42, phase: 0 },
      {
        x1: 498,
        y1: 164,
        x2: 498,
        y2: 376,
        period: 2.2,
        duty: 0.42,
        phase: 0.75,
      },
      {
        x1: 718,
        y1: 164,
        x2: 718,
        y2: 376,
        period: 2.2,
        duty: 0.42,
        phase: 1.5,
      },
    ],
    enemies: [
      { kind: 'turret', x: 380, y: 105, facing: Math.PI },
      { kind: 'shotgun', x: 380, y: 425, facing: Math.PI },
      { kind: 'shotgun', x: 605, y: 135, facing: Math.PI },
      { kind: 'turret', x: 605, y: 410, facing: Math.PI },
      { kind: 'sniper', x: 845, y: 150, facing: Math.PI },
      { kind: 'sniper', x: 845, y: 390, facing: Math.PI },
    ],
  },
  {
    number: 14,
    act: 3,
    actName: "Act III · Iron-Beak's Penthouse",
    name: 'Honor Guard Ring',
    subtitle: "Iron-Beak's elite dojo ring. Break the shields, own the center.",
    parS: 8.5,
    parA: 14.5,
    playerStart: { x: 110, y: 270 },
    walls: [
      { x: 430, y: 120, w: 100, h: 24 },
      { x: 430, y: 396, w: 100, h: 24 },
      { x: 270, y: 230, w: 24, h: 80 },
      { x: 666, y: 230, w: 24, h: 80 },
    ],
    glass: [
      { x1: 294, y1: 230, x2: 430, y2: 144 },
      { x1: 294, y1: 310, x2: 430, y2: 396 },
      { x1: 666, y1: 230, x2: 530, y2: 144 },
      { x1: 666, y1: 310, x2: 530, y2: 396 },
    ],
    lasers: [],
    enemies: [
      { kind: 'shield', x: 415, y: 270, facing: Math.PI },
      { kind: 'shield', x: 545, y: 205, facing: Math.PI },
      { kind: 'shield', x: 545, y: 335, facing: Math.PI },
      { kind: 'shotgun', x: 480, y: 72, facing: Math.PI * 0.5 },
      { kind: 'shotgun', x: 480, y: 468, facing: -Math.PI * 0.5 },
      { kind: 'sniper', x: 840, y: 115, facing: Math.PI },
      { kind: 'sniper', x: 840, y: 425, facing: Math.PI },
    ],
  },
  {
    number: 15,
    act: 3,
    actName: "Act III · Iron-Beak's Penthouse",
    name: 'Samurai Iron-Beak',
    subtitle: '3-Phase Rooftop Duel — Deflect steel feathers & strike!',
    parS: 14.0,
    parA: 24.0,
    playerStart: { x: 165, y: 270 },
    walls: [
      { x: 330, y: 120, w: 32, h: 32 },
      { x: 330, y: 388, w: 32, h: 32 },
      { x: 600, y: 120, w: 32, h: 32 },
      { x: 600, y: 388, w: 32, h: 32 },
    ],
    glass: [
      { x1: 346, y1: 152, x2: 346, y2: 388 },
      { x1: 616, y1: 152, x2: 616, y2: 388 },
    ],
    lasers: [
      { x1: 346, y1: 24, x2: 346, y2: 120, period: 3.0, duty: 0.4, phase: 0.4 },
      {
        x1: 346,
        y1: 420,
        x2: 346,
        y2: 516,
        period: 3.0,
        duty: 0.4,
        phase: 1.9,
      },
    ],
    enemies: [{ kind: 'boss', x: 775, y: 270, facing: Math.PI }],
  },
];

// ============================================================================
// Deterministic PRNG & Geometry Helpers
// ============================================================================

function nextRand(g: BulletSliceGame): number {
  let x = g.rngState | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  g.rngState = x || 1;
  return ((x >>> 0) % 100000) / 100000;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function normAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function distPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  const qpx = cx - ax;
  const qpy = cy - ay;
  if (Math.abs(denom) < 1e-6) {
    // Collinear check via distance
    return (
      distPointToSegment(cx, cy, ax, ay, bx, by) < 2 ||
      distPointToSegment(dx, dy, ax, ay, bx, by) < 2
    );
  }
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function segmentHitsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: WallRect,
  pad = 0,
): boolean {
  const minX = r.x - pad;
  const minY = r.y - pad;
  const maxX = r.x + r.w + pad;
  const maxY = r.y + r.h + pad;

  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const checks: Array<[number, number]> = [
    [-dx, x1 - minX],
    [dx, maxX - x1],
    [-dy, y1 - minY],
    [dy, maxY - y1],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

function circleHitsRect(
  cx: number,
  cy: number,
  r: number,
  rect: WallRect,
): boolean {
  const nearestX = clamp(cx, rect.x, rect.x + rect.w);
  const nearestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < r * r;
}

function resolveCircleWalls(
  x: number,
  y: number,
  radius: number,
  walls: WallRect[],
  glass: GlassPane[],
): { x: number; y: number } {
  let nx = clamp(x, BORDER_T + radius, WORLD_W - BORDER_T - radius);
  let ny = clamp(y, BORDER_T + radius, WORLD_H - BORDER_T - radius);

  for (let pass = 0; pass < 2; pass++) {
    for (const w of walls) {
      const nearestX = clamp(nx, w.x, w.x + w.w);
      const nearestY = clamp(ny, w.y, w.y + w.h);
      const dx = nx - nearestX;
      const dy = ny - nearestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          nx += (dx / dist) * push;
          ny += (dy / dist) * push;
        } else {
          // Inside rect center: push out nearest edge
          const left = Math.abs(nx - w.x);
          const right = Math.abs(w.x + w.w - nx);
          const top = Math.abs(ny - w.y);
          const bottom = Math.abs(w.y + w.h - ny);
          const m = Math.min(left, right, top, bottom);
          if (m === left) nx = w.x - radius;
          else if (m === right) nx = w.x + w.w + radius;
          else if (m === top) ny = w.y - radius;
          else ny = w.y + w.h + radius;
        }
      }
    }

    // Unshattered glass blocks normal walking (but dash slices right through!)
    for (const pane of glass) {
      if (pane.shattered) continue;
      const d = distPointToSegment(nx, ny, pane.x1, pane.y1, pane.x2, pane.y2);
      const minD = radius + 4;
      if (d < minD) {
        const dx = pane.x2 - pane.x1;
        const dy = pane.y2 - pane.y1;
        const lenSq = dx * dx + dy * dy;
        const t =
          lenSq > 1e-6
            ? clamp(((nx - pane.x1) * dx + (ny - pane.y1) * dy) / lenSq, 0, 1)
            : 0;
        const px = pane.x1 + dx * t;
        const py = pane.y1 + dy * t;
        const vx = nx - px;
        const vy = ny - py;
        const len = Math.hypot(vx, vy);
        if (len > 1e-5) {
          nx += (vx / len) * (minD - d);
          ny += (vy / len) * (minD - d);
        }
      }
    }
  }

  return {
    x: clamp(nx, BORDER_T + radius, WORLD_W - BORDER_T - radius),
    y: clamp(ny, BORDER_T + radius, WORLD_H - BORDER_T - radius),
  };
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  walls: WallRect[],
): boolean {
  for (const w of walls) {
    if (segmentHitsRect(x1, y1, x2, y2, w, 0)) return false;
  }
  return true;
}

// ============================================================================
// Save & Rank Persistence (`bullet-slice-v1`)
// ============================================================================

export function computeRank(stage: StageDef, simTime: number): Rank {
  if (simTime <= stage.parS) return 'S';
  if (simTime <= stage.parA) return 'A';
  return 'B';
}

function rankOrder(r: Rank): number {
  return r === 'S' ? 3 : r === 'A' ? 2 : 1;
}

export function freshSave(): BulletSliceSave {
  return {
    version: 1,
    unlockedStage: 1,
    stages: {},
    totalDeflects: 0,
    totalKills: 0,
    preferredHero: 'dora',
  };
}

export function parseSave(raw: string | null | undefined): BulletSliceSave {
  if (!raw) return freshSave();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return freshSave();
    const obj = parsed as Record<string, unknown>;
    const base = freshSave();
    if (
      typeof obj.unlockedStage === 'number' &&
      Number.isFinite(obj.unlockedStage)
    ) {
      base.unlockedStage = clamp(
        Math.floor(obj.unlockedStage),
        1,
        STAGES.length,
      );
    }
    if (typeof obj.totalDeflects === 'number' && obj.totalDeflects >= 0) {
      base.totalDeflects = Math.floor(obj.totalDeflects);
    }
    if (typeof obj.totalKills === 'number' && obj.totalKills >= 0) {
      base.totalKills = Math.floor(obj.totalKills);
    }
    if (obj.preferredHero === 'dora' || obj.preferredHero === 'enzo') {
      base.preferredHero = obj.preferredHero;
    }
    if (obj.stages && typeof obj.stages === 'object') {
      const stObj = obj.stages as Record<string, unknown>;
      for (const [k, v] of Object.entries(stObj)) {
        const num = Number(k);
        if (!Number.isInteger(num) || num < 1 || num > STAGES.length) continue;
        if (!v || typeof v !== 'object') continue;
        const rec = v as Record<string, unknown>;
        const rank: Rank =
          rec.bestRank === 'S' || rec.bestRank === 'A' || rec.bestRank === 'B'
            ? rec.bestRank
            : 'B';
        const bestTime =
          typeof rec.bestTime === 'number' &&
          Number.isFinite(rec.bestTime) &&
          rec.bestTime > 0
            ? rec.bestTime
            : 99;
        base.stages[num] = {
          cleared: Boolean(rec.cleared),
          bestTime,
          bestRank: rank,
        };
      }
    }
    return base;
  } catch {
    return freshSave();
  }
}

export function recordStageClear(
  save: BulletSliceSave,
  stageNumber: number,
  simTime: number,
  rank: Rank,
  deflects: number,
  kills: number,
  hero: HeroId,
): BulletSliceSave {
  const prev = save.stages[stageNumber];
  const roundedTime = Math.round(simTime * 100) / 100;
  const bestTime = prev ? Math.min(prev.bestTime, roundedTime) : roundedTime;
  const bestRank =
    prev && rankOrder(prev.bestRank) > rankOrder(rank) ? prev.bestRank : rank;

  return {
    version: 1,
    unlockedStage: clamp(
      Math.max(save.unlockedStage, stageNumber + 1),
      1,
      STAGES.length,
    ),
    stages: {
      ...save.stages,
      [stageNumber]: {
        cleared: true,
        bestTime,
        bestRank,
      },
    },
    totalDeflects: save.totalDeflects + Math.max(0, deflects),
    totalKills: save.totalKills + Math.max(0, kills),
    preferredHero: hero,
  };
}

// ============================================================================
// Construction & Stage Lifecycle
// ============================================================================

export function emptyInput(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    aimX: WORLD_W * 0.6,
    aimY: WORLD_H * 0.5,
    aimHold: false,
    slashTap: false,
    swapHero: false,
    restart: false,
  };
}

function makeEnemy(id: number, spec: EnemySpec, idx: number): EnemyState {
  const isBoss = spec.kind === 'boss';
  const radius = isBoss ? 22 : spec.kind === 'shield' ? 16 : 14;
  const aimDuration =
    spec.kind === 'sniper'
      ? 1.05
      : spec.kind === 'shotgun'
        ? 0.68
        : spec.kind === 'turret'
          ? 0.42
          : spec.kind === 'shield'
            ? 0.62
            : 0.54;
  return {
    id,
    kind: spec.kind,
    x: spec.x,
    y: spec.y,
    vx: 0,
    vy: 0,
    radius,
    facing: spec.facing ?? Math.PI,
    alive: true,
    hp: isBoss ? 3 : 1,
    maxHp: isBoss ? 3 : 1,
    alertDelay: 0.45 + (idx % 4) * 0.14,
    fireCd: isBoss ? 0.5 : 0.35 + (idx % 3) * 0.18,
    aimCharge: 0,
    aimDuration,
    burstLeft: 0,
    burstTimer: 0,
    shieldBroken: false,
    invulnTimer: 0,
    bossPhase: 1,
    bossAttackState: 'idle',
    bossStateTimer: 0.55,
    bossLungeVx: 0,
    bossLungeVy: 0,
    bossPatternIdx: 0,
    hitFlash: 0,
  };
}

function buildStageObjects(
  stage: StageDef,
  hero: HeroId,
  startId: number,
): {
  player: PlayerState;
  walls: WallRect[];
  glass: GlassPane[];
  lasers: LaserGate[];
  enemies: EnemyState[];
  nextId: number;
} {
  let id = startId;
  const scarf = Array.from({ length: 7 }, () => ({
    x: stage.playerStart.x,
    y: stage.playerStart.y,
  }));
  const player: PlayerState = {
    x: stage.playerStart.x,
    y: stage.playerStart.y,
    vx: 0,
    vy: 0,
    facing: 0,
    hero,
    alive: true,
    focus: FOCUS_MAX,
    dashCd: 0,
    aiming: false,
    aimX: stage.playerStart.x + 140,
    aimY: stage.playerStart.y,
    scarf,
    afterimages: [],
  };

  const walls = [...borderWalls(), ...stage.walls.map((w) => ({ ...w }))];
  const glass: GlassPane[] = stage.glass.map((gl) => ({
    id: id++,
    x1: gl.x1,
    y1: gl.y1,
    x2: gl.x2,
    y2: gl.y2,
    shattered: false,
  }));
  const lasers: LaserGate[] = stage.lasers.map((ls) => ({
    id: id++,
    x1: ls.x1,
    y1: ls.y1,
    x2: ls.x2,
    y2: ls.y2,
    period: ls.period,
    duty: ls.duty,
    phase: ls.phase,
    isOn: false,
    warning: false,
  }));
  const enemies: EnemyState[] = stage.enemies.map((spec, idx) =>
    makeEnemy(id++, spec, idx),
  );

  // Sync initial laser state at simTime = 0
  for (const ls of lasers) {
    const t = ((ls.phase % ls.period) + ls.period) % ls.period;
    const onDur = ls.period * ls.duty;
    ls.isOn = t < onDur;
    ls.warning = !ls.isOn && ls.period - t < 0.32;
  }

  return { player, walls, glass, lasers, enemies, nextId: id };
}

export function newGame(
  stageNumber = 1,
  hero: HeroId = 'dora',
  seed = 12601,
): BulletSliceGame {
  const stageIndex = clamp(stageNumber - 1, 0, STAGES.length - 1);
  const stage = STAGES[stageIndex];
  const built = buildStageObjects(stage, hero, 1);
  return {
    phase: 'TITLE',
    stageIndex,
    stage,
    seed,
    rngState: seed || 12601,
    realTime: 0,
    simTime: 0,
    timeScale: 1,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    deathTimer: 0,
    deathCause: null,
    player: built.player,
    walls: built.walls,
    glass: built.glass,
    lasers: built.lasers,
    enemies: built.enemies,
    bullets: [],
    slashes: [],
    particles: [],
    nextId: built.nextId,
    killsThisStage: 0,
    deflectsThisStage: 0,
    combo: 0,
    comboTimer: 0,
    lastRank: null,
    prevAimHold: false,
    prevSwap: false,
    prevRestart: false,
    replayFrames: [],
    replaySimAccum: 0,
    replayIndex: 0,
    replayTime: 0,
    replayHoldTimer: 0,
    events: [],
  };
}

export function loadStage(
  g: BulletSliceGame,
  stageNumber: number,
  hero?: HeroId,
  phase: GamePhase = 'PLAYING',
): void {
  const idx = clamp(stageNumber - 1, 0, STAGES.length - 1);
  const stage = STAGES[idx];
  const useHero = hero ?? g.player.hero;
  const built = buildStageObjects(stage, useHero, 1);

  g.phase = phase;
  g.stageIndex = idx;
  g.stage = stage;
  g.rngState = (g.seed + stage.number * 7919) | 0 || 12601;
  g.simTime = 0;
  g.timeScale = 1;
  g.hitStopTimer = 0;
  g.shakeTimer = 0;
  g.shakeMag = 0;
  g.flashAlpha = 0;
  g.deathTimer = 0;
  g.deathCause = null;
  g.player = built.player;
  g.walls = built.walls;
  g.glass = built.glass;
  g.lasers = built.lasers;
  g.enemies = built.enemies;
  g.bullets = [];
  g.slashes = [];
  g.particles = [];
  g.nextId = built.nextId;
  g.killsThisStage = 0;
  g.deflectsThisStage = 0;
  g.combo = 0;
  g.comboTimer = 0;
  g.lastRank = null;
  g.prevAimHold = false;
  g.prevSwap = false;
  g.prevRestart = false;
  g.replayFrames = [];
  g.replaySimAccum = 0;
  g.replayIndex = 0;
  g.replayTime = 0;
  g.replayHoldTimer = 0;
  g.events = [];

  recordReplaySnapshot(g);
}

export function restartStage(g: BulletSliceGame): void {
  loadStage(g, g.stage.number, g.player.hero, 'PLAYING');
}

export function swapHero(g: BulletSliceGame): void {
  g.player.hero = g.player.hero === 'dora' ? 'enzo' : 'dora';
  g.events.push({ k: 'hero_swap', hero: g.player.hero });
}

export function advanceFromReplay(g: BulletSliceGame): void {
  if (g.phase !== 'REPLAY') return;
  if (g.stageIndex + 1 < STAGES.length) {
    loadStage(g, g.stage.number + 1, g.player.hero, 'PLAYING');
  } else {
    g.phase = 'VICTORY';
  }
}

// ============================================================================
// Dash Trajectory Preview & Execution
// ============================================================================

export function computeDashPreview(
  g: BulletSliceGame,
  aimX: number,
  aimY: number,
): DashPreview {
  const p = g.player;
  const stats = HERO_STATS[p.hero];
  const dx = aimX - p.x;
  const dy = aimY - p.y;
  const rawDist = Math.hypot(dx, dy);
  const angle = rawDist > 1e-4 ? Math.atan2(dy, dx) : p.facing;
  const targetDist = Math.min(Math.max(rawDist, 48), stats.dashRange);

  const ux = Math.cos(angle);
  const uy = Math.sin(angle);

  // March along ray in 4px steps, stopping cleanly before any solid wall
  const stepSize = 4;
  let safeDist = 0;
  let blockedByWall = false;

  for (let d = stepSize; d <= targetDist; d += stepSize) {
    const tx = p.x + ux * d;
    const ty = p.y + uy * d;
    let hit = false;
    for (const w of g.walls) {
      if (circleHitsRect(tx, ty, PLAYER_RADIUS - 1, w)) {
        hit = true;
        break;
      }
    }
    if (hit) {
      blockedByWall = true;
      break;
    }
    safeDist = d;
  }

  // Fine-tune last few pixels if not blocked
  if (!blockedByWall && safeDist < targetDist) {
    const tx = p.x + ux * targetDist;
    const ty = p.y + uy * targetDist;
    let hit = false;
    for (const w of g.walls) {
      if (circleHitsRect(tx, ty, PLAYER_RADIUS - 1, w)) {
        hit = true;
        break;
      }
    }
    if (!hit) safeDist = targetDist;
    else blockedByWall = true;
  }

  const x1 = clamp(
    p.x + ux * safeDist,
    BORDER_T + PLAYER_RADIUS,
    WORLD_W - BORDER_T - PLAYER_RADIUS,
  );
  const y1 = clamp(
    p.y + uy * safeDist,
    BORDER_T + PLAYER_RADIUS,
    WORLD_H - BORDER_T - PLAYER_RADIUS,
  );

  let hitsActiveLaser = false;
  for (const ls of g.lasers) {
    if (!ls.isOn) continue;
    if (segmentsIntersect(p.x, p.y, x1, y1, ls.x1, ls.y1, ls.x2, ls.y2)) {
      hitsActiveLaser = true;
      break;
    }
  }

  const glassIds: number[] = [];
  for (const gl of g.glass) {
    if (gl.shattered) continue;
    if (segmentsIntersect(p.x, p.y, x1, y1, gl.x1, gl.y1, gl.x2, gl.y2)) {
      glassIds.push(gl.id);
    }
  }

  const enemyIds: number[] = [];
  for (const e of g.enemies) {
    if (!e.alive) continue;
    const dSeg = distPointToSegment(e.x, e.y, p.x, p.y, x1, y1);
    const dEnd = Math.hypot(e.x - x1, e.y - y1);
    const hitSeg = dSeg <= e.radius + stats.slashWidth * 0.58;
    const hitWave =
      stats.dualShockwave && dEnd <= stats.shockwaveRadius + e.radius;
    if (hitSeg || hitWave) {
      enemyIds.push(e.id);
    }
  }

  const deflectBulletIds: number[] = [];
  for (const b of g.bullets) {
    if (b.team !== 'enemy') continue;
    const dSeg = distPointToSegment(b.x, b.y, p.x, p.y, x1, y1);
    const dEnd = Math.hypot(b.x - x1, b.y - y1);
    if (
      dSeg <= stats.deflectRadius + b.radius ||
      (stats.dualShockwave && dEnd <= stats.shockwaveRadius + b.radius)
    ) {
      deflectBulletIds.push(b.id);
    }
  }

  return {
    x0: p.x,
    y0: p.y,
    x1,
    y1,
    blockedByWall,
    hitsActiveLaser,
    enemyIds,
    deflectBulletIds,
    glassIds,
  };
}

function spawnParticles(
  g: BulletSliceGame,
  x: number,
  y: number,
  count: number,
  color: string,
  kind: Particle['kind'],
  speedMin: number,
  speedMax: number,
  sizeMin: number,
  sizeMax: number,
  life: number,
  baseAngle?: number,
  spread = Math.PI * 2,
): void {
  for (let i = 0; i < count; i++) {
    const ang =
      baseAngle !== undefined
        ? baseAngle + (nextRand(g) - 0.5) * spread
        : nextRand(g) * Math.PI * 2;
    const spd = speedMin + nextRand(g) * (speedMax - speedMin);
    g.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: sizeMin + nextRand(g) * (sizeMax - sizeMin),
      color,
      kind,
      life,
      maxLife: life,
    });
  }
  if (g.particles.length > 260) {
    g.particles.splice(0, g.particles.length - 260);
  }
}

function spawnRing(
  g: BulletSliceGame,
  x: number,
  y: number,
  size: number,
  color: string,
  life = 0.28,
): void {
  g.particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    size,
    color,
    kind: 'ring',
    life,
    maxLife: life,
  });
}

function spawnCallout(
  g: BulletSliceGame,
  x: number,
  y: number,
  text: string,
  color: string,
): void {
  g.particles.push({
    x,
    y,
    vx: 0,
    vy: -42,
    size: 13,
    color,
    kind: 'callout',
    text,
    life: 0.55,
    maxLife: 0.55,
  });
}

function triggerShake(g: BulletSliceGame, mag: number, dur: number): void {
  g.shakeMag = Math.max(g.shakeMag, mag);
  g.shakeTimer = Math.max(g.shakeTimer, dur);
}

function killPlayer(
  g: BulletSliceGame,
  cause: 'bullet' | 'laser' | 'boss',
): void {
  if (!g.player.alive || g.phase !== 'PLAYING') return;
  g.player.alive = false;
  g.phase = 'DEAD';
  g.deathTimer = 0;
  g.deathCause = cause;
  g.timeScale = 1;
  g.flashAlpha = 0.55;
  g.flashColor = '#ff2a54';
  triggerShake(g, 11, 0.25);
  spawnParticles(
    g,
    g.player.x,
    g.player.y,
    24,
    cause === 'laser' ? '#ff3870' : '#ff2e88',
    'spark',
    90,
    340,
    2.5,
    5.5,
    0.45,
  );
  if (cause === 'laser') {
    g.events.push({ k: 'laser_zap' });
  }
  g.events.push({ k: 'player_die', cause });
}

function shatterGlassPane(
  g: BulletSliceGame,
  pane: GlassPane,
  dirAngle: number,
): void {
  if (pane.shattered) return;
  pane.shattered = true;
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const gx = pane.x1 + (pane.x2 - pane.x1) * t;
    const gy = pane.y1 + (pane.y2 - pane.y1) * t;
    spawnParticles(
      g,
      gx,
      gy,
      3,
      '#9bf6ff',
      'shard',
      110,
      340,
      3,
      7,
      0.55,
      dirAngle,
      1.1,
    );
  }
}

function pickDeflectTarget(
  g: BulletSliceGame,
  b: BulletState,
): { vx: number; vy: number } {
  const speed = Math.max(540, Math.hypot(b.vx, b.vy) * 1.48);

  // 1. Prefer original shooter if alive and has clear LOS
  const shooter = g.enemies.find((e) => e.alive && e.id === b.shooterId);
  if (shooter && hasLineOfSight(b.x, b.y, shooter.x, shooter.y, g.walls)) {
    const ang = Math.atan2(shooter.y - b.y, shooter.x - b.x);
    return { vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed };
  }

  // 2. Otherwise pick nearest alive enemy with LOS
  let best: EnemyState | null = null;
  let bestDist = Infinity;
  for (const e of g.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - b.x, e.y - b.y);
    if (d < bestDist && hasLineOfSight(b.x, b.y, e.x, e.y, g.walls)) {
      bestDist = d;
      best = e;
    }
  }
  if (best) {
    const ang = Math.atan2(best.y - b.y, best.x - b.x);
    return { vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed };
  }

  // 3. Fallback: exact reverse direction
  const revAng = Math.atan2(-b.vy, -b.vx);
  return { vx: Math.cos(revAng) * speed, vy: Math.sin(revAng) * speed };
}

function damageEnemy(
  g: BulletSliceGame,
  e: EnemyState,
  fromAngle: number,
  source: 'slash' | 'deflect',
): boolean {
  if (!e.alive || e.invulnTimer > 0) return false;

  if (e.kind === 'boss') {
    e.hp -= 1;
    e.hitFlash = 0.25;
    spawnRing(g, e.x, e.y, 70, '#ffd166', 0.35);
    spawnParticles(
      g,
      e.x,
      e.y,
      20,
      '#ffd166',
      'spark',
      120,
      360,
      3,
      6,
      0.45,
      fromAngle,
      1.6,
    );
    if (e.hp > 0) {
      e.bossPhase = 4 - e.hp; // 3->2 => phase 2; 2->1 => phase 3
      e.invulnTimer = 0.55;
      e.bossAttackState = 'idle';
      e.bossStateTimer = 0.45;
      e.aimCharge = 0;
      // Reposition cleanly away from player into open arena
      const targetX = g.player.x < WORLD_W * 0.5 ? 770 : 190;
      const targetY = e.bossPhase === 2 ? 150 : 390;
      e.x = targetX;
      e.y = targetY;
      // Clear enemy bullets on phase break for fair breathing room
      g.bullets = g.bullets.filter((b) => b.team === 'player');
      g.hitStopTimer = Math.max(g.hitStopTimer, BOSS_PHASE_HIT_STOP);
      g.flashAlpha = 0.4;
      g.flashColor = '#ffd166';
      triggerShake(g, 10, 0.28);
      spawnCallout(g, e.x, e.y - 30, `PHASE ${e.bossPhase}!`, '#ffd166');
      g.events.push({ k: 'boss_phase', phase: e.bossPhase });
      g.player.focus = Math.min(FOCUS_MAX, g.player.focus + 35);
      return true;
    }
  }

  // Standard 1-hit kill (or Boss final blow)
  e.alive = false;
  e.hp = 0;
  g.killsThisStage += 1;
  g.combo += 1;
  g.comboTimer = 2.4;
  g.player.focus = Math.min(FOCUS_MAX, g.player.focus + KILL_FOCUS_REFUND);
  g.hitStopTimer = Math.max(
    g.hitStopTimer,
    e.kind === 'boss' ? BOSS_PHASE_HIT_STOP : KILL_HIT_STOP,
  );
  triggerShake(g, e.kind === 'boss' ? 12 : 6, 0.18);
  g.flashAlpha = Math.max(g.flashAlpha, e.kind === 'boss' ? 0.5 : 0.16);
  g.flashColor = source === 'deflect' ? '#ffd166' : '#ffffff';

  spawnRing(
    g,
    e.x,
    e.y,
    e.kind === 'boss' ? 95 : 46,
    source === 'deflect' ? '#ffd166' : '#ff2e88',
    0.32,
  );
  spawnParticles(
    g,
    e.x,
    e.y,
    e.kind === 'boss' ? 36 : 16,
    e.kind === 'boss' ? '#ffd166' : '#ff2e88',
    'blood',
    95,
    330,
    2.5,
    5.5,
    0.48,
    fromAngle,
    1.2,
  );
  if (g.combo >= 2) {
    spawnCallout(g, e.x, e.y - 22, `${g.combo}× SLICE!`, '#00f0ff');
  }
  g.events.push({ k: 'enemy_kill', kind: e.kind, combo: g.combo });
  return true;
}

function executeDashSlash(
  g: BulletSliceGame,
  aimX: number,
  aimY: number,
): void {
  const p = g.player;
  if (!p.alive || p.dashCd > 0) return;

  const stats = HERO_STATS[p.hero];
  const prev = computeDashPreview(g, aimX, aimY);
  const dx = prev.x1 - prev.x0;
  const dy = prev.y1 - prev.y0;
  const dist = Math.hypot(dx, dy);
  const angle = dist > 1e-4 ? Math.atan2(dy, dx) : p.facing;

  p.facing = angle;
  p.dashCd = stats.dashCooldown;

  // Leave afterimage ghosts along dash path
  const ghostCount = Math.max(3, Math.floor(dist / 52));
  for (let i = 0; i < ghostCount; i++) {
    const t = i / ghostCount;
    p.afterimages.push({
      x: prev.x0 + dx * t,
      y: prev.y0 + dy * t,
      facing: angle,
      hero: p.hero,
      life: 0.26,
      maxLife: 0.26,
    });
  }

  g.slashes.push({
    id: g.nextId++,
    x0: prev.x0,
    y0: prev.y0,
    x1: prev.x1,
    y1: prev.y1,
    hero: p.hero,
    shockwave: stats.dualShockwave,
    life: 0.24,
    maxLife: 0.24,
  });

  g.events.push({ k: 'dash_slash', hero: p.hero, dist });

  // 1. Check active laser intersection first (lethal!)
  if (prev.hitsActiveLaser) {
    p.x = (prev.x0 + prev.x1) * 0.5;
    p.y = (prev.y0 + prev.y1) * 0.5;
    killPlayer(g, 'laser');
    return;
  }

  // Move player to dash endpoint
  p.x = prev.x1;
  p.y = prev.y1;
  p.vx = Math.cos(angle) * 60;
  p.vy = Math.sin(angle) * 60;

  // 2. Shatter glass panes along path
  let shatteredCount = 0;
  for (const gid of prev.glassIds) {
    const pane = g.glass.find((gl) => gl.id === gid);
    if (pane && !pane.shattered) {
      shatterGlassPane(g, pane, angle);
      shatteredCount += 1;
    }
  }
  if (shatteredCount > 0) {
    triggerShake(g, 5, 0.14);
    g.events.push({ k: 'glass_shatter', count: shatteredCount });
  }

  // 3. Deflect enemy bullets along path (+ Enzo shockwave)
  let deflectedCount = 0;
  for (const bid of prev.deflectBulletIds) {
    const b = g.bullets.find((bul) => bul.id === bid);
    if (!b || b.team !== 'enemy') continue;
    const vel = pickDeflectTarget(g, b);
    b.team = 'player';
    b.deflected = true;
    b.vx = vel.vx;
    b.vy = vel.vy;
    b.life = 2.6;
    deflectedCount += 1;
    g.deflectsThisStage += 1;
    spawnRing(g, b.x, b.y, 44, '#ffd166', 0.28);
    spawnParticles(g, b.x, b.y, 12, '#ffd166', 'spark', 120, 320, 2, 4.5, 0.35);
  }
  if (deflectedCount > 0) {
    g.hitStopTimer = Math.max(g.hitStopTimer, DEFLECT_HIT_STOP);
    p.focus = Math.min(
      FOCUS_MAX,
      p.focus + DEFLECT_FOCUS_REFUND * Math.min(deflectedCount, 2),
    );
    g.flashAlpha = Math.max(g.flashAlpha, 0.34);
    g.flashColor = '#ffd166';
    triggerShake(g, 8, 0.2);
    spawnCallout(
      g,
      p.x,
      p.y - 26,
      deflectedCount > 1 ? `PARRY ×${deflectedCount}!` : 'PARRY!',
      '#ffd166',
    );
    g.events.push({ k: 'deflect', count: deflectedCount });
  }

  // 4. Slice enemies along path (+ Enzo shockwave)
  const dashUx = Math.cos(angle);
  const dashUy = Math.sin(angle);
  for (const eid of prev.enemyIds) {
    const e = g.enemies.find((en) => en.id === eid);
    if (!e || !e.alive) continue;

    // Armored Shield check
    if (e.kind === 'shield' && !e.shieldBroken) {
      const enemyFx = Math.cos(e.facing);
      const enemyFy = Math.sin(e.facing);
      // Dot product of incoming approach vector (from player start to enemy) with enemy facing
      const appX = e.x - prev.x0;
      const appY = e.y - prev.y0;
      const appLen = Math.hypot(appX, appY) || 1;
      const dot = (appX / appLen) * enemyFx + (appY / appLen) * enemyFy;
      const frontalAttack = dot < -0.25;

      if (frontalAttack && !stats.breaksShield) {
        // Dora clangs off frontal riot shield!
        spawnRing(
          g,
          e.x + enemyFx * 14,
          e.y + enemyFy * 14,
          38,
          '#38bdf8',
          0.25,
        );
        spawnParticles(
          g,
          e.x + enemyFx * 14,
          e.y + enemyFy * 14,
          10,
          '#38bdf8',
          'spark',
          80,
          240,
          2,
          4,
          0.3,
        );
        spawnCallout(g, e.x, e.y - 24, 'SHIELD! FLANK OR [Q]', '#38bdf8');
        triggerShake(g, 5, 0.14);
        // Knock player back slightly out of shield
        const safePos = resolveCircleWalls(
          e.x + enemyFx * (e.radius + PLAYER_RADIUS + 18),
          e.y + enemyFy * (e.radius + PLAYER_RADIUS + 18),
          PLAYER_RADIUS,
          g.walls,
          g.glass,
        );
        p.x = safePos.x;
        p.y = safePos.y;
        g.events.push({ k: 'shield_clang' });
        continue;
      }

      if (stats.breaksShield) {
        e.shieldBroken = true;
        spawnCallout(g, e.x, e.y - 34, 'SHIELD BREAK!', '#00f0ff');
        g.events.push({ k: 'shield_break' });
      }
    }

    damageEnemy(g, e, Math.atan2(dashUy, dashUx), 'slash');
  }

  // Enzo dual-arc shockwave visual ring
  if (stats.dualShockwave) {
    spawnRing(g, p.x, p.y, stats.shockwaveRadius, '#00f0ff', 0.24);
  }
}

// ============================================================================
// Enemy AI & Bullet Firing
// ============================================================================

function fireBullet(
  g: BulletSliceGame,
  shooter: EnemyState,
  angle: number,
  speed: number,
  kind: BulletState['kind'],
  radius = 4.5,
): void {
  const spawnD = shooter.radius + 7;
  const bx = shooter.x + Math.cos(angle) * spawnD;
  const by = shooter.y + Math.sin(angle) * spawnD;
  g.bullets.push({
    id: g.nextId++,
    x: bx,
    y: by,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    team: 'enemy',
    kind,
    deflected: false,
    shooterId: shooter.id,
    life: 4.5,
    trail: [{ x: bx, y: by }],
  });
}

function updateBoss(g: BulletSliceGame, e: EnemyState, simDt: number): void {
  const p = g.player;
  const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
  const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);

  if (e.bossAttackState === 'lunge') {
    e.bossStateTimer -= simDt;
    const nextPos = resolveCircleWalls(
      e.x + e.bossLungeVx * simDt,
      e.y + e.bossLungeVy * simDt,
      e.radius,
      g.walls,
      [], // Boss slices through glass too!
    );
    // Boss breaks glass on lunge
    for (const gl of g.glass) {
      if (
        !gl.shattered &&
        segmentsIntersect(
          e.x,
          e.y,
          nextPos.x,
          nextPos.y,
          gl.x1,
          gl.y1,
          gl.x2,
          gl.y2,
        )
      ) {
        shatterGlassPane(g, gl, e.facing);
      }
    }
    e.x = nextPos.x;
    e.y = nextPos.y;

    if (
      p.alive &&
      Math.hypot(p.x - e.x, p.y - e.y) < e.radius + PLAYER_RADIUS - 2
    ) {
      killPlayer(g, 'boss');
      return;
    }

    if (e.bossStateTimer <= 0) {
      e.bossAttackState = 'idle';
      e.bossStateTimer = e.bossPhase === 3 ? 0.35 : 0.55;
    }
    return;
  }

  e.facing = toPlayer;
  e.bossStateTimer -= simDt;

  if (e.bossAttackState === 'idle') {
    // Strafe smoothly around arena
    const strafeAng = toPlayer + (e.bossPatternIdx % 2 === 0 ? 1.1 : -1.1);
    const spd = e.bossPhase === 3 ? 135 : 95;
    const pos = resolveCircleWalls(
      e.x + Math.cos(strafeAng) * spd * simDt,
      e.y + Math.sin(strafeAng) * spd * simDt,
      e.radius,
      g.walls,
      g.glass,
    );
    e.x = pos.x;
    e.y = pos.y;

    if (e.bossStateTimer <= 0) {
      e.bossPatternIdx += 1;
      e.bossAttackState = 'telegraph';
      e.aimCharge = 0;
      e.bossStateTimer = e.bossPhase === 3 ? 0.45 : 0.62;
    }
    return;
  }

  if (e.bossAttackState === 'telegraph') {
    const total = e.bossPhase === 3 ? 0.45 : 0.62;
    e.aimCharge = clamp(1 - e.bossStateTimer / total, 0, 1);

    if (e.bossStateTimer <= 0) {
      e.aimCharge = 0;
      const doLunge = e.bossPatternIdx % 3 === 0 && distToPlayer > 120;
      if (doLunge) {
        e.bossAttackState = 'lunge';
        const lungeSpd = e.bossPhase === 3 ? 640 : 520;
        e.bossLungeVx = Math.cos(toPlayer) * lungeSpd;
        e.bossLungeVy = Math.sin(toPlayer) * lungeSpd;
        e.bossStateTimer = 0.34;
        g.events.push({ k: 'dash_slash', hero: 'dora', dist: 200 });
      } else {
        // Feather bullet-hell fan or starburst!
        const featherCount = e.bossPhase === 1 ? 5 : e.bossPhase === 2 ? 7 : 9;
        const spread = e.bossPhase === 3 ? 1.65 : 1.15;
        const spd = e.bossPhase === 3 ? 440 : 380;
        for (let i = 0; i < featherCount; i++) {
          const frac = i / (featherCount - 1) - 0.5;
          fireBullet(g, e, toPlayer + frac * spread, spd, 'feather', 5);
        }
        g.events.push({ k: 'gunshot', kind: 'feather' });
        e.bossAttackState = 'idle';
        e.bossStateTimer = e.bossPhase === 3 ? 0.52 : 0.78;
      }
    }
  }
}

function updateEnemies(g: BulletSliceGame, simDt: number): void {
  const p = g.player;

  for (const e of g.enemies) {
    if (!e.alive) continue;
    if (e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - simDt);
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - simDt);
    if (e.alertDelay > 0) {
      e.alertDelay = Math.max(0, e.alertDelay - simDt);
      continue;
    }

    if (e.kind === 'boss') {
      updateBoss(g, e, simDt);
      continue;
    }

    const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
    const los = hasLineOfSight(e.x, e.y, p.x, p.y, g.walls);

    // Turn speed (Armadillo turns moderately so flanking works!)
    const turnRate =
      e.kind === 'shield' ? 2.1 : e.kind === 'turret' ? 3.2 : 9.0;
    if (los) {
      const diff = normAngle(toPlayer - e.facing);
      const maxStep = turnRate * simDt;
      e.facing = normAngle(e.facing + clamp(diff, -maxStep, maxStep));
    }

    // Handle active turret burst
    if (e.burstLeft > 0) {
      e.burstTimer -= simDt;
      if (e.burstTimer <= 0) {
        fireBullet(g, e, e.facing, 420, 'turret', 4.5);
        g.events.push({ k: 'gunshot', kind: 'turret' });
        e.burstLeft -= 1;
        e.burstTimer = 0.14;
      }
      continue;
    }

    if (e.fireCd > 0) {
      e.fireCd = Math.max(0, e.fireCd - simDt);
      e.aimCharge = 0;
      continue;
    }

    if (!los) {
      e.aimCharge = Math.max(0, e.aimCharge - simDt * 1.4);
      continue;
    }

    // Charge telegraph toward firing
    e.aimCharge = Math.min(1, e.aimCharge + simDt / e.aimDuration);
    if (e.aimCharge >= 1) {
      e.aimCharge = 0;
      switch (e.kind) {
        case 'pistol':
          fireBullet(g, e, e.facing, 445, 'pistol', 4.5);
          e.fireCd = 1.05;
          g.events.push({ k: 'gunshot', kind: 'pistol' });
          break;
        case 'shotgun':
          for (let i = -2; i <= 2; i++) {
            fireBullet(g, e, e.facing + i * 0.14, 390, 'shotgun', 4);
          }
          e.fireCd = 1.45;
          g.events.push({ k: 'gunshot', kind: 'shotgun' });
          break;
        case 'sniper':
          fireBullet(g, e, e.facing, 720, 'sniper', 4);
          e.fireCd = 1.55;
          g.events.push({ k: 'gunshot', kind: 'sniper' });
          break;
        case 'turret':
          fireBullet(g, e, e.facing, 420, 'turret', 4.5);
          e.burstLeft = 2;
          e.burstTimer = 0.14;
          e.fireCd = 1.25;
          g.events.push({ k: 'gunshot', kind: 'turret' });
          break;
        case 'shield':
          fireBullet(g, e, e.facing, 415, 'pistol', 4.5);
          e.fireCd = 1.15;
          g.events.push({ k: 'gunshot', kind: 'pistol' });
          break;
      }
    }
  }
}

// ============================================================================
// Bullets, Lasers, Scarf & Replay Recording
// ============================================================================

function updateLasers(g: BulletSliceGame): void {
  const p = g.player;
  for (const ls of g.lasers) {
    const cycle =
      (((g.simTime + ls.phase) % ls.period) + ls.period) % ls.period;
    const onDur = ls.period * ls.duty;
    ls.isOn = cycle < onDur;
    ls.warning = !ls.isOn && ls.period - cycle < 0.34;

    if (ls.isOn && p.alive) {
      const d = distPointToSegment(p.x, p.y, ls.x1, ls.y1, ls.x2, ls.y2);
      if (d < PLAYER_RADIUS - 1) {
        killPlayer(g, 'laser');
        return;
      }
    }
  }
}

function updateBullets(g: BulletSliceGame, simDt: number): void {
  const p = g.player;
  const keep: BulletState[] = [];

  for (const b of g.bullets) {
    b.life -= simDt;
    if (b.life <= 0) continue;

    const prevX = b.x;
    const prevY = b.y;
    const nextX = b.x + b.vx * simDt;
    const nextY = b.y + b.vy * simDt;

    // Wall impact
    let hitWall = false;
    for (const w of g.walls) {
      if (segmentHitsRect(prevX, prevY, nextX, nextY, w, b.radius * 0.5)) {
        hitWall = true;
        break;
      }
    }
    if (hitWall) {
      spawnParticles(
        g,
        prevX,
        prevY,
        4,
        b.team === 'player' ? '#ffd166' : '#ff4d6d',
        'spark',
        60,
        160,
        1.5,
        3,
        0.2,
      );
      continue;
    }

    // Bullets shatter glass panes cleanly and keep flying!
    for (const gl of g.glass) {
      if (
        !gl.shattered &&
        segmentsIntersect(
          prevX,
          prevY,
          nextX,
          nextY,
          gl.x1,
          gl.y1,
          gl.x2,
          gl.y2,
        )
      ) {
        shatterGlassPane(g, gl, Math.atan2(b.vy, b.vx));
        g.events.push({ k: 'glass_shatter', count: 1 });
      }
    }

    b.x = nextX;
    b.y = nextY;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 6) b.trail.shift();

    if (b.team === 'enemy') {
      if (p.alive) {
        const d = distPointToSegment(p.x, p.y, prevX, prevY, nextX, nextY);
        if (d < PLAYER_RADIUS + b.radius - 2) {
          killPlayer(g, 'bullet');
          continue;
        }
      }
    } else {
      // Deflected player bullet slices through enemies & shields!
      let consumed = false;
      for (const e of g.enemies) {
        if (!e.alive || e.invulnTimer > 0) continue;
        const d = distPointToSegment(e.x, e.y, prevX, prevY, nextX, nextY);
        if (d < e.radius + b.radius + 4) {
          if (e.kind === 'shield' && !e.shieldBroken) {
            e.shieldBroken = true;
            g.events.push({ k: 'shield_break' });
          }
          damageEnemy(g, e, Math.atan2(b.vy, b.vx), 'deflect');
          consumed = true;
          break;
        }
      }
      if (consumed) continue;
    }

    keep.push(b);
  }

  g.bullets = keep;
}

function updateScarf(p: PlayerState, simDt: number): void {
  if (p.scarf.length === 0) return;
  p.scarf[0].x = p.x - Math.cos(p.facing) * 6;
  p.scarf[0].y = p.y - Math.sin(p.facing) * 6;
  const segLen = 7;
  for (let i = 1; i < p.scarf.length; i++) {
    const prev = p.scarf[i - 1];
    const cur = p.scarf[i];
    // Gentle rain-wind flutter
    cur.x += (-18 - p.vx * 0.12) * simDt;
    cur.y += (12 - p.vy * 0.12) * simDt;
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const d = Math.hypot(dx, dy);
    if (d > segLen && d > 1e-5) {
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = prev.y + (dy / d) * segLen;
    }
  }
}

function recordReplaySnapshot(g: BulletSliceGame): void {
  const frame: ReplayFrame = {
    simTime: g.simTime,
    px: g.player.x,
    py: g.player.y,
    pFacing: g.player.facing,
    pHero: g.player.hero,
    pAlive: g.player.alive,
    enemies: g.enemies.map((e) => ({
      id: e.id,
      kind: e.kind,
      x: e.x,
      y: e.y,
      facing: e.facing,
      alive: e.alive,
      hp: e.hp,
      maxHp: e.maxHp,
      aimCharge: e.aimCharge,
      shieldBroken: e.shieldBroken,
      bossPhase: e.bossPhase,
      bossAttackState: e.bossAttackState,
      hitFlash: e.hitFlash,
    })),
    bullets: g.bullets.map((b) => ({
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      team: b.team,
      kind: b.kind,
      deflected: b.deflected,
    })),
    slashes: g.slashes.map((s) => ({
      x0: s.x0,
      y0: s.y0,
      x1: s.x1,
      y1: s.y1,
      hero: s.hero,
      shockwave: s.shockwave,
      life: s.life,
      maxLife: s.maxLife,
    })),
    glassShattered: g.glass.map((gl) => gl.shattered),
    lasersOn: g.lasers.map((ls) => ls.isOn),
    particles: g.particles.slice(-50).map((pt) => ({
      x: pt.x,
      y: pt.y,
      size: pt.size,
      color: pt.color,
      kind: pt.kind,
      text: pt.text,
      life: pt.life,
      maxLife: pt.maxLife,
    })),
  };

  g.replayFrames.push(frame);
  if (g.replayFrames.length > 1800) {
    g.replayFrames.shift();
  }
}

// ============================================================================
// Main Deterministic Step Function
// ============================================================================

export function step(
  g: BulletSliceGame,
  input: InputState,
  dt = DT,
): GameEvent[] {
  g.events = [];
  const realDt = clamp(dt, 0, 0.05);
  g.realTime += realDt;

  // Decay screen effects in real time
  if (g.shakeTimer > 0) {
    g.shakeTimer = Math.max(0, g.shakeTimer - realDt);
    if (g.shakeTimer === 0) g.shakeMag = 0;
  }
  if (g.flashAlpha > 0) {
    g.flashAlpha = Math.max(0, g.flashAlpha - realDt * 2.4);
  }

  const swapEdge = input.swapHero && !g.prevSwap;
  const restartEdge = input.restart && !g.prevRestart;
  g.prevSwap = input.swapHero;
  g.prevRestart = input.restart;

  if (g.phase === 'TITLE' || g.phase === 'VICTORY') {
    if (swapEdge) swapHero(g);
    updateScarf(g.player, realDt);
    return g.events;
  }

  if (g.phase === 'DEAD') {
    g.deathTimer += realDt;
    if (restartEdge) {
      restartStage(g);
    }
    return g.events;
  }

  if (g.phase === 'REPLAY') {
    if (restartEdge) {
      restartStage(g);
      return g.events;
    }
    if (g.replayFrames.length > 0) {
      const lastFrame = g.replayFrames[g.replayFrames.length - 1];
      const totalDur = Math.max(lastFrame.simTime, DT);
      if (g.replayTime < totalDur) {
        g.replayTime = Math.min(totalDur, g.replayTime + realDt);
        // Advance index to match real-time 1.0x playback!
        while (
          g.replayIndex + 1 < g.replayFrames.length &&
          g.replayFrames[g.replayIndex + 1].simTime <= g.replayTime
        ) {
          g.replayIndex += 1;
        }
      } else {
        // Brief dramatic climax freeze-frame before looping replay
        g.replayHoldTimer += realDt;
        if (g.replayHoldTimer >= 1.05) {
          g.replayHoldTimer = 0;
          g.replayTime = 0;
          g.replayIndex = 0;
        }
      }
    }
    return g.events;
  }

  // ================= PLAYING PHASE =================
  if (restartEdge) {
    restartStage(g);
    return g.events;
  }
  if (swapEdge) {
    swapHero(g);
  }

  const p = g.player;
  const stats = HERO_STATS[p.hero];
  p.aimX = clamp(input.aimX, 0, WORLD_W);
  p.aimY = clamp(input.aimY, 0, WORLD_H);

  // Hit-stop freeze frame (visceral Katana ZERO crunch!)
  if (g.hitStopTimer > 0) {
    g.hitStopTimer = Math.max(0, g.hitStopTimer - realDt);
    g.prevAimHold = input.aimHold;
    return g.events;
  }

  // Slow-Mo time dilation & Focus bar management
  const wantSlowMo = input.aimHold && p.focus > 1;
  const wasAiming = p.aiming;
  p.aiming = wantSlowMo;

  if (wantSlowMo && !wasAiming) {
    g.events.push({ k: 'slowmo_in' });
  } else if (!wantSlowMo && wasAiming) {
    g.events.push({ k: 'slowmo_out' });
  }

  if (wantSlowMo) {
    g.timeScale = SLOW_MO_SCALE;
    p.focus = Math.max(0, p.focus - FOCUS_DRAIN_PER_SEC * realDt);
  } else {
    g.timeScale = 1.0;
    p.focus = Math.min(FOCUS_MAX, p.focus + stats.focusRegen * realDt);
  }

  const simDt = realDt * g.timeScale;
  g.simTime += simDt;

  if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - simDt);
  if (g.comboTimer > 0) {
    g.comboTimer = Math.max(0, g.comboTimer - simDt);
    if (g.comboTimer === 0) g.combo = 0;
  }

  // Dash-slash trigger on release of aimHold OR explicit slashTap
  const releasedAim = g.prevAimHold && !input.aimHold;
  g.prevAimHold = input.aimHold;

  if (releasedAim || input.slashTap) {
    executeDashSlash(g, p.aimX, p.aimY);
    if (!p.alive) {
      recordReplaySnapshot(g);
      return g.events;
    }
  }

  // Smooth WASD movement (slightly faster perceived control during slow-mo!)
  const moveLen = Math.hypot(input.moveX, input.moveY);
  if (moveLen > 0.05) {
    const mx = input.moveX / Math.max(1, moveLen);
    const my = input.moveY / Math.max(1, moveLen);
    const moveDt = wantSlowMo ? realDt * 0.28 : simDt;
    p.vx = mx * stats.moveSpeed;
    p.vy = my * stats.moveSpeed;
    const resolved = resolveCircleWalls(
      p.x + p.vx * moveDt,
      p.y + p.vy * moveDt,
      PLAYER_RADIUS,
      g.walls,
      g.glass,
    );
    p.x = resolved.x;
    p.y = resolved.y;
    if (!wantSlowMo) {
      p.facing = Math.atan2(my, mx);
    }
  } else {
    p.vx *= 0.72;
    p.vy *= 0.72;
  }

  if (wantSlowMo) {
    p.facing = Math.atan2(p.aimY - p.y, p.aimX - p.x);
  }

  updateScarf(p, simDt);

  // Decay afterimages, slashes, particles in sim time
  p.afterimages = p.afterimages.filter((a) => {
    a.life -= simDt;
    return a.life > 0;
  });
  g.slashes = g.slashes.filter((s) => {
    s.life -= simDt;
    return s.life > 0;
  });
  for (const pt of g.particles) {
    pt.life -= simDt;
    pt.x += pt.vx * simDt;
    pt.y += pt.vy * simDt;
    if (pt.kind === 'shard' || pt.kind === 'blood') {
      pt.vx *= 0.94;
      pt.vy *= 0.94;
    }
  }
  g.particles = g.particles.filter((pt) => pt.life > 0);

  // Update world simulation
  updateLasers(g);
  if (!p.alive) {
    recordReplaySnapshot(g);
    return g.events;
  }
  updateEnemies(g, simDt);
  if (!p.alive) {
    recordReplaySnapshot(g);
    return g.events;
  }
  updateBullets(g, simDt);
  if (!p.alive) {
    recordReplaySnapshot(g);
    return g.events;
  }

  // Record 1x simulation-time replay frame (strips out slow-mo dilation!)
  g.replaySimAccum += simDt;
  if (g.replaySimAccum >= DT) {
    g.replaySimAccum -= DT;
    recordReplaySnapshot(g);
  }

  // Check Room Clear!
  const remaining = g.enemies.filter((e) => e.alive).length;
  if (remaining === 0) {
    recordReplaySnapshot(g);
    const rank = computeRank(g.stage, g.simTime);
    g.lastRank = rank;
    g.phase = 'REPLAY';
    g.timeScale = 1;
    g.replayIndex = 0;
    g.replayTime = 0;
    g.replayHoldTimer = 0;
    g.events.push({ k: 'stage_clear', rank, stageNumber: g.stage.number });
  }

  return g.events;
}
