// Skyline Guardians: Sentosa, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-sentosa owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-sentosa makes
// public/art/skyline/sentosa.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
//
// HarbourFront and Mount Faber sit on the mainland shore, the channel (z 250..300) runs under the cable car, and the island
// (Resorts World, the Universal Studios globe, Imbiah, Fort Siloso and Siloso Beach) lies south of it. Notes on where this
// differs from the design's table (the station moved 10 m north onto land, VivoCity 2 m south, a VivoCity roof pad added)
// are in docs/skyline-chapters-notes/D.md.
import type { District, Landmark, Mover } from './skyline-districts.js';
import { box, line, ring } from './skyline-district-kit.js';

const PI = Math.PI;
type P3 = [number, number, number];

/** the cable car lines, cable top to cable top: the Mount Faber Line from Faber Peak via the HarbourFront tower to Imbiah,
 *  and the Sentosa Line from Imbiah to Siloso Point. Two cables 4 m apart; cabins hang 3 m under them (movers, not solid) */
export const FABER_LINE: P3[] = [[-470, 34, 215], [-390, 42, 240], [-330, 30, 400]];
export const SENTOSA_LINE: P3[] = [[-330, 30, 400], [-505, 14, 445]];
/** a cabin's loop round a line: out along one cable and back along the other (each 2 m to a side), 3 m under the cable */
const cabinLoop = (pts: P3[]): P3[] => {
  const [a, b] = [pts[0], pts[pts.length - 1]], L = Math.hypot(b[0] - a[0], b[2] - a[2]), sx = -(b[2] - a[2]) / L * 2, sz = (b[0] - a[0]) / L * 2;
  const out = pts.map(([x, y, z]): P3 => [x + sx, y - 3, z + sz]), back = [...pts].reverse().map(([x, y, z]): P3 => [x - sx, y - 3, z - sz]);
  return [...out, ...back];
};
/** Siloso Beach's palms, along the sand */
const SILOSO_PALMS = line([-538, 478], [-402, 478], 4.7);
const palm = (k: number): [number, number] => SILOSO_PALMS[k];

