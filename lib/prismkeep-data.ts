// Pure data & tactical roguelite catalogue for PRISMKEEP (Game 165 of Dora & Enzo's Arcade).
// Zero DOM dependencies — shared cleanly by the time-slice engine, AI bot, tests, and client UI.

export type PrismSpectrum = 'amber' | 'emerald' | 'sapphire' | 'ruby' | 'amethyst' | 'gilded' | 'ivory' | 'obsidian';
export type LensId =
  | 'sunfacet'
  | 'chronospire'
  | 'amberguard'
  | 'starrefract'
  | 'sunwing'
  | 'clockhorn'
  | 'rosefire'
  | 'ecliptic';
export type SanctumNodeKind =
  | 'combat'
  | 'shop'
  | 'shrine'
  | 'vault'
  | 'boss'
  | 'elite'
  | 'defence'
  | 'storm'
  | 'gamble'
  | 'puzzle';

export interface LensSpec {
  id: LensId;
  name: string;
  emblem: string;
  title: string;
  desc: string;
  cost: number;
  recipe?: [number, number];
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
  cursed?: boolean;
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
  ivory: { label: 'Ivory Choir', color: '#ffefce', icon: '♬' },
  obsidian: { label: 'Obsidian Eclipse', color: '#dc99f9', icon: '☾' },
  gilded: { label: 'Gilded Lead', color: '#ffe073', icon: '☀️' },
};

