// Chinchilla Cosmic Odyssey: The Great Hay-Heist — deterministic game engine (no DOM).
// Covers the full state machine: TITLE -> GALAXY_MAP -> EXPLORING -> BOSS_FIGHT -> VICTORY / GAME_OVER,
// 3D flight physics for The Sunflower Seed, interactive Hangar ship upgrades (beam, blaster, shields, thrusters, repair),
// boost dash, tractor beam harvesting, hay-bale asteroid collisions, optional 2D Data-Vault timing minigame,
// Chinchilla Constellation sector unlocks, multi-phase Meowthra boss encounter, and persistent Galactic Hay-Master save data.

export type GameState =
  | 'TITLE'
  | 'GALAXY_MAP'
  | 'EXPLORING'
  | 'BOSS_FIGHT'
  | 'VICTORY'
  | 'GAME_OVER';

export type SectorId =
  | 'hay-field'
  | 'crate-urn'
  | 'dust-bunny-moon'
  | 'meowthra-hoard';

export type UpgradeId = 'beam' | 'blaster' | 'shields' | 'thrusters' | 'repair';

export interface ShipUpgrades {
  beam: number; // 1..3
  blaster: number; // 1..3
  shields: number; // 1..3
  thrusters: number; // 1..3
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  icon: string;
  maxLevel: number;
  /** Pellet cost for each tier upgrade (index 0 = Lv1->Lv2, index 1 = Lv2->Lv3) */
  costs: readonly number[];
  /** Per-tier summary shown in Hangar Workshop */
  tierNotes: readonly string[];
  description: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SectorDef {
  id: SectorId;
  name: string;
  subtitle: string;
  description: string;
  isBoss: boolean;
  mapPos: Vec3;
  links: SectorId[];
  pelletQuota: number;
  pelletCount: number;
  hazardCount: number;
  theme: 'hay' | 'crates' | 'moon' | 'boss';
  accent: string;
  rewardText: string;
}

export interface Ship {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  hp: number;
  maxHp: number;
  invuln: number;
  /** Seconds since last hit (drives Shield Generator Lv 2+ recharge) */
  sinceHit: number;
  fireCd: number;
  /** Boost dash remaining burst duration (seconds) */
  boostTimer: number;
  /** Boost dash recharge cooldown (seconds) */
  boostCd: number;
  beamActive: boolean;
  beamTargetId: number | null;
  /** Optional second simultaneous target when Tractor Beam Coil is Lv 3 */
  beamSecondaryId: number | null;
  beamTargetKind: 'pellet' | 'armor' | 'vault' | null;
  thrust: number;
  blasterPower: number;
}

export interface Pellet {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  value: number;
  golden: boolean;
  collected: boolean;
  reeled: boolean;
  spin: number;
}

export interface Hazard {
  id: number;
  kind: 'hay-bale' | 'crate' | 'dust-bunny';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  radius: number;
  hp: number;
  alive: boolean;
}

export interface DataVault {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  hacked: boolean;
  spin: number;
}

export interface VaultHackState {
  stage: number;
  cursor: number;
  dir: 1 | -1;
  speed: number;
  zoneStart: number;
  zoneEnd: number;
  attemptsLeft: number;
  feedback: string;
  completed: boolean;
  failed: boolean;
}

export interface Projectile {
  id: number;
  mine: boolean;
  kind: 'seed' | 'crate' | 'hairball' | 'swipe-wave';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  ttl: number;
}

export interface BossArmorPlate {
  id: number;
  slot: 'chest' | 'left-shoulder' | 'right-shoulder' | 'crown';
  ox: number;
  oy: number;
  oz: number;
  hp: number;
  maxHp: number;
  cracked: boolean;
  detached: boolean;
  yankProgress: number;
}

export interface BossWeakPoint {
  id: number;
  slot: 'collar' | 'left-ear' | 'right-ear';
  ox: number;
  oy: number;
  oz: number;
  radius: number;
  active: boolean;
  hitFlash: number;
}

export type BossAttackKind =
  | 'idle'
  | 'crate-barrage'
  | 'paw-swipe'
  | 'hairball-spiral';

export interface MeowthraBoss {
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  attack: BossAttackKind;
  attackTimer: number;
  telegraphTimer: number;
  swipeSide: -1 | 1;
  hitFlash: number;
  roarTimer: number;
  plates: BossArmorPlate[];
  weakPoints: BossWeakPoint[];
  defeated: boolean;
}

export interface InputState {
  steerX: number;
  thrustZ: number;
  climbY: number;
  aimX: number;
  aimY: number;
  beam: boolean;
  fire: boolean;
  interact: boolean;
  /** Optional edge/hold trigger for Sunburst Thruster Boost Dash */
  boost?: boolean;
}

export type GameEvent =
  | {
      k: 'pellet';
      x: number;
      y: number;
      z: number;
      value: number;
      golden: boolean;
    }
  | { k: 'beam-lock'; x: number; y: number; z: number }
  | { k: 'shoot'; x: number; y: number; z: number }
  | { k: 'boost'; x: number; y: number; z: number }
  | { k: 'upgrade'; id: UpgradeId; level: number }
  | { k: 'hit-player'; x: number; y: number; z: number; damage: number }
  | { k: 'hazard-break'; x: number; y: number; z: number }
  | { k: 'sector-clear'; sector: SectorId }
  | { k: 'boss-unlock' }
  | { k: 'vault-open' }
  | { k: 'vault-win'; bonus: number }
  | { k: 'vault-miss' }
  | { k: 'boss-hit'; x: number; y: number; z: number; crit: boolean }
  | { k: 'armor-crack'; slot: string }
  | { k: 'armor-rip'; x: number; y: number; z: number; slot: string }
  | { k: 'boss-phase2' }
  | { k: 'boss-telegraph'; attack: BossAttackKind }
  | { k: 'victory' }
  | { k: 'gameover' };

export interface MissionStats {
  pelletsCollected: number;
  totalScore: number;
  timeSeconds: number;
  damageTaken: number;
  vaultsHacked: number;
  sectorsCleared: SectorId[];
  armorPlatesRipped: number;
  upgradesBought: number;
}

export interface SaveData {
  version: number;
  achievementGalacticHayMaster: boolean;
  bestScore: number;
  bestTimeSeconds: number | null;
  victories: number;
  totalPelletsLifetime: number;
  unlockedSectors: SectorId[];
  clearedSectors: SectorId[];
}

export interface Game {
  seed: number;
  rngState: number;
  state: GameState;
  paused: boolean;
  currentSector: SectorId;
  hoveredSector: SectorId | null;
  unlockedSectors: SectorId[];
  clearedSectors: SectorId[];
  sectorPellets: number;
  /** Cumulative pellets collected (counts toward Boss Quota; never drops when spending!) */
  totalPellets: number;
  /** Spendable hay pellet currency for the Hangar Upgrade Workshop */
  pelletCurrency: number;
  /** Current Sunflower Seed upgrade levels */
  upgrades: ShipUpgrades;
  score: number;
  time: number;
  stateTime: number;
  shake: number;
  hitStop: number;
  banner: string;
  bannerTimer: number;
  sectorComplete: boolean;
  nearVault: boolean;
  vaultHack: VaultHackState | null;
  ship: Ship;
  pellets: Pellet[];
  hazards: Hazard[];
  vault: DataVault | null;
  projectiles: Projectile[];
  boss: MeowthraBoss | null;
  stats: MissionStats;
  unlockedAchievement: boolean;
  events: GameEvent[];
  nextId: number;
}

export const DT = 1 / 60;
export const SAVE_KEY = 'cosmic-odyssey-v1';
export const SAVE_VERSION = 1;
export const BOSS_PELLET_QUOTA = 15;
export const BEAM_RANGE = 22;
export const VAULT_RANGE = 11.5;
export const FIELD_BOUNDS = { x: 42, y: 18, zMin: -66, zMax: 24 } as const;
export const BOSS_BOUNDS = { x: 26, y: 14, zMin: -12, zMax: 22 } as const;

export const NO_INPUT: InputState = {
  steerX: 0,
  thrustZ: 0,
  climbY: 0,
  aimX: 0,
  aimY: 0,
  beam: false,
  fire: false,
  interact: false,
  boost: false,
};

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    id: 'beam',
    name: 'Tractor Beam Coil',
    icon: '🧲',
    maxLevel: 3,
    costs: [4, 7],
    tierNotes: [
      'Lv 1: Standard range (22m)',
      'Lv 2: Wide coil (30m) + faster pull & armor yank',
      'Lv 3: Dual-Tether (38m) reels 2 pellets at once!',
    ],
    description:
      'Upgrades the brass nose dish for longer range, stronger pull, and twin simultaneous beams at Lv 3.',
  },
  {
    id: 'blaster',
    name: 'Seed-Blaster Pods',
    icon: '🌻',
    maxLevel: 3,
    costs: [4, 8],
    tierNotes: [
      'Lv 1: Single seed cannon (10 dmg)',
      'Lv 2: Twin wing-pod blasters (2×11 dmg)',
      'Lv 3: Tri-Spread Sun-Cannon (3×12 dmg)',
    ],
    description:
      'Bolts twin and triple golden seed cannons onto The Sunflower Seed wings to shred crates and Meowthra’s armor.',
  },
  {
    id: 'shields',
    name: 'Fluff-Tech Shields',
    icon: '🛡️',
    maxLevel: 3,
    costs: [3, 6],
    tierNotes: [
      'Lv 1: 100 Max Shields',
      'Lv 2: 145 Max Shields + passive shield regen',
      'Lv 3: 195 Max Shields + rapid regen + energy halo',
    ],
    description:
      'Reinforces the ship shield emitters, restores shields on install, and adds automatic out-of-combat recharge.',
  },
  {
    id: 'thrusters',
    name: 'Sunburst Thrusters',
    icon: '🚀',
    maxLevel: 3,
    costs: [3, 6],
    tierNotes: [
      'Lv 1: Standard twin boosters (Boost [B])',
      'Lv 2: +18% speed & agile banking + faster Boost',
      'Lv 3: Quad golden afterburners (+36% speed, rapid Boost)',
    ],
    description:
      'Upgrades engine cones to quad afterburners for brisk handling and quick dodge Boost Dashes ([B] / Shift).',
  },
  {
    id: 'repair',
    name: 'Emergency Hull Patch',
    icon: '🔧',
    maxLevel: 99,
    costs: [2],
    tierNotes: ['Restores +55 Shields immediately (repeatable)'],
    description:
      'Enzo tapes up hull dents with cosmic packing tape and tops off your shield capacitor.',
  },
];

