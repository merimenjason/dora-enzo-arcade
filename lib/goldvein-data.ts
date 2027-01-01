// Pure data & roguelite synergy catalogue for GOLDVEIN (Game 162 of Dora & Enzo's Arcade).
// Zero DOM dependencies so tests, balance bots, and the client share one source of truth.

export type SynergyTag = 'molten' | 'jade' | 'storm' | 'amber' | 'bloom' | 'bell' | 'tide' | 'iron';
export type ChassisId = 'badger' | 'dragonfang' | 'eel' | 'templebell' | 'nautilus' | 'pangolin';
export type ChamberNodeKind =
  | 'combat'
  | 'shop'
  | 'shrine'
  | 'vault'
  | 'boss'
  | 'elite'
  | 'pursuit'
  | 'treasure'
  | 'survive'
  | 'trial'
  | 'miniboss'
  | 'merchant';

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
  bossSpriteIndex: number; // 0..6 in boss atlas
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
  tide: { label: 'Moon Tide', color: '#74b3ff', icon: '🌊' },
  iron: { label: 'Iron Guard', color: '#ff9273', icon: '⚙️' },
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
  {
    id: 'nautilus',
    name: 'Tidal Nautilus',
    title: 'Deep Diver',
    desc: 'Twin water jets (+26% breach power). Start with Ballast Pearl for deeper, harder slams.',
    cost: 245,
    maxHp: 5,
    drillSpeed: 1.08,
    breachPower: 1.26,
    slamRadius: 1.04,
    startRelic: 'ballast-pearl',
    hullColor: '#096682',
    accentColor: '#63fde0',
  },
  {
    id: 'pangolin',
    name: 'Iron Pangolin',
    title: 'Counterpuncher',
    desc: 'Nine hull points under interlocking scales. Start with Ratchet Pawl to reload on a counter.',
    cost: 290,
    maxHp: 9,
    drillSpeed: 0.92,
    breachPower: 0.92,
    slamRadius: 1.12,
    startRelic: 'ratchet-pawl',
    hullColor: '#47495b',
    accentColor: '#ff8b46',
  },
];