export const LENS_LIST: LensSpec[] = [
  {
    id: 'sunfacet',
    name: 'Sun-Facet Blade',
    emblem: '☀',
    title: 'Balanced Prism Tactician',
    desc: 'Two banks per slice. Start with Prismatic Split.',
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
    desc: '55% more time and wider Pulse beams. Start with Pendulum Haste.',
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
    desc: 'Two extra hearts and 22% stronger slices. Start with Lead-Glass Impact.',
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
    desc: 'Three banks and a higher critical chance. Start with Astrolabe Star.',
    cost: 195,
    maxHp: 5,
    maxBounces: 3,
    sliceDamage: 1.15,
    timeReserve: 1.18,
    startShard: 'astrolabe-star',
    accent: '#c48aff',
  },
  {
    id: 'sunwing',
    name: 'Sunwing',
    emblem: '✧',
    title: 'Seraph’s Fire',
    cost: 0,
    recipe: [0, 1],
    maxHp: 6,
    maxBounces: 2,
    sliceDamage: 1,
    timeReserve: 1.12,
    startShard: 'daybreak',
    accent: '#ffdf7a',
    desc: 'Perfect shots surround your landing with a sunburst. Start with Daybreak.',
  },
  {
    id: 'clockhorn',
    name: 'Clockhorn',
    emblem: '♜',
    title: 'Midnight Replay',
    cost: 0,
    recipe: [2, 3],
    maxHp: 5,
    maxBounces: 2,
    sliceDamage: 0.92,
    timeReserve: 1.35,
    startShard: 'second-hand',
    accent: '#76dfff',
    desc: 'A perfect shot replays at half strength. Start with Second Hand.',
  },
  {
    id: 'rosefire',
    name: 'Rosefire',
    emblem: '❂',
    title: 'Living Furnace',
    cost: 0,
    recipe: [4, 5],
    maxHp: 7,
    maxBounces: 2,
    sliceDamage: 1.05,
    timeReserve: 0.95,
    startShard: 'banked-coals',
    accent: '#ff7293',
    desc: 'When hit, detonate a ring that destroys incoming shots. Start with Banked Coals.',
  },
  {
    id: 'ecliptic',
    name: 'Ecliptic',
    emblem: '◐',
    title: 'The Last Meridian',
    cost: 0,
    recipe: [6, 7],
    maxHp: 5,
    maxBounces: 3,
    sliceDamage: 1,
    timeReserve: 1.15,
    startShard: 'umbra',
    accent: '#c38af7',
    desc: 'Every mirror in a bank shot strikes the closest foe. Start with Umbra.',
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
    shortDesc: 'Launch enemies farther. Wall slams deal 42 base damage.',
    detail: 'Slamming enemies into cathedral walls or other sentinels shatters armor in an amber shockwave.',
  },
  {
    id: 'domino-chain',
    name: 'Mosaic Domino',
    spectrum: 'amber',
    rarity: 'common',
    icon: '🧱',
    price: 50,
    shortDesc: 'A collision stuns both ordinary foes and hits the second for 38 base damage.',
    detail: 'Turns tight cathedral formations into explosive stained-glass billiard chain reactions.',
  },
  {
    id: 'amber-crater',
    name: 'Sun-Glass Crater',
    spectrum: 'amber',
    rarity: 'rare',
    icon: '💥',
    price: 68,
    shortDesc: 'Landing blasts nearby enemies for 30 base damage.',
    detail: 'Finishes every surgical blink-dash with a golden cathedral floor shock-ring.',
  },
  {
    id: 'colossus-breaker',
    name: 'Buttress Breaker',
    spectrum: 'amber',
    rarity: 'mythic',
    icon: '⚒️',
    price: 95,
    shortDesc: 'Pierce ordinary armour. Gain 38% Archon damage and 12% time per wall slam.',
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
    shortDesc: 'Each mirror bank fires two homing rays for 20 base damage each.',
    detail: 'Refracts your dash energy through cathedral mirrors into seeking emerald splinters.',
  },
  {
    id: 'mirror-cascade',
    name: 'Mirror Cascade',
    spectrum: 'emerald',
    rarity: 'common',
    icon: '🪞',
    price: 52,
    shortDesc: 'Add one bounce and raise the damage bonus per bank from 16% to 28%.',
    detail: 'Rewards multi-angle geometric bank shots with escalating emerald-laser lethality.',
  },
  {
    id: 'refract-bloom',
    name: 'Emerald Refraction',
    spectrum: 'emerald',
    rarity: 'rare',
    icon: '❇️',
    price: 68,
    shortDesc: 'Each enemy shatters into four piercing rays on defeat.',
    detail: 'Turns every clean tactical KO into a dazzling kaleidoscope crossfire.',
  },
  {
    id: 'veridian-crown',
    name: 'Crown of Veridian',
    spectrum: 'emerald',
    rarity: 'mythic',
    icon: '👑',
    price: 95,
    shortDesc: 'Mirror and shatter rays pierce two extra targets and deal 45% more damage.',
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
    shortDesc: 'Time-Still recharges faster. Bank shots recover in 0.08s.',
    detail: 'Keeps Dora flowing seamlessly between slow-mo tactical reads and blinding dashes.',
  },
  {
    id: 'chrono-slip',
    name: 'Clockwork Slipstream',
    spectrum: 'sapphire',
    rarity: 'common',
    icon: '⏱️',
    price: 52,
    shortDesc: 'Ordinary enemy shots fly 30% slower. Aiming in Time-Still boosts the slice by 28%.',
    detail: 'Gives surgical clarity to thread the needle through dense boss patterns.',
  },
  {
    id: 'time-echo',
    name: 'Sapphire Afterimage',
    spectrum: 'sapphire',
    rarity: 'rare',
    icon: '👤',
    price: 68,
    shortDesc: 'Your path repeats at 65% strength after 0.35s.',
    detail: 'Double-strikes every enemy along your geometric ricochet line.',
  },
  {
    id: 'eternal-dial',
    name: 'Eternal Sundial',
    spectrum: 'sapphire',
    rarity: 'mythic',
    icon: '🕰️',
    price: 95,
    shortDesc: 'Extend reach by 25%. Releasing Time-Still freezes ordinary foes for 0.8s.',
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
    shortDesc: 'Each slice burns enemies along its path for 24 extra base damage.',
    detail: 'Leaves glowing leaded-ruby beams etched across the marble after every blink.',
  },
  {
    id: 'flare-parry',
    name: 'Ruby Deflector',
    spectrum: 'ruby',
    rarity: 'common',
    icon: '🔥',
    price: 52,
    shortDesc: 'Slice through bullets to send them back as homing bolts with 58 base damage.',
    detail: 'Converts boss bullet-hells into devastating counter-artillery.',
  },
  {
    id: 'kiln-shrapnel',
    name: 'Rose-Kiln Shrapnel',
    spectrum: 'ruby',
    rarity: 'rare',
    icon: '🌹',
    price: 68,
    shortDesc: 'Critical slices blast other foes within 140 px for 34 base damage.',
    detail: 'Pairs lethal accuracy with blazing cathedral-wide splashes.',
  },
  {
    id: 'heart-rose',
    name: 'Heart of the Rose',
    spectrum: 'ruby',
    rarity: 'mythic',
    icon: '❤️‍🔥',
    price: 95,
    shortDesc: 'Gain two maximum hearts and 25% stronger slices. Heal one heart between chambers.',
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
    shortDesc: 'Raise Pulse beam damage from 32 to 44.',
    detail: 'Build your own mirror triangles anywhere in the sanctum and detonate them on command.',
  },
  {
    id: 'astral-reach',
    name: 'Zodiac Arc',
    spectrum: 'amethyst',
    rarity: 'common',
    icon: '🌌',
    price: 50,
    shortDesc: 'Recharge Pulse in 2.1s and link two extra mirrors.',
    detail: 'Lets Enzo rapidly weave constellations of amethyst refractions mid-fight.',
  },
  {
    id: 'starlight-lens',
    name: 'Starlight Refractor',
    spectrum: 'amethyst',
    rarity: 'rare',
    icon: '🌠',
    price: 68,
    shortDesc: 'Erase bullets along Pulse beams. Add 15 percentage points to critical chance.',
    detail: 'Turns geometric constellations into defensive sanctuary zones.',
  },
  {
    id: 'celestial-orrery',
    name: 'Grand Orrery',
    spectrum: 'amethyst',
    rarity: 'mythic',
    icon: '🪐',
    price: 95,
    shortDesc: 'Each slice fires a beam at a foe from the nearest mirror.',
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
    shortDesc: 'Add 25 percentage points to critical chance. Earn eight Lumina per critical hit.',
    detail: 'Burnished gold tracery sharpens every stroke and funds lavish Glassworks drafts.',
  },
  {
    id: 'cathedral-chime',
    name: 'Vespers Combo-Chime',
    spectrum: 'gilded',
    rarity: 'common',
    icon: '🔔',
    price: 50,
    shortDesc: 'Gain 10% slice damage per combo hit, up to 90%.',
    detail: 'Turns rapid mirror-bank chains into resonant cathedral crescendos.',
  },
  {
    id: 'gilded-ward',
    name: 'Aegis of Lead & Gold',
    spectrum: 'gilded',
    rarity: 'rare',
    icon: '🛡️',
    price: 68,
    shortDesc: 'Gain one Ward between chambers and when opening a reliquary.',
    detail: 'Wraps Dora and Enzo in luminous leaded glass that shrugs off stray strikes.',
  },
  {
    id: 'great-rose-bell',
    name: 'The Great Rose Bell',
    spectrum: 'gilded',
    rarity: 'mythic',
    icon: '🌟',
    price: 95,
    shortDesc: 'Every fourth combo hit rings the bell, clearing nearby shots and dealing 58 base damage.',
    detail: 'Tolls the cathedral’s master bell on rhythm, shattering bosses and bullet patterns alike.',
  },
  ...facets(),
];