export function getUpgradeCost(g: Game, id: UpgradeId): number | null {
  const def = UPGRADE_DEFS.find((u) => u.id === id);
  if (!def) return null;
  if (id === 'repair') return def.costs[0];
  const lvl = g.upgrades[id];
  if (lvl >= def.maxLevel) return null;
  return def.costs[lvl - 1] ?? null;
}

export function canBuyUpgrade(g: Game, id: UpgradeId): boolean {
  const cost = getUpgradeCost(g, id);
  if (cost === null) return false;
  if (id === 'repair' && g.ship.hp >= g.ship.maxHp) return false;
  return g.pelletCurrency >= cost;
}

export function canAffordAnyUpgrade(g: Game): boolean {
  return UPGRADE_DEFS.some((u) => u.id !== 'repair' && canBuyUpgrade(g, u.id));
}

export function getBeamRange(upgrades: ShipUpgrades): number {
  return upgrades.beam === 3 ? 38 : upgrades.beam === 2 ? 30 : BEAM_RANGE;
}

export function getMaxHp(
  upgrades: ShipUpgrades,
  clearedSectors: SectorId[],
): number {
  const tierHp =
    upgrades.shields === 3 ? 195 : upgrades.shields === 2 ? 145 : 100;
  const sectorBonus =
    (clearedSectors.includes('hay-field') ? 10 : 0) +
    (clearedSectors.includes('dust-bunny-moon') ? 15 : 0);
  return tierHp + sectorBonus;
}

export function getBlasterPower(
  upgrades: ShipUpgrades,
  clearedSectors: SectorId[],
): number {
  const base = upgrades.blaster === 3 ? 12 : upgrades.blaster === 2 ? 11 : 10;
  return base + (clearedSectors.includes('crate-urn') ? 2 : 0);
}

export function buyUpgrade(g: Game, id: UpgradeId): boolean {
  if (!canBuyUpgrade(g, id)) return false;
  const cost = getUpgradeCost(g, id);
  if (cost === null) return false;

  g.pelletCurrency -= cost;
  g.stats.upgradesBought += 1;

  if (id === 'repair') {
    g.ship.hp = Math.min(g.ship.maxHp, g.ship.hp + 55);
    g.events.push({ k: 'upgrade', id: 'repair', level: 1 });
    setBanner(g, 'HULL PATCHED! +55 Shields restored!', 2.6);
    return true;
  }

  g.upgrades[id] += 1;
  const newLevel = g.upgrades[id];

  // Refresh ship stats immediately so effects show on the 3D model and HUD right away
  const newMaxHp = getMaxHp(g.upgrades, g.clearedSectors);
  const hpGain = Math.max(0, newMaxHp - g.ship.maxHp);
  g.ship.maxHp = newMaxHp;
  g.ship.hp =
    id === 'shields' ? newMaxHp : Math.min(newMaxHp, g.ship.hp + hpGain);
  g.ship.blasterPower = getBlasterPower(g.upgrades, g.clearedSectors);

  const def = UPGRADE_DEFS.find((u) => u.id === id);
  g.events.push({ k: 'upgrade', id, level: newLevel });
  setBanner(g, `${def?.name ?? id} upgraded to Lv ${newLevel}!`, 3.0);
  return true;
}

export const SECTORS: readonly SectorDef[] = [
  {
    id: 'hay-field',
    name: 'Hay-Bale Asteroid Field',
    subtitle: 'Sector 01 · Golden Belt',
    description:
      'Drifting golden hay bales surround glowing green alfalfa pellets scattered by Meowthra. Reel in 10 pellets to chart Crate-urn!',
    isBoss: false,
    mapPos: { x: -13, y: 2.4, z: 3 },
    links: ['crate-urn'],
    pelletQuota: 10,
    pelletCount: 18,
    hazardCount: 18,
    theme: 'hay',
    accent: '#7ee787',
    rewardText: 'Unlocks Crate-urn + 4 Bonus Pellets & +10 Max Shields',
  },
  {
    id: 'crate-urn',
    name: 'Crate-urn',
    subtitle: 'Sector 02 · Ringed Cargo Planet',
    description:
      'A ringed planet choked with stolen shipping crates. Weave past tumbling boxes and harvest 12 pellets to boost your Seed-Blaster.',
    isBoss: false,
    mapPos: { x: -3.5, y: 5.5, z: -2.5 },
    links: ['hay-field', 'dust-bunny-moon', 'meowthra-hoard'],
    pelletQuota: 12,
    pelletCount: 20,
    hazardCount: 22,
    theme: 'crates',
    accent: '#f2b84b',
    rewardText: 'Unlocks Dust Bunny Moon + 5 Bonus Pellets & +2 Blaster Power',
  },
  {
    id: 'dust-bunny-moon',
    name: 'The Dust Bunny Moon',
    subtitle: 'Sector 03 · Velvet Orbit',
    description:
      'Swirling lunar dust clouds hide rich Golden Timothy clusters. Gather 14 pellets to stock up for Hangar upgrades before Meowthra.',
    isBoss: false,
    mapPos: { x: 6.2, y: 1.8, z: 2.5 },
    links: ['crate-urn', 'meowthra-hoard'],
    pelletQuota: 14,
    pelletCount: 22,
    hazardCount: 24,
    theme: 'moon',
    accent: '#c4a7ff',
    rewardText: '+6 Bonus Pellets & +15 Max Shields',
  },
  {
    id: 'meowthra-hoard',
    name: "Meowthra's Hoard",
    subtitle: 'Final Node · Crimson Nebula',
    description:
      'Meowthra guards the stolen Golden Timothy in makeshift crate armor. Strip her plates, target weak points, and reclaim the hoard!',
    isBoss: true,
    mapPos: { x: 14.5, y: 5.2, z: -3.2 },
    links: ['crate-urn', 'dust-bunny-moon'],
    pelletQuota: BOSS_PELLET_QUOTA,
    pelletCount: 0,
    hazardCount: 0,
    theme: 'boss',
    accent: '#ff5c6c',
    rewardText: 'Galactic Hay-Master Achievement',
  },
];

