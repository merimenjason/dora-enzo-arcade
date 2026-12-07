/**
 * Game 128 · Andes Wings: Skyline Gliders — Pure Deterministic 3D Flight Engine
 * Full 3D open-sky Andean chinchilla gliding odyssey starring Dora & Enzo
 * (pilot + live AI wingman!). Shared analytic terrain heightfield guarantees
 * mathematically zero clipping between terrain, rings, thermals, arches, and camera.
 *
 * Features:
 * - Dive-to-swoop aerodynamic energy physics (altitude <-> airspeed), roll-coupled carving,
 *   Whisker Graze proximity rush combos (x1..x5), Updraft Thermals, Barrel Rolls, & Jet-Puff Boost
 * - 4 distinct 3D open-sky worlds: Sunlit Cloudspire, Sakura Wind-Canyon,
 *   Starlight Aurora Peak, and Emerald Mist Archipelago
 * - Expedition Run (12 Sky Rings -> Summit Landing) + Zen Free-Flight Mode
 * - Live AI Wingman (the non-piloted chinchilla flies in formation beside you, swap anytime with Q)
 * - Enzo's Sky-Loft Workshop upgrades & 4 Wing Styles (`andes-wings-v1`)
 */

export const DT = 1 / 60;
export const SAVE_KEY = 'andes-wings-v1';
export const STARTING_FEATHERS = 60;
export const MAX_UPGRADE_LEVEL = 5;
export const WORLD_HALF_EXTENT = 540;
export const WATER_LEVEL = 4.0;
export const RING_RADIUS = 13.5;
export const ROSEHIP_RADIUS = 5.5;
export const LANDING_PAD_RADIUS = 24.0;

export type WorldId =
  | 'sunlit-cloudspire'
  | 'sakura-canyon'
  | 'aurora-peak'
  | 'emerald-archipelago';

export type PilotId = 'dora' | 'enzo';

export type WingStyleId =
  | 'rose-silk'
  | 'cobalt-starlight'
  | 'golden-condor'
  | 'sakura-prism';

export type UpgradeStat = 'wings' | 'thermals' | 'boost';
export type PlayMode = 'expedition' | 'zen';
export type GamePhase = 'title' | 'flying' | 'paused' | 'landed';
export type Medal = 'gold' | 'silver' | 'bronze' | 'none';

export interface WorldPalette {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  sunColor: number;
  sunElevation: number;
  sunAzimuth: number;
  fogColor: number;
  fogDensity: number;
  waterColor: number;
  cloudColor: number;
  grassLow: number;
  grassMid: number;
  rockColor: number;
  snowColor: number;
  treeColor: number;
  treeAltColor: number;
  archColor: number;
  archAccent: number;
  ambientColor: number;
  ambientGround: number;
  ambientIntensity: number;
  dirColor: number;
  dirIntensity: number;
  hasAurora: boolean;
  hasStars: boolean;
  hasPetals: boolean;
  hasLanterns: boolean;
  hasWindmills: boolean;
}

export interface WorldDef {
  id: WorldId;
  name: string;
  subtitle: string;
  difficulty: 'Breezy' | 'Scenic' | 'Alpine' | 'Soaring';
  goldScore: number;
  silverScore: number;
  bronzeScore: number;
  baseFeathers: number;
  seed: number;
  terrainScale: number;
  valleyCarve: number;
  palette: WorldPalette;
}

export interface WingStyleDef {
  id: WingStyleId;
  name: string;
  tagline: string;
  cost: number;
  wingMain: number;
  wingTrim: number;
  scarfColor: number;
  trailColor: number;
  swatchCss: string;
}

export interface UpgradeDef {
  stat: UpgradeStat;
  name: string;
  shortDesc: string;
}

export const UPGRADE_COSTS: readonly number[] = [0, 40, 75, 120, 185];

export const UPGRADE_DEFS: readonly UpgradeDef[] = [
  {
    stat: 'wings',
    name: 'Andean Silk Wings',
    shortDesc: 'Gentler glide sink, stronger swoop lift & silkier roll carving',
  },
  {
    stat: 'thermals',
    name: 'Thermal Whiskers',
    shortDesc: 'Stronger updraft climb & wider Sky Ring / Rosehip pull',
  },
  {
    stat: 'boost',
    name: 'Jet-Puff Breeze',
    shortDesc: 'Stronger aerial boost surge & faster mid-air recharge',
  },
];

export const WING_STYLES: readonly WingStyleDef[] = [
  {
    id: 'rose-silk',
    name: 'Rose-Silk Classic',
    tagline: "Dora's hand-woven Andean rose & cream glider silk",
    cost: 0,
    wingMain: 0xf472b6,
    wingTrim: 0xfef3c7,
    scarfColor: 0xfb7185,
    trailColor: 0xfde047,
    swatchCss: 'linear-gradient(135deg, #f472b6 0%, #fef3c7 55%, #fde047 100%)',
  },
  {
    id: 'cobalt-starlight',
    name: 'Cobalt Starlight',
    tagline: "Enzo's midnight sky-captain weave with electric cyan trim",
    cost: 55,
    wingMain: 0x2563eb,
    wingTrim: 0x38bdf8,
    scarfColor: 0x22d3ee,
    trailColor: 0x7dd3fc,
    swatchCss: 'linear-gradient(135deg, #1d4ed8 0%, #38bdf8 55%, #e0f2fe 100%)',
  },
  {
    id: 'golden-condor',
    name: 'Golden Condor',
    tagline: 'Sun-forged summit festival gold & royal obsidian trim',
    cost: 85,
    wingMain: 0xf59e0b,
    wingTrim: 0xfef08a,
    scarfColor: 0xf97316,
    trailColor: 0xfef08a,
    swatchCss: 'linear-gradient(135deg, #f59e0b 0%, #fef08a 55%, #ea580c 100%)',
  },
  {
    id: 'sakura-prism',
    name: 'Sakura Prism',
    tagline: 'Iridescent blossom pearl with aurora teal-magenta trails',
    cost: 115,
    wingMain: 0xf8fafc,
    wingTrim: 0xf43f5e,
    scarfColor: 0xec4899,
    trailColor: 0x5eead4,
    swatchCss: 'linear-gradient(135deg, #f8fafc 0%, #f43f5e 52%, #2dd4bf 100%)',
  },
];

