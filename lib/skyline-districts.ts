// Skyline Guardians: the city beyond Marina Bay, as plain numbers. Pure data, no DOM, so the engine, the scene, the bots
// and the tests can all read it (docs/skyline-districts.md has the models and the budget; docs/skyline-chapters.md the
// chapters round, whose five new districts each live in a file of their own, lib/skyline-district-<id>.ts, listed here).
//
// Same frame as lib/skyline-game.ts: metres, x runs east, z runs south (so north is -z), y is up, and Marina Bay is the
// ellipse round the origin. Yaw is three.js rotation.y; a model's front faces +z before it is turned, so yaw 0 faces
// south, PI north, PI/2 east and -PI/2 west. The real map, compressed so each district is a few seconds' flight from the
// next (15 m/s, 30 boosting): the Singapore River leaves the bay west, past the Fullerton and Boat Quay to Clarke Quay;
// Chinatown lies south-west of it behind the CBD; Kallang (the Flyer, the Basin and the Sports Hub) is north-east; and
// Gardens by the Bay runs east of Marina Bay Sands.
//
// Shapes and pads have the engine's own shapes (Shape and Pad in lib/skyline-game.ts), so the engine can add them to
// SOLIDS and PADS as they are. Models name a node in a glb under public/art/skyline/ (built by
// art/blender/skyline_city.py); `model` is '<file>#<node>'.
//
// `ready`: a district is met in play (its solids, pads, tokens, calls, course, station, flyable ground, its name in the
// HUD, its models in the city) only once its data, art and scene are all in. Until then it is data only, so a district
// file can fill in ahead of its art. Packet I turns the new ones on (`ready: true` in their files), in any order: a new
// district's ten tokens always save under TOKEN_BASE onwards (TOKEN_KEYS in lib/skyline-free.ts).
import { box, block, line, ring } from './skyline-district-kit.js';
import { DISTRICT as sentosa } from './skyline-district-sentosa.js';
import { DISTRICT as orchard } from './skyline-district-orchard.js';
import { DISTRICT as rochor } from './skyline-district-rochor.js';
import { DISTRICT as eastcoast } from './skyline-district-eastcoast.js';
import { DISTRICT as changi } from './skyline-district-changi.js';

