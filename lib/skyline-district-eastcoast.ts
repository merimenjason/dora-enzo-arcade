// Skyline Guardians: East Coast Park, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-eastcoast owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-eastcoast makes
// public/art/skyline/eastcoast.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
//
// From north to south: Marine Parade's HDB slabs (z -11..1), East Coast Parkway (z 30), the park strip with its shelters,
// play tower and the Lagoon Food Village (z 40..112), the cycling path (z 108), the beach (z 112..124), then the sea with
// Bedok Jetty and three container ships at anchor. tests/skyline-story.mjs flies a test chapter over this district's
// solids while it is not ready (its kiosk, rooftop and dome are its own, in memory): the slabs leave its start (600, 14, 0)
// and rooftop (660, 12, 0) clear. Notes on where this differs from the design are in docs/skyline-chapters-notes/D.md.
import type { District, Landmark, Mover } from './skyline-districts.js';
import { block, box, line } from './skyline-district-kit.js';

const PI = Math.PI;
/** the Marine Parade slabs, west to east (x ranges), 12 m deep and 36 m tall */
const SLABS: [number, number][] = [[340, 380], [430, 470], [540, 580], [700, 740], [790, 830], [860, 900]];
/** the park's shelters, 6 x 6 x 4 */
const SHELTERS = [330, 380, 430, 480, 610, 660, 740, 790, 830, 900];
/** the ships at anchor: hull 70 x 12 x 8, two container stacks to 13 and the bridge mid-ship to 18 */
const ship = (i: number, x: number, z: number): Landmark => ({
  id: `ship-${i}`, name: 'a container ship at anchor', model: 'eastcoast.glb#ship', x, y: 0, z, yaw: PI / 2,
  solids: [box(x - 35, x + 35, z - 6, z + 6, 8), box(x - 33, x - 7, z - 6, z + 6, 13, 8), box(x + 7, x + 33, z - 6, z + 6, 13, 8), box(x - 5, x + 5, z - 6, z + 6, 18)],
});
/** Bedok Jetty: the deck on piles from the beach, lamp posts both sides, and a wider head */
const JETTY_LAMPS: [number, number][] = [130, 150, 170, 190, 210].flatMap((z): [number, number][] => [[697.4, z], [702.6, z]]);
/** the palms along the beach (the five kite spots are among them) */
const KITES: [number, number][] = [[380, 116], [470, 116], [560, 116], [760, 116], [880, 116]];

const landmarks: Landmark[] = [
  ...SLABS.map(([x0, x1], i) => block(`hdb-slab-${i}`, 'a Marine Parade HDB block', 'eastcoast.glb#hdb-slab', x0, x1, -11, 1, 36, PI)),
  ...SHELTERS.map((x, i) => block(`shelter-${i}`, 'an East Coast Park shelter', 'eastcoast.glb#shelter', x - 3, x + 3, 57, 63, 4)),
  { id: 'jetty', name: 'Bedok Jetty', model: 'eastcoast.glb#jetty', x: 700, y: 0, z: 118, yaw: PI,
    solids: [box(697, 703, 118, 215, 3, 2.2), box(694, 706, 215, 227, 3, 2.2), ...JETTY_LAMPS.map(([x, z]) => ({ k: 'cyl' as const, x, z, r: 0.25, y0: 3, y1: 7 }))] },
  block('lagoon', 'East Coast Lagoon Food Village', 'eastcoast.glb#lagoon', 840, 880, 81, 103, 6),
  block('playtower', 'the Marine Cove play tower', 'eastcoast.glb#playtower', 516, 524, 76, 84, 12),
  ship(0, 450, 250), ship(1, 640, 270), ship(2, 820, 245),
];

const movers: Mover[] = [
  // cyclists both ways on the park path, cars both ways on East Coast Parkway, a tug and a ferry out at sea
  { kind: 'bike', path: [[300, 0, 106.5], [915, 0, 106.5]], speed: 6, count: 4, pingpong: false },
  { kind: 'bike', path: [[915, 0, 109.5], [300, 0, 109.5]], speed: 6, count: 4, pingpong: false },
  { kind: 'car', path: [[293, 0, 27], [920, 0, 27]], speed: 14, count: 5, pingpong: false },
  { kind: 'car', path: [[920, 0, 33], [293, 0, 33]], speed: 14, count: 5, pingpong: false },
  { kind: 'bumboat', path: [[330, 0.2, 200], [600, 0.2, 215], [900, 0.2, 200]], speed: 4, count: 1, pingpong: true },
  { kind: 'bumboat', path: [[880, 0.2, 290], [320, 0.2, 290]], speed: 5, count: 1, pingpong: true },
];

