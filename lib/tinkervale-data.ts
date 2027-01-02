// Game #166 — Tinkervale: Handcrafted Miniature Diorama Action-Contraption Defense
// Pure deterministic data catalog: Contraptions, Kits, 24 Blueprints, 6 Masterwork Synergies,
// 6 Wind-Up Invaders, 4 Miniature Diorama Worlds & 4 Colossal Wind-Up Bosses.

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const ARENA_LEFT = 56;
export const ARENA_RIGHT = 1224;
export const ARENA_TOP = 94;
export const ARENA_BOTTOM = 656;

export type CraftSchool = 'spring' | 'pyro' | 'saw' | 'voltaic' | 'resin' | 'master';
export type ContraptionId = 'spring' | 'mortar' | 'saw' | 'tesla' | 'resin' | 'cannon';
export type KitId = 'spanner' | 'springmaster' | 'voltaic' | 'architect';
export type InvaderId = 'marcher' | 'beetle' | 'shield' | 'moth' | 'kettle' | 'sapper';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ContraptionSpec {
  id: ContraptionId;
  hotkey: number; // 1..6
  name: string;
  school: CraftSchool;
  spriteIndex: number; // 1..6 in kit sheet
  cost: number;
  upgradeCosts: [number, number]; // Tier 1->2, Tier 2->3
  range: number;
  cooldown: number;
  damage: number;
  splashRadius: number;
  knockback: number;
  slowPct: number;
  chains: number;
  pierce: number;
  accent: string;
  icon: string;
  shortDesc: string;
  comboHint: string;
}

export interface KitSpec {
  id: KitId;
  name: string;
  emblem: string;
  title: string;
  desc: string;
  cost: number;
  startCogs: number;
  hearthBonus: number;
  malletMult: number;
  contraptionMult: number;
  springDiscount: number;
  pulseRadiusMult: number;
  startBlueprint: string;
  accent: string;
}

export interface BlueprintSpec {
  id: string;
  name: string;
  school: CraftSchool;
  rarity: 'common' | 'rare' | 'mythic';
  icon: string;
  shortDesc: string;
  flavor: string;
}

export interface MasterworkSpec {
  id: string;
  name: string;
  schools: [CraftSchool, CraftSchool];
  icon: string;
  emblem: string;
  desc: string;
  accent: string;
}

export interface InvaderSpec {
  id: InvaderId;
  name: string;
  spriteIndex: number; // 0..5 in foe sheet
  hp: number;
  speed: number;
  radius: number;
  cogReward: number;
  scoreReward: number;
  hearthDamage: number;
  armored: boolean;
  flying: boolean;
  explodes: boolean;
  jamsTowers: boolean;
  accent: string;
}

export interface SocketSpec {
  id: number;
  x: number;
  y: number;
  kind: 'path' | 'pad'; // path = Spring-Flipper/Saw/Resin prime choke, pad = any contraption!
}

export interface DioramaSpec {
  index: number;
  name: string;
  subtitle: string;
  bossName: string;
  bossEmblem: string;
  bossTitle: string;
  bossSpriteIndex: number; // 0..3 in boss sheet
  bossHp: number;
  bossSpeed: number;
  bossRadius: number;
  bossIntroLine: string;
  bossPhase2Line: string;
  bossDefeatLine: string;
  lanes: Vec2[][];
  hearthPos: Vec2;
  sockets: SocketSpec[];
  invaderPool: InvaderId[];
  roadColor: string;
  roadBorder: string;
  accent: string;
  frameWood: string;
}

export const SCHOOL_META: Record<CraftSchool, { label: string; color: string; icon: string }> = {
  spring: { label: 'Springcraft', color: '#ffb84d', icon: '🌀' },
  pyro: { label: 'Pyromancy', color: '#ff6c47', icon: '🔥' },
  saw: { label: 'Saw-Mill', color: '#f55c7a', icon: '⚙️' },
  voltaic: { label: 'Voltaic', color: '#4de6e6', icon: '⚡' },
  resin: { label: 'Resin-Lore', color: '#f5d04c', icon: '🍯' },
  master: { label: 'Master-Key', color: '#52e69c', icon: '🔑' },
};

