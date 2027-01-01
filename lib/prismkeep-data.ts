// Pure data & tactical roguelite catalogue for PRISMKEEP (Game 165 of Dora & Enzo's Arcade).
// Zero DOM dependencies — shared cleanly by the time-slice engine, AI bot, tests, and client UI.

export type PrismSpectrum = 'amber' | 'emerald' | 'sapphire' | 'ruby' | 'amethyst' | 'gilded';
export type LensId = 'sunfacet' | 'chronospire' | 'amberguard' | 'starrefract';
export type SanctumNodeKind = 'combat' | 'shop' | 'shrine' | 'vault' | 'boss';

export interface LensSpec {
  id: LensId;
  name: string;
  emblem: string;
  title: string;
  desc: string;
  cost: number;
  maxHp: number;
  maxBounces: number;
  sliceDamage: number;
  timeReserve: number; // multiplier on Time-Still meter
  startShard: string;
  accent: string;
}

export interface GlassShardSpec {
  id: string;
  name: string;
  spectrum: PrismSpectrum;
  rarity: 'common' | 'rare' | 'mythic';
  icon: string;
  price: number;
  shortDesc: string;
  detail: string;
}

export interface RoseEvolutionSpec {
  id: string;
  name: string;
  emblem: string;
  spectrums: [PrismSpectrum, PrismSpectrum];
  icon: string;
  desc: string;
}

export interface GlassworksUpgradeSpec {
  id: 'vessel' | 'edge' | 'chrono' | 'coffer';
  name: string;
  desc: string;
  maxRank: number;
  baseCost: number;
  stepCost: number;
}

export type SentinelId = 'gargoyle' | 'pendulum' | 'moth' | 'censer' | 'lancer' | 'golem';

export interface SentinelSpec {
  id: SentinelId;
  name: string;
  spriteIndex: number; // 1..6 in cast sheet (0 = Dora & Enzo, 7 = Mirror Pillar, 8 = Rose Reliquary)
  hp: number;
  radius: number;
  speed: number;
  armored: boolean;
  shoots: boolean;
  score: number;
  shardDrop: number;
}

export interface SanctumSpec {
  index: number;
  id: string;
  name: string;
  subtitle: string;
  bossName: string;
  bossEmblem: string;
  bossTitle: string;
  bossSpriteIndex: number; // 0..3 in boss sheet
  bossHp: number;
  bossRadius: number;
  bossIntroLine: string;
  bossPhase2Line: string;
  bossDefeatLine: string;
  sentinelPool: SentinelId[];
  bgTint: string;
  frameTrim: string;
  accent: string;
  beamColor: string;
}

export const SPECTRUM_META: Record<PrismSpectrum, { label: string; color: string; icon: string }> = {
  amber: { label: 'Amber Force', color: '#ffae3d', icon: '🔶' },
  emerald: { label: 'Emerald Prism', color: '#45e6a4', icon: '💚' },
  sapphire: { label: 'Sapphire Chrono', color: '#58bfff', icon: '🔷' },
  ruby: { label: 'Ruby Flare', color: '#ff5266', icon: '♦️' },
  amethyst: { label: 'Amethyst Astral', color: '#c48aff', icon: '🔮' },
  gilded: { label: 'Gilded Lead', color: '#ffe073', icon: '☀️' },
};

export const LENS_LIST: LensSpec[] = [
  {
    id: 'sunfacet',
    name: 'Sun-Facet Blade',
    emblem: '☀',
    title: 'Balanced Prism Tactician',
    desc: '2 Mirror Ricochets per Prism-Slice and crisp blink control. Starts with Prismatic Split.',
    cost: 0,
    maxHp: 6,
    maxBounces: 2,
    sliceDamage: 1.0,
    timeReserve: 1.0,
    startShard: 'prismatic-split',
    accent: '#45e6a4',
  },
  {
    id: 'chronospire',
    name: 'Chrono-Spire',
    emblem: '⌛',
    title: 'Time-Still Grandmaster',
    desc: '+55% Time-Still reserve and wider Astrolabe beams. Starts with Pendulum Haste.',
    cost: 115,
    maxHp: 5,
    maxBounces: 2,
    sliceDamage: 1.06,
    timeReserve: 1.55,
    startShard: 'pendulum-haste',
    accent: '#58bfff',
  },
  {
    id: 'amberguard',
    name: 'Amber Vanguard',
    emblem: '❖',
    title: 'Domino Shatter Bulwark',
    desc: '+2 Max HP and brutal +22% domino wall-slam force. Starts with Lead-Glass Impact.',
    cost: 155,
    maxHp: 8,
    maxBounces: 2,
    sliceDamage: 1.22,
    timeReserve: 0.92,
    startShard: 'lead-impact',
    accent: '#ffae3d',
  },
  {
    id: 'starrefract',
    name: 'Star-Refractor',
    emblem: '✦',
    title: 'Triple-Bank Geometry Ace',
    desc: '+1 extra Mirror Ricochet bounce (3 banks!) and deadly crits. Starts with Astrolabe Star.',
    cost: 195,
    maxHp: 5,
    maxBounces: 3,
    sliceDamage: 1.15,
    timeReserve: 1.18,
    startShard: 'astrolabe-star',
    accent: '#c48aff',
  },
];

