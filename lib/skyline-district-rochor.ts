// Skyline Guardians: Little India and Kampong Glam, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-rochor owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-rochor makes
// public/art/skyline/rochor.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
import type { District } from './skyline-districts.js';

export const DISTRICT: District = {
  id: 'rochor', name: 'Little India & Kampong Glam', bounds: { x0: -350, x1: 54, z0: -600, z1: -186 }, gate: [-10, 14, -290, Math.PI], ready: false,
  station: { id: 'bugis-mrt', name: 'Bugis station', line: 'East West', x: -10, y: 4, z: -300, r: 5 },
  cells: [{ x0: -110, x1: 54, z0: -600, z1: -186 }, { x0: -350, x1: -110, z0: -600, z1: -186 }],
  water: [], roads: [], landmarks: [], rows: [], fillers: [], trees: [], movers: [], pads: [], collectibles: [], course: [],
  lods: [], tex: [],
  free: { cat: [], kite: [], fall: [], stalls: [], loops: [], course: { name: 'Kampong Glam lanes', par: 22 } },
};
