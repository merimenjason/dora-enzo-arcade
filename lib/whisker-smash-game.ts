/**
 * Whisker Smash: Pickleball Overdrive — Pure Deterministic Zero-DOM Anime Pickleball Engine
 *
 * - Neo-shonen cel-shaded sports anime pickleball starring Dora (ivory chinchilla, curve/dink specialist)
 *   and Enzo (cool grey chinchilla, power smash & parry specialist)
 * - Authentic arcade pickleball rules: Non-Volley Zone ("The Kitchen"), Two-Bounce Rule,
 *   Dink / Drive / Lob + directional spin curving, Velvet Hop dash-saves, and Just-Frame Clash Parries
 * - Anime Superpowers with manga cut-in freeze-frames:
 *     * Dora (50% Spirit): Velvet Mirage Dink (curving zero-bounce Kitchen drop)
 *     * Enzo (50% Spirit): Dust-Storm Meteor (165-MPH court-cracking meteor smash)
 *     * Duo Overdrive (100% Spirit): Twin Whisker Nova (tandem golden beam volley)
 *     * 5 Unique Rival Boss Superpowers across a 5-chapter Story Mode ("Road to the Golden Gourd Cup")
 * - Modes: 1P Story Mode, 1P/2P Arcade Doubles, and Local 1v1 Versus
 */

export type VenueId = 'rooftop' | 'hawker' | 'onsen' | 'bellspire' | 'skydome';
export type GameMode = 'story' | 'arcade' | 'versus';
export type MatchState =
  | 'TITLE'
  | 'STORY_INTRO'
  | 'SERVE'
  | 'RALLY'
  | 'CUT_IN'
  | 'POINT_END'
  | 'MATCH_WIN'
  | 'MATCH_LOSE';

export type ShotKind =
  | 'dink'
  | 'drive'
  | 'lob'
  | 'super-dora'
  | 'super-enzo'
  | 'super-duo'
  | 'super-boss';
export type GearId =
  | 'starter'
  | 'cedar-spin'
  | 'kopi-band'
  | 'yuzu-grip'
  | 'volt-paddle'
  | 'gourd-crown';
export type Side = 'left' | 'right';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const DT = 1 / 60;
export const SAVE_KEY = 'whisker-smash-v1';

// Logical 2.5D Court Bounds (mapped cleanly into trapezoid perspective in renderer)
export const COURT_LEFT = 120;
export const COURT_RIGHT = 1160;
export const NET_X = 640;
export const COURT_TOP = 260;
export const COURT_BOT = 610;
export const KITCHEN_DEPTH = 152; // [488..640] left Kitchen, [640..792] right Kitchen
export const NET_Z = 34;
export const GRAV = 820;

export interface ChapterDef {
  id: VenueId;
  index: number;
  numLabel: string;
  venue: string;
  subtitle: string;
  rivalName: string;
  rivalSpecies: string;
  rivalPowerName: string;
  rivalPowerDesc: string;
  targetScore: number;
  aiSpeed: number;
  aiReaction: number;
  aiAggression: number;
  unlockGear: GearId;
  introLines: Array<{ speaker: string; side: Side; text: string }>;
  winQuote: string;
  palette: {
    skyTop: string;
    skyBot: string;
    courtMain: string;
    courtOut: string;
    kitchen: string;
    rivalMain: string;
    rivalAccent: string;
  };
}

export const MAX_GEAR_LEVEL = 5;

export const GEAR_ORDER: GearId[] = [
  'starter',
  'cedar-spin',
  'kopi-band',
  'yuzu-grip',
  'volt-paddle',
  'gourd-crown',
];

export interface GearDef {
  id: GearId;
  name: string;
  tagline: string;
  tier: number;
  buyCost: number;
  speedMul: number;
  powerMul: number;
  parryBonus: number;
  spiritBonus: number;
}

