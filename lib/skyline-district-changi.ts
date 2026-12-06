// Skyline Guardians: Jewel Changi, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-changi owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-changi makes
// public/art/skyline/changi.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
//
// Jewel's glass doughnut stands east of Changi Airport station, its door facing the station (west); inside, the Rain
// Vortex falls from the oculus into its pool, Forest Valley's terraces rise round it and Canopy Park's deck hangs on the
// east side. North of it: the Skytrain tube to Terminal 1, four jets at T1's gates, the control tower and the runway.
// Notes on where this differs from the design are in docs/skyline-chapters-notes/D.md.
import type { DShape, District, Landmark, Mover } from './skyline-districts.js';
import { block, box } from './skyline-district-kit.js';

const PI = Math.PI;
/** Jewel's middle */
export const JEWEL = { x: 1050, z: 20 };
const { x: JX, z: JZ } = JEWEL;
/** Forest Valley: four terraces rising outward from the pool, each a square ring of boxes (2.5 m a step, to 10), kept
 *  2.5 m inside the glass and open on the west so the door leads straight in */
const terraces = (): DShape[] => {
  const OX = 36, OZ = 28, DOOR = 9, out: DShape[] = [];
  for (let k = 0; k < 4; k++) {
    const ix = 18 + 4.5 * k, iz = 14 + 3.5 * k, h = 2.5 * (k + 1);
    out.push(box(JX - OX, JX + OX, JZ - OZ, JZ - iz, h), box(JX - OX, JX + OX, JZ + iz, JZ + OZ, h), box(JX + ix, JX + OX, JZ - iz, JZ + iz, h),
      box(JX - OX, JX - ix, JZ - iz, JZ - DOOR, h), box(JX - OX, JX - ix, JZ + DOOR, JZ + iz, h));
  }
  return out;
};
/** the spiral down round the Vortex: six hoops a third of a turn apart (most of two turns), 10 m from its middle (6 m clear
 *  of the water), from 26 m down to 8 m, the last on the west side facing the door */
const SPIRAL: [number, number, number][] = Array.from({ length: 6 }, (_, i): [number, number, number] => {
  const a = -PI / 3 + i * (PI * 2 / 3); return [JX + Math.cos(a) * 10, 26 - i * 3.6, JZ + Math.sin(a) * 10];
});
/** the jets at T1's gates, noses to the terminal */
const GATES = [970, 1000, 1030, 1060];

const landmarks: Landmark[] = [
  { id: 'jewel', name: 'Jewel', model: 'changi.glb#jewel', x: JX, y: 0, z: JZ, yaw: 0,
    solids: [{ k: 'shell', x: JX, z: JZ, rx: 55, ry: 36, rz: 45, t: 1.2, hole: 9, door: { yaw: -PI / 2, w: 16, h: 10 } }] },
  // the Rain Vortex: not solid (flying into it is a splash)
  { id: 'vortex', name: 'the Rain Vortex', model: 'changi.glb#vortex', x: JX, y: 0, z: JZ, yaw: 0, solids: [] },
  { id: 'forest-valley', name: 'Forest Valley', model: 'changi.glb#forest-valley', x: JX, y: 0, z: JZ, yaw: 0, solids: terraces() },
  { id: 'canopy-park', name: 'Canopy Park', model: 'changi.glb#canopy-park', x: 1085, y: 18, z: 20, yaw: 0, solids: [box(1075, 1095, 13, 27, 18, 17)] },
  block('terminal', 'Changi Airport Terminal 1', 'changi.glb#terminal', 950, 1070, -140, -100, 16),
  { id: 'tower', name: 'Changi control tower', model: 'changi.glb#tower', x: 1120, y: 0, z: -140, yaw: 0,
    solids: [{ k: 'cyl', x: 1120, z: -140, r: 3, y0: 0, y1: 38 }, { k: 'cyl', x: 1120, z: -140, r: 7, y0: 38, y1: 45 }] },
  // the Skytrain tube from T1 to Jewel at 8 m
  { id: 'skytrain', name: 'the Skytrain link', model: 'changi.glb#skytrain', x: 1030, y: 8, z: -61, yaw: 0, solids: [{ k: 'cap', a: [1030, 8, -97], b: [1030, 8, -25], r: 2 }] },
  ...GATES.map((x, i): Landmark => ({ id: `jet-${i}`, name: 'a Singapore Airlines jet', model: 'changi.glb#jet', x, y: 0, z: -164, yaw: -PI / 2,
    solids: [{ k: 'cap', a: [x, 3, -148], b: [x, 3, -180], r: 2.6 }] })),
  // the runway along the east shore, under the plane mover's path (drawn only)
  { id: 'changi-runway', name: 'the runway', model: 'changi.glb#changi-runway', x: 1157, y: 0, z: 20, yaw: 0, solids: [] },
];

