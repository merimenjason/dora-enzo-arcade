// Skyline Guardians: Orchard Road's models (packet A-orchard): public/art/skyline/orchard.glb decodes, every node the data names is
// there (and its -lod1 for anything in `lods`), the caps hold, and each material's tile is in public/art/skyline/orchard/.
// tests/skyline-models.mjs already checks the generic part once the glb exists (docs/skyline-chapters.md, "P0 contracts").
import { existsSync } from 'node:fs';
const has = existsSync(new URL('../public/art/skyline/orchard.glb', import.meta.url));
console.log(`skyline models orchard: ${has ? 'glb found; ' : ''}stub (packet A-orchard fills this in)`);