export const WORLDS: readonly WorldDef[] = [
  {
    id: 'sunlit-cloudspire',
    name: 'Sunlit Cloudspire',
    subtitle: 'Golden-hour Andean valley, stone arches & sparkling thermals',
    difficulty: 'Breezy',
    goldScore: 4200,
    silverScore: 2800,
    bronzeScore: 1600,
    baseFeathers: 35,
    seed: 12801,
    terrainScale: 1.0,
    valleyCarve: 1.0,
    palette: {
      skyTop: 0x1e40af,
      skyMid: 0x38bdf8,
      skyHorizon: 0xfdba74,
      sunColor: 0xfef08a,
      sunElevation: 0.24,
      sunAzimuth: 0.35,
      fogColor: 0xfecba1,
      fogDensity: 0.00135,
      waterColor: 0x0ea5e9,
      cloudColor: 0xfff7ed,
      grassLow: 0x22c55e,
      grassMid: 0x15803d,
      rockColor: 0x7c6f64,
      snowColor: 0xfff8eb,
      treeColor: 0x166534,
      treeAltColor: 0x15803d,
      archColor: 0xa89f91,
      archAccent: 0xfacc15,
      ambientColor: 0xffedd5,
      ambientGround: 0x3f6212,
      ambientIntensity: 0.95,
      dirColor: 0xfff4d2,
      dirIntensity: 1.55,
      hasAurora: false,
      hasStars: false,
      hasPetals: false,
      hasLanterns: false,
      hasWindmills: false,
    },
  },
  {
    id: 'sakura-canyon',
    name: 'Sakura Wind-Canyon',
    subtitle: 'Rose-gold dusk canyon, crimson torii sky-gates & lanterns',
    difficulty: 'Scenic',
    goldScore: 4600,
    silverScore: 3100,
    bronzeScore: 1800,
    baseFeathers: 45,
    seed: 12802,
    terrainScale: 1.12,
    valleyCarve: 1.15,
    palette: {
      skyTop: 0x2e1065,
      skyMid: 0xbe185d,
      skyHorizon: 0xfb923c,
      sunColor: 0xfde68a,
      sunElevation: 0.16,
      sunAzimuth: -0.25,
      fogColor: 0x9d4edd,
      fogDensity: 0.00145,
      waterColor: 0x6366f1,
      cloudColor: 0xfce7f3,
      grassLow: 0x4d7c0f,
      grassMid: 0x9d174d,
      rockColor: 0x6b4c5e,
      snowColor: 0xfdf2f8,
      treeColor: 0xf472b6,
      treeAltColor: 0xf9a8d4,
      archColor: 0xdc2626,
      archAccent: 0xfde047,
      ambientColor: 0xfbcfe8,
      ambientGround: 0x4c1d95,
      ambientIntensity: 0.92,
      dirColor: 0xffd6a5,
      dirIntensity: 1.45,
      hasAurora: false,
      hasStars: true,
      hasPetals: true,
      hasLanterns: true,
      hasWindmills: false,
    },
  },
  {
    id: 'aurora-peak',
    name: 'Starlight Aurora Peak',
    subtitle:
      'Midnight snow-peaks under dancing emerald & violet northern lights',
    difficulty: 'Alpine',
    goldScore: 5000,
    silverScore: 3400,
    bronzeScore: 2000,
    baseFeathers: 55,
    seed: 12803,
    terrainScale: 1.18,
    valleyCarve: 0.95,
    palette: {
      skyTop: 0x040718,
      skyMid: 0x0f172a,
      skyHorizon: 0x134e4a,
      sunColor: 0xe0f2fe,
      sunElevation: 0.36,
      sunAzimuth: 0.45,
      fogColor: 0x0f293a,
      fogDensity: 0.0014,
      waterColor: 0x0369a1,
      cloudColor: 0xcffafe,
      grassLow: 0x1e3a5f,
      grassMid: 0x334155,
      rockColor: 0x475569,
      snowColor: 0xe0f2fe,
      treeColor: 0x0f766e,
      treeAltColor: 0x115e59,
      archColor: 0x38bdf8,
      archAccent: 0x5eead4,
      ambientColor: 0x99f6e4,
      ambientGround: 0x1e1b4b,
      ambientIntensity: 0.85,
      dirColor: 0xbae6fd,
      dirIntensity: 1.3,
      hasAurora: true,
      hasStars: true,
      hasPetals: false,
      hasLanterns: true,
      hasWindmills: false,
    },
  },
  {
    id: 'emerald-archipelago',
    name: 'Emerald Mist Archipelago',
    subtitle: 'Turquoise cloud-sea spires & turning brass Andean windmills',
    difficulty: 'Soaring',
    goldScore: 5400,
    silverScore: 3700,
    bronzeScore: 2200,
    baseFeathers: 65,
    seed: 12804,
    terrainScale: 1.05,
    valleyCarve: 1.3,
    palette: {
      skyTop: 0x0284c7,
      skyMid: 0x2dd4bf,
      skyHorizon: 0xfef3c7,
      sunColor: 0xfffbeb,
      sunElevation: 0.32,
      sunAzimuth: -0.4,
      fogColor: 0x99f6e4,
      fogDensity: 0.00125,
      waterColor: 0x06b6d4,
      cloudColor: 0xf0fdfa,
      grassLow: 0x10b981,
      grassMid: 0x059669,
      rockColor: 0x64748b,
      snowColor: 0xf0fdf4,
      treeColor: 0x047857,
      treeAltColor: 0x10b981,
      archColor: 0xd97706,
      archAccent: 0xfef08a,
      ambientColor: 0xccfbf1,
      ambientGround: 0x0f766e,
      ambientIntensity: 1.0,
      dirColor: 0xfffbeb,
      dirIntensity: 1.55,
      hasAurora: false,
      hasStars: false,
      hasPetals: false,
      hasLanterns: false,
      hasWindmills: true,
    },
  },
];

export function getWorldDef(id: WorldId): WorldDef {
  return WORLDS.find((w) => w.id === id) ?? WORLDS[0];
}

export function getWingStyleDef(id: WingStyleId): WingStyleDef {
  return WING_STYLES.find((s) => s.id === id) ?? WING_STYLES[0];
}

/**
 * Pure analytic continuous 3D heightfield shared 1-to-1 between physics and Three.js terrain mesh!
 * Carves a dramatic central alpine valley flanked by soaring mountain ridges,
 * with a scenic Cloudspire Launch Ridge at z ~ -340 and Summit Sanctuary plateau at z ~ +340.
 */
export function getTerrainHeight(
  worldId: WorldId,
  x: number,
  z: number,
): number {
  const def = getWorldDef(worldId);
  const s = def.seed * 0.0017;
  const scale = def.terrainScale;
  const carve = def.valleyCarve;

  // Smooth multi-octave trigonometric ridge heightfield (100% deterministic & fast!)
  const n1 =
    Math.sin(x * 0.0085 + s) * Math.cos(z * 0.0075 - s * 0.7) * 38.0 +
    Math.sin((x + z) * 0.0052 + s * 1.4) * 28.0;
  const n2 =
    Math.cos(x * 0.019 - s * 1.3) * Math.sin(z * 0.018 + s * 0.9) * 14.0 +
    Math.sin(x * 0.033 + z * 0.027) * 5.2;

  // Meandering canyon centerline x = centerX(z)
  const canyonCenter =
    Math.sin(z * 0.0072 + s * 2.0) * 95.0 + Math.cos(z * 0.0038 - s) * 42.0;
  const distFromCanyon = Math.abs(x - canyonCenter);

  // Canyon floor stays low and dramatic while flanking peaks soar up to 140m+
  const valleyWalls =
    Math.pow(Math.min(1, distFromCanyon / 260), 1.65) * 95.0 * carve;

  // Outer perimeter mountain ring frames the horizon naturally
  const edgeDist = Math.max(0, Math.hypot(x, z) - 380);
  const rimPeaks = Math.min(140, (edgeDist / 160) * 92.0);

  let h = (26.0 + n1 * 0.65 + n2) * scale + valleyWalls + rimPeaks;

  // Sculpt elevated launch cliff near (0, -340) so takeoff looks breathtaking!
  const dLaunch = Math.hypot(x - 0, z - -340);
  if (dLaunch < 110) {
    const t = Math.max(0, 1 - dLaunch / 110);
    const smooth = t * t * (3 - 2 * t);
    h = h * (1 - smooth) + 74.0 * smooth;
  }

  // Sculpt crisp flat Summit Sanctuary plateau at (sanctuaryX, +330) for clean landings!
  const sx = getSanctuaryXZ(worldId).x;
  const sz = getSanctuaryXZ(worldId).z;
  const dPad = Math.hypot(x - sx, z - sz);
  if (dPad < 92) {
    const t = Math.max(0, 1 - dPad / 92);
    const smooth = t * t * (3 - 2 * t);
    const plateauH = 44.0;
    h = h * (1 - smooth) + plateauH * smooth;
  }

  return Math.max(WATER_LEVEL - 4.0, h);
}