export const DISTRICT: District = {
  id: 'eastcoast', name: 'East Coast Park', bounds: { x0: 293, x1: 920, z0: -40, z1: 300 }, gate: [600, 14, 10, PI], ready: false,
  station: { id: 'marine-parade-mrt', name: 'Marine Parade station', line: 'Thomson-East Coast', x: 600, y: 4, z: 20, r: 5 },
  cells: [{ x0: 293, x1: 503, z0: -40, z1: 300 }, { x0: 503, x1: 713, z0: -40, z1: 300 }, { x0: 713, x1: 920, z0: -40, z1: 300 }],
  water: [],
  roads: [{ pts: [[293, 30], [920, 30]], w: 12 }, { pts: [[293, 108], [920, 108]], w: 4 }],
  landmarks, rows: [],
  // drawn only, no solids: casuarinas along the back of the beach (clear of the jetty, the lagoon and the play tower), and the
  // sand itself in five 120 m lengths
  fillers: [
    ...line([320, 98], [910, 98], 36).filter(([x]) => Math.abs(x - 700) > 8 && (x < 836 || x > 884) && Math.abs(x - 520) > 10)
      .map(([x, z], i): Landmark => ({ id: `casuarina-${i}`, name: 'a casuarina', model: 'eastcoast.glb#eastcoast-casuarina', x, y: 0, z, yaw: i * 1.3, solids: [] })),
    ...[360, 480, 600, 720, 840].map((x, i): Landmark => ({ id: `beach-${i}`, name: 'East Coast beach', model: 'eastcoast.glb#eastcoast-beach', x, y: 0, z: 118, yaw: 0, solids: [] })),
  ],
  trees: [
    { kind: 'palm', at: [...KITES, ...line([300, 118], [915, 118], 22).filter(([x]) => KITES.every(([k]) => Math.abs(k - x) > 8) && Math.abs(x - 700) > 6),
      ...line([305, 48], [915, 48], 24)] },
    { kind: 'raintree', at: line([310, 75], [910, 75], 30).filter(([x]) => SHELTERS.every((s) => Math.abs(s - x) > 6) && Math.abs(x - 520) > 8 && (x < 836 || x > 884)) },
  ],
  movers,
  pads: [
    { id: 'jetty-end', name: 'the end of Bedok Jetty', x: 700, y: 3, z: 222, r: 5 },
    { id: 'ec-lagoon', name: 'East Coast Lagoon Food Village roof', x: 860, y: 6, z: 92, r: 5 },
    { id: 'marine-cove', name: 'the Marine Cove play tower', x: 520, y: 12, z: 80, r: 4 },
    { id: 'ship-west', name: "a container ship's bridge", x: 450, y: 18, z: 250, r: 5 },
    { id: 'ship-east', name: "a container ship's bridge", x: 820, y: 18, z: 245, r: 5 },
    { id: 'mp-hdb', name: 'a Marine Parade HDB rooftop', x: 560, y: 36, z: -5, r: 4.5 },
    // added to the design's list, so the kites at the strip's ends have a pad within 70 m
    { id: 'shelter-west', name: 'an East Coast Park shelter roof', x: 380, y: 4, z: 60, r: 3 },
    { id: 'shelter-east', name: 'an East Coast Park shelter roof', x: 740, y: 4, z: 60, r: 3 },
  ],
  collectibles: [
    [350, 3, 85], [480, 3, 85], [610, 3, 95], [780, 3, 85],  // along the strip
    [704.5, 1.5, 180],                                        // under the jetty's deck
    [435, 15.5, 250], [835, 15.5, 245],                       // on two ships' stacks
    [520, 14.5, 80],                                          // the play tower
    [850, 8.5, 92],                                           // the lagoon roof
    [720, 38.5, -5],                                          // an HDB roof
  ],
  // "Coast cruise": along the beach from x 330 to 610, just off the waterline (20 m out from the palms, so a hero after a kite
  // does not fly through the start hoop by chance), then out to Bedok Jetty
  course: [[330, 9, 138], [400, 11, 142], [470, 13, 138], [540, 11, 142], [610, 9, 138], [700, 10, 165]],
  lods: ['ship'],
  tex: ['hdb-slab', 'casuarina', 'ship-hull', 'containers', 'jetty-deck'],
  free: {
    cat: [[430, 5.5, 60, 'an East Coast Park shelter roof'], [525.5, 10, 80, 'the Marine Cove play tower'], [826.5, 17, 245, "a container ship's mast"]],
    kite: KITES.map(([x, z]): [number, number, number, string] => [x, 11, z, 'a palm along East Coast beach']),
    fall: [[548, 34, 2.5, 'a Marine Parade HDB block'], [581.5, 34, -5, 'a Marine Parade HDB block'], [450, 16, 257.5, "a container ship's bridge"]],
    // the design's Lagoon Food Village, plus two more so a raid is never far off on this long strip: Big Splash at the park's
    // west end and Marine Parade Central by the station
    stalls: [{ id: 'ec-lagoon', name: 'East Coast Lagoon Food Village', x0: 840, x1: 880, z0: 81, z1: 103, h: 6, build: false },
      { id: 'big-splash', name: 'Big Splash', x0: 300, x1: 318, z0: 84, z1: 92, h: 4, build: true },
      { id: 'marine-parade-central', name: 'Marine Parade Central Food Centre', x0: 612, x1: 630, z0: 5, z1: 13, h: 4, build: true }],
    // the design's three over the shore, then a row over the slabs (above their roofs), a row out at sea, and one by the jetty
    loops: [[390, 30, 160], [600, 30, 170], [800, 30, 160],
      ...[330, 440, 550, 660, 770, 880].map((x): [number, number, number] => [x, 45, 5]), [330, 30, 240], ...[440, 550, 660, 770, 880].map((x): [number, number, number] => [x, 30, 245]),
      [670, 30, 105]],
    course: { name: 'Coast cruise', par: 31 },
  },
};
