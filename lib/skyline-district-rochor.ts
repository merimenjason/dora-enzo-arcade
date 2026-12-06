// Skyline Guardians: Little India and Kampong Glam, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-rochor owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-rochor makes
// public/art/skyline/rochor.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
//
// Kampong Glam (x > -110): Victoria Street on its west side; Haji Lane and Arab Street running east off it; Bussorah Street's
// palms leading north to the Sultan Mosque; Kampong Glam Park and the Malay Heritage Centre beyond. Bugis, the National
// Library and the Raffles Hotel are fillers. Little India (x <= -110): Serangoon Road between
// the Indian Heritage Centre and Tekka Centre, with shophouse rows along it, the House of Tan Teng Niah and an HDB block.
// The design's streets crossed its own rows (Victoria Street and the Bussorah palms ran through Haji Lane, Serangoon Road
// through Tekka), so the landmarks stay where the design puts them and the streets moved: see
// docs/skyline-chapters-notes/D.md.
import type { District, Landmark, Mover, Row } from './skyline-districts.js';
import { block, box, line } from './skyline-district-kit.js';

const PI = Math.PI;
/** Haji Lane: 13 m between its rows (so the lane's hoops at 7 m are 6 m from the walls), centre z -358 */
export const HAJI_LANE = { x0: -84, x1: -24, z: -358, w: 13 };
/** Arab Street: the road at z -400, 13 m between its rows */
export const ARAB_STREET = { x0: -84, x1: -36, z: -400, w: 13 };
/** Serangoon Road, east to west */
export const SERANGOON: [number, number][] = [[-110, -440], [-340, -475]];
const VICTORIA: [number, number][] = [[-90, -190], [-90, -470]];
const serangoonZ = (x: number): number => SERANGOON[0][1] + (SERANGOON[1][1] - SERANGOON[0][1]) * (x - SERANGOON[0][0]) / (SERANGOON[1][0] - SERANGOON[0][0]);

const MURALS = ['mural-a', 'mural-b', 'mural-c', 'mural-d', 'mural-e', 'mural-f'];
const SHOPS = ['shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d'];
const rows: Row[] = [
  // Haji Lane: ten mural shophouses a side, fronts on the lane
  { x0: HAJI_LANE.x0, z0: HAJI_LANE.z - HAJI_LANE.w / 2, n: 10, w: 6, d: 12, h: 12, yaw: 0, looks: MURALS },
  { x0: HAJI_LANE.x0, z0: HAJI_LANE.z + HAJI_LANE.w / 2, n: 10, w: 6, d: 12, h: 12, yaw: PI, looks: [...MURALS].reverse() },
  // Arab Street: eight a side
  { x0: ARAB_STREET.x0, z0: ARAB_STREET.z - ARAB_STREET.w / 2, n: 8, w: 6, d: 12, h: 12, yaw: 0, looks: SHOPS },
  { x0: ARAB_STREET.x0, z0: ARAB_STREET.z + ARAB_STREET.w / 2, n: 8, w: 6, d: 12, h: 12, yaw: PI, looks: SHOPS },
  // Little India Arcade and the Serangoon Road rows, two each side (the road runs a little north of west, so each row is
  // set back to clear it at its nearer end)
  { x0: -176, z0: -438, n: 6, w: 6, d: 12, h: 10, yaw: PI, looks: ['shophouse-b', 'mural-c', 'shophouse-d'] },
  { x0: -296, z0: -453, n: 10, w: 6, d: 12, h: 10, yaw: PI, looks: ['shophouse-a', 'mural-d', 'shophouse-c'] },
  { x0: -158, z0: -454, n: 5, w: 6, d: 12, h: 10, yaw: 0, looks: ['mural-c', 'shophouse-a', 'shophouse-c'] },
  { x0: -290, z0: -474, n: 10, w: 6, d: 12, h: 10, yaw: 0, looks: ['shophouse-d', 'mural-d', 'shophouse-b'] },
];