export function getSanctuaryXZ(worldId: WorldId): { x: number; z: number } {
  switch (worldId) {
    case 'sakura-canyon':
      return { x: 42, z: 335 };
    case 'aurora-peak':
      return { x: -48, z: 335 };
    case 'emerald-archipelago':
      return { x: 26, z: 340 };
    case 'sunlit-cloudspire':
    default:
      return { x: 0, z: 330 };
  }
}

export interface SkyRing {
  id: number;
  index: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
  passed: boolean;
}

export interface GoldenRosehip {
  id: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface ThermalColumn {
  id: number;
  x: number;
  baseY: number;
  z: number;
  radius: number;
  height: number;
  strength: number;
}

export interface SkyArch {
  id: number;
  x: number;
  baseY: number;
  z: number;
  yaw: number;
  span: number;
  height: number;
}

export interface CompiledWorld {
  def: WorldDef;
  launchPos: { x: number; y: number; z: number };
  sanctuaryPos: { x: number; y: number; z: number };
  rings: SkyRing[];
  rosehips: GoldenRosehip[];
  thermals: ThermalColumn[];
  arches: SkyArch[];
}

const compiledWorldCache = new Map<WorldId, CompiledWorld>();

/**
 * Deterministically compiles all 12 Sky Rings, Golden Rosehip trails,
 * Updraft Thermals, and Stone Sky-Arches with mathematically guaranteed terrain clearance!
 */
export function getCompiledWorld(worldId: WorldId): CompiledWorld {
  const cached = compiledWorldCache.get(worldId);
  if (cached) return cached;

  const def = getWorldDef(worldId);
  const s = def.seed * 0.0017;
  const launchGround = getTerrainHeight(worldId, 0, -340);
  const launchPos = { x: 0, y: launchGround + 22, z: -326 };

  const sancXZ = getSanctuaryXZ(worldId);
  const sancGround = getTerrainHeight(worldId, sancXZ.x, sancXZ.z);
  const sanctuaryPos = { x: sancXZ.x, y: sancGround, z: sancXZ.z };

  // Build 12 scenic Sky Rings winding cleanly from Launch (-270) to Sanctuary (+275)
  const ringCount = 12;
  const ringPts: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < ringCount; i++) {
    const frac = i / (ringCount - 1);
    const z = -265 + frac * 535;
    const canyonX =
      Math.sin(z * 0.0072 + s * 2.0) * 95.0 + Math.cos(z * 0.0038 - s) * 42.0;
    const weave =
      Math.sin(frac * Math.PI * 3.0 + def.seed) *
      34.0 *
      (1 - Math.abs(frac - 0.5) * 0.6);
    const x = canyonX * 0.72 + weave + sancXZ.x * frac * 0.35;
    const groundY = getTerrainHeight(worldId, x, z);
    // Swoop altitude profile: launch high, dive into canyon, climb thermals, glide to summit!
    const desiredAlt =
      26 + Math.sin(frac * Math.PI * 2.5 + 0.4) * 16 + (1 - frac) * 18;
    const y = Math.max(
      groundY + 20,
      desiredAlt + Math.max(WATER_LEVEL + 14, groundY * 0.75),
    );
    ringPts.push({ x, y, z });
  }

  const rings: SkyRing[] = ringPts.map((pt, i) => {
    const next = i < ringPts.length - 1 ? ringPts[i + 1] : sanctuaryPos;
    const prev = i > 0 ? ringPts[i - 1] : launchPos;
    const yaw = Math.atan2(next.x - prev.x, next.z - prev.z);
    return {
      id: i + 1,
      index: i,
      x: pt.x,
      y: pt.y,
      z: pt.z,
      yaw,
      radius: RING_RADIUS,
      passed: false,
    };
  });

  // Golden Rosehip / Acorn ribbons curving gracefully between consecutive Sky Rings
  const rosehips: GoldenRosehip[] = [];
  let rid = 1;
  const waypoints = [
    launchPos,
    ...ringPts,
    { x: sanctuaryPos.x, y: sanctuaryPos.y + 18, z: sanctuaryPos.z },
  ];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const count = 3;
    for (let k = 1; k <= count; k++) {
      const t = k / (count + 1);
      const rx = a.x + (b.x - a.x) * t;
      const rz = a.z + (b.z - a.z) * t;
      const ground = getTerrainHeight(worldId, rx, rz);
      const arc = Math.sin(t * Math.PI) * 4.5;
      const ry = Math.max(ground + 14, a.y + (b.y - a.y) * t + arc);
      rosehips.push({
        id: rid++,
        x: rx,
        y: ry,
        z: rz,
        collected: false,
      });
    }
  }

  // 8 Towering Updraft Thermals placed in scenic valley pockets & near mid-route climbs
  const thermals: ThermalColumn[] = [];
  const thermalSpecs: Array<[number, number, number]> = [
    [rings[1].x + 28, rings[1].z + 18, 22],
    [rings[3].x - 24, rings[3].z + 12, 24],
    [rings[5].x + 22, rings[5].z - 10, 25],
    [rings[7].x - 26, rings[7].z + 15, 24],
    [rings[9].x + 24, rings[9].z - 8, 25],
    [rings[11].x - 28, rings[11].z + 24, 22],
    [-165, -60, 28],
    [165, 95, 28],
  ];
  for (let i = 0; i < thermalSpecs.length; i++) {
    const [tx, tz, rad] = thermalSpecs[i];
    const baseY = Math.max(WATER_LEVEL, getTerrainHeight(worldId, tx, tz) - 2);
    thermals.push({
      id: i + 1,
      x: tx,
      baseY,
      z: tz,
      radius: rad,
      height: 150,
      strength: 26,
    });
  }

  // 4 Monumental Grounded Sky-Arches framing Rings 2, 5, 8, and 10!
  const archIndices = [2, 5, 8, 10];
  const arches: SkyArch[] = archIndices.map((ringIdx, idx) => {
    const r = rings[ringIdx];
    const groundY = getTerrainHeight(worldId, r.x, r.z);
    const clearanceAboveGround = Math.max(24, r.y - groundY + 14);
    return {
      id: idx + 1,
      x: r.x,
      baseY: groundY - 3,
      z: r.z,
      yaw: r.yaw,
      span: 42,
      height: clearanceAboveGround,
    };
  });

  const compiled: CompiledWorld = {
    def,
    launchPos,
    sanctuaryPos,
    rings,
    rosehips,
    thermals,
    arches,
  };
  compiledWorldCache.set(worldId, compiled);
  return compiled;
}

export interface WorkshopUpgrades {
  wings: number;
  thermals: number;
  boost: number;
}

