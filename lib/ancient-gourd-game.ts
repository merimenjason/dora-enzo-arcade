/**
 * Game 129 · Defense of the Ancient Gourd — Deterministic 3v3 Dota 2 Chinchilla MOBA Engine
 * Pure zero-DOM simulation (`DT = 1/60`) powering a full 3v3 Radiant vs Dire MOBA:
 * - 6 playable Rodent Heroes with authentic 4-spell Dota kits (Dora, Enzo, Master Yuzu,
 *   Pygmy Spike, Sugar Glider, Captain Marmot)
 * - 3 Lanes (Top, Mid, Bot) with Tier 1, Tier 2, and Ancient Gourd Shrines
 * - True Dota Last-Hitting (+Gold) & Denying (! DENY low-HP allied creeps)
 * - River Power Runes (Double Damage, Haste, Regen, Arcane) + Neutral Jungle Camps
 * - Roshan Iron-Condor Pit dropping the reviving Aegis of the Golden Acorn
 * - 8 iconic Dota Items (Blink Acorn, Black Dust Bar BKB, Velvet Treads, Daedalus Rosehip,
 *   Aghanim's Gourd, Heart of Capybara, Shiva's Frost-Bell, Observer Ward)
 * - Dynamic Fog of War visibility, 3v3 AI teammates & opponents, & `ancient-gourd-v1` saves
 */

export const DT = 1 / 60;
export const WORLD_SIZE = 2400;
export const SAVE_KEY = 'ancient-gourd-v1';
export const MAX_ITEMS = 6;
export const MAX_LEVEL = 18;
export const STARTING_GOLD = 625;
export const HERO_VISION_RADIUS = 410;
export const TOWER_VISION_RADIUS = 370;
export const CREEP_VISION_RADIUS = 230;
export const WARD_VISION_RADIUS = 460;

export type Team = 'radiant' | 'dire';
export type Difficulty = 'breezy' | 'classic' | 'immortal';
export type GamePhase = 'draft' | 'playing' | 'paused' | 'ended';
export type LaneId = 'top' | 'mid' | 'bot';
export type HeroId = 'dora' | 'enzo' | 'yuzu' | 'spike' | 'glider' | 'marmot';
export type ItemId =
  | 'treads'
  | 'blink'
  | 'bkb'
  | 'crit'
  | 'aghs'
  | 'heart'
  | 'shiva'
  | 'ward';
export type RuneKind = 'dd' | 'haste' | 'regen' | 'arcane';

export interface SkillDef {
  key: 'Q' | 'W' | 'E' | 'R';
  name: string;
  manaCost: number;
  cooldown: number;
  range: number;
  kind: 'target' | 'line' | 'self' | 'aoe' | 'global' | 'blink';
  description: string;
  color: string;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  attr: 'AGI' | 'STR' | 'INT';
  role: string;
  furHex: string;
  earHex: string;
  accentHex: string;
  cloakHex: string;
  baseHp: number;
  hpPerLvl: number;
  baseMp: number;
  mpPerLvl: number;
  baseAtk: number;
  atkPerLvl: number;
  baseArmor: number;
  attackRange: number;
  moveSpeed: number;
  baseAtkCd: number;
  skills: [SkillDef, SkillDef, SkillDef, SkillDef];
}

export interface ItemDef {
  id: ItemId;
  name: string;
  shortName: string;
  cost: number;
  active: boolean;
  cooldown: number;
  manaCost: number;
  color: string;
  glyph: string;
  description: string;
}

export const HERO_ORDER: readonly HeroId[] = [
  'dora',
  'enzo',
  'yuzu',
  'spike',
  'glider',
  'marmot',
];

export const HERO_DEFS: Record<HeroId, HeroDef> = {
  dora: {
    id: 'dora',
    name: 'Dora',
    title: 'Velvet Windranger',
    attr: 'AGI',
    role: 'Ranged Carry · Playmaker',
    furHex: '#fbf5ec',
    earHex: '#f7a5bb',
    accentHex: '#f472b6',
    cloakHex: '#4c1d3d',
    baseHp: 640,
    hpPerLvl: 58,
    baseMp: 330,
    mpPerLvl: 32,
    baseAtk: 54,
    atkPerLvl: 5.5,
    baseArmor: 3.5,
    attackRange: 235,
    moveSpeed: 222,
    baseAtkCd: 0.68,
    skills: [
      {
        key: 'Q',
        name: 'Shackle-Silk',
        manaCost: 55,
        cooldown: 7.5,
        range: 340,
        kind: 'target',
        description:
          'Binds an enemy in rose-silk ribbons, dealing damage and stunning for 2.3s.',
        color: '#f472b6',
      },
      {
        key: 'W',
        name: 'Powershot Acorn',
        manaCost: 75,
        cooldown: 7.0,
        range: 540,
        kind: 'line',
        description:
          'Fires a blazing golden acorn arrow that pierces entire creep waves & heroes.',
        color: '#fde047',
      },
      {
        key: 'E',
        name: 'Windrun Fluff',
        manaCost: 45,
        cooldown: 10.0,
        range: 0,
        kind: 'self',
        description:
          'Grants 100% physical evasion and +55% speed for 4.2s with swirling wind.',
        color: '#f9a8d4',
      },
      {
        key: 'R',
        name: 'Focus Flurry',
        manaCost: 110,
        cooldown: 20.0,
        range: 0,
        kind: 'self',
        description:
          'Unleashes 3.5× attack speed rapid-fire acorns for 5.5s (7.5s + pierce with Aghs).',
        color: '#fbbf24',
      },
    ],
  },
  enzo: {
    id: 'enzo',
    name: 'Enzo',
    title: 'Dust Shaker',
    attr: 'STR',
    role: 'Melee Initiator · Teamfight',
    furHex: '#848b9c',
    earHex: '#b894a8',
    accentHex: '#38bdf8',
    cloakHex: '#172554',
    baseHp: 820,
    hpPerLvl: 76,
    baseMp: 300,
    mpPerLvl: 28,
    baseAtk: 64,
    atkPerLvl: 6.0,
    baseArmor: 5.5,
    attackRange: 92,
    moveSpeed: 212,
    baseAtkCd: 0.74,
    skills: [
      {
        key: 'Q',
        name: 'Fissure Burrow',
        manaCost: 65,
        cooldown: 8.5,
        range: 360,
        kind: 'line',
        description:
          'Slams the earth, raising an impassable rock-spire wall that stuns for 1.8s.',
        color: '#38bdf8',
      },
      {
        key: 'W',
        name: 'Omnislice Whirl',
        manaCost: 65,
        cooldown: 9.0,
        range: 110,
        kind: 'self',
        description:
          'Spins in a spell-immune azure blade-storm dealing rapid AoE damage for 3.6s.',
        color: '#7dd3fc',
      },
      {
        key: 'E',
        name: 'Dust Aftershock',
        manaCost: 45,
        cooldown: 6.5,
        range: 155,
        kind: 'aoe',
        description:
          'Erupts a seismic dust-bath shockwave around Enzo, stunning & damaging nearby foes.',
        color: '#93c5fd',
      },
      {
        key: 'R',
        name: 'Echo Slam',
        manaCost: 125,
        cooldown: 24.0,
        range: 250,
        kind: 'aoe',
        description:
          'Devastating tremor whose damage MULTIPLIES for every enemy hero & creep caught inside!',
        color: '#fde047',
      },
    ],
  },
  yuzu: {
    id: 'yuzu',
    name: 'Master Yuzu',
    title: 'Onsen Storm Sage',
    attr: 'INT',
    role: 'Nuker · Global Support',
    furHex: '#d4a373',
    earHex: '#e9c46a',
    accentHex: '#facc15',
    cloakHex: '#115e59',
    baseHp: 600,
    hpPerLvl: 52,
    baseMp: 440,
    mpPerLvl: 44,
    baseAtk: 48,
    atkPerLvl: 4.5,
    baseArmor: 3.0,
    attackRange: 250,
    moveSpeed: 210,
    baseAtkCd: 0.78,
    skills: [
      {
        key: 'Q',
        name: 'Arc Yuzu',
        manaCost: 45,
        cooldown: 3.8,
        range: 340,
        kind: 'target',
        description:
          'Hurls chain lightning that leaps across up to 5 nearby enemies.',
        color: '#fde047',
      },
      {
        key: 'W',
        name: 'Onsen Healing Steam',
        manaCost: 65,
        cooldown: 10.5,
        range: 220,
        kind: 'aoe',
        description:
          'Releases soothing hot-spring mist restoring HP & Mana to nearby Radiant allies.',
        color: '#4ade80',
      },
      {
        key: 'E',
        name: 'Nimbus Hop',
        manaCost: 45,
        cooldown: 7.5,
        range: 220,
        kind: 'blink',
        description:
          'Leaps swiftly toward your cursor, zapping enemies left behind.',
        color: '#38bdf8',
      },
      {
        key: 'R',
        name: "Thundergod's Wrath",
        manaCost: 145,
        cooldown: 26.0,
        range: 9999,
        kind: 'global',
        description:
          'Strikes EVERY enemy hero anywhere on the map with sky lightning & reveals them!',
        color: '#fef08a',
      },
    ],
  },
  spike: {
    id: 'spike',
    name: 'Pygmy Spike',
    title: 'Bristle-Quill Tank',
    attr: 'STR',
    role: 'Durable Offlane Brawler',
    furHex: '#a38972',
    earHex: '#d4b89c',
    accentHex: '#f97316',
    cloakHex: '#431407',
    baseHp: 880,
    hpPerLvl: 84,
    baseMp: 280,
    mpPerLvl: 26,
    baseAtk: 60,
    atkPerLvl: 5.8,
    baseArmor: 6.5,
    attackRange: 90,
    moveSpeed: 214,
    baseAtkCd: 0.74,
    skills: [
      {
        key: 'Q',
        name: 'Sticky Yuzu Goo',
        manaCost: 35,
        cooldown: 4.5,
        range: 290,
        kind: 'target',
        description:
          'Covers target enemy in citrus goo, slowing movement and shredding armor.',
        color: '#a3e635',
      },
      {
        key: 'W',
        name: 'Quill Spray',
        manaCost: 35,
        cooldown: 3.0,
        range: 190,
        kind: 'aoe',
        description:
          'Fires 360° needles that stack bonus damage with every consecutive spray!',
        color: '#fb923c',
      },
      {
        key: 'E',
        name: 'Iron Quills',
        manaCost: 40,
        cooldown: 9.0,
        range: 0,
        kind: 'self',
        description:
          'Hardens spikes for 4.5s, cutting incoming damage by 45% & reflecting quills.',
        color: '#fdba74',
      },
      {
        key: 'R',
        name: 'Warpath Rampage',
        manaCost: 100,
        cooldown: 18.0,
        range: 0,
        kind: 'self',
        description:
          'Enters unstoppable fury (+55 ATK, +40% speed, instant Quill burst!).',
        color: '#ef4444',
      },
    ],
  },
  glider: {
    id: 'glider',
    name: 'Sugar Glider',
    title: 'Phantom Shade',
    attr: 'AGI',
    role: 'Melee Assassin · Crit',
    furHex: '#cbd5e1',
    earHex: '#f4a2b8',
    accentHex: '#a855f7',
    cloakHex: '#2e1065',
    baseHp: 620,
    hpPerLvl: 56,
    baseMp: 310,
    mpPerLvl: 28,
    baseAtk: 62,
    atkPerLvl: 6.4,
    baseArmor: 4.5,
    attackRange: 94,
    moveSpeed: 230,
    baseAtkCd: 0.62,
    skills: [
      {
        key: 'Q',
        name: 'Stifling Acorn',
        manaCost: 35,
        cooldown: 4.5,
        range: 420,
        kind: 'target',
        description:
          'Hurls a razor dagger that slows target and can proc Coup de Fluff crits!',
        color: '#c084fc',
      },
      {
        key: 'W',
        name: 'Phantom Strike',
        manaCost: 50,
        cooldown: 6.0,
        range: 380,
        kind: 'blink',
        description:
          'Blinks instantly onto target/cursor and gains rapid flurry strikes!',
        color: '#a855f7',
      },
      {
        key: 'E',
        name: 'Mist Blur',
        manaCost: 40,
        cooldown: 10.0,
        range: 0,
        kind: 'self',
        description:
          'Fades into mountain mist, dodging 100% of attacks for 3.6s.',
        color: '#d8b4fe',
      },
      {
        key: 'R',
        name: 'Coup de Fluff',
        manaCost: 90,
        cooldown: 16.0,
        range: 190,
        kind: 'aoe',
        description:
          'Unleashes a guaranteed 350% lethal crit slash to enemies in front!',
        color: '#f43f5e',
      },
    ],
  },
  marmot: {
    id: 'marmot',
    name: 'Capt. Marmot',
    title: 'Tide-Warden',
    attr: 'STR',
    role: 'Tank · Massive AoE Stun',
    furHex: '#926744',
    earHex: '#c9a684',
    accentHex: '#14b8a6',
    cloakHex: '#134e4a',
    baseHp: 870,
    hpPerLvl: 82,
    baseMp: 330,
    mpPerLvl: 32,
    baseAtk: 58,
    atkPerLvl: 5.5,
    baseArmor: 6.0,
    attackRange: 94,
    moveSpeed: 208,
    baseAtkCd: 0.78,
    skills: [
      {
        key: 'Q',
        name: 'Gush Wave',
        manaCost: 55,
        cooldown: 7.0,
        range: 360,
        kind: 'target',
        description:
          'Summons an Andean stream wave that damages, slows, and breaks armor.',
        color: '#2dd4bf',
      },
      {
        key: 'W',
        name: 'Anchor Smash',
        manaCost: 45,
        cooldown: 5.0,
        range: 160,
        kind: 'aoe',
        description:
          'Swings a brass anchor around himself dealing heavy AoE damage.',
        color: '#5eead4',
      },
      {
        key: 'E',
        name: 'Kraken Shell',
        manaCost: 40,
        cooldown: 9.0,
        range: 0,
        kind: 'self',
        description:
          'Purges all stuns/slows instantly and grants a stout damage shield.',
        color: '#99f6e4',
      },
      {
        key: 'R',
        name: 'Ravage',
        manaCost: 140,
        cooldown: 26.0,
        range: 320,
        kind: 'aoe',
        description:
          'Slams the ground sending out giant stone spires that stun every enemy in a huge radius!',
        color: '#14b8a6',
      },
    ],
  },
};

