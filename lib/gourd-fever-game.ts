/**
 * Gourd Fever — Pure Deterministic Zero-DOM Physics & Roguelike Engine
 * Peggle × Balatro clockwork pegboard roguelike starring Dora & Enzo.
 *
 * - Sub-stepped 2D circle/bumper/gear/portal rigid-body physics (SUBSTEPS = 4)
 * - 10 handcrafted clockwork boards (Antes 1–10) + Endless Fever Mode
 * - 6 Specialty Orbs in your pouch + 18 Balatro-style rule-breaking Relics
 * - Enzo's Relic Vault shop between Antes (buy, reroll, sell up to 6 slots)
 * - Dramatic Slow-Mo Fever Zoom when <= 2 Fever Pegs remain
 */

export const DT = 1 / 60;
export const SUBSTEPS = 4;

export const BOARD_W = 640;
export const BOARD_H = 760;
export const WALL_LEFT = 28;
export const WALL_RIGHT = 612;
export const WALL_TOP = 24;
export const FLOOR_Y = 748;

export const LAUNCHER_X = 320;
export const LAUNCHER_Y = 58;
export const LAUNCHER_BARREL = 34;
export const AIM_MIN = 0.22;
export const AIM_MAX = Math.PI - 0.22;

export const GRAVITY = 590;
export const LAUNCH_SPEED = 595;
export const ORB_RADIUS = 11;
export const MINI_ORB_RADIUS = 7.5;
export const METEOR_RADIUS = 13.5;
export const PEG_RADIUS = 13;

export const BUCKET_Y = 716;
export const BASE_BUCKET_W = 112;
export const BUCKET_H = 22;
export const BUCKET_RIM_R = 9;
export const BUCKET_SPEED = 148;

export const MAX_ANTE = 10;
export const MAX_RELICS = 6;
export const REROLL_COST = 3;
export const SAVE_KEY = 'gourd-fever-v1';

export type GameState =
  | 'TITLE'
  | 'AIMING'
  | 'FIRING'
  | 'SHOT_RESOLVE'
  | 'SHOP'
  | 'VICTORY'
  | 'RUN_OVER';

export type PegKind = 'standard' | 'fever' | 'mult' | 'coin' | 'bomb';

export type OrbTypeId =
  | 'brass-acorn'
  | 'split-seed'
  | 'meteor-orb'
  | 'ghost-orb'
  | 'volt-orb'
  | 'gravity-plum';

export type RelicRarity = 'common' | 'uncommon' | 'rare';

export type RelicId =
  | 'twin-launcher'
  | 'echo-prism'
  | 'golden-bucket'
  | 'acorn-storm'
  | 'fever-magnet'
  | 'brass-polishing'
  | 'chain-conductor'
  | 'lucky-clover'
  | 'glass-monocle'
  | 'overclock-gear'
  | 'wide-chute'
  | 'blast-powder'
  | 'midas-gourd'
  | 'portal-resonance'
  | 'combo-metronome'
  | 'seed-pouch'
  | 'velvet-cushion'
  | 'fever-crown';

export interface OrbDef {
  id: OrbTypeId;
  name: string;
  shortName: string;
  tag: string;
  description: string;
  baseCharges: number; // -1 = unlimited
  color: string;
  rimColor: string;
  glowColor: string;
}

export const ORB_ORDER: readonly OrbTypeId[] = [
  'brass-acorn',
  'split-seed',
  'meteor-orb',
  'ghost-orb',
  'volt-orb',
  'gravity-plum',
];

export const ORB_DEFS: Record<OrbTypeId, OrbDef> = {
  'brass-acorn': {
    id: 'brass-acorn',
    name: 'Andean Brass',
    shortName: 'Brass',
    tag: '∞',
    description: 'Balanced clockwork orb. +10 bonus Chips on every peg bounce.',
    baseCharges: -1,
    color: '#e8b954',
    rimColor: '#8c5a18',
    glowColor: '#ffe28a',
  },
  'split-seed': {
    id: 'split-seed',
    name: 'Twin Split-Seed',
    shortName: 'Split',
    tag: '×2',
    description:
      'Splits into 2 full orbs on its first Fever or ×2 Mult peg hit!',
    baseCharges: 2,
    color: '#52e09b',
    rimColor: '#146944',
    glowColor: '#9effcf',
  },
  'meteor-orb': {
    id: 'meteor-orb',
    name: "Enzo's Meteor",
    shortName: 'Meteor',
    tag: 'SMASH',
    description:
      'Heavy iron-gold meteor. Smashes straight through Brass pegs without bouncing!',
    baseCharges: 2,
    color: '#ff6e42',
    rimColor: '#7a1c08',
    glowColor: '#ffb385',
  },
  'ghost-orb': {
    id: 'ghost-orb',
    name: "Dora's Velvet Ghost",
    shortName: 'Ghost',
    tag: 'PHASE',
    description:
      'Phases through the bottom floor ONCE and re-drops from the top with +2 Mult!',
    baseCharges: 2,
    color: '#c78dff',
    rimColor: '#4c1f7d',
    glowColor: '#ebd4ff',
  },
  'volt-orb': {
    id: 'volt-orb',
    name: 'Volt Acorn',
    shortName: 'Volt',
    tag: 'ARC',
    description:
      'Every 3rd peg hit arcs lightning to 2 nearby pegs for full score + 1 Mult!',
    baseCharges: 2,
    color: '#4de4ff',
    rimColor: '#0e5b73',
    glowColor: '#b5f6ff',
  },
  'gravity-plum': {
    id: 'gravity-plum',
    name: 'Gravity Plum',
    shortName: 'Plum',
    tag: 'SEEK',
    description:
      'Curves gently toward unhit Amber Fever Pegs and adds +25 Chips on Fever hits!',
    baseCharges: 2,
    color: '#ff52a8',
    rimColor: '#701246',
    glowColor: '#ffabd6',
  },
};

export interface RelicDef {
  id: RelicId;
  name: string;
  rarity: RelicRarity;
  cost: number;
  glyph: string;
  description: string;
}

export const RELIC_ORDER: readonly RelicId[] = [
  'twin-launcher',
  'echo-prism',
  'golden-bucket',
  'acorn-storm',
  'fever-magnet',
  'brass-polishing',
  'chain-conductor',
  'lucky-clover',
  'glass-monocle',
  'overclock-gear',
  'wide-chute',
  'blast-powder',
  'midas-gourd',
  'portal-resonance',
  'combo-metronome',
  'seed-pouch',
  'velvet-cushion',
  'fever-crown',
];

export const RELIC_DEFS: Record<RelicId, RelicDef> = {
  'twin-launcher': {
    id: 'twin-launcher',
    name: 'Twin Launcher',
    rarity: 'rare',
    cost: 9,
    glyph: 'II',
    description: 'First shot of every Ante fires 2 orbs in a twin spread.',
  },
  'echo-prism': {
    id: 'echo-prism',
    name: 'Echo Prism',
    rarity: 'rare',
    cost: 9,
    glyph: '◇',
    description: 'First ×2 Mult peg hit each shot spawns a bonus mini-orb.',
  },
  'golden-bucket': {
    id: 'golden-bucket',
    name: 'Golden Bucket',
    rarity: 'uncommon',
    cost: 6,
    glyph: 'U',
    description:
      'Catching an orb in the bucket grants +4 extra Mult & +3 Coins.',
  },
  'acorn-storm': {
    id: 'acorn-storm',
    name: 'Acorn Storm',
    rarity: 'rare',
    cost: 10,
    glyph: '※',
    description:
      'Every 12th peg bounce in a shot spawns 3 cascading mini-orbs.',
  },
  'fever-magnet': {
    id: 'fever-magnet',
    name: 'Fever Magnet',
    rarity: 'uncommon',
    cost: 7,
    glyph: '◎',
    description: 'All orbs gently pull toward nearby unhit Amber Fever Pegs.',
  },
  'brass-polishing': {
    id: 'brass-polishing',
    name: 'Brass Polishing',
    rarity: 'common',
    cost: 4,
    glyph: '✦',
    description: 'Every peg hit awards +20 extra Chips.',
  },
  'chain-conductor': {
    id: 'chain-conductor',
    name: 'Chain Conductor',
    rarity: 'uncommon',
    cost: 6,
    glyph: '⚡',
    description: 'Every Bomb blast or Volt Lightning chain grants +2 Mult.',
  },
  'lucky-clover': {
    id: 'lucky-clover',
    name: 'Lucky Clover',
    rarity: 'common',
    cost: 5,
    glyph: '♣',
    description: '+2 Starting Orbs at the beginning of every Ante.',
  },
  'glass-monocle': {
    id: 'glass-monocle',
    name: 'Glass Monocle',
    rarity: 'rare',
    cost: 8,
    glyph: '◉',
    description: 'All Cyan ×2 Mult pegs multiply live Mult by ×2.5 instead.',
  },
  'overclock-gear': {
    id: 'overclock-gear',
    name: 'Overclock Gear',
    rarity: 'uncommon',
    cost: 6,
    glyph: '⚙',
    description:
      'Spinning Brass Gear bounces grant +3 Mult instead of +1 Mult.',
  },
  'wide-chute': {
    id: 'wide-chute',
    name: 'Wide Velvet Chute',
    rarity: 'common',
    cost: 4,
    glyph: '⌴',
    description: 'Free-Ball Catch Bucket is +44px wider for easier catches.',
  },
  'blast-powder': {
    id: 'blast-powder',
    name: 'Blast Powder',
    rarity: 'common',
    cost: 5,
    glyph: '✸',
    description: 'Bomb Peg blast radius +35% and +40 bonus Chips per blast.',
  },
  'midas-gourd': {
    id: 'midas-gourd',
    name: 'Midas Gourd',
    rarity: 'common',
    cost: 5,
    glyph: '$',
    description: 'Gold Coin Pegs award +2 extra Coins and +40 extra Chips.',
  },
  'portal-resonance': {
    id: 'portal-resonance',
    name: 'Portal Resonance',
    rarity: 'uncommon',
    cost: 6,
    glyph: '◌',
    description:
      'Warping through a Clockwork Portal grants +3 Mult & +60 Chips.',
  },
  'combo-metronome': {
    id: 'combo-metronome',
    name: 'Combo Metronome',
    rarity: 'uncommon',
    cost: 7,
    glyph: '♪',
    description: 'Every 5th peg hit in a single shot grants +2 Mult.',
  },
  'seed-pouch': {
    id: 'seed-pouch',
    name: 'Bottomless Pouch',
    rarity: 'common',
    cost: 5,
    glyph: '❖',
    description: '+1 extra charge for every Specialty Orb each Ante.',
  },
  'velvet-cushion': {
    id: 'velvet-cushion',
    name: 'Velvet Cushion',
    rarity: 'uncommon',
    cost: 7,
    glyph: '⌒',
    description:
      'First orb lost to the floor each Ante re-drops from top ONCE.',
  },
  'fever-crown': {
    id: 'fever-crown',
    name: 'Golden Gourd Crown',
    rarity: 'rare',
    cost: 10,
    glyph: '♔',
    description:
      'Start every shot with +3 Base Mult and +60 Chips on Fever Pegs.',
  },
};