export interface AndesWingsSave {
  version: 1;
  feathers: number;
  upgrades: WorkshopUpgrades;
  wingStyle: WingStyleId;
  unlockedStyles: WingStyleId[];
  bestScores: Partial<Record<WorldId, number>>;
  medals: Partial<Record<WorldId, Medal>>;
  invertPitch: boolean;
  totalRingsPassed: number;
  totalGrazes: number;
}

export function createDefaultSave(): AndesWingsSave {
  return {
    version: 1,
    feathers: STARTING_FEATHERS,
    upgrades: { wings: 1, thermals: 1, boost: 1 },
    wingStyle: 'rose-silk',
    unlockedStyles: ['rose-silk'],
    bestScores: {},
    medals: {},
    invertPitch: false,
    totalRingsPassed: 0,
    totalGrazes: 0,
  };
}

const VALID_WORLD_IDS = new Set<string>(WORLDS.map((w) => w.id));
const VALID_STYLE_IDS = new Set<string>(WING_STYLES.map((s) => s.id));
const VALID_MEDALS = new Set<string>(['gold', 'silver', 'bronze', 'none']);

function clampInt(v: unknown, min: number, max: number, fb: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fb;
  return Math.max(min, Math.min(max, Math.floor(v)));
}

export function parseSave(raw: string | null | undefined): AndesWingsSave {
  const def = createDefaultSave();
  if (!raw) return def;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return def;
    const obj = parsed as Record<string, unknown>;
    const feathers = clampInt(obj.feathers, 0, 999_999, STARTING_FEATHERS);
    const rawUp =
      obj.upgrades && typeof obj.upgrades === 'object'
        ? (obj.upgrades as Record<string, unknown>)
        : {};
    const upgrades: WorkshopUpgrades = {
      wings: clampInt(rawUp.wings, 1, MAX_UPGRADE_LEVEL, 1),
      thermals: clampInt(rawUp.thermals, 1, MAX_UPGRADE_LEVEL, 1),
      boost: clampInt(rawUp.boost, 1, MAX_UPGRADE_LEVEL, 1),
    };

    const unlocked = new Set<WingStyleId>(['rose-silk']);
    if (Array.isArray(obj.unlockedStyles)) {
      for (const item of obj.unlockedStyles) {
        if (typeof item === 'string' && VALID_STYLE_IDS.has(item)) {
          unlocked.add(item as WingStyleId);
        }
      }
    }
    const wingStyle: WingStyleId =
      typeof obj.wingStyle === 'string' &&
      VALID_STYLE_IDS.has(obj.wingStyle) &&
      unlocked.has(obj.wingStyle as WingStyleId)
        ? (obj.wingStyle as WingStyleId)
        : 'rose-silk';

    const bestScores: Partial<Record<WorldId, number>> = {};
    if (obj.bestScores && typeof obj.bestScores === 'object') {
      for (const [k, v] of Object.entries(
        obj.bestScores as Record<string, unknown>,
      )) {
        if (
          VALID_WORLD_IDS.has(k) &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v >= 0
        ) {
          bestScores[k as WorldId] = Math.floor(v);
        }
      }
    }

    const medals: Partial<Record<WorldId, Medal>> = {};
    if (obj.medals && typeof obj.medals === 'object') {
      for (const [k, v] of Object.entries(
        obj.medals as Record<string, unknown>,
      )) {
        if (
          VALID_WORLD_IDS.has(k) &&
          typeof v === 'string' &&
          VALID_MEDALS.has(v)
        ) {
          medals[k as WorldId] = v as Medal;
        }
      }
    }

    return {
      version: 1,
      feathers,
      upgrades,
      wingStyle,
      unlockedStyles: Array.from(unlocked),
      bestScores,
      medals,
      invertPitch: obj.invertPitch === true,
      totalRingsPassed: clampInt(obj.totalRingsPassed, 0, 999_999, 0),
      totalGrazes: clampInt(obj.totalGrazes, 0, 999_999, 0),
    };
  } catch {
    return def;
  }
}

export function serializeSave(save: AndesWingsSave): string {
  return JSON.stringify(save);
}

export function getUpgradeCost(level: number): number | null {
  if (level >= MAX_UPGRADE_LEVEL) return null;
  return UPGRADE_COSTS[level] ?? null;
}

export function buyUpgrade(
  save: AndesWingsSave,
  stat: UpgradeStat,
): { ok: boolean; save: AndesWingsSave; reason?: string } {
  const cur = save.upgrades[stat];
  const cost = getUpgradeCost(cur);
  if (cost === null) return { ok: false, save, reason: 'Max level reached' };
  if (save.feathers < cost) {
    return { ok: false, save, reason: 'Not enough Sky Feathers' };
  }
  return {
    ok: true,
    save: {
      ...save,
      feathers: save.feathers - cost,
      upgrades: { ...save.upgrades, [stat]: cur + 1 },
    },
  };
}

export function buyOrEquipWingStyle(
  save: AndesWingsSave,
  styleId: WingStyleId,
): { ok: boolean; purchased: boolean; save: AndesWingsSave; reason?: string } {
  const def = getWingStyleDef(styleId);
  if (save.unlockedStyles.includes(def.id)) {
    return { ok: true, purchased: false, save: { ...save, wingStyle: def.id } };
  }
  if (save.feathers < def.cost) {
    return {
      ok: false,
      purchased: false,
      save,
      reason: 'Not enough Sky Feathers',
    };
  }
  return {
    ok: true,
    purchased: true,
    save: {
      ...save,
      feathers: save.feathers - def.cost,
      wingStyle: def.id,
      unlockedStyles: [...save.unlockedStyles, def.id],
    },
  };
}

export interface FlightSpecs {
  cruiseSpeed: number;
  maxDiveSpeed: number;
  minGlideSpeed: number;
  sinkRate: number;
  pitchRate: number;
  turnRate: number;
  thermalMult: number;
  pickupMagnet: number;
  boostForce: number;
  boostLift: number;
  boostDrain: number;
  boostRegen: number;
}

export function computeFlightSpecs(
  upgrades: WorkshopUpgrades,
  pilot: PilotId,
): FlightSpecs {
  const w = Math.max(0, Math.min(4, upgrades.wings - 1));
  const t = Math.max(0, Math.min(4, upgrades.thermals - 1));
  const b = Math.max(0, Math.min(4, upgrades.boost - 1));

  // Dora excels at silky glide lift & ring magnet; Enzo excels at dive pace & Jet-Puff surge!
  const isDora = pilot === 'dora';
  return {
    cruiseSpeed: (isDora ? 35 : 37.5) + w * 1.4,
    maxDiveSpeed: (isDora ? 66 : 71) + b * 2.2,
    minGlideSpeed: 20,
    sinkRate: (isDora ? 2.85 : 3.25) - w * 0.24,
    pitchRate: 2.15 + w * 0.1,
    turnRate: 1.65 + w * 0.08,
    thermalMult: 1.0 + t * 0.16,
    pickupMagnet: (isDora ? 2.8 : 1.8) + t * 1.15,
    boostForce: (isDora ? 28 : 33) + b * 2.6,
    boostLift: (isDora ? 11.5 : 10.5) + b * 1.2,
    boostDrain: 38 - b * 2.4,
    boostRegen: 8.5 + b * 1.5,
  };
}

