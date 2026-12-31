#!/bin/sh
# Lend Me Your Thunder: compile the rules (no DOM, no three.js) for the checks in tests/thunder*.mjs
cd "$(dirname "$0")/.." && node_modules/.bin/tsc $(ls lib/thunder-world.ts lib/thunder-state.ts lib/thunder-path.ts lib/thunder-shapes.ts lib/thunder-shape-it.ts lib/thunder-foes.ts lib/thunder-boat.ts lib/thunder-jobs.ts lib/thunder-beasts.ts lib/thunder-game.ts lib/thunder-save.ts lib/thunder-bot.ts 2>/dev/null) --target es2022 --module es2022 --moduleResolution bundler --strict --skipLibCheck --outDir .checks
