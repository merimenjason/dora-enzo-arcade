/**
 * Whiskerwatch: Rodent Bastion — Pure Deterministic Zero-DOM RTS Mazing Tower Defense Engine
 *
 * - 3 hand-painted Andean sanctuaries (Cedar Courtyard, Terrace Falls, Stormy Summit)
 * - Free-build open grid with live BFS flow-field pathfinding & zero seal-off validation
 * - 6 movement-shaping structures: Hay-Bale Barricade + 5 pet rodent towers (Black Velvet
 *   Chinchilla, Golden Syrian Hamster, Chilean Degu/Gerbil Turbine, Tri-Color Guinea Pig
 *   Wheek-Belfry, Yuzu Capybara Hot-Spring), each with 2 Master Evolutions
 * - Direct RTS Hero Duo (Dora & Enzo) with selection, free movement, melee choke-holding,
 *   kiting, tower buff auras, dust smoke bombs, and Reverse-Maze Burning Hay-Bale Roller
 */

export type MapId = 'courtyard' | 'falls' | 'summit';
export type BuildKind =
  | 'wall'
  | 'chinchilla'
  | 'hamster'
  | 'gerbil'
  | 'guineapig'
  | 'capybara';
export type RodentKind = Exclude<BuildKind, 'wall'>;
export type EvoBranch = 'A' | 'B';
export type TargetMode = 'first' | 'strong' | 'air';
export type FoeKind = 'fox' | 'armadillo' | 'owl' | 'condor';
export type HeroId = 'dora' | 'enzo';
export type GameState = 'TITLE' | 'READY' | 'WAVE' | 'VICTORY' | 'DEFEAT';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const DT = 1 / 60;
export const SAVE_KEY = 'whiskerwatch-v1';

export interface CellCoord {
  c: number;
  r: number;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  artKey: 'map-courtyard' | 'map-falls' | 'map-summit';
  cols: number;
  rows: number;
  gridX: number;
  gridY: number;
  tileW: number;
  tileH: number;
  spawns: CellCoord[];
  goals: CellCoord[];
  rocks: CellCoord[];
  startAcorns: number;
  waves: SpawnEntry[][];
}

export interface SpawnEntry {
  delay: number;
  kind: FoeKind;
  gate: number;
}

export interface EvoDef {
  name: string;
  cost: number;
  desc: string;
}

export interface BuildDef {
  kind: BuildKind;
  name: string;
  shortName: string;
  rodentLabel: string;
  hotkey: string;
  cost: number;
  range: number;
  rate: number;
  damage: number;
  hp: number;
  tagline: string;
  evoA?: EvoDef;
  evoB?: EvoDef;
}

export interface Structure {
  c: number;
  r: number;
  kind: BuildKind;
  evo: EvoBranch | null;
  targetMode: TargetMode;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  cd: number;
  recoil: number;
  totalSpent: number;
  kills: number;
}

export interface Foe {
  id: number;
  kind: FoeKind;
  air: boolean;
  x: number;
  y: number;
  kbX: number;
  kbY: number;
  hp: number;
  maxHp: number;
  armor: number;
  speed: number;
  reward: number;
  burn: number;
  slow: number;
  blind: number;
  stun: number;
  hitFlash: number;
  facing: 1 | -1;
  alive: boolean;
  engagedByEnzo: boolean;
  bossPhase: number;
}

export interface HeroUnit {
  id: HeroId;
  x: number;
  y: number;
  tx: number;
  ty: number;
  moving: boolean;
  selected: boolean;
  facing: 1 | -1;
  cd: number;
  smokeCd: number;
  repairCd: number;
  skillCd: number;
}

export interface Projectile {
  id: number;
  kind: 'needle' | 'harpoon' | 'mortar' | 'sunburst' | 'dora-bolt';
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  arcH: number;
  damage: number;
  splash: number;
  burn: number;
  pierce: number;
  targetId: number;
  sourceKey: string | null;
  sourceEvo: EvoBranch | null;
}