export type DShape =
  | { k: 'box'; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
  | { k: 'cyl'; x: number; z: number; r: number; y0: number; y1: number }
  | { k: 'dome'; x: number; z: number; rx: number; ry: number; rz: number }
  | { k: 'cap'; a: [number, number, number]; b: [number, number, number]; r: number }
  /** a hollow ellipsoid round (x, 0, z), `t` thick (Jewel): pushed out of from inside or outside alike; open within `hole`
   *  of the top's middle, and through the door (a gap `w` wide and `h` tall on the side facing `yaw`) */
  | { k: 'shell'; x: number; z: number; rx: number; ry: number; rz: number; t: number; hole: number; door?: { yaw: number; w: number; h: number } };
export interface DPad { id: string; name: string; x: number; y: number; z: number; r: number }
export type DistrictId = 'bay' | 'river' | 'chinatown' | 'kallang' | 'gardens' | 'sentosa' | 'orchard' | 'rochor' | 'eastcoast' | 'changi';
export interface Bounds { x0: number; x1: number; z0: number; z1: number }
/** one model placed in the world: position of its origin (the middle of its base), yaw, and its collision shapes */
export interface Landmark { id: string; name: string; model: string; x: number; y: number; z: number; yaw: number; solids: DShape[] }
/** a terrace of shophouses: units `w` wide stand side by side from (x0, z0) along +x, fronts facing `yaw` */
export interface Row { x0: number; z0: number; n: number; w: number; d: number; h: number; yaw: number; looks: string[] }
export type Water = { k: 'ellipse'; x: number; z: number; rx: number; rz: number } | { k: 'river'; pts: [number, number][]; w: number };
export interface Road { pts: [number, number][]; w: number }
/** things that move on a loop: `path` is followed at `speed` m/s, `count` of them spaced along it; pingpong goes back and forth */
export interface Mover { kind: 'bumboat' | 'car' | 'taxi' | 'bus' | 'mrt' | 'cablecar' | 'plane' | 'bike'; path: [number, number, number][]; speed: number; count: number; pingpong: boolean }
export interface Trees { kind: 'raintree' | 'palm'; at: [number, number][] }
/** a Free Flight call site: where the cat clings, the kite snags or the tourist slips from, and the words for it */
export type DSite = [number, number, number, string];
/** a hawker centre the satay snatchers raid (Stall in lib/skyline-free.ts): `build` adds a stall-row solid in Free Flight */
export interface DStall { id: string; name: string; x0: number; x1: number; z0: number; z1: number; h: number; build: boolean }
/** a new district's Free Flight data, appended after lib/skyline-free.ts's own lists (the old five keep theirs there) */
export interface FreeData {
  cat: DSite[]; kite: DSite[]; fall: DSite[]; stalls: DStall[];
  /** open-air loops for a runaway drone (x, y, z): its middle, the loop 18 m round it */
  loops: [number, number, number][];
  /** the ring course's name and par (s); its hoops are the district's `course`, its id the district's id */
  course: { name: string; par: number } | null;
}
/** a district's MRT station: a pad on the entrance canopy (y 4, r 5) named for the real station; its id is the pad's */
export interface Station extends DPad { line: string }
export interface District {
  id: DistrictId; name: string; bounds: Bounds;
  /** false until its data, art and scene are in: see the top of this file */
  ready: boolean;
  /** where a hero arrives when they pick the district (x, y, z, yaw) */
  gate: [number, number, number, number];
  water: Water[]; roads: Road[]; landmarks: Landmark[]; rows: Row[]; fillers: Landmark[]; trees: Trees[]; movers: Mover[];
  pads: DPad[];
  /** spots for pickups, mid-air or near the landmarks */
  collectibles: [number, number, number][];
  /** a ring course through the district, in order (rings 16 m across, like stage 1's) */
  course: [number, number, number][];
  /** the nodes the city draws with a far level: the node's '-lod1' copy in the same glb */
  lods: string[];
  /** the painted tiles its glbs' materials use, by name (public/art/skyline/<name>.webp; a new district's in <id>/) */
  tex: string[];
  /** a new district's Free Flight calls, stalls, loops and course name (null for the old five: theirs are in lib/skyline-free.ts) */
  free: FreeData | null;
  station: Station | null;
  /** culling cells for a district longer than 320 m (the scene hides each beyond CULL_AT); empty: one cell, its bounds */
  cells: Bounds[];
  /** cable lines the city draws from point to point with the district glb's 1 m 'cable-span' (Sentosa's cable cars) */
  cables?: [number, number, number][][];
}

const PI = Math.PI;

/** the Singapore River's centre line, from inside the bay out past Clarke Quay */
export const RIVER: [number, number][] = [[-62, -48], [-92, -63], [-130, -76], [-180, -82], [-230, -86], [-268, -100], [-296, -122], [-320, -150], [-340, -176]];
export const RIVER_W = 24;

/** copies of the engine's CBD and SUPERTREES (lib/skyline-game.ts), kept here so this file needs no imports */
const BAY_CBD: [number, number][] = [[-120, -40], [-122, -12], [-124, 18], [-120, 46], [-142, -56], [-146, -26], [-144, 6], [-140, 36], [-162, -40], [-166, -6], [-164, 26], [-160, 58]];
const BAY_SUPERTREES: [number, number, number][] = [[140, 30, 26], [152, 50, 34], [166, 24, 22], [158, 78, 40], [176, 56, 28], [138, 70, 24]];

/** Marina Bay itself: the landmarks that are already in the game, rebuilt as models that fit the engine's numbers exactly */
const bay: District = {
  id: 'bay', name: 'Marina Bay', bounds: { x0: -178, x1: 118, z0: -112, z1: 120 }, gate: [-85, 4, 24, -PI / 2],
  water: [{ k: 'ellipse', x: 0, z: 0, rx: 90, rz: 70 }], roads: [],
  // these models replace the scene's primitives; their solids stay the engine's own SOLIDS (so none are listed here)
  landmarks: [
    { id: 'merlion', name: 'The Merlion', model: 'hd/merlion.glb#merlion', x: -80, y: 0, z: 12, yaw: PI / 2, solids: [] },
    { id: 'mbs', name: 'Marina Bay Sands', model: 'hd/mbs.glb#mbs', x: 106, y: 0, z: 30, yaw: 0, solids: [] },
    { id: 'artscience', name: 'ArtScience Museum', model: 'hd/artscience.glb#artscience', x: 62, y: 0, z: 60, yaw: 0, solids: [] },
    { id: 'esplanade-1', name: 'Esplanade', model: 'hd/esplanade.glb#esplanade-dome', x: -2, y: 0, z: -88, yaw: 0, solids: [] },
    { id: 'esplanade-2', name: 'Esplanade', model: 'hd/esplanade.glb#esplanade-dome', x: 24, y: 0, z: -94, yaw: 0, solids: [] },
    { id: 'helix', name: 'Helix Bridge', model: 'hd/helix.glb#helix', x: 74, y: 0, z: -39, yaw: Math.atan2(50, -24), solids: [] },
    { id: 'esplanade-terrace', name: 'Esplanade roof terrace', model: 'bay.glb#esplanade-terrace', x: -23, y: 0, z: -85, yaw: 0, solids: [] },
    // the engine's twelve CBD boxes (CBD in lib/skyline-game.ts), each with its own tower model built to its size
    ...BAY_CBD.map(([x, z], i): Landmark => ({ id: `cbd-${i}`, name: 'Raffles Place towers', model: `bay.glb#cbd-${i}`, x, y: 0, z, yaw: 0, solids: [] })),
  ],
  rows: [], fillers: [],
  trees: [{ kind: 'palm', at: [...line([-96, -20], [-96, 40], 10), ...line([-108, 34], [-108, 64], 10)] }],
  movers: [{ kind: 'bumboat', path: ring(0, 0, 66, 48, 24, 0.2), speed: 5, count: 2, pingpong: false }],
  pads: [], collectibles: [], course: [],
  ready: true, free: null, cells: [],
  station: { id: 'bayfront-mrt', name: 'Bayfront station', line: 'Downtown', x: 88, y: 4, z: 84, r: 5 },
  lods: ['merlion', 'mbs', 'artscience', 'helix'],
  // the shared tiles every district's glb may use (the city's whole list before the chapters round)
  tex: ['bark', 'bridge-iron', 'bumboat', 'bus', 'canopy', 'car', 'cloud-forest', 'colonial', 'dome-glass', 'esplanade', 'glass-a', 'glass-b', 'glass-c', 'glass-d', 'gopuram', 'grass', 'hawker-roof', 'hdb', 'hd-esplanade-glass', 'hd-frp', 'hd-fullerton-wall', 'hd-mbs-glass', 'hd-temple-roof', 'hd-temple-wall', 'indoor-stadium', 'lotus', 'mbs-facade', 'mrt', 'palm', 'peoples-park', 'pinnacle', 'plaza', 'raintree', 'roof', 'roof-tile', 'scales', 'shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d', 'skypark-top', 'stadium', 'steel', 'stone', 'supertree', 'supertree-lattice', 'temple-red', 'warehouse', 'waterfall'],
};

/** Singapore River: the Fullerton and its bridges at the mouth, Boat Quay's shophouses, Clarke Quay's warehouses at the bend */
const river: District = {
  id: 'river', name: 'Singapore River', bounds: { x0: -350, x1: -60, z0: -185, z1: -40 }, gate: [-96, 16, -60, PI / 2 + 0.35],
  water: [{ k: 'river', pts: RIVER, w: RIVER_W }],
  roads: [{ pts: [[-240, -50], [-176, -50]], w: 6 }],
  landmarks: [
    block('fullerton', 'The Fullerton Hotel', 'hd/fullerton.glb#fullerton', -110, -92, -48, -26, 14, PI),
    { id: 'anderson', name: 'Anderson Bridge', model: 'river.glb#anderson', x: -84, y: 0, z: -59, yaw: 0,
      solids: [box(-88, -80, -74, -44, 3.6, 2.2), box(-88.5, -87.5, -70, -48, 10, 3.6), box(-80.5, -79.5, -70, -48, 10, 3.6)] },
    { id: 'cavenagh', name: 'Cavenagh Bridge', model: 'river.glb#cavenagh', x: -112, y: 0, z: -70, yaw: 0,
      solids: [box(-115, -109, -86, -54, 3.4, 2.2), { k: 'cyl', x: -115, z: -82, r: 0.8, y0: 0, y1: 9 }, { k: 'cyl', x: -109, z: -82, r: 0.8, y0: 0, y1: 9 },
        { k: 'cyl', x: -115, z: -58, r: 0.8, y0: 0, y1: 9 }, { k: 'cyl', x: -109, z: -58, r: 0.8, y0: 0, y1: 9 }] },
    block('cq-a', 'Clarke Quay', 'river.glb#warehouse', -275, -253, -141, -127, 10, PI),
    block('cq-b', 'Clarke Quay', 'river.glb#warehouse', -301, -279, -163, -149, 10, PI),
    block('cq-c', 'Clarke Quay', 'river.glb#warehouse', -310, -288, -96, -82, 10, 0),
    block('cq-d', 'Clarke Quay', 'river.glb#warehouse', -346, -324, -125, -111, 10, 0),
    ...([[-252, -152], [-270, -158], [-318, -82], [-300, -72]] as [number, number][]).map(([x, z], i): Landmark => ({
      id: `cq-canopy-${i}`, name: 'Clarke Quay canopies', model: 'river.glb#canopy', x, y: 0, z, yaw: i * 0.7,
      solids: [{ k: 'cyl', x, z, r: 0.6, y0: 0, y1: 8 }, { k: 'cyl', x, z, r: 6, y0: 8, y1: 10 }],
    })),
  ],
  // Boat Quay: one terrace on the south bank, fronts to the river
  rows: [{ x0: -236, z0: -68, n: 10, w: 6, d: 12, h: 12, yaw: PI, looks: ['shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d', 'shophouse-b', 'shophouse-a', 'shophouse-d', 'shophouse-c', 'shophouse-a', 'shophouse-b'] }],
  fillers: [],
  trees: [{ kind: 'raintree', at: line([-120, -100], [-224, -104], 13) }, { kind: 'palm', at: line([-154, -60], [-172, -60], 9) }],
  movers: [{ kind: 'bumboat', path: RIVER.map(([x, z]) => [x, 0.2, z] as [number, number, number]), speed: 4, count: 3, pingpong: true },
    { kind: 'taxi', path: [[-240, 0, -50], [-176, 0, -50]], speed: 9, count: 1, pingpong: true }],
  pads: [
    { id: 'fullerton-hotel', name: 'The Fullerton Hotel roof', x: -101, y: 14, z: -37, r: 5.5 },
    { id: 'clarke-quay', name: 'Clarke Quay rooftop', x: -264, y: 10, z: -134, r: 5.5 },
    { id: 'boat-quay', name: 'a Boat Quay rooftop', x: -206, y: 12, z: -62, r: 5 },
  ],
  collectibles: [[-84, 7, -59], [-112, 6, -70], [-101, 20, -37], [-150, 5, -78], [-206, 16, -62], [-236, 4, -86], [-264, 15, -134], [-290, 12, -158], [-300, 5, -111], [-330, 8, -160]],
  course: [[-70, 8, -52], [-98, 14, -66], [-140, 10, -78], [-190, 9, -84], [-240, 10, -88], [-282, 12, -110], [-312, 14, -140]],
  ready: true, free: null, cells: [], lods: ['anderson', 'fullerton'], tex: [],
  station: { id: 'clarke-quay-mrt', name: 'Clarke Quay station', line: 'North East', x: -236, y: 4, z: -112, r: 5 },
};

/** Chinatown: Pagoda Street and Temple Street, the Sri Mariamman and Buddha Tooth Relic temples, Maxwell, People's Park, the Pinnacle */
const chinatown: District = {
  id: 'chinatown', name: 'Chinatown', bounds: { x0: -350, x1: -178, z0: -50, z1: 185 }, gate: [-225, 18, 8, -PI / 2],
  water: [], roads: [{ pts: [[-225, -40], [-225, 150]], w: 6 }, { pts: [[-300, 8], [-228, 8]], w: 4 }, { pts: [[-300, 60], [-228, 60]], w: 4 }],
  landmarks: [
    { id: 'mariamman', name: 'Sri Mariamman Temple', model: 'hd/mariamman.glb#mariamman', x: -209, y: 0, z: 10, yaw: PI / 2,
      solids: [box(-222, -196, -4, 24, 6), box(-200, -194, 4, 16, 18)] },
    { id: 'buddha-tooth', name: 'Buddha Tooth Relic Temple', model: 'hd/buddha-tooth.glb#buddha-tooth', x: -245, y: 0, z: 98, yaw: PI / 2, solids: [box(-258, -232, 86, 110, 24)] },
    block('maxwell', 'Maxwell Food Centre', 'chinatown.glb#maxwell', -222, -190, 88, 112, 7),
    { id: 'peoples-park', name: "People's Park Complex", model: 'chinatown.glb#peoples-park', x: -300, y: 0, z: -30, yaw: 0,
      solids: [box(-322, -278, -46, -14, 10), box(-318, -282, -34, -26, 46)] },
    { id: 'pinnacle', name: 'The Pinnacle@Duxton', model: 'chinatown.glb#pinnacle', x: -250, y: 0, z: 164, yaw: 0,
      solids: [...Array.from({ length: 7 }, (_, k) => box(-290.5 + k * 12, -281.5 + k * 12, 158, 170, 50)), box(-291, -209, 158, 170, 28, 25), box(-291, -209, 158, 170, 50, 47)] },
  ],
  rows: [
    { x0: -294, z0: 0, n: 11, w: 6, d: 12, h: 12, yaw: 0, looks: ['shophouse-a', 'shophouse-c', 'shophouse-b', 'shophouse-d'] },     // Pagoda Street, north side
    { x0: -294, z0: 16, n: 11, w: 6, d: 12, h: 12, yaw: PI, looks: ['shophouse-b', 'shophouse-d', 'shophouse-a', 'shophouse-c'] },    // Pagoda Street, south side
    { x0: -294, z0: 52, n: 6, w: 6, d: 12, h: 12, yaw: 0, looks: ['shophouse-d', 'shophouse-a', 'shophouse-c'] },                    // Temple Street
    { x0: -294, z0: 68, n: 6, w: 6, d: 12, h: 12, yaw: PI, looks: ['shophouse-c', 'shophouse-b', 'shophouse-a'] },
  ],
  fillers: [
    block('ct-hdb-1', 'HDB block', 'props.glb#hdb', -330, -320, 40, 70, 36, PI / 2),
    block('ct-hdb-2', 'HDB block', 'props.glb#hdb', -330, -320, 100, 130, 36, PI / 2),
    block('ct-tower-1', 'Tanjong Pagar tower', 'props.glb#tower-c', -192, -178, 143, 157, 60),
    block('ct-tower-2', 'Tanjong Pagar tower', 'props.glb#tower-d', -204, -192, 124, 136, 44),
  ],
  trees: [{ kind: 'raintree', at: [...line([-300, 96], [-300, 140], 14), ...line([-280, 130], [-232, 130], 16)] }],
  movers: [{ kind: 'bus', path: [[-225, 0, -40], [-225, 0, 150]], speed: 8, count: 1, pingpong: true }, { kind: 'taxi', path: [[-225, 0, 150], [-225, 0, -40]], speed: 11, count: 2, pingpong: true }],
  pads: [
    { id: 'pinnacle', name: 'The Pinnacle@Duxton sky bridge', x: -250, y: 50, z: 164, r: 5.5 },
    { id: 'peoples-park', name: "People's Park Complex podium", x: -300, y: 10, z: -20, r: 5 },
    { id: 'pagoda-street', name: 'a Pagoda Street rooftop', x: -240, y: 12, z: -6, r: 5 },
    { id: 'maxwell', name: 'Maxwell Food Centre roof', x: -206, y: 7, z: 100, r: 5 },
    { id: 'ct-hdb', name: 'a Chinatown HDB rooftop', x: -325, y: 36, z: 55, r: 4.5 },
  ],
  collectibles: [[-260, 16, 8], [-208, 22, 10], [-245, 30, 98], [-206, 10, 100], [-300, 50, -30], [-250, 56, 164], [-276, 38, 176], [-270, 16, 60], [-320, 40, 55], [-185, 64, 150]],
  course: [[-215, 24, -24], [-260, 18, 8], [-300, 20, 36], [-262, 18, 60], [-210, 30, 76], [-250, 36, 130], [-250, 38, 186]],
  ready: true, free: null, cells: [], lods: ['mariamman', 'buddha-tooth'], tex: [],
  station: { id: 'chinatown-mrt', name: 'Chinatown station', line: 'North East', x: -212, y: 4, z: 42, r: 5 },
};

/** Kallang: the Singapore Flyer at Marina Centre, the Kallang Basin, the National Stadium and the Indoor Stadium */
const kallang: District = {
  id: 'kallang', name: 'Kallang', bounds: { x0: 55, x1: 318, z0: -318, z1: -105 }, gate: [95, 20, -100, PI],
  water: [{ k: 'ellipse', x: 165, z: -235, rx: 60, rz: 45 }],
  roads: [{ pts: [[60, -112], [310, -112]], w: 8 }],
  landmarks: [
    // the wheel turns in the x-y plane round its hub (95, 30, -140); the scene spins the 'flyer-wheel' node
    { id: 'flyer', name: 'Singapore Flyer', model: 'hd/flyer.glb#flyer', x: 95, y: 0, z: -140, yaw: 0,
      solids: [...Array.from({ length: 16 }, (_, k): DShape => {
        const a = k / 16 * PI * 2, b = (k + 1) / 16 * PI * 2;
        return { k: 'cap', a: [95 + 26 * Math.cos(a), 30 + 26 * Math.sin(a), -140], b: [95 + 26 * Math.cos(b), 30 + 26 * Math.sin(b), -140], r: 2.6 };
      }), ...[80, 110].flatMap((x): DShape[] => [-3, 3].map((dz): DShape => ({ k: 'cap', a: [x, 0, -140 + dz], b: [95, 30, -140 + dz * 0.3], r: 1 })))] },
    block('flyer-terminal', 'Singapore Flyer terminal', 'hd/flyer.glb#flyer-terminal', 70, 120, -134, -120, 8),
    { id: 'stadium', name: 'National Stadium', model: 'hd/stadium.glb#stadium', x: 265, y: 0, z: -215, yaw: 0, solids: [{ k: 'dome', x: 265, z: -215, rx: 40, ry: 26, rz: 40 }] },
    block('indoor-stadium', 'Singapore Indoor Stadium', 'kallang.glb#indoor-stadium', 232, 268, -166, -134, 16),
    { id: 'mrt-viaduct', name: 'MRT viaduct', model: 'kallang.glb#viaduct', x: 210, y: 0, z: -300, yaw: 0, solids: [box(110, 310, -303, -297, 10, 7)] },
  ],
  rows: [],
  fillers: [block('k-hdb-1', 'HDB block', 'props.glb#hdb', 55, 65, -235, -205, 36, PI / 2), block('k-hdb-2', 'HDB block', 'props.glb#hdb', 55, 65, -280, -250, 36, PI / 2)],
  trees: [{ kind: 'raintree', at: [...line([92, -195], [92, -275], 14), ...line([130, -288], [215, -288], 14)] }, { kind: 'palm', at: line([226, -126], [300, -126], 12) }],
  movers: [{ kind: 'mrt', path: [[110, 10, -300], [310, 10, -300]], speed: 14, count: 1, pingpong: true },
    { kind: 'bus', path: [[60, 0, -112], [310, 0, -112]], speed: 9, count: 1, pingpong: true }, { kind: 'car', path: [[310, 0, -112], [60, 0, -112]], speed: 12, count: 2, pingpong: true }],
  pads: [
    { id: 'flyer', name: 'Singapore Flyer terminal roof', x: 112, y: 8, z: -127, r: 5.5 },
    { id: 'indoor-stadium', name: 'Singapore Indoor Stadium roof', x: 250, y: 16, z: -150, r: 5.5 },
    { id: 'kallang-hdb', name: 'a Kallang HDB rooftop', x: 60, y: 36, z: -220, r: 4.5 },
  ],
  collectibles: [[95, 30, -132], [95, 62, -140], [62, 30, -140], [165, 4, -235], [200, 6, -250], [265, 30, -215], [250, 22, -150], [210, 14, -300], [140, 8, -200], [300, 12, -170]],
  course: [[95, 18, -112], [95, 30, -150], [130, 10, -200], [170, 6, -240], [215, 18, -260], [265, 34, -215], [250, 26, -150]],
  ready: true, free: null, cells: [], lods: ['flyer', 'flyer-terminal', 'stadium'], tex: [],
  station: { id: 'stadium-mrt', name: 'Stadium station', line: 'Circle', x: 205, y: 4, z: -180, r: 5 },
};

/** Gardens by the Bay, in full: the Supertree Grove with the OCBC Skyway, the Flower Dome and the Cloud Forest */
export const SUPERTREES_MORE: [number, number, number][] = [[184, 36, 30], [186, 90, 26], [146, 100, 22], [168, 104, 30], [126, 94, 20], [198, 62, 24]];
/** the OCBC Skyway's walkway, from trunk to trunk at 20 m: (152, 50) to (158, 78) to (176, 56) and back */
export const SKYWAY: [number, number, number][] = [[152, 20, 50], [158, 20, 78], [176, 20, 56], [152, 20, 50]];
const gardens: District = {
  id: 'gardens', name: 'Gardens by the Bay', bounds: { x0: 118, x1: 292, z0: -22, z1: 130 }, gate: [150, 30, 10, PI],
  water: [], roads: [{ pts: [[118, -8], [290, -8]], w: 6 }],
  landmarks: [
    // each Supertree is two nodes: gardens.glb#supertree-trunk, 30 m tall, scaled in y by h / 30 for the tree's height h, and
    // gardens.glb#supertree-crown set on it at y = h - 3 (the crown is 4 m tall and 8 m round, like the engine's crown solid).
    // `y` here is h. The six already in the game (the engine's SUPERTREES) take the model with no new solids.
    ...BAY_SUPERTREES.map(([x, z, h], i): Landmark => ({ id: `supertree-old-${i}`, name: 'Supertree Grove', model: 'gardens.glb#supertree-trunk', x, y: h, z, yaw: i * 1.1, solids: [] })),
    ...SUPERTREES_MORE.map(([x, z, h], i): Landmark => ({
      id: `supertree-${i}`, name: 'Supertree Grove', model: 'gardens.glb#supertree-trunk', x, y: h, z, yaw: i * 1.3,
      solids: [{ k: 'cyl', x, z, r: 2, y0: 0, y1: h }, { k: 'cyl', x, z, r: 8, y0: h - 3, y1: h + 1 }],
    })),
    { id: 'skyway', name: 'OCBC Skyway', model: 'gardens.glb#skyway', x: 0, y: 0, z: 0, yaw: 0,
      solids: SKYWAY.slice(1).map((b, i): DShape => ({ k: 'cap', a: SKYWAY[i], b, r: 1.6 })) },
    { id: 'flower-dome', name: 'Flower Dome', model: 'gardens.glb#flower-dome', x: 238, y: 0, z: 22, yaw: 0, solids: [{ k: 'dome', x: 238, z: 22, rx: 32, ry: 20, rz: 22 }] },
    { id: 'cloud-forest', name: 'Cloud Forest', model: 'gardens.glb#cloud-forest', x: 236, y: 0, z: 92, yaw: 0, solids: [{ k: 'dome', x: 236, z: 92, rx: 24, ry: 30, rz: 22 }] },
  ],
  rows: [], fillers: [],
  trees: [{ kind: 'palm', at: [...line([125, 4], [205, 4], 10), ...line([206, 50], [270, 50], 10)] }, { kind: 'raintree', at: [...line([120, 120], [215, 122], 16), ...line([275, -2], [282, 120], 16)] }],
  movers: [{ kind: 'car', path: [[118, 0, -8], [290, 0, -8]], speed: 10, count: 2, pingpong: true }],
  // the Supertree crowns by the Flower Dome and the Cloud Forest (the tallest one is already a pad in Free Flight)
  pads: [{ id: 'tree-east', name: 'the Supertree by the Flower Dome', x: 184, y: 31, z: 36, r: 5.5 }, { id: 'tree-north', name: 'the Supertree by the Cloud Forest', x: 186, y: 27, z: 90, r: 5.5 }],
  collectibles: [[155, 24, 64], [167, 24, 67], [164, 24, 53], [184, 34, 36], [168, 34, 104], [238, 24, 22], [236, 34, 92], [215, 8, 60], [260, 10, 60], [140, 30, 30]],
  course: [[130, 12, 12], [162, 22, 40], [160, 26, 64], [180, 16, 78], [214, 14, 58], [238, 28, 22], [258, 14, 56], [236, 38, 92]],
  ready: true, free: null, cells: [], lods: ['flower-dome', 'cloud-forest'], tex: [],
  station: { id: 'gardens-mrt', name: 'Gardens by the Bay station', line: 'Thomson-East Coast', x: 200, y: 4, z: 112, r: 5 },
};

/** every district, the old five first and then the chapters round's five, in this order for good: Free Flight's token
 *  indices and lists follow it (a new district's ten tokens are TOKEN_BASE[id] onwards, however many are ready) */
export const DISTRICTS: District[] = [bay, river, chinatown, kallang, gardens, sentosa, orchard, rochor, eastcoast, changi];
export const districtById = (id: DistrictId) => DISTRICTS.find((d) => d.id === id)!;
/** the districts a player meets: every one that is ready (see the top of this file) */
export const liveDistricts = () => DISTRICTS.filter((d) => d.ready);
/** the five new districts, in order, and where each one's ten tokens start in Free Flight's TOKENS (70, 80 ... 110) */
export const NEW_DISTRICTS: DistrictId[] = ['sentosa', 'orchard', 'rochor', 'eastcoast', 'changi'];
export const TOKEN_BASE = Object.fromEntries(NEW_DISTRICTS.map((id, k) => [id, 70 + 10 * k])) as Record<DistrictId, number>;
/** the old world, where the five old districts and the whole story lie: the hard edge until the chapters round, now where
 *  the soft edge (lib/skyline-world.ts) holds the hero while no new district is ready */
export const CORE: Bounds = { x0: -350, x1: 320, z0: -320, z1: 190 };
/** the bounding box of every district, ready or not (the flyable part is a union of rectangles: FLY in lib/skyline-world.ts) */
export const WORLD: Bounds = { x0: -720, x1: 1180, z0: -600, z1: 540 };
/** how far a point is from the river's centre line */
export const riverDist = (x: number, z: number) => {
  let best = Infinity;
  for (let i = 1; i < RIVER.length; i++) {
    const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    best = Math.min(best, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return best;
};
const inside = (b: Bounds, x: number, z: number) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
/** which district a point is in: the river's banks from the Anderson Bridge up (the Fullerton included), else the first
 * ready district whose bounds hold it, else Marina Bay */
export const districtAt = (x: number, z: number): DistrictId =>
  x < -60 && x >= CORE.x0 && riverDist(x, z) < 32 ? 'river' : DISTRICTS.find((d) => d.ready && inside(d.bounds, x, z))?.id ?? 'bay';
/** every shophouse unit of a row: its middle, yaw and look */
export const rowUnits = (r: Row) => Array.from({ length: r.n }, (_, i) => ({
  x: r.x0 + (i + 0.5) * r.w, z: r.yaw === 0 ? r.z0 - r.d / 2 : r.z0 + r.d / 2, yaw: r.yaw, look: r.looks[i % r.looks.length],
}));
/** a row's solid: one box round all its units */
export const rowSolid = (r: Row): DShape => box(r.x0, r.x0 + r.n * r.w, r.yaw === 0 ? r.z0 - r.d : r.z0, r.yaw === 0 ? r.z0 : r.z0 + r.d, r.h);
/** one district's solids: its landmarks', its fillers' and its rows' */
export const solidsOfDistrict = (d: District): DShape[] => [...d.landmarks.flatMap((l) => l.solids), ...d.fillers.flatMap((l) => l.solids), ...d.rows.map(rowSolid)];
/** every new solid in play (not the Marina Bay ones, which the engine has already): the ready districts' */
export const districtSolids = (): DShape[] => liveDistricts().flatMap(solidsOfDistrict);
/** the ready districts' rooftop pads (not their stations: see lib/skyline-mrt.ts) */
export const districtPads = (): DPad[] => liveDistricts().flatMap((d) => d.pads);