function relic(
  tag: SynergyTag,
  rarity: RelicSpec['rarity'],
  id: string,
  name: string,
  icon: string,
  shortDesc: string,
  detail: string
): RelicSpec {
  const price = { common: 45, rare: 65, mythic: 95 }[rarity];
  return { id, name, icon, tag, rarity, price, shortDesc, detail };
}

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
    detail: 'Erupting out of earth sprays 4 parabolic lava globs for 28 damage each.',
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
    detail: 'Mining Jade fires three 7-damage darts. A direct drill hit fires three for 5 damage each.',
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
    detail: 'Mined Jade and enemy drops yield 40% more. Every fourth vein restores one shield pip.',
  },
  {
    id: 'imperial-jade',
    name: 'Imperial Jade Prism',
    tag: 'jade',
    rarity: 'mythic',
    icon: '👑',
    price: 95,
    shortDesc: 'Crits split into 5 homing Jade darts.',
    detail: 'A critical hit releases five homing shards, each dealing 9 damage.',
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
    detail: 'Erupting into open air strikes nearby enemies with 30 lightning damage that chains twice.',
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
    detail: 'Boost into an enemy shot to reflect it for 55 damage and chain two 26-damage arcs.',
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
    detail: 'Amber pockets blast a 165px shock ring for 52 damage and ignite nearby pockets.',
  },
  {
    id: 'echo-afterimage',
    name: 'Golden Echo Drill',
    tag: 'amber',
    rarity: 'rare',
    icon: '✨',
    price: 65,
    shortDesc: 'Breach to fire a piercing phantom drill for 38 damage.',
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
    shortDesc: 'Slows regular enemy shots by 38% and extends Breach Surge by +60%.',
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
    shortDesc: 'Secrets pay double Jade and mend 1 HP. Shops charge 22% less.',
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

  // HEAT · hold the red line, or deliberately vent the drill.
  relic(
    'molten',
    'common',
    'fireglass',
    'Fireglass Lens',
    '🔆',
    '+20% crit above 65% heat.',
    'Keep the needle between hot and overheated for a sharper strike.'
  ),
  relic(
    'molten',
    'common',
    'tailpipe',
    'Dragon Tailpipe',
    '🧨',
    'Leave three mines behind every lunge.',
    'A row of red-hot charges guards your escape for 4s. Each deals 30 damage.'
  ),
  relic(
    'molten',
    'rare',
    'clinker',
    'Clinker Eggs',
    '🥚',
    'KOs leave a 45-damage mine.',
    'A defeated foe becomes a trap for the next one. Eggs last 6s.'
  ),
  relic(
    'molten',
    'rare',
    'charcoal',
    'Charcoal Tiger',
    '🐯',
    'Taking a hit ignites 4s of +40% damage.',
    'Shield hits count too. Another hit refreshes the timer.'
  ),
  relic(
    'molten',
    'mythic',
    'blowoff',
    'Volcano Valve',
    '🌋',
    'Overheating blasts nearby foes and resets heat once per 8s.',
    'Vent a 90-damage fire ring out to 230px before the drill seizes.'
  ),

  // JADE · use your winnings as ammunition.
  relic(
    'jade',
    'common',
    'lapidary',
    'Lapidary’s Chisel',
    '⛏️',
    '+50% drill damage to untouched foes.',
    'Open with a direct hit before letting the homing shards loose.'
  ),
  relic(
    'jade',
    'common',
    'green-purse',
    'Silk Purse',
    '👛',
    'Each secret holds another 18 Jade.',
    'Pays out in the field, ready for the next merchant.'
  ),
  relic(
    'jade',
    'rare',
    'jade-abacus',
    'Jade Abacus',
    '🧮',
    'Every third drill strike fires four shards.',
    'Four 18-damage needles track nearby foes. Other hits never interrupt the count.'
  ),
  relic(
    'jade',
    'rare',
    'ransom',
    'King’s Ransom',
    '💰',
    '+1% damage per 10 unspent Jade, up to +25%.',
    'Keep 250 Jade in the auger for maximum power. Banked Jade stays home.'
  ),
  relic(
    'jade',
    'mythic',
    'green-flash',
    'Green Flash',
    '💚',
    'Mining Jade opens a 2s window of +50% crit.',
    'Thread small seams between targets to keep the lens charged.'
  ),

  // STORM · keep moving to conduct a charge.
  relic(
    'storm',
    'common',
    'fork',
    'Lightning Fork',
    '🔱',
    'Counters chain 32 damage to three foes.',
    'The arc springs from your hull, even on a melee counter.'
  ),
  relic(
    'storm',
    'common',
    'weathervane',
    'Swallow Vane',
    '🪶',
    '+22% turning speed while boosting.',
    'A split copper tail lets Dora wrap a tighter spiral around a target.'
  ),
  relic(
    'storm',
    'rare',
    'spark-plug',
    'Spark Plug',
    '🔌',
    'Lunges arc to two nearby foes for 25.',
    'The strike jumps ahead at the start of the lunge.'
  ),
  relic(
    'storm',
    'rare',
    'stepdown',
    'Step-Down Coil',
    '🌀',
    'Every third drill strike cuts 1s off slam cooldown.',
    'Count drill contacts across targets, even after losing a combo.'
  ),
  relic(
    'storm',
    'mythic',
    'stratosphere',
    'Storm Petrel',
    '🦅',
    'Arc to two foes every 0.6s in the air.',
    'Ride a tall breach to cast repeated bolts for 25 damage apiece.'
  ),

  // AMBER · play with timing and afterimages.
  relic(
    'amber',
    'common',
    'wristwatch',
    'Stuck Watch',
    '⌚',
    'KOs extend an active surge by 0.45s.',
    'Stack time up to 4s by sweeping through a pack after breaching.'
  ),
  relic(
    'amber',
    'common',
    'toffee',
    'Toffee Fuse',
    '🍬',
    'Amber pockets cool the auger by 35%.',
    'Find a golden seam to stay in overdrive for longer.'
  ),
  relic(
    'amber',
    'rare',
    'resin-net',
    'Resin Net',
    '🕸️',
    'Lunges erase enemy shots within 165px.',
    'Clear a safe passage even when surrounded. Friendly shots pass through.'
  ),
  relic(
    'amber',
    'rare',
    'moth',
    'Moth in Amber',
    '🦋',
    'Counters suspend time briefly.',
    'A perfect block buys a 0.55s slow-motion window to steer your next move.'
  ),
  relic(
    'amber',
    'mythic',
    'second-sun',
    'Second Sun',
    '🌞',
    'Every slam echoes at the impact site 0.45s later.',
    'A delayed 65-damage amber blast covers 165px around your crater.'
  ),

  // BLOOM · turn exploration and recovery into an offensive plan.
  relic(
    'bloom',
    'common',
    'field-rations',
    'Wild Rambutan',
    '🍇',
    'Restore 1 HP when you find a secret.',
    'Beneath each buried cache is a snack. Enzo checked.'
  ),
  relic(
    'bloom',
    'common',
    'fern',
    'Fiddlehead',
    '🌱',
    '+25% drill damage without a shield.',
    'The hull sprouts barbs the moment the last shield pip goes dark.'
  ),
  relic(
    'bloom',
    'rare',
    'lotus',
    'Lotus Lantern',
    '🪷',
    'Mining Jade fires two pollen darts.',
    'Each dart deals 24 damage. Fresh pollen grows every 0.65s.'
  ),
  relic(
    'bloom',
    'rare',
    'nettles',
    'Stinging Nettle',
    '🌵',
    'Taking a hit releases five thorn darts.',
    'Shield blocks count. Each dart hunts a foe for 22 damage.'
  ),
  relic(
    'bloom',
    'mythic',
    'phoenix-orchid',
    'Phoenix Orchid',
    '🌺',
    'Survive one fatal hit per run with 3 HP.',
    'One flower, one second chance. Gain 2.5s of protection on revival.'
  ),

  // BELL · reward an unbroken rhythm.
  relic(
    'bell',
    'common',
    'metronome',
    'Pocket Metronome',
    '⏱️',
    'Combo drains 30% slower.',
    'Hold a chain through a long turn or a detour for treasure.'
  ),
  relic(
    'bell',
    'common',
    'pickup',
    'Upbeat',
    '🎶',
    'Breaching adds two beats to the combo.',
    'Use the air to keep a combo alive between enemies.'
  ),
  relic(
    'bell',
    'rare',
    'harmony',
    'Tuning Fork',
    '🎼',
    '+18% crit at 8 combo or higher.',
    'Build a quick opening chord, then strike the weak point.'
  ),
  relic(
    'bell',
    'rare',
    'refrain',
    'Refrain',
    '📯',
    'Counters fire two piercing echoes.',
    'Each note seeks out a foe and deals 22 damage on contact.'
  ),
  relic(
    'bell',
    'mythic',
    'downbeat',
    'Midnight Gong',
    '🕛',
    'Every fourth direct drill hit sends out a 210px wave.',
    'A bass note deals 42 damage and clears nearby enemy shots.'
  ),

  // TIDE · chain a deep dive into a long, controlled breach.
  relic(
    'tide',
    'common',
    'ballast-pearl',
    'Ballast Pearl',
    '🦪',
    'Slams gain up to +55% damage from breach depth.',
    'Start a breach 240px below the surface for full power.'
  ),
  relic(
    'tide',
    'common',
    'jet-fin',
    'Flying Fish Fin',
    '🐟',
    '+15% breach power and +15% air steering.',
    'Gain extra altitude and room to line up the next dive.'
  ),
  relic(
    'tide',
    'common',
    'cold-spring',
    'Cold Spring',
    '💧',
    'Vent 24% heat on a breach.',
    'Skim the surface after a long boost to cool the drill.'
  ),
  relic(
    'tide',
    'common',
    'rudder',
    'Shell Rudder',
    '🐚',
    '+12% drill speed after 0.35s in open tunnels.',
    'Race through previously carved tunnels to stack a second burst of speed.'
  ),
  relic(
    'tide',
    'rare',
    'rip-current',
    'Rip Current',
    '🌊',
    'Deal +35% damage to airborne species.',
    'A tuned water jet catches fliers even when they burrow.'
  ),
  relic(
    'tide',
    'rare',
    'nautilus-shell',
    'Diver’s Bell',
    '🫧',
    'A 180px breach earns one shield every 9s.',
    'Dive deep between attacks to repressurize the cabin.'
  ),
  relic(
    'tide',
    'rare',
    'riptide',
    'Moon Pull',
    '🌙',
    'Slams draw nearby enemies into the crater.',
    'Reel in non-guardians within 310px and briefly stun them.'
  ),
  relic(
    'tide',
    'mythic',
    'whitecap',
    'Whitecap',
    '🌬️',
    '+55% drill damage while airborne.',
    'Clip a wing on the way up, then ram another on the descent.'
  ),
  relic(
    'tide',
    'mythic',
    'leviathan',
    'Leviathan Tooth',
    '🐋',
    'A 160px breach releases three piercing echoes.',
    'The pressure wave splits into three homing notes worth 32 damage each.'
  ),

  // IRON · hold your nerve and strike from behind a shield.
  relic(
    'iron',
    'common',
    'ratchet-pawl',
    'Ratchet Pawl',
    '⚙️',
    'Counters reset slam cooldown.',
    'Parry an attack, then breach and immediately slam.'
  ),
  relic(
    'iron',
    'common',
    'buckler',
    'Tin Buckler',
    '🛡️',
    '+18% drill damage while shielded.',
    'A live shield feeds a second set of teeth on the bit.'
  ),
  relic(
    'iron',
    'common',
    'oilcan',
    'Oil Can',
    '🛢️',
    'Build heat 18% slower.',
    'Fresh oil keeps the motor running through a longer boost.'
  ),
  relic(
    'iron',
    'common',
    'crowbar',
    'Wrecking Bar',
    '🔧',
    '+30% damage against armored foes.',
    'All damage sources exploit the gaps between plates.'
  ),
  relic(
    'iron',
    'rare',
    'spurs',
    'Steel Spurs',
    '🔩',
    '+65% drill damage during lunges.',
    'Thread several enemies onto a single charge for maximum return.'
  ),
  relic(
    'iron',
    'rare',
    'spare',
    'Spare Plate',
    '🪖',
    '+1 max shield and one free pip.',
    'Fit a permanent extra shield socket for the rest of the run.'
  ),
  relic(
    'iron',
    'rare',
    'flywheel',
    'Flywheel',
    '🛞',
    'Slam cooldown is 18% shorter.',
    'A heavy wheel stores enough momentum for the next dive.'
  ),
  relic(
    'iron',
    'mythic',
    'citadel',
    'Walking Citadel',
    '🏯',
    'Start each combat chamber with one extra shield pip.',
    'Restore one missing shield before the first attack.'
  ),
  relic(
    'iron',
    'mythic',
    'pile-driver',
    'Pile Driver',
    '🔨',
    'Every third lunge creates a 180px shockwave.',
    'A piston hits for 85 damage at the start of the charge.'
  ),
];