export const ITEM_ORDER: readonly ItemId[] = [
  'treads',
  'blink',
  'bkb',
  'crit',
  'aghs',
  'heart',
  'shiva',
  'ward',
];

export const ITEM_DEFS: Record<ItemId, ItemDef> = {
  treads: {
    id: 'treads',
    name: 'Velvet Treads',
    shortName: 'Treads',
    cost: 220,
    active: false,
    cooldown: 0,
    manaCost: 0,
    color: '#f472b6',
    glyph: '🥾',
    description: '+42 Move Speed, +16 Attack Damage & +15% Attack Speed.',
  },
  blink: {
    id: 'blink',
    name: 'Blink Acorn',
    shortName: 'Blink',
    cost: 320,
    active: true,
    cooldown: 9.0,
    manaCost: 0,
    color: '#38bdf8',
    glyph: '✦',
    description: 'Active: Instantly teleport up to 310px toward your cursor!',
  },
  bkb: {
    id: 'bkb',
    name: 'Black Dust Bar',
    shortName: 'BKB',
    cost: 420,
    active: true,
    cooldown: 18.0,
    manaCost: 0,
    color: '#facc15',
    glyph: '🛡',
    description:
      'Active: Become a giant golden Avatar with Spell Immunity for 4.5s.',
  },
  crit: {
    id: 'crit',
    name: 'Daedalus Rosehip',
    shortName: 'Crit',
    cost: 480,
    active: false,
    cooldown: 0,
    manaCost: 0,
    color: '#fb7185',
    glyph: '⚔',
    description:
      '+32 Attack Damage & 28% chance to deal 2.25× Critical Strike!',
  },
  aghs: {
    id: 'aghs',
    name: "Aghanim's Gourd",
    shortName: 'Aghs',
    cost: 520,
    active: false,
    cooldown: 0,
    manaCost: 0,
    color: '#a855f7',
    glyph: '🏺',
    description:
      '+200 HP, +150 Mana, and upgrades your R Ultimate with +35% power!',
  },
  heart: {
    id: 'heart',
    name: 'Heart of Capybara',
    shortName: 'Heart',
    cost: 500,
    active: false,
    cooldown: 0,
    manaCost: 0,
    color: '#4ade80',
    glyph: '♥',
    description: '+460 Max HP and massive +32 HP/s serene regeneration.',
  },
  shiva: {
    id: 'shiva',
    name: "Shiva's Frost-Bell",
    shortName: 'Shiva',
    cost: 460,
    active: true,
    cooldown: 14.0,
    manaCost: 60,
    color: '#67e8f9',
    glyph: '❄',
    description:
      'Active: Emits a freezing 280px Arctic Blast dealing 175 dmg & slowing foes.',
  },
  ward: {
    id: 'ward',
    name: 'Observer Lantern',
    shortName: 'Ward',
    cost: 80,
    active: true,
    cooldown: 16.0,
    manaCost: 0,
    color: '#fde047',
    glyph: '👁',
    description:
      'Active: Places a glowing Observer Lantern revealing Fog of War for 45s.',
  },
};

export interface HeroUnit {
  id: string;
  heroId: HeroId;
  name: string;
  team: Team;
  isPlayer: boolean;
  lane: LaneId;
  x: number;
  y: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  armor: number;
  range: number;
  speed: number;
  baseAtkCd: number;
  atkCd: number;
  level: number;
  xp: number;
  gold: number;
  kills: number;
  deaths: number;
  assists: number;
  lastHits: number;
  denies: number;
  heroDamage: number;
  towerDamage: number;
  cooldowns: [number, number, number, number];
  items: ItemId[];
  itemCooldowns: Partial<Record<ItemId, number>>;
  moveTarget: { x: number; y: number } | null;
  attackTargetId: string | null;
  // Status buffs/debuffs
  stunTimer: number;
  slowTimer: number;
  evasionTimer: number;
  hasteTimer: number;
  flurryTimer: number;
  spinTimer: number;
  bkbTimer: number;
  shieldTimer: number;
  rampageTimer: number;
  ddTimer: number;
  quillStacks: number;
  quillDecay: number;
  respawnTimer: number;
  aegis: boolean;
  hitFlash: number;
  attackAnim: number;
  lastDamagedByHeroId: string | null;
}

export interface CreepUnit {
  id: string;
  team: Team | 'neutral';
  lane: LaneId | 'jungle';
  ranged: boolean;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  speed: number;
  atkCd: number;
  stunTimer: number;
  slowTimer: number;
  quillStacks: number;
  hitFlash: number;
}

export interface TowerUnit {
  id: string;
  team: Team;
  lane: LaneId | 'base';
  tier: 1 | 2 | 3; // 3 = Ancient Gourd Shrine!
  isAncient: boolean;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  atkCd: number;
  hitFlash: number;
}

export interface RoshanBoss {
  id: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  atkCd: number;
  stunTimer: number;
  respawnTimer: number;
  hitFlash: number;
}

export interface Projectile {
  id: number;
  team: Team | 'neutral';
  sourceId: string;
  sourceIsHero: boolean;
  targetId: string | null;
  pierce: boolean;
  hitIds: string[];
  spell: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  damage: number;
  radius: number;
  color: string;
  life: number;
}

export interface FissureWall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

export interface ObserverWard {
  id: number;
  team: Team;
  x: number;
  y: number;
  life: number;
}

export interface RiverRune {
  kind: RuneKind;
  name: string;
  color: string;
  x: number;
  y: number;
}

export interface VisualEffect {
  kind: 'ring' | 'line' | 'bolt' | 'spike' | 'slash';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export type MobaEvent =
  | { k: 'last-hit'; gold: number }
  | { k: 'deny' }
  | { k: 'skill'; heroId: HeroId; slot: 0 | 1 | 2 | 3 }
  | { k: 'item-use'; itemId: ItemId }
  | { k: 'item-buy'; itemId: ItemId }
  | { k: 'hero-kill'; killerTeam: Team; victimName: string }
  | { k: 'tower-down'; team: Team }
  | { k: 'rune'; kind: RuneKind }
  | { k: 'roshan-down'; team: Team }
  | { k: 'aegis-revive'; heroName: string }
  | { k: 'level-up'; level: number }
  | { k: 'match-end'; winner: Team };

export interface AncientGourdSave {
  version: 1;
  matchesPlayed: number;
  wins: number;
  totalKills: number;
  totalLastHits: number;
  totalDenies: number;
  bestGpm: number;
  preferredHero: HeroId;
  difficulty: Difficulty;
  heroWins: Partial<Record<HeroId, number>>;
}

export interface MatchSummary {
  winner: Team;
  durationSec: number;
  playerHero: HeroId;
  kills: number;
  deaths: number;
  assists: number;
  lastHits: number;
  denies: number;
  heroDamage: number;
  towerDamage: number;
  gpm: number;
  mvpHeroName: string;
}

export interface MobaInput {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  castSlot: -1 | 0 | 1 | 2 | 3;
  useItemSlot: number; // -1 = none, 0..5
  denyPressed: boolean;
  stopPressed: boolean;
}

export const EMPTY_INPUT: MobaInput = {
  moveX: 0,
  moveY: 0,
  aimX: WORLD_SIZE * 0.5,
  aimY: WORLD_SIZE * 0.5,
  castSlot: -1,
  useItemSlot: -1,
  denyPressed: false,
  stopPressed: false,
};

export interface AncientGourdGame {
  phase: GamePhase;
  difficulty: Difficulty;
  seed: number;
  rngState: number;
  time: number;
  waveTimer: number;
  jungleTimer: number;
  runeTimer: number;
  radiantKills: number;
  direKills: number;
  heroes: HeroUnit[];
  creeps: CreepUnit[];
  towers: TowerUnit[];
  roshan: RoshanBoss;
  projectiles: Projectile[];
  fissures: FissureWall[];
  wards: ObserverWard[];
  rune: RiverRune | null;
  effects: VisualEffect[];
  popups: FloatingPopup[];
  bannerText: string | null;
  bannerTimer: number;
  winner: Team | null;
  summary: MatchSummary | null;
  nextId: number;
  events: MobaEvent[];
}

export function createDefaultSave(): AncientGourdSave {
  return {
    version: 1,
    matchesPlayed: 0,
    wins: 0,
    totalKills: 0,
    totalLastHits: 0,
    totalDenies: 0,
    bestGpm: 0,
    preferredHero: 'dora',
    difficulty: 'classic',
    heroWins: {},
  };
}

const VALID_HEROES = new Set<string>(HERO_ORDER);
const VALID_DIFF = new Set<string>(['breezy', 'classic', 'immortal']);

function clampInt(v: unknown, min: number, max: number, fb: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fb;
  return Math.max(min, Math.min(max, Math.floor(v)));
}

export function parseSave(raw: string | null | undefined): AncientGourdSave {
  const def = createDefaultSave();
  if (!raw) return def;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return def;
    const o = parsed as Record<string, unknown>;
    const heroWins: Partial<Record<HeroId, number>> = {};
    if (o.heroWins && typeof o.heroWins === 'object') {
      for (const [k, v] of Object.entries(
        o.heroWins as Record<string, unknown>,
      )) {
        if (VALID_HEROES.has(k)) {
          heroWins[k as HeroId] = clampInt(v, 0, 99999, 0);
        }
      }
    }
    return {
      version: 1,
      matchesPlayed: clampInt(o.matchesPlayed, 0, 99999, 0),
      wins: clampInt(o.wins, 0, 99999, 0),
      totalKills: clampInt(o.totalKills, 0, 999999, 0),
      totalLastHits: clampInt(o.totalLastHits, 0, 999999, 0),
      totalDenies: clampInt(o.totalDenies, 0, 999999, 0),
      bestGpm: clampInt(o.bestGpm, 0, 99999, 0),
      preferredHero:
        typeof o.preferredHero === 'string' && VALID_HEROES.has(o.preferredHero)
          ? (o.preferredHero as HeroId)
          : 'dora',
      difficulty:
        typeof o.difficulty === 'string' && VALID_DIFF.has(o.difficulty)
          ? (o.difficulty as Difficulty)
          : 'classic',
      heroWins,
    };
  } catch {
    return def;
  }
}

export function serializeSave(save: AncientGourdSave): string {
  return JSON.stringify(save);
}

function nextRand(g: AncientGourdGame): number {
  g.rngState = (Math.imul(g.rngState, 1664525) + 1013904223) >>> 0;
  return g.rngState / 0xffffffff;
}