export interface Peg {
  id: number;
  x: number;
  y: number;
  r: number;
  kind: PegKind;
  hit: boolean;
  cleared: boolean;
  hitTime: number;
  pulse: number;
}

export interface GearWheel {
  id: number;
  x: number;
  y: number;
  r: number;
  angle: number;
  omega: number; // rad/s
  teeth: number;
  flash: number;
}

export interface PortalPair {
  id: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
  color: string;
  pulse: number;
}

export interface LiveOrb {
  id: number;
  type: OrbTypeId;
  isMini: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  spin: number;
  angle: number;
  hits: number;
  splitUsed: boolean;
  ghostUsed: boolean;
  portalCd: number;
  gearCd: number;
  stallTimer: number;
  lastCheckX: number;
  lastCheckY: number;
  trail: Array<{ x: number; y: number }>;
  alive: boolean;
}

export interface PopupText {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface BlastRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShopOffer {
  relicId: RelicId;
  cost: number;
  sold: boolean;
}

export interface BoardMeta {
  ante: number;
  name: string;
  subtitle: string;
  targetScore: number;
  baseOrbs: number;
  feverCount: number;
  accent: string;
}

export type GourdEvent =
  | { k: 'launch'; orbType: OrbTypeId; twin: boolean }
  | { k: 'peg'; kind: PegKind; combo: number; x: number; y: number }
  | { k: 'gear'; x: number; y: number; multGain: number }
  | { k: 'portal'; x: number; y: number }
  | { k: 'bomb'; x: number; y: number; cleared: number }
  | { k: 'lightning'; x: number; y: number }
  | { k: 'split'; x: number; y: number }
  | { k: 'ghost'; x: number; y: number }
  | { k: 'bucket'; x: number; y: number; coins: number }
  | { k: 'relic'; relicId: RelicId; label: string }
  | { k: 'slowmo'; x: number; y: number }
  | { k: 'fever-time' }
  | { k: 'shot-bank'; chips: number; mult: number; total: number }
  | { k: 'ante-clear'; ante: number; feverClear: boolean }
  | { k: 'shop-buy'; relicId: RelicId }
  | { k: 'shop-reroll' }
  | { k: 'run-over'; ante: number; score: number };

export interface GourdFeverSave {
  version: 1;
  bestScore: number;
  bestAnte: number;
  runsWon: number;
  totalRuns: number;
  unlockedRelics: RelicId[];
}

export interface TrajectoryPoint {
  x: number;
  y: number;
}

export interface GourdFeverGame {
  state: GameState;
  seed: number;
  rngState: number;
  time: number;
  paused: boolean;
  endless: boolean;

  ante: number;
  boardName: string;
  boardSubtitle: string;
  boardAccent: string;

  score: number;
  totalRunScore: number;
  targetScore: number;
  coins: number;

  orbsLeft: number;
  shotsTakenInAnte: number;
  selectedOrb: OrbTypeId;
  orbCharges: Record<OrbTypeId, number>;

  aimAngle: number;
  aimDir: number; // for keyboard aiming

  // Live shot Balatro telemetry
  shotChips: number;
  shotMult: number;
  shotCombo: number;
  shotTimer: number;
  lastShotChips: number;
  lastShotMult: number;
  lastShotTotal: number;
  bestShotTotal: number;
  echoPrismUsed: boolean;
  cushionUsedInAnte: boolean;
  resolveTimer: number;

  // Fever state & dramatic slow-mo zoom
  feverTotal: number;
  feverRemaining: number;
  feverTimeActive: boolean;
  feverTimeTimer: number;
  feverSlowMo: boolean;
  slowMoPulseCd: number;
  zoomTarget: { x: number; y: number };
  zoomAmount: number;
  screenShake: number;

  // Board entities
  pegs: Peg[];
  gears: GearWheel[];
  portals: PortalPair[];
  orbs: LiveOrb[];
  bucketX: number;
  bucketVx: number;
  bucketW: number;
  bucketFlash: number;

  // Relics & Enzo's Vault Shop
  relics: RelicId[];
  shopOffers: ShopOffer[];
  rerollCost: number;
  lastTriggeredRelic: RelicId | null;
  lastTriggeredRelicTimer: number;

  // Visual juice (read by renderer)
  popups: PopupText[];
  sparks: Spark[];
  arcs: LightningArc[];
  rings: BlastRing[];