export interface LightningBolt {
  pts: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

export interface SapZone {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface HayBoulder {
  x: number;
  y: number;
  rot: number;
  hitIds: Set<number>;
  life: number;
  alive: boolean;
}

export interface FlowField {
  dist: number[][];
  valid: boolean;
  pathLen: number;
  routes: Array<Array<{ x: number; y: number }>>;
}

export type GameEvent =
  | { k: 'build'; x: number; y: number; kind: BuildKind; delta: number }
  | { k: 'deny'; x: number; y: number; reason: string }
  | { k: 'evolve'; x: number; y: number; name: string }
  | { k: 'sell'; x: number; y: number; refund: number }
  | { k: 'shoot'; kind: Projectile['kind']; x: number; y: number }
  | { k: 'boom'; x: number; y: number; radius: number }
  | {
      k: 'gust';
      x: number;
      y: number;
      tx: number;
      ty: number;
      volcanic: boolean;
    }
  | { k: 'wheek'; x: number; y: number; gong: boolean }
  | { k: 'smoke'; x: number; y: number }
  | { k: 'move'; x: number; y: number }
  | { k: 'bale'; x: number; y: number }
  | { k: 'ko'; x: number; y: number; reward: number; kind: FoeKind }
  | { k: 'hit'; x: number; y: number; dmg: number; crit: boolean }
  | { k: 'hero-skill'; hero: HeroId; x: number; y: number }
  | { k: 'boss-gale'; x: number; y: number; phase: number }
  | { k: 'breach'; x: number; y: number; cost: number }
  | { k: 'wave-start'; wave: number; boss: boolean }
  | { k: 'wave-clear'; wave: number; bonus: number }
  | { k: 'victory'; stars: number }
  | { k: 'defeat' };

export interface SaveData {
  cleared: Record<MapId, number>; // best stars 0..3 per map
  bestEndlessWave: Record<MapId, number>;
  bestMazeLen: number;
  totalKnockbacks: number;
  totalKos: number;
}

export const BUILD_DEFS: Record<BuildKind, BuildDef> = {
  wall: {
    kind: 'wall',
    name: 'Hay-Bale Barricade',
    shortName: 'Wall',
    rodentLabel: 'Cedar & Timothy',
    hotkey: 'Q',
    cost: 15,
    range: 0,
    rate: 0,
    damage: 0,
    hp: 200,
    tagline: 'Cheap maze shaper. Forces raiders into long switchback detours.',
  },
  chinchilla: {
    kind: 'chinchilla',
    name: 'Black Velvet Lookout',
    shortName: 'Chin',
    rodentLabel: 'Black Velvet Chinchilla',
    hotkey: 'W',
    cost: 55,
    range: 225,
    rate: 0.72,
    damage: 25,
    hp: 240,
    tagline:
      'Long-range pinecone crossbow. Pierces corridors & shoots down owls.',
    evoA: {
      name: 'Harpoon Sharpshooter',
      cost: 110,
      desc: 'Heavy skewer bolt pierces 3 foes & ignores armor!',
    },
    evoB: {
      name: 'Twin-Seed Repeater',
      cost: 110,
      desc: '2.2x rapid-fire volleys shred Owls & the Iron Condor!',
    },
  },
  hamster: {
    kind: 'hamster',
    name: 'Hamster Cheek-Mortar',
    shortName: 'Hamster',
    rodentLabel: 'Golden Syrian Hamster',
    hotkey: 'E',
    cost: 75,
    range: 255,
    rate: 1.9,
    damage: 38,
    hp: 240,
    tagline: 'Lobs fiery stuffed-cheek seeds + sticky slow-burning sap pools.',
    evoA: {
      name: 'Sap-Pouch Bombardier',
      cost: 125,
      desc: 'Massive burning sap pools coat entire maze U-turns!',
    },
    evoB: {
      name: 'Sunburst Cheek-Cannon',
      cost: 130,
      desc: 'Huge fiery flare blast shatters clustered raiders!',
    },
  },
  gerbil: {
    kind: 'gerbil',
    name: 'Gerbil Turbine-Wheel',
    shortName: 'Gerbil',
    rodentLabel: 'Chilean Degu / Gerbil',
    hotkey: 'R',
    cost: 70,
    range: 185,
    rate: 1.8,
    damage: 15,
    hp: 240,
    tagline:
      'Sprints a wheel turbine that shoves raiders BACKWARD down your maze!',
    evoA: {
      name: 'Turbo Cyclone Wheel',
      cost: 120,
      desc: 'Blasts up to 4 raiders far back through your killbox!',
    },
    evoB: {
      name: 'Volcanic Dust-Storm',
      cost: 125,
      desc: 'Blinds & slows whole corridor + cracks Armadillo armor!',
    },
  },
  guineapig: {
    kind: 'guineapig',
    name: 'Guinea Pig Belfry',
    shortName: 'Guinea',
    rodentLabel: 'Tri-Color Guinea Pig',
    hotkey: 'T',
    cost: 90,
    range: 205,
    rate: 1.48,
    damage: 28,
    hp: 260,
    tagline:
      'Rings a copper bell with chain lightning jumping across maze lanes!',
    evoA: {
      name: 'Storm-Wheek Choir',
      cost: 135,
      desc: 'Chain lightning leaps across 7 foes (ground & air)!',
    },
    evoB: {
      name: 'Popcorn Resonance Gong',
      cost: 135,
      desc: 'Sonic WHEEEK shatters armor & stuns nearby raiders!',
    },
  },
  capybara: {
    kind: 'capybara',
    name: 'Capybara Hot-Spring',
    shortName: 'Capy',
    rodentLabel: 'Yuzu Capybara',
    hotkey: 'Y',
    cost: 85,
    range: 155,
    rate: 0,
    damage: 0,
    hp: 280,
    tagline: 'Steaming cedar tub slows foes 42% & speeds nearby rodents +35%!',
    evoA: {
      name: 'Yuzu Steam Spa',
      cost: 120,
      desc: 'Boosts nearby rodent towers +55% speed in a wider aura!',
    },
    evoB: {
      name: 'Mud-Bath Mire',
      cost: 120,
      desc: 'Heavy 60% slow mire + melts Armadillo armor!',
    },
  },
};

export const BUILD_ORDER: BuildKind[] = [
  'wall',
  'chinchilla',
  'hamster',
  'gerbil',
  'guineapig',
  'capybara',
];

function makeWaves(count: number, gates: number): SpawnEntry[][] {
  const out: SpawnEntry[][] = [];
  for (let w = 1; w <= count; w++) {
    const entries: SpawnEntry[] = [];
    const total = 8 + w * 2;
    const isBoss = w === count;
    for (let i = 0; i < total; i++) {
      let kind: FoeKind = 'fox';
      if (isBoss && i === 3) {
        kind = 'condor';
      } else if (w >= 3 && i % 4 === 2) {
        kind = 'owl';
      } else if (w >= 2 && i % 3 === 1) {
        kind = 'armadillo';
      }
      entries.push({
        delay: Number((i * Math.max(0.55, 0.98 - w * 0.05)).toFixed(2)),
        kind,
        gate: i % gates,
      });
    }
    out.push(entries);
  }
  return out;
}

function makeEndlessWave(waveNum: number, gates: number): SpawnEntry[] {
  const entries: SpawnEntry[] = [];
  const total = Math.min(40, 14 + waveNum * 2);
  const isBoss = waveNum % 3 === 0;
  for (let i = 0; i < total; i++) {
    let kind: FoeKind = 'fox';
    if (isBoss && (i === 3 || (waveNum >= 12 && i === 10))) {
      kind = 'condor';
    } else if (i % 4 === 2) {
      kind = 'owl';
    } else if (i % 3 === 1) {
      kind = 'armadillo';
    }
    entries.push({
      delay: Number((i * Math.max(0.38, 0.72 - waveNum * 0.02)).toFixed(2)),
      kind,
      gate: i % gates,
    });
  }
  return entries;
}

export const MAPS: Record<MapId, MapDef> = {
  courtyard: {
    id: 'courtyard',
    name: 'Cedar Courtyard',
    subtitle: 'Act I · 2 Mossy Gates · Wide Twilight Flagstones',
    artKey: 'map-courtyard',
    cols: 18,
    rows: 9,
    gridX: 154,
    gridY: 104,
    tileW: 53,
    tileH: 57,
    spawns: [
      { c: 0, r: 2 },
      { c: 0, r: 6 },
    ],
    goals: [
      { c: 17, r: 4 },
      { c: 17, r: 5 },
    ],
    rocks: [
      { c: 5, r: 2 },
      { c: 5, r: 6 },
      { c: 10, r: 4 },
      { c: 13, r: 1 },
    ],
    startAcorns: 215,
    waves: makeWaves(6, 2),
  },
  falls: {
    id: 'falls',
    name: 'Terrace Falls',
    subtitle: 'Act II · 2 Canyon Gates · Golden-Hour Waterfall',
    artKey: 'map-falls',
    cols: 16,
    rows: 7,
    gridX: 212,
    gridY: 250,
    tileW: 53,
    tileH: 50,
    spawns: [
      { c: 0, r: 1 },
      { c: 0, r: 5 },
    ],
    goals: [
      { c: 15, r: 2 },
      { c: 15, r: 3 },
    ],
    rocks: [
      { c: 4, r: 3 },
      { c: 8, r: 1 },
      { c: 8, r: 5 },
      { c: 11, r: 3 },
    ],
    startAcorns: 235,
    waves: makeWaves(7, 2),
  },
  summit: {
    id: 'summit',
    name: 'Stormy Summit',
    subtitle: 'Act III · 3 Fortress Gates · Moonlit Tempest Boss',
    artKey: 'map-summit',
    cols: 17,
    rows: 8,
    gridX: 196,
    gridY: 122,
    tileW: 52,
    tileH: 56,
    spawns: [
      { c: 2, r: 1 },
      { c: 0, r: 3 },
      { c: 1, r: 6 },
    ],
    goals: [
      { c: 16, r: 3 },
      { c: 16, r: 4 },
    ],
    rocks: [
      { c: 6, r: 2 },
      { c: 6, r: 5 },
      { c: 11, r: 3 },
      { c: 11, r: 6 },
    ],
    startAcorns: 265,
    waves: makeWaves(8, 3),
  },
};

export const MAP_ORDER: MapId[] = ['courtyard', 'falls', 'summit'];

export const tileKey = (c: number, r: number): string => `${c},${r}`;

export function inGrid(map: MapDef, c: number, r: number): boolean {
  return c >= 0 && c < map.cols && r >= 0 && r < map.rows;
}

export function cellCenter(
  map: MapDef,
  c: number,
  r: number,
): { x: number; y: number } {
  return {
    x: map.gridX + (c + 0.5) * map.tileW,
    y: map.gridY + (r + 0.5) * map.tileH,
  };
}

export function worldToCell(map: MapDef, x: number, y: number): CellCoord {
  return {
    c: Math.floor((x - map.gridX) / map.tileW),
    r: Math.floor((y - map.gridY) / map.tileH),
  };
}

export function isRock(map: MapDef, c: number, r: number): boolean {
  return map.rocks.some((p) => p.c === c && p.r === r);
}

export function isReserved(map: MapDef, c: number, r: number): boolean {
  return (
    map.spawns.some((p) => p.c === c && p.r === r) ||
    map.goals.some((p) => p.c === c && p.r === r)
  );
}

export function computeFlowField(
  map: MapDef,
  structures: Map<string, Structure>,
  extraBlock?: CellCoord | null,
  activeGroundFoes?: Foe[],
): FlowField {
  const INF = 9999;
  const dist: number[][] = Array.from({ length: map.cols }, () =>
    Array.from({ length: map.rows }, () => INF),
  );
  const blocked = (c: number, r: number): boolean => {
    if (!inGrid(map, c, r)) return true;
    if (isRock(map, c, r)) return true;
    if (structures.has(tileKey(c, r))) return true;
    if (extraBlock && extraBlock.c === c && extraBlock.r === r) return true;
    return false;
  };

  const q: Array<[number, number]> = [];
  for (const g of map.goals) {
    if (inGrid(map, g.c, g.r)) {
      dist[g.c][g.r] = 0;
      q.push([g.c, g.r]);
    }
  }

  let head = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (head < q.length) {
    const [cx, cy] = q[head++];
    const nd = dist[cx][cy] + 1;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (inGrid(map, nx, ny) && !blocked(nx, ny) && dist[nx][ny] > nd) {
        dist[nx][ny] = nd;
        q.push([nx, ny]);
      }
    }
  }

