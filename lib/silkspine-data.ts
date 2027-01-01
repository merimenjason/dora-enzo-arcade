// Pure data & roguelite synergy catalogue for SILKSPINE (Game 164 of Dora & Enzo's Arcade).
// Zero DOM dependencies — shared cleanly by engine, AI playtest bot, tests, and client UI.

export type InkElement = 'silk' | 'gold' | 'ink' | 'wave' | 'origami' | 'thunder';
export type StanceId = 'swallow' | 'crane' | 'anvil' | 'eclipse';
export type ScrollNodeKind = 'combat' | 'shop' | 'shrine' | 'vault' | 'boss' | 'elite' | 'storm' | 'rescue';

export interface StanceSpec {
  id: StanceId;
  name: string;
  kanji: string;
  title: string;
  desc: string;
  cost: number;
  maxHp: number;
  swingAccel: number;
  cleavePower: number;
  tetherRange: number;
  startSeal: string;
  accent: string;
}

export interface InkSealSpec {
  id: string;
  name: string;
  element: InkElement;
  rarity: 'common' | 'rare' | 'mythic';
  icon: string;
  price: number;
  shortDesc: string;
  detail: string;
}

export interface DualScrollSpec {
  id: string;
  name: string;
  kanji: string;
  elements: [InkElement, InkElement];
  icon: string;
  desc: string;
}

export interface AtelierUpgradeSpec {
  id: 'vitality' | 'brush' | 'silk' | 'coin';
  name: string;
  desc: string;
  maxRank: number;
  baseCost: number;
  stepCost: number;
}

export type YokaiId = 'lantern' | 'ronin' | 'crane' | 'drum' | 'serpent' | 'censer';

export interface YokaiSpec {
  id: YokaiId;
  name: string;
  spriteIndex: number; // 1..6 in cast sheet (0 = Dora & Enzo, 7 = Anchor Lantern, 8 = Origami Reliquary)
  hp: number;
  radius: number;
  speed: number;
  armored: boolean;
  shoots: boolean;
  hoverY: number; // preferred normalized altitude (0.2..0.75)
  score: number;
  goldDrop: number;
}

export interface ActSpec {
  index: number;
  id: string;
  name: string;
  subtitle: string;
  bossName: string;
  bossKanji: string;
  bossTitle: string;
  bossSpriteIndex: number; // 0..3 in boss sheet
  bossHp: number;
  bossRadius: number;
  bossIntroLine: string;
  bossPhase2Line: string;
  bossDefeatLine: string;
  yokaiPool: YokaiId[];
  paperTop: string;
  paperBottom: string;
  deckTop: string;
  deckBottom: string;
  deckTrim: string;
  accent: string;
  inkTint: string;
}

export const ELEMENT_META: Record<InkElement, { label: string; color: string; icon: string }> = {
  silk: { label: 'Vermilion Silk', color: '#ff5247', icon: '🧵' },
  gold: { label: 'Kintsugi Gold', color: '#ffd257', icon: '✨' },
  ink: { label: 'Sumi-e Ink', color: '#c4b8ff', icon: '🖌️' },
  wave: { label: 'Great Wave', color: '#4fd2ff', icon: '🌊' },
  origami: { label: 'Paper Origami', color: '#ff9ec7', icon: '🦢' },
  thunder: { label: 'Temple Thunder', color: '#ffe866', icon: '⚡' },
};

