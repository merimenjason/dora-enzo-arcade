// Pure data & catalogue for Crown of the Gasing — Game 160 of Dora & Enzo's Arcade.
// Zero DOM dependencies so tests, bots and the Next/Vinext client all share one truth.

export type CrownId = 'teak' | 'ironwood' | 'porcelain' | 'astrolabe' | 'dragon';
export type CoreId = 'rosin' | 'lotus' | 'monsoon' | 'lodestone' | 'ember';
export type TipId = 'peg' | 'coaster' | 'spike' | 'twinedge' | 'diamond';

export interface CrownSpec {
  id: CrownId;
  name: string;
  title: string;
  desc: string;
  cost: number;
  unlockArena: number; // 0 = starter, 1..7 = unlocked on clearing arena N
  mass: number;
  knockback: number;
  clashSteal: number;
  maxRpmBonus: number;
  steerBonus: number;
  stabilityBonus: number;
  primaryColor: number;
  trimColor: number;
  accentColor: number;
}

export interface CoreSpec {
  id: CoreId;
  name: string;
  title: string;
  desc: string;
  cost: number;
  unlockArena: number;
  dashCdMult: number;
  whipCdMult: number;
  downhillGainMult: number;
  hazardResist: boolean;
  clashShockwaveEvery: number; // 0 = none, 3 = every 3rd clash emits gong blast
  magnetSparks: boolean;
  trailColor: string;
  glowColor: number;
}

export interface TipSpec {
  id: TipId;
  name: string;
  title: string;
  desc: string;
  cost: number;
  unlockArena: number;
  dragMult: number;
  rpmDecayMult: number;
  slopeAccelMult: number;
  rimGripBonus: number;
  bounceRpmGain: number;
  sweetSpotBonus: number;
  tipColor: number;
}

export interface Loadout {
  crown: CrownId;
  core: CoreId;
  tip: TipId;
}

export type ArenaHazardKind = 'coasters' | 'whirlpool' | 'monsoon' | 'astrolabe' | 'kiln' | 'voiddeck' | 'gong';

export type BossPatternKind = 'mortar' | 'decoy' | 'squall' | 'magnet' | 'kilnwave' | 'twins' | 'imperial';

export interface ArenaSpec {
  id: string;
  index: number; // 0..6
  name: string;
  subtitle: string;
  location: string;
  bowlRadius: number;
  bowlDepth: number; // curvature strength pulling gently toward center
  rimLipHeight: number; // outer rim catch height before ring-out
  rimGaps: { angle: number; halfWidth: number }[]; // open ring-out gaps where rim lip drops away
  hazard: ArenaHazardKind;
  hazardNote: string;
  bossName: string;
  bossTitle: string;
  bossTopName: string;
  portraitIndex: number; // 2..8 in 3x3 grid (0=Dora, 1=Enzo)
  bossPattern: BossPatternKind;
  bossCrown: CrownId;
  bossCore: CoreId;
  bossTip: TipId;
  bossScale: number;
  bossMaxRpm: number;
  bossMass: number;
  bossAggression: number;
  bossColor: number;
  bossTrim: number;
  bossAccent: number;
  rewardShards: number;
  introBossLine: string;
  introEnzoLine: string;
  phase2Line: string;
  winBossLine: string;
  winEnzoLine: string;
  palette: {
    skyTop: string;
    skyBottom: string;
    fog: number;
    ambient: number;
    sun: number;
    rimLight: number;
    bowlBase: string;
    bowlAccent: string;
    uiAccent: string;
  };
}

export interface BlessingSpec {
  id: string;
  name: string;
  desc: string;
  icon: string;
}

export interface DailyModifier {
  id: string;
  name: string;
  desc: string;
  rpmDecayMult: number;
  knockbackMult: number;
  slopeMult: number;
  whipBoostBonus: number;
}

