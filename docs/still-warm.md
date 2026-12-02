# Still Warm

Route `/still-warm`. 4 a.m. at the Night Safari in Mandai, seen only through a thermal camera. Dora follows warm paw prints to a hiding animal, coaxes it out with Space and leads it to Enzo's buggy before dawn warms the ground and the trail melts into it. No enemies; a wrong coax costs only time.

## How it works

- `lib/still-warm-game.ts` holds the rules at 60 steps a second, deterministic for a seed. Heat is a 300 x 165 field that cools, spreads, and is washed out by rain and water. Prints are separate objects that cool with the tile under them, so their colour depends on age only and their toes point the way the animal went. The camera reads ground within 135 px of Dora; the rest is darkened.
- One warmth, `glow()`, feeds the picture, the line and the bots. A hiding place shows its own warmth only within Space's reach (44 px from its edge, the same at every place), so the glow confirms a trail and cannot replace it. A bed an animal slept in and left glows just the same; only the prints leading away tell them apart.
- Space opens `aim`, the place in the white brackets, and no other; it is chosen by `near()`: of the places in reach, one ahead of where Dora faces before one behind her, then the nearest, a machine (lamp, engine) only when there is nothing else. Warm and cold places are bracketed alike, so the brackets never say which one is occupied. The line is the same for every place. A press just out of reach says "A little closer". A press on a bracketed place during the wrong-knock pose is kept and opens it; while one is coming out or boarding, or one is running in view, there are no brackets. Lamps, engines, compost and generators cost nothing. After a wrong knock the prints that lead away flash. A wrong knock costs 5 seconds and scares animals near it (on stage 1 the loris, wherever it is). An emptied place is never offered again.
- The buggy is the trigger: whenever Dora or a follower touches any part of it, everyone in tow boards. The green box is drawn exactly round it. Enzo starts at the far gate so the first trails are uncovered, and drives to the gate nearest Dora while anything follows. Dora walks faster with an animal in tow. Once nobody is left to find, no place is offered.
- A right coax always works; only the clouded leopard cub runs off, twice, and its card says so. An animal bolts only after a wrong coax within 140 px, with a second of shaking and "Your knock scared one!" first. Otherwise one left alone moves on in time, never while Dora is within 130 px. Nothing hides in an emptied place. An animal comes out at its place's own hole.
- Splashes point: the big drop leads, the small ones trail behind it.
- `lib/still-warm-stages.ts` holds the ten stages, each with one new thing: Keeper's Path (loris, one clear trail), East Lodge Crossing (civets, beds left warm), Rain Boardwalk (mousedeer, dry under the roof), Tram Depot (porcupines, warm decoys), River Bank (otters, a family splits), Tall Trees (colugos, warmth only where they land), Stilt Stream (fishing cats, water wipes prints), Sunbaked Slope (pangolins, warm stones and one that chills the ground), Fig Terrace (binturongs, every tree warm, bark prints up close on the climbed one), Mandai Hill (the cub).
- `lib/still-warm-scene.ts` composes one greyscale temperature picture and colours it through an ironbow table in WebGL 2. `?flat` forces the Canvas version. The win picture seats the animals that were rescued in the buggy. The keeper's album is the only full colour.
- `lib/still-warm-ai.ts` has the test players; they see only what the picture shows. The nearest-hole and far-side bots ignore prints. On stages 2 to 10 nearest-hole must earn three stars in at most a tenth of runs and take at least 1.6 times the steady tracker's median, far-side at least 1.5 times, and the fumbler may earn three stars in at most half. Stages 3, 5, 7 and 9 are mirrored. The fumbler walks badly and knocks on wrong places, and must still never lose stages 1 to 6.
- Save: `still-warm-v1` in local storage.

## Art

Painted by Codex: prompts in `docs/still-warm-art/make-jobs.py`, run with `docs/still-warm-art/gen.sh`, packed by `scripts/still-warm-art.py <paintings folder>`, which also writes `lib/still-warm-art.ts`.

## Wiring (for the integrator)

- Menu blurb: "Night Safari, 4 a.m., thermal camera only. Follow the glowing paw prints while they are still warm and coax every animal home before dawn."
- Icon: copy `public/art/still-warm/icon.png` to `public/arcade/icons/still-warm.png`.
- README Play: `/still-warm` - **Still Warm**: track ten runaway animals by the heat of their paw prints, through a thermal camera. Ten stages, three stars each, a keeper's album in full colour.
- README Controls: Still Warm: WASD/arrows or hold the mouse to walk, Space to coax, R restart, Esc/P pause, M mute.
- README Tests: `npx tsc lib/still-warm-game.ts lib/still-warm-ai.ts --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck --strict && node tests/still-warm.mjs && node tests/still-warm-bot.mjs`, and in a browser `node tests/e2e/still-warm.mjs`.
- README Docs: `docs/still-warm.md`.
