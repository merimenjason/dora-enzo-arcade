// Iron Whisker Express — pure deterministic game engine (no DOM).
// Snowpiercer x FTL x Balatro train-car synergies starring Dora (white chinchilla) and Enzo (grey chinchilla).
// State machine: TITLE -> RIDING -> DEPOT -> BOSS -> VICTORY / GAME_OVER.

export type GameState =
  | 'TITLE'
  | 'RIDING'
  | 'DEPOT'
  | 'BOSS'
  | 'VICTORY'
  | 'GAME_OVER';

export type CarKind =
  | 'locomotive'
  | 'mortar'
  | 'kettle'
  | 'caboose'
  | 'roaster'
  | 'magnet'
  | 'grinder'
  | 'tesla'
  | 'dustbath'
  | 'springboard';

export type SynergyId =
  | 'chili-mortar'
  | 'superheated'
  | 'auto-salvage'
  | 'lightning-spine'
  | 'orbital-yeet'
  | 'self-quench';

export type HeroId = 'dora' | 'enzo';

export type EnemyKind = 'fox-skiff' | 'owl-diver' | 'badger-rammer' | 'boarder';

export interface CarDef {
  kind: CarKind;
  name: string;
  shortName: string;
  icon: string;
  maxHp: number;
  cost: number;
  rarity: 'core' | 'common' | 'uncommon' | 'rare';
  accent: string;
  description: string;
  synergyHint: string;
}

export interface TrainCar {
  id: number;
  kind: CarKind;
  hp: number;
  maxHp: number;
  fire: number; // 0..100; > 0 means burning and draining HP
  heat: number; // 0..100; builds from Tea-Kettle overclock
  cd: number; // weapon / utility cooldown
  flash: number; // hit/action visual flash 0..1
  /** Computed each tick from resolveSynergies() */
  synergies: SynergyId[];
}

export interface SynergyLink {
  id: SynergyId;
  name: string;
  shortLabel: string;
  color: string;
  indexA: number;
  indexB: number;
  description: string;
}

export interface CrewHero {
  id: HeroId;
  /** Index along train spine (0 = front locomotive, cars.length-1 = caboose), continuous float */
  pos: number;
  /** Whether standing on the car roof (true) or inside the cutaway interior (false) */
  onRoof: boolean;
  /** Facing direction (-1 left/rear, 1 right/front) */
  facing: -1 | 1;
  /** Current animation action */
  action: 'idle' | 'run' | 'shovel' | 'gunner' | 'repair' | 'quench' | 'brawl';
  actionTimer: number;
  /** Target car index assigned by player ping or partner AI */
  aiTargetCar: number | null;
  aiTargetRoof: boolean;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  /** World coords relative to train center (x in [-480, 560], y in [-220, 140]; train deck y = 0) */
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  burn: number; // burn timer from Flaming Chili Mortars
  stun: number;
  attackCd: number;
  /** For boarders: which car index they are currently vandalizing */
  boardCar: number | null;
  hitFlash: number;
  alive: boolean;
}

export interface Projectile {
  id: number;
  mine: boolean;
  kind: 'seed' | 'chili' | 'harpoon' | 'lightning' | 'enemy-bolt' | 'firebomb';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  burn: boolean;
  ttl: number;
  /** Optional target coord for instant lightning arcs */
  tx?: number;
  ty?: number;
}

export interface UncoupledCar {
  id: number;
  kind: CarKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  flaming: boolean;
  ttl: number;
}

export interface TrackFork {
  active: boolean;
  distanceLeft: number; // meters until fork arrives
  choice: 'left' | 'right';
  leftLabel: string;
  leftDesc: string;
  rightLabel: string;
  rightDesc: string;
  resolved: boolean;
}

export interface BossVent {
  id: number;
  label: string;
  ox: number;
  oy: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
}

export interface CougarBoss {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  attack: 'idle' | 'claw-smash' | 'cinder-barrage' | 'furnace-surge';
  attackTimer: number;
  telegraphTimer: number;
  targetCarIndex: number;
  clawReach: number; // 0..1 visual arm extension
  hitFlash: number;
  vents: BossVent[];
  defeated: boolean;
}

export interface DepotDraftCard {
  id: number;
  kind: CarKind;
  cost: number;
  bought: boolean;
}

export interface InputState {
  /** Player 1 horizontal movement (-1 toward caboose, +1 toward locomotive) */
  moveX: number;
  /** Player 1 climb roof (+1) / drop interior (-1) */
  moveY: number;
  /** Player 1 primary action (operate car / shovel / fire / quench / repair / swat) */
  act: boolean;
  /** Optional aim target in train-relative world coordinates */
  aimX: number;
  aimY: boolean; // whether manual pointer aim is active
  aimWorldY: number;
  /** Edge triggers */
  swapHero: boolean;
  pingPartner: boolean;
  uncouple: boolean;
  forkLeft: boolean;
  forkRight: boolean;
  /** Drop-in Player 2 controls (drives Enzo directly once pressed!) */
  p2MoveX: number;
  p2MoveY: number;
  p2Act: boolean;
}

export type GameEvent =
  | { k: 'shovel'; steam: number }
  | { k: 'shoot'; kind: Projectile['kind']; x: number; y: number }
  | { k: 'enemy-hit'; x: number; y: number; crit: boolean; burn: boolean }
  | { k: 'enemy-ko'; x: number; y: number; kind: EnemyKind; scrap: number }
  | { k: 'yeet'; x: number; y: number }
  | { k: 'fire-start'; carIndex: number }
  | { k: 'fire-out'; carIndex: number }
  | { k: 'car-hit'; carIndex: number; damage: number }
  | { k: 'car-destroy'; carIndex: number; kind: CarKind }
  | { k: 'uncouple'; kind: CarKind; x: number }
  | { k: 'fork-pick'; choice: 'left' | 'right'; label: string }
  | { k: 'depot-arrive'; act: number }
  | { k: 'car-buy'; kind: CarKind }
  | { k: 'synergy-new'; id: SynergyId; name: string }
  | { k: 'boss-start' }
  | { k: 'boss-vent'; label: string; x: number; y: number }
  | { k: 'boss-phase2' }
  | { k: 'boss-telegraph'; attack: CougarBoss['attack']; carIndex: number }
  | { k: 'victory' }
  | { k: 'gameover' };

export interface RunStats {
  scrapEarned: number;
  raidersDefeated: number;
  firesExtinguished: number;
  carsUncoupled: number;
  synergiesTriggered: SynergyId[];
  timeSeconds: number;
  score: number;
}

export interface SaveData {
  version: number;
  victories: number;
  bestScore: number;
  bestTimeSeconds: number | null;
  discoveredSynergies: SynergyId[];
}

export interface Game {
  seed: number;
  rngState: number;
  state: GameState;
  paused: boolean;
  act: 1 | 2 | 3;
  biomeName: string;
  /** Distance progress along current act (meters) */
  distance: number;
  targetDistance: number;
  /** Locomotive steam pressure (0..100) — drives train speed & weapon rate */
  steam: number;
  /** Current train speed in Sm/h (Steam-miles per hour, 35..140) */
  speed: number;
  /** Spendable Hay-Scrap currency */
  scrap: number;
  /** Ordered front-to-back train cars (cars[0] is always the Locomotive!) */
  cars: TrainCar[];
  /** Active glowing adjacency synergies */
  synergies: SynergyLink[];
  /** Uncoupled rear cars flying backward as flaming rams */
  uncoupled: UncoupledCar[];
  /** Crew */
  dora: CrewHero;
  enzo: CrewHero;
  activeHero: HeroId;
  coopActive: boolean;
  /** Combat entities */
  enemies: Enemy[];
  projectiles: Projectile[];
  boss: CougarBoss | null;
  /** Track Fork ahead */
  fork: TrackFork | null;
  forkDoneThisAct: boolean;
  /** Between-act Depot draft cards & repair cost */
  draftCards: DepotDraftCard[];
  /** Timers & juice */
  time: number;
  stateTime: number;
  spawnTimer: number;
  shake: number;
  hitStop: number;
  banner: string;
  bannerTimer: number;
  stats: RunStats;
  events: GameEvent[];
  nextId: number;
}