// Facet prices reflect risk as well as rarity. A curse always states its drawback up front.
function facets(): GlassShardSpec[] {
  const cards: [PrismSpectrum, string, string, GlassShardSpec['rarity'], string, boolean?][] = [
    ['amber', 'buttress', 'Flying Buttress', 'common', 'Domino impacts deal 45% more damage.'],
    ['amber', 'fault', 'Fault Line', 'rare', 'Two mirror banks in one shot blast the landing for 45 damage.'],
    ['amber', 'loadstone', 'Lodestone', 'mythic', 'Pulses tow loose sentinels toward your newest mirror.'],
    ['amber', 'blind-ram', 'Blind Ram', 'rare', 'Lose 20% slice damage. Domino damage triples.', true],
    ['emerald', 'daybreak', 'Daybreak', 'common', 'Your first mirror bank each fight restores one Ward.'],
    ['emerald', 'malachite', 'Malachite Needle', 'rare', 'Prism rays deal 25% more damage to armoured targets.'],
    ['emerald', 'bough', 'Forking Bough', 'mythic', 'A perfect mirror bank fires an additional pair of homing rays.'],
    [
      'emerald',
      'tarnish',
      'Tarnished Silver',
      'rare',
      'Unbanked slices deal 35% less damage. Banked slices deal 35% more.',
      true,
    ],
    ['sapphire', 'second-hand', 'Second Hand', 'common', 'Each perfect release restores 12% of Time-Still.'],
    ['sapphire', 'stasis', 'Still Life', 'rare', 'Pulses stun ordinary sentinels within 260 px for one second.'],
    ['sapphire', 'hourglass', 'Cut Hourglass', 'mythic', 'Your first hit each fight restores full Time-Still and resets Pulse.'],
    ['sapphire', 'arrears', 'Borrowed Time', 'rare', 'Each slice costs 12% Time-Still. Echoes deal 75% more damage.', true],
    ['ruby', 'banked-coals', 'Banked Coals', 'common', 'Mirror bank shots light a 24 damage flare on the final mirror.'],
    ['ruby', 'chisel', 'Ruby Chisel', 'rare', 'Deal 20% extra slice damage to targets under half health.'],
    ['ruby', 'starfall', 'Starfall', 'mythic', 'A perfect slice detonates a flare on Enzo’s last mirror.'],
    ['ruby', 'hot-glass', 'Molten Edge', 'rare', 'Lose two maximum hearts for 32% stronger direct slices.', true],
    ['amethyst', 'fulcrum', 'Fulcrum', 'common', 'Perfect cuts take half a second off Pulse recovery.'],
    ['amethyst', 'third-eye', 'Third Eye', 'rare', 'Every Pulse restores 18% of Time-Still.'],
    ['amethyst', 'lodestar', 'Lodestar', 'mythic', 'Each Pulse fires a homing ray from every mirror you placed.'],
    ['amethyst', 'black-star', 'Black Star', 'rare', 'Pulse beams deal 65% more damage but recharge 1.5s slower.', true],
    ['gilded', 'folio', 'Enzo’s Ledger', 'common', 'Collect four extra Lumina for each sentinel defeated.'],
    ['gilded', 'investment', 'Dividend', 'rare', 'Entering combat with 100 Lumina grants one Ward.'],
    ['gilded', 'writ', 'Golden Writ', 'mythic', 'An Archon defeat grants a redraw and 65 extra Lumina.'],
    ['gilded', 'tithe', 'Blood Tithe', 'rare', 'Lose one maximum heart. Earn 12 extra Lumina per foe.', true],
    ['ivory', 'refrain', 'Refrain', 'common', 'The third slice in each fight adds a half-strength echo.'],
    ['ivory', 'chorister', 'Chorister', 'common', 'Slay a sentinel to refill 8% Time-Still.'],
    ['ivory', 'requiem', 'Requiem', 'rare', 'Clearing a sentinel stuns nearby ordinary foes for 0.5s.'],
    ['ivory', 'metronome', 'Metronome', 'mythic', 'Every third perfect shot restores a heart.'],
    ['ivory', 'silence', 'Vow of Silence', 'rare', 'Beams deal 50% less damage. Perfect slices gain 40%.', true],
    [
      'ivory',
      'fugue',
      'Wild Fugue',
      'mythic',
      'Miss the perfect window and lose 10% Time-Still. Perfect shots repeat at 60% strength.',
      true,
    ],
    ['obsidian', 'umbra', 'Umbra', 'common', 'Deal 18% extra damage while below half Time-Still.'],
    ['obsidian', 'equinox', 'Equinox', 'rare', 'Bank off two mirrors to erase nearby enemy shots.'],
    ['obsidian', 'gravity', 'Dark Matter', 'rare', 'Pulses repel nearby enemy fire but drain 20% Time-Still.', true],
    [
      'obsidian',
      'singularity',
      'Singularity',
      'mythic',
      'Start with one less maximum heart. Pulse draws foes inward and hits for 60 damage.',
      true,
    ],
    ['obsidian', 'midnight', 'Midnight Oath', 'mythic', 'Lose one maximum heart. Double bank shots deal 75% more damage.', true],
    ['obsidian', 'debt', 'Shadow Debt', 'rare', 'Pay five Lumina per slice if available. All slices deal 18% more damage.', true],
  ];
  return cards.map(([spectrum, id, name, rarity, shortDesc, cursed]) => ({
    spectrum,
    id,
    name,
    rarity,
    shortDesc,
    detail: shortDesc,
    cursed,
    icon: SPECTRUM_META[spectrum].icon,
    price: cursed ? 35 : rarity === 'mythic' ? 95 : rarity === 'rare' ? 68 : 45,
  }));
}