  let valid = true;
  for (const sp of map.spawns) {
    if (dist[sp.c][sp.r] >= INF) valid = false;
  }
  if (valid && activeGroundFoes) {
    for (const f of activeGroundFoes) {
      if (!f.alive || f.air) continue;
      const { c, r } = worldToCell(map, f.x, f.y);
      if (inGrid(map, c, r) && dist[c][r] >= INF) {
        valid = false;
        break;
      }
    }
  }

  const routes: Array<Array<{ x: number; y: number }>> = [];
  let sumLen = 0;
  if (valid) {
    for (const sp of map.spawns) {
      sumLen += dist[sp.c][sp.r];
      const pts: Array<{ x: number; y: number }> = [];
      let cc = sp.c;
      let cr = sp.r;
      let guard = 0;
      pts.push(cellCenter(map, cc, cr));
      while (dist[cc][cr] > 0 && guard++ < 220) {
        let bestC = cc;
        let bestR = cr;
        let bestD = dist[cc][cr];
        for (const [dx, dy] of dirs) {
          const nc = cc + dx;
          const nr = cr + dy;
          if (inGrid(map, nc, nr) && dist[nc][nr] < bestD) {
            bestD = dist[nc][nr];
            bestC = nc;
            bestR = nr;
          }
        }
        if (bestC === cc && bestR === cr) break;
        cc = bestC;
        cr = bestR;
        pts.push(cellCenter(map, cc, cr));
      }
      routes.push(pts);
    }
  }

