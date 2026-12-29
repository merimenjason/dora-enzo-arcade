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
- A habit shows later in each point as the match goes on, so rallies grow.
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

## Pass marks, by bots

- One habit all day (stand still, one direction, only short, only deep, Space hammered with or without a direction) wins 0 to 8% from the third match on.
- Slow gets past each of the first three within two tries at least 97% of the time.
- A buy moves the casual win rate on the next match by 16 to 23 points when it is the one that match wants (furnace, eye, hammer, Enzo, tea), 5 to 11 when it is a second buy, and by nothing for the pan. The boots move the slow player by 2.
- Every match is over a minute; the wait after a point is under two seconds.
- 60 frames a second at 1280 by 800, checked in real time through whole matches.

## Done

All nine matches, the shelf, the save, the replay, the ending, sound, pause and settings, in grey shapes. Rule tests, bot marks and a browser test with real keys.

## Next

- A person has not played it yet. Tune on that before painting.
- The road is about 26 minutes for the casual bot; the mark is 30 to 45.
- The slow bot needs four or five tries a match from the fifth on.
- Boots and pan hardly move the odds, because the first three matches are already kind.
- Then the paint, the voices, and the menu entry, icon, README and changelog at release.