const landmarks: Landmark[] = [
  // the Sultan Mosque: a backdrop only, never fought over (the course keeps 40 m off it)
  { id: 'sultan-mosque', name: 'Sultan Mosque', model: 'rochor.glb#sultan-mosque', x: -10, y: 0, z: -420, yaw: PI,
    solids: [box(-25, 5, -432, -408, 12), { k: 'cap', a: [-10, 15, -420], b: [-10, 19, -420], r: 7 },
      ...([[-25, -432], [5, -432], [-25, -408], [5, -408]] as [number, number][]).map(([x, z]) => ({ k: 'cyl' as const, x, z, r: 1.5, y0: 0, y1: 22 }))] },
  // Tekka Centre's L, 5 m north of the design's spot so Serangoon Road clears it
  { id: 'tekka', name: 'Tekka Centre', model: 'rochor.glb#tekka', x: -190, y: 0, z: -475, yaw: 0,
    solids: [box(-220, -160, -485, -465, 10), box(-220, -196, -505, -485, 10)] },
  block('ihc', 'Indian Heritage Centre', 'rochor.glb#ihc', -220, -200, -430, -410, 18),
  block('tan-teng-niah', 'House of Tan Teng Niah', 'rochor.glb#tan-teng-niah', -158, -142, -526, -514, 9),
  block('heritage', 'Malay Heritage Centre', 'rochor.glb#heritage', 18, 42, -483, -467, 8, PI),
  block('rochor-hdb', 'a Rochor HDB block', 'props.glb#hdb', -305, -295, -515, -485, 36),
  block('kg-hdb', 'a Kampong Glam HDB block', 'props.glb#hdb', 35, 45, -555, -525, 36),
];
const fillers: Landmark[] = [
  // the Raffles Hotel inside the bounds, south of Bugis: in the design's spot, in the gap by the Esplanade, the story's blasts
  // from the bay reach its walls and the story's fingerprints change
  block('raffles', 'Raffles Hotel', 'rochor.glb#raffles', -62, -22, -216, -194, 14, PI),
  block('bugis-junction', 'Bugis Junction', 'rochor.glb#bugis-junction', -15, 35, -245, -215, 16, PI),
  block('national-library', 'the National Library', 'props.glb#tower-c', -55, -25, -260, -240, 50),
  // drawn only, no solids: the Deepavali light arches across Serangoon Road (the kite call's arch is the one at x -200), and
  // Haji Lane's bunting under the eaves
  ...[-150, -175, -200, -225, -250, -275].map((x, i): Landmark => ({ id: `rochor-arch-${i}`, name: 'a Serangoon Road light arch', model: 'rochor.glb#rochor-arch', x, y: 0, z: serangoonZ(x), yaw: -0.151, solids: [] })),
  ...[-70, -55, -40].map((x, i): Landmark => ({ id: `rochor-bunting-${i}`, name: 'Haji Lane bunting', model: 'rochor.glb#rochor-bunting', x, y: 9, z: HAJI_LANE.z, yaw: 0, solids: [] })),
];

const movers: Mover[] = [
  { kind: 'bus', path: VICTORIA.map(([x, z]): [number, number, number] => [x + 2, 0, z]), speed: 9, count: 2, pingpong: false },
  { kind: 'bus', path: [...VICTORIA].reverse().map(([x, z]): [number, number, number] => [x - 2, 0, z]), speed: 9, count: 2, pingpong: false },
  { kind: 'taxi', path: SERANGOON.map(([x, z]): [number, number, number] => [x, 0, z + 2.5]), speed: 11, count: 3, pingpong: false },
  { kind: 'taxi', path: [...SERANGOON].reverse().map(([x, z]): [number, number, number] => [x, 0, z - 2.5]), speed: 11, count: 3, pingpong: false },
  // the Downtown Line, in and out of its portal by Bugis
  { kind: 'mrt', path: [[-80, 0.5, -320], [40, 0.5, -320]], speed: 10, count: 1, pingpong: true },
];

