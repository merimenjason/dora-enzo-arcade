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

export type ArenaHazardKind =
  | 'coasters'
  | 'whirlpool'
  | 'monsoon'
  | 'astrolabe'
  | 'kiln'
  | 'voiddeck'
  | 'gong';

export type BossPatternKind =
  | 'mortar'
  | 'decoy'
  | 'squall'
  | 'magnet'
  | 'kilnwave'
  | 'twins'
  | 'imperial';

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
    desc: 'Dense dark belian wood banded with riveted iron. +35% mass and crushing clash knockback.',
    cost: 60,
    unlockArena: 1,
    mass: 1.35,
    knockback: 1.32,
    clashSteal: 1.05,
    maxRpmBonus: 120,
    steerBonus: 0.9,
    stabilityBonus: 1.25,
    primaryColor: 0x3b2922,
    trimColor: 0x8f9aa3,
    accentColor: 0xe89b3c,
  },
  {
    id: 'porcelain',
    name: 'Peranakan Porcelain',
    title: 'Agile Spin-Thief',
    desc: 'Cobalt-and-ivory fluted glaze. +24% carve agility and drains extra RPM on every clash.',
    cost: 90,
    unlockArena: 2,
    mass: 0.92,
    knockback: 1.02,
    clashSteal: 1.34,
    maxRpmBonus: 80,
    steerBonus: 1.24,
    stabilityBonus: 1.05,
    primaryColor: 0xf4efe3,
    trimColor: 0x2659a8,
    accentColor: 0x4bb3a7,
  },
  {
    id: 'astrolabe',
    name: 'Astrolabe Brass',
    title: 'Gyroscopic Fortress',
    desc: 'Notched celestial brass halo. +320 max RPM capacity and supreme anti-wobble balance.',
    cost: 130,
    unlockArena: 4,
    mass: 1.18,
    knockback: 1.15,
    clashSteal: 1.12,
    maxRpmBonus: 320,
    steerBonus: 1.06,
    stabilityBonus: 1.45,
    primaryColor: 0xc9963b,
    trimColor: 0xf7dc88,
    accentColor: 0x2f6387,
  },
  {
    id: 'dragon',
    name: 'Dragon-Kiln Gold',
    title: 'Imperial Finisher',
    desc: 'Kiln-fired crimson lacquer and hammered gold. +28% surge impulse, high mass and fierce spin steal.',
    cost: 180,
    unlockArena: 5,
    mass: 1.26,
    knockback: 1.38,
    clashSteal: 1.28,
    maxRpmBonus: 260,
    steerBonus: 1.16,
    stabilityBonus: 1.3,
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
    desc: 'Silky cobalt lacquer core. Cuts Burst Dash cooldown by 28% and paints luminous petal ribbons.',
    cost: 75,
    unlockArena: 2,
    dashCdMult: 0.72,
    whipCdMult: 0.95,
    downhillGainMult: 1.1,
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
    desc: 'Grounded copper coil. Ignores monsoon puddle drag and kiln overheat while boosting downhill gain.',
    cost: 105,
    unlockArena: 3,
    dashCdMult: 0.9,
    whipCdMult: 0.92,
    downhillGainMult: 1.22,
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
    desc: 'Magnetised spindle heart. Cuts Enzo’s Silk Whip cooldown by 35% and pulls loose RPM sparks inward.',
    cost: 140,
    unlockArena: 4,
    dashCdMult: 0.92,
    whipCdMult: 0.65,
    downhillGainMult: 1.15,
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
    desc: 'Forged in Dragon Kiln flame. Every 3rd clash detonates a golden gong shockwave that blasts rivals.',
    cost: 195,
    unlockArena: 5,
    dashCdMult: 0.86,
    whipCdMult: 0.85,
    downhillGainMult: 1.2,
    hazardResist: true,
    clashShockwaveEvery: 3,
    magnetSparks: true,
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
    desc: 'Wide domed brass foot. +35% rim-save grip against ring-outs and 18% slower spin decay.',
    cost: 55,
    unlockArena: 1,
    dragMult: 1.06,
    rpmDecayMult: 0.82,
    slopeAccelMult: 0.96,
    rimGripBonus: 1.35,
    bounceRpmGain: 25,
    sweetSpotBonus: 0.02,
    tipColor: 0xdca742,
  },
  {
    id: 'spike',
    name: 'Hydro-Spike',
    title: 'Razor Carve',
    desc: 'Needle-turned copper point. +34% slope acceleration and silky-low glide friction.',
    cost: 95,
    unlockArena: 3,
    dragMult: 0.84,
    rpmDecayMult: 0.92,
    slopeAccelMult: 1.34,
    rimGripBonus: 0.96,
    bounceRpmGain: 35,
    sweetSpotBonus: 0.03,
    tipColor: 0x45c4b0,
  },
  {
    id: 'twinedge',
    name: 'Twin-Edge Pivot',
    title: 'Ricochet Charger',
    desc: 'Dual-bevel jade point. Banking off rims and stone bumpers restores +135 RPM instead of slowing.',
    cost: 145,
    unlockArena: 6,
    dragMult: 0.9,
    rpmDecayMult: 0.88,
    slopeAccelMult: 1.18,
    rimGripBonus: 1.18,
    bounceRpmGain: 135,
    sweetSpotBonus: 0.03,
    tipColor: 0x3ac27c,
  },
  {
    id: 'diamond',
    name: 'Master’s Diamond',
    title: 'Perpetual Hum',
    desc: 'Jewelled bronze-and-crystal point. Minimal decay (-30%), huge launch sweet-spot, effortless speed.',
    cost: 210,
    unlockArena: 7,
    dragMult: 0.82,
    rpmDecayMult: 0.7,
    slopeAccelMult: 1.28,
    rimGripBonus: 1.32,
    bounceRpmGain: 90,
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
    hazardNote: 'Two warm brass kopi coasters restore +140 RPM whenever you carve across them.',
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
    introBossLine: '“First lesson, young chinchillas: kopi stays hot, teak stays steady. Let’s see your whip!”',
    introEnzoLine: 'Watch his red wind-up ring, Dora! Dash right into his flank when he lunges!',
    phase2Line: '“Wah, solid spin! Uncle warms up the mortar now!”',
    winBossLine: '“Steady lah! Take my Ironwood blueprint—and drink your Milo before it cools.”',
    winEnzoLine: 'First bowl conquered! Let’s bolt Uncle Teo’s parts onto our top in the Forge!',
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
    hazardNote: 'Glazed spiral channels swirl tops counterclockwise—ride the spiral for blazing slingshot speed!',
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
    introBossLine: '“Mind the glaze, darlings. Beauty is swift—and my saucer never spins just one shadow.”',
    introEnzoLine: 'She splits porcelain decoys! Smash the glowing mirrors to steal free spin!',
    phase2Line: '“Exquisite! Now dance through the full porcelain blossom!”',
    winBossLine: '“Graceful as a crane! My Peranakan Crown and Lotus Core are yours to craft.”',
    winEnzoLine: 'Did you see those cobalt sparks?! The whirlpool made us fly!',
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
    hazardNote: 'Silver rain puddles drain RPM unless dashed through; three wide monsoon gutters invite huge ring-outs!',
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
    introBossLine: '“Heh! Dry wood slips in the rain! Watch out for the open gutters, furballs!”',
    introEnzoLine: 'Hold onto my whip-cord near the rain gutters! Splash right through puddles with Dash!',
    phase2Line: '“Here comes the Sumatran squall—hang onto your whiskers!”',
    winBossLine: '“Wah, soaked me clean out of the gutter! Take my Monsoon Copper plans, champs.”',
    winEnzoLine: 'My tail is drenched, Dora—but what a ring-out!',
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
    hazardNote: 'The inner engraved brass ring physically rotates clockwise—ride with its motion for orbital boosts!',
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
    introBossLine: '“Every orbit obeys geometry. Step onto the astrolabe and see whether your spin keeps time.”',
    introEnzoLine: 'When his compass glows violet, he’ll magnet-pull us in! Snap my Silk Whip to break free!',
    phase2Line: '“The heavens turn faster! Let the great brass meridian awaken!”',
    winBossLine: '“Magnificent precession. You have earned the Astrolabe Crown and Lodestone heart.”',
    winEnzoLine: 'We out-orbited an astronomer owl, Dora!!',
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
    hazardNote: 'Four ember vents pulse in sequence: crossing a glowing vent ignites Blaze Clashes (+40% power) for 3s!',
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
    introBossLine: '“Good clay only sings at twelve hundred degrees! Step in, little sparks—let’s temper your brass!”',
    introEnzoLine: 'Skim the glowing kiln vents for Blaze Power, Dora—and watch out for her triple ember rings!',
    phase2Line: '“Stoke the dragon’s belly! Full kiln heat!”',
    winBossLine: '“Haha! Pure gold glaze! Forge my Dragon-Kiln Crown and Ember Core—you’ll need them!”',
    winEnzoLine: 'Toasted whiskers, zero regrets! That fire-trail looked unreal!',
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
    hazardNote: 'Four carved mosaic stool bumpers ricochet tops across the chalk circle—against TWO rival tops at once!',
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
    introBossLine: '“Two of you? Perfect—there’s two of us! Try breaking our Void Deck Double-Whip!”',
    introEnzoLine: 'Two tops at once! Knock one out early or slam through their tether to stun both!',
    phase2Line: '“Alright, serious mode—Cross-Whip Scissor formation!”',
    winBossLine: '“No way! You beat the Block 88 streak! Take our Twin-Edge Pivot—go win the Gong!”',
    winEnzoLine: 'Pinball chaos under the void-deck lanterns! Only Grandmaster Keng left!',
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
    hazardNote: 'Every clash rings the antique bronze gong—ride the golden acoustic crests for blazing speed and power!',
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
    introBossLine: '“Forty years this gong has waited for a chord worthy of its brass. Wind your cord, little masters.”',
    introEnzoLine: 'This is it, Dora—the Imperial Gong! Read his golden shockwaves, counter his dives, and take the Crown!',
    phase2Line: '“IMPERIAL RESONANCE! Hear the sky answer the spin!”',
    winBossLine: '“At last… the truest hum I have ever heard. The Crown of the Gasing belongs to Dora and Enzo!”',
    winEnzoLine: 'WE DID IT, DORA!! THE WHOLE SKY IS RINGING FOR US!!',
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
  { id: 'rosin-surge', name: 'Fresh Pine Rosin', desc: 'Restore +520 RPM immediately and +140 max RPM.', icon: '✨' },
  { id: 'heavy-rim', name: 'Hammered Brass Rim', desc: '+22% Clash knockback and +15% mass for this run.', icon: '🛡️' },
  { id: 'silk-snap', name: 'Double-Plied Silk', desc: 'Enzo’s Whip cooldown -25% and Whip RPM boost +90.', icon: '🧵' },
  { id: 'spark-siphon', name: 'Spin Siphon', desc: 'Steal +35% more RPM from rivals on every clash.', icon: '⚡' },
  { id: 'gong-chord', name: 'Bronze Chime', desc: 'Counters deal massive extra stagger and +220 RPM.', icon: '🔔' },
  { id: 'teak-polish', name: 'Lacquer Polish', desc: 'Passive spin decay reduced by 22% for the rest of the run.', icon: '🪵' },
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