export const CONTRAPTION_LIST: ContraptionSpec[] = [
  {
    id: 'spring',
    hotkey: 1,
    name: 'Spring-Flipper',
    school: 'spring',
    spriteIndex: 1,
    cost: 30,
    upgradeCosts: [45, 70],
    range: 112,
    cooldown: 1.55,
    damage: 24,
    splashRadius: 56,
    knockback: 210,
    slowPct: 0,
    chains: 0,
    pierce: 0,
    accent: '#ffb84d',
    icon: '🌀',
    shortDesc: 'Launches invaders backward into trailing foes for Domino Bowl damage.',
    comboHint: 'Punts invaders straight back into Spin-Saws & Mortar blasts!',
  },
  {
    id: 'mortar',
    hotkey: 2,
    name: 'Acorn Mortar',
    school: 'pyro',
    spriteIndex: 2,
    cost: 40,
    upgradeCosts: [55, 85],
    range: 345,
    cooldown: 2.05,
    damage: 36,
    splashRadius: 92,
    knockback: 45,
    slowPct: 0,
    chains: 0,
    pierce: 0,
    accent: '#ff6c47',
    icon: '🌰',
    shortDesc: 'Lobs arcing explosive chestnut shells with wide splash & ember burn.',
    comboHint: 'Deals +40% bonus blast damage to Honey-Tar coated enemies!',
  },
  {
    id: 'saw',
    hotkey: 3,
    name: 'Spin-Saw Totem',
    school: 'saw',
    spriteIndex: 3,
    cost: 45,
    upgradeCosts: [60, 90],
    range: 118,
    cooldown: 0.44,
    damage: 17,
    splashRadius: 0,
    knockback: 0,
    slowPct: 0,
    chains: 0,
    pierce: 0,
    accent: '#f55c7a',
    icon: '⚙️',
    shortDesc: 'Twin whirling brass sawblades that shred every invader passing near.',
    comboHint: 'Deals ×2.2 Shred Bonus to invaders launched by Spring-Flippers or Dora!',
  },
  {
    id: 'tesla',
    hotkey: 4,
    name: 'Tesla Bell-Spire',
    school: 'voltaic',
    spriteIndex: 4,
    cost: 50,
    upgradeCosts: [65, 95],
    range: 235,
    cooldown: 1.22,
    damage: 25,
    splashRadius: 0,
    knockback: 0,
    slowPct: 0,
    chains: 4,
    pierce: 0,
    accent: '#4de6e6',
    icon: '⚡',
    shortDesc: 'Arcs crackling copper lightning across up to 4–6 invaders ignoring shields.',
    comboHint: 'Electrifies Honey-Tar puddles into storm zones!',
  },
  {
    id: 'resin',
    hotkey: 5,
    name: 'Honey-Tar Cauldron',
    school: 'resin',
    spriteIndex: 5,
    cost: 35,
    upgradeCosts: [50, 75],
    range: 185,
    cooldown: 1.8,
    damage: 11,
    splashRadius: 84,
    knockback: 0,
    slowPct: 0.52,
    chains: 0,
    pierce: 0,
    accent: '#f5d04c',
    icon: '🍯',
    shortDesc: 'Coats roads in sticky amber pine-resin: 52% slow & +40% Fire/Zap damage.',
    comboHint: 'Holds enemies inside Mortar, Saw & Tesla kill-zones!',
  },
  {
    id: 'cannon',
    hotkey: 6,
    name: 'Clockwork Cannon',
    school: 'master',
    spriteIndex: 6,
    cost: 55,
    upgradeCosts: [70, 105],
    range: 400,
    cooldown: 1.62,
    damage: 52,
    splashRadius: 0,
    knockback: 65,
    slowPct: 0,
    chains: 0,
    pierce: 3,
    accent: '#52e69c',
    icon: '💣',
    shortDesc: 'Long-range brass rail-gun firing piercing bolts that shatter armor & bosses.',
    comboHint: 'Devastates Porcelain Shields and Wind-Up Bosses down straightaways!',
  },
];

