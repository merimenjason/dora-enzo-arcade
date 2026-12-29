# Halley's Backhand

Route `/halleys-backhand`. Grey stage: final motion and rules, grey shapes, no painting yet, not in the arcade menu. Built from 30-12-2026.

A sport played on the moon with a comet that somebody caught. Every hit makes it hotter, faster and worth more. Nine rivals, each with a habit that leaves one shot open; Halley, whose backhand nobody has returned, is the last.

## Files

- `lib/halley-rivals.ts`: the nine rivals and the shelf, data only.
- `lib/halley-game.ts`: the rules. 60 ticks a second, seeded, plain-data state (a copy plays on by itself, which is how the replay works).
- `lib/halley-bot.ts`: players made of code. They act on what is drawn, late; they never read where the comet will really land.
- `lib/halley-save.ts`: the save (`halleys-backhand-1`).
- `lib/halley-places.ts`: the nine places: shapes, light, floor, seats.
- `lib/halley-scene.ts` (comet, light, camera, the face panel), `halley-court.ts` (floor, crowd, chair, sky), `halley-actors.ts` (how everybody moves, and every ending), `halley-figures.ts` (the bodies), `halley-fx.ts` (sparks, dust, blast).
- `lib/halley-sound.ts`, `app/halleys-backhand/`.

## The rules in short

- Arrows run, and at the hit they aim. Hitting is by itself when she stands in the ring; the middle of the ring is gold. Space smashes a high ball, dives for a far one and braces for a heavy one. Escape pauses.
- Every hit heats the comet: bigger, faster, worth more. At 18 it bursts on whoever has to take it next, but on a rival only in a point where he has been undone.
- First to six points; seven against Halley.
- **The gate.** From the third match on a rival gets to everything that is not smashed, unless his own habit has just been used against him (`gated`, `undo` in `seen`). Then he throws himself, sends it up high, and the smash wins it.
- Guessing his covered side is punished with a big fast one. No side is the right answer three times running (`swap`).
- **Not yet.** As the match goes on he gets a last-ditch save or two a point (`guts` in the rivals table): he leaps at a lost one, the comet cools a little and the rally goes on. Early points have none, so rallies grow.
- The same shot three times running is read and comes back harder (from match two). Wild smashes and digs cost more each time in a point.
- **Help after losing** (`HELP`): each match lost in a row to the same rival takes 12% off his pace, gives more time, makes him slip now and then, shows the habit sooner, takes away last-ditch saves, and widens the moment for Space against a heavy one. One lost match counts for one and a half at Eclipse and the Champion, one and a quarter at Low Tide (`help`). Against Halley two returned backhands are enough after two losses.
- Hints: the way in is marked on the floor when she is two points behind, or after a whole point in which his habit was not found.
- Halley at match point: nothing goes past her. Three returned backhands end it, and they are kept between tries.

## The nine

| | Rival and place | New for the hand | How it is shown | A casual bot that ignores it, first try |
|---|---|---|---|---|
| 1 | Gulp, a village of round huts | a short one, then smash | he swells and belly-flops | still wins |
| 2 | Stilts, a marsh of poles over black water | the side he has just left | he runs early | still wins: he can be seen running |
| 3 | Quarry, a stepped quarry | aim short or deep at one slab; later the brace | a white slab comes up and rocks | 0% |
| 4 | The Twins, two leaning towers | left, right, then the middle | the ladder between them pulls apart | 0% |
| 5 | Madam Eclipse, under a covered sun | hit the light, not the dark one; run to a shadow | a bright double with no shadow | 0% |
| 6 | The Old Champion, an old arena | against his lean, on a comet that bends | he leans right over | 0% |
| 7 | Low Tide, a drained harbour | short, then deep, around a hole | she only runs sideways | 0% |
| 8 | Gulp Again, the village on feast night | name whose habit it is | he says so, and does it | 0% |
| 9 | Halley, loose floor in open space | where she has just come from, then three backhands | her tail lies there | 16 to 20% |

## The road, by bots

`npm run bot:halley` (60 roads). Slow is 0.35 s late and clumsy, casual 0.25 s, good 0.2 s. Tries are with help after losing and with what the shelf has sold by then. Hits a point are thirds of a casual match.

| | Slow, tries | Casual, tries | Good, tries | Casual match | Hits a point |
|---|---|---|---|---|---|
| Gulp | 1.4 | 1.0 | 1.0 | 117 s | 9.4, 10.7, 13.7 |
| Stilts | 1.8 | 1.0 | 1.0 | 127 s | 8.5, 12.2, 14.5 |
| Quarry | 2.0 | 1.0 | 1.0 | 122 s | 7.9, 12.7, 15.7 |
| The Twins | 2.1 | 1.3 | 1.0 | 179 s | 14.1, 15.7, 17.1 |
| Madam Eclipse | 2.5 | 1.3 | 1.0 | 164 s | 10.2, 13.5, 15.4 |
| The Old Champion | 2.4 | 1.5 | 1.0 | 139 s | 9.7, 11.5, 12.3 |
| Low Tide | 2.8 | 1.3 | 1.0 | 134 s | 8.3, 13.3, 14.6 |
| Gulp Again | 2.6 | 1.5 | 1.0 | 145 s | 9.9, 11.5, 13.0 |
| Halley | 2.6 | 1.6 | 1.0 | 182 s | 9.7, 12.9, 13.9 |

Whole road: slow 54 min, casual 30 (one in ten under 25, one in ten over 35), good 16. That counts twelve seconds a match for the replay (six, measured) and the shelf (six, a guess).

## Pass marks

`npm run test:halley` checks these on 30 seeds a rival, with some room; `--assert --n=100` was run on all nine.

- Hitting away and smashing, without the trick, wins nothing at the first go at matches 3 to 8 and 16 to 20% at Halley, against 51 to 100% for casual.
- NOT MET after a loss: the help opens the same door. After one lost match that bot wins 100% at Quarry, 93% at the Twins, 3% at Eclipse, 55% at the Champion, 85% at Low Tide, 28% at Gulp Again and 98% at Halley; after two, 75% or more everywhere. Taking his own slips out of the help did not close it and cost the slow player the third try.
- One habit all day (one side, middle, only short, only deep, Space hammered) wins nothing from the third match on. Always hitting at the light beats Eclipse 88% of the time, because that is her trick; aiming at Halley herself wins 23%.
- Slow gets through any match within three tries at least 94% of the time, and through the first three within two tries 87 to 100%.
- His trick first pays within 3 to 14 seconds (casual, median). At the Twins 56% of casual matches and 40% of slow ones see it within 20 seconds.
- The shelf. Boots are worth 26 to 43 points of winning to a casual player. On the match after they are bought: furnace 18, hammer 12 and 21, Enzo 13 and 28, tea 9, 11 and 27, second wind 2 and 7, heron eye 0. The pan does not move the odds (minus 4 to 9); it is a different swing, used four to seven times a match, and ends about one point in a match at Stilts, Eclipse and Halley and one in five matches at Quarry and the Twins.

## Next

- No person has played it. Bots see tells after a fixed delay; they cannot say whether a tell is noticed.
- A good player walks the road in 16 minutes and never loses: there is nothing harder for them afterwards.
- Then the paint, the voices, and the menu entry, icon, README and changelog at release.
