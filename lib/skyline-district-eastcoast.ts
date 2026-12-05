// Skyline Guardians: East Coast Park, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-eastcoast owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-eastcoast makes
// public/art/skyline/eastcoast.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
import type { District } from './skyline-districts.js';

export const DISTRICT: District = {
  id: 'eastcoast', name: 'East Coast Park', bounds: { x0: 293, x1: 920, z0: -40, z1: 300 }, gate: [600, 14, 10, 0], ready: false,
  station: { id: 'marine-parade-mrt', name: 'Marine Parade station', line: 'Thomson-East Coast', x: 600, y: 4, z: 20, r: 5 },
  cells: [{ x0: 293, x1: 503, z0: -40, z1: 300 }, { x0: 503, x1: 713, z0: -40, z1: 300 }, { x0: 713, x1: 920, z0: -40, z1: 300 }],
  water: [], roads: [], landmarks: [], rows: [], fillers: [], trees: [], movers: [], pads: [], collectibles: [], course: [],
  lods: [], tex: [],
  free: { cat: [], kite: [], fall: [], stalls: [], loops: [], course: { name: 'Coast cruise', par: 26 } },
};