// The catalogue lists every pairing. The frame holds only two active roses.
export const ROSE_EVOLUTIONS: RoseEvolutionSpec[] = [
  {
    id: 'solar-kaleidoscope',
    name: 'SOLAR KALEIDOSCOPE',
    emblem: '❖',
    spectrums: ['amber', 'emerald'],
    icon: '❇️',
    desc: 'Each mirror bank fires four piercing rays.',
  },
  {
    id: 'chrono-mirage',
    name: 'CHRONO-MIRAGE',
    emblem: '⌛',
    spectrums: ['sapphire', 'ruby'],
    icon: '👤',
    desc: 'Each slice repeats at 95% strength after 0.35s.',
  },
  {
    id: 'zodiac-pentagram',
    name: 'ZODIAC PENTAGRAM',
    emblem: '✦',
    spectrums: ['emerald', 'amethyst'],
    icon: '🔮',
    desc: 'Pulse links every pair of mirrors less than 620 px apart.',
  },
  {
    id: 'cathedral-supernova',
    name: 'CATHEDRAL SUPERNOVA',
    emblem: '☀',
    spectrums: ['ruby', 'gilded'],
    icon: '🌟',
    desc: 'Critical slices and wall slams blast nearby foes and clear enemy shots.',
  },
  {
    id: 'astral-freeze',
    name: 'ASTRAL FREEZE-FRAME',
    emblem: '❄',
    spectrums: ['sapphire', 'amethyst'],
    icon: '🌠',
    desc: 'Releasing Time-Still turns nearby enemy shots into friendly homing crystals.',
  },
  {
    id: 'stained-aegis',
    name: 'STAINED-GLASS AEGIS',
    emblem: '🛡',
    spectrums: ['amber', 'gilded'],
    icon: '🛡️',
    desc: 'Every third mirror bank or wall slam restores one Ward and unleashes a shockwave.',
  },
  ...newRoses(),
];

