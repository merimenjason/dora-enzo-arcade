// Skyline Guardians: Jewel Changi, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-changi owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-changi makes
// public/art/skyline/changi.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
import type { District } from './skyline-districts.js';

export const DISTRICT: District = {
  id: 'changi', name: 'Jewel Changi', bounds: { x0: 921, x1: 1180, z0: -260, z1: 300 }, gate: [980, 14, 40, -Math.PI / 2], ready: false,
  station: { id: 'changi-airport-mrt', name: 'Changi Airport station', line: 'East West', x: 980, y: 4, z: 40, r: 5 },
  cells: [{ x0: 921, x1: 1180, z0: -60, z1: 300 }, { x0: 921, x1: 1180, z0: -260, z1: -60 }],
  water: [], roads: [], landmarks: [], rows: [], fillers: [], trees: [], movers: [], pads: [], collectibles: [], course: [],
  lods: [], tex: [],
  free: { cat: [], kite: [], fall: [], stalls: [], loops: [], course: { name: 'Vortex dive', par: 20 } },
};