export const CROWNS: CrownSpec[] = [
  {
    id: 'teak',
    name: 'Kampung Teak',
    title: 'Balanced Hardwood',
    desc: 'Hand-turned Burmese teak studded with brass pins. Steady weight and clean clash control.',
    cost: 0,
    unlockArena: 0,
    mass: 1.0,
    knockback: 1.0,
    clashSteal: 1.0,
    maxRpmBonus: 0,
    steerBonus: 1.0,
    stabilityBonus: 1.0,
    primaryColor: 0x9b5a2c,
    trimColor: 0xd9a84e,
    accentColor: 0xe36243,
  },
  {
    id: 'ironwood',
    name: 'Ironwood Mortar',
    title: 'Heavy Ring-Out Bruiser',
    desc: '35% more mass and 32% more knockback. Turns 22% slower.',
    cost: 60,
    unlockArena: 1,
    mass: 1.35,
    knockback: 1.32,
    clashSteal: 1.05,
    maxRpmBonus: 120,
    steerBonus: 0.78,
    stabilityBonus: 1.25,
    primaryColor: 0x3b2922,
    trimColor: 0x8f9aa3,
    accentColor: 0xe89b3c,
  },
  {
    id: 'porcelain',
    name: 'Peranakan Porcelain',
    title: 'Agile Spin-Thief',
    desc: 'Carve 24% faster and steal 34% more spin. Light and prone to wobble.',
    cost: 90,
    unlockArena: 2,
    mass: 0.82,
    knockback: 1.02,
    clashSteal: 1.34,
    maxRpmBonus: -80,
    steerBonus: 1.24,
    stabilityBonus: 0.73,
    primaryColor: 0xf4efe3,
    trimColor: 0x2659a8,
    accentColor: 0x4bb3a7,
  },
  {
    id: 'astrolabe',
    name: 'Astrolabe Brass',
    title: 'Gyroscopic Fortress',
    desc: 'Bank 320 extra RPM and resist wobble. Gives up 18% knockback.',
    cost: 130,
    unlockArena: 4,
    mass: 1.18,
    knockback: 0.82,
    clashSteal: 0.9,
    maxRpmBonus: 320,
    steerBonus: 0.89,
    stabilityBonus: 1.45,
    primaryColor: 0xc9963b,
    trimColor: 0xf7dc88,
    accentColor: 0x2f6387,
  },
  {
    id: 'dragon',
    name: 'Dragon-Kiln Gold',
    title: 'Imperial Finisher',
    desc: '38% more knockback and 18% more spin theft. Loses 150 max RPM and 35% stability.',
    cost: 180,
    unlockArena: 5,
    mass: 1.1,
    knockback: 1.38,
    clashSteal: 1.18,
    maxRpmBonus: -150,
    steerBonus: 0.98,
    stabilityBonus: 0.65,
    primaryColor: 0x8f1f1d,
    trimColor: 0xffca57,
    accentColor: 0xff7b2e,
  },
];