function newRoses(): RoseEvolutionSpec[] {
  const pairs: [string, string, string, PrismSpectrum, PrismSpectrum, string][] = [
    ['orchestra', 'Guillotine Orchestra', '♬', 'amber', 'ivory', 'Every fourth slice repeats the last three paths at 38% power.'],
    ['hall', 'Infinite Hall', '∞', 'emerald', 'ivory', 'Bank shots leave miniature mirrors for four seconds.'],
    ['canon', 'Midnight Canon', '♪', 'sapphire', 'ivory', 'Pulse replays your last slice at 65% power.'],
    ['chorus', 'Crimson Chorus', '✺', 'ruby', 'ivory', 'Every third perfect release sends out a ring of six rays.'],
    [
      'guillotine',
      'Heaven’s Guillotine',
      '△',
      'amethyst',
      'ivory',
      'Pulse strikes the triangle between your new mirror and its two nearest neighbours.',
    ],
    ['choir', 'Gilded Choir', '☊', 'gilded', 'ivory', 'Each Archon kill grants one heart and 80 Lumina.'],
    ['elegy', 'Eclipse Waltz', '◐', 'obsidian', 'ivory', 'Each perfect shot without a mirror bank restores a Ward.'],
    [
      'black-hole',
      'Black Hole Cathedral',
      '◉',
      'amber',
      'obsidian',
      'During Time-Still mirrors attract ordinary foes and hostile shots.',
    ],
    [
      'plague',
      'The Glass Plague',
      '☣',
      'emerald',
      'obsidian',
      'Fallen sentinels scatter fractures, damaging neighbours and making survivors vulnerable.',
    ],
    [
      'horizon',
      'Event Horizon',
      '✧',
      'sapphire',
      'obsidian',
      'Pulse in Time-Still with half a reserve to spend it on a beam collapse.',
    ],
    [
      'abyss',
      'The Black Furnace',
      '☄',
      'ruby',
      'obsidian',
      'Your first hit in each fight clears all bullets and calls a ring of rays.',
    ],
    ['void', 'Veil of Stars', '✴', 'amethyst', 'obsidian', 'Pulse mirrors shatter approaching shots within 60 px.'],
    [
      'indulgence',
      'Golden Eclipse',
      '☽',
      'gilded',
      'obsidian',
      'Every second perfect mirror bank earns 12 Lumina and restores a Ward.',
    ],
    [
      'pendulum',
      'Brass Pendulum',
      '⌁',
      'amber',
      'sapphire',
      'Each mirror bank stuns nearby sentinels for 0.6s and restores 9% Time-Still.',
    ],
  ];
  return pairs.map(([id, name, emblem, a, b, desc]) => ({ id, name, emblem, spectrums: [a, b], icon: emblem, desc }));
}

export const GLASSWORKS_UPGRADES: GlassworksUpgradeSpec[] = [
  {
    id: 'vessel',
    name: 'Annealed Crystal Vessel',
    desc: '+1 Max HP at the start of every cathedral run.',
    maxRank: 4,
    baseCost: 50,
    stepCost: 45,
  },
  { id: 'edge', name: 'Diamond-Cut Facet', desc: '+10% base slice damage per rank.', maxRank: 4, baseCost: 55, stepCost: 50 },
  {
    id: 'chrono',
    name: 'Brass Escapement Gear',
    desc: '+15% time reserve and enemy Lumina per rank.',
    maxRank: 4,
    baseCost: 45,
    stepCost: 40,
  },
  {
    id: 'coffer',
    name: 'Glazier’s Starting Coffer',
    desc: 'Start with 35 extra Lumina per rank.',
    maxRank: 3,
    baseCost: 60,
    stepCost: 55,
  },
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
  const rareOrMythic = GLASS_SHARDS.filter((s) => s.rarity !== 'common' && !s.cursed && s.id !== lensById(lens).startShard);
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
