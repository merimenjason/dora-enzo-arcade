#!/bin/sh
# The Road Has Teeth: compile the rules (no DOM, no three.js) for the checks in tests/teeth*.mjs
cd "$(dirname "$0")/.." && node_modules/.bin/tsc lib/teeth-car.ts lib/teeth-road.ts lib/teeth-world.ts lib/teeth-roads.ts lib/teeth-state.ts lib/teeth-end.ts lib/teeth-save.ts lib/teeth-rivals.ts lib/teeth-game.ts $(ls lib/teeth-bot.ts 2>/dev/null) lib/pass-car.ts --target es2022 --module es2022 --moduleResolution bundler --strict --skipLibCheck --outDir .checks
