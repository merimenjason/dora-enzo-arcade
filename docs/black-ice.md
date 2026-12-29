# Black Ice

Compile the engine for the tests (run from the repo root):

```
npx tsc lib/black-ice-*.ts --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck
```

Phase A, 28-12-2026: the first slice. Round A2, 29-12-2026: six stages. Round A3, 29-12-2026: retries, rims, joined lines, stages 3, 5 and 6 rebuilt. Art pass, 29-12-2026: closer camera, new figures and light, a shore, an hour and a landmark for each stage, Enzo off the water, the ending. Last round, 29-12-2026: new faces in their own light, an outline for what is hidden, iron that comes and goes only over the shore.

Dora skates on Lake Baikal with a blade in one boot. Hold SPACE and she cuts a line; close it and that piece of the lake breaks off. Loaded, it tips and sinks with whatever stands on it. Empty, it floats: Dora can stand on it, and iron cannot. Route: `/black-ice`. Keys: arrows or WASD, SPACE, Esc or P, M, R while paused. A gamepad works too (stick or D-pad, A or right trigger), untested.

## Files

| File | What it holds |
| --- | --- |
| `lib/black-ice-grid.ts` | the ice as 0.125 m cells: cutting, joining, healing, finding loose pieces, outlines, routes round holes |
| `lib/black-ice-game.ts` | the rules at 60 ticks a second, seeded, no DOM |
| `lib/black-ice-iron.ts` | the Baron's machines: drills, thieves, the polisher, the ice-yacht |
| `lib/black-ice-stages.ts` | the six stages and the test lake |
| `lib/black-ice-figures.ts`, `lib/black-ice-scene.ts` | plain-shape figures and the three.js picture |
| `lib/black-ice-view.ts` | where the camera is, no DOM, so that the tests can ask what is in the picture |
| `lib/black-ice-bot.ts` | a player with a human delay, and on request one that knows only what is in the picture |
| `app/black-ice/` | page, HUD, cards, synthesised sound and score |

## How cutting works

- There is no loop detection. After every cut the ice is sorted into connected pieces. The largest part of each old piece stays; any smaller part of up to 92 m² comes loose. Self-crossing lines, lines into old holes and lines from shore to shore need no special case.
- Lines stay on the ice. A loop left open on purpose is a trapdoor: shut it later from anywhere.
- Help, always on, and only when it frees a piece: the crack runs 1.05 m ahead of the blade, 1.65 m when SPACE is let go (1.9 m back to the start of her own line), and across to the open ends of an older line that she passes within 0.95 m of.
- When a piece comes loose she kicks clear to the ice that stays. What is left over of the line, and any stub under 1.6 m, closes up again; a sliver with no room to stand on crumbles.
- With SPACE up, water she can clear in one jump (up to 2.1 m) is jumped by skating at it. With SPACE down she never jumps: a line that reaches water, the shore or loose ice ends there and is joined, and no new one begins until she lets go or moves off.
- SPACE may slip for up to 9 ticks (150 ms) without ending the line. A line that ends within 1 m of an edge runs on to it, and an old loose end runs on to water that opens within 0.8 m.
- Each line knows whether its two ends are fast to something. An open line is a thin white scratch with a ring at the end that has to be reached; a line fast at both ends burns blue-green. "Joined!" is said only when a piece is loose; an end that merely meets an edge gets a small mark and a quiet knock, and a puff of snow where it meets the shore. A cut begun at the loose end of an old line carries that line on.
- A neck of ice no more than about three cells (40 cm) wide beside a fresh cut does not hold a piece up: what looks joined is joined.
- The hut's ice goes only when the line just cut runs along it. Old lines that happen to meet round it freeze fast again.
- Iron comes onto the ice out of the snow and leaves by jumping back into it. Its landing place is looked for along the true shore and looked for again when that ice is cut away (`landing`, `mendTrails`, `wayOut`), so nothing iron appears or vanishes out on the lake.
- Enzo parks where his sled hides neither machines nor pups (`veil`).
- Nothing iron stands on water: what is on a piece goes down with it however the piece goes, and slides off past its end.
- A retry goes back to the step the last checkpoint was asked for, with its trails and the Baron's place, and to the ice as it was once everything had stopped moving. It is never noted while the hut is going down: that once gave back a lake without a hut, and a raid that could not end. In stage 4 each further try at the same raid begins with one more glass.

## One rule for loose ice

An empty piece of 1.5 m² or more floats in its hole and still counts as ice. Dora is light. Iron takes it for ice in every stage: a drill stops at its edge until the others have caught up, and they jump on together. Anything iron that stands on it for a moment (longer on a bigger piece) tips it, and all the iron on it goes down together. So one piece is a stepping stone, a bridge, a trapdoor laid ahead of time or a shield from the Baron, and nothing cut is wasted.

## Stages

Each has its own shore, hour and painted landmark (`MOOD` in the scene, `mark1` to `mark6.webp`).