export const KIT_LIST: KitSpec[] = [
  {
    id: 'spanner',
    name: 'Tandem Workshop Kit',
    emblem: '🔧🔑',
    title: 'Balanced Co-Op Partnership',
    desc: 'Balanced power for Dora’s Spanner-Mallet and Enzo’s Wind-Up Key-Spark, with 115 starting Cogs. Starts with Coil-Boosted Duo Tools.',
    cost: 0,
    startCogs: 115,
    hearthBonus: 0,
    malletMult: 1.0,
    contraptionMult: 1.0,
    springDiscount: 0,
    pulseRadiusMult: 1.0,
    startBlueprint: 'coil-mallet',
    accent: '#52e69c',
  },
  {
    id: 'springmaster',
    name: 'Spring-Master',
    emblem: '🌀',
    title: 'Pinball Knockback Ace',
    desc: 'Spring-Flippers cost 20% less and launch 35% farther for massive Domino Bowls. Starts with Bumper Dominoes.',
    cost: 110,
    startCogs: 120,
    hearthBonus: 0,
    malletMult: 1.15,
    contraptionMult: 1.02,
    springDiscount: 0.2,
    pulseRadiusMult: 1.0,
    startBlueprint: 'bumper-dominoes',
    accent: '#ffb84d',
  },
  {
    id: 'voltaic',
    name: 'Voltaic Tinker',
    emblem: '⚡',
    title: 'Carillon Surge Engineer',
    desc: '+35% Wind-Up Magnet-Pulse reach and +1 lightning bounce on Tesla Spires. Starts with Copper Arc-Coil.',
    cost: 150,
    startCogs: 120,
    hearthBonus: 1,
    malletMult: 1.04,
    contraptionMult: 1.08,
    springDiscount: 0,
    pulseRadiusMult: 1.35,
    startBlueprint: 'copper-arc',
    accent: '#4de6e6',
  },
  {
    id: 'architect',
    name: 'Grand Architect',
    emblem: '🏛️',
    title: 'Master Diorama Builder',
    desc: 'Starts with 165 Cogs, +2 Hearth HP, and +12% damage across every contraption. Starts with Master Gear-Ratio.',
    cost: 195,
    startCogs: 165,
    hearthBonus: 2,
    malletMult: 1.06,
    contraptionMult: 1.12,
    springDiscount: 0.1,
    pulseRadiusMult: 1.12,
    startBlueprint: 'master-ratio',
    accent: '#f5d04c',
  },
];

