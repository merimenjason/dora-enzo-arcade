// Pure data & roguelite synergy catalogue for GOLDVEIN (Game 162 of Dora & Enzo's Arcade).
// Zero DOM dependencies so tests, balance bots, and the client share one source of truth.

export type SynergyTag = 'molten' | 'jade' | 'storm' | 'amber' | 'bloom' | 'bell';
export type ChassisId = 'badger' | 'dragonfang' | 'eel' | 'templebell';
export type ChamberNodeKind = 'combat' | 'shop' | 'shrine' | 'vault' | 'boss';

export interface ChassisSpec {
  id: ChassisId;
  name: string;
  title: string;
  desc: string;
  cost: number;
  maxHp: number;
  drillSpeed: number;
  breachPower: number;
  slamRadius: number;
  startRelic: string;
  hullColor: string;
  accentColor: string;
}

export interface RelicSpec {
  id: string;
  name: string;
  tag: SynergyTag;
  rarity: 'common' | 'rare' | 'mythic';
  icon: string;
  price: number;
  shortDesc: string;
  detail: string;
}

export interface DuoEvolutionSpec {
  id: string;
  name: string;
  tags: [SynergyTag, SynergyTag];
  icon: string;
  desc: string;
}

export interface CampUpgradeSpec {
  id: 'hull' | 'auger' | 'compass' | 'pouch';
  name: string;
  desc: string;
  maxRank: number;
  baseCost: number;
  stepCost: number;
}

export type EnemyArchetypeId = 'beetle' | 'wasp' | 'centipede' | 'slime' | 'sentinel' | 'wisp';

export interface EnemyArchetype {
  id: EnemyArchetypeId;
  name: string;
  spriteIndex: number; // 1..6 in cast sheet (0 = hero)
  hp: number;
  radius: number;
  speed: number;
  burrows: boolean;
  flies: boolean;
  armored: boolean;
  shoots: boolean;
  score: number;
  jadeDrop: number;
}

export interface BiomeSpec {
  index: number;
  id: string;
  name: string;
  subtitle: string;
  bossName: string;
  bossTitle: string;
  bossSpriteIndex: number; // 0..3 in boss sheet
  bossHp: number;
  bossRadius: number;
  bossIntroLine: string;
  bossPhase2Line: string;
  bossDefeatLine: string;
  enemyPool: EnemyArchetypeId[];
  skyTop: string;
  skyBottom: string;
  soilTop: string;
  soilMid: string;
  soilDeep: string;
  soilStroke: string;
  veinColor: string;
  accent: string;
}

export const SYNERGY_META: Record<SynergyTag, { label: string; color: string; icon: string }> = {
  molten: { label: 'Molten Heat', color: '#ff6b35', icon: '🔥' },
  jade: { label: 'Jade Shatter', color: '#3ee6a8', icon: '💎' },
  storm: { label: 'Storm Arc', color: '#63d8ff', icon: '⚡' },
  amber: { label: 'Amber Echo', color: '#ffbe3d', icon: '🍯' },
  bloom: { label: 'Root Bloom', color: '#8de85c', icon: '🌿' },
  bell: { label: 'Enzo’s Bell', color: '#f598d8', icon: '🔔' },
};