  // Per-frame event stream for audio & tests
  events: GourdEvent[];
  nextEntityId: number;
}

export const BOARD_TABLE: readonly BoardMeta[] = [
  {
    ante: 1,
    name: 'Brass Pendulum',
    subtitle: 'Andean Clockwork Hall',
    targetScore: 1200,
    baseOrbs: 8,
    feverCount: 10,
    accent: '#f5b841',
  },
  {
    ante: 2,
    name: 'Velvet Chimes',
    subtitle: 'Dora’s Resonance Parlour',
    targetScore: 2200,
    baseOrbs: 8,
    feverCount: 11,
    accent: '#e07aff',
  },
  {
    ante: 3,
    name: 'Twin Escapement',
    subtitle: 'Interlocking Warp Cogs',
    targetScore: 3600,
    baseOrbs: 8,
    feverCount: 12,
    accent: '#42e3ff',
  },
  {
    ante: 4,
    name: 'Gourd Cathedral',
    subtitle: 'Vaulted Amber Arches',
    targetScore: 5500,
    baseOrbs: 8,
    feverCount: 12,
    accent: '#ff8a47',
  },
  {
    ante: 5,
    name: "Clockmaker's Spiral",
    subtitle: 'Golden Fibonacci Gear',
    targetScore: 8200,
    baseOrbs: 8,
    feverCount: 13,
    accent: '#ffd452',
  },
  {
    ante: 6,
    name: 'Emerald Foundry',
    subtitle: 'Blast Vaults & Prism Pockets',
    targetScore: 12000,
    baseOrbs: 8,
    feverCount: 13,
    accent: '#3fe899',
  },
  {
    ante: 7,
    name: 'Astral Astrolabe',
    subtitle: 'Triple-Gear Star Ring',
    targetScore: 17500,
    baseOrbs: 8,
    feverCount: 14,
    accent: '#7ea2ff',
  },
  {
    ante: 8,
    name: "Enzo's Treasury",
    subtitle: 'The Gilded Acorn Pyramid',
    targetScore: 25000,
    baseOrbs: 8,
    feverCount: 14,
    accent: '#ffcf33',
  },
  {
    ante: 9,
    name: 'Chrono Cascade',
    subtitle: 'High-Speed Pendulum Falls',
    targetScore: 36000,
    baseOrbs: 8,
    feverCount: 15,
    accent: '#ff66a3',
  },
  {
    ante: 10,
    name: 'Golden Gourd Grand Clock',
    subtitle: 'Final Ante · Grand Belltower',
    targetScore: 52000,
    baseOrbs: 9,
    feverCount: 16,
    accent: '#ffe066',
  },
];

// Deterministic Mulberry32 PRNG
function nextRand(g: GourdFeverGame): number {
  let t = (g.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function hasRelic(g: GourdFeverGame, id: RelicId): boolean {
  return g.relics.includes(id);
}

export function getBucketWidth(g: GourdFeverGame): number {
  return BASE_BUCKET_W + (hasRelic(g, 'wide-chute') ? 44 : 0);
}

export function freshSave(): GourdFeverSave {
  return {
    version: 1,
    bestScore: 0,
    bestAnte: 0,
    runsWon: 0,
    totalRuns: 0,
    unlockedRelics: [],
  };
}

export function parseSave(raw: string | null): GourdFeverSave | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GourdFeverSave>;
    if (!parsed || typeof parsed !== 'object') return null;
    const validRelics = Array.isArray(parsed.unlockedRelics)
      ? parsed.unlockedRelics.filter(
          (id): id is RelicId =>
            typeof id === 'string' &&
            Object.prototype.hasOwnProperty.call(RELIC_DEFS, id),
        )
      : [];
    return {
      version: 1,
      bestScore:
        typeof parsed.bestScore === 'number' &&
        Number.isFinite(parsed.bestScore) &&
        parsed.bestScore >= 0
          ? Math.floor(parsed.bestScore)
          : 0,
      bestAnte:
        typeof parsed.bestAnte === 'number' &&
        Number.isFinite(parsed.bestAnte) &&
        parsed.bestAnte >= 0
          ? Math.floor(parsed.bestAnte)
          : 0,
      runsWon:
        typeof parsed.runsWon === 'number' &&
        Number.isFinite(parsed.runsWon) &&
        parsed.runsWon >= 0
          ? Math.floor(parsed.runsWon)
          : 0,
      totalRuns:
        typeof parsed.totalRuns === 'number' &&
        Number.isFinite(parsed.totalRuns) &&
        parsed.totalRuns >= 0
          ? Math.floor(parsed.totalRuns)
          : 0,
      unlockedRelics: Array.from(new Set(validRelics)),
    };
  } catch {
    return null;
  }
}

export function recordRunSave(
  save: GourdFeverSave,
  g: GourdFeverGame,
  wonRun: boolean,
): GourdFeverSave {
  const mergedRelics = new Set<RelicId>(save.unlockedRelics);
  for (const r of g.relics) mergedRelics.add(r);
  return {
    version: 1,
    bestScore: Math.max(save.bestScore, Math.floor(g.totalRunScore)),
    bestAnte: Math.max(save.bestAnte, g.ante),
    runsWon: save.runsWon + (wonRun ? 1 : 0),
    totalRuns: save.totalRuns + 1,
    unlockedRelics: Array.from(mergedRelics),
  };
}

export function getBoardMeta(ante: number): BoardMeta {
  if (ante <= MAX_ANTE) {
    return BOARD_TABLE[Math.max(0, ante - 1)];
  }
  const base = BOARD_TABLE[(ante - 1) % MAX_ANTE];
  const extraAntes = ante - MAX_ANTE;
  const scaledTarget =
    Math.round((52000 * Math.pow(1.42, extraAntes)) / 500) * 500;
  return {
    ante,
    name: `${base.name} ∞`,
    subtitle: `Endless Fever · Ante ${ante}`,
    targetScore: scaledTarget,
    baseOrbs: 9,
    feverCount: Math.min(20, 16 + Math.floor(extraAntes / 2)),
    accent: base.accent,
  };
}

function makeFreshOrbCharges(g: GourdFeverGame): Record<OrbTypeId, number> {
  const bonus = hasRelic(g, 'seed-pouch') ? 1 : 0;
  return {
    'brass-acorn': -1,
    'split-seed': ORB_DEFS['split-seed'].baseCharges + bonus,
    'meteor-orb': ORB_DEFS['meteor-orb'].baseCharges + bonus,
    'ghost-orb': ORB_DEFS['ghost-orb'].baseCharges + bonus,
    'volt-orb': ORB_DEFS['volt-orb'].baseCharges + bonus,
    'gravity-plum': ORB_DEFS['gravity-plum'].baseCharges + bonus,
  };
}

interface RawPoint {
  x: number;
  y: number;
  preferKind?: PegKind;
}

function buildBoardGeometry(
  ante: number,
  g: GourdFeverGame,
): { pegs: Peg[]; gears: GearWheel[]; portals: PortalPair[] } {
  const layoutIdx = ((ante - 1) % MAX_ANTE) + 1;
  const rawPts: RawPoint[] = [];
  const gears: GearWheel[] = [];
  const portals: PortalPair[] = [];

  const addPt = (x: number, y: number, preferKind?: PegKind) => {
    if (
      x < WALL_LEFT + 26 ||
      x > WALL_RIGHT - 26 ||
      y < 146 ||
      y > BUCKET_Y - 68
    ) {
      return;
    }
    for (const p of rawPts) {
      if (Math.hypot(p.x - x, p.y - y) < 35) return;
    }
    rawPts.push({ x: Math.round(x), y: Math.round(y), preferKind });
  };

  if (layoutIdx === 1) {
    // Brass Pendulum: Sweeping symmetrical arcs around a central gear
    gears.push({
      id: g.nextEntityId++,
      x: 320,
      y: 385,
      r: 34,
      angle: 0,
      omega: 1.35,
      teeth: 12,
      flash: 0,
    });
    for (let row = 0; row < 6; row++) {
      const yBase = 178 + row * 72;
      const cols = row % 2 === 0 ? 7 : 6;
      for (let c = 0; c < cols; c++) {
        const t = c / (cols - 1);
        const x = 92 + t * 456;
        const arch = Math.sin(t * Math.PI) * (row < 3 ? 28 : -24);
        const y = yBase + arch;
        if (Math.hypot(x - 320, y - 385) < 64) continue;
        addPt(x, y);
      }
    }
  } else if (layoutIdx === 2) {
    // Velvet Chimes: Diamond lattice + twin counter-rotating gears
    gears.push(
      {
        id: g.nextEntityId++,
        x: 205,
        y: 365,
        r: 28,
        angle: 0,
        omega: 1.65,
        teeth: 10,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 435,
        y: 365,
        r: 28,
        angle: 0.4,
        omega: -1.65,
        teeth: 10,
        flash: 0,
      },
    );
    for (let r = 0; r < 7; r++) {
      const count = 4 + (r <= 3 ? r : 6 - r);
      const y = 166 + r * 70;
      const span = (count - 1) * 66;
      const startX = 320 - span * 0.5;
      for (let i = 0; i < count; i++) {
        const x = startX + i * 66;
        if (
          Math.hypot(x - 205, y - 365) < 58 ||
          Math.hypot(x - 435, y - 365) < 58
        ) {
          continue;
        }
        addPt(x, y);
      }
    }
    // Side chime pillars
    for (let s = 0; s < 4; s++) {
      addPt(78, 220 + s * 105);
      addPt(562, 220 + s * 105);
    }
  } else if (layoutIdx === 3) {
    // Twin Escapement: Interlocking gears + flank-to-crown portal pair
    gears.push(
      {
        id: g.nextEntityId++,
        x: 256,
        y: 375,
        r: 34,
        angle: 0,
        omega: 1.7,
        teeth: 12,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 384,
        y: 375,
        r: 34,
        angle: Math.PI / 12,
        omega: -1.7,
        teeth: 12,
        flash: 0,
      },
    );
    portals.push({
      id: g.nextEntityId++,
      ax: 92,
      ay: 545,
      bx: 548,
      by: 215,
      r: 20,
      color: '#4de4ff',
      pulse: 0,
    });
    for (let row = 0; row < 6; row++) {
      const y = 176 + row * 78;
      const cols = row % 2 === 0 ? 8 : 7;
      for (let c = 0; c < cols; c++) {
        const x = 84 + (c / (cols - 1)) * 472;
        if (
          Math.hypot(x - 256, y - 375) < 62 ||
          Math.hypot(x - 384, y - 375) < 62
        ) {
          continue;
        }
        addPt(x, y);
      }
    }
  } else if (layoutIdx === 4) {
    // Gourd Cathedral: Vaulted gothic arches + central bomb sanctum
    gears.push({
      id: g.nextEntityId++,
      x: 320,
      y: 448,
      r: 36,
      angle: 0,
      omega: -1.6,
      teeth: 14,
      flash: 0,
    });
    portals.push({
      id: g.nextEntityId++,
      ax: 546,
      ay: 550,
      bx: 94,
      by: 200,
      r: 20,
      color: '#ff7ce5',
      pulse: 0,
    });
    // Outer and inner gothic arches
    for (let a = 0; a < 11; a++) {
      const ang = Math.PI + (a / 10) * Math.PI;
      addPt(320 + Math.cos(ang) * 235, 390 + Math.sin(ang) * 215);
    }
    for (let a = 0; a < 9; a++) {
      const ang = Math.PI + (a / 8) * Math.PI;
      addPt(320 + Math.cos(ang) * 155, 390 + Math.sin(ang) * 145);
    }
    // Lower nave columns
    for (let r = 0; r < 4; r++) {
      const y = 415 + r * 58;
      addPt(110, y);
      addPt(175, y + 18);
      addPt(465, y + 18);
      addPt(530, y);
    }
    addPt(320, 315, 'bomb');
    addPt(255, 345, 'mult');
    addPt(385, 345, 'mult');
  } else if (layoutIdx === 5) {
    // Clockmaker's Spiral: Golden spiral around central high-speed cog
    gears.push({
      id: g.nextEntityId++,
      x: 320,
      y: 382,
      r: 38,
      angle: 0,
      omega: 2.2,
      teeth: 14,
      flash: 0,
    });
    portals.push({
      id: g.nextEntityId++,
      ax: 95,
      ay: 560,
      bx: 320,
      by: 162,
      r: 20,
      color: '#ffd452',
      pulse: 0,
    });
    const total = 44;
    for (let i = 0; i < total; i++) {
      const frac = i / total;
      const theta = i * 0.62;
      const rad = 74 + frac * 190;
      const x = 320 + Math.cos(theta) * rad * 1.12;
      const y = 382 + Math.sin(theta) * rad * 1.04;
      addPt(x, y);
    }
  } else if (layoutIdx === 6) {
    // Emerald Foundry: Bomb pockets + 2 gears + 2 portal pairs
    gears.push(
      {
        id: g.nextEntityId++,
        x: 175,
        y: 330,
        r: 30,
        angle: 0,
        omega: 1.9,
        teeth: 10,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 465,
        y: 330,
        r: 30,
        angle: 0.5,
        omega: -1.9,
        teeth: 10,
        flash: 0,
      },
    );
    portals.push(
      {
        id: g.nextEntityId++,
        ax: 90,
        ay: 555,
        bx: 545,
        by: 195,
        r: 19,
        color: '#3fe899',
        pulse: 0,
      },
      {
        id: g.nextEntityId++,
        ax: 550,
        ay: 555,
        bx: 95,
        by: 195,
        r: 19,
        color: '#4de4ff',
        pulse: 0,
      },
    );
    // Bomb clusters
    addPt(320, 270, 'bomb');
    addPt(200, 465, 'bomb');
    addPt(440, 465, 'bomb');
    addPt(320, 415, 'mult');
    for (let r = 0; r < 6; r++) {
      const y = 175 + r * 78;
      const cols = 7;
      for (let c = 0; c < cols; c++) {
        const x = 100 + c * 73 + (r % 2 === 1 ? 18 : -18);
        if (
          Math.hypot(x - 175, y - 330) < 58 ||
          Math.hypot(x - 465, y - 330) < 58
        ) {
          continue;
        }
        addPt(x, y);
      }
    }
  } else if (layoutIdx === 7) {
    // Astral Astrolabe: 3 gears + concentric star rings
    gears.push(
      {
        id: g.nextEntityId++,
        x: 320,
        y: 300,
        r: 30,
        angle: 0,
        omega: 2.0,
        teeth: 12,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 195,
        y: 470,
        r: 28,
        angle: 0.2,
        omega: -1.8,
        teeth: 10,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 445,
        y: 470,
        r: 28,
        angle: 0.7,
        omega: 1.8,
        teeth: 10,
        flash: 0,
      },
    );
    portals.push({
      id: g.nextEntityId++,
      ax: 320,
      ay: 580,
      bx: 320,
      by: 175,
      r: 20,
      color: '#9c7dff',
      pulse: 0,
    });
    for (let ring = 0; ring < 2; ring++) {
      const radX = ring === 0 ? 115 : 225;
      const radY = ring === 0 ? 115 : 205;
      const count = ring === 0 ? 12 : 20;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const x = 320 + Math.cos(a) * radX;
        const y = 385 + Math.sin(a) * radY;
        if (
          Math.hypot(x - 320, y - 300) < 58 ||
          Math.hypot(x - 195, y - 470) < 56 ||
          Math.hypot(x - 445, y - 470) < 56
        ) {
          continue;
        }
        addPt(x, y);
      }
    }
    for (let i = 0; i < 6; i++) {
      addPt(95 + i * 90, 610);
    }
  } else if (layoutIdx === 8) {
    // Enzo's Treasury: Gilded pyramid packed with coin & mult pegs
    gears.push(
      {
        id: g.nextEntityId++,
        x: 160,
        y: 440,
        r: 32,
        angle: 0,
        omega: 2.1,
        teeth: 12,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 480,
        y: 440,
        r: 32,
        angle: 0.4,
        omega: -2.1,
        teeth: 12,
        flash: 0,
      },
    );
    portals.push(
      {
        id: g.nextEntityId++,
        ax: 88,
        ay: 575,
        bx: 215,
        by: 175,
        r: 19,
        color: '#ffcf33',
        pulse: 0,
      },
      {
        id: g.nextEntityId++,
        ax: 552,
        ay: 575,
        bx: 425,
        by: 175,
        r: 19,
        color: '#4de4ff',
        pulse: 0,
      },
    );
    for (let row = 0; row < 8; row++) {
      const count = row + 2;
      const y = 172 + row * 60;
      const span = (count - 1) * 58;
      const startX = 320 - span * 0.5;
      for (let i = 0; i < count; i++) {
        const x = startX + i * 58;
        if (
          Math.hypot(x - 160, y - 440) < 60 ||
          Math.hypot(x - 480, y - 440) < 60
        ) {
          continue;
        }
        const pref =
          row === 3 && (i === 1 || i === count - 2)
            ? 'coin'
            : row === 5 && i === Math.floor(count / 2)
              ? 'bomb'
              : undefined;
        addPt(x, y, pref);
      }
    }
  } else if (layoutIdx === 9) {
    // Chrono Cascade: Staggered waterfall waves + 3 fast gears + 2 portals
    gears.push(
      {
        id: g.nextEntityId++,
        x: 215,
        y: 295,
        r: 28,
        angle: 0,
        omega: 2.35,
        teeth: 10,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 425,
        y: 295,
        r: 28,
        angle: 0.3,
        omega: -2.35,
        teeth: 10,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 320,
        y: 475,
        r: 34,
        angle: 0.5,
        omega: 2.5,
        teeth: 14,
        flash: 0,
      },
    );
    portals.push(
      {
        id: g.nextEntityId++,
        ax: 90,
        ay: 570,
        bx: 530,
        by: 185,
        r: 19,
        color: '#ff66a3',
        pulse: 0,
      },
      {
        id: g.nextEntityId++,
        ax: 550,
        ay: 570,
        bx: 110,
        by: 185,
        r: 19,
        color: '#4de4ff',
        pulse: 0,
      },
    );
    for (let row = 0; row < 7; row++) {
      const yBase = 172 + row * 68;
      const cols = 8;
      for (let c = 0; c < cols; c++) {
        const t = c / (cols - 1);
        const x = 86 + t * 468;
        const wave = Math.sin(t * Math.PI * 2 + row * 0.9) * 20;
        const y = yBase + wave;
        if (
          Math.hypot(x - 215, y - 295) < 56 ||
          Math.hypot(x - 425, y - 295) < 56 ||
          Math.hypot(x - 320, y - 475) < 62
        ) {
          continue;
        }
        addPt(x, y);
      }
    }
  } else {
    // Ante 10: The Golden Gourd Grand Clock — sunburst cathedral!
    gears.push(
      {
        id: g.nextEntityId++,
        x: 320,
        y: 385,
        r: 38,
        angle: 0,
        omega: 2.2,
        teeth: 16,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 165,
        y: 285,
        r: 26,
        angle: 0.2,
        omega: -2.4,
        teeth: 10,
        flash: 0,
      },
      {
        id: g.nextEntityId++,
        x: 475,
        y: 285,
        r: 26,
        angle: 0.5,
        omega: 2.4,
        teeth: 10,
        flash: 0,
      },
    );
    portals.push(
      {
        id: g.nextEntityId++,
        ax: 88,
        ay: 565,
        bx: 545,
        by: 190,
        r: 20,
        color: '#ffe066',
        pulse: 0,
      },
      {
        id: g.nextEntityId++,
        ax: 552,
        ay: 565,
        bx: 95,
        by: 190,
        r: 20,
        color: '#4de4ff',
        pulse: 0,
      },
    );
    // Sunburst rays + outer clock face numerals
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      addPt(320 + Math.cos(a) * 102, 385 + Math.sin(a) * 102);
      addPt(320 + Math.cos(a) * 188, 385 + Math.sin(a) * 182);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.1;
      const x = 320 + Math.cos(a) * 248;
      const y = 385 + Math.sin(a) * 228;
      if (
        Math.hypot(x - 165, y - 285) < 54 ||
        Math.hypot(x - 475, y - 285) < 54
      ) {
        continue;
      }
      addPt(x, y);
    }
    addPt(320, 210, 'bomb');
    addPt(320, 560, 'bomb');
  }

  // Filter out pegs overlapping portals
  const cleanPts = rawPts.filter((p) => {
    for (const pt of portals) {
      if (
        Math.hypot(p.x - pt.ax, p.y - pt.ay) < pt.r + PEG_RADIUS + 14 ||
        Math.hypot(p.x - pt.bx, p.y - pt.by) < pt.r + PEG_RADIUS + 14
      ) {
        return false;
      }
    }
    return true;
  });

  // Assign special peg kinds deterministically using PRNG
  const meta = getBoardMeta(ante);
  const pegs: Peg[] = cleanPts.map((pt) => ({
    id: g.nextEntityId++,
    x: pt.x,
    y: pt.y,
    r: PEG_RADIUS,
    kind: pt.preferKind ?? 'standard',
    hit: false,
    cleared: false,
    hitTime: -1,
    pulse: 0,
  }));

  // Shuffle indices of unassigned standard pegs
  const avail: number[] = [];
  for (let i = 0; i < pegs.length; i++) {
    if (pegs[i].kind === 'standard') avail.push(i);
  }
  for (let i = avail.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(g) * (i + 1));
    const tmp = avail[i];
    avail[i] = avail[j];
    avail[j] = tmp;
  }

  let cursor = 0;
  const assignKind = (kind: PegKind, count: number) => {
    let placed = pegs.filter((p) => p.kind === kind).length;
    while (placed < count && cursor < avail.length) {
      pegs[avail[cursor++]].kind = kind;
      placed++;
    }
  };

  const feverTarget = Math.min(meta.feverCount, Math.max(6, pegs.length - 10));
  assignKind('fever', feverTarget);
  assignKind('mult', Math.min(5, 3 + Math.floor(ante / 3)));
  assignKind('coin', Math.min(5, 3 + Math.floor(ante / 4)));
  assignKind('bomb', Math.min(4, 2 + Math.floor(ante / 4)));

  return { pegs, gears, portals };
}