export function getSectorDef(id: SectorId): SectorDef {
  const found = SECTORS.find((s) => s.id === id);
  return found ?? SECTORS[0];
}

// Deterministic Mulberry32 PRNG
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

function dist3(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  return Math.hypot(ax - bx, ay - by, az - bz);
}

export function freshSave(): SaveData {
  return {
    version: SAVE_VERSION,
    achievementGalacticHayMaster: false,
    bestScore: 0,
    bestTimeSeconds: null,
    victories: 0,
    totalPelletsLifetime: 0,
    unlockedSectors: ['hay-field'],
    clearedSectors: [],
  };
}

export function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<SaveData>;
    if (!d || d.version !== SAVE_VERSION) return null;
    const validIds = new Set<SectorId>(SECTORS.map((s) => s.id));
    const unlocked: SectorId[] = Array.isArray(d.unlockedSectors)
      ? d.unlockedSectors.filter((id): id is SectorId => validIds.has(id))
      : ['hay-field'];
    if (!unlocked.includes('hay-field')) unlocked.unshift('hay-field');
    const cleared: SectorId[] = Array.isArray(d.clearedSectors)
      ? d.clearedSectors.filter((id): id is SectorId => validIds.has(id))
      : [];
    return {
      version: SAVE_VERSION,
      achievementGalacticHayMaster: Boolean(d.achievementGalacticHayMaster),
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
      victories:
        typeof d.victories === 'number' && Number.isFinite(d.victories)
          ? Math.max(0, Math.round(d.victories))
          : 0,
      totalPelletsLifetime:
        typeof d.totalPelletsLifetime === 'number' &&
        Number.isFinite(d.totalPelletsLifetime)
          ? Math.max(0, Math.round(d.totalPelletsLifetime))
          : 0,
      unlockedSectors: unlocked,
      clearedSectors: cleared,
    };
  } catch {
    return null;
  }
}

export function recordVictory(save: SaveData, g: Game): SaveData {
  const unlocked = new Set<SectorId>([
    ...save.unlockedSectors,
    ...g.unlockedSectors,
  ]);
  const cleared = new Set<SectorId>([
    ...save.clearedSectors,
    ...g.clearedSectors,
    'meowthra-hoard',
  ]);
  const bestTime =
    save.bestTimeSeconds === null
      ? g.stats.timeSeconds
      : Math.min(save.bestTimeSeconds, g.stats.timeSeconds);
  return {
    version: SAVE_VERSION,
    achievementGalacticHayMaster: true,
    bestScore: Math.max(save.bestScore, g.stats.totalScore),
    bestTimeSeconds: Number(bestTime.toFixed(2)),
    victories: save.victories + 1,
    totalPelletsLifetime: save.totalPelletsLifetime + g.stats.pelletsCollected,
    unlockedSectors: [...unlocked],
    clearedSectors: [...cleared],
  };
}

export function computeMissionRank(stats: MissionStats): 'S' | 'A' | 'B' | 'C' {
  let pts = 0;
  if (stats.damageTaken === 0) pts += 3;
  else if (stats.damageTaken <= 40) pts += 2;
  else if (stats.damageTaken <= 80) pts += 1;

  if (stats.pelletsCollected >= 28) pts += 3;
  else if (stats.pelletsCollected >= 18) pts += 2;
  else pts += 1;

  if (stats.timeSeconds <= 150) pts += 2;
  else if (stats.timeSeconds <= 240) pts += 1;

  if (stats.vaultsHacked >= 1) pts += 1;

  if (pts >= 8) return 'S';
  if (pts >= 6) return 'A';
  if (pts >= 4) return 'B';
  return 'C';
}

function makeShip(upgrades: ShipUpgrades, clearedSectors: SectorId[]): Ship {
  const maxHp = getMaxHp(upgrades, clearedSectors);
  const blasterPower = getBlasterPower(upgrades, clearedSectors);
  return {
    x: 0,
    y: 0,
    z: 14,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    hp: maxHp,
    maxHp,
    invuln: 0,
    sinceHit: 99,
    fireCd: 0,
    boostTimer: 0,
    boostCd: 0,
    beamActive: false,
    beamTargetId: null,
    beamSecondaryId: null,
    beamTargetKind: null,
    thrust: 0.25,
    blasterPower,
  };
}

export function newGame(seed = 2026): Game {
  const upgrades: ShipUpgrades = {
    beam: 1,
    blaster: 1,
    shields: 1,
    thrusters: 1,
  };
  return {
    seed,
    rngState: seed | 0,
    state: 'TITLE',
    paused: false,
    currentSector: 'hay-field',
    hoveredSector: null,
    unlockedSectors: ['hay-field'],
    clearedSectors: [],
    sectorPellets: 0,
    totalPellets: 0,
    pelletCurrency: 0,
    upgrades,
    score: 0,
    time: 0,
    stateTime: 0,
    shake: 0,
    hitStop: 0,
    banner: '',
    bannerTimer: 0,
    sectorComplete: false,
    nearVault: false,
    vaultHack: null,
    ship: makeShip(upgrades, []),
    pellets: [],
    hazards: [],
    vault: null,
    projectiles: [],
    boss: null,
    stats: {
      pelletsCollected: 0,
      totalScore: 0,
      timeSeconds: 0,
      damageTaken: 0,
      vaultsHacked: 0,
      sectorsCleared: [],
      armorPlatesRipped: 0,
      upgradesBought: 0,
    },
    unlockedAchievement: false,
    events: [],
    nextId: 1,
  };
}

export function isSectorUnlocked(g: Game, id: SectorId): boolean {
  return g.unlockedSectors.includes(id);
}

function setBanner(g: Game, text: string, duration = 3.2): void {
  g.banner = text;
  g.bannerTimer = duration;
}

function checkUnlocks(g: Game): void {
  if (
    g.clearedSectors.includes('hay-field') &&
    !g.unlockedSectors.includes('crate-urn')
  ) {
    g.unlockedSectors.push('crate-urn');
  }
  if (
    g.clearedSectors.includes('crate-urn') &&
    !g.unlockedSectors.includes('dust-bunny-moon')
  ) {
    g.unlockedSectors.push('dust-bunny-moon');
  }
  if (
    (g.totalPellets >= BOSS_PELLET_QUOTA ||
      g.clearedSectors.includes('dust-bunny-moon')) &&
    !g.unlockedSectors.includes('meowthra-hoard')
  ) {
    g.unlockedSectors.push('meowthra-hoard');
    g.events.push({ k: 'boss-unlock' });
    setBanner(g, "MEOWTHRA'S HOARD UNLOCKED ON GALAXY MAP!", 4.5);
  }
}