export const CHASSIS_LIST: ChassisSpec[] = [
  {
    id: 'badger',
    name: 'Brass Badger',
    title: 'Balanced Explorer',
    desc: 'Hand-riveted mahogany and brass auger. Crisp soil-swimming and starts with Jade Splinter.',
    cost: 0,
    maxHp: 6,
    drillSpeed: 1.0,
    breachPower: 1.0,
    slamRadius: 1.0,
    startRelic: 'jade-splinter',
    hullColor: '#c98838',
    accentColor: '#ffcf5c',
  },
  {
    id: 'dragonfang',
    name: 'Dragon-Fang Drill',
    title: 'Molten Striker',
    desc: 'Kiln-forged crimson auger with +18% breach height and starts with Magma Wake.',
    cost: 120,
    maxHp: 5,
    drillSpeed: 1.12,
    breachPower: 1.18,
    slamRadius: 1.1,
    startRelic: 'magma-wake',
    hullColor: '#b83227',
    accentColor: '#ff9638',
  },
  {
    id: 'eel',
    name: 'Monsoon Eel',
    title: 'Lightning Weaver',
    desc: 'Sleek copper hull with blazing turn speed (+16% drill velocity) and starts with Breach Bolt.',
    cost: 160,
    maxHp: 5,
    drillSpeed: 1.16,
    breachPower: 1.08,
    slamRadius: 0.96,
    startRelic: 'breach-bolt',
    hullColor: '#2a858f',
    accentColor: '#69f0ff',
  },
  {
    id: 'templebell',
    name: 'Temple Bell Ram',
    title: 'Armored Colossus',
    desc: 'Heavy bronze gong prow (+2 HP, +35% Meteor Slam radius) and starts with Bell Quake.',
    cost: 210,
    maxHp: 8,
    drillSpeed: 0.95,
    breachPower: 0.98,
    slamRadius: 1.35,
    startRelic: 'bell-quake',
    hullColor: '#8f6928',
    accentColor: '#ffe37a',
  },
];