// The two tags unlock a recipe. The player decides which three to equip.
export const DUO_EVOLUTIONS: DuoEvolutionSpec[] = [
  {
    id: 'lava-breach',
    name: 'KILN GEYSER',
    tags: ['molten', 'amber'],
    icon: '🌋',
    desc: 'Breaches detonate nearby ember mines or unleash a fire ring without Magma Wake.',
  },
  {
    id: 'storm-vein',
    name: 'JADE THUNDERHEAD',
    tags: ['jade', 'storm'],
    icon: '⚡',
    desc: 'Jade needles conduct lightning. Breaches supply needles if you lack a source.',
  },
  {
    id: 'bell-nova',
    name: 'CRIMSON CARILLON',
    tags: ['molten', 'bell'],
    icon: '🔔',
    desc: 'Meteor Slams trigger a second molten shockwave.',
  },
  {
    id: 'emerald-garden',
    name: 'CRYSTAL CANOPY',
    tags: ['jade', 'bloom'],
    icon: '💎',
    desc: 'Thorn lashes and pollen bursts fire extra Jade. KOs supply shards without either.',
  },
  {
    id: 'golden-typhoon',
    name: 'MONSOON RESONANCE',
    tags: ['storm', 'bell'],
    icon: '🌪️',
    desc: 'Chain arcs add two combo and cut slam cooldown. Counters spark a bolt.',
  },
  {
    id: 'sun-grove',
    name: 'ETERNAL SAP-BLOOM',
    tags: ['amber', 'bloom'],
    icon: '☀️',
    desc: 'Amber explosions release pollen darts and restore a shield pip.',
  },
  {
    id: 'tempered',
    name: 'RED ANVIL',
    tags: ['molten', 'iron'],
    icon: '⚒️',
    desc: 'A counter vents all heat into a fire ring. Hotter drills hit harder.',
  },
  {
    id: 'steam',
    name: 'STEAM VENT',
    tags: ['molten', 'tide'],
    icon: '♨️',
    desc: 'Breaching above 40% heat releases a 75-damage steam blast and cools the drill.',
  },
  {
    id: 'fireweed',
    name: 'FIREWEED',
    tags: ['molten', 'bloom'],
    icon: '🌹',
    desc: 'Lunging above 45% heat scatters four burning seeds.',
  },
  {
    id: 'flechettes',
    name: 'DIAMOND MAIL',
    tags: ['jade', 'iron'],
    icon: '🔷',
    desc: 'Counters and shield breaks spray five Jade needles.',
  },
  {
    id: 'spring',
    name: 'EMERALD SPRING',
    tags: ['jade', 'tide'],
    icon: '💧',
    desc: 'Mining Jade charges the next slam with +70% damage and +25% radius.',
  },
  {
    id: 'crystal-song',
    name: 'CRYSTAL CHOIR',
    tags: ['jade', 'bell'],
    icon: '🎵',
    desc: 'Mining Jade sends a piercing echo through the chamber and adds three combo.',
  },
  {
    id: 'cloud',
    name: 'RAINMAKER',
    tags: ['storm', 'tide'],
    icon: '⛈️',
    desc: 'Breaches arc to three targets. Diving deeper raises the damage from 20 to 60.',
  },
  {
    id: 'magnet',
    name: 'MAGNETAR',
    tags: ['storm', 'iron'],
    icon: '🧲',
    desc: 'Lunges convert nearby enemy shots into homing bolts.',
  },
  {
    id: 'pollinator',
    name: 'LIGHTNING BUGS',
    tags: ['storm', 'bloom'],
    icon: '🐝',
    desc: 'Every second drill hit arcs to two targets and fires a pollen dart.',
  },
  {
    id: 'lacquer',
    name: 'KINTSUGI',
    tags: ['amber', 'iron'],
    icon: '🏺',
    desc: 'Damage grants 0.5s extra immunity. A counter repairs a shield every 8s.',
  },
  {
    id: 'foam',
    name: 'GOLDEN WAKE',
    tags: ['amber', 'tide'],
    icon: '🫧',
    desc: 'A breach from 130px down leaves a delayed explosion at the surface.',
  },
  {
    id: 'pendulum',
    name: 'PENDULUM',
    tags: ['amber', 'bell'],
    icon: '🕰️',
    desc: 'Alternate a lunge and a slam to release three piercing echoes with each switch.',
  },
  {
    id: 'rose-mail',
    name: 'ROSE MAIL',
    tags: ['bloom', 'iron'],
    icon: '🌵',
    desc: 'A shielded drill strike throws out two thorn darts. KOs recharge a shield every 8s.',
  },
  {
    id: 'whale-song',
    name: 'WHALESONG',
    tags: ['bell', 'tide'],
    icon: '🐋',
    desc: 'Breach at 8 combo to clear nearby shots and stun a 260px circle.',
  },
];