function distXY(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function getPlayerHero(g: AncientGourdGame): HeroUnit {
  return g.heroes.find((h) => h.isPlayer) ?? g.heroes[0];
}

export function isPointVisibleToRadiant(
  g: AncientGourdGame,
  x: number,
  y: number,
): boolean {
  for (const h of g.heroes) {
    if (h.team === 'radiant' && h.respawnTimer <= 0) {
      if (distXY(h.x, h.y, x, y) <= HERO_VISION_RADIUS) return true;
    }
  }
  for (const t of g.towers) {
    if (t.team === 'radiant' && t.hp > 0) {
      if (distXY(t.x, t.y, x, y) <= TOWER_VISION_RADIUS) return true;
    }
  }
  for (const c of g.creeps) {
    if (c.team === 'radiant' && c.hp > 0) {
      if (distXY(c.x, c.y, x, y) <= CREEP_VISION_RADIUS) return true;
    }
  }
  for (const w of g.wards) {
    if (w.team === 'radiant' && w.life > 0) {
      if (distXY(w.x, w.y, x, y) <= WARD_VISION_RADIUS) return true;
    }
  }
  return false;
}

function makeHeroUnit(
  id: string,
  heroId: HeroId,
  team: Team,
  isPlayer: boolean,
  lane: LaneId,
  x: number,
  y: number,
): HeroUnit {
  const d = HERO_DEFS[heroId];
  return {
    id,
    heroId,
    name: d.name,
    team,
    isPlayer,
    lane,
    x,
    y,
    facing: team === 'radiant' ? -Math.PI / 4 : Math.PI * 0.75,
    radius: 20,
    hp: d.baseHp,
    maxHp: d.baseHp,
    mp: d.baseMp,
    maxMp: d.baseMp,
    atk: d.baseAtk,
    armor: d.baseArmor,
    range: d.attackRange,
    speed: d.moveSpeed,
    baseAtkCd: d.baseAtkCd,
    atkCd: 0,
    level: 1,
    xp: 0,
    gold: STARTING_GOLD,
    kills: 0,
    deaths: 0,
    assists: 0,
    lastHits: 0,
    denies: 0,
    heroDamage: 0,
    towerDamage: 0,
    cooldowns: [0, 0, 0, 0],
    items: [],
    itemCooldowns: {},
    moveTarget: null,
    attackTargetId: null,
    stunTimer: 0,
    slowTimer: 0,
    evasionTimer: 0,
    hasteTimer: 0,
    flurryTimer: 0,
    spinTimer: 0,
    bkbTimer: 0,
    shieldTimer: 0,
    rampageTimer: 0,
    ddTimer: 0,
    quillStacks: 0,
    quillDecay: 0,
    respawnTimer: 0,
    aegis: false,
    hitFlash: 0,
    attackAnim: 0,
    lastDamagedByHeroId: null,
  };
}

function buildTowers(): TowerUnit[] {
  const S = WORLD_SIZE;
  return [
    // Radiant Base & Lanes
    {
      id: 'rad-ancient',
      team: 'radiant',
      lane: 'base',
      tier: 3,
      isAncient: true,
      x: 260,
      y: S - 260,
      radius: 46,
      hp: 2000,
      maxHp: 2000,
      atk: 78,
      range: 280,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'rad-mid-t2',
      team: 'radiant',
      lane: 'mid',
      tier: 2,
      isAncient: false,
      x: 620,
      y: S - 620,
      radius: 28,
      hp: 950,
      maxHp: 950,
      atk: 58,
      range: 255,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'rad-mid-t1',
      team: 'radiant',
      lane: 'mid',
      tier: 1,
      isAncient: false,
      x: 930,
      y: S - 930,
      radius: 26,
      hp: 750,
      maxHp: 750,
      atk: 52,
      range: 245,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'rad-top-t1',
      team: 'radiant',
      lane: 'top',
      tier: 1,
      isAncient: false,
      x: 270,
      y: 980,
      radius: 25,
      hp: 750,
      maxHp: 750,
      atk: 50,
      range: 240,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'rad-bot-t1',
      team: 'radiant',
      lane: 'bot',
      tier: 1,
      isAncient: false,
      x: S - 980,
      y: S - 270,
      radius: 25,
      hp: 750,
      maxHp: 750,
      atk: 50,
      range: 240,
      atkCd: 0,
      hitFlash: 0,
    },

    // Dire Base & Lanes
    {
      id: 'dire-ancient',
      team: 'dire',
      lane: 'base',
      tier: 3,
      isAncient: true,
      x: S - 260,
      y: 260,
      radius: 46,
      hp: 2000,
      maxHp: 2000,
      atk: 78,
      range: 280,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'dire-mid-t2',
      team: 'dire',
      lane: 'mid',
      tier: 2,
      isAncient: false,
      x: S - 620,
      y: 620,
      radius: 28,
      hp: 950,
      maxHp: 950,
      atk: 58,
      range: 255,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'dire-mid-t1',
      team: 'dire',
      lane: 'mid',
      tier: 1,
      isAncient: false,
      x: S - 930,
      y: 930,
      radius: 26,
      hp: 750,
      maxHp: 750,
      atk: 52,
      range: 245,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'dire-top-t1',
      team: 'dire',
      lane: 'top',
      tier: 1,
      isAncient: false,
      x: 980,
      y: 270,
      radius: 25,
      hp: 750,
      maxHp: 750,
      atk: 50,
      range: 240,
      atkCd: 0,
      hitFlash: 0,
    },
    {
      id: 'dire-bot-t1',
      team: 'dire',
      lane: 'bot',
      tier: 1,
      isAncient: false,
      x: S - 270,
      y: S - 980,
      radius: 25,
      hp: 750,
      maxHp: 750,
      atk: 50,
      range: 240,
      atkCd: 0,
      hitFlash: 0,
    },
  ];
}

export function spawnCreepWave(g: AncientGourdGame): void {
  const S = WORLD_SIZE;
  const specs: Array<{
    lane: LaneId;
    rx: number;
    ry: number;
    dx: number;
    dy: number;
    count: number;
  }> = [
    { lane: 'mid', rx: 380, ry: S - 380, dx: S - 380, dy: 380, count: 4 },
    { lane: 'top', rx: 270, ry: S - 460, dx: S - 460, dy: 270, count: 3 },
    { lane: 'bot', rx: 460, ry: S - 270, dx: S - 270, dy: 460, count: 3 },
  ];
  for (const sp of specs) {
    for (let i = 0; i < sp.count; i++) {
      const ranged = i === sp.count - 1;
      const off = (i - (sp.count - 1) * 0.5) * 26;
      const hp = ranged ? 165 : 245;
      g.creeps.push({
        id: `c-${g.nextId++}`,
        team: 'radiant',
        lane: sp.lane,
        ranged,
        x: sp.rx + off * 0.7,
        y: sp.ry + off * 0.7,
        homeX: sp.rx,
        homeY: sp.ry,
        facing: -Math.PI / 4,
        radius: ranged ? 11 : 12.5,
        hp,
        maxHp: hp,
        atk: ranged ? 18 : 15,
        range: ranged ? 160 : 44,
        speed: 126,
        atkCd: 0,
        stunTimer: 0,
        slowTimer: 0,
        quillStacks: 0,
        hitFlash: 0,
      });
      g.creeps.push({
        id: `c-${g.nextId++}`,
        team: 'dire',
        lane: sp.lane,
        ranged,
        x: sp.dx + off * 0.7,
        y: sp.dy + off * 0.7,
        homeX: sp.dx,
        homeY: sp.dy,
        facing: Math.PI * 0.75,
        radius: ranged ? 11 : 12.5,
        hp,
        maxHp: hp,
        atk: ranged ? 18 : 15,
        range: ranged ? 160 : 44,
        speed: 126,
        atkCd: 0,
        stunTimer: 0,
        slowTimer: 0,
        quillStacks: 0,
        hitFlash: 0,
      });
    }
  }
}

function spawnJungleCamps(g: AncientGourdGame): void {
  const camps: Array<[number, number]> = [
    [660, WORLD_SIZE - 1160],
    [1180, WORLD_SIZE - 620],
    [WORLD_SIZE - 660, 1160],
    [WORLD_SIZE - 1180, 620],
  ];
  for (const [cx, cy] of camps) {
    const existing = g.creeps.some(
      (c) => c.team === 'neutral' && distXY(c.x, c.y, cx, cy) < 120,
    );
    if (existing) continue;
    for (const dx of [-22, 22]) {
      g.creeps.push({
        id: `n-${g.nextId++}`,
        team: 'neutral',
        lane: 'jungle',
        ranged: false,
        x: cx + dx,
        y: cy,
        homeX: cx + dx,
        homeY: cy,
        facing: Math.PI * 0.5,
        radius: 14,
        hp: 310,
        maxHp: 310,
        atk: 20,
        range: 52,
        speed: 118,
        atkCd: 0,
        stunTimer: 0,
        slowTimer: 0,
        quillStacks: 0,
        hitFlash: 0,
      });
    }
  }
}

export function createMatch(
  playerHeroId: HeroId = 'dora',
  difficulty: Difficulty = 'classic',
  seed = 12901,
  startImmediately = false,
): AncientGourdGame {
  const S = WORLD_SIZE;
  // Draft 3v3 teams cleanly using all 6 unique heroes!
  const remaining = HERO_ORDER.filter((id) => id !== playerHeroId);
  const ally1 = remaining[0];
  const ally2 = remaining[1];
  const dire1 = remaining[2];
  const dire2 = remaining[3];
  const dire3 = remaining[4];

  const heroes: HeroUnit[] = [
    makeHeroUnit(
      'h-player',
      playerHeroId,
      'radiant',
      true,
      'mid',
      830,
      S - 830,
    ),
    makeHeroUnit('h-rad-top', ally1, 'radiant', false, 'top', 290, 1120),
    makeHeroUnit(
      'h-rad-bot',
      ally2,
      'radiant',
      false,
      'bot',
      S - 1120,
      S - 290,
    ),
    makeHeroUnit('h-dire-mid', dire1, 'dire', false, 'mid', S - 830, 830),
    makeHeroUnit('h-dire-top', dire2, 'dire', false, 'top', 1120, 290),
    makeHeroUnit('h-dire-bot', dire3, 'dire', false, 'bot', S - 290, S - 1120),
  ];

  // Scale Dire AI stats slightly by difficulty
  const direScale =
    difficulty === 'breezy' ? 0.85 : difficulty === 'immortal' ? 1.15 : 1.0;
  for (const h of heroes) {
    if (h.team === 'dire') {
      h.maxHp = Math.round(h.maxHp * direScale);
      h.hp = h.maxHp;
      h.atk = Math.round(h.atk * direScale);
    }
  }

  const game: AncientGourdGame = {
    phase: startImmediately ? 'playing' : 'draft',
    difficulty,
    seed,
    rngState: seed >>> 0,
    time: 0,
    waveTimer: 1.5,
    jungleTimer: 35,
    runeTimer: 18,
    radiantKills: 0,
    direKills: 0,
    heroes,
    creeps: [],
    towers: buildTowers(),
    roshan: {
      id: 'roshan-condor',
      x: 1520,
      y: 1410,
      homeX: 1520,
      homeY: 1410,
      facing: Math.PI * 0.75,
      radius: 32,
      hp: 1550,
      maxHp: 1550,
      atk: 62,
      range: 105,
      atkCd: 0,
      stunTimer: 0,
      respawnTimer: 0,
      hitFlash: 0,
    },
    projectiles: [],
    fissures: [],
    wards: [],
    rune: null,
    effects: [],
    popups: [],
    bannerText: startImmediately
      ? 'THE HORN SOUNDS · DEFEND THE ANCIENT GOURD!'
      : null,
    bannerTimer: startImmediately ? 2.4 : 0,
    winner: null,
    summary: null,
    nextId: 1,
    events: [],
  };

  spawnCreepWave(game);
  spawnJungleCamps(game);
  return game;
}

export function startMatch(
  g: AncientGourdGame,
  heroId: HeroId,
  difficulty: Difficulty,
): AncientGourdGame {
  return createMatch(heroId, difficulty, g.seed + 7, true);
}

function addPopup(
  g: AncientGourdGame,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
): void {
  g.popups.push({ x, y, text, color, scale, life: 0.95, maxLife: 0.95 });
}

function setBanner(g: AncientGourdGame, text: string, dur = 2.2): void {
  g.bannerText = text;
  g.bannerTimer = dur;
}

function grantHeroXp(
  g: AncientGourdGame,
  hero: HeroUnit,
  amount: number,
): void {
  if (hero.level >= MAX_LEVEL) return;
  hero.xp += amount;
  const need = hero.level * 175;
  while (hero.xp >= need && hero.level < MAX_LEVEL) {
    hero.xp -= need;
    hero.level += 1;
    const def = HERO_DEFS[hero.heroId];
    hero.maxHp += def.hpPerLvl;
    hero.hp = Math.min(hero.maxHp, hero.hp + def.hpPerLvl + 45);
    hero.maxMp += def.mpPerLvl;
    hero.mp = Math.min(hero.maxMp, hero.mp + def.mpPerLvl + 30);
    hero.atk = Math.round(hero.atk + def.atkPerLvl);
    hero.armor += 0.4;
    if (hero.isPlayer) {
      addPopup(g, hero.x, hero.y - 34, `LEVEL ${hero.level}!`, '#fde047', 1.3);
      g.effects.push({
        kind: 'ring',
        x: hero.x,
        y: hero.y,
        r: 12,
        maxR: 78,
        color: '#fde047',
        life: 0.45,
        maxLife: 0.45,
      });
      g.events.push({ k: 'level-up', level: hero.level });
    }
  }
}

export function buyItem(
  g: AncientGourdGame,
  hero: HeroUnit,
  itemId: ItemId,
): boolean {
  const def = ITEM_DEFS[itemId];
  if (!def) return false;
  if (hero.items.length >= MAX_ITEMS) return false;
  if (hero.items.includes(itemId)) return false;
  if (hero.gold < def.cost) return false;

  hero.gold -= def.cost;
  hero.items.push(itemId);
  if (itemId === 'treads') {
    hero.speed += 42;
    hero.atk += 16;
    hero.baseAtkCd *= 0.87;
  } else if (itemId === 'crit') {
    hero.atk += 32;
  } else if (itemId === 'aghs') {
    hero.maxHp += 200;
    hero.hp += 200;
    hero.maxMp += 150;
    hero.mp += 150;
  } else if (itemId === 'heart') {
    hero.maxHp += 460;
    hero.hp += 460;
  }

  if (hero.isPlayer) {
    addPopup(g, hero.x, hero.y - 32, `+ ${def.name}`, def.color, 1.12);
    g.events.push({ k: 'item-buy', itemId });
  }
  return true;
}

export function activateItemSlot(
  g: AncientGourdGame,
  hero: HeroUnit,
  slotIndex: number,
  aimX: number,
  aimY: number,
): boolean {
  if (hero.respawnTimer > 0 || hero.stunTimer > 0) return false;
  const itemId = hero.items[slotIndex];
  if (!itemId) return false;
  const def = ITEM_DEFS[itemId];
  if (!def.active) return false;
  const cd = hero.itemCooldowns[itemId] ?? 0;
  if (cd > 0 || hero.mp < def.manaCost) return false;

  hero.mp -= def.manaCost;
  hero.itemCooldowns[itemId] = def.cooldown;

  if (itemId === 'blink') {
    const ang = Math.atan2(aimY - hero.y, aimX - hero.x);
    const d = Math.min(310, distXY(hero.x, hero.y, aimX, aimY));
    g.effects.push({
      kind: 'ring',
      x: hero.x,
      y: hero.y,
      r: 8,
      maxR: 54,
      color: '#38bdf8',
      life: 0.3,
      maxLife: 0.3,
    });
    hero.x = Math.max(
      70,
      Math.min(WORLD_SIZE - 70, hero.x + Math.cos(ang) * d),
    );
    hero.y = Math.max(
      70,
      Math.min(WORLD_SIZE - 70, hero.y + Math.sin(ang) * d),
    );
    hero.facing = ang;
    hero.moveTarget = null;
    g.effects.push({
      kind: 'ring',
      x: hero.x,
      y: hero.y,
      r: 10,
      maxR: 68,
      color: '#7dd3fc',
      life: 0.36,
      maxLife: 0.36,
    });
    if (hero.isPlayer)
      addPopup(g, hero.x, hero.y - 30, 'BLINK!', '#38bdf8', 1.15);
  } else if (itemId === 'bkb') {
    hero.bkbTimer = 4.5;
    hero.stunTimer = 0;
    hero.slowTimer = 0;
    g.effects.push({
      kind: 'ring',
      x: hero.x,
      y: hero.y,
      r: 14,
      maxR: 84,
      color: '#facc15',
      life: 0.45,
      maxLife: 0.45,
    });
    if (hero.isPlayer) {
      addPopup(g, hero.x, hero.y - 32, 'BLACK DUST BAR!', '#fde047', 1.25);
    }
  } else if (itemId === 'shiva') {
    g.effects.push({
      kind: 'ring',
      x: hero.x,
      y: hero.y,
      r: 16,
      maxR: 280,
      color: '#67e8f9',
      life: 0.55,
      maxLife: 0.55,
    });
    const enemyTeam: Team = hero.team === 'radiant' ? 'dire' : 'radiant';
    for (const h of g.heroes) {
      if (
        h.team === enemyTeam &&
        h.respawnTimer <= 0 &&
        distXY(hero.x, hero.y, h.x, h.y) <= 280
      ) {
        h.slowTimer = Math.max(h.slowTimer, 3.2);
        applyDamageToHero(g, h, 175, hero, true);
      }
    }
    for (const c of g.creeps) {
      if (
        c.team !== hero.team &&
        c.hp > 0 &&
        distXY(hero.x, hero.y, c.x, c.y) <= 280
      ) {
        c.slowTimer = Math.max(c.slowTimer, 3.2);
        applyDamageToCreep(g, c, 175, hero);
      }
    }
  } else if (itemId === 'ward') {
    const ang = Math.atan2(aimY - hero.y, aimX - hero.x);
    const d = Math.min(260, distXY(hero.x, hero.y, aimX, aimY));
    const wx = Math.max(
      90,
      Math.min(WORLD_SIZE - 90, hero.x + Math.cos(ang) * d),
    );
    const wy = Math.max(
      90,
      Math.min(WORLD_SIZE - 90, hero.y + Math.sin(ang) * d),
    );
    g.wards.push({ id: g.nextId++, team: hero.team, x: wx, y: wy, life: 45 });
    if (hero.isPlayer) addPopup(g, wx, wy - 20, 'WARD PLACED', '#fde047', 1.0);
  }

  if (hero.isPlayer) g.events.push({ k: 'item-use', itemId });
  return true;
}

function finalizeMatch(g: AncientGourdGame, winner: Team): void {
  if (g.phase === 'ended') return;
  g.phase = 'ended';
  g.winner = winner;
  const p = getPlayerHero(g);
  const mins = Math.max(0.5, g.time / 60);
  const totalEarned =
    p.gold + p.items.reduce((acc, id) => acc + ITEM_DEFS[id].cost, 0);
  const mvp = [...g.heroes].sort(
    (a, b) =>
      b.kills * 3 +
      b.assists +
      b.towerDamage / 250 -
      (a.kills * 3 + a.assists + a.towerDamage / 250),
  )[0];
  g.summary = {
    winner,
    durationSec: Math.round(g.time),
    playerHero: p.heroId,
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    lastHits: p.lastHits,
    denies: p.denies,
    heroDamage: Math.round(p.heroDamage),
    towerDamage: Math.round(p.towerDamage),
    gpm: Math.round(totalEarned / mins),
    mvpHeroName: mvp.name,
  };
  setBanner(
    g,
    winner === 'radiant'
      ? 'RADIANT VICTORY! THE ANCIENT GOURD STANDS!'
      : 'DIRE VICTORY! THE ANCIENT GOURD HAS FALLEN!',
    6.0,
  );
  g.events.push({ k: 'match-end', winner });
}

function applyDamageToHero(
  g: AncientGourdGame,
  target: HeroUnit,
  rawDmg: number,
  source: HeroUnit | null,
  isSpell: boolean,
): void {
  if (target.respawnTimer > 0 || target.hp <= 0) return;
  if (isSpell && (target.bkbTimer > 0 || target.spinTimer > 0)) {
    if (target.isPlayer || source?.isPlayer) {
      addPopup(g, target.x, target.y - 24, 'SPELL IMMUNE!', '#fde047', 0.9);
    }
    return;
  }
  if (!isSpell && target.evasionTimer > 0) {
    if (target.isPlayer || source?.isPlayer) {
      addPopup(g, target.x, target.y - 24, 'MISS!', '#f9a8d4', 0.9);
    }
    return;
  }

  let dmg = rawDmg;
  let isCrit = false;
  if (!isSpell && source) {
    if (source.ddTimer > 0) dmg *= 1.85;
    if (source.rampageTimer > 0) dmg += 55;
    const critChance =
      (source.items.includes('crit') ? 0.28 : 0) +
      (source.heroId === 'glider' ? 0.16 : 0);
    if (critChance > 0 && nextRand(g) < critChance) {
      dmg *= source.heroId === 'glider' ? 2.6 : 2.25;
      isCrit = true;
    }
  }

  // Armor mitigation & Iron Quills shield
  const armorFactor = 1 - (target.armor * 0.04) / (1 + target.armor * 0.04);
  dmg *= isSpell ? 0.88 : armorFactor;
  if (target.shieldTimer > 0) dmg *= 0.55;

  const finalDmg = Math.max(1, Math.round(dmg));
  target.hp -= finalDmg;
  target.hitFlash = 0.14;
  if (source) {
    source.heroDamage += finalDmg;
    target.lastDamagedByHeroId = source.id;
  }

  if (isCrit && (source?.isPlayer || target.isPlayer)) {
    addPopup(g, target.x, target.y - 28, `⚡${finalDmg}!`, '#fb7185', 1.3);
  } else if (source?.isPlayer) {
    addPopup(
      g,
      target.x + (nextRand(g) - 0.5) * 16,
      target.y - 18,
      `-${finalDmg}`,
      isSpell ? '#38bdf8' : '#f8fafc',
      0.88,
    );
  }

  if (target.hp <= 0) {
    target.hp = 0;
    if (target.aegis) {
      target.aegis = false;
      target.hp = target.maxHp;
      target.mp = target.maxMp;
      target.stunTimer = 0;
      addPopup(g, target.x, target.y - 36, 'AEGIS REVIVE!', '#fde047', 1.35);
      setBanner(
        g,
        `${target.name.toUpperCase()} REVIVED BY AEGIS OF THE GOLDEN ACORN!`,
      );
      g.events.push({ k: 'aegis-revive', heroName: target.name });
      return;
    }

    target.deaths += 1;
    target.respawnTimer = 6 + target.level * 1.1;
    target.moveTarget = null;
    target.attackTargetId = null;
    if (target.team === 'dire') g.radiantKills += 1;
    else g.direKills += 1;

    const killer =
      source ??
      g.heroes.find((h) => h.id === target.lastDamagedByHeroId) ??
      null;
    if (killer && killer.team !== target.team) {
      killer.kills += 1;
      const bounty = 220 + target.level * 18;
      killer.gold += bounty;
      grantHeroXp(g, killer, 180 + target.level * 20);
      for (const ally of g.heroes) {
        if (
          ally.team === killer.team &&
          ally.id !== killer.id &&
          distXY(ally.x, ally.y, target.x, target.y) < 520
        ) {
          ally.assists += 1;
          ally.gold += 80;
          grantHeroXp(g, ally, 90);
        }
      }
      if (killer.isPlayer) {
        addPopup(
          g,
          target.x,
          target.y - 26,
          `+${bounty}g KILL!`,
          '#fde047',
          1.3,
        );
      }
      setBanner(
        g,
        `${killer.name.toUpperCase()} SLAIN ${target.name.toUpperCase()}!`,
      );
      g.events.push({
        k: 'hero-kill',
        killerTeam: killer.team,
        victimName: target.name,
      });
    }
  }
}

function applyDamageToCreep(
  g: AncientGourdGame,
  creep: CreepUnit,
  rawDmg: number,
  source: HeroUnit | null,
): void {
  if (creep.hp <= 0) return;
  const dmg = Math.max(1, Math.round(rawDmg));
  creep.hp -= dmg;
  creep.hitFlash = 0.12;
  if (creep.hp <= 0) {
    creep.hp = 0;
    if (source) {
      if (creep.team === source.team) {
        // TRUE DOTA 2 DENY!
        source.denies += 1;
        if (source.isPlayer) {
          addPopup(g, creep.x, creep.y - 22, '! DENY', '#38bdf8', 1.2);
          g.events.push({ k: 'deny' });
        }
      } else {
        source.lastHits += 1;
        const gold = creep.team === 'neutral' ? 56 : creep.ranged ? 48 : 42;
        source.gold += gold;
        grantHeroXp(g, source, creep.team === 'neutral' ? 75 : 52);
        if (source.isPlayer) {
          addPopup(g, creep.x, creep.y - 22, `+${gold}g`, '#fde047', 1.08);
          g.events.push({ k: 'last-hit', gold });
        }
      }
    }
  }
}

function applyDamageToTower(
  g: AncientGourdGame,
  tower: TowerUnit,
  rawDmg: number,
  source: HeroUnit | null,
): void {
  if (tower.hp <= 0) return;
  const dmg = Math.max(1, Math.round(rawDmg * 0.85));
  tower.hp -= dmg;
  tower.hitFlash = 0.14;
  if (source) source.towerDamage += dmg;

  if (tower.hp <= 0) {
    tower.hp = 0;
    g.effects.push({
      kind: 'ring',
      x: tower.x,
      y: tower.y,
      r: 20,
      maxR: 130,
      color: '#fde047',
      life: 0.6,
      maxLife: 0.6,
    });
    const victorTeam: Team = tower.team === 'dire' ? 'radiant' : 'dire';
    for (const h of g.heroes) {
      if (h.team === victorTeam) h.gold += 175;
    }
    g.events.push({ k: 'tower-down', team: tower.team });
    if (tower.isAncient) {
      finalizeMatch(g, victorTeam);
    } else {
      setBanner(
        g,
        `${tower.team.toUpperCase()} ${tower.lane.toUpperCase()} TOWER DESTROYED! (+175g TEAM)`,
      );
    }
  }
}

function applyDamageToRoshan(
  g: AncientGourdGame,
  rawDmg: number,
  source: HeroUnit | null,
): void {
  const ro = g.roshan;
  if (ro.hp <= 0 || ro.respawnTimer > 0) return;
  ro.hp -= Math.max(1, Math.round(rawDmg));
  ro.hitFlash = 0.14;
  if (ro.hp <= 0) {
    ro.hp = 0;
    ro.respawnTimer = 65;
    if (source) {
      source.aegis = true;
      source.gold += 350;
      grantHeroXp(g, source, 280);
      for (const h of g.heroes) {
        if (h.team === source.team && h.id !== source.id) h.gold += 150;
      }
      setBanner(
        g,
        `${source.name.toUpperCase()} SLAIN ROSHAN! CLAIMED AEGIS OF THE GOLDEN ACORN!`,
        3.0,
      );
      g.events.push({ k: 'roshan-down', team: source.team });
    }
  }
}

export function castHeroSkill(
  g: AncientGourdGame,
  hero: HeroUnit,
  slot: 0 | 1 | 2 | 3,
  aimX: number,
  aimY: number,
): boolean {
  if (hero.respawnTimer > 0 || hero.stunTimer > 0 || g.phase !== 'playing') {
    return false;
  }
  const def = HERO_DEFS[hero.heroId];
  const sk = def.skills[slot];
  if (hero.cooldowns[slot] > 0 || hero.mp < sk.manaCost) return false;

  hero.mp -= sk.manaCost;
  hero.cooldowns[slot] = sk.cooldown;
  const hasAghs = hero.items.includes('aghs');
  const aghsMult = hasAghs ? 1.35 : 1.0;
  const ang = Math.atan2(aimY - hero.y, aimX - hero.x);
  hero.facing = ang;

  const enemyTeam: Team = hero.team === 'radiant' ? 'dire' : 'radiant';
  const enemyHeroes = g.heroes.filter(
    (h) => h.team === enemyTeam && h.respawnTimer <= 0 && h.hp > 0,
  );
  const enemyCreeps = g.creeps.filter((c) => c.team !== hero.team && c.hp > 0);

  const findNearestTarget = (maxRange: number) => {
    let bestH: HeroUnit | null = null;
    let bestD = 260;
    for (const eh of enemyHeroes) {
      if (distXY(hero.x, hero.y, eh.x, eh.y) > maxRange) continue;
      const d = distXY(eh.x, eh.y, aimX, aimY);
      if (d < bestD) {
        bestD = d;
        bestH = eh;
      }
    }
    if (bestH) return { kind: 'hero' as const, unit: bestH };
    let bestC: CreepUnit | null = null;
    bestD = 220;
    for (const ec of enemyCreeps) {
      if (distXY(hero.x, hero.y, ec.x, ec.y) > maxRange) continue;
      const d = distXY(ec.x, ec.y, aimX, aimY);
      if (d < bestD) {
        bestD = d;
        bestC = ec;
      }
    }
    if (bestC) return { kind: 'creep' as const, unit: bestC };
    return null;
  };

  const lvlBonus = hero.level * 14;

  switch (hero.heroId) {
    case 'dora': {
      if (slot === 0) {
        const tgt = findNearestTarget(sk.range + 40);
        if (tgt) {
          tgt.unit.stunTimer = Math.max(tgt.unit.stunTimer, 2.3);
          if (tgt.kind === 'hero') {
            applyDamageToHero(g, tgt.unit, 90 + lvlBonus, hero, true);
          } else {
            applyDamageToCreep(g, tgt.unit, 110 + lvlBonus, hero);
          }
          g.effects.push({
            kind: 'line',
            x: hero.x,
            y: hero.y,
            x2: tgt.unit.x,
            y2: tgt.unit.y,
            r: 6,
            maxR: 6,
            color: '#f472b6',
            life: 0.42,
            maxLife: 0.42,
          });
        }
      } else if (slot === 1) {
        g.projectiles.push({
          id: g.nextId++,
          team: hero.team,
          sourceId: hero.id,
          sourceIsHero: true,
          targetId: null,
          pierce: true,
          hitIds: [],
          spell: true,
          x: hero.x,
          y: hero.y,
          vx: Math.cos(ang) * 780,
          vy: Math.sin(ang) * 780,
          speed: 780,
          damage: 165 + lvlBonus * 1.4,
          radius: 18,
          color: '#fde047',
          life: 0.72,
        });
      } else if (slot === 2) {
        hero.evasionTimer = 4.2;
        hero.hasteTimer = 4.2;
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 14,
          maxR: 68,
          color: '#f472b6',
          life: 0.36,
          maxLife: 0.36,
        });
      } else {
        hero.flurryTimer = hasAghs ? 7.5 : 5.5;
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 16,
          maxR: 96,
          color: '#fde047',
          life: 0.45,
          maxLife: 0.45,
        });
      }
      break;
    }
    case 'enzo': {
      if (slot === 0) {
        const len = 340;
        const x1 = hero.x + Math.cos(ang) * 28;
        const y1 = hero.y + Math.sin(ang) * 28;
        const x2 = hero.x + Math.cos(ang) * len;
        const y2 = hero.y + Math.sin(ang) * len;
        g.fissures.push({ x1, y1, x2, y2, life: 4.5, maxLife: 4.5 });
        const segDist = (ux: number, uy: number) => {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const t = Math.max(
            0,
            Math.min(
              1,
              ((ux - x1) * dx + (uy - y1) * dy) / (dx * dx + dy * dy),
            ),
          );
          return distXY(ux, uy, x1 + dx * t, y1 + dy * t);
        };
        for (const eh of enemyHeroes) {
          if (segDist(eh.x, eh.y) < 48) {
            eh.stunTimer = Math.max(eh.stunTimer, 1.85);
            applyDamageToHero(g, eh, 125 + lvlBonus, hero, true);
          }
        }
        for (const ec of enemyCreeps) {
          if (segDist(ec.x, ec.y) < 48) {
            ec.stunTimer = Math.max(ec.stunTimer, 1.85);
            applyDamageToCreep(g, ec, 125 + lvlBonus, hero);
          }
        }
        if (g.roshan.hp > 0 && segDist(g.roshan.x, g.roshan.y) < 62) {
          g.roshan.stunTimer = Math.max(g.roshan.stunTimer, 1.4);
          applyDamageToRoshan(g, 125 + lvlBonus, hero);
        }
      } else if (slot === 1) {
        hero.spinTimer = 3.6;
        hero.stunTimer = 0;
      } else if (slot === 2) {
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 12,
          maxR: 155,
          color: '#38bdf8',
          life: 0.42,
          maxLife: 0.42,
        });
        for (const eh of enemyHeroes) {
          if (distXY(hero.x, hero.y, eh.x, eh.y) <= 155) {
            eh.stunTimer = Math.max(eh.stunTimer, 1.5);
            applyDamageToHero(g, eh, 100 + lvlBonus, hero, true);
          }
        }
        for (const ec of enemyCreeps) {
          if (distXY(hero.x, hero.y, ec.x, ec.y) <= 155) {
            ec.stunTimer = Math.max(ec.stunTimer, 1.5);
            applyDamageToCreep(g, ec, 100 + lvlBonus, hero);
          }
        }
        if (
          g.roshan.hp > 0 &&
          distXY(hero.x, hero.y, g.roshan.x, g.roshan.y) <=
            155 + g.roshan.radius
        ) {
          g.roshan.stunTimer = Math.max(g.roshan.stunTimer, 1.2);
          applyDamageToRoshan(g, 100 + lvlBonus, hero);
        }
      } else {
        // ECHO SLAM!
        const caughtH = enemyHeroes.filter(
          (eh) => distXY(hero.x, hero.y, eh.x, eh.y) <= 250,
        );
        const caughtC = enemyCreeps.filter(
          (ec) => distXY(hero.x, hero.y, ec.x, ec.y) <= 250,
        );
        const totalCaught = caughtH.length + caughtC.length;
        const echoDmg = Math.round(
          (145 + lvlBonus * 1.3 + totalCaught * 52) * aghsMult,
        );
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 22,
          maxR: 255,
          color: '#fde047',
          life: 0.58,
          maxLife: 0.58,
        });
        for (const eh of caughtH) {
          eh.stunTimer = Math.max(eh.stunTimer, 1.9);
          applyDamageToHero(g, eh, echoDmg, hero, true);
        }
        for (const ec of caughtC) {
          ec.stunTimer = Math.max(ec.stunTimer, 1.9);
          applyDamageToCreep(g, ec, echoDmg, hero);
        }
        if (
          g.roshan.hp > 0 &&
          distXY(hero.x, hero.y, g.roshan.x, g.roshan.y) <=
            250 + g.roshan.radius
        ) {
          g.roshan.stunTimer = Math.max(g.roshan.stunTimer, 1.5);
          applyDamageToRoshan(g, echoDmg, hero);
        }
        if (hero.isPlayer && totalCaught > 0) {
          setBanner(
            g,
            `ECHO SLAM!! ${totalCaught} TARGETS HIT FOR ${echoDmg} DMG!`,
          );
        }
      }
      break;
    }
    case 'yuzu': {
      if (slot === 0) {
        const targets: Array<{
          x: number;
          y: number;
          h?: HeroUnit;
          c?: CreepUnit;
        }> = [
          ...enemyHeroes.map((h) => ({ x: h.x, y: h.y, h })),
          ...enemyCreeps.map((c) => ({ x: c.x, y: c.y, c })),
        ]
          .filter((t) => distXY(hero.x, hero.y, t.x, t.y) <= 360)
          .sort(
            (a, b) =>
              distXY(hero.x, hero.y, a.x, a.y) -
              distXY(hero.x, hero.y, b.x, b.y),
          )
          .slice(0, 5);
        let px = hero.x;
        let py = hero.y;
        for (const t of targets) {
          g.effects.push({
            kind: 'line',
            x: px,
            y: py,
            x2: t.x,
            y2: t.y,
            r: 4,
            maxR: 4,
            color: '#fde047',
            life: 0.3,
            maxLife: 0.3,
          });
          if (t.h) applyDamageToHero(g, t.h, 110 + lvlBonus, hero, true);
          if (t.c) applyDamageToCreep(g, t.c, 110 + lvlBonus, hero);
          px = t.x;
          py = t.y;
        }
      } else if (slot === 1) {
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 18,
          maxR: 220,
          color: '#4ade80',
          life: 0.55,
          maxLife: 0.55,
        });
        for (const ally of g.heroes) {
          if (
            ally.team === hero.team &&
            ally.respawnTimer <= 0 &&
            distXY(hero.x, hero.y, ally.x, ally.y) <= 220
          ) {
            ally.hp = Math.min(ally.maxHp, ally.hp + 200 + lvlBonus);
            ally.mp = Math.min(ally.maxMp, ally.mp + 75);
          }
        }
      } else if (slot === 2) {
        const d = Math.min(220, distXY(hero.x, hero.y, aimX, aimY));
        const ox = hero.x;
        const oy = hero.y;
        hero.x = Math.max(
          70,
          Math.min(WORLD_SIZE - 70, hero.x + Math.cos(ang) * d),
        );
        hero.y = Math.max(
          70,
          Math.min(WORLD_SIZE - 70, hero.y + Math.sin(ang) * d),
        );
        g.effects.push({
          kind: 'ring',
          x: ox,
          y: oy,
          r: 10,
          maxR: 95,
          color: '#38bdf8',
          life: 0.36,
          maxLife: 0.36,
        });
        for (const eh of enemyHeroes) {
          if (distXY(ox, oy, eh.x, eh.y) <= 105) {
            eh.slowTimer = Math.max(eh.slowTimer, 2.0);
            applyDamageToHero(g, eh, 90 + lvlBonus, hero, true);
          }
        }
      } else {
        // GLOBAL THUNDERGOD'S WRATH!
        const dmg = Math.round((215 + lvlBonus * 1.5) * aghsMult);
        for (const eh of enemyHeroes) {
          g.effects.push({
            kind: 'bolt',
            x: eh.x,
            y: eh.y,
            r: 14,
            maxR: 92,
            color: '#fef08a',
            life: 0.55,
            maxLife: 0.55,
          });
          applyDamageToHero(g, eh, dmg, hero, true);
        }
        if (hero.isPlayer) {
          setBanner(g, "THUNDERGOD'S YUZU WRATH!! GLOBAL LIGHTNING STRIKE!");
        }
      }
      break;
    }
    case 'spike': {
      if (slot === 0) {
        const tgt = findNearestTarget(sk.range);
        if (tgt) {
          tgt.unit.slowTimer = Math.max(tgt.unit.slowTimer, 3.4);
          if (tgt.kind === 'hero') {
            tgt.unit.armor = Math.max(0, tgt.unit.armor - 1.5);
            applyDamageToHero(g, tgt.unit, 70 + lvlBonus, hero, true);
          } else {
            applyDamageToCreep(g, tgt.unit, 70 + lvlBonus, hero);
          }
        }
      } else if (slot === 1) {
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 14,
          maxR: 190,
          color: '#fb923c',
          life: 0.34,
          maxLife: 0.34,
        });
        for (const eh of enemyHeroes) {
          if (distXY(hero.x, hero.y, eh.x, eh.y) <= 190) {
            eh.quillStacks = Math.min(6, eh.quillStacks + 1);
            eh.quillDecay = 6.0;
            applyDamageToHero(g, eh, 70 + eh.quillStacks * 36, hero, false);
          }
        }
        for (const ec of enemyCreeps) {
          if (distXY(hero.x, hero.y, ec.x, ec.y) <= 190) {
            ec.quillStacks = Math.min(6, ec.quillStacks + 1);
            applyDamageToCreep(g, ec, 65 + ec.quillStacks * 30, hero);
          }
        }
      } else if (slot === 2) {
        hero.shieldTimer = 4.5;
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 12,
          maxR: 72,
          color: '#fdba74',
          life: 0.38,
          maxLife: 0.38,
        });
      } else {
        hero.rampageTimer = hasAghs ? 9.0 : 6.5;
        hero.hasteTimer = Math.max(hero.hasteTimer, 5.5);
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 16,
          maxR: 195,
          color: '#ef4444',
          life: 0.45,
          maxLife: 0.45,
        });
        for (const eh of enemyHeroes) {
          if (distXY(hero.x, hero.y, eh.x, eh.y) <= 195) {
            applyDamageToHero(g, eh, 120 * aghsMult, hero, false);
          }
        }
      }
      break;
    }
    case 'glider': {
      if (slot === 0) {
        const tgt = findNearestTarget(sk.range);
        if (tgt) {
          tgt.unit.slowTimer = Math.max(tgt.unit.slowTimer, 2.5);
          if (tgt.kind === 'hero') {
            applyDamageToHero(g, tgt.unit, hero.atk * 1.45, hero, false);
          } else {
            applyDamageToCreep(g, tgt.unit, hero.atk * 1.5, hero);
          }
          g.effects.push({
            kind: 'line',
            x: hero.x,
            y: hero.y,
            x2: tgt.unit.x,
            y2: tgt.unit.y,
            r: 4,
            maxR: 4,
            color: '#c084fc',
            life: 0.24,
            maxLife: 0.24,
          });
        }
      } else if (slot === 1) {
        const d = Math.min(360, distXY(hero.x, hero.y, aimX, aimY));
        hero.x = Math.max(
          70,
          Math.min(WORLD_SIZE - 70, hero.x + Math.cos(ang) * d),
        );
        hero.y = Math.max(
          70,
          Math.min(WORLD_SIZE - 70, hero.y + Math.sin(ang) * d),
        );
        hero.flurryTimer = 2.6;
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 10,
          maxR: 68,
          color: '#a855f7',
          life: 0.32,
          maxLife: 0.32,
        });
      } else if (slot === 2) {
        hero.evasionTimer = 3.8;
        hero.hasteTimer = 2.4;
      } else {
        // Coup de Fluff lethal crit slash!
        const critDmg = Math.round(hero.atk * 3.5 * aghsMult);
        g.effects.push({
          kind: 'slash',
          x: hero.x,
          y: hero.y,
          x2: hero.x + Math.cos(ang) * 160,
          y2: hero.y + Math.sin(ang) * 160,
          r: 18,
          maxR: 18,
          color: '#f43f5e',
          life: 0.35,
          maxLife: 0.35,
        });
        for (const eh of enemyHeroes) {
          if (distXY(hero.x, hero.y, eh.x, eh.y) <= 185) {
            applyDamageToHero(g, eh, critDmg, hero, false);
          }
        }
        for (const ec of enemyCreeps) {
          if (distXY(hero.x, hero.y, ec.x, ec.y) <= 185) {
            applyDamageToCreep(g, ec, critDmg, hero);
          }
        }
      }
      break;
    }
    case 'marmot': {
      if (slot === 0) {
        const tgt = findNearestTarget(sk.range);
        if (tgt) {
          tgt.unit.slowTimer = Math.max(tgt.unit.slowTimer, 3.0);
          if (tgt.kind === 'hero') {
            tgt.unit.armor = Math.max(0, tgt.unit.armor - 2);
            applyDamageToHero(g, tgt.unit, 115 + lvlBonus, hero, true);
          } else {
            applyDamageToCreep(g, tgt.unit, 115 + lvlBonus, hero);
          }
          g.effects.push({
            kind: 'line',
            x: hero.x,
            y: hero.y,
            x2: tgt.unit.x,
            y2: tgt.unit.y,
            r: 8,
            maxR: 8,
            color: '#2dd4bf',
            life: 0.3,
            maxLife: 0.3,
          });
        }
      } else if (slot === 1) {
        g.effects.push({
          kind: 'ring',
          x: hero.x,
          y: hero.y,
          r: 14,
          maxR: 165,
          color: '#5eead4',
          life: 0.35,
          maxLife: 0.35,
        });
        for (const eh of enemyHeroes) {
          if (distXY(hero.x, hero.y, eh.x, eh.y) <= 165) {
            applyDamageToHero(g, eh, 125 + lvlBonus, hero, false);
          }
        }
        for (const ec of enemyCreeps) {
          if (distXY(hero.x, hero.y, ec.x, ec.y) <= 165) {
            applyDamageToCreep(g, ec, 125 + lvlBonus, hero);
          }
        }
      } else if (slot === 2) {
        hero.stunTimer = 0;
        hero.slowTimer = 0;
        hero.shieldTimer = 4.5;
        hero.hp = Math.min(hero.maxHp, hero.hp + 130);
      } else {
        // RAVAGE! Huge expanding ring of Andean stone-spikes!
        const rad = hasAghs ? 380 : 320;
        const dmg = Math.round((200 + lvlBonus * 1.4) * aghsMult);
        g.effects.push({
          kind: 'spike',
          x: hero.x,
          y: hero.y,
          r: 24,
          maxR: rad,
          color: '#14b8a6',
          life: 0.65,
          maxLife: 0.65,
        });
        for (const eh of enemyHeroes) {
          if (distXY(hero.x, hero.y, eh.x, eh.y) <= rad) {
            eh.stunTimer = Math.max(eh.stunTimer, 2.4);
            applyDamageToHero(g, eh, dmg, hero, true);
          }
        }
        for (const ec of enemyCreeps) {
          if (distXY(hero.x, hero.y, ec.x, ec.y) <= rad) {
            ec.stunTimer = Math.max(ec.stunTimer, 2.4);
            applyDamageToCreep(g, ec, dmg, hero);
          }
        }
        if (hero.isPlayer)
          setBanner(g, 'RAVAGE!! MASSIVE ANDEAN STONE-SPIKE STUN!');
      }
      break;
    }
  }

  if (hero.isPlayer) g.events.push({ k: 'skill', heroId: hero.heroId, slot });
  return true;
}

