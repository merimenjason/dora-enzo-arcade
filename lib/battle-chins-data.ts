// The Battle Chins: pure data for buddies, evolutions, enemies, stages, upgrades and treasures. No DOM.

export type AllyId = 'puff' | 'boon' | 'tupai' | 'kopi' | 'enzo' | 'dora';
export type EnemyId = 'otter' | 'macaque' | 'hornbill' | 'monitor' | 'gecko' | 'marsey';
export type Trait = 'traitless' | 'red' | 'floating' | 'boss';
export type BaseUpId = 'worker' | 'cannon' | 'fort' | 'study';
export type StageBg = 'heartland' | 'voiddeck' | 'sentosa';
export type TreasureTier = 0 | 1 | 2 | 3; // 0 none, 1 inferior, 2 normal, 3 superior

export interface AllyDef {
  id: AllyId;
  key: string;
  name: string;
  evoName: string;
  role: string;
  cost: number;
  cd: number;
  hp: number;
  atk: number;
  range: number;
  speed: number;
  atkRate: number;
  windup: number;
  kb: number;
  area: boolean;
  strongVs?: Trait;
  size: number;
  color: string;
  accent: string;
  spr: string;
  unlockStage: number; // 0 = unlocked from start, else stage index to clear
  desc: string;
  evoDesc: string;
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  trait: Trait;
  hp: number;
  atk: number;
  range: number;
  speed: number;
  atkRate: number;
  windup: number;
  kb: number;
  reward: number;
  area: boolean;
  flying?: boolean;
  boss?: boolean;
  size: number;
  color: string;
  accent: string;
  spr: string;
  desc: string;
}

export interface SpawnEvent {
  t: number;
  type: EnemyId;
  scale?: number;
}

export interface StageDef {
  id: string;
  code: string;
  chapter: 1 | 2 | 3;
  name: string;
  bg: StageBg;
  rain?: boolean;
  baseName: string;
  baseHp: number;
  bossAtRatio?: number;
  bossType?: EnemyId;
  bossScale?: number;
  spawns: SpawnEvent[];
  loopEvery: number;
  loopPool: EnemyId[];
  loopScale?: number;
  pelletReward: number;
  firstClearBonus: number;
  treasureName: string;
  tip: string;
}

export interface BaseUpgradeDef {
  id: BaseUpId;
  name: string;
  desc: string;
  maxLv: number;
  baseCost: number;
  stepCost: number;
}

export const EVOLVE_LV = 10;
export const UNIT_MAX_LV = 15;