  const pathLen = valid
    ? Math.round(sumLen / Math.max(1, map.spawns.length))
    : 0;
  return { dist, valid, pathLen, routes };
}

export interface Game {
  seed: number;
  rngState: number;
  state: GameState;
  paused: boolean;
  mapId: MapId;
  map: MapDef;
  wave: number;
  endless: boolean;
  acorns: number;
  lives: number;
  maxLives: number;
  speedMul: 1 | 2;
  nextId: number;
  structures: Map<string, Structure>;
  flow: FlowField;
  foes: Foe[];
  projectiles: Projectile[];
  bolts: LightningBolt[];
  saps: SapZone[];
  boulders: HayBoulder[];
  spawnQueue: SpawnEntry[];
  waveClock: number;
  baleCd: number;
  doraInspireTimer: number;
  banner: string;
  bannerTimer: number;
  dora: HeroUnit;
  enzo: HeroUnit;
  koCount: number;
  knockbacks: number;
  maxMazeLen: number;
  shake: number;
  timeSeconds: number;
  events: GameEvent[];
}

function nextRng(g: Game): number {
  g.rngState = (g.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(g.rngState ^ (g.rngState >>> 15), 1 | g.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function freshSave(): SaveData {
  return {
    cleared: { courtyard: 0, falls: 0, summit: 0 },
    bestEndlessWave: { courtyard: 0, falls: 0, summit: 0 },
    bestMazeLen: 0,
    totalKnockbacks: 0,
    totalKos: 0,
  };
}

export function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<SaveData>;
    return {
      cleared: {
        courtyard: Number(d.cleared?.courtyard) || 0,
        falls: Number(d.cleared?.falls) || 0,
        summit: Number(d.cleared?.summit) || 0,
      },
      bestEndlessWave: {
        courtyard: Number(d.bestEndlessWave?.courtyard) || 0,
        falls: Number(d.bestEndlessWave?.falls) || 0,
        summit: Number(d.bestEndlessWave?.summit) || 0,
      },
      bestMazeLen: Math.max(0, Number(d.bestMazeLen) || 0),
      totalKnockbacks: Math.max(0, Number(d.totalKnockbacks) || 0),
      totalKos: Math.max(0, Number(d.totalKos) || 0),
    };
  } catch {
    return null;
  }
}

export function recordSave(prev: SaveData, g: Game, won: boolean): SaveData {
  const stars = won ? (g.lives >= 13 ? 3 : g.lives >= 8 ? 2 : 1) : 0;
  const endlessWave = g.endless ? g.wave : 0;
  return {
    cleared: {
      ...prev.cleared,
      [g.mapId]: Math.max(prev.cleared[g.mapId] ?? 0, stars),
    },
    bestEndlessWave: {
      ...prev.bestEndlessWave,
      [g.mapId]: Math.max(prev.bestEndlessWave?.[g.mapId] ?? 0, endlessWave),
    },
    bestMazeLen: Math.max(prev.bestMazeLen, g.maxMazeLen),
    totalKnockbacks: prev.totalKnockbacks + g.knockbacks,
    totalKos: prev.totalKos + g.koCount,
  };
}

export function newGame(mapId: MapId = 'courtyard', seed = 12201): Game {
  const map = MAPS[mapId];
  const structures = new Map<string, Structure>();
  const flow = computeFlowField(map, structures);
  const doraStart = cellCenter(
    map,
    Math.floor(map.cols * 0.65),
    Math.floor(map.rows * 0.35),
  );
  const enzoStart = cellCenter(
    map,
    Math.floor(map.cols * 0.45),
    Math.floor(map.rows * 0.55),
  );
  return {
    seed,
    rngState: seed | 0,
    state: 'TITLE',
    paused: false,
    mapId,
    map,
    wave: 0,
    endless: false,
    acorns: map.startAcorns,
    lives: 15,
    maxLives: 15,
    speedMul: 1,
    nextId: 1,
    structures,
    flow,
    foes: [],
    projectiles: [],
    bolts: [],
    saps: [],
    boulders: [],
    spawnQueue: [],
    waveClock: 0,
    baleCd: 0,
    doraInspireTimer: 0,
    banner:
      'Build Hay Walls [Q] & Rodent Towers [W–Y] to shape a maze · Drag-select or [1]/[2] + Right-Click to move Dora & Enzo!',
    bannerTimer: 99,
    dora: {
      id: 'dora',
      x: doraStart.x,
      y: doraStart.y,
      tx: doraStart.x,
      ty: doraStart.y,
      moving: false,
      selected: false,
      facing: -1,
      cd: 0.3,
      smokeCd: 0,
      repairCd: 0,
      skillCd: 0,
    },
    enzo: {
      id: 'enzo',
      x: enzoStart.x,
      y: enzoStart.y,
      tx: enzoStart.x,
      ty: enzoStart.y,
      moving: false,
      selected: true,
      facing: -1,
      cd: 0.4,
      smokeCd: 2.0,
      repairCd: 0,
      skillCd: 0,
    },
    koCount: 0,
    knockbacks: 0,
    maxMazeLen: flow.pathLen,
    shake: 0,
    timeSeconds: 0,
    events: [],
  };
}

export function startMap(g: Game, mapId: MapId = g.mapId, seed?: number): void {
  const fresh = newGame(mapId, seed ?? g.seed + 17);
  Object.assign(g, fresh);
  g.state = 'READY';
}

export function placeStructure(
  g: Game,
  c: number,
  r: number,
  kind: BuildKind,
): boolean {
  if (g.state !== 'READY' && g.state !== 'WAVE') return false;
  if (!inGrid(g.map, c, r)) return false;
  const k = tileKey(c, r);
  const pt = cellCenter(g.map, c, r);
  if (isRock(g.map, c, r) || isReserved(g.map, c, r) || g.structures.has(k)) {
    return false;
  }

  const def = BUILD_DEFS[kind];
  if (g.acorns < def.cost) {
    g.events.push({ k: 'deny', x: pt.x, y: pt.y, reason: 'NEED MORE ACORNS' });
    return false;
  }

  // Do not build directly on top of a live ground raider
  for (const f of g.foes) {
    if (!f.alive || f.air) continue;
    const fc = worldToCell(g.map, f.x, f.y);
    if (fc.c === c && fc.r === r) {
      g.events.push({ k: 'deny', x: pt.x, y: pt.y, reason: 'RAIDER ON TILE' });
      return false;
    }
  }

  const nextFlow = computeFlowField(g.map, g.structures, { c, r }, g.foes);
  if (!nextFlow.valid) {
    g.events.push({ k: 'deny', x: pt.x, y: pt.y, reason: 'CANNOT SEAL PATH!' });
    return false;
  }

  const delta = nextFlow.pathLen - g.flow.pathLen;
  g.acorns -= def.cost;
  g.structures.set(k, {
    c,
    r,
    kind,
    evo: null,
    targetMode: kind === 'chinchilla' ? 'air' : 'first',
    facing: 1,
    hp: def.hp,
    maxHp: def.hp,
    cd: 0.15,
    recoil: 0,
    totalSpent: def.cost,
    kills: 0,
  });
  g.flow = nextFlow;
  if (nextFlow.pathLen > g.maxMazeLen) g.maxMazeLen = nextFlow.pathLen;
  g.events.push({ k: 'build', x: pt.x, y: pt.y, kind, delta });
  return true;
}

export function evolveStructure(
  g: Game,
  c: number,
  r: number,
  branch: EvoBranch,
): boolean {
  const st = g.structures.get(tileKey(c, r));
  if (!st || st.kind === 'wall' || st.evo) return false;
  const def = BUILD_DEFS[st.kind];
  const evo = branch === 'A' ? def.evoA : def.evoB;
  if (!evo || g.acorns < evo.cost) return false;
  g.acorns -= evo.cost;
  st.evo = branch;
  st.totalSpent += evo.cost;
  st.hp = st.maxHp;
  const pt = cellCenter(g.map, c, r);
  g.events.push({ k: 'evolve', x: pt.x, y: pt.y, name: evo.name });
  return true;
}

export function setStructureTargetMode(
  g: Game,
  c: number,
  r: number,
  mode: TargetMode,
): boolean {
  const st = g.structures.get(tileKey(c, r));
  if (!st || st.kind === 'wall' || st.kind === 'capybara') return false;
  st.targetMode = mode;
  return true;
}

export function sellStructure(g: Game, c: number, r: number): boolean {
  const k = tileKey(c, r);
  const st = g.structures.get(k);
  if (!st) return false;
  const refund = Math.round(st.totalSpent * 0.75);
  g.acorns += refund;
  g.structures.delete(k);
  g.flow = computeFlowField(g.map, g.structures);
  const pt = cellCenter(g.map, c, r);
  g.events.push({ k: 'sell', x: pt.x, y: pt.y, refund });
  return true;
}

export function selectHeroes(g: Game, mode: 'dora' | 'enzo' | 'both'): void {
  g.dora.selected = mode === 'dora' || mode === 'both';
  g.enzo.selected = mode === 'enzo' || mode === 'both';
}

export function commandMoveHeroes(g: Game, wx: number, wy: number): boolean {
  const minX = g.map.gridX + 18;
  const maxX = g.map.gridX + g.map.cols * g.map.tileW - 18;
  const minY = g.map.gridY + 18;
  const maxY = g.map.gridY + g.map.rows * g.map.tileH - 18;
  const cx = Math.max(minX, Math.min(maxX, wx));
  const cy = Math.max(minY, Math.min(maxY, wy));

  const list: HeroUnit[] = [];
  if (g.dora.selected) list.push(g.dora);
  if (g.enzo.selected) list.push(g.enzo);
  if (list.length === 0) return false;

  list.forEach((h, idx) => {
    const spread = list.length === 2 ? (idx === 0 ? -24 : 24) : 0;
    h.tx = cx + spread;
    h.ty = cy;
    h.moving = true;
    h.facing = h.tx >= h.x ? 1 : -1;
  });
  g.events.push({ k: 'move', x: cx, y: cy });
  return true;
}

export function callNextWave(g: Game): boolean {
  if (g.state !== 'READY' && g.state !== 'WAVE') return false;
  if (!g.endless && g.wave >= g.map.waves.length) return false;
  if (g.state === 'WAVE' && g.spawnQueue.length > 0) return false;

  if (g.state === 'WAVE' && g.foes.some((f) => f.alive)) {
    g.acorns += 20;
  }

  g.wave += 1;
  g.state = 'WAVE';
  g.waveClock = 0;
  const waveDef =
    g.wave <= g.map.waves.length
      ? g.map.waves[g.wave - 1]
      : makeEndlessWave(g.wave, g.map.spawns.length);
  g.spawnQueue = waveDef.map((s) => ({ ...s }));
  const isBoss = g.endless ? g.wave % 3 === 0 : g.wave === g.map.waves.length;
  g.banner = isBoss
    ? g.endless
      ? `ENDLESS WAVE ${g.wave} · CONDOR ASSAULT — USE [C] DORA VOLLEY & [V] ENZO SLAM!`
      : 'BOSS WAVE: THE IRON-WINGED CONDOR SOARS OVER YOUR MAZE — RALLY DORA & VELVET CHINCHILLAS!'
    : g.endless
      ? `Endless Wave ${g.wave} — Hold the Bastion as long as you can!`
      : g.wave === 3
        ? 'Wave 3: Swooping Night Owls fly OVER hay walls — guard the sky with Velvet Chinchillas & Guinea Pigs!'
        : `Wave ${g.wave}/${g.map.waves.length} — Bend the horde mid-wave with Hay Walls [Q] or Gerbil Fans [R]!`;
  g.bannerTimer = isBoss ? 5.5 : 3.5;
  g.events.push({ k: 'wave-start', wave: g.wave, boss: isBoss });
  return true;
}

export function continueEndless(g: Game): boolean {
  if (g.state !== 'VICTORY') return false;
  g.endless = true;
  g.state = 'READY';
  g.acorns += 60;
  g.banner =
    'ENDLESS SANCTUARY UNLOCKED (+60 Acorns) — Expand your maze & survive infinite escalating waves!';
  g.bannerTimer = 6;
  return true;
}

export function triggerDoraVolley(g: Game): boolean {
  if (g.dora.skillCd > 0 || (g.state !== 'READY' && g.state !== 'WAVE')) {
    return false;
  }
  g.dora.skillCd = 14;
  g.doraInspireTimer = 4.5;
  g.events.push({ k: 'hero-skill', hero: 'dora', x: g.dora.x, y: g.dora.y });

  const targets = g.foes
    .filter((f) => f.alive)
    .sort((a, b) => {
      if (a.kind === 'condor' && b.kind !== 'condor') return -1;
      if (b.kind === 'condor' && a.kind !== 'condor') return 1;
      if (a.air !== b.air) return a.air ? -1 : 1;
      return (
        Math.hypot(a.x - g.dora.x, a.y - g.dora.y) -
        Math.hypot(b.x - g.dora.x, b.y - g.dora.y)
      );
    });

  const shots = 6;
  for (let i = 0; i < shots; i++) {
    const tgt = targets.length > 0 ? targets[i % targets.length] : null;
    const spreadAng = (i - (shots - 1) * 0.5) * 0.16;
    const tx = tgt ? tgt.x : g.dora.x + g.dora.facing * 240;
    const ty = tgt ? tgt.y - 8 : g.dora.y + Math.sin(spreadAng) * 140;
    if (i === 0 && tgt) {
      g.dora.facing = tgt.x >= g.dora.x ? 1 : -1;
    }
    g.projectiles.push({
      id: g.nextId++,
      kind: 'dora-bolt',
      x: g.dora.x,
      y: g.dora.y - 14,
      sx: g.dora.x,
      sy: g.dora.y - 14,
      tx,
      ty,
      t: -i * 0.12,
      dur: 0.22,
      arcH: 18 + (i % 2) * 8,
      damage: 44,
      splash: 0,
      burn: 0,
      pierce: 2,
      targetId: tgt ? tgt.id : -1,
      sourceKey: null,
      sourceEvo: null,
    });
  }
  return true;
}

export function triggerEnzoSlam(g: Game): boolean {
  if (g.enzo.skillCd > 0 || (g.state !== 'READY' && g.state !== 'WAVE')) {
    return false;
  }
  g.enzo.skillCd = 16;
  g.shake = Math.max(g.shake, 0.55);
  g.events.push({ k: 'hero-skill', hero: 'enzo', x: g.enzo.x, y: g.enzo.y });
  g.events.push({ k: 'smoke', x: g.enzo.x, y: g.enzo.y });

  for (const f of g.foes) {
    if (!f.alive) continue;
    const d = Math.hypot(f.x - g.enzo.x, f.y - g.enzo.y);
    if (d <= 145) {
      f.stun = Math.max(f.stun, f.kind === 'condor' ? 0.9 : 1.8);
      f.blind = Math.max(f.blind, 4.5);
      f.slow = Math.max(f.slow, 3.5);
      f.armor = Math.max(0, f.armor - 0.18);
      if (!f.air) {
        const rev = flowDirAt(g, f.x, f.y, true);
        f.kbX = rev.dx * 210;
        f.kbY = rev.dy * 210;
      }
      damageFoe(g, f, 65, true, null);
    }
  }
  g.structures.forEach((st) => {
    const pt = cellCenter(g.map, st.c, st.r);
    if (Math.hypot(pt.x - g.enzo.x, pt.y - g.enzo.y) <= 155) {
      st.hp = st.maxHp;
    }
  });
  return true;
}

export function rollHayBale(g: Game): boolean {
  if (g.baleCd > 0 || (g.state !== 'READY' && g.state !== 'WAVE')) return false;
  g.baleCd = 20;
  const start = cellCenter(g.map, g.map.goals[0].c, g.map.goals[0].r);
  g.boulders.push({
    x: start.x,
    y: start.y,
    rot: 0,
    hitIds: new Set(),
    life: 0,
    alive: true,
  });
  g.shake = 0.4;
  g.events.push({ k: 'bale', x: start.x, y: start.y });
  return true;
}

function flowDirAt(
  g: Game,
  x: number,
  y: number,
  reverse: boolean,
): { dx: number; dy: number } {
  const { c, r } = worldToCell(g.map, x, y);
  if (!inGrid(g.map, c, r)) return { dx: reverse ? -1 : 1, dy: 0 };
  const curD = g.flow.dist[c][r];
  let bestC = c;
  let bestR = r;
  let bestVal = curD;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dc, dr] of dirs) {
    const nc = c + dc;
    const nr = r + dr;
    if (!inGrid(g.map, nc, nr)) continue;
    const nd = g.flow.dist[nc][nr];
    if (nd >= 9000) continue;
    if (reverse ? nd > bestVal : nd < bestVal) {
      bestVal = nd;
      bestC = nc;
      bestR = nr;
    }
  }
  const tgt = cellCenter(g.map, bestC, bestR);
  const dx = tgt.x - x;
  const dy = tgt.y - y;
  const len = Math.hypot(dx, dy) || 1;
  return { dx: dx / len, dy: dy / len };
}