export const RELICS: RelicSpec[] = [
  // MOLTEN HEAT (4)
  {
    id: 'magma-wake',
    name: 'Magma Wake',
    tag: 'molten',
    rarity: 'common',
    icon: '🔥',
    price: 45,
    shortDesc: 'Leave burning ember nodes in carved tunnels that roast pursuers.',
    detail: 'While drilling at speed, drop glowing ember mines that detonate for 22 dmg when enemies pass.',
  },
  {
    id: 'kiln-core',
    name: 'Dragon Kiln Core',
    tag: 'molten',
    rarity: 'rare',
    icon: '🌋',
    price: 65,
    shortDesc: '+35% drill impact damage and Overdrive heat charges twice as fast.',
    detail: 'Drilling through earth builds Overdrive heat 2x faster, granting blazing +35% ramming power.',
  },
  {
    id: 'cinder-breach',
    name: 'Cinder Eruption',
    tag: 'molten',
    rarity: 'rare',
    icon: '☄️',
    price: 70,
    shortDesc: 'Every surface breach launches 4 fiery lava bombs in an arc.',
    detail: 'Erupting out of earth sprays 4 parabolic lava globs dealing 26 area damage each.',
  },
  {
    id: 'solar-auger',
    name: 'Solar Auger Tip',
    tag: 'molten',
    rarity: 'mythic',
    icon: '☀️',
    price: 95,
    shortDesc: 'Meteor Slam ignites a colossal furnace ring (+65% slam damage).',
    detail: 'Slamming into earth or a boss unleashes an expanding molten blast wave dealing +65% damage.',
  },

  // JADE SHATTER (4)
  {
    id: 'jade-splinter',
    name: 'Jade Splinter',
    tag: 'jade',
    rarity: 'common',
    icon: '💎',
    price: 45,
    shortDesc: 'Shattering jade veins or hitting foes fires 3 homing jade needles.',
    detail: 'Every jade ore vein carved or direct drill strike launches 3 crisp homing crystal darts.',
  },
  {
    id: 'crystal-drill',
    name: 'Faceted Crystal Bit',
    tag: 'jade',
    rarity: 'common',
    icon: '🔷',
    price: 50,
    shortDesc: 'Pierces armored shells cleanly (+30% crit chance on breach strikes).',
    detail: 'Ignores enemy shell armor and adds +30% Critical Hit chance while airborne after a breach.',
  },
  {
    id: 'geode-magnet',
    name: 'Geode Resonance',
    tag: 'jade',
    rarity: 'rare',
    icon: '🧲',
    price: 65,
    shortDesc: 'Harvesting Jade heals +1 Shield pip every 4 veins and drops +40% Shards.',
    detail: 'Pulls nearby Jade Shards through earth and restores a temporary Crystal Shield every 4 veins.',
  },
  {
    id: 'imperial-jade',
    name: 'Imperial Jade Prism',
    tag: 'jade',
    rarity: 'mythic',
    icon: '👑',
    price: 95,
    shortDesc: 'Critical hits split into 5 ricocheting emerald beams.',
    detail: 'Every crit or Boss weak-point strike refracts 5 piercing jade shards across the chamber.',
  },

  // STORM ARC (4)
  {
    id: 'breach-bolt',
    name: 'Breach Lightning',
    tag: 'storm',
    rarity: 'common',
    icon: '⚡',
    price: 45,
    shortDesc: 'Breaching the surface calls down chain lightning onto the 2 nearest foes.',
    detail: 'Erupting into open air strikes nearby enemies with 28 lightning damage that chains twice.',
  },
  {
    id: 'static-coil',
    name: 'Copper Static Coil',
    tag: 'storm',
    rarity: 'common',
    icon: '🌩️',
    price: 50,
    shortDesc: '+16% drill speed & shock enemies passing within aura while boosting.',
    detail: 'Builds static charge while burrowing, zapping nearby enemies every 0.45s during Drill Boost.',
  },
  {
    id: 'parry-spark',
    name: 'Thunder Deflector',
    tag: 'storm',
    rarity: 'rare',
    icon: '🛡️',
    price: 68,
    shortDesc: 'Drill Boost reflects enemy projectiles back as supercharged lightning bolts.',
    detail: 'Contacting enemy shots while holding Boost reflects them at 2.4x damage with chain arcs.',
  },
  {
    id: 'monsoon-crown',
    name: 'Tempest Spindle',
    tag: 'storm',
    rarity: 'mythic',
    icon: '🌪️',
    price: 95,
    shortDesc: 'Lightning chains jump +3 extra targets and deal +40% shock damage.',
    detail: 'Supercharges every Storm arc across the room, stunning non-boss foes briefly on hit.',
  },

  // AMBER ECHO (4)
  {
    id: 'amber-bomb',
    name: 'Resin Detonator',
    tag: 'amber',
    rarity: 'common',
    icon: '🍯',
    price: 45,
    shortDesc: 'Carving Amber pockets triggers huge chain explosions hurting all nearby foes.',
    detail: 'Amber sap nodes blast a wide 150px shock-ring for 48 dmg and ignite adjacent amber pockets.',
  },
  {
    id: 'echo-afterimage',
    name: 'Golden Echo Drill',
    tag: 'amber',
    rarity: 'rare',
    icon: '✨',
    price: 65,
    shortDesc: 'After breaching, an amber phantom drill strikes the nearest enemy for 35 dmg.',
    detail: 'Enzo projects a shimmering golden afterimage that dives directly through your nearest target.',
  },
  {
    id: 'honey-armor',
    name: 'Fossilized Coat',
    tag: 'amber',
    rarity: 'common',
    icon: '🪨',
    price: 55,
    shortDesc: '+2 Max HP and brief invulnerability burst when taking a hit.',
    detail: 'Reinforces the auger chassis with hardened amber plates (+2 Max HP, +2 heal on pickup).',
  },
  {
    id: 'chronos-sap',
    name: 'Ancient Sun-Sap',
    tag: 'amber',
    rarity: 'mythic',
    icon: '⏳',
    price: 95,
    shortDesc: 'Slows enemy projectiles by 38% and extends Breach Surge duration by +60%.',
    detail: 'Time thickens like golden resin around airborne threats while Dora stays at full blistering speed.',
  },

  // ROOT BLOOM (4)
  {
    id: 'banyan-thorn',
    name: 'Banyan Thorn-Whip',
    tag: 'bloom',
    rarity: 'common',
    icon: '🌿',
    price: 45,
    shortDesc: 'Every 3rd enemy hit sprouts razor vines that lash nearby foes for 24 dmg.',
    detail: 'Burrowing awakens banyan roots that lash upward whenever you land rapid drill combos.',
  },
  {
    id: 'nectar-dew',
    name: 'Canopy Dewdrop',
    tag: 'bloom',
    rarity: 'common',
    icon: '🌱',
    price: 55,
    shortDesc: 'Heal +1 HP on clearing any chamber and +25% air jump control.',
    detail: 'Warm morning dew mends the hull after each cleared chamber and softens aerial steering.',
  },
  {
    id: 'spore-cloud',
    name: 'Pollen Burst',
    tag: 'bloom',
    rarity: 'rare',
    icon: '🌼',
    price: 65,
    shortDesc: 'Defeated enemies bloom into 4 homing golden pollen darts.',
    detail: 'Every KO releases a vibrant burst of tracking petal darts that seek remaining monsters.',
  },
  {
    id: 'world-root',
    name: 'Heart of the Banyan',
    tag: 'bloom',
    rarity: 'mythic',
    icon: '🌳',
    price: 95,
    shortDesc: 'Breaching heals 1 Shield pip (once per 10s) and boosts all damage by +25%.',
    detail: 'Channels ancient living roots into the drill, sustaining shields and empowering every synergy.',
  },

  // ENZO'S BELL (4)
  {
    id: 'bell-quake',
    name: 'Temple Bell Quake',
    tag: 'bell',
    rarity: 'common',
    icon: '🔔',
    price: 45,
    shortDesc: 'Meteor Slam rings Enzo’s bell, stunning foes and boosting shockwave size +40%.',
    detail: 'Slamming down emits a resonant pink-gold acoustic ring that cracks armor and stuns nearby foes.',
  },
  {
    id: 'compass-fortune',
    name: 'Enzo’s Lucky Bell',
    tag: 'bell',
    rarity: 'common',
    icon: '🧭',
    price: 50,
    shortDesc: 'Buried Secrets reveal brighter rings and grant double Jade Shards + bonus heal.',
    detail: 'Enzo tunes his compass bell to hidden treasure caches, doubling secret rewards & shop discounts.',
  },
  {
    id: 'chime-combo',
    name: 'Harmonic Chime',
    tag: 'bell',
    rarity: 'rare',
    icon: '🎵',
    price: 68,
    shortDesc: 'Each consecutive hit within 3s adds +12% combo damage (up to +96%).',
    detail: 'Turns fast breach-and-slam chains into rising harmonic chords with scaling multiplier damage.',
  },
  {
    id: 'grand-carillon',
    name: 'Grand Carillon',
    tag: 'bell',
    rarity: 'mythic',
    icon: '🎇',
    price: 95,
    shortDesc: 'Every 5th combo hit rings a screen-wide chime dealing 45 dmg to all enemies!',
    detail: 'Enzo unleashes a full bronze carillon chord every 5 hits, rattling bosses and clearing projectiles.',
  },
];