export const BLUEPRINTS: BlueprintSpec[] = [
  // SPRINGCRAFT (4)
  {
    id: 'coil-mallet',
    name: 'Coil-Boosted Duo Tools',
    school: 'spring',
    rarity: 'common',
    icon: '🔧',
    shortDesc: 'Dora’s Mallet & Enzo’s Key-Spark deal +35% damage, launch foes 30% farther, and extend Overclock +2s.',
    flavor: 'Matched brass tools wound on the same watchmaker lathe by Dora & Enzo.',
  },
  {
    id: 'bumper-dominoes',
    name: 'Bumper Dominoes',
    school: 'spring',
    rarity: 'common',
    icon: '🎳',
    shortDesc: 'Spring-Flipper & Mallet knockback collisions deal +65% Domino Bowl AoE damage.',
    flavor: 'One tin soldier toppling into ten is the sweetest percussion in Tinkervale.',
  },
  {
    id: 'double-spring',
    name: 'Twin-Helix Flipper',
    school: 'spring',
    rarity: 'rare',
    icon: '🌀',
    shortDesc: 'Spring-Flippers recharge 30% faster and briefly stun launched invaders for 0.85s.',
    flavor: 'Sends invaders tumbling backward twice before they find their bearings.',
  },
  {
    id: 'catapult-crown',
    name: 'Catapult Crown',
    school: 'spring',
    rarity: 'mythic',
    icon: '👑',
    shortDesc: 'Every Spring-Flipper trigger drops +4 bonus Cogs and flings an extra shockwave ring.',
    flavor: 'Turns every spring pad into a brass coin-minting trampoline.',
  },

  // PYROMANCY (4)
  {
    id: 'roasted-chestnut',
    name: 'Roasted Chestnut Shells',
    school: 'pyro',
    rarity: 'common',
    icon: '🌰',
    shortDesc: 'Acorn Mortars gain +30% splash radius and ignite enemies for 3.2s of ember burn.',
    flavor: 'Crackles like autumn chestnuts pulled straight from Enzo’s brazier.',
  },
  {
    id: 'hearth-cinders',
    name: 'Hearth Cinder-Trail',
    school: 'pyro',
    rarity: 'common',
    icon: '🔥',
    shortDesc: 'Dora’s Mallet swings & Enzo’s Key-Sparks ignite invaders for +26 ember burn damage.',
    flavor: 'Warm hearth sparks leap whenever either partner strikes.',
  },
  {
    id: 'twin-barrels',
    name: 'Twin-Acorn Volley',
    school: 'pyro',
    rarity: 'rare',
    icon: '💥',
    shortDesc: 'Acorn Mortars fire a second mini-shell at a nearby target for 60% damage.',
    flavor: 'Two hot shells in every brass scoop, double the ceramic confetti.',
  },
  {
    id: 'kiln-furnace',
    name: 'Kiln Core Superheat',
    school: 'pyro',
    rarity: 'mythic',
    icon: '🌋',
    shortDesc: 'Burning enemies explode on defeat for 55 AoE fire damage, chaining across crowds!',
    flavor: 'Ignites an entire wave of tin marchers in a golden domino blaze.',
  },

  // SAW-MILL (4)
  {
    id: 'serrated-brass',
    name: 'Serrated Brass Teeth',
    school: 'saw',
    rarity: 'common',
    icon: '⚙️',
    shortDesc: 'Spin-Saw Totems deal +32% damage and spin 20% faster.',
    flavor: 'Hand-filed every morning on Enzo’s whetstone.',
  },
  {
    id: 'shred-frenzy',
    name: 'Pinball Shred-Frenzy',
    school: 'saw',
    rarity: 'common',
    icon: '🪚',
    shortDesc: 'Knocked-back enemies take ×2.8 damage (up from ×2.2) from Spin-Saws and bleed sparks.',
    flavor: 'Punt them straight into the sawmill for instant brass shavings.',
  },
  {
    id: 'orbiting-blades',
    name: 'Orbiting Saw-Escort',
    school: 'saw',
    rarity: 'rare',
    icon: '🎡',
    shortDesc: 'Twin miniature brass buzzsaws orbit both Dora and Enzo separately, slicing invaders on contact.',
    flavor: 'Turns both partners’ sprints into twin miniature sawmills.',
  },
  {
    id: 'clock-ripper',
    name: 'Grand Timber-Ripper',
    school: 'saw',
    rarity: 'mythic',
    icon: '🩸',
    shortDesc: 'Spin-Saws gain +38% reach and ignore Porcelain Shield armor completely.',
    flavor: 'Cuts through glazed porcelain shields like warm cedar.',
  },

  // VOLTAIC (4)
  {
    id: 'copper-arc',
    name: 'Copper Arc-Coil',
    school: 'voltaic',
    rarity: 'common',
    icon: '⚡',
    shortDesc: 'Tesla Bell-Spires chain to +2 additional invaders and deal +22% arc damage.',
    flavor: 'Hand-wound copper wire humming with bright turquoise static.',
  },
  {
    id: 'static-spanner',
    name: 'Static Spanner & Key',
    school: 'voltaic',
    rarity: 'common',
    icon: '🌩️',
    shortDesc: 'Dora’s Mallet & Enzo’s Key-Spark hits zap 3 nearby invaders with 22-damage chain lightning.',
    flavor: 'One clank of brass or turn of the key sends sparks leaping down the lane.',
  },
  {
    id: 'overvolt-chime',
    name: 'Overvolt Chime-Pulse',
    school: 'voltaic',
    rarity: 'rare',
    icon: '🔔',
    shortDesc: 'Dora & Enzo’s Tandem Carillon Pulse cools down 28% faster and shocks every foe in both rings.',
    flavor: 'A twin crystal bell toll that rattles every wind-up spring in the valley.',
  },
  {
    id: 'storm-capacitor',
    name: 'Grand Storm Capacitor',
    school: 'voltaic',
    rarity: 'mythic',
    icon: '💠',
    shortDesc: 'Tesla Bell-Spires have a 35% chance to trigger a free super-bolt for ×2.2 crit damage!',
    flavor: 'Stores miniature thunderheads inside a hand-blown glass dome.',
  },

  // RESIN-LORE (4)
  {
    id: 'thick-pine-sap',
    name: 'Thick Pine-Resin',
    school: 'resin',
    rarity: 'common',
    icon: '🍯',
    shortDesc: 'Honey-Tar puddles last 45% longer and slow invaders up to 64%.',
    flavor: 'Golden maple-pine lacquer harvested from the workshop eaves.',
  },
  {
    id: 'amber-brittle',
    name: 'Amber-Brittle Glaze',
    school: 'resin',
    rarity: 'common',
    icon: '🟨',
    shortDesc: 'Resin-coated invaders take +30% extra damage from ALL contraptions and both partners.',
    flavor: 'Turns sturdy tin armor brittle as caramelized sugar.',
  },
  {
    id: 'sticky-cogs',
    name: 'Gilded Sap-Harvester',
    school: 'resin',
    rarity: 'rare',
    icon: '🪙',
    shortDesc: 'Defeating resin-coated invaders drops +50% extra Brass Cogs.',
    flavor: 'Traps every loose gearwheel right inside the honey glaze.',
  },
  {
    id: 'royal-amber',
    name: 'Royal Amber Flood',
    school: 'resin',
    rarity: 'mythic',
    icon: '🏺',
    shortDesc: 'Honey-Tar Cauldrons splash +40% wider puddles that deal continuous acid-amber ticks.',
    flavor: 'Floods the cobblestones in warm, gleaming golden slow-motion.',
  },

  // MASTER-KEY (4)
  {
    id: 'master-ratio',
    name: 'Master Gear-Ratio',
    school: 'master',
    rarity: 'common',
    icon: '🔑',
    shortDesc: 'All contraptions fire 16% faster and Clockwork Cannons pierce +2 extra targets.',
    flavor: 'Zero-friction Swiss brass escapements fitted to every tabletop post.',
  },
  {
    id: 'salvage-magnet',
    name: 'Brass Salvage Magnet',
    school: 'master',
    rarity: 'common',
    icon: '🧲',
    shortDesc: '+18% Cogs from all invaders and +22% movement speed for Dora & Enzo.',
    flavor: 'Loose clockwork cogs leap straight into Enzo’s felt pouch.',
  },
  {
    id: 'overclock-anthem',
    name: 'Overclock Anthem',
    school: 'master',
    rarity: 'rare',
    icon: '🎵',
    shortDesc: 'Overclocked contraptions fire +90% faster (up from +65%) and deal +25% bonus damage.',
    flavor: 'When the music-box speeds up, every spring and cannon dances in double time.',
  },
  {
    id: 'sovereign-clock',
    name: 'Sovereign Escapement',
    school: 'master',
    rarity: 'mythic',
    icon: '🕰️',
    shortDesc: '+35% damage to Wind-Up Bosses, +2 Hearth HP healed immediately, and cheaper upgrades!',
    flavor: 'The master blueprint signed by Dora & Enzo in gold leaf.',
  },
];