export const DT = 1 / 60;
export const SAVE_KEY = 'iron-whisker-v1';
export const SAVE_VERSION = 1;
export const CAR_SPACING = 118; // px-equivalent world units between car centers
export const MAX_CARS = 6;
export const DEPOT_REPAIR_COST = 35;

export const NO_INPUT: InputState = {
  moveX: 0,
  moveY: 0,
  act: false,
  aimX: 0,
  aimY: false,
  aimWorldY: -80,
  swapHero: false,
  pingPartner: false,
  uncouple: false,
  forkLeft: false,
  forkRight: false,
  p2MoveX: 0,
  p2MoveY: 0,
  p2Act: false,
};

export const CAR_DEFS: Record<CarKind, CarDef> = {
  locomotive: {
    kind: 'locomotive',
    name: 'Brass Steam Locomotive',
    shortName: 'Engine',
    icon: '🚂',
    maxHp: 180,
    cost: 0,
    rarity: 'core',
    accent: '#f0b849',
    description:
      'Heart of the Iron Whisker Express. Shovel coal to raise Steam Pressure for faster speed and boosted turrets.',
    synergyHint: 'Place beside Dust-Bath Bay for Self-Quenching Nitro Boiler!',
  },
  mortar: {
    kind: 'mortar',
    name: 'Seed-Mortar Turret',
    shortName: 'Mortar',
    icon: '💣',
    maxHp: 110,
    cost: 65,
    rarity: 'common',
    accent: '#f6c453',
    description:
      'Launches heavy golden seed shells at skiffs, owls, and boss vents. Fires 2× faster when manned!',
    synergyHint: 'Beside Spice Roaster → Flaming Chili Mortar!',
  },
  kettle: {
    kind: 'kettle',
    name: 'Tea-Kettle Overclock',
    shortName: 'Kettle',
    icon: '🫖',
    maxHp: 100,
    cost: 70,
    rarity: 'uncommon',
    accent: '#ff9a4a',
    description:
      'Pipes superheated steam into both neighboring cars for 2× weapon speed — watch for overheating!',
    synergyHint: 'Superheats any adjacent Mortar, Tesla, or Magnet car!',
  },
  caboose: {
    kind: 'caboose',
    name: 'Hay-Bale Caboose',
    shortName: 'Caboose',
    icon: '🌾',
    maxHp: 135,
    cost: 50,
    rarity: 'common',
    accent: '#d8ae4e',
    description:
      'Sturdy rear car packed with hay bales. Deals massive blast damage if Uncoupled [X] into pursuers!',
    synergyHint: 'Beside Spring-Board Deck → Orbital Yeet bonus!',
  },
  roaster: {
    kind: 'roaster',
    name: 'Spice Roaster Car',
    shortName: 'Roaster',
    icon: '🌶️',
    maxHp: 105,
    cost: 75,
    rarity: 'uncommon',
    accent: '#ff5247',
    description:
      'Roasts scorching mountain chilies that ignite neighboring weapons into burning Chili Shots.',
    synergyHint: 'Beside Seed-Mortar → Flaming Chili Mortar (+Burn DoT)!',
  },
  magnet: {
    kind: 'magnet',
    name: 'Magnet Crane Car',
    shortName: 'Magnet',
    icon: '🧲',
    maxHp: 110,
    cost: 75,
    rarity: 'uncommon',
    accent: '#5bc0ff',
    description:
      'Swinging electromagnet grabs bonus scrap and yanks enemy rocket-skiffs off target.',
    synergyHint: 'Beside Scrap Grinder → Auto-Salvage fuel & scrap!',
  },
  grinder: {
    kind: 'grinder',
    name: 'Scrap Grinder Car',
    shortName: 'Grinder',
    icon: '⚙️',
    maxHp: 115,
    cost: 70,
    rarity: 'common',
    accent: '#9fb4c7',
    description:
      'Shreds defeated enemy scrap into extra Hay-Scrap and feeds warm steam straight to the boiler.',
    synergyHint: 'Beside Magnet Crane → Auto-Salvage skiffs into steam!',
  },
  tesla: {
    kind: 'tesla',
    name: 'Tesla Whisker Coil',
    shortName: 'Tesla',
    icon: '⚡',
    maxHp: 100,
    cost: 90,
    rarity: 'rare',
    accent: '#5ef2ff',
    description:
      'Zaps diving owls and roof boarders automatically with high-voltage cyan lightning.',
    synergyHint:
      'Beside Kettle, Magnet, Grinder, or Tesla → Chain Lightning Spine!',
  },
  dustbath: {
    kind: 'dustbath',
    name: 'Dust-Bath Repair Bay',
    shortName: 'Dust Bath',
    icon: '🛁',
    maxHp: 115,
    cost: 80,
    rarity: 'uncommon',
    accent: '#7ef5a6',
    description:
      'Automatically cools heat, extinguishes fires, and patches up both adjacent train cars!',
    synergyHint: 'Beside Locomotive → Self-Quenching Nitro Boiler!',
  },
  springboard: {
    kind: 'springboard',
    name: 'Spring-Board Deck',
    shortName: 'Springs',
    icon: '🌀',
    maxHp: 120,
    cost: 65,
    rarity: 'common',
    accent: '#e08b4a',
    description:
      'Giant brass coil deck that catapults boarding foxes straight into orbit on contact!',
    synergyHint: 'Beside Caboose or Mortar → Orbital Yeet explosion!',
  },
};

const DRAFT_POOL: readonly CarKind[] = [
  'mortar',
  'kettle',
  'roaster',
  'magnet',
  'grinder',
  'tesla',
  'dustbath',
  'springboard',
  'caboose',
];

const BIOMES: Record<1 | 2 | 3, { name: string; distance: number }> = {
  1: { name: 'Act I · Moonlit Viaducts', distance: 1100 },
  2: { name: 'Act II · Redrock Storm Canyon', distance: 1400 },
  3: { name: 'Act III · Thunderstorm Bridge', distance: 0 },
};