export function startGame(g: Game): void {
  g.state = 'GALAXY_MAP';
  g.stateTime = 0;
  g.paused = false;
  g.events = [];
  setBanner(
    g,
    'Pick a star sector or visit the Hangar Workshop to upgrade The Sunflower Seed',
    3.8,
  );
}

export function openGalaxyMap(g: Game): void {
  g.state = 'GALAXY_MAP';
  g.stateTime = 0;
  g.paused = false;
  g.vaultHack = null;
  g.projectiles = [];
  g.events = [];
}

export function hoverSector(g: Game, id: SectorId | null): void {
  g.hoveredSector = id;
}

export function selectSector(g: Game, id: SectorId): boolean {
  if (!isSectorUnlocked(g, id)) return false;
  g.currentSector = id;
  g.stateTime = 0;
  g.paused = false;
  g.vaultHack = null;
  g.projectiles = [];
  g.events = [];

  if (id === 'meowthra-hoard') {
    enterBossFight(g);
  } else {
    enterExploration(g, id);
  }
  return true;
}

function enterExploration(g: Game, id: SectorId): void {
  const def = getSectorDef(id);
  g.state = 'EXPLORING';
  g.sectorPellets = 0;
  g.sectorComplete = g.clearedSectors.includes(id);
  g.ship = makeShip(g.upgrades, g.clearedSectors);
  g.boss = null;
  g.pellets = [];
  g.hazards = [];
  g.projectiles = [];

  for (let i = 0; i < def.pelletCount; i++) {
    const golden = i % 5 === 4;
    const spreadZ = rngRange(g, FIELD_BOUNDS.zMin + 6, FIELD_BOUNDS.zMax - 14);
    const spreadX = rngRange(g, -FIELD_BOUNDS.x * 0.78, FIELD_BOUNDS.x * 0.78);
    const spreadY = rngRange(g, -7.5, 7.5);
    g.pellets.push({
      id: g.nextId++,
      x: spreadX,
      y: spreadY,
      z: spreadZ,
      vx: rngRange(g, -0.5, 0.5),
      vy: rngRange(g, -0.25, 0.25),
      vz: rngRange(g, -0.4, 0.4),
      radius: golden ? 1.15 : 0.9,
      value: golden ? 2 : 1,
      golden,
      collected: false,
      reeled: false,
      spin: rngRange(g, 0, Math.PI * 2),
    });
  }

  const hazardKind: Hazard['kind'] =
    def.theme === 'crates'
      ? 'crate'
      : def.theme === 'moon'
        ? 'dust-bunny'
        : 'hay-bale';
  for (let i = 0; i < def.hazardCount; i++) {
    let hx = 0;
    let hy = 0;
    let hz = 0;
    for (let tries = 0; tries < 10; tries++) {
      hx = rngRange(g, -FIELD_BOUNDS.x * 0.85, FIELD_BOUNDS.x * 0.85);
      hy = rngRange(g, -9.5, 9.5);
      hz = rngRange(g, FIELD_BOUNDS.zMin + 4, FIELD_BOUNDS.zMax - 16);
      if (dist3(hx, hy, hz, 0, 0, 14) > 13) break;
    }
    const radius = rngRange(g, 2.0, 3.6);
    g.hazards.push({
      id: g.nextId++,
      kind: hazardKind,
      x: hx,
      y: hy,
      z: hz,
      vx: rngRange(g, -2.2, 2.2),
      vy: rngRange(g, -0.7, 0.7),
      vz: rngRange(g, -1.6, 1.6),
      rx: rngRange(g, 0, Math.PI * 2),
      ry: rngRange(g, 0, Math.PI * 2),
      rz: rngRange(g, 0, Math.PI * 2),
      vrx: rngRange(g, -0.8, 0.8),
      vry: rngRange(g, -0.9, 0.9),
      radius,
      hp: Math.round(radius * 10),
      alive: true,
    });
  }

  g.vault = {
    id: g.nextId++,
    x: rngRange(g, -16, 16),
    y: rngRange(g, -3, 3.5),
    z: rngRange(g, -32, -16),
    radius: 2.4,
    hacked: false,
    spin: 0,
  };

  setBanner(g, `${def.name} — Reel in ${def.pelletQuota} Hay Pellets!`, 3.6);
}

function enterBossFight(g: Game): void {
  g.state = 'BOSS_FIGHT';
  g.ship = makeShip(g.upgrades, g.clearedSectors);
  g.ship.x = 0;
  g.ship.y = 0;
  g.ship.z = 16;
  g.pellets = [];
  g.hazards = [];
  g.vault = null;
  g.projectiles = [];

  g.boss = {
    x: 0,
    y: 1.5,
    z: -24,
    hp: 340,
    maxHp: 340,
    phase: 1,
    attack: 'idle',
    attackTimer: 1.6,
    telegraphTimer: 0,
    swipeSide: 1,
    hitFlash: 0,
    roarTimer: 0,
    defeated: false,
    plates: [
      {
        id: g.nextId++,
        slot: 'chest',
        ox: 0,
        oy: -0.6,
        oz: 4.8,
        hp: 36,
        maxHp: 36,
        cracked: false,
        detached: false,
        yankProgress: 0,
      },
      {
        id: g.nextId++,
        slot: 'left-shoulder',
        ox: -5.5,
        oy: 1.6,
        oz: 2.4,
        hp: 32,
        maxHp: 32,
        cracked: false,
        detached: false,
        yankProgress: 0,
      },
      {
        id: g.nextId++,
        slot: 'right-shoulder',
        ox: 5.5,
        oy: 1.6,
        oz: 2.4,
        hp: 32,
        maxHp: 32,
        cracked: false,
        detached: false,
        yankProgress: 0,
      },
      {
        id: g.nextId++,
        slot: 'crown',
        ox: 0,
        oy: 6.1,
        oz: 1.6,
        hp: 30,
        maxHp: 30,
        cracked: false,
        detached: false,
        yankProgress: 0,
      },
    ],
    weakPoints: [
      {
        id: g.nextId++,
        slot: 'collar',
        ox: 0,
        oy: 0.3,
        oz: 5.2,
        radius: 2.4,
        active: false,
        hitFlash: 0,
      },
      {
        id: g.nextId++,
        slot: 'left-ear',
        ox: -3.6,
        oy: 6.7,
        oz: 1.4,
        radius: 2.1,
        active: false,
        hitFlash: 0,
      },
      {
        id: g.nextId++,
        slot: 'right-ear',
        ox: 3.6,
        oy: 6.7,
        oz: 1.4,
        radius: 2.1,
        active: false,
        hitFlash: 0,
      },
    ],
  };

  setBanner(g, 'WARNING: MEOWTHRA, THE FELINE HOARDER APPROACHES!', 4.2);
}

export function retryCurrentStage(g: Game): void {
  selectSector(g, g.currentSector);
}

export function openVaultHack(g: Game): boolean {
  if (g.state !== 'EXPLORING' || !g.vault || g.vault.hacked || g.vaultHack)
    return false;
  const d = dist3(
    g.ship.x,
    g.ship.y,
    g.ship.z,
    g.vault.x,
    g.vault.y,
    g.vault.z,
  );
  if (d > VAULT_RANGE) return false;
  g.vaultHack = makeVaultStage(g, 0, 3);
  g.events.push({ k: 'vault-open' });
  return true;
}

function makeVaultStage(
  g: Game,
  stage: number,
  attemptsLeft: number,
): VaultHackState {
  const width = 0.28 - stage * 0.045;
  const zoneStart = rngRange(g, 0.16, 0.84 - width);
  return {
    stage,
    cursor: 0.05,
    dir: 1,
    speed: 0.95 + stage * 0.35,
    zoneStart,
    zoneEnd: zoneStart + width,
    attemptsLeft,
    feedback: `Lock ${stage + 1} of 3 — Tap LOCK inside the emerald band!`,
    completed: false,
    failed: false,
  };
}