export const STANCE_LIST: StanceSpec[] = [
  {
    id: 'swallow',
    name: 'Crimson Swallow',
    kanji: '燕',
    title: 'Balanced Acrobatic Blade',
    desc: 'Crisp pendulum swings and clean aerial resets. Starts with Vermilion Thread.',
    cost: 0,
    maxHp: 6,
    swingAccel: 1.0,
    cleavePower: 1.0,
    tetherRange: 430,
    startSeal: 'vermilion-thread',
    accent: '#ff5247',
  },
  {
    id: 'crane',
    name: 'Gale Crane',
    kanji: '鶴',
    title: 'Sky-Reach Tether Master',
    desc: '+22% Silk Tether reach and faster Ink-Focus recharge. Starts with Folded Flock.',
    cost: 110,
    maxHp: 5,
    swingAccel: 1.14,
    cleavePower: 1.04,
    tetherRange: 525,
    startSeal: 'folded-flock',
    accent: '#ff9ec7',
  },
  {
    id: 'anvil',
    name: 'Kintsugi Anvil',
    kanji: '金',
    title: 'Armored Gold-Leaf Breaker',
    desc: '+2 Max HP and +22% cleave damage. Starts with Gold Fracture.',
    cost: 150,
    maxHp: 8,
    swingAccel: 0.94,
    cleavePower: 1.22,
    tetherRange: 410,
    startSeal: 'gold-fracture',
    accent: '#ffd257',
  },
  {
    id: 'eclipse',
    name: 'Eclipse Brush',
    kanji: '蝕',
    title: 'High-Crit Calligraphy Duelist',
    desc: 'Blistering swing torque (+18%) and lethal sumi-e crits. Starts with Sumi Afterimage.',
    cost: 195,
    maxHp: 5,
    swingAccel: 1.18,
    cleavePower: 1.16,
    tetherRange: 465,
    startSeal: 'sumi-afterimage',
    accent: '#c4b8ff',
  },
];