export const ALLIES: AllyDef[] = [
  {
    id: 'puff', key: '1', name: 'Puff Chin', evoName: 'Macho Chin',
    role: 'Meatshield', cost: 75, cd: 1.9, hp: 145, atk: 20, range: 34, speed: 66,
    atkRate: 0.9, windup: 0.18, kb: 2, area: false, size: 0.92,
    color: '#faf3e3', accent: '#e05347', spr: 'ally-puff', unlockStage: 0,
    desc: 'Plump cream chinchilla who waddles fearlessly into trouble. Cheap, fast cooldown, born to meatshield.',
    evoDesc: 'Found a red headband at Toa Payoh CC. Still tiny, now flexing invisible biceps with +20% stats.',
  },
  {
    id: 'boon', key: '2', name: 'Ah Boon', evoName: 'Kopi-Stall Capy',
    role: 'Heavy Tank', cost: 150, cd: 3.3, hp: 480, atk: 14, range: 36, speed: 44,
    atkRate: 1.4, windup: 0.24, kb: 1, area: false, size: 1.12,
    color: '#b08968', accent: '#7f5539', spr: 'ally-boon', unlockStage: 0,
    desc: 'Calm capybara wall. Soaks huge hits with 1 knockback so ranged buddies stack safely behind him.',
    evoDesc: 'Balances a steaming kopi-o cup on his head. Refuses to budge until he finishes sipping.',
  },
  {
    id: 'tupai', key: '3', name: 'Tupai', evoName: 'Acorn Sniper',
    role: 'Ranged · vs Red', cost: 250, cd: 4.4, hp: 165, atk: 46, range: 175, speed: 58,
    atkRate: 1.3, windup: 0.22, kb: 3, area: false, strongVs: 'red', size: 0.96,
    color: '#c9743c', accent: '#f4c95d', spr: 'ally-tupai', unlockStage: 0,
    desc: 'Plantain squirrel slinging crisp acorns from behind the frontline. Deals 1.5× damage to Red rivals.',
    evoDesc: 'Launches kuda-spin golden acorns with razor precision from across the lane.',
  },
  {
    id: 'kopi', key: '4', name: 'Kopi Glider', evoName: 'Turbo Glider',
    role: 'Rusher · vs Air', cost: 400, cd: 6.0, hp: 255, atk: 68, range: 72, speed: 104,
    atkRate: 1.2, windup: 0.2, kb: 3, area: true, strongVs: 'floating', size: 1.0,
    color: '#9aa5b1', accent: '#38bdf8', spr: 'ally-kopi', unlockStage: 3,
    desc: 'Zippy sugar glider with an area swoop-slam. Deals 1.5× damage to Floating enemies like Hornbills.',
    evoDesc: 'Swoops in on a turbo tailwind, blasting airborne swarms straight out of the sky.',
  },
  {
    id: 'enzo', key: '5', name: 'Enzo', evoName: 'Dragon-Tail Enzo',
    role: 'Bruiser · Area', cost: 650, cd: 8.2, hp: 560, atk: 108, range: 92, speed: 56,
    atkRate: 1.55, windup: 0.28, kb: 3, area: true, size: 1.12,
    color: '#737682', accent: '#a78bfa', spr: 'ally-enzo', unlockStage: 4,
    desc: 'Cool dark-grey chinchilla setter. Sweeps a wide velvet tail-whip that punishes packed crowds.',
    evoDesc: 'Channels Toa Payoh’s Dragon Playground spirit into a sweeping violet shockwave.',
  },
  {
    id: 'dora', key: '6', name: 'Dora', evoName: 'Gunting Dora',
    role: 'Uber · Nuke', cost: 1200, cd: 13.5, hp: 820, atk: 260, range: 165, speed: 50,
    atkRate: 2.25, windup: 0.42, kb: 4, area: true, strongVs: 'boss', size: 1.22,
    color: '#fff6e0', accent: '#f59e0b', spr: 'ally-dora', unlockStage: 6,
    desc: 'Ivory chinchilla superstar! Leaps skyward and lands a fiery Gunting scissor-kick shockwave (1.35× vs Bosses).',
    evoDesc: 'World Champion aura. Every scissor-kick erupts in a blazing golden wave across the field.',
  },
];

