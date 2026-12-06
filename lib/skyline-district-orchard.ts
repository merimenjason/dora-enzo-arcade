// Skyline Guardians: Orchard Road, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-orchard owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-orchard makes
// public/art/skyline/orchard.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
//
// Orchard Road runs west from Dhoby Ghaut (x -370) to ION (x -710), kinking at Somerset. North of it (z more negative): the
// Istana and its lawn, the Mandarin, Tangs and ION; south of it: Plaza Singapura, Paragon, Ngee Ann City with the Christmas
// tree in its plaza, and Wisma Atria; Fort Canning's hill to the south-east and Newton Food Centre up north. Where this
// differs from the design's table (the station beside the tree, not under it; Paragon and Wisma 2 m apart from Ngee Ann;
// a second stall) is in docs/skyline-chapters-notes/D.md.
import type { District, Landmark, Mover } from './skyline-districts.js';
import { box, line } from './skyline-district-kit.js';

const PI = Math.PI;
/** Orchard Road's centreline, east to west, with the kink at Somerset */
export const ROAD: [number, number][] = [[-370, -300], [-500, -302], [-710, -318]];
/** the road's centre z at an x */
export const roadZ = (x: number): number => {
  const [a, b] = x >= ROAD[1][0] ? [ROAD[0], ROAD[1]] : [ROAD[1], ROAD[2]];
  return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
};
/** the eight Christmas light-up arches, east to west every 40 m; legs 9 m to each side of the centreline */
export const ARCHES: number[] = [-420, -460, -500, -540, -580, -620, -660, -700];
const arch = (x: number, i: number): Landmark => {
  const z = roadZ(x);
  return { id: `light-arch-${i}`, name: 'Christmas light-up arch', model: 'orchard.glb#light-arch', x, y: 0, z, yaw: 0,
    solids: [{ k: 'cap', a: [x, 0, z - 9], b: [x, 12, z - 9], r: 0.8 }, { k: 'cap', a: [x, 0, z + 9], b: [x, 12, z + 9], r: 0.8 }] };
};
/** raintrees along both pavements, 11 m from the centreline, where nothing stands */
const pavement = (side: number): [number, number][] =>
  line([-380, 0], [-712, 0], 17).map(([x]): [number, number] => [x, roadZ(x) + side * 11.5]);

const landmarks: Landmark[] = [
  { id: 'fort-canning', name: 'Fort Canning hill and the Fort Gate', model: 'orchard.glb#fort-canning', x: -385, y: 0, z: -225, yaw: 0,
    solids: [{ k: 'dome', x: -385, z: -225, rx: 35, ry: 16, rz: 30 }] },
  // the Istana faces south over its lawn to the gate on Orchard Road
  { id: 'istana', name: 'The Istana', model: 'orchard.glb#istana', x: -425, y: 0, z: -405, yaw: 0,
    solids: [box(-442, -408, -415, -395, 14), box(-429, -422, -406, -399, 22.5)] }, // the cupola tower as the model has it (A-orchard)
  { id: 'istana-gate', name: 'The Istana gate', model: 'orchard.glb#istana-gate', x: -395, y: 0, z: -318, yaw: 0, solids: [box(-403, -387, -319.5, -316.5, 7)] },
  { id: 'plaza-sing', name: 'Plaza Singapura', model: 'orchard.glb#plaza-sing', x: -430, y: 0, z: -275, yaw: PI, solids: [box(-455, -405, -290, -260, 18)] },
  { id: 'mandarin', name: 'Mandarin Orchard', model: 'orchard.glb#mandarin', x: -475, y: 0, z: -345, yaw: 0, solids: [box(-486, -464, -356, -334, 50)] },
  // Paragon 2 m east of the design's spot, so it stands apart from Ngee Ann City
  { id: 'paragon', name: 'Paragon', model: 'orchard.glb#paragon', x: -513, y: 0, z: -268, yaw: PI, solids: [box(-528, -498, -280, -256, 24)] },
  { id: 'ngee-ann', name: 'Ngee Ann City', model: 'orchard.glb#ngee-ann', x: -560, y: 0, z: -270, yaw: PI,
    solids: [box(-590, -530, -285, -255, 14), box(-583, -567, -278, -262, 40), box(-553, -537, -278, -262, 40)] },
  // the tree in the civic plaza: a trunk and the cone as three stacked rings
  { id: 'xmas-tree', name: 'The Christmas tree at Ngee Ann City', model: 'orchard.glb#xmas-tree', x: -560, y: 0, z: -293, yaw: 0,
    solids: [{ k: 'cyl', x: -560, z: -293, r: 1, y0: 0, y1: 18 }, { k: 'cyl', x: -560, z: -293, r: 6, y0: 2, y1: 8 },
      { k: 'cyl', x: -560, z: -293, r: 4, y0: 8, y1: 13 }, { k: 'cyl', x: -560, z: -293, r: 2, y0: 13, y1: 18 }] },
  // Wisma Atria 2 m west of the design's spot, apart from Ngee Ann City
  { id: 'wisma', name: 'Wisma Atria', model: 'orchard.glb#wisma', x: -607, y: 0, z: -270, yaw: PI, solids: [box(-622, -592, -282, -258, 12)] },
  { id: 'tangs', name: 'Tangs and the Marriott', model: 'orchard.glb#tangs', x: -610, y: 0, z: -345, yaw: 0,
    // the Marriott tower stands at the back left of the store, as the model has it (A-orchard): no wall over the store's front roof
    solids: [box(-624, -596, -356, -334, 12), box(-622.5, -612.1, -355.4, -345.8, 34), { k: 'cyl', x: -617.3, z: -350.6, r: 4, y0: 34, y1: 40 }] },
  { id: 'ion', name: 'ION Orchard', model: 'orchard.glb#ion', x: -655, y: 0, z: -345, yaw: 0,
    solids: [box(-683, -627, -362, -328, 14), { k: 'cyl', x: -668, z: -350, r: 9, y0: 0, y1: 70 }] },
  { id: 'newton', name: 'Newton Food Centre', model: 'orchard.glb#newton', x: -430, y: 0, z: -452, yaw: 0, solids: [box(-450, -410, -463, -441, 6)] },
  ...ARCHES.map(arch),
];