export interface LegendarySpec {
  id: string;
  name: string;
  tag: SynergyTag;
  icon: string;
  desc: string;
}

export const LEGENDARIES: LegendarySpec[] = [
  {
    id: 'supernova',
    name: 'Nine Suns',
    tag: 'molten',
    icon: '☀️',
    desc: 'Boosting above half heat burns a 150px circle for 40 damage every 0.55s.',
  },
  {
    id: 'vault',
    name: 'Infinite Treasury',
    tag: 'jade',
    icon: '👑',
    desc: 'Boost hits spend 2 run Jade to fire four 25-damage shards. KOs yield 6 Jade.',
  },
  {
    id: 'thunder',
    name: 'Sky Breaker',
    tag: 'storm',
    icon: '🌩️',
    desc: 'Three bolts leap from the auger every 1.1s. A counter calls the next volley early.',
  },
  {
    id: 'sundial',
    name: 'Borrowed Time',
    tag: 'amber',
    icon: '⏳',
    desc: 'Drill hits echo after 0.4s as amber attacks worth 70% of the strike before modifiers.',
  },
  {
    id: 'springtime',
    name: 'Orchid Queen',
    tag: 'bloom',
    icon: '🌳',
    desc: 'Every fourth drill hit sprouts six pollen darts and restores a shield pip.',
  },
  {
    id: 'orchestra',
    name: 'Full Orchestra',
    tag: 'bell',
    icon: '🎺',
    desc: 'At 10 combo, every second drill strike releases three piercing echoes.',
  },
  {
    id: 'tsunami',
    name: 'King Tide',
    tag: 'tide',
    icon: '🌊',
    desc: 'A breach from 150px deep deals 65 to every enemy and instantly readies slam.',
  },
  {
    id: 'aegis',
    name: 'Ironclad',
    tag: 'iron',
    icon: '🛡️',
    desc: 'A counter grants 2s of immunity. While invulnerable, deal double drill damage.',
  },
];

