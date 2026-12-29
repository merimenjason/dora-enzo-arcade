// Merlion on Leave: the model city, as data. Two boards (Marina Bay and East Coast Park), each a table-top diorama seen by a
// camera that always looks north (-z), so tall things stand along the north edge and nothing hides the streets. Units: the
// Merlion is 10 high, a person 1, a car 2.4 long; the landmark models are shrunk to match (`k`). No DOM, no Three.js.
export type BoardId = 'bay' | 'coast';
export type Bounds = { x0: number; x1: number; z0: number; z1: number };
/** what the Merlion, the water and the toys bump into */
export interface Solid { id: string; kind: 'box' | 'cyl' | 'dome'; x: number; z: number; /** half sizes (cyl: rx is the radius) */ rx: number; rz: number; y0: number; y1: number }
/** a landmark model: file, node, where, scale, turn */
export interface Model { file: string; node: string; x: number; z: number; k: number | [number, number, number]; ry: number; y?: number }
export type Kind = 'car' | 'bus' | 'person' | 'otter' | 'bike' | 'durian' | 'cone' | 'ball' | 'duck' | 'boat' | 'parasol' | 'stool' | 'tent' | 'bin' | 'table' | 'tissue' | 'lid' | 'nut';
export type Role = 'tourist' | 'walker' | 'jogger' | 'auntie' | 'player' | 'couple' | 'camper' | 'uncle' | 'coach' | 'sleeper' | 'keeper' | 'climber' | 'officer';
export interface Spawn { k: Kind; x: number; z: number; yaw?: number; y?: number; role?: Role; /** follows this path */ path?: number; s?: number; dir?: 1 | -1; /** wanders this far from home */ roam?: number; col?: number; /** not there until its job begins */ off?: boolean; /** belongs to a line of the leave form */ job?: string }
export interface Path { pts: [number, number][]; loop: boolean; w: number; kind: 'road' | 'walk' | 'water' }
export interface Pit { x: number; z: number }
export interface Board {
  id: BoardId; name: string; bounds: Bounds; walk: Bounds; start: { x: number; z: number; face: number };
  /** more than 0 inside the water, the depth in units from the shore */
  water(x: number, z: number): number;
  solids: Solid[]; models: Model[]; paths: Path[]; trees: { x: number; z: number; k: number; palm: boolean; birds: number }[]; puddles: [number, number, number][]; spawns: Spawn[];
  /** flat rectangles painted on the ground, bottom first */
  lawns: { x: number; z: number; rx: number; rz: number; c: number }[];
  /** plain blocks: the shophouses, the hawker centre, the far towers */
  blocks: { x: number; z: number; rx: number; rz: number; h: number; c: number; roof?: number; far?: boolean }[];
  pits: Pit[]; stalls: Pit[];
}

/** a small seeded generator (mulberry32) */
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** how far inside a rounded rectangle a point is (negative outside) */
export const inRound = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, r: number) => { const qx = Math.abs(x - cx) - hx + r, qz = Math.abs(z - cz) - hz + r; return r - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0); };
function roundLoop(cx: number, cz: number, hx: number, hz: number, r: number): [number, number][] {
  const out: [number, number][] = []; const c: [number, number, number][] = [[cx + hx - r, cz - hz + r, -90], [cx + hx - r, cz + hz - r, 0], [cx - hx + r, cz + hz - r, 90], [cx - hx + r, cz - hz + r, 180]];
  for (const [x, z, a0] of c) for (let k = 0; k <= 8; k++) { const a = ((a0 + (k * 90) / 8) * Math.PI) / 180; out.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
  return out;
}
export const pathLen = (p: Path) => { let l = 0; for (let i = 0; i < p.pts.length - (p.loop ? 0 : 1); i++) { const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length]; l += Math.hypot(b[0] - a[0], b[1] - a[1]); } return l; };