// 6 Named Duo Synergy Evolutions (automatically activate when holding >=1 Relic from BOTH tags!)
export const DUO_EVOLUTIONS: DuoEvolutionSpec[] = [
  {
    id: 'lava-breach',
    name: 'KILN GEISER',
    tags: ['molten', 'amber'],
    icon: '🌋',
    desc: 'Molten + Amber: Breaching detonates nearby ember wakes in a blazing chain-geyser (+45 dmg).',
  },
  {
    id: 'storm-vein',
    name: 'JADE THUNDERHEAD',
    tags: ['jade', 'storm'],
    icon: '⚡',
    desc: 'Jade + Storm: Every homing jade needle chains lightning onto a nearby enemy on impact!',
  },
  {
    id: 'bell-nova',
    name: 'CRIMSON CARILLON',
    tags: ['molten', 'bell'],
    icon: '🔔',
    desc: 'Molten + Bell: Meteor Slams trigger a double molten-bell shockwave that scorches bosses.',
  },
  {
    id: 'emerald-garden',
    name: 'CRYSTAL CANOPY',
    tags: ['jade', 'bloom'],
    icon: '💎',
    desc: 'Jade + Bloom: Pollen bursts & thorn lashes fire bonus piercing jade shards!',
  },
  {
    id: 'golden-typhoon',
    name: 'MONSOON RESONANCE',
    tags: ['storm', 'bell'],
    icon: '🌪️',
    desc: 'Storm + Bell: Chain lightning builds +2 Combo stacks and cuts Meteor Slam cooldown by 40%!',
  },
  {
    id: 'sun-grove',
    name: 'ETERNAL SAP-BLOOM',
    tags: ['amber', 'bloom'],
    icon: '☀️',
    desc: 'Amber + Bloom: Amber explosions spawn healing golden dew & homing petal bursts!',
  },
];

