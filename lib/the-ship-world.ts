// The Ship: Marina Bay Sands — the world. Thirty-one single-screen rooms in seven areas, each room a 32×18 grid of
// 40 px tiles (a 1280×720 screen). Rooms in the hotel areas have two maps: the hotel as built, and the ship once its
// area wakes ("the peel"). The airborne rooms are ship-only. Pure data, no DOM; lib/the-ship-game.ts reads it.
//
// Tiles:  .  empty      #  solid        =  thin ledge (jump up through, Down+Space drops)   H  ladder
//         w  deep water ^  torn plate / broken glass (hurts)   r  trolley rail   c  gondola cable   o  mooring ring
// Things (the cell itself is empty unless said): T trolley at rest (also rail)  g gondola at rest (also cable)
//         D hatch (solid until Enzo opens it)  G sluice gate (solid until its valve turns)  V valve  E breaker/peel machine
//         B bell (saves, heals)  k kaya toast  h tiffin carrier (one more heart)  i sign  ! the area's item  @ new-game start
//         m housekeeping cart  d hull drone  u gull  n mooring-line snake  X the boss
// Room edges: an open edge cell is an exit to the neighbouring room on the map grid (same region). An open bottom edge
// with no room below is a drop into the sky or the bay: you land back on the last ledge.

export const TILE = 40, COLS = 32, ROWS = 18, W = COLS * TILE, H = ROWS * TILE;
export type AreaId = 'shoppes' | 't1' | 't2' | 't3' | 'sky' | 'hull' | 'bow';
export type Ability = 'trolley' | 'gondola' | 'dive' | 'line';
export type BossId = 'keeper' | 'crane' | 'motor' | 'bridge' | 'winch';
export type Region = 'main' | 'air';
export type Side = 'L' | 'R' | 'U' | 'D';

export interface Area { id: AreaId; name: string; short: string; verb: string; boss?: BossId; item?: Ability; shipOnly?: boolean }
export const AREAS: Area[] = [
  { id: 'shoppes', name: 'The Shoppes canal', short: 'Shoppes', verb: "Enzo's spanner: valves and hatches" },
  { id: 't1', name: 'Tower 1', short: 'Tower 1', verb: "Dora's suitcase: housekeeping robots", boss: 'keeper', item: 'trolley' },
  { id: 't2', name: 'Tower 2', short: 'Tower 2', verb: 'The luggage-trolley rail ride', boss: 'crane', item: 'gondola' },
  { id: 't3', name: 'Tower 3', short: 'Tower 3', verb: 'The window-cleaning gondola', boss: 'motor' },
  { id: 'sky', name: 'The SkyPark', short: 'SkyPark', verb: 'The infinity-pool dive', boss: 'bridge', item: 'dive' },
  { id: 'hull', name: 'The hull, 200 m up', short: 'Hull', verb: "Dora's line launcher", shipOnly: true, item: 'line' },
  { id: 'bow', name: 'The bow', short: 'Bow', verb: 'Everything at once', boss: 'winch', shipOnly: true },
];
export const AREA = Object.fromEntries(AREAS.map((a) => [a.id, a])) as Record<AreaId, Area>;

export const ABILITY_INFO: Record<Ability, { name: string; img: string; how: string }> = {
  trolley: { name: 'Trolley key', img: 'key', how: 'Stand by a luggage trolley on its rail and press X: it carries you to the other end. Space jumps off.' },
  gondola: { name: 'Gondola harness', img: 'harness', how: 'Stand in a window-cleaning gondola and press X: it rides its cable to the other end. Space jumps off.' },
  dive: { name: 'Pool goggles', img: 'goggles', how: 'Deep water is yours now: the arrows swim in any direction, and Space at the surface jumps out.' },
  line: { name: 'Line launcher', img: 'launcher', how: "Dora only. Near a hazard-striped mooring ring, X fires the line and pulls her up to it. From the ring, X again reaches the next one; Space jumps off; Down lets go." },
};