// ---- Marina Bay ----
export const PLINTH = { x: -34, z: 6, r: 3.1, h: 1.3 };
/** the Merlion Cub's own small plinth, behind the big one, and the puddles it would like to land in: the last stop is home */
export const CUB = { x: -42, z: 0, r: 1.5, h: 0.6 }, SPLOSH: [number, number][] = [[-39, 12], [-29, 15], [-28.5, 3], [-35, -5], [CUB.x, CUB.z]];
export const DOMES = [{ x: -45, z: -39, rx: 13.5, ry: 10.6, rz: 11.5 }, { x: -18.5, z: -40, rx: 11.5, ry: 8.8, rz: 10 }];
export const FLYER = { x: 11, z: -41, r: 16, hub: 16.5, k: 0.55 };
export const MBS = { x: 52, z: -39, k: 0.45, roof: 27, /** the pool, on the deck */ pool: { x: 52, z: -36.6, rx: 13, rz: 2.2 } };
export const PITCH = { x: 18, z: -5, rx: 9.5, rz: 5.5 };
/** the aunties' lawn, where their bus should be put down, and where it is stuck */
export const LAWN = { x: -63.5, z: 24, r: 15 }, BUSTOP = { x: -49.5, z: 24, r: 4.6 }, STUCK = { x: -38, z: 23 };
/** Lau Pa Sat: the tables somebody has reserved with a packet of tissue, and the one reserved by a sleeping cat */
export const TABLES: [number, number][] = [[-37, 38], [-33.5, 43.5], [-37.5, 49], [-10, 38], [-6, 42.5], [-10.5, 47.5], [-3, 48.5]], NAP = { x: -21.5, z: 51 };
/** the durian lorry: its bed is open at the top */
/** where the tourists want their photo */
export const PHOTO = { x: 33, z: 37, r: 7 };
/** the Fullerton's roof, for the wedding */
export const ROOF = { x: -66, z: -14, r: 6.4 };
/** three paddling pools on the beach: k is the size */
export const TUBS = [{ x: -34, z: 9, k: 1 }, { x: -41, z: 10, k: 1.6 }, { x: -50, z: 9, k: 2.3 }];
export const LORRY = { x: 55, z: 45, rx: 3.6, rz: 2.1, h: 1.1 };
const BAYW = { x: 8, z: 4, hx: 34, hz: 17, r: 11 };
const bayWater = (x: number, z: number) => { const d = inRound(x, z, BAYW.x, BAYW.z, BAYW.hx, BAYW.hz, BAYW.r); if (d <= 0) return d; const p = Math.max(Math.abs(x - PITCH.x) - PITCH.rx, Math.abs(z - PITCH.z) - PITCH.rz); return Math.min(d, p); };
function bay(): Board {
  const r = rng(1972), spawns: Spawn[] = [], road = roundLoop(5, 4, 52, 27.5, 15), walk = roundLoop(8, 4, 38, 20.5, 13), swim = roundLoop(-2, 6, 18, 9, 8);
  const paths: Path[] = [{ pts: road, loop: true, w: 6.4, kind: 'road' }, { pts: walk, loop: true, w: 2.4, kind: 'walk' }, { pts: swim, loop: true, w: 0, kind: 'water' }], L = pathLen(paths[0]), W = pathLen(paths[1]);
  for (let i = 0; i < 38; i++) spawns.push({ k: i % 6 === 2 ? 'bus' : 'car', x: 0, z: 0, path: 0, s: (Math.floor(i / 2) + (i % 2) * 0.5) * (L / 19), dir: i % 2 ? 1 : -1, col: i % 6 === 2 ? (i % 4 === 2 ? 0 : 1) : Math.floor(r() * 7) });
  for (let i = 0; i < 34; i++) spawns.push({ k: 'person', role: 'jogger', x: 0, z: 0, path: 1, s: (i * W) / 34 + r() * 3, dir: r() < 0.5 ? 1 : -1 });
  for (let i = 0; i < 5; i++) spawns.push({ k: 'boat', x: 0, z: 0, path: 2, s: i * 17, dir: 1, col: i });
  const folk = (n: number, x: number, z: number, rad: number, role: Role = 'walker') => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = rad * Math.sqrt(r()); spawns.push({ k: 'person', role, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, roam: rad }); } };
  folk(22, -33, 14, 5, 'tourist'); folk(8, -38, -4, 4, 'tourist'); folk(14, -31.5, -29.5, 1.8); folk(14, 11, -30.5, 3); folk(16, 50, -30.5, 3); folk(10, 48, 4, 3.5); folk(18, -22, 44, 14); folk(10, 30, 42, 6); folk(10, 68, 12, 5); folk(12, -64, 6, 5); folk(8, 10, 40, 6);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) spawns.push({ k: 'person', role: 'auntie', x: -72 + i * 2.7, z: 20 + j * 2.7, yaw: 0 });
  spawns.push({ k: 'person', role: 'coach', x: -66.6, z: 31.5, yaw: Math.PI, off: true, job: 'bus' }, { k: 'bus', x: STUCK.x, z: STUCK.z, yaw: 1.2, col: 1, job: 'bus' });
  for (const s of [-1, 1]) spawns.push({ k: 'person', role: 'keeper', x: PITCH.x + s * (PITCH.rx - 1.1), z: PITCH.z, yaw: -s * Math.PI / 2, col: s });
  for (let i = 0; i < 10; i++) spawns.push({ k: 'person', role: 'player', x: PITCH.x - 7 + (i % 5) * 3.4, z: PITCH.z + (i < 5 ? -2.4 : 2.4), roam: 3, col: i < 5 ? 0 : 1 });
  spawns.push({ k: 'ball', x: PITCH.x - 1, z: PITCH.z, col: 0 }); spawns.push({ k: 'duck', x: -6, z: 11, yaw: 0.6 });
  spawns.push({ k: 'person', role: 'couple', x: -57.6, z: -1, yaw: 0, col: 0, job: 'wed' }, { k: 'person', role: 'couple', x: -56, z: -1, yaw: 0, col: 1, job: 'wed' });
  // a long row along the front, round the bend, and up to the back of the lorry
  { const P: [number, number][] = [[-8, 37], [24, 37], [38, 36.6], [45.5, 38.6], [50.4, 43.6]]; let k = 0, d = 0, n = 0; while (k < P.length - 1) { const [ax, az] = P[k], [bx, bz] = P[k + 1], L = Math.hypot(bx - ax, bz - az); if (d > L) { d -= L; k++; continue; } spawns.push({ k: 'bike', x: ax + ((bx - ax) * d) / L, z: az + ((bz - az) * d) / L, yaw: Math.atan2(az - bz, bx - ax), col: n++ % 3 }); d += 1.3; } }
  { let n = 0; for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 4 - l; j++) { spawns.push({ k: 'durian', x: 67 + (i - (3 - l) / 2) * 0.95, z: 45 + (j - (3 - l) / 2) * 0.95, y: l * 0.72 }); n++; } void n; }
  for (const [i, [x, z]] of [[42, 39], [39, 43], [43.5, 47], [46.5, 41.5], [38, 48.5], [47, 49.5], [42.5, 51], [35.5, 45]].entries()) spawns.push({ k: 'durian', x, z, col: i, job: 'durian', off: true });
  for (const [i, [x, z]] of TABLES.entries()) { spawns.push({ k: 'table', x, z, col: i % 5, yaw: 0 }, { k: 'tissue', x, z, y: 1.05, yaw: i, col: i, job: 'chope' }); for (let j = 0; j < 3; j++) spawns.push({ k: 'stool', x: x + Math.cos(j * 2.1 + i) * 1.9, z: z + Math.sin(j * 2.1 + i) * 1.9, col: i % 5 }); }
  spawns.push({ k: 'table', x: NAP.x, z: NAP.z, col: 3, yaw: 0 }, { k: 'person', role: 'sleeper', x: NAP.x, z: NAP.z, y: 1.05, yaw: 0.4, job: 'chope' });
  for (let i = 0; i < 6; i++) { const x = [-29.5, -26, -14.5, -28.5, -15, 1][i], z = [37.5, 52, 52, 48, 47.5, 39][i]; spawns.push({ k: 'parasol', x, z, col: i % 5 }); for (let j = 0; j < 3; j++) spawns.push({ k: 'stool', x: x + Math.cos(j * 2.1) * 1.5, z: z + Math.sin(j * 2.1) * 1.5, col: i % 5 }); }
  for (let i = 0; i < 6; i++) spawns.push({ k: 'otter', x: 5 + (i % 2 ? 1 : -1) * (4.3 + Math.floor(i / 2)), z: -17.2, roam: 2, job: 'cross' });
  for (let i = 0; i < 16; i++) spawns.push({ k: 'cone', x: 58 + (i % 4) * 2.2, z: 24 + Math.floor(i / 4) * 2.2 }); for (let i = 0; i < 9; i++) spawns.push({ k: 'bin', x: -40 + i * 12, z: 34.6 });
  for (let i = 0; i < 6; i++) spawns.push({ k: 'ball', x: 10 + i * 3.6, z: 47 + (i % 2) * 2.4, col: 1 + (i % 4) });
  const trees: Board['trees'] = []; const tree = (x: number, z: number, palm = false) => trees.push({ x, z, k: 0.85 + r() * 0.4, palm, birds: r() < 0.45 ? 2 + Math.floor(r() * 3) : 0 });
  for (let i = 0; i < 6; i++) if (i !== 4) tree(-48 + i * 21, 35.4); for (let i = 0; i < 4; i++) tree(-76.5, 14 + i * 6.5); for (let i = 0; i < 5; i++) tree(-54.5, -20 + i * 6.4); for (let i = 0; i < 8; i++) tree(63 + (i % 2) * 2, -20 + i * 7, true); for (let i = 0; i < 10; i++) if (i < 6 || i > 9) tree(-66 + i * 5.4, 53, i % 3 === 0); for (let i = 0; i < 3; i++) tree(12 + i * 7, 52.5); for (let i = 0; i < 6; i++) tree(-2 + i * 1.8 * 3, -30.5 - (i % 2), true);
  const box = (id: string, x: number, z: number, rx: number, rz: number, y1: number, y0 = 0): Solid => ({ id, kind: 'box', x, z, rx, rz, y0, y1 });
  const solids: Solid[] = [
    ...DOMES.map((d, i): Solid => ({ id: `dome${i}`, kind: 'dome', x: d.x, z: d.z, rx: d.rx, rz: d.rz, y0: 0, y1: d.ry })),
    box('fullerton', -66, -14, 7, 8.6, 10.6), { id: 'artscience', kind: 'cyl', x: 48.5, z: -10, rx: 5.2, rz: 5.2, y0: 0, y1: 10.5 },
    ...[-13.6, 0, 13.6].map((o, i) => box(`mbs${i}`, MBS.x + o, MBS.z, 2.6, 2.9, 25.2)), box('mbs-deck', MBS.x, MBS.z + 0.6, 18, 3.4, 27, 25.2),
    box('flyer-legs', FLYER.x, FLYER.z, 7.5, 2, 4), box('laupasat', -22, 43.5, 6, 4.6, 4.4), box('lorry', LORRY.x, LORRY.z, LORRY.rx, LORRY.rz, LORRY.h), box('lorry-cab', LORRY.x + LORRY.rx + 1.1, LORRY.z, 1.1, 2, 2.9),
  ];
  const blocks: Board['blocks'] = []; const pastel = [0xf3b8a8, 0xf6dca0, 0xa9d6c4, 0xb7c9ee, 0xf1c4dc, 0xd9e7a6];
  for (let i = 0; i < 8; i++) { const z = 8 + i * 5.4; blocks.push({ x: -78.5, z, rx: 3.6, rz: 2.6, h: 4.6 + (i % 3) * 0.7, c: pastel[i % 6], roof: 0xb8654a }); }
  for (let i = 0; i < 8; i++) { const z = -4 + i * 5.6; blocks.push({ x: 78.5, z, rx: 3.6, rz: 2.7, h: 4.6 + ((i + 1) % 3) * 0.7, c: pastel[(i + 3) % 6], roof: 0xb8654a }); }
  for (const b of blocks) solids.push(box('shophouse', b.x, b.z, b.rx, b.rz, b.h));
  // the far city: only a backdrop, past the edge of the walk
  for (let i = 0; i < 26; i++) { const x = -118 + i * 9.6 + r() * 3, h = 14 + r() * 26 * (i < 9 ? 1.5 : 0.8); blocks.push({ x, z: -66 - r() * 14, rx: 3.2 + r() * 1.6, rz: 3.4, h, c: [0xc3d2dc, 0xd8dde0, 0xb4c6d4, 0xe2ddd2][Math.floor(r() * 4)], far: true }); }
  return {
    id: 'bay', name: 'Marina Bay', bounds: { x0: -82, x1: 82, z0: -56, z1: 56 }, walk: { x0: -76, x1: 76, z0: -47, z1: 52 }, start: { x: PLINTH.x, z: PLINTH.z, face: 0.75 }, water: bayWater, solids, paths, trees, spawns, blocks, pits: [], stalls: [],
    models: [
      { file: 'mbs', node: 'mbs', x: MBS.x - 1.8, z: MBS.z, k: MBS.k, ry: -Math.PI / 2 }, { file: 'flyer', node: 'flyer', x: FLYER.x, z: FLYER.z, k: FLYER.k, ry: 0 },
      ...DOMES.map((d): Model => ({ file: 'esplanade', node: 'esplanade-dome', x: d.x, z: d.z, k: [d.rx, d.ry / 0.79, d.rz / 0.96], ry: 0 })),
      { file: 'artscience', node: 'artscience', x: 48.5, z: -10, k: 0.42, ry: 0.4 }, { file: 'fullerton', node: 'fullerton', x: -66, z: -14, k: 0.75, ry: 0 },
    ],
    puddles: Array.from({ length: 26 }, (): [number, number, number] => { for (;;) { const x = -70 + r() * 140, z = -28 + r() * 78; if (bayWater(x, z) < -3) return [x, z, 1.1 + r() * 1.8]; } }).concat(SPLOSH.slice(0, 4).map(([x, z]): [number, number, number] => [x, z, 2.5])),
    lawns: [{ x: -62, z: 25, rx: 13, rz: 10.5, c: 0x7fbf62 }, { x: -20, z: 45, rx: 20, rz: 9, c: 0xe7d3ae }, { x: 26, z: 45.5, rx: 25, rz: 8, c: 0x86c468 }, { x: 65, z: 14, rx: 7, rz: 26, c: 0x8dc873 }, { x: 11, z: -33, rx: 14, rz: 5, c: 0x86c468 }, { x: -31, z: -33, rx: 27, rz: 6, c: 0xe9dcc4 }, { x: 52, z: -33, rx: 21, rz: 5.4, c: 0xe9dcc4 }],
  };
}