// Mulberry32 deterministic PRNG
function nextRng(g: Game): number {
  g.rngState = (g.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(g.rngState ^ (g.rngState >>> 15), 1 | g.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function rngRange(g: Game, lo: number, hi: number): number {
  return lo + nextRng(g) * (hi - lo);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** World X coordinate of car `index` along the train spine (cars[0] locomotive is rightmost/front!). */
export function carWorldX(carIndex: number, totalCars: number): number {
  const frontX = (totalCars - 1) * CAR_SPACING * 0.5;
  return frontX - carIndex * CAR_SPACING;
}

export function freshSave(): SaveData {
  return {
    version: SAVE_VERSION,
    victories: 0,
    bestScore: 0,
    bestTimeSeconds: null,
    discoveredSynergies: [],
  };
}

export function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<SaveData>;
    if (!d || d.version !== SAVE_VERSION) return null;
    const validSyn = new Set<SynergyId>([
      'chili-mortar',
      'superheated',
      'auto-salvage',
      'lightning-spine',
      'orbital-yeet',
      'self-quench',
    ]);
    const discovered: SynergyId[] = Array.isArray(d.discoveredSynergies)
      ? d.discoveredSynergies.filter((s): s is SynergyId => validSyn.has(s))
      : [];
    return {
      version: SAVE_VERSION,
      victories:
        typeof d.victories === 'number' && Number.isFinite(d.victories)
          ? Math.max(0, Math.round(d.victories))
          : 0,
      bestScore:
        typeof d.bestScore === 'number' && Number.isFinite(d.bestScore)
          ? Math.max(0, Math.round(d.bestScore))
          : 0,
      bestTimeSeconds:
        typeof d.bestTimeSeconds === 'number' &&
        Number.isFinite(d.bestTimeSeconds) &&
        d.bestTimeSeconds > 0
          ? d.bestTimeSeconds
          : null,
      discoveredSynergies: discovered,
    };
  } catch {
    return null;
  }
}

export function recordRunSave(save: SaveData, g: Game, won: boolean): SaveData {
  const syn = new Set<SynergyId>([
    ...save.discoveredSynergies,
    ...g.stats.synergiesTriggered,
  ]);
  const bestTime = won
    ? save.bestTimeSeconds === null
      ? g.stats.timeSeconds
      : Math.min(save.bestTimeSeconds, g.stats.timeSeconds)
    : save.bestTimeSeconds;
  return {
    version: SAVE_VERSION,
    victories: save.victories + (won ? 1 : 0),
    bestScore: Math.max(save.bestScore, g.stats.score),
    bestTimeSeconds: bestTime !== null ? Number(bestTime.toFixed(1)) : null,
    discoveredSynergies: [...syn],
  };
}

/** Pure Balatro-style train-car adjacency synergy resolver! */
export function resolveSynergies(cars: TrainCar[]): SynergyLink[] {
  const links: SynergyLink[] = [];
  for (const c of cars) c.synergies = [];

  const add = (
    id: SynergyId,
    name: string,
    shortLabel: string,
    color: string,
    a: number,
    b: number,
    description: string,
  ) => {
    links.push({
      id,
      name,
      shortLabel,
      color,
      indexA: a,
      indexB: b,
      description,
    });
    if (!cars[a].synergies.includes(id)) cars[a].synergies.push(id);
    if (!cars[b].synergies.includes(id)) cars[b].synergies.push(id);
  };

  for (let i = 0; i < cars.length - 1; i++) {
    const a = cars[i].kind;
    const b = cars[i + 1].kind;
    const pair = (k1: CarKind, k2: CarKind) =>
      (a === k1 && b === k2) || (a === k2 && b === k1);

    if (pair('roaster', 'mortar')) {
      add(
        'chili-mortar',
        'Flaming Chili Mortar',
        'CHILI MORTAR',
        '#ff6a3d',
        i,
        i + 1,
        'Mortar shells burst into scorching chili fire that burns armored foes.',
      );
    }
    if (
      (a === 'kettle' && (b === 'mortar' || b === 'tesla' || b === 'magnet')) ||
      (b === 'kettle' && (a === 'mortar' || a === 'tesla' || a === 'magnet'))
    ) {
      add(
        'superheated',
        '2× Superheated Output',
        '2× OVERCLOCK',
        '#ffd24c',
        i,
        i + 1,
        'Doubles adjacent weapon fire rate while building steam heat.',
      );
    }
    if (pair('magnet', 'grinder')) {
      add(
        'auto-salvage',
        'Auto-Salvage Crane',
        'AUTO-SALVAGE',
        '#5ce1ff',
        i,
        i + 1,
        'Yanks fox skiffs straight into the grinder for bonus scrap & steam!',
      );
    }
    if (
      (a === 'tesla' &&
        (b === 'tesla' ||
          b === 'magnet' ||
          b === 'grinder' ||
          b === 'kettle')) ||
      (b === 'tesla' &&
        (a === 'tesla' || a === 'magnet' || a === 'grinder' || a === 'kettle'))
    ) {
      add(
        'lightning-spine',
        'Chain Lightning Spine',
        'CHAIN ZAP',
        '#5ef2ff',
        i,
        i + 1,
        'Tesla arcs leap to 2 extra enemies along connected metal roofs!',
      );
    }
    if (pair('springboard', 'caboose') || pair('springboard', 'mortar')) {
      add(
        'orbital-yeet',
        'Orbital Yeet Deck',
        'ORBITAL YEET',
        '#ffb054',
        i,
        i + 1,
        'Launches boarders sky-high for +25 bonus scrap & blast stun!',
      );
    }
    if (pair('dustbath', 'locomotive')) {
      add(
        'self-quench',
        'Self-Quenching Boiler',
        'NITRO SAFE',
        '#7ef5a6',
        i,
        i + 1,
        'Cools the Locomotive automatically so you can redline Nitro safely!',
      );
    }
  }

  return links;
}

function makeCar(g: Game, kind: CarKind): TrainCar {
  const def = CAR_DEFS[kind];
  return {
    id: g.nextId++,
    kind,
    hp: def.maxHp,
    maxHp: def.maxHp,
    fire: 0,
    heat: 0,
    cd: 0.3,
    flash: 0,
    synergies: [],
  };
}

function syncSynergies(g: Game): void {
  const prev = new Set(g.stats.synergiesTriggered);
  g.synergies = resolveSynergies(g.cars);
  for (const s of g.synergies) {
    if (!prev.has(s.id)) {
      prev.add(s.id);
      g.stats.synergiesTriggered.push(s.id);
      g.events.push({ k: 'synergy-new', id: s.id, name: s.name });
    }
  }
}

export function newGame(seed = 2026): Game {
  const g: Game = {
    seed,
    rngState: seed | 0,
    state: 'TITLE',
    paused: false,
    act: 1,
    biomeName: BIOMES[1].name,
    distance: 0,
    targetDistance: BIOMES[1].distance,
    steam: 68,
    speed: 78,
    scrap: 55,
    cars: [],
    synergies: [],
    uncoupled: [],
    dora: {
      id: 'dora',
      pos: 1,
      onRoof: true,
      facing: 1,
      action: 'idle',
      actionTimer: 0,
      aiTargetCar: null,
      aiTargetRoof: true,
    },
    enzo: {
      id: 'enzo',
      pos: 0,
      onRoof: false,
      facing: 1,
      action: 'shovel',
      actionTimer: 0,
      aiTargetCar: null,
      aiTargetRoof: false,
    },
    activeHero: 'dora',
    coopActive: false,
    enemies: [],
    projectiles: [],
    boss: null,
    fork: null,
    forkDoneThisAct: false,
    draftCards: [],
    time: 0,
    stateTime: 0,
    spawnTimer: 1.4,
    shake: 0,
    hitStop: 0,
    banner: '',
    bannerTimer: 0,
    stats: {
      scrapEarned: 55,
      raidersDefeated: 0,
      firesExtinguished: 0,
      carsUncoupled: 0,
      synergiesTriggered: [],
      timeSeconds: 0,
      score: 0,
    },
    events: [],
    nextId: 1,
  };

  // Starting 4-car iconic lineup matching Mockup 1!
  g.cars = [
    makeCar(g, 'locomotive'),
    makeCar(g, 'mortar'),
    makeCar(g, 'kettle'),
    makeCar(g, 'caboose'),
  ];
  syncSynergies(g);
  return g;
}

function setBanner(g: Game, text: string, duration = 3.2): void {
  g.banner = text;
  g.bannerTimer = duration;
}

export function startRun(g: Game): void {
  g.state = 'RIDING';
  g.act = 1;
  g.biomeName = BIOMES[1].name;
  g.distance = 0;
  g.targetDistance = BIOMES[1].distance;
  g.steam = 72;
  g.speed = 82;
  g.stateTime = 0;
  g.spawnTimer = 1.1;
  g.enemies = [];
  g.projectiles = [];
  g.uncoupled = [];
  g.boss = null;
  g.fork = null;
  g.forkDoneThisAct = false;
  g.events = [];
  syncSynergies(g);
  setBanner(g, 'ALL ABOARD! Act I: Moonlit Viaducts — Keep the steam up!', 3.6);
}

/** Swap two non-locomotive train cars (index >= 1) in the Depot Workshop. */
export function reorderCar(g: Game, indexA: number, indexB: number): boolean {
  if (g.state !== 'DEPOT') return false;
  if (
    indexA < 1 ||
    indexB < 1 ||
    indexA >= g.cars.length ||
    indexB >= g.cars.length ||
    indexA === indexB
  ) {
    return false;
  }
  const tmp = g.cars[indexA];
  g.cars[indexA] = g.cars[indexB];
  g.cars[indexB] = tmp;
  syncSynergies(g);
  return true;
}

export function buyDraftCar(g: Game, cardId: number): boolean {
  if (g.state !== 'DEPOT') return false;
  const card = g.draftCards.find((c) => c.id === cardId && !c.bought);
  if (!card) return false;
  if (g.scrap < card.cost || g.cars.length >= MAX_CARS) return false;
  g.scrap -= card.cost;
  card.bought = true;
  // Insert right behind the locomotive or before caboose so synergies trigger immediately!
  const car = makeCar(g, card.kind);
  const insertAt =
    g.cars.length > 1 && g.cars[g.cars.length - 1].kind === 'caboose'
      ? g.cars.length - 1
      : g.cars.length;
  g.cars.splice(insertAt, 0, car);
  syncSynergies(g);
  g.events.push({ k: 'car-buy', kind: card.kind });
  setBanner(
    g,
    `Coupled ${CAR_DEFS[card.kind].name}! Drag cars to link synergies!`,
    3.0,
  );
  return true;
}

export function repairAllCarsAtDepot(g: Game): boolean {
  if (g.state !== 'DEPOT') return false;
  const needsRepair = g.cars.some((c) => c.hp < c.maxHp || c.fire > 0);
  if (!needsRepair || g.scrap < DEPOT_REPAIR_COST) return false;
  g.scrap -= DEPOT_REPAIR_COST;
  for (const c of g.cars) {
    c.hp = c.maxHp;
    c.fire = 0;
    c.heat = 0;
  }
  setBanner(g, 'Full train overhauled and fires quenched!', 2.6);
  return true;
}

export function departDepot(g: Game): void {
  if (g.state !== 'DEPOT') return;
  g.enemies = [];
  g.projectiles = [];
  g.uncoupled = [];
  g.fork = null;
  g.forkDoneThisAct = false;
  g.stateTime = 0;
  g.steam = Math.max(g.steam, 75);
  // Clamp hero positions to current train length
  g.dora.pos = clamp(g.dora.pos, 0, g.cars.length - 1);
  g.enzo.pos = clamp(g.enzo.pos, 0, g.cars.length - 1);

  if (g.act === 1) {
    g.act = 2;
    g.biomeName = BIOMES[2].name;
    g.distance = 0;
    g.targetDistance = BIOMES[2].distance;
    g.state = 'RIDING';
    g.spawnTimer = 1.2;
    setBanner(
      g,
      'Act II: Redrock Storm Canyon — Watch for Badger Rammers!',
      3.6,
    );
  } else {
    g.act = 3;
    g.biomeName = BIOMES[3].name;
    g.state = 'BOSS';
    startBossFight(g);
  }
}

function enterDepot(g: Game): void {
  g.state = 'DEPOT';
  g.stateTime = 0;
  g.enemies = [];
  g.projectiles = [];
  g.uncoupled = [];
  g.fork = null;
  g.scrap += 65;
  g.stats.scrapEarned += 65;
  g.stats.score += 400;
  // Cool cars slightly on arrival
  for (const c of g.cars) {
    c.fire = 0;
    c.heat = 0;
    c.hp = Math.min(c.maxHp, c.hp + 20);
  }

  // Generate 3 distinct illustrated draft cards biased toward strong synergies!
  const picks: CarKind[] = [];
  const pool = [...DRAFT_POOL];
  while (picks.length < 3 && pool.length > 0) {
    const idx = Math.floor(nextRng(g) * pool.length);
    const k = pool.splice(idx, 1)[0];
    picks.push(k);
  }
  g.draftCards = picks.map((kind) => ({
    id: g.nextId++,
    kind,
    cost: CAR_DEFS[kind].cost,
    bought: false,
  }));
  g.events.push({ k: 'depot-arrive', act: g.act });
  setBanner(
    g,
    'CANYON RAILYARD DEPOT — Draft a car & reorder for golden synergies!',
    4.0,
  );
}

function startBossFight(g: Game): void {
  g.boss = {
    x: 345,
    y: -14,
    hp: 460,
    maxHp: 460,
    phase: 1,
    attack: 'idle',
    attackTimer: 2.0,
    telegraphTimer: 0,
    targetCarIndex: 0,
    clawReach: 0,
    hitFlash: 0,
    defeated: false,
    vents: [
      {
        id: g.nextId++,
        label: 'Front Boiler Vent',
        ox: -55,
        oy: -48,
        hp: 95,
        maxHp: 95,
        destroyed: false,
        hitFlash: 0,
      },
      {
        id: g.nextId++,
        label: 'Mid Furnace Vent',
        ox: 12,
        oy: -54,
        hp: 95,
        maxHp: 95,
        destroyed: false,
        hitFlash: 0,
      },
      {
        id: g.nextId++,
        label: 'Rear Exhaust Vent',
        ox: 74,
        oy: -42,
        hp: 95,
        maxHp: 95,
        destroyed: false,
        hitFlash: 0,
      },
    ],
  };
  g.events.push({ k: 'boss-start' });
  setBanner(
    g,
    'BOSS: THE IRON COUGAR DREADNOUGHT! Blast its glowing boiler vents!',
    4.5,
  );
}

export function uncoupleRearCar(g: Game): boolean {
  if (g.state !== 'RIDING' && g.state !== 'BOSS') return false;
  if (g.cars.length <= 2) return false; // Always keep Locomotive + at least 1 car
  const idx = g.cars.length - 1;
  const dropped = g.cars.pop()!;
  const worldX = carWorldX(idx, g.cars.length + 1);
  const flaming =
    dropped.fire > 0 ||
    dropped.kind === 'caboose' ||
    dropped.kind === 'roaster';

  g.uncoupled.push({
    id: g.nextId++,
    kind: dropped.kind,
    x: worldX,
    y: 0,
    vx: -260,
    vy: -40,
    rot: 0,
    flaming,
    ttl: 2.2,
  });

  // Evacuate heroes and boarders from dropped car safely forward!
  g.dora.pos = Math.min(g.dora.pos, g.cars.length - 1);
  g.enzo.pos = Math.min(g.enzo.pos, g.cars.length - 1);
  for (const e of g.enemies) {
    if (e.boardCar === idx) {
      e.alive = false;
      g.stats.raidersDefeated += 1;
      g.stats.score += 120;
    }
  }

  g.stats.carsUncoupled += 1;
  g.shake = Math.min(1, g.shake + 0.55);
  g.steam = Math.min(100, g.steam + 18); // Lighter train surges forward!
  syncSynergies(g);
  g.events.push({ k: 'uncouple', kind: dropped.kind, x: worldX });
  setBanner(
    g,
    `UNCOUPLED ${CAR_DEFS[dropped.kind].shortName.toUpperCase()}! Flaming ram away!`,
    2.6,
  );

  // In Boss Fight, uncoupling a car hurls flaming debris right into the Dreadnought's claw!
  if (g.state === 'BOSS' && g.boss && !g.boss.defeated) {
    damageBoss(g, 55, g.boss.x - 40, g.boss.y - 20, true);
    g.boss.telegraphTimer = 0;
    g.boss.attack = 'idle';
    g.boss.attackTimer = 2.4;
  }

  return true;
}

function nearestEnemy(
  g: Game,
  fromX: number,
  fromY: number,
  maxDist: number,
  filter?: (e: Enemy) => boolean,
): Enemy | null {
  let best: Enemy | null = null;
  let bestD = maxDist;
  for (const e of g.enemies) {
    if (!e.alive) continue;
    if (filter && !filter(e)) continue;
    const d = Math.hypot(e.x - fromX, e.y - fromY);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function fireMortar(
  g: Game,
  carIdx: number,
  manned: boolean,
  manualAimX: number | null,
  manualAimY: number | null,
): void {
  const car = g.cars[carIdx];
  const cx = carWorldX(carIdx, g.cars.length);
  const cy = -44;
  const chili = car.synergies.includes('chili-mortar');
  const dmgBase = (manned ? 30 : 22) * (0.8 + (g.steam / 100) * 0.45);
  const dmg = Math.round(chili ? dmgBase * 1.3 : dmgBase);

  let tx = cx + 220;
  let ty = -90;

  if (manualAimX !== null && manualAimY !== null && manned) {
    tx = manualAimX;
    ty = manualAimY;
  } else if (g.state === 'BOSS' && g.boss && !g.boss.defeated) {
    const vent = g.boss.vents.find((v) => !v.destroyed);
    tx = g.boss.x + (vent ? vent.ox : -30);
    ty = g.boss.y + (vent ? vent.oy : -30);
  } else {
    const target = nearestEnemy(g, cx, cy, 580);
    if (target) {
      tx = target.x + target.vx * 0.25;
      ty = target.y + target.vy * 0.2;
    } else if (!manned) {
      return; // Auto-turret waits until an enemy is in range
    }
  }

  const dx = tx - cx;
  const dy = ty - cy;
  const len = Math.hypot(dx, dy) || 1;
  const spd = 460;

  g.projectiles.push({
    id: g.nextId++,
    mine: true,
    kind: chili ? 'chili' : 'seed',
    x: cx,
    y: cy,
    vx: (dx / len) * spd,
    vy: (dy / len) * spd - 45,
    damage: dmg,
    burn: chili,
    ttl: 1.8,
  });
  car.flash = 0.7;
  g.events.push({ k: 'shoot', kind: chili ? 'chili' : 'seed', x: cx, y: cy });
}

function operateHero(
  g: Game,
  hero: CrewHero,
  moveX: number,
  moveY: number,
  act: boolean,
  inp: InputState,
  dt: number,
): void {
  const speed = hero.id === 'dora' ? 2.85 : 2.15;
  if (Math.abs(moveX) > 0.05) {
    // Moving right on screen (+moveX) means moving toward car 0 (lower index)!
    hero.pos = clamp(hero.pos - moveX * speed * dt, 0, g.cars.length - 1);
    hero.facing = moveX > 0 ? 1 : -1;
    hero.action = 'run';
  } else if (hero.actionTimer <= 0) {
    hero.action = 'idle';
  }

  if (moveY > 0.3) hero.onRoof = true;
  else if (moveY < -0.3) hero.onRoof = false;

  if (hero.actionTimer > 0)
    hero.actionTimer = Math.max(0, hero.actionTimer - dt);

  const carIdx = clamp(Math.round(hero.pos), 0, g.cars.length - 1);
  const car = g.cars[carIdx];
  if (!car) return;

  if (!act) return;

  // Priority 1: Swat boarding raiders on this car!
  const boarder = g.enemies.find((e) => e.alive && e.boardCar === carIdx);
  if (boarder) {
    const knockDmg = hero.id === 'enzo' ? 42 : 28;
    boarder.hp -= knockDmg * dt * 4;
    boarder.hitFlash = 1;
    hero.action = 'brawl';
    hero.actionTimer = 0.25;
    if (boarder.hp <= 0) {
      killEnemy(g, boarder);
    }
    return;
  }

  // Priority 2: Extinguish fire on this car! (Enzo's dust-flop is super fast!)
  if (car.fire > 0) {
    const quenchRate = hero.id === 'enzo' ? 95 : 55;
    car.fire = Math.max(0, car.fire - quenchRate * dt);
    hero.action = 'quench';
    hero.actionTimer = 0.2;
    if (car.fire === 0) {
      g.stats.firesExtinguished += 1;
      g.stats.score += 60;
      g.events.push({ k: 'fire-out', carIndex: carIdx });
    }
    return;
  }

  // Priority 3: Car-specific hero station!
  if (car.kind === 'locomotive') {
    const shovelRate = hero.id === 'enzo' ? 30 : 20;
    g.steam = Math.min(100, g.steam + shovelRate * dt);
    car.flash = Math.max(car.flash, 0.35);
    hero.action = 'shovel';
    hero.actionTimer = 0.22;
    if (Math.floor(g.time * 4) !== Math.floor((g.time - dt) * 4)) {
      g.events.push({ k: 'shovel', steam: g.steam });
    }
  } else if (car.kind === 'mortar') {
    hero.action = 'gunner';
    hero.actionTimer = 0.2;
    if (car.cd <= 0) {
      const over = car.synergies.includes('superheated') ? 0.55 : 1.0;
      const doraBonus = hero.id === 'dora' ? 0.78 : 1.0;
      car.cd = 0.42 * over * doraBonus;
      fireMortar(
        g,
        carIdx,
        true,
        inp.aimY ? inp.aimX : null,
        inp.aimY ? inp.aimWorldY : null,
      );
    }
  } else if (car.hp < car.maxHp) {
    const repRate = hero.id === 'enzo' ? 28 : 18;
    car.hp = Math.min(car.maxHp, car.hp + repRate * dt);
    hero.action = 'repair';
    hero.actionTimer = 0.22;
  } else if (car.heat > 25) {
    car.heat = Math.max(0, car.heat - 50 * dt);
    hero.action = 'quench';
    hero.actionTimer = 0.2;
  }
}

function stepPartnerAI(g: Game, partner: CrewHero, dt: number): void {
  // Choose smart target if not explicitly pinged or if pinged car is already safe
  let targetIdx = partner.aiTargetCar;
  if (targetIdx !== null && targetIdx >= g.cars.length) targetIdx = null;

  if (targetIdx === null) {
    // 1. Any burning car
    const burningIdx = g.cars.findIndex((c) => c.fire > 0);
    // 2. Any car with a boarder
    const boardIdx =
      g.enemies.find((e) => e.alive && e.boardCar !== null)?.boardCar ?? -1;
    // 3. Low steam -> locomotive!
    const lowSteam = g.steam < 52;
    // 4. Damaged car (< 70%)
    const hurtIdx = g.cars.findIndex((c) => c.hp < c.maxHp * 0.7);
    // 5. Available Mortar turret when enemies/boss exist
    const mortarIdx = g.cars.findIndex((c) => c.kind === 'mortar');

    if (burningIdx >= 0) {
      targetIdx = burningIdx;
      partner.aiTargetRoof = false;
    } else if (boardIdx >= 0) {
      targetIdx = boardIdx;
      partner.aiTargetRoof = true;
    } else if (lowSteam) {
      targetIdx = 0;
      partner.aiTargetRoof = false;
    } else if (hurtIdx >= 0) {
      targetIdx = hurtIdx;
      partner.aiTargetRoof = false;
    } else if (mortarIdx >= 0 && (g.enemies.length > 0 || g.state === 'BOSS')) {
      targetIdx = mortarIdx;
      partner.aiTargetRoof = true;
    } else {
      targetIdx = partner.id === 'enzo' ? 0 : Math.min(1, g.cars.length - 1);
      partner.aiTargetRoof = partner.id === 'dora';
    }
  }

  const diff = targetIdx - partner.pos;
  const moveX = Math.abs(diff) > 0.14 ? (diff > 0 ? -1 : 1) : 0;
  const moveY = partner.aiTargetRoof ? 1 : -1;
  const act = Math.abs(diff) <= 0.22;

  operateHero(g, partner, moveX, moveY, act, NO_INPUT, dt);

  // Release manual ping once fire/boarder/damage at pinged car is resolved
  if (partner.aiTargetCar !== null && Math.abs(diff) <= 0.22) {
    const c = g.cars[partner.aiTargetCar];
    const hasBoarder = g.enemies.some(
      (e) => e.alive && e.boardCar === partner.aiTargetCar,
    );
    if (
      c &&
      c.fire === 0 &&
      !hasBoarder &&
      c.hp >= c.maxHp &&
      c.kind !== 'mortar' &&
      c.kind !== 'locomotive'
    ) {
      partner.aiTargetCar = null;
    }
  }
}

function damageCar(
  g: Game,
  carIdx: number,
  amount: number,
  igniteChance = 0,
): void {
  const car = g.cars[carIdx];
  if (!car) return;
  car.hp = Math.max(0, car.hp - amount);
  car.flash = 1;
  g.shake = Math.min(1, g.shake + 0.25);
  g.events.push({ k: 'car-hit', carIndex: carIdx, damage: amount });

  if (igniteChance > 0 && car.fire === 0 && nextRng(g) < igniteChance) {
    car.fire = 48;
    g.events.push({ k: 'fire-start', carIndex: carIdx });
  }

  if (car.hp <= 0) {
    if (car.kind === 'locomotive') {
      g.state = 'GAME_OVER';
      g.stateTime = 0;
      g.events.push({ k: 'gameover' });
      setBanner(g, 'The Brass Locomotive broke down!', 4.0);
    } else {
      const lostKind = car.kind;
      g.cars.splice(carIdx, 1);
      g.dora.pos = clamp(g.dora.pos, 0, g.cars.length - 1);
      g.enzo.pos = clamp(g.enzo.pos, 0, g.cars.length - 1);
      for (const e of g.enemies) {
        if (e.boardCar === carIdx) e.boardCar = null;
        else if (e.boardCar !== null && e.boardCar > carIdx) e.boardCar -= 1;
      }
      syncSynergies(g);
      g.events.push({ k: 'car-destroy', carIndex: carIdx, kind: lostKind });
      setBanner(g, `${CAR_DEFS[lostKind].name} broke off the train!`, 3.0);
    }
  }
}

function killEnemy(g: Game, e: Enemy): void {
  if (!e.alive) return;
  e.alive = false;
  const hasGrinder = g.cars.some((c) => c.kind === 'grinder');
  const baseScrap =
    e.kind === 'badger-rammer' ? 28 : e.kind === 'fox-skiff' ? 18 : 14;
  const scrap = hasGrinder ? Math.round(baseScrap * 1.35) : baseScrap;
  g.scrap += scrap;
  g.stats.scrapEarned += scrap;
  g.stats.raidersDefeated += 1;
  g.stats.score += scrap * 10;
  if (hasGrinder) g.steam = Math.min(100, g.steam + 6);
  g.events.push({ k: 'enemy-ko', x: e.x, y: e.y, kind: e.kind, scrap });
}

function damageBoss(
  g: Game,
  amount: number,
  hx: number,
  hy: number,
  crit: boolean,
): void {
  const b = g.boss;
  if (!b || b.defeated) return;
  b.hp = Math.max(0, b.hp - amount);
  b.hitFlash = 1;
  g.stats.score += crit ? 80 : 30;
  g.events.push({ k: 'enemy-hit', x: hx, y: hy, crit, burn: false });
  if (crit) {
    g.shake = Math.min(1, g.shake + 0.3);
    g.hitStop = 0.035;
  }

  if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
    b.phase = 2;
    g.shake = 0.75;
    g.events.push({ k: 'boss-phase2' });
    setBanner(
      g,
      'PHASE 2: IRON COUGAR DREADNOUGHT OVERDRIVE! Aim for remaining vents!',
      4.0,
    );
  }

  if (b.hp <= 0) {
    b.defeated = true;
    g.state = 'VICTORY';
    g.stateTime = 0;
    g.stats.score += 2500;
    g.stats.timeSeconds = g.time;
    g.events.push({ k: 'victory' });
    setBanner(
      g,
      'THE IRON COUGAR DREADNOUGHT DERAILED! Golden Burrow Terminus reached!',
      5.0,
    );
  }
}

function stepCars(g: Game, dt: number): void {
  // Natural steam decay (balanced so shoveling feels impactful without being tedious)
  g.steam = clamp(g.steam - (2.6 + g.cars.length * 0.25) * dt, 18, 100);
  const targetSpeed = 35 + g.steam * 1.05;
  g.speed += (targetSpeed - g.speed) * Math.min(1, 3.5 * dt);

  for (let i = 0; i < g.cars.length; i++) {
    const c = g.cars[i];
    if (c.cd > 0) c.cd = Math.max(0, c.cd - dt);
    if (c.flash > 0) c.flash = Math.max(0, c.flash - dt * 3);

    // Fire burns HP over time
    if (c.fire > 0) {
      c.hp = Math.max(0, c.hp - 5.2 * dt);
      if (c.hp <= 0) {
        damageCar(g, i, 1, 0);
        return;
      }
    }

    // Overheat from Tea-Kettle Overclock or Redlining Locomotive
    if (
      c.kind === 'locomotive' &&
      g.steam > 90 &&
      !c.synergies.includes('self-quench')
    ) {
      c.heat = Math.min(100, c.heat + 10 * dt);
    } else if (c.synergies.includes('superheated')) {
      c.heat = Math.min(100, c.heat + 4.5 * dt);
    } else {
      c.heat = Math.max(0, c.heat - 8 * dt);
    }
    if (c.heat >= 100 && c.fire === 0) {
      c.fire = 55;
      c.heat = 40;
      g.events.push({ k: 'fire-start', carIndex: i });
    }

    const cx = carWorldX(i, g.cars.length);
    const overMult = c.synergies.includes('superheated') ? 0.55 : 1.0;

    // Autonomous car functions!
    if (c.kind === 'mortar' && c.cd <= 0 && c.fire === 0) {
      c.cd = 1.15 * overMult;
      fireMortar(g, i, false, null, null);
    } else if (c.kind === 'tesla' && c.cd <= 0 && c.fire === 0) {
      const target = nearestEnemy(g, cx, -48, 340);
      if (target) {
        c.cd = 1.05 * overMult;
        const maxChain = c.synergies.includes('lightning-spine') ? 3 : 1;
        const targets = g.enemies
          .filter((e) => e.alive && Math.hypot(e.x - cx, e.y + 48) < 360)
          .slice(0, maxChain);
        for (const t of targets) {
          t.hp -= 24;
          t.stun = 0.55;
          t.hitFlash = 1;
          g.projectiles.push({
            id: g.nextId++,
            mine: true,
            kind: 'lightning',
            x: cx,
            y: -52,
            vx: 0,
            vy: 0,
            damage: 0,
            burn: false,
            ttl: 0.16,
            tx: t.x,
            ty: t.y,
          });
          if (t.hp <= 0) killEnemy(g, t);
        }
        g.events.push({ k: 'shoot', kind: 'lightning', x: cx, y: -52 });
      }
    } else if (c.kind === 'magnet' && c.cd <= 0 && c.fire === 0) {
      const skiff = nearestEnemy(
        g,
        cx,
        -25,
        360,
        (e) => e.kind === 'fox-skiff' || e.kind === 'owl-diver',
      );
      if (skiff) {
        c.cd = 1.5 * overMult;
        const autoSalvage = c.synergies.includes('auto-salvage');
        skiff.vx += (cx - skiff.x) * 1.4;
        skiff.vy += (-30 - skiff.y) * 1.4;
        skiff.hp -= autoSalvage ? 34 : 16;
        skiff.hitFlash = 1;
        if (skiff.hp <= 0) {
          killEnemy(g, skiff);
          if (autoSalvage) {
            g.steam = Math.min(100, g.steam + 10);
            g.scrap += 10;
            g.stats.scrapEarned += 10;
          }
        }
      }
    } else if (c.kind === 'dustbath') {
      // Passively cools, extinguishes, and gently repairs adjacent cars!
      for (const n of [i - 1, i, i + 1]) {
        const nc = g.cars[n];
        if (!nc) continue;
        nc.heat = Math.max(0, nc.heat - 22 * dt);
        if (nc.fire > 0) nc.fire = Math.max(0, nc.fire - 24 * dt);
        if (nc.hp < nc.maxHp) nc.hp = Math.min(nc.maxHp, nc.hp + 3.2 * dt);
      }
    } else if (c.kind === 'springboard') {
      // Catapult any boarder on this car straight into orbit!
      const boarder = g.enemies.find((e) => e.alive && e.boardCar === i);
      if (boarder) {
        const yeetBonus = c.synergies.includes('orbital-yeet');
        g.events.push({ k: 'yeet', x: cx, y: -38 });
        killEnemy(g, boarder);
        if (yeetBonus) {
          g.scrap += 25;
          g.stats.scrapEarned += 25;
          g.stats.score += 180;
        }
      }
    }
  }
}

function spawnWaveEnemy(g: Game): void {
  const roll = nextRng(g);
  const rearX = carWorldX(g.cars.length - 1, g.cars.length);
  const frontX = carWorldX(0, g.cars.length);

  if (g.act >= 2 && roll < 0.24) {
    // Armored Badger Rail-Rammer charging up the rear tracks!
    g.enemies.push({
      id: g.nextId++,
      kind: 'badger-rammer',
      x: rearX - 310,
      y: 8,
      vx: 72,
      vy: 0,
      hp: 85,
      maxHp: 85,
      burn: 0,
      stun: 0,
      attackCd: 1.5,
      boardCar: null,
      hitFlash: 0,
      alive: true,
    });
  } else if (roll < 0.62) {
    // Bandit Fox on a wooden rocket-skiff!
    const high = nextRng(g) < 0.55;
    g.enemies.push({
      id: g.nextId++,
      kind: 'fox-skiff',
      x: rearX - 240,
      y: high ? rngRange(g, -135, -75) : rngRange(g, 48, 82),
      vx: 95,
      vy: 0,
      hp: 46 + g.act * 10,
      maxHp: 46 + g.act * 10,
      burn: 0,
      stun: 0,
      attackCd: rngRange(g, 1.4, 2.3),
      boardCar: null,
      hitFlash: 0,
      alive: true,
    });
  } else {
    // Diving Night Owl swooping down from the moonlit sky!
    g.enemies.push({
      id: g.nextId++,
      kind: 'owl-diver',
      x: rngRange(g, rearX - 40, frontX + 180),
      y: -210,
      vx: rngRange(g, -35, 35),
      vy: 62,
      hp: 34 + g.act * 8,
      maxHp: 34 + g.act * 8,
      burn: 0,
      stun: 0,
      attackCd: 1.8,
      boardCar: null,
      hitFlash: 0,
      alive: true,
    });
  }
}

function stepEnemies(g: Game, dt: number): void {
  for (const e of g.enemies) {
    if (!e.alive) continue;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 4);
    if (e.stun > 0) {
      e.stun = Math.max(0, e.stun - dt);
      continue;
    }
    if (e.burn > 0) {
      e.burn = Math.max(0, e.burn - dt);
      e.hp -= 12 * dt;
      if (e.hp <= 0) {
        killEnemy(g, e);
        continue;
      }
    }

    if (e.boardCar !== null) {
      const idx = clamp(e.boardCar, 0, g.cars.length - 1);
      e.boardCar = idx;
      e.x = carWorldX(idx, g.cars.length);
      e.y = -38;
      e.attackCd -= dt;
      if (e.attackCd <= 0) {
        e.attackCd = 1.65;
        damageCar(g, idx, 9, 0.25);
      }
      continue;
    }

    const rearIdx = g.cars.length - 1;
    const rearX = carWorldX(rearIdx, g.cars.length);

    if (e.kind === 'fox-skiff') {
      const targetX = rearX - 65 + Math.sin(g.time * 1.4 + e.id) * 140;
      e.vx += ((targetX - e.x) * 1.6 - e.vx) * Math.min(1, 3 * dt);
      e.x += e.vx * dt;
      e.y += Math.sin(g.time * 2.5 + e.id) * 16 * dt;
      e.attackCd -= dt;
      if (e.attackCd <= 0) {
        e.attackCd = 2.45;
        const targetCar = Math.floor(nextRng(g) * g.cars.length);
        const tx = carWorldX(targetCar, g.cars.length);
        const dx = tx - e.x;
        const dy = -12 - e.y;
        const len = Math.hypot(dx, dy) || 1;
        g.projectiles.push({
          id: g.nextId++,
          mine: false,
          kind: g.act >= 2 && nextRng(g) < 0.35 ? 'firebomb' : 'enemy-bolt',
          x: e.x,
          y: e.y,
          vx: (dx / len) * 230,
          vy: (dy / len) * 230,
          damage: 11,
          burn: g.act >= 2,
          ttl: 2.6,
        });
      }
    } else if (e.kind === 'owl-diver') {
      const targetCar = e.id % g.cars.length;
      const tx = carWorldX(targetCar, g.cars.length);
      e.x += (tx - e.x) * Math.min(1, 1.5 * dt);
      e.y += e.vy * dt;
      if (e.y >= -40) {
        // Lands on the roof as a boarder!
        e.boardCar = targetCar;
        e.attackCd = 1.1;
      }
    } else if (e.kind === 'badger-rammer') {
      const targetX = rearX - 62;
      e.x += (targetX - e.x) * Math.min(1, 1.4 * dt);
      e.attackCd -= dt;
      if (Math.abs(e.x - targetX) < 35 && e.attackCd <= 0) {
        e.attackCd = 2.2;
        damageCar(g, rearIdx, 16, 0.35);
      }
    }
  }

  g.enemies = g.enemies.filter((e) => e.alive);
}

function stepBoss(g: Game, dt: number): void {
  const b = g.boss;
  if (!b || b.defeated) return;
  if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
  for (const v of b.vents) {
    if (v.hitFlash > 0) v.hitFlash = Math.max(0, v.hitFlash - dt * 4);
  }

  // Boss surges smoothly alongside the front of the train
  b.x = 335 + Math.sin(g.stateTime * (b.phase === 2 ? 1.5 : 0.9)) * 28;
  b.y = -12 + Math.cos(g.stateTime * 1.8) * 6;

  if (b.telegraphTimer > 0) {
    b.telegraphTimer -= dt;
    b.clawReach =
      b.attack === 'claw-smash' ? 1 - Math.max(0, b.telegraphTimer) : 0;
    if (b.telegraphTimer <= 0) {
      if (b.attack === 'claw-smash') {
        const idx = clamp(b.targetCarIndex, 0, g.cars.length - 1);
        damageCar(g, idx, b.phase === 2 ? 22 : 16, 0.45);
        g.shake = Math.min(1, g.shake + 0.5);
      } else if (b.attack === 'cinder-barrage') {
        const count = b.phase === 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const ci = i % g.cars.length;
          const tx = carWorldX(ci, g.cars.length);
          const dx = tx - (b.x - 60);
          const dy = -16 - (b.y - 30);
          const len = Math.hypot(dx, dy) || 1;
          g.projectiles.push({
            id: g.nextId++,
            mine: false,
            kind: 'firebomb',
            x: b.x - 60,
            y: b.y - 30,
            vx: (dx / len) * 260,
            vy: (dy / len) * 260 - 40,
            damage: 13,
            burn: true,
            ttl: 2.5,
          });
        }
      } else if (b.attack === 'furnace-surge') {
        // High steam outruns the furnace surge!
        if (g.steam < 60) {
          damageCar(g, 0, 20, 0.5);
        } else {
          setBanner(
            g,
            'HIGH STEAM! Outran the Iron Cougar Furnace Surge!',
            2.4,
          );
        }
      }
      b.attack = 'idle';
      b.clawReach = 0;
      b.attackTimer = b.phase === 2 ? 2.1 : 2.9;
    }
  } else {
    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      const r = nextRng(g);
      b.attack =
        r < 0.44 ? 'claw-smash' : r < 0.78 ? 'cinder-barrage' : 'furnace-surge';
      b.targetCarIndex = Math.floor(nextRng(g) * Math.min(3, g.cars.length));
      b.telegraphTimer = b.phase === 2 ? 1.15 : 1.45;
      g.events.push({
        k: 'boss-telegraph',
        attack: b.attack,
        carIndex: b.targetCarIndex,
      });
    }
  }
}

