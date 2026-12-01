# Still Warm

Route `/still-warm`. 4 a.m. at the Night Safari in Mandai, seen only through a thermal camera. Dora follows warm paw prints to a hiding animal, coaxes it out with Space and leads it to Enzo's buggy before dawn warms the ground and the trail melts into it. No enemies; a wrong coax costs only time.

## How it works

- `lib/still-warm-game.ts` holds the rules at 60 steps a second, deterministic for a seed. Heat is a 300 x 165 field that cools, spreads, and is washed out by rain and water. The camera shows ground heat only within 160 px of Dora.
- `lib/still-warm-stages.ts` holds the ten stages, each with one new thing: loris (one clear trail), civet (crossing old trails), mousedeer (rain and the dry boardwalk), porcupines (warm decoys), otters (a family splits), colugos (gliding, no prints between trees), fishing cats (the stream wipes, drips remain), pangolins (the cold spot is the animal), binturongs (trees that keep the day's heat), clouded leopard cub (all of it; slips off twice).
- Hidden animals move on in time, and at once if a wrong coax is made near them, leaving fresh prints.
- `lib/still-warm-scene.ts` composes one greyscale temperature picture and colours it through an ironbow, white-hot or lagoon table in WebGL 2 (lens bleed, sensor grain, dawn). `?flat` forces the Canvas version. The keeper's album is the only full colour.
- `lib/still-warm-ai.ts` has the test players: they see only the heat field inside the camera's range.
- Save: `still-warm-v1` in local storage.

## Art

Painted by Codex: prompts in `docs/still-warm-art/make-jobs.py`, run with `docs/still-warm-art/gen.sh`, packed by `scripts/still-warm-art.py <paintings folder>`, which also writes `lib/still-warm-art.ts`.

## Wiring (for the integrator)

- Menu blurb: "Night Safari, 4 a.m., thermal camera only. Follow the glowing paw prints while they are still warm and coax every animal home before dawn."
- Icon: copy `public/art/still-warm/icon.png` to `public/arcade/icons/still-warm.png`.
- README Play: `/still-warm` - **Still Warm**: track ten runaway animals by the heat of their paw prints, through a thermal camera. Ten stages, three stars each, a keeper's album in full colour.
- README Controls: Still Warm: WASD/arrows or hold the mouse to walk, Space to coax, H Enzo's lamp, C colours, R restart, Esc/P pause, M mute, T help.
- README Tests: `npx tsc lib/still-warm-game.ts lib/still-warm-ai.ts --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck --strict && node tests/still-warm.mjs && node tests/still-warm-bot.mjs`, and in a browser `node tests/e2e/still-warm.mjs`.
- README Docs: `docs/still-warm.md`.