export function stepVaultHack(g: Game, dt: number): void {
  const vh = g.vaultHack;
  if (!vh || vh.completed || vh.failed) return;
  vh.cursor += vh.dir * vh.speed * dt;
  if (vh.cursor >= 1) {
    vh.cursor = 1;
    vh.dir = -1;
  } else if (vh.cursor <= 0) {
    vh.cursor = 0;
    vh.dir = 1;
  }
}

export function triggerVaultLock(
  g: Game,
): 'hit' | 'win' | 'miss' | 'fail' | 'none' {
  const vh = g.vaultHack;
  if (!vh || vh.completed || vh.failed) return 'none';
  const hit = vh.cursor >= vh.zoneStart && vh.cursor <= vh.zoneEnd;
  if (hit) {
    if (vh.stage >= 2) {
      vh.completed = true;
      vh.feedback = 'VAULT CRACKED! +6 Hay Pellets & +35 Shields!';
      if (g.vault) g.vault.hacked = true;
      const bonus = 6;
      g.sectorPellets += bonus;
      g.totalPellets += bonus;
      g.pelletCurrency += bonus;
      g.stats.pelletsCollected += bonus;
      g.stats.vaultsHacked += 1;
      g.score += 350;
      g.stats.totalScore = g.score;
      g.ship.hp = Math.min(g.ship.maxHp, g.ship.hp + 35);
      g.events.push({ k: 'vault-win', bonus });
      checkSectorQuota(g);
      checkUnlocks(g);
      return 'win';
    }
    const next = makeVaultStage(g, vh.stage + 1, vh.attemptsLeft);
    next.feedback = `Lock ${vh.stage + 1} cracked! Align Lock ${vh.stage + 2} of 3!`;
    g.vaultHack = next;
    return 'hit';
  }
  vh.attemptsLeft -= 1;
  g.events.push({ k: 'vault-miss' });
  if (vh.attemptsLeft <= 0) {
    vh.failed = true;
    vh.feedback = 'Signal scrambled! Back away and try again later.';
    return 'fail';
  }
  vh.feedback = `Missed! ${vh.attemptsLeft} ${vh.attemptsLeft === 1 ? 'try' : 'tries'} left.`;
  return 'miss';
}

export function closeVaultHack(g: Game): void {
  g.vaultHack = null;
}

function checkSectorQuota(g: Game): void {
  if (g.state !== 'EXPLORING') return;
  const def = getSectorDef(g.currentSector);
  if (!g.sectorComplete && g.sectorPellets >= def.pelletQuota) {
    g.sectorComplete = true;
    if (!g.clearedSectors.includes(g.currentSector)) {
      g.clearedSectors.push(g.currentSector);
      if (!g.stats.sectorsCleared.includes(g.currentSector)) {
        g.stats.sectorsCleared.push(g.currentSector);
      }
      const bonusPellets =
        g.currentSector === 'hay-field'
          ? 4
          : g.currentSector === 'crate-urn'
            ? 5
            : 6;
      g.pelletCurrency += bonusPellets;
      g.score += 500;
      g.stats.totalScore = g.score;
      const newMax = getMaxHp(g.upgrades, g.clearedSectors);
      const hpDiff = Math.max(0, newMax - g.ship.maxHp);
      g.ship.maxHp = newMax;
      g.ship.hp = Math.min(g.ship.maxHp, g.ship.hp + hpDiff + 20);
      g.ship.blasterPower = getBlasterPower(g.upgrades, g.clearedSectors);
    }
    g.events.push({ k: 'sector-clear', sector: g.currentSector });
    setBanner(
      g,
      `SECTOR CLEARED! ${def.rewardText} — Visit Hangar Upgrades on Galaxy Map [G]!`,
      4.8,
    );
  }
}

function damagePlayer(g: Game, amount: number): void {
  if (
    g.ship.invuln > 0 ||
    (g.state !== 'EXPLORING' && g.state !== 'BOSS_FIGHT')
  )
    return;
  g.ship.hp = Math.max(0, g.ship.hp - amount);
  g.ship.invuln = 1.25;
  g.ship.sinceHit = 0;
  g.shake = Math.min(1, g.shake + 0.55);
  g.stats.damageTaken += amount;
  g.events.push({
    k: 'hit-player',
    x: g.ship.x,
    y: g.ship.y,
    z: g.ship.z,
    damage: amount,
  });
  if (g.ship.hp <= 0) {
    g.state = 'GAME_OVER';
    g.stateTime = 0;
    g.events.push({ k: 'gameover' });
    setBanner(g, 'The Sunflower Seed shields failed!', 4);
  }
}

function fireSeedBlaster(g: Game, inp: InputState): void {
  const s = g.ship;
  if (s.fireCd > 0) return;

  const tier = g.upgrades.blaster;
  const baseCd = tier === 3 ? 0.14 : tier === 2 ? 0.17 : 0.2;
  s.fireCd = g.state === 'BOSS_FIGHT' ? baseCd * 0.88 : baseCd;

  let dx = -Math.sin(s.yaw) + inp.aimX * 0.42;
  let dy = Math.sin(s.pitch) + inp.aimY * 0.36;
  let dz = -Math.cos(s.yaw);

  if (g.state === 'BOSS_FIGHT' && g.boss) {
    const b = g.boss;
    const tx = b.x - s.x;
    const ty = b.y + 1.0 - s.y;
    const tz = b.z - s.z;
    const len = Math.hypot(tx, ty, tz) || 1;
    dx = dx * 0.45 + (tx / len) * 0.55;
    dy = dy * 0.45 + (ty / len) * 0.55;
    dz = dz * 0.45 + (tz / len) * 0.55;
  }

  const len = Math.hypot(dx, dy, dz) || 1;
  const fx = dx / len;
  const fy = dy / len;
  const fz = dz / len;
  const speed = 74;

  const spawnBolt = (ox: number, spreadX: number) => {
    const bdx = fx + spreadX;
    const blen = Math.hypot(bdx, fy, fz) || 1;
    g.projectiles.push({
      id: g.nextId++,
      mine: true,
      kind: 'seed',
      x: s.x + ox + (bdx / blen) * 2.3,
      y: s.y + (fy / blen) * 2.1,
      z: s.z + (fz / blen) * 2.3,
      vx: (bdx / blen) * speed,
      vy: (fy / blen) * speed,
      vz: (fz / blen) * speed,
      radius: tier >= 3 ? 0.85 : 0.75,
      damage: s.blasterPower,
      ttl: 1.4,
    });
  };

  if (tier === 1) {
    spawnBolt(0, 0);
  } else if (tier === 2) {
    // Twin wing-pod blasters!
    spawnBolt(-1.55, 0);
    spawnBolt(1.55, 0);
  } else {
    // Lv 3: Tri-Spread Golden Sun-Cannon!
    spawnBolt(0, 0);
    spawnBolt(-1.75, -0.09);
    spawnBolt(1.75, 0.09);
  }

  g.events.push({ k: 'shoot', x: s.x, y: s.y, z: s.z });
}