const movers: Mover[] = [
  // a jet rolls down the runway and climbs out east past the edge (90 s round), and the Skytrain shuttles
  { kind: 'plane', path: [[1157, 0, 280], [1157, 0, -120], [1157, 20, -240], [1320, 120, -420]], speed: 9, count: 1, pingpong: false },
  { kind: 'mrt', path: [[1030, 8, -95], [1030, 8, -27]], speed: 8, count: 1, pingpong: true },
];

export const DISTRICT: District = {
  id: 'changi', name: 'Jewel Changi', bounds: { x0: 921, x1: 1180, z0: -260, z1: 300 }, gate: [980, 14, 40, -PI / 2], ready: false,
  station: { id: 'changi-airport-mrt', name: 'Changi Airport station', line: 'East West', x: 980, y: 4, z: 40, r: 5 },
  cells: [{ x0: 921, x1: 1180, z0: -60, z1: 300 }, { x0: 921, x1: 1180, z0: -260, z1: -60 }],
  water: [],
  roads: [{ pts: [[930, 60], [1110, 60]], w: 10 }, { pts: [[940, -90], [1100, -90]], w: 12 }],
  landmarks, rows: [], fillers: [],
  trees: [
    { kind: 'raintree', at: [[960, 80], [990, 85], [1020, 90], [1080, 90], [1110, 80], [940, 0], [945, -40], [1120, 30], [1120, -20], [960, -85], [1060, -85], [990, -82]] },
    { kind: 'palm', at: [[960, 20], [960, 60], [1000, 75], [1100, 70]] },
  ],
  movers,
  pads: [
    { id: 'canopy-park', name: 'Canopy Park, inside Jewel', x: 1085, y: 18, z: 20, r: 5 },
    { id: 'changi-tower', name: 'the control tower cab roof', x: 1120, y: 45, z: -140, r: 4.5 },
    { id: 't1-roof', name: 'the Terminal 1 roof', x: 1010, y: 16, z: -120, r: 6 },
  ],
  collectibles: [
    [1060, 38, 20],                                                     // the oculus rim
    [JX + 8 * Math.cos(PI / 3), 26, JZ + 8 * Math.sin(PI / 3)], [JX - 8, 18, JZ], [JX + 8 * Math.cos(-PI / 3), 12, JZ + 8 * Math.sin(-PI / 3)], // round the Vortex
    [1085, 20.5, 20],                                                   // Canopy Park
    [1040, 18.5, -120],                                                 // the terminal roof
    [1120, 47.5, -140],                                                 // the tower cab
    [1000, 8, -178],                                                    // a jet's tail
    [1157, 2, -245],                                                    // the runway's end
    [1030, 11.5, -60],                                                  // on the Skytrain
  ],
  // "Vortex dive": in at the oculus, two turns down round the Vortex, out of the west door, then up round the control tower
  course: [[JX, 40, JZ], ...SPIRAL, [983, 6, JZ], [1100, 28, -140], [1120, 42, -162], [1142, 52, -140]],
  lods: ['jewel', 'forest-valley', 'jet'],
  tex: ['jewel-glass', 'vortex-water', 'terminal', 'tower', 'jet-sia', 'runway'],
  free: {
    // every call is outside Jewel: a chase that starts outside can't find its way in through the glass (the design's Canopy
    // Park cat and Forest Valley kites moved to a jet's tail and the raintrees by Terminal 1)
    cat: [[1030, 9, -183, "a jet's tail fin"], [1128.5, 44, -140, "the control tower's railing"], [1030, 11.5, -80, 'the Skytrain']],
    kite: [[960, 11, -85, 'a raintree by Terminal 1'], [1060, 11, -85, 'a raintree by Terminal 1']],
    fall: [[1120, 40, -148.5, 'the control tower cab'], [1010, 14, -141.5, 'the Terminal 1 roof'], [JX, 37.5, JZ + 11, "Jewel's oculus rim"]],
    // not Jewel's food hall (inside, too tight for a chase) but Terminal 1's food court, the building itself: with no stall
    // here a raid called over Changi would be at Satay by the Bay, 900 m away;
    stalls: [{ id: 't1-food-court', name: 'the Terminal 1 food court', x0: 980, x1: 1040, z0: -135, z1: -105, h: 16, build: false },
      // and the Changi Village Hawker Centre south of Jewel, so a raid over the south half is not 400 m off
      { id: 'changi-village', name: 'Changi Village Hawker Centre', x0: 990, x1: 1010, z0: 226, z1: 234, h: 4, build: true }],
    // the design's two, then enough round the edges that a call or a loop is within 80 m everywhere
    loops: [[1000, 40, 180], [1100, 40, -40], [930, 40, -250], [990, 40, -230], [1110, 40, -250], [930, 40, -110], [950, 40, 30], [1110, 40, 10],
      [1130, 40, 110], [990, 40, 105], [930, 40, 170], [1110, 40, 150], [1110, 40, 230], [990, 40, 270], [1110, 40, 270]],
    course: { name: 'Vortex dive', par: 38 },
  },
};