export const CORES: CoreSpec[] = [
  {
    id: 'rosin',
    name: 'Rosin Heart',
    title: 'Pure Downhill Flow',
    desc: 'Crystallised pine rosin inside the spindle. Carve down bowl slopes for +25% bonus RPM gain.',
    cost: 0,
    unlockArena: 0,
    dashCdMult: 1.0,
    whipCdMult: 1.0,
    downhillGainMult: 1.25,
    hazardResist: false,
    clashShockwaveEvery: 0,
    magnetSparks: false,
    trailColor: '#f6c358',
    glowColor: 0xf7c552,
  },
  {
    id: 'lotus',
    name: 'Lotus Glide',
    title: 'Rapid Surge',
    desc: 'Dash recharges 28% sooner. Silk Whip takes 25% longer.',
    cost: 75,
    unlockArena: 2,
    dashCdMult: 0.72,
    whipCdMult: 1.25,
    downhillGainMult: 1,
    hazardResist: false,
    clashShockwaveEvery: 0,
    magnetSparks: false,
    trailColor: '#5bc0eb',
    glowColor: 0x4bc3f0,
  },
  {
    id: 'monsoon',
    name: 'Monsoon Copper',
    title: 'All-Weather Spark',
    desc: 'Copper insulation shields against puddles and heat. Whip recharges 16% slower.',
    cost: 105,
    unlockArena: 3,
    dashCdMult: 1,
    whipCdMult: 1.16,
    downhillGainMult: 1.12,
    hazardResist: true,
    clashShockwaveEvery: 0,
    magnetSparks: false,
    trailColor: '#4be3b5',
    glowColor: 0x3be0b0,
  },
  {
    id: 'lodestone',
    name: 'Lodestone Spiral',
    title: 'Whip-Cord Synergy',
    desc: 'Draw in loose sparks and cut Whip cooldown by 35%. Dash recharges 18% slower.',
    cost: 140,
    unlockArena: 4,
    dashCdMult: 1.18,
    whipCdMult: 0.65,
    downhillGainMult: 0.93,
    hazardResist: false,
    clashShockwaveEvery: 0,
    magnetSparks: true,
    trailColor: '#9f86ff',
    glowColor: 0xa485ff,
  },
  {
    id: 'ember',
    name: 'Ember Resonance',
    title: 'Gong Shockwave',
    desc: 'Every third active clash releases a shockwave. Downhill gain drops to 75%.',
    cost: 195,
    unlockArena: 5,
    dashCdMult: 1.1,
    whipCdMult: 1.1,
    downhillGainMult: 0.75,
    hazardResist: false,
    clashShockwaveEvery: 3,
    magnetSparks: false,
    trailColor: '#ff7038',
    glowColor: 0xff6e2e,
  },
];

export const TIPS: TipSpec[] = [
  {
    id: 'peg',
    name: 'Hardwood Peg',
    title: 'Classic Pivot',
    desc: 'Seasoned teak pivot pin. Clean, predictable grip across every wooden and ceramic bowl.',
    cost: 0,
    unlockArena: 0,
    dragMult: 1.0,
    rpmDecayMult: 1.0,
    slopeAccelMult: 1.0,
    rimGripBonus: 1.0,
    bounceRpmGain: 0,
    sweetSpotBonus: 0,
    tipColor: 0xc9965b,
  },
  {
    id: 'coaster',
    name: 'Brass Coaster',
    title: 'Unshakeable Stance',
    desc: 'Get 35% more rim grip and 18% slower decay. The broad foot makes slopes 18% slower.',
    cost: 55,
    unlockArena: 1,
    dragMult: 1.14,
    rpmDecayMult: 0.82,
    slopeAccelMult: 0.82,
    rimGripBonus: 1.35,
    bounceRpmGain: 0,
    sweetSpotBonus: 0,
    tipColor: 0xdca742,
  },
  {
    id: 'spike',
    name: 'Hydro-Spike',
    title: 'Razor Carve',
    desc: '34% faster on slopes, low friction. Gives up 28% rim grip.',
    cost: 95,
    unlockArena: 3,
    dragMult: 0.84,
    rpmDecayMult: 1.08,
    slopeAccelMult: 1.34,
    rimGripBonus: 0.72,
    bounceRpmGain: 0,
    sweetSpotBonus: 0,
    tipColor: 0x45c4b0,
  },
  {
    id: 'twinedge',
    name: 'Twin-Edge Pivot',
    title: 'Ricochet Charger',
    desc: 'Ricochets restore 135 RPM. Lose spin 20% faster between hits.',
    cost: 145,
    unlockArena: 6,
    dragMult: 0.9,
    rpmDecayMult: 1.2,
    slopeAccelMult: 1,
    rimGripBonus: 0.92,
    bounceRpmGain: 135,
    sweetSpotBonus: 0,
    tipColor: 0x3ac27c,
  },
  {
    id: 'diamond',
    name: 'Master’s Diamond',
    title: 'Perpetual Hum',
    desc: '30% slower decay and a wider launch window. Sluggish on slopes, poor rim grip.',
    cost: 210,
    unlockArena: 7,
    dragMult: 1.1,
    rpmDecayMult: 0.7,
    slopeAccelMult: 0.85,
    rimGripBonus: 0.86,
    bounceRpmGain: 0,
    sweetSpotBonus: 0.09,
    tipColor: 0xfff0b3,
  },
];

