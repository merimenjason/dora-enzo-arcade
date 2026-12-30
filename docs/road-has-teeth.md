# The Road Has Teeth

Dora drives, Enzo hangs off the back. The road is a flying serpent, and at the end of it is her head. Game 147
of the arcade.

## Play it

`npx vinext dev --port 3110`, then `/road-has-teeth`. Left and right steer (or A and D). Hold Space in a bend to slide, let go
for a boost: the gauge round the car has three steps, and when all three are full it burns away in red until the tail steps out.
The throttle is always down. Escape pauses, M is the sound. On a card, Space is always the big button; arrows and Enter, or the
mouse, choose parts. Two parts fit on the car, and a third goes on only in the place the player picks.

## The look

The serpents are carved wooden toys, painted by hand with dots, and the whole road lies on the maker's bench. No text says so.
The clouds are shavings, the dark towers are chisels, pencils and brushes, the stars are nail heads and flecks of paint. After
race 12 the sun comes up in the workshop window, and the shadow of a hand picks up a brush. "That morning" on the road map
shows it again.

- Gold (`GOLD`) means "you can use this" and nothing else: coins, crests, rings, the vein, the key to press. Fire, sparks and
  tyre marks are ember orange. Rings that only show an effect are pale cream.
- A crest is gold exactly where Space works (`SPRING.from` metres before the lip). Before that Space does nothing and says so.
- Whoever comes between the eye and the car thins out to a mesh of dots (`veil` in `teeth-scene.ts`).
- Dora is cream-white with ruby eyes, Enzo is grey with dark ones.
- Everything carved is made in code (`carve` in `teeth-wood.ts`). Pictures are only used for the window, the bench top, the
  parts, the faces and the logo (`public/road-has-teeth/`, 0.7 MB in all).
- The dots on the body fade to their mean colour as they get small, so that they do not swim at speed.
- The hand in the ending is never drawn, only its shadow. It lies flat over the bench so that the shadow is its own outline.

## Where things are

| File | What |
| --- | --- |
| `lib/teeth-car.ts` | the car, in road coordinates, from Kumori Pass's own |
| `lib/teeth-road.ts` | the road grown node by node: bends, pitch, rolls, crests, holes, plates, coins |
| `lib/teeth-world.ts` | facts only: drivers, parts and prices, serpents, races and their roads, paces and tips |
| `lib/teeth-rivals.ts` | how the others drive, their weaknesses, how they keep you company |
| `lib/teeth-game.ts`, `-state`, `-end` | the rules (60 fixed ticks, seeded, no DOM) |
| `lib/teeth-save.ts` | the save, and what the shelf points at |
| `lib/teeth-bot.ts` | bots: good, casual (250 ms), slow (350 ms), and some with one habit |
| `lib/teeth-scene.ts`, `-camera`, `-riders` | one frame of a race, the eye, and what Dora and Enzo do in it |
| `lib/teeth-wood.ts`, `-figures`, `-cast*`, `-head` | carving; the hot rod and the two of them; the eight rivals; her four heads |
| `lib/teeth-skin.ts`, `-sky` | the body, its coats and fins; the board, shavings, tools and stars |
| `lib/teeth-gate.ts` | the finish: a cloth between two pencils, flags up the last straight |
| `lib/teeth-throat.ts` | the way down her throat on race 12: walls, ribs of light, rings of teeth, the morning at the end |
| `lib/teeth-warm.ts` | builds every shader side by side behind the title, so that no race ever stops for one |
| `lib/teeth-bench.ts` | the ending |
| `lib/teeth-sound.ts`, `-band` | engine, events and the ending's score; the wooden band, one tune for each serpent |
| `app/road-has-teeth/` | page and keys; `hud.ts`, what is written over a race; `panels.tsx`, the cards |

Nothing in the drawing or the sound changes an answer: the rules never read them.

## Checks

- `npm run test:teeth`: compiles to `.checks`, the rules, and the steering against Kumori Pass's car on seven kinds of road.
- `npm run bot:teeth`, or `node tests/teeth-bot.mjs [--race=1,2] [--kinds=casual] [--n=8] [--fit=burner:1]`: bots over the road.
- `node tests/teeth-campaign.mjs [--kind=casual] [--n=3] [--all] [--wear=new]`: the whole road with one save, buying as it goes. `--all`
  goes on through the four roads by day.
- `node tests/teeth-parts.mjs [--race=3] [--n=40]`: what the next part is worth.
- `BASE_URL=http://localhost:3110 node tests/e2e/teeth.mjs`: real keys, every button, strange saves. Run it muted and alone.

## How it is tuned

- A race's `pace` in `teeth-world.ts` is the one number for how hard it is. A step of 0.01 is worth about 10 points of a casual
  bot's win rate. The bots steer better than most people do, so when in doubt go down, not up.
- The best rival starts furthest ahead and is meant to be caught by a set share of the road (`headStart`, `caughtBy`). They
  wait a little when far ahead and hurry when behind, less and less over the last stretch.
- Every loss in a row on the same race makes the others 1.2 percent slower, up to five times. A win ends it.
- In the second race nobody comes past you on the last straight while you drive cleanly (`shut`), because a slide does not fill
  there and there would be nothing to answer with. A spin still costs the place.
- Clatter picks up the buttons ahead of you. His cart holds `CART` of them; passing or knocking him gives them back.
- In the first race Slipper comes past once, half way (`tease`), so that there is somebody to catch.
- `tips` in a race are the parts the bots gained most from there, best first. The shelf flags the first one you can use "Good
  here". If a race or a part changes, measure again with `teeth-parts.mjs`.
- `LAMPS` in `teeth-state.ts` is what a whole row of coins gives you in the dark of race 4.
- The jaws in the last race are 3 percent slower after each time they catch you.

## Measured (bots, not people)

- A single try, with parts likely by then: casual wins 57 to 100 percent of every race, slow 29 percent or more up to race 12.
  Lazy habits (arrows only, always holding, mashing) win no race.
- The twelve races, 13 s counted between them: casual 21 to 27 min, slow 21 to 32. All sixteen: casual 28 to
  38 min, 32 on average.
- What a race's own trick is worth to the good bot: crests (race 3) 5 s, lamps (race 4) 2 s, landing sideways (race 9) 4 s.
- The best part for a race adds 15 to 33 points to a casual bot's win rate. Races 1 and 2 have little left to win (5 or less),
  and race 8 only gains 9.
- First visit, nothing cached: 3.3 to 4.1 s to the title, 1.6 s from Space to moving (1.5 of it the race card), and no frame over
  50 ms in the first ten seconds of races 1, 4 and 12. A new material must be drawn once in `warm()` in `teeth-scene.ts`, or it
  will stop the picture the first time it is seen.
- 60 frames a second at 1280x800, on WebGPU and on WebGL 2, with about one million triangles.

## Still open

1. Nobody has listened to the sound yet; only its levels were measured.
2. Rivals shout in text only. Voices, if wanted, hang on the `say` event.