export const GLASS_SHARDS: GlassShardSpec[] = [
  // AMBER FORCE (4)
  {
    id: 'lead-impact',
    name: 'Lead-Glass Impact',
    spectrum: 'amber',
    rarity: 'common',
    icon: '🔶',
    price: 45,
    shortDesc: 'Prism-Slices launch foes with heavy domino knockback; wall slams deal +32 bonus dmg!',
    detail: 'Slamming enemies into cathedral walls or other sentinels shatters armor in an amber shockwave.',
  },
  {
    id: 'domino-chain',
    name: 'Mosaic Domino',
    spectrum: 'amber',
    rarity: 'common',
    icon: '🧱',
    price: 50,
    shortDesc: 'Knocking a foe into another foe stuns both and deals 36 shattering collision dmg.',
    detail: 'Turns tight cathedral formations into explosive stained-glass billiard chain reactions.',
  },
  {
    id: 'amber-crater',
    name: 'Sun-Glass Crater',
    spectrum: 'amber',
    rarity: 'rare',
    icon: '💥',
    price: 68,
    shortDesc: 'Landing at the end of a Prism-Slice blasts all foes within 135px for 30 dmg.',
    detail: 'Finishes every surgical blink-dash with a golden cathedral floor shock-ring.',
  },
  {
    id: 'colossus-breaker',
    name: 'Buttress Breaker',
    spectrum: 'amber',
    rarity: 'mythic',
    icon: '⚒️',
    price: 95,
    shortDesc: 'Ignores all armor, +38% damage to Bosses, and every wall-slam heals 10% Time-Still.',
    detail: 'Cracks heavy gothic plating cleanly with every single banked Prism-Slice.',
  },

  // EMERALD PRISM (4)
  {
    id: 'prismatic-split',
    name: 'Prismatic Split',
    spectrum: 'emerald',
    rarity: 'common',
    icon: '💚',
    price: 45,
    shortDesc: 'Banking off a Mirror Pillar fires 2 homing emerald crystal shards for 20 dmg each.',
    detail: 'Refracts your dash energy through cathedral mirrors into seeking emerald splinters.',
  },
  {
    id: 'mirror-cascade',
    name: 'Mirror Cascade',
    spectrum: 'emerald',
    rarity: 'common',
    icon: '🪞',
    price: 52,
    shortDesc: '+1 extra Mirror Ricochet bounce and +22% damage per consecutive bank-shot!',
    detail: 'Rewards multi-angle geometric bank shots with escalating emerald-laser lethality.',
  },
  {
    id: 'refract-bloom',
    name: 'Emerald Refraction',
    spectrum: 'emerald',
    rarity: 'rare',
    icon: '❇️',
    price: 68,
    shortDesc: 'Defeated foes shatter into 4 piercing emerald prism needles across the sanctum.',
    detail: 'Turns every clean tactical KO into a dazzling kaleidoscope crossfire.',
  },
  {
    id: 'veridian-crown',
    name: 'Crown of Veridian',
    spectrum: 'emerald',
    rarity: 'mythic',
    icon: '👑',
    price: 95,
    shortDesc: 'All homing prism rays pierce 2 extra targets and deal +45% refracted damage.',
    detail: 'Elevates mirror geometry into room-sweeping emerald brilliance.',
  },

  // SAPPHIRE CHRONO (4)
  {
    id: 'pendulum-haste',
    name: 'Pendulum Haste',
    spectrum: 'sapphire',
    rarity: 'common',
    icon: '🔷',
    price: 45,
    shortDesc: 'Time-Still refills 45% faster and Prism-Slices recharge immediately on any mirror bank.',
    detail: 'Keeps Dora flowing seamlessly between slow-mo tactical reads and blinding dashes.',
  },
  {
    id: 'chrono-slip',
    name: 'Clockwork Slipstream',
    spectrum: 'sapphire',
    rarity: 'common',
    icon: '⏱️',
    price: 52,
    shortDesc: 'Enemy projectiles move 30% slower and aiming in Time-Still boosts next slice +28%.',
    detail: 'Gives surgical clarity to thread the needle through dense boss patterns.',
  },
  {
    id: 'time-echo',
    name: 'Sapphire Afterimage',
    spectrum: 'sapphire',
    rarity: 'rare',
    icon: '👤',
    price: 68,
    shortDesc: 'Every Prism-Slice leaves a phantom echo that strikes the path again 0.35s later.',
    detail: 'Double-strikes every enemy along your geometric ricochet line.',
  },
  {
    id: 'eternal-dial',
    name: 'Eternal Sundial',
    spectrum: 'sapphire',
    rarity: 'mythic',
    icon: '🕰️',
    price: 95,
    shortDesc: 'Releasing from Time-Still freezes non-boss foes for 0.8s and extends dash reach +25%.',
    detail: 'Locks the cathedral clockwork in place while Dora executes impossible multi-kills.',
  },

  // RUBY FLARE (4)
  {
    id: 'ruby-wake',
    name: 'Crimson Glass-Wake',
    spectrum: 'ruby',
    rarity: 'common',
    icon: '♦️',
    price: 45,
    shortDesc: 'Your Prism-Slice trail ignites as a ruby laser line scorching foes for 24 dmg.',
    detail: 'Leaves glowing leaded-ruby beams etched across the marble after every blink.',
  },
  {
    id: 'flare-parry',
    name: 'Ruby Deflector',
    spectrum: 'ruby',
    rarity: 'common',
    icon: '🔥',
    price: 52,
    shortDesc: 'Slicing through enemy shots reflects them back as explosive 2.4x homing ruby bolts!',
    detail: 'Converts boss bullet-hells into devastating counter-artillery.',
  },
  {
    id: 'kiln-shrapnel',
    name: 'Rose-Kiln Shrapnel',
    spectrum: 'ruby',
    rarity: 'rare',
    icon: '🌹',
    price: 68,
    shortDesc: 'Critical slices erupt in a 140px crimson glass-shatter wave dealing 34 area dmg.',
    detail: 'Pairs lethal accuracy with blazing cathedral-wide splashes.',
  },
  {
    id: 'heart-rose',
    name: 'Heart of the Rose',
    spectrum: 'ruby',
    rarity: 'mythic',
    icon: '❤️‍🔥',
    price: 95,
    shortDesc: '+2 Max HP, +25% base slice damage, and heal +1 HP on clearing every sanctum.',
    detail: 'Infuses Dora’s prism rapier with the living furnace of the Ruby Bell-Foundry.',
  },

  // AMETHYST ASTRAL (4)
  {
    id: 'astrolabe-star',
    name: 'Astrolabe Star',
    spectrum: 'amethyst',
    rarity: 'common',
    icon: '🔮',
    price: 45,
    shortDesc: 'Enzo’s Astrolabe Pulse (E) drops a living Prism Mirror & links beams for 38 dmg!',
    detail: 'Build your own mirror triangles anywhere in the sanctum and detonate them on command.',
  },
  {
    id: 'astral-reach',
    name: 'Zodiac Arc',
    spectrum: 'amethyst',
    rarity: 'common',
    icon: '🌌',
    price: 50,
    shortDesc: 'Astrolabe Pulse cooldown drops 35% and Mirror Beams arc to +2 nearby foes.',
    detail: 'Lets Enzo rapidly weave constellations of amethyst refractions mid-fight.',
  },
  {
    id: 'starlight-lens',
    name: 'Starlight Refractor',
    spectrum: 'amethyst',
    rarity: 'rare',
    icon: '🌠',
    price: 68,
    shortDesc: 'Detonating Astrolabe Mirrors erases enemy shots along every beam and grants +15% crit.',
    detail: 'Turns geometric constellations into defensive sanctuary zones.',
  },
  {
    id: 'celestial-orrery',
    name: 'Grand Orrery',
    spectrum: 'amethyst',
    rarity: 'mythic',
    icon: '🪐',
    price: 95,
    shortDesc: 'Every Prism-Slice automatically triggers an amethyst star-beam from the nearest mirror!',
    detail: 'Synchronizes Dora’s blade with Enzo’s astrolabe for constant orbital crossfire.',
  },

  // GILDED LEAD (4)
  {
    id: 'gilded-edge',
    name: 'Gilded Filigree',
    spectrum: 'gilded',
    rarity: 'common',
    icon: '☀️',
    price: 45,
    shortDesc: '+25% Critical Slice chance; every crit drops +8 bonus Lumina Shards.',
    detail: 'Burnished gold tracery sharpens every stroke and funds lavish Glassworks drafts.',
  },
  {
    id: 'cathedral-chime',
    name: 'Vespers Combo-Chime',
    spectrum: 'gilded',
    rarity: 'common',
    icon: '🔔',
    price: 50,
    shortDesc: 'Each consecutive combo hit adds +10% damage (up to +90% at 9+ combo).',
    detail: 'Turns rapid mirror-bank chains into resonant cathedral crescendos.',
  },
  {
    id: 'gilded-ward',
    name: 'Aegis of Lead & Gold',
    spectrum: 'gilded',
    rarity: 'rare',
    icon: '🛡️',
    price: 68,
    shortDesc: 'Gain +1 Gilded Ward after every Sanctum and +1 Ward when opening a Reliquary.',
    detail: 'Wraps Dora and Enzo in luminous leaded glass that shrugs off stray strikes.',
  },
  {
    id: 'great-rose-bell',
    name: 'The Great Rose Bell',
    spectrum: 'gilded',
    rarity: 'mythic',
    icon: '🌟',
    price: 95,
    shortDesc: 'Every 4th combo hit rings a 260px golden bell nova dealing 58 dmg & clearing enemy shots!',
    detail: 'Tolls the cathedral’s master bell on rhythm, shattering bosses and bullet patterns alike.',
  },
];