function updateShip(g: Game, inp: InputState, dt: number): void {
  const s = g.ship;
  const inBoss = g.state === 'BOSS_FIGHT';
  const thrTier = g.upgrades.thrusters;
  const speedMult = thrTier === 3 ? 1.36 : thrTier === 2 ? 1.18 : 1.0;

  if (s.boostCd > 0) s.boostCd = Math.max(0, s.boostCd - dt);
  if (s.boostTimer > 0) s.boostTimer = Math.max(0, s.boostTimer - dt);

  // Trigger Sunburst Boost Dash
  if (inp.boost && s.boostCd <= 0) {
    s.boostTimer = 0.36;
    s.boostCd = thrTier === 3 ? 1.5 : thrTier === 2 ? 2.2 : 3.2;
    s.invuln = Math.max(s.invuln, 0.38);
    g.events.push({ k: 'boost', x: s.x, y: s.y, z: s.z });
  }

  const boostMult = s.boostTimer > 0 ? 1.85 : 1.0;
  const maxLat = (inBoss ? 22 : 24) * speedMult * boostMult;
  const maxVert = (inBoss ? 15 : 16) * speedMult * boostMult;
  const maxFwd = (inBoss ? 16 : 28) * speedMult * boostMult;

  const targetVx = clamp(inp.steerX + inp.aimX * 0.35, -1, 1) * maxLat;
  const targetVy = clamp(inp.climbY + inp.aimY * 0.35, -1, 1) * maxVert;
  const targetVz = -clamp(inp.thrustZ, -1, 1) * maxFwd;

  const accel = (thrTier === 3 ? 9.5 : thrTier === 2 ? 8.5 : 7.5) * boostMult;
  s.vx += (targetVx - s.vx) * Math.min(1, accel * dt);
  s.vy += (targetVy - s.vy) * Math.min(1, accel * dt);
  s.vz += (targetVz - s.vz) * Math.min(1, accel * dt);

  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;

  const b = inBoss ? BOSS_BOUNDS : FIELD_BOUNDS;
  if (s.x < -b.x) {
    s.x = -b.x;
    s.vx = Math.max(0, s.vx);
  } else if (s.x > b.x) {
    s.x = b.x;
    s.vx = Math.min(0, s.vx);
  }
  if (s.y < -b.y) {
    s.y = -b.y;
    s.vy = Math.max(0, s.vy);
  } else if (s.y > b.y) {
    s.y = b.y;
    s.vy = Math.min(0, s.vy);
  }
  if (s.z < b.zMin) {
    s.z = b.zMin;
    s.vz = Math.max(0, s.vz);
  } else if (s.z > b.zMax) {
    s.z = b.zMax;
    s.vz = Math.min(0, s.vz);
  }

  const targetRoll = -clamp(s.vx / Math.max(1, maxLat), -1, 1) * 0.62;
  const targetYaw = -clamp(s.vx / Math.max(1, maxLat), -1, 1) * 0.24;
  const targetPitch = clamp(s.vy / Math.max(1, maxVert), -1, 1) * 0.32;
  s.roll += (targetRoll - s.roll) * Math.min(1, 9 * dt);
  s.yaw += (targetYaw - s.yaw) * Math.min(1, 8 * dt);
  s.pitch += (targetPitch - s.pitch) * Math.min(1, 8 * dt);
  s.thrust = clamp(
    (s.boostTimer > 0 ? 1 : 0.28) + Math.hypot(s.vx, s.vy, s.vz) / 30,
    0.2,
    1,
  );

  if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);
  if (s.fireCd > 0) s.fireCd = Math.max(0, s.fireCd - dt);

  // Fluff-Tech Shield Generator Lv 2+ passive recharge after 3.5s out of danger
  s.sinceHit += dt;
  if (
    g.upgrades.shields >= 2 &&
    s.sinceHit >= 3.5 &&
    s.hp > 0 &&
    s.hp < s.maxHp
  ) {
    const rate = g.upgrades.shields === 3 ? 6.5 : 3.2;
    s.hp = Math.min(s.maxHp, s.hp + rate * dt);
  }
}