const landmarks: Landmark[] = [
  // Mount Faber: the hill, with Faber Peak's cable car station on its top (the pad is the station roof)
  { id: 'faber', name: 'Mount Faber and Faber Peak', model: 'sentosa.glb#faber', x: -470, y: 0, z: 215, yaw: 0,
    solids: [{ k: 'dome', x: -470, z: 215, rx: 40, ry: 30, rz: 30 }, box(-477, -463, 210, 220, 34, 28)] },
  // VivoCity's wavy roof, on the HarbourFront shore (2 m south of the design's spot, clear of the station canopy)
  { id: 'vivocity', name: 'VivoCity', model: 'sentosa.glb#vivocity', x: -380, y: 0, z: 215, yaw: 0, solids: [box(-420, -340, 202, 228, 14)] },
  { id: 'cable-tower', name: 'HarbourFront cable car tower', model: 'sentosa.glb#cable-tower', x: -390, y: 0, z: 240, yaw: 0,
    solids: [{ k: 'cyl', x: -390, z: 240, r: 3, y0: 0, y1: 42 }] },
  // Imbiah: the hill, with Sentosa station on top where the two lines meet
  { id: 'imbiah', name: 'Imbiah and Sentosa station', model: 'sentosa.glb#imbiah', x: -330, y: 0, z: 400, yaw: 0,
    solids: [{ k: 'dome', x: -330, z: 400, rx: 35, ry: 18, rz: 30 }, box(-338, -322, 394, 406, 30, 16)] },
  // the Universal Studios globe on its fountain plinth (the scene turns its uss-ring child, as the Flyer's wheel); the ball is a
  // 1 m capsule, as a cap whose ends meet divides by zero in pushOut
  { id: 'uss-globe', name: 'Universal Studios globe', model: 'sentosa.glb#uss-globe', x: -262, y: 0, z: 335, yaw: 0,
    solids: [{ k: 'cyl', x: -262, z: 335, r: 8, y0: 0, y1: 3 }, { k: 'cap', a: [-262, 8.5, 335], b: [-262, 9.5, 335], r: 5 }] },
  // Resorts World
  { id: 'hardrock', name: 'Hard Rock Hotel Singapore', model: 'sentosa.glb#hardrock', x: -200, y: 0, z: 370, yaw: 0, solids: [box(-220, -180, 360, 380, 20)] },
  { id: 'crockfords', name: 'Crockfords Tower', model: 'sentosa.glb#crockfords', x: -170, y: 0, z: 405, yaw: 0, solids: [{ k: 'cyl', x: -170, z: 405, r: 9, y0: 0, y1: 24 }] },
  // the crystal canopy over the plaza (11 m west and 2 m south of the design's spot, so it clears the Hard Rock's walls)
  { id: 'rws-canopy', name: 'Resorts World crystal canopy', model: 'sentosa.glb#rws-canopy', x: -236, y: 0, z: 382, yaw: 0, solids: [box(-251, -221, 374, 390, 8.5, 7.5)] },
  // Fort Siloso Skywalk: the lift tower and its bridge 40 m to the fort
  { id: 'skywalk', name: 'Fort Siloso Skywalk', model: 'sentosa.glb#skywalk', x: -512, y: 0, z: 380, yaw: 0,
    solids: [box(-515, -509, 377, 383, 18), { k: 'cap', a: [-514, 15, 382], b: [-538, 15, 410], r: 1.5 }] },
  // Siloso Beach: the lifeguard tower and six beach huts
  { id: 'lifeguard', name: 'Siloso Beach lifeguard tower', model: 'sentosa.glb#lifeguard', x: -450, y: 0, z: 500, yaw: PI, solids: [box(-451.5, -448.5, 498.5, 501.5, 6)] },
  ...([-532, -517, -502, -487, -418, -405] as number[]).map((x, i): Landmark => ({
    id: `beach-hut-${i}`, name: 'Siloso Beach hut', model: 'sentosa.glb#beach-hut', x, y: 0, z: 488, yaw: PI, solids: [box(x - 2, x + 2, 486, 490, 6)] })),
];

const movers: Mover[] = [
  { kind: 'cablecar', path: cabinLoop(FABER_LINE), speed: 4, count: 12, pingpong: false },
  { kind: 'cablecar', path: cabinLoop(SENTOSA_LINE), speed: 4, count: 8, pingpong: false },
  // the ferry across the channel, and the Sentosa Express on its 6 m viaduct from VivoCity to Resorts World
  { kind: 'bumboat', path: [[-290, 0.2, 206], [-290, 0.2, 296]], speed: 4, count: 1, pingpong: true },
  { kind: 'mrt', path: [[-335, 6, 225], [-300, 6, 300], [-245, 6, 355]], speed: 12, count: 1, pingpong: true },
];