// 6 Named Rose-Window Evolutions (activate automatically when holding >=1 Shard from BOTH paired spectrums!)
export const ROSE_EVOLUTIONS: RoseEvolutionSpec[] = [
  {
    id: 'solar-kaleidoscope',
    name: 'SOLAR KALEIDOSCOPE',
    emblem: '❖',
    spectrums: ['amber', 'emerald'],
    icon: '❇️',
    desc: 'Amber + Emerald: Every Mirror Pillar bank-shot bursts 4 piercing amber-emerald prism rays!',
  },
  {
    id: 'chrono-mirage',
    name: 'CHRONO-MIRAGE',
    emblem: '⌛',
    spectrums: ['sapphire', 'ruby'],
    icon: '👤',
    desc: 'Sapphire + Ruby: Every Prism-Slice leaves a ruby-sapphire Time-Echo that replays your entire slash!',
  },
  {
    id: 'zodiac-pentagram',
    name: 'ZODIAC PENTAGRAM',
    emblem: '✦',
    spectrums: ['emerald', 'amethyst'],
    icon: '🔮',
    desc: 'Emerald + Amethyst: Astrolabe Pulse links ALL mirrors & pillars into a giant star-beam web!',
  },
  {
    id: 'cathedral-supernova',
    name: 'CATHEDRAL SUPERNOVA',
    emblem: '☀',
    spectrums: ['ruby', 'gilded'],
    icon: '🌟',
    desc: 'Ruby + Gilded: Critical slices & wall-slams ring a 250px golden supernova clearing enemy shots!',
  },
  {
    id: 'astral-freeze',
    name: 'ASTRAL FREEZE-FRAME',
    emblem: '❄',
    spectrums: ['sapphire', 'amethyst'],
    icon: '🌠',
    desc: 'Sapphire + Amethyst: Releasing Time-Still converts nearby enemy shots into friendly homing crystals!',
  },
  {
    id: 'stained-aegis',
    name: 'STAINED-GLASS AEGIS',
    emblem: '🛡',
    spectrums: ['amber', 'gilded'],
    icon: '🛡️',
    desc: 'Amber + Gilded: Every 3rd mirror bank or wall-slam mends +1 Ward and blasts a golden shock-ring!',
  },
];