function isSolid(g: Game, x: number, y: number): boolean {
  const { c, r } = worldToCell(g.map, x, y);
  if (!inGrid(g.map, c, r)) return true;
  return isRock(g.map, c, r) || g.structures.has(tileKey(c, r));
}

function damageFoe(
  g: Game,
  f: Foe,
  rawDmg: number,
  pierceArmor: boolean,
  sourceKey?: string | null,
): void {
  if (!f.alive) return;
  const armorMul = pierceArmor ? 1 : 1 - f.armor;
  const blindMul = f.blind > 0 ? 1.45 : 1;
  const dealt = Math.max(2, rawDmg * armorMul * blindMul);
  f.hp -= dealt;
  f.hitFlash = 1;
  if (dealt >= 42) {
    g.events.push({
      k: 'hit',
      x: f.x,
      y: f.y - 24,
      dmg: Math.round(dealt),
      crit: pierceArmor || blindMul > 1,
    });
  }
  // Iron-Winged Condor Boss Phase Shrieks at 65% & 30% HP!
  if (f.kind === 'condor' && f.hp > 0) {
    const pct = f.hp / f.maxHp;
    const nextPhase = pct <= 0.3 ? 2 : pct <= 0.65 ? 1 : 0;
    if (nextPhase > f.bossPhase) {
      f.bossPhase = nextPhase;
      g.shake = Math.max(g.shake, 0.55);
      g.events.push({ k: 'boss-gale', x: f.x, y: f.y, phase: nextPhase });
      g.banner =
        nextPhase === 1
          ? 'IRON-WINGED CONDOR SHRIEKS! 2 Night Owl escorts dive in — hit [C] Dora Volley!'
          : 'CONDOR FINAL RAGE! Iron Gale slows nearby towers — rally [V] Enzo Slam & focus fire!';
      g.bannerTimer = 4.2;
      // Summon 2 owl escorts flanking the Condor
      for (const dy of [-46, 46]) {
        const owlHp = (58 + g.wave * 8) * (g.endless ? 1.15 : 1);
        g.foes.push({
          id: g.nextId++,
          kind: 'owl',
          air: true,
          x: Math.max(g.map.gridX + 20, f.x - 24),
          y: Math.max(
            g.map.gridY + 24,
            Math.min(g.map.gridY + g.map.rows * g.map.tileH - 24, f.y + dy),
          ),
          kbX: 0,
          kbY: 0,
          hp: owlHp,
          maxHp: owlHp,
          armor: 0,
          speed: 84,
          reward: 18,
          burn: 0,
          slow: 0,
          blind: 0,
          stun: 0,
          hitFlash: 0,
          facing: 1,
          alive: true,
          engagedByEnzo: false,
          bossPhase: 0,
        });
      }
      // Chill nearby towers slightly unless Enzo stunned the Condor
      if (f.stun <= 0) {
        g.structures.forEach((st) => {
          const pt = cellCenter(g.map, st.c, st.r);
          if (Math.hypot(pt.x - f.x, pt.y - f.y) <= 185) {
            st.cd += 0.55;
          }
        });
      }
    }
  }
  if (f.hp <= 0) {
    f.alive = false;
    g.acorns += f.reward;
    g.koCount += 1;
    if (sourceKey) {
      const st = g.structures.get(sourceKey);
      if (st) st.kills += 1;
    }
    g.events.push({
      k: 'ko',
      x: f.x,
      y: f.y,
      reward: f.reward,
      kind: f.kind,
    });
  }
}