export const MASTERWORK_SYNERGIES: MasterworkSpec[] = [
  {
    id: 'pinball-foundry',
    name: 'PINBALL FOUNDRY',
    schools: ['spring', 'saw'],
    icon: '🎡',
    emblem: '🌀⚙️',
    desc: 'Springcraft + Saw-Mill: Every Spring-Flipper or Mallet launch fires 3 piercing brass saw-discs toward nearby foes!',
    accent: '#ff8a5c',
  },
  {
    id: 'stormbrewer-vat',
    name: 'STORMBREWER VAT',
    schools: ['voltaic', 'resin'],
    icon: '🌩️',
    emblem: '⚡🍯',
    desc: 'Voltaic + Resin-Lore: Every Honey-Tar puddle crackles continuously with storm lightning, shocking all slowed invaders!',
    accent: '#6ae8ff',
  },
  {
    id: 'ember-catapult',
    name: 'EMBER CATAPULT',
    schools: ['pyro', 'spring'],
    icon: '☄️',
    emblem: '🔥🌀',
    desc: 'Pyromancy + Springcraft: Acorn Mortar impacts spawn bouncing Brass Ember Mines that detonate on passing invaders!',
    accent: '#ff9e40',
  },
  {
    id: 'grand-carillon',
    name: 'GRAND CARILLON OVERDRIVE',
    schools: ['master', 'voltaic'],
    icon: '🔔',
    emblem: '🔑⚡',
    desc: 'Master-Key + Voltaic: Dora & Enzo’s Tandem Carillon Pulse arcs golden lightning from EVERY contraption simultaneously!',
    accent: '#68ffca',
  },
  {
    id: 'molten-millworks',
    name: 'MOLTEN MILLWORKS',
    schools: ['saw', 'pyro'],
    icon: '🔥',
    emblem: '⚙️🔥',
    desc: 'Saw-Mill + Pyromancy: Spin-Saw kills erupt in radial molten flame bursts igniting and splashing nearby crowds!',
    accent: '#ff5c6c',
  },
  {
    id: 'golden-heart',
    name: 'GOLDEN CLOCKWORK HEART',
    schools: ['master', 'resin'],
    icon: '💛',
    emblem: '🔑🍯',
    desc: 'Master-Key + Resin-Lore: Every wave start mends +2 Hearth HP, mints +35 bonus Cogs, and grants Dora & Enzo a Brass Ward!',
    accent: '#ffe378',
  },
];