export interface RoomDef {
  id: string; area: AreaId; name: string;
  at: [number, number]; region?: Region;          // where it sits on the map (hotel state, or always for ship-only rooms)
  atShip?: [number, number]; regionShip?: Region; // the SkyPark moves to the air map once the ship lifts off
  hotel?: string[]; ship?: string[];
  signs?: string[]; signsShip?: string[];
  item?: Ability; itemShip?: Ability;
  boss?: BossId;
  outside?: boolean;                               // open sky: drawn without a ceiling frame
  link?: Partial<Record<Side, string>>; linkShip?: Partial<Record<Side, string>>; // exits off the map grid
}

const SKY = '................................';
const rep = (s: string, n: number) => Array.from({ length: n }, () => s);
const FLOOR = '################################';

const T1D = (e: string) => [
  '#########H######################',
  ...rep('#........H.....................#', 5),
  '#....========..................#',
  '#..............................#',
  '#...........======.............#',
  '#...............................',
  '#...............=====...........',
  `#.......................${e}...B...`,
  '#...................############',
  '#...................############',
  '#................==.############',
  '#....k..............############',
  FLOOR, FLOOR,
];
const T2A = [
  FLOOR,
  ...rep('#..............................#', 5),
  '#...............................',
  '#...............................',
  '#................Trrrrrrrrrrr...',
  '..........................######',
  '.................===......######',
  '.i.Trrrrrrrrrrrr..........######',
  ...rep('#####........####.........######', 4),
  '#####^^^^^^^^####^^^^^^^^^######',
  FLOOR,
];

const T3A = [
  FLOOR,
  ...rep('#...............................', 3),
  '#..............ccccccccccccccc..',
  '#..............c................',
  '#..............c................',
  '#..............c...........#####',
  '#........u.....c...........#####',
  '..gccccccccccccc...........#####',
  '...........................#####',
  '...........................#####',
  ...rep('####.......................#####', 4),
  '####^^^^^^^^^^^^^^^^^^^^^^^#####',
  FLOOR,
];