export const ALLY_BY_ID: Record<AllyId, AllyDef> = Object.fromEntries(ALLIES.map((a) => [a.id, a])) as Record<AllyId, AllyDef>;

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  otter: {
    id: 'otter', name: 'Otter Pup', trait: 'traitless',
    hp: 115, atk: 16, range: 32, speed: 54, atkRate: 1.0, windup: 0.2, kb: 2, reward: 55,
    area: false, size: 0.94, color: '#7c6a5a', accent: '#d6ccc2', spr: 'enemy-otter',
    desc: 'Cheeky Bishan river otter pup. Fast rusher in playful packs.',
  },
  macaque: {
    id: 'macaque', name: 'Kopi-O Macaque', trait: 'red',
    hp: 245, atk: 34, range: 44, speed: 68, atkRate: 1.1, windup: 0.22, kb: 3, reward: 115,
    area: false, size: 1.06, color: '#b45309', accent: '#ef4444', spr: 'enemy-macaque',
    desc: 'Red-trait snack thief! Dashes hard into frontlines — Tupai’s acorns counter them fast.',
  },
  hornbill: {
    id: 'hornbill', name: 'Hornbill Swooper', trait: 'floating',
    hp: 330, atk: 54, range: 122, speed: 56, atkRate: 1.55, windup: 0.28, kb: 3, reward: 165,
    area: true, flying: true, size: 1.14, color: '#334155', accent: '#facc15', spr: 'enemy-hornbill',
    desc: 'Floating long-range swooper with a yellow casque beak. Kopi Glider slices through them.',
  },
  monitor: {
    id: 'monitor', name: 'Pak Biawak', trait: 'boss',
    hp: 1200, atk: 92, range: 82, speed: 34, atkRate: 1.9, windup: 0.36, kb: 3, reward: 420,
    area: true, boss: true, size: 1.48, color: '#3f6212', accent: '#a3e635', spr: 'enemy-monitor',
    desc: 'Chapter 1 Boss! Hulking Sungei Buloh monitor lizard with heavy area tail slams.',
  },
  gecko: {
    id: 'gecko', name: 'Cikgu Gecko', trait: 'boss',
    hp: 1650, atk: 124, range: 96, speed: 44, atkRate: 1.7, windup: 0.32, kb: 4, reward: 540,
    area: true, boss: true, size: 1.52, color: '#0ea5e9', accent: '#fb923c', spr: 'enemy-gecko',
    desc: 'Chapter 2 Boss! Martial-arts Tokay Gecko who leaps out of the Block 92 rain.',
  },
  marsey: {
    id: 'marsey', name: 'Marsey Cat King', trait: 'boss',
    hp: 2550, atk: 165, range: 116, speed: 42, atkRate: 1.85, windup: 0.38, kb: 4, reward: 850,
    area: true, boss: true, size: 1.68, color: '#f97316', accent: '#fde047', spr: 'enemy-marsey',
    desc: 'Final Boss! Giant crowned tabby reigning over Sentosa Fort with seismic paw waves.',
  },
};

export const WORKER_TIERS = [
  { max: 600, rate: 28, cost: 120 },
  { max: 900, rate: 38, cost: 200 },
  { max: 1250, rate: 50, cost: 300 },
  { max: 1650, rate: 64, cost: 420 },
  { max: 2150, rate: 80, cost: 560 },
  { max: 2700, rate: 98, cost: 720 },
  { max: 3400, rate: 120, cost: 900 },
  { max: 4400, rate: 148, cost: 0 },
];

export const BASE_UPGRADES: BaseUpgradeDef[] = [
  { id: 'worker', name: 'Worker Chin Wallet', desc: '+10% cash rate & wallet cap per level.', maxLv: 10, baseCost: 120, stepCost: 95 },
  { id: 'cannon', name: 'Dust Bath Cannon', desc: '+25 cannon blast damage & +6% charge speed per level.', maxLv: 10, baseCost: 130, stepCost: 100 },
  { id: 'fort', name: 'Block 92 Fort HP', desc: '+220 ally fort max HP per level.', maxLv: 10, baseCost: 110, stepCost: 85 },
  { id: 'study', name: 'Cikgu’s Study Notes', desc: '+12% Hay Pellets earned after every stage.', maxLv: 10, baseCost: 140, stepCost: 110 },
];

export const CHAPTERS = [
  { n: 1 as const, title: 'Chapter 1 · Heartland Estates', bonusDesc: 'Treasures boost Wallet Income (+18% max)' },
  { n: 2 as const, title: 'Chapter 2 · Rainy Void Decks', bonusDesc: 'Treasures boost Squad Attack (+18% max)' },
  { n: 3 as const, title: 'Chapter 3 · Sentosa Legends', bonusDesc: 'Treasures boost Fort HP & Cannon (+24% max)' },
];