function stepProjectilesAndUncoupled(g: Game, dt: number): void {
  // Uncoupled rear cars smash backward through every pursuing raider!
  const keepUncoupled: UncoupledCar[] = [];
  for (const uc of g.uncoupled) {
    uc.ttl -= dt;
    if (uc.ttl <= 0) continue;
    uc.x += uc.vx * dt;
    uc.y += uc.vy * dt;
    uc.vy += 120 * dt;
    uc.rot -= 3.2 * dt;
    for (const e of g.enemies) {
      if (!e.alive || e.boardCar !== null) continue;
      if (Math.hypot(e.x - uc.x, e.y - uc.y) < 75) {
        killEnemy(g, e);
      }
    }
    keepUncoupled.push(uc);
  }
  g.uncoupled = keepUncoupled;

  const keepProj: Projectile[] = [];
  for (const p of g.projectiles) {
    p.ttl -= dt;
    if (p.ttl <= 0) continue;
    if (p.kind === 'lightning') {
      keepProj.push(p);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'seed' || p.kind === 'chili' || p.kind === 'firebomb') {
      p.vy += 140 * dt;
    }

    let hit = false;
    if (p.mine) {
      // Check enemies
      for (const e of g.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) < 36) {
          e.hp -= p.damage;
          e.hitFlash = 1;
          if (p.burn) e.burn = 3.5;
          hit = true;
          g.events.push({
            k: 'enemy-hit',
            x: e.x,
            y: e.y,
            crit: p.burn,
            burn: p.burn,
          });
          if (e.hp <= 0) killEnemy(g, e);
          break;
        }
      }

      // Check Iron Cougar Dreadnought vents & hull
      if (!hit && g.state === 'BOSS' && g.boss && !g.boss.defeated) {
        const b = g.boss;
        for (const v of b.vents) {
          if (v.destroyed) continue;
          const vx = b.x + v.ox;
          const vy = b.y + v.oy;
          if (Math.hypot(p.x - vx, p.y - vy) < 34) {
            v.hp -= p.damage;
            v.hitFlash = 1;
            hit = true;
            if (v.hp <= 0) {
              v.destroyed = true;
              g.events.push({ k: 'boss-vent', label: v.label, x: vx, y: vy });
              setBanner(g, `${v.label.toUpperCase()} SHATTERED!`, 2.5);
              damageBoss(g, 48, vx, vy, true);
            } else {
              damageBoss(g, Math.round(p.damage * 1.45), vx, vy, true);
            }
            break;
          }
        }
        if (!hit && Math.hypot(p.x - b.x, p.y - b.y) < 92) {
          hit = true;
          damageBoss(g, Math.round(p.damage * 0.8), p.x, p.y, false);
        }
      }
    } else {
      // Enemy shot vs train cars
      for (let i = 0; i < g.cars.length; i++) {
        const cx = carWorldX(i, g.cars.length);
        if (Math.abs(p.x - cx) < 52 && Math.abs(p.y + 16) < 42) {
          hit = true;
          damageCar(g, i, p.damage, p.burn ? 0.55 : 0.12);
          break;
        }
      }
    }

    if (!hit) keepProj.push(p);
  }
  g.projectiles = keepProj;
}