function addPopup(
  g: GourdFeverGame,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
): void {
  if (g.popups.length > 48) g.popups.shift();
  g.popups.push({
    id: g.nextEntityId++,
    x: clamp(x, WALL_LEFT + 36, WALL_RIGHT - 36),
    y: clamp(y, WALL_TOP + 24, FLOOR_Y - 24),
    vy: -44,
    text,
    color,
    scale,
    life: 0.95,
    maxLife: 0.95,
  });
}

function addSparks(
  g: GourdFeverGame,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 180,
): void {
  for (let i = 0; i < count; i++) {
    if (g.sparks.length > 220) g.sparks.shift();
    const ang = nextRand(g) * Math.PI * 2;
    const spd = speed * (0.4 + nextRand(g) * 0.8);
    g.sparks.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      r: 2 + nextRand(g) * 3,
      color,
      life: 0.45 + nextRand(g) * 0.35,
      maxLife: 0.8,
    });
  }
}

function triggerRelicToast(
  g: GourdFeverGame,
  relicId: RelicId,
  label: string,
): void {
  g.lastTriggeredRelic = relicId;
  g.lastTriggeredRelicTimer = 1.6;
  g.events.push({ k: 'relic', relicId, label });
}

export function newGame(seed = 12701): GourdFeverGame {
  const g: GourdFeverGame = {
    state: 'TITLE',
    seed,
    rngState: seed >>> 0 || 12701,
    time: 0,
    paused: false,
    endless: false,

    ante: 1,
    boardName: BOARD_TABLE[0].name,
    boardSubtitle: BOARD_TABLE[0].subtitle,
    boardAccent: BOARD_TABLE[0].accent,

    score: 0,
    totalRunScore: 0,
    targetScore: BOARD_TABLE[0].targetScore,
    coins: 4,

    orbsLeft: BOARD_TABLE[0].baseOrbs,
    shotsTakenInAnte: 0,
    selectedOrb: 'brass-acorn',
    orbCharges: {
      'brass-acorn': -1,
      'split-seed': 2,
      'meteor-orb': 2,
      'ghost-orb': 2,
      'volt-orb': 2,
      'gravity-plum': 2,
    },

    aimAngle: Math.PI / 2,
    aimDir: 0,

    shotChips: 0,
    shotMult: 1,
    shotCombo: 0,
    shotTimer: 0,
    lastShotChips: 0,
    lastShotMult: 1,
    lastShotTotal: 0,
    bestShotTotal: 0,
    echoPrismUsed: false,
    cushionUsedInAnte: false,
    resolveTimer: 0,

    feverTotal: 0,
    feverRemaining: 0,
    feverTimeActive: false,
    feverTimeTimer: 0,
    feverSlowMo: false,
    slowMoPulseCd: 0,
    zoomTarget: { x: BOARD_W / 2, y: BOARD_H / 2 },
    zoomAmount: 0,
    screenShake: 0,

    pegs: [],
    gears: [],
    portals: [],
    orbs: [],
    bucketX: BOARD_W / 2,
    bucketVx: BUCKET_SPEED,
    bucketW: BASE_BUCKET_W,
    bucketFlash: 0,

    relics: [],
    shopOffers: [],
    rerollCost: REROLL_COST,
    lastTriggeredRelic: null,
    lastTriggeredRelicTimer: 0,

    popups: [],
    sparks: [],
    arcs: [],
    rings: [],

    events: [],
    nextEntityId: 1,
  };

  setupAnte(g, 1);
  g.state = 'TITLE';
  return g;
}

export function startRun(g: GourdFeverGame, seed?: number): void {
  const runSeed = seed ?? g.seed;
  g.seed = runSeed;
  g.rngState = runSeed >>> 0 || 12701;
  g.time = 0;
  g.paused = false;
  g.endless = false;
  g.totalRunScore = 0;
  g.coins = 5;
  g.relics = [];
  g.shopOffers = [];
  g.rerollCost = REROLL_COST;
  g.bestShotTotal = 0;
  g.lastShotChips = 0;
  g.lastShotMult = 1;
  g.lastShotTotal = 0;
  g.lastTriggeredRelic = null;
  g.lastTriggeredRelicTimer = 0;
  g.selectedOrb = 'brass-acorn';
  g.events = [];

  setupAnte(g, 1);
  g.state = 'AIMING';
}