export function attemptDeny(g: AncientGourdGame, hero: HeroUnit): boolean {
  if (hero.respawnTimer > 0 || hero.stunTimer > 0) return false;
  const candidate = g.creeps
    .filter(
      (c) =>
        c.team === hero.team &&
        c.hp > 0 &&
        c.hp <= c.maxHp * 0.5 &&
        distXY(hero.x, hero.y, c.x, c.y) <= hero.range + 65,
    )
    .sort((a, b) => a.hp - b.hp)[0];
  if (!candidate) return false;

  hero.facing = Math.atan2(candidate.y - hero.y, candidate.x - hero.x);
  hero.attackAnim = 0.18;
  applyDamageToCreep(g, candidate, hero.atk * 1.45, hero);
  g.effects.push({
    kind: 'line',
    x: hero.x,
    y: hero.y,
    x2: candidate.x,
    y2: candidate.y,
    r: 3,
    maxR: 3,
    color: '#38bdf8',
    life: 0.16,
    maxLife: 0.16,
  });
  return true;
}

export function issueMoveOrder(
  g: AncientGourdGame,
  wx: number,
  wy: number,
): void {
  const p = getPlayerHero(g);
  if (p.respawnTimer > 0) return;
  const x = Math.max(60, Math.min(WORLD_SIZE - 60, wx));
  const y = Math.max(60, Math.min(WORLD_SIZE - 60, wy));

  // Check if clicked directly on an enemy hero, creep, tower, or Roshan!
  for (const h of g.heroes) {
    if (
      h.team !== p.team &&
      h.respawnTimer <= 0 &&
      distXY(h.x, h.y, x, y) <= h.radius + 18
    ) {
      p.attackTargetId = h.id;
      p.moveTarget = { x: h.x, y: h.y };
      return;
    }
  }
  for (const t of g.towers) {
    if (
      t.team !== p.team &&
      t.hp > 0 &&
      distXY(t.x, t.y, x, y) <= t.radius + 18
    ) {
      p.attackTargetId = t.id;
      p.moveTarget = { x: t.x, y: t.y };
      return;
    }
  }
  if (
    g.roshan.hp > 0 &&
    g.roshan.respawnTimer <= 0 &&
    distXY(g.roshan.x, g.roshan.y, x, y) <= g.roshan.radius + 18
  ) {
    p.attackTargetId = g.roshan.id;
    p.moveTarget = { x: g.roshan.x, y: g.roshan.y };
    return;
  }
  for (const c of g.creeps) {
    if (
      c.team !== p.team &&
      c.hp > 0 &&
      distXY(c.x, c.y, x, y) <= c.radius + 18
    ) {
      p.attackTargetId = c.id;
      p.moveTarget = { x: c.x, y: c.y };
      return;
    }
  }

  p.attackTargetId = null;
  p.moveTarget = { x, y };
  g.effects.push({
    kind: 'ring',
    x,
    y,
    r: 4,
    maxR: 22,
    color: '#4ade80',
    life: 0.25,
    maxLife: 0.25,
  });
}