export function pickTrackFork(g: Game, choice: 'left' | 'right'): boolean {
  if (!g.fork || !g.fork.active || g.fork.resolved) return false;
  g.fork.choice = choice;
  return true;
}

function stepTrackFork(g: Game, dt: number): void {
  if (g.state !== 'RIDING') return;
  if (!g.forkDoneThisAct && !g.fork && g.distance >= g.targetDistance * 0.42) {
    g.fork = {
      active: true,
      distanceLeft: 240,
      choice: 'right',
      leftLabel: 'SPARK TUNNEL',
      leftDesc: '+55 Hay-Scrap & Nitro Boost (extra ambush!)',
      rightLabel: 'QUIET TRESTLE',
      rightDesc: '+25 Repair all cars & cool boilers',
      resolved: false,
    };
    setBanner(
      g,
      'TRACK FORK AHEAD! Press [1] Spark Tunnel or [2] Quiet Trestle!',
      4.0,
    );
  }

  if (g.fork && g.fork.active && !g.fork.resolved) {
    g.fork.distanceLeft -= g.speed * 0.52 * dt;
    if (g.fork.distanceLeft <= 0) {
      g.fork.resolved = true;
      g.fork.active = false;
      g.forkDoneThisAct = true;
      if (g.fork.choice === 'left') {
        g.scrap += 55;
        g.stats.scrapEarned += 55;
        g.steam = Math.min(100, g.steam + 25);
        spawnWaveEnemy(g);
        g.events.push({
          k: 'fork-pick',
          choice: 'left',
          label: g.fork.leftLabel,
        });
        setBanner(g, 'ENTERED SPARK TUNNEL! +55 Hay-Scrap & Steam Surge!', 3.0);
      } else {
        for (const c of g.cars) {
          c.hp = Math.min(c.maxHp, c.hp + 25);
          c.heat = 0;
        }
        g.events.push({
          k: 'fork-pick',
          choice: 'right',
          label: g.fork.rightLabel,
        });
        setBanner(g, 'QUIET TRESTLE! +25 Hull Patch & Cooled Boilers!', 3.0);
      }
    }
  }
}