export const STAGES: StageDef[] = [
  {
    id: 'tp-park', code: '1-1', chapter: 1, name: 'Toa Payoh Park', bg: 'heartland',
    baseName: 'Otter Burrow', baseHp: 900,
    spawns: [{ t: 1.5, type: 'otter' }, { t: 5.0, type: 'otter' }, { t: 8.5, type: 'otter' }, { t: 12.5, type: 'otter' }],
    loopEvery: 5.5, loopPool: ['otter'],
    pelletReward: 160, firstClearBonus: 180, treasureName: 'Kopi-O Mug',
    tip: 'Upgrade Worker Chin (W) early, send Ah Boon in front, and stack Tupai behind him.',
  },
  {
    id: 'bishan-dam', code: '1-2', chapter: 1, name: 'Bishan Otter Dam', bg: 'heartland',
    baseName: 'Bishan Dam', baseHp: 1350,
    spawns: [
      { t: 1.4, type: 'otter' }, { t: 4.2, type: 'otter' }, { t: 7.5, type: 'macaque' },
      { t: 11.0, type: 'otter' }, { t: 14.5, type: 'macaque' },
    ],
    loopEvery: 5.2, loopPool: ['otter', 'otter', 'macaque'],
    pelletReward: 230, firstClearBonus: 240, treasureName: 'Bishan Pebble',
    tip: 'Kopi-O Macaques are Red trait — Tupai deals 1.5× bonus damage to them!',
  },
  {
    id: 'dragon-slide', code: '1-3', chapter: 1, name: 'Dragon Playground', bg: 'heartland',
    baseName: 'Monitor Den', baseHp: 1750,
    bossAtRatio: 0.78, bossType: 'monitor', bossScale: 1.0,
    spawns: [
      { t: 1.5, type: 'otter' }, { t: 4.5, type: 'macaque' }, { t: 8.5, type: 'otter' },
      { t: 12.0, type: 'macaque' },
    ],
    loopEvery: 5.0, loopPool: ['otter', 'macaque'],
    pelletReward: 340, firstClearBonus: 360, treasureName: 'Dragon Mosaic Tile',
    tip: 'Boss ahead! Save your Dust Bath Cannon (Space) for when Pak Biawak bursts out. Clears unlock Kopi Glider!',
  },
  {
    id: 'blk92-deck', code: '2-1', chapter: 2, name: 'Block 92 Void Deck', bg: 'voiddeck', rain: true,
    baseName: 'Rainy Shelter', baseHp: 2100,
    spawns: [
      { t: 1.3, type: 'otter', scale: 1.15 }, { t: 4.0, type: 'macaque', scale: 1.1 },
      { t: 7.5, type: 'hornbill', scale: 1.0 }, { t: 11.5, type: 'macaque', scale: 1.1 },
    ],
    loopEvery: 4.8, loopPool: ['otter', 'macaque', 'hornbill'], loopScale: 1.1,
    pelletReward: 420, firstClearBonus: 420, treasureName: 'Umbrella Hook',
    tip: 'Hornbill Swoopers are Floating — Kopi Glider dives in for 1.5× area damage! Clears unlock Enzo!',
  },
  {
    id: 'kopi-alley', code: '2-2', chapter: 2, name: 'Lorong 1 Kopi Alley', bg: 'voiddeck', rain: true,
    baseName: 'Macaque Roost', baseHp: 2450,
    spawns: [
      { t: 1.2, type: 'macaque', scale: 1.2 }, { t: 3.6, type: 'macaque', scale: 1.2 },
      { t: 7.0, type: 'hornbill', scale: 1.1 }, { t: 11.0, type: 'otter', scale: 1.25 },
      { t: 14.0, type: 'hornbill', scale: 1.15 },
    ],
    loopEvery: 4.5, loopPool: ['macaque', 'hornbill', 'otter'], loopScale: 1.18,
    pelletReward: 500, firstClearBonus: 480, treasureName: 'Kopi Sock Filter',
    tip: 'Keep Puff Chin and Ah Boon marching steadily so Enzo can sweep away the macaque waves.',
  },
  {
    id: 'gecko-court', code: '2-3', chapter: 2, name: 'Wet Court Showdown', bg: 'voiddeck', rain: true,
    baseName: 'Tokay Dojo', baseHp: 2850,
    bossAtRatio: 0.82, bossType: 'gecko', bossScale: 1.05,
    spawns: [
      { t: 1.4, type: 'otter', scale: 1.25 }, { t: 4.0, type: 'hornbill', scale: 1.15 },
      { t: 7.8, type: 'macaque', scale: 1.25 }, { t: 12.0, type: 'hornbill', scale: 1.2 },
    ],
    loopEvery: 4.5, loopPool: ['macaque', 'hornbill'], loopScale: 1.2,
    pelletReward: 640, firstClearBonus: 680, treasureName: 'Golden Rattan Ball',
    tip: 'Cikgu Gecko strikes fast! Level up Enzo & Ah Boon in the Upgrade Shop. Clears unlock Dora the Gunting!',
  },
  {
    id: 'siloso-shore', code: '3-1', chapter: 3, name: 'Siloso Boardwalk', bg: 'sentosa',
    baseName: 'Sand Bastion', baseHp: 3250,
    spawns: [
      { t: 1.2, type: 'hornbill', scale: 1.25 }, { t: 4.0, type: 'macaque', scale: 1.35 },
      { t: 8.5, type: 'monitor', scale: 0.9 }, { t: 14.0, type: 'hornbill', scale: 1.3 },
    ],
    loopEvery: 4.4, loopPool: ['macaque', 'hornbill', 'otter'], loopScale: 1.3,
    pelletReward: 760, firstClearBonus: 720, treasureName: 'Sentosa Shell',
    tip: 'Deploy Dora behind a wall of Puff Chins & Ah Boons — her Gunting wave melts heavy foes!',
  },
  {
    id: 'palawan-bridge', code: '3-2', chapter: 3, name: 'Palawan Suspension', bg: 'sentosa',
    baseName: 'Island Gate', baseHp: 3700,
    bossAtRatio: 0.84, bossType: 'gecko', bossScale: 1.2,
    spawns: [
      { t: 1.2, type: 'macaque', scale: 1.4 }, { t: 4.5, type: 'monitor', scale: 0.95 },
      { t: 9.0, type: 'hornbill', scale: 1.35 }, { t: 14.0, type: 'macaque', scale: 1.45 },
    ],
    loopEvery: 4.2, loopPool: ['macaque', 'hornbill'], loopScale: 1.35,
    pelletReward: 920, firstClearBonus: 880, treasureName: 'Sunset Lantern',
    tip: 'Push units to Lv.10 in the Upgrade Shop to unlock their Evolved Forms before the finale!',
  },
  {
    id: 'marsey-fort', code: '3-3', chapter: 3, name: 'Sentosa Marsey Fort', bg: 'sentosa',
    baseName: 'Marsey Sand Fort', baseHp: 4400,
    bossAtRatio: 0.85, bossType: 'marsey', bossScale: 1.05,
    spawns: [
      { t: 1.0, type: 'macaque', scale: 1.45 }, { t: 3.8, type: 'hornbill', scale: 1.4 },
      { t: 8.0, type: 'macaque', scale: 1.5 }, { t: 12.5, type: 'hornbill', scale: 1.45 },
    ],
    loopEvery: 4.0, loopPool: ['macaque', 'hornbill', 'otter'], loopScale: 1.42,
    pelletReward: 1350, firstClearBonus: 1500, treasureName: 'Crown of Marsey',
    tip: 'Marsey Cat King knocks back the frontline on arrival! Stack Ah Boon, Enzo & Dora and blast with Dust Cannon!',
  },
];

export const UNIT_UPGRADE_COST = (id: AllyId, curLv: number): number => {
  const base = ALLY_BY_ID[id].cost;
  return Math.round((75 + base * 0.28) * Math.pow(1.28, curLv - 1));
};

export const BASE_UPGRADE_COST = (id: BaseUpId, curLv: number): number => {
  const d = BASE_UPGRADES.find((b) => b.id === id)!;
  return d.baseCost + (curLv - 1) * d.stepCost;
};