export const INVADER_SPECS: Record<InvaderId, InvaderSpec> = {
  marcher: {
    id: 'marcher',
    name: 'Tin-Key Marcher',
    spriteIndex: 0,
    hp: 62,
    speed: 68,
    radius: 20,
    cogReward: 10,
    scoreReward: 95,
    hearthDamage: 1,
    armored: false,
    flying: false,
    explodes: false,
    jamsTowers: false,
    accent: '#e85d50',
  },
  beetle: {
    id: 'beetle',
    name: 'Clockwork Beetle-Skitter',
    spriteIndex: 1,
    hp: 40,
    speed: 112,
    radius: 17,
    cogReward: 9,
    scoreReward: 110,
    hearthDamage: 1,
    armored: false,
    flying: false,
    explodes: false,
    jamsTowers: false,
    accent: '#4cd98c',
  },
  shield: {
    id: 'shield',
    name: 'Porcelain Shield-Drum',
    spriteIndex: 2,
    hp: 145,
    speed: 48,
    radius: 24,
    cogReward: 17,
    scoreReward: 185,
    hearthDamage: 2,
    armored: true,
    flying: false,
    explodes: false,
    jamsTowers: false,
    accent: '#5ca9f5',
  },
  moth: {
    id: 'moth',
    name: 'Paper-Moth Glider',
    spriteIndex: 3,
    hp: 54,
    speed: 96,
    radius: 18,
    cogReward: 12,
    scoreReward: 135,
    hearthDamage: 1,
    armored: false,
    flying: true,
    explodes: false,
    jamsTowers: false,
    accent: '#f5be5c',
  },
  kettle: {
    id: 'kettle',
    name: 'Coal-Kettle Bomber',
    spriteIndex: 4,
    hp: 115,
    speed: 58,
    radius: 23,
    cogReward: 16,
    scoreReward: 175,
    hearthDamage: 2,
    armored: false,
    flying: false,
    explodes: true,
    jamsTowers: false,
    accent: '#ff7a45',
  },
  sapper: {
    id: 'sapper',
    name: 'Cuckoo Sapper-Imp',
    spriteIndex: 5,
    hp: 76,
    speed: 82,
    radius: 20,
    cogReward: 15,
    scoreReward: 165,
    hearthDamage: 1,
    armored: false,
    flying: false,
    explodes: false,
    jamsTowers: true,
    accent: '#c48aff',
  },
};