function stepExploring(g: Game, inp: InputState, dt: number): void {
  if (g.vaultHack) {
    stepVaultHack(g, dt);
    return;
  }

  updateShip(g, inp, dt);
  const s = g.ship;

  if (inp.fire) fireSeedBlaster(g, inp);

  g.nearVault = false;
  if (g.vault && !g.vault.hacked) {
    g.vault.spin += dt * 1.1;
    const vd = dist3(s.x, s.y, s.z, g.vault.x, g.vault.y, g.vault.z);
    if (vd <= VAULT_RANGE) {
      g.nearVault = true;
      if (inp.interact) {
        openVaultHack(g);
        return;
      }
    }
  }

  // Tractor Beam with upgrade scaling (Lv 3 can reel 2 pellets simultaneously!)
  const prevTarget = s.beamTargetId;
  s.beamActive = inp.beam;
  s.beamTargetId = null;
  s.beamSecondaryId = null;
  s.beamTargetKind = null;

  const beamRange = getBeamRange(g.upgrades);
  const pullSpeed =
    g.upgrades.beam === 3 ? 56 : g.upgrades.beam === 2 ? 42 : 28;

  if (inp.beam) {
    const candidates: { pellet: Pellet; d: number }[] = [];
    for (const p of g.pellets) {
      if (p.collected) continue;
      const d = dist3(s.x, s.y, s.z, p.x, p.y, p.z);
      if (d < beamRange) candidates.push({ pellet: p, d });
    }
    candidates.sort((a, b) => a.d - b.d);

    const maxTargets = g.upgrades.beam >= 3 ? 2 : 1;
    const locked = candidates.slice(0, maxTargets);

    if (locked.length > 0) {
      const first = locked[0].pellet;
      s.beamTargetId = first.id;
      s.beamTargetKind = 'pellet';
      if (locked[1]) s.beamSecondaryId = locked[1].pellet.id;
      if (prevTarget !== first.id) {
        g.events.push({ k: 'beam-lock', x: first.x, y: first.y, z: first.z });
      }
      for (const { pellet } of locked) {
        pellet.reeled = true;
        const dx = s.x - pellet.x;
        const dy = s.y - pellet.y;
        const dz = s.z - pellet.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        pellet.vx += ((dx / d) * pullSpeed - pellet.vx) * Math.min(1, 9 * dt);
        pellet.vy += ((dy / d) * pullSpeed - pellet.vy) * Math.min(1, 9 * dt);
        pellet.vz += ((dz / d) * pullSpeed - pellet.vz) * Math.min(1, 9 * dt);
      }
    } else if (g.nearVault && g.vault) {
      s.beamTargetId = g.vault.id;
      s.beamTargetKind = 'vault';
    }
  }

  for (const p of g.pellets) {
    if (p.collected) continue;
    p.spin += dt * 2.4;
    if (s.beamTargetId !== p.id && s.beamSecondaryId !== p.id) {
      p.reeled = false;
      p.vx *= 1 - Math.min(1, 1.2 * dt);
      p.vy *= 1 - Math.min(1, 1.2 * dt);
      p.vz *= 1 - Math.min(1, 1.2 * dt);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt + Math.sin(g.time * 2 + p.id) * 0.25 * dt;
    p.z += p.vz * dt;

    if (Math.abs(p.x) > FIELD_BOUNDS.x - 2) p.vx *= -1;
    if (Math.abs(p.y) > FIELD_BOUNDS.y - 3) p.vy *= -1;
    if (p.z < FIELD_BOUNDS.zMin + 2 || p.z > FIELD_BOUNDS.zMax - 2) p.vz *= -1;

    const d = dist3(s.x, s.y, s.z, p.x, p.y, p.z);
    if (d < p.radius + 2.45) {
      p.collected = true;
      g.sectorPellets += p.value;
      g.totalPellets += p.value;
      g.pelletCurrency += p.value;
      g.stats.pelletsCollected += p.value;
      const pts = p.golden ? 200 : 100;
      g.score += pts;
      g.stats.totalScore = g.score;
      g.events.push({
        k: 'pellet',
        x: p.x,
        y: p.y,
        z: p.z,
        value: p.value,
        golden: p.golden,
      });
      checkSectorQuota(g);
      checkUnlocks(g);
    }
  }

  for (const h of g.hazards) {
    if (!h.alive) continue;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    h.z += h.vz * dt;
    h.rx += h.vrx * dt;
    h.ry += h.vry * dt;

    if (h.x < -FIELD_BOUNDS.x) h.x = FIELD_BOUNDS.x;
    else if (h.x > FIELD_BOUNDS.x) h.x = -FIELD_BOUNDS.x;
    if (h.y < -FIELD_BOUNDS.y + 2) h.vy = Math.abs(h.vy);
    else if (h.y > FIELD_BOUNDS.y - 2) h.vy = -Math.abs(h.vy);
    if (h.z < FIELD_BOUNDS.zMin) h.z = FIELD_BOUNDS.zMax - 4;
    else if (h.z > FIELD_BOUNDS.zMax) h.z = FIELD_BOUNDS.zMin + 4;

    const d = dist3(s.x, s.y, s.z, h.x, h.y, h.z);
    if (d < h.radius + 1.55) {
      const nx = (s.x - h.x) / (d || 1);
      const ny = (s.y - h.y) / (d || 1);
      const nz = (s.z - h.z) / (d || 1);
      s.vx += nx * 16;
      s.vy += ny * 12;
      s.vz += nz * 16;
      damagePlayer(g, 18);
    }
  }

  stepProjectiles(g, dt);
}

function stepBossFight(g: Game, inp: InputState, dt: number): void {
  const b = g.boss;
  if (!b || b.defeated) return;

  updateShip(g, inp, dt);
  const s = g.ship;

  if (inp.fire) fireSeedBlaster(g, inp);

  const moveSpeed = b.phase === 2 ? 1.35 : 0.82;
  const targetX = Math.sin(g.stateTime * moveSpeed) * (b.phase === 2 ? 14 : 10);
  const targetY =
    1.6 + Math.cos(g.stateTime * moveSpeed * 1.3) * (b.phase === 2 ? 4.2 : 2.5);
  b.x += (targetX - b.x) * Math.min(1, 3.2 * dt);
  b.y += (targetY - b.y) * Math.min(1, 3.2 * dt);

  if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 3.5);
  if (b.roarTimer > 0) b.roarTimer = Math.max(0, b.roarTimer - dt);
  for (const wp of b.weakPoints) {
    if (wp.hitFlash > 0) wp.hitFlash = Math.max(0, wp.hitFlash - dt * 3.5);
  }

  s.beamActive = inp.beam;
  s.beamTargetId = null;
  s.beamSecondaryId = null;
  s.beamTargetKind = null;
  const yankSpeed =
    g.upgrades.beam === 3 ? 3.0 : g.upgrades.beam === 2 ? 2.2 : 1.6;
  const beamRange = getBeamRange(g.upgrades);

  if (inp.beam) {
    let targetPlate: BossArmorPlate | null = null;
    for (const pl of b.plates) {
      if (pl.detached || !pl.cracked) continue;
      targetPlate = pl;
      break;
    }
    if (targetPlate) {
      s.beamTargetId = targetPlate.id;
      s.beamTargetKind = 'armor';
      targetPlate.yankProgress += dt * yankSpeed;
      if (targetPlate.yankProgress >= 1) {
        detachArmorPlate(g, b, targetPlate);
      }
    } else {
      let bestPellet: Pellet | null = null;
      let bestDist = beamRange + 14;
      for (const p of g.pellets) {
        if (p.collected) continue;
        const d = dist3(s.x, s.y, s.z, p.x, p.y, p.z);
        if (d < bestDist) {
          bestDist = d;
          bestPellet = p;
        }
      }
      if (bestPellet) {
        s.beamTargetId = bestPellet.id;
        s.beamTargetKind = 'pellet';
        bestPellet.reeled = true;
        const dx = s.x - bestPellet.x;
        const dy = s.y - bestPellet.y;
        const dz = s.z - bestPellet.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        bestPellet.vx = (dx / d) * 36;
        bestPellet.vy = (dy / d) * 36;
        bestPellet.vz = (dz / d) * 36;
      }
    }
  }

  for (const p of g.pellets) {
    if (p.collected) continue;
    p.spin += dt * 2.8;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (dist3(s.x, s.y, s.z, p.x, p.y, p.z) < p.radius + 2.6) {
      p.collected = true;
      g.totalPellets += p.value;
      g.pelletCurrency += p.value;
      g.stats.pelletsCollected += p.value;
      g.score += 150;
      g.stats.totalScore = g.score;
      s.hp = Math.min(s.maxHp, s.hp + 16);
      g.events.push({
        k: 'pellet',
        x: p.x,
        y: p.y,
        z: p.z,
        value: p.value,
        golden: p.golden,
      });
    }
  }

  if (b.telegraphTimer > 0) {
    b.telegraphTimer -= dt;
    if (b.telegraphTimer <= 0) {
      executeBossAttack(g, b);
    }
  } else {
    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      const roll = nextRng(g);
      if (b.phase === 1) {
        b.attack = roll < 0.58 ? 'crate-barrage' : 'paw-swipe';
      } else {
        b.attack =
          roll < 0.36
            ? 'crate-barrage'
            : roll < 0.68
              ? 'hairball-spiral'
              : 'paw-swipe';
      }
      b.swipeSide = nextRng(g) < 0.5 ? -1 : 1;
      b.telegraphTimer = b.phase === 2 ? 0.72 : 0.95;
      g.events.push({ k: 'boss-telegraph', attack: b.attack });
    }
  }

  stepProjectiles(g, dt);
}

function executeBossAttack(g: Game, b: MeowthraBoss): void {
  const s = g.ship;
  if (b.attack === 'crate-barrage') {
    const count = b.phase === 2 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 5.2;
      const tx = s.x + spread;
      const ty = s.y + rngRange(g, -2.5, 2.5);
      const tz = s.z;
      const dx = tx - b.x;
      const dy = ty - b.y;
      const dz = tz - b.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const speed = b.phase === 2 ? 33 : 26;
      g.projectiles.push({
        id: g.nextId++,
        mine: false,
        kind: 'crate',
        x: b.x + spread * 0.4,
        y: b.y + 0.5,
        z: b.z + 5,
        vx: (dx / len) * speed,
        vy: (dy / len) * speed,
        vz: (dz / len) * speed,
        radius: 1.75,
        damage: 16,
        ttl: 3.5,
      });
    }
    b.attackTimer = b.phase === 2 ? 1.5 : 2.1;
  } else if (b.attack === 'paw-swipe') {
    const baseSide = b.swipeSide * 7;
    for (let i = 0; i < 5; i++) {
      const ox = baseSide + (i - 2) * 3.8;
      const oy = s.y + (i - 2) * 0.9;
      g.projectiles.push({
        id: g.nextId++,
        mine: false,
        kind: 'swipe-wave',
        x: b.x + ox * 0.5,
        y: oy,
        z: b.z + 6,
        vx: (ox - b.x * 0.2) * 0.25,
        vy: 0,
        vz: b.phase === 2 ? 38 : 30,
        radius: 1.9,
        damage: 20,
        ttl: 2.6,
      });
    }
    g.shake = Math.min(1, g.shake + 0.25);
    b.attackTimer = b.phase === 2 ? 1.6 : 2.3;
  } else if (b.attack === 'hairball-spiral') {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + g.stateTime;
      g.projectiles.push({
        id: g.nextId++,
        mine: false,
        kind: 'hairball',
        x: b.x + Math.cos(ang) * 3.5,
        y: b.y + Math.sin(ang) * 3.5,
        z: b.z + 5,
        vx: Math.cos(ang) * 11,
        vy: Math.sin(ang) * 8.5,
        vz: 27,
        radius: 1.45,
        damage: 14,
        ttl: 3.2,
      });
    }
    b.attackTimer = 1.65;
  }
  b.attack = 'idle';
}

