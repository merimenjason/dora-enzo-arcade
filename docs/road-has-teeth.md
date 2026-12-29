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
- `node tests/teeth-campaign.mjs [--kind=casual] [--n=3]`: the whole road with one save, buying as it goes.
- `node tests/teeth-parts.mjs [--race=3] [--n=40]`: what the next part is worth.
- `BASE_URL=http://localhost:3110 node tests/e2e/teeth.mjs`: real keys, every button, strange saves. Run it muted and alone.

## How it is tuned

- A race's `pace` in `teeth-world.ts` is the one number for how hard it is. A step of 0.01 is worth about 10 points of a casual
  bot's win rate. The bots steer better than most people do, so when in doubt go down, not up.
- The best rival starts furthest ahead and is meant to be caught by a set share of the road (`headStart`, `caughtBy`). They
  wait a little when far ahead and hurry when behind, less and less over the last stretch.
- Every loss in a row on the same race makes the others 1 percent slower, up to five. A win ends it.
- The jaws in the last race are 3 percent slower after each time they catch you.