export function setupAnte(g: GourdFeverGame, ante: number): void {
  const meta = getBoardMeta(ante);
  g.ante = ante;
  g.boardName = meta.name;
  g.boardSubtitle = meta.subtitle;
  g.boardAccent = meta.accent;
  g.score = 0;
  g.targetScore = meta.targetScore;
  g.orbsLeft = meta.baseOrbs + (hasRelic(g, 'lucky-clover') ? 2 : 0);
  g.shotsTakenInAnte = 0;
  g.orbCharges = makeFreshOrbCharges(g);
  g.selectedOrb = 'brass-acorn';

  g.shotChips = 0;
  g.shotMult = hasRelic(g, 'fever-crown') ? 4 : 1;
  g.shotCombo = 0;
  g.shotTimer = 0;
  g.echoPrismUsed = false;
  g.cushionUsedInAnte = false;
  g.resolveTimer = 0;

  g.feverTimeActive = false;
  g.feverTimeTimer = 0;
  g.feverSlowMo = false;
  g.slowMoPulseCd = 0;
  g.zoomAmount = 0;
  g.screenShake = 0;

  const built = buildBoardGeometry(ante, g);
  g.pegs = built.pegs;
  g.gears = built.gears;
  g.portals = built.portals;
  g.orbs = [];
  g.popups = [];
  g.sparks = [];
  g.arcs = [];
  g.rings = [];

  g.feverTotal = g.pegs.filter((p) => p.kind === 'fever').length;
  g.feverRemaining = g.feverTotal;

  g.bucketW = getBucketWidth(g);
  g.bucketX = BOARD_W / 2;
  g.bucketVx = BUCKET_SPEED + Math.min(70, (ante - 1) * 7);
  g.bucketFlash = 0;
  g.aimAngle = Math.PI / 2;
}

export function setAimAngle(g: GourdFeverGame, angle: number): void {
  g.aimAngle = clamp(angle, AIM_MIN, AIM_MAX);
}

export function setAimToward(g: GourdFeverGame, tx: number, ty: number): void {
  const dx = tx - LAUNCHER_X;
  const dy = Math.max(12, ty - LAUNCHER_Y);
  setAimAngle(g, Math.atan2(dy, dx));
}

export function selectOrbType(g: GourdFeverGame, type: OrbTypeId): boolean {
  if (g.state !== 'AIMING') return false;
  const charges = g.orbCharges[type];
  if (charges === 0) return false;
  g.selectedOrb = type;
  return true;
}

export function cycleOrbType(g: GourdFeverGame, dir: 1 | -1 = 1): OrbTypeId {
  if (g.state !== 'AIMING') return g.selectedOrb;
  const idx = ORB_ORDER.indexOf(g.selectedOrb);
  for (let stepIdx = 1; stepIdx <= ORB_ORDER.length; stepIdx++) {
    const nextIdx = (idx + dir * stepIdx + ORB_ORDER.length) % ORB_ORDER.length;
    const cand = ORB_ORDER[nextIdx];
    if (g.orbCharges[cand] !== 0) {
      g.selectedOrb = cand;
      return cand;
    }
  }
  g.selectedOrb = 'brass-acorn';
  return g.selectedOrb;
}

function createOrb(
  g: GourdFeverGame,
  type: OrbTypeId,
  x: number,
  y: number,
  vx: number,
  vy: number,
  isMini = false,
): LiveOrb {
  const r = isMini
    ? MINI_ORB_RADIUS
    : type === 'meteor-orb'
      ? METEOR_RADIUS
      : ORB_RADIUS;
  return {
    id: g.nextEntityId++,
    type,
    isMini,
    x,
    y,
    vx,
    vy,
    r,
    spin: 0,
    angle: 0,
    hits: 0,
    splitUsed: false,
    ghostUsed: false,
    portalCd: 0,
    gearCd: 0,
    stallTimer: 0,
    lastCheckX: x,
    lastCheckY: y,
    trail: [{ x, y }],
    alive: true,
  };
}

export function fireOrb(g: GourdFeverGame): boolean {
  if (g.state !== 'AIMING' || g.orbsLeft <= 0) return false;

  let chosen = g.selectedOrb;
  if (g.orbCharges[chosen] === 0) {
    chosen = 'brass-acorn';
    g.selectedOrb = chosen;
  }
  if (g.orbCharges[chosen] > 0) {
    g.orbCharges[chosen]--;
  }

  g.orbsLeft--;
  g.shotsTakenInAnte++;
  g.shotChips = 0;
  g.shotMult = hasRelic(g, 'fever-crown') ? 4 : 1;
  g.shotCombo = 0;
  g.shotTimer = 0;
  g.echoPrismUsed = false;
  g.feverSlowMo = false;

  const speed = chosen === 'meteor-orb' ? LAUNCH_SPEED + 45 : LAUNCH_SPEED;
  const startX = LAUNCHER_X + Math.cos(g.aimAngle) * LAUNCHER_BARREL;
  const startY = LAUNCHER_Y + Math.sin(g.aimAngle) * LAUNCHER_BARREL;

  const isTwin = hasRelic(g, 'twin-launcher') && g.shotsTakenInAnte === 1;
  if (isTwin) {
    const spread = 0.085;
    for (const off of [-spread, spread]) {
      const a = clamp(g.aimAngle + off, AIM_MIN, AIM_MAX);
      g.orbs.push(
        createOrb(
          g,
          chosen,
          LAUNCHER_X + Math.cos(a) * LAUNCHER_BARREL,
          LAUNCHER_Y + Math.sin(a) * LAUNCHER_BARREL,
          Math.cos(a) * speed,
          Math.sin(a) * speed,
          false,
        ),
      );
    }
    triggerRelicToast(g, 'twin-launcher', 'TWIN LAUNCHER!');
  } else {
    g.orbs.push(
      createOrb(
        g,
        chosen,
        startX,
        startY,
        Math.cos(g.aimAngle) * speed,
        Math.sin(g.aimAngle) * speed,
        false,
      ),
    );
  }

  g.events.push({ k: 'launch', orbType: chosen, twin: isTwin });
  g.state = 'FIRING';

  // Auto-fallback selected orb if charges depleted
  if (g.orbCharges[g.selectedOrb] === 0) {
    g.selectedOrb = 'brass-acorn';
  }
  return true;
}

export function computeTrajectoryPreview(
  g: GourdFeverGame,
  steps = 36,
): TrajectoryPoint[] {
  const pts: TrajectoryPoint[] = [];
  const chosen =
    g.orbCharges[g.selectedOrb] === 0 ? 'brass-acorn' : g.selectedOrb;
  const speed = chosen === 'meteor-orb' ? LAUNCH_SPEED + 45 : LAUNCH_SPEED;
  const r = chosen === 'meteor-orb' ? METEOR_RADIUS : ORB_RADIUS;
  let x = LAUNCHER_X + Math.cos(g.aimAngle) * LAUNCHER_BARREL;
  let y = LAUNCHER_Y + Math.sin(g.aimAngle) * LAUNCHER_BARREL;
  let vx = Math.cos(g.aimAngle) * speed;
  let vy = Math.sin(g.aimAngle) * speed;
  const stepDt = 0.018;

  for (let i = 0; i < steps; i++) {
    pts.push({ x, y });
    vy += GRAVITY * stepDt;
    x += vx * stepDt;
    y += vy * stepDt;
    if (x < WALL_LEFT + r) {
      x = WALL_LEFT + r;
      vx = Math.abs(vx) * 0.86;
    } else if (x > WALL_RIGHT - r) {
      x = WALL_RIGHT - r;
      vx = -Math.abs(vx) * 0.86;
    }
    // Stop preview right at first peg/gear impact for authentic aiming feel
    let hitSomething = false;
    for (const p of g.pegs) {
      if (p.cleared) continue;
      if (Math.hypot(x - p.x, y - p.y) <= r + p.r) {
        pts.push({ x, y });
        hitSomething = true;
        break;
      }
    }
    if (!hitSomething) {
      for (const gear of g.gears) {
        if (Math.hypot(x - gear.x, y - gear.y) <= r + gear.r) {
          pts.push({ x, y });
          hitSomething = true;
          break;
        }
      }
    }
    if (hitSomething || y > BUCKET_Y) break;
  }
  return pts;
}

function checkFeverTimeTrigger(g: GourdFeverGame): void {
  if (g.feverTimeActive) return;
  const remaining = g.pegs.filter(
    (p) => p.kind === 'fever' && !p.hit && !p.cleared,
  ).length;
  g.feverRemaining = remaining;

  if (remaining === 0 && g.feverTotal > 0) {
    g.feverTimeActive = true;
    g.feverTimeTimer = 3.2;
    g.feverSlowMo = false;
    g.shotMult = Math.round(g.shotMult * 3 * 10) / 10;
    g.shotChips += 500;
    g.coins += 4;
    g.screenShake = 14;
    addPopup(g, BOARD_W / 2, 230, 'FEVER TIME! ×3 MULT!', '#ffe066', 1.55);
    addSparks(g, BOARD_W / 2, 320, '#ffe066', 36, 300);
    addSparks(g, BOARD_W / 2, 320, '#ff66cc', 28, 280);
    addSparks(g, BOARD_W / 2, 320, '#4de4ff', 28, 280);
    g.events.push({ k: 'fever-time' });
  }
}