export function step(g: Game, inp: InputState = NO_INPUT, dt = DT): void {
  g.events = [];
  if (g.paused) return;

  g.stateTime += dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.5);
  if (g.bannerTimer > 0) {
    g.bannerTimer = Math.max(0, g.bannerTimer - dt);
    if (g.bannerTimer <= 0) g.banner = '';
  }

  if (g.hitStop > 0) {
    g.hitStop = Math.max(0, g.hitStop - dt);
    return;
  }

  if (g.state !== 'RIDING' && g.state !== 'BOSS') return;

  g.time += dt;
  g.stats.timeSeconds = g.time;

  // Handle instant edge actions
  if (inp.swapHero) {
    g.activeHero = g.activeHero === 'dora' ? 'enzo' : 'dora';
  }
  if (inp.forkLeft) pickTrackFork(g, 'left');
  if (inp.forkRight) pickTrackFork(g, 'right');
  if (inp.uncouple) uncoupleRearCar(g);

  // Detect drop-in 2P input
  if (Math.abs(inp.p2MoveX) > 0.1 || Math.abs(inp.p2MoveY) > 0.1 || inp.p2Act) {
    g.coopActive = true;
  }

  // Ping partner to active hero's current car!
  const p1Hero = g.activeHero === 'dora' ? g.dora : g.enzo;
  const partnerHero = g.activeHero === 'dora' ? g.enzo : g.dora;
  if (inp.pingPartner && !g.coopActive) {
    partnerHero.aiTargetCar = clamp(
      Math.round(p1Hero.pos),
      0,
      g.cars.length - 1,
    );
    partnerHero.aiTargetRoof = p1Hero.onRoof;
  }

  if (g.coopActive) {
    operateHero(g, g.dora, inp.moveX, inp.moveY, inp.act, inp, dt);
    operateHero(g, g.enzo, inp.p2MoveX, inp.p2MoveY, inp.p2Act, NO_INPUT, dt);
  } else {
    operateHero(g, p1Hero, inp.moveX, inp.moveY, inp.act, inp, dt);
    stepPartnerAI(g, partnerHero, dt);
  }

  stepCars(g, dt);
  if (g.state !== 'RIDING' && g.state !== 'BOSS') return;

  stepProjectilesAndUncoupled(g, dt);
  if (g.state !== 'RIDING' && g.state !== 'BOSS') return;

  if (g.state === 'RIDING') {
    g.distance += g.speed * 0.42 * dt;
    stepTrackFork(g, dt);

    g.spawnTimer -= dt;
    if (g.spawnTimer <= 0 && g.enemies.length < 4 + g.act) {
      spawnWaveEnemy(g);
      g.spawnTimer =
        g.act === 1 ? rngRange(g, 2.8, 4.1) : rngRange(g, 2.2, 3.4);
    }
    stepEnemies(g, dt);

    if (g.distance >= g.targetDistance) {
      enterDepot(g);
    }
  } else if (g.state === 'BOSS') {
    stepBoss(g, dt);
    stepEnemies(g, dt);
  }
}