export const ROOMS: RoomDef[] = [
  /* ───────────── The Shoppes canal (start). One verb: Enzo's spanner. No enemies. ───────────── */
  {
    id: 's1', area: 'shoppes', name: 'Canal landing', at: [0, 9],
    hotel: [
      FLOOR,
      ...rep('#..............................#', 11),
      '#.....................k........#',
      '#...................=====.......',
      '#.............##................',
      '#..@.B..i.....##................',
      FLOOR, FLOOR,
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 4),
      '#...................h..........#',
      '#.................==========H..#',
      ...rep('#...........................H..#', 5),
      '#.....................k.....H..#',
      '#...................=====...H...',
      '#.............##............H...',
      '#..@.B..i.....##............H...',
      FLOOR, FLOOR,
    ],
    signs: ['Arrows or WASD walk. Space jumps; hold it to jump higher. Down + Space drops through a thin ledge.'],
    signsShip: ['The landing is ship steel now. A ladder goes up to a catwalk that was never there before.'],
  },
  {
    id: 's2', area: 'shoppes', name: 'The sluice', at: [1, 9],
    hotel: [
      FLOOR,
      ...rep('#.................#............#', 11),
      '#.................#.......k....#',
      '..................G....=====....',
      '....i...V.........G.............',
      '..................G.............',
      FLOOR, FLOOR,
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 7),
      '#.............k................#',
      '#.........==========H..........#',
      ...rep('#...................H..........#', 3),
      '....................H..=====....',
      '....i...V...........H...........',
      '....................H...........',
      FLOOR, FLOOR,
    ],
    signs: ["A valve, and a shut sluice gate. Valves are Enzo's job: Tab swaps to him, then X turns it."],
    signsShip: ['The sluice gate rusted away when the skin peeled. A ladder leads up to a catwalk.'],
  },
  {
    id: 's3', area: 'shoppes', name: 'Under the Rain Oculus', at: [2, 9],
    hotel: [
      FLOOR,
      ...rep('#...........................#..#', 8),
      '#...........................D...',
      '#...........................D...',
      '#.........i...==..==........D...',
      '#.......###wwwwwwwwwww##########',
      '........###wwwwwwwwwww##########',
      '......#####wwwwwwwwwww##########',
      '......#####wwwwwwwwwww##########',
      '###########wwwwwhwwwww##########',
      FLOOR,
    ],
    ship: [
      FLOOR,
      ...rep('#...........................#..#', 8),
      '#...........................D...',
      '#...........................D...',
      '#.........i..========.......D...',
      '#.......###wwwwwwwwwww##########',
      '........###wwwwwwwwwww##########',
      '......#####wwwwwwwwwww##########',
      '......#####wwwwwwwwwww##########',
      '###########wwwwwhwwwww##########',
      FLOOR,
    ],
    signs: ['The pool under the Rain Oculus is far too deep to swim down. Something glints at the bottom.'],
    signsShip: ['The pool is a flooded bilge now, still too deep without a proper dive. Something glints at the bottom.'],
  },
  {
    id: 's4', area: 'shoppes', name: 'The pump room', at: [3, 9],
    hotel: [
      FLOOR,
      ...rep('#..............................#', 8),
      '...............................#',
      '...............................#',
      '....B.............i...E........#',
      ...rep(FLOOR, 6),
    ],
    ship: [
      '###########################H####',
      ...rep('#..........................H...#', 8),
      '...........................H...#',
      '...........................H...#',
      '....B.............i...E....H...#',
      ...rep(FLOOR, 6),
    ],
    signs: ["The canal's bilge pump. Its big valve hasn't turned since the day the hotel opened."],
    signsShip: ['The pump is awake. A ladder climbs into Tower 1 where the ceiling used to be.'],
  },

  /* ───────────── Tower 1. New: housekeeping robots and Dora's suitcase. Boss: the head housekeeper. ───────────── */
  {
    id: 't1a', area: 't1', name: 'Service lobby', at: [3, 8],
    hotel: [
      '####H###########################',
      ...rep('#...H..........................#', 11),
      '#...H......k...................#',
      '....H.....====.................#',
      '....H..........................#',
      '....H.........m.........i......#',
      '###########################H####',
      '###########################H####',
    ],
    ship: [
      '####H###########################',
      ...rep('#...H..........................#', 11),
      '#...H......k...................#',
      '....H.....####.................#',
      '....H..........................#',
      '....H.........d.........i......#',
      '###########################H####',
      '###########################H####',
    ],
    signs: ["Housekeeping robots! Dora swings her suitcase with X. Enzo's spanner works too, a little shorter."],
    signsShip: ['Hull drones take two hits. Watch the lamp: it brightens just before one lunges.'],
  },
  {
    id: 't1b', area: 't1', name: 'Guest room 2301', at: [2, 8],
    hotel: [
      FLOOR,
      ...rep('#..............................#', 7),
      '#.......k......................#',
      '#.....====.....................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.......======..................',
      '#...............................',
      '#......................m........',
      FLOOR, FLOOR,
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 11),
      '#.hrrrrrrrrrrrrrrrrrrrrrrrT....#',
      '######..................######..',
      '######.......................==.',
      '######^^^^^^^^^^^^^^^^.....d....',
      FLOOR, FLOOR,
    ],
    signsShip: [],
  },
  {
    id: 't1c', area: 't1', name: 'Corridor 23', at: [3, 7],
    hotel: [
      FLOOR,
      ...rep('#..............................#', 8),
      '...............................#',
      '...............................#',
      '.........m.....................#',
      '########################.......#',
      '#..............................#',
      '#........................===...#',
      '#..........m...................#',
      '####H###########################',
      '####H###########################',
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 8),
      '................................',
      '................................',
      '......i..d..Trrrrrrrrrrrrrrrrr..',
      '####H#########..............####',
      '#...H..........................#',
      '#...H..........................#',
      '#...H.......^^^^^^^^^^^^^^^^^^.#',
      '####H###########################',
      '####H###########################',
    ],
    signs: [],
    signsShip: ['A cargo rail where the corridor floor was. The trolley key fits: stand by the trolley and press X.'],
  },
  {
    id: 't1d', area: 't1', name: 'Laundry', at: [2, 7],
    hotel: T1D('m'),
    ship: T1D('d'),
  },
  {
    id: 't1e', area: 't1', name: 'Housekeeping', at: [2, 6], boss: 'keeper', item: 'trolley',
    hotel: [
      FLOOR,
      ...rep('#..............................#', 9),
      '#............======............#',
      '#..............................#',
      '#..............................#',
      '#=====....................=====#',
      '#..............................#',
      '#.....................X......E.#',
      '#########H######################',
      '#########H######################',
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 9),
      '#............======............#',
      '#..............................#',
      '#..............................#',
      '#=====....................=====#',
      '#..............................#',
      '#............................E.#',
      '#########H######################',
      '#########H######################',
    ],
    signsShip: [],
  },

  /* ───────────── Tower 2. New: the luggage-trolley rail ride. Boss: the window-cleaning crane. ───────────── */
  {
    id: 't2a', area: 't2', name: 'Rail gallery', at: [4, 7],
    hotel: T2A,
    ship: T2A,
    signs: ['Two rails, two trolleys. Ride one, climb to the next, ride again. A trolley always comes to the end nearer you.'],
  },
  {
    id: 't2b', area: 't2', name: 'Grand atrium', at: [5, 7],
    hotel: [
      '##########################H#####',
      ...rep('#.........................H....#', 5),
      '..........................H....#',
      '..........................H....#',
      '..........................H....#',
      '######....................H....#',
      '######....................H....#',
      '######...===..............H....#',
      '######....................H....#',
      '######.===................H....#',
      '######....................H....#',
      '######.......m........m...H....#',
      '##########H#####################',
      '##########H#####################',
    ],
    ship: [
      '##########################H#####',
      ...rep('#.........................H....#', 5),
      '..........................H....#',
      '..........................H....#',
      '..........................H....#',
      '######....................H....#',
      '######....................H....#',
      '######...===..............H....#',
      '######....................H....#',
      '######.===................H....#',
      '######....................H....#',
      '######.......d........d...H....#',
      '##########H#####################',
      '##########H#####################',
    ],
  },
  {
    id: 't2c', area: 't2', name: 'Lower lobby', at: [5, 8],
    hotel: [
      '##########H#####################',
      ...rep('#.........H....................#', 11),
      '#.........H.Trrrrrrrrrrrrrrrrrh#',
      '#.........H.##..............####',
      '#.........H....................#',
      '#....k....H....^^^^^^^^^^^^^^^.#',
      FLOOR, FLOOR,
    ],
    ship: [
      '##########H#####################',
      ...rep('#.........H....................#', 11),
      '#.........H.Trrrrrrrrrrrrrrrrrh#',
      '#.........H.##..............####',
      '#.........H....................#',
      '#....k....H....^^^^^^^^^^^^^^^.#',
      FLOOR, FLOOR,
    ],
  },
  {
    id: 't2d', area: 't2', name: 'Upper atrium', at: [5, 6],
    hotel: [
      FLOOR,
      ...rep('#..............................#', 10),
      '#..........k...................#',
      '#.......======.................#',
      '...............................#',
      '...............................#',
      '....m.......B..........m.......#',
      '##########################H#####',
      '##########################H#####',
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 8),
      '#...............................',
      '#...............................',
      '#..........k....................',
      '#.......======............H#####',
      '..........................H#####',
      '..........................H#####',
      '....d.......B.......d.....H#####',
      '##########################H#####',
      '##########################H#####',
    ],
    signsShip: [],
  },
  {
    id: 't2e', area: 't2', name: 'Facade terrace', at: [4, 6], boss: 'crane', item: 'gondola', outside: true,
    hotel: [
      FLOOR,
      ...rep('#..............................#', 12),
      '#...............................',
      '#...............................',
      '#.E.........X...................',
      FLOOR, FLOOR,
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 12),
      '#...............................',
      '#...............................',
      '#.E.............................',
      FLOOR, FLOOR,
    ],
  },

  /* ───────────── Tower 3. New: the window-cleaning gondola. Boss: the lift motor. ───────────── */
  {
    id: 't3a', area: 't3', name: 'Between the towers', at: [6, 6], outside: true,
    hotel: T3A,
    ship: T3A,
    signs: [],
  },
  {
    id: 't3b', area: 't3', name: 'Tower 3 facade', at: [7, 6], outside: true,
    hotel: [
      '###########################H####',
      '....................#......H...#',
      '....................#......H...#',
      '....................#......H...#',
      '...gcccccccccccccc..#......H...#',
      '....................D......H...#',
      '....................D..B...H...#',
      '#####..........######======H===#',
      '#####...............#......H...#',
      '#####.....u.........#......H...#',
      ...rep('#####...............#......H...#', 5),
      '#####^^^^^^^^^^^^^^^#......H...#',
      '###########################H####',
      '###########################H####',
    ],
    ship: [
      '###########################H####',
      '....................#......H...#',
      '....................#......H...#',
      '....................#......H...#',
      '...gcccccccccccccc..#......H...#',
      '....................D......H...#',
      '....................D..B...H...#',
      '#####..........######======H===#',
      '#####...............#......H...#',
      '#####.....u.........#......H...#',
      ...rep('#####...............#......H...#', 5),
      '#####^^^^^^^^^^^^^^^#......H...#',
      '###########################H####',
      '###########################H####',
    ],
  },
  {
    id: 't3c', area: 't3', name: 'Lift lobby', at: [7, 7],
    hotel: [
      '###########################H####',
      ...rep('#..........................H...#', 8),
      '...........................H...#',
      '...........................H...#',
      '..............k............H...#',
      '######.....=======.........H...#',
      '######.....................H...#',
      '######..====...............H...#',
      '######..........m..........H...#',
      FLOOR, FLOOR,
    ],
    ship: [
      '###########################H####',
      ...rep('#..........................H...#', 8),
      '...........................H...#',
      '...........................H...#',
      '..............k............H...#',
      '######.....=======.........H...#',
      '######.....................H...#',
      '######..====...............H...#',
      '######..........d..........H...#',
      FLOOR, FLOOR,
    ],
  },
  {
    id: 't3d', area: 't3', name: 'Plant room', at: [6, 7],
    hotel: [
      FLOOR,
      ...rep('#..............................#', 8),
      '#...............................',
      '#...............................',
      '#...................i...........',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwhwwwwwwww###############',
      FLOOR,
    ],
    ship: [
      FLOOR,
      ...rep('#..............................#', 8),
      '#...............................',
      '#...............................',
      '#...................i...........',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwwwwwwwwww###############',
      '###wwwwwhwwwwwwww###############',
      FLOOR,
    ],
    signs: ['The chiller tank flooded long ago. Too deep to swim down without a proper dive.'],
    signsShip: ['The chiller tank flooded long ago. Too deep to swim down without a proper dive.'],
  },
  {
    id: 't3e', area: 't3', name: 'Lift motor room', at: [7, 5], boss: 'motor',
    hotel: [
      FLOOR,
      ...rep('#..............................#', 14),
      '#...X........................E.#',
      '###########################H####',
      '###########################H####',
    ],
    ship: [
      '###############H################',
      ...rep('#..............H...............#', 14),
      '#..............H.............E.#',
      '###########################H####',
      '###########################H####',
    ],
    signsShip: [],
  },

  /* ───────────── The SkyPark. New: the infinity-pool dive. Boss: the bridge waking up. Its ship state is airborne. ── */
  {
    id: 'p1', area: 'sky', name: 'SkyPark north deck', at: [7, 4], atShip: [5, 0], regionShip: 'air', outside: true, linkShip: { D: 'h1' },
    hotel: [
      ...rep(SKY.slice(0, 31) + '#', 4),
      '..........u....................#',
      ...rep(SKY.slice(0, 31) + '#', 3),
      '.......................=====...#',
      '...............................#',
      '...............................#',
      '.....k..........B..............#',
      '###############H################',
      ...rep('###############H################', 5),
    ],
    ship: [
      ...rep(SKY.slice(0, 31) + '#', 4),
      '..........u....................#',
      ...rep(SKY.slice(0, 31) + '#', 3),
      '.......................=====...#',
      '...............................#',
      '...............................#',
      '.....k.......i..B..............#',
      '###############H################',
      ...rep('###############H################', 5),
    ],
    signs: [],
    signsShip: ['The stern. The hatch drops onto the hull, outside, two hundred metres over the bay.'],
  },
  {
    id: 'p2', area: 'sky', name: 'The infinity pool', at: [6, 4], atShip: [4, 0], regionShip: 'air', item: 'dive', outside: true,
    hotel: [
      '............#...................',
      ...rep('............#...................', 10),
      '............#...............!...',
      '###wwwwwwwww#wwwwwwwwwwww#######',
      '###wwwwwwwww#wwwwwwwwwwww#######',
      '###wwwwwwwwwwwwwwwwwwwwww#######',
      '###wwwwwwwwwwwwwwwwwwwwww#######',
      '###wwwwwwwwwwwwwwwwwwwwww#######',
      FLOOR,
    ],
    ship: [
      SKY, SKY,
      '...........o......o.............',
      SKY,
      '............#...................',
      '.....o......#...................',
      '............#...................',
      '............#...................',
      '............#...................',
      '............#...................',
      '............#...................',
      '............#...........n.......',
      '###wwwwwwwww#wwwwwwwwwwww#######',
      '###wwwwwwwww#wwwwwwwwwwww#######',
      '###wwwwwwwww#wwwwwwwwwwww#######',
      '###wwwwwwwww#wwwwwwwwwwww#######',
      '###wwwwwwwww#wwwwwwwwwwww#######',
      FLOOR,
    ],
    signs: [],
  },
  {
    id: 'p3', area: 'sky', name: 'Pool deep end', at: [5, 4], atShip: [3, 0], regionShip: 'air', outside: true,
    hotel: [
      ...rep('...............#................', 11),
      '...k...........#................',
      '#####wwwwwwwwww#wwwwwwwwww######',
      '#####wwwwwwwwww#wwwwwwwwww######',
      '#####wwwwwwwwww#wwwwwwwwww######',
      '#####wwwwwwwwwwwwwwwwwwwww######',
      '#####wwwwwwwwwwwwwwwwwwwww######',
      FLOOR,
    ],
    ship: [
      ...rep('...............#................', 11),
      '...k...........#............d...',
      '#####wwwwwwwwww#wwwwwwwwww######',
      '#####wwwwwwwwww#wwwwwwwwww######',
      '#####wwwwwwwwww#wwwwwwwwww######',
      '#####wwwwwwwwwwwwwwwwwwwww######',
      '#####wwwwwwwwwwwwwwwwwwwww######',
      FLOOR,
    ],
  },
  {
    id: 'p4', area: 'sky', name: 'SkyPark gardens', at: [4, 4], atShip: [2, 0], regionShip: 'air', outside: true,
    hotel: [
      SKY, SKY, SKY, SKY,
      '..........u.....................',
      SKY,
      '......=====.........=====.......',
      SKY, SKY,
      '..............=====.............',
      SKY,
      '....k.............B.......m.....',
      ...rep(FLOOR, 6),
    ],
    ship: [
      SKY, SKY, SKY, SKY,
      '..........u.....................',
      SKY,
      '............o......o............',
      SKY, SKY, SKY, SKY,
      '....d......................d....',
      '########...............#########',
      ...rep('########...............#########', 5),
    ],
    signsShip: [],
  },
  {
    id: 'p5', area: 'sky', name: 'Observation deck', at: [3, 4], atShip: [1, 0], regionShip: 'air', boss: 'bridge', itemShip: 'line', outside: true,
    hotel: [
      ...rep('###.............................', 9),
      '###......====.......====........',
      '###.............................',
      '###....X.................E......',
      ...rep(FLOOR, 6),
    ],
    ship: [
      ...rep('###.............................', 5),
      '###.................o.....k.....',
      '###....................======...',
      '###.............................',
      '###.............................',
      '###.............................',
      '###.............................',
      '###........B..!.................',
      ...rep(FLOOR, 6),
    ],
    signsShip: [],
  },

  /* ───────────── The hull, outside, in the air. New: the line launcher. Side edges are open sky, floors at the ends. ── */
  {
    id: 'h1', area: 'hull', name: 'Stern hull', at: [5, 2], region: 'air', outside: true, link: { U: 'p1' },
    ship: [
      '###############H################',
      ...rep('...............H...............#', 7),
      '........o......H...............#',
      '.............========..........#',
      ...rep('...............................#', 3),
      '..........................u....#',
      '...............................#',
      '...i...........................#',
      '#######........................#',
      '#######........................#',
    ],
    signs: ['Two hundred metres up. Near a striped mooring ring, X fires the line. Fall, and you land back on the last ledge.'],
  },
  {
    id: 'h2', area: 'hull', name: 'Under the overhang', at: [4, 2], region: 'air', outside: true,
    ship: [
      FLOOR,
      SKY, SKY, SKY, SKY,
      '...............u................',
      SKY, SKY, SKY,
      '...........o.......o............',
      SKY, SKY, SKY, SKY, SKY,
      '...n............................',
      '########................########',
      '########................########',
    ],
  },
  {
    id: 'h3', area: 'hull', name: 'Mooring deck', at: [3, 2], region: 'air', outside: true,
    ship: [
      FLOOR,
      SKY, SKY, SKY,
      '....cccccccccccccccccccccccc....',
      ...rep('....c......................c....', 8),
      '....c......................g....',
      SKY,
      '..B.......................d.....',
      '#######..................#######',
      '#######..................#######',
    ],
  },
  {
    id: 'h4', area: 'hull', name: 'Anchor chain', at: [2, 2], region: 'air', outside: true,
    ship: [
      FLOOR,
      SKY, SKY, SKY,
      '...........u....................',
      SKY, SKY, SKY,
      '.........o............o.........',
      SKY, SKY,
      '...............n................',
      '.............######.............',
      SKY, SKY, SKY,
      '#######..................#######',
      '#######..................#######',
    ],
  },
  {
    id: 'h5', area: 'hull', name: 'Hull rail', at: [1, 2], region: 'air', outside: true,
    ship: [
      FLOOR,
      ...rep(SKY, 14),
      '..d..rrrrrrrrrrrrrrrrrrrrrT.....',
      '#######..................#######',
      '#######..................#######',
    ],
  },

  /* ───────────── The bow. The finale: the anchor winch. ───────────── */
  {
    id: 'b1', area: 'bow', name: 'Bow gantry', at: [0, 2], region: 'air', outside: true,
    ship: [
      '#########H######################',
      '#........H......................',
      '#........H......................',
      ...rep('#........H.................c....', 3),
      '#.....=====================c....',
      ...rep('#..........................c....', 6),
      '#..........................g....',
      '#...............................',
      '#........................k.B....',
      '#######..................#######',
      '#######..................#######',
    ],
  },
  {
    id: 'b2', area: 'bow', name: 'The anchor winch', at: [0, 1], region: 'air', boss: 'winch', outside: true,
    ship: [
      ...rep('...............................#', 12),
      '..======.......................#',
      '...............................#',
      '...............................#',
      '...........................X...#',
      '#########H######################',
      '#########H######################',
    ],
  },
];