export const ARENAS: ArenaSpec[] = [
  {
    id: 'kopitiam',
    index: 0,
    name: 'Uncle Teo’s Kopitiam Table',
    subtitle: 'Arena I · Morning Marble & Teak',
    location: 'Tiong Bahru Corner Coffee Shop, 7:15 AM',
    bowlRadius: 9.2,
    bowlDepth: 1.55,
    rimLipHeight: 0.95,
    rimGaps: [
      { angle: 0.0, halfWidth: 0.24 },
      { angle: Math.PI, halfWidth: 0.24 },
    ],
    hazard: 'coasters',
    hazardNote: 'Carve across the brass coasters for 150 RPM. Wait out Teo’s guard before striking.',
    bossName: 'Uncle Teo',
    bossTitle: 'Old Hand of Tiong Bahru',
    bossTopName: 'Kopi-O Mortar',
    portraitIndex: 2,
    bossPattern: 'mortar',
    bossCrown: 'ironwood',
    bossCore: 'rosin',
    bossTip: 'coaster',
    bossScale: 1.06,
    bossMaxRpm: 1450,
    bossMass: 1.08,
    bossAggression: 0.52,
    bossColor: 0x4b2e23,
    bossTrim: 0xd9a148,
    bossAccent: 0xf0d5a8,
    rewardShards: 70,
    introBossLine: 'Kopi, two eggs, one round. Loser wipes the table.',
    introEnzoLine: 'Let him commit. Aim at Teo and dash when you see the flash.',
    phase2Line: '“Wah, solid spin! Uncle warms up the mortar now!”',
    winBossLine: 'Steady lah. Here’s the blueprint. Milo’s on me.',
    winEnzoLine: 'My kopi is still spinning. I haven’t stirred it yet.',
    palette: {
      skyTop: '#3e2723',
      skyBottom: '#f2b86d',
      fog: 0x3b241c,
      ambient: 0xffe4bd,
      sun: 0xffd18c,
      rimLight: 0xff9347,
      bowlBase: '#9c5d31',
      bowlAccent: '#e8b964',
      uiAccent: '#e6a23c',
    },
  },
  {
    id: 'porcelain',
    index: 1,
    name: 'Nyonya Lim’s Porcelain Saucer',
    subtitle: 'Arena II · Blue-Willow Whirlpool',
    location: 'Joo Chiat Shophouse Courtyard, 2:30 PM',
    bowlRadius: 9.5,
    bowlDepth: 1.85,
    rimLipHeight: 0.9,
    rimGaps: [
      { angle: Math.PI * 0.5, halfWidth: 0.28 },
      { angle: Math.PI * 1.5, halfWidth: 0.28 },
    ],
    hazard: 'whirlpool',
    hazardNote: 'Break her porcelain plates with charged hits. Shatter mirrors for 85 RPM.',
    bossName: 'Nyonya Lim',
    bossTitle: 'Mistress of Blue Willow',
    bossTopName: 'Blue Willow Twin',
    portraitIndex: 3,
    bossPattern: 'decoy',
    bossCrown: 'porcelain',
    bossCore: 'lotus',
    bossTip: 'peg',
    bossScale: 1.02,
    bossMaxRpm: 1620,
    bossMass: 0.96,
    bossAggression: 0.64,
    bossColor: 0xf5f1e6,
    bossTrim: 0x1e55a8,
    bossAccent: 0x56c9be,
    rewardShards: 95,
    introBossLine: 'My grandmother painted this saucer. If you chip it, you explain.',
    introEnzoLine: 'Break the mirrors to refill your spin. Then go for the plates.',
    phase2Line: '“Exquisite! Now dance through the full porcelain blossom!”',
    winBossLine: 'One tiny scratch. I’ll tell her it’s a river.',
    winEnzoLine: 'One Dora is plenty. I hope those other six know the way home.',
    palette: {
      skyTop: '#16335c',
      skyBottom: '#d8e4ec',
      fog: 0x1d3554,
      ambient: 0xdff2ff,
      sun: 0xfff0d4,
      rimLight: 0x58c4dd,
      bowlBase: '#eef0e8',
      bowlAccent: '#2359a8',
      uiAccent: '#45a6d9',
    },
  },
  {
    id: 'monsoon',
    index: 2,
    name: 'Monsoon Verandah Basin',
    subtitle: 'Arena III · Rain-Swept Slate & Gutters',
    location: 'Kampong Lorong Buangkok, 6:05 PM',
    bowlRadius: 9.4,
    bowlDepth: 1.65,
    rimLipHeight: 0.85,
    rimGaps: [
      { angle: 0.0, halfWidth: 0.36 },
      { angle: Math.PI, halfWidth: 0.36 },
      { angle: Math.PI * 0.5, halfWidth: 0.22 },
    ],
    hazard: 'monsoon',
    hazardNote: 'Listen for thunder and switch sides when the tide turns. Dash through puddles.',
    bossName: 'Ah Seng',
    bossTitle: 'The Tin-Roof Rain-Catcher',
    bossTopName: 'Tin-Roof Cyclone',
    portraitIndex: 4,
    bossPattern: 'squall',
    bossCrown: 'teak',
    bossCore: 'monsoon',
    bossTip: 'spike',
    bossScale: 1.05,
    bossMaxRpm: 1740,
    bossMass: 1.04,
    bossAggression: 0.72,
    bossColor: 0x3b6f75,
    bossTrim: 0xd98a4a,
    bossAccent: 0x7df5e6,
    rewardShards: 115,
    introBossLine: 'Nice day for a swim. Did you bring a change of fur?',
    introEnzoLine: 'Thunder means the current is changing. Dash through the puddles.',
    phase2Line: '“Here comes the Sumatran squall—hang onto your whiskers!”',
    winBossLine: 'You two can borrow the towel. You’ll have to take turns.',
    winEnzoLine: 'Good news. We’ve washed the scarf.',
    palette: {
      skyTop: '#0d1e2e',
      skyBottom: '#3e6b7c',
      fog: 0x132736,
      ambient: 0x99cde0,
      sun: 0xffc170,
      rimLight: 0x5be6d4,
      bowlBase: '#334752',
      bowlAccent: '#63d8cc',
      uiAccent: '#4cd6c4',
    },
  },
  {
    id: 'astrolabe',
    index: 3,
    name: 'Master Rahman’s Brass Astrolabe',
    subtitle: 'Arena IV · Turning Celestial Ring',
    location: 'Kampong Glam Observatory Loft, 8:40 PM',
    bowlRadius: 9.8,
    bowlDepth: 1.5,
    rimLipHeight: 0.88,
    rimGaps: [
      { angle: Math.PI * 0.25, halfWidth: 0.28 },
      { angle: Math.PI * 1.25, halfWidth: 0.28 },
      { angle: Math.PI * 1.75, halfWidth: 0.26 },
    ],
    hazard: 'astrolabe',
    hazardNote: 'Watch the polarity. Turn the pull into an approach and the push into an escape.',
    bossName: 'Master Rahman',
    bossTitle: 'Keeper of the Star-Needle',
    bossTopName: 'Star-Needle Compass',
    portraitIndex: 5,
    bossPattern: 'magnet',
    bossCrown: 'astrolabe',
    bossCore: 'lodestone',
    bossTip: 'coaster',
    bossScale: 1.12,
    bossMaxRpm: 1900,
    bossMass: 1.18,
    bossAggression: 0.76,
    bossColor: 0x263859,
    bossTrim: 0xf2c65e,
    bossAccent: 0x8e80ff,
    rewardShards: 140,
    introBossLine: 'I’ve already calculated your landing spot. Mind the telescope.',
    introEnzoLine: 'Watch the compass. Steer away on a pull and inward on a push.',
    phase2Line: '“The heavens turn faster! Let the great brass meridian awaken!”',
    winBossLine: 'I appear to have misplaced a decimal point.',
    winEnzoLine: 'His star chart says we’re due for dinner.',
    palette: {
      skyTop: '#0b1029',
      skyBottom: '#2d3561',
      fog: 0x101733,
      ambient: 0xc2ccf2,
      sun: 0xffd780,
      rimLight: 0x9b87ff,
      bowlBase: '#202b47',
      bowlAccent: '#f2c65e',
      uiAccent: '#9b87ff',
    },
  },
  {
    id: 'kiln',
    index: 4,
    name: 'Dragon Kiln Hearth',
    subtitle: 'Arena V · Crackle-Glaze Ember Bowl',
    location: 'Thow Kwang Brick Kiln, 10:15 PM',
    bowlRadius: 9.6,
    bowlDepth: 1.75,
    rimLipHeight: 0.84,
    rimGaps: [
      { angle: 0.2, halfWidth: 0.32 },
      { angle: Math.PI * 0.85, halfWidth: 0.32 },
      { angle: Math.PI * 1.5, halfWidth: 0.32 },
    ],
    hazard: 'kiln',
    hazardNote: 'Skim a lit vent for power. Get clear before your top overheats.',
    bossName: 'Auntie Siew',
    bossTitle: 'Fire-Keeper of the Dragon Kiln',
    bossTopName: 'Ember Glaze',
    portraitIndex: 6,
    bossPattern: 'kilnwave',
    bossCrown: 'dragon',
    bossCore: 'ember',
    bossTip: 'spike',
    bossScale: 1.15,
    bossMaxRpm: 2050,
    bossMass: 1.24,
    bossAggression: 0.82,
    bossColor: 0x732018,
    bossTrim: 0xffaa3b,
    bossAccent: 0xff5a26,
    rewardShards: 165,
    introBossLine: 'The last challenger is a very handsome vase now.',
    introEnzoLine: 'Dodge her charge. When the core lights up, hit it.',
    phase2Line: '“Stoke the dragon’s belly! Full kiln heat!”',
    winBossLine: 'A clean strike. You can keep the gold. I’ll keep the vase.',
    winEnzoLine: 'I can smell toasted sesame. Oh. That’s my tail.',
    palette: {
      skyTop: '#1c0907',
      skyBottom: '#7a2511',
      fog: 0x260d08,
      ambient: 0xffb38a,
      sun: 0xff9d42,
      rimLight: 0xff5926,
      bowlBase: '#4d2219',
      bowlAccent: '#ff8a33',
      uiAccent: '#ff7033',
    },
  },
  {
    id: 'voiddeck',
    index: 5,
    name: 'Void Deck 88 Midnight Court',
    subtitle: 'Arena VI · Twin Aces & Stone Bumpers',
    location: 'Toa Payoh Block 88 Void Deck, 11:30 PM',
    bowlRadius: 10.0,
    bowlDepth: 1.45,
    rimLipHeight: 0.82,
    rimGaps: [
      { angle: 0.0, halfWidth: 0.34 },
      { angle: Math.PI * 0.5, halfWidth: 0.34 },
      { angle: Math.PI, halfWidth: 0.34 },
      { angle: Math.PI * 1.5, halfWidth: 0.34 },
    ],
    hazard: 'voiddeck',
    hazardNote: 'Dash across the line between the twins. Take one out while they’re stunned.',
    bossName: 'Twin Aces Mei & Kai',
    bossTitle: 'Unbeaten Block 88 Duo',
    bossTopName: 'Jade & Coral Duo',
    portraitIndex: 7,
    bossPattern: 'twins',
    bossCrown: 'porcelain',
    bossCore: 'lotus',
    bossTip: 'twinedge',
    bossScale: 0.96,
    bossMaxRpm: 1380, // Each twin has 1380 RPM!
    bossMass: 0.98,
    bossAggression: 0.84,
    bossColor: 0x1e8f68,
    bossTrim: 0xff705c,
    bossAccent: 0x8ef5c8,
    rewardShards: 195,
    introBossLine: 'He says we’re unbeatable. I say he’s standing on my cord.',
    introEnzoLine: 'Cut across the line with a dash. Then pick on the nearer twin.',
    phase2Line: '“Alright, serious mode—Cross-Whip Scissor formation!”',
    winBossLine: 'Fine, the court’s yours. Until the aunties start their dancing.',
    winEnzoLine: 'Did you see where the other one went? I owe him an apology.',
    palette: {
      skyTop: '#161129',
      skyBottom: '#422c59',
      fog: 0x1c1530,
      ambient: 0xffdfbe,
      sun: 0xffc67d,
      rimLight: 0x5be8b5,
      bowlBase: '#3c4d49',
      bowlAccent: '#ff7d6b',
      uiAccent: '#52d9a8',
    },
  },
  {
    id: 'gong',
    index: 6,
    name: 'Grandmaster Keng’s Floating Gong',
    subtitle: 'Arena VII · The Imperial Bronze Finale',
    location: 'Cloud-Lantern Pavilion, Midnight',
    bowlRadius: 10.4,
    bowlDepth: 1.7,
    rimLipHeight: 0.8,
    rimGaps: [
      { angle: Math.PI * 0.25, halfWidth: 0.36 },
      { angle: Math.PI * 0.75, halfWidth: 0.36 },
      { angle: Math.PI * 1.25, halfWidth: 0.36 },
      { angle: Math.PI * 1.75, halfWidth: 0.36 },
    ],
    hazard: 'gong',
    hazardNote: 'Watch for familiar attacks as Keng changes style. Keep the whip ready for the final exchange.',
    bossName: 'Grandmaster Keng',
    bossTitle: 'Sovereign of the Bronze Gong',
    bossTopName: 'Crown of the Gasing',
    portraitIndex: 8,
    bossPattern: 'imperial',
    bossCrown: 'dragon',
    bossCore: 'ember',
    bossTip: 'diamond',
    bossScale: 1.24,
    bossMaxRpm: 2450,
    bossMass: 1.32,
    bossAggression: 0.9,
    bossColor: 0x241d1c,
    bossTrim: 0xffd257,
    bossAccent: 0xff5442,
    rewardShards: 300,
    introBossLine: 'Before they built the towers, you could hear this gong from the sea.',
    introEnzoLine: 'He knows the other six by heart. Save the whip for his last phase.',
    phase2Line: '“IMPERIAL RESONANCE! Hear the sky answer the spin!”',
    winBossLine: 'Listen. All the way down to the sea. They know your names now.',
    winEnzoLine: 'You wear it first, Dora. My ears need a minute.',
    palette: {
      skyTop: '#0d0c1c',
      skyBottom: '#6b2a22',
      fog: 0x16111e,
      ambient: 0xffe2a8,
      sun: 0xffcf6e,
      rimLight: 0xffb338,
      bowlBase: '#6e5028',
      bowlAccent: '#ffd45e',
      uiAccent: '#ffd257',
    },
  },
];