function hitPeg(
  g: GourdFeverGame,
  peg: Peg,
  orb: LiveOrb | null,
  fromChain = false,
  instantClear = false,
): void {
  if (peg.cleared) return;

  if (peg.hit) {
    // Already lit peg gives a small rebound tick
    g.shotChips += 5;
    peg.pulse = 1;
    if (instantClear) peg.cleared = true;
    return;
  }

  peg.hit = true;
  peg.hitTime = g.time;
  peg.pulse = 1.4;
  if (instantClear) peg.cleared = true;

  g.shotCombo++;
  if (orb) orb.hits++;

  let chips = 15;
  let popupColor = '#f5d27a';
  let popupLabel = '';

  if (peg.kind === 'standard') {
    chips = 15;
    popupColor = '#f5d27a';
  } else if (peg.kind === 'fever') {
    chips = 50;
    if (hasRelic(g, 'fever-crown')) chips += 60;
    if (orb && orb.type === 'gravity-plum') chips += 25;
    // Fever progress ladder bonus
    const clearedRatio =
      g.feverTotal > 0
        ? (g.feverTotal - g.feverRemaining + 1) / g.feverTotal
        : 0;
    if (clearedRatio >= 0.75) {
      g.shotMult += 2;
    } else if (clearedRatio >= 0.5) {
      g.shotMult += 1;
    }
    popupColor = '#ffaa2b';
    popupLabel = `FEVER +${chips}`;
  } else if (peg.kind === 'mult') {
    chips = 25;
    const factor = hasRelic(g, 'glass-monocle') ? 2.5 : 2;
    g.shotMult = Math.round(g.shotMult * factor * 10) / 10;
    popupColor = '#4de4ff';
    popupLabel = factor === 2.5 ? '×2.5 MULT!' : '×2 MULT!';
    if (hasRelic(g, 'glass-monocle')) {
      triggerRelicToast(g, 'glass-monocle', 'GLASS MONOCLE ×2.5!');
    }
    // Echo Prism relic: first ×2 peg spawns a mini-orb!
    if (hasRelic(g, 'echo-prism') && !g.echoPrismUsed && g.orbs.length < 14) {
      g.echoPrismUsed = true;
      const ang = -Math.PI * 0.5 + (nextRand(g) - 0.5) * 1.1;
      g.orbs.push(
        createOrb(
          g,
          'brass-acorn',
          peg.x,
          peg.y - 12,
          Math.cos(ang) * 320,
          Math.sin(ang) * 320,
          true,
        ),
      );
      triggerRelicToast(g, 'echo-prism', 'ECHO PRISM MINI-ORB!');
      addSparks(g, peg.x, peg.y, '#4de4ff', 14, 210);
    }
  } else if (peg.kind === 'coin') {
    const coinGain = 2 + (hasRelic(g, 'midas-gourd') ? 2 : 0);
    chips = 30 + (hasRelic(g, 'midas-gourd') ? 40 : 0);
    g.coins += coinGain;
    popupColor = '#ffe252';
    popupLabel = `+${coinGain} COINS!`;
    if (hasRelic(g, 'midas-gourd')) {
      triggerRelicToast(g, 'midas-gourd', `MIDAS +${coinGain} COINS!`);
    }
  } else if (peg.kind === 'bomb') {
    chips = 40 + (hasRelic(g, 'blast-powder') ? 40 : 0);
    peg.cleared = true;
    popupColor = '#4dff9b';
    popupLabel = 'BOOM!';
  }

  // Brass Acorn orb bonus & Brass Polishing relic
  if (orb && orb.type === 'brass-acorn' && !orb.isMini) {
    chips += 10;
  }
  if (hasRelic(g, 'brass-polishing')) {
    chips += 20;
  }

  g.shotChips += chips;
  if (!popupLabel) {
    popupLabel = `+${chips}`;
  }
  addPopup(
    g,
    peg.x,
    peg.y - 10,
    popupLabel,
    popupColor,
    peg.kind === 'standard' ? 0.92 : 1.18,
  );
  addSparks(g, peg.x, peg.y, popupColor, peg.kind === 'standard' ? 6 : 14, 175);

  g.events.push({
    k: 'peg',
    kind: peg.kind,
    combo: g.shotCombo,
    x: peg.x,
    y: peg.y,
  });

  // Combo Metronome relic: every 5th hit adds +2 Mult
  if (hasRelic(g, 'combo-metronome') && g.shotCombo % 5 === 0) {
    g.shotMult += 2;
    addPopup(g, peg.x, peg.y - 28, '+2 MULT ♪', '#f0a6ff', 1.05);
    triggerRelicToast(g, 'combo-metronome', 'METRONOME +2 MULT!');
  }

  // Acorn Storm relic: every 12th hit spawns 3 cascading mini-orbs
  if (
    hasRelic(g, 'acorn-storm') &&
    g.shotCombo % 12 === 0 &&
    g.orbs.length < 16
  ) {
    for (let k = -1; k <= 1; k++) {
      const ang = -Math.PI * 0.5 + k * 0.55;
      g.orbs.push(
        createOrb(
          g,
          'brass-acorn',
          peg.x,
          peg.y - 10,
          Math.cos(ang) * 340,
          Math.sin(ang) * 340,
          true,
        ),
      );
    }
    triggerRelicToast(g, 'acorn-storm', 'ACORN STORM ×3!');
    addPopup(g, peg.x, peg.y - 36, 'ACORN STORM!', '#ffe066', 1.25);
  }

  // Specialty orb triggers (only when directly struck by an orb)
  if (orb && !fromChain) {
    // Split-Seed orb: splits on first Fever or Mult hit!
    if (
      orb.type === 'split-seed' &&
      !orb.splitUsed &&
      (peg.kind === 'fever' || peg.kind === 'mult') &&
      g.orbs.length < 14
    ) {
      orb.splitUsed = true;
      const spd = Math.max(320, Math.hypot(orb.vx, orb.vy));
      const baseAng = Math.atan2(orb.vy, orb.vx);
      const clone = createOrb(
        g,
        'split-seed',
        orb.x,
        orb.y,
        Math.cos(baseAng + 0.42) * spd,
        Math.sin(baseAng + 0.42) * spd,
        false,
      );
      clone.splitUsed = true;
      orb.vx = Math.cos(baseAng - 0.35) * spd;
      orb.vy = Math.sin(baseAng - 0.35) * spd;
      g.orbs.push(clone);
      addPopup(g, orb.x, orb.y - 24, 'SPLIT-SEED!', '#52e09b', 1.2);
      addSparks(g, orb.x, orb.y, '#52e09b', 16, 220);
      g.events.push({ k: 'split', x: orb.x, y: orb.y });
    }

    // Volt Acorn orb: every 3rd hit arcs lightning to 2 nearest unhit pegs!
    if (orb.type === 'volt-orb' && orb.hits % 3 === 0) {
      const nearby = g.pegs
        .filter((p) => !p.hit && !p.cleared && p.id !== peg.id)
        .map((p) => ({ p, d: Math.hypot(p.x - peg.x, p.y - peg.y) }))
        .filter((e) => e.d <= 155)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      if (nearby.length > 0) {
        g.shotMult += 1;
        if (hasRelic(g, 'chain-conductor')) {
          g.shotMult += 2;
          triggerRelicToast(g, 'chain-conductor', 'CONDUCTOR +2 MULT!');
        }
        g.events.push({ k: 'lightning', x: peg.x, y: peg.y });
        for (const target of nearby) {
          g.arcs.push({
            x1: peg.x,
            y1: peg.y,
            x2: target.p.x,
            y2: target.p.y,
            life: 0.32,
            maxLife: 0.32,
            color: '#4de4ff',
          });
          hitPeg(g, target.p, orb, true, false);
        }
      }
    }
  }

  // Bomb peg radial detonation!
  if (peg.kind === 'bomb') {
    const blastR = hasRelic(g, 'blast-powder') ? 132 : 98;
    g.rings.push({
      x: peg.x,
      y: peg.y,
      r: 14,
      maxR: blastR,
      color: '#4dff9b',
      life: 0.42,
      maxLife: 0.42,
    });
    g.screenShake = Math.max(g.screenShake, 9);
    const victims = g.pegs.filter(
      (p) =>
        !p.cleared &&
        p.id !== peg.id &&
        Math.hypot(p.x - peg.x, p.y - peg.y) <= blastR,
    );
    let clearedCount = 0;
    for (const v of victims) {
      if (!v.hit) {
        clearedCount++;
        hitPeg(g, v, orb, true, true);
      } else {
        v.cleared = true;
      }
    }
    if (hasRelic(g, 'chain-conductor')) {
      g.shotMult += 2;
      triggerRelicToast(g, 'chain-conductor', 'CONDUCTOR +2 MULT!');
    }
    g.events.push({ k: 'bomb', x: peg.x, y: peg.y, cleared: clearedCount });
  }

  checkFeverTimeTrigger(g);
}

function updateSlowMoState(g: GourdFeverGame, dt: number): void {
  const remainingFevers = g.pegs.filter(
    (p) => p.kind === 'fever' && !p.hit && !p.cleared,
  );
  g.feverRemaining = remainingFevers.length;

  let shouldSlow = false;
  let targetX = g.zoomTarget.x;
  let targetY = g.zoomTarget.y;

  if (
    g.state === 'FIRING' &&
    remainingFevers.length > 0 &&
    remainingFevers.length <= 2
  ) {
    let bestDist = 96;
    for (const orb of g.orbs) {
      if (!orb.alive) continue;
      for (const fp of remainingFevers) {
        const d = Math.hypot(orb.x - fp.x, orb.y - fp.y);
        if (d < bestDist) {
          bestDist = d;
          shouldSlow = true;
          targetX = fp.x;
          targetY = fp.y;
        }
      }
    }
  }

  const wasSlow = g.feverSlowMo;
  g.feverSlowMo = shouldSlow;
  if (shouldSlow) {
    g.zoomTarget = { x: targetX, y: targetY };
    g.zoomAmount = Math.min(1, g.zoomAmount + dt * 5.2);
    g.slowMoPulseCd -= dt;
    if (!wasSlow || g.slowMoPulseCd <= 0) {
      g.slowMoPulseCd = 0.55;
      g.events.push({ k: 'slowmo', x: targetX, y: targetY });
    }
  } else {
    g.zoomAmount = Math.max(0, g.zoomAmount - dt * 3.8);
  }
}

function resolveShot(g: GourdFeverGame): void {
  const shotTotal = Math.round(g.shotChips * g.shotMult);
  g.lastShotChips = g.shotChips;
  g.lastShotMult = g.shotMult;
  g.lastShotTotal = shotTotal;
  if (shotTotal > g.bestShotTotal) g.bestShotTotal = shotTotal;

  g.score += shotTotal;
  g.totalRunScore += shotTotal;

  g.events.push({
    k: 'shot-bank',
    chips: g.shotChips,
    mult: g.shotMult,
    total: shotTotal,
  });

  if (shotTotal > 0) {
    addPopup(
      g,
      BOARD_W / 2,
      195,
      `+${shotTotal.toLocaleString()} PTS`,
      '#ffe066',
      1.38,
    );
  }

  // Clear all hit pegs in a burst
  for (const peg of g.pegs) {
    if (peg.hit && !peg.cleared) {
      peg.cleared = true;
      addSparks(
        g,
        peg.x,
        peg.y,
        peg.kind === 'fever' ? '#ffaa2b' : '#e8b954',
        5,
        120,
      );
    }
  }

  g.feverSlowMo = false;

  // Check Ante Clear (Target Score met OR Fever Clear!)
  const feverClear = g.feverTimeActive || g.feverRemaining === 0;
  if (g.score >= g.targetScore || feverClear) {
    // Award unused orb bonus!
    const orbBonus = g.orbsLeft * 250;
    if (orbBonus > 0) {
      g.score += orbBonus;
      g.totalRunScore += orbBonus;
    }
    const coinReward = 5 + Math.min(5, g.orbsLeft) + (feverClear ? 3 : 0);
    g.coins += coinReward;
    g.events.push({ k: 'ante-clear', ante: g.ante, feverClear });

    if (g.ante === MAX_ANTE && !g.endless) {
      g.state = 'VICTORY';
    } else {
      openShop(g);
    }
    return;
  }

  // Out of orbs -> Run Over
  if (g.orbsLeft <= 0) {
    g.state = 'RUN_OVER';
    g.events.push({ k: 'run-over', ante: g.ante, score: g.totalRunScore });
    return;
  }

  // Ready for next shot
  g.shotChips = 0;
  g.shotMult = hasRelic(g, 'fever-crown') ? 4 : 1;
  g.shotCombo = 0;
  g.state = 'AIMING';
}