// ---- East Coast Park ----
const shore = (x: number) => 15 + Math.sin(x * 0.075) * 2.2;
/** the uncle's wok, the lid that belongs on it, where the otters queue, and where the duck should end up */
export const WOK = { x: 14, z: -15, r: 4 }, LID = { x: -6, z: -4 }, QUEUE = { x: -20, z: -12 }, DUCK = { x: 20, z: 28 }, NEST = { x: 8, z: 11.5, r: 4.5 };
/** the four pits that catch */
export const PITS = [1, 2, 3, 4];
const JETTY = { x: 62, z0: 12, z1: 36, r: 2.6 };
function coast(): Board {
  const r = rng(1970), spawns: Spawn[] = [], X = 78;
  const line = (z: number, w: number, kind: Path['kind']): Path => ({ pts: Array.from({ length: 21 }, (_, i): [number, number] => [-X - 8 + (i * (2 * X + 16)) / 20, z + (kind === 'walk' ? Math.sin(i * 0.9) * 0.9 : 0)]), loop: false, w, kind });
  const paths: Path[] = [line(-37, 7.4, 'road'), line(0.5, 3, 'walk'), { pts: roundLoop(-10, 31, 40, 5, 4), loop: true, w: 0, kind: 'water' }], L = pathLen(paths[0]), W = pathLen(paths[1]);
  for (let i = 0; i < 26; i++) spawns.push({ k: i % 6 === 1 ? 'bus' : 'car', x: 0, z: 0, path: 0, s: (i * L) / 26, dir: i % 2 ? 1 : -1, col: i % 6 === 1 ? 1 : Math.floor(r() * 7) });
  for (let i = 0; i < 30; i++) spawns.push({ k: 'person', role: 'jogger', x: 0, z: 0, path: 1, s: (i * W) / 30 + r() * 4, dir: r() < 0.5 ? 1 : -1 });
  for (let i = 0; i < 5; i++) spawns.push({ k: 'boat', x: 0, z: 0, path: 2, s: i * 33, dir: 1, col: i });
  const pits: Pit[] = Array.from({ length: 8 }, (_, i) => ({ x: [-66, -50, -38, -30, -43, 34, 48, 62][i], z: [-11, -9, -14, -3, 1.5, -9, -11, -9][i] })), stalls: Pit[] = Array.from({ length: 6 }, (_, i) => ({ x: 8 + i * 11, z: -25.5 }));
  for (const p of pits) { for (let j = 0; j < 7; j++) { const a = j * 0.9 + r(); spawns.push({ k: 'person', role: 'camper', x: p.x + Math.cos(a) * 3.2, z: p.z + Math.sin(a) * 2.8, roam: 2.6 }); } spawns.push({ k: 'tent', x: p.x + 4.6, z: p.z - 5.4, col: Math.floor(r() * 5), yaw: r() - 0.5 }); spawns.push({ k: 'bin', x: p.x - 3.4, z: p.z - 3 }); for (let j = 0; j < 3; j++) spawns.push({ k: 'stool', x: p.x + Math.cos(j * 2.1 + 1) * 2.2, z: p.z + Math.sin(j * 2.1 + 1) * 2.2, col: j }); }
  for (const s of stalls) { spawns.push({ k: 'person', role: 'uncle', x: s.x, z: s.z - 1.9, yaw: 0 }); for (let j = 0; j < 2; j++) { const x = s.x - 2.4 + j * 5, z = s.z + 6; spawns.push({ k: 'parasol', x, z, col: (j + s.x) % 5 }); for (let q = 0; q < 3; q++) spawns.push({ k: 'stool', x: x + Math.cos(q * 2.1) * 1.5, z: z + Math.sin(q * 2.1) * 1.5, col: 2 }); } for (let j = 0; j < 4; j++) spawns.push({ k: 'person', role: 'walker', x: s.x - 3 + r() * 6, z: s.z + 4 + r() * 5, roam: 4 }); }
  for (let i = 0; i < 26; i++) spawns.push({ k: 'person', role: 'walker', x: -70 + r() * 125, z: 6 + r() * 6, roam: 4 }); for (let i = 0; i < 9; i++) spawns.push({ k: 'ball', x: -66 + i * 14 + r() * 4, z: 7 + r() * 5, col: 1 + (i % 4) });
  for (let i = 0; i < 20; i++) spawns.push({ k: 'bike', x: -66 + i * 1.35, z: -16.5, yaw: 0, col: i % 3 }); for (let i = 0; i < 6; i++) spawns.push({ k: 'otter', x: QUEUE.x + (i % 3) * 1.6 - 1.6, z: QUEUE.z - Math.floor(i / 3) * 1.8, yaw: 0, job: 'slide' }); spawns.push({ k: 'otter', x: QUEUE.x, z: QUEUE.z, yaw: 0, off: true, job: 'slide' }, { k: 'person', role: 'officer', x: -24, z: 2, yaw: 0, off: true, job: 'hide' }, { k: 'duck', x: DUCK.x, z: DUCK.z, yaw: -0.4 }, { k: 'lid', x: LID.x, z: LID.z, yaw: 0, job: 'oil' }, ...[0, 1, 2].map((i): Spawn => ({ k: 'nut', x: WOK.x + 5 + i, z: WOK.z + 5, off: true, job: 'nuts' })), { k: 'person', role: 'climber', x: WOK.x + 9, z: WOK.z + 5, off: true, job: 'nuts' }, { k: 'person', role: 'uncle', x: WOK.x + 4.4, z: WOK.z - 1.4, yaw: -1, col: 9 });
  spawns.push({ k: 'person', role: 'coach', x: -44.6, z: 6.2, yaw: 0.2 });
  for (let i = 0; i < 9; i++) spawns.push({ k: 'parasol', x: -62 + i * 13, z: 10.6 + (i % 2) * 1.5, col: i % 5 });
  const trees: Board['trees'] = []; const tree = (x: number, z: number, palm = true) => trees.push({ x, z, k: 0.9 + r() * 0.45, palm, birds: r() < 0.45 ? 2 + Math.floor(r() * 3) : 0 });
  for (let i = 0; i < 17; i++) { const x = -76 + i * 9.3; if (Math.abs(x - QUEUE.x) > 6 && Math.abs(x - NEST.x) > 6) tree(x, 3.8 + (i % 2) * 1.2); } for (let i = 0; i < 20; i++) tree(-76 + i * 8, -31 - (i % 2) * 0.8, false); for (let i = 0; i < 9; i++) tree(-70 + i * 8, -22 - (i % 3) * 1.6, i % 2 === 0);
  const box = (id: string, x: number, z: number, rx: number, rz: number, y1: number): Solid => ({ id, kind: 'box', x, z, rx, rz, y0: 0, y1 });
  const blocks: Board['blocks'] = []; for (let i = 0; i < 20; i++) blocks.push({ x: -112 + i * 11.8 + r() * 2, z: -54 - r() * 8, rx: 4.6, rz: 2.8, h: 13 + Math.floor(r() * 5) * 2.4, c: [0xf0e2cc, 0xe9b9a4, 0xc6dbe6, 0xf3d79a][i % 4], far: true });
  return {
    id: 'coast', name: 'East Coast Park', bounds: { x0: -82, x1: 82, z0: -44, z1: 44 }, walk: { x0: -74, x1: 74, z0: -31, z1: 36 }, start: { x: -14, z: 4, face: 0.2 },
    water: (x, z) => Math.min(z - shore(x), Math.max(Math.abs(x - JETTY.x) - JETTY.r, z - JETTY.z1)), pits, stalls, spawns, trees, paths, blocks, models: [],
    solids: [...stalls.map((s) => box('stall', s.x, s.z - 1, 2.6, 1.9, 3.6))],
    puddles: Array.from({ length: 18 }, (): [number, number, number] => [-72 + r() * 144, -21 + r() * 17, 1 + r() * 1.5]), lawns: [{ x: 0, z: -14, rx: 82, rz: 18.5, c: 0x86c468 }, { x: 35.5, z: -21, rx: 34, rz: 7, c: 0xe2cda4 }],
  };
}
let made: Record<BoardId, Board> | null = null;
export const BOARDS = (id: BoardId): Board => (made ??= { bay: bay(), coast: coast() })[id];
export { JETTY, shore };