export const INK_SEALS: InkSealSpec[] = [
  // VERMILION SILK (4)
  {
    id: 'vermilion-thread',
    name: 'Vermilion Thread',
    element: 'silk',
    rarity: 'common',
    icon: '🧵',
    price: 45,
    shortDesc: 'Each tether burns enemies near its anchor for 10 damage.',
    detail: 'Aim at a lantern above a crowd to scorch several enemies at once.',
  },
  {
    id: 'silk-whip',
    name: 'Spider-Loom Whip',
    element: 'silk',
    rarity: 'common',
    icon: '🕸️',
    price: 50,
    shortDesc: '+20% tether reach. Charged releases and dashes pull in nearby yokai.',
    detail: 'Woven silk reels targets inward as Dora arcs past, lining up huge multi-cleaves.',
  },
  {
    id: 'crimson-knot',
    name: 'Crimson Knot',
    element: 'silk',
    rarity: 'rare',
    icon: '🎀',
    price: 68,
    shortDesc: 'Charged releases and dashes launch 3 piercing homing needles.',
    detail: 'Snapping free of a tether whips three crimson silk darts dealing 22 dmg each.',
  },
  {
    id: 'loom-sovereign',
    name: 'Loom of the Empress',
    element: 'silk',
    rarity: 'mythic',
    icon: '👑',
    price: 95,
    shortDesc: 'Grapple releases travel 35% faster and cut for an extra 0.2 seconds.',
    detail: 'Charged releases also protect Dora for an extra tenth of a second.',
  },

  // KINTSUGI GOLD (4)
  {
    id: 'gold-fracture',
    name: 'Gold Fracture',
    element: 'gold',
    rarity: 'common',
    icon: '✨',
    price: 45,
    shortDesc: 'Ignore the armour penalty. Seal shatters deal 2.5× base damage.',
    detail: 'Molten lacquer cracks open hardened porcelain shells and shatters Colossus seals.',
  },
  {
    id: 'gilded-edge',
    name: 'Gilded Brush-Edge',
    element: 'gold',
    rarity: 'common',
    icon: '⚱️',
    price: 52,
    shortDesc: '+28% Critical Cleave chance; crits shower +6 bonus Gold Leaf.',
    detail: 'Each gold-veined critical cleave rings like temple bronze and fills your pouch.',
  },
  {
    id: 'kintsugi-ward',
    name: 'Kintsugi Mending',
    element: 'gold',
    rarity: 'rare',
    icon: '🛡️',
    price: 68,
    shortDesc: 'Gain one Ward on seal breaks and between chambers.',
    detail: 'Broken armor mends itself in gleaming gold leaf, absorbing enemy hits cleanly.',
  },
  {
    id: 'imperial-hanko',
    name: 'Imperial Gold Hanko',
    element: 'gold',
    rarity: 'mythic',
    icon: '💮',
    price: 95,
    shortDesc: 'Every fourth combo hit unleashes a stamp for 55 base damage within 240 px.',
    detail: 'Stamps the ancient imperial crest directly onto the scroll with screen-shaking impact.',
  },

  // SUMI-E INK (4)
  {
    id: 'sumi-afterimage',
    name: 'Sumi Afterimage',
    element: 'ink',
    rarity: 'common',
    icon: '🖌️',
    price: 45,
    shortDesc: 'Charged releases and dashes leave a blade that deals 24 base damage per pulse.',
    detail: 'Thick calligraphy strokes linger in midair and slice any yokai drifting through them.',
  },
  {
    id: 'focus-well',
    name: 'Inkstone Stillness',
    element: 'ink',
    rarity: 'common',
    icon: '🌑',
    price: 50,
    shortDesc: 'Ink-Focus bullet-time lasts +55% longer and empowers the next Cleave by +40%.',
    detail: 'Slowing time lets Dora paint surgical weak-point strikes across chaotic boss volleys.',
  },
  {
    id: 'calligraphy-nova',
    name: 'Dragon-Stroke Sweep',
    element: 'ink',
    rarity: 'rare',
    icon: '🖋️',
    price: 68,
    shortDesc: 'Increase cleave radius by 38% and hovering blade radius by 20 px.',
    detail: 'A wider brush catches foes just outside your path.',
  },
  {
    id: 'void-scroll',
    name: 'Scroll of Black Jade',
    element: 'ink',
    rarity: 'mythic',
    icon: '📜',
    price: 95,
    shortDesc: 'Parry an orb to fire two piercing ink bolts for 44 base damage each.',
    detail: 'Turns enemy bullet storms into counter-fire ink spears streaking toward the boss.',
  },

  // GREAT WAVE (4)
  {
    id: 'tidal-release',
    name: 'Hokusai Crest',
    element: 'wave',
    rarity: 'common',
    icon: '🌊',
    price: 45,
    shortDesc: 'Charged cuts and dashes send an indigo wave for 26 base damage.',
    detail: 'One wave can pass through an entire row of yokai.',
  },
  {
    id: 'sea-mist',
    name: 'Torii Sea-Mist',
    element: 'wave',
    rarity: 'common',
    icon: '💧',
    price: 54,
    shortDesc: 'Heal one heart between chambers and bounce higher from the floor.',
    detail: 'Cool coastal spray mends Dora’s cloak between chambers and launches high rebounds.',
  },
  {
    id: 'riptide-parry',
    name: 'Riptide Deflector',
    element: 'wave',
    rarity: 'rare',
    icon: '🌀',
    price: 68,
    shortDesc: 'Every parry reflects the orb as a homing shot for 58 base damage.',
    detail: 'Reverses enemy lantern-fire and ink-orbs into blazing cerulean counter-missiles.',
  },
  {
    id: 'abyssal-surge',
    name: 'Tsunami Sovereign',
    element: 'wave',
    rarity: 'mythic',
    icon: '🐋',
    price: 95,
    shortDesc: 'Waves grow 45% larger. Ordinary yokai shots slow by 32%.',
    detail: 'Floods the battle scroll with towering painted surf that overwhelms boss arenas.',
  },

  // PAPER ORIGAMI (4)
  {
    id: 'folded-flock',
    name: 'Folded Flock',
    element: 'origami',
    rarity: 'common',
    icon: '🦢',
    price: 45,
    shortDesc: 'Body hits with the brush fold two seeking cranes for 18 base damage each.',
    detail: 'Crisp crimson origami birds dart from your brush-blade to hunt elusive fliers.',
  },
  {
    id: 'lucky-lotus',
    name: 'Origami Lotus',
    element: 'origami',
    rarity: 'common',
    icon: '🪷',
    price: 52,
    shortDesc: '+2 Max HP and hidden Origami Reliquaries grant double Gold Leaf + 1 Ward.',
    detail: 'Enzo’s paper-craft charm fortifies Dora’s stamina and amplifies secret shrines.',
  },
  {
    id: 'paper-bloom',
    name: 'Thousand-Fold Burst',
    element: 'origami',
    rarity: 'rare',
    icon: '🌸',
    price: 66,
    shortDesc: 'Defeated yokai burst into 4 tracking origami cranes dealing 22 dmg each.',
    detail: 'Starts dazzling chain reactions where every KO fills the sky with homing paper wings.',
  },
  {
    id: 'celestial-crane',
    name: 'Celestial Crane-King',
    element: 'origami',
    rarity: 'mythic',
    icon: '🕊️',
    price: 95,
    shortDesc: 'Cranes fly 32% faster, hit up to 3 foes and deal 45% more damage.',
    detail: 'Elevates paper-craft into razor-winged gilded spirits that shred colossal bosses.',
  },

  // TEMPLE THUNDER (4)
  {
    id: 'raijin-drum',
    name: 'Raijin Tether-Spark',
    element: 'thunder',
    rarity: 'common',
    icon: '⚡',
    price: 45,
    shortDesc: 'Body hits arc lightning to two other foes for 26 base damage.',
    detail: 'Cracks of golden-cyan thunder leap across the painted scroll from every blade impact.',
  },
  {
    id: 'sky-chime',
    name: 'Bronze Sky-Chime',
    element: 'thunder',
    rarity: 'common',
    icon: '🔔',
    price: 50,
    shortDesc: 'Each combo hit adds 10% cleave damage, up to 90% at nine hits.',
    detail: 'Rewards nonstop aerial grapple-cleave chains with escalating harmonic thunder.',
  },
  {
    id: 'thunder-stamp',
    name: 'Storm-Taiko Pulse',
    element: 'thunder',
    rarity: 'rare',
    icon: '🥁',
    price: 68,
    shortDesc: 'Dash to strike up to two nearby foes with lightning.',
    detail: 'Pairs instant dash-cleaves with sky-splitting bolts that stun non-boss yokai.',
  },
  {
    id: 'eclipse-raijin',
    name: 'Crown of Raijin',
    element: 'thunder',
    rarity: 'mythic',
    icon: '🌩️',
    price: 95,
    shortDesc: 'All lightning chains jump +3 extra targets and recharge Ink-Focus by 20% per arc.',
    detail: 'Turns the entire sky into a crackling lattice of gold-and-azure temple thunder.',
  },
];

