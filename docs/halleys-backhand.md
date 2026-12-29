# Halley's Backhand

Route `/halleys-backhand`. Grey stage: final motion and rules, grey shapes, no painting yet, not in the arcade menu. Built from 30-12-2026.

A sport played on the moon with a comet that somebody caught. Every hit makes it hotter, faster and worth more. Nine rivals, each with a habit that leaves one shot open; Halley, whose backhand nobody has returned, is the last.

## Files

- `lib/halley-rivals.ts`: the nine rivals and the shelf, data only.
- `lib/halley-game.ts`: the rules. 60 ticks a second, seeded, plain-data state (a copy plays on by itself, which is how the replay works).
- `lib/halley-bot.ts`: players made of code. They act on what is drawn, late; they never read where the comet will really land.
- `lib/halley-save.ts`: the save (`halleys-backhand-1`).
- `lib/halley-scene.ts` (comet, light, camera), `halley-court.ts` (floor, crowd, chair, sky), `halley-actors.ts` (how everybody moves, and every ending), `halley-figures.ts` (the bodies), `halley-fx.ts` (sparks, dust, blast).
- `lib/halley-sound.ts`, `app/halleys-backhand/`.

## The rules in short

- Arrows run, and at the hit they aim. Hitting is by itself when she stands in the ring; the middle of the ring is gold. Space smashes a high ball, dives for a far one and braces for a heavy one. Escape pauses.
- Every hit heats the comet: bigger, faster, worth more. At 18 it bursts on whoever has to take it next.
- Sending a cool comet to the open side does not win the point. He throws himself at it and sends it up high, and the smash wins it. Hot, golden and smashed ones go clean past.
- The same shot three times running is read and comes back harder (from match two). Wild smashes and digs cost more each time in a point, and a burst is not given out of a point spent on her belly.
- A habit shows later in each point as the match goes on, which is meant to make rallies grow (see the pass marks: it does so in some matches only).
- The first three rivals dig in when she is two or more points ahead.
- Any glowing hole in his floor throws the comet sideways, whether it is a dent or a crater.
- Each match lost in a row to the same rival takes 5.5% off his pace, up to eight times.
- Halley at match point: nothing goes past her. Three returned backhands end it, and they are kept between tries.

## The road

Measured with `node tests/halley-bot.mjs --road --n=60 --bots=slow,casual,good`, after `npm run test:halley` has compiled the rules. Slow is 0.35 s late and clumsy, casual 0.25 s, good 0.2 s. "First try" is the share of matches won at the first go, with whatever the shelf has sold by then. Length is a casual match.

| | Rival | New for the hand | Slow | Casual | Good | Length |
|---|---|---|---|---|---|---|
| 1 | Gulp | hit away from him, smash what comes up | 78% | 100% | 100% | 87 s |
| 2 | Stilts | do not hit the same side again, he is already leaning there | 65% | 100% | 100% | 85 s |
| 3 | Quarry | make a hole in the floor, walk him off it, hit the hole | 93% | 95% | 98% | 108 s |
| 4 | The Twins | pull them apart, then hit between them | 17% | 82% | 100% | 150 s |
| 5 | Madam Eclipse | the comet goes dark: run to its shadow, wait for gold | 3% | 62% | 88% | 118 s |
| 6 | The Old Champion | read his spin, hit the side he leans away from | 7% | 58% | 92% | 113 s |
| 7 | Low Tide | she only runs sideways: short to a corner, then deep; and Space braces a heavy one | 2% | 47% | 87% | 119 s |
| 8 | Gulp Again | he borrows an earlier habit each point: name it, then answer it | 25% | 67% | 97% | 110 s |
| 9 | Halley | she never stops circling: hit behind her, then hold three backhands | 5% | 53% | 97% | 121 s |

Whole road, tries included: slow 62 min, casual 26 min, good 17 min.

## Pass marks, by bots only