export const GLASSWORKS_UPGRADES: GlassworksUpgradeSpec[] = [
  { id: 'vessel', name: 'Annealed Crystal Vessel', desc: '+1 Max HP at the start of every cathedral run.', maxRank: 4, baseCost: 50, stepCost: 45 },
  { id: 'edge', name: 'Diamond-Cut Facet', desc: '+10% Base Prism-Slice & Beam damage per rank.', maxRank: 4, baseCost: 55, stepCost: 50 },
  { id: 'chrono', name: 'Brass Escapement Gear', desc: '+15% Time-Still reserve & +15% Lumina found per rank.', maxRank: 4, baseCost: 45, stepCost: 40 },
  { id: 'coffer', name: 'Glazier’s Starting Coffer', desc: 'Begin every run with +35 Lumina Shards for Enzo’s Cart.', maxRank: 3, baseCost: 60, stepCost: 55 },
];

export const SENTINEL_CATALOG: Record<SentinelId, SentinelSpec> = {
  gargoyle: {
    id: 'gargoyle',
    name: 'Lead-Glass Gargoyle',
    spriteIndex: 1,
    hp: 56,
    radius: 26,
    speed: 120,
    armored: false,
    shoots: true,
    score: 125,
    shardDrop: 12,
  },
  pendulum: {
    id: 'pendulum',
    name: 'Brass Pendulum Knight',
    spriteIndex: 2,
    hp: 78,
    radius: 28,
    speed: 135,
    armored: true,
    shoots: false,
    score: 165,
    shardDrop: 16,
  },
  moth: {
    id: 'moth',
    name: 'Crystalline Moth-Acolyte',
    spriteIndex: 3,
    hp: 50,
    radius: 24,
    speed: 175,
    armored: false,
    shoots: true,
    score: 135,
    shardDrop: 13,
  },
  censer: {
    id: 'censer',
    name: 'Ruby Censer Turret',
    spriteIndex: 4,
    hp: 68,
    radius: 27,
    speed: 85,
    armored: false,
    shoots: true,
    score: 150,
    shardDrop: 15,
  },
  lancer: {
    id: 'lancer',
    name: 'Stained-Glass Lancer',
    spriteIndex: 5,
    hp: 70,
    radius: 27,
    speed: 165,
    armored: false,
    shoots: false,
    score: 160,
    shardDrop: 15,
  },
  golem: {
    id: 'golem',
    name: 'Prism-Shield Golem',
    spriteIndex: 6,
    hp: 96,
    radius: 31,
    speed: 92,
    armored: true,
    shoots: true,
    score: 195,
    shardDrop: 20,
  },
};