export const GEAR_DEFS: Record<GearId, GearDef> = {
  starter: {
    id: 'starter',
    name: 'Andean Cedar Paddle',
    tagline: 'Balanced starter paddle crafted for Dora & Enzo.',
    tier: 0,
    buyCost: 0,
    speedMul: 1.0,
    powerMul: 1.0,
    parryBonus: 0,
    spiritBonus: 0,
  },
  'cedar-spin': {
    id: 'cedar-spin',
    name: 'Cedar Spin Paddle',
    tagline: '+10% shot power & sharper cross-court curves.',
    tier: 1,
    buyCost: 75,
    speedMul: 1.02,
    powerMul: 1.1,
    parryBonus: 0.02,
    spiritBonus: 2,
  },
  'kopi-band': {
    id: 'kopi-band',
    name: 'Cyber-Kopi Headband',
    tagline: '+14% footwork speed & faster Velvet Hop recovery.',
    tier: 2,
    buyCost: 110,
    speedMul: 1.14,
    powerMul: 1.04,
    parryBonus: 0.02,
    spiritBonus: 2,
  },
  'yuzu-grip': {
    id: 'yuzu-grip',
    name: 'Yuzu Zen Grip',
    tagline: 'Wider Just-Frame Clash Parry window & +4 Spirit per hit.',
    tier: 3,
    buyCost: 145,
    speedMul: 1.05,
    powerMul: 1.06,
    parryBonus: 0.07,
    spiritBonus: 4,
  },
  'volt-paddle': {
    id: 'volt-paddle',
    name: 'Volt-Bell Carbon',
    tagline: '+16% smash velocity & crackling serve pace.',
    tier: 4,
    buyCost: 185,
    speedMul: 1.08,
    powerMul: 1.16,
    parryBonus: 0.03,
    spiritBonus: 3,
  },
  'gourd-crown': {
    id: 'gourd-crown',
    name: 'Golden Gourd Legend',
    tagline: 'Champion relic: +12% speed, +18% power & +6 Spirit gain!',
    tier: 5,
    buyCost: 260,
    speedMul: 1.12,
    powerMul: 1.18,
    parryBonus: 0.06,
    spiritBonus: 6,
  },
};

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'rooftop',
    index: 0,
    numLabel: 'CH. 1',
    venue: 'Cedar Rooftop',
    subtitle: 'Golden-Hour Practice Courts',
    rivalName: 'Pip & Squeak',
    rivalSpecies: 'Golden Hamster Twins',
    rivalPowerName: 'Cheek-Lob Barrage',
    rivalPowerDesc:
      'High-arc spinning cheek lobs that pull you off the baseline.',
    targetScore: 7,
    aiSpeed: 295,
    aiReaction: 0.84,
    aiAggression: 0.35,
    unlockGear: 'cedar-spin',
    introLines: [
      {
        speaker: 'Pip & Squeak',
        side: 'right',
        text: 'Hehe! Welcome to the Golden Gourd Qualifiers! Bet you two fluffballs step right into the Kitchen!',
      },
      {
        speaker: 'Dora',
        side: 'left',
        text: 'Soft dinks in the Kitchen, Enzo—let’s show these cheek-stuffers how chinchillas glide!',
      },
      {
        speaker: 'Enzo',
        side: 'left',
        text: 'Got it! You lure them forward with Velvet Dinks, and I’ll bring down the Dust-Storm Meteor!',
      },
    ],
    winQuote:
      'Whoa! That chinchilla footwork is unreal—take our Cedar Spin Paddle!',
    palette: {
      skyTop: '#ef864c',
      skyBot: '#ffd584',
      courtMain: '#28755c',
      courtOut: '#a85334',
      kitchen: '#e08b2c',
      rivalMain: '#e6a042',
      rivalAccent: '#fff0b8',
    },
  },
  {
    id: 'hawker',
    index: 1,
    numLabel: 'CH. 2',
    venue: 'Neon Night Court',
    subtitle: 'Cyber-Dusk Street League',
    rivalName: 'Kopi Gerbil',
    rivalSpecies: 'Espresso Sprinter',
    rivalPowerName: 'Hyper-Kopi Blur',
    rivalPowerDesc: 'Blistering 145-MPH cross-court espresso laser!',
    targetScore: 7,
    aiSpeed: 355,
    aiReaction: 0.9,
    aiAggression: 0.55,
    unlockGear: 'kopi-band',
    introLines: [
      {
        speaker: 'Kopi Gerbil',
        side: 'right',
        text: 'Three double-shots deep! I return your drives BEFORE your paddle even finishes swinging!',
      },
      {
        speaker: 'Enzo',
        side: 'left',
        text: 'Whoa, he’s vibrating! Good thing my Just-Frame Parry loves fastballs!',
      },
      {
        speaker: 'Dora',
        side: 'left',
        text: 'Use [L] Lobs and [J] Kitchen Dinks to break his sprint rhythm—let’s play!',
      },
    ],
    winQuote:
      'Bzzzt—outpaced by two chinchillas?! Respect! Wear my Cyber-Kopi Headband!',
    palette: {
      skyTop: '#120f2b',
      skyBot: '#3d1c63',
      courtMain: '#1d4075',
      courtOut: '#15192e',
      kitchen: '#d9387a',
      rivalMain: '#f27c3d',
      rivalAccent: '#66f7ff',
    },
  },
  {
    id: 'onsen',
    index: 2,
    numLabel: 'CH. 3',
    venue: 'Yuzu Onsen Pavilion',
    subtitle: 'Mist-Steeped Mountain Spa',
    rivalName: 'Master Yuzu',
    rivalSpecies: 'Zen Capybara Sensei',
    rivalPowerName: 'Zero-Pulse Steam Drop',
    rivalPowerDesc:
      'Absorbs momentum in golden mist and drops a dead-stop Kitchen dink.',
    targetScore: 7,
    aiSpeed: 330,
    aiReaction: 0.94,
    aiAggression: 0.45,
    unlockGear: 'yuzu-grip',
    introLines: [
      {
        speaker: 'Master Yuzu',
        side: 'right',
        text: 'Force meets stillness. Rush my Kitchen in haste, and your smash dissolves into warm steam.',
      },
      {
        speaker: 'Dora',
        side: 'left',
        text: 'He’s completely unbothered... even with a yuzu balanced on his head!',
      },
      {
        speaker: 'Enzo',
        side: 'left',
        text: 'Then we beat Zen with Twin Whisker Overdrive! Ready when you are, Sensei!',
      },
    ],
    winQuote:
      'Serene footwork, radiant spirit. Accept my Yuzu Zen Grip for the storms ahead.',
    palette: {
      skyTop: '#214552',
      skyBot: '#8ec7b7',
      courtMain: '#2b6b62',
      courtOut: '#594638',
      kitchen: '#d6a642',
      rivalMain: '#9c7148',
      rivalAccent: '#ffe266',
    },
  },
  {
    id: 'bellspire',
    index: 3,
    numLabel: 'CH. 4',
    venue: 'Bellspire Storm Arena',
    subtitle: 'Thunder-Lit Semifinals',
    rivalName: 'DJ Wheek',
    rivalSpecies: 'Tri-Color Guinea Pig',
    rivalPowerName: 'Supersonic WHEEEK Bolt',
    rivalPowerDesc:
      'Zigzagging electric bass-volley that curves violently across lanes!',
    targetScore: 7,
    aiSpeed: 375,
    aiReaction: 0.95,
    aiAggression: 0.68,
    unlockGear: 'volt-paddle',
    introLines: [
      {
        speaker: 'DJ Wheek',
        side: 'right',
        text: 'WHEEEEK!! Semifinals are LIVE! Can your fluffy ears handle my 170-MPH thunder volley?!',
      },
      {
        speaker: 'Enzo',
        side: 'left',
        text: 'My fur is standing straight up from the static—time to parry lightning!',
      },
      {
        speaker: 'Dora',
        side: 'left',
        text: 'Watch the curve on his sonic shots and counter with [U] or [I] Overdrive!',
      },
    ],
    winQuote:
      'WHAT A DROP!! That crowd went nuclear—take my Volt-Bell Carbon Paddle to the Finals!',
    palette: {
      skyTop: '#131933',
      skyBot: '#394978',
      courtMain: '#274d8c',
      courtOut: '#1c2238',
      kitchen: '#e6b832',
      rivalMain: '#d97634',
      rivalAccent: '#7cf3ff',
    },
  },
  {
    id: 'skydome',
    index: 4,
    numLabel: 'FINALS',
    venue: 'Grand Andes Sky-Dome',
    subtitle: 'Golden Gourd Championship',
    rivalName: 'Lord Iron-Beak',
    rivalSpecies: 'Iron-Winged Condor',
    rivalPowerName: 'Gale-Wing Phantom Triple',
    rivalPowerDesc:
      'Splits the pickleball into 3 glowing phantom mirages amid a sky-gale!',
    targetScore: 7,
    aiSpeed: 378,
    aiReaction: 0.96,
    aiAggression: 0.78,
    unlockGear: 'gourd-crown',
    introLines: [
      {
        speaker: 'Lord Iron-Beak',
        side: 'right',
        text: 'Two tiny chinchillas in MY championship Sky-Dome? Survive my Gale-Wing Phantom if you dare!',
      },
      {
        speaker: 'Dora',
        side: 'left',
        text: 'We didn’t climb four arenas to blink now! Watch the real ball’s shadow, Enzo!',
      },
      {
        speaker: 'Enzo',
        side: 'left',
        text: 'Twin Whisker Overdrive at 100%—let’s bring the Golden Gourd Cup home!',
      },
    ],
    winQuote:
      'Magnificent!! The Sky-Dome bows to Dora & Enzo—Champions of the Golden Gourd Cup!',
    palette: {
      skyTop: '#0f1b3d',
      skyBot: '#32569e',
      courtMain: '#1f5e8c',
      courtOut: '#212740',
      kitchen: '#e0533c',
      rivalMain: '#473a39',
      rivalAccent: '#ff7043',
    },
  },
];

export const VENUE_ORDER: VenueId[] = CHAPTERS.map((c) => c.id);

export function getChapter(id: VenueId): ChapterDef {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}

export interface Athlete {
  id: 'dora' | 'enzo' | 'rival' | 'rival-partner';
  side: Side;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  dashTimer: number;
  dashCd: number;
  swingTimer: number;
  swingKind: ShotKind | null;
  stunTimer: number;
  inKitchen: boolean;
  /** True when controlled by human P1 or P2 */
  human: boolean;
}

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinVy: number; // lateral curve acceleration
  lastHitter: Side;
  shotKind: ShotKind;
  bouncesOnSide: number;
  totalBounces: number;
  isSuper: boolean;
  mirageCount: number; // >0 for Condor Gale-Wing Phantom!
  deadDrop: boolean; // near-zero bounce on Dora Velvet Mirage / Master Yuzu drop
  craterOnBounce: boolean; // Enzo Meteor / Twin Whisker Nova
  inPlay: boolean;
}

export interface CutInState {
  title: string;
  subtitle: string;
  who: 'dora' | 'enzo' | 'duo' | 'boss';
  color: string;
  accent: string;
  timer: number;
  dur: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dink: boolean;
  drive: boolean;
  lob: boolean;
  dash: boolean;
  superSolo: boolean;
  superDuo: boolean;
  swap: boolean;
}