function getLaneWaypoint(
  team: Team,
  lane: LaneId,
  x: number,
  y: number,
): { x: number; y: number } {
  const S = WORLD_SIZE;
  const enemyAnc =
    team === 'radiant' ? { x: S - 260, y: 260 } : { x: 260, y: S - 260 };
  if (lane === 'mid') return enemyAnc;
  if (lane === 'top') {
    const corner = { x: 270, y: 270 };
    if (team === 'radiant' && y > 360) return corner;
    if (team === 'dire' && x > 360) return corner;
    return enemyAnc;
  }
  const corner = { x: S - 270, y: S - 270 };
  if (team === 'radiant' && x < S - 360) return corner;
  if (team === 'dire' && y < S - 360) return corner;
  return enemyAnc;
}

function fireHeroBasicAttack(
  g: AncientGourdGame,
  hero: HeroUnit,
  target: {
    id: string;
    x: number;
    y: number;
    kind: 'hero' | 'creep' | 'tower' | 'roshan';
    hero?: HeroUnit;
    creep?: CreepUnit;
    tower?: TowerUnit;
  },
): void {
  hero.facing = Math.atan2(target.y - hero.y, target.x - hero.x);
  hero.attackAnim = 0.2;
  hero.atkCd = hero.flurryTimer > 0 ? hero.baseAtkCd * 0.29 : hero.baseAtkCd;

  if (hero.range > 120) {
    g.projectiles.push({
      id: g.nextId++,
      team: hero.team,
      sourceId: hero.id,
      sourceIsHero: true,
      targetId: target.id,
      pierce: false,
      hitIds: [],
      spell: false,
      x: hero.x,
      y: hero.y,
      vx: 0,
      vy: 0,
      speed: 650,
      damage: hero.atk,
      radius: 6,
      color: HERO_DEFS[hero.heroId].accentHex,
      life: 1.5,
    });
  } else {
    g.effects.push({
      kind: 'ring',
      x: target.x,
      y: target.y,
      r: 6,
      maxR: 32,
      color: HERO_DEFS[hero.heroId].accentHex,
      life: 0.16,
      maxLife: 0.16,
    });
    if (target.kind === 'hero' && target.hero) {
      applyDamageToHero(g, target.hero, hero.atk, hero, false);
    } else if (target.kind === 'creep' && target.creep) {
      applyDamageToCreep(g, target.creep, hero.atk, hero);
    } else if (target.kind === 'tower' && target.tower) {
      applyDamageToTower(g, target.tower, hero.atk, hero);
    } else if (target.kind === 'roshan') {
      applyDamageToRoshan(g, hero.atk, hero);
    }
  }
}