const both = (kind: Mover['kind'], speed: number, count: number, off: number): Mover[] => [
  { kind, path: ROAD.map(([x, z]): [number, number, number] => [x, 0, z + off]), speed, count, pingpong: false },
  { kind, path: [...ROAD].reverse().map(([x, z]): [number, number, number] => [x, 0, z - off]), speed, count, pingpong: false },
];

export const DISTRICT: District = {
  id: 'orchard', name: 'Orchard Road', bounds: { x0: -720, x1: -351, z0: -470, z1: -186 }, gate: [-575, 14, -293, PI / 2], ready: false,
  // beside the Christmas tree, not under it: the design's spot (-560, -300) is inside the tree's lowest ring
  station: { id: 'orchard-mrt', name: 'Orchard station', line: 'North South', x: -575, y: 4, z: -293, r: 5 },
  cells: [{ x0: -500, x1: -351, z0: -470, z1: -186 }, { x0: -720, x1: -500, z0: -470, z1: -186 }],
  water: [],
  roads: [{ pts: ROAD, w: 14 }],
  landmarks, rows: [], fillers: [],
  trees: [{ kind: 'raintree', at: [
    ...pavement(1), ...pavement(-1),
    // the Istana's lawn (round the story's lawn pad at (-425, -380)) and Fort Canning's slopes
    [-455, -385], [-455, -365], [-455, -345], [-395, -385], [-395, -365], [-395, -345], [-445, -332], [-405, -332], [-440, -360], [-410, -360],
    [-445, -372], [-418, -372], [-470, -395], [-380, -395], [-425, -335],
    [-380, -240], [-400, -235], [-365, -225], [-405, -215], [-390, -205], [-370, -210], [-360, -240], [-410, -245], [-395, -250], [-375, -252], [-415, -228], [-355, -215],
  ] }],
  movers: [...both('bus', 9, 3, 3.5), ...both('taxi', 12, 3, 3.5), ...both('car', 11, 4, 3.5)],
  pads: [
    { id: 'ion-podium', name: 'ION Orchard podium roof', x: -640, y: 14, z: -345, r: 6 },
    { id: 'ngee-ann-tower', name: 'a Ngee Ann City tower', x: -575, y: 40, z: -270, r: 5 },
    { id: 'mandarin', name: 'Mandarin Orchard roof', x: -475, y: 50, z: -345, r: 5 },
    { id: 'wisma', name: 'Wisma Atria roof', x: -605, y: 12, z: -270, r: 5 },
    { id: 'plaza-sing', name: 'Plaza Singapura roof', x: -430, y: 18, z: -275, r: 5.5 },
    { id: 'newton', name: 'Newton Food Centre roof', x: -430, y: 6, z: -452, r: 5 },
  ],
  collectibles: [
    [-668, 72.5, -350],                                                       // ION's tower top
    [-460, 4, roadZ(-460)], [-540, 4, roadZ(-540)], [-620, 4, roadZ(-620)], [-700, 4, roadZ(-700)], // under four arches
    [-560, 21.5, -293],                                                       // the tree's star
    [-425, 24.5, -405],                                                       // the Istana's tower
    [-385, 3, -259],                                                          // Fort Canning's gate
    [-475, 53, -345],                                                         // the Mandarin's crown
    [-420, 8.5, -452],                                                        // Newton's roof
  ],
  // "Christmas light-up run": the eight arches in order, east to west, at 8 m
  course: ARCHES.map((x): [number, number, number] => [x, 8, roadZ(x)]),
  lods: ['istana', 'tangs', 'xmas-tree', 'ion'],
  tex: ['ion-led', 'ngee-ann', 'wisma-blue', 'paragon', 'mandarin', 'plaza-sing', 'istana-wall', 'xmas-bulbs'],
  free: {
    cat: [[-655, 10, -326.5, "ION Orchard's LED front"], [-560, 19.5, -293, "the Christmas tree's star"], [-487.5, 48, -345, "the Mandarin Orchard's crown"]],
    kite: [[-445, 12, -372, "an Istana lawn tree"], [-418, 12, -372, "an Istana lawn tree"], [-380, 24, -240, "a raintree on Fort Canning"]],
    fall: [[-668, 60, -360.5, 'the ION Orchard tower'], [-575, 36, -279.5, 'a Ngee Ann City tower'], [-475, 46, -357.5, 'the Mandarin Orchard roof']],
    // the design's Newton Food Centre, plus the food court in Wisma Atria so a raid at the belt's west end is not far off
    stalls: [{ id: 'newton', name: 'Newton Food Centre', x0: -450, x1: -410, z0: -463, z1: -441, h: 6, build: false },
      { id: 'food-republic-wisma', name: 'Food Republic at Wisma Atria', x0: -620, x1: -594, z0: -280, z1: -260, h: 12, build: false }],
    loops: [[-560, 40, -320], [-420, 30, -230], [-670, 30, -420], [-660, 30, -230], [-540, 30, -430], [-520, 40, -215], [-385, 25, -445], [-480, 25, -440]],
    course: { name: 'Christmas light-up run', par: 24 },
  },
};