// Late techniques use the same catalogue, discovery and draft path as the starting seals.
const techniques: [InkElement, string, string, InkSealSpec['rarity'], string][] = [
  ['silk', 'needle-eye', 'Needle’s Eye', 'common', 'Perfect releases send a needle through the target.'],
  ['silk', 'relay', 'Relay Knot', 'rare', 'Pass the tether to another anchor to send a lightning arc.'],
  ['silk', 'longbow', 'Longbow', 'common', 'Charged cuts travel 20% faster.'],
  ['silk', 'frayed', 'Frayed Cord', 'mythic', 'Double perfect damage. Missed perfects break your Ward.'],
  ['gold', 'lacquer', 'New Lacquer', 'common', 'Start each fight with at least two Ward.'],
  ['gold', 'chisel', 'Chisel', 'rare', 'Seal breaks stagger the guardian for an extra half second.'],
  ['gold', 'toll', 'Bell Toll', 'common', 'Recover 12 gold for every broken seal.'],
  ['gold', 'pact', 'Gilded Pact', 'mythic', 'Gain 45% cleave damage but lose two maximum hearts.'],
  ['ink', 'pool', 'Deep Well', 'common', 'Focus refills 50% faster.'],
  ['ink', 'echo', 'Echo Stroke', 'rare', 'Perfect cuts leave an ink blade.'],
  ['ink', 'night', 'Night Study', 'common', 'A focused strike restores a quarter of your ink.'],
  ['ink', 'phantom', 'Phantom Hand', 'mythic', 'Perfect cuts replay the slash as a second ink wave.'],
  ['wave', 'crest', 'High Tide', 'common', 'Touching the floor resets your dash.'],
  ['wave', 'foam', 'White Foam', 'common', 'Recover one heart when you break a guardian seal.'],
  ['wave', 'undertow', 'Undertow', 'rare', 'Each reflected orb creates a wave.'],
  ['wave', 'flood', 'Floodgate', 'mythic', 'Release twin waves on a perfect stroke.'],
  ['origami', 'pinwheel', 'Pinwheel', 'common', 'Dash to launch a crane.'],
  ['origami', 'fan', 'Folding Fan', 'rare', 'Every flock includes two extra birds.'],
  ['origami', 'nest', 'Hidden Nest', 'common', 'A lotus restores two extra hearts.'],
  ['origami', 'phoenix', 'Paper Phoenix', 'mythic', 'Losing a Ward releases five golden cranes.'],
  ['thunder', 'drumroll', 'Drumroll', 'common', 'Reduce dash recovery by a third.'],
  ['thunder', 'fork', 'Forked Sky', 'common', 'Lightning jumps to one extra foe.'],
  ['thunder', 'flash', 'Flashpoint', 'rare', 'A parry arcs lightning to up to two nearby foes.'],
  ['thunder', 'tempest', 'Eye of the Storm', 'mythic', 'A perfect cut arcs through up to four nearby foes.'],
];
for (const [element, id, name, rarity, shortDesc] of techniques)
  INK_SEALS.push({
    id,
    name,
    element,
    rarity,
    shortDesc,
    detail: shortDesc,
    icon: ELEMENT_META[element].icon,
    price: rarity === 'mythic' ? 105 : rarity === 'rare' ? 70 : 45,
  });

