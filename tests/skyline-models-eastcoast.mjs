// Skyline Guardians: East Coast Park's models (packet A-eastcoast): public/art/skyline/eastcoast.glb decodes, every node the data names is
// there (and its -lod1 for anything in `lods`), the caps hold, and each material's tile is in public/art/skyline/eastcoast/.
// tests/skyline-models.mjs already checks the generic part once the glb exists (docs/skyline-chapters.md, "P0 contracts").
import { existsSync } from 'node:fs';
const has = existsSync(new URL('../public/art/skyline/eastcoast.glb', import.meta.url));
console.log(`skyline models eastcoast: ${has ? 'glb found; ' : ''}stub (packet A-eastcoast fills this in)`);