function detachArmorPlate(
  g: Game,
  b: MeowthraBoss,
  plate: BossArmorPlate,
): void {
  if (plate.detached) return;
  plate.detached = true;
  plate.hp = 0;
  g.stats.armorPlatesRipped += 1;
  g.score += 300;
  g.stats.totalScore = g.score;
  const px = b.x + plate.ox;
  const py = b.y + plate.oy;
  const pz = b.z + plate.oz;
  g.events.push({ k: 'armor-rip', x: px, y: py, z: pz, slot: plate.slot });
  setBanner(
    g,
    `CRATE ARMOR RIPPED OFF (${plate.slot.replace('-', ' ').toUpperCase()})!`,
    2.6,
  );

  for (let i = 0; i < 2; i++) {
    g.pellets.push({
      id: g.nextId++,
      x: px + (i === 0 ? -2 : 2),
      y: py,
      z: pz + 2,
      vx: rngRange(g, -2.5, 2.5),
      vy: rngRange(g, -1, 1),
      vz: 8.5,
      radius: 1.1,
      value: 2,
      golden: true,
      collected: false,
      reeled: false,
      spin: 0,
    });
  }

  damageBoss(g, b, 28, px, py, pz, true);
}

function damageBoss(
  g: Game,
  b: MeowthraBoss,
  amount: number,
  hx: number,
  hy: number,
  hz: number,
  crit: boolean,
): void {
  if (b.defeated) return;
  b.hp = Math.max(0, b.hp - amount);
  b.hitFlash = 1;
  g.score += crit ? 60 : 25;
  g.stats.totalScore = g.score;
  g.events.push({ k: 'boss-hit', x: hx, y: hy, z: hz, crit });
  if (crit) {
    g.shake = Math.min(1, g.shake + 0.35);
    g.hitStop = 0.04;
  }

  if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
    b.phase = 2;
    b.roarTimer = 1.4;
    g.shake = 0.85;
    for (const wp of b.weakPoints) wp.active = true;
    g.events.push({ k: 'boss-phase2' });
    setBanner(
      g,
      'PHASE 2: MEOWTHRA ENRAGED — AIM FOR THE GLOWING WEAK POINTS!',
      4.2,
    );
  }

  if (b.hp <= 0) {
    b.defeated = true;
    if (!g.clearedSectors.includes('meowthra-hoard')) {
      g.clearedSectors.push('meowthra-hoard');
      if (!g.stats.sectorsCleared.includes('meowthra-hoard')) {
        g.stats.sectorsCleared.push('meowthra-hoard');
      }
    }
    g.score += 2000;
    g.stats.totalScore = g.score;
    g.stats.timeSeconds = g.time;
    g.unlockedAchievement = true;
    g.state = 'VICTORY';
    g.stateTime = 0;
    g.projectiles = [];
    g.events.push({ k: 'victory' });
    setBanner(g, 'MEOWTHRA DEFEATED! GOLDEN TIMOTHY RECLAIMED!', 5);
  }
}

function stepProjectiles(g: Game, dt: number): void {
  const s = g.ship;
  const keep: Projectile[] = [];

  for (const pr of g.projectiles) {
    pr.ttl -= dt;
    if (pr.ttl <= 0) continue;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.z += pr.vz * dt;

    let hit = false;

    if (pr.mine) {
      if (g.state === 'EXPLORING') {
        for (const h of g.hazards) {
          if (!h.alive) continue;
          if (dist3(pr.x, pr.y, pr.z, h.x, h.y, h.z) < h.radius + pr.radius) {
            h.hp -= pr.damage;
            hit = true;
            if (h.hp <= 0) {
              h.alive = false;
              g.score += 80;
              g.stats.totalScore = g.score;
              g.events.push({ k: 'hazard-break', x: h.x, y: h.y, z: h.z });
              g.pellets.push({
                id: g.nextId++,
                x: h.x,
                y: h.y,
                z: h.z,
                vx: rngRange(g, -1, 1),
                vy: rngRange(g, -0.5, 0.5),
                vz: rngRange(g, -1, 1),
                radius: 0.95,
                value: 1,
                golden: false,
                collected: false,
                reeled: false,
                spin: 0,
              });
            }
            break;
          }
        }
      } else if (g.state === 'BOSS_FIGHT' && g.boss && !g.boss.defeated) {
        const b = g.boss;

        for (const other of g.projectiles) {
          if (other.mine || other.kind !== 'crate' || other.ttl <= 0) continue;
          if (
            dist3(pr.x, pr.y, pr.z, other.x, other.y, other.z) <
            pr.radius + other.radius
          ) {
            other.ttl = 0;
            hit = true;
            g.score += 40;
            g.stats.totalScore = g.score;
            g.events.push({
              k: 'hazard-break',
              x: other.x,
              y: other.y,
              z: other.z,
            });
            break;
          }
        }

        if (!hit && b.phase === 2) {
          for (const wp of b.weakPoints) {
            if (!wp.active) continue;
            const wx = b.x + wp.ox;
            const wy = b.y + wp.oy;
            const wz = b.z + wp.oz;
            if (
              dist3(pr.x, pr.y, pr.z, wx, wy, wz) <
              wp.radius + pr.radius + 0.8
            ) {
              wp.hitFlash = 1;
              hit = true;
              damageBoss(g, b, pr.damage * 2, wx, wy, wz, true);
              break;
            }
          }
        }

        if (!hit) {
          for (const pl of b.plates) {
            if (pl.detached) continue;
            const px = b.x + pl.ox;
            const py = b.y + pl.oy;
            const pz = b.z + pl.oz;
            if (dist3(pr.x, pr.y, pr.z, px, py, pz) < 3.4 + pr.radius) {
              pl.hp -= pr.damage;
              hit = true;
              if (!pl.cracked && pl.hp <= pl.maxHp * 0.5) {
                pl.cracked = true;
                g.events.push({ k: 'armor-crack', slot: pl.slot });
                setBanner(
                  g,
                  'ARMOR CRACKED! Hold [E / Right-Click] Tractor Beam to rip it off!',
                  3.2,
                );
              }
              if (pl.hp <= 0) {
                detachArmorPlate(g, b, pl);
              } else {
                damageBoss(
                  g,
                  b,
                  Math.round(pr.damage * 0.6),
                  px,
                  py,
                  pz,
                  false,
                );
              }
              break;
            }
          }
        }

        if (
          !hit &&
          dist3(pr.x, pr.y, pr.z, b.x, b.y + 1.2, b.z) < 7.2 + pr.radius
        ) {
          hit = true;
          const remainingArmor = b.plates.filter((p) => !p.detached).length;
          const mult = remainingArmor > 0 ? 0.75 : 1.25;
          damageBoss(
            g,
            b,
            Math.max(4, Math.round(pr.damage * mult)),
            pr.x,
            pr.y,
            pr.z,
            remainingArmor === 0,
          );
        }
      }
    } else {
      if (dist3(pr.x, pr.y, pr.z, s.x, s.y, s.z) < pr.radius + 1.65) {
        hit = true;
        damagePlayer(g, pr.damage);
      }
    }

    if (!hit && pr.ttl > 0) keep.push(pr);
  }

  g.projectiles = keep;
}

export function step(g: Game, inp: InputState = NO_INPUT, dt = DT): void {
  g.events = [];
  if (g.paused) return;

  g.stateTime += dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 2.4);
  if (g.bannerTimer > 0) {
    g.bannerTimer = Math.max(0, g.bannerTimer - dt);
    if (g.bannerTimer <= 0) g.banner = '';
  }

  if (g.hitStop > 0) {
    g.hitStop = Math.max(0, g.hitStop - dt);
    return;
  }

  if (g.state === 'EXPLORING') {
    if (!g.vaultHack) {
      g.time += dt;
      g.stats.timeSeconds = g.time;
    }
    stepExploring(g, inp, dt);
  } else if (g.state === 'BOSS_FIGHT') {
    g.time += dt;
    g.stats.timeSeconds = g.time;
    stepBossFight(g, inp, dt);
  }
}