export interface FlightInput {
  pitchUp: boolean;
  pitchDown: boolean;
  turnLeft: boolean;
  turnRight: boolean;
  boost: boolean;
  barrelRoll: boolean;
  swapPilot: boolean;
}

export const EMPTY_INPUT: FlightInput = {
  pitchUp: false,
  pitchDown: false,
  turnLeft: false,
  turnRight: false,
  boost: false,
  barrelRoll: false,
  swapPilot: false,
};

export type FlightEvent =
  | { k: 'ring'; index: number; combo: number; points: number }
  | { k: 'rosehip'; total: number }
  | { k: 'graze'; multiplier: number }
  | { k: 'thermal-enter' }
  | { k: 'boost-start' }
  | { k: 'barrel-roll'; points: number }
  | { k: 'pilot-swap'; pilot: PilotId }
  | { k: 'dust-poof' }
  | {
      k: 'landed';
      score: number;
      medal: Medal;
      feathersEarned: number;
      isNewBest: boolean;
    };

export interface WingmanPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  wingFold: number;
  cheerTimer: number;
}

export interface RunSummary {
  worldId: WorldId;
  score: number;
  ringsPassed: number;
  totalRings: number;
  rosehipsCollected: number;
  totalRosehips: number;
  maxGrazeMult: number;
  barrelRolls: number;
  flightTime: number;
  landingBonus: number;
  medal: Medal;
  feathersEarned: number;
  isNewBest: boolean;
}

export interface AndesWingsState {
  phase: GamePhase;
  mode: PlayMode;
  worldId: WorldId;
  pilot: PilotId;
  wingStyle: WingStyleId;
  upgrades: WorkshopUpgrades;
  specs: FlightSpecs;
  invertPitch: boolean;

  time: number;
  /** 3D position in world meters */
  x: number;
  y: number;
  z: number;
  /** Forward heading yaw (0 = +Z), pitch (>0 = climbing up, <0 = diving), bank roll */
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  /** Velocity components for particles & wingman */
  vx: number;
  vy: number;
  vz: number;
  /** Wing fold animation [0=spread wide .. 1=tucked dive] */
  wingFold: number;
  /** Flap animation timer on boost */
  flapTimer: number;
  /** 360-degree barrel roll progress (0 = none, 0..1 active) */
  barrelRollProgress: number;
  barrelRollDir: -1 | 1;
  barrelRollCd: number;
  barrelRolls: number;

  /** Live AI Wingman (the other chinchilla!) */
  wingman: WingmanPose;

  /** Boost energy [0..100] */
  boostCharge: number;
  boostActive: boolean;

  /** Thermal & Whisker Graze proximity state */
  inThermal: boolean;
  wasInThermal: boolean;
  groundClearance: number;
  grazing: boolean;
  grazeTimer: number;
  grazeMult: number;
  maxGrazeMult: number;
  grazeChainWindow: number;
  grazePointsAccum: number;

  /** Safe checkpoint for gentle dust-bath recovery on bump */
  safePos: { x: number; y: number; z: number; yaw: number };
  poofTimer: number;
  cameraShake: number;

  /** Expedition objects (deep-cloned per run) */
  rings: SkyRing[];
  rosehips: GoldenRosehip[];
  nextRingIndex: number;
  ringsPassed: number;
  ringCombo: number;
  rosehipsCollected: number;

  /** Score & telemetry */
  score: number;
  speedKmh: number;
  altitudeM: number;
  bannerText: string | null;
  bannerTimer: number;

  /** Direction & distance to next objective (next Ring or Summit Sanctuary) */
  targetX: number;
  targetY: number;
  targetZ: number;
  targetLabel: string;
  targetDistance: number;
  targetBearingDelta: number;

  summary: RunSummary | null;
  events: FlightEvent[];
}

export function evaluateMedal(world: WorldDef, score: number): Medal {
  if (score >= world.goldScore) return 'gold';
  if (score >= world.silverScore) return 'silver';
  if (score >= world.bronzeScore) return 'bronze';
  return 'none';
}

export function computeFeathersEarned(
  world: WorldDef,
  medal: Medal,
  ringsPassed: number,
  rosehipsCollected: number,
): number {
  const medalBonus =
    medal === 'gold'
      ? 45
      : medal === 'silver'
        ? 25
        : medal === 'bronze'
          ? 12
          : 0;
  return (
    world.baseFeathers +
    medalBonus +
    ringsPassed * 2 +
    Math.floor(rosehipsCollected * 0.6)
  );
}

function updateObjective(state: AndesWingsState, world: CompiledWorld): void {
  let tx = world.sanctuaryPos.x;
  let ty = world.sanctuaryPos.y + 8;
  let tz = world.sanctuaryPos.z;
  let label = 'SUMMIT SANCTUARY';

  const nextRing = state.rings.find((r) => !r.passed);
  if (nextRing) {
    tx = nextRing.x;
    ty = nextRing.y;
    tz = nextRing.z;
    label = `SKY RING ${nextRing.index + 1}/${state.rings.length}`;
    state.nextRingIndex = nextRing.index;
  } else {
    state.nextRingIndex = state.rings.length;
  }

  state.targetX = tx;
  state.targetY = ty;
  state.targetZ = tz;
  state.targetLabel = label;

  const dx = tx - state.x;
  const dy = ty - state.y;
  const dz = tz - state.z;
  state.targetDistance = Math.hypot(dx, dy, dz);

  const desiredYaw = Math.atan2(dx, dz);
  let delta = desiredYaw - state.yaw;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  state.targetBearingDelta = delta;
}

export function createGameState(
  worldId: WorldId,
  save: AndesWingsSave,
  mode: PlayMode = 'expedition',
  startImmediate = false,
): AndesWingsState {
  const world = getCompiledWorld(worldId);
  const pilot: PilotId = 'dora';
  const specs = computeFlightSpecs(save.upgrades, pilot);
  const rings = world.rings.map((r) => ({ ...r, passed: false }));
  const rosehips = world.rosehips.map((rh) => ({ ...rh, collected: false }));

  const first = rings[0];
  const initYaw = Math.atan2(
    first.x - world.launchPos.x,
    first.z - world.launchPos.z,
  );
  const initSpeed = specs.cruiseSpeed;

  const state: AndesWingsState = {
    phase: startImmediate ? 'flying' : 'title',
    mode,
    worldId,
    pilot,
    wingStyle: save.wingStyle,
    upgrades: { ...save.upgrades },
    specs,
    invertPitch: save.invertPitch,
    time: 0,
    x: world.launchPos.x,
    y: world.launchPos.y,
    z: world.launchPos.z,
    yaw: initYaw,
    pitch: -0.04,
    roll: 0,
    speed: initSpeed,
    vx: Math.sin(initYaw) * initSpeed,
    vy: 0,
    vz: Math.cos(initYaw) * initSpeed,
    wingFold: 0.15,
    flapTimer: 0,
    barrelRollProgress: 0,
    barrelRollDir: 1,
    barrelRollCd: 0,
    barrelRolls: 0,
    wingman: {
      x: world.launchPos.x + 8.5,
      y: world.launchPos.y + 1.8,
      z: world.launchPos.z - 6.5,
      yaw: initYaw,
      pitch: -0.04,
      roll: 0,
      wingFold: 0.15,
      cheerTimer: 0,
    },
    boostCharge: 80,
    boostActive: false,
    inThermal: false,
    wasInThermal: false,
    groundClearance: 22,
    grazing: false,
    grazeTimer: 0,
    grazeMult: 1,
    maxGrazeMult: 1,
    grazeChainWindow: 0,
    grazePointsAccum: 0,
    safePos: {
      x: world.launchPos.x,
      y: world.launchPos.y,
      z: world.launchPos.z,
      yaw: initYaw,
    },
    poofTimer: 0,
    cameraShake: 0,
    rings,
    rosehips,
    nextRingIndex: 0,
    ringsPassed: 0,
    ringCombo: 0,
    rosehipsCollected: 0,
    score: 0,
    speedKmh: Math.round(initSpeed * 3.6),
    altitudeM: Math.round(world.launchPos.y),
    bannerText: startImmediate ? 'SPREAD YOUR WINGS!' : null,
    bannerTimer: startImmediate ? 1.4 : 0,
    targetX: first.x,
    targetY: first.y,
    targetZ: first.z,
    targetLabel: 'SKY RING 1/12',
    targetDistance: 0,
    targetBearingDelta: 0,
    summary: null,
    events: [],
  };

  updateObjective(state, world);
  return state;
}