export const CAMP_UPGRADES: CampUpgradeSpec[] = [
  {
    id: 'hull',
    name: 'Reinforced Teak Hull',
    desc: '+1 Max HP at the start of every run.',
    maxRank: 4,
    baseCost: 50,
    stepCost: 45,
  },
  {
    id: 'auger',
    name: 'Tempered Brass Bit',
    desc: '+10% Base Drill & Slam damage per rank.',
    maxRank: 4,
    baseCost: 55,
    stepCost: 50,
  },
  {
    id: 'compass',
    name: 'Enzo’s Secret Compass',
    desc: '+15% Jade Shards found & wider secret-ping radius.',
    maxRank: 4,
    baseCost: 45,
    stepCost: 40,
  },
  {
    id: 'pouch',
    name: 'Tinker’s Starting Pouch',
    desc: 'Start every run with +30 Jade Shards for Enzo’s Shop.',
    maxRank: 3,
    baseCost: 60,
    stepCost: 55,
  },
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
    bossHp: 1300,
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
    bossHp: 1900,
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
    bossHp: 2500,
    bossRadius: 63,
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
    bossHp: 3450,
    bossRadius: 66,
    bossIntroLine: 'Molten glaze cracks the kiln floor—the Buried Clay Dragon rises in gold and fire!',
    bossPhase2Line: 'IMPERIAL KILN OVERDRIVE! The Clay Dragon swims through earth and sky alike!',
    bossDefeatLine: 'The kiln cracks open. Enzo tastes salt in the steam.',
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
  {
    index: 4,
    id: 'trench',
    name: 'The Midnight Shelf',
    subtitle: 'Depth V · Lantern Shoals',
    bossName: 'Lantern Angler',
    bossTitle: 'Ferryman of the Drowned Straits',
    bossSpriteIndex: 4,
    bossHp: 4300,
    bossRadius: 72,
    bossIntroLine: 'Dora, that light at the end of the tunnel has teeth.',
    bossPhase2Line: 'There goes the last lamp. Watch for movement!',
    bossDefeatLine: 'The shoal parts. Below the trench, an old clock begins to tick.',
    enemyPool: ['wisp', 'centipede', 'slime', 'sentinel'],
    skyTop: '#06112f',
    skyBottom: '#126487',
    soilTop: '#165077',
    soilMid: '#112e5c',
    soilDeep: '#080f32',
    soilStroke: '#52bfda',
    veinColor: '#58fcea',
    accent: '#65eeff',
  },
  {
    index: 5,
    id: 'foundry',
    name: 'The Clockwork City',
    subtitle: 'Depth VI · Brass Viaducts',
    bossName: 'Clockwork Pangolin',
    bossTitle: 'Last Warden of the Great Escapement',
    bossSpriteIndex: 5,
    bossHp: 5300,
    bossRadius: 65,
    bossIntroLine: 'The oldest machine in the city just wound itself up.',
    bossPhase2Line: 'Double time! Even the second hand is running for cover.',
    bossDefeatLine: 'The gears fall silent. Somehow, the ticking keeps going.',
    enemyPool: ['beetle', 'wasp', 'sentinel', 'centipede', 'wisp'],
    skyTop: '#201624',
    skyBottom: '#ad5646',
    soilTop: '#7b463d',
    soilMid: '#4a2b35',
    soilDeep: '#24172c',
    soilStroke: '#d08d55',
    veinColor: '#ffe984',
    accent: '#ffad53',
  },
  {
    index: 6,
    id: 'heart',
    name: 'The Living Seam',
    subtitle: 'Secret depth · Crystal Atrium',
    bossName: 'Heart of the Vein',
    bossTitle: 'The First Pulse Beneath the Island',
    bossSpriteIndex: 6,
    bossHp: 7000,
    bossRadius: 86,
    bossIntroLine: 'Every vein points here. Every vein is beating.',
    bossPhase2Line: 'The whole island just took a breath.',
    bossDefeatLine: 'A tiny crystal seed lands in Dora’s paw. Back home, the banyan flowers.',
    enemyPool: ['sentinel', 'wisp', 'beetle', 'slime', 'centipede', 'wasp'],
    skyTop: '#210e38',
    skyBottom: '#a5366b',
    soilTop: '#75255e',
    soilMid: '#4a1c50',
    soilDeep: '#200d33',
    soilStroke: '#d45bac',
    veinColor: '#ff83a7',
    accent: '#ffc476',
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
  const starter = chassisById(chassis).startRelic;
  const bonusPool = RELICS.filter((r) => r.id !== starter);
  const bonusRelicId = bonusPool[(seed >>> 6) % bonusPool.length].id;
  return { dateKey, seed, chassis, bonusRelicId };
}