export const BLESSINGS: BlessingSpec[] = [
  {
    id: 'rosin-surge',
    name: 'Fresh Pine Rosin',
    desc: 'Restore +520 RPM immediately and +140 max RPM.',
    icon: '✨',
  },
  {
    id: 'heavy-rim',
    name: 'Hammered Brass Rim',
    desc: '+22% Clash knockback and +15% mass for this run.',
    icon: '🛡️',
  },
  {
    id: 'silk-snap',
    name: 'Double-Plied Silk',
    desc: 'Enzo’s Whip cooldown -25% and Whip RPM boost +90.',
    icon: '🧵',
  },
  { id: 'spark-siphon', name: 'Spin Siphon', desc: 'Steal +35% more RPM from rivals on every clash.', icon: '⚡' },
  {
    id: 'gong-chord',
    name: 'Bronze Chime',
    desc: 'Counters deal massive extra stagger and +220 RPM.',
    icon: '🔔',
  },
  {
    id: 'teak-polish',
    name: 'Lacquer Polish',
    desc: 'Passive spin decay reduced by 22% for the rest of the run.',
    icon: '🪵',
  },
];

export const DAILY_MODIFIERS: DailyModifier[] = [
  {
    id: 'monsoon-gale',
    name: 'Monsoon Tailwind',
    desc: 'Steeper slope carving (+35% slope speed) and punchier knockback (+25%).',
    rpmDecayMult: 1.0,
    knockbackMult: 1.25,
    slopeMult: 1.35,
    whipBoostBonus: 40,
  },
  {
    id: 'turbo-gong',
    name: 'Imperial Overclock',
    desc: 'Blazing spin economy: slower decay (-20%), stronger Enzo whip (+100 RPM), explosive clashes (+30%).',
    rpmDecayMult: 0.8,
    knockbackMult: 1.3,
    slopeMult: 1.15,
    whipBoostBonus: 100,
  },
  {
    id: 'glass-cannon',
    name: 'Porcelain Razor',
    desc: 'Faster spin drain (+25%) but colossal clash knockback (+45%)—every strike counts!',
    rpmDecayMult: 1.25,
    knockbackMult: 1.45,
    slopeMult: 1.2,
    whipBoostBonus: 70,
  },
  {
    id: 'iron-endurance',
    name: 'Grandmaster Marathon',
    desc: 'Low spin drain (-28%) and tight duel physics for pure counter-clash mastery.',
    rpmDecayMult: 0.72,
    knockbackMult: 1.05,
    slopeMult: 1.1,
    whipBoostBonus: 60,
  },
];