export const DISTRICT: District = {
  id: 'sentosa', name: 'Sentosa', bounds: { x0: -560, x1: -120, z0: 186, z1: 540 }, gate: [-380, 14, 196, PI], ready: false,
  station: { id: 'harbourfront-mrt', name: 'HarbourFront station', line: 'North East', x: -380, y: 4, z: 195, r: 5 },
  cells: [{ x0: -560, x1: -120, z0: 186, z1: 300 }, { x0: -560, x1: -120, z0: 300, z1: 540 }],
  cables: [FABER_LINE, SENTOSA_LINE],
  water: [{ k: 'river', pts: [[-560, 275], [-120, 275]], w: 50 }],
  roads: [{ pts: [[-520, 462], [-330, 445], [-215, 425]], w: 6 }],
  landmarks, rows: [],
  // Siloso Beach's sand under the palms, huts and lifeguard tower (drawn only)
  fillers: [{ id: 'siloso-sand', name: 'Siloso Beach', model: 'sentosa.glb#siloso-sand', x: -470, y: 0, z: 497, yaw: 0, solids: [] }],
  trees: [
    { kind: 'palm', at: SILOSO_PALMS },
    { kind: 'raintree', at: [...ring(-330, 400, 30, 24, 10).map(([x, , z]): [number, number] => [x, z]), ...ring(-470, 215, 34, 22, 10).map(([x, , z]): [number, number] => [x, z])] },
  ],
  movers,
  pads: [
    { id: 'faber-peak', name: 'Faber Peak station roof', x: -470, y: 34, z: 215, r: 5.5 },
    { id: 'vivocity', name: 'VivoCity roof', x: -380, y: 14, z: 215, r: 5.5 },
    { id: 'imbiah', name: 'Sentosa station roof at Imbiah', x: -330, y: 30, z: 400, r: 5.5 },
    { id: 'hard-rock', name: 'Hard Rock Hotel roof', x: -200, y: 20, z: 370, r: 5.5 },
    { id: 'skywalk', name: 'Fort Siloso Skywalk top', x: -512, y: 18, z: 380, r: 4.5 },
    { id: 'siloso-lifeguard', name: 'the Siloso Beach lifeguard tower', x: -450, y: 6, z: 500, r: 4 },
  ],
  collectibles: [
    [-381, 26, 265], [-371, 24, 290],         // over the channel, under the cables
    [-262, 16, 335],                          // on the globe's top
    [-190, 22, 375], [-170, 26, 405],         // the Hard Rock and Crockfords roofs
    [-310, 11, 420],                          // on Imbiah's hill
    [-512, 21, 380],                          // the Skywalk's top
    [-520, 3, 470], [-480, 3, 470], [-430, 3, 492], // along Siloso Beach
  ],
  // "Cable car glide": from Faber Peak along the Mount Faber Line to Imbiah, along the Sentosa Line to Siloso Point, then down
  // onto the beach; every hoop at least 6 m from a solid and 7.5 m from the cabins' path
  course: [[-443, 32, 211], [-405, 30, 262], [-374, 30, 324], [-365, 30, 380], [-393, 20, 406], [-455, 15, 420], [-500, 10, 464], [-450, 7, 485]],
  lods: ['faber', 'cable-tower', 'imbiah', 'uss-globe', 'skywalk'],
  tex: ['vivocity', 'hardrock', 'crockfords', 'sand', 'beach-hut', 'cabin-red', 'uss-band'],
  free: {
    cat: [[-430, 37, 228, 'a Mount Faber Line cabin'], [-159.5, 20, 405, 'the Crockfords Tower ledge'], [-526, 17.6, 396, 'the Fort Siloso Skywalk bridge']],
    kite: [[palm(8)[0], 10, palm(8)[1], 'a Siloso Beach palm'], [palm(14)[0], 10, palm(14)[1], 'a Siloso Beach palm'], [palm(24)[0], 10, palm(24)[1], 'a Siloso Beach palm'],
      [-182, 21.5, 362, 'the Hard Rock Hotel roof edge'], [-393, 41, 243, 'the cable car tower crossbar']],
    fall: [[-470, 33, 208.5, "Faber Peak's lookout"], [-512, 16, 375.5, 'the Fort Siloso Skywalk'], [-200, 18, 358.5, 'the Hard Rock Hotel roof'],
      [-330, 28, 392.5, 'Sentosa station at Imbiah']],
    // the design's Malaysian Food Street, plus two more so a raid is never far off on this big map: the food court in VivoCity
    // (the building itself) and Coastes on Siloso Beach
    stalls: [{ id: 'malaysian-food-street', name: 'Malaysian Food Street', x0: -250, x1: -232, z0: 412, z1: 420, h: 5, build: true },
      { id: 'food-republic-vivocity', name: 'Food Republic at VivoCity', x0: -405, x1: -355, z0: 206, z1: 224, h: 14, build: false },
      { id: 'coastes', name: 'Coastes on Siloso Beach', x0: -478, x1: -462, z0: 484, z1: 490, h: 4, build: true }],
    loops: [[-300, 30, 270], [-430, 30, 460], [-520, 30, 250], [-160, 30, 250], [-160, 30, 490], [-300, 30, 510], [-530, 30, 530], [-240, 30, 300], [-270, 30, 440], [-430, 30, 340], [-290, 30, 205]],
    course: { name: 'Cable car glide', par: 34 },
  },
};

