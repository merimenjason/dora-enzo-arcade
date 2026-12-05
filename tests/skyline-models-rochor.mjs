// Skyline Guardians: Little India and Kampong Glam's models (packet A-rochor): public/art/skyline/rochor.glb decodes, every node the data names is
// there (and its -lod1 for anything in `lods`), the caps hold, and each material's tile is in public/art/skyline/rochor/.
// tests/skyline-models.mjs already checks the generic part once the glb exists (docs/skyline-chapters.md, "P0 contracts").
import { existsSync } from 'node:fs';
const has = existsSync(new URL('../public/art/skyline/rochor.glb', import.meta.url));
console.log(`skyline models rochor: ${has ? 'glb found; ' : ''}stub (packet A-rochor fills this in)`);