export const DUAL_SCROLLS: DualScrollSpec[] = [
  {
    id: 'gilded-thread',
    name: 'GILDED THREAD',
    kanji: '金糸',
    elements: ['silk', 'gold'],
    icon: '🧵',
    desc: 'Silk + Gold: Your taut grapple rope burns with molten gold, slicing foes & shots touching the line!',
  },
  {
    id: 'ink-tsunami',
    name: 'INK TSUNAMI',
    kanji: '墨浪',
    elements: ['ink', 'wave'],
    icon: '🌊',
    desc: 'Ink + Wave: Each charged release and dash sends a giant curling wave.',
  },
  {
    id: 'thousand-gold-cranes',
    name: 'THOUSAND GOLD CRANES',
    kanji: '千鶴',
    elements: ['gold', 'origami'],
    icon: '🦢',
    desc: 'Gold + Origami: Critical hits and seal breaks release five piercing gold cranes.',
  },
  {
    id: 'storm-lantern',
    name: 'STORM-STRUNG LANTERN',
    kanji: '雷灯',
    elements: ['silk', 'thunder'],
    icon: '⚡',
    desc: 'Silk + Thunder: Each tether arcs lightning from the anchor to nearby enemies.',
  },
  {
    id: 'calligraphy-tempest',
    name: 'CALLIGRAPHY TEMPEST',
    kanji: '嵐筆',
    elements: ['ink', 'thunder'],
    icon: '🌩️',
    desc: 'Ink + Thunder: Hovering blades arc to another foe. Focus recovery speeds up by 85%.',
  },
  {
    id: 'paper-monsoon',
    name: 'PAPER MONSOON',
    kanji: '紙嵐',
    elements: ['wave', 'origami'],
    icon: '🌸',
    desc: 'Wave + Origami: Waves release seeking cranes. Gain a Ward every 12 combo hits.',
  },
];

const pairs: [string, string, string, InkElement, InkElement, string][] = [
  ['ghost', 'GHOST LOOM', '幻', 'silk', 'ink', 'Transfer your tether to leave a hovering ink blade.'],
  ['harbor', 'HARBOUR LIGHT', '港', 'silk', 'wave', 'A perfect release restores one Ward.'],
  ['kite', 'KITE FESTIVAL', '凧', 'silk', 'origami', 'Send out two tracking cranes each time you transfer.'],
  ['mint', 'MIDNIGHT MINT', '夜', 'gold', 'ink', 'The first brush hit after focus always crits.'],
  ['surge', 'GOLDEN SURF', '潮', 'gold', 'wave', 'A broken seal launches waves in both directions.'],
  ['storm', 'STORM CALLER', '雲', 'wave', 'thunder', 'Charged cuts call down lightning at the point of release.'],
];
for (const [id, name, kanji, a, b, desc] of pairs) DUAL_SCROLLS.push({ id, name, kanji, elements: [a, b], icon: kanji, desc });

export const ATELIER_UPGRADES: AtelierUpgradeSpec[] = [
  {
    id: 'vitality',
    name: 'Woven Haori Lining',
    desc: '+1 Max HP at the start of every scroll run.',
    maxRank: 4,
    baseCost: 50,
    stepCost: 45,
  },
  {
    id: 'brush',
    name: 'Master Gold-Leaf Nib',
    desc: '+10% Base Cleave & Seal-Shatter damage per rank.',
    maxRank: 4,
    baseCost: 55,
    stepCost: 50,
  },
  {
    id: 'silk',
    name: 'Enzo’s Spool Tension',
    desc: '+8% tether range and +15% gold from defeated enemies per rank.',
    maxRank: 4,
    baseCost: 45,
    stepCost: 40,
  },
  {
    id: 'coin',
    name: 'Peddler’s Travel Purse',
    desc: 'Start every run with +35 Gold Leaf for Enzo’s Cart.',
    maxRank: 3,
    baseCost: 60,
    stepCost: 55,
  },
];

