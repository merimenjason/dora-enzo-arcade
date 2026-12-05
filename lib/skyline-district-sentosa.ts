// Skyline Guardians: Sentosa, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-sentosa owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-sentosa makes
// public/art/skyline/sentosa.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
import type { District } from './skyline-districts.js';

export const DISTRICT: District = {
  id: 'sentosa', name: 'Sentosa', bounds: { x0: -560, x1: -120, z0: 186, z1: 540 }, gate: [-380, 14, 196, 0], ready: false,
  station: { id: 'harbourfront-mrt', name: 'HarbourFront station', line: 'North East', x: -380, y: 4, z: 205, r: 5 },
  cells: [{ x0: -560, x1: -120, z0: 186, z1: 300 }, { x0: -560, x1: -120, z0: 300, z1: 540 }],
  water: [], roads: [], landmarks: [], rows: [], fillers: [], trees: [], movers: [], pads: [], collectibles: [], course: [],
  lods: [], tex: [],
  free: { cat: [], kite: [], fall: [], stalls: [], loops: [], course: { name: 'Cable car glide', par: 26 } },
};