export function startFlight(
  state: AndesWingsState,
  mode: PlayMode = state.mode,
): void {
  const world = getCompiledWorld(state.worldId);
  state.phase = 'flying';
  state.mode = mode;
  state.specs = computeFlightSpecs(state.upgrades, state.pilot);
  state.time = 0;

  state.rings = world.rings.map((r) => ({ ...r, passed: false }));
  state.rosehips = world.rosehips.map((rh) => ({ ...rh, collected: false }));

  const first = state.rings[0];
  const initYaw = Math.atan2(
    first.x - world.launchPos.x,
    first.z - world.launchPos.z,
  );
  state.x = world.launchPos.x;
  state.y = world.launchPos.y;
  state.z = world.launchPos.z;
  state.yaw = initYaw;
  state.pitch = -0.04;
  state.roll = 0;
  state.speed = state.specs.cruiseSpeed;
  state.vx = Math.sin(initYaw) * state.speed;
  state.vy = 0;
  state.vz = Math.cos(initYaw) * state.speed;
  state.wingFold = 0.15;
  state.flapTimer = 0.35;
  state.barrelRollProgress = 0;
  state.barrelRollCd = 0;
  state.barrelRolls = 0;
  state.wingman = {
    x: world.launchPos.x + 8.5,
    y: world.launchPos.y + 1.8,
    z: world.launchPos.z - 6.5,
    yaw: initYaw,
    pitch: -0.04,
    roll: 0,
    wingFold: 0.15,
    cheerTimer: 0.8,
  };
  state.boostCharge = 80;
  state.boostActive = false;
  state.inThermal = false;
  state.wasInThermal = false;
  state.groundClearance = 22;
  state.grazing = false;
  state.grazeTimer = 0;
  state.grazeMult = 1;
  state.maxGrazeMult = 1;
  state.grazeChainWindow = 0;
  state.grazePointsAccum = 0;
  state.safePos = {
    x: world.launchPos.x,
    y: world.launchPos.y,
    z: world.launchPos.z,
    yaw: initYaw,
  };
  state.poofTimer = 0;
  state.cameraShake = 0;
  state.nextRingIndex = 0;
  state.ringsPassed = 0;
  state.ringCombo = 0;
  state.rosehipsCollected = 0;
  state.score = 0;
  state.speedKmh = Math.round(state.speed * 3.6);
  state.altitudeM = Math.round(state.y);
  state.bannerText =
    mode === 'zen' ? 'ZEN FREE-FLIGHT · SOAR FREE!' : 'SPREAD YOUR WINGS!';
  state.bannerTimer = 1.6;
  state.summary = null;
  state.events = [];

  updateObjective(state, world);
}

export function swapPilot(state: AndesWingsState): void {
  state.pilot = state.pilot === 'dora' ? 'enzo' : 'dora';
  state.specs = computeFlightSpecs(state.upgrades, state.pilot);
  state.wingman.cheerTimer = 1.1;
  state.flapTimer = 0.35;
  state.bannerText =
    state.pilot === 'dora'
      ? 'DORA TAKES LEAD · SILK GLIDE!'
      : 'ENZO TAKES LEAD · TURBO DIVE!';
  state.bannerTimer = 1.3;
  state.events.push({ k: 'pilot-swap', pilot: state.pilot });
}

