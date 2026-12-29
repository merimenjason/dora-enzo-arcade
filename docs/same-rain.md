# Same Rain

At `/same-rain`. A walking puzzle in nine stages, made for a desktop and a keyboard. The test bots take 2.5 minutes
knowing the way and about 8 minutes finding it.

After the rain, the reflection in a wet street in Geylang Serai is the same spot in 1965. Dora walks tonight's street;
under her feet, upside down and touching her soles, Enzo walks the kampong. One set of keys moves both. What Enzo changes
in 1965 changes the street above at once.

## Commands

```sh
npm run dev   # http://localhost:3000
npx tsc lib/same-rain-game.ts lib/same-rain-town.ts --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck && node tests/same-rain.mjs
PLAYWRIGHT_FROM=<folder with playwright>/ node tests/e2e/same-rain.mjs   # muted; SHOTS=<dir> saves pictures, WEBGL=1 runs the WebGL 2 fallback
```

`window.__sameRain()` gives `{ game, scene, L, screen, paused, fps, manual, step(n, input), start(stage) }`; `L` is every place on the street; stages are 0 to 8.
Set `manual = true` and call `step(n, { right: true })` to play frame by frame. Save key: `same-rain-v2`.

## Controls

| Key | What it does |
| --- | --- |
| Left, right (A, D) | walk: both of them, always at the same x. Aboard, the boat goes with them |
| Up (W) | hop; at a grown trunk, climb |
| E, Enter | do the thing here (the picture beside the key cap says what; the cap sits by whoever does it). At a tin with his arms full, Enzo swaps |
| Space | the same, or a hop where there is nothing to do |
| Down (S) | a hand on the water; on a branch, let go of it; over deep water, dive |
| Esc, P / M | pause / sound |

Gamepad: stick or d-pad, A hops, X or B does the thing, Start pauses.

## Code

| File | What it holds |
| --- | --- |
| `lib/same-rain-game.ts` | The rules: the street's numbers (`L`), the two bodies on one x, plants, the boat, wet and dry patches, the dive, the finale, `cue()` (the next thing to do) |
| `lib/same-rain-scene.ts` | Renderer, water, light, camera, what each event looks like |
| `lib/same-rain-town.ts` | The street directory: which shopfront or one-off building stands where tonight, its sign, its lamps. No drawing |
| `lib/same-rain-set.ts` | The two streets as they stand: painted cards, signs, wet ground, `Dry` (the patches the rain never got to) |
| `lib/same-rain-props.ts` | What changes: trees, the fig, canopies, flying bits, key caps |
| `lib/same-rain-cast.ts` | Dora, Enzo and Timah at any age: which painted frame goes with which state |
| `lib/same-rain-paint.ts` | The paint box: sheets, each street's light, cards, growing, sprites |
| `lib/same-rain-art.ts` | Made by the packer: where every piece is in `public/same-rain/*.webp` |
| `app/same-rain/sound.ts` | The tune's two bands and every sound; plays `public/same-rain/umbrella.mp3` |
| `tests/same-rain-bots.mjs` | `guided` follows the cue; `blind` reads nothing and never asks for it. Both have 14 to 15 ticks of delay |

**The water.** The era Dora is in is drawn upright. The other is drawn by a camera mirrored under the street into a
texture; the ground shows that texture upside down, bent by up to 18 ripple rings. Ring distance is measured on the
screen from the soles, not in true perspective: seen from this low a camera, true rings are so flat that they never
reach Enzo. The frustum is shifted so that the soles are always at mid-screen. The bend is 0 at the soles and grows
downwards, so he stays readable.

**The camera** has a rule (`room()`, table `ROOM`): on a plain stretch the picture is 9.5 m high, so a person is a fifth
of it. Near something that has to be seen whole (a wall, a growing tree, the pit, the river) it eases back (about 17.5 m among
the three holes and at the trench, 17.6 m at the tall walls, 18.4 m on the wide river) and comes in again afterwards. It also backs off as Dora climbs. With reduced motion it eases more
slowly, the road's glitter runs at a third of its speed, and there is no shake or hit-stop; the rain falls as usual. Haze is counted from the street, not the lens, so backing off never fogs the picture.

**Depth.** Behind the shops are trees and flats; in front of them, poles, wires, lanterns, plants and street things from
z −7 to −2.5. A few boughs, fronds and awnings hang from the top edge of the picture itself (`buildHanging`), nearest of
all; they slide out of the way when the camera backs off, so they never cover a puzzle.

**Wet light.** Each sign and lamp adds a `Streak` to its street's `Light`; the road, and the first metre of the water,
draws the 14 nearest as long broken reflections (`shine`). Gold rings open round the pair's feet (`rings`), the sun
glitters on 1965's water (`glitter`), rain flickers along wet edges (`bead`) and splashes on the tops of things (`EDGES`).
Leaves are lit by their own detail: whatever is brighter than its surroundings in the painting catches the light.

**Speed.** If frames take longer than about 19 ms for a while, `pace()` draws a little coarser, three small steps at most,
and takes back a step that did not help.

**The paintings.** Fifty-one sheets from Codex, cut and packed by `pack.py` in the art folder outside the repo. They
were painted in plain light; the neon, the lamps, 1965's low sun and the gold out of the water are added by `Light`,
up to 14 lamps at a time, so one painting can stand anywhere. Nothing in them has letters: every sign is live text. The
wet pavement is half see-through, with each front drawn again upside down beneath it. A tree is painted out from its
root by `Grow`, with a bright edge; the fig runs the same clock backwards. Loose stones, leaves, the road the wreck
ploughs and the canvas awning are still geometry, because they turn over or bend.