export interface CraterDecal {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export type SmashEvent =
  | {
      k: 'hit';
      x: number;
      y: number;
      z: number;
      kind: ShotKind;
      side: Side;
      speed: number;
    }
  | { k: 'bounce'; x: number; y: number; crater: boolean; color: string }
  | { k: 'parry'; x: number; y: number; side: Side }
  | { k: 'cutin'; who: CutInState['who']; title: string }
  | { k: 'dash'; x: number; y: number; side: Side }
  | { k: 'fault'; x: number; y: number; label: string }
  | { k: 'point'; winner: Side; reason: string; scoreL: number; scoreR: number }
  | { k: 'match-end'; won: boolean; chapter: VenueId };

export interface MatchReward {
  base: number;
  parryBonus: number;
  rallyBonus: number;
  total: number;
}

export interface SmashSave {
  clearedChapters: VenueId[];
  unlockedGear: GearId[];
  equippedGear: GearId;
  acorns: number;
  gearLevels: Record<GearId, number>;
  wins: number;
  bestStreak: number;
  parries: number;
}

export interface SmashGame {
  seed: number;
  rngState: number;
  mode: GameMode;
  twoPlayerCoop: boolean;
  state: MatchState;
  paused: boolean;
  chapter: ChapterDef;
  dialogueIdx: number;
  gear: GearId;
  gearLevel: number;
  activeHero: 'dora' | 'enzo';
  scoreL: number;
  scoreR: number;
  targetScore: number;
  server: Side;
  rallyHits: number;
  longestRally: number;
  spiritL: number;
  spiritR: number;
  parryCount: number;
  hitstop: number;
  shake: number;
  pointTimer: number;
  pointBanner: string;
  pointSub: string;
  dora: Athlete;
  enzo: Athlete;
  rival: Athlete;
  ball: Ball;
  cutIn: CutInState | null;
  pendingShot: (() => void) | null;
  craters: CraterDecal[];
  timeSeconds: number;
  events: SmashEvent[];
}

export function emptyInput(): InputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    dink: false,
    drive: false,
    lob: false,
    dash: false,
    superSolo: false,
    superDuo: false,
    swap: false,
  };
}

export function defaultGearLevels(): Record<GearId, number> {
  return {
    starter: 1,
    'cedar-spin': 1,
    'kopi-band': 1,
    'yuzu-grip': 1,
    'volt-paddle': 1,
    'gourd-crown': 1,
  };
}

export function getGearLevel(save: SmashSave, id: GearId): number {
  const raw = save.gearLevels?.[id];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(MAX_GEAR_LEVEL, Math.floor(raw)));
}

export function getEffectiveGearStats(
  id: GearId,
  level = 1,
): GearDef & { level: number } {
  const base = GEAR_DEFS[id] ?? GEAR_DEFS.starter;
  const lv = Math.max(1, Math.min(MAX_GEAR_LEVEL, Math.floor(level || 1)));
  const extra = lv - 1;
  return {
    ...base,
    level: lv,
    speedMul: Number((base.speedMul + extra * 0.035).toFixed(3)),
    powerMul: Number((base.powerMul + extra * 0.045).toFixed(3)),
    parryBonus: Number((base.parryBonus + extra * 0.015).toFixed(3)),
    spiritBonus: Math.round(base.spiritBonus + extra * 1.5),
  };
}

export function getGearUpgradeCost(id: GearId, level: number): number | null {
  const lv = Math.max(1, Math.floor(level || 1));
  if (lv >= MAX_GEAR_LEVEL) return null;
  const baseStep = [35, 55, 85, 120][lv - 1] ?? 120;
  const tier = GEAR_DEFS[id]?.tier ?? 0;
  return baseStep + tier * (10 + (lv - 1) * 5);
}

export function computeMatchReward(g: SmashGame, won: boolean): MatchReward {
  const base = won ? 60 + g.chapter.index * 25 : 20 + g.scoreL * 5;
  const parryBonus = g.parryCount * 8;
  const rallyBonus = Math.min(40, g.longestRally * 2);
  return {
    base,
    parryBonus,
    rallyBonus,
    total: base + parryBonus + rallyBonus,
  };
}

export function buyGearInShop(save: SmashSave, id: GearId): SmashSave | null {
  const def = GEAR_DEFS[id];
  if (!def) return null;
  if (save.unlockedGear.includes(id)) return null;
  if (save.acorns < def.buyCost) return null;
  return {
    ...save,
    acorns: save.acorns - def.buyCost,
    unlockedGear: [...save.unlockedGear, id],
    equippedGear: id,
    gearLevels: {
      ...defaultGearLevels(),
      ...save.gearLevels,
      [id]: Math.max(1, getGearLevel(save, id)),
    },
  };
}

export function upgradeGearInShop(
  save: SmashSave,
  id: GearId,
): SmashSave | null {
  if (!save.unlockedGear.includes(id)) return null;
  const curLv = getGearLevel(save, id);
  const cost = getGearUpgradeCost(id, curLv);
  if (cost === null || save.acorns < cost) return null;
  return {
    ...save,
    acorns: save.acorns - cost,
    gearLevels: {
      ...defaultGearLevels(),
      ...save.gearLevels,
      [id]: curLv + 1,
    },
  };
}

export function equipGearInShop(save: SmashSave, id: GearId): SmashSave | null {
  if (!save.unlockedGear.includes(id)) return null;
  if (save.equippedGear === id) return save;
  return {
    ...save,
    equippedGear: id,
  };
}

export function freshSave(): SmashSave {
  return {
    clearedChapters: [],
    unlockedGear: ['starter'],
    equippedGear: 'starter',
    acorns: 45,
    gearLevels: defaultGearLevels(),
    wins: 0,
    bestStreak: 0,
    parries: 0,
  };
}

export function parseSave(raw: string | null): SmashSave | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<SmashSave>;
    const validVenues = new Set<string>(VENUE_ORDER);
    const validGears = new Set<string>(Object.keys(GEAR_DEFS));
    const cleared = Array.isArray(d.clearedChapters)
      ? (d.clearedChapters.filter((v) => validVenues.has(v)) as VenueId[])
      : [];
    const unlocked: GearId[] = Array.isArray(d.unlockedGear)
      ? (d.unlockedGear.filter((g) => validGears.has(g)) as GearId[])
      : ['starter'];
    if (!unlocked.includes('starter')) unlocked.unshift('starter');
    const equipped =
      d.equippedGear &&
      validGears.has(d.equippedGear) &&
      unlocked.includes(d.equippedGear as GearId)
        ? (d.equippedGear as GearId)
        : 'starter';
    const wins = Math.max(0, Number(d.wins) || 0);
    const acorns =
      typeof d.acorns === 'number' && Number.isFinite(d.acorns)
        ? Math.max(0, Math.floor(d.acorns))
        : 45 + wins * 40;
    const gearLevels = defaultGearLevels();
    if (d.gearLevels && typeof d.gearLevels === 'object') {
      for (const gid of GEAR_ORDER) {
        const val = d.gearLevels[gid];
        if (typeof val === 'number' && Number.isFinite(val)) {
          gearLevels[gid] = Math.max(
            1,
            Math.min(MAX_GEAR_LEVEL, Math.floor(val)),
          );
        }
      }
    }
    return {
      clearedChapters: cleared,
      unlockedGear: unlocked,
      equippedGear: equipped,
      acorns,
      gearLevels,
      wins,
      bestStreak: Math.max(0, Number(d.bestStreak) || 0),
      parries: Math.max(0, Number(d.parries) || 0),
    };
  } catch {
    return null;
  }
}