function generateShopOffers(g: GourdFeverGame): ShopOffer[] {
  const pool = RELIC_ORDER.filter((id) => !g.relics.includes(id));
  // Deterministic Fisher-Yates shuffle
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(g) * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, 3).map((relicId) => ({
    relicId,
    cost: RELIC_DEFS[relicId].cost,
    sold: false,
  }));
}

export function openShop(g: GourdFeverGame): void {
  g.state = 'SHOP';
  g.rerollCost = REROLL_COST;
  g.shopOffers = generateShopOffers(g);
}

export function buyShopOffer(g: GourdFeverGame, offerIndex: number): boolean {
  if (g.state !== 'SHOP') return false;
  const offer = g.shopOffers[offerIndex];
  if (!offer || offer.sold) return false;
  if (g.coins < offer.cost) return false;
  if (g.relics.length >= MAX_RELICS) return false;
  if (g.relics.includes(offer.relicId)) return false;

  g.coins -= offer.cost;
  offer.sold = true;
  g.relics.push(offer.relicId);
  g.bucketW = getBucketWidth(g);
  g.events.push({ k: 'shop-buy', relicId: offer.relicId });
  return true;
}

export function sellRelic(g: GourdFeverGame, relicId: RelicId): boolean {
  if (g.state !== 'SHOP') return false;
  const idx = g.relics.indexOf(relicId);
  if (idx === -1) return false;
  g.relics.splice(idx, 1);
  const refund = Math.max(2, Math.floor(RELIC_DEFS[relicId].cost / 2));
  g.coins += refund;
  g.bucketW = getBucketWidth(g);
  return true;
}

export function rerollShop(g: GourdFeverGame): boolean {
  if (g.state !== 'SHOP') return false;
  if (g.coins < g.rerollCost) return false;
  g.coins -= g.rerollCost;
  g.rerollCost += 1;
  g.shopOffers = generateShopOffers(g);
  g.events.push({ k: 'shop-reroll' });
  return true;
}

export function proceedFromShop(g: GourdFeverGame): boolean {
  if (g.state !== 'SHOP') return false;
  setupAnte(g, g.ante + 1);
  g.state = 'AIMING';
  return true;
}

export function enterEndlessMode(g: GourdFeverGame): boolean {
  if (g.state !== 'VICTORY') return false;
  g.endless = true;
  openShop(g);
  return true;
}

function stepPhysicsSubstep(g: GourdFeverGame, subDt: number): void {
  // Rotate brass gears
  for (const gear of g.gears) {
    gear.angle += gear.omega * subDt;
    if (gear.flash > 0) gear.flash = Math.max(0, gear.flash - subDt * 3);
  }

  // Glide free-ball catch bucket
  g.bucketW = getBucketWidth(g);
  g.bucketX += g.bucketVx * subDt;
  const minBx = WALL_LEFT + g.bucketW * 0.5 + 8;
  const maxBx = WALL_RIGHT - g.bucketW * 0.5 - 8;
  if (g.bucketX < minBx) {
    g.bucketX = minBx;
    g.bucketVx = Math.abs(g.bucketVx);
  } else if (g.bucketX > maxBx) {
    g.bucketX = maxBx;
    g.bucketVx = -Math.abs(g.bucketVx);
  }

  // Update each live orb
  const magnetRelic = hasRelic(g, 'fever-magnet');

  for (let i = 0; i < g.orbs.length; i++) {
    const orb = g.orbs[i];
    if (!orb.alive) continue;

    if (orb.portalCd > 0) orb.portalCd = Math.max(0, orb.portalCd - subDt);
    if (orb.gearCd > 0) orb.gearCd = Math.max(0, orb.gearCd - subDt);

    // Gravity
    orb.vy += GRAVITY * subDt;

    // Gentle homing for Gravity Plum orb and/or Fever Magnet relic
    if (orb.type === 'gravity-plum' || magnetRelic) {
      let nearPeg: Peg | null = null;
      let nearDist = orb.type === 'gravity-plum' ? 270 : 185;
      for (const p of g.pegs) {
        if (p.kind !== 'fever' || p.hit || p.cleared) continue;
        const d = Math.hypot(p.x - orb.x, p.y - orb.y);
        if (d < nearDist && d > 1) {
          nearDist = d;
          nearPeg = p;
        }
      }
      if (nearPeg) {
        const pull =
          (orb.type === 'gravity-plum' ? 220 : 0) + (magnetRelic ? 145 : 0);
        orb.vx += ((nearPeg.x - orb.x) / nearDist) * pull * subDt;
        orb.vy += ((nearPeg.y - orb.y) / nearDist) * pull * subDt;
      }
    }

    // Clamp max velocity to prevent extreme energy spikes
    const spdSq = orb.vx * orb.vx + orb.vy * orb.vy;
    if (spdSq > 980 * 980) {
      const s = 980 / Math.sqrt(spdSq);
      orb.vx *= s;
      orb.vy *= s;
    }

    orb.x += orb.vx * subDt;
    orb.y += orb.vy * subDt;
    orb.angle += orb.spin * subDt;
    orb.spin *= 1 - 0.8 * subDt;

    // Wall collisions
    if (orb.x - orb.r < WALL_LEFT) {
      orb.x = WALL_LEFT + orb.r;
      orb.vx = Math.abs(orb.vx) * 0.86;
      orb.spin = orb.vy * 0.02;
    } else if (orb.x + orb.r > WALL_RIGHT) {
      orb.x = WALL_RIGHT - orb.r;
      orb.vx = -Math.abs(orb.vx) * 0.86;
      orb.spin = -orb.vy * 0.02;
    }
    if (orb.y - orb.r < WALL_TOP) {
      orb.y = WALL_TOP + orb.r;
      orb.vy = Math.abs(orb.vy) * 0.84;
    }

    // Paired Warp Portal check
    if (orb.portalCd <= 0) {
      for (const portal of g.portals) {
        const dA = Math.hypot(orb.x - portal.ax, orb.y - portal.ay);
        const dB = Math.hypot(orb.x - portal.bx, orb.y - portal.by);
        const triggerR = portal.r + orb.r * 0.35;
        if (dA < triggerR || dB < triggerR) {
          const toB = dA < triggerR;
          const ex = toB ? portal.bx : portal.ax;
          const ey = toB ? portal.by : portal.ay;
          const spd = Math.max(330, Math.hypot(orb.vx, orb.vy));
          const dirX =
            Math.abs(orb.vx) < 20 && Math.abs(orb.vy) < 20 ? 0 : orb.vx / spd;
          const dirY =
            Math.abs(orb.vx) < 20 && Math.abs(orb.vy) < 20 ? 1 : orb.vy / spd;
          orb.x = ex + dirX * (portal.r + orb.r + 4);
          orb.y = ey + dirY * (portal.r + orb.r + 4);
          orb.vx = dirX * spd;
          orb.vy = dirY * spd;
          orb.portalCd = 0.45;
          portal.pulse = 1;

          const portalMult = hasRelic(g, 'portal-resonance') ? 3 : 1;
          const portalChips = hasRelic(g, 'portal-resonance') ? 60 : 15;
          g.shotMult += portalMult;
          g.shotChips += portalChips;
          addPopup(
            g,
            ex,
            ey - 16,
            `WARP +${portalMult} MULT`,
            portal.color,
            1.1,
          );
          addSparks(g, ex, ey, portal.color, 14, 210);
          if (hasRelic(g, 'portal-resonance')) {
            triggerRelicToast(
              g,
              'portal-resonance',
              'PORTAL RESONANCE +3 MULT!',
            );
          }
          g.events.push({ k: 'portal', x: ex, y: ey });
          break;
        }
      }
    }

    // Spinning Brass Gear collisions
    for (const gear of g.gears) {
      const dx = orb.x - gear.x;
      const dy = orb.y - gear.y;
      const dist = Math.hypot(dx, dy);
      const minD = orb.r + gear.r;
      if (dist < minD && dist > 0.0001) {
        const nx = dx / dist;
        const ny = dy / dist;
        orb.x = gear.x + nx * (minD + 0.5);
        orb.y = gear.y + ny * (minD + 0.5);

        const vn = orb.vx * nx + orb.vy * ny;
        if (vn < 0) {
          const rest = 0.94;
          orb.vx -= (1 + rest) * vn * nx;
          orb.vy -= (1 + rest) * vn * ny;
          // Impart tangential spin kick from rotating brass teeth!
          const tx = -ny;
          const ty = nx;
          const tangentKick = gear.omega * gear.r * 0.92;
          orb.vx += tx * tangentKick;
          orb.vy += ty * tangentKick;
          orb.spin = gear.omega * 3.5;

          // Ensure lively rebound speed
          const postSpd = Math.hypot(orb.vx, orb.vy);
          if (postSpd < 240) {
            const boost = 240 / Math.max(1, postSpd);
            orb.vx *= boost;
            orb.vy *= boost;
          }
        }

        if (orb.gearCd <= 0) {
          orb.gearCd = 0.24;
          gear.flash = 1;
          const multGain = hasRelic(g, 'overclock-gear') ? 3 : 1;
          g.shotMult += multGain;
          g.shotChips += 20;
          addPopup(
            g,
            orb.x,
            orb.y - 14,
            `GEAR +${multGain} MULT`,
            '#ffd452',
            1.12,
          );
          addSparks(g, orb.x, orb.y, '#ffd452', 10, 190);
          if (hasRelic(g, 'overclock-gear')) {
            triggerRelicToast(g, 'overclock-gear', 'OVERCLOCK GEAR +3 MULT!');
          }
          g.events.push({ k: 'gear', x: orb.x, y: orb.y, multGain });
        }
      }
    }

    // Peg collisions
    for (const peg of g.pegs) {
      if (peg.cleared) continue;
      const dx = orb.x - peg.x;
      const dy = orb.y - peg.y;
      const dist = Math.hypot(dx, dy);
      const minD = orb.r + peg.r;
      if (dist < minD && dist > 0.0001) {
        // Enzo's Meteor orb smashes straight through Standard Brass pegs!
        if (orb.type === 'meteor-orb' && peg.kind === 'standard') {
          hitPeg(g, peg, orb, false, true);
          orb.vx *= 0.985;
          orb.vy *= 0.985;
          continue;
        }

        const nx = dx / dist;
        const ny = dy / dist;
        orb.x = peg.x + nx * (minD + 0.4);
        orb.y = peg.y + ny * (minD + 0.4);

        const vn = orb.vx * nx + orb.vy * ny;
        if (vn < 0) {
          const rest = peg.kind === 'mult' ? 0.92 : 0.82;
          orb.vx -= (1 + rest) * vn * nx;
          orb.vy -= (1 + rest) * vn * ny;
          orb.spin = (orb.vx * ny - orb.vy * nx) * 0.04;

          const postSpd = Math.hypot(orb.vx, orb.vy);
          if (postSpd < 145) {
            orb.vx = nx * 165;
            orb.vy = ny * 165 - 35;
          }
          // Prevent dead-center vertical pogo-stick loops on top of a peg
          if (Math.abs(nx) < 0.045 && Math.abs(orb.vx) < 28) {
            orb.vx += (orb.id + peg.id) % 2 === 0 ? 48 : -48;
          }
        }

        hitPeg(g, peg, orb, false, false);
      }
    }

    // Free-Ball Catch Bucket: Rim bumpers + Interior catch
    const leftRimX = g.bucketX - g.bucketW * 0.5;
    const rightRimX = g.bucketX + g.bucketW * 0.5;
    const rimY = BUCKET_Y;

    // Check catch inside bucket mouth
    if (
      orb.vy > 0 &&
      orb.y >= BUCKET_Y - 4 &&
      orb.y <= BUCKET_Y + BUCKET_H &&
      orb.x > leftRimX + BUCKET_RIM_R * 0.6 &&
      orb.x < rightRimX - BUCKET_RIM_R * 0.6
    ) {
      orb.alive = false;
      g.bucketFlash = 1;
      const isGolden = hasRelic(g, 'golden-bucket');
      const multGain = 2 + (isGolden ? 4 : 0);
      const coinGain = isGolden ? 3 : 0;
      g.orbsLeft += 1;
      g.shotMult += multGain;
      g.coins += coinGain;
      addPopup(
        g,
        g.bucketX,
        BUCKET_Y - 24,
        isGolden
          ? `FREE ORB! +${multGain}M +3$`
          : `FREE ORB! +${multGain} MULT`,
        '#ffe066',
        1.25,
      );
      addSparks(g, g.bucketX, BUCKET_Y - 6, '#ffe066', 20, 220);
      if (isGolden) {
        triggerRelicToast(g, 'golden-bucket', 'GOLDEN BUCKET +4M +3$!');
      }
      g.events.push({
        k: 'bucket',
        x: g.bucketX,
        y: BUCKET_Y,
        coins: coinGain,
      });
      continue;
    }

    // Rim bumper collisions
    for (const rx of [leftRimX, rightRimX]) {
      const dx = orb.x - rx;
      const dy = orb.y - rimY;
      const dist = Math.hypot(dx, dy);
      const minD = orb.r + BUCKET_RIM_R;
      if (dist < minD && dist > 0.0001) {
        const nx = dx / dist;
        const ny = dy / dist;
        orb.x = rx + nx * (minD + 0.4);
        orb.y = rimY + ny * (minD + 0.4);
        const vn = orb.vx * nx + orb.vy * ny;
        if (vn < 0) {
          orb.vx -= 1.85 * vn * nx;
          orb.vy -= 1.85 * vn * ny;
        }
      }
    }

    // Bottom floor check (Ghost Orb / Velvet Cushion phase-through!)
    if (orb.y - orb.r > FLOOR_Y) {
      if (orb.type === 'ghost-orb' && !orb.ghostUsed) {
        orb.ghostUsed = true;
        orb.y = WALL_TOP + orb.r + 10;
        orb.vy = Math.max(180, Math.min(340, orb.vy * 0.55));
        orb.vx *= 0.85;
        g.shotMult += 2;
        addPopup(g, orb.x, 76, 'VELVET PHASE! +2 MULT', '#c78dff', 1.2);
        addSparks(g, orb.x, 70, '#c78dff', 16, 190);
        g.events.push({ k: 'ghost', x: orb.x, y: 70 });
      } else if (hasRelic(g, 'velvet-cushion') && !g.cushionUsedInAnte) {
        g.cushionUsedInAnte = true;
        orb.y = WALL_TOP + orb.r + 10;
        orb.vy = Math.max(180, Math.min(340, orb.vy * 0.55));
        g.shotMult += 1;
        triggerRelicToast(g, 'velvet-cushion', 'VELVET CUSHION SAVE!');
        addPopup(g, orb.x, 76, 'CUSHION SAVE!', '#ff9ed2', 1.15);
        addSparks(g, orb.x, 70, '#ff9ed2', 14, 180);
        g.events.push({ k: 'ghost', x: orb.x, y: 70 });
      } else {
        orb.alive = false;
      }
    }
  }
}