export const DIORAMAS: DioramaSpec[] = [
  {
    index: 0,
    name: 'Sunlit Maple Workshop',
    subtitle: 'Diorama I · Carved Walnut & Moss Creek',
    bossName: 'Baron Tin-Crank',
    bossEmblem: '🥁',
    bossTitle: 'Grand Wind-Up Nutcracker Colossus',
    bossSpriteIndex: 0,
    bossHp: 920,
    bossSpeed: 36,
    bossRadius: 42,
    bossIntroLine: 'Baron Tin-Crank marches onto the walnut bridge! Punt his retinue into Spin-Saws and Overclock our Cannons!',
    bossPhase2Line: 'His brass shoulders are overheating—watch the shockwave march and hammer him back!',
    bossDefeatLine: 'Baron Tin-Crank’s mainspring snapped into golden confetti! Onward to the Tea-Garden!',
    lanes: [
      [
        { x: 76, y: 225 },
        { x: 350, y: 225 },
        { x: 465, y: 270 },
        { x: 475, y: 455 },
        { x: 645, y: 510 },
        { x: 840, y: 475 },
        { x: 925, y: 340 },
        { x: 1130, y: 355 },
      ],
    ],
    hearthPos: { x: 1135, y: 355 },
    sockets: [
      { id: 0, x: 245, y: 162, kind: 'pad' },
      { id: 1, x: 255, y: 295, kind: 'path' },
      { id: 2, x: 405, y: 345, kind: 'path' },
      { id: 3, x: 552, y: 235, kind: 'pad' },
      { id: 4, x: 560, y: 425, kind: 'path' },
      { id: 5, x: 705, y: 430, kind: 'pad' },
      { id: 6, x: 725, y: 572, kind: 'path' },
      { id: 7, x: 860, y: 275, kind: 'pad' },
      { id: 8, x: 965, y: 435, kind: 'path' },
      { id: 9, x: 1030, y: 280, kind: 'pad' },
    ],
    invaderPool: ['marcher', 'beetle', 'shield', 'moth'],
    roadColor: '#9c7853',
    roadBorder: '#47301e',
    accent: '#ffb84d',
    frameWood: '#c9904a',
  },
  {
    index: 1,
    name: 'Terracotta Tea-Garden',
    subtitle: 'Diorama II · Glazed Ceramic & Koi Stones',
    bossName: 'Empress Kitsune-Bell',
    bossEmblem: '🦊',
    bossTitle: 'Porcelain Clockwork Automaton',
    bossSpriteIndex: 1,
    bossHp: 1280,
    bossSpeed: 42,
    bossRadius: 43,
    bossIntroLine: 'Empress Kitsune-Bell glides across the koi stones! Slow her with Honey-Tar and chain Tesla lightning!',
    bossPhase2Line: 'Her ceramic temple-bells chime in Phase II—keep the central courtyard electrified!',
    bossDefeatLine: 'The Porcelain Empress bows in a shower of turquoise chimes! To the Attic Railway!',
    lanes: [
      [
        { x: 76, y: 190 },
        { x: 350, y: 195 },
        { x: 545, y: 310 },
        { x: 685, y: 365 },
        { x: 905, y: 365 },
        { x: 1135, y: 365 },
      ],
      [
        { x: 76, y: 535 },
        { x: 350, y: 530 },
        { x: 545, y: 420 },
        { x: 685, y: 365 },
        { x: 905, y: 365 },
        { x: 1135, y: 365 },
      ],
    ],
    hearthPos: { x: 1138, y: 365 },
    sockets: [
      { id: 0, x: 245, y: 262, kind: 'path' },
      { id: 1, x: 245, y: 462, kind: 'path' },
      { id: 2, x: 435, y: 170, kind: 'pad' },
      { id: 3, x: 435, y: 365, kind: 'pad' },
      { id: 4, x: 435, y: 558, kind: 'pad' },
      { id: 5, x: 625, y: 278, kind: 'path' },
      { id: 6, x: 625, y: 452, kind: 'path' },
      { id: 7, x: 785, y: 292, kind: 'pad' },
      { id: 8, x: 785, y: 438, kind: 'pad' },
      { id: 9, x: 970, y: 295, kind: 'path' },
    ],
    invaderPool: ['marcher', 'beetle', 'shield', 'moth', 'sapper'],
    roadColor: '#8f7d6e',
    roadBorder: '#3b2f2a',
    accent: '#4de6e6',
    frameWood: '#52b8c4',
  },
  {
    index: 2,
    name: 'Candlelit Attic Railway',
    subtitle: 'Diorama III · Brass Trestles & Switchbacks',
    bossName: 'Iron-Boiler Dreadnought',
    bossEmblem: '🚂',
    bossTitle: 'Steam-Locomotive Siege Engine',
    bossSpriteIndex: 2,
    bossHp: 1680,
    bossSpeed: 34,
    bossRadius: 45,
    bossIntroLine: 'All aboard for trouble—the Iron-Boiler Dreadnought is steaming down the trestle! Crack its boiler with Cannons!',
    bossPhase2Line: 'Full steam ahead! Drop Spring-Flippers on the hairpin switchback to stall its boiler!',
    bossDefeatLine: 'Steam-whistle silenced! One final curtain rises—the Grand Orrery Toy-Theater!',
    lanes: [
      [
        { x: 76, y: 185 },
        { x: 865, y: 195 },
        { x: 925, y: 275 },
        { x: 850, y: 365 },
        { x: 350, y: 375 },
        { x: 290, y: 465 },
        { x: 365, y: 545 },
        { x: 925, y: 545 },
        { x: 1020, y: 435 },
        { x: 1135, y: 365 },
      ],
    ],
    hearthPos: { x: 1140, y: 365 },
    sockets: [
      { id: 0, x: 265, y: 268, kind: 'pad' },
      { id: 1, x: 475, y: 268, kind: 'path' },
      { id: 2, x: 695, y: 268, kind: 'path' },
      { id: 3, x: 995, y: 255, kind: 'pad' },
      { id: 4, x: 495, y: 455, kind: 'path' },
      { id: 5, x: 715, y: 455, kind: 'path' },
      { id: 6, x: 865, y: 465, kind: 'pad' },
      { id: 7, x: 215, y: 455, kind: 'pad' },
      { id: 8, x: 1020, y: 545, kind: 'pad' },
      { id: 9, x: 1015, y: 350, kind: 'path' },
    ],
    invaderPool: ['marcher', 'beetle', 'shield', 'kettle', 'sapper'],
    roadColor: '#7a5d47',
    roadBorder: '#302016',
    accent: '#ff7a45',
    frameWood: '#d47c44',
  },
  {
    index: 3,
    name: 'Grand Orrery Toy-Theater',
    subtitle: 'Diorama IV · Velvet Stage & Brass Planets',
    bossName: 'Maestro Marionette-Rex',
    bossEmblem: '🎭',
    bossTitle: 'Six-Armed Puppetmaster Sovereign',
    bossSpriteIndex: 3,
    bossHp: 2150,
    bossSpeed: 38,
    bossRadius: 48,
    bossIntroLine: 'Curtain up! Maestro Marionette-Rex commands the entire toy-theater—unleash every Masterwork contraption!',
    bossPhase2Line: 'Maestro snaps into Encore Tempo! Trigger Enzo’s Wind-Up Pulse and shatter the puppet strings!',
    bossDefeatLine: 'Standing ovation! The Grand Orrery shines in peace—Dora & Enzo are the Masters of Tinkervale!',
    lanes: [
      [
        { x: 76, y: 185 },
        { x: 385, y: 190 },
        { x: 590, y: 250 },
        { x: 840, y: 270 },
        { x: 1015, y: 355 },
        { x: 1135, y: 365 },
      ],
      [
        { x: 76, y: 545 },
        { x: 385, y: 540 },
        { x: 590, y: 480 },
        { x: 840, y: 460 },
        { x: 1015, y: 375 },
        { x: 1135, y: 365 },
      ],
    ],
    hearthPos: { x: 1140, y: 365 },
    sockets: [
      { id: 0, x: 250, y: 262, kind: 'path' },
      { id: 1, x: 250, y: 468, kind: 'path' },
      { id: 2, x: 465, y: 282, kind: 'path' },
      { id: 3, x: 465, y: 448, kind: 'path' },
      { id: 4, x: 640, y: 172, kind: 'pad' },
      { id: 5, x: 640, y: 365, kind: 'pad' },
      { id: 6, x: 640, y: 558, kind: 'pad' },
      { id: 7, x: 830, y: 365, kind: 'path' },
      { id: 8, x: 935, y: 255, kind: 'pad' },
      { id: 9, x: 935, y: 475, kind: 'pad' },
    ],
    invaderPool: ['marcher', 'beetle', 'shield', 'moth', 'kettle', 'sapper'],
    roadColor: '#6b4c57',
    roadBorder: '#2a1822',
    accent: '#ffe378',
    frameWood: '#e3ba59',
  },
];