export function recordSave(
  prev: SmashSave,
  g: SmashGame,
  won: boolean,
): SmashSave {
  const cleared = new Set(prev.clearedChapters);
  const unlocked = new Set(prev.unlockedGear);
  let equipped = prev.equippedGear;
  if (won) {
    cleared.add(g.chapter.id);
    if (!unlocked.has(g.chapter.unlockGear)) {
      unlocked.add(g.chapter.unlockGear);
      equipped = g.chapter.unlockGear;
    }
  }
  const reward = computeMatchReward(g, won);
  return {
    clearedChapters: [...cleared],
    unlockedGear: [...unlocked],
    equippedGear: equipped,
    acorns: prev.acorns + reward.total,
    gearLevels: { ...defaultGearLevels(), ...prev.gearLevels },
    wins: prev.wins + (won ? 1 : 0),
    bestStreak: Math.max(prev.bestStreak, g.longestRally),
    parries: prev.parries + g.parryCount,
  };
}

function nextRng(g: SmashGame): number {
  g.rngState = (g.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(g.rngState ^ (g.rngState >>> 15), 1 | g.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function makeAthlete(
  id: Athlete['id'],
  side: Side,
  x: number,
  y: number,
  human: boolean,
): Athlete {
  return {
    id,
    side,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: side === 'left' ? 1 : -1,
    dashTimer: 0,
    dashCd: 0,
    swingTimer: 0,
    swingKind: null,
    stunTimer: 0,
    inKitchen: false,
    human,
  };
}

function resetServePositions(g: SmashGame): void {
  g.dora.x = COURT_LEFT + 120;
  g.dora.y = COURT_TOP + 95;
  g.dora.vx = 0;
  g.dora.vy = 0;
  g.dora.stunTimer = 0;
  g.dora.dashTimer = 0;

  g.enzo.x = COURT_LEFT + 80;
  g.enzo.y = COURT_BOT - 95;
  g.enzo.vx = 0;
  g.enzo.vy = 0;
  g.enzo.stunTimer = 0;
  g.enzo.dashTimer = 0;

  g.rival.x = COURT_RIGHT - 115;
  g.rival.y = (COURT_TOP + COURT_BOT) * 0.5;
  g.rival.vx = 0;
  g.rival.vy = 0;
  g.rival.stunTimer = 0;
  g.rival.dashTimer = 0;

  const serverUnit =
    g.server === 'left' ? (g.activeHero === 'dora' ? g.dora : g.enzo) : g.rival;

  g.ball = {
    x: serverUnit.x + (g.server === 'left' ? 28 : -28),
    y: serverUnit.y,
    z: 28,
    vx: 0,
    vy: 0,
    vz: 0,
    spinVy: 0,
    lastHitter: g.server,
    shotKind: 'drive',
    bouncesOnSide: 0,
    totalBounces: 0,
    isSuper: false,
    mirageCount: 0,
    deadDrop: false,
    craterOnBounce: false,
    inPlay: false,
  };
  g.rallyHits = 0;
}

export function newGame(
  venue: VenueId = 'rooftop',
  mode: GameMode = 'story',
  seed = 12301,
  gear: GearId = 'starter',
  twoPlayerCoop = false,
  gearLevel = 1,
): SmashGame {
  const chapter = getChapter(venue);
  const g: SmashGame = {
    seed,
    rngState: seed | 0,
    mode,
    twoPlayerCoop,
    state: 'TITLE',
    paused: false,
    chapter,
    dialogueIdx: 0,
    gear,
    gearLevel: Math.max(
      1,
      Math.min(MAX_GEAR_LEVEL, Math.floor(gearLevel || 1)),
    ),
    activeHero: 'dora',
    scoreL: 0,
    scoreR: 0,
    targetScore: chapter.targetScore,
    server: 'left',
    rallyHits: 0,
    longestRally: 0,
    spiritL: 35,
    spiritR: 20,
    parryCount: 0,
    hitstop: 0,
    shake: 0,
    pointTimer: 0,
    pointBanner: '',
    pointSub: '',
    dora: makeAthlete('dora', 'left', COURT_LEFT + 120, COURT_TOP + 95, true),
    enzo: makeAthlete(
      'enzo',
      'left',
      COURT_LEFT + 80,
      COURT_BOT - 95,
      twoPlayerCoop,
    ),
    rival: makeAthlete(
      'rival',
      'right',
      COURT_RIGHT - 115,
      (COURT_TOP + COURT_BOT) * 0.5,
      mode === 'versus',
    ),
    ball: {
      x: 300,
      y: 430,
      z: 28,
      vx: 0,
      vy: 0,
      vz: 0,
      spinVy: 0,
      lastHitter: 'left',
      shotKind: 'drive',
      bouncesOnSide: 0,
      totalBounces: 0,
      isSuper: false,
      mirageCount: 0,
      deadDrop: false,
      craterOnBounce: false,
      inPlay: false,
    },
    cutIn: null,
    pendingShot: null,
    craters: [],
    timeSeconds: 0,
    events: [],
  };
  resetServePositions(g);
  return g;
}

export function startMatch(
  g: SmashGame,
  venue: VenueId,
  mode: GameMode,
  gear: GearId = g.gear,
  twoPlayerCoop = false,
  seed?: number,
  gearLevel = g.gearLevel,
): void {
  const fresh = newGame(
    venue,
    mode,
    seed ?? g.seed + 31,
    gear,
    twoPlayerCoop,
    gearLevel,
  );
  Object.assign(g, fresh);
  g.state = mode === 'story' ? 'STORY_INTRO' : 'SERVE';
}

export function advanceDialogue(g: SmashGame): boolean {
  if (g.state !== 'STORY_INTRO') return false;
  if (g.dialogueIdx + 1 < g.chapter.introLines.length) {
    g.dialogueIdx += 1;
    return true;
  }
  g.state = 'SERVE';
  resetServePositions(g);
  return true;
}

export function skipDialogue(g: SmashGame): void {
  if (g.state === 'STORY_INTRO') {
    g.state = 'SERVE';
    resetServePositions(g);
  }
}

export function isInKitchen(side: Side, x: number): boolean {
  if (side === 'left') return x > NET_X - KITCHEN_DEPTH && x <= NET_X + 6;
  return x < NET_X + KITCHEN_DEPTH && x >= NET_X - 6;
}

function awardPoint(g: SmashGame, winner: Side, reason: string): void {
  if (
    g.state === 'POINT_END' ||
    g.state === 'MATCH_WIN' ||
    g.state === 'MATCH_LOSE'
  ) {
    return;
  }
  if (winner === 'left') g.scoreL += 1;
  else g.scoreR += 1;

  g.ball.inPlay = false;
  g.server = winner;
  g.pointBanner =
    winner === 'left'
      ? 'POINT — DORA & ENZO!'
      : `POINT — ${g.chapter.rivalName.toUpperCase()}!`;
  g.pointSub = reason;
  g.pointTimer = 1.45;
  g.events.push({
    k: 'point',
    winner,
    reason,
    scoreL: g.scoreL,
    scoreR: g.scoreR,
  });

  const lead = Math.abs(g.scoreL - g.scoreR);
  const maxS = Math.max(g.scoreL, g.scoreR);
  if (maxS >= g.targetScore && lead >= 2) {
    const won = g.scoreL > g.scoreR;
    g.state = won ? 'MATCH_WIN' : 'MATCH_LOSE';
    g.events.push({ k: 'match-end', won, chapter: g.chapter.id });
  } else {
    g.state = 'POINT_END';
  }
}

/**
 * Compute clean ballistic launch velocity from (sx, sy, sz) to land accurately at (tx, ty)
 * while clearing the net (z > NET_Z) with a crisp anime arc!
 */
function launchBallTo(
  g: SmashGame,
  tx: number,
  ty: number,
  flightTime: number,
  kind: ShotKind,
  side: Side,
  opts?: {
    spinVy?: number;
    isSuper?: boolean;
    mirageCount?: number;
    deadDrop?: boolean;
    craterOnBounce?: boolean;
  },
): void {
  const b = g.ball;
  const spin = opts?.spinVy ?? 0;
  b.vx = (tx - b.x) / flightTime;
  // Compensate initial vy so lateral spin curves the ball INTO target ty!
  b.vy = (ty - b.y - 0.5 * spin * flightTime * flightTime) / flightTime;
  b.vz = (0 - b.z + 0.5 * GRAV * flightTime * flightTime) / flightTime;
  b.spinVy = spin;
  b.lastHitter = side;
  b.shotKind = kind;
  b.bouncesOnSide = 0;
  b.isSuper = Boolean(opts?.isSuper);
  b.mirageCount = opts?.mirageCount ?? 0;
  b.deadDrop = Boolean(opts?.deadDrop);
  b.craterOnBounce = Boolean(opts?.craterOnBounce);
  b.inPlay = true;

  g.rallyHits += 1;
  if (g.rallyHits > g.longestRally) g.longestRally = g.rallyHits;

  g.events.push({
    k: 'hit',
    x: b.x,
    y: b.y,
    z: b.z,
    kind,
    side,
    speed: Math.round(Math.hypot(b.vx, b.vy)),
  });
}

function executePlayerShot(
  g: SmashGame,
  athlete: Athlete,
  kind: ShotKind,
  aimY: number,
  forceSuper = false,
): boolean {
  const gear = getEffectiveGearStats(g.gear, g.gearLevel);
  const side = athlete.side;
  const dir = side === 'left' ? 1 : -1;
  const b = g.ball;

  // Check Kitchen Non-Volley Fault: smashing/driving an unbounced ball deeply inside Kitchen!
  const deepKitchen =
    side === 'left'
      ? athlete.x > NET_X - KITCHEN_DEPTH + 18
      : athlete.x < NET_X + KITCHEN_DEPTH - 18;
  if (
    g.state === 'RALLY' &&
    b.bouncesOnSide === 0 &&
    deepKitchen &&
    kind === 'drive' &&
    !forceSuper &&
    athlete.dashTimer <= 0
  ) {
    athlete.swingTimer = 0.25;
    athlete.swingKind = kind;
    g.shake = 0.45;
    g.events.push({
      k: 'fault',
      x: athlete.x,
      y: athlete.y - 44,
      label: 'KITCHEN FAULT!',
    });
    awardPoint(
      g,
      side === 'left' ? 'right' : 'left',
      'Volleyed inside the Non-Volley Kitchen!',
    );
    return true;
  }

  // Just-Frame Anime Clash Parry when returning an opponent's Superpower!
  const isParry =
    g.state === 'RALLY' &&
    b.isSuper &&
    b.lastHitter !== side &&
    Math.hypot(b.x - athlete.x, b.y - athlete.y) <= 92 + gear.parryBonus * 260;

  if (isParry) {
    g.parryCount += 1;
    g.hitstop = 0.14;
    g.shake = 0.72;
    if (side === 'left')
      g.spiritL = Math.min(100, g.spiritL + 32 + gear.spiritBonus);
    else g.spiritR = Math.min(100, g.spiritR + 28);
    g.events.push({ k: 'parry', x: b.x, y: b.y - b.z, side });
  } else if (g.state === 'RALLY') {
    const baseGain = kind === 'dink' ? 12 : 9;
    if (side === 'left') {
      g.spiritL = Math.min(100, g.spiritL + baseGain + gear.spiritBonus);
    } else {
      g.spiritR = Math.min(100, g.spiritR + 10);
    }
  }

  athlete.swingTimer = 0.24;
  athlete.swingKind = kind;
  const targetMinY = COURT_TOP + 26;
  const targetMaxY = COURT_BOT - 26;
  const midY = (COURT_TOP + COURT_BOT) * 0.5;
  const ty = Math.max(targetMinY, Math.min(targetMaxY, midY + aimY * 145));

  const powerMul =
    side === 'left'
      ? gear.powerMul * (athlete.id === 'enzo' ? 1.08 : 1.0)
      : 1.0;
  // Anime rally momentum: each hit accelerates tempo cleanly so rallies build hype & resolve!
  const rallyAccel = Math.max(0.7, 1 - g.rallyHits * 0.028);

  if (kind === 'super-dora') {
    // Dora: Velvet Mirage Dink — curving zero-bounce Kitchen drop!
    const tx = NET_X + dir * (64 + nextRng(g) * 42);
    const spin = (ty > midY ? -1 : 1) * 480;
    launchBallTo(g, tx, ty, 0.62, 'super-dora', side, {
      spinVy: spin,
      isSuper: true,
      deadDrop: true,
    });
    g.hitstop = 0.08;
    g.shake = 0.45;
  } else if (kind === 'super-enzo') {
    // Enzo: Dust-Storm Meteor — blistering court-cracking backcourt smash!
    const tx = side === 'left' ? COURT_RIGHT - 56 : COURT_LEFT + 56;
    launchBallTo(
      g,
      tx,
      ty,
      Math.max(0.34, 0.42 / powerMul),
      'super-enzo',
      side,
      {
        isSuper: true,
        craterOnBounce: true,
      },
    );
    g.hitstop = 0.11;
    g.shake = 0.8;
  } else if (kind === 'super-duo') {
    // Duo Overdrive: Twin Whisker Nova — blazing golden beam volley!
    const tx = side === 'left' ? COURT_RIGHT - 44 : COURT_LEFT + 44;
    const spin = (ty > midY ? -1 : 1) * 340;
    launchBallTo(g, tx, ty, 0.32, 'super-duo', side, {
      spinVy: spin,
      isSuper: true,
      craterOnBounce: true,
    });
    g.hitstop = 0.14;
    g.shake = 0.95;
  } else if (kind === 'super-boss') {
    // Rival Boss Signature Superpower varies per Story Chapter!
    const vid = g.chapter.id;
    if (vid === 'rooftop') {
      // Pip & Squeak: Cheek-Lob Barrage
      launchBallTo(
        g,
        COURT_LEFT + 95,
        ty,
        1.02 * rallyAccel,
        'super-boss',
        side,
        {
          spinVy: (ty > midY ? -1 : 1) * 320,
          isSuper: true,
        },
      );
    } else if (vid === 'hawker') {
      // Kopi Gerbil: Hyper-Kopi Blur fastball
      launchBallTo(
        g,
        COURT_LEFT + 90,
        ty,
        0.5 * rallyAccel,
        'super-boss',
        side,
        {
          isSuper: true,
        },
      );
    } else if (vid === 'onsen') {
      // Master Yuzu: Zero-Pulse Steam Drop into Left Kitchen
      launchBallTo(g, NET_X - 88, ty, 0.8 * rallyAccel, 'super-boss', side, {
        isSuper: true,
        deadDrop: true,
      });
    } else if (vid === 'bellspire') {
      // DJ Wheek: Supersonic WHEEEK Bolt with violent curve
      launchBallTo(
        g,
        COURT_LEFT + 115,
        ty,
        0.56 * rallyAccel,
        'super-boss',
        side,
        {
          spinVy: (nextRng(g) > 0.5 ? 1 : -1) * 620,
          isSuper: true,
          craterOnBounce: true,
        },
      );
    } else {
      // Lord Iron-Beak: Gale-Wing Phantom Triple Ball!
      launchBallTo(
        g,
        COURT_LEFT + 100,
        ty,
        0.62 * rallyAccel,
        'super-boss',
        side,
        {
          spinVy: (ty > midY ? -1 : 1) * 340,
          isSuper: true,
          mirageCount: 2,
        },
      );
    }
    g.hitstop = 0.09;
    g.shake = 0.65;
  } else if (kind === 'dink') {
    const tx = NET_X + dir * (72 + nextRng(g) * 56);
    const curve =
      (athlete.id === 'dora' ? 230 : 120) *
      (aimY || (nextRng(g) > 0.5 ? 0.5 : -0.5));
    launchBallTo(g, tx, ty, (isParry ? 0.6 : 0.8) * rallyAccel, 'dink', side, {
      spinVy: curve,
    });
  } else if (kind === 'lob') {
    const tx = side === 'left' ? COURT_RIGHT - 70 : COURT_LEFT + 70;
    launchBallTo(g, tx, ty, 1.18 * rallyAccel, 'lob', side, {
      spinVy: aimY * 140,
    });
  } else {
    // Crisp Drive (or Overhead Smash if ball is high!)
    const isOverhead = b.z > 44;
    const tx =
      side === 'left'
        ? COURT_RIGHT - 90 - nextRng(g) * 85
        : COURT_LEFT + 90 + nextRng(g) * 85;
    const baseT = isParry ? 0.48 : isOverhead ? 0.56 : 0.7;
    launchBallTo(
      g,
      tx,
      ty,
      Math.max(0.4, (baseT * rallyAccel) / powerMul),
      'drive',
      side,
      {
        spinVy: aimY * (athlete.id === 'dora' ? 210 : 120),
        craterOnBounce: isOverhead && athlete.id === 'enzo',
      },
    );
    if (isOverhead) g.shake = Math.max(g.shake, 0.35);
  }
  return true;
}

function triggerCutInAndShot(
  g: SmashGame,
  cut: Omit<CutInState, 'timer'>,
  shotFn: () => void,
): void {
  g.state = 'CUT_IN';
  g.cutIn = { ...cut, timer: 0 };
  g.pendingShot = shotFn;
  g.events.push({ k: 'cutin', who: cut.who, title: cut.title });
}

function stepAthleteMovement(
  g: SmashGame,
  a: Athlete,
  inp: InputState | null,
  dt: number,
  speedMul: number,
): void {
  a.dashTimer = Math.max(0, a.dashTimer - dt);
  a.dashCd = Math.max(0, a.dashCd - dt);
  a.swingTimer = Math.max(0, a.swingTimer - dt);
  a.stunTimer = Math.max(0, a.stunTimer - dt);
  if (a.swingTimer <= 0) a.swingKind = null;

  let mx = 0;
  let my = 0;
  if (inp && a.stunTimer <= 0) {
    if (inp.left) mx -= 1;
    if (inp.right) mx += 1;
    if (inp.up) my -= 1;
    if (inp.down) my += 1;
    if (inp.dash && a.dashCd <= 0) {
      a.dashTimer = 0.2;
      a.dashCd = 0.9;
      g.events.push({ k: 'dash', x: a.x, y: a.y, side: a.side });
    }
  }

  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
  }

  const baseSpd =
    a.id === 'dora' ? 375 : a.id === 'enzo' ? 335 : g.chapter.aiSpeed;
  const spd = baseSpd * speedMul * (a.dashTimer > 0 ? 1.85 : 1);
  if (a.stunTimer <= 0) {
    a.vx = mx * spd;
    a.vy = my * spd;
  } else {
    a.vx *= 0.85;
    a.vy *= 0.85;
  }

  a.x += a.vx * dt;
  a.y += a.vy * dt;

  // Keep athlete cleanly on their half of the court
  const minX = a.side === 'left' ? COURT_LEFT - 26 : NET_X + 26;
  const maxX = a.side === 'left' ? NET_X - 26 : COURT_RIGHT + 26;
  a.x = Math.max(minX, Math.min(maxX, a.x));
  a.y = Math.max(COURT_TOP - 16, Math.min(COURT_BOT + 18, a.y));
  a.inKitchen = isInKitchen(a.side, a.x);
}

function predictBallLanding(b: Ball): { x: number; y: number; t: number } {
  // Analytical time to hit z = 8 (or fallback 0.4s)
  const disc = b.vz * b.vz + 2 * GRAV * Math.max(0, b.z - 8);
  const t = Math.max(0.05, (b.vz + Math.sqrt(disc)) / GRAV);
  return {
    x: b.x + b.vx * t,
    y: b.y + b.vy * t + 0.5 * b.spinVy * t * t,
    t,
  };
}

function stepPartnerAI(
  g: SmashGame,
  partner: Athlete,
  leader: Athlete,
  dt: number,
): void {
  const b = g.ball;
  const approaching = b.inPlay && b.vx < 0;
  let tx = COURT_LEFT + 145;
  let ty =
    leader.y < (COURT_TOP + COURT_BOT) * 0.5 ? COURT_BOT - 85 : COURT_TOP + 85;

  if (approaching) {
    const land = predictBallLanding(b);
    const dPartner = Math.hypot(land.x - partner.x, land.y - partner.y);
    const dLeader = Math.hypot(land.x - leader.x, land.y - leader.y);
    // Cover the ball if it's clearly on partner's side and closer to partner!
    if (dPartner + 30 < dLeader && land.x < NET_X - 10) {
      tx = Math.max(COURT_LEFT - 10, Math.min(NET_X - 38, land.x));
      ty = Math.max(COURT_TOP, Math.min(COURT_BOT, land.y));
    }
  }

  const dx = tx - partner.x;
  const dy = ty - partner.y;
  const d = Math.hypot(dx, dy);
  const aiInp = emptyInput();
  if (d > 14) {
    if (dx < -8) aiInp.left = true;
    if (dx > 8) aiInp.right = true;
    if (dy < -8) aiInp.up = true;
    if (dy > 8) aiInp.down = true;
  }
  const gear = getEffectiveGearStats(g.gear, g.gearLevel);
  stepAthleteMovement(g, partner, aiInp, dt, gear.speedMul * 0.94);

  // Partner auto-returns if ball is right in their strike zone and leader isn't swinging
  if (
    g.state === 'RALLY' &&
    b.inPlay &&
    b.lastHitter === 'right' &&
    b.x < NET_X - 6 &&
    partner.swingTimer <= 0 &&
    Math.hypot(b.x - partner.x, b.y - partner.y) <= 70 &&
    b.z <= 86 &&
    Math.hypot(b.x - leader.x, b.y - leader.y) > 74
  ) {
    const kind: ShotKind =
      partner.inKitchen || partner.id === 'dora' ? 'dink' : 'drive';
    const aim = g.rival.y > (COURT_TOP + COURT_BOT) * 0.5 ? -0.75 : 0.75;
    executePlayerShot(g, partner, kind, aim);
  }
}

function stepRivalAI(g: SmashGame, dt: number): void {
  const r = g.rival;
  const b = g.ball;

  if (g.state === 'SERVE' && g.server === 'right') {
    if (g.timeSeconds % 1 > 0.45) {
      g.state = 'RALLY';
      executePlayerShot(g, r, 'drive', nextRng(g) > 0.5 ? 0.55 : -0.55);
    }
    return;
  }

  let tx = COURT_RIGHT - 155;
  let ty = (COURT_TOP + COURT_BOT) * 0.5;
  // Realistic reaction threshold so sharp cross-court angles & Kitchen drops beat baseline campers!
  const reactX = NET_X - 75 - g.chapter.index * 32;
  if (b.inPlay && b.vx > 0 && b.x > reactX) {
    const land = predictBallLanding(b);
    const jitter = (1 - g.chapter.aiReaction) * 95;
    tx = Math.max(
      NET_X + 42,
      Math.min(COURT_RIGHT + 14, land.x + (nextRng(g) - 0.5) * jitter),
    );
    ty = Math.max(COURT_TOP, Math.min(COURT_BOT, land.y));
  }

  const dx = tx - r.x;
  const dy = ty - r.y;
  const d = Math.hypot(dx, dy);
  const aiInp = emptyInput();
  if (d > 14) {
    if (dx < -8) aiInp.left = true;
    if (dx > 8) aiInp.right = true;
    if (dy < -8) aiInp.up = true;
    if (dy > 8) aiInp.down = true;
    if (d > 210 && r.dashCd <= 0 && b.vx > 0 && !b.isSuper) aiInp.dash = true;
  }
  stepAthleteMovement(g, r, aiInp, dt, 0.85);

  const aiReach = 54 + g.chapter.index * 3;
  if (
    g.state === 'RALLY' &&
    b.inPlay &&
    b.lastHitter === 'left' &&
    b.x > NET_X + 6 &&
    r.swingTimer <= 0 &&
    r.stunTimer <= 0 &&
    Math.hypot(b.x - r.x, b.y - r.y) <= aiReach &&
    b.z <= 84
  ) {
    // Wait for first bounce on serve return (authentic 2-bounce rule!) or court-cracking Meteors
    if (g.rallyHits === 1 && b.bouncesOnSide === 0 && b.z > 24) return;
    if (b.craterOnBounce && b.bouncesOnSide === 0) return;
    // Don't commit Kitchen Fault unless pressured
    if (r.inKitchen && b.bouncesOnSide === 0 && b.z > 26 && !b.deadDrop) return;

    const aimY =
      (g.dora.y + g.enzo.y) * 0.5 > (COURT_TOP + COURT_BOT) * 0.5
        ? -0.82
        : 0.82;

    // Fire Boss Superpower if Spirit >= 65 and lucky roll!
    if (g.spiritR >= 65 && nextRng(g) < 0.42 + g.chapter.aiAggression * 0.25) {
      g.spiritR -= 65;
      triggerCutInAndShot(
        g,
        {
          title: `${g.chapter.rivalPowerName.toUpperCase()}!!`,
          subtitle: `${g.chapter.rivalName.toUpperCase()} · BOSS SKILL`,
          who: 'boss',
          color: '#c9342b',
          accent: g.chapter.palette.rivalAccent,
          dur: 0.72,
        },
        () => {
          executePlayerShot(g, r, 'super-boss', aimY, true);
        },
      );
      return;
    }

    const roll = nextRng(g);
    const kind: ShotKind =
      r.inKitchen || roll < 0.3
        ? 'dink'
        : roll < 0.3 + g.chapter.aiAggression * 0.5
          ? 'drive'
          : 'lob';
    executePlayerShot(g, r, kind, aimY);
  }
}

export function step(
  g: SmashGame,
  p1: InputState,
  p2: InputState | null = null,
  dt = DT,
): void {
  g.events = [];
  if (
    g.paused ||
    g.state === 'TITLE' ||
    g.state === 'STORY_INTRO' ||
    g.state === 'MATCH_WIN' ||
    g.state === 'MATCH_LOSE'
  ) {
    return;
  }

  g.timeSeconds += dt;
  g.shake = Math.max(0, g.shake - dt * 2.5);

  // Decay court impact craters
  for (let i = g.craters.length - 1; i >= 0; i--) {
    g.craters[i].life += dt;
    if (g.craters[i].life >= g.craters[i].maxLife) g.craters.splice(i, 1);
  }

  // Manga Cut-In freeze-frame sequence!
  if (g.state === 'CUT_IN' && g.cutIn) {
    g.cutIn.timer += dt;
    if (g.cutIn.timer >= g.cutIn.dur) {
      g.cutIn = null;
      g.state = 'RALLY';
      const fn = g.pendingShot;
      g.pendingShot = null;
      if (fn) fn();
    }
    return;
  }

  // Hitstop freeze frames on big smashes / parries
  if (g.hitstop > 0) {
    g.hitstop = Math.max(0, g.hitstop - dt);
    return;
  }

  // Point celebration pause
  if (g.state === 'POINT_END') {
    g.pointTimer -= dt;
    if (g.pointTimer <= 0) {
      g.state = 'SERVE';
      resetServePositions(g);
    }
    return;
  }

  // Swap active hero in 1P mode
  if (!g.twoPlayerCoop && p1.swap) {
    g.activeHero = g.activeHero === 'dora' ? 'enzo' : 'dora';
    g.dora.human = g.activeHero === 'dora';
    g.enzo.human = g.activeHero === 'enzo';
  }

  const gear = getEffectiveGearStats(g.gear, g.gearLevel);
  const leader = g.activeHero === 'dora' ? g.dora : g.enzo;
  const partner = g.activeHero === 'dora' ? g.enzo : g.dora;

  // Move athletes
  if (g.twoPlayerCoop && p2) {
    stepAthleteMovement(g, g.dora, p1, dt, gear.speedMul);
    stepAthleteMovement(g, g.enzo, p2, dt, gear.speedMul);
  } else {
    stepAthleteMovement(g, leader, p1, dt, gear.speedMul);
    stepPartnerAI(g, partner, leader, dt);
  }

  if (g.mode === 'versus' && p2) {
    stepAthleteMovement(g, g.rival, p2, dt, 1.04);
  } else {
    stepRivalAI(g, dt);
  }

  // Handle SERVE state for human server
  if (g.state === 'SERVE') {
    const srvUnit = g.server === 'left' ? leader : g.rival;
    const srvInp = g.server === 'left' ? p1 : g.mode === 'versus' ? p2 : null;
    g.ball.x = srvUnit.x + (g.server === 'left' ? 28 : -28);
    g.ball.y = srvUnit.y;
    g.ball.z = 26 + Math.sin(g.timeSeconds * 8) * 4;

    if (srvInp && (srvInp.dink || srvInp.drive || srvInp.lob || srvInp.dash)) {
      g.state = 'RALLY';
      const aim = (srvInp.down ? 0.7 : 0) - (srvInp.up ? 0.7 : 0);
      const kind: ShotKind = srvInp.lob
        ? 'lob'
        : srvInp.dink
          ? 'dink'
          : 'drive';
      executePlayerShot(g, srvUnit, kind, aim);
    }
    return;
  }

  // Handle human swings during RALLY (P1, plus P2 in Co-op or Versus)
  const checkHumanSwing = (athlete: Athlete, inp: InputState | null) => {
    if (!inp || athlete.swingTimer > 0 || athlete.stunTimer > 0) return;
    const wantsSwing =
      inp.dink || inp.drive || inp.lob || inp.superSolo || inp.superDuo;
    if (!wantsSwing) return;

    const b = g.ball;
    const isLeft = athlete.side === 'left';
    const dist = Math.hypot(b.x - athlete.x, b.y - athlete.y);
    const reach =
      (athlete.dashTimer > 0 ? 104 : 84) + (isLeft ? gear.parryBonus * 140 : 0);
    const canHit =
      b.inPlay && b.lastHitter !== athlete.side && dist <= reach && b.z <= 108;

    if (!canHit) {
      // Whiff swing animation for crisp tactile feel
      athlete.swingTimer = 0.16;
      athlete.swingKind = inp.lob ? 'lob' : inp.dink ? 'dink' : 'drive';
      return;
    }

    const aim = (inp.down ? 0.85 : 0) - (inp.up ? 0.85 : 0);
    const spirit = isLeft ? g.spiritL : g.spiritR;

    // Level 2 Duo Overdrive (100% Spirit!)
    if (inp.superDuo && isLeft && spirit >= 100) {
      g.spiritL = 0;
      triggerCutInAndShot(
        g,
        {
          title: 'TWIN WHISKER NOVA!!',
          subtitle: 'DORA × ENZO · 100% DUO OVERDRIVE',
          who: 'duo',
          color: '#e69820',
          accent: '#fff3a8',
          dur: 0.85,
        },
        () => {
          executePlayerShot(g, athlete, 'super-duo', aim, true);
        },
      );
      return;
    }

    // Level 1 Signature Superpower (50% Spirit!)
    if (inp.superSolo && spirit >= 50) {
      if (isLeft) g.spiritL -= 50;
      else g.spiritR -= 50;
      const isDora = athlete.id === 'dora';
      triggerCutInAndShot(
        g,
        isLeft
          ? isDora
            ? {
                title: 'VELVET MIRAGE DINK!!',
                subtitle: 'DORA · ZERO-BOUNCE PETAL DROP',
                who: 'dora',
                color: '#e04e88',
                accent: '#ffe38c',
                dur: 0.68,
              }
            : {
                title: 'DUST-STORM METEOR!!',
                subtitle: 'ENZO · 165-MPH COURT BREAKER',
                who: 'enzo',
                color: '#227fd1',
                accent: '#82f7ff',
                dur: 0.68,
              }
          : {
              title: `${g.chapter.rivalPowerName.toUpperCase()}!!`,
              subtitle: `${g.chapter.rivalName.toUpperCase()} · OVERDRIVE`,
              who: 'boss',
              color: '#c9342b',
              accent: g.chapter.palette.rivalAccent,
              dur: 0.68,
            },
        () => {
          executePlayerShot(
            g,
            athlete,
            isLeft ? (isDora ? 'super-dora' : 'super-enzo') : 'super-boss',
            aim,
            true,
          );
        },
      );
      return;
    }

    const kind: ShotKind = inp.lob ? 'lob' : inp.dink ? 'dink' : 'drive';
    executePlayerShot(g, athlete, kind, aim);
  };

  if (g.twoPlayerCoop && p2) {
    checkHumanSwing(g.dora, p1);
    checkHumanSwing(g.enzo, p2);
  } else {
    checkHumanSwing(leader, p1);
    if (g.mode === 'versus' && p2) {
      checkHumanSwing(g.rival, p2);
    }
  }

  // Step Ball Physics in RALLY
  if (g.state === 'RALLY' && g.ball.inPlay) {
    const b = g.ball;
    const prevX = b.x;
    b.vy += b.spinVy * dt;
    b.vz -= GRAV * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    // Net crossing check
    if ((prevX < NET_X && b.x >= NET_X) || (prevX > NET_X && b.x <= NET_X)) {
      if (b.z < NET_Z - 6) {
        // Clips the net tape and pops over slightly if close, or faults if way too low
        if (b.z < 12) {
          g.events.push({ k: 'fault', x: NET_X, y: b.y - 24, label: 'NET!' });
          awardPoint(
            g,
            b.lastHitter === 'left' ? 'right' : 'left',
            'Ball struck the net!',
          );
          return;
        }
        b.z = NET_Z;
        b.vz = Math.max(b.vz, 120);
        b.vx *= 0.82;
      }
    }

    // Ground bounce check
    if (b.z <= 0) {
      b.z = 0;
      const onLeft = b.x < NET_X;
      const inBounds =
        b.x >= COURT_LEFT - 10 &&
        b.x <= COURT_RIGHT + 10 &&
        b.y >= COURT_TOP - 10 &&
        b.y <= COURT_BOT + 10;

      // Out-of-bounds on FIRST bounce faults the hitter!
      if (b.bouncesOnSide === 0 && !inBounds) {
        g.events.push({ k: 'fault', x: b.x, y: b.y - 20, label: 'OUT!' });
        awardPoint(
          g,
          b.lastHitter === 'left' ? 'right' : 'left',
          'Shot landed out of bounds!',
        );
        return;
      }

      // Landed on hitter's OWN side without crossing net!
      if (
        b.bouncesOnSide === 0 &&
        ((b.lastHitter === 'left' && onLeft) ||
          (b.lastHitter === 'right' && !onLeft))
      ) {
        awardPoint(
          g,
          b.lastHitter === 'left' ? 'right' : 'left',
          'Ball did not clear the net!',
        );
        return;
      }

      b.bouncesOnSide += 1;
      b.totalBounces += 1;
      b.mirageCount = 0; // Mirage vanishes cleanly upon bounce!

      if (b.craterOnBounce && b.bouncesOnSide === 1) {
        const col =
          b.shotKind === 'super-duo'
            ? '#ffe066'
            : b.shotKind === 'super-enzo'
              ? '#7cf3ff'
              : '#ff8a4c';
        g.craters.push({ x: b.x, y: b.y, life: 0, maxLife: 4.5, color: col });
        if (g.craters.length > 8) g.craters.shift();
        g.shake = Math.max(g.shake, 0.55);
      }

      g.events.push({
        k: 'bounce',
        x: b.x,
        y: b.y,
        crater: b.craterOnBounce && b.bouncesOnSide === 1,
        color: b.isSuper ? '#ffe066' : '#d8ff3b',
      });

      // Double bounce awards point to hitter!
      if (b.bouncesOnSide >= 2) {
        const reason =
          b.shotKind === 'super-dora'
            ? 'Velvet Mirage Dink — Unreachable Drop!'
            : b.shotKind === 'super-enzo'
              ? 'Dust-Storm Meteor Winner!'
              : b.shotKind === 'super-duo'
                ? 'Twin Whisker Nova Ace!'
                : b.shotKind === 'super-boss'
                  ? `${g.chapter.rivalPowerName} Winner!`
                  : b.shotKind === 'dink'
                    ? 'Sweet Kitchen Dink Winner!'
                    : 'Clean Winner!';
        awardPoint(g, b.lastHitter, reason);
        return;
      }

      // Bounce physics: deadDrop barely bounces; Meteors skid fast past the baseline!
      if (b.deadDrop) {
        b.vz = 95;
        b.vx *= 0.24;
        b.vy *= 0.25;
        b.spinVy = 0;
      } else if (b.craterOnBounce) {
        b.vz = Math.max(145, Math.abs(b.vz) * 0.54);
        b.vx *= 1.12;
        b.vy *= 0.9;
        b.spinVy = 0;
      } else {
        b.vz = Math.max(195, Math.abs(b.vz) * 0.72);
        b.vx *= 0.88;
        b.vy *= 0.88;
        b.spinVy *= 0.45;
      }
    }

    // Safety out-of-arena bounds after bounce (ball flew past back fence)
    if (b.x < -80 || b.x > WORLD_W + 80 || b.y < 80 || b.y > WORLD_H + 80) {
      const winner: Side =
        b.bouncesOnSide >= 1
          ? b.lastHitter
          : b.lastHitter === 'left'
            ? 'right'
            : 'left';
      awardPoint(
        g,
        winner,
        b.bouncesOnSide >= 1
          ? 'Blistering Winner past the baseline!'
          : 'Ball sailed long!',
      );
    }
  }
}