**The people** are frames, not rigs: 57 for Dora and 6 more for her fall through the years, one a year, 69 for Enzo, 21 for Timah. Every state the game reaches has frames of its own (Enzo never climbs, floats or bounces; those would fall back to others). Lean, squash
and bob are added on top. `fix.json` beside the packer holds the small shifts that keep a cycle from jittering.

**Rain.** It pours while the bus leaves, then eases but never stops tonight, except under a roof. In 1965 it starts
only at the end: the same rain.

**The one voice.** The old woman's line is a recording (`umbrella.mp3`, 3.6 s; Gemini 3.8 Flash TTS, a designed voice, cut out
of a longer speech because the line alone came out as a young woman). Rain and band drop to 42% while she speaks. If the
file does not load, the words on the screen and everything after them go on as before. Dora and Enzo only squeak.

**A dive** squashes the whole picture about the waterline to a line, swaps the eras and opens it again.

**The years** (`buildYears`) are five paintings on one corner, 1.6 s each: a second still, then the next opens out of her
umbrella behind a ring of light. The pictures never bend. Timah has a shadow, a reflection in the wet road and each year's
own light, and the rain is the street's.

**The shopfronts** are twenty, dealt out in one round (`ROUND`), so none comes back within 100 m, about two stages.

**A change** goes: hands (26 ticks; the water hums and trembles) → hit-stop, burst, ring, camera kick → the present
moves for 122 ticks while sixty years of sun go over → it lands on the chord the tune is on. She is always at the spot
when it happens, because the two share an x, so a tree lifts her on its crown.

## The stages

| Stage | New thing | What is asked | What the obvious move shows |
| --- | --- | --- | --- |
| 1 | Plant | The seedling is where the hoarding stops them: the rain tree throws Dora over. A stack of fruit crates further on teaches the hop: an up arrow, once | |
| 2 | Take back | A fig fills tonight's street. In 1965 it is a seedling: pulled up, it never was, and Enzo has it in his arms | She bumps the trunk, right over the seedling |
| 2 | Which hole | One seedling, three holes, one pit. **What lies on a hole goes up with the tree**: the middle hole is under a steel gangway | The pit is a flooded worksite, cut half a metre down and clearly too wide. From the hole beside it she can glide, but comes down over six metres short, sinks, and is thrown back up where she started. The piles have cut the roots there, so that tree has a stump of a bough (`bough()`); every painted bough is solid to its tip |
| 3 | The boat; wide or tall | Two tins, one pair of arms. The wreck is wherever Enzo leaves the boat, so sailing it ploughs the wreck through tonight's road. The first E looks across at the wall that is waiting, before anyone sails. The hole is on the far side, under a tall wall | The rain tree is wide, but the wall still stands above her. The coconut is tall. It can be planted straight over the first |
| 4 | Water | Dry paving has no reflection and no Enzo. Tip the bucket; he lets down the roof of a stall; the bazaar opens | |
| 5 | No water | A buffalo stops Enzo, so both stop. No water, no buffalo: but no tin either. The standpipe past it brings back the water, with the buffalo now behind them | Past the buffalo there is only dry paving, where the tin was |
| 5 | All of it | Soak the hole, plant, walk out along the branch: the fence of 1965 holds Enzo. Climb down, drain, climb up, across | Enzo bumps the fence; tonight's drains only work from the street |
| 6 | One lot of water | Two dips joined by an old water main. A wheel sends the same water to one dip or the other. A bamboo fence stands in the first, a loaded cart in the second, and the tin is in the first. Enzo passes each only while its dip is dry, and what he carries goes with him: so the water always has to go where the two of them have just been, or are not going yet | Turning every wheel as it comes brings the water, and the obstacle, with it |
| 7 | Two walls | Two tins, two holes, a low wall and a tall one. Whichever goes in first is what the other wall is left with | The coconut spent on the low wall leaves only the short tree for the tall one. Crates lead back over |
| 8 | The tree that travels | The last wall is over a wide river, and the only earth is in an old boat. A coconut planted there grows out of the same boat tonight, and sails with Dora on top | The flyover stops the tree. Down, take it back, sail under, and plant it again |
| 9 | Dive | The old woman points at the water. In 1965 a girl is caught in the rain with nothing over her head. Dora gives her the red umbrella | |

Optional: the painted wall, the hens and the cats.

**How much it tells.** Earth and tins have a ring at the waterline, everything else a flat glint: gold for 1965, blue for
tonight. Once an idea has been used (`uses`, `known()`) its rings become a faint ripple every so often, and the shimmer
stops pointing at the answer. Both come back after 40 seconds with nothing new (`lost`). A key cap shows for anything
that can be done here (`hint()`); for taking back, only where that would help. It never shows while
she is in the air. `arrow()` gives the up and down caps, and the right one aboard the boat with a tree in it, until it has
sailed. `want()` is an empty hole with empty hands: the cap shows the plants that could go in, and which way they are. The
kitten mews when Dora is near.

**Timah, on the way.** The girl watches Enzo paint, waves from the far bank and stands by his stall. The old woman is
under the shops by the river, looking at the water; past the last wall she walks on ahead, and is on her bench at the stop when Dora gets there.

## Changes to the brief

- Taking back is a puzzle of its own (the fig), not only an undo.
- Dora rides the first tree up and does not have to climb it. Climbing is still there, and stage 5 needs it.
- The boat does not turn the river into a crossable drain. Its wreck carries her instead: the cause is easier to see.
- Added water taken away, as well as brought.
- After a dive the street turns over, so Dora is always on top. "Down" never means walking upside down.
- Dora leaves her umbrella. The old woman has kept it to give back.