export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r])) as Record<string, RoomDef>;
export const START_ROOM = 's1';

/** what the bells, bosses and peels say. Lines are [who, text]. */
export type Who = 'dora' | 'enzo' | 'both';
export const TALK: Record<string, [Who, string][]> = {
  intro: [
    ['dora', 'Last bags of the night delivered. The Shoppes canal is so quiet after closing.'],
    ['enzo', "Quiet? Listen. That rumble isn't the air-con. I've welded enough hulls at Keppel to know that sound."],
    ['dora', 'The polished floor just cracked. There is red steel underneath it, Enzo. Red, riveted steel.'],
    ['enzo', "It's a ship. The whole SkyPark is a ship, and somebody built a hotel over it. And it's waking up."],
    ['dora', "Then we'd better get to the top before it does something silly. Bellhops go everywhere. Follow me."],
  ],
  valveHint: [
    ['enzo', "That sluice valve is mine. Press Tab and I'll lead; X turns it."],
  ],
  peel_shoppes: [
    ['enzo', 'The pump caught! Look at the walls: the stone is peeling off like wrapping paper.'],
    ['dora', "And there's a ladder where the ceiling was. Up into Tower 1, then."],
  ],
  area_t1: [
    ['dora', "Tower 1's service lobby. And the housekeeping robots are awake too."],
    ['enzo', "Bop them with the suitcase, Dora. They're all polish and no rivets."],
  ],
  boss_keeper: [
    ['dora', "That's the head housekeeper. She charges at anything that isn't folded."],
    ['enzo', "Get up on a ledge when she charges. When she hits the wall she's dizzy: that's your moment."],
  ],
  beat_keeper: [
    ['dora', 'She dropped a key. A trolley key! Every bellhop knows what that opens.'],
    ['enzo', "And there's the tower's breaker. My job. Then let's see what this place really is."],
  ],
  peel_t1: [
    ['enzo', "Tower 1's skin is gone. Cargo rails everywhere, right where the corridors were."],
    ['dora', 'Corridor 23 had a rail running east, towards Tower 2. Trolley time.'],
  ],
  area_t2: [
    ['dora', 'Tower 2. The trolleys run on their own once you hop on, Enzo. You just enjoy the ride.'],
  ],
  boss_crane: [
    ['enzo', "The window-cleaning crane. It's sweeping the terrace like we're a smudge."],
    ['dora', 'Stay out of its shadow. When it slams down, its motor box pops open.'],
  ],
  beat_crane: [
    ['dora', "Its harness! With this I can ride the gondolas, right across to Tower 3."],
    ['enzo', 'Breaker first. Then the upper atrium should open onto the outside.'],
  ],
  peel_t2: [
    ['enzo', "Tower 2 is a cargo hold. The upper atrium's east wall just opened onto the sky."],
  ],
  area_t3: [
    ['dora', 'Tower 3. The gondolas ride the cables by themselves. Hold tight and look at the view.'],
  ],
  boss_motor: [
    ['enzo', "The lift motor. It's dropping the counterweight to squash us. Watch which lane it lights."],
    ['dora', "I'll keep out of the way. Those brake bolts are a spanner job: you're up, Enzo."],
  ],
  beat_motor: [
    ['enzo', 'Brake off, motor quiet. One more breaker and the shaft should open to the roof.'],
  ],
  peel_t3: [
    ['dora', "A ladder trunk, straight up to the SkyPark. It's the ship's deck now, isn't it."],
  ],
  area_sky: [
    ['enzo', "The SkyPark. Mind the infinity pool: there's a whole other deck under that water."],
  ],
  got_dive: [
    ['dora', "Pool goggles from the lifeguard's chair. Now the deep water is ours."],
  ],
  boss_bridge: [
    ['enzo', "That's the ship's bridge waking up. One great big sodium lamp of an eye."],
    ['dora', 'Get above the beam when it sweeps. When it leans down for a look, I bop it.'],
  ],
  beat_bridge: [
    ['enzo', "The master breaker. Once I throw this, she flies, and we won't set foot in the towers again until we bring her home."],
    ['dora', "So if there's anything left down there, now's the time. Otherwise: X again, Enzo."],
  ],
  liftoff: [
    ['dora', 'We are flying. The SkyPark is flying, over Marina Bay, with us on it!'],
    ['enzo', "She's heading out to sea on her own. The anchor winch at the bow is pulling her. We have to get there."],
    ['dora', "There's a deck-hand's locker here. A line launcher! Mooring rings everywhere, and I can reach them all."],
  ],
  area_hull: [
    ['enzo', "Over the stern and along the hull. Don't look down. Actually, do: that's the Merlion down there."],
  ],
  boss_winch: [
    ['dora', 'The anchor winch. It swings that anchor like a wrecking ball.'],
    ['enzo', 'When the anchor bites the deck, the clutch lever sticks out. Bop it loose, and leave the brake to me.'],
  ],
  winch_brake: [
    ['enzo', "Clutch is free! Tab to me: one turn of the brake valve and she's ours."],
  ],
  ending: [
    ['dora', 'She stopped pulling. She just wants someone at the helm.'],
    ['enzo', "Then let's take her the long way round. Once round the bay, past the Merlion and the Gardens, and home."],
    ['dora', 'Look, Enzo. Dawn over the bay. And there are her three towers, waiting.'],
    ['enzo', "Gently does it… and she's down. Back on her towers, as if she never left."],
    ['dora', "A ship needs a crew. I'd say she has one now."],
  ],
};