export const YOKAI_CATALOG: Record<YokaiId, YokaiSpec> = {
  lantern: {
    id: 'lantern',
    name: 'Chochin Lantern-Wisp',
    spriteIndex: 1,
    hp: 56,
    radius: 26,
    speed: 110,
    armored: false,
    shoots: true,
    hoverY: 0.34,
    score: 120,
    goldDrop: 12,
  },
  ronin: {
    id: 'ronin',
    name: 'Porcelain Mask Ronin',
    spriteIndex: 2,
    hp: 76,
    radius: 28,
    speed: 145,
    armored: true,
    shoots: false,
    hoverY: 0.56,
    score: 165,
    goldDrop: 16,
  },
  crane: {
    id: 'crane',
    name: 'Origami Stalker-Crane',
    spriteIndex: 3,
    hp: 52,
    radius: 24,
    speed: 185,
    armored: false,
    shoots: false,
    hoverY: 0.28,
    score: 135,
    goldDrop: 13,
  },
  drum: {
    id: 'drum',
    name: 'Lacquer Taiko-Imp',
    spriteIndex: 4,
    hp: 68,
    radius: 27,
    speed: 105,
    armored: false,
    shoots: true,
    hoverY: 0.44,
    score: 150,
    goldDrop: 15,
  },
  serpent: {
    id: 'serpent',
    name: 'Wave-Scroll Serpent',
    spriteIndex: 5,
    hp: 72,
    radius: 28,
    speed: 150,
    armored: false,
    shoots: true,
    hoverY: 0.62,
    score: 160,
    goldDrop: 15,
  },
  censer: {
    id: 'censer',
    name: 'Bronze Censer Sentinel',
    spriteIndex: 6,
    hp: 94,
    radius: 31,
    speed: 92,
    armored: true,
    shoots: true,
    hoverY: 0.48,
    score: 195,
    goldDrop: 20,
  },
};