export const SANCTUMS: SanctumSpec[] = [
  {
    index: 0,
    id: 'amber-cloister',
    name: 'Sunlit Amber Cloister',
    subtitle: 'Sanctum I · Honey Glass & Mosaic Marble',
    bossName: 'Vitrarius, the Amber Seraph',
    bossEmblem: '☀',
    bossTitle: 'Six-Winged Herald of the Cloister',
    bossSpriteIndex: 0,
    bossHp: 420,
    bossRadius: 62,
    bossIntroLine: 'Vitrarius descends in six amber wings! Hold Aim for Time-Still and bank off the Mirror Pillars!',
    bossPhase2Line: 'The Seraph’s golden halo splits! Deflect its stained-glass beams with surgical slices!',
    bossDefeatLine: 'Amber glass chimes like wind-bells—the Sapphire Rose Nave opens!',
    sentinelPool: ['gargoyle', 'moth', 'pendulum'],
    bgTint: '#241a10',
    frameTrim: '#f0b64a',
    accent: '#ffd257',
    beamColor: '#45e6a4',
  },
  {
    index: 1,
    id: 'sapphire-nave',
    name: 'Sapphire Rose Nave',
    subtitle: 'Sanctum II · Cobalt Rose-Window & Brass Pendulums',
    bossName: 'Horologium, Pendulum-Stag',
    bossEmblem: '⌛',
    bossTitle: 'Clockwork Keeper of the Cobalt Nave',
    bossSpriteIndex: 1,
    bossHp: 560,
    bossRadius: 66,
    bossIntroLine: 'Horologium steps off the rose-window! Time your Prism-Slice right through its pendulum telegraph!',
    bossPhase2Line: 'The cathedral clock strikes midnight—double sapphire volleys incoming!',
    bossDefeatLine: 'Cobalt gears unwind in harmony—onward to the Ruby Bell-Foundry!',
    sentinelPool: ['lancer', 'moth', 'pendulum', 'censer'],
    bgTint: '#0f1c2e',
    frameTrim: '#58bfff',
    accent: '#58bfff',
    beamColor: '#66d9ff',
  },
  {
    index: 2,
    id: 'ruby-foundry',
    name: 'Ruby Bell-Foundry',
    subtitle: 'Sanctum III · Molten Lead & Crimson Filigree',
    bossName: 'Ignis-Rose, the Ruby Golem',
    bossEmblem: '♦',
    bossTitle: 'Furnace Heart of the Rose-Window',
    bossSpriteIndex: 2,
    bossHp: 700,
    bossRadius: 68,
    bossIntroLine: 'Ignis-Rose kindles its crimson furnace chest! Drop Enzo’s Astrolabe Mirrors (E) to triangulate it!',
    bossPhase2Line: 'Molten ruby shards ring the foundry—bank off mirrors to keep your slice chain alive!',
    bossDefeatLine: 'The furnace cools to rose-gold filigree—the Celestial Astrolabe awaits!',
    sentinelPool: ['censer', 'golem', 'lancer', 'gargoyle'],
    bgTint: '#2b1018',
    frameTrim: '#ff6678',
    accent: '#ff6678',
    beamColor: '#ff7084',
  },
  {
    index: 3,
    id: 'astrolabe-dome',
    name: 'Celestial Astrolabe Dome',
    subtitle: 'Sanctum IV · Burnished Zodiac Rings & Star-Glass',
    bossName: 'Sol-Astrum, Astrolabe Sovereign',
    bossEmblem: '✦',
    bossTitle: 'Architect of the Frozen Stars',
    bossSpriteIndex: 3,
    bossHp: 880,
    bossRadius: 72,
    bossIntroLine: 'Sol-Astrum aligns the zodiac rings! Unleash every Rose-Window Evolution you have forged!',
    bossPhase2Line: 'THE ORRERY ACCELERATES! Star-prism rays sweep across the dome!',
    bossDefeatLine: 'THE ASTROLABE BOWS IN RAINBOW LIGHT! Dora & Enzo claim the Prismkeep!',
    sentinelPool: ['golem', 'pendulum', 'censer', 'lancer'],
    bgTint: '#171129',
    frameTrim: '#ffe073',
    accent: '#ffe073',
    beamColor: '#d29eff',
  },
];