export const CAMP_UPGRADES: CampUpgradeSpec[] = [
  { id: 'hull', name: 'Reinforced Teak Hull', desc: '+1 Max HP at the start of every run.', maxRank: 4, baseCost: 50, stepCost: 45 },
  { id: 'auger', name: 'Tempered Brass Bit', desc: '+10% Base Drill & Slam damage per rank.', maxRank: 4, baseCost: 55, stepCost: 50 },
  { id: 'compass', name: 'Enzo’s Secret Compass', desc: '+15% Jade Shards found & wider secret-ping radius.', maxRank: 4, baseCost: 45, stepCost: 40 },
  { id: 'pouch', name: 'Tinker’s Starting Pouch', desc: 'Start every run with +30 Jade Shards for Enzo’s Shop.', maxRank: 3, baseCost: 60, stepCost: 55 },
];

export const ENEMY_ARCHETYPES: Record<EnemyArchetypeId, EnemyArchetype> = {
  beetle: {
    id: 'beetle',
    name: 'Armored Clay Beetle',
    spriteIndex: 1,
    hp: 62,
    radius: 26,
    speed: 105,
    burrows: true,
    flies: false,
    armored: true,
    shoots: false,
    score: 120,
    jadeDrop: 10,
  },
  wasp: {
    id: 'wasp',
    name: 'Lantern Wasp',
    spriteIndex: 2,
    hp: 44,
    radius: 24,
    speed: 145,
    burrows: false,
    flies: true,
    armored: false,
    shoots: true,
    score: 130,
    jadeDrop: 11,
  },
  centipede: {
    id: 'centipede',
    name: 'Stone Centipede',
    spriteIndex: 3,
    hp: 78,
    radius: 27,
    speed: 155,
    burrows: true,
    flies: false,
    armored: false,
    shoots: false,
    score: 160,
    jadeDrop: 14,
  },
  slime: {
    id: 'slime',
    name: 'Amber Sap Slime',
    spriteIndex: 4,
    hp: 56,
    radius: 25,
    speed: 85,
    burrows: false,
    flies: false,
    armored: false,
    shoots: true,
    score: 135,
    jadeDrop: 12,
  },
  sentinel: {
    id: 'sentinel',
    name: 'Porcelain Sentinel',
    spriteIndex: 5,
    hp: 84,
    radius: 28,
    speed: 118,
    burrows: false,
    flies: true,
    armored: true,
    shoots: true,
    score: 185,
    jadeDrop: 16,
  },
  wisp: {
    id: 'wisp',
    name: 'Root Wisp',
    spriteIndex: 6,
    hp: 52,
    radius: 22,
    speed: 165,
    burrows: true,
    flies: true,
    armored: false,
    shoots: true,
    score: 150,
    jadeDrop: 13,
  },
};