1. Breathing holes: eight seal pups. Skate, cut, then still, circling, following, two by the shore (the snow is an edge too), three playing tag. The sturgeon passes underneath. Morning, Shaman Rock.
2. The Baron's drills: waves of 1, 2, 3, 4 and 5. They chase her, swing, and stick in the ice. The last of a wave comes at a run. Noon haze, the Baron's digging camp.
3. The open lead: Enzo punts her own piece across. Two bridges, each for something else: one to cross by and be chased back over, and one sent to a crowd of drills that cannot swim. Cold afternoon, the Circum-Baikal Railway.
4. Tea on the ice: thieves ignore her and follow a trail to the samovar, shown before they set out. The piece has to be there first; once every trail has one, the thieves set out sooner. Cutting all the way round the hut loses it. Dusk, a village with its lamps lit.
5. The great polisher: it goes to the oldest open line, stands over it, and then that line is gone. The first goes in a second and a half, too quick to get round it; after that it takes five. It needs 9 m² under it. A line, or an open trapdoor, is bait. Two of them want the same line. Red sunset, the icebreaker Angara.
6. The Baron's ice-yacht: he runs straight. First he sees nothing and any hole will do; then he goes round open water but still takes loose ice for ice; last he has a saw on the bow, cuts through everything until he sticks in the bank, and his track is half her loop. His lane follows her until it turns white, and then it is fixed. The old sturgeon ends it: it stands up out of its hole with him on its brow, sets him down, and lets itself down again; its tail waves out of the hole. Low gold sun, Cape Khoboy.

A star each for finishing, for never being hit (in stage 4, for keeping every glass of tea), and for ice left. Ice broken by the story does not count. Two or more at once, or a polisher, and Enzo brings tea: one heart.

## Tests

```
node tests/black-ice-grid.mjs       # cutting, on random paths
node tests/black-ice.mjs            # the rules
node tests/black-ice-bot.mjs --n=8  # casual and practised bots on every stage
node tests/black-ice-view.mjs       # a bot that knows only what is in the picture; how far back, how often it moves
npm run dev                         # then, in another shell:
node tests/e2e/black-ice.mjs        # real keys and buttons; OUT=<folder> saves pictures
```

`?stage=1..6`, `?lab=1` and `?seed=N` open the game part-way. `window.__blackice()` gives `manual`, `step(n, input)` and `bot(on, skill)`.

## Things learned

- Build every mid-play material with the lake and draw it once before play (`warmUp` in the scene). Made on demand, they stalled the game for 50 to 200 ms, and once 960 ms, at the moment the ice let go.
- Redrawing the ice after a cut is split into small jobs, one a frame, while the crack runs round.
- One blurred field makes both the ice's edge and the outline of the piece, so a slab always fits its hole.
- Ice is mid blue-teal and never moves; open water is close to black and always moves; loose ice is pale. The painted art has to keep those three apart.
- Something that walks a route has to keep to its next point until it gets there, or it dithers between two ways round of the same length.
- Tests run the compiled engine. `tests/black-ice-fresh.mjs` stops them when it is older than the sources: once they passed on yesterday's rules.
- A machine that can neither reach her nor be reached stops the stage. Each kind has a way out: a leap, a detour, or winding down.

## Paint

- **Look.** Black glass over deep water. `look()` in `lib/black-ice-scene.ts` samples the painted cracks at five depths along the line of sight, so each crack becomes a white plane going down. Cut walls and slab sides carry `edge.webp` and light themselves. Loose ice is always pale and frosted, open water near black, a joined line thick and turquoise: check a still with all four side by side after any change to colour or light.
- **Figures** are built in code (`lib/black-ice-figures.ts`), jointed for the poses in the scene, with painted sheets laid on from three sides (`sheet`). Fur is a stack of shells (`fur`): one hair must stay a few pixels wide on screen, or it averages out to concrete.
- **Faces.** Dora and Enzo have a warm key light of their own (`KEY`, balanced for each stage in `mood()`), so she is ivory and he is grey at every hour. `FACE` in the scene holds the looks: calm, glad, focused while cutting, joy, fright, hurt, awe. Lids are half-sphere caps; look at a blink close up after any change to them.
- **Cracks.** One painting, turned and shifted for each stage (`uTurn`), so that no two lakes look scratched alike, and fainter in stages 5 and 6 (`uOld`), where the lines she cuts matter most.
- **Light.** One low sun, a painted sky as environment, a road of gold on clear ice only, and a faint small mirror picture without fur (`MIRROR`). All of it stays weaker than a line or a hole's edge.
- **Iron behind something** still shows, as a clean outline in its warning colour (layer `OUTLINE`, drawn only while something is hidden, never through snow), and a drill's ring is drawn over whoever stands before it.
- **Paintings** are Codex work from one style frame, cut and tiled into `public/black-ice/*.webp`: ice, edge, snow, rock, drift, wood, quilt, fleece, oilskin, leather, brass, tin, boiler, iron, skin, splash, fur, slabtop, hull, sail, awning, robe, sky and the six landmarks for the scene; title, card1 to card6, ko, finale and the five `face-` portraits for the page.
- **New materials** must be put into `warmUp()`, or the first one to appear stops play while its shader is built.
- **Voices.** `public/black-ice/voice-*.mp3`: 15 lines by the Baron and Dora's one word, made with `gemini-3.8-flash-tts` (voice Charon, Dora Leda; the style goes in the `speech_metadata` annotation, never in the text, or it is read aloud). `VOICES` in `app/black-ice/sound.ts` maps the caption's exact text to its file: change a caption and its voice goes silent. One voice at a time, music lower underneath, and every line is on screen too. A caption without a recording (such as "Too quick! AGAIN!" in stage 5) is only shown.