export function stepFlight(
  state: AndesWingsState,
  input: FlightInput,
  dt = DT,
  prevBestScore?: number,
): void {
  state.events = [];
  const world = getCompiledWorld(state.worldId);

  if (state.bannerTimer > 0) {
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.bannerTimer === 0) state.bannerText = null;
  }

  if (state.phase === 'title' || state.phase === 'paused') {
    state.time += dt;
    return;
  }

  if (state.phase === 'landed') {
    state.time += dt;
    state.speed = Math.max(0, state.speed * (1 - dt * 2.5));
    state.roll *= Math.max(0, 1 - dt * 4);
    state.pitch *= Math.max(0, 1 - dt * 4);
    state.wingman.cheerTimer = 1.0;
    state.cameraShake = Math.max(0, state.cameraShake - dt * 3);
    return;
  }

  // --- FLYING PHASE ---
  state.time += dt;
  const specs = state.specs;

  if (input.swapPilot) {
    swapPilot(state);
  }

  // Barrel roll trigger
  if (state.barrelRollCd > 0) {
    state.barrelRollCd = Math.max(0, state.barrelRollCd - dt);
  }
  if (
    input.barrelRoll &&
    state.barrelRollProgress <= 0 &&
    state.barrelRollCd <= 0
  ) {
    state.barrelRollProgress = 0.001;
    state.barrelRollDir = input.turnLeft ? -1 : 1;
    state.barrelRollCd = 1.1;
    state.barrelRolls += 1;
    const pts = 150 * state.grazeMult;
    state.score += pts;
    state.boostCharge = Math.min(100, state.boostCharge + 10);
    state.bannerText = `BARREL ROLL! +${pts}`;
    state.bannerTimer = 0.9;
    state.events.push({ k: 'barrel-roll', points: pts });
  }
  if (state.barrelRollProgress > 0) {
    state.barrelRollProgress += dt * 1.95;
    if (state.barrelRollProgress >= 1) {
      state.barrelRollProgress = 0;
    }
  }

  // Pitch & Roll steering
  const rawPitchCmd = (input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0);
  const pitchCmd = state.invertPitch ? -rawPitchCmd : rawPitchCmd;
  const turnCmd = (input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0);

  // Target roll banks gracefully into the turn
  const targetRoll = turnCmd * 0.72;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 6.5);

  // Roll-coupled turning feels silky and natural like Pilotwings / Superflight
  state.yaw -= state.roll * specs.turnRate * dt;

  // Pitch updates smoothly and self-centers gently toward a natural glide angle (-0.06 rad)
  if (pitchCmd !== 0) {
    state.pitch += pitchCmd * specs.pitchRate * dt;
  } else {
    state.pitch += (-0.055 - state.pitch) * Math.min(1, dt * 1.6);
  }
  state.pitch = Math.max(-0.88, Math.min(0.68, state.pitch));

  // Jet-Puff Boost activation & recharge
  const wantsBoost = input.boost && state.boostCharge > 6;
  if (wantsBoost && !state.boostActive && state.boostCharge >= 16) {
    state.boostActive = true;
    state.flapTimer = 0.42;
    state.events.push({ k: 'boost-start' });
  }
  if (state.boostActive) {
    if (!input.boost || state.boostCharge <= 0) {
      state.boostActive = false;
    } else {
      state.boostCharge = Math.max(
        0,
        state.boostCharge - specs.boostDrain * dt,
      );
      if (state.boostCharge <= 0) state.boostActive = false;
    }
  } else {
    state.boostCharge = Math.min(
      100,
      state.boostCharge + specs.boostRegen * dt,
    );
  }

  // Updraft Thermal detection
  let thermalLift = 0;
  let insideThermal = false;
  for (const th of world.thermals) {
    const dx = state.x - th.x;
    const dz = state.z - th.z;
    const horiz = Math.hypot(dx, dz);
    if (
      horiz < th.radius &&
      state.y >= th.baseY - 4 &&
      state.y <= th.baseY + th.height
    ) {
      insideThermal = true;
      const centerFactor = 1 - (horiz / th.radius) * 0.45;
      thermalLift = Math.max(
        thermalLift,
        th.strength * specs.thermalMult * centerFactor,
      );
    }
  }
  state.inThermal = insideThermal;
  if (insideThermal && !state.wasInThermal) {
    state.boostCharge = Math.min(100, state.boostCharge + 18);
    state.bannerText = 'UPDRAFT THERMAL!';
    state.bannerTimer = 0.9;
    state.events.push({ k: 'thermal-enter' });
  }
  state.wasInThermal = insideThermal;

  // Aerodynamic Dive-to-Swoop Energy Physics!
  // Diving (pitch < 0) accelerates strongly; climbing (pitch > 0) converts speed into lift!
  const gravityAccel = -Math.sin(state.pitch) * 34.0;
  const boostAccel = state.boostActive ? specs.boostForce : 0;
  const drag =
    (state.speed - specs.cruiseSpeed) *
    (state.speed > specs.cruiseSpeed ? 0.52 : 0.95);

  state.speed += (gravityAccel + boostAccel - drag) * dt;
  const maxAllowed = specs.maxDiveSpeed + (state.boostActive ? 14.0 : 0);
  state.speed = Math.max(
    specs.minGlideSpeed,
    Math.min(maxAllowed, state.speed),
  );

  // If stalling while pitching high with low speed, nose gently dips to keep flying smooth
  if (state.speed < specs.minGlideSpeed + 3 && state.pitch > 0.15) {
    state.pitch -= 0.9 * dt;
  }

  // Compute 3D velocity vector
  const cosP = Math.cos(state.pitch);
  const sinP = Math.sin(state.pitch);
  const forwardVx = Math.sin(state.yaw) * cosP * state.speed;
  const forwardVz = Math.cos(state.yaw) * cosP * state.speed;
  const glideLiftBonus = Math.max(0, (state.speed - specs.cruiseSpeed) * 0.085);
  const boostLift = state.boostActive ? specs.boostLift : 0;
  const verticalVy =
    sinP * state.speed -
    specs.sinkRate +
    glideLiftBonus +
    thermalLift +
    boostLift;

  state.vx = forwardVx;
  state.vy = verticalVy;
  state.vz = forwardVz;

  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Soft valley boundary turnback so player never flies off into empty void
  const radial = Math.hypot(state.x, state.z);
  if (radial > WORLD_HALF_EXTENT - 45) {
    const toCenterYaw = Math.atan2(-state.x, -state.z);
    let diff = toCenterYaw - state.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.yaw += diff * Math.min(1, dt * 2.2);
    state.bannerText = 'TURNING BACK TO VALLEY';
    state.bannerTimer = 0.6;
  }
  state.y = Math.min(245, state.y);

  // Wing fold animation (tuck tight during dives, spread wide during climbs/thermals)
  const targetFold = Math.max(
    0,
    Math.min(1, (-state.pitch - 0.12) * 1.45 + (state.speed - 45) * 0.018),
  );
  state.wingFold += (targetFold - state.wingFold) * Math.min(1, dt * 7);
  if (state.flapTimer > 0) state.flapTimer = Math.max(0, state.flapTimer - dt);

  // Terrain clearance, Whisker Graze proximity rush, & Velvet Dust-Bath Recovery
  const groundY = Math.max(
    WATER_LEVEL,
    getTerrainHeight(state.worldId, state.x, state.z),
  );
  state.groundClearance = state.y - groundY;

  // Check if near Summit Sanctuary Landing Pad!
  const padDx = state.x - world.sanctuaryPos.x;
  const padDz = state.z - world.sanctuaryPos.z;
  const padHoriz = Math.hypot(padDx, padDz);
  const overLandingPad =
    state.mode === 'expedition' &&
    padHoriz <= LANDING_PAD_RADIUS + 4 &&
    state.ringsPassed >= Math.max(1, Math.floor(state.rings.length * 0.5));

  if (overLandingPad && state.y <= world.sanctuaryPos.y + 7.5) {
    // Smooth triumphant Summit Sanctuary Touchdown!
    state.y = world.sanctuaryPos.y + 1.8;
    state.phase = 'landed';
    const bullseye = padHoriz < 10 ? 750 : 450;
    const allRingsBonus = state.ringsPassed === state.rings.length ? 600 : 0;
    const landingBonus = bullseye + allRingsBonus;
    state.score += landingBonus;
    const medal = evaluateMedal(world.def, state.score);
    const feathersEarned = computeFeathersEarned(
      world.def,
      medal,
      state.ringsPassed,
      state.rosehipsCollected,
    );
    const isNewBest =
      prevBestScore === undefined || state.score > prevBestScore;
    state.summary = {
      worldId: state.worldId,
      score: Math.round(state.score),
      ringsPassed: state.ringsPassed,
      totalRings: state.rings.length,
      rosehipsCollected: state.rosehipsCollected,
      totalRosehips: state.rosehips.length,
      maxGrazeMult: state.maxGrazeMult,
      barrelRolls: state.barrelRolls,
      flightTime: Math.round(state.time * 100) / 100,
      landingBonus,
      medal,
      feathersEarned,
      isNewBest,
    };
    state.bannerText =
      padHoriz < 10 ? 'BULLSEYE SUMMIT LANDING!' : 'SUMMIT SANCTUARY REACHED!';
    state.bannerTimer = 2.5;
    state.events.push({
      k: 'landed',
      score: Math.round(state.score),
      medal,
      feathersEarned,
      isNewBest,
    });
    return;
  }

  // Record safe aerial breadcrumb whenever well clear of terrain
  if (state.groundClearance > 14 && state.y > WATER_LEVEL + 16) {
    state.safePos = {
      x: state.x,
      y: state.y,
      z: state.z,
      yaw: state.yaw,
    };
  }

  // Terrain bump -> Playful Velvet Dust-Bath Poof recovery (never frustrating!)
  if (state.groundClearance < 2.1) {
    state.x = state.safePos.x;
    state.y = Math.max(
      getTerrainHeight(state.worldId, state.safePos.x, state.safePos.z) + 22,
      state.safePos.y + 8,
    );
    state.z = state.safePos.z;
    state.yaw = state.safePos.yaw;
    state.pitch = 0.08;
    state.roll = 0;
    state.speed = specs.cruiseSpeed;
    state.grazeMult = 1;
    state.grazeChainWindow = 0;
    state.poofTimer = 0.9;
    state.cameraShake = 0.7;
    state.bannerText = 'DUST-BATH POOF! BACK IN THE AIR!';
    state.bannerTimer = 1.1;
    state.events.push({ k: 'dust-poof' });
  }

  // Whisker Graze Proximity Rush (skimming 2.4m..12.5m above terrain or threading stone arches!)
  let nearArch = false;
  for (const ar of world.arches) {
    const ad = Math.hypot(state.x - ar.x, state.z - ar.z);
    if (ad < ar.span * 0.58 && state.y < ar.baseY + ar.height + 6) {
      nearArch = true;
      break;
    }
  }
  const isGrazingNow =
    (state.groundClearance >= 2.4 && state.groundClearance <= 12.5) || nearArch;
  state.grazing = isGrazingNow;
  if (isGrazingNow && state.speed > 26) {
    state.grazeTimer += dt;
    state.grazeChainWindow = 2.6;
    const rate = 65 * state.grazeMult;
    state.grazePointsAccum += rate * dt;
    if (state.grazePointsAccum >= 10) {
      const add = Math.floor(state.grazePointsAccum);
      state.score += add;
      state.grazePointsAccum -= add;
    }
    state.boostCharge = Math.min(100, state.boostCharge + 14 * dt);

    const targetMult = Math.min(5, 1 + Math.floor(state.grazeTimer / 1.15));
    if (targetMult > state.grazeMult) {
      state.grazeMult = targetMult;
      state.maxGrazeMult = Math.max(state.maxGrazeMult, state.grazeMult);
      state.bannerText = `WHISKER GRAZE! ×${state.grazeMult}`;
      state.bannerTimer = 0.95;
      state.events.push({ k: 'graze', multiplier: state.grazeMult });
    }
  } else if (state.grazeChainWindow > 0) {
    state.grazeChainWindow = Math.max(0, state.grazeChainWindow - dt);
    if (state.grazeChainWindow === 0) {
      state.grazeTimer = 0;
      state.grazeMult = 1;
    }
  }

  // Sky Ring Threading (with generous Thermal Whiskers magnet!)
  const ringMagnet = specs.pickupMagnet;
  for (const ring of state.rings) {
    if (ring.passed) continue;
    const dist = Math.hypot(
      state.x - ring.x,
      state.y - ring.y,
      state.z - ring.z,
    );
    if (dist <= ring.radius + ringMagnet) {
      ring.passed = true;
      state.ringsPassed += 1;
      state.ringCombo += 1;
      const pts = (220 + state.ringCombo * 25) * state.grazeMult;
      state.score += pts;
      state.boostCharge = Math.min(100, state.boostCharge + 34);
      state.speed = Math.min(maxAllowed, state.speed + 5.5);
      state.wingman.cheerTimer = 1.25;
      state.bannerText =
        state.ringsPassed === state.rings.length
          ? 'ALL 12 RINGS! LAND AT SUMMIT SANCTUARY!'
          : `RING ${state.ringsPassed}/${state.rings.length}! +${pts}`;
      state.bannerTimer = 1.15;
      state.events.push({
        k: 'ring',
        index: ring.index,
        combo: state.ringCombo,
        points: pts,
      });
    }
  }

  // Golden Rosehip / Acorn Pickups (barrel roll widens collection aura!)
  const rosehipReach =
    ROSEHIP_RADIUS + ringMagnet + (state.barrelRollProgress > 0 ? 5.5 : 0);
  for (const rh of state.rosehips) {
    if (rh.collected) continue;
    const dist = Math.hypot(state.x - rh.x, state.y - rh.y, state.z - rh.z);
    if (dist <= rosehipReach) {
      rh.collected = true;
      state.rosehipsCollected += 1;
      state.score += 55 * state.grazeMult;
      state.boostCharge = Math.min(100, state.boostCharge + 8);
      state.events.push({ k: 'rosehip', total: state.rosehipsCollected });
    }
  }

  // Update Live AI Wingman (the other chinchilla soaring gracefully in wing-formation!)
  const rightX = -Math.cos(state.yaw);
  const rightZ = Math.sin(state.yaw);
  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);
  const sideSign = state.pilot === 'dora' ? 1 : -1;
  const bob = Math.sin(state.time * 2.4) * 1.3;
  const targetWx = state.x + rightX * (sideSign * 7.8) - fwdX * 5.6;
  const targetWz = state.z + rightZ * (sideSign * 7.8) - fwdZ * 5.6;
  const wmGround = Math.max(
    WATER_LEVEL,
    getTerrainHeight(state.worldId, targetWx, targetWz),
  );
  const targetWy = Math.max(wmGround + 5.0, state.y + 1.4 + bob);

  const wLerp = Math.min(1, dt * 4.5);
  state.wingman.x += (targetWx - state.wingman.x) * wLerp;
  state.wingman.y += (targetWy - state.wingman.y) * wLerp;
  state.wingman.z += (targetWz - state.wingman.z) * wLerp;
  state.wingman.yaw += (state.yaw - state.wingman.yaw) * Math.min(1, dt * 5.0);
  state.wingman.pitch +=
    (state.pitch - state.wingman.pitch) * Math.min(1, dt * 5.0);
  state.wingman.roll +=
    (state.roll * 1.1 - state.wingman.roll) * Math.min(1, dt * 5.0);
  state.wingman.wingFold = state.wingFold;
  if (state.wingman.cheerTimer > 0) {
    state.wingman.cheerTimer = Math.max(0, state.wingman.cheerTimer - dt);
  }

  // Decay visual timers & refresh telemetry
  if (state.poofTimer > 0) state.poofTimer = Math.max(0, state.poofTimer - dt);
  if (state.cameraShake > 0) {
    state.cameraShake = Math.max(0, state.cameraShake - dt * 2.4);
  }
  state.speedKmh = Math.round(state.speed * 3.6);
  state.altitudeM = Math.max(0, Math.round(state.y));
  updateObjective(state, world);
}

export function recordRunResult(
  save: AndesWingsSave,
  state: AndesWingsState,
): AndesWingsSave {
  if (!state.summary) return save;
  const sum = state.summary;
  const prevBest = save.bestScores[sum.worldId] ?? 0;
  const prevMedal = save.medals[sum.worldId] ?? 'none';
  const rankOrder: Record<Medal, number> = {
    none: 0,
    bronze: 1,
    silver: 2,
    gold: 3,
  };
  const nextMedal =
    rankOrder[sum.medal] >= rankOrder[prevMedal] ? sum.medal : prevMedal;

  return {
    ...save,
    feathers: save.feathers + sum.feathersEarned,
    bestScores: {
      ...save.bestScores,
      [sum.worldId]: Math.max(prevBest, sum.score),
    },
    medals: {
      ...save.medals,
      [sum.worldId]: nextMedal,
    },
    totalRingsPassed: save.totalRingsPassed + sum.ringsPassed,
    totalGrazes:
      save.totalGrazes + (sum.maxGrazeMult > 1 ? sum.maxGrazeMult : 0),
  };
}