export function crownById(id: CrownId): CrownSpec {
  return CROWNS.find((c) => c.id === id) ?? CROWNS[0];
}

export function coreById(id: CoreId): CoreSpec {
  return CORES.find((c) => c.id === id) ?? CORES[0];
}

export function tipById(id: TipId): TipSpec {
  return TIPS.find((t) => t.id === id) ?? TIPS[0];
}

export function arenaByIndex(index: number): ArenaSpec {
  return ARENAS[Math.max(0, Math.min(ARENAS.length - 1, index))];
}

export function hashDateSeed(dateKey: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1600160;
}

export function dailyChallengeForDate(dateKey: string): {
  dateKey: string;
  seed: number;
  arenaIndex: number;
  modifier: DailyModifier;
  loadout: Loadout;
} {
  const seed = hashDateSeed(dateKey);
  const arenaIndex = seed % ARENAS.length;
  const modifier = DAILY_MODIFIERS[(seed >>> 4) % DAILY_MODIFIERS.length];
  const crown = CROWNS[(seed >>> 8) % CROWNS.length].id;
  const core = CORES[(seed >>> 12) % CORES.length].id;
  const tip = TIPS[(seed >>> 16) % TIPS.length].id;
  return {
    dateKey,
    seed,
    arenaIndex,
    modifier,
    loadout: { crown, core, tip },
  };
}

