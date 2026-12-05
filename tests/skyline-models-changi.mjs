// Skyline Guardians: Jewel Changi's models (packet A-changi): public/art/skyline/changi.glb decodes, every node the data names is
// there (and its -lod1 for anything in `lods`), the caps hold, and each material's tile is in public/art/skyline/changi/.
// tests/skyline-models.mjs already checks the generic part once the glb exists (docs/skyline-chapters.md, "P0 contracts").
import { existsSync } from 'node:fs';
const has = existsSync(new URL('../public/art/skyline/changi.glb', import.meta.url));
console.log(`skyline models changi: ${has ? 'glb found; ' : ''}stub (packet A-changi fills this in)`);