function spawnFoe(g: Game, kind: FoeKind, gateIdx: number): void {
  const air = kind === 'owl' || kind === 'condor';
  const spCell = g.map.spawns[gateIdx % g.map.spawns.length];
  const sp = cellCenter(g.map, spCell.c, spCell.r);
  const hpScale = 1 + (g.wave - 1) * 0.14;
  const spec =
    kind === 'fox'
      ? { hp: 54 * hpScale, armor: 0, speed: 86, reward: 15 }
      : kind === 'armadillo'
        ? { hp: 132 * hpScale, armor: 0.42, speed: 55, reward: 24 }
        : kind === 'owl'
          ? { hp: 58 * hpScale, armor: 0, speed: 80, reward: 20 }
          : {
              hp: 1050 + g.map.waves.length * 40,
              armor: 0.2,
              speed: 34,
              reward: 160,
            };

  g.foes.push({
    id: g.nextId++,
    kind,
    air,
    x: sp.x - 10,
    y: sp.y + (nextRng(g) - 0.5) * 14,
    kbX: 0,
    kbY: 0,
    hp: spec.hp,
    maxHp: spec.hp,
    armor: spec.armor,
    speed: spec.speed,
    reward: spec.reward,
    burn: 0,
    slow: 0,
    blind: 0,
    stun: 0,
    hitFlash: 0,
    facing: 1,
    alive: true,
    engagedByEnzo: false,
    bossPhase: 0,
  });
}