export const BIOMES: BiomeSpec[] = [
  {
    index: 0,
    id: 'banyan',
    name: 'Sunlit Banyan Roots',
    subtitle: 'Depth I · Morning Grove & Jade Soil',
    bossName: 'Banyan Stag-King',
    bossTitle: 'Sovereign of the Tangled Roots',
    bossSpriteIndex: 0,
    bossHp: 390,
    bossRadius: 56,
    bossIntroLine: 'The ancient banyan trembles—its brass-horned guardian breaches the loam!',
    bossPhase2Line: 'BANYAN STAG-KING ENRAGES! Crowned horns ignite with emerald sap!',
    bossDefeatLine: 'The grove parts in golden sunlight! Deeper veins beckon below.',
    enemyPool: ['beetle', 'wasp', 'slime'],
    skyTop: '#24524a',
    skyBottom: '#f2c97d',
    soilTop: '#7c4e29',
    soilMid: '#59331a',
    soilDeep: '#361c0f',
    soilStroke: '#a66b38',
    veinColor: '#3ee6a8',
    accent: '#ffd059',
  },
  {
    index: 1,
    id: 'cistern',
    name: 'Peranakan Sunken Cistern',
    subtitle: 'Depth II · Cobalt Glaze & Lantern Arches',
    bossName: 'Sunken Porcelain Koi',
    bossTitle: 'Guardian of the Blue-Willow Reservoir',
    bossSpriteIndex: 1,
    bossHp: 520,
    bossRadius: 58,
    bossIntroLine: 'Porcelain scales shimmer beneath the cistern—the Sunken Koi dives through stone!',
    bossPhase2Line: 'PORCELAIN KOI AWAKENS! Glazed whirlpool rings flood the chamber!',
    bossDefeatLine: 'The blue-willow sluice opens! Golden resin glows in the caverns below.',
    enemyPool: ['sentinel', 'wasp', 'centipede'],
    skyTop: '#102742',
    skyBottom: '#3e7f91',
    soilTop: '#335969',
    soilMid: '#243f52',
    soilDeep: '#162838',
    soilStroke: '#66b5c4',
    veinColor: '#5ee3ff',
    accent: '#63d8ff',
  },
  {
    index: 2,
    id: 'amber',
    name: 'Amber Resin Caverns',
    subtitle: 'Depth III · Honey Crystal Vaults',
    bossName: 'Amber Cicada Queen',
    bossTitle: 'Empress of the Fossil Hive',
    bossSpriteIndex: 2,
    bossHp: 660,
    bossRadius: 60,
    bossIntroLine: 'A resonant hum shakes the honey crystals—the Amber Cicada Queen takes flight!',
    bossPhase2Line: 'CICADA QUEEN CHORUS! Stained-glass wings scatter sun-sap lightning!',
    bossDefeatLine: 'The amber seal cracks open—the furnace heart of Bukit Timah roars beneath!',
    enemyPool: ['slime', 'wisp', 'centipede', 'wasp'],
    skyTop: '#3d1c0c',
    skyBottom: '#d98a2b',
    soilTop: '#874b1a',
    soilMid: '#633210',
    soilDeep: '#3d1d09',
    soilStroke: '#e6a03c',
    veinColor: '#ffbe3d',
    accent: '#ffcf5c',
  },
  {
    index: 3,
    id: 'dragon',
    name: 'Heart of the Clay Dragon',
    subtitle: 'Depth IV · Bukit Timah Kiln Core',
    bossName: 'Clay Dragon of Bukit Timah',
    bossTitle: 'Ancient Kiln Sovereign',
    bossSpriteIndex: 3,
    bossHp: 860,
    bossRadius: 66,
    bossIntroLine: 'Molten glaze cracks the kiln floor—the Buried Clay Dragon rises in gold and fire!',
    bossPhase2Line: 'IMPERIAL KILN OVERDRIVE! The Clay Dragon swims through earth and sky alike!',
    bossDefeatLine: 'THE GOLDVEIN IS YOURS!! The dragon bows and showers the tunnels in eternal gold!',
    enemyPool: ['sentinel', 'centipede', 'wisp', 'beetle'],
    skyTop: '#1c090a',
    skyBottom: '#8f2918',
    soilTop: '#59231b',
    soilMid: '#3d1511',
    soilDeep: '#240b0a',
    soilStroke: '#ff7038',
    veinColor: '#ff7b38',
    accent: '#ff9642',
  },
];

export function chassisById(id: ChassisId): ChassisSpec {
  return CHASSIS_LIST.find((c) => c.id === id) ?? CHASSIS_LIST[0];
}

export function relicById(id: string): RelicSpec | undefined {
  return RELICS.find((r) => r.id === id);
}

export function activeDuoEvolutions(relicIds: string[]): DuoEvolutionSpec[] {
  const tags = new Set<SynergyTag>();
  for (const id of relicIds) {
    const r = relicById(id);
    if (r) tags.add(r.tag);
  }
  return DUO_EVOLUTIONS.filter((d) => tags.has(d.tags[0]) && tags.has(d.tags[1]));
}

export function hashGoldveinDate(dateKey: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h ^ 0x1620162) >>> 0 || 162162;
}

export function dailyDigForDate(dateKey: string): {
  dateKey: string;
  seed: number;
  chassis: ChassisId;
  bonusRelicId: string;
} {
  const seed = hashGoldveinDate(dateKey);
  const chassis = CHASSIS_LIST[seed % CHASSIS_LIST.length].id;
  const bonusRelicId = RELICS[(seed >>> 6) % RELICS.length].id;
  return { dateKey, seed, chassis, bonusRelicId };
}