export function lensById(id: LensId): LensSpec {
  return LENS_LIST.find((l) => l.id === id) ?? LENS_LIST[0];
}

export function shardById(id: string): GlassShardSpec | undefined {
  return GLASS_SHARDS.find((s) => s.id === id);
}

export function activeRoseEvolutions(shardIds: string[]): RoseEvolutionSpec[] {
  const tags = new Set<PrismSpectrum>();
  for (const id of shardIds) {
    const s = shardById(id);
    if (s) tags.add(s.spectrum);
  }
  return ROSE_EVOLUTIONS.filter((r) => tags.has(r.spectrums[0]) && tags.has(r.spectrums[1]));
}

export function dailySanctumForDate(dateKey: string): {
  dateKey: string;
  seed: number;
  lens: LensId;
  bonusShardId: string;
  title: string;
} {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const lens = LENS_LIST[h % LENS_LIST.length].id;
  const rareOrMythic = GLASS_SHARDS.filter((s) => s.rarity !== 'common');
  const bonus = rareOrMythic[(h >>> 4) % rareOrMythic.length];
  const titles = [
    'Equinox Rose Trial',
    'Solstice Mirror Gauntlet',
    'Astrolabe Precision Run',
    'Kaleidoscope Vespers',
    'Gilded Pendulum Vigil',
    'Cathedral Star-Refraction',
  ];
  return {
    dateKey,
    seed: (h ^ 0x95154ee9) >>> 0,
    lens,
    bonusShardId: bonus.id,
    title: titles[(h >>> 8) % titles.length],
  };
}