export function step(g: Game, dt = DT): void {
  g.events = [];
  if (
    g.paused ||
    g.state === 'TITLE' ||
    g.state === 'VICTORY' ||
    g.state === 'DEFEAT'
  ) {
    return;
  }

  g.timeSeconds += dt;
  g.shake = Math.max(0, g.shake - dt * 2.2);
  g.baleCd = Math.max(0, g.baleCd - dt);
  g.doraInspireTimer = Math.max(0, g.doraInspireTimer - dt);
  g.dora.skillCd = Math.max(0, g.dora.skillCd - dt);
  g.enzo.skillCd = Math.max(0, g.enzo.skillCd - dt);
  if (g.bannerTimer > 0 && g.wave > 0) {
    g.bannerTimer = Math.max(0, g.bannerTimer - dt);
  }

  // 1. Spawn queued wave foes
  if (g.state === 'WAVE' && g.spawnQueue.length > 0) {
    g.waveClock += dt;
    while (g.spawnQueue.length > 0 && g.spawnQueue[0].delay <= g.waveClock) {
      const nxt = g.spawnQueue.shift();
      if (nxt) spawnFoe(g, nxt.kind, nxt.gate);
    }
  }

  // 2. Step RTS Heroes (Dora & Enzo)
  for (const h of [g.dora, g.enzo]) {
    const spd = h.id === 'dora' ? 235 : 175;
    if (h.moving) {
      const dx = h.tx - h.x;
      const dy = h.ty - h.y;
      const d = Math.hypot(dx, dy);
      if (d <= spd * dt + 2) {
        h.x = h.tx;
        h.y = h.ty;
        h.moving = false;
      } else {
        h.x += (dx / d) * spd * dt;
        h.y += (dy / d) * spd * dt;
        h.facing = dx >= 0 ? 1 : -1;
      }
    }
  }

  // Dora fires sniper crossbow bolts even while kiting
  g.dora.cd -= dt;
  if (g.dora.cd <= 0) {
    let best: Foe | null = null;
    let bestD = 255;
    for (const f of g.foes) {
      if (!f.alive) continue;
      const d = Math.hypot(f.x - g.dora.x, f.y - g.dora.y);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    if (best) {
      g.dora.cd = 0.6;
      g.dora.facing = best.x >= g.dora.x ? 1 : -1;
      g.events.push({
        k: 'shoot',
        kind: 'dora-bolt',
        x: g.dora.x,
        y: g.dora.y,
      });
      g.projectiles.push({
        id: g.nextId++,
        kind: 'dora-bolt',
        x: g.dora.x,
        y: g.dora.y - 12,
        sx: g.dora.x,
        sy: g.dora.y - 12,
        tx: best.x,
        ty: best.y - 8,
        t: 0,
        dur: 0.18,
        arcH: 10,
        damage: 24,
        splash: 0,
        burn: 0,
        pierce: 0,
        targetId: best.id,
        sourceKey: null,
        sourceEvo: null,
      });
    }
  }

  // Enzo: body-blocks & brawls ground raiders, drops Dust-Bath Smoke Bombs, repairs walls
  let engaged = 0;
  for (const f of g.foes) {
    f.engagedByEnzo = false;
    if (!f.alive || f.air) continue;
    if (
      !g.enzo.moving &&
      engaged < 3 &&
      Math.hypot(f.x - g.enzo.x, f.y - g.enzo.y) < 52
    ) {
      f.engagedByEnzo = true;
      engaged += 1;
    }
  }
  g.enzo.cd -= dt;
  if (g.enzo.cd <= 0 && engaged > 0) {
    g.enzo.cd = 0.7;
    for (const f of g.foes) {
      if (f.alive && f.engagedByEnzo) {
        g.enzo.facing = f.x >= g.enzo.x ? 1 : -1;
        damageFoe(g, f, 20, true, null);
      }
    }
  }
  g.enzo.smokeCd -= dt;
  if (g.enzo.smokeCd <= 0) {
    const tgt = g.foes.find(
      (f) => f.alive && Math.hypot(f.x - g.enzo.x, f.y - g.enzo.y) <= 135,
    );
    if (tgt) {
      g.enzo.smokeCd = 4.0;
      g.events.push({ k: 'smoke', x: tgt.x, y: tgt.y });
      for (const f of g.foes) {
        if (f.alive && Math.hypot(f.x - tgt.x, f.y - tgt.y) <= 84) {
          f.slow = Math.max(f.slow, 2.8);
          f.blind = Math.max(f.blind, 2.8);
        }
      }
    }
  }
  g.enzo.repairCd -= dt;
  if (g.enzo.repairCd <= 0) {
    g.enzo.repairCd = 0.8;
    g.structures.forEach((st) => {
      if (st.hp < st.maxHp) {
        const pt = cellCenter(g.map, st.c, st.r);
        if (Math.hypot(pt.x - g.enzo.x, pt.y - g.enzo.y) < 115) {
          st.hp = Math.min(st.maxHp, st.hp + 25);
        }
      }
    });
  }

  // 3. Capybara Hot-Spring Aura (slows nearby raiders & buffs nearby rodent towers!)
  const capyAuras: Array<{
    x: number;
    y: number;
    r: number;
    speedBonus: number;
    mire: boolean;
  }> = [];
  g.structures.forEach((st) => {
    if (st.kind !== 'capybara') return;
    const pt = cellCenter(g.map, st.c, st.r);
    const isSpa = st.evo === 'A';
    const isMire = st.evo === 'B';
    const r = isSpa ? 195 : BUILD_DEFS.capybara.range;
    capyAuras.push({
      x: pt.x,
      y: pt.y,
      r,
      speedBonus: isSpa ? 0.55 : 0.35,
      mire: isMire,
    });
    for (const f of g.foes) {
      if (!f.alive || f.air) continue;
      if (Math.hypot(f.x - pt.x, f.y - pt.y) <= r) {
        f.slow = Math.max(f.slow, isMire ? 0.85 : 0.45);
        if (isMire) {
          f.armor = Math.max(0, f.armor - 0.18 * dt);
          f.blind = Math.max(f.blind, 0.35);
        }
      }
    }
  });

  // 4. Rodent Towers fire!
  g.structures.forEach((st, sKey) => {
    if (st.kind === 'wall' || st.kind === 'capybara') return;
    const pt = cellCenter(g.map, st.c, st.r);
    const def = BUILD_DEFS[st.kind];
    const doraNear = Math.hypot(g.dora.x - pt.x, g.dora.y - pt.y) <= 118;
    const enzoNear = Math.hypot(g.enzo.x - pt.x, g.enzo.y - pt.y) <= 118;
    let capyBoost = 0;
    for (const aura of capyAuras) {
      if (Math.hypot(aura.x - pt.x, aura.y - pt.y) <= aura.r) {
        capyBoost = Math.max(capyBoost, aura.speedBonus);
      }
    }

    const range = def.range * (doraNear ? 1.22 : 1);
    const inspireBoost = doraNear && g.doraInspireTimer > 0 ? 0.35 : 0;
    const rateMul = 1 + (enzoNear ? 0.35 : 0) + capyBoost + inspireBoost;
    st.recoil = Math.max(0, st.recoil - dt * 5);
    st.cd -= dt * rateMul;
    if (st.cd > 0) return;

    const inRange = g.foes.filter((f) => {
      if (!f.alive) return false;
      if (st.kind === 'hamster' && f.air) return false;
      if (st.kind === 'gerbil' && f.air && st.evo !== 'B') return false;
      return Math.hypot(f.x - pt.x, f.y - pt.y) <= range;
    });
    if (inRange.length === 0) return;

    // Sort by tower's TargetMode: FIRST (closest to sanctuary), STRONG (highest HP), or AIR (flyers/Condor first)
    const flowDist = (f: Foe) => {
      const fc = worldToCell(g.map, f.x, f.y);
      return inGrid(g.map, fc.c, fc.r) ? g.flow.dist[fc.c][fc.r] : 50;
    };
    inRange.sort((a, b) => {
      if (st.targetMode === 'strong') {
        if (b.hp !== a.hp) return b.hp - a.hp;
        return flowDist(a) - flowDist(b);
      }
      if (st.targetMode === 'air') {
        if (a.air !== b.air) return a.air ? -1 : 1;
        if (a.kind === 'condor' && b.kind !== 'condor') return -1;
        if (b.kind === 'condor' && a.kind !== 'condor') return 1;
        return flowDist(a) - flowDist(b);
      }
      return flowDist(a) - flowDist(b);
    });
    const primary = inRange[0];
    st.facing = primary.x >= pt.x ? 1 : -1;

    if (st.kind === 'chinchilla') {
      const isHarpoon = st.evo === 'A';
      const isRepeater = st.evo === 'B';
      st.cd = isRepeater
        ? def.rate * 0.45
        : isHarpoon
          ? def.rate * 1.12
          : def.rate;
      st.recoil = 1;
      const kind = isHarpoon ? 'harpoon' : 'needle';
      g.events.push({ k: 'shoot', kind, x: pt.x, y: pt.y });
      g.projectiles.push({
        id: g.nextId++,
        kind,
        x: pt.x,
        y: pt.y - 22,
        sx: pt.x,
        sy: pt.y - 22,
        tx: primary.x,
        ty: primary.y - 8,
        t: 0,
        dur: 0.2,
        arcH: 14,
        damage: isHarpoon ? 56 : isRepeater ? 22 : def.damage,
        splash: 0,
        burn: 0,
        pierce: isHarpoon ? 3 : 0,
        targetId: primary.id,
        sourceKey: sKey,
        sourceEvo: st.evo,
      });
    } else if (st.kind === 'hamster') {
      st.cd = st.evo === 'A' ? 1.65 : st.evo === 'B' ? 1.8 : def.rate;
      st.recoil = 1;
      const kind = st.evo === 'B' ? 'sunburst' : 'mortar';
      g.events.push({ k: 'shoot', kind, x: pt.x, y: pt.y });
      g.projectiles.push({
        id: g.nextId++,
        kind,
        x: pt.x,
        y: pt.y - 24,
        sx: pt.x,
        sy: pt.y - 24,
        tx: primary.x,
        ty: primary.y,
        t: 0,
        dur: 0.46,
        arcH: 88,
        damage: st.evo === 'B' ? 84 : st.evo === 'A' ? 50 : def.damage,
        splash: st.evo === 'B' ? 115 : st.evo === 'A' ? 92 : 76,
        burn: st.evo === 'A' ? 4.5 : 2.5,
        pierce: 0,
        targetId: primary.id,
        sourceKey: sKey,
        sourceEvo: st.evo,
      });
    } else if (st.kind === 'gerbil') {
      const isTurbo = st.evo === 'A';
      const isVolcanic = st.evo === 'B';
      st.cd = isTurbo ? 1.48 : isVolcanic ? 1.75 : def.rate;
      st.recoil = 1;
      g.events.push({
        k: 'gust',
        x: pt.x,
        y: pt.y,
        tx: primary.x,
        ty: primary.y,
        volcanic: isVolcanic,
      });
      const targets = inRange.slice(0, isTurbo ? 4 : isVolcanic ? 6 : 2);
      for (const tgt of targets) {
        if (isVolcanic) {
          tgt.slow = Math.max(tgt.slow, 3.6);
          tgt.blind = Math.max(tgt.blind, 3.6);
          tgt.armor = Math.max(0, tgt.armor - 0.16);
          damageFoe(g, tgt, 22, true, sKey);
        } else {
          const rev = flowDirAt(g, tgt.x, tgt.y, true);
          const force = isTurbo ? 380 : 250;
          tgt.kbX = rev.dx * force;
          tgt.kbY = rev.dy * force;
          tgt.slow = Math.max(tgt.slow, 1.5);
          g.knockbacks += 1;
          damageFoe(g, tgt, isTurbo ? 24 : def.damage, true, sKey);
        }
      }
    } else if (st.kind === 'guineapig') {
      const isChoir = st.evo === 'A';
      const isGong = st.evo === 'B';
      st.cd = isChoir ? 1.18 : isGong ? 1.7 : def.rate;
      st.recoil = 1;
      g.events.push({ k: 'wheek', x: pt.x, y: pt.y, gong: isGong });

      const maxJumps = isChoir ? 7 : isGong ? 5 : 4;
      const jumpR = isChoir ? 195 : 158;
      const hit = new Set<number>();
      const pts: Array<{ x: number; y: number }> = [{ x: pt.x, y: pt.y - 28 }];
      let curr: Foe | null = primary;
      for (let j = 0; j < maxJumps && curr; j++) {
        hit.add(curr.id);
        pts.push({ x: curr.x, y: curr.y - 10 });
        if (isGong) {
          curr.armor = Math.max(0, curr.armor - 0.25);
          curr.stun = Math.max(curr.stun, 1.0);
        }
        damageFoe(g, curr, isChoir ? 40 : isGong ? 44 : def.damage, true, sKey);
        let nxt: Foe | null = null;
        let bestD = jumpR;
        for (const cand of g.foes) {
          if (!cand.alive || hit.has(cand.id)) continue;
          const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
          if (d < bestD) {
            bestD = d;
            nxt = cand;
          }
        }
        curr = nxt;
      }
      g.bolts.push({
        pts,
        life: 0,
        maxLife: 0.28,
        color: isGong ? '#ffe066' : '#7cf3ff',
      });
    }
  });

  // 5. Step projectiles
  for (let i = g.projectiles.length - 1; i >= 0; i--) {
    const p = g.projectiles[i];
    p.t += dt / p.dur;
    if (p.t < 0) continue;
    const target = g.foes.find((f) => f.id === p.targetId && f.alive);
    if (target && p.kind !== 'mortar' && p.kind !== 'sunburst') {
      p.tx = target.x;
      p.ty = target.y - 8;
    }
    const u = Math.min(1, p.t);
    p.x = p.sx + (p.tx - p.sx) * u;
    p.y = p.sy + (p.ty - p.sy) * u - Math.sin(u * Math.PI) * p.arcH;

    if (p.t >= 1) {
      if (p.kind === 'mortar' || p.kind === 'sunburst') {
        g.events.push({ k: 'boom', x: p.tx, y: p.ty, radius: p.splash });
        for (const f of g.foes) {
          if (!f.alive || f.air) continue;
          if (Math.hypot(f.x - p.tx, f.y - p.ty) <= p.splash) {
            damageFoe(g, f, p.damage, p.kind === 'sunburst', p.sourceKey);
            f.burn = Math.max(f.burn, p.burn);
          }
        }
        const isNapalm = p.sourceEvo === 'A';
        g.saps.push({
          x: p.tx,
          y: p.ty,
          r: isNapalm ? 60 : 42,
          life: 0,
          maxLife: isNapalm ? 5.5 : 3.6,
        });
      } else if (target) {
        damageFoe(g, target, p.damage, p.kind === 'harpoon', p.sourceKey);
        if (p.pierce > 0) {
          let left = p.pierce - 1;
          for (const other of g.foes) {
            if (
              left <= 0 ||
              !other.alive ||
              other.id === target.id ||
              other.air !== target.air
            ) {
              continue;
            }
            if (Math.hypot(other.x - target.x, other.y - target.y) < 76) {
              damageFoe(g, other, p.damage * 0.85, true, p.sourceKey);
              left -= 1;
            }
          }
        }
      }
      g.projectiles.splice(i, 1);
    }
  }

  // 6. Step Sap Pools
  for (let i = g.saps.length - 1; i >= 0; i--) {
    const s = g.saps[i];
    s.life += dt;
    if (s.life >= s.maxLife) {
      g.saps.splice(i, 1);
      continue;
    }
    for (const f of g.foes) {
      if (!f.alive || f.air) continue;
      if (Math.hypot(f.x - s.x, f.y - s.y) <= s.r) {
        f.slow = Math.max(f.slow, 0.5);
        f.burn = Math.max(f.burn, 1.2);
      }
    }
  }

  // 7. Step Reverse-Maze Burning Hay-Bale Boulders
  for (let i = g.boulders.length - 1; i >= 0; i--) {
    const b = g.boulders[i];
    b.life += dt;
    b.rot -= 10 * dt;
    const rev = flowDirAt(g, b.x, b.y, true);
    b.x += rev.dx * 270 * dt;
    b.y += rev.dy * 270 * dt;
    const bc = worldToCell(g.map, b.x, b.y);
    if (b.life > 12 || bc.c <= 0) {
      g.boulders.splice(i, 1);
      continue;
    }
    for (const f of g.foes) {
      if (!f.alive || f.air || b.hitIds.has(f.id)) continue;
      if (Math.hypot(f.x - b.x, f.y - b.y) <= 46) {
        b.hitIds.add(f.id);
        f.burn = Math.max(f.burn, 3.5);
        f.kbX = rev.dx * 220;
        f.kbY = rev.dy * 220;
        damageFoe(g, f, 95, true, null);
      }
    }
  }

  // 8. Step Foes along Live Flow-Field (or Air Line)
  const goalCenter = cellCenter(
    g.map,
    g.map.goals[0].c,
    (g.map.goals[0].r + g.map.goals[g.map.goals.length - 1].r) * 0.5,
  );
  for (let i = g.foes.length - 1; i >= 0; i--) {
    const f = g.foes[i];
    if (!f.alive) {
      g.foes.splice(i, 1);
      continue;
    }
    f.hitFlash = Math.max(0, f.hitFlash - dt * 5);
    f.slow = Math.max(0, f.slow - dt);
    f.blind = Math.max(0, f.blind - dt);
    f.stun = Math.max(0, f.stun - dt);
    if (f.burn > 0) {
      f.burn = Math.max(0, f.burn - dt);
      damageFoe(g, f, 15 * dt, true, null);
      if (!f.alive) continue;
    }

    if (Math.hypot(f.kbX, f.kbY) > 6) {
      const nx = f.x + f.kbX * dt;
      const ny = f.y + f.kbY * dt;
      if (f.air || !isSolid(g, nx, f.y)) f.x = nx;
      if (f.air || !isSolid(g, f.x, ny)) f.y = ny;
      f.kbX *= Math.max(0, 1 - dt * 4.5);
      f.kbY *= Math.max(0, 1 - dt * 4.5);
    } else if (f.stun <= 0 && !f.engagedByEnzo) {
      const slowMul = f.slow > 0 ? 0.48 : 1;
      const spd = f.speed * slowMul;
      if (f.air) {
        const dx = goalCenter.x - f.x;
        const dy = goalCenter.y - f.y;
        const len = Math.hypot(dx, dy) || 1;
        f.x += (dx / len) * spd * dt;
        f.y += (dy / len) * spd * dt;
        f.facing = dx >= 0 ? 1 : -1;
      } else {
        const dir = flowDirAt(g, f.x, f.y, false);
        const nx = f.x + dir.dx * spd * dt;
        const ny = f.y + dir.dy * spd * dt;
        if (!isSolid(g, nx, f.y)) f.x = nx;
        if (!isSolid(g, f.x, ny)) f.y = ny;
        if (Math.abs(dir.dx) > 0.15) f.facing = dir.dx >= 0 ? 1 : -1;
      }
    }

    const fc = worldToCell(g.map, f.x, f.y);
    const inGoal = g.map.goals.some((gl) => gl.c === fc.c && gl.r === fc.r);
    if (inGoal || Math.hypot(f.x - goalCenter.x, f.y - goalCenter.y) < 30) {
      f.alive = false;
      const cost = f.kind === 'condor' ? 8 : f.kind === 'armadillo' ? 2 : 1;
      g.lives = Math.max(0, g.lives - cost);
      g.shake = 0.5;
      g.events.push({ k: 'breach', x: goalCenter.x, y: goalCenter.y, cost });
      if (g.lives <= 0) {
        g.state = 'DEFEAT';
        g.banner = 'The Lantern Sanctuary fell — try a longer switchback maze!';
        g.bannerTimer = 99;
        g.events.push({ k: 'defeat' });
      }
    }
  }

  // 9. Wave Completion & Victory
  if (g.state === 'WAVE' && g.spawnQueue.length === 0 && g.foes.length === 0) {
    if (!g.endless && g.wave >= g.map.waves.length) {
      g.state = 'VICTORY';
      const stars = g.lives >= 13 ? 3 : g.lives >= 8 ? 2 : 1;
      g.banner = `VICTORY! ${g.map.name} defended with ${stars}★!`;
      g.bannerTimer = 99;
      g.events.push({ k: 'victory', stars });
    } else {
      const bonus = g.endless ? 45 + Math.min(40, g.wave * 2) : 40;
      g.state = 'READY';
      g.acorns += bonus;
      g.banner = g.endless
        ? `Endless Wave ${g.wave} Cleared! +${bonus} Acorns — brace for Wave ${g.wave + 1}!`
        : `Wave ${g.wave} Cleared! +${bonus} Acorns — expand your maze or call Wave ${g.wave + 1}!`;
      g.bannerTimer = 5;
      g.events.push({ k: 'wave-clear', wave: g.wave, bonus });
    }
  }

  // 10. Bolt decay
  for (let i = g.bolts.length - 1; i >= 0; i--) {
    g.bolts[i].life += dt;
    if (g.bolts[i].life >= g.bolts[i].maxLife) g.bolts.splice(i, 1);
  }
}
