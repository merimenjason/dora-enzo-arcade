# The Road Has Teeth

Dora drives, Enzo hangs off the back. The road is a flying serpent, and at the end of it is her head. This is the grey stage:
the whole road, plain shapes, strong light, one colour (gold), final motion. Nothing is painted yet, and the game is not in the
menu, the README or the changelog.

## Play it

`npx vinext dev --port 3110`, then `/road-has-teeth`. Left and right steer (or A and D). Hold Space in a bend to slide, let go
for a boost: the longer the better, until the tail steps out. The throttle is always down. Escape pauses, M is the sound.

## Where things are

| File | What |
| --- | --- |
| `lib/teeth-car.ts` | the car, in road coordinates, from Kumori Pass's own |
| `lib/teeth-road.ts` | the road grown node by node: bends, pitch, rolls, crests, holes, plates, coins |
| `lib/teeth-world.ts` | facts only: drivers, parts and prices, serpents, races and their roads and paces |
| `lib/teeth-rivals.ts` | how the others drive, their weaknesses, how they keep you company |
| `lib/teeth-game.ts` | the rules (60 fixed ticks, seeded, no DOM) and the save |
| `lib/teeth-bot.ts` | bots: good, casual (250 ms), slow (350 ms), and four with one habit |
| `lib/teeth-scene.ts`, `-skin`, `-figures`, `-camera`, `-sound` | the picture and the sound; nothing here changes an answer |
| `app/road-has-teeth/` | page, cards and style |

The looks are apart from the rules: painting it means `teeth-figures.ts` (cars, drivers, her head), `teeth-skin.ts` (body, fins,
sky) and the style sheet.

## Checks

- `npm run test:teeth`: compiles to `.checks`, the rules, and the steering against Kumori Pass's car on seven kinds of road.
- `node tests/teeth-bot.mjs [--race=1,2] [--kinds=casual] [--n=8] [--fit=burner:1]`: bots over the road.
- `node tests/teeth-campaign.mjs [--kind=casual] [--n=3] [--wear=new]`: the whole road with one save, buying as it goes.
- `node tests/teeth-parts.mjs [--race=3] [--n=40]`: what the next part is worth.
- `BASE_URL=http://localhost:3110 node tests/e2e/teeth.mjs`: real keys, every button, strange saves. Run it muted and alone.

## How it is tuned

- A race's `pace` in `teeth-world.ts` is the one number for how hard it is. A step of 0.01 is worth about 10 points of a casual
  bot's win rate. The bots steer better than most people do, so when in doubt go down, not up.
- The best rival starts furthest ahead and is meant to be caught by a set share of the road (`headStart`, `caughtBy`). They
  wait a little when far ahead and hurry when behind, less and less over the last stretch.
- Every loss in a row on the same race makes the others 1.2 percent slower, up to five times. A win ends it.
- In the first race Slipper comes past once, half way (`tease`), so that there is somebody to catch.
- `tip` in a race is the part the bots gained most from there. The shelf flags it "Good here". Playing the whole road without
  ever changing parts takes a casual bot about 5 minutes longer (35 against 30, 8 and 16 seeds).
- The jaws in the last race are 3 percent slower after each time they catch you.


## What is done

- Twelve races on four serpents, the chase and the ending, four more by day with ghosts and Quicksilver.
- Eight parts, each seen on the car, two at once, each with a bigger version. Save, settings, pause, cards, road map.
- Eight rivals with a way of driving, a weakness and something to shout.
- An animation for each thing the two of them do (`POSES` in `teeth-figures.ts`), blended.

## Measured on the last rules (bots, not people)

- Whole road, 13 s counted between races: casual 30 min on average (22 to 39, 16 seeds, half of them under 30), slow 45 (36 to 51).
- Slow bot through races 1 to 3 within two tries: 27 of 30 seeds. Lazy habits (arrows only, always holding, mashing) win no race.
- Casual bot's win rate with one more part (n=100): races 3, 5, 6, 7, 11 and 12 gain 15 to 25 points. Race 4 gains 13, race 10
  gains 32, race 8 only 4, and races 2 and 9 nothing. Those last three want a better answer than a bigger number.

- What a race's own trick is worth to the good bot, in seconds, with parts likely by then (n=40): plates (race 10) 3.2, going
  round the holes and landings (race 11) 2.2, walls with spurs (race 8) 2.1, vein (race 7) 0.9, wake (race 2) 0.8. Nothing that
  can be told from chance: crest rings (race 3), following the coins in the dark (race 4), landing sideways with the fan on
  (race 9). Without spurs the wall costs time.

## What is next

0. Make the tricks of races 3, 4 and 9 pay. They look and feel like something, but skipping them costs nothing.

1. Let people play it. The bots cannot say whether race 7 to 9 is too hard for hands, or whether the sound is good: nobody has
   listened to it yet, only checked that it plays.
2. Paint: the two of them, eight rivals and their cars, four skins and fins, her head, the sky, the parts' pictures.
3. Rivals only shout in text. Voices, if wanted, hang on the `say` event.
4. Menu, icon, README, changelog and the arcade's own test lists are untouched on purpose.