export const ACTS: ActSpec[] = [
  {
    index: 0,
    id: 'bamboo-pagoda',
    name: 'Moonlit Bamboo Terrace',
    subtitle: 'Act I · Pale Gold Moon & Vermilion Eaves',
    bossName: 'Kurokumo, Lacquer Bell-Spider',
    bossKanji: '黒蜘蛛',
    bossTitle: 'Weaver of the Hanging Bronze Bells',
    bossSpriteIndex: 0,
    bossHp: 420,
    bossRadius: 62,
    bossIntroLine: 'Kurokumo drops from the pagoda eaves—swing high and shatter its golden seal!',
    bossPhase2Line: 'The bronze bells chime in fury! Kurokumo weaves a crimson storm!',
    bossDefeatLine: 'The lacquer carapace cracks into gold dust—onward to the Coral Torii!',
    yokaiPool: ['lantern', 'crane', 'ronin'],
    paperTop: '#16242b',
    paperBottom: '#2d3f3c',
    deckTop: '#4a2b1d',
    deckBottom: '#23130c',
    deckTrim: '#d9573b',
    accent: '#ffd257',
    inkTint: '#161b22',
  },
  {
    index: 1,
    id: 'great-wave',
    name: 'Great Wave Coral Torii',
    subtitle: 'Act II · Prussian Surf & Amber Horizon',
    bossName: 'Namikiri, Porcelain Wave-Carp',
    bossKanji: '波斬鯉',
    bossTitle: 'Sovereign of the Indigo Foam',
    bossSpriteIndex: 1,
    bossHp: 560,
    bossRadius: 66,
    bossIntroLine: 'Namikiri breaches the coral torii! Ride the upper lanterns to cleave its porcelain crown!',
    bossPhase2Line: 'A colossal tidal ring rises—parry its surf-orbs with Kintsugi Cleaves!',
    bossDefeatLine: 'Blue-and-white porcelain shatters cleanly over calm seas!',
    yokaiPool: ['serpent', 'lantern', 'ronin', 'crane'],
    paperTop: '#1b2c44',
    paperBottom: '#3c5a74',
    deckTop: '#243c54',
    deckBottom: '#111d2b',
    deckTrim: '#ff6a45',
    accent: '#5be0ff',
    inkTint: '#102033',
  },
  {
    index: 2,
    id: 'lantern-kiln',
    name: 'Lantern-Kiln Skybridge',
    subtitle: 'Act III · Twilight Paper Lanterns & Embers',
    bossName: 'Hi-Daruma, Golden Kiln-Owl',
    bossKanji: '火達磨',
    bossTitle: 'Keeper of the Ten Thousand Sparks',
    bossSpriteIndex: 2,
    bossHp: 710,
    bossRadius: 68,
    bossIntroLine: 'Hi-Daruma spreads its gilded fan-wings! Chain lantern swings to crack its furnace heart!',
    bossPhase2Line: 'Ember talismans ignite the skybridge—watch the crimson lunge arcs!',
    bossDefeatLine: 'The kiln-lantern dims into warm gold leaf—the Eclipse Summit awaits!',
    yokaiPool: ['drum', 'censer', 'lantern', 'crane'],
    paperTop: '#331719',
    paperBottom: '#5e2c22',
    deckTop: '#542416',
    deckBottom: '#260e09',
    deckTrim: '#ffb845',
    accent: '#ffae42',
    inkTint: '#2b120d',
  },
  {
    index: 3,
    id: 'eclipse-summit',
    name: 'Eclipse Pagoda Summit',
    subtitle: 'Act IV · Black Sun & Kintsugi Gold Corona',
    bossName: 'Kintsugi Shogun, Jade Tengu',
    bossKanji: '金継天狗',
    bossTitle: 'The Cracked Sovereign of the Eclipse',
    bossSpriteIndex: 3,
    bossHp: 900,
    bossRadius: 72,
    bossIntroLine: 'The Kintsugi Shogun draws twin storm-fans beneath the black sun—show him our finest brushstroke!',
    bossPhase2Line: 'HIS JADE MASK SHATTERS! Golden lightning floods the Eclipse Scroll!',
    bossDefeatLine: 'THE BLACK SUN PARTS! Dora and Enzo sign the dawn sky in gold leaf!',
    yokaiPool: ['ronin', 'censer', 'drum', 'serpent'],
    paperTop: '#16111c',
    paperBottom: '#332338',
    deckTop: '#38221e',
    deckBottom: '#170d0c',
    deckTrim: '#ffe073',
    accent: '#ffe066',
    inkTint: '#140e1a',
  },
];

export function stanceById(id: StanceId): StanceSpec {
  return STANCE_LIST.find((s) => s.id === id) ?? STANCE_LIST[0];
}

export function sealById(id: string): InkSealSpec | undefined {
  return INK_SEALS.find((s) => s.id === id);
}

export function activeDualScrolls(sealIds: string[]): DualScrollSpec[] {
  const tags = new Set<InkElement>();
  for (const id of sealIds) {
    const s = sealById(id);
    if (s) tags.add(s.element);
  }
  return DUAL_SCROLLS.filter((d) => tags.has(d.elements[0]) && tags.has(d.elements[1]));
}

export function dailyScrollForDate(dateKey: string): {
  dateKey: string;
  seed: number;
  stance: StanceId;
  bonusSealId: string;
  title: string;
} {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const stance = STANCE_LIST[h % STANCE_LIST.length].id;
  const rareOrMythic = INK_SEALS.filter((s) => s.rarity !== 'common' && s.id !== stanceById(stance).startSeal);
  const bonus = rareOrMythic[(h >>> 4) % rareOrMythic.length];
  const titles = [
    'Scroll of the Crimson Moon',
    'Gilded Wave Trial',
    'Lantern-Wind Gauntlet',
    'Thousand-Crane Pilgrimage',
    'Raijin Bell Ascent',
    'Kintsugi Master Challenge',
  ];
  return {
    dateKey,
    seed: (h ^ 0x511c591e) >>> 0,
    stance,
    bonusSealId: bonus.id,
    title: titles[(h >>> 8) % titles.length],
  };
}