export function stepMatch(
  g: AncientGourdGame,
  input: MobaInput,
  dt = DT,
): void {
  g.events = [];
  if (g.bannerTimer > 0) {
    g.bannerTimer = Math.max(0, g.bannerTimer - dt);
    if (g.bannerTimer === 0) g.bannerText = null;
  }
  if (g.phase !== 'playing') return;

  g.time += dt;

  // Periodic creep waves, jungle respawns, and River Runes
  g.waveTimer -= dt;
  if (g.waveTimer <= 0) {
    g.waveTimer = 22;
    spawnCreepWave(g);
  }
  g.jungleTimer -= dt;
  if (g.jungleTimer <= 0) {
    g.jungleTimer = 45;
    spawnJungleCamps(g);
  }
  g.runeTimer -= dt;
  if (g.runeTimer <= 0 && !g.rune) {
    const runes: Array<{ kind: RuneKind; name: string; color: string }> = [
      { kind: 'dd', name: 'DOUBLE DAMAGE', color: '#38bdf8' },
      { kind: 'haste', name: 'HASTE', color: '#f43f5e' },
      { kind: 'regen', name: 'REGENERATION', color: '#4ade80' },
      { kind: 'arcane', name: 'ARCANE', color: '#c084fc' },
    ];
    const pick = runes[Math.floor(nextRand(g) * runes.length)];
    const topSpot = nextRand(g) > 0.5;
    g.rune = {
      ...pick,
      x: topSpot ? 960 : 1440,
      y: topSpot ? 960 : 1440,
    };
    setBanner(g, `RIVER POWER RUNE SPAWNED: ${pick.name}!`);
  }

  // Update all 6 Heroes (Player + 2 Radiant AI + 3 Dire AI)
  for (const h of g.heroes) {
    h.gold += dt * 3.2; // Passive Dota gold tick
    for (let s = 0; s < 4; s++) {
      h.cooldowns[s] = Math.max(0, h.cooldowns[s] - dt);
    }
    for (const key of Object.keys(h.itemCooldowns) as ItemId[]) {
      const v = h.itemCooldowns[key] ?? 0;
      if (v > 0) h.itemCooldowns[key] = Math.max(0, v - dt);
    }
    h.atkCd = Math.max(0, h.atkCd - dt);
    h.stunTimer = Math.max(0, h.stunTimer - dt);
    h.slowTimer = Math.max(0, h.slowTimer - dt);
    h.evasionTimer = Math.max(0, h.evasionTimer - dt);
    h.hasteTimer = Math.max(0, h.hasteTimer - dt);
    h.flurryTimer = Math.max(0, h.flurryTimer - dt);
    h.spinTimer = Math.max(0, h.spinTimer - dt);
    h.bkbTimer = Math.max(0, h.bkbTimer - dt);
    h.shieldTimer = Math.max(0, h.shieldTimer - dt);
    h.rampageTimer = Math.max(0, h.rampageTimer - dt);
    h.ddTimer = Math.max(0, h.ddTimer - dt);
    h.hitFlash = Math.max(0, h.hitFlash - dt);
    h.attackAnim = Math.max(0, h.attackAnim - dt);
    if (h.quillDecay > 0) {
      h.quillDecay -= dt;
      if (h.quillDecay <= 0) h.quillStacks = 0;
    }

    if (h.respawnTimer > 0) {
      h.respawnTimer = Math.max(0, h.respawnTimer - dt);
      if (h.respawnTimer === 0) {
        h.hp = h.maxHp;
        h.mp = h.maxMp;
        h.x = h.team === 'radiant' ? 200 : WORLD_SIZE - 200;
        h.y = h.team === 'radiant' ? WORLD_SIZE - 200 : 200;
      }
      continue;
    }

    // Fountain & passive regeneration
    const fX = h.team === 'radiant' ? 180 : WORLD_SIZE - 180;
    const fY = h.team === 'radiant' ? WORLD_SIZE - 180 : 180;
    const inFountain = distXY(h.x, h.y, fX, fY) < 230;
    const hpRegen =
      (inFountain ? 115 : 4.5) + (h.items.includes('heart') ? 32 : 0);
    const mpRegen = inFountain ? 95 : 8.5;
    h.hp = Math.min(h.maxHp, h.hp + hpRegen * dt);
    h.mp = Math.min(h.maxMp, h.mp + mpRegen * dt);

    // Pickup River Rune
    if (g.rune && distXY(h.x, h.y, g.rune.x, g.rune.y) < 42) {
      const r = g.rune;
      g.rune = null;
      g.runeTimer = 34;
      if (r.kind === 'dd') h.ddTimer = 10;
      if (r.kind === 'haste') h.hasteTimer = 8;
      if (r.kind === 'regen') {
        h.hp = h.maxHp;
        h.mp = h.maxMp;
      }
      if (r.kind === 'arcane') {
        h.mp = h.maxMp;
        h.cooldowns = [0, 0, 0, 0];
      }
      if (h.isPlayer) {
        addPopup(g, h.x, h.y - 32, `RUNE: ${r.name}!`, r.color, 1.3);
        g.events.push({ k: 'rune', kind: r.kind });
      }
    }

    // Enzo Omnislice spinning blade storm damage
    if (h.spinTimer > 0) {
      for (const eh of g.heroes) {
        if (
          eh.team !== h.team &&
          eh.respawnTimer <= 0 &&
          distXY(h.x, h.y, eh.x, eh.y) <= 95
        ) {
          applyDamageToHero(g, eh, 130 * dt, h, true);
        }
      }
      for (const ec of g.creeps) {
        if (
          ec.team !== h.team &&
          ec.hp > 0 &&
          distXY(h.x, h.y, ec.x, ec.y) <= 95
        ) {
          applyDamageToCreep(g, ec, 145 * dt, h);
        }
      }
    }

    if (h.stunTimer > 0) continue;

    const effSpeed =
      h.speed *
      (h.hasteTimer > 0 ? 1.48 : 1.0) *
      (h.slowTimer > 0 ? 0.65 : 1.0);

    if (h.isPlayer) {
      if (input.stopPressed) {
        h.moveTarget = null;
        h.attackTargetId = null;
      }
      if (input.denyPressed) attemptDeny(g, h);
      if (input.castSlot !== -1) {
        castHeroSkill(g, h, input.castSlot, input.aimX, input.aimY);
      }
      if (input.useItemSlot >= 0) {
        activateItemSlot(g, h, input.useItemSlot, input.aimX, input.aimY);
      }

      if (input.moveX !== 0 || input.moveY !== 0) {
        const len = Math.hypot(input.moveX, input.moveY);
        h.x += (input.moveX / len) * effSpeed * dt;
        h.y += (input.moveY / len) * effSpeed * dt;
        h.facing = Math.atan2(input.moveY, input.moveX);
        h.moveTarget = null;
      } else if (h.moveTarget) {
        const dx = h.moveTarget.x - h.x;
        const dy = h.moveTarget.y - h.y;
        const d = Math.hypot(dx, dy);
        if (d > 8) {
          h.x += (dx / d) * effSpeed * dt;
          h.y += (dy / d) * effSpeed * dt;
          h.facing = Math.atan2(dy, dx);
        } else {
          h.moveTarget = null;
        }
      }

      // Resolve basic attack target (selected or nearest enemy within range!)
      const enemyTeam: Team = h.team === 'radiant' ? 'dire' : 'radiant';
      const candidates: Array<{
        id: string;
        x: number;
        y: number;
        r: number;
        kind: 'hero' | 'creep' | 'tower' | 'roshan';
        hero?: HeroUnit;
        creep?: CreepUnit;
        tower?: TowerUnit;
      }> = [
        ...g.heroes
          .filter(
            (o) => o.team === enemyTeam && o.respawnTimer <= 0 && o.hp > 0,
          )
          .map((o) => ({
            id: o.id,
            x: o.x,
            y: o.y,
            r: o.radius,
            kind: 'hero' as const,
            hero: o,
          })),
        ...g.creeps
          .filter((c) => c.team !== h.team && c.hp > 0)
          .map((c) => ({
            id: c.id,
            x: c.x,
            y: c.y,
            r: c.radius,
            kind: 'creep' as const,
            creep: c,
          })),
        ...g.towers
          .filter((t) => t.team === enemyTeam && t.hp > 0)
          .map((t) => ({
            id: t.id,
            x: t.x,
            y: t.y,
            r: t.radius,
            kind: 'tower' as const,
            tower: t,
          })),
      ];
      if (g.roshan.hp > 0 && g.roshan.respawnTimer <= 0) {
        candidates.push({
          id: g.roshan.id,
          x: g.roshan.x,
          y: g.roshan.y,
          r: g.roshan.radius,
          kind: 'roshan',
        });
      }

      let tgt = h.attackTargetId
        ? (candidates.find((c) => c.id === h.attackTargetId) ?? null)
        : null;
      if (!tgt && !h.moveTarget) {
        tgt =
          candidates
            .filter((c) => distXY(h.x, h.y, c.x, c.y) <= h.range + c.r)
            .sort(
              (a, b) => distXY(h.x, h.y, a.x, a.y) - distXY(h.x, h.y, b.x, b.y),
            )[0] ?? null;
      }
      if (tgt && distXY(h.x, h.y, tgt.x, tgt.y) <= h.range + tgt.r) {
        if (h.attackTargetId === tgt.id) h.moveTarget = null;
        if (h.atkCd <= 0) fireHeroBasicAttack(g, h, tgt);
      }
    } else {
      // Smart 3v3 AI Hero Controller (auto-buys items, retreats when low, casts spells, pushes lanes!)
      if (h.gold >= 320 && h.items.length < 4) {
        const order: ItemId[] = ['treads', 'crit', 'heart', 'aghs'];
        for (const it of order) {
          if (!h.items.includes(it) && h.gold >= ITEM_DEFS[it].cost) {
            buyItem(g, h, it);
            break;
          }
        }
      }

      // Retreat to fountain when low HP
      if (h.hp < h.maxHp * 0.27) {
        const dx = fX - h.x;
        const dy = fY - h.y;
        const d = Math.hypot(dx, dy);
        if (d > 75) {
          h.x += (dx / d) * effSpeed * dt;
          h.y += (dy / d) * effSpeed * dt;
          h.facing = Math.atan2(dy, dx);
        }
      } else {
        const enemyTeam: Team = h.team === 'radiant' ? 'dire' : 'radiant';
        const enemyHero = g.heroes
          .filter(
            (o) => o.team === enemyTeam && o.respawnTimer <= 0 && o.hp > 0,
          )
          .sort(
            (a, b) => distXY(h.x, h.y, a.x, a.y) - distXY(h.x, h.y, b.x, b.y),
          )[0];
        const enemyCreep = g.creeps
          .filter((c) => c.team === enemyTeam && c.hp > 0)
          .sort(
            (a, b) => distXY(h.x, h.y, a.x, a.y) - distXY(h.x, h.y, b.x, b.y),
          )[0];
        const enemyTower = g.towers
          .filter((t) => t.team === enemyTeam && t.hp > 0)
          .sort(
            (a, b) => distXY(h.x, h.y, a.x, a.y) - distXY(h.x, h.y, b.x, b.y),
          )[0];

        // Cast spells opportunistically against nearby enemy heroes
        if (enemyHero && distXY(h.x, h.y, enemyHero.x, enemyHero.y) < 280) {
          if (
            h.cooldowns[0] <= 0 &&
            h.mp >= HERO_DEFS[h.heroId].skills[0].manaCost
          ) {
            castHeroSkill(g, h, 0, enemyHero.x, enemyHero.y);
          } else if (
            h.cooldowns[3] <= 0 &&
            enemyHero.hp < enemyHero.maxHp * 0.72 &&
            h.mp >= HERO_DEFS[h.heroId].skills[3].manaCost
          ) {
            castHeroSkill(g, h, 3, enemyHero.x, enemyHero.y);
          }
        }

        // Priority target selection
        const nearHero =
          enemyHero && distXY(h.x, h.y, enemyHero.x, enemyHero.y) < 310
            ? enemyHero
            : null;
        const nearCreep =
          enemyCreep && distXY(h.x, h.y, enemyCreep.x, enemyCreep.y) < 290
            ? enemyCreep
            : null;
        const nearTower =
          enemyTower && distXY(h.x, h.y, enemyTower.x, enemyTower.y) < 310
            ? enemyTower
            : null;

        let targetObj: {
          id: string;
          x: number;
          y: number;
          r: number;
          kind: 'hero' | 'creep' | 'tower' | 'roshan';
          hero?: HeroUnit;
          creep?: CreepUnit;
          tower?: TowerUnit;
        } | null = null;

        if (nearHero) {
          targetObj = {
            id: nearHero.id,
            x: nearHero.x,
            y: nearHero.y,
            r: nearHero.radius,
            kind: 'hero',
            hero: nearHero,
          };
        } else if (nearCreep) {
          targetObj = {
            id: nearCreep.id,
            x: nearCreep.x,
            y: nearCreep.y,
            r: nearCreep.radius,
            kind: 'creep',
            creep: nearCreep,
          };
        } else if (nearTower) {
          targetObj = {
            id: nearTower.id,
            x: nearTower.x,
            y: nearTower.y,
            r: nearTower.radius,
            kind: 'tower',
            tower: nearTower,
          };
        }

        if (targetObj) {
          const d = distXY(h.x, h.y, targetObj.x, targetObj.y);
          if (d <= h.range + targetObj.r) {
            if (h.atkCd <= 0) fireHeroBasicAttack(g, h, targetObj);
          } else {
            h.x += ((targetObj.x - h.x) / d) * effSpeed * dt;
            h.y += ((targetObj.y - h.y) / d) * effSpeed * dt;
            h.facing = Math.atan2(targetObj.y - h.y, targetObj.x - h.x);
          }
        } else {
          const wp = getLaneWaypoint(h.team, h.lane, h.x, h.y);
          const dx = wp.x - h.x;
          const dy = wp.y - h.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          h.x += (dx / d) * effSpeed * dt;
          h.y += (dy / d) * effSpeed * dt;
          h.facing = Math.atan2(dy, dx);
        }
      }
    }

    h.x = Math.max(60, Math.min(WORLD_SIZE - 60, h.x));
    h.y = Math.max(60, Math.min(WORLD_SIZE - 60, h.y));
  }

  // Update Lane & Jungle Creeps
  for (const c of g.creeps) {
    if (c.hp <= 0) continue;
    c.atkCd = Math.max(0, c.atkCd - dt);
    c.stunTimer = Math.max(0, c.stunTimer - dt);
    c.slowTimer = Math.max(0, c.slowTimer - dt);
    c.hitFlash = Math.max(0, c.hitFlash - dt);
    if (c.stunTimer > 0) continue;

    if (c.team === 'neutral') {
      const attacker = g.heroes
        .filter((h) => h.respawnTimer <= 0 && distXY(c.x, c.y, h.x, h.y) < 165)
        .sort(
          (a, b) => distXY(c.x, c.y, a.x, a.y) - distXY(c.x, c.y, b.x, b.y),
        )[0];
      if (attacker && distXY(c.x, c.y, c.homeX, c.homeY) < 210) {
        const d = distXY(c.x, c.y, attacker.x, attacker.y);
        if (d <= c.range + attacker.radius) {
          if (c.atkCd <= 0) {
            c.atkCd = 1.1;
            applyDamageToHero(g, attacker, c.atk, null, false);
          }
        } else {
          c.x += ((attacker.x - c.x) / d) * c.speed * dt;
          c.y += ((attacker.y - c.y) / d) * c.speed * dt;
        }
      } else {
        const hd = distXY(c.x, c.y, c.homeX, c.homeY);
        if (hd > 6) {
          c.x += ((c.homeX - c.x) / hd) * c.speed * dt;
          c.y += ((c.homeY - c.y) / hd) * c.speed * dt;
        }
      }
      continue;
    }

    const enemyTeam: Team = c.team === 'radiant' ? 'dire' : 'radiant';
    const nearCreep = g.creeps
      .filter(
        (o) =>
          o.team === enemyTeam && o.hp > 0 && distXY(c.x, c.y, o.x, o.y) < 230,
      )
      .sort(
        (a, b) => distXY(c.x, c.y, a.x, a.y) - distXY(c.x, c.y, b.x, b.y),
      )[0];
    const nearHero = g.heroes
      .filter(
        (h) =>
          h.team === enemyTeam &&
          h.respawnTimer <= 0 &&
          distXY(c.x, c.y, h.x, h.y) < 210,
      )
      .sort(
        (a, b) => distXY(c.x, c.y, a.x, a.y) - distXY(c.x, c.y, b.x, b.y),
      )[0];
    const nearTower = g.towers
      .filter(
        (t) =>
          t.team === enemyTeam && t.hp > 0 && distXY(c.x, c.y, t.x, t.y) < 230,
      )
      .sort(
        (a, b) => distXY(c.x, c.y, a.x, a.y) - distXY(c.x, c.y, b.x, b.y),
      )[0];

    const tgt = nearCreep
      ? {
          x: nearCreep.x,
          y: nearCreep.y,
          r: nearCreep.radius,
          kind: 'creep' as const,
          creep: nearCreep,
          id: nearCreep.id,
        }
      : nearHero
        ? {
            x: nearHero.x,
            y: nearHero.y,
            r: nearHero.radius,
            kind: 'hero' as const,
            hero: nearHero,
            id: nearHero.id,
          }
        : nearTower
          ? {
              x: nearTower.x,
              y: nearTower.y,
              r: nearTower.radius,
              kind: 'tower' as const,
              tower: nearTower,
              id: nearTower.id,
            }
          : null;

    if (tgt) {
      const d = distXY(c.x, c.y, tgt.x, tgt.y);
      c.facing = Math.atan2(tgt.y - c.y, tgt.x - c.x);
      if (d <= c.range + tgt.r) {
        if (c.atkCd <= 0) {
          c.atkCd = 1.08;
          if (c.ranged) {
            g.projectiles.push({
              id: g.nextId++,
              team: c.team,
              sourceId: c.id,
              sourceIsHero: false,
              targetId: tgt.id,
              pierce: false,
              hitIds: [],
              spell: false,
              x: c.x,
              y: c.y,
              vx: 0,
              vy: 0,
              speed: 440,
              damage: c.atk,
              radius: 4.5,
              color: c.team === 'radiant' ? '#4ade80' : '#fb7185',
              life: 1.2,
            });
          } else if (tgt.kind === 'creep' && tgt.creep) {
            applyDamageToCreep(g, tgt.creep, c.atk, null);
          } else if (tgt.kind === 'hero' && tgt.hero) {
            applyDamageToHero(g, tgt.hero, c.atk, null, false);
          } else if (tgt.kind === 'tower' && tgt.tower) {
            applyDamageToTower(g, tgt.tower, c.atk, null);
          }
        }
      } else {
        const sp = c.speed * (c.slowTimer > 0 ? 0.6 : 1);
        c.x += ((tgt.x - c.x) / d) * sp * dt;
        c.y += ((tgt.y - c.y) / d) * sp * dt;
      }
    } else if (c.lane !== 'jungle') {
      const wp = getLaneWaypoint(c.team, c.lane, c.x, c.y);
      const dx = wp.x - c.x;
      const dy = wp.y - c.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const sp = c.speed * (c.slowTimer > 0 ? 0.6 : 1);
      c.x += (dx / d) * sp * dt;
      c.y += (dy / d) * sp * dt;
      c.facing = Math.atan2(dy, dx);
    }
  }
  g.creeps = g.creeps.filter((c) => c.hp > 0);

  // Update Roshan Iron-Condor
  const ro = g.roshan;
  ro.hitFlash = Math.max(0, ro.hitFlash - dt);
  if (ro.respawnTimer > 0) {
    ro.respawnTimer = Math.max(0, ro.respawnTimer - dt);
    if (ro.respawnTimer === 0) {
      ro.hp = ro.maxHp;
      ro.x = ro.homeX;
      ro.y = ro.homeY;
    }
  } else if (ro.hp > 0) {
    ro.atkCd = Math.max(0, ro.atkCd - dt);
    ro.stunTimer = Math.max(0, ro.stunTimer - dt);
    if (ro.stunTimer <= 0) {
      const intruder = g.heroes
        .filter(
          (h) => h.respawnTimer <= 0 && distXY(ro.x, ro.y, h.x, h.y) < 165,
        )
        .sort(
          (a, b) => distXY(ro.x, ro.y, a.x, a.y) - distXY(ro.x, ro.y, b.x, b.y),
        )[0];
      if (intruder && distXY(ro.x, ro.y, ro.homeX, ro.homeY) < 180) {
        const d = distXY(ro.x, ro.y, intruder.x, intruder.y);
        ro.facing = Math.atan2(intruder.y - ro.y, intruder.x - ro.x);
        if (d <= ro.range + intruder.radius) {
          if (ro.atkCd <= 0) {
            ro.atkCd = 1.25;
            applyDamageToHero(g, intruder, ro.atk, null, false);
          }
        } else {
          ro.x += ((intruder.x - ro.x) / d) * 125 * dt;
          ro.y += ((intruder.y - ro.y) / d) * 125 * dt;
        }
      } else {
        ro.hp = Math.min(ro.maxHp, ro.hp + 25 * dt);
        const hd = distXY(ro.x, ro.y, ro.homeX, ro.homeY);
        if (hd > 5) {
          ro.x += ((ro.homeX - ro.x) / hd) * 120 * dt;
          ro.y += ((ro.homeY - ro.y) / hd) * 120 * dt;
        }
      }
    }
  }

  // Update Towers firing luminous rune bolts
  for (const t of g.towers) {
    if (t.hp <= 0) continue;
    t.hitFlash = Math.max(0, t.hitFlash - dt);
    t.atkCd = Math.max(0, t.atkCd - dt);
    if (t.atkCd > 0) continue;

    const enemyTeam: Team = t.team === 'radiant' ? 'dire' : 'radiant';
    const nearCreep = g.creeps
      .filter(
        (c) =>
          c.team === enemyTeam &&
          c.hp > 0 &&
          distXY(t.x, t.y, c.x, c.y) <= t.range,
      )
      .sort(
        (a, b) => distXY(t.x, t.y, a.x, a.y) - distXY(t.x, t.y, b.x, b.y),
      )[0];
    const nearHero = g.heroes
      .filter(
        (h) =>
          h.team === enemyTeam &&
          h.respawnTimer <= 0 &&
          distXY(t.x, t.y, h.x, h.y) <= t.range,
      )
      .sort(
        (a, b) => distXY(t.x, t.y, a.x, a.y) - distXY(t.x, t.y, b.x, b.y),
      )[0];

    const chosenId = nearCreep?.id ?? nearHero?.id ?? null;
    if (chosenId) {
      t.atkCd = 1.05;
      g.projectiles.push({
        id: g.nextId++,
        team: t.team,
        sourceId: t.id,
        sourceIsHero: false,
        targetId: chosenId,
        pierce: false,
        hitIds: [],
        spell: false,
        x: t.x,
        y: t.y - 18,
        vx: 0,
        vy: 0,
        speed: 540,
        damage: t.atk,
        radius: 7.5,
        color: t.team === 'radiant' ? '#fde047' : '#f43f5e',
        life: 1.5,
      });
    }
  }

  // Update Projectiles
  for (const pr of g.projectiles) {
    pr.life -= dt;
    if (pr.life <= 0) continue;
    const srcHero = pr.sourceIsHero
      ? (g.heroes.find((h) => h.id === pr.sourceId) ?? null)
      : null;

    if (pr.pierce) {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      for (const h of g.heroes) {
        if (
          h.team !== pr.team &&
          h.respawnTimer <= 0 &&
          !pr.hitIds.includes(h.id) &&
          distXY(pr.x, pr.y, h.x, h.y) <= pr.radius + h.radius
        ) {
          pr.hitIds.push(h.id);
          applyDamageToHero(g, h, pr.damage, srcHero, pr.spell);
        }
      }
      for (const c of g.creeps) {
        if (
          c.team !== pr.team &&
          c.hp > 0 &&
          !pr.hitIds.includes(c.id) &&
          distXY(pr.x, pr.y, c.x, c.y) <= pr.radius + c.radius
        ) {
          pr.hitIds.push(c.id);
          applyDamageToCreep(g, c, pr.damage, srcHero);
        }
      }
      if (
        g.roshan.hp > 0 &&
        !pr.hitIds.includes(g.roshan.id) &&
        distXY(pr.x, pr.y, g.roshan.x, g.roshan.y) <=
          pr.radius + g.roshan.radius
      ) {
        pr.hitIds.push(g.roshan.id);
        applyDamageToRoshan(g, pr.damage, srcHero);
      }
    } else if (pr.targetId) {
      const th = g.heroes.find(
        (h) => h.id === pr.targetId && h.respawnTimer <= 0 && h.hp > 0,
      );
      const tc = !th
        ? g.creeps.find((c) => c.id === pr.targetId && c.hp > 0)
        : undefined;
      const tt =
        !th && !tc
          ? g.towers.find((t) => t.id === pr.targetId && t.hp > 0)
          : undefined;
      const tr =
        !th && !tc && !tt && pr.targetId === g.roshan.id && g.roshan.hp > 0
          ? g.roshan
          : undefined;

      const tx = th?.x ?? tc?.x ?? tt?.x ?? tr?.x;
      const ty = th?.y ?? tc?.y ?? tt?.y ?? tr?.y;
      if (tx === undefined || ty === undefined) {
        pr.life = 0;
        continue;
      }
      const d = distXY(pr.x, pr.y, tx, ty);
      if (d <= 16) {
        if (th) applyDamageToHero(g, th, pr.damage, srcHero, pr.spell);
        else if (tc) applyDamageToCreep(g, tc, pr.damage, srcHero);
        else if (tt) applyDamageToTower(g, tt, pr.damage, srcHero);
        else if (tr) applyDamageToRoshan(g, pr.damage, srcHero);
        pr.life = 0;
      } else {
        pr.x += ((tx - pr.x) / d) * pr.speed * dt;
        pr.y += ((ty - pr.y) / d) * pr.speed * dt;
      }
    }
  }
  g.projectiles = g.projectiles.filter((p) => p.life > 0);

  // Decay Fissures, Wards, Effects, & Popups
  g.fissures = g.fissures.filter((f) => {
    f.life -= dt;
    return f.life > 0;
  });
  g.wards = g.wards.filter((w) => {
    w.life -= dt;
    return w.life > 0;
  });
  for (const ef of g.effects) {
    ef.life -= dt;
    if (ef.kind === 'ring' || ef.kind === 'spike') {
      ef.r = ef.maxR * (1 - Math.max(0, ef.life) / ef.maxLife);
    }
  }
  g.effects = g.effects.filter((e) => e.life > 0);
  for (const pop of g.popups) {
    pop.y -= 28 * dt;
    pop.life -= dt;
  }
  g.popups = g.popups.filter((po) => po.life > 0);
}

export function recordMatchResult(
  save: AncientGourdSave,
  g: AncientGourdGame,
): AncientGourdSave {
  if (!g.summary) return save;
  const s = g.summary;
  const won = s.winner === 'radiant';
  const prevHeroWins = save.heroWins[s.playerHero] ?? 0;
  return {
    ...save,
    matchesPlayed: save.matchesPlayed + 1,
    wins: save.wins + (won ? 1 : 0),
    totalKills: save.totalKills + s.kills,
    totalLastHits: save.totalLastHits + s.lastHits,
    totalDenies: save.totalDenies + s.denies,
    bestGpm: Math.max(save.bestGpm, s.gpm),
    preferredHero: s.playerHero,
    difficulty: g.difficulty,
    heroWins: {
      ...save.heroWins,
      [s.playerHero]: prevHeroWins + (won ? 1 : 0),
    },
  };
}