export const BUILDS: { id: string; name: string; effect: string; kit: Loadout }[] = [
  {
    id: 'buffalo',
    name: 'Iron Buffalo',
    effect: 'Absorb your first heavy rim hit. Slow to turn.',
    kit: { crown: 'ironwood', core: 'rosin', tip: 'coaster' },
  },
  {
    id: 'ghost',
    name: 'Porcelain Ghost',
    effect: 'Steal 60 extra RPM on angled dashes. Fragile at the rim.',
    kit: { crown: 'porcelain', core: 'lodestone', tip: 'spike' },
  },
  {
    id: 'thunder',
    name: 'Thunder Needle',
    effect: 'Counters instantly refresh Dash. Whip takes 16% longer to recharge.',
    kit: { crown: 'teak', core: 'monsoon', tip: 'twinedge' },
  },
  {
    id: 'lotus',
    name: 'Sleeping Lotus',
    effect: 'Gain 24 RPM per second while carving. Weak knockback.',
    kit: { crown: 'astrolabe', core: 'lotus', tip: 'diamond' },
  },
  {
    id: 'debt',
    name: 'Dragon’s Debt',
    effect: 'Deal up to 55% more damage as spin drains. Unstable at low RPM.',
    kit: { crown: 'dragon', core: 'ember', tip: 'peg' },
  },
];
export function buildKey(crown: string, core: string, tip: string): string {
  return BUILDS.find(({ kit }) => kit.crown === crown && kit.core === core && kit.tip === tip)?.id ?? '';
}
