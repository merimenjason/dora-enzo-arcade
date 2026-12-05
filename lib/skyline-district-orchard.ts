// Skyline Guardians: Orchard Road, a district of the chapters round (docs/skyline-chapters.md, "The new districts in
// detail"). Packet D-orchard owns this file and fills it in: landmarks with solids, rows, fillers, trees, movers, pads,
// tokens (exactly ten), the course's hoops, the Free Flight calls, stalls and loops. Packet A-orchard makes
// public/art/skyline/orchard.glb with a node for every `model` named here, and lists its tiles in `tex` and its far levels
// in `lods`. It stays `ready: false` (data only, met nowhere in play) until packet I turns it on. The contract is in
// docs/skyline-chapters.md, "P0 contracts". Same frame as lib/skyline-districts.ts: metres, x east, z south, y up.
import type { District } from './skyline-districts.js';

export const DISTRICT: District = {
  id: 'orchard', name: 'Orchard Road', bounds: { x0: -720, x1: -351, z0: -470, z1: -186 }, gate: [-560, 14, -290, Math.PI / 2], ready: false,
  station: { id: 'orchard-mrt', name: 'Orchard station', line: 'North South', x: -560, y: 4, z: -300, r: 5 },
  cells: [{ x0: -500, x1: -351, z0: -470, z1: -186 }, { x0: -720, x1: -500, z0: -470, z1: -186 }],
  water: [], roads: [], landmarks: [], rows: [], fillers: [], trees: [], movers: [], pads: [], collectibles: [], course: [],
  lods: [], tex: [],
  free: { cat: [], kite: [], fall: [], stalls: [], loops: [], course: { name: 'Christmas light-up run', par: 24 } },
};