export const DISTRICT: District = {
  id: 'rochor', name: 'Little India & Kampong Glam', bounds: { x0: -350, x1: 54, z0: -600, z1: -186 }, gate: [-10, 14, -290, 0], ready: false,
  station: { id: 'bugis-mrt', name: 'Bugis station', line: 'East West', x: -10, y: 4, z: -300, r: 5 },
  cells: [{ x0: -110, x1: 54, z0: -600, z1: -186 }, { x0: -350, x1: -110, z0: -600, z1: -186 }],
  water: [],
  roads: [{ pts: VICTORIA, w: 8 }, { pts: [[-90, ARAB_STREET.z], [-30, ARAB_STREET.z]], w: 8 }, { pts: [[-90, HAJI_LANE.z], [-20, HAJI_LANE.z]], w: 6 }, { pts: SERANGOON, w: 10 }],
  landmarks, rows, fillers,
  trees: [
    // Bussorah Street's palm mall, leading north to the mosque
    { kind: 'palm', at: [...line([-16, -380], [-16, -350], 6), ...line([-4, -380], [-4, -350], 6)] },
    // Kampong Glam Park, Victoria Street and Little India
    { kind: 'raintree', at: [[10, -445], [50, -430], [15, -425], [45, -455], [25, -432], [8, -458], [38, -442],
      ...line([-100, -200], [-100, -460], 26), [-200, -440], [-250, -500], [-120, -500], [-180, -540], [-260, -540], [-320, -460]] },
  ],
  movers,
  pads: [
    { id: 'raffles-hotel', name: 'Raffles Hotel roof', x: -42, y: 14, z: -205, r: 5.5 },
    { id: 'tekka', name: 'Tekka Centre roof', x: -190, y: 10, z: -475, r: 5.5 },
    { id: 'tan-teng-niah', name: 'House of Tan Teng Niah roof', x: -150, y: 9, z: -520, r: 4.5 },
    { id: 'haji-lane', name: 'a Haji Lane rooftop', x: -50, y: 12, z: -370, r: 4.5 },
    { id: 'ihc', name: 'Indian Heritage Centre roof', x: -210, y: 18, z: -420, r: 5 },
    { id: 'kg-hdb', name: 'a Kampong Glam HDB rooftop', x: 40, y: 36, z: -540, r: 4.5 },
    // added to the design's list, so every call has a pad to carry to within 70 m
    { id: 'bugis-junction', name: 'Bugis Junction roof', x: 10, y: 16, z: -230, r: 5.5 },
    { id: 'malay-heritage', name: 'Malay Heritage Centre roof', x: 30, y: 8, z: -475, r: 5 },
    { id: 'rochor-hdb', name: 'a Rochor HDB rooftop', x: -300, y: 36, z: -500, r: 4.5 },
  ],
  collectibles: [
    [-70, 3, HAJI_LANE.z], [-40, 3, HAJI_LANE.z],   // low in Haji Lane
    [-10, 29, -420],                                 // above the mosque's dome
    [-10, 3, -365],                                  // Bussorah Street
    [-175, 12.5, -475],                              // Tekka's roof
    [-150, 11.5, -520],                              // Tan Teng Niah's roof
    [30, 2, -440],                                   // Kampong Glam Park's lawn
    [40, 38.5, -540], [-300, 38.5, -500],            // the HDB roofs
    [-42, 8, -192],                                  // the Raffles Hotel veranda
  ],
  // "Kampong Glam lanes": down Haji Lane at 7 m, round the mosque at 30 m and at least 40 m out, back west and down into
  // Arab Street, then over to Tekka
  course: [[-78, 7, HAJI_LANE.z], [-30, 7, HAJI_LANE.z], [28, 30, -395], [28, 30, -465], [-50, 30, -465], [-60, 7, ARAB_STREET.z], [-190, 22, -475]],
  lods: ['sultan-mosque', 'raffles', 'tan-teng-niah'],
  tex: ['mural-a', 'mural-b', 'mural-c', 'mural-d', 'mural-e', 'mural-f', 'tekka', 'ihc-lattice', 'tan-teng-niah', 'raffles', 'heritage'],
  free: {
    cat: [[-60, 5, HAJI_LANE.z - HAJI_LANE.w / 2 + 1.5, 'a Haji Lane awning'], [-158.5, 9, -475, "Tekka Centre's roof edge"], [-150, 6, -527.5, 'the Tan Teng Niah balcony']],
    kite: [[10, 12, -445, 'a tree in Kampong Glam Park'], [50, 12, -430, 'a tree in Kampong Glam Park'], [-60, 13.5, -412, 'an Arab Street roof'],
      [-200, 12, serangoonZ(-200), 'the Serangoon Road light arches']],
    fall: [[-300, 34, -516.5, 'a Rochor HDB block'], [40, 34, -556.5, 'a Kampong Glam HDB block'], [-40, 46, -261.5, 'the National Library tower']],
    // the design's Tekka Centre, plus Albert Centre by Bugis so a raid in Kampong Glam is not far off
    stalls: [{ id: 'tekka', name: 'Tekka Centre', x0: -220, x1: -160, z0: -485, z1: -465, h: 10, build: false },
      { id: 'albert-centre', name: 'Albert Centre', x0: -64, x1: -46, z0: -304, z1: -296, h: 4, build: true }],
    loops: [[-100, 30, -320], [-220, 30, -540], [-300, 30, -420], [-290, 30, -300], [-280, 30, -230], [-190, 30, -350], [-170, 30, -260], [-310, 30, -580],
      [-70, 30, -550], [10, 30, -590], [-90, 30, -230], [30, 30, -330]],
    course: { name: 'Kampong Glam lanes', par: 43 },
  },
};