export function contraptionById(id: ContraptionId): ContraptionSpec {
  return CONTRAPTION_LIST.find((c) => c.id === id) ?? CONTRAPTION_LIST[0];
}

export function kitById(id: KitId): KitSpec {
  return KIT_LIST.find((k) => k.id === id) ?? KIT_LIST[0];
}

export function blueprintById(id: string): BlueprintSpec | undefined {
  return BLUEPRINTS.find((b) => b.id === id);
}

export function activeMasterworksFor(blueprintIds: string[]): MasterworkSpec[] {
  const schools = new Set<CraftSchool>();
  for (const id of blueprintIds) {
    const bp = blueprintById(id);
    if (bp) schools.add(bp.school);
  }
  return MASTERWORK_SYNERGIES.filter((m) => schools.has(m.schools[0]) && schools.has(m.schools[1]));
}

export function newlyUnlockedMasterworks(currentIds: string[], candidateId: string): MasterworkSpec[] {
  const before = new Set(activeMasterworksFor(currentIds).map((m) => m.id));
  const after = activeMasterworksFor([...currentIds, candidateId]);
  return after.filter((m) => !before.has(m.id));
}

export function utcDateKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function dailyConfigFor(dateKey: string): { seed: number; kit: KitId; bonusBlueprint: string } {
  const h = hashString(`tinkervale-daily-${dateKey}`);
  const kit = KIT_LIST[h % KIT_LIST.length].id;
  const bonusBlueprint = BLUEPRINTS[(h >>> 4) % BLUEPRINTS.length].id;
  return { seed: (h ^ 0xa53c91d7) >>> 0, kit, bonusBlueprint };
}