function handleAntiStall(g: GourdFeverGame, dt: number): void {
  for (const orb of g.orbs) {
    if (!orb.alive) continue;
    const speed = Math.hypot(orb.vx, orb.vy);
    const moved = Math.hypot(orb.x - orb.lastCheckX, orb.y - orb.lastCheckY);
    if (speed < 48 || moved < 3.5) {
      orb.stallTimer += dt;
    } else {
      orb.stallTimer = Math.max(0, orb.stallTimer - dt * 2.5);
      orb.lastCheckX = orb.x;
      orb.lastCheckY = orb.y;
    }

    if (orb.stallTimer >= 0.6) {
      orb.stallTimer = 0;
      // Auto-shatter closest peg trapping the orb
      let trapPeg: Peg | null = null;
      let bestD = orb.r + PEG_RADIUS + 20;
      for (const peg of g.pegs) {
        if (peg.cleared) continue;
        const d = Math.hypot(peg.x - orb.x, peg.y - orb.y);
        if (d < bestD) {
          bestD = d;
          trapPeg = peg;
        }
      }
      if (trapPeg) {
        hitPeg(g, trapPeg, orb, false, true);
        addSparks(g, trapPeg.x, trapPeg.y, '#ffe066', 12, 200);
      }
      const dir = orb.x < BOARD_W * 0.5 ? 1 : -1;
      orb.vx = dir * 165;
      orb.vy = -255;
      orb.lastCheckX = orb.x;
      orb.lastCheckY = orb.y;
    }
  }
}

export function step(g: GourdFeverGame, dt = DT): void {
  g.events = [];
  if (g.paused) return;

  g.time += dt;

  // Decay visual timers
  if (g.screenShake > 0) g.screenShake = Math.max(0, g.screenShake - dt * 28);
  if (g.bucketFlash > 0) g.bucketFlash = Math.max(0, g.bucketFlash - dt * 2.5);
  if (g.feverTimeTimer > 0) {
    g.feverTimeTimer = Math.max(0, g.feverTimeTimer - dt);
  }
  if (g.lastTriggeredRelicTimer > 0) {
    g.lastTriggeredRelicTimer = Math.max(0, g.lastTriggeredRelicTimer - dt);
    if (g.lastTriggeredRelicTimer === 0) g.lastTriggeredRelic = null;
  }

  for (const p of g.pegs) {
    if (p.pulse > 0) p.pulse = Math.max(0, p.pulse - dt * 3.5);
  }
  for (const pt of g.portals) {
    if (pt.pulse > 0) pt.pulse = Math.max(0, pt.pulse - dt * 2.5);
  }

  // Update popups, sparks, lightning arcs, blast rings
  for (let i = g.popups.length - 1; i >= 0; i--) {
    const pop = g.popups[i];
    pop.y += pop.vy * dt;
    pop.vy *= 0.95;
    pop.life -= dt;
    if (pop.life <= 0) g.popups.splice(i, 1);
  }
  for (let i = g.sparks.length - 1; i >= 0; i--) {
    const sp = g.sparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy += 260 * dt;
    sp.life -= dt;
    if (sp.life <= 0) g.sparks.splice(i, 1);
  }
  for (let i = g.arcs.length - 1; i >= 0; i--) {
    g.arcs[i].life -= dt;
    if (g.arcs[i].life <= 0) g.arcs.splice(i, 1);
  }
  for (let i = g.rings.length - 1; i >= 0; i--) {
    const ring = g.rings[i];
    ring.life -= dt;
    const t = 1 - Math.max(0, ring.life) / ring.maxLife;
    ring.r = 14 + (ring.maxR - 14) * t;
    if (ring.life <= 0) g.rings.splice(i, 1);
  }

  // Always animate gears & bucket gently even while aiming or on title
  if (g.state === 'TITLE' || g.state === 'AIMING') {
    if (g.state === 'AIMING' && g.aimDir !== 0) {
      setAimAngle(g, g.aimAngle + g.aimDir * 1.45 * dt);
    }
    for (const gear of g.gears) {
      gear.angle += gear.omega * dt;
    }
    g.bucketW = getBucketWidth(g);
    g.bucketX += g.bucketVx * dt;
    const minBx = WALL_LEFT + g.bucketW * 0.5 + 8;
    const maxBx = WALL_RIGHT - g.bucketW * 0.5 - 8;
    if (g.bucketX < minBx) {
      g.bucketX = minBx;
      g.bucketVx = Math.abs(g.bucketVx);
    } else if (g.bucketX > maxBx) {
      g.bucketX = maxBx;
      g.bucketVx = -Math.abs(g.bucketVx);
    }
    updateSlowMoState(g, dt);
    return;
  }

  if (g.state === 'SHOT_RESOLVE') {
    g.resolveTimer -= dt;
    updateSlowMoState(g, dt);
    if (g.resolveTimer <= 0) {
      resolveShot(g);
    }
    return;
  }

  if (g.state !== 'FIRING') {
    updateSlowMoState(g, dt);
    return;
  }

  // FIRING state: check dramatic slow-mo zoom
  updateSlowMoState(g, dt);
  const simDt = g.feverSlowMo ? dt * 0.36 : dt;
  const subDt = simDt / SUBSTEPS;

  g.shotTimer += dt;
  for (let s = 0; s < SUBSTEPS; s++) {
    stepPhysicsSubstep(g, subDt);
  }

  // Record orb trails & run anti-stall check
  for (const orb of g.orbs) {
    if (!orb.alive) continue;
    orb.trail.push({ x: orb.x, y: orb.y });
    if (orb.trail.length > 14) orb.trail.shift();
  }
  handleAntiStall(g, simDt);

  // Prune dead orbs
  g.orbs = g.orbs.filter((o) => o.alive);

  // Safety timeout (18s) if an orb loops endlessly between portals/gears
  if (g.shotTimer >= 18) {
    g.orbs = [];
  }

  if (g.orbs.length === 0) {
    g.state = 'SHOT_RESOLVE';
    g.resolveTimer = g.feverTimeActive ? 0.55 : 0.22;
  }
}