- One habit all day (stand still, one direction, only short, only deep, Space hammered with or without a direction) wins 0 to 8% from the third match on, except hammering Space while holding left at the Champion: 8 to 18%, by seeds.
- NOT MET, tricks that must be used: a bot that ignores every trick, always hits away from him and always smashes the high ones does as well as the casual bot or better at Quarry (100 against 98%), Eclipse (78, 68), the Champion (70, 73) and Gulp Again (88, 50). Only the Twins (48, 78) and Low Tide (5, 48) really refuse it; Halley is close (43, 50).
- PARTLY MET, rallies that grow (hits a point, by thirds of the match, casual): Gulp 9.6, 10.2, 11.4; Twins 14.7, 15.5, 16.5; Eclipse 9.6, 9.9, 10.9; Champion 9.6, 10.1, 10.8. Flat at Stilts, Quarry, Low Tide and Gulp Again. Halley falls, 12.3 to 9.2.
- NOT MET, road length: about 26 minutes for casual, against 30 to 45. Matches one and two average under 90 seconds.
- Slow gets past each of the first three within two tries at least 97% of the time.
- A buy moves the casual win rate on the next match by 16 to 23 points when it is the one that match wants (furnace, eye, hammer, Enzo, tea), 5 to 11 when it is a second buy, and by nothing for the pan. The boots move the slow player by 2.
- The shortest casual match in 40 per rival was 61 s, the shortest good one 59 s; the wait after a point is under two seconds.
- 60 frames a second at 1280 by 800, checked in real time through whole matches.

## Done

All nine matches, the shelf, the save, the replay, the ending, sound, pause and settings, in grey shapes. Rule tests, bot marks and a browser test with real keys.

## Next

- A person has not played it yet. Tune on that before painting.
- Make the tricks of Quarry, Eclipse, the Champion and Gulp Again matter more: hitting away from him should stop being enough there.
- The Twins' gap is first used after about a minute (median, casual), too late to teach by itself. Low Tide's weakness has no event, so it is not measured.
- The slow bot needs three to five tries a match from the fourth on.
- Boots and pan hardly move the odds, because the first three matches are already kind.
- Then the paint, the voices, and the menu entry, icon, README and changelog at release.

## Round two: the plan

One gate for everybody from the third match on: a rival who has not been undone by his own trick in this rally takes any cool comet cleanly. Only the trick makes him throw it up, and a burst only goes his way if he has been undone in that point. The help after losing shows the tell sooner and opens him wider, as well as slowing him.

| | Place | What the comet obeys there | What opens him | The tell | Hitting away from him |
|---|---|---|---|---|---|
| 1 Gulp | a village in a crater, round stones | | a short one | he swells, then flops | works |
| 2 Stilts | a marsh of tall poles, planks | | the side he has just left | he runs early | works, if you see him run |
| 3 Quarry | stepped quarry, great slabs | a slab hit once is loose; hit again it kicks | the same slab twice | the loose slab glows | only loosens a new slab |
| 4 The Twins | two leaning towers and the gap between | | left, right, then the middle | the bat pulls apart | opens the gap, never uses it |
| 5 Madam Eclipse | under a covered sun, long shadows | goes dark | away from her shadow, not from her light | the light has no shadow | straight into her |
| 6 The Old Champion | old arena, columns | bends the way he leans | the side he is standing on | he leans over the open side | the side he is covering |
| 7 Low Tide | drained harbour, wreck | falls in the hole | short, then deep | she only runs sideways | sideways is her best |
| 8 Gulp Again | the village again, feast night | whatever he borrows | whichever trick it is | he says so and shows it | wrong three times in four |
| 9 Halley | a loose ring of floor in open space | goes dark, then heavy | where she has just come from | her tail lies there | where she is going |

The brace is met at Quarry, from the fourth point. Boots make a dive a shot that can be aimed; the pan makes a low smash from the gold a hard drive.
