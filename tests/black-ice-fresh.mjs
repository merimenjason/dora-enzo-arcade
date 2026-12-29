// Black Ice: the tests run the compiled engine in .checks, not the sources. Imported first by each of them, this
// stops them when a source is newer than what was compiled, so that they cannot pass on yesterday's rules.
import { readdirSync, statSync } from 'node:fs';
const lib = new URL('../lib/', import.meta.url), out = new URL('../.checks/', import.meta.url);
for (const f of readdirSync(lib).filter((n) => /^black-ice-.*\.ts$/.test(n))) { let made = 0; try { made = statSync(new URL(f.replace(/ts$/, 'js'), out)).mtimeMs; } catch { /* not compiled at all */ } if (statSync(new URL(f, lib)).mtimeMs > made) { console.error(`lib/${f} is newer than .checks: compile again (the command is at the top of docs/black-ice.md)`); process.exit(1); } }
